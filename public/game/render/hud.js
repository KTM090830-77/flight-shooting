// [render/hud.js] 비행 HUD · 전술 맵 · 택티컬 아케이드 HUD · 메인 렌더 루프

const HG = '#7dff8a';

function txt(ctx, s, x, y, col, align, size) { ctx.fillStyle = col || HG; ctx.textAlign = align || 'left'; ctx.font = `${size || 14}px Consolas, monospace`; ctx.fillText(s, x, y); }

function measureTxtW(ctx, s, size) {
  ctx.font = `${size || 14}px Consolas, monospace`;
  return ctx.measureText(String(s == null ? '' : s)).width;
}

function txtFit(ctx, s, x, y, maxW, col, align, size, minSize) {
  const str = String(s == null ? '' : s);
  let fs = size || 14;
  const minFs = minSize || Math.max(8.5, Math.floor(fs * 0.72));
  ctx.fillStyle = col || HG;
  ctx.textAlign = align || 'left';
  ctx.font = `${fs}px Consolas, monospace`;
  if (maxW && maxW > 10) {
    while (fs > minFs && ctx.measureText(str).width > maxW) {
      fs -= 0.5;
      ctx.font = `${fs}px Consolas, monospace`;
    }
    if (ctx.measureText(str).width > maxW) {
      let cut = str;
      while (cut.length > 1 && ctx.measureText(cut + '…').width > maxW) {
        cut = cut.slice(0, -1);
      }
      ctx.fillText(cut + '…', x, y);
      return;
    }
  }
  ctx.fillText(str, x, y);
}

function dirScr(d) { return proj(V.madd(CAM.pos, d, 2000)); }

function drawPitchLadder(ctx, P) {
  const fl = V.norm([P.f[0], 0, P.f[2]]), yaw0 = Math.atan2(fl[0], fl[2]);
  ctx.lineWidth = 1.2; ctx.strokeStyle = HG; ctx.fillStyle = HG; ctx.font = '11px Consolas';
  for (let th = -40; th <= 80; th += 10) {
    const cth = Math.cos(th * D2R), sth = Math.sin(th * D2R);
    const pt = (dy) => dirScr([Math.sin(yaw0 + dy * D2R) * cth, sth, Math.cos(yaw0 + dy * D2R) * cth]);
    const seg = th === 0 ? [[-25, -4], [4, 25]] : [[-9, -3], [3, 9]];
    for (const [a, b] of seg) { const p = pt(a), q = pt(b); if (!p || !q) continue; ctx.setLineDash(th < 0 ? [5, 4] : []); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); }
    ctx.setLineDash([]);
    if (th !== 0) { const p = pt(-10.5); if (p) ctx.fillText(Math.abs(th), p[0] - 6, p[1] + 4); }
  }
}

function drawRadarCone(ctx, P) {
  if (typeof activeIrWpnKey === 'function' ? activeIrWpnKey(P) : P.wsel === 1) return; // IR 시커 선택 중에는 drawSeeker가 시커 최대 회전각 한계 원을 전담 표시
  if (P.ac.noRadar || (P.radar && P.radar.sensor === 'OFF')) return; // 레이더 미탑재 또는 레이더 OFF 시 탐색각 숨김
  const isIrst = P.radar && P.radar.sensor === 'IRST';
  const d = P.f;
  const pts = [];
  if (isIrst) {
    const fovAng = ((typeof IRST_SPEC !== 'undefined' && IRST_SPEC.fovDeg) || 40) * D2R;
    const a = V.norm(Math.abs(d[1]) > 0.95 ? V.cross(d, [1, 0, 0]) : V.cross(d, [0, 1, 0])), b = V.cross(d, a), c = Math.cos(fovAng), s = Math.sin(fovAng);
    for (let i = 0; i <= 96; i++) { const t = (i / 96) * Math.PI * 2; pts.push(V.add(V.mul(d, c), V.mul(V.add(V.mul(a, Math.cos(t)), V.mul(b, Math.sin(t))), s))); }
  } else {
    // 레이더: 좌우 ±az · 상하 ±el 창의 테두리 (가동 안테나는 창 중심이 antAz/antEl로 이동)
    const L = getRadarScanLimits(P.ac);
    const k = (typeof isRealismModOn === 'function' && isRealismModOn('realisticRadar')) ? 0.76 : 1.0;
    const cAz = L.mech ? (P.radar.antAz || 0) : 0, cEl = L.mech ? (P.radar.antEl || 0) : 0, hAz = L.az * k, hEl = Math.min(89, L.el * k);
    const dir = (az, el) => {
      const ca = Math.cos(el * D2R);
      return V.add(V.add(V.mul(P.f, ca * Math.cos(az * D2R)), V.mul(P.r, ca * Math.sin(az * D2R))), V.mul(P.u, Math.sin(el * D2R)));
    };
    const N = 32;
    for (let i = 0; i <= N; i++) pts.push(dir(cAz - hAz + (2 * hAz * i) / N, cEl + hEl));
    for (let i = 0; i <= N; i++) pts.push(dir(cAz + hAz, cEl + hEl - (2 * hEl * i) / N));
    for (let i = 0; i <= N; i++) pts.push(dir(cAz + hAz - (2 * hAz * i) / N, cEl - hEl));
    for (let i = 0; i <= N; i++) pts.push(dir(cAz - hAz, cEl - hEl + (2 * hEl * i) / N));
  }
  ctx.save(); ctx.strokeStyle = isIrst ? 'rgba(255,170,80,0.45)' : 'rgba(125,255,138,0.45)'; ctx.lineWidth = 1.5; ctx.setLineDash([8, 6]); ctx.beginPath(); let pen = false;
  for (const v of pts) {
    const q = dirScr(v);
    if (!q || Math.abs(q[0] - VW / 2) > VW * 2 || Math.abs(q[1] - VH / 2) > VH * 2) { pen = false; continue; }
    pen ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); pen = true;
  }
  ctx.stroke(); ctx.restore();
  const sa = !isIrst && RADAR_SIDE_ARRAY[P.ac.key];
  if (sa) {
    // 측면 배열 영역(좌우 az ~ azMax): 흐린 점선
    const L = getRadarScanLimits(P.ac);
    ctx.save(); ctx.strokeStyle = 'rgba(125,255,138,0.2)'; ctx.lineWidth = 1.2; ctx.setLineDash([4, 8]);
    for (const side of [-1, 1]) {
      ctx.beginPath(); let on = false;
      const at = (az, el) => {
        const ca = Math.cos(el * D2R);
        const q = dirScr(V.add(V.add(V.mul(P.f, ca * Math.cos(az * D2R)), V.mul(P.r, ca * Math.sin(az * D2R))), V.mul(P.u, Math.sin(el * D2R))));
        if (!q || Math.abs(q[0] - VW / 2) > VW * 2 || Math.abs(q[1] - VH / 2) > VH * 2) { on = false; return; }
        on ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); on = true;
      };
      for (let i = 0; i <= 24; i++) at(side * (L.az + ((sa.azMax - L.az) * i) / 24), L.el);
      for (let i = 0; i <= 24; i++) at(side * sa.azMax, L.el - (2 * L.el * i) / 24);
      for (let i = 0; i <= 24; i++) at(side * (sa.azMax - ((sa.azMax - L.az) * i) / 24), -L.el);
      ctx.stroke();
    }
    ctx.restore();
  }
}
function iirDwellColor(immun, W) {
  return immun >= 1 ? (((W.t * 6) | 0) % 2 === 0 ? '#3f3' : '#39f') : `rgb(51,${Math.round(255 + (153 - 255) * immun)},${Math.round(51 + (255 - 51) * immun)})`;
}

function octagon(ctx, x, y, r) { ctx.beginPath(); for (let k = 0; k < 8; k++) { const a = (k + 0.5) * Math.PI / 4, px = x + Math.cos(a) * r, py = y + Math.sin(a) * r; if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.closePath(); }

function drawLinkContacts(ctx, W) {
  const P = W.player, R = P.radar; if (!P.alive) return;
  for (const l of linkOnly(W)) {
    const age = W.t - l.t, est = V.madd(l.pos, l.vel, age), s = proj(est); if (!s) continue;
    const sel = R.tgt === l.e.id, fresh = age <= LINK.holdT, col = sel ? '#ff5' : '#6cf', d = V.dist(est, P.pos);
    ctx.strokeStyle = col; ctx.lineWidth = sel ? 2.5 : 1.5; ctx.setLineDash(fresh ? [5, 3] : [2, 4]); octagon(ctx, s[0], s[1], sel ? 16 : 12); ctx.stroke(); ctx.setLineDash([]);
    txt(ctx, 'DL ' + l.by + (fresh ? '' : ' ?'), s[0] + 20, s[1] - 2, col, 'left', 12);
    txt(ctx, (d / 1000).toFixed(1) + 'km ' + (l.e.kind === 'bomber' ? 'BMB' : 'FTR'), s[0] + 20, s[1] + 12, col, 'left', 12);
  }
}

function drawLoalHint(ctx, W) {
  const P = W.player;
  if (!P || !P.alive) return;
  const irKey = typeof activeIrWpnKey === 'function' ? activeIrWpnKey(P) : (P.wsel === 1 ? (P.slot1 || 'aim9') : null);
  if (!irKey) return;
  const wSpec = WPN[irKey] || WPN.aim9;
  if (wSpec.noLoal) {
    // R-27ET: LOBL 전용 안내 (슬레이브 표적이 있으나 아직 열추적 사거리/짐벌 밖일 때)
    if (!P.irTgt && P.irSlaveTgt && P.irSlaveTgt.alive) {
      const d = V.dist(P.irSlaveTgt.pos, P.pos);
      const lockR = P.irSlaveLockR || wSpec.irFrontRange || 24000;
      const hintTxt = P.irSlaveOutOfGimbal
        ? `${wSpec.name} LOBL ONLY — 시커 짐벌(±${wSpec.hmdConeDeg || 40}°) 이탈`
        : `${wSpec.name} LOBL ONLY (NO LOAL) · ${(d / 1000).toFixed(1)}km / 열추적 락 ${(lockR / 1000).toFixed(1)}km`;
      txt(ctx, hintTxt, VW / 2, VH * 0.58, '#ffd24a', 'center', 13);
    }
    return;
  }
  const lt = P.loalTgt; if (!lt) return;
  const ok = lt.ok, maxR = lt.maxRange || LOAL.range, seekR = lt.seekerRange || LOAL.seekerRange;
  txt(ctx, ok ? `LOAL READY${lt.link ? ' (DATALINK)' : ''}  ${(lt.d / 1000).toFixed(1)}km (시커는 ${seekR / 1000}km에서 활성)` : lt.d > maxR ? `LOAL OUT OF RANGE  ${(lt.d / 1000).toFixed(1)}km > ${maxR / 1000}km` : 'LOAL: 지형 차폐', VW / 2, VH * 0.58, ok ? '#6cf' : '#fa4', 'center', 14);
}

function drawSeeker(ctx, W) {
  drawLoalHint(ctx, W);
  const P = W.player; if (!P || !P.alive) return;
  const irKey = typeof activeIrWpnKey === 'function' ? activeIrWpnKey(P) : (P.wsel === 1 ? (P.slot1 || 'aim9') : null);
  if (!irKey) return;
  const w1Spec = WPN[irKey] || WPN.aim9;
  const isCagedOnly = !!(w1Spec && w1Spec.cagedOnly); // AIM-9B / R-3S: 영구 케이지드 시커 (적기 포착 시에도 시커 원이 기수 중앙에 고정!)
  const hasHmd = !isCagedOnly && (typeof hasHmdAc === 'function' ? hasHmdAc(P.ac) : true);
  const maxHmdDeg = isCagedOnly ? IR_CONE_DEG : ((w1Spec && (w1Spec.hmdConeDeg || w1Spec.gimbal)) || 80);
  const slavedTgt = (!isCagedOnly && P.seekSlaved) && (P.irSlaveTgt || (P.radar.tracks[P.radar.tgt] && P.radar.tracks[P.radar.tgt].e));
  const rawLookDir = hasHmd ? V.norm(P.seekDir || P.f) : P.f;
  const offBoreDeg = hasHmd ? (V.angle(rawLookDir, P.f) * R2D) : 0;
  const irHeldSeek = !!(!isCagedOnly && P.irLatch && P.irTgt && P.irTgt === P.irLatch); // HOLD/SCAN 래치 중: 시커가 표적을 직접 따라가므로 HMD 시점 한계 초과 표시를 하지 않는다
  const overLimit = irHeldSeek ? false : (P.seekSlaved ? !!P.irSlaveOutOfGimbal : (hasHmd && offBoreDeg > maxHmdDeg));

  // 1) 기수(P.f) 기준 시커 최대 회전각 경계 원 표시 (HMD 보유 기체 또는 SEAM 슬레이브 한계 시에만 표시)
  if ((hasHmd && (!P.seekSlaved || w1Spec.noLoal)) || (P.seekSlaved && w1Spec.noLoal)) {
    const fd = P.f;
    const fa = V.norm(Math.abs(fd[1]) > 0.95 ? V.cross(fd, [1, 0, 0]) : V.cross(fd, [0, 1, 0]));
    const fb = V.cross(fd, fa);
    const fc = Math.cos(maxHmdDeg * D2R), fs = Math.sin(maxHmdDeg * D2R);
    const limCol = overLimit ? 'rgba(255, 75, 75, 0.85)' : offBoreDeg > maxHmdDeg * 0.78 ? 'rgba(255, 210, 75, 0.65)' : 'rgba(110, 225, 255, 0.42)';
    ctx.save();
    ctx.strokeStyle = limCol;
    ctx.lineWidth = overLimit ? 2.2 : 1.5;
    ctx.setLineDash([10, 6]);
    ctx.beginPath();
    let pen = false;
    let labelPt = null;
    for (let i = 0; i <= 96; i++) {
      const t = (i / 96) * Math.PI * 2;
      const vDir = V.add(V.mul(fd, fc), V.mul(V.add(V.mul(fa, Math.cos(t)), V.mul(fb, Math.sin(t))), fs));
      const q = dirScr(vDir);
      if (!q || Math.abs(q[0] - VW / 2) > VW * 2 || Math.abs(q[1] - VH / 2) > VH * 2) { pen = false; continue; }
      pen ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]);
      pen = true;
      if (q[0] >= 60 && q[0] <= VW - 60 && q[1] >= 40 && q[1] <= VH - 40) {
        if (!labelPt || q[1] < labelPt[1]) labelPt = q;
      }
    }
    ctx.stroke();
    ctx.setLineDash([]);
    if (labelPt) {
      txt(ctx, `SEEKER LIMIT ±${maxHmdDeg}°`, labelPt[0], Math.max(28, labelPt[1] - 8), limCol, 'center', 11);
    }
    ctx.restore();
  }

  // 2) 시커 조준원 (AIM-9B/R-3S 영구 케이지드: 적기를 포착해도 기수 정면 고정! 일반 미사일: 락온/SEAM/HMD 방향 지향)
  const aimTgt = isCagedOnly ? null : (P.irTgt || slavedTgt);
  let d = isCagedOnly ? P.f : V.norm(aimTgt ? V.sub(aimTgt.pos, P.pos) : rawLookDir);
  if (overLimit) {
    const refDir = aimTgt ? V.norm(V.sub(aimTgt.pos, P.pos)) : rawLookDir;
    const axis = V.norm(V.cross(P.f, refDir));
    if (V.len(axis) > 1e-5) d = V.norm(rotV(P.f, axis, maxHmdDeg * D2R));
  }
  if (P.irScanOn && !isCagedOnly) {
    // SCAN: 기준 방향(HMD 자유시점 / 기수) 주변 IR_SCAN.coneDeg 안을 시커 원이 훑는다. 후보가 있으면 획득 진행도만큼 후보 쪽으로 끌려간다
    const sBase = V.norm(rawLookDir);
    const sa = V.norm(Math.abs(sBase[1]) > 0.95 ? V.cross(sBase, [1, 0, 0]) : V.cross(sBase, [0, 1, 0])), sb = V.cross(sBase, sa);
    ctx.save(); ctx.strokeStyle = 'rgba(141,228,255,0.45)'; ctx.lineWidth = 1.2; ctx.setLineDash([8, 6]); ctx.beginPath();
    let sPen = false, sLabel = null;
    for (let i = 0; i <= 72; i++) {
      const t = (i / 72) * Math.PI * 2, sq = dirScr(V.add(V.mul(sBase, Math.cos(IR_SCAN.coneDeg * D2R)), V.mul(V.add(V.mul(sa, Math.cos(t)), V.mul(sb, Math.sin(t))), Math.sin(IR_SCAN.coneDeg * D2R))));
      if (!sq || Math.abs(sq[0] - VW / 2) > VW * 2 || Math.abs(sq[1] - VH / 2) > VH * 2) { sPen = false; continue; }
      sPen ? ctx.lineTo(sq[0], sq[1]) : ctx.moveTo(sq[0], sq[1]); sPen = true;
      if (sq[0] >= 60 && sq[0] <= VW - 60 && sq[1] >= 40 && sq[1] <= VH - 40 && (!sLabel || sq[1] < sLabel[1])) sLabel = sq;
    }
    ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    if (sLabel) txt(ctx, 'IR SCAN ±' + IR_SCAN.coneDeg + '°', sLabel[0], Math.max(28, sLabel[1] - 8), 'rgba(141,228,255,0.8)', 'center', 11);
    const sPh = W.t * (IR_SCAN.sweepDegPerSec / IR_SCAN.coneDeg), sRr = Math.tan(IR_SCAN.coneDeg * D2R) * (0.55 + 0.45 * Math.sin(W.t * 1.3));
    let sd = V.norm(V.add(sBase, V.add(V.mul(sa, Math.cos(sPh) * sRr), V.mul(sb, Math.sin(sPh) * sRr))));
    if (P.irScanTgt && P.irScanTgt.alive && P.irScanAcq) {
      const pr = clamp((P.irScanT || 0) / P.irScanAcq, 0, 1);
      sd = V.norm(V.add(V.mul(sd, 1 - pr), V.mul(V.norm(V.sub(P.irScanTgt.pos, P.pos)), pr)));
    }
    d = sd;
  }
  const a = V.norm(Math.abs(d[1]) > 0.95 ? V.cross(d, [1, 0, 0]) : V.cross(d, [0, 1, 0])), b = V.cross(d, a), cs = Math.cos(IR_CONE_DEG * D2R), sn = Math.sin(IR_CONE_DEG * D2R);
  ctx.beginPath(); let ok = true;
  for (let i = 0; i <= 48 && ok; i++) {
    const t = (i / 48) * Math.PI * 2, q = dirScr(V.add(V.mul(d, cs), V.mul(V.add(V.mul(a, Math.cos(t)), V.mul(b, Math.sin(t))), sn)));
    if (!q) { ok = false; break; } i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]);
  }
  if (ok) {
    let col = overLimit ? '#ff4a4a' : P.irTgt ? '#3f3' : P.irScanOn ? '#8de4ff' : P.seekSlaved ? '#5cf' : 'rgba(190,190,190,0.85)';
    if (!overLimit && P.irTgt && !(w1Spec && w1Spec.noIir)) col = iirDwellColor(clamp((P.irLockT || 0) / iirFullLockT(P), 0, 1), W);
    ctx.strokeStyle = col; ctx.lineWidth = (P.irTgt || overLimit) ? 3 : 1.5; ctx.stroke();
  }
  const s = dirScr(d);
  if (s) {
    if (P.irPreFlared && !P.irTgt) {
      txt(ctx, 'PRE-FLARED (IR JAMMED)', s[0], s[1] + 24, '#ff9a3c', 'center', 11);
    }
    if (irHeldSeek) {
      txt(ctx, 'TRACK HOLD', s[0], s[1] + 26, '#7dff8a', 'center', 11);
    } else if (P.irScanOn && !isCagedOnly) {
      txt(ctx, P.irScanTgt ? 'IR SCAN: ACQUIRING' : 'IR SCAN', s[0], s[1] + 26, '#8de4ff', 'center', 11);
    } else if (isCagedOnly) {
      txt(ctx, P.irTgt ? 'CAGED LOCK' : 'CAGED', s[0], s[1] + 26, P.irTgt ? '#3f3' : 'rgba(195,210,200,0.75)', 'center', 10.5);
    } else if (P.seekSlaved) {
      const slaveTag = (P.radar && P.radar.sensor === 'IRST') ? 'IRST SLAVE' : 'SEAM';
      txt(ctx, slaveTag, s[0], s[1] - 22, P.irTgt ? '#3f3' : '#5cf', 'center', 12);
    } else if (!hasHmd) {
      txt(ctx, P.irTgt ? 'BORESIGHT LOCK' : 'BORESIGHT', s[0], s[1] + 26, P.irTgt ? '#3f3' : 'rgba(195,210,200,0.75)', 'center', 10.5);
    } else if (overLimit) {
      txt(ctx, `HMD LIMIT EXCEEDED (${offBoreDeg.toFixed(0)}° / ${maxHmdDeg}°)`, s[0], s[1] - 24, '#ff4a4a', 'center', 12);
    } else if (offBoreDeg >= 8) {
      const angCol = offBoreDeg > maxHmdDeg * 0.78 ? '#ffd24a' : '#8de4ff';
      txt(ctx, `HMD ${offBoreDeg.toFixed(0)}° / ±${maxHmdDeg}°`, s[0], s[1] + 28, angCol, 'center', 11);
    }
  }
}

// XFA-27 Rail: 1번 표준 EML 조준점 + 복부 EML(0번 길게) 상태 표시
function drawRailExtrasHud(ctx, W) {
  const P = W.player;
  if (!P || !P.alive || !P.ac) return;
  const S = P.ac.stdEml;
  if (S && P.wsel === 1) {
    const tgt = sttLockedTarget(P);
    const inR = !!(tgt && tgt.alive && V.dist(tgt.pos, P.pos) <= S.range);
    const dir = inR ? calcRailgunAimDir(P, tgt, S) : P.f;
    const pip = dirScr(dir);
    const col = (P.st.stdEml || 0) <= 0 ? '#888' : inR ? '#5cf' : '#ffd24a';
    if (pip) {
      ctx.strokeStyle = col; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.arc(pip[0], pip[1], 12, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(pip[0] - 20, pip[1]); ctx.lineTo(pip[0] - 8, pip[1]); ctx.moveTo(pip[0] + 8, pip[1]); ctx.lineTo(pip[0] + 20, pip[1]); ctx.stroke();
      txt(ctx, `${S.name} x${P.st.stdEml || 0} — ${inR ? `LEAD LOCK ${(V.dist(tgt.pos, P.pos) / 1000).toFixed(1)}km` : 'BORESIGHT'} · DMG ${S.directDmg}`, pip[0], pip[1] + 28, col, 'center', 12);
    }
  }
  const B = P.ac.bellyEml;
  if (B) {
    const bl = P.belly || { state: 'IDLE', cd: 0 };
    const okAtt = (typeof isBellyAttitudeOk === 'function') ? isBellyAttitudeOk(P, B) : true;
    const st = bl.state === 'CHARGE' ? `CHARGING ${Math.max(0, bl.t).toFixed(2)}s`
      : bl.cd > 0 ? `재장전 ${bl.cd.toFixed(1)}s`
        : okAtt ? 'READY (0 길게)' : '자세 불가';
    const col = bl.state === 'CHARGE' ? '#ff9a3a' : bl.cd > 0 ? '#888' : okAtt ? '#7dff8a' : '#ffaa55';
    txt(ctx, `${B.name}: ${st}`, VW / 2, VH - 94, col, 'center', 11);
  }
}

function drawGunHeat(ctx, W) {
  const P = W.player;
  // 속사 레일건 스풀업 게이지
  if (P && P.alive && P.wsel === 4 && P.ac && P.ac.gunSpoolT > 0) {
    const sp = clamp(P.gunSpool || 0, 0, 1);
    const w = 180, h = 14, x = VW / 2 - w / 2, y = VH - 54;
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = 'rgba(40,60,80,0.8)'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = sp >= 1 ? '#7fd2ff' : '#ffd24a'; ctx.fillRect(x, y, w * sp, h);
    ctx.strokeStyle = '#888'; ctx.lineWidth = 1; ctx.strokeRect(x, y, w, h);
    const rpmNow = Math.round(((P.gunRateNow != null ? P.gunRateNow : (P.ac.gunRateMin || P.ac.gunRate || 0))) * 60);
    txt(ctx, `${P.ac.gunName || 'RAIL'} ${rpmNow} RPM${sp >= 1 ? ' (MAX)' : ''}`, x + w / 2, y - 6, sp >= 1 ? '#7fd2ff' : '#ffd24a', 'center', 11);
  }
  if (P && P.alive && P.wsel === 4 && P.ac && P.ac.isLaserGun && P.hl) {
    const hg = P.hl;
    txt(ctx, `DWELL ${(hg.dwell || 0).toFixed(1)}s · ${Math.round(hg.dps || 0)} dps · ATM x${(hg.atmMul || 1).toFixed(2)}`, VW / 2, VH - 54 + 46, (hg.atmMul || 1) < 1 ? '#ffd24a' : '#9cf', 'center', 11);
  }
  if (P.wsel !== 4 || !P.alive || !(P.ac && P.ac.gunOverheat)) return;
  const heat = clamp(P.gunHeat || 0, 0, 1), locked = (P.gunLockT || 0) > 0;
  const w = 180, h = 14, x = VW / 2 - w / 2, y = VH - 54;
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
  ctx.fillStyle = 'rgba(60,70,60,0.8)'; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = heat > 0.85 ? '#f44' : heat > 0.5 ? '#fa4' : '#7dff8a'; ctx.fillRect(x, y, w * heat, h);
  ctx.strokeStyle = '#888'; ctx.lineWidth = 1; ctx.strokeRect(x, y, w, h);
  txt(ctx, (P.ac.gunName || 'GUN') + ' HEAT', x + w / 2, y - 6, '#9cf', 'center', 11);
  if (locked && ((W.t * 5) | 0) % 2 === 0) txt(ctx, 'OVERHEAT', x + w / 2, y + h + 14, '#f44', 'center', 13);
}

function drawHeliGunSightHud(ctx, W, P) {
  const mount = (typeof getHeliGunMount === 'function') ? getHeliGunMount(P.ac) : null;
  if (!mount) return;
  const bore = dirScr(P.f);
  const gunDir = (mount.mode !== 'FIXED' && P.heliGunDir) ? P.heliGunDir : P.f;
  const aimPt = dirScr(gunDir);
  const azDeg = ((P.heliGunAz || 0) * R2D);
  const elDeg = ((P.heliGunEl || 0) * R2D);

  // Ka-52 우현 반고정 NPPU-80 마운트: 비대칭 기계적 사격 한계 사각(-2.5°~+9° / -37°~+3.5°)을 HUD에 투영
  if (mount.mode === 'LIMITED_MOUNT') {
    const dirAt = (azD, elD) => {
      const ca = Math.cos(azD * D2R), sa = Math.sin(azD * D2R);
      const ce = Math.cos(elD * D2R), se = Math.sin(elD * D2R);
      const lx = sa * ce, ly = se, lz = ca * ce;
      return V.norm([
        P.r[0] * lx + P.u[0] * ly + P.f[0] * lz,
        P.r[1] * lx + P.u[1] * ly + P.f[1] * lz,
        P.r[2] * lx + P.u[2] * ly + P.f[2] * lz,
      ]);
    };
    const steps = 10;
    const poly = [];
    for (let i = 0; i <= steps; i++) poly.push(dirAt(mount.azMinDeg + (mount.azMaxDeg - mount.azMinDeg) * (i / steps), mount.elMaxDeg));
    for (let i = 1; i <= steps; i++) poly.push(dirAt(mount.azMaxDeg, mount.elMaxDeg + (mount.elMinDeg - mount.elMaxDeg) * (i / steps)));
    for (let i = 1; i <= steps; i++) poly.push(dirAt(mount.azMaxDeg + (mount.azMinDeg - mount.azMaxDeg) * (i / steps), mount.elMinDeg));
    for (let i = 1; i <= steps; i++) poly.push(dirAt(mount.azMinDeg, mount.elMinDeg + (mount.elMaxDeg - mount.elMinDeg) * (i / steps)));
    ctx.save();
    ctx.strokeStyle = P.heliGunClamped ? 'rgba(255, 92, 92, 0.85)' : 'rgba(255, 210, 90, 0.45)';
    ctx.lineWidth = P.heliGunClamped ? 1.8 : 1.2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    let pen = false;
    for (const v of poly) {
      const q = dirScr(v);
      if (!q || Math.abs(q[0] - VW / 2) > VW * 1.6 || Math.abs(q[1] - VH / 2) > VH * 1.6) { pen = false; continue; }
      pen ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]);
      pen = true;
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 시선연동 터렛 / 반고정 마운트 실시간 조준 십자선
  if (mount.mode !== 'FIXED' && aimPt) {
    const col = P.heliGunClamped
      ? '#ff5a5a'
      : P.heliGunSource === 'HMD'
        ? '#55f5ff'
        : P.heliGunTrackTgt
          ? '#6bff8a'
          : '#ffd24a';
    ctx.save();
    ctx.strokeStyle = col;
    ctx.fillStyle = col;
    ctx.lineWidth = 2;
    // 외곽 터렛 브래킷
    const r = 15, g = 6;
    ctx.beginPath();
    ctx.moveTo(aimPt[0] - r, aimPt[1] - g); ctx.lineTo(aimPt[0] - r, aimPt[1] - r); ctx.lineTo(aimPt[0] - g, aimPt[1] - r);
    ctx.moveTo(aimPt[0] + g, aimPt[1] - r); ctx.lineTo(aimPt[0] + r, aimPt[1] - r); ctx.lineTo(aimPt[0] + r, aimPt[1] - g);
    ctx.moveTo(aimPt[0] + r, aimPt[1] + g); ctx.lineTo(aimPt[0] + r, aimPt[1] + r); ctx.lineTo(aimPt[0] + g, aimPt[1] + r);
    ctx.moveTo(aimPt[0] - g, aimPt[1] + r); ctx.lineTo(aimPt[0] - r, aimPt[1] + r); ctx.lineTo(aimPt[0] - r, aimPt[1] + g);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(aimPt[0], aimPt[1], 2.2, 0, Math.PI * 2); ctx.fill();
    // 기수 정면 -> 터렛 편향 연결 점선
    if (bore && (Math.abs(azDeg) > 1.2 || Math.abs(elDeg) > 1.2)) {
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(bore[0], bore[1]);
      ctx.lineTo(aimPt[0], aimPt[1]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;
    }
    const tag = P.heliGunClamped
      ? (mount.mode === 'LIMITED_MOUNT' ? 'NPPU-80 LIMIT' : 'TURRET LIMIT')
      : P.heliGunSource === 'HMD'
        ? (P.heliGunTrackTgt ? 'IHADSS/HMS LOCK' : 'HMD SLAVED')
        : P.heliGunTrackTgt
          ? (mount.mode === 'LIMITED_MOUNT' ? 'GOES-451 TRACK' : 'EO AUTO-TRACK')
          : 'TURRET BORE';
    txt(ctx, tag, aimPt[0], aimPt[1] - 22, col, 'center', 11);
    if (P.heliGunTrackTgt && P.heliGunTrackTgt.alive && P.heliGunTrackTgt.pos) {
      const td = V.dist(P.pos, P.heliGunTrackTgt.pos);
      const ts = proj(P.heliGunTrackTgt.pos);
      if (ts) {
        ctx.strokeStyle = 'rgba(107,255,138,0.75)';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(ts[0] - 11, ts[1] - 11, 22, 22);
      }
      txt(ctx, `${td.toFixed(0)}m`, aimPt[0], aimPt[1] + 28, col, 'center', 11);
    }
    ctx.restore();
  } else if (mount.mode === 'FIXED' && bore) {
    // 수송헬기 고정 건포드 정면 조준 십자
    ctx.save();
    ctx.strokeStyle = '#ffd24a';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(bore[0] - 16, bore[1]); ctx.lineTo(bore[0] - 5, bore[1]);
    ctx.moveTo(bore[0] + 5, bore[1]); ctx.lineTo(bore[0] + 16, bore[1]);
    ctx.moveTo(bore[0], bore[1] - 16); ctx.lineTo(bore[0], bore[1] - 5);
    ctx.moveTo(bore[0], bore[1] + 5); ctx.lineTo(bore[0], bore[1] + 16);
    ctx.stroke();
    ctx.restore();
  }

  // 하단 기총 마운트/고증 상태 배너
  const azStr = `${azDeg >= 0 ? '+' : ''}${azDeg.toFixed(0)}°`;
  const elStr = `${elDeg >= 0 ? '+' : ''}${elDeg.toFixed(0)}°`;
  if (mount.mode === 'HMD_TURRET') {
    const line = P.heliGunClamped
      ? `⚠ ${P.ac.gunName} · ${mount.label} 선회 한계 도달 (±${mount.azMaxDeg}° / +${mount.elMaxDeg}°~${mount.elMinDeg}°)`
      : `${P.ac.gunName} · ${mount.label} [AZ ${azStr} / EL ${elStr}] · Alt+마우스 시선 조준`;
    txt(ctx, line, VW / 2, VH * 0.65, P.heliGunClamped ? '#ff5a5a' : '#7ef3ff', 'center', 12.5);
  } else if (mount.mode === 'LIMITED_MOUNT') {
    const line = P.heliGunClamped
      ? `⚠ ${P.ac.gunName} · NPPU-80 우현 반고정 한계 (${mount.azMinDeg}°~+${mount.azMaxDeg}° / ${mount.elMinDeg}°) — 기수 선회 필요`
      : `${P.ac.gunName} · ${mount.label} [AZ ${azStr} / EL ${elStr}] · 고정밀 저반동 마운트`;
    txt(ctx, line, VW / 2, VH * 0.65, P.heliGunClamped ? '#ff8a4a' : '#ffd24a', 'center', 12.5);
  } else {
    txt(ctx, `${P.ac.gunName} · ${mount.label} (터렛 미탑재 — 기수 직접 조준)`, VW / 2, VH * 0.65, '#ffd24a', 'center', 12.5);
  }
}

function drawGunSight(ctx, W) {
  const P = W.player;
  if (P && P.alive && P.wsel === 4 && P.ac && P.ac.isHeli) {
    drawHeliGunSightHud(ctx, W, P);
  }
  const s = gunLeadSolution(W, P); if (!s) return;
  const tgt = proj(s.e.pos), bore = dirScr(P.f);
  if (!s.inRange) {
    if (s.d < s.range * GUN_SIGHT.holdWarn) txt(ctx, `GUN LOCK ${s.e.kind === 'bomber' ? 'BMB' : s.e.code || 'ESC'}  ${(s.d / 1000).toFixed(1)}km - ${s.range}m 이내로 접근`, VW / 2, VH * 0.62, '#9cf', 'center', 14);
    return;
  }
  const pip = proj(s.aimPoint);
  const assist = (typeof calcPlayerGunAimAssist === 'function') ? calcPlayerGunAimAssist(W, P) : null;
  const assistOn = !!(assist && assist.active);
  const col = s.onTarget ? '#3f3' : assistOn ? '#5ff' : '#ffd24a';
  if (!pip) { txt(ctx, 'GUN CUE: 표적 방향으로 선회', VW / 2, VH * 0.62, col, 'center', 14); return; }
  ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(pip[0], pip[1], 16, 0, 7); ctx.stroke();                                          // 피퍼 링
  ctx.beginPath(); ctx.arc(pip[0], pip[1], 2, 0, 7); ctx.fill();
  for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { ctx.beginPath(); ctx.moveTo(pip[0] + dx * 16, pip[1] + dy * 16); ctx.lineTo(pip[0] + dx * 24, pip[1] + dy * 24); ctx.stroke(); }
  // 근거리 기총 소프트 에임보정(±4.2° 이내) 활성 시 피퍼 외곽에 시안색 보정 원호 표시
  if (assistOn) {
    ctx.save();
    ctx.strokeStyle = s.onTarget ? 'rgba(90,255,150,0.85)' : 'rgba(90,245,255,0.78)';
    ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(pip[0], pip[1], 22, -Math.PI * 0.28, Math.PI * 0.28); ctx.stroke();
    ctx.beginPath(); ctx.arc(pip[0], pip[1], 22, Math.PI * 0.72, Math.PI * 1.28); ctx.stroke();
    ctx.restore();
  }
  if (tgt && !s.onTarget) { ctx.globalAlpha = 0.5; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(pip[0], pip[1]); ctx.lineTo(tgt[0], tgt[1]); ctx.stroke(); ctx.globalAlpha = 1; } // 피퍼-표적 연결선
  if (bore && !s.onTarget) { ctx.globalAlpha = 0.35; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(bore[0], bore[1]); ctx.lineTo(pip[0], pip[1]); ctx.stroke(); ctx.globalAlpha = 1; } // 기수 -> 피퍼 유도선
  txt(ctx, s.onTarget ? (assistOn ? 'FIRE · ASSIST' : 'FIRE') : (assistOn ? `ASSIST ${s.errDeg.toFixed(1)}°` : `AIM ${s.errDeg.toFixed(1)}°`), pip[0], pip[1] + 40, col, 'center', 14);
  txt(ctx, `GUN ${s.d.toFixed(0)}m  TOF ${s.tof.toFixed(1)}s${s.impactSpd ? ` · ${Math.round(s.impactSpd)}m/s` : ''}`, pip[0], pip[1] - 32, col, 'center', 12);
}

// 광학 위장(XFA-33) 상태줄: ACTIVE / OFF(사유·남은 시간·피해 +50%) / STBY · 송신기 종류와 거리 (sim/optical_camo.js getOpticalCamoHudInfo)
function drawOpticalCamoHud(ctx, W, P) {
  if (!P || !P.alive || !P.ac || !P.ac.opticalCamo || typeof getOpticalCamoHudInfo !== 'function') return;
  const info = getOpticalCamoHudInfo(W, P);
  if (!info || !info.show) return;
  txt(ctx, info.text, VW / 2, VH * 0.17, info.col, 'center', 13);
  if (info.active) {
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 255, 220, 0.30)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 10]);
    ctx.strokeRect(14, 14, VW - 28, VH - 28);
    ctx.setLineDash([]);
    ctx.restore();
  }
}

// XFA-33A HPM: 내 마이크로파탄이 적 기체에 부착해 있으면 가장 가까운 부착탄의 남은 시간을 표시 (무장 선택과 무관)
function drawHpmAttachHud(ctx, W, P) {
  if (!P || !P.alive || typeof getPlayerHpmAttached !== 'function') return;
  const L = getPlayerHpmAttached(W, P);
  if (!L.length) return;
  let best = null, bd = Infinity;
  for (const m of L) { const d = m.hpmAttached.tgt && m.hpmAttached.tgt.pos ? V.dist(m.hpmAttached.tgt.pos, P.pos) : Infinity; if (d < bd) { bd = d; best = m; } }
  if (!best) return;
  const rem = Math.max(0, HPM_SPEC.attachT - best.hpmAttached.t);
  txt(ctx, `HPM 부착 ${rem.toFixed(1)}s`, VW / 2, VH * 0.64 + 20, '#c9a2ff', 'center', 14);
}

function drawAgmReticle(ctx, W) {
  const P = W.player;
  // Slot 0: XFA-33B LSWM (MPBM과 같은 조준 표시 방식)
  if (P && P.alive && P.wsel === 0 && P.ac && P.ac.xfa33Lswm && typeof getLswmState === 'function' && typeof isSlotWeaponActive === 'function' && isSlotWeaponActive(P, 0, 'LSWM')) {
    const LS = typeof LSWM_SPEC !== 'undefined' ? LSWM_SPEC : { name: 'LSWM', range: 62000, blastRadius: 520 };
    const ls = getLswmState(P);
    const tgt = typeof findPlayerLswmTarget === 'function' ? findPlayerLswmTarget(W, P) : null;
    const col = ls.ammo <= 0 ? '#fa4' : tgt ? '#ff7a3c' : '#ffd24a';
    if (tgt && tgt.pos) {
      const s = proj(tgt.pos);
      if (s) {
        ctx.strokeStyle = col; ctx.lineWidth = 2.2;
        ctx.strokeRect(s[0] - 20, s[1] - 20, 40, 40);
        ctx.beginPath(); ctx.arc(s[0], s[1], 28, 0, 7); ctx.stroke();
        txt(ctx, `LSWM LOCK [${tgt.name || tgt.callsign || 'TGT'}] ${(V.dist(tgt.pos, P.pos) / 1000).toFixed(1)}km (BLAST ${LS.blastRadius}m)`, s[0], s[1] - 30, col, 'center', 12);
      }
    }
    const lsTxt = ls.ammo <= 0
      ? `${LS.name} RELOADING... (${Math.max(0, ls.reloadT).toFixed(1)}s)`
      : tgt
        ? `${LS.name} x${ls.ammo} LOCKED [${tgt.name || tgt.callsign || 'TGT'}] — 좌클릭 발사 (반경 ${LS.blastRadius}m 광역 충격파)`
        : `${LS.name} x${ls.ammo} READY — 전방 ${(LS.range / 1000).toFixed(0)}km 공중·지상 표적을 바라보거나 맵(M) 좌표를 지정해 발사하세요`;
    txt(ctx, lsTxt, VW / 2, VH * 0.64, col, 'center', 14);
    return;
  }
  // Slot 0: EA-36 IEWS(가동 시간·충전·재사용) / 4AAM(선택 표적 최대 4기 락 박스 · 탄수 · 재충전)
  if (P && P.alive && P.wsel === 0 && P.ac && P.ac.ea36Specials && typeof getEa36SpState === 'function' && typeof isSlotWeaponActive === 'function') {
    const es = getEa36SpState(P);
    if (es && isSlotWeaponActive(P, 0, 'IEWS')) {
      const IS = IEWS_SPEC, I = es.iews;
      const rdy = getIewsReadyCount(W, P);
      const nextT = rdy < IS.charges ? Math.max(0, Math.min(...I.ready.filter((r) => r > W.t)) - W.t) : 0;
      const col = I.t > 0 ? '#55d8ff' : rdy > 0 ? '#9fe0ff' : '#888';
      const s = I.t > 0
        ? `IEWS ACTIVE ${I.t.toFixed(0)}s — ECM + ESM 반경 ${(IS.range / 1000).toFixed(0)}km (적 락온·미사일 유도 저하 / 아군 레이더·미사일 강화) · 충전 ${rdy}/${IS.charges}`
        : rdy > 0
          ? `IEWS READY ${rdy}/${IS.charges} — 좌클릭 또는 [J] 가동 (${IS.duration}초 · 반경 ${(IS.range / 1000).toFixed(0)}km)`
          : `IEWS 재충전 대기 (${nextT.toFixed(0)}s) · 충전 0/${IS.charges}`;
      txt(ctx, s, VW / 2, VH * 0.64, col, 'center', 14);
      return;
    }
    if (es && isSlotWeaponActive(P, 0, '4AAM')) {
      const AS = EA36_AAM4_SPEC, A = es.aam4;
      const tgts = A.queue.length ? A.queue.map((q) => q.tgt).filter((t) => t && t.alive) : getAam4Targets(W, P, Math.min(AS.maxTargets, Math.max(0, A.ammo)));
      const col = A.ammo <= 0 ? '#888' : tgts.length ? '#5cf' : '#ffd24a';
      tgts.forEach((t, i) => {
        const sp = proj(t.pos);
        if (!sp) return;
        ctx.strokeStyle = col; ctx.lineWidth = 2.0;
        ctx.strokeRect(sp[0] - 16, sp[1] - 16, 32, 32);
        ctx.beginPath(); ctx.moveTo(sp[0] - 22, sp[1]); ctx.lineTo(sp[0] - 16, sp[1]); ctx.moveTo(sp[0] + 16, sp[1]); ctx.lineTo(sp[0] + 22, sp[1]); ctx.stroke();
        txt(ctx, `${i + 1}`, sp[0] + 20, sp[1] - 18, col, 'left', 12);
      });
      const regenTxt = A.ammo < AS.mag && A.regenT > 0 ? ` · +1 ${Math.ceil(A.regenT)}s` : '';
      const s = A.queue.length
        ? `4AAM SALVO — ${A.queue.length}발 순차 발사 중`
        : A.ammo <= 0
          ? `4AAM 재충전 중 (+1 ${Math.max(0, A.regenT).toFixed(1)}s)`
          : tgts.length
            ? `4AAM x${A.ammo} LOCK ${tgts.length}/${Math.min(AS.maxTargets, A.ammo)} — 좌클릭 표적당 1발 (AIM-120D)${regenTxt}`
            : `4AAM x${A.ammo} — 레이더 추적 표적 없음 (R키 TWS로 표적 획득)${regenTxt}`;
      txt(ctx, s, VW / 2, VH * 0.64, col, 'center', 14);
      return;
    }
  }
  // Slot 0: XFA-33A HPM 마이크로파탄 (레이더 표적 박스 · 거리 · 탄수 · 재장전 · 송신기 상태)
  if (P && P.alive && P.wsel === 0 && P.ac && P.ac.xfa33Hpm && typeof getHpmState === 'function' && typeof isSlotWeaponActive === 'function' && isSlotWeaponActive(P, 0, 'HPM')) {
    const HS = HPM_SPEC, st = getHpmState(P);
    const tgt = findPlayerHpmTarget(W, P);
    const tx = st.tx || (typeof getCamoTransmitterStatus === 'function' ? getCamoTransmitterStatus(W, P) : { ok: false, reason: '' });
    const dist = tgt ? V.dist(tgt.pos, P.pos) : 0;
    const inRange = !!tgt && dist <= HS.range;
    const ready = tx.ok && st.ammo > 0;
    const col = !ready ? '#888' : !tgt ? '#ffd24a' : inRange ? '#c9a2ff' : '#ffb347';
    const nm = tgt ? (tgt.callsign || tgt.name || tgt.code || 'TGT') : '';
    if (tgt) {
      const sp = proj(tgt.pos);
      if (sp) {
        ctx.strokeStyle = col; ctx.lineWidth = 2.2;
        ctx.strokeRect(sp[0] - 20, sp[1] - 20, 40, 40);
        ctx.beginPath(); ctx.arc(sp[0], sp[1], 28, 0, 7); ctx.stroke();
        txt(ctx, `HPM [${nm}] ${(dist / 1000).toFixed(1)}km${inRange ? '' : ' · 사거리 밖'}`, sp[0], sp[1] - 34, col, 'center', 12);
      }
    }
    const txTxt = tx.ok ? `송신기 ${(tx.dist / 1000).toFixed(1)}km OK` : `송신기 사용 불가(${tx.reason || ''})`;
    const s = st.ammo <= 0
      ? `HPM 재장전 ${Math.max(0, st.reloadT).toFixed(0)}s · ${txTxt}`
      : tgt
        ? `HPM x${st.ammo} · ${txTxt} — 좌클릭 발사 (발사 후 락 유지 불필요 · ${HS.attachR}m 이내 부착 · ${HS.attachT.toFixed(0)}초)`
        : `HPM x${st.ammo} · ${txTxt} — 레이더 표적 없음 (R키로 적 항공기 추적)`;
    txt(ctx, s, VW / 2, VH * 0.64, col, 'center', 14);
    return;
  }
  // Slot 0: FA-36 HPAA(IR 시커 원은 drawSeeker가 그림) / SOD(지상 탄착 마커는 drawCcip가 그림) 상태 표시
  if (P && P.alive && P.wsel === 0 && P.ac && P.ac.fa36Specials && typeof getFa36SpState === 'function' && typeof isSlotWeaponActive === 'function') {
    const fs = getFa36SpState(P);
    if (isSlotWeaponActive(P, 0, 'HPAA')) {
      const H = fs.hpaa;
      const t = P.irTgt && P.irTgt.alive ? P.irTgt : null;
      const col = H.reloadT > 0 ? '#888' : t ? '#ff9a3c' : '#ffdf78';
      const s = H.reloadT > 0
        ? `HPAA RELOADING (${H.reloadT.toFixed(1)}s)`
        : t
          ? `HPAA x${H.ammo} IR LOCK [${t.callsign || t.code || 'TGT'} · ${(V.dist(t.pos, P.pos) / 1000).toFixed(1)}km] — 좌클릭 발사`
          : `HPAA x${H.ammo} READY — 시커 원 안에 표적을 넣어 IR 락온하세요 (마하 2 지속추진 · 피해 2배 · 재추적)`;
      txt(ctx, s, VW / 2, VH * 0.64, col, 'center', 14);
      return;
    }
    if (isSlotWeaponActive(P, 0, 'SOD')) {
      const D = fs.sod, S = FA36_SOD_SPEC;
      const tgt = (P.gmtiLock && P.gmtiLock.alive) ? P.gmtiLock : null;
      const sol = D.sol || (typeof computeSodSolution === 'function' ? computeSodSolution(W, P, tgt) : null);
      let s, col = '#ff7ad9';
      if (D.msl && D.msl.alive) {
        const Z = D.msl.sod;
        s = `SOD 비행 중 — 표적까지 ${sol ? (sol.distH / 1000).toFixed(1) : '?'}km · 자탄 ${Z.released}/${S.count} 살포 · 재장전 ${Math.ceil(Math.max(0, D.reloadT))}s`;
        col = '#5dff8a';
      } else if (D.reloadT > 0) {
        s = `SOD RELOADING (${D.reloadT.toFixed(1)}s)`; col = '#888';
      } else if (!tgt) {
        s = `SOD x${D.ammo} — GMTI 락온 필요 (R키로 지상/해상 표적 락온) · 사거리 ${S.minRangeM / 1000}~${S.maxRangeM / 1000}km`; col = '#fa4';
      } else if (sol) {
        s = `SOD x${D.ammo} GMTI [${tgt.name || tgt.callsign || 'GROUND'} · ${(sol.distH / 1000).toFixed(1)}km]`
          + (sol.inRange ? ' — 좌클릭 발사 (순항 비행 후 표적 상공에서 자탄 살포)' : ` — 사거리 ${S.minRangeM / 1000}~${S.maxRangeM / 1000}km 필요`);
        col = sol.inRange ? '#ff7ad9' : '#fa4';
      } else {
        s = `SOD x${D.ammo}`;
      }
      txt(ctx, s, VW / 2, VH * 0.64, col, 'center', 14);
      return;
    }
  }
  // Slot 5: 다연장 무유도 로켓 포드(Hydra-70 / S-8KOM) CCIP 탄착 조준 레티클
  if (P.wsel === 5 && P.alive && P.hasRocket && (typeof isSlotWeaponActive !== 'function' || isSlotWeaponActive(P, 5, 'ROCKET'))) {
    const rSpec = typeof rocketSpec === 'function' ? rocketSpec(P) : { name: 'Hydra-70', radius: 14, range: 5200 };
    const ccip = typeof calcRocketCcip === 'function' ? calcRocketCcip(W, P) : null;
    if (ccip && ccip.pos) {
      const s = proj(ccip.pos);
      const dk = (ccip.dist / 1000).toFixed(1);
      if (s) {
        ctx.save();
        ctx.strokeStyle = ccip.inRange ? '#ffdf78' : '#fa6'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(s[0], s[1], 14, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(s[0] - 22, s[1]); ctx.lineTo(s[0] - 6, s[1]);
        ctx.moveTo(s[0] + 6, s[1]); ctx.lineTo(s[0] + 22, s[1]);
        ctx.moveTo(s[0], s[1] - 22); ctx.lineTo(s[0], s[1] - 6);
        ctx.moveTo(s[0], s[1] + 6); ctx.lineTo(s[0], s[1] + 22);
        ctx.stroke();
        ctx.fillStyle = '#ffdf78'; ctx.beginPath(); ctx.arc(s[0], s[1], 2.5, 0, Math.PI * 2); ctx.fill();
        txt(ctx, `${rSpec.name} CCIP ${dk}km`, s[0], s[1] - 24, ccip.inRange ? '#ffdf78' : '#fa6', 'center', 12);
        ctx.restore();
      }
    }
    txt(ctx, `${rSpec.name} x${P.st.rocket || 0}  |  좌클릭 홀드 연사 (9발/초 · 폭발반경 ${rSpec.radius || 14}m)`, VW / 2, VH * 0.65, '#ffdf78', 'center', 13);
    return;
  }
  // Slot 6: 9K121 Vikhr-1 SOLT-25 ±45° 짐벌 레이저 빔라이딩 HUD (선택 중이거나 비행 중인 Vikhr 존재 시)
  const activeVikhr = (W.vikhrs || []).find((v) => v.alive && v.owner === P && v.beamMode === 'LOCKED');
  const vikhrSelected = P.wsel === 6 && P.alive && P.hasVikhr && (typeof isSlotWeaponActive !== 'function' || isSlotWeaponActive(P, 6, 'VIKHR'));
  if ((vikhrSelected || activeVikhr) && P.alive) {
    const vSpec = typeof VIKHR !== 'undefined' ? VIKHR : { name: '9K121 Vikhr-1', gimbalDeg: 45, range: 11000, beamBreakT: 1.2 };
    const tgtPos = activeVikhr ? activeVikhr.targetPt : (P.vikhrTgt ? P.vikhrTgt.pos : null);
    const isAirTgt = activeVikhr ? !!activeVikhr.isAir : !!(P.vikhrTgt && P.vikhrTgt.isAir);
    if (tgtPos) {
      const s = proj(tgtPos);
      const dk = (V.dist(tgtPos, P.pos) / 1000).toFixed(1);
      const ang = V.angle(V.norm(V.sub(tgtPos, P.pos)), P.f) * R2D;
      const inGimbal = ang <= (vSpec.gimbalDeg || 45);
      const col = !inGimbal ? '#ff4a4a' : activeVikhr ? '#7dff8a' : '#55ffff';
      if (s) {
        ctx.save();
        ctx.strokeStyle = col; ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(s[0], s[1] - 18); ctx.lineTo(s[0] + 18, s[1]);
        ctx.lineTo(s[0], s[1] + 18); ctx.lineTo(s[0] - 18, s[1]);
        ctx.closePath(); ctx.stroke();
        txt(ctx, `VIKHR ${isAirTgt ? '[AIR PROX]' : '[GND]'} ${dk}km`, s[0], s[1] - 24, col, 'center', 12);
        ctx.restore();
      }
      const laseTxt = activeVikhr
        ? (inGimbal
          ? `${(P.ac.key === 'su25sm3' ? 'SHKVAL' : 'SOLT-25')} LASE ● ${ang.toFixed(0)}° / ±${vSpec.gimbalDeg || 45}° [BEAM RIDING LOCK]`
          : `⚠ ${(P.ac.key === 'su25sm3' ? 'SHKVAL' : 'SOLT-25')} GIMBAL EXCEEDED (${ang.toFixed(0)}° > ${vSpec.gimbalDeg || 45}°) — 복귀 필요 (${Math.max(0, (vSpec.beamBreakT || 1.2) - (activeVikhr.beamLostT || 0)).toFixed(1)}s)`)
        : `${(P.ac.key === 'su25sm3' ? 'SHKVAL' : 'SOLT-25')} READY · ${vSpec.name} x${P.st.vikhr || 0} [${ang.toFixed(0)}° / ±${vSpec.gimbalDeg || 45}° · ${dk}km] — 좌클릭 발사`;
      txt(ctx, laseTxt, VW / 2, VH * 0.65, col, 'center', 13);
    } else if (vikhrSelected) {
      txt(ctx, `${(P.ac.key === 'su25sm3' ? 'SHKVAL' : 'SOLT-25')} SEARCH · ${vSpec.name} x${P.st.vikhr || 0} (전방 ±${vSpec.gimbalDeg || 45}° · ${(vSpec.range || 11000) / 1000}km 내 지상표적/드론·저속기 자동 포착)`, VW / 2, VH * 0.65, '#ffd24a', 'center', 13);
    }
    if (vikhrSelected) return;
  }
  if (P.wsel === 6 && P.alive && (typeof isAsrocActiveOnSlot6 === 'function' ? isAsrocActiveOnSlot6(P) : (P.hasAsroc && !P.hasAdmm))) {
    const pt = P.asrocPt;
    if (!pt) return;
    const sub = W.sub;
    const detected = !!(sub && sub.detected);
    const dSub = (sub && sub.alive && detected) ? Math.hypot(sub.pos[0] - pt[0], sub.pos[2] - pt[2]) : Infinity;
    const inAcq = detected && dSub <= TORPEDO_SPEC.acqRadius;
    const col = P.asrocCd > 0 ? '#fa4' : inAcq ? '#3f3' : '#ffd24a';
    const s = proj(pt);
    if (s) {
      ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.strokeRect(s[0] - 18, s[1] - 18, 36, 36);
      const asrocMsg = P.asrocCd > 0
        ? `VL-ASROC RELOADING (${P.asrocCd.toFixed(1)}s)`
        : !detected
          ? `VL-ASROC DROP ZONE (잠수함 위치 미확정 — 자기탐색장치로 먼저 탐색하십시오)`
          : `VL-ASROC DROP ZONE (${inAcq ? '잠수함 음향포착 범위 내!' : '잠수함 거리 ' + (dSub / 1000).toFixed(1) + 'km'})`;
      txt(ctx, asrocMsg, s[0], s[1] - 24, col, 'center', 12);
    }
    txt(ctx, `AN/ASQ-233 VL-ASROC 유도장비 x${P.st.asroc}  |  외곽 아군 구축함 VLS 화력지원 호출 (좌클릭 또는 맵 M키 핑 지정)`, VW / 2, VH * 0.65, col, 'center', 14);
    return;
  }
  if (P.wsel === 6 && (typeof isAdmmActiveOnSlot6 === 'function' ? isAdmmActiveOnSlot6(P) : P.hasAdmm) && P.alive) {
    const SPEC = (P.hasBmlu && typeof BMLU_SPEC !== 'undefined') ? BMLU_SPEC : ADMM_SPEC;
    const mCol = P.hasBmlu ? '#ff9a3c' : '#ff4a6a';
    const locks = P.admmLocks || [];
    let totalAlloc = 0;
    for (const lk of locks) {
      totalAlloc += lk.count;
      const s = proj(lk.e.pos);
      if (!s) continue;
      ctx.strokeStyle = mCol; ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(s[0], s[1] - 18); ctx.lineTo(s[0] + 18, s[1]);
      ctx.lineTo(s[0], s[1] + 18); ctx.lineTo(s[0] - 18, s[1]);
      ctx.closePath(); ctx.stroke();
      txt(ctx, `${SPEC.name} x${lk.count} [${Math.ceil(lk.e.hp)}HP]`, s[0], s[1] - 24, mCol, 'center', 12);
    }
    const statusStr = P.st.admm <= 0
      ? `${SPEC.name} RELOADING... (${Math.max(0, P.admmRegenT).toFixed(1)}s)`
      : locks.length
        ? `${SPEC.name} MULTI-LOCK: ${locks.length} TARGETS / ${totalAlloc} MISSILES ALLOCATED (DMG ${SPEC.dmg}/ea) — 좌클릭 일제 콜드런치 발사!${P.hasBmlu ? ' (1회 살보 후 35s 장전)' : ''}`
        : `${SPEC.name} READY (${P.st.admm}/${SPEC.maxLocks}) — 전방 ±${SPEC.fovDeg}° (${SPEC.range / 1000}km) 내 적 표적을 조준하세요`;
    txt(ctx, statusStr, VW / 2, VH * 0.64, P.st.admm <= 0 ? '#fa4' : locks.length ? mCol : '#8de4ff', 'center', 14);
    return;
  }
  if (P.wsel === 7 && P.hasUav45 && P.alive && (typeof isSlotWeaponActive !== 'function' || isSlotWeaponActive(P, 7, 'UAV45'))) {
    const activeUavs = (W.wingmen || []).filter((w) => w.alive && w.isUav45);
    const isX40Tls = P.uavType === 'x40tls' || (P.ac && P.ac.key === 'x40');
    const isRavenPlsl = P.uavType === 'raven_plsl' || (P.ac && P.ac.key === 'adf11f');
    const uavTxt = isRavenPlsl
      ? (P.st.uav45 > 0
          ? `PLSL Weapon UAV x${P.st.uav45} READY — 좌클릭 사출 (HP 52 · 34G · 2,600 m/s 펄스 레이저 4연사 자율 교전)`
          : `PLSL WEAPON UAV AUTONOMOUS HUNT (${activeUavs.length}기 교전 중)  [${activeUavs.map((u) => u.code + ' HP:' + Math.ceil(u.hp) + ' PLSL:' + u.st.gun).join(' / ')}]`)
      : isX40Tls
      ? (P.st.uav45 > 0
          ? `X-40 TLS UAV x${P.st.uav45} READY — 좌클릭 사출 (HP 45 · 32G · 장탄 무제한 저출력 TLS 65 DPS 자율 교전!)`
          : `X-40 TLS UAV AUTONOMOUS HUNT (${activeUavs.length}기 교전 중)  [${activeUavs.map((u) => u.code + ' HP:' + Math.ceil(u.hp) + ' TLS:' + (u.uavTls && u.uavTls.activeT > 0 ? 'FIRE' : u.uavTls && u.uavTls.cd > 0 ? u.uavTls.cd.toFixed(1) + 's' : '∞')).join(' / ')}]`)
      : (P.st.uav45 > 0
          ? `UAV-45 Malebolge x${P.st.uav45} READY — 좌클릭 사출 (명령 무관 사출 직후 시야 내 첫 적부터 자율 추적·격멸!)`
          : `UAV-45 AUTONOMOUS HUNT (${activeUavs.length}기 자율 교전 중)  [${activeUavs.map((u) => u.code + ' HP:' + Math.ceil(u.hp) + ' G:' + u.st.gun + ' F:' + Math.round(u.fuel) + 'lb').join(' / ')}]`);
    txt(ctx, uavTxt, VW / 2, VH * 0.64, isRavenPlsl ? '#55ffff' : isX40Tls ? '#ff7a9a' : '#6cf', 'center', 14);
    return;
  }
  if (P.wsel === 0 && (P.hasTls || (P.ac && P.ac.hasTls)) && P.alive && (typeof isSlotWeaponActive !== 'function' || isSlotWeaponActive(P, 0, 'TLS'))) {
    const TSPEC = typeof ADFX_TLS_SPEC !== 'undefined' ? ADFX_TLS_SPEC : { name: 'ZOI-TLS 레이저', range: 28000, chargeT: 1.0, fireT: 4.0, gimbalDeg: 45 };
    const tls = P.tls || { state: 'IDLE', timer: 0, cd: 0 };
    const lockTgt = (tls.lockTgt && tls.lockTgt.alive) ? tls.lockTgt : (typeof findPlayerTlsTarget === 'function' ? findPlayerTlsTarget(W, P) : null);
    const podPos = (typeof getTlsEmitterPos === 'function')
      ? getTlsEmitterPos(P)
      : V.add(P.pos, V.add(V.mul(P.u, 1.35), V.mul(P.f, 1.5)));
    const aimDir = (tls.state === 'CHARGE' || tls.state === 'FIRE') ? tls.aimDir : (lockTgt ? V.norm(V.sub(lockTgt.pos, podPos)) : P.f);
    const pip = lockTgt ? proj(lockTgt.pos) : dirScr(aimDir);
    const col = tls.cd > 0 ? '#888' : tls.state === 'FIRE' ? '#ff2255' : tls.state === 'CHARGE' ? '#ff6a8a' : (lockTgt ? '#55ffff' : '#ffd24a');
    if (pip) {
      ctx.strokeStyle = col; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(pip[0], pip[1], 18, 0, 7); ctx.stroke();
      if (lockTgt) {
        ctx.beginPath();
        ctx.moveTo(pip[0], pip[1] - 25); ctx.lineTo(pip[0] + 25, pip[1]);
        ctx.lineTo(pip[0], pip[1] + 25); ctx.lineTo(pip[0] - 25, pip[1]);
        ctx.closePath(); ctx.stroke();
      }
      const tgtName = lockTgt ? (lockTgt.callsign || lockTgt.name || lockTgt.code || 'TGT') : '';
      const dKm = lockTgt ? (V.dist(lockTgt.pos, P.pos) / 1000).toFixed(1) : '0.0';
      const statusTxt = tls.cd > 0
        ? `${TSPEC.name} COOLING (${tls.cd.toFixed(1)}s)`
        : tls.state === 'FIRE'
          ? `${TSPEC.name} AUTO-TRACKING BEAM [${tls.timer.toFixed(1)}s] ${lockTgt ? '→ ' + tgtName + ' (' + Math.ceil(lockTgt.hp) + 'HP)' : ''}`
          : tls.state === 'CHARGE'
            ? `${TSPEC.name} CHARGING ${tls.timer.toFixed(2)}s ${lockTgt ? '[LOCKED: ' + tgtName + ']' : '[BORESIGHT]'}`
            : lockTgt
              ? `${TSPEC.name} GIMBAL LOCK [${tgtName} · ${dKm}km / ±${TSPEC.gimbalDeg || 45}° 자동유도] — 좌클릭 레이저 발사!`
              : `${TSPEC.name} READY (전방 ±${TSPEC.gimbalDeg || 45}° / ${(TSPEC.range / 1000).toFixed(0)}km 내 표적 자동 짐벌 추적 · 기수 보정)`;
      txt(ctx, statusTxt, pip[0], pip[1] + 38, col, 'center', 13);
    }
    return;
  }
  if (P.wsel === 6 && P.hasMpbm && P.alive && (typeof isMpbmActiveOnSlot6 !== 'function' || isMpbmActiveOnSlot6(P))) {
    const MSPEC = typeof MPBM_SPEC !== 'undefined' ? MPBM_SPEC : { name: 'MPBM (Hypersthene)', range: 42000, blastRadius: 340, reloadT: 24 };
    const tgt = typeof findPlayerMpbmTarget === 'function' ? findPlayerMpbmTarget(W, P) : null;
    const col = P.st.mpbm <= 0 ? '#fa4' : tgt ? '#ff9a3c' : '#ffd24a';
    if (tgt && tgt.pos) {
      const s = proj(tgt.pos);
      if (s) {
        ctx.strokeStyle = col; ctx.lineWidth = 2.2;
        ctx.strokeRect(s[0] - 18, s[1] - 18, 36, 36);
        txt(ctx, `MPBM LOCK [${tgt.name || tgt.callsign || 'TGT'}] ${(V.dist(tgt.pos, P.pos) / 1000).toFixed(1)}km (BLAST ${MSPEC.blastRadius}m)`, s[0], s[1] - 24, col, 'center', 12);
      }
    }
    const mpbmTxt = P.st.mpbm <= 0
      ? `${MSPEC.name} RELOADING... (${Math.max(0, P.mpbmRegenT).toFixed(1)}s)`
      : tgt
        ? `${MSPEC.name} x${P.st.mpbm} LOCKED [${tgt.name || tgt.callsign || 'TGT'}] — 좌클릭 발사 (반경 ${MSPEC.blastRadius}m 광역 화염폭풍!)`
        : `${MSPEC.name} x${P.st.mpbm} READY — 전방 공중·지상 표적을 바라보거나 맵(M) 좌표를 지정해 발사하세요`;
    txt(ctx, mpbmTxt, VW / 2, VH * 0.64, col, 'center', 14);
    return;
  }
  if (P.wsel === 0 && P.ac && P.ac.heliosCore && P.alive && typeof getHeliosMode === 'function' && (typeof isSlotWeaponActive !== 'function' || isSlotWeaponActive(P, 0, 'HELIOS'))) {
    const C = HELIOS_CORE_SPEC;
    const hl = P.hl || { cd: { fan: 0, aegis: 0 }, core: { state: 'IDLE' }, coreHeat: 0 };
    const mode = getHeliosMode(P), M = C.modes[mode.key];
    const isFan = M.key === 'fan';
    const act = isFan ? !!hl.fanFiring : !!(hl.core && hl.core.state === 'ACTIVE' && hl.core.mode === M.key);
    const cdLeft = (hl.coreLockT > 0) ? hl.coreLockT : (isFan ? 0 : ((hl.cd && hl.cd[M.key]) || 0));
    const heatEff = Math.max(hl.coreHeat || 0, (P.gunHeat || 0) * HELIOS_GUN_SPEC.coreCarry);
    const noMargin = !isFan && heatEff + M.heat > 1.0001;
    const col = act ? '#ffd24a' : (cdLeft > 0 || noMargin) ? '#888' : (M.key === 'aegis' ? '#7fe8ff' : '#ffb43a');
    const pip = dirScr(P.f);
    if (pip) {
      ctx.strokeStyle = col; ctx.lineWidth = 2;
      if (M.key === 'fan') {
        const edge = dirScr(V.norm(rotV(P.f, P.u, M.coneDeg * D2R)));
        const rad = edge ? Math.max(20, Math.hypot(edge[0] - pip[0], edge[1] - pip[1])) : 80;
        ctx.setLineDash([10, 6]);
        ctx.beginPath(); ctx.arc(pip[0], pip[1], rad, 0, 7); ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.beginPath(); ctx.arc(pip[0], pip[1], 26, 0, 7); ctx.stroke();
        ctx.beginPath(); ctx.arc(pip[0], pip[1], 38, 0, 7); ctx.stroke();
      }
      ctx.beginPath();
      ctx.moveTo(pip[0] - 16, pip[1]); ctx.lineTo(pip[0] + 16, pip[1]);
      ctx.moveTo(pip[0], pip[1] - 16); ctx.lineTo(pip[0], pip[1] + 16);
      ctx.stroke();
      let st;
      const nFan = (hl.fanTargets || []).length;
      if (act) st = M.key === 'aegis'
        ? `${M.name} ACTIVE ${hl.core.t.toFixed(1)}s — 요격 ${hl.core.kills}기`
        : `${M.name} 조사 중 — 빔 ${nFan}개 · 열 +${Math.round(M.heatPerBeam * nFan * 100)}%/s`;
      else if (hl.coreLockT > 0) st = `HELIOS CORE 과열 — ${hl.coreLockT.toFixed(1)}s`;
      else if (cdLeft > 0) st = `${M.name} 재충전 ${cdLeft.toFixed(1)}s`;
      else if (noMargin) st = `${M.name} 열 용량 부족 (열 ${(heatEff * 100).toFixed(0)}%)`;
      else st = M.key === 'aegis'
        ? `${M.name} READY — ${M.durT}s 미사일 자동 요격 (대공 불가)`
        : `${M.name} READY — 좌클릭 홀드 조사 · ±${M.coneDeg}° · 최대 ${M.maxTargets}표적 · ${M.dps}dps/표적 · 빔당 열 +${Math.round(M.heatPerBeam * 100)}%/s`;
      txt(ctx, st, pip[0], pip[1] + 58, col, 'center', 13);
      // 코어 열 게이지 (기총 열 일부 이월 반영)
      const bw = 150, bh = 8, bx = pip[0] - bw / 2, by = pip[1] + 68;
      ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
      ctx.fillStyle = heatEff > 0.8 ? '#f44' : heatEff > 0.5 ? '#fa4' : '#7dff8a'; ctx.fillRect(bx, by, bw * clamp(heatEff, 0, 1), bh);
      ctx.strokeStyle = '#888'; ctx.lineWidth = 1; ctx.strokeRect(bx, by, bw, bh);
      txt(ctx, `CORE HEAT ${(heatEff * 100).toFixed(0)}% (기총 이월 포함)`, pip[0], by + 20, '#9cf', 'center', 10);
      if (M.key === 'fan') {
        // 조사 범위 표기 + 조사 대상(가까운 순 상위 N개) 순위·거리 표시
        const edge = dirScr(V.norm(rotV(P.f, P.u, M.coneDeg * D2R)));
        const rad = edge ? Math.max(20, Math.hypot(edge[0] - pip[0], edge[1] - pip[1])) : 80;
        txt(ctx, `±${M.coneDeg}° · ${(M.range / 1000).toFixed(0)}km`, pip[0], pip[1] - rad - 8, col, 'center', 11);
        const lst = act ? (hl.fanTargets || []) : ((typeof heliosFanCandidates === 'function') ? heliosFanCandidates(W, P) : []);
        lst.forEach((e, i) => {
          if (!e || !e.alive) return;
          const sp = dirScr(V.norm(V.sub(e.pos, P.pos)));
          if (!sp) return;
          ctx.strokeStyle = act ? '#ffb43a' : '#ffe08a'; ctx.lineWidth = 1.6; ctx.strokeRect(sp[0] - 14, sp[1] - 14, 28, 28);
          txt(ctx, `${i + 1} · ${(V.dist(e.pos, P.pos) / 1000).toFixed(1)}km`, sp[0], sp[1] - 20, act ? '#ffb43a' : '#ffe08a', 'center', 11);
        });
      }
    }
    return;
  }
  if (P.wsel === 0 && (P.hasRailgun || (P.ac && P.ac.hasRailgun)) && P.alive && (typeof isSlotWeaponActive !== 'function' || isSlotWeaponActive(P, 0, 'RAILGUN'))) {
    const RSPEC = (typeof getRailgunSpec === 'function') ? getRailgunSpec(P) : RAILGUN;
    const sttTgt = (typeof getRailgunTarget === 'function') ? getRailgunTarget(W, P, RSPEC) : sttLockedTarget(P);
    const rg = P.rg || { state: 'IDLE', timer: 0, cd: 0 };
    const isMulti = Array.isArray(rg.chargeCds);
    const isMag = RSPEC.magSize > 0;
    const isHold = !!RSPEC.holdCharge;
    const readyCnt = isMag ? (rg.magReloading || rg.cd > 0 ? 0 : (rg.magAmmo != null ? rg.magAmmo : RSPEC.magSize))
      : isMulti ? rg.chargeCds.filter((c) => c <= 0).length : (rg.cd <= 0 ? 1 : 0);
    const totalCnt = isMag ? RSPEC.magSize : (isMulti ? rg.chargeCds.length : 1);
    const remCd = isMulti ? Math.min(...rg.chargeCds) : rg.cd;
    const nextRecov = isMulti && readyCnt < totalCnt ? Math.min(...rg.chargeCds.filter((c) => c > 0)) : 0;
    const aimDir = (rg.state === 'CHARGE' || rg.state === 'PCHARGE' || rg.state === 'HOLD_CHARGE' || rg.state === 'BURST') ? rg.aimDir : (sttTgt ? calcRailgunAimDir(P, sttTgt) : P.f);
    const pip = dirScr(aimDir);
    const tgtDist = sttTgt ? V.dist(sttTgt.pos, P.pos) : 0;
    const inR = sttTgt ? tgtDist <= RSPEC.range : true;
    const liveDmg = (typeof calcRailgunDamageAtDist === 'function' && sttTgt) ? calcRailgunDamageAtDist(RSPEC, tgtDist, false).directDmg : RSPEC.directDmg;
    const col = (isMag && rg.magReloading) || (readyCnt <= 0 && rg.state === 'IDLE')
      ? '#888'
      : (rg.state === 'CHARGE' || rg.state === 'PCHARGE' || rg.state === 'HOLD_CHARGE' || rg.finisherWait)
        ? (rg.chargedShots >= 4 || rg.finisherWait ? '#ff3a3a' : '#ff9a3a')
        : (sttTgt && inR ? '#5cf' : '#ffd24a');
    if (pip) {
      ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(pip[0], pip[1], 18, 0, 7); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(pip[0] - 28, pip[1]); ctx.lineTo(pip[0] - 10, pip[1]);
      ctx.moveTo(pip[0] + 10, pip[1]); ctx.lineTo(pip[0] + 28, pip[1]);
      ctx.moveTo(pip[0], pip[1] - 28); ctx.lineTo(pip[0], pip[1] - 10);
      ctx.moveTo(pip[0], pip[1] + 10); ctx.lineTo(pip[0], pip[1] + 28);
      ctx.stroke();
      const chgTag = isMag
        ? ` [${rg.magAmmo != null ? rg.magAmmo : RSPEC.magSize}/${RSPEC.magSize}]`
        : isMulti ? ` [${readyCnt}/${totalCnt}${nextRecov > 0 ? ' · 충전 ' + nextRecov.toFixed(1) + 's' : ''}]` : '';
      let statusTxt = '';
      const spare = (RSPEC.magCount > 0 && P.st) ? (P.st.rgMags || 0) : 0;
      if (isMag && rg.magDepleted) {
        statusTxt = `${RSPEC.name} — 전 탄창 소진 (기지 재보급 필요)`;
      } else if (isMag && rg.magReloading) {
        statusTxt = `${RSPEC.name}${chgTag} MAG ${RSPEC.magCount > 0 ? 'CHANGE' : 'RELOAD'} (${remCd.toFixed(1)}s)${RSPEC.magCount > 0 ? ` · 예비 탄창 ${spare}` : ''}`;
      } else if (RSPEC.helios) {
        const meetD = (sttTgt && tgtDist <= RSPEC.meetMaxM) ? tgtDist : RSPEC.meetFreeM;
        statusTxt = rg.cd > 0
          ? `${RSPEC.name} 재장전 ${rg.cd.toFixed(1)}s`
          : `${RSPEC.name} ${sttTgt && tgtDist <= RSPEC.meetMaxM ? 'LOCK' : 'FREE'} — ${(meetD / 1000).toFixed(1)}km 교차 폭발 (반경 ${RSPEC.blastR}m · ${RSPEC.blastDmg})`;
      } else if (RSPEC.pellets > 1) {
        statusTxt = `${RSPEC.name}${chgTag} · 예비 탄창 ${spare} — 좌클릭 홀드 연사 (${RSPEC.pellets}산탄 × ${RSPEC.directDmg})`;
      } else if (rg.state === 'HOLD_CHARGE') {
        const stg = rg.chargedShots || 1;
        const pips = `${stg >= 1 ? '●' : '○'}${stg >= 2 ? '●' : '○'}${stg >= 3 ? '●' : '○'}${stg >= 4 ? '+★' : '·○'}`;
        statusTxt = `${RSPEC.name} HOLD [${pips}] — ${stg >= 4 ? '3+1 MAX! 버튼 해제 시 발사' : `${stg}발 장전 (더 누르면 ${stg < 3 ? (stg + 1) + '발' : '3+1'} 장전)`}`;
      } else if (rg.state === 'BURST' && rg.finisherWait) {
        statusTxt = `${RSPEC.name} +1 FINISHER DELAY (${rg.burstT.toFixed(2)}s)`;
      } else if (readyCnt <= 0 && rg.state === 'IDLE') {
        statusTxt = `${RSPEC.name}${chgTag} COOLING (${remCd.toFixed(1)}s)`;
      } else if (rg.state === 'PCHARGE') {
        const tChg = (typeof railPChargeTime === 'function') ? railPChargeTime(rg, RSPEC) : RSPEC.chargeT;
        const fch = clamp((rg.holdT || 0) / Math.max(0.05, tChg), 0, 1);
        const dmgNow = Math.round((RAIL_PCHARGE.minFrac + (1 - RAIL_PCHARGE.minFrac) * fch) * (1 - (rg.dmgPct || 0)) * 100);
        statusTxt = fch >= 1
          ? `${RSPEC.name} FULL CHARGE — 버튼을 놓으면 발사 (피해 ${dmgNow}%)`
          : `${RSPEC.name} CHARGING ${Math.round(fch * 100)}% — 피해 ${dmgNow}% (무장 변경 시 취소)`;
      } else if (rg.state === 'CHARGE') {
        statusTxt = `${RSPEC.name}${chgTag} CHARGING ${rg.timer.toFixed(2)}s (${RSPEC.burstCnt > 1 ? RSPEC.burstCnt + '-BURST' : 'DMG ' + liveDmg})`;
      } else if (RSPEC.multi && rg.state === 'BURST') {
        statusTxt = `${RSPEC.name} 일제사격 ${rg.shotsFired || 0}/${rg.totalBurst || 0}`;
      } else if (RSPEC.multi && RSPEC.lockMode === 'smart') {
        const lk = P.railLocks || [];
        const nShots = lk.reduce((s, x) => s + x.count, 0);
        statusTxt = lk.length
          ? `${RSPEC.name} LOCK ${lk.length}표적 / ${nShots}발 배분 — 좌클릭 홀드 충전 후 해제 시 동시 발사`
          : `${RSPEC.name} — 전방 ±${RSPEC.lockConeDeg}° · ${(RSPEC.range / 1000).toFixed(0)}km 이내 표적 없음`;
      } else if (RSPEC.multi) {
        const mtN = (typeof getRailgunTargets === 'function') ? getRailgunTargets(W, P, RSPEC).length : 0;
        statusTxt = mtN > 0
          ? `${RSPEC.name} TRACK ${mtN}/${RSPEC.multiMax || 6} — 좌클릭: ${mtN}연발 일제사격 (발당 ${RSPEC.directDmg})`
          : `${RSPEC.name} — STT/TWS 락온 표적 필요 (최대 ${RSPEC.multiMax || 6}표적)`;
      } else if (RSPEC.groundTrack) {
        statusTxt = sttTgt
          ? `${RSPEC.name} GROUND LOCK [${(tgtDist / 1000).toFixed(1)}km] — 직격 ${RSPEC.directDmg} + 광역 ${RSPEC.aoeDmg}`
          : `${RSPEC.name} — 지상 표적 없음 (R키 GMTI / TGP / 전방 지상 표적)`;
      } else if (isHold) {
        statusTxt = sttTgt
          ? `${RSPEC.name} LOCK [${(tgtDist / 1000).toFixed(1)}km] — 좌클릭 홀드(1·2·3·+1) 후 해제 발사 (발당 ${RSPEC.directDmg})`
          : `${RSPEC.name} BORESIGHT — 좌클릭 홀드 1→2→3→+1 장전 후 해제 발사`;
      } else if (isMag) {
        const pct = Math.round((liveDmg / Math.max(1, RSPEC.directDmg)) * 100);
        statusTxt = sttTgt
          ? `${RSPEC.name}${chgTag} LOCK [${(tgtDist / 1000).toFixed(1)}km · 위력 ${pct}% / DMG ${liveDmg}] — 1초 속사`
          : `${RSPEC.name}${chgTag} READY (근거리 ${RSPEC.directDmg} → 원거리 ${RSPEC.minDirectDmg} · 전탄 소진 시 ${RSPEC.magReloadT}s 재장전)`;
      } else if (RSPEC.trailDur > 0) {
        statusTxt = sttTgt
          ? `${RSPEC.name} LOCK [${(tgtDist / 1000).toFixed(1)}km] — 직격 ${RSPEC.directDmg} + 광역 ${RSPEC.aoeDmg} + ${RSPEC.trailDur}초 궤적`
          : `${RSPEC.name} BORESIGHT — 광역 ${RSPEC.aoeDmg} + ${RSPEC.trailDur}초 코디움 피해 궤적`;
      } else {
        statusTxt = sttTgt
          ? `${RSPEC.name}${chgTag} LEAD LOCK [${(tgtDist / 1000).toFixed(1)}km / ${(RSPEC.range / 1000).toFixed(0)}km] — ${RSPEC.burstCnt > 1 ? RSPEC.burstCnt + '점사 (발당 ' + RSPEC.directDmg + ')' : 'DMG ' + RSPEC.directDmg}`
          : `${RSPEC.name}${chgTag} BORESIGHT (${RSPEC.burstCnt > 1 ? RSPEC.burstCnt + '점사 · 발당 ' + RSPEC.directDmg : 'DMG ' + RSPEC.directDmg})`;
      }
      if (typeof isPChargeRail === 'function' && isPChargeRail(RSPEC)) {
        if (rg.state === 'IDLE' && readyCnt > 0) statusTxt += ` · 홀드=충전 (탭 ${Math.round(RAIL_PCHARGE.minFrac * 100)}%)`;
        if (rg.state === 'PCHARGE') {
          const tChg2 = railPChargeTime(rg, RSPEC);
          const fch2 = clamp((rg.holdT || 0) / Math.max(0.05, tChg2), 0, 1);
          const bw2 = 130, bx2 = pip[0] - bw2 / 2, by2 = pip[1] + 46;
          ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(bx2 - 1, by2 - 1, bw2 + 2, 9);
          ctx.fillStyle = fch2 >= 1 ? '#7dff8a' : '#ff9a3a'; ctx.fillRect(bx2, by2, bw2 * fch2, 7);
          ctx.strokeStyle = '#888'; ctx.lineWidth = 1; ctx.strokeRect(bx2, by2, bw2, 7);
        }
        if ((rg.dmgPct || 0) > 0) statusTxt += ` [코일 손상 ${Math.round(rg.dmgPct * 100)}%]`;
      }
      txt(ctx, statusTxt, pip[0], pip[1] + 38, col, 'center', 13);
    }
    if (RSPEC.multi && RSPEC.lockMode === 'smart') {
      // 전용 다중 락온: 락온 원(±lockConeDeg) + 표적별 배분 발수 마름모 표시
      const edgeL = dirScr(V.norm(rotV(P.f, P.u, (RSPEC.lockConeDeg || 15) * D2R)));
      const cpt = dirScr(P.f);
      if (edgeL && cpt) {
        ctx.strokeStyle = 'rgba(92, 204, 255, 0.55)'; ctx.lineWidth = 1.2; ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.arc(cpt[0], cpt[1], Math.max(20, Math.hypot(edgeL[0] - cpt[0], edgeL[1] - cpt[1])), 0, 7); ctx.stroke();
        ctx.setLineDash([]);
      }
      for (const lk of (P.railLocks || [])) {
        const s = lk.e && lk.e.alive ? proj(lk.e.pos) : null;
        if (!s) continue;
        ctx.strokeStyle = '#5cf'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(s[0], s[1] - 17); ctx.lineTo(s[0] + 17, s[1]); ctx.lineTo(s[0], s[1] + 17); ctx.lineTo(s[0] - 17, s[1]); ctx.closePath(); ctx.stroke();
        txt(ctx, `×${lk.count}`, s[0], s[1] - 22, '#5cf', 'center', 12);
      }
    } else if (RSPEC.multi && typeof getRailgunTargets === 'function') {
      const mtLst = (rg.state === 'BURST' || rg.state === 'CHARGE') && rg.mtList ? rg.mtList : getRailgunTargets(W, P, RSPEC);
      mtLst.forEach((e, i) => {
        if (!e || !e.alive) return;
        const sp = dirScr(V.norm(V.sub(e.pos, P.pos)));
        if (!sp) return;
        const fired = rg.state === 'BURST' && (rg.mtIdx || 0) > i;
        ctx.strokeStyle = fired ? '#ff9a3a' : '#5cf'; ctx.lineWidth = 1.6;
        ctx.strokeRect(sp[0] - 15, sp[1] - 15, 30, 30);
        txt(ctx, String(i + 1), sp[0], sp[1] - 20, fired ? '#ff9a3a' : '#5cf', 'center', 12);
      });
    }
    return;
  }
  const kh31pActive = P.hasKh31p && ((P.wsel === 6 && (typeof isKh31pActiveOnSlot6 !== 'function' || isKh31pActiveOnSlot6(P))) || (P.wsel === 0 && (typeof getSlotWeaponEntries !== 'function' || !getSlotWeaponEntries(P, 0).length)));
  if (kh31pActive && P.alive) {
    const S = armSpec(P);
    const cx = VW / 2, cy = VH / 2, em = P.armTgt;
    const col = em ? '#3f3' : '#fa4';
    ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 24, 0, 7); ctx.stroke();
    if (em) {
      const s = proj(em.pos), dk = (V.dist(em.pos, P.pos) / 1000).toFixed(1);
      const tName = em.name || (em.kind ? em.kind.toUpperCase() : 'TGT');
      if (s) {
        ctx.strokeStyle = '#3f3'; ctx.lineWidth = 2.5;
        ctx.strokeRect(s[0] - 18, s[1] - 18, 36, 36);
        txt(ctx, `${P.hasAargm ? 'AARGM-ER' : 'ARM'} LOCK [${tName}] ${dk}km`, s[0], s[1] + 32, '#3f3', 'center', 13);
      }
      txt(ctx, `${S.name} READY: ${tName} 표적 포착 (${dk}km) - 좌클릭 발사`, cx, cy + 44, '#3f3', 'center', 14);
    } else {
      txt(ctx, P.hasAargm
        ? `${S.name}: 전방 ±65° 내 적 함선·지상표적을 바라보거나 전술 맵(M)에서 좌표를 지정하세요`
        : `${S.name}: 적 SAM/함선 레이더가 나를 락온(LOCK)하거나 미사일 유도 중일 때 발사 가능`, cx, cy + 44, '#fa4', 'center', 14);
    }
    return;
  }
  // LANTIRN 타게팅 포드(hasTgp): 5번(폭탄)이나 4번(기관포) 선택 중에도 포드가 물고 있는 표적에 [TGP] 다이아몬드 마커를 표시
  if (P.ac && P.ac.hasTgp && P.tgpPt && P.alive && P.wsel !== 6) {
    const ts = proj(P.tgpPt);
    if (ts) {
      const td = (V.dist(P.tgpPt, P.pos) / 1000).toFixed(1);
      ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = 2;
      ctx.strokeRect(ts[0] - 11, ts[1] - 11, 22, 22);
      txt(ctx, `TGP [${P.tgpMode}] ${td}km`, ts[0], ts[1] + 24, '#7dff8a', 'center', 11);
    }
  }
  if (P.wsel !== 6 || !P.hasAgm || !P.alive || (typeof isAgmActiveOnSlot6 === 'function' && !isAgmActiveOnSlot6(P))) return;
  const cx = VW / 2, cy = VH / 2, ok = P.agmPt && P.agmDist <= agmSpec(P).range, col = ok ? '#3f3' : '#fa4';
  ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath();
  ctx.moveTo(cx - 20, cy); ctx.lineTo(cx - 8, cy); ctx.moveTo(cx + 8, cy); ctx.lineTo(cx + 20, cy);
  ctx.moveTo(cx, cy - 20); ctx.lineTo(cx, cy - 8); ctx.moveTo(cx, cy + 8); ctx.lineTo(cx, cy + 20);
  ctx.stroke();
  if (P.agmPt) {
    const s = proj(P.agmPt);
    if (s) { ctx.strokeStyle = col; ctx.beginPath(); ctx.arc(s[0], s[1], 10, 0, 7); ctx.stroke(); }
    txt(ctx, `${agmSpec(P).name} DESIG ${(P.agmDist / 1000).toFixed(1)}km${ok ? '' : '  OUT OF RANGE(' + agmSpec(P).range / 1000 + 'km)'}`, cx, cy + 40, col, 'center', 14);
  } else txt(ctx, `${agmSpec(P).name}: NO DESIGNATION`, cx, cy + 40, '#fa4', 'center', 14);
}

function drawKh59Hint(ctx, W) {
  const P = W.player; if (P.wsel !== 7 || !P.alive) return;
  if (typeof isSlotWeaponActive === 'function' && isSlotWeaponActive(P, 7, 'UAV45')) return;
  if (P.hasKh69 && (typeof isSlotWeaponActive !== 'function' || isSlotWeaponActive(P, 7, 'KH69'))) {
    const S = typeof kh69Spec === 'function' ? kh69Spec(P) : KH69;
    const ptTxt = P.kh29Pt
      ? `지정 좌표 거리 ${(V.dist(P.kh29Pt, P.pos) / 1000).toFixed(1)}km (좌클릭 발사 — 자동 지형회피)`
      : (P.hasScalp ? '전술 맵(M키) 좌표 지정 또는 전방 표적 조준 후 좌클릭 발사' : '전술 맵(M키)에서 목표 좌표를 먼저 찍어주세요');
    txt(ctx, `${S.name} 스텔스 순항미사일 x${P.st.kh69}  |  ${ptTxt}`, VW / 2, VH / 2 + 40, (P.kh29Pt || P.hasScalp) ? '#5cf' : '#fa4', 'center', 14);
    return;
  }
  if (!P.hasKh59) return;
  if (W.guidedMissile && W.guidedMissile.alive) return; // 유도 중엔 PIP가 따로 안내
  txt(ctx, `Kh-59ME x${P.st.kh59}  발사(좌클릭) 후 화살표키로 PIP에서 조종`, VW / 2, VH / 2 + 40, '#fa5', 'center', 14);
}

function drawTgtMarkers(ctx, W) {
  const P = W.player;
  const radarOff = P && P.radar && P.radar.sensor === 'OFF';
  const isIrst = P && P.radar && P.radar.sensor === 'IRST';
  // 1~2세대 클래식 제트기(무레이더): 레이더가 없어도 LOS만 확보되면 거리에 관계없이 모든 공중 적기에 타겟 마커 표시!
  if (P && P.alive && P.ac && P.ac.isClassicJet) {
    for (const e of (W.escorts || [])) {
      if (!e.alive || e.isFriendly || e.side === 0) continue;
      if (typeof isHighAltAwacsProtected === 'function' && isHighAltAwacsProtected(W, e, P)) continue;
      if (!isTargetVisibleFromPos(P.pos, e.pos, 4)) continue;
      const s = proj(e.pos); if (!s) continue;
      const dk = V.dist(e.pos, P.pos) / 1000;
      const isAce = !!e.ace;
      const col = isAce ? '#ff5555' : '#ffaa44';
      ctx.strokeStyle = col; ctx.lineWidth = isAce ? 2.0 : 1.6;
      ctx.strokeRect(s[0] - 11, s[1] - 11, 22, 22);
      const nm = e.callsign || ((ENEMY_TYPES[e.code] || {}).name) || 'BANDIT';
      txtHudMarker(ctx, `${nm} ${dk.toFixed(1)}km`, s[0], s[1] - 16, col, 'center', 10.5, -1);
    }
  }
  // 레이더 OFF 상태에서는 TGT 표시가 사라진다! IRST 모드에서는 거리를 확인할 수 없으므로 거리 숫자를 숨긴다.
  if (!radarOff) {
    if (W.mission === 5) for (const e of W.escorts) {   // 미션 5: 전멸시킬 적기 8기에 TGT 마커
      if (!e.alive || !e.m3tgt) continue;
      if (typeof isAirTargetSpotted === 'function' && !isAirTargetSpotted(W, P, e)) continue;
      const s = proj(e.pos); if (!s) continue;
      if (!isTargetVisibleFromPos(P.pos, e.pos, 4)) continue;
      const dk = V.dist(e.pos, P.pos) / 1000;
      ctx.strokeStyle = '#f44'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s[0], s[1] - 14); ctx.lineTo(s[0] + 14, s[1]); ctx.lineTo(s[0], s[1] + 14); ctx.lineTo(s[0] - 14, s[1]); ctx.closePath(); ctx.stroke();
      txtHudMarker(ctx, ((ENEMY_TYPES[e.code] || {}).name || 'TGT') + (isIrst ? '' : ' ' + dk.toFixed(0) + 'km'), s[0], s[1] - 20, '#f44', 'center', 12, -1);
    }
    for (const b of W.bombers) {
      if (!b.alive) {
        if (b.isAasPart && b.regenTimer > 0) {
          const rs = proj(b.pos);
          if (rs) txt(ctx, `${b.name} [REGEN ${Math.ceil(b.regenTimer)}s]`, rs[0], rs[1] - 14, '#fa4', 'center', 11);
        }
        continue;
      }
      if (!b.isAasPart && !b.isSubPart && typeof isAirTargetSpotted === 'function' && !isAirTargetSpotted(W, P, b)) continue;
      const s = proj(b.pos); if (!s) continue;
      if (!isTargetVisibleFromPos(P.pos, b.pos, 6)) continue;
      const dk = V.dist(b.pos, P.pos) / 1000;
      const isCore = b.partType === 'bellyCore' || b.partType === 'cannonCore';
      const isBallast = b.partType === 'ballast';
      const mCol = isCore ? '#ff2255' : (b.isAasPart || isBallast) ? '#ff9a3c' : b.isSubPart ? '#ffd24a' : '#f44';
      const rSz = isCore ? 18 : 13;
      ctx.strokeStyle = mCol; ctx.lineWidth = isCore ? 2.5 : 2;
      ctx.beginPath(); ctx.moveTo(s[0], s[1] - rSz); ctx.lineTo(s[0] + rSz, s[1]); ctx.lineTo(s[0], s[1] + rSz); ctx.lineTo(s[0] - rSz, s[1]); ctx.closePath(); ctx.stroke();
      const lbl = (b.isAasPart || b.isSubPart) ? `${b.name} (${Math.ceil(b.hp)}HP)` : (b.shortName || 'TGT');
      txtHudMarker(ctx, lbl + (isIrst ? '' : ' ' + dk.toFixed(1) + 'km'), s[0], s[1] - rSz - 6, mCol, 'center', 11, -1);
    }
  }
  if (!radarOff && W.mission === 12 && W.stonehenge && W.stonehenge.alive) {
    for (const p of (W.stonehenge.parts || [])) {
      if (!p.alive) continue;
      const s = proj(p.pos); if (!s) continue;
      const dk = V.dist(p.pos, P.pos) / 1000;
      const isPwr = p.partType === 'shPower';
      const isCol = p.partType === 'shCooling';
      const mCol = isPwr ? '#ff4a4a' : isCol ? '#55d8ff' : '#ffd24a';
      const rSz = (isPwr || isCol) ? 10 : 15;
      ctx.strokeStyle = mCol; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(s[0], s[1] - rSz); ctx.lineTo(s[0] + rSz, s[1]); ctx.lineTo(s[0], s[1] + rSz); ctx.lineTo(s[0] - rSz, s[1]); ctx.closePath(); ctx.stroke();
      if (dk < 14 || (!isPwr && !isCol)) {
        const lbl = isPwr ? `전원부#${p.turretIdx + 1} [1분정지]` : isCol ? `냉각부#${p.turretIdx + 1} [차탄후2분]` : `${p.name} (${Math.ceil(p.hp)}HP)`;
        txt(ctx, `${lbl} ${isIrst ? '' : dk.toFixed(1) + 'km'}`, s[0], isPwr ? s[1] + rSz + 13 : s[1] - rSz - 5, mCol, 'center', 10);
      }
    }
  }
  if (!radarOff) drawGroundTargets(ctx, W);
}

function drawMissileCam(ctx, W) {
  const m = W.guidedMissile; if (!m || !m.alive) return;
  const pipW = 300, pipH = 200, pipX = VW - pipW - 20, pipY = 20;
  const dir = [Math.sin(m.yaw) * Math.cos(m.pitch), Math.sin(m.pitch), Math.cos(m.yaw) * Math.cos(m.pitch)];
  const r = V.norm(V.cross([0, 1, 0], dir)), u = V.cross(dir, r);
  const sv = { pos: CAM.pos, r: CAM.r, u: CAM.u, f: CAM.f, VW, VH, FOCAL };
  CAM.pos = m.pos; CAM.r = r; CAM.u = u; CAM.f = dir;
  VW = pipW; VH = pipH; FOCAL = pipH * 1.3;
  ctx.save();
  ctx.translate(pipX, pipY);
  ctx.beginPath(); ctx.rect(0, 0, pipW, pipH); ctx.clip();
  const g = ctx.createLinearGradient(0, 0, 0, pipH); g.addColorStop(0, 'rgb(70,120,190)'); g.addColorStop(1, 'rgb(205,224,242)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, pipW, pipH);
  _losFrameCache.clear();
  drawTerrain(ctx, W, { isPip: true });
  drawWorld(ctx, W);
  drawTgtMarkers(ctx, W); // 미사일 시점에서도 폭격기/지상 표적 TGT 마커를 보여준다(조준 보조)
  _losFrameCache.clear();
  ctx.strokeStyle = '#3f3'; ctx.lineWidth = 1.5; ctx.beginPath();
  ctx.moveTo(pipW / 2 - 10, pipH / 2); ctx.lineTo(pipW / 2 + 10, pipH / 2);
  ctx.moveTo(pipW / 2, pipH / 2 - 10); ctx.lineTo(pipW / 2, pipH / 2 + 10); ctx.stroke();
  ctx.restore();
  CAM.pos = sv.pos; CAM.r = sv.r; CAM.u = sv.u; CAM.f = sv.f; VW = sv.VW; VH = sv.VH; FOCAL = sv.FOCAL;
  ctx.strokeStyle = '#fa5'; ctx.lineWidth = 2; ctx.strokeRect(pipX, pipY, pipW, pipH);
  txt(ctx, 'Kh-59ME CAM', pipX + pipW / 2, pipY - 8, '#fa5', 'center', 13);
  txt(ctx, '↑하강 ↓상승 ←좌 →우', pipX + pipW / 2, pipY + pipH + 16, '#fa5', 'center', 12);
  txt(ctx, (V.len(m.vel) * 1.944).toFixed(0) + 'kt  T+' + m.t.toFixed(0) + 's', pipX + 6, pipY + pipH - 6, '#fff', 'left', 11);
}

const MAP_RANGE = 100000;

function mapToWorld(W, view, mx, my) {
  const P = W.player;
  const v = view || {};
  const zoom = v.mapZoom || 1;
  const scale = Math.min(VW, VH) * 0.4 / (MAP_RANGE / zoom), cx = VW / 2, cy = VH / 2;
  const center = v.mapCenter || P.pos;
  
  const x = center[0] + (mx - cx) / scale;
  const z = center[2] - (my - cy) / scale;
  
  return [x, terrainH(x, z), z];
}

function drawMap(ctx, W, view) {
  const P = W.player;
  const v = view || {};
  const zoom = v.mapZoom || 1;
  const effRange = MAP_RANGE / zoom;
  const scale = Math.min(VW, VH) * 0.4 / effRange, cx = VW / 2, cy = VH / 2;
  const center = v.mapCenter || P.pos;
  const toMap = (x, z) => [cx + (x - center[0]) * scale, cy - (z - center[2]) * scale];

  ctx.fillStyle = 'rgba(5,15,8,0.92)'; ctx.fillRect(0, 0, VW, VH);
  ctx.strokeStyle = 'rgba(80,200,120,0.25)'; ctx.lineWidth = 1;
  
  const gridStep = zoom > 1 ? 1000 : 10000;
  for (let k = -12; k <= 12; k++) {
    const [gx] = toMap(center[0] + k * gridStep, center[2]), [, gz] = toMap(center[0], center[2] + k * gridStep);
    ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, VH); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, gz); ctx.lineTo(VW, gz); ctx.stroke();
  }

  // 멀티플레이 공방전 전술 지도(M): 해상 중앙 해역 · IP 5개 · JTAC 지정 구역 · 아군 JTAC 지정 ASM 루트 · 적 JTAC IP 경보
  if (W.isMultiplayer && W.mpMode === 'CAPITAL_CONQUEST') {
    const asmLibM = typeof ASM_ROUTES_LIB !== 'undefined' ? ASM_ROUTES_LIB : null;
    const cqm = W.mpMatch && W.mpMatch.conquest;
    const asm = W.mpAsmState || null;
    const myTeamM = W.mpTeam || 'BLUE';
    const enemyTeamM = myTeamM === 'BLUE' ? 'RED' : 'BLUE';
    const ownerCol = (o) => (o === myTeamM ? '#38b6ff' : (o === enemyTeamM ? '#ff4d5a' : '#c8d2cc'));
    ctx.save();
    // 폭파조 핵 장치(설치 완료·신관 카운트다운)와 설치 진행 위치: 양 팀 모두에게 표시 (지상군·공격기가 예의주시할 표적)
    if (cqm) {
      for (const sk of ['BLUE', 'RED']) {
        const dv = cqm.nukeDevices && cqm.nukeDevices[sk];
        if (!dv || !dv.alive || !Array.isArray(dv.pos)) continue;
        const [dx, dy] = toMap(dv.pos[0], dv.pos[2]);
        const ours = dv.team === myTeamM;
        const pulse = 12 + Math.sin(W.t * 9) * 4;
        ctx.strokeStyle = ours ? '#7dff8a' : '#ff3a3a';
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(dx, dy, pulse, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(dx - 7, dy); ctx.lineTo(dx + 7, dy); ctx.moveTo(dx, dy - 7); ctx.lineTo(dx, dy + 7); ctx.stroke();
        txt(ctx, '☢ ' + (ours ? '아군' : '적') + ' 핵 장치 ' + Math.ceil(dv.fuseLeftSec || 0) + 's', dx, dy - pulse - 6, ours ? '#7dff8a' : '#ff6b6b', 'center', 11);
      }
      for (const pl of (cqm.nukePlants || [])) {
        if (!Array.isArray(pl.pos)) continue;
        const [px2, py2] = toMap(pl.pos[0], pl.pos[2]);
        const ours = pl.team === myTeamM;
        ctx.strokeStyle = ours ? '#ffd24a' : '#ff8a3a';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.arc(px2, py2, 10, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        txt(ctx, (pl.kind === 'PLANT' ? '☢ 설치 중 ' : '해체 중 ') + Math.round((pl.progress || 0) * 100) + '%', px2, py2 - 14, ctx.strokeStyle, 'center', 10.5);
      }
    }
    if (cqm && cqm.navalZone && Array.isArray(cqm.navalZone.pos)) {
      const nz = cqm.navalZone;
      const [zx, zy] = toMap(nz.pos[0], nz.pos[2]);
      ctx.strokeStyle = ownerCol(nz.owner);
      ctx.lineWidth = 2;
      ctx.setLineDash(nz.contested ? [6, 5] : []);
      ctx.beginPath(); ctx.arc(zx, zy, Math.max(6, nz.radius * scale), 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      const progTxt = Math.round(Math.abs(nz.progress || 0)) + '%' + (nz.progress > 0 ? ' BLUE' : (nz.progress < 0 ? ' RED' : ''));
      txt(ctx, (nz.label || '중앙 해역') + ' · ' + (nz.owner === 'NEUTRAL' ? '중립' : nz.owner + ' 확보') + ' · ' + progTxt + (nz.contested ? ' · 교전 중' : ''), zx, zy - Math.max(6, nz.radius * scale) - 6, ownerCol(nz.owner), 'center', 11);
    }
    if (asmLibM && cqm && cqm.bases) {
      const eb = cqm.bases[enemyTeamM];
      const ob = cqm.bases[myTeamM];
      const myPlan = (W.mpAsmPlan && W.mpAsmPlan.team === myTeamM) ? W.mpAsmPlan : null;
      if (eb && Array.isArray(eb.pos)) {
        for (let i = 0; i < asmLibM.IP_BEARINGS_DEG.length; i++) {
          const ip = asmLibM.ipWorldPos(i, myTeamM, eb.pos);
          const [ix, iy] = toMap(ip[0], ip[2]);
          const sel = !!(myPlan && myPlan.ipIdx === i);
          ctx.fillStyle = sel ? '#ffea55' : 'rgba(255, 210, 74, 0.35)';
          ctx.beginPath(); ctx.moveTo(ix, iy - 6); ctx.lineTo(ix + 6, iy); ctx.lineTo(ix, iy + 6); ctx.lineTo(ix - 6, iy); ctx.closePath(); ctx.fill();
          txt(ctx, 'IP' + (i + 1), ix, iy - 9, sel ? '#ffea55' : 'rgba(255,210,74,0.6)', 'center', 9.5);
        }
        // JTAC(IFV) 지정 구역: 육상 = 적 본진 20km
        if (P.isSurface && P.surfaceClass === 'IFV' && !cqm.isNaval) {
          const [ex, ey] = toMap(eb.pos[0], eb.pos[2]);
          ctx.strokeStyle = 'rgba(85, 216, 255, 0.75)';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([8, 6]);
          ctx.beginPath(); ctx.arc(ex, ey, asmLibM.JTAC.landRangeM * scale, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          txt(ctx, 'JTAC 지정 구역 (적 본진 ' + (asmLibM.JTAC.landRangeM / 1000).toFixed(0) + 'km)', ex, ey + asmLibM.JTAC.landRangeM * scale + 14, '#8ee8ff', 'center', 10.5);
        }
      }
      const fp = cqm.asmPlans && cqm.asmPlans[enemyTeamM];
      if (fp && ob && Array.isArray(ob.pos)) {
        const ipE = asmLibM.ipWorldPos(fp.ipIdx, enemyTeamM, ob.pos);
        const [fx, fy] = toMap(ipE[0], ipE[2]);
        ctx.strokeStyle = '#ff4d5a';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(fx, fy, 9, 0, Math.PI * 2); ctx.stroke();
        txt(ctx, '⚠ 적 ASM IP' + (fp.ipIdx + 1) + (fp.state === 'DRAINING' ? ' (소진 중)' : ''), fx, fy - 13, '#ff8890', 'center', 10.5);
      }
    }
    if (asm && asm.targetPos && Array.isArray(asm.gates) && asm.gates.length && asm.gates[0].pos) {
      const gates = asm.gates;
      const passedMask = asm.passedMask || 0;
      const blocked = !!(asm.lockedOut || asm.spent || !asm.unlocked);
      ctx.strokeStyle = blocked ? 'rgba(255, 77, 90, 0.65)' : (asm.active ? '#7dff8a' : '#f59e0b');
      ctx.lineWidth = asm.active ? 3.2 : 2.2;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      for (let gi = 0; gi < gates.length; gi++) {
        const [mx, my] = toMap(gates[gi].pos[0], gates[gi].pos[2]);
        if (gi === 0) ctx.moveTo(mx, my); else ctx.lineTo(mx, my);
      }
      const [bx, by] = toMap(asm.targetPos[0], asm.targetPos[2]);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.setLineDash([]);
      for (let gi = 0; gi < gates.length; gi++) {
        const [mx, my] = toMap(gates[gi].pos[0], gates[gi].pos[2]);
        const passed = !!(passedMask & (1 << gi));
        ctx.fillStyle = passed ? 'rgba(85,216,255,0.28)' : (blocked ? 'rgba(255,77,90,0.22)' : 'rgba(245,158,11,0.25)');
        ctx.strokeStyle = passed ? '#55d8ff' : (blocked ? '#ff4d5a' : '#ffd24a');
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(mx, my, Math.max(7, Math.min(16, (gates[gi].r || 1400) * scale)), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        txt(ctx, String(gi + 1), mx, my + 4, '#ffffff', 'center', 10);
        if (gi === 0) {
          const tag = asm.lockedOut ? ' (DFM 봉쇄)' : (asm.spent ? ' (소진 · 재보급 필요)' : (!asm.unlocked ? ' (개방 대기)' : ' 진입점'));
          txt(ctx, '⚡ ASM [' + (asm.routeName || 'ROUTE') + ' · ×' + (asm.maxMul || 1).toFixed(2) + ']' + tag, mx, my - 16, blocked ? '#ff8890' : '#ffd24a', 'center', 11);
        }
      }
    }
    ctx.restore();
  }

  // 미션 5 에이스전(Su-35S / F-22A) 후방 15km 아군 대공포대 안전 퇴각 라인 표시
  if (W.mission === 6 && W.phase === 'ACE' && W.aceKey && W.aceKey !== 'su57') {
    const escZ = MISSION4.aceEscapeZ != null ? MISSION4.aceEscapeZ : (MISSION4.entryDist - 300 - 15000);
    const [rx1, ry] = toMap(-25000, escZ);
    const [rx2] = toMap(25000, escZ);
    ctx.strokeStyle = '#6cf'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(rx1, ry); ctx.lineTo(rx2, ry); ctx.stroke(); ctx.setLineDash([]);
    txt(ctx, '=== FRIENDLY AA DEFENSE LINE (남쪽 통과 시 에이스 추적 포기 클리어) ===', (rx1 + rx2) / 2, ry + 16, '#6cf', 'center', 12);
  }
  if (W.mission === 4 || W.mission === 8) {
    const [abx, aby] = toMap(MISSION7.airbasePos[0], MISSION7.airbasePos[2]);
    ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = 2;
    ctx.strokeRect(abx - 10, aby - 18, 20, 36);
    txt(ctx, '아군 섬 활주로 [전 기체 착륙 재보급]', abx, aby + 28, '#7dff8a', 'center', 11);
    if (W.carrier && W.carrier.alive) {
      const [cvx, cvy] = toMap(W.carrier.pos[0], W.carrier.pos[2]);
      const cPct = Math.max(1, Math.round((W.carrier.hp / W.carrier.hpMax) * 100));
      ctx.strokeStyle = cPct < 40 ? '#ff5555' : '#5cf'; ctx.lineWidth = 2;
      ctx.strokeRect(cvx - 8, cvy - 14, 16, 28);
      txt(ctx, `PTOS 엔터프라이즈 [24kt 북진 · HP ${cPct}%]`, cvx, cvy + 24, cPct < 40 ? '#ff8888' : '#5cf', 'center', 11);
    }
    for (const pt of (W.patrols || [])) {
      if (!pt.alive) continue;
      const [px2, py2] = toMap(pt.pos[0], pt.pos[2]);
      ctx.fillStyle = '#6ef2b8';
      ctx.beginPath(); ctx.arc(px2, py2, 4.5, 0, 7); ctx.fill();
      txt(ctx, `${pt.callsign} [초계기]`, px2, py2 - 10, '#6ef2b8', 'center', 11);
    }
    if (W.sub && W.sub.alive) {
      if (!W.sub.detected) {
        const sc = W.sub.searchCenter || W.sub.pos;
        const [sx, sy] = toMap(sc[0], sc[2]);
        const rPx = Math.max(8, (W.sub.searchR || 16000) * scale);
        ctx.fillStyle = 'rgba(70, 210, 255, 0.10)';
        ctx.strokeStyle = '#5cf';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.arc(sx, sy, rPx, 0, 7); ctx.fill(); ctx.stroke();
        ctx.setLineDash([]);
        txt(ctx, `예상 잠항 탐색 구역 [반경 ${(W.sub.searchR / 1000).toFixed(1)}km]`, sx, sy - rPx - 10, '#8de4ff', 'center', 12);
        txt(ctx, '알리콘이 이 원 내부 어딘가에 잠항 중 (중심과 일치하지 않을 수 있음)', sx, sy, '#ffd24a', 'center', 11);
      } else {
        const [sx, sy] = toMap(W.sub.pos[0], W.sub.pos[2]);
        ctx.strokeStyle = W.sub.submerged ? '#5cf' : '#ff4a4a';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(sx, sy, TORPEDO_SPEC.acqRadius * scale, 0, 7); ctx.stroke();
        ctx.fillStyle = W.sub.submerged ? '#5cf' : '#ff4a4a';
        ctx.fillRect(sx - 7, sy - 7, 14, 14);
        txt(ctx, `ALICORN [${W.sub.submerged ? '잠항중 · 1.5km 어뢰유도권' : '부상중'}]`, sx, sy - 12, W.sub.submerged ? '#8de4ff' : '#ff8a8a', 'center', 12);
        if (W.sub.previewPos) {
          const [px2, py2] = toMap(W.sub.previewPos[0], W.sub.previewPos[2]);
          ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(px2, py2, 14, 0, 7); ctx.stroke();
          txt(ctx, `★ 부상 예정 지점 (${Math.ceil(W.sub.cycleTimer)}s)`, px2, py2 - 18, '#ffd24a', 'center', 12);
        }
      }
    }
  }
  // 미션 4 공중 재보급 라인 표시
  if (W.mission === 4) {
    const [rx1, ry] = toMap(-MISSION3_FLEET.resupplyHalfX, MISSION3_FLEET.resupplyLineZ);
    const [rx2] = toMap(MISSION3_FLEET.resupplyHalfX, MISSION3_FLEET.resupplyLineZ);
    ctx.strokeStyle = '#5cf'; ctx.lineWidth = 2; ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(rx1, ry); ctx.lineTo(rx2, ry); ctx.stroke(); ctx.setLineDash([]);
    txt(ctx, '=== AIR RESUPPLY LINE (남쪽 통과 시 무장·연료 재보급) ===', (rx1 + rx2) / 2, ry + 16, '#5cf', 'center', 12);
  }
  
  if (W.mission === 5.5) {
    // 남쪽 PTOS 엔터프라이즈 표시
    if (W.carrier) {
      const [cx2, cy2] = toMap(W.carrier.pos[0], W.carrier.pos[2]);
      ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = 2;
      ctx.strokeRect(cx2 - 8, cy2 - 14, 16, 28);
      txt(ctx, 'PTOS 엔터프라이즈 [모함]', cx2, cy2 + 24, '#7dff8a', 'center', 12);
    }
    // 북쪽 전략 복합단지 목표 표시
    if (W.silo && W.silo.alive) {
      const [tx2, ty2] = toMap(W.silo.pos[0], W.silo.pos[2]);
      ctx.strokeStyle = '#ff3a3a'; ctx.lineWidth = 2.5;
      ctx.strokeRect(tx2 - 9, ty2 - 9, 18, 18);
      txt(ctx, '★ B61-12 표적 [블랙 마운틴 복합단지]', tx2, ty2 - 14, '#ff5a5a', 'center', 12);
    }
    // 내 기체 근접 스캔 반경(17.5km) 원 표시
    const [px0, py0] = toMap(P.pos[0], P.pos[2]);
    ctx.strokeStyle = 'rgba(90, 210, 255, 0.28)'; ctx.lineWidth = 1; ctx.setLineDash([5, 5]);
    ctx.beginPath(); ctx.arc(px0, py0, MISSION45.proxScanRange * scale, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    // 근접 스캔 범위(17.5km) 내에 들어온 레이더망만 위협 원(Threat Ring)과 함께 지도에 노출
    for (const g of W.ground || []) {
      if (!g.alive || g.kind !== 'sam') continue;
      const d = V.dist(g.pos, P.pos);
      if (d > MISSION45.proxScanRange) continue;
      const [sx, sy] = toMap(g.pos[0], g.pos[2]);
      const detR = g.curDetectR || g.baseDetectR || 7500;
      ctx.fillStyle = 'rgba(255, 65, 55, 0.14)';
      ctx.strokeStyle = 'rgba(255, 85, 70, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(sx, sy, detR * scale, 0, 7); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff4a4a'; ctx.fillRect(sx - 4, sy - 4, 8, 8);
      txt(ctx, `RADAR (${(detR / 1000).toFixed(1)}km)`, sx, sy - 8, '#ff9a8a', 'center', 11);
    }
  } else if (W.mission === 5.6 && W.m56 && typeof MISSION56 !== 'undefined') {
    const ap = MISSION56.airportPos;
    const [ax1, ay1] = toMap(-950, MISSION56.dropZoneZ0);
    const [ax2, ay2] = toMap(950, MISSION56.dropZoneZ1);
    ctx.strokeStyle = '#ff6a4a'; ctx.lineWidth = 2; ctx.setLineDash([6, 4]);
    ctx.strokeRect(Math.min(ax1, ax2), Math.min(ay1, ay2), Math.abs(ax2 - ax1), Math.abs(ay2 - ay1));
    ctx.setLineDash([]);
    const [cx, cy] = toMap(ap[0], ap[2]);
    txt(ctx, `★ 군민겸용 국제공항 (파괴 ${W.m56.destructPct || 0}%)`, cx, cy - 16, '#ffd24a', 'center', 12);
    for (const g of W.ground || []) {
      if (!g.alive) continue;
      const [sx, sy] = toMap(g.pos[0], g.pos[2]);
      ctx.fillStyle = g.kind === 'aag' ? '#ff4444' : (g.m56Zone === 'MIL' ? '#ff9944' : '#ffdd77');
      ctx.fillRect(sx - 3, sy - 3, 6, 6);
    }
    for (const bm of (W.m56.armada || [])) {
      if (!bm.alive) continue;
      const [bx, by] = toMap(bm.pos[0], bm.pos[2]);
      ctx.fillStyle = '#6ef2b8';
      ctx.fillRect(bx - 3, by - 3, 6, 6);
    }
    for (const al of (W.m56.airliners || [])) {
      if (!al.alive) continue;
      const [lx, ly] = toMap(al.pos[0], al.pos[2]);
      ctx.fillStyle = '#7cd8ff';
      ctx.beginPath(); ctx.arc(lx, ly, 3.5, 0, Math.PI * 2); ctx.fill();
      txt(ctx, `${al.callsign}${al.state === 'GO_AROUND' ? ' [복행]' : ''}`, lx, ly - 7, '#7cd8ff', 'center', 9.5);
    }
  } else if (W.isMultiplayer && W.mpMatch && W.mpMatch.mode === 'CAPITAL_CONQUEST' && W.mpMatch.conquest) {
    const cq = W.mpMatch.conquest;
    const rs = cq.radarSite;
    if (rs && rs.pos) {
      const [rx, ry] = toMap(rs.pos[0], rs.pos[2]);
      const rCol = rs.contested ? '#ffea55' : rs.owner === 'BLUE' ? '#4da6ff' : rs.owner === 'RED' ? '#ff5c6c' : '#cde8df';
      ctx.strokeStyle = rCol;
      ctx.fillStyle = rs.owner === 'BLUE' ? 'rgba(77,166,255,0.12)' : rs.owner === 'RED' ? 'rgba(255,92,108,0.12)' : 'rgba(205,232,223,0.08)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rx, ry, Math.max(12, (rs.radius || 4500) * scale), 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      const aliveDefs = (rs.defenses || []).filter((d) => d.alive).length;
      txt(ctx, `RADAR SITE (${rs.owner} ${Math.abs(Math.round(rs.progress || 0))}% · 방공 ${aliveDefs}/4)`, rx, ry - Math.max(14, (rs.radius || 4500) * scale) - 6, rCol, 'center', 11);
    }
    for (const sideKey of ['BLUE', 'RED']) {
      const b = cq.bases && cq.bases[sideKey];
      if (!b || !b.pos) continue;
      const [bx, by] = toMap(b.pos[0], b.pos[2]);
      const bCol = sideKey === 'BLUE' ? '#4da6ff' : '#ff5c6c';
      ctx.strokeStyle = bCol; ctx.lineWidth = 2.4;
      ctx.strokeRect(bx - 10, by - 10, 20, 20);
      const hpPct = Math.round(((b.hp || 0) / Math.max(1, b.hpMax || 12000)) * 100);
      txt(ctx, `★ ${sideKey} HQ (${hpPct}%)`, bx, by - 15, bCol, 'center', 11.5);
    }
    for (const g of W.ground || []) {
      if (!g.alive) continue;
      const [sx, sy] = toMap(g.pos[0], g.pos[2]);
      ctx.fillStyle = g.friendly ? '#4da6ff' : '#ff5c6c';
      const sz = g.mpBaseTeam ? (zoom > 1 ? 6 : 4) : (zoom > 1 ? 4.5 : 3);
      ctx.fillRect(sx - sz, sy - sz, sz * 2, sz * 2);
    }
  } else {
    for (const g of W.ground || []) {
      if (!g.alive) continue;
      const [sx, sy] = toMap(g.pos[0], g.pos[2]);
      ctx.fillStyle = g.kind === 'ship' ? '#f44' : '#f66';
      const sz = g.kind === 'ship' ? (zoom > 1 ? 8 : 5) : (zoom > 1 ? 5 : 3);
      ctx.fillRect(sx - sz, sy - sz, sz * 2, sz * 2);
      if (g.kind === 'ship') txt(ctx, `${g.name} (${g.hp})`, sx, sy - sz - 6, '#faa', 'center', 11);
    }
  }
  for (const e of [...(W.bombers || []), ...(W.escorts || [])]) {
    if (!e.alive) continue;
    const spotted = (typeof isAirTargetSpotted === 'function') ? isAirTargetSpotted(W, P, e) : true;
    const isAwacsCmd = !!(W.isMultiplayer && W.mpIsAwacs);
    if (!spotted && !isAwacsCmd) continue; // 내 레이더·아군 DL·육안 시인 범위 밖 적기는 전술 지도에서도 완전 제거
    if (!spotted && isAwacsCmd) {
      // AWACS 지휘관은 저분해능(오차 ±1.4km) 개략 위치 블립만 표시 (정확 위치는 아군 DL 필요)
      const jitterX = Math.sin((e.id || 1) * 1.7 + Math.floor(W.t * 0.5) * 0.9) * 1350;
      const jitterZ = Math.cos((e.id || 1) * 2.3 + Math.floor(W.t * 0.5) * 0.7) * 1350;
      const [sx, sy] = toMap(e.pos[0] + jitterX, e.pos[2] + jitterZ);
      ctx.save();
      ctx.strokeStyle = 'rgba(255,140,90,0.65)';
      ctx.fillStyle = 'rgba(255,100,70,0.14)';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.4;
      const blurR = Math.max(10, 1400 * scale);
      ctx.beginPath(); ctx.arc(sx, sy, blurR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.restore();
      continue;
    }
    const [sx, sy] = toMap(e.pos[0], e.pos[2]);
    const isHvt = !!(e.mpHvtUntil && e.mpHvtUntil > W.t);
    ctx.fillStyle = isHvt ? '#ffeb3b' : '#f66';
    ctx.beginPath(); ctx.arc(sx, sy, isHvt ? 5.2 : 3, 0, 7); ctx.fill();
    if (isHvt) {
      ctx.strokeStyle = '#ff3844'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(sx, sy, 9, 0, 7); ctx.stroke();
      txt(ctx, '★HVT', sx, sy - 11, '#ffeb3b', 'center', 10);
    }
  }
  
  const [px, py] = toMap(P.pos[0], P.pos[2]);
  // 멀티플레이 공중급유기 & 중앙 레이더 사이트 보급 활주로 전술 지도 표시
  if (W.isMultiplayer && W.mpTanker && W.mpTanker.alive) {
    const [tx, ty] = toMap(W.mpTanker.pos[0], W.mpTanker.pos[2]);
    ctx.fillStyle = '#54f0a0';
    ctx.beginPath(); ctx.arc(tx, ty, 4.5, 0, Math.PI * 2); ctx.fill();
    txt(ctx, '⛽ 급유기', tx, ty - 8, '#54f0a0', 'center', 10);
  }
  const cqMap = W.isMultiplayer && W.mpMatch && W.mpMatch.conquest;
  if (cqMap && !cqMap.isNaval && cqMap.radarSite && cqMap.radarSite.enabled !== false) {
    const [rx0, ry0] = toMap(550, -800), [rx1, ry1] = toMap(550, 800);
    ctx.strokeStyle = '#9ce8ff'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(rx0, ry0); ctx.lineTo(rx1, ry1); ctx.stroke();
    txt(ctx, '🛠 보급 활주로', rx0 + 8, (ry0 + ry1) * 0.5, '#9ce8ff', 'left', 9);
  }
  // BLUE/RED 진영 활주로 + 독립 헬리패드 + FARP + EW 비콘 + 버디 레이징 전술 지도 표기
  if (cqMap && !cqMap.isNaval && cqMap.runways) {
    for (const sideKey of ['BLUE', 'RED']) {
      const rw = cqMap.runways[sideKey];
      if (!rw || !rw.enabled || !rw.pos) continue;
      const halfL = rw.halfL || 1100;
      const [x0, y0] = toMap(rw.pos[0], rw.pos[2] - halfL);
      const [x1, y1] = toMap(rw.pos[0], rw.pos[2] + halfL);
      const isDown = (rw.disabledT || 0) > 0;
      const rwCol = isDown ? '#ff384c' : (sideKey === 'BLUE' ? '#58b8ff' : '#ff6a7a');
      ctx.strokeStyle = rwCol; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      const midY = (y0 + y1) * 0.5;
      if (isDown) {
        const mm = String(Math.floor(rw.disabledT / 60)).padStart(2, '0');
        const ss = String(Math.floor(rw.disabledT % 60)).padStart(2, '0');
        const repTag = (rw.repairBoostMul || 1) > 1.1 ? ' 🛠×2.5' : '';
        txt(ctx, `✕ ${sideKey} 활주로 마비 ${mm}:${ss}${repTag}`, x0 - 6, midY, '#ff6677', 'right', 9.5);
      } else {
        const hpPct = Math.round(((rw.hp || 0) / Math.max(1, rw.hpMax || 2400)) * 100);
        txt(ctx, `✈ ${sideKey} 활주로 ${hpPct}%`, x0 - 6, midY, rwCol, 'right', 9);
      }
      if (rw.helipadPos) {
        const [hx, hy] = toMap(rw.helipadPos[0], rw.helipadPos[2]);
        ctx.fillStyle = '#ffd24a';
        ctx.fillRect(hx - 4, hy - 4, 8, 8);
        txt(ctx, 'H', hx, hy + 3, '#081218', 'center', 8);
      }
    }
  }
  const mapFarps = [].concat((cqMap && cqMap.fieldSupplies) || [], (W.localFarp && W.localFarp.expiresT > W.t) ? [W.localFarp] : []);
  for (const fz of mapFarps) {
    if (!fz || !fz.pos) continue;
    const [fx, fy] = toMap(fz.pos[0], fz.pos[2]);
    ctx.strokeStyle = '#54f0a0'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(fx, fy, 10, 0, Math.PI * 2); ctx.stroke();
    txt(ctx, '📦FARP', fx, fy - 12, '#54f0a0', 'center', 9);
  }
  const mapEws = [].concat((cqMap && cqMap.ewBeacons) || [], (W.localEwBeacon && W.localEwBeacon.expiresT > W.t) ? [W.localEwBeacon] : []);
  for (const ez of mapEws) {
    if (!ez || !ez.pos) continue;
    const [ex, ey] = toMap(ez.pos[0], ez.pos[2]);
    ctx.strokeStyle = '#c084fc'; ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.arc(ex, ey, 16, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    txt(ctx, '📡EW', ex, ey - 18, '#d8b4fe', 'center', 9);
  }
  const mapLases = [].concat((cqMap && cqMap.laserMarks) || [], (W.localLaserMark && W.localLaserMark.expiresT > W.t) ? [W.localLaserMark] : []);
  for (const lm of mapLases) {
    if (!lm || !lm.pos) continue;
    const [lx, ly] = toMap(lm.pos[0], lm.pos[2]);
    ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(lx, ly - 7); ctx.lineTo(lx + 7, ly); ctx.lineTo(lx, ly + 7); ctx.lineTo(lx - 7, ly); ctx.closePath(); ctx.stroke();
    txt(ctx, '🎯LASE', lx, ly - 10, '#7dff8a', 'center', 9);
  }
  // 멀티플레이 팀 무전 핑 & AWACS 웨이포인트 핑 표시
  if (W.isMultiplayer && Array.isArray(W.mpPings)) {
    for (const pg of W.mpPings) {
      if (pg.t <= W.t || !pg.pos) continue;
      const [gx, gy] = toMap(pg.pos[0], pg.pos[2]);
      const pulse = 8 + Math.sin(W.t * 8) * 3;
      const pCol = pg.kind === 'AWACS_WP' ? '#38f2ff' : '#ffd875';
      ctx.strokeStyle = pCol; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(gx, gy, pulse, 0, Math.PI * 2); ctx.stroke();
      txt(ctx, `📻 ${pg.callsign}: ${pg.text}`, gx, gy - pulse - 5, pCol, 'center', 9.5);
    }
  }
  // 멀티플레이 AWACS 전술 핑 (6종) · 돌발 이벤트 · 적 급유기 마커 표시
  if (W.isMultiplayer) {
    const tacPings = Array.isArray(W.mpTacticalPings) ? W.mpTacticalPings : [];
    const pingCols = { CAP: '#38e8ff', SEAD: '#ff6a4a', CAS: '#f59e0b', HELI_SUPPORT: '#7dff8a', RUNWAY_REPAIR: '#54f0a0', EVENT: '#ffea55' };
    for (const tp of tacPings) {
      if (!tp || !tp.pos || (tp.expiresAt && tp.expiresAt < Date.now())) continue;
      const [gx, gy] = toMap(tp.pos[0], tp.pos[2]);
      const pCol = pingCols[tp.kind] || '#38f2ff';
      const pulse = 11 + Math.sin(W.t * 7) * 3.5;
      ctx.save();
      ctx.strokeStyle = pCol; ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.arc(gx, gy, pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(gx - 6, gy); ctx.lineTo(gx + 6, gy); ctx.moveTo(gx, gy - 6); ctx.lineTo(gx, gy + 6); ctx.stroke();
      txt(ctx, `📡 [${tp.label || tp.kind}]`, gx, gy - pulse - 5, pCol, 'center', 10);
      ctx.restore();
    }
    const evMap = cqMap && cqMap.dynamicEvent;
    if (evMap && evMap.pos) {
      const [ex, ey] = toMap(evMap.pos[0], evMap.pos[2]);
      ctx.save();
      ctx.strokeStyle = '#ffea55'; ctx.lineWidth = 2.0;
      ctx.setLineDash([5, 3]);
      ctx.beginPath(); ctx.arc(ex, ey, 18, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
      txt(ctx, `⚡ ${evMap.title || 'EVENT'}`, ex, ey - 22, '#ffea55', 'center', 10);
      ctx.restore();
    }
    for (const b of (W.bombers || [])) {
      if (b && b.alive && b.isMpEnemyTanker && b.pos) {
        const [tx, ty] = toMap(b.pos[0], b.pos[2]);
        ctx.fillStyle = '#ff5c6c';
        ctx.beginPath(); ctx.arc(tx, ty, 6, 0, Math.PI * 2); ctx.fill();
        txt(ctx, `⛽ 적 급유기 (${Math.round(b.hp || 0)}HP)`, tx, ty - 10, '#ff7b89', 'center', 9.5);
      }
    }
    // 15+5+1 육·해군 유닛 (기갑/함정) 및 구축함 헬기 스폰장 마커
    for (const su of (W.mpSurfaceUnits || [])) {
      if (!su || !su.alive || !su.pos) continue;
      const [sx, sy] = toMap(su.pos[0], su.pos[2]);
      const isAlly = su.side === 0;
      const col = isAlly ? '#58c8ff' : '#ff6b6b';
      ctx.save();
      ctx.fillStyle = col;
      ctx.fillRect(sx - 4.5, sy - 4.5, 9, 9);
      ctx.strokeStyle = '#081218'; ctx.lineWidth = 1.2;
      ctx.strokeRect(sx - 4.5, sy - 4.5, 9, 9);
      if (isAlly && su.isNaval && su.surfaceClass === 'APC') {
        ctx.strokeStyle = '#4de8ff'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(sx, sy, 9, 0, Math.PI * 2); ctx.stroke();
        txt(ctx, '⚓H', sx, sy - 11, '#4de8ff', 'center', 8.5);
      } else {
        txt(ctx, (su.surfaceSpec && su.surfaceSpec.shortLabel) || su.surfaceClass || 'GND', sx, sy - 8, col, 'center', 8);
      }
      ctx.restore();
    }
    // APC 하차 보병 분대 (MANPADS / 대전차반) 마커
    for (const iq of (W.mpInfantrySquads || [])) {
      if (!iq || !iq.alive || !iq.pos) continue;
      const [ix, iy] = toMap(iq.pos[0], iq.pos[2]);
      const col = iq.side === 0 ? '#7dff8a' : '#ff6b6b';
      ctx.save();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(ix, iy - 5); ctx.lineTo(ix + 4.5, iy + 3.5); ctx.lineTo(ix - 4.5, iy + 3.5);
      ctx.closePath(); ctx.fill();
      txt(ctx, (iq.role || iq.kind) === 'MANPADS' ? 'MANPADS' : 'AT', ix, iy - 8, col, 'center', 7.5);
      ctx.restore();
    }
    // MLRS 정밀유도탄(PGM) 맵 목표 좌표 마커
    if (W.player && W.player.isSurface && W.player.surfaceClass === 'MLRS' && W.player.surfPgmPos) {
      const [pxM, pyM] = toMap(W.player.surfPgmPos[0], W.player.surfPgmPos[2]);
      const pulse = 9 + Math.sin(W.t * 8) * 2.5;
      ctx.save();
      ctx.strokeStyle = '#4de8ff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(pxM, pyM, pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(pxM - 7, pyM); ctx.lineTo(pxM + 7, pyM); ctx.moveTo(pxM, pyM - 7); ctx.lineTo(pxM, pyM + 7); ctx.stroke();
      txt(ctx, '🎯 PGM 목표', pxM, pyM - pulse - 5, '#4de8ff', 'center', 9.5);
      ctx.restore();
    }
  }
  // AWACS 전술 지휘관 전용 좌측 클릭 패널 (편대 선택 + 6종 전술 핑 선택 + 4종 빠른명령 + 스킬 버튼)
  W._awacsMapHits = [];
  if (W.isMultiplayer && W.mpIsAwacs) {
    const px = 16, pw = 238;
    let py2 = 66;
    drawChamferBox(ctx, px, py2, pw, 28, 'rgba(8,28,44,0.92)', '#38f2ff', 5, 1.4);
    txtFit(ctx, '📡 AWACS 지휘관 · 좌클릭 HVT · 우클릭 핑', px + pw / 2, py2 + 18, pw - 12, '#8ef5ff', 'center', 10, 8);
    py2 += 34;
    // 6종 전술 핑 선택 바 (우클릭 배치용)
    const pKinds = [
      { k: 'CAP', lbl: 'CAP', col: '#38e8ff' },
      { k: 'SEAD', lbl: 'SEAD', col: '#ff6a4a' },
      { k: 'CAS', lbl: 'CAS', col: '#f59e0b' },
      { k: 'HELI_SUPPORT', lbl: '헬기', col: '#7dff8a' },
      { k: 'RUNWAY_REPAIR', lbl: '활주로', col: '#54f0a0' },
      { k: 'EVENT', lbl: '이벤트', col: '#ffea55' },
    ];
    const curPk = W.mpAwacsPingKind || 'CAP';
    const bw3 = (pw - 8) / 3;
    pKinds.forEach((pk, pi) => {
      const colI = pi % 3, rowI = Math.floor(pi / 3);
      const bx3 = px + colI * (bw3 + 4);
      const by3 = py2 + rowI * 24;
      const isSel = curPk === pk.k;
      drawChamferBox(ctx, bx3, by3, bw3, 21, isSel ? 'rgba(28,62,82,0.96)' : 'rgba(10,20,30,0.85)', isSel ? '#ffd24a' : pk.col, 3, isSel ? 1.8 : 1);
      txtFit(ctx, `${isSel ? '●' : ''}${pk.lbl}`, bx3 + bw3 / 2, by3 + 14, bw3 - 6, isSel ? '#ffd24a' : pk.col, 'center', 9.5, 7.5);
      W._awacsMapHits.push({ x: bx3, y: by3, w: bw3, h: 21, act: 'pingKind', pingKind: pk.k });
    });
    py2 += 52;
    const squads = Array.isArray(W.mpSquadrons) ? W.mpSquadrons : [];
    squads.forEach((sq, si) => {
      const selSq = (W.mpAwacsSelSquadIdx || 0) === si;
      drawChamferBox(ctx, px, py2, pw, 32, selSq ? 'rgba(18,56,78,0.94)' : 'rgba(10,20,30,0.85)', selSq ? '#ffd24a' : 'rgba(88,200,255,0.4)', 5, selSq ? 1.8 : 1);
      txtFit(ctx, `${selSq ? '▶ ' : ''}${sq.name} (★${sq.leaderCallsign}${sq.leaderIsAi ? ' AI' : ''})`, px + 8, py2 + 13, pw - 16, selSq ? '#ffd24a' : '#cdeeff', 'left', 10, 8);
      txtFit(ctx, sq.members.map((m) => String(m.aircraft || '').toUpperCase()).join(' · '), px + 8, py2 + 25, pw - 16, '#8bb8cc', 'left', 8.5, 7);
      W._awacsMapHits.push({ x: px, y: py2, w: pw, h: 32, act: 'selSquad', idx: si });
      py2 += 35;
    });
    const qOrders = [
      { k: 'A2A', lbl: '[6] 공대공 교전 명령', col: '#38e8ff' },
      { k: 'A2G', lbl: '[7] 공대지 타격 명령', col: '#f59e0b' },
      { k: 'CAPTURE', lbl: '[8] 중앙 레이더 점령', col: '#7dff8a' },
      { k: 'ESCORT_AWACS', lbl: '[9] AWACS 호위(자동 전장진입)', col: '#ff70d8' },
    ];
    for (const qo of qOrders) {
      drawChamferBox(ctx, px, py2, pw, 24, 'rgba(12,26,38,0.9)', qo.col, 4, 1.2);
      txtFit(ctx, qo.lbl, px + pw / 2, py2 + 16, pw - 14, qo.col, 'center', 9.5, 8);
      W._awacsMapHits.push({ x: px, y: py2, w: pw, h: 24, act: 'order', orderKey: qo.k });
      py2 += 27;
    }
    const cdM = W.mpAwacsCd || { hvt: 0, resupply: 0, dlBoost: 0 };
    const aaChkM = (typeof window.MP_NET !== 'undefined' && typeof window.MP_NET.canUseAwacsBaseAa === 'function')
      ? window.MP_NET.canUseAwacsBaseAa(W) : { ok: false, reason: '' };
    const skBtns = [
      { k: 'RESUPPLY', lbl: `[F2] 전군 무장 재보급 ${cdM.resupply > 0 ? Math.ceil(cdM.resupply) + 's' : 'OK'}`, col: '#54f0a0', act: 'skill' },
      { k: 'DL_BOOST', lbl: `[F4] DL 강화(급강하) ${cdM.dlBoost > 0 ? Math.ceil(cdM.dlBoost) + 's' : 'OK'}`, col: '#38f2ff', act: 'skill' },
      { k: 'BASE_AA', lbl: aaChkM.ok ? '[F5] 🛡 기지 대공 사통 진입 (가능!)' : (cqMap && cqMap.isNaval ? '[F5] 항모 대공(호위함 전멸 시)' : '[F5] 기지 대공(레이더 점령 중 사용 불가)'), col: aaChkM.ok ? '#ffd166' : '#64748b', act: 'baseAa' },
    ];
    for (const sb of skBtns) {
      drawChamferBox(ctx, px, py2, pw, 24, 'rgba(10,32,36,0.92)', sb.col, 4, 1.3);
      txtFit(ctx, sb.lbl, px + pw / 2, py2 + 16, pw - 14, sb.col, 'center', 9.5, 8);
      W._awacsMapHits.push({ x: px, y: py2, w: pw, h: 24, act: sb.act, skillKey: sb.k });
      py2 += 27;
    }
  }
  const fdir = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, 1];
  ctx.strokeStyle = '#5cf'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(px + fdir[0] * 14, py - fdir[2] * 14); ctx.stroke();
  ctx.fillStyle = '#5cf'; ctx.beginPath(); ctx.arc(px, py, 5, 0, 7); ctx.fill();
  
  if (P.hasSdb && P.sdbPts && P.sdbPts.length > 0) {
    const maxR = typeof calcSdbMaxRange === 'function' ? calcSdbMaxRange(P, 0) : 40000;
    const isB6113 = !!P.hasB61_13;
    const lethalR = (typeof B61_13 !== 'undefined' && B61_13.lethalR) ? B61_13.lethalR : 9000;
    const shockR = (typeof B61_13 !== 'undefined' && B61_13.blastR) ? B61_13.blastR : 14500;
    P.sdbPts.forEach((pt, idx) => {
      const [wx, wy] = toMap(pt[0], pt[2]);
      const d = Math.hypot(pt[0] - P.pos[0], pt[2] - P.pos[2]);
      const inR = d <= maxR;
      const col = isB6113 ? (inR ? '#ff5555' : '#ffaa44') : (inR ? '#7dff8a' : '#ffaa44');
      if (isB6113) {
        ctx.save();
        // 14.5 km 외곽 폭풍 충격파 반경 (황색 점선)
        ctx.strokeStyle = 'rgba(255, 190, 65, 0.72)';
        ctx.fillStyle = 'rgba(255, 165, 40, 0.07)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.arc(wx, wy, Math.max(8, shockR * scale), 0, 7); ctx.fill(); ctx.stroke();
        // 9.0 km 즉사 화구 반경 (적색 실선)
        ctx.setLineDash([]);
        ctx.strokeStyle = 'rgba(255, 65, 65, 0.85)';
        ctx.fillStyle = 'rgba(255, 55, 55, 0.14)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(wx, wy, Math.max(5, lethalR * scale), 0, 7); ctx.fill(); ctx.stroke();
        ctx.restore();
      }
      ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx - 7, wy - 7); ctx.lineTo(wx + 7, wy + 7);
      ctx.moveTo(wx - 7, wy + 7); ctx.lineTo(wx + 7, wy - 7);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(wx, wy, 10, 0, 7); ctx.stroke();
      txt(ctx, isB6113 ? `☢ B61-13 #${idx + 1} (${(d / 1000).toFixed(1)}km · 9/14.5km)` : `#${idx + 1} (${(d / 1000).toFixed(1)}km)`, wx, wy - 14, col, 'center', 12);
    });
  } else if (P.kh29Pt) { 
    const [wx, wy] = toMap(P.kh29Pt[0], P.kh29Pt[2]);
    const pingDistKm = (V.dist(P.kh29Pt, P.pos) / 1000).toFixed(1);
    const showCcrp = P.hasCcrp && P.bombType && P.bombType !== 'b61' && (P.st.bomb || 0) > 0;
    if (P.hasTfr && !(showCcrp && P.ccrp && P.ccrp.armed)) {
      ctx.save();
      ctx.strokeStyle = P.tfrOn ? 'rgba(76, 255, 184, 0.52)' : 'rgba(90, 210, 255, 0.36)';
      ctx.lineWidth = P.tfrOn ? 1.8 : 1.3;
      ctx.setLineDash([7, 4]);
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(wx, wy); ctx.stroke();
      ctx.restore();
    }
    if (showCcrp) {
      const c = P.ccrp || { armed: false, qty: 4, spacing: 120 };
      const cCol = c.armed ? '#4cff8a' : '#ffd24a';
      const fwd = (c.sol && c.sol.fwd2D) ? c.sol.fwd2D : [fdir[0], fdir[2]];
      const effQty = Math.min(c.qty, Math.max(1, P.st.bomb || 1));
      const halfSpan = (effQty - 1) * c.spacing * 0.5;
      if (c.armed) {
        ctx.save();
        ctx.strokeStyle = 'rgba(76, 255, 138, 0.35)'; ctx.lineWidth = 1.5; ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(wx, wy); ctx.stroke();
        ctx.restore();
      }
      const B = BOMB[P.bombType];
      if (B && B.radius) {
        const radPx = Math.max(6, B.radius * scale);
        ctx.save();
        ctx.strokeStyle = c.armed ? 'rgba(76, 255, 138, 0.55)' : 'rgba(255, 210, 74, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(wx, wy, radPx, 0, 7); ctx.stroke();
        ctx.restore();
      }
      if (effQty > 1) {
        const [sx, sy] = toMap(P.kh29Pt[0] - fwd[0] * halfSpan, P.kh29Pt[2] - fwd[1] * halfSpan);
        const [ex, ey] = toMap(P.kh29Pt[0] + fwd[0] * halfSpan, P.kh29Pt[2] + fwd[1] * halfSpan);
        ctx.strokeStyle = cCol; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
        for (let i = 0; i < effQty; i++) {
          const off = halfSpan - i * c.spacing;
          const [ix, iy] = toMap(P.kh29Pt[0] - fwd[0] * off, P.kh29Pt[2] - fwd[1] * off);
          ctx.fillStyle = cCol; ctx.beginPath(); ctx.arc(ix, iy, 3.2, 0, 7); ctx.fill();
        }
      }
      ctx.strokeStyle = cCol; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx, wy - 10); ctx.lineTo(wx + 10, wy); ctx.lineTo(wx, wy + 10); ctx.lineTo(wx - 10, wy);
      ctx.closePath(); ctx.stroke();
      txt(ctx, `CCRP${P.hasTfr ? '+TFR' : ''} ${c.armed ? '[ARM]' : '[SAFE]'} x${effQty}/${c.spacing}m · ${pingDistKm}km`, wx, wy - 16, cCol, 'center', 12);
    } else if (P.hasTfr) {
      const tCol = P.tfrOn ? '#4cffb8' : '#5cf';
      ctx.strokeStyle = tCol; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(wx, wy - 10); ctx.lineTo(wx + 10, wy); ctx.lineTo(wx, wy + 10); ctx.lineTo(wx - 10, wy);
      ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(wx, wy, 14, 0, 7); ctx.stroke();
      txt(ctx, `${P.tfrOn ? 'TFR 목적지 [유도중]' : 'TFR 목적지'} · ${pingDistKm}km`, wx, wy - 18, tCol, 'center', 12);
    } else {
      ctx.strokeStyle = '#ff5'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(wx - 8, wy - 8); ctx.lineTo(wx + 8, wy + 8); ctx.moveTo(wx - 8, wy + 8); ctx.lineTo(wx + 8, wy - 8); ctx.stroke();
      ctx.beginPath(); ctx.arc(wx, wy, 11, 0, 7); ctx.stroke();
      txt(ctx, `PING · ${pingDistKm}km`, wx, wy - 15, '#ff5', 'center', 12);
    }
  }
  
  for (const m of (W.kh47s || [])) {
    if (!m.alive) continue;
    const [mx, my] = toMap(m.pos[0], m.pos[2]);
    ctx.fillStyle = '#ff6a2a'; ctx.beginPath(); ctx.arc(mx, my, 5, 0, 7); ctx.fill();
    txt(ctx, `${m.name || 'Kh-47M2'} (${Math.ceil(m.hp || 90)}HP)`, mx, my - 10, '#ff6a2a', 'center', 11);
  }
  for (const m of (W.ashms || [])) {
    if (!m.alive) continue;
    const [mx, my] = toMap(m.pos[0], m.pos[2]);
    ctx.fillStyle = m.active ? '#f55' : '#5cf'; ctx.beginPath(); ctx.arc(mx, my, 4, 0, 7); ctx.fill();
    txt(ctx, `${m.name}${m.active ? ' [ACT]' : ''} (${Math.ceil(m.hp || 120)}HP)`, mx, my - 10, m.active ? '#f55' : '#5cf', 'center', 11);
  }
  for (const w of (W.wingmen || [])) {
    if (!w.alive || !w.isUav45) continue;
    const [wx, wy] = toMap(w.pos[0], w.pos[2]);
    ctx.fillStyle = '#6cf'; ctx.beginPath(); ctx.arc(wx, wy, 4, 0, 7); ctx.fill();
    txt(ctx, `${w.code} (${Math.ceil(w.hp)}HP)`, wx, wy - 10, '#6cf', 'center', 11);
  }
  for (const m of (W.admms || [])) {
    if (!m.alive) continue;
    const [mx, my] = toMap(m.pos[0], m.pos[2]);
    ctx.fillStyle = '#ff4a6a'; ctx.beginPath(); ctx.arc(mx, my, 3, 0, 7); ctx.fill();
  }
  for (const m of (W.kh31ps || [])) {
    if (!m.alive) continue;
    const [mx, my] = toMap(m.pos[0], m.pos[2]);
    ctx.fillStyle = '#ff5'; ctx.beginPath(); ctx.arc(mx, my, 4, 0, 7); ctx.fill();
    txt(ctx, `Kh-31P (${Math.ceil(m.hp || 105)}HP)`, mx, my - 10, '#ff5', 'center', 11);
  }
  for (const m of (W.kh69s || [])) {
    if (!m.alive) continue;
    const [mx, my] = toMap(m.pos[0], m.pos[2]);
    ctx.fillStyle = '#5cf'; ctx.beginPath(); ctx.arc(mx, my, 4, 0, 7); ctx.fill();
    txt(ctx, `${m.name || 'Kh-69'} [TERCOM] (${Math.ceil(m.hp || 115)}HP)`, mx, my - 10, '#5cf', 'center', 11);
    if (m.target) {
      const [tx2, ty2] = toMap(m.target[0], m.target[2]);
      ctx.strokeStyle = 'rgba(90, 200, 255, 0.5)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(tx2, ty2); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  for (const m of (W.sdbs || [])) {
    if (!m.alive) continue;
    const [mx, my] = toMap(m.pos[0], m.pos[2]);
    ctx.fillStyle = '#7dff8a'; ctx.beginPath(); ctx.arc(mx, my, 3.5, 0, 7); ctx.fill();
    txt(ctx, `${m.name || 'GBU-39'} [${m.phase}]`, mx, my - 10, '#7dff8a', 'center', 11);
    if (m.target) {
      const [tx2, ty2] = toMap(m.target[0], m.target[2]);
      ctx.strokeStyle = 'rgba(125, 255, 138, 0.5)'; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
      ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(tx2, ty2); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  for (const m of (W.kh29s || [])) {
    if (!m.alive) continue;
    const [mx, my] = toMap(m.pos[0], m.pos[2]), col = m.locked ? '#f66' : '#5cf';
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(mx, my, 4, 0, 7); ctx.fill();
    txt(ctx, m.locked ? 'LOCKED' : 'Kh-29TE', mx, my - 10, col, 'center', 11);
    if (m.locked && m.target) {
      const [tx2, ty2] = toMap(m.target[0], m.target[2]);
      ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(tx2, ty2); ctx.stroke(); ctx.setLineDash([]);
    }
  }
  
  const maxSdbPins = typeof getSdbPinCap === 'function' ? getSdbPinCap(P) : (P.hasAasm ? 4 : (P.hasGbu27 || P.hasGbu31 || P.hasJsow || P.hasB61_13) ? 2 : 8);
  const sdbHint = P.hasSdb ? `  |  ${sdbSpec(P).name} 다중 타겟 ${(P.sdbPts || []).length}/${Math.min(maxSdbPins, Math.max(1, P.st.sdb || maxSdbPins))}개 (좌클릭: 추가/해제)` : '';
  const ccrpMapHint = P.hasCcrp
    ? `  |  CCRP [${P.ccrp && P.ccrp.armed ? 'ARMED' : 'SAFE'}] x${P.ccrp ? P.ccrp.qty : 4}/${P.ccrp ? P.ccrp.spacing : 120}m (${W.mission === 11 ? '- 무장 · PgUp 발수 · PgDn 간격' : 'F7/- 무장 · F8/PgUp 발수 · F9/PgDn 간격'})`
    : '';
  txtFit(ctx, `전술 지도 [배율: ${zoom}x] (M: 닫기 · 좌클릭: ${P.hasTfr ? '전술 핑/TFR 목적지 지정 · 우클릭한 채 그리기: TFR 경로' : '전술 핑 지정'} · C: 핑 해제 · 우클릭: 10배 확대/원복)${sdbHint}`, VW / 2, 30, VW - 40, zoom > 1 ? '#ff5' : '#5cf', 'center', 14.5, 10);
  txtFit(ctx, `빨간 사각형: 적 함선/지상 표적  |  청색 화살표: 내 위치  |  ${P.hasTfr ? '청록 마름모: TFR 최종 목적지(핑)' : '노란 X: 전술 핑(3D HUD 표시)'}${ccrpMapHint}`, VW / 2, VH - 24, VW - 40, P.hasCcrp && P.ccrp && P.ccrp.armed ? '#7dff8a' : '#8ab', 'center', 13, 10);
  // TFR 경로: 그은 선과 진행 방향, 회피 허용 폭(옅은 띠). 긋는 중인 선도 보여준다
  const drawing = v.routeDrag && v.routeDrag.pts.length > 1 ? v.routeDrag.pts : null;
  const pts = drawing || (P.tfrRoute && P.tfrRoute.pts);
  if (pts) {
    const px2 = pts.map((q) => toMap(q[0], q[2]));
    const half = ((typeof TFR_NAV_SPEC !== 'undefined' && TFR_NAV_SPEC.maxOffset) || 1500) * scale;
    const trace = () => { ctx.beginPath(); px2.forEach((q, i) => (i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]))); };
    ctx.save();
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(76,255,184,0.12)'; ctx.lineWidth = half * 2; trace(); ctx.stroke();
    ctx.strokeStyle = '#4cffb8'; ctx.lineWidth = 2; trace(); ctx.stroke();
    ctx.beginPath(); ctx.arc(px2[0][0], px2[0][1], 4, 0, Math.PI * 2); ctx.stroke();
    // 끝의 화살표
    const [bx, by] = px2[px2.length - 1];
    let k = px2.length - 2;
    while (k > 0 && Math.hypot(bx - px2[k][0], by - px2[k][1]) < 8) k--;
    const l = Math.max(1e-3, Math.hypot(bx - px2[k][0], by - px2[k][1])), ux = (bx - px2[k][0]) / l, uy = (by - px2[k][1]) / l;
    ctx.beginPath(); ctx.moveTo(bx - ux * 12 - uy * 6, by - uy * 12 + ux * 6); ctx.lineTo(bx, by); ctx.lineTo(bx - ux * 12 + uy * 6, by - uy * 12 - ux * 6); ctx.stroke();
    let km = 0;
    for (let i = 1; i < pts.length; i++) km += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2]) / 1000;
    txt(ctx, `TFR ${km.toFixed(1)}km`, bx, by - 10, '#4cffb8', 'center', 12);
    ctx.restore();
  }
}

function drawLantirnPip(ctx, W) {
  const P = W.player;
  if (!P || !P.alive || !P.ac || !P.ac.hasTgp) return;
  if (P.wsel !== 5 && P.wsel !== 6) return;
  if ((W.guidedMissile && W.guidedMissile.alive) || (W.kh29Guide && W.kh29Guide.alive)) return;

  const aimPt = P.tgpPt || P.agmPt || agmPoint(P.pos, P.f, 25000);
  if (!aimPt) return;

  const pipW = 300, pipH = 200, pipX = VW - pipW - 20, pipY = 20;
  const podPos = V.madd(V.madd(P.pos, P.u, -1.2), P.f, 2.5);
  const dir = V.norm(V.sub(aimPt, podPos));
  const r = V.norm(V.cross([0, 1, 0], dir)), u = V.cross(dir, r);
  const sv = { pos: CAM.pos, r: CAM.r, u: CAM.u, f: CAM.f, VW, VH, FOCAL };

  CAM.pos = podPos; CAM.r = r; CAM.u = u; CAM.f = dir;
  VW = pipW; VH = pipH; FOCAL = pipH * 3.2; // 고배율 광학 줌(3.2x)

  ctx.save();
  ctx.translate(pipX, pipY);
  ctx.beginPath(); ctx.rect(0, 0, pipW, pipH); ctx.clip();
  const g = ctx.createLinearGradient(0, 0, 0, pipH);
  g.addColorStop(0, 'rgb(18, 48, 32)'); g.addColorStop(1, 'rgb(42, 88, 58)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, pipW, pipH);
  _losFrameCache.clear();
  drawTerrain(ctx, W, { isPip: true });
  drawWorld(ctx, W);
  drawTgtMarkers(ctx, W);
  _losFrameCache.clear();

  // FLIR 그린 필터 오버레이 + 타게팅 포드 레티클
  ctx.fillStyle = 'rgba(20, 190, 80, 0.14)';
  ctx.fillRect(0, 0, pipW, pipH);

  const cx = pipW / 2, cy = pipH / 2;
  const isPoint = P.tgpMode === 'POINT' && P.tgpTgt && P.tgpTgt.alive;
  ctx.strokeStyle = isPoint ? '#7dff8a' : '#ffd24a';
  ctx.lineWidth = 1.8;
  ctx.strokeRect(cx - 18, cy - 18, 36, 36);
  ctx.beginPath();
  ctx.moveTo(cx - 42, cy); ctx.lineTo(cx - 20, cy);
  ctx.moveTo(cx + 20, cy); ctx.lineTo(cx + 42, cy);
  ctx.moveTo(cx, cy - 42); ctx.lineTo(cx, cy - 20);
  ctx.moveTo(cx, cy + 20); ctx.lineTo(cx, cy + 42);
  ctx.stroke();

  const dk = (V.dist(aimPt, P.pos) / 1000).toFixed(1);
  const tgtLabel = (isPoint && (P.tgpTgt.name || P.tgpTgt.kind)) ? (P.tgpTgt.name || P.tgpTgt.kind.toUpperCase()) : 'GROUND COORD';
  txt(ctx, `${P.tgpMode || 'BORE'} TRK [${tgtLabel}]`, 8, 16, '#7dff8a', 'left', 11);
  txt(ctx, `LSR ${dk}km`, pipW - 8, 16, '#7dff8a', 'right', 11);
  txt(ctx, `T:표적순환  Alt:시선조준  L:고정`, pipW / 2, pipH - 8, '#bfe8d0', 'center', 11);
  ctx.restore();

  CAM.pos = sv.pos; CAM.r = sv.r; CAM.u = sv.u; CAM.f = sv.f; VW = sv.VW; VH = sv.VH; FOCAL = sv.FOCAL;
  ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = 2; ctx.strokeRect(pipX, pipY, pipW, pipH);
  txt(ctx, `${(P.ac && P.ac.tgpName) || 'AN/AAQ-14 LANTIRN'} TGP [FLIR 3.2x]`, pipX + pipW / 2, pipY - 6, '#7dff8a', 'center', 12);
}

function drawKh29Pip(ctx, W) {
  const m = W.kh29Guide; if (!m || !m.alive || m.locked) return;
  const pipW = 300, pipH = 200, pipX = VW - pipW - 20, pipY = 20;
  const dir = m.loalDir ? V.norm(m.loalDir) : V.norm(m.vel);
  const upRef = Math.abs(dir[1]) > 0.96 ? [1, 0, 0] : [0, 1, 0];
  const r = V.norm(V.cross(upRef, dir)), u = V.cross(dir, r);
  const sv = { pos: CAM.pos, r: CAM.r, u: CAM.u, f: CAM.f, VW: VW, VH: VH, FOCAL };
  CAM.pos = m.pos; CAM.r = r; CAM.u = u; CAM.f = dir;
  const svVW = VW, svVH = VH, svFOCAL = FOCAL;
  VW = pipW; VH = pipH; FOCAL = pipH * 1.45;
  ctx.save(); ctx.translate(pipX, pipY); ctx.beginPath(); ctx.rect(0, 0, pipW, pipH); ctx.clip();
  const g = ctx.createLinearGradient(0, 0, 0, pipH); g.addColorStop(0, 'rgb(45,80,115)'); g.addColorStop(1, 'rgb(165,190,205)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, pipW, pipH);
  _losFrameCache.clear();
  drawTerrain(ctx, W, { isPip: true }); drawWorld(ctx, W); drawTgtMarkers(ctx, W);
  _losFrameCache.clear();
  if (m.snapEntity && m.snapEntity.alive) {
    const sp = proj(m.snapEntity.pos);
    if (sp) {
      ctx.strokeStyle = '#ffea55'; ctx.lineWidth = 2;
      ctx.strokeRect(sp[0] - 13, sp[1] - 13, 26, 26);
      txt(ctx, 'SNAP', sp[0], sp[1] - 17, '#ffea55', 'center', 10);
    }
  }
  if (m.aimPt) {
    const s = proj(m.aimPt);
    if (s) {
      ctx.strokeStyle = m.snapEntity ? '#ffea55' : '#3f3'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(s[0], s[1], 9, 0, 7);
      ctx.moveTo(s[0] - 14, s[1]); ctx.lineTo(s[0] - 5, s[1]);
      ctx.moveTo(s[0] + 5, s[1]); ctx.lineTo(s[0] + 14, s[1]);
      ctx.moveTo(s[0], s[1] - 14); ctx.lineTo(s[0], s[1] - 5);
      ctx.moveTo(s[0], s[1] + 5); ctx.lineTo(s[0], s[1] + 14);
      ctx.stroke();
    }
  }
  ctx.restore();
  CAM.pos = sv.pos; CAM.r = sv.r; CAM.u = sv.u; CAM.f = sv.f; VW = svVW; VH = svVH; FOCAL = svFOCAL;
  ctx.strokeStyle = m.snapEntity ? '#ffea55' : (m.isSlamEr ? '#ff9a3c' : '#5cf'); ctx.lineWidth = 2; ctx.strokeRect(pipX, pipY, pipW, pipH);
  const remKm = m.aimPt ? (V.dist(m.pos, m.aimPt) / 1000).toFixed(1) : '--';
  if (m.isSlamEr) {
    const rtLeft = Math.max(0, (m.retargetMax != null ? m.retargetMax : 2) - (m.retargetUsed || 0));
    txt(ctx, `${m.spec && m.spec.isKd88 ? 'KD-88' : 'SLAM-ER'} MITL EO-PIP · ${remKm}km · 재지정 ${rtLeft}/2`, pipX + pipW / 2, pipY - 8, m.snapEntity ? '#ffea55' : '#ff9a3c', 'center', 11.5);
    txt(ctx, '⚠ 수동 락온 필수 (우측Shift/Enter/L · 자동 돌입 불가)', pipX + pipW / 2, pipY + pipH + 16, '#ffd24a', 'center', 11);
  } else {
    txt(ctx, `${(m.spec && m.spec.name) || 'Kh-29TE'} EO-LOAL · ${remKm}km`, pipX + pipW / 2, pipY - 8, m.snapEntity ? '#ffea55' : '#5cf', 'center', 12);
    txt(ctx, '화살표 조준 · 우측Shift/L 락온 고정', pipX + pipW / 2, pipY + pipH + 16, '#5cf', 'center', 11);
  }
}

function drawAoaLimiterEvadeHud(ctx, W, P) {
  if (!P || !P.alive || !P.aoaLimActive) return;
  let bestM = null, bestTti = Infinity;
  const threats = [
    ...(W.missiles || []).filter((m) => m.alive && !m.lost && !m.hpmAttached && (m.tgt === P || m.orig === P)),
    ...(W.sams || []).filter((s) => s.alive && !s.lost && (s.tgt === P || s.orig === P)),
  ];
  for (const m of threats) {
    const d = V.dist(m.pos, P.pos);
    const cl = Math.max(120, -rangeRate(m.pos, m.vel, P.pos, P.vel));
    const tti = d / cl;
    if (tti < bestTti) { bestM = m; bestTti = tti; }
  }

  // 상단 코디움 오렌지 AOA 리미터 배너
  const used = (P.aoaLimUsedT || 0).toFixed(1);
  const nextCd = ((P.aoaLimUsedT || 0) * ((typeof AOA_LIMITER_SPEC !== 'undefined' && AOA_LIMITER_SPEC.cdMultiplier) || 20)).toFixed(0);
  const aoaBanner = `⚡ AOA LIMITER ACTIVE [20G / MSL GUIDE -50%]  사용 ${used}s (해제 시 쿨다운 ${nextCd}s)`;
  const aoaW = Math.min(VW - 40, Math.max(470, Math.ceil(measureTxtW(ctx, aoaBanner, 13)) + 34));
  drawChamferBox(ctx, VW / 2 - aoaW / 2, 96, aoaW, 30, 'rgba(40, 18, 6, 0.86)', '#ff9a3c', 6, 1.8);
  txtFit(ctx, aoaBanner, VW / 2, 116, aoaW - 22, '#ff9a3c', 'center', 13, 9.5);

  if (!bestM) return;

  // 미사일 진행 방향(mDir)과 내 기수(P.f)에 대해 가장 빠르게 각속도를 벌릴 수 있는 직교 회피 벡터(evadeDir) 계산
  const mDir = V.norm(bestM.vel);
  let perp = V.sub(P.f, V.mul(mDir, V.dot(P.f, mDir)));
  if (V.len(perp) < 0.08) perp = V.cross(mDir, [0, 1, 0]);
  const evadeDir = V.norm(V.add(V.norm(perp), [0, 0.18, 0]));
  const evScr = dirScr(evadeDir);
  const bore = dirScr(P.f) || [VW / 2, VH / 2];
  const errDeg = (V.angle(P.f, evadeDir) * R2D);
  const goodEvade = errDeg <= 22;
  const col = goodEvade ? '#7dff8a' : '#ff9a3c';

  if (evScr) {
    const ex = clamp(evScr[0], 70, VW - 70), ey = clamp(evScr[1], 70, VH - 70);
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.5;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.moveTo(bore[0], bore[1]);
    ctx.lineTo(ex, ey);
    ctx.stroke();
    ctx.setLineDash([]);

    // 이중 다이아몬드 회피 게이트 마커
    for (const r of [16, 24]) {
      ctx.beginPath();
      ctx.moveTo(ex, ey - r); ctx.lineTo(ex + r, ey);
      ctx.lineTo(ex, ey + r); ctx.lineTo(ex - r, ey);
      ctx.closePath();
      ctx.stroke();
    }
    txt(ctx, goodEvade ? '★ OPTIMAL EVADE ANGLE (MISSILE -50%)' : `◀ PULL TO EVADE VECTOR (${errDeg.toFixed(0)}° / TTI ${bestTti.toFixed(1)}s) ▶`, ex, ey - 30, col, 'center', 13);
    ctx.restore();
  }
}

function drawCompassTape(ctx, W, P) {
  const hdg = (Math.atan2(P.f[0], P.f[2]) * R2D + 360) % 360;
  const cx = VW / 2, ty = 14, tw = 380, th = 28;
  drawChamferBox(ctx, cx - tw / 2, ty, tw, th, 'rgba(6, 18, 14, 0.78)', 'rgba(125, 255, 138, 0.55)', 6, 1.5);

  ctx.save();
  ctx.beginPath();
  ctx.rect(cx - tw / 2 + 4, ty, tw - 8, th);
  ctx.clip();

  const pxPerDeg = (tw - 20) / 90; // ±45도 표시
  const cardinals = { 0: 'N', 45: 'NE', 90: 'E', 135: 'SE', 180: 'S', 225: 'SW', 270: 'W', 315: 'NW', 360: 'N' };
  const startDeg = Math.floor((hdg - 50) / 5) * 5;
  const endDeg = Math.ceil((hdg + 50) / 5) * 5;

  ctx.strokeStyle = 'rgba(125, 255, 138, 0.65)';
  ctx.lineWidth = 1.2;
  for (let d = startDeg; d <= endDeg; d += 5) {
    const diff = d - hdg;
    const x = cx + diff * pxPerDeg;
    const normD = ((d % 360) + 360) % 360;
    const isMajor = normD % 15 === 0;
    ctx.beginPath();
    ctx.moveTo(x, ty + th);
    ctx.lineTo(x, ty + th - (isMajor ? 9 : 5));
    ctx.stroke();

    if (cardinals[normD]) {
      txt(ctx, cardinals[normD], x, ty + 15, '#ffea55', 'center', 12);
    } else if (normD % 30 === 0) {
      txt(ctx, String(normD / 10).padStart(2, '0'), x, ty + 14, 'rgba(160, 255, 185, 0.85)', 'center', 11);
    }
  }

  // 현재 선택 표적 또는 보스 방위 마커를 컴퍼스 테이프 위에 표시
  const R = P.radar;
  let refPos = null;
  if (R && R.tgt && R.tracks[R.tgt] && R.tracks[R.tgt].e.alive) refPos = R.tracks[R.tgt].pos;
  else if (W.sub && W.sub.alive) refPos = W.sub.pos;
  else if (W.aas && W.aas.alive) refPos = W.aas.pos;
  else if (W.silo && W.silo.alive) refPos = W.silo.pos;
  if (refPos) {
    const tgtBrg = (Math.atan2(refPos[0] - P.pos[0], refPos[2] - P.pos[2]) * R2D + 360) % 360;
    let dBrg = ((tgtBrg - hdg + 540) % 360) - 180;
    const tx = clamp(cx + dBrg * pxPerDeg, cx - tw / 2 + 10, cx + tw / 2 - 10);
    ctx.fillStyle = '#ff5555';
    ctx.beginPath();
    ctx.moveTo(tx, ty + th - 2);
    ctx.lineTo(tx - 5, ty + th - 10);
    ctx.lineTo(tx + 5, ty + th - 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 중앙 상단 현재 기수 방위 디지털 박스 & 포인터
  const hBoxW = 54, hBoxH = 20;
  drawChamferBox(ctx, cx - hBoxW / 2, ty + th + 2, hBoxW, hBoxH, 'rgba(8, 26, 18, 0.92)', '#7dff8a', 4, 1.5);
  txt(ctx, Math.round(hdg).toString().padStart(3, '0') + '°', cx, ty + th + 16, '#fff', 'center', 13);
}

function drawFlightTapes(ctx, W, P) {
  const spdKt = V.len(P.vel) * 1.944;
  const altM = P.pos[1];
  const aglM = Math.max(0, altM - terrainH(P.pos[0], P.pos[2]));
  const mach = V.len(P.vel) / soundSpd(altM);

  const tapeH = 220, tapeW = 68;
  const cy = VH / 2 - 10;
  const lx = Math.max(44, Math.floor(VW * 0.19));
  const rx = Math.min(VW - 44 - tapeW, Math.floor(VW * 0.81) - tapeW);

  // --- 좌측: 속도(SPD) 테이프 (최적 코너 속도에 가까울수록 파란색, 최적속 위면 흰색, 아래면 빨간색) ---
  const spdAg = P.spdAgility || ((typeof calcSpeedAgility === 'function') ? calcSpeedAgility(P.ac, spdKt) : { optKt: 420, closeness: 0, diffKt: 0, turnMul: 1 });
  const optKt = spdAg.optKt || 420;
  const spdBandColor = (ktVal, alpha) => {
    const sa = (typeof calcSpeedAgility === 'function') ? calcSpeedAgility(P.ac, ktVal) : spdAg;
    const c = clamp(sa.closeness || 0, 0, 1);
    // 파란색(최적속): RGB(55, 175, 255)
    // 최적속 위(고속): 흰색 RGB(255, 255, 255)
    // 최적속 아래(저속): 빨간색 RGB(255, 65, 65)
    const baseR = ktVal >= optKt ? 255 : 255;
    const baseG = ktVal >= optKt ? 255 : 65;
    const baseB = ktVal >= optKt ? 255 : 65;
    const r = Math.round(baseR + (55 - baseR) * c);
    const g = Math.round(baseG + (175 - baseG) * c);
    const b = Math.round(baseB + (255 - baseB) * c);
    return alpha != null ? `rgba(${r}, ${g}, ${b}, ${alpha})` : `rgb(${r}, ${g}, ${b})`;
  };
  const curSpdCol = spdBandColor(spdKt);
  const curSpdBorder = spdBandColor(spdKt, 0.85);
  const curSpdBg = spdBandColor(spdKt, 0.16);

  drawChamferBox(ctx, lx, cy - tapeH / 2, tapeW, tapeH, 'rgba(4, 14, 20, 0.58)', curSpdBorder, 6, 1.5);
  txt(ctx, `SPD kt (OPT ${optKt})`, lx + tapeW / 2, cy - tapeH / 2 - 8, curSpdCol, 'center', 10);

  ctx.save();
  ctx.beginPath(); ctx.rect(lx, cy - tapeH / 2 + 2, tapeW, tapeH - 4); ctx.clip();
  const pxPerKt = 1.1; // ±100kt 범위
  // 테이프 내부 최적속도(optKt) 파란색 하이라이트 가이드 밴드 & 마커 표시
  const optY = cy - (optKt - spdKt) * pxPerKt;
  const bandHalfPx = ((spdAg.spec && spdAg.spec.bandHalfKt) || 85) * 0.45 * pxPerKt;
  ctx.fillStyle = 'rgba(45, 160, 255, 0.16)';
  ctx.fillRect(lx + 2, optY - bandHalfPx, tapeW - 4, bandHalfPx * 2);
  if (optY >= cy - tapeH / 2 - 10 && optY <= cy + tapeH / 2 + 10) {
    ctx.strokeStyle = 'rgba(70, 190, 255, 0.95)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx + 4, optY);
    ctx.lineTo(lx + tapeW - 2, optY);
    ctx.stroke();
    txt(ctx, '★OPT', lx + 6, optY - 3, '#4dc3ff', 'left', 9);
  }

  const sKt0 = Math.floor((spdKt - 110) / 20) * 20;
  const sKt1 = Math.ceil((spdKt + 110) / 20) * 20;
  ctx.lineWidth = 1.3;
  for (let k = sKt0; k <= sKt1; k += 20) {
    if (k < 0) continue;
    const y = cy - (k - spdKt) * pxPerKt;
    const isMaj = k % 100 === 0;
    const tickCol = spdBandColor(k, isMaj ? 0.92 : 0.70);
    ctx.strokeStyle = tickCol;
    ctx.beginPath();
    ctx.moveTo(lx + tapeW, y);
    ctx.lineTo(lx + tapeW - (isMaj ? 14 : 7), y);
    ctx.stroke();
    if (isMaj && y >= cy - tapeH / 2 + 12 && y <= cy + tapeH / 2 - 8 && Math.abs(y - cy) > 18) {
      txt(ctx, String(k), lx + tapeW - 18, y + 4, tickCol, 'right', 11);
    }
  }
  ctx.restore();

  // 좌측 중앙 현재 속도 디지털 판독 박스 (최적속 가까울수록 파란색, 위면 흰색, 아래면 빨간색)
  drawChamferBox(ctx, lx - 6, cy - 14, tapeW + 14, 28, 'rgba(8, 18, 28, 0.95)', curSpdCol, 5, 2.0);
  ctx.fillStyle = curSpdBg;
  ctx.fillRect(lx - 4, cy - 12, tapeW + 10, 24);
  txt(ctx, spdKt.toFixed(0), lx + tapeW - 2, cy + 5, curSpdCol, 'right', 17);

  // 속도 테이프 하단: 마하수, G-포스 바, AoA
  const subY = cy + tapeH / 2 + 18;
  const subW = tapeW + 38;
  drawChamferBox(ctx, lx - 4, subY - 13, subW, 62, 'rgba(6, 18, 14, 0.78)', 'rgba(125, 255, 138, 0.4)', 5, 1.2);
  txtFit(ctx, `MACH ${mach.toFixed(2)}`, lx + 4, subY + 2, subW - 14, mach >= 1.0 ? '#5cf' : '#7dff8a', 'left', 12, 9);
  const gCol = Math.abs(P.G) > P.ac.fcsG * 0.95 ? '#ff5555' : P.G > 6 ? '#ffaa44' : '#7dff8a';
  txtFit(ctx, `G ${P.G.toFixed(1)} / ${P.ac.fcsG}G`, lx + 4, subY + 20, subW - 14, gCol, 'left', 12, 9);
  const aoaDeg = P.aoa * R2D;
  const aoaAbs = Math.abs(aoaDeg);
  const aoaStall = swingAero(P).aStall * R2D;
  const isRevFlow = !P.onGround && aoaAbs > 90 && spdKt > 25;
  const aoaLabel = isRevFlow ? `REV ${aoaDeg.toFixed(0)}°` : `AoA ${aoaDeg.toFixed(0)}°`;
  const aoaCol = isRevFlow ? '#ff3344' : aoaAbs > aoaStall ? '#ff5555' : '#9cf';
  txtFit(ctx, aoaLabel, lx + 4, subY + 38, subW - 14, aoaCol, 'left', 12, 9);

  // 이륙 V1/Vr 또는 착륙 Vref 보조 박스
  const vsp = vSpeeds(P);
  if (P.onGround && W.phase === 'TAKEOFF') {
    drawChamferBox(ctx, lx - 4, subY + 54, tapeW + 24, 42, 'rgba(12, 28, 22, 0.85)', '#ffea55', 5, 1.4);
    txt(ctx, `V1 ${vsp.v1.toFixed(0)}kt`, lx + 4, subY + 71, spdKt >= vsp.v1 ? '#7dff8a' : '#8cf', 'left', 12);
    txt(ctx, `Vr ${vsp.vr.toFixed(0)}kt`, lx + 4, subY + 88, spdKt >= vsp.vr ? '#ff5' : '#8cf', 'left', 12);
  } else if ((P.gear && !P.onGround) || W.phase === 'LANDING') {
    const dv = spdKt - vsp.vref;
    drawChamferBox(ctx, lx - 4, subY + 54, tapeW + 38, 26, 'rgba(12, 28, 22, 0.85)', Math.abs(dv) < 10 ? '#7dff8a' : '#fa4', 5, 1.4);
    txt(ctx, `Vref ${vsp.vref.toFixed(0)} (${dv >= 0 ? '+' : ''}${dv.toFixed(0)})`, lx + 4, subY + 71, Math.abs(dv) < 10 ? '#7dff8a' : '#fa4', 'left', 11);
  }

  // --- 우측: 고도(ALT) 테이프 ---
  drawChamferBox(ctx, rx, cy - tapeH / 2, tapeW, tapeH, 'rgba(4, 16, 12, 0.52)', 'rgba(125, 255, 138, 0.45)', 6, 1.4);
  txt(ctx, 'ALT m', rx + tapeW / 2, cy - tapeH / 2 - 8, '#7dff8a', 'center', 11);

  ctx.save();
  ctx.beginPath(); ctx.rect(rx, cy - tapeH / 2 + 2, tapeW, tapeH - 4); ctx.clip();
  const pxPerM = 0.22; // ±500m 범위
  const aM0 = Math.floor((altM - 520) / 50) * 50;
  const aM1 = Math.ceil((altM + 520) / 50) * 50;
  ctx.strokeStyle = 'rgba(125, 255, 138, 0.6)'; ctx.lineWidth = 1.2;
  for (let m = aM0; m <= aM1; m += 50) {
    if (m < 0) continue;
    const y = cy - (m - altM) * pxPerM;
    const isMaj = m % 200 === 0;
    ctx.beginPath();
    ctx.moveTo(rx, y);
    ctx.lineTo(rx + (isMaj ? 14 : 7), y);
    ctx.stroke();
    if (isMaj && y >= cy - tapeH / 2 + 12 && y <= cy + tapeH / 2 - 8 && Math.abs(y - cy) > 18) {
      txt(ctx, String(m), rx + 18, y + 4, 'rgba(160, 255, 185, 0.85)', 'left', 11);
    }
  }
  ctx.restore();

  // 우측 중앙 현재 고도 디지털 판독 박스
  drawChamferBox(ctx, rx - 8, cy - 14, tapeW + 14, 28, 'rgba(8, 28, 20, 0.95)', '#7dff8a', 5, 1.8);
  txt(ctx, altM.toFixed(0), rx + 2, cy + 5, '#fff', 'left', 17);

  // 고도 테이프 하단: AGL(지면고도) & VS(승강률)
  drawChamferBox(ctx, rx - 12, subY - 13, tapeW + 16, 46, 'rgba(6, 18, 14, 0.78)', 'rgba(125, 255, 138, 0.4)', 5, 1.2);
  const aglCol = (!P.onGround && aglM < 180) ? '#ff5555' : '#7dff8a';
  txt(ctx, `AGL ${aglM.toFixed(0)}m`, rx - 4, subY + 3, aglCol, 'left', 12);
  const vs = P.vel[1];
  txt(ctx, `VS ${vs >= 0 ? '+' : ''}${vs.toFixed(0)}m/s`, rx - 4, subY + 22, vs < -25 ? '#fa4' : '#9cf', 'left', 12);

  // 좌측 G-STRAIN 보조 막대 (조종 둔화 구간 시각화)
  const gStrain = clamp(P.gStrain || 0, 0, 1);
  if (gStrain > 0.25 && (P.gLocT || 0) <= 0) {
    const gBarW = tapeW + 8;
    const gBarY = subY + 46;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(lx, gBarY, gBarW, 4);
    ctx.fillStyle = gStrain > 0.75 ? '#ff3a4a' : '#ffaa33';
    ctx.fillRect(lx, gBarY, gBarW * gStrain, 4);
  }
}

function drawBvrDlzAndTti(ctx, W, P) {
  if (!P || !P.alive) return;
  const tapeH = 220, tapeW = 68;
  const cy = VH / 2 - 10;
  const rx = Math.min(VW - 44 - tapeW, Math.floor(VW * 0.81) - tapeW);
  const subY = cy + tapeH / 2 + 18;

  // (A) 우측 ALT 테이프 바깥쪽 BVR DLZ 수직 바
  if (typeof calcAamDlz === 'function') {
    const dlz = calcAamDlz(W, P);
    if (dlz) {
      const dlzW = 12, dlzH = 186;
      const dlzX = Math.min(VW - 86, rx + tapeW + 18);
      const dlzY = cy - dlzH / 2;
      const borderCol = dlz.tooClose ? '#ff4a4a' : dlz.inNez ? '#7dff8a' : dlz.inMax ? '#ffd24a' : 'rgba(125,255,138,0.45)';

      drawChamferBox(ctx, dlzX - 4, dlzY - 18, dlzW + 76, dlzH + 38, 'rgba(4, 15, 12, 0.62)', borderCol, 5, 1.3);
      const shortWpn = String(dlz.wpnName || 'AAM').replace('AIM-120', '120').replace('AIM-9', '9').replace('AIM-7', '7').slice(0, 8);
      txtFit(ctx, `DLZ ${shortWpn}`, dlzX + 34, dlzY - 6, 78, '#cfe8d8', 'center', 9.5, 8);

      // 수직 스케일 바 본체
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(dlzX, dlzY, dlzW, dlzH);
      ctx.strokeStyle = 'rgba(125, 255, 138, 0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(dlzX, dlzY, dlzW, dlzH);

      if (dlz.noRange) {
        txt(ctx, 'IRST', dlzX + dlzW + 6, cy - 4, '#ffaa44', 'left', 10);
        txt(ctx, 'NO RNG', dlzX + dlzW + 6, cy + 10, '#ffaa44', 'left', 9.5);
      } else {
        const scaleMax = Math.max(dlz.rMax * 1.24, dlz.d * 1.06, 5500);
        const yOf = (distM) => dlzY + dlzH - clamp(distM / scaleMax, 0, 1) * dlzH;
        const yMax = yOf(dlz.rMax);
        const yTr = yOf(dlz.rTr);
        const yMin = yOf(dlz.rMin);
        const yTgt = yOf(dlz.d);

        // Rmax ~ Rmin 유효 사거리 구간
        ctx.fillStyle = 'rgba(125, 255, 138, 0.20)';
        ctx.fillRect(dlzX + 1, yMax, dlzW - 2, Math.max(2, yMin - yMax));

        // Rtr(NEZ: 필중 구역) 채움 + 브래킷 강조
        ctx.fillStyle = dlz.inNez ? 'rgba(90, 255, 135, 0.68)' : 'rgba(255, 210, 74, 0.42)';
        ctx.fillRect(dlzX + 1, yTr, dlzW - 2, Math.max(3, yMin - yTr));
        ctx.strokeStyle = dlz.inNez ? '#7dff8a' : '#ffd24a';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(dlzX, yTr, dlzW, Math.max(3, yMin - yTr));

        // Rmax 상단 눈금 & Rmin 하단 눈금
        ctx.strokeStyle = '#9cf'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(dlzX - 2, yMax); ctx.lineTo(dlzX + dlzW + 4, yMax); ctx.stroke();
        txt(ctx, `Rmax ${(dlz.rMax / 1000).toFixed(0)}k`, dlzX + dlzW + 6, Math.max(dlzY + 9, yMax + 3), '#8de4ff', 'left', 8.5);

        ctx.strokeStyle = '#ff5a5a'; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(dlzX - 2, yMin); ctx.lineTo(dlzX + dlzW + 4, yMin); ctx.stroke();

        // R-27ET 등 장거리 열추적 미사일: 현재 표적 방위 기준 LOBL 열추적 락온 거리(24~50km) 눈금선 추가 표시
        if (dlz.lockR != null) {
          const yLk = yOf(dlz.lockR);
          ctx.strokeStyle = '#ff9a3c'; ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.moveTo(dlzX - 2, yLk); ctx.lineTo(dlzX + dlzW + 4, yLk); ctx.stroke();
          txt(ctx, `IR ${(dlz.lockR / 1000).toFixed(0)}k`, dlzX + dlzW + 6, clamp(yLk + 3, dlzY + 18, dlzY + dlzH - 8), '#ffaa44', 'left', 8.5);
        }

        // 실시간 표적 거리 캐럿(◄) + 거리/접근속도(Vc)
        const caretCol = dlz.tooClose ? '#ff4a4a' : dlz.inNez ? '#7dff8a' : dlz.inMax ? '#ffea55' : '#ffffff';
        ctx.fillStyle = caretCol;
        ctx.beginPath();
        ctx.moveTo(dlzX + dlzW + 1, yTgt);
        ctx.lineTo(dlzX + dlzW + 8, yTgt - 4.5);
        ctx.lineTo(dlzX + dlzW + 8, yTgt + 4.5);
        ctx.closePath();
        ctx.fill();
        const tagY = clamp(yTgt, dlzY + 18, dlzY + dlzH - 16);
        txt(ctx, `${(dlz.d / 1000).toFixed(1)}k`, dlzX + dlzW + 11, tagY + 1, caretCol, 'left', 10.5);
        txt(ctx, `${dlz.vcKt >= 0 ? '+' : ''}${Math.round(dlz.vcKt)}kt`, dlzX + dlzW + 11, tagY + 12, '#b8d8cc', 'left', 9);
      }

      // 하단 사격 판정 배지 (SHOOT / IN RNG / TOO CLOSE / NO LOBL / OUT RNG)
      let cueTxt = 'OUT RNG', cueCol = '#8aa';
      if (dlz.tooClose) { cueTxt = 'TOO CLOSE'; cueCol = '#ff5a5a'; }
      else if (dlz.noLoal && !dlz.irLocked) { cueTxt = 'NO IR LOCK'; cueCol = '#ffaa44'; }
      else if (dlz.inNez) { cueTxt = ((W.t * 6) | 0) % 2 === 0 ? '★ SHOOT ★' : 'IN NEZ'; cueCol = '#7dff8a'; }
      else if (dlz.inMax) { cueTxt = 'IN RANGE'; cueCol = '#ffd24a'; }
      txtFit(ctx, cueTxt, dlzX + 34, dlzY + dlzH + 14, 78, cueCol, 'center', 10, 8);
    }
  }

  // (B) ALT 테이프 AGL/VS 박스 하단: 비행 중 아군 AAM TTI / 피트불(ACT/PIT) / 수동 STT NOW 타이머
  if (typeof getPlayerActiveAamTimers === 'function') {
    const timers = getPlayerActiveAamTimers(W, P);
    W._hasDlzTtiPanel = timers.length > 0;
    if (timers.length > 0) {
      const tw = 166;
      const tx = Math.min(VW - tw - 12, rx - 12);
      const ty0 = subY + 40;
      timers.forEach((t, i) => {
        const ty = ty0 + i * 24;
        const flashStt = t.sttNow && (((W.t * 8) | 0) % 2 === 0);
        const isRamStall = t.ramState === 'FLAMEOUT';
        const isRamMax = t.ramState === 'TERMINAL';
        const col = t.sttNow ? (flashStt ? '#ff3a4a' : '#ffd24a') : isRamStall ? '#ff9c38' : t.isPit ? '#7dff8a' : isRamMax ? '#5ff0ff' : t.isArh ? '#55d8ff' : '#ffea55';
        const bg = t.sttNow ? 'rgba(54, 14, 14, 0.88)' : isRamStall ? 'rgba(46, 26, 8, 0.86)' : 'rgba(6, 18, 16, 0.84)';
        drawChamferBox(ctx, tx, ty, tw, 21, bg, col, 4, 1.4);
        let lbl;
        const ramTag = isRamStall ? ' STALL' : isRamMax ? ' MAX' : '';
        if (t.sttNow) lbl = `${t.name} [STT NOW!] ${t.tti.toFixed(0)}s`;
        else if (t.isArh && t.isPit) lbl = `${t.name}${ramTag} PIT · TTI ${t.tti.toFixed(0)}s`;
        else if (t.isArh) lbl = `${t.name}${ramTag} ACT ${t.actSec.toFixed(0)}s · TTI ${t.tti.toFixed(0)}s`;
        else lbl = `${t.name} ${t.manualSarh ? 'TWS' : t.seek} · TTI ${t.tti.toFixed(0)}s`;
        txtFit(ctx, lbl, tx + 8, ty + 14, tw - 16, col, 'left', 10.5, 8.5);
      });
    }
  }
}

function drawGlocOverlay(ctx, W) {
  const P = W && W.player;
  if (!P || !P.alive) return;
  const strain = clamp(P.gStrain || 0, 0, 1);
  const neg = clamp(P.negStrain || 0, 0, 1);
  const locT = P.gLocT || 0;
  if (strain <= 0.08 && neg <= 0.12 && locT <= 0) return;

  ctx.save();
  const cx = VW / 2, cy = VH / 2;
  const outerR = Math.hypot(cx, cy);

  if (locT > 0) {
    // 3단계: 완전 블랙아웃 (일시적 조종 불능 + 1G 자동 회복 중)
    const blackoutAlpha = clamp(0.86 + Math.min(0.11, locT * 0.12), 0.72, 0.97);
    ctx.fillStyle = `rgba(2, 4, 6, ${blackoutAlpha})`;
    ctx.fillRect(0, 0, VW, VH);

    const pulse = 0.65 + 0.35 * Math.sin(W.t * 10);
    ctx.globalAlpha = pulse;
    txt(ctx, 'G-LOC // PILOT UNCONSCIOUS', cx, cy - 18, '#ff4a5a', 'center', 22);
    ctx.globalAlpha = 1;
    txt(ctx, `AUTO-UNLOADING TO 1G — RECOVERING (${locT.toFixed(1)}s)`, cx, cy + 12, '#d6f0e4', 'center', 13);

    const barW = 240, barH = 6;
    const prog = clamp(1 - locT / 2.4, 0, 1);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.fillRect(cx - barW / 2, cy + 28, barW, barH);
    ctx.fillStyle = '#55d8ff';
    ctx.fillRect(cx - barW / 2, cy + 28, barW * prog, barH);
  } else {
    // 1~2단계: 양(+)G 터널 시야 암전 또는 음(-)G 레드아웃 비네팅
    if (strain > 0.08) {
      const k = clamp((strain - 0.08) / 0.92, 0, 1);
      const innerR = outerR * clamp(0.68 - k * 0.56, 0.08, 0.70);
      const g = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
      g.addColorStop(0, `rgba(0, 0, 0, ${(k * k * 0.32).toFixed(3)})`);
      g.addColorStop(0.62, `rgba(0, 0, 0, ${(k * 0.68).toFixed(3)})`);
      g.addColorStop(1, `rgba(0, 0, 0, ${clamp(k * 0.95, 0, 0.95).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VW, VH);
    }
    if (neg > 0.12) {
      const k = clamp((neg - 0.12) / 0.88, 0, 1);
      const innerR = outerR * clamp(0.66 - k * 0.44, 0.18, 0.68);
      const g = ctx.createRadialGradient(cx, cy, innerR, cx, cy, outerR);
      g.addColorStop(0, `rgba(170, 12, 16, ${(k * 0.18).toFixed(3)})`);
      g.addColorStop(1, `rgba(185, 16, 20, ${clamp(k * 0.78, 0, 0.78).toFixed(3)})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, VW, VH);
    }
  }
  ctx.restore();
}

function drawBossStatusBar(ctx, W) {
  const cx = VW / 2, by = 68, bw = 430, bh = 32;
  let drawnH = 0;

  if (W.mission === 6 && W.phase === 'ACE' && W.aceKey) {
    const ace = W.escorts.find((e) => e.alive && e.ace === W.aceKey);
    if (!ace) return 72;
    const frac = clamp(ace.hp / (ace.hpMax || 150), 0, 1);
    drawChamferBox(ctx, cx - bw / 2, by, bw, bh, 'rgba(20, 8, 10, 0.86)', '#ff4a4a', 7, 1.8);
    txtFit(ctx, `★ ACE TARGET: ${ace.callsign}`, cx - bw / 2 + 12, by + 13, bw - 130, '#ff8a8a', 'left', 12, 9);
    txtFit(ctx, `${Math.ceil(ace.hp)} / ${ace.hpMax} HP`, cx + bw / 2 - 12, by + 13, 106, '#fff', 'right', 12, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(cx - bw / 2 + 12, by + 18, bw - 24, 8);
    ctx.fillStyle = '#ff3a4a'; ctx.fillRect(cx - bw / 2 + 12, by + 18, (bw - 24) * frac, 8);
    drawnH = bh;
  } else if (W.mission === 6.5) {
    const x40 = W.escorts.find((e) => e.alive && e.isX40);
    if (!x40) return 72;
    const hpFrac = clamp(x40.hp / (x40.hpMax || 400), 0, 1);
    const gFrac = clamp((x40.gLimit - 10) / 50, 0, 1);
    drawChamferBox(ctx, cx - bw / 2, by, bw, 42, 'rgba(22, 8, 14, 0.88)', '#ff3a5a', 7, 1.8);
    txtFit(ctx, `★ MOON 11 [X-40 NIGHTMARE]`, cx - bw / 2 + 12, by + 14, bw - 190, '#ff6a7a', 'left', 12, 9);
    txtFit(ctx, `HP ${Math.ceil(x40.hp)}/${x40.hpMax}  |  ENSI ${x40.gLimit.toFixed(0)}G`, cx + bw / 2 - 12, by + 14, 166, '#fff', 'right', 12, 9);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(cx - bw / 2 + 12, by + 19, bw - 24, 7);
    ctx.fillStyle = '#ff3a4a'; ctx.fillRect(cx - bw / 2 + 12, by + 19, (bw - 24) * hpFrac, 7);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(cx - bw / 2 + 12, by + 30, bw - 24, 5);
    ctx.fillStyle = '#55d8ff'; ctx.fillRect(cx - bw / 2 + 12, by + 30, (bw - 24) * gFrac, 5);
    drawnH = 42;
  } else if (W.mission === 7 && W.aas && W.aas.alive) {
    const aas = W.aas;
    const core = aas.parts.find((p) => p.partType === 'bellyCore');
    const props = aas.parts.filter((p) => p.partType === 'mainProp' || p.partType === 'subProp');
    const aliveProps = props.filter((p) => p.alive || p.regenTimer > 0).length;
    drawChamferBox(ctx, cx - bw / 2, by, bw, bh, 'rgba(12, 18, 28, 0.88)', core && core.alive ? '#ff3a5a' : '#5cf', 7, 1.8);
    if (core && core.alive) {
      const frac = clamp(core.hp / core.hpMax, 0, 1);
      txtFit(ctx, `★ AAS VENTRAL CORE EXPOSED [OVERDRIVE]`, cx - bw / 2 + 12, by + 13, bw - 135, '#ff5a7a', 'left', 12, 8.5);
      txtFit(ctx, `${Math.ceil(core.hp)} / ${core.hpMax} HP`, cx + bw / 2 - 12, by + 13, 110, '#fff', 'right', 12, 9);
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(cx - bw / 2 + 12, by + 18, bw - 24, 8);
      ctx.fillStyle = '#ff2a55'; ctx.fillRect(cx - bw / 2 + 12, by + 18, (bw - 24) * frac, 8);
    } else {
      const sumHp = props.reduce((s, p) => s + (p.alive ? p.hp : 0), 0);
      const maxHp = props.reduce((s, p) => s + p.hpMax, 0);
      const frac = clamp(sumHp / Math.max(1, maxHp), 0, 1);
      txtFit(ctx, `★ AERIAL ARSENAL SHIP [PROPELLERS ${aliveProps}/8]`, cx - bw / 2 + 12, by + 13, bw - 135, '#8de4ff', 'left', 12, 8.5);
      txtFit(ctx, `${Math.ceil(sumHp)} / ${maxHp} HP`, cx + bw / 2 - 12, by + 13, 110, '#fff', 'right', 12, 9);
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(cx - bw / 2 + 12, by + 18, bw - 24, 8);
      ctx.fillStyle = '#4ad2ff'; ctx.fillRect(cx - bw / 2 + 12, by + 18, (bw - 24) * frac, 8);
    }
    drawnH = bh;
  } else if (W.mission === 8 && W.sub && W.sub.alive) {
    const sub = W.sub;
    let title, curHp, maxHp, barCol;
    if (sub.phase === 1 && !sub.detected) {
      const stationP = (W.patrols || []).filter((p) => p.alive && p.onStation).length;
      const totalP = (W.patrols || []).filter((p) => p.alive).length;
      const rate = (MISSION7.searchBaseShrink || 45) + stationP * (MISSION7.searchPatrolBonus || 105);
      title = `★ ASW SEARCH NET [반경 ${(sub.searchR / 1000).toFixed(1)}km · 초계기 ${totalP}/3기 · 축소 ${rate}m/s]`;
      curHp = Math.round(sub.searchR);
      maxHp = MISSION7.searchInitR || 16000;
      barCol = '#6ef2b8';
    } else if (sub.phase === 1) {
      title = '★ ALICORN [PHASE 1: SUBMERGED — TORPEDO / VL-ASROC]';
      curHp = sub.submergedHp; maxHp = sub.submergedHpMax; barCol = '#4ad2ff';
    } else if (sub.phase === 2) {
      const bals = sub.parts.filter((p) => p.partType === 'ballast');
      const leftB = bals.filter((p) => !p.destroyed).length;
      title = `★ ALICORN [PHASE 2: BALLAST TANKS ${leftB}/4 · ${sub.submerged ? 'DIVE ' + Math.ceil(sub.cycleTimer) + 's' : 'SURFACE ' + Math.ceil(sub.cycleTimer) + 's'}]`;
      curHp = bals.reduce((s, p) => s + (p.destroyed ? 0 : Math.max(0, p.hp)), 0);
      maxHp = bals.reduce((s, p) => s + p.hpMax, 0);
      barCol = '#ff9a3c';
    } else {
      const core = sub.parts.find((p) => p.partType === 'cannonCore');
      title = '★ ALICORN [PHASE 3: STRATEGIC RAIL CANNON CORE]';
      curHp = core ? Math.max(0, core.hp) : 0;
      maxHp = core ? core.hpMax : 4500;
      barCol = '#ff2a55';
    }
    const frac = clamp(curHp / Math.max(1, maxHp), 0, 1);
    drawChamferBox(ctx, cx - bw / 2, by, bw, bh, 'rgba(10, 18, 24, 0.88)', barCol, 7, 1.8);
    txtFit(ctx, title, cx - bw / 2 + 12, by + 13, bw - 130, barCol, 'left', 11, 8.5);
    txt(ctx, `${Math.ceil(curHp)} / ${maxHp} HP`, cx + bw / 2 - 12, by + 13, '#fff', 'right', 11);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(cx - bw / 2 + 12, by + 18, bw - 24, 8);
    ctx.fillStyle = barCol; ctx.fillRect(cx - bw / 2 + 12, by + 18, (bw - 24) * frac, 8);
    drawnH = bh;
  } else if (W.mission === 9 && W.xanxus && W.xanxus.alive) {
    const xb = W.xanxus;
    const distLim = Math.max(0, (xb.pos[2] - MISSION8.finalLimitZ) / 1000).toFixed(1);
    let title, curHp, maxHp, barCol;
    if (xb.phase === 1) {
      const skLeft = xb.parts.filter((p) => p.partType === 'sideSkirt' && !p.destroyed).length;
      const trLeft = xb.parts.filter((p) => p.partType === 'auxTrack' && !p.destroyed).length;
      title = `★ XANXUS [P1: 스커트 ${skLeft}/4 · 보조궤도 ${trLeft}/8 · 저지선 ${distLim}km]`;
      const pool = xb.parts.filter((p) => p.partType === 'sideSkirt' || p.partType === 'auxTrack');
      curHp = pool.reduce((s, p) => s + (p.destroyed ? 0 : Math.max(0, p.hp)), 0);
      maxHp = pool.reduce((s, p) => s + p.hpMax, 0);
      barCol = '#ff9a3c';
    } else if (xb.phase === 2) {
      const pwPool = xb.parts.filter((p) => p.partType === 'primaryPower');
      const pwLeft = pwPool.filter((p) => !p.destroyed).length;
      title = `★ XANXUS [P2: 외부 1차 동력원 ${pwLeft}/2 (완충기 정지) · 저지선 ${distLim}km]`;
      curHp = pwPool.reduce((s, p) => s + (p.destroyed ? 0 : Math.max(0, p.hp)), 0);
      maxHp = pwPool.reduce((s, p) => s + (p.hpMax || 950), 0);
      barCol = '#ffd24a';
    } else {
      const thPool = xb.parts.filter((p) => p.partType === 'thruster' || p.partType === 'xanxusCore');
      const thLeft = xb.parts.filter((p) => p.partType === 'thruster' && !p.destroyed).length;
      title = `★ XANXUS [P3: 로켓 스러스터 ${thLeft}/2 & 원자로 코어 · 저지선 ${distLim}km]`;
      curHp = thPool.reduce((s, p) => s + (p.destroyed ? 0 : Math.max(0, p.hp)), 0);
      maxHp = thPool.reduce((s, p) => s + p.hpMax, 0);
      barCol = '#ff2a55';
    }
    const frac = clamp(curHp / Math.max(1, maxHp), 0, 1);
    drawChamferBox(ctx, cx - bw / 2, by, bw, bh, 'rgba(18, 16, 12, 0.88)', barCol, 7, 1.8);
    txtFit(ctx, title, cx - bw / 2 + 12, by + 13, bw - 130, barCol, 'left', 11, 8.5);
    txt(ctx, `${Math.ceil(curHp)} / ${maxHp} HP`, cx + bw / 2 - 12, by + 13, '#fff', 'right', 11);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(cx - bw / 2 + 12, by + 18, bw - 24, 8);
    ctx.fillStyle = barCol; ctx.fillRect(cx - bw / 2 + 12, by + 18, (bw - 24) * frac, 8);
    drawnH = bh;
  } else if (W.mission === 13) {
    const boss = W.escorts.find((e) => e.alive && e.isAdfx02);
    if (!boss) return 72;
    const hpFrac = clamp(boss.hp / (boss.hpMax || 480), 0, 1);
    const pName = boss.adfxPhase === 1 ? 'PHASE 1: ZOI-TLS LASER' : boss.adfxPhase === 2 ? 'PHASE 2: MPBM ROCKET BURST' : 'PHASE 3: ECM POD [HEAD-ON ONLY]';
    const bCol = boss.adfxPhase === 1 ? '#ff3a5a' : boss.adfxPhase === 2 ? '#ff9a3c' : '#55d8ff';
    const v2Sec = Math.max(0, Math.ceil(W.v2Timer || 0));
    const v2Str = `${Math.floor(v2Sec / 60)}:${String(v2Sec % 60).padStart(2, '0')}`;
    drawChamferBox(ctx, cx - bw / 2, by, bw, bh + 10, 'rgba(18, 12, 16, 0.88)', bCol, 7, 1.8);
    txtFit(ctx, `★ ADFX-02 MORGAN — ${pName}`, cx - bw / 2 + 12, by + 14, bw - 175, bCol, 'left', 11, 8.5);
    txt(ctx, `HP ${Math.ceil(boss.hp)}/${boss.hpMax}  |  V4 T-${v2Str}`, cx + bw / 2 - 12, by + 14, v2Sec <= 60 ? '#ff3a3a' : '#fff', 'right', 11);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(cx - bw / 2 + 12, by + 20, bw - 24, 8);
    ctx.fillStyle = bCol; ctx.fillRect(cx - bw / 2 + 12, by + 20, (bw - 24) * hpFrac, 8);
    drawnH = bh + 10;
  } else if (W.mission === 12 && W.stonehenge && W.stonehenge.alive) {
    const sh = W.stonehenge;
    const stacks = sh.stackCount || 0;
    const dest = sh.destroyedCount || 0;
    const dis = Math.max(0, stacks - dest);
    const barCol = W.aquilaSpawned ? '#ff4a5a' : '#ff9a3c';
    const title = `★ STONEHENGE NETWORK [무력화/파괴 ${stacks}/7 스택 · 완파 ${dest} · 일시정지 ${dis}]`;
    const frac = clamp(stacks / 7, 0, 1);
    drawChamferBox(ctx, cx - bw / 2, by, bw, bh, 'rgba(18, 14, 12, 0.88)', barCol, 7, 1.8);
    txtFit(ctx, title, cx - bw / 2 + 12, by + 13, bw - 130, barCol, 'left', 11, 8.5);
    txt(ctx, `${stacks} / 7 STACKS`, cx + bw / 2 - 12, by + 13, '#fff', 'right', 11);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(cx - bw / 2 + 12, by + 18, bw - 24, 8);
    ctx.fillStyle = barCol; ctx.fillRect(cx - bw / 2 + 12, by + 18, (bw - 24) * frac, 8);
    drawnH = bh;
  } else if (W.mission === 10 && W.chandelier && W.chandelier.alive) {
    const ch = W.chandelier;
    let title, curHp, maxHp, barCol;
    if (ch.phase === 1) {
      const cPool = ch.parts.filter((p) => p.partType === 'coolingUnit');
      const cLeft = cPool.filter((p) => !p.destroyed && p.alive).length;
      const covLeft = ch.parts.filter((p) => p.partType === 'coolingCover' && !p.destroyed && p.alive).length;
      title = `★ CHANDELIER [P1: 주 냉각장치 ${cLeft}/10 (상부커버 ${covLeft}/6)]`;
      curHp = cPool.reduce((s, p) => s + (p.destroyed ? 0 : Math.max(0, p.hp)), 0);
      maxHp = cPool.reduce((s, p) => s + p.hpMax, 0);
      barCol = '#55d8ff';
    } else if (ch.phase === 2) {
      const bp = ch.parts.find((p) => p.partType === 'backupCooling');
      title = `★ CHANDELIER [P2: 하부 통로 예비 냉각장치 (통로 진입 후 직진 탈출)]`;
      curHp = bp && !bp.destroyed ? Math.max(0, bp.hp) : 0;
      maxHp = bp ? bp.hpMax : 1100;
      barCol = '#ff9a3c';
    } else {
      const cp = ch.parts.find((p) => p.partType === 'barrelCore');
      title = `★ CHANDELIER [P3: 개방된 주포신 배럴 내부 중심 코어]`;
      curHp = cp && !cp.destroyed ? Math.max(0, cp.hp) : 0;
      maxHp = cp ? cp.hpMax : 1800;
      barCol = '#ff2a55';
    }
    const frac = clamp(curHp / Math.max(1, maxHp), 0, 1);
    drawChamferBox(ctx, cx - bw / 2, by, bw, bh, 'rgba(10, 18, 26, 0.88)', barCol, 7, 1.8);
    txtFit(ctx, title, cx - bw / 2 + 12, by + 13, bw - 130, barCol, 'left', 11, 8.5);
    txt(ctx, `${Math.ceil(curHp)} / ${maxHp} HP`, cx + bw / 2 - 12, by + 13, '#fff', 'right', 11);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(cx - bw / 2 + 12, by + 18, bw - 24, 8);
    ctx.fillStyle = barCol; ctx.fillRect(cx - bw / 2 + 12, by + 18, (bw - 24) * frac, 8);
    drawnH = bh;
  }
  return drawnH > 0 ? (by + drawnH + 8) : 72;
}

function drawTopTacticalHeader(ctx, W, P) {
  const alive = W.bombers.filter((b) => b.alive).length, esc = W.escorts.filter((e) => e.alive).length;
  const ph = { TAKEOFF: 'TAKEOFF', INTERCEPT: 'INTERCEPT', STRIKE: 'SEAD STRIKE', LANDING: 'APPROACH', CANYON: 'CANYON RUN', RETREAT: 'RETREAT', COMBAT: 'AIR COMBAT', ACE: 'ACE DUEL', AAS_RAID: 'AAS INTERCEPT', SUB_HUNT: 'ASW HUNT', SUB_SURFACE: 'BALLAST STRIKE', SUB_CANNON: 'RAILGUN CORE', CLEAR: 'MISSION CLEAR' }[W.phase] || W.phase;

  let mTitle = `${typeof getMissionFullTitleCode === 'function' ? getMissionFullTitleCode(W.mission) : 'MISSION ' + W.mission} // ${ph}`;
  let line1 = '', line2 = '', accent = '#7dff8a';

  if (W.isTraining) {
    const tc = W.trainingCourse || {};
    const stepTot = (tc.steps && tc.steps.length) || 1;
    const stepCur = Math.min(stepTot, (W.trainingStep || 0) + 1);
    accent = tc.isSignatureCourse ? (tc.color || '#ffd24a') : (tc.isBfmCourse ? '#6ef5c8' : '#7dff8a');
    const shortMap = {
      T0_BFM_ENERGY: 'BFM 에너지전 실습',
      T0_BFM_OFFENSE: 'BFM 공격 기동 실습',
      T0_BFM_DEFENSE: 'BFM 방어 기동 실습',
      T2_AG_SEAD: '공대지 정밀 타격 & SEAD',
      T3_ASHM_FLEET: '대함 살보 & SM-2ER 회피',
      T4_MULTI_BVR: '다중 표적 TWS / BVR',
      T5_CANYON_BOMB: '협곡 고도제한 & 정밀 폭격',
      TS_STEALTH: '스텔스 & IRST 특별 훈련',
    };
    mTitle = tc.isSignatureCourse
      ? `SIGNATURE DRILL // ${tc.shortTitle || tc.title}`
      : `TRAINING // ${shortMap[W.trainingKey] || tc.title || 'TACTICAL DRILL'}`;
    if (tc.isBfmCourse) {
      const dr = (W.escorts || []).find((e) => e.alive && e.isBfmDrone);
      const dStr = dr ? `표적기 ${(V.dist(dr.pos, P.pos) / 1000).toFixed(2)}km` : '표적기 대기';
      line1 = `STEP ${stepCur}/${stepTot}  ·  ${dStr}  ·  속도 ${Math.round(V.len(P.vel) * 1.94384)}kt  ·  G ${(P.G || 1).toFixed(1)}`;
      line2 = tc.isSignatureCourse
        ? `시그니처 실습 (${tc.controls || 'F7 리셋'})  ·  F7: 단계 리셋  ·  Backspace: 격납고`
        : '비무장 실습 공역  ·  F7: 현재 단계 리셋  ·  Backspace: 격납고';
    } else if (W.trainingKey === 'T2_AG_SEAD') {
      const remG = W.ground.filter((g) => g.alive).length;
      const s6Cnt = typeof getSlotWeaponEntries === 'function' ? getSlotWeaponEntries(P, 6).length : 0;
      line1 = `STEP ${stepCur}/${stepTot}  ·  잔여 훈련 표적 ${remG}기  ·  KILLS ${W.kills}`;
      line2 = s6Cnt > 1
        ? '무적 · 탄약 자동보충  |  6번 재입력: AGM-65 ↔ Kh-31P 전환'
        : '무적 · 탄약 자동보충  |  Backspace: 격납고 복귀';
    } else if (W.trainingKey === 'T5_CANYON_BOMB') {
      const agl = Math.max(0, Math.round(P.pos[1] - MISSION4.floorH));
      line1 = `STEP ${stepCur}/${stepTot}  ·  협곡 고도 AGL ${agl}m / 제한 ${MISSION4.limitAGL}m`;
      line2 = '무적 · 아군 전차 오폭 시 자동 리셋  |  Backspace: 격납고';
    } else {
      const remTargets = W.ground.filter((g) => g.alive).length + W.bombers.filter((b) => b.alive).length + W.escorts.filter((e) => e.alive).length;
      line1 = `STEP ${stepCur}/${stepTot}  ·  잔여 훈련 표적 ${remTargets}기  ·  KILLS ${W.kills}`;
      line2 = '무적 · 탄약/연료 자동보충  |  Backspace: 격납고 복귀';
    }
  } else if (W.mission === 1) {
    const wv = W.wave || 1, wb = W.bombers.filter((b) => (b.wave || 1) === wv).length;
    line1 = `WAVE ${wv}/${W.waveMax || 1}  ·  ${wv === 3 ? '초음속 폭격기' : '폭격기'} ${alive}/${wb}  ·  호위기 ${esc}기  ·  KILLS ${W.kills}`;
    const bd = (Math.hypot(P.pos[0], P.pos[2]) / 1000).toFixed(1);
    line2 = `기지 거리: ${bd}km (착륙 시 무장·연료 재보급)`;
  } else if (W.mission === 2) {
    const samA = W.ground.filter((g) => g.kind === 'sam' && g.alive).length, samT = W.ground.filter((g) => g.kind === 'sam').length;
    const aagA = W.ground.filter((g) => g.kind === 'aag' && g.alive).length, aagT = W.ground.filter((g) => g.kind === 'aag').length;
    line1 = `SAM 포대 ${samA}/${samT}  ·  AAG 대공포 ${aagA}/${aagT}  ·  적 요격기 ${esc}기  ·  KILLS ${W.kills}`;
    const bd = (Math.hypot(P.pos[0], P.pos[2]) / 1000).toFixed(1);
    line2 = `기지 거리: ${bd}km (무장 소진 시 기지 착륙 재보급)`;
  } else if (W.mission === 3) {
    const heavyAlive = W.ground.filter((g) => g.alive && g.armorClass === 'HEAVY').length;
    const lightAlive = W.ground.filter((g) => g.alive && g.armorClass !== 'HEAVY').length;
    const totalAlive = heavyAlive + lightAlive;
    accent = '#ff9a3c';
    mTitle = `M3 // OPERATION IRON RAIN (지상군 총력 섬멸 · 공중적기 0)`;
    line1 = `잔여 지상군 ${totalAlive}/${W.m10TotalTargets || W.ground.length}기  [중장갑(HEAT+): ${heavyAlive}  ·  경장갑(HE+): ${lightAlive}]`;
    const rDist = ((P.pos[2] - MISSION10_GROUND.resupplyLineZ) / 1000).toFixed(1);
    line2 = `남쪽 공중 재보급 라인(${rDist}km) 또는 활주로 착륙 보급  |  KILLS ${W.kills}`;
  } else if (W.mission === 4) {
    const cvnOk = W.ground.some((g) => g.kind === 'ship' && g.shipType === 'cvn' && g.alive);
    const shA = W.ground.filter((g) => g.kind === 'ship' && g.alive).length, shT = W.ground.filter((g) => g.kind === 'ship').length;
    accent = W.fleetAlert ? '#fa4' : '#7dff8a';
    line1 = `적 함선 ${shA}/${shT}척  ·  함재기 ${esc}기  ·  ${W.fleetAlert ? (cvnOk ? '방공망 가동 (증원 ' + Math.ceil(W.fleetReinfT) + 's)' : '방공망 가동 (항모 격침)') : '방공망 대기 (30km 경고)'}`;
    const rDist = ((P.pos[2] - MISSION3_FLEET.resupplyLineZ) / 1000).toFixed(1);
    line2 = `남쪽 공중 재보급 라인: ${rDist}km${W.airResupplyCd > 0 ? ' (쿨다운 ' + Math.ceil(W.airResupplyCd) + 's)' : ' (통과 시 즉시 재보급)'}`;
  } else if (W.mission === 5) {
    line1 = `주 목표 적기 ${W.escorts.filter((e) => e.alive && e.m3tgt).length}/${W.escorts.filter((e) => e.m3tgt).length}기  ·  추격기 ${W.escorts.filter((e) => e.alive && e.pursuer).length}기  ·  KILLS ${W.kills}`;
    const bd = (Math.hypot(P.pos[0], P.pos[2]) / 1000).toFixed(1);
    line2 = W.phase === 'RETREAT' ? '서쪽 RETREAT 지점으로 신속히 이탈하라!' : `전장 이탈 거리: ${bd}km`;
  } else if (W.mission === 5.5) {
    const alv = (W.m45 && W.m45.alertLevel) || 0;
    const salvoMul = alv > 0 ? Math.pow(2, alv - 1) : 1;
    accent = alv > 0 ? '#ff6a5a' : '#7dff8a';
    mTitle = `CLASSIFIED M5.5 // ${W.phase}`;
    line1 = `경보 LV.${alv} (SAM x${salvoMul}배)  ·  추격기 ${esc}기  ·  EAM 인증실패 ${(P.pal && P.pal.failCount) || 0}/3`;
    const dTgt = W.silo ? (V.dist(P.pos, W.silo.pos) / 1000).toFixed(1) : '0.0';
    const showPreGuide = W.t < 22 && !(P.pal && P.pal.armed) && W.phase !== 'RTB' && W.phase !== 'ABORT_RTB';
    line2 = W.phase === 'RTB' || W.phase === 'ABORT_RTB'
      ? `모함 엔터프라이즈 거리: ${(V.dist(P.pos, MISSION45.carrierPos) / 1000).toFixed(1)}km (기어 내려 착함)`
      : showPreGuide
        ? `목표 ${dTgt}km · [전술 가이드] 계곡 저공(TFR) 회피 · 38km 진입 시 스틱 중립 + 키보드 35자리 EAM 입력`
        : `목표 복합단지 거리: ${dTgt}km (M키: 17.5km 레이더 스캔 맵)`;
  } else if (W.mission === 5.6 && W.m56 && typeof MISSION56 !== 'undefined') {
    const m56 = W.m56;
    const dAp = (Math.hypot(P.pos[0] - MISSION56.airportPos[0], P.pos[2] - MISSION56.airportPos[2]) / 1000).toFixed(1);
    const armAlive = (m56.armada || []).filter((b) => b.alive).length;
    const fleeCnt = (m56.airliners || []).filter((a) => a.alive && a.state === 'GO_AROUND').length;
    accent = m56.inDropZone ? '#ff6a4a' : '#ffcf66';
    const bLbl = (typeof BOMB !== 'undefined' && P && P.bombType && BOMB[P.bombType]) ? BOMB[P.bombType].name : 'FAB-5000';
    mTitle = `ASHFALL M5.6 // ${W.phase}`;
    line1 = `공항 파괴율 ${m56.destructPct || 0}%  ·  ${bLbl} ${(P.st && P.st.bomb) || 0}발  ·  편대 BM-335 ${armAlive}기  ·  5포탑 자동방어`;
    line2 = m56.inDropZone
      ? `폭격 구역 진입! [마우스 좌클릭 길게 유지] ${bLbl} 연속 투하 (초당 5.5발)`
      : `군민겸용 국제공항까지 ${dAp}km${fleeCnt > 0 ? `  |  민간 여객기 ${fleeCnt}대 복행 회피 중` : '  |  편대 고도 4,000m 유지'}`;
  } else if (W.mission === 6) {
    const sd = W.silo ? (V.dist(P.pos, W.silo.pos) / 1000).toFixed(1) : '0.0';
    const agl = (P.pos[1] - MISSION4.floorH).toFixed(0);
    line1 = `SILO ${W.silo && W.silo.alive ? Math.max(0, Math.round(W.silo.hp / W.silo.hpMax * 100)) + '%' : 'DESTROYED'}  ·  SAM ${W.ground.filter((g) => g.kind === 'sam' && g.alive).length}/2  ·  AAG ${W.ground.filter((g) => g.kind === 'aag' && g.alive).length}/2  ·  KILLS ${W.kills}`;
    if (W.phase === 'CANYON') {
      line2 = `사일로 ${sd}km  ·  협곡 고도 ${agl}m / 제한 ${MISSION4.limitAGL}m`;
    } else if (W.phase === 'ACE' && W.aceKey === 'su57' && W.icbmTimer != null) {
      const rem = Math.max(0, W.icbmTimer);
      const mm = String(Math.floor(rem / 60)).padStart(2, '0');
      const ss = (rem % 60).toFixed(1).padStart(4, '0');
      accent = '#ff4a4a';
      line2 = `☢ R-36 ICBM 대기권 재진입까지 T-${mm}:${ss} (Su-57 격추 필수!)`;
    } else if (W.phase === 'ACE' && W.aceKey) {
      const escZ = MISSION4.aceEscapeZ != null ? MISSION4.aceEscapeZ : (MISSION4.entryDist - 300 - 15000);
      const distKm = Math.max(0, (P.pos[2] - escZ) / 1000).toFixed(1);
      line2 = `남쪽 아군 방공포대 안전선: ${distKm}km (도달 시 에이스 도주 클리어)`;
    } else {
      line2 = `협곡 고도제한 해제 — 남쪽 입구 밖으로 이탈하라!`;
    }
  } else if (W.mission === 6.5) {
    const x40 = W.escorts.find((e) => e.alive && e.isX40);
    const uavs = W.escorts.filter((e) => e.alive && e.isUav).length;
    accent = '#ff5a5a';
    if (W.phase === 'M55_APPROACH' && W.m55NavPt) {
      const dk = (Math.hypot(P.pos[0] - W.m55NavPt[0], P.pos[2] - W.m55NavPt[2]) / 1000).toFixed(1);
      line1 = `기지 상공 미확인 실험기까지 남은 거리: ${dk}km`;
      line2 = `남쪽 기지 상공 도달 시 자동 공중 재보급 및 결전 돌입`;
    } else if (x40) {
      const rgTxt = x40.rg && x40.rg.state === 'CHARGE' ? `CHARGING ${x40.rg.timer.toFixed(1)}s` : (x40.rg && x40.rg.cd > 0 ? `COOL ${Math.ceil(x40.rg.cd)}s` : 'READY');
      line1 = `MOON 11 [X-40]  ·  ENSI 한계 ${x40.gLimit.toFixed(1)}G/60G  ·  EML ${rgTxt}  ·  UAV ${uavs}기`;
      line2 = `관제: AWACS ${W.m55Awacs || '플라스크'}  |  급기동을 강요해 ENSI 과부하를 유발하라`;
    }
  } else if (W.mission === 7 && W.aas) {
    const mp = W.aas.parts.filter((p) => p.partType === 'mainProp' && (p.alive || p.regenTimer > 0)).length;
    const sp = W.aas.parts.filter((p) => p.partType === 'subProp' && p.alive).length;
    const uavCnt = W.escorts.filter((e) => e.alive && e.isM6Uav).length;
    const nextW = (W.m6WaveIdx || 0) < 7 ? `아군 증원 ${W.m6WaveIdx || 0}/7 (${Math.max(0, Math.ceil(((W.m6WaveIdx || 0) + 1) * MISSION6.reinforceInterval - (W.m6Elapsed || 0)))}s)` : '7개 편대 전원 집결!';
    line1 = `주 프로펠러 ${mp}/2 · 보조 ${sp}/6 · MQ-101 ${uavCnt}기 · ${nextW}`;
    const rDist = ((P.pos[2] - MISSION6.resupplyLineZ) / 1000).toFixed(1);
    line2 = `관제: AWACS ${W.m55Awacs || '플라스크'}  |  다음 MQ-101: ${Math.max(0, Math.ceil(W.aas.uavTimer || 0))}s  |  재보급선: ${rDist}km`;
  } else if (W.mission === 8 && W.sub) {
    const sub = W.sub;
    const balLeft = sub.parts.filter((p) => p.partType === 'ballast' && !p.destroyed).length;
    const wpnLeft = sub.parts.filter((p) => p.partType === 'subWpn' && p.alive).length;
    const patrolCnt = (W.patrols || []).filter((p) => p.alive).length;
    accent = sub.phase === 3 ? '#ff4a6a' : !sub.detected ? '#6ef2b8' : '#7dff8a';
    line1 = !sub.detected
      ? `탐색반경 ${(sub.searchR / 1000).toFixed(1)}km  ·  초계기 ${patrolCnt}/3기  ·  적 무인기 ${esc}기  ·  L키:자기탐색`
      : `PHASE ${sub.phase}/3  ·  밸러스트 ${balLeft}/4  ·  방공무장 ${wpnLeft}기  ·  라팔/SLUAV ${esc}기`;
    const canC = typeof isCarrierCapableAc === 'function' && isCarrierCapableAc(P.ac);
    const dAb = (Math.hypot(P.pos[0] - MISSION7.airbasePos[0], P.pos[2] - MISSION7.airbasePos[2]) / 1000).toFixed(1);
    let cvInfo = '';
    if (canC) {
      if (W.carrier && W.carrier.alive) {
        const dCv = (Math.hypot(P.pos[0] - W.carrier.pos[0], P.pos[2] - W.carrier.pos[2]) / 1000).toFixed(1);
        const cPct = Math.max(1, Math.round((W.carrier.hp / W.carrier.hpMax) * 100));
        cvInfo = ` / 항모(${dCv}km·HP ${cPct}%)`;
      } else {
        cvInfo = ' / [항모 격침됨]';
      }
    }
    line2 = `재보급: 남서 기지(${dAb}km)${cvInfo}  |  라팔 발함: ${sub.submerged ? '잠항중' : Math.ceil(sub.rafaleTimer) + 's'}`;
  } else if (W.mission === 9) {
    const xb = W.xanxus;
    const dBase = (Math.hypot(P.pos[0], P.pos[2]) / 1000).toFixed(1);
    if (xb && xb.alive) {
      const distLim = Math.max(0, (xb.pos[2] - MISSION8.finalLimitZ) / 1000).toFixed(1);
      const skLeft = xb.parts.filter((p) => p.partType === 'sideSkirt' && !p.destroyed).length;
      const trLeft = xb.parts.filter((p) => p.partType === 'auxTrack' && !p.destroyed).length;
      const thLeft = xb.parts.filter((p) => p.partType === 'thruster' && !p.destroyed).length;
      accent = xb.phase === 3 ? '#ff3a5a' : '#ff9a3c';
      mTitle = `SP3 // OPERATION IRON TOMB — XANXUS [PHASE ${xb.phase}/3]`;
      line1 = xb.phase === 1
        ? `사이드 스커트 ${skLeft}/4 (폭탄·AGM 타격)  ·  보조 궤도 ${trLeft}/8  ·  저지선까지 ${distLim}km`
        : xb.phase === 2
          ? `외부 노출 1차 동력원 ${xb.parts.filter((p) => p.partType === 'primaryPower' && !p.destroyed).length}/2 타격 (완충기 정지 목표)  ·  저지선까지 ${distLim}km`
          : `로켓 스러스터 ${thLeft}/2 & 중앙 원자로 코어 타격  ·  저지선까지 ${distLim}km`;
      line2 = `남쪽 기지 활주로(${dBase}km, 착륙 재보급·수리 가능)  |  3연장 주포(2°/s · 20m 근접신관 주의)`;
    } else {
      accent = '#7dff8a';
      mTitle = 'SP3 // XANXUS CAPSIZED — SPECIAL MISSION CLEAR!';
      line1 = '타르판급 육상전함 1번함 잔자스 전복 및 완전 무력화 확인';
      line2 = '';
    }
  } else if (W.mission === 13) {
    const boss = W.escorts.find((e) => e.alive && e.isAdfx02);
    const v2Sec = Math.max(0, Math.ceil(W.v2Timer || 0));
    const v2Str = `${Math.floor(v2Sec / 60)}:${String(v2Sec % 60).padStart(2, '0')}`;
    mTitle = `FINAL MISSION // ADFX-02 DUEL — V4 DETONATION T-${v2Str}`;
    accent = v2Sec <= 60 ? '#ff3a3a' : '#ffd24a';
    if (boss) {
      const dKm = (V.dist(boss.pos, P.pos) / 1000).toFixed(1);
      const pDesc = boss.adfxPhase === 1 ? '1페이즈 [휘두르는 TLS 레이저 회피]' : boss.adfxPhase === 2 ? '2페이즈 [무유도 MPBM 340m 화염폭풍 회피]' : '3페이즈 [ECM 포드: 후방 미사일 유도 이탈 · 정면 헤드온 결투!]';
      line1 = `타겟: ADFX-02 MORGAN (${dKm}km)  ·  ${pDesc}  ·  관제: AWACS 이글 아이`;
    } else {
      line1 = 'ADFX-02 격추 및 V4 원격 관제 차단 완료!';
    }
  } else if (W.mission === 12) {
    const sh = W.stonehenge;
    const distKm = (Math.hypot(P.pos[0] - MISSION12.centerPos[0], P.pos[2] - MISSION12.centerPos[2]) / 1000).toFixed(1);
    const agl = Math.max(0, P.pos[1] - terrainH(P.pos[0], P.pos[2])).toFixed(0);
    const rDist = ((P.pos[2] - MISSION12.resupplyLineZ) / 1000).toFixed(1);
    accent = !W.shZoneOpened ? (W.shAltBreachT > 0 ? '#ff3333' : '#ffd24a') : (W.aquilaSpawned ? '#ff5a5a' : '#ff9a3c');
    mTitle = `SP5 // STONEHENGE ASSAULT (${!W.shZoneOpened ? 'LOW-ALT INFILTRATION' : '1200MM ENGAGEMENT'})`;
    const aqAlive = W.escorts.filter((e) => e.alive && e.isAquila);
    if (aqAlive.length > 0) {
      const minAqD = Math.min(...aqAlive.map((e) => Math.hypot(e.pos[0] - MISSION12.centerPos[0], e.pos[2] - MISSION12.centerPos[2]) / 1000)).toFixed(1);
      line1 = `스택 ${sh ? sh.stackCount : 0}/7  ·  인섹트 편대(Su-35S급 x${aqAlive.length}) 중심거리 ${minAqD}km  ·  편대 격추 후 포탑에 집중하라`;
    } else {
      line1 = `스택 ${sh ? sh.stackCount : 0}/7 (완파 ${sh ? sh.destroyedCount : 0})  ·  중심거리 ${distKm}km  ·  ${!W.shZoneOpened ? '고도 ' + agl + 'm / 제한 600m' : '고도제한 해제'}`;
    }
    line2 = `좌측 적색전원(즉시 1분정지) · 우측 청색냉각(차탄후 2분정지)  |  보급선 ${rDist}km`;
  } else if (W.mission === 10) {
    const ch = W.chandelier;
    const rDist = ((P.pos[2] - MISSION9.resupplyLineZ) / 1000).toFixed(1);
    if (ch && ch.alive) {
      const cLeft = ch.parts.filter((p) => p.partType === 'coolingUnit' && !p.destroyed && p.alive).length;
      const covLeft = ch.parts.filter((p) => p.partType === 'coolingCover' && !p.destroyed && p.alive).length;
      accent = ch.phase === 3 ? '#ff2a55' : ch.phase === 2 ? '#ff9a3c' : '#55d8ff';
      mTitle = `SP4 // CHANDELIER FORTRESS [PHASE ${ch.phase}/3]`;
      line1 = ch.phase === 1
        ? `주 냉각장치 ${cLeft}/10 (상부커버 ${covLeft}/6)  ·  저연사 대공포 ${ch.parts.filter((p) => p.partType === 'chandAag' && p.alive).length}문`
        : ch.phase === 2
          ? `하부 탄두 운반 통로(고도 12~72m) 진입 → 예비 냉각장치 파괴 후 북쪽 직진 탈출`
          : `개방된 상부 주포신 배럴(고도 82~160m) 진입 → 포신 내부 중심 코어 타격!`;
      line2 = `남쪽 공중 보급·완전수리 라인(${rDist}km, 통과 시 조종석 포함 100% 수리${W.airResupplyCd > 0 ? ' · 쿨 ' + Math.ceil(W.airResupplyCd) + 's' : ''})`;
    } else {
      accent = '#7dff8a';
      mTitle = 'SP4 // CHANDELIER DESTROYED — SPECIAL MISSION CLEAR!';
      line1 = '초대형 레일건 포대 샹들리에 내부 코어 유폭 및 완전 붕괴 확인';
      line2 = '';
    }
  } else if (W.mission === 11) {
    const gAlive = W.ground.filter((g) => g.alive).length;
    accent = '#5cf';
    mTitle = `ARENA // ${W.arenaModeName || 'FREE'}${W.arenaMode === 'WAVE' ? ' WAVE ' + (W.arenaWave || 1) : ''}`;
    line1 = `적기 ${esc + alive}기  ·  지상/함선 ${gAlive}기  ·  KILLS ${W.kills}`;
    line2 = `[F7] 리스폰·보급  [F8] 무한탄약:${W.arenaInfAmmo ? 'ON' : 'OFF'}  [F9] 무적:${W.god ? 'ON' : 'OFF'}  [BS] 격납고`;
  }

  // 좌상단 미션 카드 렌더링 (HUD 간소화 시 2줄 컴팩트 표시)
  const hudCompact = !!(typeof window !== 'undefined' && window.USER_SETTINGS && window.USER_SETTINGS.hudCompact);
  const cardW = Math.min(430, Math.floor(VW * 0.34));
  const cardH = (hudCompact || !line2) ? 48 : 64;
  drawChamferBox(ctx, 16, 14, cardW, cardH, 'rgba(6, 18, 14, 0.78)', accent, 8, 1.6);
  ctx.fillStyle = accent;
  ctx.fillRect(16, 14, 4, cardH);
  txtFit(ctx, mTitle, 28, 32, cardW - 20, accent, 'left', 13, 9.5);
  txtFit(ctx, line1, 28, 51, cardW - 20, '#e8f6ee', 'left', 12, 9);
  if (line2 && !hudCompact) txtFit(ctx, line2, 28, 69, cardW - 20, '#8de4ff', 'left', 11, 8.5);

  // 우상단 난이도 · 센서 · 기상/시각 · 체크포인트 카드 (PIP 카메라가 없을 때만 우상단에 표시, PIP 작동 시 좌상단 미션 카드 아래로 자동 이동)
  const pipActive = (W.guidedMissile && W.guidedMissile.alive) || (W.kh29Guide && W.kh29Guide.alive) || (P.ac && P.ac.hasTgp && (P.wsel === 5 || P.wsel === 6));
  const hasCp = !!(W.checkpoint && W.checkpoint.saved);
  const badgeW = 264, badgeH = (hudCompact ? 40 : 56) + (hasCp ? 16 : 0);
  const bx = pipActive ? 16 : (VW - badgeW - 16);
  const by = pipActive ? (14 + cardH + 6) : 14;
  W._pipRect = pipActive ? { x: VW - 320, y: 20, w: 300, h: 200 } : null;
  W._leftTopBottomY = pipActive ? (by + badgeH + 8) : (14 + cardH + 8);
  W._rightTopBottomY = pipActive ? (20 + 200 + 8) : (by + badgeH + 8);
  const diffBadgeCol = { EASY: '#6cf', NORMAL: '#7dff8a', HARD: '#fa4', ACE: '#ff5a5a', APEX: '#e066ff', OMEGA: '#ff3399' }[DIFF.name] || '#7dff8a';
  drawChamferBox(ctx, bx, by, badgeW, badgeH, 'rgba(6, 18, 14, 0.78)', DIFF.omegaAi ? 'rgba(255, 51, 153, 0.65)' : 'rgba(125, 255, 138, 0.45)', 7, 1.4);
  const diffTag = DIFF.omegaAi
    ? ' [TAC CMD]'
    : (DIFF.apexAi ? ' [ADAPTIVE]' : DIFF.aceBfm ? ' [BFM]' : '');
  txtFit(ctx, `DIFF: ${DIFF.name}${diffTag}`, bx + 12, by + 17, badgeW * 0.60, diffBadgeCol, 'left', 12, 8.5);
  const R = P.radar;
  const _isA2gOnlyHud = (typeof isA2gOnlyRadarAc === 'function') && isA2gOnlyRadarAc(P.ac);
  const _sttModeLbl = (R.mode === 'STT' && typeof getSttModeLabel === 'function') ? getSttModeLabel(R.sttSet.length) : R.mode;
  const senStr = (P.radarEmpT || 0) > 0
    ? `⚡ RADAR REBOOT ${P.radarEmpT.toFixed(1)}s`
    : _isA2gOnlyHud
      ? (R.sensor === 'OFF' ? 'EMCON OFF' : (P.gmtiLock && P.gmtiLock.alive ? 'A2G GMTI LOCK' : 'A2G GMTI/SAR'))
      : P.ac.noRadar ? 'VISUAL' : R.sensor === 'IRST' ? 'IRST' + (typeof lrfRangeM === 'function' && lrfRangeM(P.ac) ? (P.lrfOn ? ' · LRF ON' : ' · LRF OFF') : '') : R.sensor === 'OFF' ? 'EMCON OFF' : `RADAR ${_sttModeLbl}`;
  const senCol = (P.radarEmpT || 0) > 0 ? '#ffdf5c' : R.sensor === 'IRST' ? '#fa5' : R.sensor === 'OFF' ? '#aaa' : '#7dff8a';
  txtFit(ctx, senStr, bx + badgeW - 12, by + 17, badgeW * 0.42, senCol, 'right', 11.5, 8.5);
  txtFit(ctx, `SCORE / KILLS: ${W.kills}`, bx + 12, by + 33, badgeW - 24, '#cfe8d8', 'left', 11, 8.5);
  if (!hudCompact && W.env && typeof formatClockHHMM === 'function') {
    const wt = (typeof WEATHER_TYPES !== 'undefined' && WEATHER_TYPES[W.env.weather]) || { short: W.env.weather };
    const tod = typeof getTimeOfDayLabel === 'function' ? getTimeOfDayLabel(W.env.clockMin).split(' ')[0] : '';
    const cloudTag = W.env.inCloud > 0.25 ? ' · [CLOUD]' : '';
    const windKt = Array.isArray(W.env.windVec) ? Math.round(Math.hypot(W.env.windVec[0] || 0, W.env.windVec[2] || 0) * 1.94384) : 0;
    const fcTag = (W.env.nextWeather && W.env.weatherChangeInSec > 0 && W.env.weatherChangeInSec <= 30)
      ? ` · ⚡${Math.ceil(W.env.weatherChangeInSec)}s→${W.env.nextWeather}`
      : '';
    const wCol = W.env.weather === 'STORM' ? '#ff7a6a' : (W.env.weather === 'CLOUDY' || W.env.weather === 'CANYON_OVERCAST') ? '#ffd24a' : '#8de4ff';
    txtFit(ctx, `TIME ${formatClockHHMM(W.env.clockMin)} (${tod}) · ${wt.short} · ${windKt}kt${cloudTag}${fcTag}`, bx + 12, by + 48, badgeW - 24, wCol, 'left', 9.5, 7.5);
  }
  if (hasCp) {
    txtFit(ctx, `✓ CP: ${W.checkpoint.label}`, bx + 12, by + (hudCompact ? 48 : 63), badgeW - 24, '#6cf', 'left', 11, 8.5);
  }
}

function drawAircraftStatusPanel(ctx, W, P) {
  const hudCompact = !!(typeof window !== 'undefined' && window.USER_SETTINGS && window.USER_SETTINGS.hudCompact);
  const ph = hudCompact ? 124 : 155;
  const px = 250, py = VH - ph - 20, pw = 246;
  drawChamferBox(ctx, px, py, pw, ph, 'rgba(5, 16, 12, 0.82)', 'rgba(90, 200, 135, 0.5)', 9, 1.5);

  const isHeliHud = !!(P && P.ac && P.ac.isHeli);
  // 헤더: 기체명 + 스텔스/무장창/호버 상태
  txtFit(ctx, P.ac.name.toUpperCase(), px + 12, py + 17, pw - 110, '#7dff8a', 'left', 12, 8.5);
  if (isHeliHud) {
    const hvTag = P.heliAutoHover ? 'HOVER AUTO' : 'HOVER MAN';
    txtFit(ctx, hvTag, px + pw - 10, py + 17, 102, P.heliAutoHover ? '#55d8ff' : '#ffd24a', 'right', 10.8, 8.5);
  } else if (P.ac.stealthLock) {
    const bayPen = (typeof isStealthBayPenaltyActive === 'function')
      ? isStealthBayPenaltyActive(P, W)
      : (P.bayOpenT > 0 || (P._bayOpenUntil != null && P._bayOpenUntil > W.t));
    const extStores = Math.max(0, Number(P.externalStoreCount) || 0);
    const stTag = bayPen
      ? '⚠ BAY OPEN (+12KM)'
      : extStores > 0
        ? `⚠ EXT STORES (${extStores})`
        : 'STEALTH: LOW-OBS';
    const stCol = bayPen ? '#ff6a4a' : extStores > 0 ? '#ffd24a' : '#5cf';
    txtFit(ctx, stTag, px + pw - 10, py + 17, 118, stCol, 'right', 10.5, 8.0);
  } else {
    txtFit(ctx, P.fcs ? 'FBW AUTO' : 'FBW DIRECT', px + pw - 10, py + 17, 92, P.fcs ? '#8ab' : '#fa4', 'right', 11, 8.5);
  }
  ctx.strokeStyle = 'rgba(125,255,138,0.22)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(px + 8, py + 23); ctx.lineTo(px + pw - 8, py + 23); ctx.stroke();

  const bx = px + 12, bw = pw - 24;

  // (a) 상면 기체 형상(Top-Down Aircraft Silhouette) 부위별 피해 표시기 (고정익·회전익 통합)
  if (typeof drawTopDownDamageDoll === 'function') {
    drawTopDownDamageDoll(ctx, P, px + 46, py + 67, 1.25);
  }
  const rx = px + 92, rw = pw - 104;

  // (b) 스로틀(THR)/콜렉티브(COL) 게이지 바 (우측 배치)
  const spd = V.len(P.vel), alt = P.pos[1];
  if (isHeliHud) {
    const colFrac = clamp(P.heliCollective != null ? P.heliCollective : P.thr, 0, 1);
    const rpmPct = Math.round(clamp(P.heliRotorRpm != null ? P.heliRotorRpm : 1.0, 0, 1.15) * 100);
    const colBarCol = P.heliVrs ? '#ff4a4a' : (P.heliAutorot ? '#ffaa44' : (rpmPct < 75 ? '#ff7a3c' : '#7dff8a'));
    const rpmTag = P.heliVrs ? '⚠ VRS!' : (P.heliAutorot ? 'AUTOROT' : `RPM ${rpmPct}%`);
    txtFit(ctx, `COL ${Math.round(colFrac * 100)}%`, rx, py + 40, rw * 0.52, '#9bc', 'left', 11, 8.5);
    txtFit(ctx, rpmTag, rx + rw, py + 40, rw * 0.48, colBarCol, 'right', 11, 8.5);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(rx, py + 44, rw, 7);
    ctx.fillStyle = colBarCol; ctx.fillRect(rx, py + 44, rw * colFrac, 7);
  } else {
    const isSupersonicMil = !P.ab && P.thr >= 0.85 && (spd / soundSpd(alt)) >= 1.0 && P.ac.supercruise;
    const isSingleEngHud = typeof isSingleEngineAc === 'function' && isSingleEngineAc(P.ac, P);
    const asymAbTag = (!isSingleEngHud && P.ab && (!!P.abL !== !!P.abR)) ? (P.abL ? 'AB L-ONLY' : 'AB R-ONLY') : null;
    const isRevThr = P.thr < -0.005;
    const thrCol = isRevThr ? '#38e8ff' : asymAbTag ? '#ffaa44' : P.ab ? '#ff7b33' : isSupersonicMil ? '#5cf' : '#7dff8a';
    const thrTag = isRevThr ? 'REVERSE' : (P.ac.noAb || !hasAfterburnerAc(P.ac)) ? 'MAX DRY' : asymAbTag ? asymAbTag : P.ab ? 'AB ON' : isSupersonicMil ? 'SCRUISE' : P.thr >= 0.5 ? 'MIL' : 'DRY';
    txtFit(ctx, isRevThr ? `REV ${(P.thr * 100).toFixed(0)}%` : `THR ${(P.thr * 100).toFixed(0)}%`, rx, py + 40, rw * 0.54, isRevThr ? '#38e8ff' : '#9bc', 'left', 11, 8.5);
    txtFit(ctx, thrTag, rx + rw, py + 40, rw * 0.44, thrCol, 'right', 11, 8.5);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(rx, py + 44, rw, 7);
    ctx.fillStyle = thrCol; ctx.fillRect(rx, py + 44, rw * (isRevThr ? clamp(-P.thr / 0.20, 0, 1) : clamp(P.thr, 0, 1)), 7);
  }

  // (c) 연료(FUEL) 게이지 바 (보조 연료탱크 장착 시 외부 연료 + 내부 연료 이중 게이지 표시)
  const fuelPct = clamp(P.fuel / Math.max(1, P.ac.fuelLb), 0, 1);
  const hasLeak = !!(P.subsys && P.subsys.fuselage && P.subsys.fuselage.sev > 0);
  const fireBurnRate = P.fireFuelBurnLbPerSec || 0;
  const hasFireFuel = fireBurnRate > 1;
  const fuelCol = hasFireFuel ? '#ff3318' : hasLeak ? '#ff6a4a' : P.fuel < 1000 ? '#ff5555' : '#ffd24a';
  const extLb = P.hasDropTank ? Math.round(P.extFuel || 0) : 0;
  const fuelLbl = hasFireFuel ? `🔥 FUEL -${Math.round(fireBurnRate)}/s!` : hasLeak ? 'FUEL [LEAK!]' : P.hasDropTank ? 'FUEL+EXT' : 'FUEL';
  txtFit(ctx, fuelLbl, rx, py + 66, rw * 0.56, hasFireFuel ? '#ff3b1f' : hasLeak ? '#ff6a4a' : P.hasDropTank ? '#5cf' : '#9bc', 'left', 11, 8.2);
  txtFit(ctx, P.hasDropTank ? `${P.fuel.toFixed(0)}+${extLb}lb` : `${P.fuel.toFixed(0)} lb`, rx + rw, py + 66, rw * 0.44, P.hasDropTank && extLb > 0 ? '#5cf' : fuelCol, 'right', 11, 8.2);
  ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(rx, py + 70, rw, 6);
  ctx.fillStyle = fuelCol; ctx.fillRect(rx, py + 70, rw * fuelPct, P.hasDropTank ? 3.5 : 6);
  if (P.hasDropTank) {
    const extPct = clamp((P.extFuel || 0) / Math.max(1, P.extFuelMax || 4000), 0, 1);
    ctx.fillStyle = extPct > 0 ? '#55d8ff' : '#ff6a4a';
    ctx.fillRect(rx, py + 74, rw * Math.max(0.04, extPct), 2.5);
  }

  // (c-2) 주요 손상 부위 상태 요약 줄
  if (typeof getSubsysStatusSummary === 'function') {
    const sumObj = getSubsysStatusSummary(P);
    txtFit(ctx, sumObj.text, rx, py + 93, rw, sumObj.col, 'left', 10, 8);
  }

  // (d) 기만체(CM) 플레어/채프 분리 탄창 & 모드(,)/살보(.)/슬롯 상태
  if (typeof ensureSplitCm === 'function') ensureSplitCm(P);
  const flrCnt = typeof P.st.flare === 'number' ? P.st.flare : P.st.cm;
  const chfCnt = typeof P.st.chaff === 'number' ? P.st.chaff : P.st.cm;
  const cmMode = P.cmMode || 'AUTO';
  const cmProg = P.cmProg || 'STD';
  const cmSlots = P.cmReady || Array((P.ac && P.ac.cmSlots) || CM_BUNDLE.playerSlots).fill(0);
  const readyN = cmSlots.filter((r) => W.t >= r).length;
  const cmCol = Math.min(flrCnt, chfCnt) <= 0 ? '#ff5555' : Math.min(flrCnt, chfCnt) <= 4 ? '#ffaa44' : '#cfe8d8';
  const progCol = (P.cmBurstLeft || 0) > 0 ? '#ffea55' : cmProg === 'BURST' ? '#55d8ff' : '#7dff8a';
  txtFit(ctx, `FLR ${flrCnt} · CHF ${chfCnt}`, bx, py + 113, bw * 0.46, cmCol, 'left', 11, 8.5);
  txtFit(ctx, `[${cmMode}·${(P.cmBurstLeft || 0) > 0 ? 'SALVO' : cmProg}] ${readyN}/${cmSlots.length}`, bx + bw, py + 113, bw * 0.52, progCol, 'right', 10.5, 8);

  if (hudCompact) return;

  // (e) 하단 시스템 상태 배지들 (회전익: HVR/IGE/EVD/DIRCM · 고정익: FCS/GEAR/FLAP/TVC·AOA/SPDBRK/SWEEP)
  let pills;
  if (isHeliHud) {
    const evCdPill = Math.max(0, P.heliEvadeCd || 0);
    pills = [
      [P.heliAutoHover ? 'HVR:AUTO' : 'HVR:MAN', P.heliAutoHover ? '#55d8ff' : '#ffd24a'],
      [P.heliIge ? 'IGE:ON' : (P.heliClutterMasked ? 'NOE:MASK' : `GEAR:${P.gear ? 'DN' : 'UP'}`), P.heliIge ? '#7dff8a' : (P.heliClutterMasked ? '#38f2ff' : '#789')],
      [evCdPill <= 0 ? 'EVD:RDY' : `EVD:${Math.ceil(evCdPill)}s`, evCdPill <= 0 ? '#7dff8a' : '#ffaa44'],
    ];
  } else {
    const fMode = P.flapMode || 'UP', fAct = P.activeFlap || fMode;
    const fShort = (typeof FLAP_SPEC !== 'undefined' && FLAP_SPEC.modes[fAct]) ? FLAP_SPEC.modes[fAct].short : fAct;
    const flapLabel = fMode === 'AUTO' ? `FLP:A[${fShort}]` : `FLP:${fShort}`;
    const flapCol = fAct === 'LANDING' ? '#ffd24a' : fAct === 'TAKEOFF' ? '#5cf' : fAct === 'COMBAT' ? '#7dff8a' : '#789';
    pills = [
      [`FCS:${P.fcs ? 'ON' : 'OFF'}`, P.fcs ? '#7dff8a' : '#ff8844'],
      [`GEAR:${P.gear ? 'DN' : 'UP'}`, P.gear ? '#ffd24a' : '#789'],
      [flapLabel, flapCol],
    ];
  }
  const isCarrierHud = typeof isCarrierCapableAc === 'function' && isCarrierCapableAc(P.ac);
  if (isCarrierHud && (P.gear || P.onGround || P.carrierHookEngaged)) {
    pills.push([P.carrierHookEngaged ? 'HOOK:ENG' : 'HOOK:RDY', P.carrierHookEngaged ? '#ffea55' : '#38e8ff']);
  }
  if (isCarrierHud && !P.onGround && P.carrierApproachActive) {
    pills.push(['APCH+LIFT', '#38e8ff']);
  }
  if (P.hasTfr) pills.push([P.tfrOn ? 'TFR:100m' : 'TFR:OFF', P.tfrOn ? '#7dff8a' : '#789']);
  if (P.hasDropTank) pills.push([P.extFuel > 0 ? 'TANK:ON' : 'TANK:MTY', P.extFuel > 0 ? '#5cf' : '#fa4']);
  if (P.inGroundEffect) pills.push(['G-EFF', '#7dff8a']);
  if (typeof calcSupersonicLaunchBonus === 'function') {
    const ke = calcSupersonicLaunchBonus(P.ac, spd, alt);
    if (ke.active) pills.push([`KE+${Math.round((ke.rangeMul - 1) * 100)}%`, isInterceptorAc(P.ac) ? '#ffea55' : '#8de4ff']);
  }
  if (P.ac.hasViff) {
    const curNoz = Math.round(P.viffAngle || 0);
    const tgtNoz = Math.round(P.viffTarget || 0);
    const moving = Math.abs((P.viffAngle || 0) - (P.viffTarget || 0)) > 0.5;
    const isCombatViff = P.ac.viffMode === 'COMBAT_VIFF';
    const spdKtNow = spd * 1.94384;
    const isLockedOut = !isCombatViff && P.ac.viffMaxKt && spdKtNow > P.ac.viffMaxKt && curNoz < 1 && tgtNoz < 1;
    if (isLockedOut) {
      pills.push([`STOVL:LOCK>${P.ac.viffMaxKt}KT`, '#ff8a55']);
    } else if (isCombatViff) {
      const nozCol = tgtNoz >= 95 ? '#ff6a4a' : tgtNoz >= 80 ? '#ffd24a' : tgtNoz >= 40 ? '#55d8ff' : '#7dff8a';
      pills.push([moving ? `VIFF:${curNoz}°→${tgtNoz}°` : (tgtNoz >= 95 ? `VIFF:${curNoz}°REV` : `VIFF:${curNoz}°[X]`), nozCol]);
    } else {
      const nozCol = tgtNoz >= 85 ? '#ffd24a' : tgtNoz >= 40 ? '#55d8ff' : '#7dff8a';
      pills.push([moving ? `STOVL:${curNoz}°→${tgtNoz}°` : `STOVL:${curNoz}°[X]`, nozCol]);
    }
    // XFA-33: X키는 리프트 엔진 노즐 전환 → 요 방향 TVC는 공중에서 상시 작동
    if (P.ac.tvc && P.ac.tvcAlwaysOn) pills.push([P.tvcOn ? 'TVC:YAW' : 'TVC:GND', P.tvcOn ? '#ffea55' : '#789']);
  } else if (P.ac.hasAoaLimiter) {
    pills.push([P.aoaLimActive ? 'AOA:ON' : P.aoaLimCd > 0 ? `AOA:${Math.ceil(P.aoaLimCd)}s` : 'AOA:RDY', P.aoaLimActive ? '#ff9a3c' : P.aoaLimCd > 0 ? '#fa4' : '#5cf']);
  } else if (P.ac.tvc) {
    pills.push([`TVC:${P.tvcToggle ? (P.tvcTakeoff && !P.onGround ? 'T/O' : 'ON') : 'OFF'}`, P.tvcToggle ? '#ffea55' : '#789']);
  }
  if (P.thrustRevOn) {
    pills.push(['[REV]', '#38e8ff']);
  }
  if (P.ac.opticalCamo && typeof getOpticalCamoHudInfo === 'function') {
    const ci = getOpticalCamoHudInfo(W, P);
    if (ci && ci.show && ci.pill) pills.push([ci.pill, ci.col]);
  }
  if (P.sb > 0.05 || P.brake) {
    pills.push([P.onGround ? (P.thrustRevOn ? 'REV BRK' : 'WHEEL BRK') : `BRK ${Math.round(P.sb * 100)}%`, P.thrustRevOn ? '#38e8ff' : '#ff9a4a']);
  } else if (P.ac.swing) {
    pills.push([`SWP ${Math.round(P.sweep)}°${P.sweepAutoMode ? 'A' : ''}`, '#5cf']);
  } else if (P.ac.morph && Number.isFinite(P.morph)) {
    pills.push([`WNG ${Math.round(P.morph * 100)}%A`, '#9fe4ff']); // 가변 전진익 전개율(자동)
  }
  if (P.ac.dircm) {
    const dTag = (P.ac.dircmSpec && P.ac.dircmSpec.name && P.ac.dircmSpec.name.includes('Vitebsk')) ? 'VTBSK' : 'DIRCM';
    pills.push([P.dircmTgt ? `${dTag}:ACT` : `${dTag}:RDY`, P.dircmTgt ? '#ff4a4a' : '#7dff8a']);
  }
  const twsMaxHud = (typeof getTwsSalvoMax === 'function') ? getTwsSalvoMax(P.ac) : (P.ac.twsSalvoMax || 0);
  if (twsMaxHud >= 2) {
    pills.push([P.twsSalvo ? `TWS:AUTO×${twsMaxHud}` : 'TWS:1', P.twsSalvo ? '#55ffff' : '#789']);
  }
  if (P.ac.towedDecoy && P.decoy) {
    const readyCnt = P.decoy.ready ? P.decoy.ready.filter((r) => W.t >= r).length : (P.ac.towedDecoy.charges || 2);
    const dLbl = P.decoy.active ? `DCY:${Math.ceil(P.decoy.t)}s` : `DCY:${readyCnt}`;
    pills.push([dLbl, P.decoy.active ? '#55ffff' : readyCnt > 0 ? '#ffd24a' : '#789']);
  }
  if (P.ac.hasRearTurret && P.turret) {
    const tr = P.turret;
    const tLbl = tr.reloadT > 0 ? `GSh:${Math.ceil(tr.reloadT)}s` : `GSh:${tr.mode}`;
    const tCol = tr.reloadT > 0 ? '#fa4' : tr.mode === 'MANUAL' ? '#ffd24a' : tr.mode === 'AUTO' ? (tr.firing ? '#ff9a3c' : '#7dff8a') : '#789';
    pills.push([tLbl, tCol]);
  }
  if (P.gen6Trait && P.gen6Trait.spec) {
    const g6 = P.gen6Trait;
    pills.push([`${g6.label}[${g6.isAuto ? 'A' : 'M'}]`, g6.color || '#7dd3fc']);
  }
  if (P.ac && P.ac.key === 'adf11f' && P.ravenCoreDetached) {
    pills.push(['CORE ACTIVE · RAW-F JETTISONED', '#55ffff']);
  }
  if (P.wingAero && P.wingAero.badge) {
    pills.push([P.wingAero.badge, P.wingFlutter > 0.25 ? '#ff5555' : (P.wingAero.color || '#94a3b8')]);
  }

  let pillX = bx;
  const pillY = py + 125, pillH = 20;
  for (const [pTxt, pCol] of pills) {
    const pw2 = Math.ceil(measureTxtW(ctx, pTxt, 10)) + 12;
    if (pillX + pw2 > px + pw - 6) break;
    ctx.fillStyle = 'rgba(14, 34, 26, 0.9)';
    ctx.fillRect(pillX, pillY, pw2, pillH);
    ctx.strokeStyle = pCol; ctx.lineWidth = 1.2;
    ctx.strokeRect(pillX, pillY, pw2, pillH);
    txtFit(ctx, pTxt, pillX + pw2 / 2, pillY + 14, pw2 - 6, pCol, 'center', 10, 8);
    pillX += pw2 + 5;
  }
}

function drawWeaponRackPanel(ctx, W, P) {
  const c105Tag = (P.c105Mode || 'HE');
  const wl = P.isAc130 ? [
    [1, '직접 조종 모드 (PILOT)', 1, 'FLY'],
    [2, P.c105ReloadT > 0 ? `105mm [${c105Tag}] (장전 ${P.c105ReloadT.toFixed(1)}s)` : `105mm M102 [${c105Tag}] (2/U:탄종)`, P.st.c105 || 0, c105Tag],
    [3, P.c40ReloadT > 0 ? `40mm 보포스 (장전 ${P.c40ReloadT.toFixed(1)}s)` : `40mm L/60 [${P.c40Clip != null ? P.c40Clip : 5}/5]`, P.st.c40 || 0, '40MM'],
    [5, '20mm M61 HE (풀연사)', P.st.gun || 0, '20MM'],
  ] : (() => {
    const rows = [];
    const e1 = typeof getSlotWeaponEntries === 'function' ? getSlotWeaponEntries(P, 1) : [];
    if (P.ac && P.ac.stdEml) {
      rows.push([1, P.ac.stdEml.name + ((P.stdEmlCd || 0) > 0 ? ` (${P.stdEmlCd.toFixed(1)}s)` : ''), P.st.stdEml || 0, 'EML']);
    } else if (e1.length > 1) {
      for (const it of e1) rows.push([1, it.name, it.ammo, 'IR', it.id, 1]);
    } else {
      rows.push([1, P.slot1 ? wpnDisplayName(P, P.slot1) : wpnDisplayName(P, 'aim9'), P.st.aim9, 'IR']);
    }
    const e2 = typeof getSlotWeaponEntries === 'function' ? getSlotWeaponEntries(P, 2) : [];
    if (e2.length > 1) {
      for (const it of e2) rows.push([2, it.name, it.ammo, 'ARH', it.id, 2]);
    } else {
      rows.push([2, (P.slot2 ? wpnDisplayName(P, P.slot2) : (P.ac.ammoNames && P.ac.ammoNames.aim120) || 'AIM-120C') + (P.darkfireRegenT > 0 ? ` (+1 ${Math.ceil(P.darkfireRegenT)}s)` : ''), P.st.aim120, (P.slot2 && WPN[P.slot2] && WPN[P.slot2].seek === 'IR') ? 'IR-BVR' : 'ARH']);
    }
    const e3 = typeof getSlotWeaponEntries === 'function' ? getSlotWeaponEntries(P, 3) : [];
    if (e3.length > 1) {
      for (const it of e3) rows.push([3, it.name, it.ammo, 'BVR', it.id, 3]);
    } else {
      rows.push([3, P.slot3 ? WPN[P.slot3].name : 'AIM-7M', P.st.aim7, 'BVR']);
    }
    rows.push([4, (P.ac.hasRearTurret && P.turret)
      ? (P.turret.reloadT > 0 ? `GSh-23 (장전 ${Math.ceil(P.turret.reloadT)}s)` : `GSh-23 [${P.turret.mode}]`)
      : ((P.ac.gunName || 'M61') + (!P.ac.isPlslGun && P.gunBelt && typeof getGunBeltFamily === 'function' && getGunBeltFamily(P.ac, !!P.hasGunPod) ? ` [${P.gunBelt}]` : '')),
      (P.ac.hasRearTurret && P.turret) ? P.turret.ammo : P.st.gun,
      P.ac.hasRearTurret ? 'TUR' : (P.ac.isPlslGun ? 'PLSL' : (P.ac.isRailGun ? 'RAIL' : (P.ac.isLaserGun ? 'LASER' : (P.gunBelt || 'GUN'))))]);
    return rows;
  })();
  if (P.hasTorpedo) wl.push([5, torpedoName(P.ac), P.st.torpedo, 'ASW', 'TORPEDO', 5]);
  if (P.hasMpbm) {
    wl.push([6, P.st.mpbm > 0 ? 'MPBM 산탄' : `MPBM (${Math.ceil(Math.max(0, P.mpbmRegenT))}s)`, P.st.mpbm, 'MPBM', 'MPBM', 6]);
  }
  if (P.hasAdmm) {
    const mName = P.hasBmlu ? 'BML-U' : 'ADMM';
    wl.push([6, P.st.admm > 0 ? mName : `${mName} (${Math.ceil(Math.max(0, P.admmRegenT))}s)`, P.st.admm, 'MLTI', 'ADMM', 6]);
  }
  if (P.hasAsroc) wl.push([P.hasAdmm ? 9 : 6, P.asrocCd > 0 ? `${ASROC_SPEC.name} (${Math.ceil(P.asrocCd)}s)` : ASROC_SPEC.name, P.st.asroc, 'VLS', 'ASROC', 6]);
  const _e5 = typeof getSlotWeaponEntries === 'function' ? getSlotWeaponEntries(P, 5) : [];
  const _e5Bombs = _e5.filter((it) => it.id && it.id.startsWith('BOMB:'));
  const _e5Sdbs  = _e5.filter((it) => it.id && it.id.startsWith('SDB:'));
  const _e6 = typeof getSlotWeaponEntries === 'function' ? getSlotWeaponEntries(P, 6) : [];
  const _e6Agms  = _e6.filter((it) => it.id && it.id.startsWith('AGM:'));
  const _e6Arms  = _e6.filter((it) => it.id && it.id.startsWith('KH31P:'));
  const _e7 = typeof getSlotWeaponEntries === 'function' ? getSlotWeaponEntries(P, 7) : [];
  const _e7Crs   = _e7.filter((it) => it.id && it.id.startsWith('KH69:'));
  if (_e5Bombs.length > 1) { for (const it of _e5Bombs) wl.push([5, it.name, it.ammo, 'BOMB', it.id, 5]); }
  else if (P.bombType) wl.push([5, BOMB[P.bombType].name, P.st.bomb, 'BOMB', 'BOMB', 5]);
  if (_e5Sdbs.length > 1) { for (const it of _e5Sdbs) wl.push([5, it.name, it.ammo, 'GPS', it.id, 5]); }
  else if (P.hasSdb) wl.push([5, sdbSpec(P).name, P.st.sdb, 'GPS', 'SDB', 5]);
  if (P.hasRocket) wl.push([5, (typeof rocketSpec === 'function' ? rocketSpec(P).name : 'Hydra-70'), P.st.rocket || 0, 'RKT', 'ROCKET', 5]);
  if (_e6Agms.length > 1) { for (const it of _e6Agms) wl.push([6, it.name, it.ammo, 'AGM', it.id, 6]); }
  else if (P.hasAgm) wl.push([6, agmSpec(P).name, P.st.agm, 'AGM', 'AGM', 6]);
  if (P.hasVikhr) wl.push([6, (typeof VIKHR !== 'undefined' ? VIKHR.name : '9K121 Vikhr-1'), P.st.vikhr || 0, 'LASE', 'VIKHR', 6]);
  if (P.hasKh59) wl.push([7, KH59.name, P.st.kh59, 'TV', 'KH59', 7]);
  if (_e7Crs.length > 1) { for (const it of _e7Crs) wl.push([7, it.name, it.ammo, 'ALCM', it.id, 7]); }
  else if (P.hasKh69) wl.push([7, (typeof kh69Spec === 'function' ? kh69Spec(P) : KH69).name, P.st.kh69, 'ALCM', 'KH69', 7]);
  if (P.hasKh29) wl.push([6, KH29.name, P.st.kh29, 'ASM', 'KH29', 6]);
  if (_e6Arms.length > 1) { for (const it of _e6Arms) wl.push([6, it.name, it.ammo, 'ARM', it.id, 6]); }
  else if (P.hasKh31p) wl.push([6, armSpec(P).name, P.st.kh31p, 'ARM', 'KH31P', 6]);
  if (P.hasUav45) wl.push([7, P.uavType === 'raven_plsl' ? 'PLSL UAV' : (P.uavType === 'x40tls' || (P.ac && P.ac.key === 'x40')) ? 'X-40 TLS UAV' : 'UAV-45', P.st.uav45, 'UAV', 'UAV45', 7]);
  if (P.hasKh47) wl.push([8, (typeof kh47Spec === 'function' ? kh47Spec(P) : KH47).name, P.st.kh47, 'ALBM']);
  if (P.hasAshm) wl.push([9, ashmName(P.ac) + (P.starfireRegenT > 0 ? ` (+1 ${Math.ceil(P.starfireRegenT)}s)` : ''), P.st.ashm, 'ASHM']);
  if (P.hasTls || (P.ac && P.ac.hasTls)) {
    const tlsSt = !P.tls || P.tls.cd <= 0 ? (P.tls && P.tls.state === 'CHARGE' ? `CHG ${P.tls.timer.toFixed(1)}s` : P.tls && P.tls.state === 'FIRE' ? `FIRE ${P.tls.timer.toFixed(1)}s` : 'RDY') : `${Math.ceil(P.tls.cd)}s`;
    wl.push([0, `ZOI-TLS [${tlsSt}]`, 1, 'TLS', 'TLS', 0]);
  }
  if (P.ac && P.ac.heliosCore && typeof HELIOS_MODES !== 'undefined') {
    for (const m of HELIOS_MODES) {
      const hlS = P.hl;
      const isFanRow = m.key === 'fan';
      const act = isFanRow ? !!(hlS && hlS.fanFiring) : !!(hlS && hlS.core && hlS.core.state === 'ACTIVE' && hlS.core.mode === m.key);
      const lockS = hlS && hlS.coreLockT > 0 ? hlS.coreLockT : 0;
      const cdS = lockS > 0 ? lockS : (!isFanRow && hlS && hlS.cd ? hlS.cd[m.key] : 0);
      const st = act ? (isFanRow ? `ON ×${(hlS.fanTargets || []).length}` : `ON ${hlS.core.t.toFixed(1)}s`)
        : lockS > 0 ? `과열 ${Math.ceil(lockS)}s` : cdS > 0 ? `${Math.ceil(cdS)}s` : 'RDY';
      wl.push([0, `${m.name} [${st}]`, 1, 'LASER', m.id, 0]);
    }
  }
  if (P.hasRailgun || (P.ac && P.ac.hasRailgun)) {
    const rSpec = (typeof getRailgunSpec === 'function') ? getRailgunSpec(P) : RAILGUN;
    const isMulti = P.rg && Array.isArray(P.rg.chargeCds);
    const isMag = rSpec.magSize > 0;
    let rgSt = 'RDY';
    const spareTag = (rSpec.magCount > 0 && P.st) ? ` +${P.st.rgMags || 0}` : '';
    if (isMag && P.rg) {
      if (P.rg.magDepleted) rgSt = 'EMPTY';
      else if (P.rg.magReloading) rgSt = `RLD ${P.rg.cd.toFixed(1)}s${spareTag}`;
      else if (P.rg.cd > 0) rgSt = `${P.rg.magAmmo}/${rSpec.magSize}${spareTag} (${P.rg.cd.toFixed(1)}s)`;
      else rgSt = `${P.rg.magAmmo != null ? P.rg.magAmmo : rSpec.magSize}/${rSpec.magSize}${spareTag}`;
    } else if (P.rg && P.rg.state === 'HOLD_CHARGE') {
      rgSt = P.rg.chargedShots >= 4 ? 'HOLD 3+1' : `HOLD ${P.rg.chargedShots}/3`;
    } else if (P.rg && P.rg.state === 'BURST' && P.rg.finisherWait) {
      rgSt = '+1 DELAY';
    } else if (isMulti) {
      const rCnt = P.rg.chargeCds.filter((c) => c <= 0).length;
      const tot = P.rg.chargeCds.length;
      if (P.rg.state === 'PCHARGE') rgSt = `HOLD ${Math.round(clamp((P.rg.holdT || 0) / Math.max(0.05, railPChargeTime(P.rg, rSpec)), 0, 1) * 100)}%`;
      else if (P.rg.state === 'CHARGE') rgSt = `CHG ${P.rg.timer.toFixed(1)}s`;
      else if (rCnt <= 0) rgSt = `0/${tot} ${Math.ceil(Math.min(...P.rg.chargeCds))}s`;
      else if (rCnt < tot) rgSt = `${rCnt}/${tot} (${Math.ceil(Math.min(...P.rg.chargeCds.filter((c) => c > 0)))}s)`;
      else rgSt = `${tot}/${tot}`;
    } else {
      rgSt = !P.rg || P.rg.cd <= 0 ? (P.rg && P.rg.state === 'PCHARGE' ? `HOLD ${Math.round(clamp((P.rg.holdT || 0) / Math.max(0.05, railPChargeTime(P.rg, rSpec)), 0, 1) * 100)}%` : P.rg && P.rg.state === 'CHARGE' ? `CHG ${P.rg.timer.toFixed(1)}s` : 'RDY') : `${Math.ceil(P.rg.cd)}s`;
    }
    wl.push([0, `${rSpec.name} [${rgSt}]`, isMag && P.rg ? (P.rg.magAmmo != null ? P.rg.magAmmo : rSpec.magSize) : 1, 'EML', 'RAILGUN', 0]);
  }
  if (P.ac && P.ac.fa36Specials && typeof getFa36SpState === 'function' && typeof FA36_SOD_SPEC !== 'undefined') {
    // FA-36 Game: 0번 HPAA(2발 탑재 · 1발씩) / SOD(순항형 살포 미사일)
    const fs = getFa36SpState(P);
    const hS = fs.hpaa.reloadT > 0 ? `RLD ${Math.ceil(fs.hpaa.reloadT)}s` : 'RDY';
    wl.push([0, `HPAA 고출력 AAM [${hS}]`, fs.hpaa.ammo, `x${fs.hpaa.ammo}`, 'HPAA', 0]);
    const dS = (fs.sod.msl && fs.sod.msl.alive) ? `FLT ${fs.sod.msl.sod.released}/${FA36_SOD_SPEC.count}${fs.sod.reloadT > 0 ? ` · RLD ${Math.ceil(fs.sod.reloadT)}s` : ''}` : fs.sod.reloadT > 0 ? `RLD ${Math.ceil(fs.sod.reloadT)}s` : 'RDY';
    wl.push([0, `SOD 디스펜서 [${dS}]`, fs.sod.ammo, `SOD ${fs.sod.ammo}`, 'SOD', 0]);
  }
  if (P.ac && P.ac.xfa33Lswm && typeof getLswmState === 'function') {
    // XFA-33B Fenrir: 0번 LSWM (2발 · 전량 소진 후 75초 재장전)
    const ls = getLswmState(P);
    if (ls) {
      const lS = ls.ammo <= 0 ? `RLD ${Math.ceil(ls.reloadT)}s` : 'RDY';
      wl.push([0, `LSWM 장거리 충격미사일 [${lS}]`, ls.ammo, `x${ls.ammo}`, 'LSWM', 0]);
    }
  }
  if (P.ac && P.ac.ea36Specials && typeof getEa36SpState === 'function' && typeof IEWS_SPEC !== 'undefined') {
    // EA-36 Barricader: 0번 IEWS(충전 수 · 가동 시간) / 4AAM(탄수 · 재충전)
    const es = getEa36SpState(P);
    if (es) {
      const rdy = getIewsReadyCount(W, P);
      const iS = es.iews.t > 0 ? `ON ${Math.ceil(es.iews.t)}s` : rdy > 0 ? 'RDY' : 'CD';
      wl.push([0, `IEWS 통합 전자전 [${iS}]`, rdy, `${rdy}/${IEWS_SPEC.charges}`, 'IEWS', 0]);
      const a = es.aam4;
      const aS = a.queue.length ? 'SALVO' : a.ammo < EA36_AAM4_SPEC.mag && a.regenT > 0 ? `+1 ${Math.ceil(a.regenT)}s` : 'RDY';
      wl.push([0, `4AAM AIM-120D [${aS}]`, a.ammo, `x${a.ammo}`, '4AAM', 0]);
    }
  }
  if (P.ac && P.ac.xfa33Hpm && typeof getHpmState === 'function') {
    // XFA-33A Fenrir: 0번 HPM 마이크로파탄 (2발 · 전량 소진 후 40초 재장전)
    const hs = getHpmState(P);
    if (hs) {
      const nAtt = (typeof getPlayerHpmAttached === 'function') ? getPlayerHpmAttached(W, P).length : 0;   // 부착 중인 내 HPM이 있으면 ATT
      const hS = nAtt > 0 ? 'ATT' : hs.ammo <= 0 ? `RLD ${Math.ceil(hs.reloadT)}s` : 'RDY';
      wl.push([0, `HPM 마이크로파탄 [${hS}]`, hs.ammo, `x${hs.ammo}`, 'HPM', 0]);
    }
  }
  if (P.ac && P.ac.bellyEml) {
    const bl = P.belly || { state: 'IDLE', cd: 0 };
    const bSt = bl.state === 'CHARGE' ? `CHG ${Math.max(0, bl.t).toFixed(1)}s` : bl.cd > 0 ? `${Math.ceil(bl.cd)}s` : 'RDY';
    wl.push([0, `${P.ac.bellyEml.name} (0 길게) [${bSt}]`, 1, 'EML', 'BELLY', -1]);   // 선택 슬롯이 아니므로 강조하지 않음
  }

  // 탄수가 0이고 해당 슬롯 무장이 원래 없는 기본 슬롯(예: AIM-7M 0발)은 흐리게 표시하되 선택된 슬롯은 강조
  const rowH = 22;
  const hasDecoyRow = !!(P.ac.towedDecoy && P.decoy);
  const twsMaxRack = (typeof getTwsSalvoMax === 'function') ? getTwsSalvoMax(P.ac) : (P.ac.twsSalvoMax || 0);
  const hasTwsRow = !!(twsMaxRack >= 2);
  const extraRows = (P.st.aim9 === 0 && P.regenT > 0 ? 1 : 0) + (P.ac.hasJammer ? 1 : 0) + (hasDecoyRow ? 1 : 0) + (hasTwsRow ? 1 : 0);
  const ph = 28 + (wl.length + extraRows) * rowH + 6;
  const pw = 232;
  const px = VW - 210 - pw; // RWR(우하단) 바로 왼쪽에 배치
  const py = VH - ph - 20;

  drawChamferBox(ctx, px, py, pw, ph, 'rgba(5, 16, 12, 0.82)', 'rgba(90, 200, 135, 0.5)', 9, 1.5);
  txt(ctx, 'WEAPONS BAY // LOADOUT', px + 12, py + 17, '#7dff8a', 'left', 11);
  const ag = storesAgility(P);
  if (ag.roll < 0.99) {
    txt(ctx, `AGI ${(ag.roll * 100).toFixed(0)}%`, px + pw - 10, py + 17, '#fa4', 'right', 11);
  }

  let ry = py + 24;
  for (const [n, nm, cnt, tag, subId, logicSlot] of wl) {
    const effSlot = logicSlot != null ? logicSlot : n;
    const isShared = !!(subId && typeof getSlotWeaponEntries === 'function' && getSlotWeaponEntries(P, effSlot).length > 1 && n === effSlot);
    const sel = subId && typeof isSlotWeaponActive === 'function'
      ? isSlotWeaponActive(P, effSlot, subId)
      : P.wsel === n;
    const empty = cnt <= 0 && !(n === 0 && (P.hasRailgun || P.ac.hasRailgun || P.hasTls || P.ac.hasTls || P.ac.fa36Specials || P.ac.xfa33Lswm || P.ac.ea36Specials || P.ac.xfa33Hpm));
    if (sel) {
      drawChamferBox(ctx, px + 6, ry, pw - 12, rowH - 2, 'rgba(45, 105, 65, 0.85)', '#ffea55', 4, 1.6);
      ctx.fillStyle = '#ffea55';
      ctx.fillRect(px + 6, ry + 2, 3, rowH - 6);
    }
    const textCol = sel ? '#ffea55' : empty ? 'rgba(130, 160, 145, 0.42)' : '#d6f5e0';
    const slotTag = isShared ? `[${n}⇄]` : `[${n}]`;
    txt(ctx, slotTag, px + 13, ry + 14, sel ? '#fff' : isShared ? '#6ef5c8' : textCol, 'left', isShared ? 11 : 12);
    txtFit(ctx, nm, px + (isShared ? 48 : 40), ry + 14, pw - (isShared ? 90 : 82), textCol, 'left', 12, 9);
    txt(ctx, n === 0 ? tag : (n === 4 && P.ac.isLaserGun ? 'INF' : String(cnt)), px + pw - 14, ry + 14, sel ? '#fff' : empty ? '#ff5555' : '#7dff8a', 'right', 13);
    ry += rowH;
  }

  if (P.st.aim9 === 0 && P.regenT > 0) {
    txtFit(ctx, `↻ ${wpnDisplayName(P, P.slot1 || 'aim9')} RELOAD ${P.regenT.toFixed(0)}s`, px + 14, ry + 14, pw - 26, '#8cf', 'left', 11, 8.5);
    ry += rowH;
  }
  if (P.ac.hasJammer && P.ac.iews && typeof getIewsReadyCount === 'function' && typeof IEWS_SPEC !== 'undefined') {
    // EA-36: 범용 ECM 포드 줄 대신 IEWS 상태 (J키 = IEWS 가동)
    const on = typeof isIewsActive === 'function' && isIewsActive(P);
    const rdy = getIewsReadyCount(W, P);
    txtFit(ctx, on ? `⚡ IEWS ECM+ESM ${Math.ceil(P.ea36Sp.iews.t)}s (${rdy}/${IEWS_SPEC.charges})` : `⚡ IEWS ${rdy}/${IEWS_SPEC.charges} [J]`, px + 14, ry + 14, pw - 26, on ? '#55d8ff' : rdy > 0 ? '#8ab' : '#789', 'left', 11, 8.5);
    ry += rowH;
  } else if (P.ac.hasJammer) {
    const ready = P.jamReady ? P.jamReady.filter((r) => W.t >= r).length : JAM.charges;
    txtFit(ctx, P.jamT > 0 ? `⚡ ECM JAMMING ${P.jamT.toFixed(0)}s` : `⚡ ECM POD ${ready}/${JAM.charges} [J]`, px + 14, ry + 14, pw - 26, P.jamT > 0 ? '#8f8' : '#8ab', 'left', 11, 8.5);
    ry += rowH;
  }
  if (hasDecoyRow) {
    const D = P.decoy, nm = (D.spec && D.spec.name) || 'DECOY', maxC = (D.spec && D.spec.charges) || 4;
    const readyCnt = D.ready ? D.ready.filter((r) => W.t >= r).length : maxC;
    const dStr = D.active ? `⚡ ${nm} ACTIVE ${D.t.toFixed(0)}s (${readyCnt}/${maxC})` : `⚡ ${nm} ${readyCnt}/${maxC} [J]`;
    txtFit(ctx, dStr, px + 14, ry + 14, pw - 26, D.active ? '#55ffff' : readyCnt > 0 ? '#ffd24a' : '#789', 'left', 11, 8.5);
    ry += rowH;
  }
  if (hasTwsRow) {
    const twsList = (P.twsSalvo && typeof getTwsSalvoTargets === 'function') ? getTwsSalvoTargets(W, P) : [];
    const cnt = twsList.length;
    const t1Name = (twsList[0] && (twsList[0].name || (twsList[0].ac && twsList[0].ac.name))) || '';
    const tStr = P.twsSalvo
      ? `⚡ TWS AUTO (${cnt}/${twsMaxRack}${t1Name ? ' · T1:' + t1Name.split(' ')[0] : ''}) [U]`
      : `⚡ TWS OFF (MAX ${twsMaxRack}) [U]`;
    txtFit(ctx, tStr, px + 14, ry + 14, pw - 26, P.twsSalvo ? '#55ffff' : '#8ab', 'left', 11, 8.5);
  }
}

function drawTacticalWarnings(ctx, W, P) {
  const alt = P.pos[1];
  const warn = [];
  let railgunWarn = false;
  for (const e of (W.escorts || [])) {
    if (!e || !e.alive || !e.rg) continue;
    const activeRg = e.rg.state === 'CHARGE' || e.rg.state === 'HOLD_CHARGE' || (e.rg.state === 'BURST' && e.rg.finisherWait);
    if (!activeRg || !e.rg.aimDir) continue;
    const rSpec = (typeof getRailgunSpec === 'function') ? getRailgunSpec(e) : RAILGUN;
    const rRange = (rSpec && rSpec.range) || RAILGUN.range;
    const rWarnCone = (rSpec && rSpec.warnConeR) || RAILGUN.warnConeR || 185;
    const toP = V.sub(P.pos, e.pos);
    const projL = V.dot(toP, e.rg.aimDir);
    if (projL > 0 && projL <= rRange) {
      const perpDist = V.dist(P.pos, V.madd(e.pos, e.rg.aimDir, projL));
      if (perpDist <= rWarnCone) { railgunWarn = true; break; }
    }
  }
  W.railgunWarn = railgunWarn;
  if (railgunWarn || W.subRailWarn) warn.push(['⚠ RAILGUN LOCK — EVADE SECTOR!', '#ff2233', 100]);
  else if (W.tlsWarn) warn.push(['⚠ AAS FORWARD TLS LASER LOCK!', '#ff2266', 100]);
  else if (W.rwr.some((r) => r.missile)) warn.push(['⚠ MISSILE ALERT — DEPLOY CM / EVADE', '#ff3333', 95]);
  if (W.ground.some((g) => g.alive && (g.kind === 'sam' || g.kind === 'ship') && g.state === 'LOCK')) warn.push(['SAM RADAR LOCK', '#ff6644', 80]);
  const effStallRad = swingAero(P).aStall + ((P.flapDStall || 0)) + (((P.wingAero && P.wingAero.stallBonusDeg) || 0) + ((P.gen6Trait && P.gen6Trait.mods && P.gen6Trait.mods.stallBonusDeg) || 0)) * D2R;
  if (Math.abs(P.aoa) > 90 * D2R && !P.onGround && V.len(P.vel) > 13) warn.push(['REVERSE AIRFLOW // TAILSLIDE', '#ff4444', 78]);
  else if (Math.abs(P.aoa) > effStallRad && !P.onGround) warn.push(['STALL WARNING', '#ffaa33', 70]);
  if (!P.onGround && (P.wingFlutter || 0) > 0.25) {
    const flMsg = P.ac.swing ? '⚠ WING BUFFET — SWEEP WINGS [N]!' : (P.wingAero && P.wingAero.id === 'STRAIGHT_WING' ? '⚠ CRITICAL MACH DRAG WALL' : '⚠ AEROELASTIC FLUTTER — REDUCE MACH');
    warn.push([flMsg, '#ff5544', 76]);
  }
  if (!P.onGround && terrainH(P.pos[0] + P.vel[0] * 5, P.pos[2] + P.vel[2] * 5) > alt - 80 && alt - terrainH(P.pos[0], P.pos[2]) < 1500 && P.vel[1] < 20) warn.push(['PULL UP // TERRAIN', '#ff3333', 92]);
  if (P.fuel < 1000) warn.push(['LOW FUEL', '#ffaa33', 55]);
  if (!P.fcs && Math.abs(P.G) > 9) warn.push(['OVER-G STRUCTURE', '#ff3333', 75]);
  if (W.phase === 'LANDING' && !P.gear && alt < 600) warn.push(['LOWER LANDING GEAR [G]', '#ffaa33', 60]);
  if (W.mission === 6 && W.altWarnT > 0) warn.push(['ALTITUDE LIMIT BREACH!', '#ff3333', 88]);
  const adfxBoss = W.escorts.find((e) => e.alive && e.isAdfx02);
  if (adfxBoss && adfxBoss.tls && (adfxBoss.tls.state === 'CHARGE' || adfxBoss.tls.state === 'FIRE')) {
    const podPos = (typeof getTlsEmitterPos === 'function')
      ? getTlsEmitterPos(adfxBoss)
      : V.add(adfxBoss.pos, V.add(V.mul(adfxBoss.u, 1.35), V.mul(adfxBoss.f, 1.5)));
    const toP = V.sub(P.pos, podPos), projL = V.dot(toP, adfxBoss.tls.aimDir);
    if (projL > 0 && projL <= ADFX_TLS_SPEC.range) {
      const perpD = V.dist(P.pos, V.madd(podPos, adfxBoss.tls.aimDir, projL));
      if (perpD <= ADFX_TLS_SPEC.warnConeR) {
        warn.push([`⚠ PIXY ZOI-TLS LASER ${adfxBoss.tls.state === 'FIRE' ? 'SWEEPING!' : 'CHARGING!'} EVADE VERTICALLY!`, '#ff2255', 100]);
      }
    }
  }
  if (P.gLocT > 0) warn.push([`G-LOC RECOVERY (${P.gLocT.toFixed(1)}s)`, '#ff3344', 96]);
  else if ((P.gInputMul || 1) < 0.90) warn.push(['G-STRAIN // STICK SLUGGISH', '#ffaa33', 82]);
  if (P.iepwsT > 0) {
    warn.push([`⚡ IEPWS REAR ECM+DIRCM ACTIVE (${P.iepwsT.toFixed(1)}s — REAR LOCK IMMUNE)`, '#55d8ff', 50]);
  }
  if (W.mission === 12 && !W.shZoneOpened && W.shAltBreachT > 0) {
    warn.push([`⚠ ALTITUDE > 600M! DESCEND NOW (${Math.max(0, MISSION12.altBreachFailT - W.shAltBreachT).toFixed(1)}s)`, '#ff2233', 92]);
  }

  // 조종석 마스터 코션(Betty / Rita) 점멸 배지 (상단 방위각 테이프 우측 · PIP 영역 자동 회피)
  if ((W._masterCautionT || 0) > 0 && W._masterCautionLabel) {
    const blinkOn = ((W.t * 6) | 0) % 2 === 0;
    const mcW = 196, mcH = 22;
    const rightBound = W._pipRect ? (W._pipRect.x - mcW - 12) : (VW - mcW - 286);
    const mcX = Math.min(rightBound, VW / 2 + 195);
    const mcY = 18;
    if (mcX > VW / 2 + 135) {
      drawChamferBox(ctx, mcX, mcY, mcW, mcH, blinkOn ? 'rgba(84, 48, 8, 0.92)' : 'rgba(34, 22, 6, 0.84)', blinkOn ? '#ffd24a' : '#b8882a', 4, 1.6);
      txtFit(ctx, `▲ ${W._masterCautionLabel}`, mcX + mcW / 2, mcY + 15, mcW - 14, blinkOn ? '#fff2b2' : '#ffd24a', 'center', 10.5, 8);
    }
  }

  warn.sort((a, b) => b[2] - a[2]);
  const shown = warn.slice(0, 3);
  const extra = Math.max(0, warn.length - shown.length);
  const baseY = W._hudTopY || 72;
  shown.forEach(([s, c], i) => {
    const isCrit = s.includes('MISSILE') || s.includes('RAILGUN') || s.includes('PULL UP') || s.includes('TLS');
    if (isCrit && ((W.t * 7) | 0) % 2 !== 0) return;
    const label = (i === shown.length - 1 && extra > 0) ? `${s}  (+${extra})` : s;
    const wy = baseY + i * 28;
    const bw = Math.min(VW - 40, Math.max(240, Math.ceil(measureTxtW(ctx, label, 14)) + 36));
    drawChamferBox(ctx, VW / 2 - bw / 2, wy, bw, 24, 'rgba(28, 6, 8, 0.85)', c, 5, 1.8);
    txtFit(ctx, label, VW / 2, wy + 17, bw - 22, c, 'center', 14, 9.5);
  });
  if (shown.length > 0) {
    W._hudTopY = baseY + shown.length * 28 + 4;
  }
}

function drawArclightJamGlitch(ctx, W, P) {
  const g = clamp(W.arclightGlitch || 0, 0, 1);
  if (g <= 0.01) return;
  const stage = W.arclightGlitchStage || 1;
  const tick = ((W.t * 28) | 0);
  const hash = (n) => {
    const x = Math.sin(n * 127.1 + tick * 311.7) * 43758.5453;
    return x - Math.floor(x);
  };
  ctx.save();

  // 1) 저불투명도 수평 시안/마젠타 RGB 스캔라인 슬라이스 (중앙 레티클 가독성 보존)
  const sliceCnt = Math.max(3, Math.round(4 + g * 10));
  for (let i = 0; i < sliceCnt; i++) {
    const y = hash(i * 3 + 1) * VH;
    // 중앙 조준 레티클 코어 구역은 연하게 처리
    const nearCenter = Math.abs(y - VH * 0.5) < 70;
    const h = 1.5 + hash(i * 3 + 2) * (nearCenter ? 2.5 : 5.5);
    const shift = (hash(i * 3 + 3) - 0.5) * 26 * g;
    const alpha = (nearCenter ? 0.07 : 0.14) * g;
    ctx.fillStyle = `rgba(85, 216, 255, ${alpha.toFixed(3)})`;
    ctx.fillRect(Math.max(0, shift), y, VW - Math.abs(shift), h);
    ctx.fillStyle = `rgba(255, 58, 128, ${(alpha * 0.72).toFixed(3)})`;
    ctx.fillRect(Math.max(0, -shift), y + 1, VW - Math.abs(shift), Math.max(1, h * 0.65));
  }

  // 2) 외곽 청백색 EM 아크 방전 깜빡임
  const edgeAlpha = (0.10 + 0.16 * g) * (0.65 + 0.35 * Math.sin(W.t * 42));
  ctx.strokeStyle = stage >= 4 ? `rgba(255, 84, 118, ${edgeAlpha.toFixed(3)})` : `rgba(110, 238, 255, ${edgeAlpha.toFixed(3)})`;
  ctx.lineWidth = 1.8;
  for (let side = 0; side < 4; side++) {
    if (hash(40 + side) < 0.35) continue;
    const segs = 5;
    ctx.beginPath();
    for (let k = 0; k <= segs; k++) {
      const frac = k / segs;
      const jit = (hash(60 + side * 13 + k) - 0.5) * 18 * g;
      let px = 0, py = 0;
      if (side === 0) { px = frac * VW; py = 8 + Math.abs(jit); }
      else if (side === 1) { px = frac * VW; py = VH - 8 - Math.abs(jit); }
      else if (side === 2) { px = 8 + Math.abs(jit); py = frac * VH; }
      else { px = VW - 8 - Math.abs(jit); py = frac * VH; }
      if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // 3) 우하단 레이더 스코프 내부 정전기 노이즈 도트 & 미세 링 떨림
  const radR = 112;
  const radX = VW - radR - 22;
  const radY = VH - radR - 22;
  const dotCnt = Math.round(18 + g * 46);
  for (let i = 0; i < dotCnt; i++) {
    const ang = hash(100 + i * 2) * Math.PI * 2;
    const rr = Math.sqrt(hash(101 + i * 2)) * (radR - 6);
    const dx = radX + Math.cos(ang) * rr;
    const dy = radY + Math.sin(ang) * rr;
    const bw = 2 + hash(200 + i) * 10 * g;
    ctx.fillStyle = (i % 3 === 0)
      ? `rgba(255, 80, 140, ${(0.14 * g).toFixed(3)})`
      : `rgba(120, 245, 255, ${(0.22 * g).toFixed(3)})`;
    ctx.fillRect(dx - bw * 0.5, dy, bw, 1.5);
  }
  ctx.strokeStyle = `rgba(110, 238, 255, ${(0.22 * g).toFixed(3)})`;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(radX + (hash(301) - 0.5) * 4 * g, radY + (hash(302) - 0.5) * 4 * g, radR * (0.45 + 0.45 * hash(303)), 0, Math.PI * 2);
  ctx.stroke();

  // 4) 미세 EM INTERFERENCE 코너 스탬프 (조작 무간섭 안내)
  if (((W.t * 10) | 0) % 2 === 0) {
    txt(ctx, `⚡ EM INTERFERENCE [S${stage}]`, radX, radY - radR - 8, stage >= 4 ? '#ff6a88' : '#66eeff', 'center', 10.5);
  }
  ctx.restore();
}

function drawMpDominationZones3D(ctx, W) {
  const m = W.mpMatch;
  if (!m) return;

  if (m.mode === 'CAPITAL_CONQUEST' && m.conquest) {
    const cq = m.conquest;
    const rs = cq.radarSite;
    const myTeam = W.mpTeam || 'BLUE';
    ctx.save();

    // 1. 중앙 레이더 사이트 3D 점령 링 & 비콘
    if (rs && rs.pos) {
      const col = rs.contested ? '#ffea55' : rs.owner === 'BLUE' ? '#4da6ff' : rs.owner === 'RED' ? '#ff4a5a' : '#d8f0e8';
      const segs = 32;
      const alts = [rs.minAlt + 350, rs.pos[1], Math.min((rs.maxAlt || 8000) - 1400, 5600)];
      ctx.strokeStyle = col;
      for (let ai = 0; ai < alts.length; ai++) {
        ctx.globalAlpha = ai === 1 ? 0.52 : 0.24;
        ctx.lineWidth = ai === 1 ? 2.2 : 1.2;
        let prev = null;
        for (let i = 0; i <= segs; i++) {
          const ang = (i / segs) * Math.PI * 2;
          const pt = [rs.pos[0] + Math.cos(ang) * rs.radius, alts[ai], rs.pos[2] + Math.sin(ang) * rs.radius];
          const s = proj(pt);
          if (s && prev) {
            ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(s[0], s[1]); ctx.stroke();
          }
          prev = s;
        }
      }
      const cTop = proj([rs.pos[0], rs.pos[1] + 1300, rs.pos[2]]);
      const cBot = proj([rs.pos[0], Math.max(40, terrainH(rs.pos[0], rs.pos[2])), rs.pos[2]]);
      if (cTop && cBot) {
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 1.8;
        ctx.setLineDash([7, 5]);
        ctx.beginPath(); ctx.moveTo(cBot[0], cBot[1]); ctx.lineTo(cTop[0], cTop[1]); ctx.stroke();
        ctx.setLineDash([]);
      }
      const labelPt = proj([rs.pos[0], rs.pos[1] + 750, rs.pos[2]]);
      if (labelPt) {
        ctx.globalAlpha = 0.95;
        const distKm = (V.dist(W.player.pos, rs.pos) / 1000).toFixed(1);
        const pct = Math.abs(Math.round(rs.progress || 0));
        const aliveDefs = (rs.defenses || []).filter((d) => d.alive).length;
        drawChamferBox(ctx, labelPt[0] - 72, labelPt[1] - 20, 144, 34, 'rgba(5, 16, 20, 0.85)', col, 5, 1.5);
        txt(ctx, `[RADAR] ${rs.owner === 'NEUTRAL' ? '중립 ' + pct + '%' : rs.owner + ' ' + pct + '%'}`, labelPt[0], labelPt[1] - 5, col, 'center', 10.5);
        txt(ctx, `방공 ${aliveDefs}/4 · ${distKm}km`, labelPt[0], labelPt[1] + 9, '#cfe8de', 'center', 9.5);
      }
    }

    // 2. BLUE / RED 본진 HQ 3D 비콘 & 타격 가능 여부 표식
    for (const sideKey of ['BLUE', 'RED']) {
      const b = cq.bases && cq.bases[sideKey];
      if (!b || !b.pos) continue;
      const isFriendly = sideKey === myTeam;
      const col = sideKey === 'BLUE' ? '#4da6ff' : '#ff4a5a';
      const groundY = Math.max(0, terrainH(b.pos[0], b.pos[2]));
      const bBot = proj([b.pos[0], groundY + 40, b.pos[2]]);
      const bTop = proj([b.pos[0], groundY + 1800, b.pos[2]]);
      if (bBot && bTop) {
        ctx.strokeStyle = col;
        ctx.globalAlpha = 0.4;
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.beginPath(); ctx.moveTo(bBot[0], bBot[1]); ctx.lineTo(bTop[0], bTop[1]); ctx.stroke();
        ctx.setLineDash([]);
      }
      const lbl = proj([b.pos[0], groundY + 1100, b.pos[2]]);
      if (lbl) {
        ctx.globalAlpha = 0.96;
        const distKm = (V.dist(W.player.pos, b.pos) / 1000).toFixed(1);
        const hpPct = Math.max(0, Math.round(((b.hp || 0) / Math.max(1, b.hpMax || 12000)) * 100));
        const strikeOpen = !isFriendly && rs && rs.owner === myTeam;
        const subTxt = isFriendly
          ? `아군 본진 · ${distKm}km`
          : (strikeOpen ? `⚡ 타격 가능 · ${distKm}km` : `레이더 점령 필요 · ${distKm}km`);
        drawChamferBox(ctx, lbl[0] - 74, lbl[1] - 20, 148, 34, 'rgba(6, 14, 18, 0.86)', strikeOpen ? '#ffea55' : col, 5, 1.6);
        txt(ctx, `★ ${sideKey} HQ ${hpPct}%`, lbl[0], lbl[1] - 5, col, 'center', 11);
        txt(ctx, subTxt, lbl[0], lbl[1] + 9, strikeOpen ? '#ffea55' : '#cfe8de', 'center', 9.5);
      }
    }

    ctx.restore();
    return;
  }

  const zones = m.zones || [];
  if (!zones.length) return;
  ctx.save();
  for (const z of zones) {
    const col = z.contested ? '#ffea55' : z.owner === 'BLUE' ? '#4da6ff' : z.owner === 'RED' ? '#ff4a5a' : '#d8f0e8';
    const segs = 28;
    const alts = [z.minAlt + 300, z.pos[1], Math.min(z.maxAlt - 600, 5200)];
    ctx.strokeStyle = col;
    for (let ai = 0; ai < alts.length; ai++) {
      ctx.globalAlpha = ai === 1 ? 0.55 : 0.26;
      ctx.lineWidth = ai === 1 ? 2.2 : 1.2;
      let prev = null;
      for (let i = 0; i <= segs; i++) {
        const ang = (i / segs) * Math.PI * 2;
        const pt = [z.pos[0] + Math.cos(ang) * z.radius, alts[ai], z.pos[2] + Math.sin(ang) * z.radius];
        const s = proj(pt);
        if (s && prev) {
          ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(s[0], s[1]); ctx.stroke();
        }
        prev = s;
      }
    }
    const cTop = proj([z.pos[0], z.pos[1] + 900, z.pos[2]]);
    const cBot = proj([z.pos[0], z.minAlt, z.pos[2]]);
    if (cTop && cBot) {
      ctx.globalAlpha = 0.45;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([6, 5]);
      ctx.beginPath(); ctx.moveTo(cBot[0], cBot[1]); ctx.lineTo(cTop[0], cTop[1]); ctx.stroke();
      ctx.setLineDash([]);
    }
    const labelPt = proj([z.pos[0], z.pos[1] + 500, z.pos[2]]);
    if (labelPt) {
      ctx.globalAlpha = 0.95;
      const distKm = (V.dist(W.player.pos, z.pos) / 1000).toFixed(1);
      const pct = Math.abs(Math.round(z.progress || 0));
      drawChamferBox(ctx, labelPt[0] - 46, labelPt[1] - 18, 92, 30, 'rgba(6, 16, 20, 0.82)', col, 5, 1.5);
      txt(ctx, `[${z.id}] ${z.owner === 'NEUTRAL' ? pct + '%' : z.owner}`, labelPt[0], labelPt[1] - 4, col, 'center', 11);
      txt(ctx, `${distKm}km`, labelPt[0], labelPt[1] + 9, '#cfe8de', 'center', 9.5);
    }
  }
  ctx.restore();
}

function drawMpMatchHud(ctx, W, P) {
  const m = W.mpMatch;
  if (!m) return;
  ctx.save();
  const mode = m.mode || W.mpMode || 'TDM';
  const timeLeft = Math.max(0, Math.floor(m.timeLeftSec || 0));
  const mm = String(Math.floor(timeLeft / 60)).padStart(2, '0');
  const ss = String(timeLeft % 60).padStart(2, '0');
  const myTeam = W.mpTeam || 'BLUE';

  if (mode === 'CAPITAL_CONQUEST' && m.conquest) {
    const cq = m.conquest;
    const isNaval = !!cq.isNaval;
    const bBase = (cq.bases && cq.bases.BLUE) || { hp: 12000, hpMax: 12000 };
    const rBase = (cq.bases && cq.bases.RED) || { hp: 12000, hpMax: 12000 };
    const bFrac = clamp((bBase.hp || 0) / Math.max(1, bBase.hpMax || 12000), 0, 1);
    const rFrac = clamp((rBase.hp || 0) / Math.max(1, rBase.hpMax || 12000), 0, 1);
    const rs = cq.radarSite || { owner: 'NEUTRAL', progress: 0, contested: false, defenses: [] };
    const aliveDefs = (rs.defenses || []).filter((d) => d.alive).length;
    const mapShort = cq.mapShortName || '공방전';

    const bw = Math.min(660, VW - 32), bh = 66;
    const bx = VW / 2 - bw / 2, by = 40;
    drawChamferBox(ctx, bx, by, bw, bh, 'rgba(5, 16, 20, 0.88)', 'rgba(85, 216, 255, 0.6)', 7, 1.5);

    // BLUE HQ / CVN HP 바 (좌측)
    const barW = Math.floor((bw - 252) / 2);
    const bBarX = bx + 14, bBarY = by + 27, barH = 12;
    const bEm = cq.slots && cq.slots.BLUE;
    const bTag = bEm && bEm.lindwurmPeerId ? ' [린드부름]' : (bEm && bEm.bomberPeerId ? ' [폭격기]' : '');
    txt(ctx, `BLUE ${isNaval ? 'CVN' : 'HQ'} ${Math.round(bFrac * 100)}%${bTag}`, bBarX, by + 18, '#4da6ff', 'left', 11.5);
    ctx.fillStyle = 'rgba(77, 166, 255, 0.16)';
    ctx.fillRect(bBarX, bBarY, barW, barH);
    ctx.fillStyle = bFrac <= 0.05 ? '#ff384c' : bFrac <= 0.20 ? '#ffaa33' : '#4da6ff';
    ctx.fillRect(bBarX, bBarY, Math.round(barW * bFrac), barH);
    ctx.strokeStyle = 'rgba(130, 195, 255, 0.55)'; ctx.lineWidth = 1;
    ctx.strokeRect(bBarX, bBarY, barW, barH);
    ctx.fillStyle = '#ffd24a'; ctx.fillRect(bBarX + Math.round(barW * 0.20), bBarY - 2, 1.5, barH + 4);
    ctx.fillStyle = '#ff4455'; ctx.fillRect(bBarX + Math.round(barW * 0.05), bBarY - 2, 1.5, barH + 4);
    txt(ctx, `${Math.ceil(bBase.hp || 0).toLocaleString()} / ${(bBase.hpMax || 12000).toLocaleString()}`, bBarX, by + 54, '#8fb8cc', 'left', 9.5);

    // RED HQ / CVN HP 바 (우측, 오른쪽 기준 축소)
    const rBarX = bx + bw - 14 - barW;
    const rEm = cq.slots && cq.slots.RED;
    const rTag = rEm && rEm.lindwurmPeerId ? '[린드부름] ' : (rEm && rEm.bomberPeerId ? '[폭격기] ' : '');
    txt(ctx, `${rTag}${Math.round(rFrac * 100)}% RED ${isNaval ? 'CVN' : 'HQ'}`, bx + bw - 14, by + 18, '#ff5c6c', 'right', 11.5);
    ctx.fillStyle = 'rgba(255, 92, 108, 0.16)';
    ctx.fillRect(rBarX, bBarY, barW, barH);
    const rFillW = Math.round(barW * rFrac);
    ctx.fillStyle = rFrac <= 0.05 ? '#ff2233' : rFrac <= 0.20 ? '#ffaa33' : '#ff5c6c';
    ctx.fillRect(rBarX + (barW - rFillW), bBarY, rFillW, barH);
    ctx.strokeStyle = 'rgba(255, 130, 145, 0.55)'; ctx.lineWidth = 1;
    ctx.strokeRect(rBarX, bBarY, barW, barH);
    ctx.fillStyle = '#ffd24a'; ctx.fillRect(rBarX + Math.round(barW * 0.80), bBarY - 2, 1.5, barH + 4);
    ctx.fillStyle = '#ff4455'; ctx.fillRect(rBarX + Math.round(barW * 0.95), bBarY - 2, 1.5, barH + 4);
    txt(ctx, `${Math.ceil(rBase.hp || 0).toLocaleString()} / ${(rBase.hpMax || 12000).toLocaleString()}`, bx + bw - 14, by + 54, '#c89ca4', 'right', 9.5);

    // 중앙 상태 패널: 해상 항모전단(호위구축함 & 60초 증원) vs 육상 전장(중앙 레이더 사이트)
    txt(ctx, `${mapShort}  ${mm}:${ss}`, VW / 2, by + 16, '#dff6ff', 'center', 11.5);
    if (isNaval) {
      const bEscList = (cq.escorts && cq.escorts.BLUE) || [];
      const rEscList = (cq.escorts && cq.escorts.RED) || [];
      const bAlive = (cq.aliveEscorts && cq.aliveEscorts.BLUE != null) ? cq.aliveEscorts.BLUE : bEscList.filter((e) => e.alive).length;
      const rAlive = (cq.aliveEscorts && cq.aliveEscorts.RED != null) ? cq.aliveEscorts.RED : rEscList.filter((e) => e.alive).length;
      const enemyTeam = myTeam === 'BLUE' ? 'RED' : 'BLUE';
      const enemyAlive = enemyTeam === 'BLUE' ? bAlive : rAlive;
      const enemyEscList = enemyTeam === 'BLUE' ? bEscList : rEscList;
      const deadTimers = enemyEscList.filter((e) => !e.alive && (e.reinforceT || 0) > 0).map((e) => e.reinforceT);
      const soonestT = deadTimers.length ? Math.ceil(Math.min(...deadTimers)) : 0;

      const capW = 196, capX = VW / 2 - capW / 2, capY = by + 24;
      ctx.fillStyle = 'rgba(10, 26, 36, 0.92)';
      ctx.fillRect(capX, capY, capW, 15);
      ctx.strokeStyle = enemyAlive === 0 ? '#7dff8a' : '#55d8ff';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(capX, capY, capW, 15);
      const reinTag = soonestT > 0 ? ` · 증원 ${soonestT}s` : '';
      txt(ctx, `호위함 B ${bAlive}/3 · R ${rAlive}/3${reinTag}`, VW / 2, capY + 11, '#eefaff', 'center', 9.5);

      const strikeStatus = enemyAlive === 0
        ? '⚡ 적 기함 항모 타격 개방! (자체 방공 주의)'
        : `적 호위구축함 ${enemyAlive}척 격침 시 항모 타격 개방`;
      txt(ctx, strikeStatus, VW / 2, by + 55, enemyAlive === 0 ? '#7dff8a' : '#ffd24a', 'center', 9.8);
    } else {
      const rCol = rs.contested ? '#ffea55' : rs.owner === 'BLUE' ? '#4da6ff' : rs.owner === 'RED' ? '#ff5c6c' : '#d0ebe2';
      const capW = 186, capX = VW / 2 - capW / 2, capY = by + 24;
      ctx.fillStyle = 'rgba(10, 26, 32, 0.9)';
      ctx.fillRect(capX, capY, capW, 15);
      const pVal = clamp((rs.progress || 0) / 100, -1, 1);
      if (pVal > 0) {
        ctx.fillStyle = 'rgba(77, 166, 255, 0.72)';
        ctx.fillRect(VW / 2, capY + 1, Math.round((capW / 2) * pVal), 13);
      } else if (pVal < 0) {
        const rw = Math.round((capW / 2) * Math.abs(pVal));
        ctx.fillStyle = 'rgba(255, 92, 108, 0.72)';
        ctx.fillRect(VW / 2 - rw, capY + 1, rw, 13);
      }
      ctx.strokeStyle = rCol; ctx.lineWidth = 1.2;
      ctx.strokeRect(capX, capY, capW, 15);
      txt(ctx, `RADAR ${rs.owner === 'NEUTRAL' ? Math.abs(Math.round(rs.progress || 0)) + '%' : rs.owner} · 방공 ${aliveDefs}/4`, VW / 2, capY + 11, '#eefaff', 'center', 9.5);

      const strikeStatus = rs.owner === myTeam
        ? '⚡ 적 본진 타격 가능! (저공 ASM 루트 +25%)'
        : (rs.owner === 'NEUTRAL' ? '레이더 사이트 점령 시 본진 타격 해금' : '⚠ 경고: 적 레이더 점령 · 아군 본진 방어!');
      txt(ctx, strikeStatus, VW / 2, by + 55, rs.owner === myTeam ? '#7dff8a' : (rs.owner === 'NEUTRAL' ? '#b8d8ce' : '#ff7784'), 'center', 9.8);
    }

    // 개인 공대공 연킬(F-35C NUKE 킬스트릭) & 아군 긴급 전력 알림 스트립
    const mePeer = (W.mpPeerList || []).find((p) => p.id === W.mpPeerId);
    const streak = (mePeer && mePeer.a2aStreak) || 0;
    const nukeReady = !!(mePeer && mePeer.nukeReady);
    const myBaseFrac = myTeam === 'BLUE' ? bFrac : rFrac;
    const emHint = myBaseFrac <= 0.05 ? ' · ☠ 린드부름 해금(5%↓)' : (myBaseFrac <= 0.20 ? ' · ✈ 긴급 폭격기 해금(20%↓)' : '');
    const navalHint = isNaval ? ' · [9] 대함미사일(AShM)' : '';
    const streakStr = nukeReady
      ? `☢ F-35C NUKE 해금 완료 (리스폰 시 탑승 · 사용 전 영구 유지)${emHint}${navalHint}`
      : `A2A 연킬: ${streak}/8 (F-35C NUKE)${emHint}${navalHint} · [TAB] 전황 · [M] 지도`;
    const subY = by + bh + 15;
    txt(ctx, streakStr, VW / 2, subY, nukeReady ? '#ffea55' : '#9ec4b8', 'center', 10.5);

    let nextTopY = subY + 8;
    // 진영 활주로 피격/4분 마비 카운트다운 알림 배너
    if (!isNaval && cq.runways) {
      const rwAlerts = [];
      for (const sideKey of ['BLUE', 'RED']) {
        const rw = cq.runways[sideKey];
        if (!rw || !rw.enabled) continue;
        if ((rw.disabledT || 0) > 0) {
          const mmR = String(Math.floor(rw.disabledT / 60)).padStart(2, '0');
          const ssR = String(Math.floor(rw.disabledT % 60)).padStart(2, '0');
          const boostTag = (rw.repairBoostMul || 1) > 1.1 ? ` [공병 복구 ×2.5${rw.repairPilot ? ' · ' + rw.repairPilot : ''}]` : '';
          rwAlerts.push({ text: `⚠ ${sideKey} 활주로 마비 ${mmR}:${ssR}${boostTag}`, col: sideKey === myTeam ? '#ff5566' : '#ffd24a' });
        } else if (rw.hp < rw.hpMax) {
          const hpPct = Math.round((rw.hp / Math.max(1, rw.hpMax)) * 100);
          rwAlerts.push({ text: `${sideKey} 활주로 내구도 ${hpPct}%`, col: sideKey === 'BLUE' ? '#70c0ff' : '#ff8896' });
        }
      }
      if (rwAlerts.length) {
        nextTopY += 14;
        const joined = rwAlerts.map((a) => a.text).join('   |   ');
        const colA = rwAlerts.some((a) => a.col === '#ff5566') ? '#ff5566' : rwAlerts[0].col;
        txt(ctx, joined, VW / 2, nextTopY, colA, 'center', 10.5);
        nextTopY += 8;
      }
    }

    W._hudTopY = Math.max(W._hudTopY || 72, nextTopY);

    // 매치 시작 직후 랜덤 배정 전장 브리핑 배너 (6.5초간 표시 후 페이드아웃)
    if ((W.mpMapRevealT || 0) > 0 && P.alive) {
      const alpha = Math.min(1, W.mpMapRevealT / 1.2);
      ctx.save();
      ctx.globalAlpha = alpha;
      const rw = Math.min(540, VW - 48), rh = 54;
      const rx = VW / 2 - rw / 2, ry = subY + 18;
      drawChamferBox(ctx, rx, ry, rw, rh, 'rgba(4, 14, 20, 0.90)', '#55d8ff', 7, 1.6);
      txt(ctx, `RANDOM BATTLEFIELD // ${cq.mapName || mapShort}`, VW / 2, ry + 21, '#55d8ff', 'center', 13);
      txt(ctx, cq.mapSubtitle || '', VW / 2, ry + 40, '#dcefe8', 'center', 10.5);
      ctx.restore();
    }

    // 본진 타격 개방 상태 (점령 유지형: 시간 만료 없이 적이 레이더 사이트/중앙 해역을 중립화할 때까지 유지)
    if (cq && typeof ASM_ROUTES_LIB !== 'undefined' && (W.mpTeam === 'BLUE' || W.mpTeam === 'RED')) {
      const foeTeamSw = W.mpTeam === 'BLUE' ? 'RED' : 'BLUE';
      const oursOpen = ASM_ROUTES_LIB.isAsmOpen(cq, W.mpTeam);
      const foeOpen = ASM_ROUTES_LIB.isAsmOpen(cq, foeTeamSw);
      if (oursOpen || foeOpen) {
        const zoneName = cq.isNaval ? '중앙 해역' : '레이더 사이트';
        const swCol = oursOpen ? '#7dff8a' : '#ff5c6c';
        const swW = 420, swH = 26;
        const swX = VW / 2 - swW / 2, swY = Math.max(subY + 12, VH * 0.165);
        drawChamferBox(ctx, swX, swY, swW, swH, oursOpen ? 'rgba(6, 26, 16, 0.86)' : 'rgba(34, 8, 12, 0.86)', swCol, 5, 1.5);
        txt(ctx, oursOpen
          ? `⚡ 적 본진 ASM 개방 · ${zoneName} 확보 유지 중 (중립화 전까지)`
          : `⚠ 적 ASM 개방 · ${zoneName} 탈환(중립화)으로 차단하라`, VW / 2, swY + 17, swCol, 'center', 11);
      }
    }

    // 폭파조 핵 장치 경보 (양 팀 공통): 설치 중 / 신관 카운트다운 — 지상군과 공격기가 반드시 지켜봐야 할 표적
    if (cq && P.alive && (cq.nukeDevices || cq.nukePlants)) {
      const devLines = [];
      for (const sk of ['BLUE', 'RED']) {
        const dv = cq.nukeDevices && cq.nukeDevices[sk];
        if (!dv || !dv.alive || !Array.isArray(dv.pos)) continue;
        const ours = dv.team === W.mpTeam;
        const dkm = Math.hypot(P.pos[0] - dv.pos[0], P.pos[2] - dv.pos[2]) / 1000;
        devLines.push({
          col: ours ? '#7dff8a' : '#ff5c6c',
          text: ours
            ? `☢ 아군 핵 장치 기폭까지 ${Math.ceil(dv.fuseLeftSec || 0)}초 · 장치 사수! (HP ${dv.hp}/${dv.hpMax})`
            : `☢ 적 핵 장치 기폭까지 ${Math.ceil(dv.fuseLeftSec || 0)}초 · ${dkm.toFixed(1)}km · 파괴하거나 해체하라!`,
        });
      }
      for (const pl of (cq.nukePlants || [])) {
        if (pl.kind !== 'PLANT') continue;
        const ours = pl.team === W.mpTeam;
        devLines.push({
          col: ours ? '#ffd24a' : '#ff8a3a',
          text: ours ? `☢ 아군 폭파조 핵 장치 설치 중 ${Math.round((pl.progress || 0) * 100)}% — 엄호!` : `☢ 적 폭파조 핵 장치 설치 중 ${Math.round((pl.progress || 0) * 100)}% — 격파!`,
        });
      }
      let ny = Math.max(subY + 78, VH * 0.27);
      for (const ln of devLines.slice(0, 3)) {
        drawChamferBox(ctx, VW / 2 - 260, ny, 520, 26, 'rgba(40, 10, 10, 0.88)', ln.col, 5, 1.6);
        txt(ctx, ln.text, VW / 2, ny + 17, ln.col, 'center', 11);
        ny += 30;
      }
    }

    // 리스폰 대기 중 아군 관전 HUD 배지 (DFM/ASM 우선 관전)
    if (W.isMultiplayer && !P.alive && W.mpSpectateTarget && W.mpSpectateTarget.alive) {
      const sp = W.mpSpectateTarget;
      const modeTag = (sp.asmActive || sp.mpAsmActive) ? ' · ⚡ ASM 침투 중' : (sp.dfmActive || sp.mpAiDfmActive) ? ' · 🎯 DFM 교전 중' : ' · 편대 비행 중';
      const sw = 420, sh = 30;
      drawChamferBox(ctx, VW / 2 - sw / 2, VH - 68, sw, sh, 'rgba(6, 18, 28, 0.88)', '#55d8ff', 5, 1.5);
      txt(ctx, `🎥 아군 관전: ${sp.callsign || 'ALLY'}${modeTag}`, VW / 2, VH - 49, '#8ee8ff', 'center', 11.5);
    }

    // 실제 EW 3모드(ESM / BARRAGE / SPOT) 상태 · 아군 간섭 · HOJ 역추적 경고 배너
    if (P.alive && W.playerHojThreat) {
      const pulse = Math.sin(W.t * 16) > 0;
      const hw = 450, hh = 30;
      const hx = VW / 2 - hw / 2, hy = Math.max(82, VH * 0.145);
      drawChamferBox(ctx, hx, hy, hw, hh, pulse ? 'rgba(64, 8, 14, 0.92)' : 'rgba(34, 8, 12, 0.86)', '#ff3844', 5, 1.8);
      txt(ctx, W.isMultiplayer
        ? '⚠ HOJ 역추적 미사일 접근! [J] ESM 전환으로 즉시 락 해제!'
        : '⚠ HOJ 역추적 미사일 접근! [J] ESM 전환 + 회피 기동!', VW / 2, hy + 19, '#ff8890', 'center', 11.5);
    } else if (P.alive && P.ac && P.ac.hasJammer && P.ac.iews && typeof getIewsReadyCount === 'function' && typeof IEWS_SPEC !== 'undefined') {
      // EA-36 IEWS: 가동 중(ECM + ESM 50km) / 대기(충전 수 · J키 또는 0번 가동)
      const on = typeof isIewsActive === 'function' && isIewsActive(P);
      const rdy = getIewsReadyCount(W, P);
      const jw = 430, jh = 24;
      const jx = VW / 2 - jw / 2, jy = Math.max(82, VH * 0.145);
      const col = on ? '#55d8ff' : rdy > 0 ? '#7dff8a' : '#8a9aa6';
      const label = on
        ? `📡 IEWS ACTIVE ${Math.ceil(P.ea36Sp.iews.t)}s · ECM+ESM ${(IEWS_SPEC.range / 1000).toFixed(0)}km (적 락온 저하 · 아군 레이더 +22%)`
        : `📡 IEWS STBY ${rdy}/${IEWS_SPEC.charges} · [J] 또는 0번 IEWS 좌클릭 가동 (${IEWS_SPEC.duration}s)`;
      drawChamferBox(ctx, jx, jy, jw, jh, 'rgba(8, 22, 24, 0.82)', col, 4, 1.2);
      txt(ctx, label, VW / 2, jy + 16, col, 'center', 10.5);
    } else if (P.alive && P.ac && P.ac.hasJammer) {
      const ewM = P.ewMode || 'ESM';
      const jw = 430, jh = 24;
      const jx = VW / 2 - jw / 2, jy = Math.max(82, VH * 0.145);
      const col = ewM === 'ESM' ? '#7dff8a' : (ewM === 'BARRAGE' ? '#ffd24a' : '#38e8ff');
      const label = ewM === 'ESM'
        ? '📡 EW: ESM (전자지원 · 아군 레이더 +22% · TWS 완화) · [J] 전환'
        : ewM === 'BARRAGE'
          ? '📡 EW: BARRAGE (전방위 16km RPVGO · 아군 간섭) · [J] 전환'
          : '📡 EW: SPOT (전방 ±16° 36km 집중 RPVGO · 번스루 1.6km) · [J] 전환';
      drawChamferBox(ctx, jx, jy, jw, jh, 'rgba(8, 22, 24, 0.82)', col, 4, 1.2);
      txt(ctx, label, VW / 2, jy + 16, col, 'center', 10.5);
      // SPOT 재밍 모드: 화면 중앙 ±16° 집중 재밍 구역 원형 표시
      if (ewM === 'SPOT') {
        const spotR = Math.tan(16 * D2R) * FOCAL;
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 232, 255, 0.42)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([7, 6]);
        ctx.beginPath(); ctx.arc(VW / 2, VH / 2, clamp(spotR, 48, Math.min(VW, VH) * 0.34), 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    } else if (P.alive && P._ewAllyInterfere > 0.05) {
      const iw = 330, ih = 22;
      drawChamferBox(ctx, VW / 2 - iw / 2, Math.max(82, VH * 0.145), iw, ih, 'rgba(36, 24, 8, 0.78)', '#fb923c', 4, 1.1);
      txt(ctx, `⚠ 아군 EW 재밍 간섭 중 (레이더 -${Math.round(P._ewAllyInterfere * 100)}%)`, VW / 2, Math.max(82, VH * 0.145) + 15, '#fdba74', 'center', 10);
    }

    // ACLS 자동착함(Shift+G) 안내 및 활성 상태 배너
    if (P.alive && !W.isMultiplayer && !P.onGround && typeof getAutoLandTarget === 'function') {
      const alTgt = getAutoLandTarget(W, P);
      if (alTgt) {
        const aw = 430, ah = 26;
        const ax = VW / 2 - aw / 2, ay = VH * 0.785;
        if (P.autoLand) {
          drawChamferBox(ctx, ax, ay, aw, ah, 'rgba(6, 26, 38, 0.90)', '#55d8ff', 5, 1.6);
          txt(ctx, `🤖 ACLS 자동착함 유도 중 (${alTgt.name} · ${(alTgt.dist / 1000).toFixed(1)}km) — [Shift+G] 해제`, VW / 2, ay + 17, '#8ee8ff', 'center', 11);
        } else {
          drawChamferBox(ctx, ax, ay, aw, ah, 'rgba(10, 22, 16, 0.80)', 'rgba(125,255,138,0.55)', 5, 1.2);
          txt(ctx, `[Shift+G] 자동착함(ACLS) 가동 · 수동 착함 시 +25~35 KP 보너스`, VW / 2, ay + 17, '#bfead0', 'center', 10.5);
        }
      }
    }

    // 능동 환경 전술 상태 배지 (구름 IR/광학 차폐 · 초저공/빌딩 멀티패스 방패)
    if (P.alive && ((P._cloudCover || 0) > 0.35 || P._multipathActive)) {
      let ey = Math.max(112, VH * 0.182);
      if ((P._cloudCover || 0) > 0.35) {
        const cw = 280, ch = 22;
        drawChamferBox(ctx, 18, ey, cw, ch, 'rgba(14, 28, 36, 0.80)', '#8de4ff', 4, 1.1);
        txt(ctx, `☁ CLOUD COVER (${Math.round(P._cloudCover * 100)}%) — IR·광학 차폐`, 18 + cw / 2, ey + 15, '#bcefff', 'center', 10);
        ey += 26;
      }
      if (P._multipathActive) {
        const mw = 330, mh = 22;
        const mTxt = P._multipathBuilding ? '🏙 BUILDING MULTIPATH — 레이더 미사일 빌딩 유도' : '🌊 MULTIPATH SHIELD (≤150m AGL) — 레이더 미사일 지면 유도';
        drawChamferBox(ctx, 18, ey, mw, mh, 'rgba(10, 30, 24, 0.82)', '#55f0b5', 4, 1.1);
        txt(ctx, mTxt, 18 + mw / 2, ey + 15, '#8ff7cf', 'center', 10);
      }
    }

    // ASM 고속 저공 침투 루트 진입 HUD 표시 (최소 속도 + 5단계 게이트 콤보 + EW 엄호 + 사일런트/침투기 모드)
    if (P.alive && W.mpAsmState && W.mpAsmState.active) {
      const asm = W.mpAsmState;
      const pct = Math.round(((asm.dmgMul || 1.15) - 1) * 100);
      const boostTag = (!asm.boostConsumed && asm.boostKt > 0) ? ` · 🚀 +${asm.boostKt}kt` : '';
      const ewTag = asm.ewCover ? ' · 📡 EW 엄호(-25%)' : '';
      const isSilent = !!asm.silent;
      const isReconExposed = !!asm.reconExposed;
      const isPenPre = !!asm.penetratorPreStrike;
      const prefix = isSilent
        ? '🕶 SILENT ASM (은밀 진입 · 미경보)'
        : isReconExposed
          ? '⚠ ASM EXPOSED (정찰 마킹 감지됨)'
          : isPenPre
            ? '🗡 PENETRATOR 본진 침투 (≤8km)'
            : '⚡ ASM 고속 침투';
      const boxBg = isSilent ? 'rgba(6, 26, 32, 0.90)' : isReconExposed ? 'rgba(42, 12, 12, 0.90)' : 'rgba(28, 18, 4, 0.88)';
      const boxBd = isSilent ? '#38e8ff' : isReconExposed ? '#ff5555' : '#f59e0b';
      const txtCol = isSilent ? '#8ff7ff' : isReconExposed ? '#ff9999' : '#ffd24a';
      const aw = 450 + (isSilent || isReconExposed ? 80 : 0) + (asm.ewCover ? 85 : 0) + (boostTag ? 75 : 0), ah = 32;
      const ax = VW / 2 - aw / 2, ay = Math.max(subY + 44, VH * 0.215);
      drawChamferBox(ctx, ax, ay, aw, ah, boxBg, boxBd, 5, 1.8);
      const slowTag = asm.slow ? ' · 저속기 ×1.2' : '';
      txt(ctx, `${prefix} · ${asm.routeName || 'ROUTE'} GATE ${asm.gatesPassed || 1}/${asm.gateCount || 1} · 화력 +${pct}%${slowTag}${boostTag}${ewTag}`, VW / 2, ay + 20, txtCol, 'center', 11.5);
      // High-speed ASM peripheral speedlines
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 200, 72, 0.28)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 14; i++) {
        const ang = (i / 14) * Math.PI * 2 + (W.t * 0.6);
        const r0 = Math.min(VW, VH) * (0.38 + 0.04 * Math.sin(W.t * 14 + i));
        const r1 = Math.max(VW, VH) * 0.72;
        ctx.beginPath();
        ctx.moveTo(VW / 2 + Math.cos(ang) * r0, VH / 2 + Math.sin(ang) * r0);
        ctx.lineTo(VW / 2 + Math.cos(ang) * r1, VH / 2 + Math.sin(ang) * r1);
        ctx.stroke();
      }
      ctx.restore();
    } else if (P.alive && !P.isSurface && W.mpAsmWindow && W.t < W.mpAsmWindow.endT && W.mpAsmState && W.mpAsmState.targetPos
      && Math.hypot(P.pos[0] - W.mpAsmState.targetPos[0], P.pos[2] - W.mpAsmState.targetPos[2]) <= W.mpAsmWindow.radiusM) {
      // 런 종료 후 투하 무장 가산 유지: 마지막 게이트 40초 이내 + 적 본진 12km 이내 (벗어나면 해제)
      const wn = W.mpAsmWindow;
      const dB = Math.hypot(P.pos[0] - W.mpAsmState.targetPos[0], P.pos[2] - W.mpAsmState.targetPos[2]) / 1000;
      const aw = 430, ah = 26;
      const ax = VW / 2 - aw / 2, ay = Math.max(subY + 44, VH * 0.215);
      drawChamferBox(ctx, ax, ay, aw, ah, 'rgba(26, 18, 4, 0.86)', '#f59e0b', 5, 1.4);
      txt(ctx, `⚡ ASM 가산 유지 ${Math.max(0, wn.endT - W.t).toFixed(0)}초 · 본진 ${dB.toFixed(1)}/${(wn.radiusM / 1000).toFixed(0)}km 이내 투하 인정 (게이트 ${wn.gates})`, VW / 2, ay + 17, '#ffd24a', 'center', 10.5);
    } else if (P.alive && W.mpAsmState && W.mpAsmState.lockedOut && W.mpAsmState.unlocked) {
      const aw = 370, ah = 28;
      const ax = VW / 2 - aw / 2, ay = Math.max(subY + 44, VH * 0.215);
      drawChamferBox(ctx, ax, ay, aw, ah, 'rgba(38, 10, 12, 0.86)', '#ff4d5a', 5, 1.4);
      txt(ctx, '🚫 DFM 피격으로 ASM 차단됨 — 이번 점령 회차 동안 ASM 사용 불가', VW / 2, ay + 18, '#ff9aa2', 'center', 11);
    } else if (P.alive && W.mpAsmState && W.mpAsmState.inCorridorBox && !W.mpAsmState.speedOk) {
      const asm = W.mpAsmState;
      const aw = 370, ah = 28;
      const ax = VW / 2 - aw / 2, ay = Math.max(subY + 44, VH * 0.215);
      drawChamferBox(ctx, ax, ay, aw, ah, 'rgba(32, 16, 4, 0.84)', '#fb923c', 5, 1.4);
      txt(ctx, `⚡ ASM 가속 필요 (${asm.curSpdKt}kt / 필요 ${asm.minSpdKt}kt 이상)`, VW / 2, ay + 18, '#fdba74', 'center', 11);
    } else if (P.alive && !P.isSurface && W.mpAsmState && W.mpAsmState.canAsmRole && W.mpAsmState.unlocked) {
      // ASM 개방 중 상태 안내: JTAC 지정 대기 / 소진(재보급 필요) / 플랜 소진 중 / 진입 대기
      const asm = W.mpAsmState;
      const aw = 460, ah = 26;
      const ax = VW / 2 - aw / 2, ay = Math.max(subY + 44, VH * 0.215);
      let line = '', col = '#ffd24a';
      if (!asm.hasPlan) { line = '📡 JTAC 지정 대기 — 아군 IFV/순양함이 루트를 지정해야 ASM 가능'; col = '#8ee8ff'; }
      else if (asm.spent) { line = '⛽ ASM 소진 — 재보급(활주로·FARP·기함 근접) 후 다시 돌파 가능'; col = '#fdba74'; }
      else if (asm.planState === 'DRAINING') { line = '⚠ JTAC 무력화 — 새 진입 차단 (돌파 중인 아군기만 유지)'; col = '#ff9aa2'; }
      else if (asm.gates && asm.gates[0] && asm.gates[0].pos && Math.hypot(P.pos[0] - asm.gates[0].pos[0], P.pos[2] - asm.gates[0].pos[2]) < 30000) {
        const dIp = Math.hypot(P.pos[0] - asm.gates[0].pos[0], P.pos[2] - asm.gates[0].pos[2]) / 1000;
        line = `⚡ ASM 준비 · IP${(asm.ipIdx || 0) + 1} 링까지 ${dIp.toFixed(1)}km → ${asm.routeName} (게이트 ${asm.gateCount} · 최대 ×${(asm.maxMul || 1).toFixed(2)})`;
        col = '#ffd24a';
      }
      if (line) {
        drawChamferBox(ctx, ax, ay, aw, ah, 'rgba(8, 18, 24, 0.80)', col, 5, 1.2);
        txt(ctx, line, VW / 2, ay + 17, col, 'center', 10.5);
      }
    }

    // 특수 행동 보너스 점수 팝업 (에이스 컴뱃 스타일)
    if (W.mpBonusPopups && W.mpBonusPopups.length) {
      let by = Math.max(118, VH * 0.195);
      for (const bp of W.mpBonusPopups) {
        const alpha = clamp(1 - Math.max(0, bp.t - (bp.dur - 0.55)) / 0.55, 0, 1);
        ctx.save();
        ctx.globalAlpha = alpha;
        const bw = 310, bh = 26;
        drawChamferBox(ctx, VW - bw - 18, by, bw, bh, 'rgba(10, 20, 16, 0.86)', bp.col || '#ffd24a', 4, 1.4);
        txt(ctx, `${bp.label}  +${bp.pts} PT`, VW - bw / 2 - 18, by + 17, bp.col || '#ffd24a', 'center', 11);
        ctx.restore();
        by += 32;
      }
    }

    // 통합 DFM 피격 경보 · 반격 조건 게이지 · 공격기 30초 DFM 면역 · 폭격기 긴급 이탈 부스트 (단일 비겹침 패널)
    if (P.alive && (W.mpDfmImmuneT > 0 || W.mpBomberBoostT > 0 || (W.mpDfmThreat && (W.mpDfmThreat.active || W.mpDfmThreat.exec || W.mpDfmThreat.counterCd > 0)))) {
      const gw = 460, gh = 38;
      const gx = VW / 2 - gw / 2;
      const gy = Math.max(VH * 0.77 + 38, VH * 0.835); // 상단 DFM 진입/추격 배너(0.77, h=30) 아래 최소 8px 여백 보장
      if (W.mpDfmImmuneT > 0) {
        drawChamferBox(ctx, gx, gy, gw, 28, 'rgba(8, 34, 20, 0.88)', '#7dff8a', 5, 1.6);
        txt(ctx, `🛡 DFM 면역 활성 (${W.mpDfmImmuneT.toFixed(1)}s) — 적기 DFM 진입 불가`, VW / 2, gy + 18, '#7dff8a', 'center', 11);
      } else if (W.mpBomberBoostT > 0) {
        drawChamferBox(ctx, gx, gy, gw, 28, 'rgba(38, 24, 6, 0.90)', '#ffd24a', 5, 1.6);
        txt(ctx, `🚀 폭격기 긴급 이탈 부스트 (${W.mpBomberBoostT.toFixed(1)}s) — 고속 이탈!`, VW / 2, gy + 18, '#ffd24a', 'center', 11);
      } else if (W.mpDfmThreat) {
        const th = W.mpDfmThreat;
        const pulse = 0.65 + 0.35 * Math.sin(W.t * 16);
        const pct = th.exec
          ? clamp(1 - (th.exec.t / Math.max(0.1, th.exec.dur)), 0, 1)
          : th.counterCd > 0
            ? clamp(1 - th.counterCd / 8.0, 0, 1)
            : clamp((th.threatT || 0) / 0.85, 0, 1);
        const col = th.exec ? '#7dff8a' : (th.counterReady ? `rgba(255, 224, 64, ${pulse.toFixed(2)})` : (th.counterCd > 0 ? '#7d9b94' : '#ff4455'));
        const bg = th.exec ? 'rgba(8, 34, 18, 0.90)' : (th.counterCd > 0 ? 'rgba(14, 18, 20, 0.84)' : 'rgba(42, 6, 10, 0.88)');
        drawChamferBox(ctx, gx, gy, gw, gh, bg, col, 5, 1.8);
        ctx.fillStyle = 'rgba(255,255,255,0.12)';
        ctx.fillRect(gx + 12, gy + 26, gw - 24, 6);
        ctx.fillStyle = th.exec ? '#7dff8a' : (th.counterReady ? '#ffea55' : (th.counterCd > 0 ? '#7d9b94' : '#ff5566'));
        ctx.fillRect(gx + 12, gy + 26, Math.round((gw - 24) * pct), 6);
        const statusTxt = th.exec
          ? `⚡ 카운터 실행 중 [${th.exec.maneuver.name}] — 오버슈트 유도 & 역공!`
          : th.counterReady
            ? `⚡ 카운터 가능 [${th.maneuverName}] · [Space+B / Shift+Space]!`
            : th.counterCd > 0
              ? `반격 재충전 중 (${th.counterCd.toFixed(1)}s)`
              : `⚠ 적기 DFM 추격 (${Math.round(th.dist || 0)}m) · 게이지 ${Math.round(pct * 100)}% (≤1250m 시 카운터)`;
        txt(ctx, statusTxt, VW / 2, gy + 17, th.exec ? '#7dff8a' : (th.counterReady ? '#ffea55' : (th.counterCd > 0 ? '#9fc4b8' : '#ff6b78')), 'center', 10.8);
      }
    }

    // Hard-DFM 진입 가능 안내 ([Space+B / Shift+Space] 수동 진입)
    if (P.alive && W.mpDfmState && W.mpDfmState.ready && W.mpDfmState.readyTgt && W.mpDfmState.readyTgt.alive) {
      const rt = W.mpDfmState.readyTgt;
      const rw = 370, rh = 28;
      const rx = VW / 2 - rw / 2, ry = VH * 0.77;
      drawChamferBox(ctx, rx, ry, rw, rh, 'rgba(4, 22, 32, 0.84)', '#38e8ff', 5, 1.6);
      txt(ctx, `🎯 DFM 진입 가능 (${Math.round(W.mpDfmState.dist || 0)}m) · [Space+B / Shift+Space]`, VW / 2, ry + 18, '#7ae4ff', 'center', 11);
      const sp = proj(rt.pos);
      if (sp) {
        ctx.save();
        ctx.strokeStyle = 'rgba(56, 232, 255, 0.9)';
        ctx.lineWidth = 2.0;
        const r = 26;
        ctx.beginPath();
        ctx.arc(sp[0], sp[1], r, 0, Math.PI * 2);
        ctx.stroke();
        txt(ctx, 'DFM READY [Space+B]', sp[0], sp[1] - r - 7, '#7ae4ff', 'center', 9.5);
        ctx.restore();
      }
    }

    // Hard-DFM 근접 추격 어시스트 HUD (어설트 서클 수축 + RED LOCK 화력 보너스 + 스피드라인)
    if (P.alive && W.mpDfmState && W.mpDfmState.active && W.mpDfmState.tgt && W.mpDfmState.tgt.alive) {
      const dfm = W.mpDfmState;
      const tgt = dfm.tgt;
      const prog = dfm.circleProg || 0;
      const isRed = !!dfm.redLock;
      const dfmCol = isRed ? '#ff3844' : (prog >= 0.45 ? '#fb923c' : '#38e8ff');
      const dw = isRed ? 410 : 350, dh = 30;
      const dxBox = VW / 2 - dw / 2, dyBox = VH * 0.77;
      drawChamferBox(ctx, dxBox, dyBox, dw, dh, isRed ? 'rgba(38, 6, 10, 0.88)' : 'rgba(4, 20, 28, 0.84)', dfmCol, 5, 1.8);
      const dfmTxt = isRed
        ? `🔥 DFM RED LOCK (${Math.round(dfm.dist || 0)}m) · 기총 +35% · IIR x1.85`
        : `DFM 추격 락 (${Math.round(dfm.dist || 0)}m) · 서클 ${Math.round(prog * 100)}% · IIR x1.85`;
      txt(ctx, dfmTxt, VW / 2, dyBox + 19, dfmCol, 'center', 11.2);
      const sp = proj(tgt.pos);
      if (sp) {
        ctx.save();
        // Contracting Assault Circle
        const outerR = 54 - prog * 30;
        ctx.strokeStyle = dfmCol;
        ctx.lineWidth = isRed ? 2.8 : 2.0;
        ctx.beginPath();
        ctx.arc(sp[0], sp[1], outerR, 0, Math.PI * 2);
        ctx.stroke();
        // Inner diamond lock
        const r = 18;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sp[0], sp[1] - r);
        ctx.lineTo(sp[0] + r, sp[1]);
        ctx.lineTo(sp[0], sp[1] + r);
        ctx.lineTo(sp[0] - r, sp[1]);
        ctx.closePath();
        ctx.stroke();
        txt(ctx, isRed ? 'DFM RED LOCK' : 'DFM ASSAULT', sp[0], sp[1] - outerR - 8, dfmCol, 'center', 10);
        ctx.restore();
      }
      if (isRed) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 56, 68, 0.22)';
        ctx.lineWidth = 1.5;
        for (let i = 0; i < 12; i++) {
          const ang = (i / 12) * Math.PI * 2 + (W.t * 0.9);
          const r0 = Math.min(VW, VH) * 0.40;
          const r1 = Math.max(VW, VH) * 0.72;
          ctx.beginPath();
          ctx.moveTo(VW / 2 + Math.cos(ang) * r0, VH / 2 + Math.sin(ang) * r0);
          ctx.lineTo(VW / 2 + Math.cos(ang) * r1, VH / 2 + Math.sin(ang) * r1);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 추격자가 반격당해 오버슈트됐을 때 경보
    if (P.alive && W.mpDfmCountered && W.mpDfmCountered.t > 0) {
      const ct = W.mpDfmCountered;
      const cw = 430, ch = 32;
      const cx = VW / 2 - cw / 2, cy = VH * 0.72;
      drawChamferBox(ctx, cx, cy, cw, ch, 'rgba(48, 6, 10, 0.90)', '#ff3844', 5, 2.2);
      txt(ctx, `⚠ ${ct.callsign} 카운터 [${ct.maneuverName}]! 오버슈트 — 후방 주의!`, VW / 2, cy + 20, '#ff6b78', 'center', 11.5);
    }

    // 전장 전체 경보 클로즈업 오버레이 (위험 상황에서는 카메라 뺏기 대신 상단 전술 알림 배너로만 표시)
    if (W.mpFocusCam && W.mpFocusCam.t > 0) {
      const fc = W.mpFocusCam;
      const bannerCol = fc.col || (fc.isHostile ? '#ff3844' : '#38b6ff');
      const alertOnly = !!(fc.alertOnly || (typeof isPlayerInCameraDangerState === 'function' && isPlayerInCameraDangerState(W)));
      if (alertOnly) {
        const aw = 520, ah = 42;
        const ax = VW / 2 - aw / 2, ay = Math.max(114, VH * 0.19);
        drawChamferBox(ctx, ax, ay, aw, ah, 'rgba(8, 12, 18, 0.88)', bannerCol, 5, 1.8);
        txt(ctx, `[${fc.label || (fc.isHostile ? 'TGT' : 'DEFEND')}] ${fc.callsign} (${fc.aircraft || 'AIRCRAFT'}) — ${fc.isHostile ? '우선 표적 경보!' : '아군 주요 기체 호위!'}`, VW / 2, ay + 17, bannerCol, 'center', 12);
        txt(ctx, `${fc.text || ''} (위험 상황 감지 · 시점 유지)`, VW / 2, ay + 34, '#d8e8f0', 'center', 10.5);
      } else {
        const barH = Math.round(VH * 0.085);
        ctx.save();
        ctx.fillStyle = 'rgba(0, 0, 0, 0.78)';
        ctx.fillRect(0, 0, VW, barH);
        ctx.fillRect(0, VH - barH, VW, barH);
        txt(ctx, fc.isHostile ? '⚠ PRIORITY HOSTILE ALERT // INTERCEPT' : '🛡 ALLIED PRIORITY ASSET // ESCORT & DEFEND', VW / 2, Math.round(barH * 0.62), bannerCol, 'center', 13);
        txt(ctx, `${fc.callsign} [${fc.aircraft || 'AIRCRAFT'}] — ${fc.text || ''}`, VW / 2, VH - Math.round(barH * 0.38), '#eef8f4', 'center', 12);
        const sp = fc.livePos ? proj(fc.livePos) : [VW / 2, VH / 2];
        if (sp) {
          const bx = sp[0], by = sp[1];
          const half = 44;
          const corner = 13;
          ctx.strokeStyle = bannerCol;
          ctx.lineWidth = 3.0;
          ctx.beginPath();
          ctx.moveTo(bx - half, by - half + corner); ctx.lineTo(bx - half, by - half); ctx.lineTo(bx - half + corner, by - half);
          ctx.moveTo(bx + half - corner, by - half); ctx.lineTo(bx + half, by - half); ctx.lineTo(bx + half, by - half + corner);
          ctx.moveTo(bx + half, by + half - corner); ctx.lineTo(bx + half, by + half); ctx.lineTo(bx + half - corner, by + half);
          ctx.moveTo(bx - half + corner, by + half); ctx.lineTo(bx - half, by + half); ctx.lineTo(bx - half, by + half - corner);
          ctx.stroke();
          const tagW = fc.isHostile ? 58 : 82, tagH = 20;
          ctx.fillStyle = bannerCol;
          ctx.fillRect(bx - tagW / 2, by - half - tagH - 6, tagW, tagH);
          txt(ctx, fc.label || (fc.isHostile ? 'TGT' : 'DEFEND'), bx, by - half - 11, '#04080a', 'center', 12.5);
          txt(ctx, `${fc.callsign} · ${fc.aircraft}`, bx, by + half + 18, bannerCol, 'center', 11);
        }
        ctx.restore();
      }
    }

    // 육상 전장: 레이더 사이트 내부 체류 시 중앙 하단 점령 진행 게이지
    if (!isNaval && P.alive && rs && rs.pos) {
      const dx = P.pos[0] - rs.pos[0], dz = P.pos[2] - rs.pos[2];
      const inRad = dx * dx + dz * dz <= (rs.radius || 4500) * (rs.radius || 4500) && P.pos[1] >= (rs.minAlt || 150) && P.pos[1] <= (rs.maxAlt || 8500);
      if (inRad) {
        const pct = Math.abs(Math.round(rs.progress || 0));
        const gx = VW / 2 - 170, gy = VH * 0.72;
        const gCol = rs.contested ? '#ffea55' : ((rs.progress || 0) >= 0 ? '#4da6ff' : '#ff5c6c');
        drawChamferBox(ctx, gx, gy, 340, 36, 'rgba(5, 18, 24, 0.88)', gCol, 6, 1.6);
        ctx.fillStyle = gCol;
        ctx.globalAlpha = 0.28;
        ctx.fillRect(gx + 3, gy + 3, Math.round((334 * pct) / 100), 30);
        ctx.globalAlpha = 1;
        const speedMul = (1 + ((4 - aliveDefs) / 4) * 0.85).toFixed(2);
        const stTxt = rs.contested
          ? `레이더 사이트 공역 경합 중 · 방공 ${aliveDefs}/4`
          : `중앙 레이더 사이트 점령 ${pct}% (방공 ${aliveDefs}/4 · 속도 x${speedMul})`;
        txt(ctx, stTxt, VW / 2, gy + 22, '#eefaff', 'center', 11);
      }
    }
  } else {
    const bx = VW / 2 - 220, by = 44, bw = 440, bh = mode === 'DOMINATION' ? 54 : 38;
    drawChamferBox(ctx, bx, by, bw, bh, 'rgba(5, 16, 20, 0.86)', 'rgba(85, 216, 255, 0.55)', 6, 1.5);

    if (mode === 'FFA') {
      const myScore = Math.round(W.mpScore || 0);
      const goalScore = ((W.mpRules && W.mpRules.targetKills) || 10) * 100;
      txt(ctx, `FFA / 1v1 · ${mm}:${ss}`, VW / 2, by + 15, '#ffea55', 'center', 11.5);
      txt(ctx, `내 점수: ${myScore} / ${goalScore} PT  (K:${W.mpKills || 0} D:${W.mpDeaths || 0})  [TAB] 스코어보드`, VW / 2, by + 31, '#cfe8de', 'center', 10.5);
    } else {
      const isTicket = mode === 'TDM_TICKET' || mode === 'DOMINATION';
      const bVal = isTicket ? Math.ceil((m.tickets && m.tickets.BLUE) || 0) : ((m.scores && m.scores.BLUE) || 0);
      const rVal = isTicket ? Math.ceil((m.tickets && m.tickets.RED) || 0) : ((m.scores && m.scores.RED) || 0);
      const unit = isTicket ? 'TKT' : 'KILL';
      const bleedB = m.bleedTeam === 'BLUE' ? ' ▼' : '';
      const bleedR = m.bleedTeam === 'RED' ? ' ▼' : '';
      txt(ctx, `BLUE ${bVal} ${unit}${bleedB}`, bx + 16, by + 16, '#4da6ff', 'left', 12.5);
      txt(ctx, `${mode === 'DOMINATION' ? 'DOMINATION' : mode === 'TDM_TICKET' ? 'TICKET TDM' : 'TDM'}  ${mm}:${ss}`, VW / 2, by + 16, '#dff6ff', 'center', 11.5);
      txt(ctx, `${bleedR}${rVal} ${unit} RED`, bx + bw - 16, by + 16, '#ff5c6c', 'right', 12.5);

      if (mode === 'DOMINATION' && Array.isArray(m.zones)) {
        m.zones.forEach((z, idx) => {
          const zx = VW / 2 + (idx - 1) * 74;
          const zy = by + 38;
          const zCol = z.contested ? '#ffea55' : z.owner === 'BLUE' ? '#4da6ff' : z.owner === 'RED' ? '#ff4a5a' : '#b8d0c8';
          ctx.strokeStyle = zCol; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(zx, zy, 11, 0, Math.PI * 2); ctx.stroke();
          const progFrac = Math.min(1, Math.abs(z.progress || 0) / 100);
          if (progFrac > 0.02) {
            ctx.fillStyle = (z.progress || 0) >= 0 ? 'rgba(77,166,255,0.35)' : 'rgba(255,74,90,0.35)';
            ctx.beginPath(); ctx.moveTo(zx, zy); ctx.arc(zx, zy, 10, -Math.PI / 2, -Math.PI / 2 + progFrac * Math.PI * 2); ctx.closePath(); ctx.fill();
          }
          txt(ctx, z.id, zx, zy + 4, zCol, 'center', 11);
        });
      } else {
        txt(ctx, `소속: ${W.mpTeam || 'BLUE'} · [TAB] 스코어보드 · [ESC] 나가기`, VW / 2, by + 32, '#8eb8aa', 'center', 10);
      }
    }
    W._hudTopY = Math.max(W._hudTopY || 72, by + bh + 8);

    // 점령 구역 내부 체류 시 중앙 하단 점령 게이지 표시
    if (mode === 'DOMINATION' && P.alive && Array.isArray(m.zones)) {
      const inZone = m.zones.find((z) => {
        const dx = P.pos[0] - z.pos[0], dz = P.pos[2] - z.pos[2];
        return dx * dx + dz * dz <= z.radius * z.radius && P.pos[1] >= z.minAlt && P.pos[1] <= z.maxAlt;
      });
      if (inZone) {
        const pct = Math.abs(Math.round(inZone.progress || 0));
        const zCol = inZone.contested ? '#ffea55' : (inZone.progress >= 0 ? '#4da6ff' : '#ff4a5a');
        const gx = VW / 2 - 150, gy = VH * 0.72;
        drawChamferBox(ctx, gx, gy, 300, 34, 'rgba(5, 18, 24, 0.86)', zCol, 6, 1.6);
        ctx.fillStyle = zCol;
        ctx.globalAlpha = 0.28;
        ctx.fillRect(gx + 3, gy + 3, (294 * pct) / 100, 28);
        ctx.globalAlpha = 1;
        const stTxt = inZone.contested ? `경합 중 (${inZone.label})` : `거점 ${inZone.id} (${inZone.label}) 점령 ${pct}% · +10 PT/s`;
        txt(ctx, stTxt, VW / 2, gy + 21, '#eef9ff', 'center', 11.5);
      }
    }
  }

  // 우상단 킬 피드
  const feed = (W.mpKillFeed || []).filter((it) => W.t - it.t < 8.5);
  feed.forEach((it, idx) => {
    txt(ctx, it.text, VW - 22, 92 + idx * 18, '#e0f5ec', 'right', 11);
  });

  // 격추 후 리스폰 카운트다운 / 관전 안내 (공방전 리스폰 기체 선택 모달이 열려 있으면 중복 박스 생략)
  const respawnDomOpen = typeof window !== 'undefined' && window.MP_NET && typeof window.MP_NET.isRespawnOverlayOpen === 'function' && window.MP_NET.isRespawnOverlayOpen();
  if (!P.alive && W.over !== 'MP_OVER' && !respawnDomOpen) {
    const rw = 360, rh = 62;
    drawChamferBox(ctx, VW / 2 - rw / 2, VH / 2 - rh / 2, rw, rh, 'rgba(28, 8, 12, 0.90)', '#ff4a5a', 7, 1.8);
    if (W.mpCanRespawn && (W.mpRespawnT || 0) >= 0) {
      txt(ctx, `격추됨 — ${(W.mpRespawnT || 0).toFixed(1)}초 후 자동 리스폰`, VW / 2, VH / 2 - 6, '#ff9aa4', 'center', 14);
      txt(ctx, mode === 'TDM_TICKET' || mode === 'DOMINATION' ? '리스폰 시 팀 티켓 1장이 소모됩니다' : '전장에 복귀 준비 중...', VW / 2, VH / 2 + 16, '#cfe8de', 'center', 11);
    } else {
      txt(ctx, '잔여 티켓 소진 — 관전 모드', VW / 2, VH / 2 - 4, '#ff6a78', 'center', 14);
      txt(ctx, '아군 생존기의 교전 종료를 대기 중입니다 ([TAB] 스코어보드)', VW / 2, VH / 2 + 16, '#cfe8de', 'center', 11);
    }
  }

  // TAB 실시간 스코어보드 (공방전 / 10v10 대규모 교전은 좌 BLUE / 우 RED 2열 컴팩트 보드)
  if (W.mpScoreboardOpen && Array.isArray(W.mpPeerList)) {
    const peers = W.mpPeerList.slice().sort((a, b) => (b.score || 0) - (a.score || 0) || (b.kills || 0) - (a.kills || 0));
    if (mode === 'CAPITAL_CONQUEST' || peers.length > 10) {
      const blues = peers.filter((p) => p.team === 'BLUE');
      const reds = peers.filter((p) => p.team !== 'BLUE');
      const rows = Math.max(1, Math.min(10, Math.max(blues.length, reds.length)));
      const sw = Math.min(900, VW - 36);
      const colW = Math.floor((sw - 28) / 2);
      const sh = 76 + rows * 21;
      const sx = VW / 2 - sw / 2, sy = Math.max(96, VH / 2 - sh / 2);
      drawChamferBox(ctx, sx, sy, sw, sh, 'rgba(4, 14, 18, 0.94)', '#55d8ff', 8, 1.8);
      txt(ctx, `CAPITAL CONQUEST SCOREBOARD (10v10) · ROOM ${W.mpRoomId || ''}`, VW / 2, sy + 21, '#55d8ff', 'center', 12.5);

      const drawTeamCol = (list, cx, title, titleCol) => {
        txt(ctx, `${title} (${list.length})`, cx + 6, sy + 42, titleCol, 'left', 11);
        txt(ctx, 'JET', cx + Math.floor(colW * 0.39), sy + 42, '#8cb8aa', 'center', 9.5);
        txt(ctx, 'K/D', cx + Math.floor(colW * 0.56), sy + 42, '#8cb8aa', 'center', 9.5);
        txt(ctx, 'BASE', cx + Math.floor(colW * 0.72), sy + 42, '#8cb8aa', 'center', 9.5);
        txt(ctx, 'SCR', cx + Math.floor(colW * 0.85), sy + 42, '#8cb8aa', 'center', 9.5);
        txt(ctx, 'MS', cx + colW - 8, sy + 42, '#8cb8aa', 'right', 9.5);
        list.slice(0, 10).forEach((p, idx) => {
          const py = sy + 63 + idx * 21;
          const isMe = p.id === W.mpPeerId;
          const nukeMark = p.nukeReady ? '☢ ' : '';
          txt(ctx, `${p.alive ? '●' : '✕'} ${nukeMark}${String(p.callsign || '').slice(0, 11)}`, cx + 6, py, isMe ? '#7dff8a' : '#e6fff4', 'left', 10.5);
          txt(ctx, String(p.aircraft || '').toUpperCase().slice(0, 9), cx + Math.floor(colW * 0.39), py, '#b8e4f5', 'center', 10);
          txt(ctx, `${p.kills || 0}/${p.deaths || 0}`, cx + Math.floor(colW * 0.56), py, '#e6fff4', 'center', 10);
          txt(ctx, `${Math.round(p.baseDmg || 0)}`, cx + Math.floor(colW * 0.72), py, '#ffd24a', 'center', 10);
          txt(ctx, `${p.score || 0}`, cx + Math.floor(colW * 0.85), py, '#7dff8a', 'center', 10);
          txt(ctx, `${p.pingMs || 0}`, cx + colW - 8, py, (p.pingMs || 0) < 80 ? '#7dff8a' : '#ffd24a', 'right', 9.5);
        });
      };

      drawTeamCol(blues, sx + 10, 'BLUE SQUADRON', '#4da6ff');
      ctx.strokeStyle = 'rgba(85, 216, 255, 0.25)';
      ctx.beginPath(); ctx.moveTo(VW / 2, sy + 32); ctx.lineTo(VW / 2, sy + sh - 10); ctx.stroke();
      drawTeamCol(reds, VW / 2 + 4, 'RED SQUADRON', '#ff5c6c');
    } else {
      const sw = 620, sh = 74 + peers.length * 24;
      const sx = VW / 2 - sw / 2, sy = VH / 2 - sh / 2;
      drawChamferBox(ctx, sx, sy, sw, sh, 'rgba(4, 14, 18, 0.93)', '#55d8ff', 8, 1.8);
      txt(ctx, `SCOREBOARD // ${mode} · ROOM ${W.mpRoomId || ''}`, VW / 2, sy + 22, '#55d8ff', 'center', 13);
      txt(ctx, 'CALLSIGN', sx + 18, sy + 44, '#8cb8aa', 'left', 10.5);
      txt(ctx, 'TEAM', sx + 175, sy + 44, '#8cb8aa', 'center', 10.5);
      txt(ctx, 'AIRCRAFT', sx + 265, sy + 44, '#8cb8aa', 'center', 10.5);
      txt(ctx, 'K / D', sx + 370, sy + 44, '#8cb8aa', 'center', 10.5);
      txt(ctx, 'CAP PT', sx + 445, sy + 44, '#8cb8aa', 'center', 10.5);
      txt(ctx, 'SCORE', sx + 520, sy + 44, '#8cb8aa', 'center', 10.5);
      txt(ctx, 'PING', sx + 585, sy + 44, '#8cb8aa', 'center', 10.5);
      peers.forEach((p, idx) => {
        const py = sy + 66 + idx * 24;
        const col = p.team === 'BLUE' ? '#4da6ff' : p.team === 'RED' ? '#ff5c6c' : '#ffea55';
        txt(ctx, `${p.alive ? '●' : '✕'} ${p.callsign}`, sx + 18, py, p.id === W.mpPeerId ? '#7dff8a' : '#e6fff4', 'left', 11.5);
        txt(ctx, p.team, sx + 175, py, col, 'center', 11);
        txt(ctx, String(p.aircraft || '').toUpperCase(), sx + 265, py, '#b8e4f5', 'center', 11);
        txt(ctx, `${p.kills || 0} / ${p.deaths || 0}`, sx + 370, py, '#e6fff4', 'center', 11);
        txt(ctx, `${p.capPts || 0}`, sx + 445, py, '#55d8ff', 'center', 11);
        txt(ctx, `${p.score || 0}`, sx + 520, py, '#7dff8a', 'center', 11.5);
        txt(ctx, `${p.pingMs || 0}ms`, sx + 585, py, (p.pingMs || 0) < 80 ? '#7dff8a' : '#ffd24a', 'center', 10.5);
      });
    }
  }
  ctx.restore();
}

// 표적 추적 시점 표시: 시선이 기수에서 벗어나 있으므로 거리와 기수 이탈각을 함께 보여 준다
function drawPadlockHud(ctx, W, P) {
  const t = W.padlockTgt;
  if (!t || !t.alive) return;
  const off = Math.round(V.angle(P.f, V.sub(t.pos, P.pos)) * R2D);
  const q = proj(t.pos);
  if (q) {
    ctx.strokeStyle = 'rgba(255,210,74,0.9)'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(q[0], q[1], 13, 0, Math.PI * 2); ctx.stroke();
  }
  txt(ctx, `PADLOCK ${(V.dist(P.pos, t.pos) / 1000).toFixed(1)}km · 기수 ${off}°`, VW / 2, 62, '#ffd24a', 'center', 12);
}
function drawHud(ctx, W, view) {
  const P = W.player, spd = V.len(P.vel);
  const hudCompact = !!(typeof window !== 'undefined' && window.USER_SETTINGS && window.USER_SETTINGS.hudCompact);
  resetHudLabelDeconflict();
  ctx.save();
  drawPitchLadder(ctx, P);
  drawRadarCone(ctx, P);
  if (typeof drawPassiveGeoHud === 'function') drawPassiveGeoHud(ctx, W);
  if (typeof drawVisualSig === 'function') drawVisualSig(ctx, W);
  drawPadlockHud(ctx, W, P);
  if (typeof drawLaserWarningHud === 'function') drawLaserWarningHud(ctx, W);
  drawSeeker(ctx, W);
  drawAgmReticle(ctx, W);
  drawHpmAttachHud(ctx, W, P);
  drawKh59Hint(ctx, W);
  drawAoaLimiterEvadeHud(ctx, W, P);
  drawOpticalCamoHud(ctx, W, P);

  // FPM(비행경로벡터) & 기수 보어사이트 십자(W자형 건 크로스)
  const fp = spd > 5 ? dirScr(P.vel) : null;
  if (fp) {
    ctx.strokeStyle = HG; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(fp[0], fp[1], 8, 0, 7);
    ctx.moveTo(fp[0] - 18, fp[1]); ctx.lineTo(fp[0] - 8, fp[1]);
    ctx.moveTo(fp[0] + 8, fp[1]); ctx.lineTo(fp[0] + 18, fp[1]);
    ctx.moveTo(fp[0], fp[1] - 8); ctx.lineTo(fp[0], fp[1] - 15);
    ctx.stroke();
  }
  const bs = dirScr(P.f);
  if (bs) {
    ctx.strokeStyle = 'rgba(125, 255, 138, 0.9)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(bs[0] - 10, bs[1]); ctx.lineTo(bs[0] - 3, bs[1]);
    ctx.moveTo(bs[0] + 3, bs[1]); ctx.lineTo(bs[0] + 10, bs[1]);
    ctx.moveTo(bs[0], bs[1] - 10); ctx.lineTo(bs[0], bs[1] - 3);
    ctx.moveTo(bs[0], bs[1] + 3); ctx.lineTo(bs[0], bs[1] + 10);
    ctx.stroke();
  }

  // 표적 박스 (에이스 컴뱃 스타일 코너 브래킷 + 타겟 정보 태그 + TWS 다표적 살보 [T1]..[T4])
  const R = P.radar, shown = Object.values(R.tracks).filter((t) => t.e.alive && t.age < 8 && (R.mode !== 'STT' || maxStt(P) > 1 || (P.ac.sttPeriphery || 0) > 0 || R.tgt === t.e.id));
  const twsSalvoList = (P.twsSalvo && typeof getTwsSalvoTargets === 'function') ? getTwsSalvoTargets(W, P) : [];
  const twsRank = new Map();
  twsSalvoList.forEach((ent, idx) => { if (ent && ent.id != null) twsRank.set(ent.id, idx + 1); });
  const GRN = '#3f3';
  for (const tr of shown) {
    const est = V.madd(tr.pos, tr.vel, tr.age);
    const s = proj(est); if (!s) continue;
    if (!isTargetVisibleFromPos(P.pos, est, 4)) continue;
    const sel = R.tgt === tr.e.id, stt = isStt(P, tr.e.id), stale = tr.age > 2.5, tIdx = twsRank.get(tr.e.id) || 0;
    const sz = (sel || stt || tIdx > 0) ? 17 : 10, d = V.dist(est, P.pos);
    const col = stt ? GRN : tIdx > 0 ? '#55ffff' : sel ? '#ffea55' : 'rgba(125,255,138,0.68)';
    ctx.strokeStyle = col; ctx.lineWidth = stt ? 2.5 : (sel || tIdx > 0) ? 2 : 1.2;
    ctx.setLineDash(stale || (sel && !stt && !tIdx) ? [4, 3] : []);
    ctx.strokeRect(s[0] - sz, s[1] - sz, sz * 2, sz * 2);
    ctx.setLineDash([]);
    if (tIdx > 0) {
      txt(ctx, `[T${tIdx}]`, s[0], s[1] - sz - 6, '#55ffff', 'center', 12);
    }
    if (stt) {
      // STT 락온 시 외곽 마름모 링 중첩 표시
      ctx.beginPath();
      ctx.moveTo(s[0], s[1] - sz - 5); ctx.lineTo(s[0] + sz + 5, s[1]);
      ctx.lineTo(s[0], s[1] + sz + 5); ctx.lineTo(s[0] - sz - 5, s[1]);
      ctx.closePath(); ctx.stroke();
    }

    let mi = 0;
    for (const m of W.missiles) if (m.owner === P && m.alive && m.orig === tr.e && !m.pit) {
      ctx.fillStyle = m.lost ? 'rgba(150,150,150,0.8)' : m.reacq ? '#fa0' : '#fff';
      ctx.fillRect(s[0] - sz - 10 - mi * 8, s[1] - 6, 5, 12); mi++;
    }
    const lrfD = typeof lrfRanging === 'function' && lrfRanging(P, tr.e);
    const noRng = (R.sensor === 'IRST' || tr.noRange) && !lrfD;
    const approxKm = `~${Math.max(1, Math.round(d / 1000))}km`;
    const distLabel = lrfD
      ? `LRF ${(d / 1000).toFixed(1)}km${lwrEquipped(tr.e) ? ' · LWR' : ''}`
      : noRng
      ? (P.ac.eotsRange ? `EOTS ${approxKm}${stale ? ' ?' : ''}` : `IRST --- km${stale ? ' ?' : ''}`)
      : `${(d / 1000).toFixed(1)}km${stale ? ' ?' : ''}`;
    const showDistTag = (sel || stt || tIdx > 0) || (tr.tws && (!hudCompact || d < 8000));
    const lines = showDistTag ? [distLabel] : [], x = s[0] + sz + 7;
    if (sel || stt) {
      const rv = V.sub(tr.vel, P.vel), rr = rangeRate(P.pos, P.vel, est, tr.vel);
      const tName = (typeof getNctrDisplayLabel === 'function')
        ? getNctrDisplayLabel(P, tr.e, d)
        : (tr.e.callsign || (tr.e.kind === 'bomber' ? (tr.e.shortName || tr.e.name || 'BOMBER') : (ENEMY_TYPES[tr.e.code] ? ENEMY_TYPES[tr.e.code].name : 'FIGHTER')));
      lines.push(noRng ? `${tName} [IR]` : `${tName}  Vc ${(-rr * 1.944).toFixed(0)}kt`);
      if (stt) {
        const hpRatio = clamp(tr.e.hp / (tr.e.hpMax || 100), 0, 1);
        ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(s[0] - sz, s[1] - sz - 9, sz * 2, 4);
        ctx.fillStyle = hpRatio < 0.35 ? '#ff4444' : '#3f3'; ctx.fillRect(s[0] - sz, s[1] - sz - 9, sz * 2 * hpRatio, 4);
        const s1 = proj(V.madd(est, rv, 1)); let ang = null;
        if (s1) { const dx = s1[0] - s[0], dy = s1[1] - s[1], dl = Math.hypot(dx, dy); if (dl > 0.5) ang = [dx / dl, dy / dl]; }
        const ax = s[0], ay = s[1] + sz + 20;
        if (ang) {
          ctx.strokeStyle = GRN; ctx.fillStyle = GRN; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(ax - ang[0] * 14, ay - ang[1] * 14); ctx.lineTo(ax + ang[0] * 14, ay + ang[1] * 14); ctx.stroke();
          const hx = ax + ang[0] * 14, hy = ay + ang[1] * 14;
          ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx - ang[0] * 8 - ang[1] * 5, hy - ang[1] * 8 + ang[0] * 5); ctx.lineTo(hx - ang[0] * 8 + ang[1] * 5, hy - ang[1] * 8 - ang[0] * 5); ctx.closePath(); ctx.fill();
        }
      }
    }
    lines.forEach((l, i) => txt(ctx, l, x, s[1] - 2 + i * 15, tIdx > 0 ? '#55ffff' : (sel && !stt ? '#ffea55' : GRN), 'left', 12));
    const aesaSt = (stt && P.ac.aesaSpotJam && typeof aesaSpotJamState === 'function') ? aesaSpotJamState(W, tr.e) : 'NONE';
    if (aesaSt === 'JAMMED') {
      txt(ctx, `⚡ AESA JAMMED [RADAR BLIND · PRIMARY]`, s[0], s[1] - sz - 13, '#55ffff', 'center', 11);
    } else if (aesaSt === 'BURN_THROUGH') {
      txt(ctx, `⚠ JAM BURN-THROUGH (<6km)`, s[0], s[1] - sz - 13, '#ff9a3c', 'center', 11);
    } else if (aesaSt === 'OUT_OF_RANGE') {
      txt(ctx, `AESA JAM OUT OF RANGE (>35km)`, s[0], s[1] - sz - 13, '#9bc', 'center', 11);
    } else if (stt && maxStt(P) > 1 && sel) {
      const _lblStt = (typeof getSttModeLabel === 'function') ? getSttModeLabel(R.sttSet.length) : 'STT';
      txt(ctx, `${_lblStt} ${R.sttSet.length}/${maxStt(P)}`, s[0], s[1] - sz - 12, GRN, 'center', 11);
    }
    if (tr.e.arclightJam && tr.e.arclightJam.activeT > 0 && ((W.t * 14) | 0) % 3 !== 0) {
      const ajY = s[1] - sz - ((stt || aesaSt !== 'NONE' || tIdx > 0) ? 26 : 12);
      txt(ctx, `⚡ EM JAM [S${tr.e.arclightJam.stage || 1}]`, s[0], ajY, tr.e.arclightJam.stage >= 4 ? '#ff6a88' : '#66eeff', 'center', 10.5);
    }
  }

  drawLinkContacts(ctx, W);
  drawTgtMarkers(ctx, W);
  // GMTI 공대지 레이더 락온 다이아몬드 (구름·악천후 관통 표시)
  if (P && P.alive && P.gmtiLock && P.gmtiLock.alive && P.gmtiLock.pos && P.radar && P.radar.sensor !== 'OFF') {
    const gs = proj(P.gmtiLock.pos);
    if (gs) {
      const gd = V.dist(P.pos, P.gmtiLock.pos);
      const sz = 14;
      ctx.save();
      ctx.strokeStyle = '#7dff8a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(gs[0], gs[1] - sz);
      ctx.lineTo(gs[0] + sz, gs[1]);
      ctx.lineTo(gs[0], gs[1] + sz);
      ctx.lineTo(gs[0] - sz, gs[1]);
      ctx.closePath();
      ctx.stroke();
      const gLbl = P.gmtiLock.name || P.gmtiLock.callsign || P.gmtiLock.type || 'GROUND';
      txt(ctx, `[GMTI] ${gLbl} ${(gd / 1000).toFixed(1)}km`, gs[0], gs[1] - sz - 10, '#7dff8a', 'center', 10.5);
      ctx.restore();
    }
  }
  // 정찰기(RECON) 포드 오버레이 · 다중 동시 스캔 진행률 · SR-71A/MiG-25RB 고유 상태 표시
  if (P && P.alive && P.ac && P.ac.isRecon) {
    const rsp = P.ac.reconSpec || { airMaxAltM: 18000, gndMaxAltM: 20000, dlMaxAltM: 24000, fovDeg: 14 };
    const altM = P.pos[1] || 0;
    const dlTag = P.reconDlActive ? `DL ON (≤${Math.round((rsp.dlMaxAltM || 24000) / 1000)}km)` : `DL OFF (> ${Math.round((rsp.dlMaxAltM || 24000) / 1000)}km)`;
    let extraTag = '';
    if (P.ac.sr71ThermalSeal) extraTag = P.sr71Sealed ? ' · JP-7 SEALED' : ' · ⚠ JP-7 LEAK (LOW SPD)';
    if (P.ac.mig25MachLimit) extraTag = P.mig25LimiterOff ? ' · ⚠ M3.0 OVERRIDE [Shift+0]' : ' · M3.0 LIMIT [Shift+0]';
    const reconHudY = Math.max(108, (W._hudTopY || 92) + 14);
    const podHint = P.reconPodActive ? `[POD ACTIVE · -${rsp.podPitchDeg || 18}° · Alt+마우스]` : '[R: POD]';
    txt(ctx, `RECON ${podHint} · ${dlTag}${extraTag}`, VW / 2, reconHudY, P.reconPodActive ? '#55ffff' : '#a8e6cf', 'center', 11);

    if (P.reconPodActive) {
      ctx.save();
      const fovR = Math.min(VW, VH) * clamp((rsp.fovDeg || 14) / 56, 0.18, 0.36);
      ctx.strokeStyle = P.reconAltStatus === 'ALL_BLOCKED' ? 'rgba(255,80,80,0.75)' : 'rgba(85,255,255,0.68)';
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(VW / 2, VH / 2, fovR, 0, Math.PI * 2); ctx.stroke();
      // 포드 십자선
      ctx.beginPath();
      ctx.moveTo(VW / 2 - fovR - 14, VH / 2); ctx.lineTo(VW / 2 - fovR + 10, VH / 2);
      ctx.moveTo(VW / 2 + fovR - 10, VH / 2); ctx.lineTo(VW / 2 + fovR + 14, VH / 2);
      ctx.moveTo(VW / 2, VH / 2 - fovR - 14); ctx.lineTo(VW / 2, VH / 2 - fovR + 10);
      ctx.moveTo(VW / 2, VH / 2 + fovR - 10); ctx.lineTo(VW / 2, VH / 2 + fovR + 14);
      ctx.stroke();
      if (P.reconAltStatus === 'ALL_BLOCKED') {
        txt(ctx, `⚠ ALT ${(altM / 1000).toFixed(1)}KM > ${(rsp.gndMaxAltM / 1000).toFixed(0)}KM — 정찰 불가 (강하 필요)`, VW / 2, VH / 2 - fovR - 16, '#ff5555', 'center', 12);
      } else if (P.reconAltStatus === 'AIR_BLOCKED') {
        txt(ctx, `⚠ ALT ${(altM / 1000).toFixed(1)}KM > ${(rsp.airMaxAltM / 1000).toFixed(0)}KM — 공중 스캔 불가 (지상 정찰만 가능)`, VW / 2, VH / 2 - fovR - 16, '#ffd24a', 'center', 11.5);
      } else {
        const cnt = (P.reconActiveTargets || []).length;
        txt(ctx, `RECON SAR/EO POD · 시야 내 동시 스캔 ${cnt}표적`, VW / 2, VH / 2 - fovR - 16, '#55ffff', 'center', 11);
      }
      for (const item of (P.reconActiveTargets || [])) {
        if (!item.ent || !item.ent.alive || !item.ent.pos) continue;
        const ps = proj(item.ent.pos);
        if (!ps || ps[2] <= 0) continue;
        const pct = Math.round(clamp(item.prog || 0, 0, 1) * 100);
        const done = item.ent.reconMarkedUntil && W.t < item.ent.reconMarkedUntil;
        ctx.strokeStyle = done ? '#ffd24a' : '#55ffff';
        ctx.strokeRect(ps[0] - 12, ps[1] - 12, 24, 24);
        txt(ctx, done ? `MARKED ×${(item.ent.reconDmgMul || 2).toFixed(1)}` : `SCAN ${pct}%`, ps[0], ps[1] - 18, done ? '#ffd24a' : '#55ffff', 'center', 10);
      }
      ctx.restore();
    }
  }
  // 스캔 마킹된 표적 [RECON ×2.0 / ×1.5] 전 아군 표시
  for (const me of [...(W.escorts || []), ...(W.bombers || []), ...(W.ground || [])]) {
    if (!me || !me.alive || !me.pos || !me.reconMarkedUntil || W.t >= me.reconMarkedUntil) continue;
    const ms = proj(me.pos);
    if (!ms || ms[2] <= 0) continue;
    const remS = Math.ceil(me.reconMarkedUntil - W.t);
    txt(ctx, `[RECON ×${(me.reconDmgMul || 2).toFixed(1)} · ${remS}s]`, ms[0], ms[1] + 18, '#55ffff', 'center', 10);
  }
  // 공격헬기 버디 레이징 [BUDDY LASE +20%] 3D 표적 다이아몬드 표시 (전 아군 가시)
  const hudLases = [].concat((W.mpMatch && W.mpMatch.conquest && W.mpMatch.conquest.laserMarks) || [], (W.localLaserMark && W.localLaserMark.expiresT > W.t) ? [W.localLaserMark] : []);
  for (const lm of hudLases) {
    if (!lm || !lm.pos) continue;
    if (W.isMultiplayer && lm.team && lm.team !== (W.mpTeam || 'BLUE')) continue;
    const ls = proj(lm.pos);
    if (!ls || ls[2] <= 0) continue;
    ctx.save();
    ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.moveTo(ls[0], ls[1] - 11); ctx.lineTo(ls[0] + 11, ls[1]); ctx.lineTo(ls[0], ls[1] + 11); ctx.lineTo(ls[0] - 11, ls[1]); ctx.closePath(); ctx.stroke();
    txt(ctx, `🎯 BUDDY LASE +20% [${lm.targetLabel || 'TGT'}]`, ls[0], ls[1] - 16, '#7dff8a', 'center', 10);
    ctx.restore();
  }
  // 회전익(헬리콥터) 전용 HUD: 콜렉티브/RPM 게이지 · 호버 드리프트 벡터 · IGE/ETL/VRS/클러터 배지 · [X] 전술 액션 프롬프트
  if (P && P.alive && P.ac && P.ac.isHeli) {
    ctx.save();
    const roleH = (typeof getAircraftRoleClass === 'function' && P.ac && P.ac.key) ? getAircraftRoleClass(P.ac.key).id : '';
    const collPct = Math.round(clamp(P.heliCollective != null ? P.heliCollective : (P.thr || 0), 0, 1) * 100);
    const rpmPct = Math.round(clamp(P.heliRotorRpm != null ? P.heliRotorRpm : 1, 0, 1.05) * 100);
    const hv = P.heliHoverVel || { fwd: 0, side: 0, vert: 0 };

    // 1) 좌측 수직 콜렉티브 & 로터 RPM 게이지
    const gx = Math.max(24, VW * 0.5 - 235), gy = VH * 0.5 - 70, gh = 140, gw = 14;
    ctx.fillStyle = 'rgba(4,16,20,0.72)';
    ctx.fillRect(gx, gy, gw, gh);
    ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = 1.2;
    ctx.strokeRect(gx, gy, gw, gh);
    const fillH = Math.round(gh * clamp(collPct / 100, 0, 1));
    ctx.fillStyle = P.heliVrs ? '#ff4455' : (collPct > 85 ? '#ffd24a' : '#7dff8a');
    ctx.fillRect(gx + 2, gy + gh - fillH, gw - 4, fillH);
    // 50% 호버 기준선
    ctx.strokeStyle = '#55e8ff';
    ctx.beginPath(); ctx.moveTo(gx - 4, gy + gh * 0.5); ctx.lineTo(gx + gw + 4, gy + gh * 0.5); ctx.stroke();
    txt(ctx, `COLL ${collPct}%`, gx + gw * 0.5, gy - 8, '#7dff8a', 'center', 10);
    txt(ctx, `RPM ${rpmPct}%`, gx + gw * 0.5, gy + gh + 14, rpmPct < 75 ? '#ff4455' : '#9eeeff', 'center', 10);

    // 2) 중앙 하단 호버 드리프트 벡터 크로스 (전후/좌우 드리프트 시각화)
    const hcx = VW * 0.5, hcy = VH * 0.5 + 112, hRad = 32;
    ctx.strokeStyle = 'rgba(125,255,138,0.42)'; ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.arc(hcx, hcy, hRad, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hcx - hRad, hcy); ctx.lineTo(hcx + hRad, hcy); ctx.moveTo(hcx, hcy - hRad); ctx.lineTo(hcx, hcy + hRad); ctx.stroke();
    const vxPx = clamp(hv.side / 25, -1, 1) * hRad;
    const vyPx = clamp(-hv.fwd / 25, -1, 1) * hRad;
    ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.moveTo(hcx, hcy); ctx.lineTo(hcx + vxPx, hcy + vyPx); ctx.stroke();
    ctx.fillStyle = '#7dff8a';
    ctx.beginPath(); ctx.arc(hcx + vxPx, hcy + vyPx, 3.2, 0, Math.PI * 2); ctx.fill();
    txt(ctx, `FWD ${hv.fwd >= 0 ? '+' : ''}${Math.round(hv.fwd)} | LAT ${hv.side >= 0 ? '+' : ''}${Math.round(hv.side)} | V/S ${hv.vert >= 0 ? '+' : ''}${hv.vert.toFixed(1)} m/s`, hcx, hcy + hRad + 15, '#bfefff', 'center', 9.8);

    // 3) 회전익 상태 배지 & VRS 경고
    const heliTopY = Math.max(106, (W._hudTopY || 82) + 14);
    const modeTag = P.heliAutoHover ? 'AUTO-HOVER/SAS ON [V]' : 'MANUAL CYCLIC AGILE [V]';
    const flags = [];
    if (P.heliIge) flags.push('IGE +18%');
    if (P.heliEtl) flags.push('ETL +15%');
    if (P.heliClutterMasked) flags.push('NOE CLUTTER -55%');
    if (P.heliAutorot) flags.push('⚠ AUTOROTATION');
    if (P.heliStage) {
      const st = HELI_OEI_STAGES.find((x) => x.key === P.heliStage);
      const left = st.limit === Infinity ? null : Math.max(0, Math.ceil(st.limit - ((P.heliStageUsed || {})[st.key] || 0)));
      flags.push(`⚠ OEI ${st.label} 정격${left != null ? ` ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : ''}`);
    }
    if (P.heliRepairActive) flags.push('🛠 공병 복구 ×2.5');
    txt(ctx, `${modeTag}${flags.length ? '  ·  ' + flags.join(' · ') : ''}`, VW / 2, heliTopY, P.heliAutoHover ? '#7dff8a' : '#ffcf5c', 'center', 10.5);

    if (P.heliVrs && (((W.t * 6) | 0) % 2 === 0)) {
      txt(ctx, '⚠ VRS (와류링 상태) — 전진 사이클릭[W]으로 탈출!', VW / 2, VH * 0.5 - 88, '#ff384c', 'center', 13);
    }

    // 4) [X] 전술 액션 컨텍스트 프롬프트
    const cqH = W.mpMatch && W.mpMatch.conquest;
    const myRwH = cqH && cqH.runways && cqH.runways[W.mpTeam || 'BLUE'];
    let tacHint = '';
    if (roleH === 'TRANSPORT_HELI') {
      const nearDownRw = myRwH && myRwH.enabled && myRwH.disabledT > 0 && Math.abs(P.pos[0] - myRwH.pos[0]) < 460 && Math.abs(P.pos[2] - myRwH.pos[2]) < ((myRwH.halfL || 1100) + 360);
      tacHint = nearDownRw
        ? (P.heliRepairActive ? '[X] 공병 복구 가동 중 (×2.5 — 호버 유지)' : '[X] 아군 활주로 공병 신속 복구 투입 (×2.5)')
        : ((P.heliTacCd || 0) > 0 ? `[X] 전술 전개 재사용 대기 (${Math.ceil(P.heliTacCd)}s)` : '[X] 저공 FARP 보급기지 투하  ·  [Shift+X] 이동식 EW 비콘 전개');
    } else if (roleH === 'ATTACK_HELI') {
      tacHint = '[X] 전방 표적 버디 레이징 (아군 정밀유도 +20%)  ·  [Shift+X] 해제';
    }
    if (tacHint) {
      txt(ctx, tacHint, VW / 2, heliTopY + 15, '#8ef5ff', 'center', 10);
    }

    // 5) 헬기 비상 미사일 회피 게이지 ([Space+B] 10초 쿨다운 · 2km 이내 최근접 미사일 유도 즉시 차단)
    const evCd = Math.max(0, P.heliEvadeCd || 0);
    const evActive = (P.heliEvadeT || 0) > 0;
    const evW = 196, evH = 24, evX = VW * 0.5 - evW * 0.5, evY = hcy + hRad + 26;
    drawChamferBox(ctx, evX, evY, evW, evH, 'rgba(6,18,22,0.82)', evActive ? '#ffea55' : (evCd <= 0 ? '#54f0a0' : '#64748b'), 5, 1.3);
    const evFrac = evCd <= 0 ? 1 : clamp(1 - evCd / 10, 0, 1);
    ctx.fillStyle = evActive ? 'rgba(255,234,85,0.32)' : (evCd <= 0 ? 'rgba(84,240,160,0.22)' : 'rgba(100,116,139,0.28)');
    ctx.fillRect(evX + 2, evY + 2, (evW - 4) * evFrac, evH - 4);
    const evLbl = evActive
      ? '🌀 EVASIVE ROLL ACTIVE!'
      : (evCd <= 0 ? '⚡ EVADE [Space+B]: READY' : `⚡ EVADE [Space+B]: CD ${evCd.toFixed(1)}s`);
    txtFit(ctx, evLbl, evX + evW * 0.5, evY + 16, evW - 12, evActive ? '#ffea55' : (evCd <= 0 ? '#7dff8a' : '#cbd5e1'), 'center', 10, 8);
    // 회전익 피해 페이퍼돌은 좌하단 통합 기체 상태 패널(drawAircraftStatusPanel -> drawTopDownDamageDoll)로 일원화됨
    ctx.restore();
  }
  drawCcip(ctx, W);
  drawGunHeat(ctx, W);
  drawRailExtrasHud(ctx, W);
  drawGunSight(ctx, W);
  if (typeof drawRearTurretHud === 'function') drawRearTurretHud(ctx, W, P);

  // 택티컬 HUD 프레임 요소들 + 중앙 상단 동적 스택 커서(W._hudTopY)로 겹침 원천 차단
  drawCompassTape(ctx, W, P);
  drawTopTacticalHeader(ctx, W, P);
  W._hudTopY = drawBossStatusBar(ctx, W) || 72;

  if (P && P.alive && P.ac && P.ac.hasViff && ((P.viffAngle || 0) > 0.5 || (P.viffTarget || 0) > 0 || (P.viffLockoutT || 0) > 0)) {
    const curA = (P.viffAngle || 0).toFixed(0);
    const tgtA = (P.viffTarget || 0).toFixed(0);
    const isCombatViff = P.ac.viffMode === 'COMBAT_VIFF';
    const curKt = Math.round(V.len(P.vel) * 1.94384);
    let viffStr = '';
    let bCol = '#55d8ff';
    if (!isCombatViff && (P.viffLockoutT || 0) > 0 && (P.viffAngle || 0) < 1 && (P.viffTarget || 0) < 1) {
      bCol = '#ff7755';
      viffStr = `⚠ 3BSM STOVL 인터록 차단 — 현재 ${curKt}kt (상한 ${P.ac.viffMaxKt || 200}kt 초과)  |  감속 후 X키 전환 가능`;
    } else {
      const mKg = massKg(P), wtN = mKg * G0;
      const maxVertN = (P.ac.stovlMaxN || P.ac.wetN) * Math.sin(Math.min(90, P.viffAngle || 0) * D2R);
      const curTwPct = Math.round(((P.viffTwRatio || 0) * 100));
      const maxTwPct = Math.round((maxVertN / Math.max(1, wtN)) * 100);
      const canVtol = maxTwPct >= 100;
      if (isCombatViff) {
        const modeStr = P.viffTarget >= 95 ? 'VIFF 역추진 제동 (98°)' : P.viffTarget >= 80 ? 'VTOL / 강제 급선회 (82°)' : P.viffTarget >= 40 ? 'STOL / 전투 VIFF (45°)' : 'CRUISE (0° 복귀중)';
        bCol = P.viffTarget >= 95 ? '#ff6a4a' : P.viffTarget >= 80 ? (canVtol ? '#ffd24a' : '#ff8844') : '#55d8ff';
        const revTag = (P.viffAngle || 0) >= 91 ? ' [전방 역추진 제동 활성!]' : (P.viffTarget >= 80 ? (canVtol ? ' [호버링 가능]' : ' [중량초과:STOL필요]') : '');
        viffStr = `⚡ PEGASUS VIFF ${curA}° (목표 ${tgtA}° · ${modeStr})  |  수직 T/W: ${curTwPct}% / 최대 ${maxTwPct}%${revTag}`;
      } else {
        const modeStr = P.viffTarget >= 85 ? 'VTOL 호버 (90°)' : P.viffTarget >= 40 ? 'STOL 접근 (45°)' : 'CRUISE (0° 복귀중)';
        bCol = P.viffTarget >= 85 ? (canVtol ? '#ffd24a' : '#ff6a4a') : '#55d8ff';
        viffStr = `⚡ 3BSM STOVL ${curA}° (목표 ${tgtA}° · ${modeStr} · ≤${P.ac.viffMaxKt || 200}kt)  |  수직 T/W: ${curTwPct}% / 최대 ${maxTwPct}% ${P.viffTarget >= 85 ? (canVtol ? '[VTOL 가능]' : '[중량초과:STOL필요]') : ''}`;
      }
    }
    const viffW = Math.min(VW - 40, Math.max(460, Math.ceil(measureTxtW(ctx, viffStr, 12)) + 32));
    const vy = W._hudTopY;
    drawChamferBox(ctx, VW / 2 - viffW / 2, vy, viffW, 30, 'rgba(6, 20, 26, 0.88)', bCol, 6, 1.8);
    txtFit(ctx, viffStr, VW / 2, vy + 19, viffW - 22, bCol, 'center', 12, 9);
    W._hudTopY = vy + 36;
  }

  drawFlightTapes(ctx, W, P);
  drawBvrDlzAndTti(ctx, W, P);
  drawAircraftStatusPanel(ctx, W, P);
  drawWeaponRackPanel(ctx, W, P);
  drawTacticalWarnings(ctx, W, P);
  if ((W.arclightGlitch || 0) > 0.01) {
    drawArclightJamGlitch(ctx, W, P);
  }
  if (W.isMultiplayer) {
    drawMpMatchHud(ctx, W, P);
  }

  // 미사일 TTI (BVR TTI 패널 미표시 시 폴백) & IR LOCK 표시
  if (!W._hasDlzTtiPanel) {
    let best = null;
    for (const m of W.missiles) if (m.owner === P && m.alive && !m.lost) {
      const d = V.dist(m.pos, m.tgt.pos), cl = -rangeRate(m.pos, m.vel, m.tgt.pos, m.tgt.vel);
      if (cl > 50) { const t = d / cl; if (!best || t < best) best = t; }
    }
    if (best != null) txt(ctx, `MSL TTI ${best.toFixed(1)}s`, VW / 2, VH / 2 + 135, '#ffea55', 'center', 16);
  }
  if (W.irLock) txt(ctx, P.wsel === 2 && P.slot2 === 'r27et' ? '◀ R-27ET IR LOCK (LOBL) ▶' : '◀ IR SEEKER LOCK ▶', VW / 2, VH / 2 - 125, '#ffea55', 'center', 16);
  // IR 시커 모드 태그 (MAN / HOLD / SCAN). 래치 중에는 TRACK HOLD + 시선 각속도 / 한계, 각속도 초과 해제 직후에는 경고 점멸
  if (typeof irSeekerModeAvailable === 'function' && irSeekerModeAvailable(P)) {
    const irMd = P.irMode || 'MAN', irHeld = !!(P.irLatch && P.irTgt === P.irLatch);
    let irTag = 'IR ' + irMd + ' [O]', irCol = irMd === 'MAN' ? 'rgba(195,210,200,0.8)' : irMd === 'HOLD' ? '#7dff8a' : '#8de4ff';
    if (irHeld) {
      const om = P.irRateDeg || 0;
      irTag = 'TRACK HOLD  LOS ' + om.toFixed(0) + ' / ' + IR_TRACK_RATE_DEG + '°/s';
      irCol = om > IR_TRACK_RATE_DEG ? '#ff4a4a' : om > IR_TRACK_RATE_DEG * 0.8 ? '#ffd24a' : '#7dff8a';
    } else if (P.irScanOn) irTag = P.irScanTgt ? 'IR SCAN  ACQ' : 'IR SCAN';
    txt(ctx, irTag, VW / 2, VH / 2 - 105, irCol, 'center', 12);
    if (P.irRateRelT != null && W.t - P.irRateRelT < 2.0 && ((W.t * 6) | 0) % 2 === 0) txt(ctx, 'IR 락 해제: 추적 각속도 초과', VW / 2, VH / 2 - 86, '#ff4a4a', 'center', 14);
  }

  // Kh-29TE 비행 상태
  if (P.hasKh29) (W.kh29s || []).filter((m) => m.alive).forEach((m, i) => {
    const d = V.dist(m.pos, P.pos), status = m.locked ? `LOCKED - 급강하 중` : m.pip ? `PIP 조준 중 (우측Shift로 고정)` : `지형회피 접근 중`;
    txt(ctx, `${KH29.name} ${status}  ${(d / 1000).toFixed(1)}km`, VW / 2, VH / 2 + 155 + i * 16, m.locked ? '#f66' : m.pip ? '#ff5' : '#8cf', 'center', 12);
  });

  if (W.mission === 5) drawRetreatInfo(ctx, W);
  if (typeof drawCarrierIflolsHud === 'function') drawCarrierIflolsHud(ctx, W, P);
  if (typeof drawJettisonAndTfrHud === 'function') drawJettisonAndTfrHud(ctx, W, P);
  if (typeof drawCockpitInjuryOverlay === 'function') drawCockpitInjuryOverlay(ctx, W, P);
  if (P.rsT > 0) {
    const sys = P.subsys;
    const tMul = P.resupplyTimeMul || 1.0;
    const baseRearmT = (typeof isHardcoreApexDiff === 'function' && isHardcoreApexDiff())
      ? ((typeof SUBSYS_SPEC !== 'undefined' && SUBSYS_SPEC.rearmHoldT) || 4.0)
      : 2.5;
    const rearmReq = baseRearmT * tMul;
    const isStage2 = !!(sys && sys.rearmDone);
    const remRep = (typeof calcTotalRepairTime === 'function') ? calcTotalRepairTime(P) : 0;
    drawChamferBox(ctx, VW / 2 - 240, VH * 0.36 - 30, 480, 52, 'rgba(8, 28, 36, 0.92)', isStage2 ? '#7dff8a' : '#5cf', 7, 2);
    if (!isStage2) {
      txt(ctx, `[1단계] 긴급 무장·연료 보급 중 ${P.rsT.toFixed(1)} / ${rearmReq.toFixed(1)}s${tMul < 1 ? ' (3-WIRE -50%)' : ''}`, VW / 2, VH * 0.36 - 6, '#8de4ff', 'center', 15);
      txt(ctx, remRep > 0.05 ? `${rearmReq.toFixed(1)}초 보급 완료 즉시 이륙 가능  |  계속 정지 시 기체 수리(+${remRep.toFixed(1)}s)` : '완료 즉시 이륙 가능', VW / 2, VH * 0.36 + 14, '#cfe8ff', 'center', 12);
    } else {
      txt(ctx, `[2단계] 기체 부위별 정밀 수리 중 (남은 수리시간 ${remRep.toFixed(1)}s)`, VW / 2, VH * 0.36 - 6, '#7dff8a', 'center', 15);
      txt(ctx, '✓ 무장·연료 보급 완료! 지금 바로 스로틀(Space)을 올려 이륙할 수 있습니다 (콕핏은 수리 불가)', VW / 2, VH * 0.36 + 14, '#ffea55', 'center', 12);
    }
  }

  // 시스템 알림 로그 (동적 커서 아래 최대 2줄 반투명 토스트로 겹침 방지)
  if (W.msgs.length > 0) {
    const shownMsgs = W.msgs.slice(-2);
    const msgY0 = (W._hudTopY || 96) + 14;
    shownMsgs.forEach((m, i) => {
      const mw = Math.min(VW - 80, Math.max(300, Math.ceil(measureTxtW(ctx, m.text, 13)) + 34));
      const my = msgY0 + i * 24;
      ctx.fillStyle = 'rgba(4, 14, 10, 0.72)';
      ctx.fillRect(VW / 2 - mw / 2, my - 15, mw, 21);
      ctx.strokeStyle = 'rgba(125, 255, 138, 0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(VW / 2 - mw / 2, my - 15, mw, 21);
      txtFit(ctx, m.text, VW / 2, my, mw - 20, '#f0fff4', 'center', 13, 9.5);
    });
    W._hudTopY = msgY0 + shownMsgs.length * 24 + 2;
  }

  drawWingmen(ctx, W);
  if (W.mission === 6) drawAllyMarkers(ctx, W);
  drawMission45Hud(ctx, W);
  drawMission56Hud(ctx, W);
  drawMission7MadHud(ctx, W);
  drawRadioComms(ctx, W);
  ctx.restore();

  drawRadar(ctx, W);
  drawRwr(ctx, W);

  // 명중(HIT / CRIT / KILL) 피드백 & 대형 콜아웃 배너
  const bs2 = dirScr(P.f) || [VW / 2, VH / 2];
  if (W.hitInfo && W.t - W.hitInfo.t < 1.0) {
    const k = 1 - (W.t - W.hitInfo.t);
    const isKill = !!W.hitInfo.kill;
    const isCrit = !isKill && !!W.hitInfo.crit;
    const c = isKill ? '#ffea55' : isCrit ? '#ff8c38' : '#ffffff';
    ctx.strokeStyle = c; ctx.lineWidth = isCrit ? 3.0 : 2.8; ctx.globalAlpha = Math.min(1, k * 1.5);
    ctx.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.moveTo(bs2[0] + sx * 12, bs2[1] + sy * 12);
      ctx.lineTo(bs2[0] + sx * (isCrit ? 32 : 28), bs2[1] + sy * (isCrit ? 32 : 28));
      if (isCrit) {
        // 치명타(부위 완파) 시 외곽 2중 코너 꺾쇠 추가
        ctx.moveTo(bs2[0] + sx * 24, bs2[1] + sy * 16);
        ctx.lineTo(bs2[0] + sx * 24, bs2[1] + sy * 24);
        ctx.lineTo(bs2[0] + sx * 16, bs2[1] + sy * 24);
      }
    }
    ctx.stroke();
    const hitLbl = isKill
      ? '★ SPLASH / DESTROYED ★'
      : isCrit
        ? (W.hitInfo.partTag ? `CRIT · ${W.hitInfo.partTag}` : 'CRIT')
        : 'HIT';
    txt(ctx, hitLbl, bs2[0], bs2[1] - 42, c, 'center', isCrit ? 20 : 22);
    ctx.globalAlpha = 1;
  }
  if (W.callout && W.t - W.callout.t < 1.8) {
    const k = 1 - (W.t - W.callout.t) / 1.8;
    ctx.save();
    ctx.globalAlpha = Math.min(1, k * 2.5);
    const cw = Math.min(VW - 60, Math.max(260, Math.ceil(measureTxtW(ctx, W.callout.text, 24)) + 48));
    const cy = Math.max(VH * 0.24, (W._hudTopY || 120) + 34);
    drawChamferBox(ctx, VW / 2 - cw / 2, cy - 28, cw, 38, 'rgba(6, 18, 14, 0.85)', W.callout.col || '#fff', 8, 2);
    txtFit(ctx, W.callout.text, VW / 2, cy - 2, cw - 24, W.callout.col, 'center', 24, 14);
    ctx.restore();
  }
  if (W.t - W.gunHitT < 0.2) {
    ctx.strokeStyle = '#ffe36a'; ctx.lineWidth = 2;
    ctx.beginPath();
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.moveTo(bs2[0] + sx * 8, bs2[1] + sy * 8);
      ctx.lineTo(bs2[0] + sx * 16, bs2[1] + sy * 16);
    }
    ctx.stroke();
  }
  if (W.flash > 0) { ctx.fillStyle = `rgba(255,0,0,${W.flash * 1.2})`; ctx.fillRect(0, 0, VW, VH); }
}

function drawMission56Hud(ctx, W) {
  if (!W || W.mission !== 5.6 || !W.m56) return;
  const P = W.player, m56 = W.m56;
  const pct = clamp(m56.destructPct || 0, 0, 100);

  const bw = Math.min(440, VW - 80), bh = 38;
  const bx = VW / 2 - bw / 2, by = Math.max(92, (W._hudTopY || 92) + 6);
  drawChamferBox(ctx, bx, by, bw, bh, 'rgba(14, 10, 10, 0.84)', pct >= 80 ? '#ff5544' : '#ffcf66', 6, 1.5);
  txt(ctx, `공항 잿더미화 진행률  ${pct}%`, bx + 12, by + 15, '#ffe08a', 'left', 11.5);
  const tActive = (P && P.multiTurrets) ? P.multiTurrets.filter((t) => t.firing).length : 0;
  txt(ctx, `5연장 포탑 [후방×2·하방·좌우] ${tActive > 0 ? `교전중(${tActive})` : '자동대기'}`, bx + bw - 12, by + 15, tActive > 0 ? '#ff8a4a' : '#8de4c8', 'right', 10.5);
  const barX = bx + 12, barY = by + 23, barW = bw - 24, barH = 8;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(barX, barY, barW, barH);
  ctx.fillStyle = pct >= 80 ? '#ff4a3a' : '#ffaa3a';
  ctx.fillRect(barX, barY, barW * (pct / 100), barH);
  W._hudTopY = by + bh + 6;

  if (m56.inDropZone && P && ((P.st && P.st.bomb) || 0) > 0) {
    const bLbl = (typeof BOMB !== 'undefined' && P.bombType && BOMB[P.bombType]) ? BOMB[P.bombType].name : 'FAB-5000';
    const pulse = 0.72 + 0.28 * Math.sin(W.t * 8);
    const mw = Math.min(560, VW - 60), mh = 32;
    const mx = VW / 2 - mw / 2, my = W._hudTopY + 2;
    ctx.save();
    ctx.globalAlpha = pulse;
    drawChamferBox(ctx, mx, my, mw, mh, 'rgba(56, 14, 10, 0.90)', '#ff5a3a', 6, 2.0);
    txtFit(ctx, `▼ BOMB BAY OPEN — 마우스 좌클릭 길게 눌러 ${bLbl} 연속 투하 (잔탄 ${(P.st && P.st.bomb) || 0}발 · 5.5발/초) ▼`, VW / 2, my + 21, mw - 20, '#ffd87a', 'center', 12.5, 9.5);
    ctx.restore();
    W._hudTopY = my + mh + 6;
  }

  if (m56.goAroundTriggered && !m56.cleared) {
    const fleeAlive = (m56.airliners || []).filter((a) => a.alive && a.state === 'GO_AROUND').length;
    if (fleeAlive > 0) {
      const gw = Math.min(460, VW - 80), gh = 22;
      const gx = VW / 2 - gw / 2, gy = W._hudTopY + 1;
      drawChamferBox(ctx, gx, gy, gw, gh, 'rgba(8, 22, 34, 0.80)', 'rgba(124, 216, 255, 0.65)', 5, 1.1);
      txtFit(ctx, `✈ 관제 긴급 경보: 착륙 시도 민간 여객기 ${fleeAlive}대 일제 복행(GO AROUND) 이탈 중`, VW / 2, gy + 15, gw - 16, '#8ee0ff', 'center', 10.5, 8.5);
      W._hudTopY = gy + gh + 5;
    }
  }
}

const WING_COL = '#6cf', WING_STATUS = { PARKED: '주기 대기', TKOFF: '이륙 중', WAIT: '대기 중', COVER: '호위 중', ENGAGE: '교전 중', 'NO TGT': '탐색 중', CAPPED: '약화 완료', RTB: '기지 귀환', DMG_RTB: '손상 귀환', LAND: '착륙 접근', REARM: '재무장 중', REPAIR: '수리·재무장' };

const WING_ORD_SHORT = { COVER: '호위', TAIL: '호위', FOCUS: '집중', ENGAGE: '자유', VIEW: '자유', HOLD: '대기', RTB: '귀환' };

function drawWingmen(ctx, W) {
  const ws = W.wingmen || []; if (!ws.length) return;
  const P = W.player;
  const hideAllyMarkers = typeof isRealismModOn === 'function' && isRealismModOn('noAllyMarkers');
  if (!hideAllyMarkers) {
    for (const w of ws) {
      if (!w.alive) continue;
      const s = proj(w.pos);
      if (s) {
        const d = V.dist(w.pos, P.pos);
        ctx.strokeStyle = WING_COL; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.moveTo(s[0] - 12, s[1] - 6); ctx.lineTo(s[0] - 12, s[1] - 14); ctx.lineTo(s[0] + 12, s[1] - 14); ctx.lineTo(s[0] + 12, s[1] - 6); ctx.stroke();
        txtHudMarker(ctx, (w.squadLabel || w.code) + ' ' + (d / 1000).toFixed(1) + 'km', s[0], s[1] - 20, WING_COL, 'center', 11, -1);
      }
      if (w.tgt && w.tgt.alive) {
        const t = proj(w.tgt.pos);
        if (t) txt(ctx, '◀' + w.code, t[0] + 20 + (w.idx % 4) * 26, t[1] + 4, WING_COL, 'left', 11);
      }
    }
  }

  const aliveWs = ws.filter((w) => w.alive);
  if (!aliveWs.length || W.isMultiplayer) return;
  const core = typeof getCoreWingmen === 'function' ? getCoreWingmen(W) : ws.filter((w) => !w.isUav45 && !w.squadLabel).slice(0, 4);
  let sel = W.wingSel || 0;
  if (sel > core.length || (sel > 0 && (!core[sel - 1] || !core[sel - 1].alive))) sel = 0;
  const selWing = sel > 0 ? core[sel - 1] : null;
  const activeOrd = selWing
    ? (selWing.rtbState ? 'RTB' : (typeof getWingmanOrder === 'function' ? getWingmanOrder(W, selWing) : (selWing.order || W.order)))
    : (typeof normalizeWingOrder === 'function' ? normalizeWingOrder(W.order) : W.order);

  const minY = Math.max(88, W._leftTopBottomY || 88);
  const availH = Math.max(88, VH - 185 - minY);
  const maxRows = Math.max(2, Math.min(6, Math.floor((availH - 74) / 16)));
  const shownWs = aliveWs.slice(0, maxRows);
  const extraCnt = Math.max(0, aliveWs.length - shownWs.length);
  const ph = 60 + shownWs.length * 16 + (extraCnt > 0 ? 14 : 0);
  const pw = 268, x0 = 16, y0 = Math.max(minY, VH - 185 - ph);

  drawChamferBox(ctx, x0, y0, pw, ph, 'rgba(5, 16, 20, 0.82)', sel > 0 ? 'rgba(255, 224, 96, 0.65)' : 'rgba(100, 205, 255, 0.48)', 7, 1.4);
  txt(ctx, `WINGMEN · ${aliveWs.length}기`, x0 + 10, y0 + 15, WING_COL, 'left', 11);
  const selLbl = sel === 0 ? `대상 ALL · [']전환` : `대상 #${sel} ${selWing.code.slice(0, 7)} · [']전환`;
  txt(ctx, selLbl, x0 + pw - 10, y0 + 15, sel > 0 ? '#ffea55' : '#9edcff', 'right', 10);

  // 데이터링크(DL) 실시간 연동 상태 바
  const ds = W.dlStats;
  const pDlInfo = (typeof getAircraftDatalink === 'function') ? getAircraftDatalink(P.ac) : { id: 'LINK16', name: 'Link-16', short: 'L16', color: '#54f0a0' };
  const dlLine = !ds
    ? `DL: ${pDlInfo.name}`
    : !ds.playerCanDl
      ? 'DL: OFF · 미탑재 기체 (자체 레이더 단독)'
      : `DL: ${ds.playerDlName} · 연동 ${ds.linked}/${ds.total}기${ds.mismatch > 0 ? ` (비호환 ${ds.mismatch})` : ''}`;
  const dlLineCol = (!ds || ds.playerCanDl)
    ? (ds && ds.linked === 0 && ds.total > 0 ? '#ff8a8a' : (ds ? ds.playerDlColor : pDlInfo.color))
    : '#9aa8b0';
  txtFit(ctx, dlLine, x0 + 10, y0 + 29, pw - 20, dlLineCol, 'left', 10, 8.5);

  const cmdItems = [
    { key: 'F1', ord: 'COVER', lbl: '호위' },
    { key: 'F2', ord: 'FOCUS', lbl: '집중' },
    { key: 'F3', ord: 'ENGAGE', lbl: '자유' },
    { key: 'F4', ord: 'HOLD', lbl: '대기' },
    { key: 'F6', ord: 'RTB', lbl: '귀환' },
  ];
  let ox = x0 + 9;
  for (const item of cmdItems) {
    const on = activeOrd === item.ord;
    txt(ctx, `[${item.key}]${item.lbl}`, ox, y0 + 44, on ? '#ffea55' : '#79a', 'left', 10);
    ox += 50;
  }

  shownWs.forEach((w, i) => {
    const coreIdx = core.indexOf(w);
    const isSel = sel > 0 && coreIdx === sel - 1;
    const ammo = w.isX40TlsUav
      ? `HP:${Math.ceil(w.hp)} TLS:${w.uavTls && w.uavTls.activeT > 0 ? 'ON' : '∞'}`
      : w.isUav45
        ? `HP:${Math.ceil(w.hp)} G:${w.st.gun}`
        : w.isCasWingman
          ? ((w.status === 'REARM' || w.status === 'REPAIR') ? `${Math.ceil(w.rearmT || 0)}s` : `C${w.st.cbu87 || 0} B${w.st.bomb || 0} M${w.st.agm || 0} R${w.st.rocket || 0}`)
          : w.isMultiRoleWingman
            ? `A${w.st.aim120 || 0} S${w.st.aim9 || 0} M${w.st.agm || 0} B${w.st.bomb || 0}`
            : ((w.st.aim7 || 0) > 0 && !(w.st.aim120 || 0) ? `F${w.st.aim7} S${w.st.aim9}` : `A${w.st.aim120 || 0} S${w.st.aim9 || 0}`);
    const slotPrefix = coreIdx >= 0 ? `${isSel ? '▶' : ''}${coreIdx + 1} ` : '';
    const wCompat = w.dlCompat;
    const wDlObj = (typeof getAircraftDatalink === 'function') ? getAircraftDatalink(w.ac || (w.isUav45 ? P.ac : 'f15')) : null;
    const dlTag = wCompat
      ? (wCompat.ok ? `[${wDlObj ? wDlObj.short : 'DL'}]` : (wCompat.code === 'MISMATCH' ? '[✕DL]' : '[—]'))
      : '';
    const nameTag = (slotPrefix + (w.squadLabel || w.code) + (dlTag ? ' ' + dlTag : '')).slice(0, 15);
    const indOrd = (!w.squadLabel && w.order) ? `·${WING_ORD_SHORT[w.order] || ''}` : '';
    const stTag = (WING_STATUS[w.status] || w.status) + indOrd;
    const isResupply = w.status === 'RTB' || w.status === 'DMG_RTB' || w.status === 'LAND' || w.status === 'REARM' || w.status === 'REPAIR' || w.status === 'TKOFF';
    const stCol = w.status === 'ENGAGE' ? '#7dff8a' : w.status === 'DMG_RTB' ? '#ff8844' : (w.status === 'REARM' || w.status === 'REPAIR') ? '#5ff0ff' : isResupply ? '#ffd24a' : '#8ab';
    if (isSel) {
      ctx.fillStyle = 'rgba(255, 234, 85, 0.12)';
      ctx.fillRect(x0 + 5, y0 + 52 + i * 16, pw - 10, 15);
    }
    txt(ctx, nameTag, x0 + 10, y0 + 64 + i * 16, isSel ? '#ffea55' : (w.status === 'ENGAGE' ? '#ffe878' : w.status === 'DMG_RTB' ? '#ff8844' : isResupply ? '#ffd24a' : '#bfe8ff'), 'left', 10);
    txtFit(ctx, `${stTag} [${ammo}]`, x0 + pw - 10, y0 + 64 + i * 16, pw - 108, stCol, 'right', 10, 8);
  });
  if (extraCnt > 0) {
    txt(ctx, `+ 지원 편대 ${extraCnt}기 교전 중 · 전체 명령 연동`, x0 + 10, y0 + 64 + shownWs.length * 16, '#8de4ff', 'left', 10);
  }
}

function drawRadar(ctx, W) {
  const P = W.player, R = P.radar, x0 = 16, y0 = VH - 175, w = 224, h = 155, RNG = 100000;
  const SAZ = (R.sensor === 'IRST' || typeof radarScopeAzDeg !== 'function') ? 60 : radarScopeAzDeg(P.ac);   // 화면 좌우 끝 = ±SAZ도
  if (W.mission === 5.5) {
    ctx.save();
    drawChamferBox(ctx, x0, y0, w, h, 'rgba(4, 18, 10, 0.88)', '#3c8', 9, 1.6);
    ctx.beginPath(); ctx.rect(x0 + 2, y0 + 2, w - 4, h - 4); ctx.clip();

    const mapSpan = 22000;
    const sc = (Math.min(w, h) * 0.5) / mapSpan;
    const cx = x0 + w * 0.5, cy = y0 + h * 0.58;
    const hf = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, 1], hr = [hf[2], 0, -hf[0]];
    const toMini = (wx, wz) => {
      const dx = wx - P.pos[0], dz = wz - P.pos[2];
      const rx = dx * hr[0] + dz * hr[2];
      const fz = dx * hf[0] + dz * hf[2];
      return [cx + rx * sc, cy - fz * sc];
    };

    ctx.strokeStyle = 'rgba(60, 180, 90, 0.18)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(cx, cy, mapSpan * 0.5 * sc, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(cx - w, cy); ctx.lineTo(cx + w, cy); ctx.moveTo(cx, cy - h); ctx.lineTo(cx, cy + h); ctx.stroke();

    const failCnt = (P && P.pal) ? P.pal.failCount : 0;
    const failMul = 1 + failCnt * 0.15;
    for (const g of W.ground) {
      if (!g.alive || g.kind !== 'sam') continue;
      const [sx, sy] = toMini(g.pos[0], g.pos[2]);
      const maxR = (g.baseDetectR || MISSION45.baseDetectRange) * failMul;
      const deg = Math.min(72, (g.coneDeg || MISSION45.coneDeg || 52) * failMul);
      const dy = Math.max(120, P.pos[1] - g.pos[1]);
      const curR = Math.min(maxR, 550 + dy * Math.tan(deg * D2R));
      ctx.fillStyle = 'rgba(255, 38, 38, 0.72)';
      ctx.beginPath(); ctx.arc(sx, sy, Math.max(4, curR * sc), 0, 7); ctx.fill();
      ctx.strokeStyle = 'rgba(255, 110, 90, 0.9)'; ctx.lineWidth = 1;
      ctx.stroke();
    }

    if (W.silo && W.silo.alive) {
      const [tx2, ty2] = toMini(W.silo.pos[0], W.silo.pos[2]);
      ctx.strokeStyle = '#ffea4a'; ctx.lineWidth = 2;
      ctx.strokeRect(tx2 - 5, ty2 - 5, 10, 10);
    }
    for (const e of W.escorts) {
      if (!e.alive) continue;
      const [ex, ey] = toMini(e.pos[0], e.pos[2]);
      ctx.fillStyle = '#ff9a3c';
      ctx.fillRect(ex - 2.5, ey - 2.5, 5, 5);
    }

    ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 7); ctx.lineTo(cx + 5, cy + 5); ctx.lineTo(cx, cy + 2); ctx.lineTo(cx - 5, cy + 5);
    ctx.closePath(); ctx.stroke();

    ctx.restore();
    txt(ctx, 'RADAR NET SCOPE (22km)', x0 + 10, y0 + 16, '#7dff8a', 'left', 11);
    return;
  }

  const isIrst = R.sensor === 'IRST', isOff = R.sensor === 'OFF';
  const rJamLvl = (!isIrst && !isOff && P._radarJamLevel > 0.10) ? P._radarJamLevel : 0;
  drawChamferBox(ctx, x0, y0, w, h, 'rgba(4, 18, 12, 0.84)', rJamLvl > 0 ? '#ff6a4a' : (isIrst ? '#d84' : 'rgba(90, 205, 135, 0.55)'), 9, 1.5);
  if (P.ac.noRadar) {
    txt(ctx, 'NO RADAR EQUIPPED', x0 + w / 2, y0 + h / 2 - 4, '#887', 'center', 13);
    txt(ctx, 'VISUAL / IR COMBAT ONLY', x0 + w / 2, y0 + h / 2 + 14, '#665', 'center', 11);
    return;
  }

  // B-Scope 재밍 스트로브 노이즈 & 허위 고스트 에코 (재밍 피격/간섭 시각화)
  if (rJamLvl > 0) {
    ctx.save();
    ctx.beginPath(); ctx.rect(x0 + 3, y0 + 3, w - 6, h - 6); ctx.clip();
    const azFrac = P._radarJamAzFrac;
    const isDirectional = azFrac != null;
    const strobeX = isDirectional ? (x0 + w * (0.5 + azFrac * 0.46)) : (x0 + w * 0.5);
    const halfSpan = isDirectional ? (14 + rJamLvl * 24) : (w * 0.48);
    // 수직 재밍 스트로브 밴드
    const grad = ctx.createLinearGradient(strobeX - halfSpan, 0, strobeX + halfSpan, 0);
    grad.addColorStop(0, 'rgba(255, 120, 40, 0)');
    grad.addColorStop(0.5, `rgba(255, 185, 65, ${(0.16 + 0.24 * rJamLvl).toFixed(2)})`);
    grad.addColorStop(1, 'rgba(255, 120, 40, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(strobeX - halfSpan, y0 + 4, halfSpan * 2, h - 8);
    // 깜빡이는 스노우 노이즈 & 허위 고스트 블립
    const dots = Math.floor(24 + rJamLvl * 48);
    const seedT = Math.floor(W.t * 24);
    for (let i = 0; i < dots; i++) {
      const h1 = ((seedT * 1103515245 + i * 12345) >>> 0) % 1000 / 1000;
      const h2 = ((seedT * 214013 + i * 2531011) >>> 0) % 1000 / 1000;
      const nx = strobeX + (h1 * 2 - 1) * halfSpan;
      const ny = y0 + 18 + h2 * (h - 24);
      ctx.fillStyle = i % 7 === 0 ? 'rgba(255, 225, 110, 0.85)' : 'rgba(255, 130, 75, 0.55)';
      ctx.fillRect(nx, ny, i % 7 === 0 ? 4 : 2, 2);
    }
    const jamLbl = P._radarJamKind === 'FRIENDLY' ? '⚠ ALLY JAM NOISE' : '⚠ ECM JAMMING';
    if (((W.t * 6) | 0) % 2 === 0) {
      txt(ctx, jamLbl, x0 + w - 8, y0 + 15, '#ff9e44', 'right', 10);
    }
    ctx.restore();
  }

  // 확산 중인 채프 구름: B-Scope 레이더에 종종 허위 표적(블립)으로 표시
  if (!isIrst && !isOff && W.decoys && W.decoys.length) {
    const fwdH = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, 1];
    const rgtH = [fwdH[2], 0, -fwdH[0]];
    const tickSeed = Math.floor(W.t * 5);
    ctx.save();
    ctx.beginPath(); ctx.rect(x0 + 3, y0 + 3, w - 6, h - 6); ctx.clip();
    for (let ci = 0; ci < W.decoys.length; ci++) {
      const d = W.decoys[ci];
      if (!d.alive || d.type !== 'chaff' || (d.spreadR || 0) < 16) continue;
      // 간헐적 깜빡임으로 레이더 허위 에코 연출
      if (((tickSeed + ci * 7) % 3) === 0) continue;
      const rel = V.sub(d.pos, P.pos);
      const distC = V.len(rel);
      if (distC < 120 || distC > RNG * 0.75) continue;
      const az = Math.atan2(rel[0] * rgtH[0] + rel[2] * rgtH[2], rel[0] * fwdH[0] + rel[2] * fwdH[2]);
      if (Math.abs(az) > SAZ * D2R) continue;
      const cx2 = x0 + w * (0.5 + (az / (SAZ * D2R)) * 0.46);
      const cy2 = y0 + h - 8 - (distC / RNG) * (h - 20);
      ctx.fillStyle = 'rgba(130, 255, 165, 0.72)';
      ctx.fillRect(cx2 - 3, cy2 - 2, 6, 4);
      ctx.fillStyle = 'rgba(255, 220, 110, 0.55)';
      ctx.fillRect(cx2 - 5, cy2 - 1, 10, 2);
    }
    ctx.restore();
  }

  // B-Scope 격자 및 중앙 방위선
  ctx.strokeStyle = isIrst ? 'rgba(220,140,60,0.20)' : 'rgba(80,200,120,0.20)';
  ctx.lineWidth = 1;
  for (let k = 1; k < 4; k++) {
    ctx.beginPath(); ctx.moveTo(x0 + 6, y0 + h * k / 4); ctx.lineTo(x0 + w - 6, y0 + h * k / 4); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(x0 + w / 2, y0 + 20); ctx.lineTo(x0 + w / 2, y0 + h - 4); ctx.stroke();
  if (typeof drawPassiveScope === 'function') drawPassiveScope(ctx, W, { x0, y0, w, h, RNG, SAZ });   // 수동 항적 · L밴드 방위
  const sideArr = !isOff && !isIrst ? RADAR_SIDE_ARRAY[P.ac.key] : null;
  if (sideArr) {
    // 측면 배열: 정면 창 경계선
    const half = (w / 2 - 10) / SAZ, L = getRadarScanLimits(P.ac);
    ctx.save(); ctx.strokeStyle = 'rgba(141,228,255,0.4)'; ctx.setLineDash([3, 5]); ctx.lineWidth = 1;
    for (const edge of [-L.az, L.az]) { const xx = x0 + w / 2 + edge * half; ctx.beginPath(); ctx.moveTo(xx, y0 + 22); ctx.lineTo(xx, y0 + h - 4); ctx.stroke(); }
    ctx.restore();
  }
  if (!isOff && !isIrst && typeof isMovableRadarAc === 'function' && isMovableRadarAc(P.ac)) {
    // 가동 안테나: 현재 전자주사 창(±60°)의 좌우 경계와 안테나 위치
    const ant = R.antAz || 0, half = (w / 2 - 10) / SAZ;
    ctx.save(); ctx.strokeStyle = 'rgba(141,228,255,0.65)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1.2;
    for (const e of [ant - RADAR_GIMBAL_WINDOW_DEG, ant + RADAR_GIMBAL_WINDOW_DEG]) {
      const xx = x0 + w / 2 + clamp(e, -SAZ, SAZ) * half;
      ctx.beginPath(); ctx.moveTo(xx, y0 + 22); ctx.lineTo(xx, y0 + h - 4); ctx.stroke();
    }
    ctx.restore();
    const a = Math.round(ant);
    txt(ctx, (R.sweep ? 'ANT SWEEP ' : 'ANT ') + (a === 0 ? 'CTR' : (a > 0 ? 'R' : 'L') + Math.abs(a) + '°') + ' / ±' + SAZ + '° [O]', x0 + w / 2, y0 + 29, '#8de4ff', 'center', 9.5);
  }

  if (isOff) {
    txt(ctx, 'RADAR OFF [EMCON]', x0 + 10, y0 + 16, '#aaa', 'left', 11);
    txt(ctx, 'SILENT RUNNING', x0 + w / 2, y0 + h / 2 - 2, '#889', 'center', 13);
    txt(ctx, 'DL 표적만 표시 (I키 ON)', x0 + w / 2, y0 + h / 2 + 16, '#6cf', 'center', 11);
  } else if (isIrst) {
    txt(ctx, `IRST ${R.mode} [PASSIVE IR]`, x0 + 10, y0 + 16, '#fa5', 'left', 11);
  } else {
    const twsMaxScope = (typeof getTwsSalvoMax === 'function') ? getTwsSalvoMax(P.ac) : (P.ac.twsSalvoMax || 0);
    const twsHdr = (P.twsSalvo && twsMaxScope >= 2) ? ` [TWS-AUTO×${twsMaxScope}]` : '';
    const _bModeLbl = (R.mode === 'STT' && typeof getSttModeLabel === 'function') ? getSttModeLabel(R.sttSet.length) : R.mode;
    const _gmtiHdr = (P.gmtiLock && P.gmtiLock.alive) ? ' [GMTI]' : '';
    txt(ctx, `B-SCOPE ${_bModeLbl}${maxStt(P) > 1 && R.mode === 'STT' ? ' ' + R.sttSet.length + '/' + maxStt(P) : ''}${twsHdr}${_gmtiHdr} · 100km`, x0 + 10, y0 + 16, P.twsSalvo ? '#55ffff' : HG, 'left', 11);
  }

  const st = R.tgt && R.tracks[R.tgt];
  if (!isOff && st && st.e.alive) {
    const rel0 = V.sub(V.madd(st.pos, st.vel, st.age), P.pos), ang0 = V.angle(rel0, P.f) * R2D;
    txt(ctx, `${ang0.toFixed(0)}°`, x0 + w - 10, y0 + 16, ang0 > 50 ? '#fa4' : (isIrst ? '#fa5' : HG), 'right', 11);
  }
  const twsRankScope = new Map();
  if (P.twsSalvo && typeof getTwsSalvoTargets === 'function') {
    getTwsSalvoTargets(W, P).forEach((ent, idx) => { if (ent && ent.id != null) twsRankScope.set(ent.id, idx + 1); });
  }
  if (!isOff) {
    for (const tr of Object.values(R.tracks)) {
      if (!tr.e.alive || tr.age > 8 || (R.mode === 'STT' && maxStt(P) === 1 && !P.ac.sttPeriphery && R.tgt !== tr.e.id)) continue;
      const est = V.madd(tr.pos, tr.vel, tr.age), rel = V.sub(est, P.pos), d = V.len(rel);
      const hf = V.norm([P.f[0], 0, P.f[2]]), hr = [hf[2], 0, -hf[0]];
      const az = Math.atan2(V.dot(rel, hr), V.dot(rel, hf)) * R2D; if (Math.abs(az) > SAZ || (!isIrst && d > RNG)) continue;
      const x = x0 + w / 2 + (az / SAZ) * (w / 2 - 10);
      const lrfD = isIrst && typeof lrfRanging === 'function' && lrfRanging(P, tr.e);
      const y = isIrst && !lrfD ? (y0 + h * 0.54) : (y0 + h - 6 - Math.min(1, d / RNG) * (h - 26));
      const stale = tr.age > 2.5, sel = R.tgt === tr.e.id, tIdx = twsRankScope.get(tr.e.id) || 0;
      ctx.fillStyle = tIdx > 0 ? '#55ffff' : sel ? '#ffea55' : stale ? 'rgba(255,170,80,0.45)' : (isIrst ? '#fa5' : HG);
      if (stale) txt(ctx, '?', x, y + 4, ctx.fillStyle, 'center', 13);
      else if (isIrst) ctx.fillRect(x - 2, y - 10, 4, 20);
      else ctx.fillRect(x - 3, y - 3, tr.e.kind === 'bomber' ? 8 : 6, 6);
      if (sel) { ctx.strokeStyle = '#ffea55'; ctx.lineWidth = 1.5; ctx.strokeRect(x - 7, y - (isIrst ? 12 : 7), 14, isIrst ? 24 : 14); }
      if (tIdx > 0) {
        ctx.strokeStyle = '#55ffff'; ctx.lineWidth = 1.2; ctx.strokeRect(x - 6, y - 6, 12, 12);
        txt(ctx, `T${tIdx}`, x + 8, y - 3, '#55ffff', 'left', 9);
      }
    }
  }
  for (const l of linkOnly(W)) {
    const age = W.t - l.t, est = V.madd(l.pos, l.vel, age), rel = V.sub(est, P.pos), d = V.len(rel);
    const hf = V.norm([P.f[0], 0, P.f[2]]), hr = [hf[2], 0, -hf[0]], az = Math.atan2(V.dot(rel, hr), V.dot(rel, hf)) * R2D; if (Math.abs(az) > SAZ || d > RNG) continue;
    const x = x0 + w / 2 + (az / SAZ) * (w / 2 - 10), y = y0 + h - 6 - (d / RNG) * (h - 26), sel = R.tgt === l.e.id;
    ctx.strokeStyle = sel ? '#ffea55' : '#6cf'; ctx.lineWidth = 1.5; octagon(ctx, x, y, 5); ctx.stroke();
  }
  if (W.isMultiplayer && W.mpMatch) {
    const hf = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, -1], hr = [hf[2], 0, -hf[0]];
    if (Array.isArray(W.mpMatch.zones) && W.mpMatch.zones.length) {
      for (const z of W.mpMatch.zones) {
        const rel = V.sub(z.pos, P.pos), d = Math.hypot(rel[0], rel[2]);
        const az = Math.atan2(rel[0] * hr[0] + rel[2] * hr[2], rel[0] * hf[0] + rel[2] * hf[2]) * R2D;
        if (Math.abs(az) > SAZ + 2 || d > RNG) continue;
        const zx = x0 + w / 2 + (az / SAZ) * (w / 2 - 10);
        const zy = y0 + h - 6 - (d / RNG) * (h - 26);
        const zCol = z.contested ? '#ffea55' : z.owner === 'BLUE' ? '#4da6ff' : z.owner === 'RED' ? '#ff4a5a' : '#dcebe4';
        ctx.strokeStyle = zCol; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(zx, zy, 8, 0, Math.PI * 2); ctx.stroke();
        txt(ctx, z.id, zx, zy + 3.5, zCol, 'center', 9.5);
      }
    }
    if (W.mpMatch.mode === 'CAPITAL_CONQUEST' && W.mpMatch.conquest) {
      const cq = W.mpMatch.conquest;
      const plotObj = (pos, sym, col, isCircle) => {
        if (!pos) return;
        const rel = V.sub(pos, P.pos), d = Math.hypot(rel[0], rel[2]);
        const az = Math.atan2(rel[0] * hr[0] + rel[2] * hr[2], rel[0] * hf[0] + rel[2] * hf[2]) * R2D;
        if (Math.abs(az) > SAZ + 2 || d > RNG) return;
        const ox = x0 + w / 2 + (az / SAZ) * (w / 2 - 10);
        const oy = y0 + h - 6 - (d / RNG) * (h - 26);
        ctx.strokeStyle = col; ctx.lineWidth = 1.6;
        if (isCircle) {
          ctx.beginPath(); ctx.arc(ox, oy, 8, 0, Math.PI * 2); ctx.stroke();
        } else {
          ctx.strokeRect(ox - 6, oy - 6, 12, 12);
        }
        txt(ctx, sym, ox, oy + 3.5, col, 'center', 9);
      };
      const rs = cq.radarSite;
      if (rs) {
        const rCol = rs.contested ? '#ffea55' : rs.owner === 'BLUE' ? '#4da6ff' : rs.owner === 'RED' ? '#ff5c6c' : '#dcebe4';
        plotObj(rs.pos, 'R', rCol, true);
      }
      if (cq.bases && cq.bases.BLUE) plotObj(cq.bases.BLUE.pos, 'B', '#4da6ff', false);
      if (cq.bases && cq.bases.RED) plotObj(cq.bases.RED.pos, 'H', '#ff5c6c', false);
    }
  }
}

function drawRwrSpo15(ctx, W) {
  const bw = 180, bh = 212;
  const bx = VW - bw - 14, by = VH - bh - 12;
  const cx = bx + bw / 2, cy = by + 84;
  const rwr = W.rwr || [];

  // 주위협 1기 선정 (미사일 발사 > STT 록온 > 최고 신호강도 RWS)
  const scoreOf = (it) => {
    if (it.missile && !it.irMissile) return 3000 + (it.pwr || 0) * 1000 - (it.d || 0) * 0.001;
    if (!it.missile && it.mode === 'STT') return 2000 + (it.pwr || 0) * 1000 - (it.d || 0) * 0.001;
    if (!it.missile) return 1000 + (it.pwr || 0) * 1000 - (it.d || 0) * 0.001;
    return 0;
  };
  let primary = null, bestScore = 0;
  for (let i = 0; i < rwr.length; i++) {
    const it = rwr[i];
    if (it.irMissile && it.maws) continue; // SPO-15LM은 레이더 경보 계기
    const sc = scoreOf(it);
    if (sc > bestScore) { bestScore = sc; primary = it; }
  }
  const hasRadarLaunch = rwr.some((it) => it.missile && !it.irMissile);
  const launchBlink = hasRadarLaunch && (((W.t * 6) | 0) % 2 === 0);

  // 방위각 -> SPO-15LM 이산 램프 구간 매핑 (L/R 10,30,50,90 + 후방 좌/우)
  const sectorKeys = (brgRad) => {
    let deg = ((brgRad * R2D) % 360 + 540) % 360 - 180; // [-180, +180]
    const abs = Math.abs(deg);
    const side = deg < 0 ? 'L' : 'R';
    if (abs <= 5) return ['L10', 'R10'];
    if (abs <= 15) return [side + '10'];
    if (abs <= 22) return [side + '10', side + '30'];
    if (abs <= 38) return [side + '30'];
    if (abs <= 44) return [side + '30', side + '50'];
    if (abs <= 65) return [side + '50'];
    if (abs <= 75) return [side + '50', side + '90'];
    if (abs <= 105) return [side + '90'];
    if (abs >= 165) return ['LR', 'RR'];
    return [side + 'R'];
  };

  const primLamps = new Set(primary ? sectorKeys(primary.brg || 0) : []);
  const secLamps = new Set();
  const activeCats = new Set();
  for (let i = 0; i < rwr.length; i++) {
    const it = rwr[i];
    if (it.irMissile && it.maws) continue;
    const cat = it.cat || (it.code === 'S' ? 'X' : 'П');
    activeCats.add(cat);
    if (it !== primary) {
      for (const k of sectorKeys(it.brg || 0)) secLamps.add(k);
    }
  }
  const primCat = primary ? (primary.cat || (primary.code === 'S' ? 'X' : 'П')) : null;

  const dialPt = (degCw, rad) => {
    const a = degCw * D2R;
    return [cx + Math.sin(a) * rad, cy - Math.cos(a) * rad];
  };

  ctx.save();

  // 무광 흑요석 계기 하우징 (둥근 모서리 + 코너 볼트)
  const rCorn = 12;
  ctx.beginPath();
  ctx.moveTo(bx + rCorn, by);
  ctx.lineTo(bx + bw - rCorn, by);
  ctx.quadraticCurveTo(bx + bw, by, bx + bw, by + rCorn);
  ctx.lineTo(bx + bw, by + bh - rCorn);
  ctx.quadraticCurveTo(bx + bw, by + bh, bx + bw - rCorn, by + bh);
  ctx.lineTo(bx + rCorn, by + bh);
  ctx.quadraticCurveTo(bx, by + bh, bx, by + bh - rCorn);
  ctx.lineTo(bx, by + rCorn);
  ctx.quadraticCurveTo(bx, by, bx + rCorn, by);
  ctx.closePath();
  ctx.fillStyle = 'rgba(7, 10, 12, 0.94)';
  ctx.fill();
  ctx.strokeStyle = launchBlink ? '#ff3a3a' : 'rgba(92, 108, 114, 0.72)';
  ctx.lineWidth = launchBlink ? 2.2 : 1.5;
  ctx.stroke();

  // 미세 계기 식별 각인
  txt(ctx, 'СПО-15', bx + 9, by + 13, 'rgba(130, 146, 152, 0.55)', 'left', 8);

  // [G] 중앙 미사일 발사 적색 점멸 원반 (자함 실루엣 배면, shadowBlur 없이 경량 글로우 링 사용)
  if (launchBlink) {
    ctx.beginPath();
    ctx.arc(cx, cy, 32, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 34, 34, 0.28)';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(cx, cy, 27, 0, Math.PI * 2);
  ctx.fillStyle = launchBlink ? '#ff2222' : (hasRadarLaunch ? 'rgba(120, 22, 22, 0.55)' : 'rgba(52, 16, 16, 0.34)');
  ctx.fill();

  // [D] 주위협 상대 신호강도 링 (15개 캡슐 세그먼트, 자함 마커 E에서 시계방향 점등)
  const litSegs = primary ? clamp(Math.round((primary.pwr || 0.2) * 15), 1, 15) : 0;
  const rPwr = 39;
  ctx.lineCap = 'round';
  for (let k = 0; k < 15; k++) {
    const midDeg = (k - 7) * 21; // -147°(좌하단) -> 0°(상단) -> +147°(우하단)
    const a0 = (midDeg - 6.8 - 90) * D2R;
    const a1 = (midDeg + 6.8 - 90) * D2R;
    const on = k < litSegs;
    if (on) {
      ctx.beginPath();
      ctx.arc(cx, cy, rPwr, a0, a1);
      ctx.lineWidth = 9.5;
      ctx.strokeStyle = 'rgba(255, 224, 51, 0.22)';
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(cx, cy, rPwr, a0, a1);
    ctx.lineWidth = 6.2;
    ctx.strokeStyle = on ? '#ffe033' : '#353b3f';
    ctx.stroke();
  }
  ctx.lineCap = 'butt';

  // [E] 자함 기준 마커 (좌하단 신호강도 시작점 황색 소형 삼각형)
  const [ex, ey] = dialPt(-160, 41);
  ctx.fillStyle = '#ffe033';
  ctx.beginPath();
  ctx.moveTo(ex - 4.5, ey - 3.5);
  ctx.lineTo(ex + 4.5, ey - 1.5);
  ctx.lineTo(ex - 1.5, ey + 5);
  ctx.closePath();
  ctx.fill();

  // [A] 상단 전원 표시등 (황색 사다리꼴)
  ctx.fillStyle = '#ffd24a';
  ctx.beginPath();
  ctx.moveTo(cx - 2.5, cy - 61);
  ctx.lineTo(cx + 2.5, cy - 61);
  ctx.lineTo(cx + 4.2, cy - 50);
  ctx.lineTo(cx - 4.2, cy - 50);
  ctx.closePath();
  ctx.fill();

  // 중앙 흰색 테두리 자함 실루엣 (Su-27/MiG-29형)
  ctx.fillStyle = '#06080a';
  ctx.strokeStyle = '#eef4f6';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 47);          // 기수 첨단
  ctx.lineTo(cx + 4.2, cy - 30);
  ctx.lineTo(cx + 5.5, cy - 15);
  ctx.lineTo(cx + 22, cy + 5);      // 우측 주익
  ctx.lineTo(cx + 21, cy + 12);
  ctx.lineTo(cx + 6.5, cy + 12);
  ctx.lineTo(cx + 5, cy + 20);
  ctx.lineTo(cx + 12, cy + 31);     // 우측 수평미익
  ctx.lineTo(cx + 10.5, cy + 36);
  ctx.lineTo(cx + 3.2, cy + 30);
  ctx.lineTo(cx, cy + 33);
  ctx.lineTo(cx - 3.2, cy + 30);
  ctx.lineTo(cx - 10.5, cy + 36);   // 좌측 수평미익
  ctx.lineTo(cx - 12, cy + 31);
  ctx.lineTo(cx - 5, cy + 20);
  ctx.lineTo(cx - 6.5, cy + 12);
  ctx.lineTo(cx - 21, cy + 12);     // 좌측 주익
  ctx.lineTo(cx - 22, cy + 5);
  ctx.lineTo(cx - 5.5, cy - 15);
  ctx.lineTo(cx - 4.2, cy - 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // [F] 주위협 상대 고도 반구 (상단 B = 높음, 하단 H = 낮음, 동시 점등 = 동일 고도 ±350m)
  const dy = primary ? (primary.dy || 0) : 0;
  const highOn = !!(primary && dy >= -350);
  const lowOn = !!(primary && dy <= 350);
  const rEl = 11.2, elY = cy + 1;
  // 상단 반원 B
  ctx.beginPath();
  ctx.arc(cx, elY - 1.2, rEl, Math.PI, 0, false);
  ctx.closePath();
  ctx.fillStyle = highOn ? '#ffe033' : '#262c30';
  ctx.fill();
  txt(ctx, 'B', cx, elY - 3, highOn ? '#090b0c' : '#5c666b', 'center', 9);
  // 하단 반원 H
  ctx.beginPath();
  ctx.arc(cx, elY + 1.2, rEl, 0, Math.PI, false);
  ctx.closePath();
  ctx.fillStyle = lowOn ? '#ffe033' : '#262c30';
  ctx.fill();
  txt(ctx, 'H', cx, elY + 10, lowOn ? '#090b0c' : '#5c666b', 'center', 9);

  // [B] 전방 주위협 방위 램프 (좌·우 10, 30, 50, 90) & [C] 내측 부위협 녹색 점등
  const fwdLamps = [
    { key: 'L10', deg: -17, lbl: '10' }, { key: 'R10', deg: 17, lbl: '10' },
    { key: 'L30', deg: -43, lbl: '30' }, { key: 'R30', deg: 43, lbl: '30' },
    { key: 'L50', deg: -69, lbl: '50' }, { key: 'R50', deg: 69, lbl: '50' },
    { key: 'L90', deg: -98, lbl: '90' }, { key: 'R90', deg: 98, lbl: '90' },
  ];
  for (const lm of fwdLamps) {
    // 외곽 주위협 원형 램프 (B)
    const [px, py] = dialPt(lm.deg, 67);
    const pOn = primLamps.has(lm.key);
    if (pOn) {
      ctx.beginPath();
      ctx.arc(px, py, 14.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 224, 51, 0.25)';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(px, py, 11, 0, Math.PI * 2);
    ctx.fillStyle = pOn ? '#ffe033' : '#3a4044';
    ctx.fill();
    txt(ctx, lm.lbl, px, py + 3.5, pOn ? '#07090a' : '#15191b', 'center', 10);

    // 내측 부위협 녹색 LED (C)
    const [sx, sy] = dialPt(lm.deg, 51.5);
    const sOn = secLamps.has(lm.key);
    if (sOn) {
      ctx.beginPath();
      ctx.arc(sx, sy, 6.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(57, 230, 90, 0.28)';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(sx, sy, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = sOn ? '#39e65a' : '#2c3337';
    ctx.fill();
  }

  // [H] 후방 위협 표시등 (좌/우 삼각등 = 주위협, 내측 소형 점 = 부위협)
  const rearSpecs = [
    { key: 'LR', x: cx - 47, y: cy + 56, sx: cx - 33, sy: cy + 42, dir: -1 },
    { key: 'RR', x: cx + 47, y: cy + 56, sx: cx + 33, sy: cy + 42, dir: 1 },
  ];
  for (const rs of rearSpecs) {
    const pOn = primLamps.has(rs.key);
    if (pOn) {
      ctx.beginPath();
      ctx.arc(rs.x, rs.y, 14.5, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255, 224, 51, 0.25)';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(rs.x, rs.y, 11, 0, Math.PI * 2);
    ctx.fillStyle = pOn ? '#ffe033' : '#3a4044';
    ctx.fill();
    // 삼각형 화살표 (좌 ◁ / 우 ▷)
    ctx.strokeStyle = pOn ? '#080a0c' : '#14181a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(rs.x + rs.dir * 5.5, rs.y);
    ctx.lineTo(rs.x - rs.dir * 4.5, rs.y - 5.5);
    ctx.lineTo(rs.x - rs.dir * 4.5, rs.y + 5.5);
    ctx.closePath();
    ctx.stroke();

    // 후방 부위협 녹색 LED
    const sOn = secLamps.has(rs.key);
    if (sOn) {
      ctx.beginPath();
      ctx.arc(rs.sx, rs.sy, 6.2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(57, 230, 90, 0.28)';
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(rs.sx, rs.sy, 3.6, 0, Math.PI * 2);
    ctx.fillStyle = sOn ? '#39e65a' : '#2c3337';
    ctx.fill();
  }

  // [I] 하단 위협 종류 6열 (П:전투기 / З:장거리 / X:중거리 / H:단거리 / F:조기경보 / C:AWACS)
  const cats = ['П', 'З', 'X', 'H', 'F', 'C'];
  const colW = (bw - 20) / 6;
  const pillY = by + bh - 37;
  const charY = by + bh - 12;
  for (let i = 0; i < cats.length; i++) {
    const c = cats[i];
    const colCx = bx + 10 + colW * (i + 0.5);
    const isPrimCat = primCat === c;
    const isAnyCat = activeCats.has(c);

    // 상단 주위협 황색 캡슐 바
    const pw = 21, ph = 9, pr = 4.5;
    const px0 = colCx - pw / 2;
    if (isPrimCat) {
      ctx.fillStyle = 'rgba(255, 224, 51, 0.24)';
      ctx.fillRect(px0 - 2.5, pillY - 2.5, pw + 5, ph + 5);
    }
    ctx.beginPath();
    ctx.moveTo(px0 + pr, pillY);
    ctx.lineTo(px0 + pw - pr, pillY);
    ctx.arcTo(px0 + pw, pillY, px0 + pw, pillY + pr, pr);
    ctx.arcTo(px0 + pw, pillY + ph, px0 + pw - pr, pillY + ph, pr);
    ctx.lineTo(px0 + pr, pillY + ph);
    ctx.arcTo(px0, pillY + ph, px0, pillY + pr, pr);
    ctx.arcTo(px0, pillY, px0 + pr, pillY, pr);
    ctx.closePath();
    ctx.fillStyle = isPrimCat ? '#ffe033' : '#3a4044';
    ctx.fill();

    // 하단 녹색 키릴 위협 종류 문자
    txt(ctx, c, colCx, charY, isAnyCat ? '#39e65a' : '#5e686d', 'center', 13);
  }

  ctx.restore();
}

function drawRwrWestAnalog(ctx, W, rwrSpec) {
  const cx = VW - 105, cy = VH - 102, r = 74;
  ctx.save();
  ctx.fillStyle = 'rgba(4, 22, 10, 0.90)';
  ctx.beginPath(); ctx.arc(cx, cy, r + 8, 0, 7); ctx.fill();
  const hasMsl = W.rwr.some((it) => it.missile);
  const hasStt = W.rwr.some((it) => it.mode === 'STT');
  ctx.strokeStyle = hasMsl ? '#ff5544' : hasStt ? '#f2c84b' : '#48d870';
  ctx.lineWidth = hasMsl ? 2.4 : 1.8;
  ctx.beginPath(); ctx.arc(cx, cy, r + 8, 0, 7); ctx.stroke();

  // 구형 인광 녹색 동심원 & 15° 양자화 방위 눈금
  ctx.strokeStyle = 'rgba(72, 216, 112, 0.22)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.48, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); ctx.stroke();
  for (let a = 0; a < 360; a += 15) {
    const rad = a * D2R;
    const inner = (a % 45 === 0) ? r - 5 : r - 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(rad) * inner, cy - Math.cos(rad) * inner);
    ctx.lineTo(cx + Math.sin(rad) * (r + 5), cy - Math.cos(rad) * (r + 5));
    ctx.stroke();
  }

  // 중앙 십자 표적점
  ctx.strokeStyle = 'rgba(72, 216, 112, 0.72)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(cx, cy, 4, 0, 7); ctx.stroke();

  txt(ctx, (rwrSpec && rwrSpec.short) || 'ALR-46', cx, cy - r + 14, '#64f08a', 'center', 10);
  txt(ctx, 'NO-ID · 15°', cx, cy + r - 6, 'rgba(100, 240, 138, 0.58)', 'center', 8.5);

  const blink = ((W.t * 5) | 0) % 2 === 0;
  for (const it of W.rwr) {
    const rr = it.missile ? r * 0.42 : r * (0.54 + 0.36 * Math.min(it.d / 55000, 1));
    const x = cx + Math.sin(it.brg) * rr, y = cy - Math.cos(it.brg) * rr;
    if (it.missile) {
      ctx.strokeStyle = 'rgba(255, 90, 70, 0.75)'; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke();
      if (blink) {
        ctx.strokeStyle = '#ff5544'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.stroke();
        txt(ctx, 'M', x, y + 4, '#ff7766', 'center', 11);
      }
      continue;
    }
    if (it.mode === 'STT') {
      ctx.strokeStyle = 'rgba(242, 200, 75, 0.55)'; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke();
      if (!blink) continue;
    }
    // 구형 아날로그: 기종 미식별 스트로브 ('A'=공중, 'S'=SAM/함정)
    const sym = it.code === 'S' ? 'S' : 'A';
    const col = it.mode === 'STT' ? '#f2e06b' : '#58e87e';
    ctx.strokeStyle = col; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.moveTo(cx + Math.sin(it.brg) * 10, cy - Math.cos(it.brg) * 10); ctx.lineTo(x, y); ctx.stroke();
    txt(ctx, sym, x, y + 4, col, 'center', 11);
  }
  ctx.restore();
}

function drawRwr(ctx, W) {
  const pac = W && W.player && W.player.ac;
  const rwrSpec = (pac && typeof getAircraftRwrSpec === 'function') ? getAircraftRwrSpec(pac) : null;
  if (rwrSpec && (rwrSpec.type === 'NONE' || rwrSpec.noRwr)) {
    return;
  }
  if (pac && typeof isSpo15Active === 'function' && isSpo15Active(pac)) {
    drawRwrSpo15(ctx, W);
    return;
  }
  if (rwrSpec && rwrSpec.type === 'WEST_ANALOG') {
    drawRwrWestAnalog(ctx, W, rwrSpec);
    return;
  }
  const cx = VW - 105, cy = VH - 102, r = 74;
  ctx.save();
  ctx.fillStyle = 'rgba(4, 18, 12, 0.84)';
  ctx.beginPath(); ctx.arc(cx, cy, r + 8, 0, 7); ctx.fill();
  const hasMsl = W.rwr.some((it) => it.missile);
  const hasStt = W.rwr.some((it) => it.mode === 'STT');
  ctx.strokeStyle = hasMsl ? '#ff3a3a' : hasStt ? '#ffaa33' : 'rgba(90, 205, 135, 0.6)';
  ctx.lineWidth = hasMsl ? 2.2 : 1.6;
  ctx.beginPath(); ctx.arc(cx, cy, r + 8, 0, 7); ctx.stroke();

  // 동심원 & 십자선 & 30도 방위 눈금
  ctx.strokeStyle = 'rgba(80, 200, 120, 0.24)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, r * 0.52, 0, 7); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); ctx.stroke();
  for (let a = 0; a < 360; a += 30) {
    const rad = a * D2R;
    ctx.beginPath();
    ctx.moveTo(cx + Math.sin(rad) * (r - 2), cy - Math.cos(rad) * (r - 2));
    ctx.lineTo(cx + Math.sin(rad) * (r + 6), cy - Math.cos(rad) * (r + 6));
    ctx.stroke();
  }

  // 중앙 내 기체 미니 실루엣
  ctx.strokeStyle = 'rgba(125, 255, 138, 0.65)'; ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 8); ctx.lineTo(cx, cy + 7);
  ctx.moveTo(cx - 8, cy + 1); ctx.lineTo(cx + 8, cy + 1);
  ctx.moveTo(cx - 4, cy + 6); ctx.lineTo(cx + 4, cy + 6);
  ctx.stroke();

  const isL150 = !!(pac && typeof isRussianDigitalRwr === 'function' && isRussianDigitalRwr(pac));
  const rwrTitle = (rwrSpec && rwrSpec.short) || (isL150 ? 'L-150' : 'RWR');
  txt(ctx, rwrTitle, cx, cy - r + 14, isL150 ? 'rgba(102, 224, 255, 0.85)' : 'rgba(125,255,138,0.75)', 'center', 9.5);
  const blink = ((W.t * 5) | 0) % 2 === 0;
  for (const it of W.rwr) {
    const rr = it.missile ? r * 0.44 : r * (0.52 + 0.44 * Math.min(it.d / 60000, 1));
    const x = cx + Math.sin(it.brg) * rr, y = cy - Math.cos(it.brg) * rr;
    if (it.missile) {
      ctx.strokeStyle = 'rgba(255, 60, 60, 0.65)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke();
      if (blink) {
        ctx.fillStyle = it.irMissile ? '#ff9a3c' : '#ff3333';
        ctx.beginPath(); ctx.arc(x, y, 10, 0, 7); ctx.fill();
        txt(ctx, it.irMissile ? 'IR' : 'M', x, y + 4, '#fff', 'center', 11);
      }
      continue;
    }
    if (it.mode === 'STT') {
      ctx.strokeStyle = 'rgba(255, 220, 80, 0.38)'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke();
      if (!blink) continue;
    }
    const col = it.mode === 'RWS' ? 'rgba(125,255,138,0.55)' : it.mode === 'STT' ? '#ffea55' : HG;
    ctx.strokeStyle = col; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(x, y - 11); ctx.lineTo(x + 11, y); ctx.lineTo(x, y + 11); ctx.lineTo(x - 11, y); ctx.closePath(); ctx.stroke();
    txt(ctx, it.code, x, y + 4, col, 'center', 11);
  }
  ctx.restore();
}

function deathHint(c) {
  if (/SAM/.test(c) && !/공대지/.test(c)) return '대응: RWR S 점멸(록온) 시 지형 뒤로 숨거나 AGL 15m 이하로 저공, 빔 기동 + 채프, 발사 후 급선회';
  if (/AAG/.test(c)) return '대응: 대공포(4.5km)는 직선 비행에 맞는다 - 접근·이탈 시 계속 기동, 폭탄 투하 후 즉시 이탈';
  if (/공대지/.test(c)) return '대응: 폭탄 낙하 지점(CCIP)을 표적 중심에 맞춰 투하, 기총(key 4)으로 잔여 표적 처리';
  if (/SARH/.test(c)) return '대응: 적 레이더 락(STT)을 빔 기동(미사일 방위 90°)+채프로 끊을 것';
  if (/ARH/.test(c)) return '대응: 7km 내 능동화 전에 빔 기동+채프, 지형 활용 (능동화 후에도 정밀 빔 가능)';
  if (/\(IR\)/.test(c)) return '대응: 플레어 사출 + 미사일 직각 급선회';
  if (/기총/.test(c)) return '대응: 폭격기 후방 터릿(1.8km) / 호위기 근접 시 이탈';
  if (/CRASH/.test(c)) return `대응: 접지 조건 - 기어 다운, 강하율 ≤${LAND_LIM.maxSink}m/s, 속도 ≤${(LAND_LIM.maxSpeed * 1.944).toFixed(0)}kt, 비행장 구역`;
  if (/과G/.test(c)) return '대응: FCS ON 유지 (V키)';
  return '';
}

function drawOverlay(ctx, W) {
  if (!W || !W.over || W.isMultiplayer) return;
  W.debriefHits = [];
  ctx.fillStyle = 'rgba(5, 10, 14, 0.86)'; ctx.fillRect(0, 0, VW, VH);
  if (W.over === 'BRANCH_ESF') {
    const bw = Math.min(820, VW - 36), bh = Math.min(430, VH - 36);
    const bx = (VW - bw) / 2, by = (VH - bh) / 2;
    drawChamferBox(ctx, bx, by, bw, bh, 'rgba(14, 10, 10, 0.96)', '#ff8c42', 12, 2.4);
    txtFit(ctx, 'EMERGENCY EJECTION — TIMELINE SHIFT [01:20]', VW / 2, by + 44, bw - 48, '#ff9a4a', 'center', 24, 14);
    txtFit(ctx, `착륙 미완수 (${W.deathCause || '비상 탈출'})  ·  동일 시각 반대편 전선으로 시점 전환`, VW / 2, by + 72, bw - 56, '#ffd89a', 'center', 14, 10);

    drawChamferBox(ctx, bx + 28, by + 96, bw - 56, 212, 'rgba(24, 16, 14, 0.90)', 'rgba(255, 140, 66, 0.45)', 8, 1.4);
    const lines = [
      '「비상 탈출 성공 — 그러나 기체는 활주로에 닿지 못했다.」',
      '',
      '정확히 같은 시각 01:20, PTO가 블랙 마운틴으로 전술핵 타격기를 출격시킨 그 밤.',
      '반대편 하늘에서는 ESF 전략폭격사령부 소속 BM-335 린드부름 대부대가',
      '청주급 군민 겸용 국제공항을 향해 50발의 Mk 84 폭탄창을 열고 전진하고 있었다.',
      '',
      '어느 쪽도 이유 없이 먼저 금단의 방아쇠를 당긴 것이 아니었다.',
      '이제 ESF 전략폭격기 BM-335의 조종간을 잡고, 잿더미가 된 활주로의 기록을 목격하라.',
    ];
    lines.forEach((ln, i) => {
      const col = i === 0 ? '#ffd24a' : (i >= 6 ? '#ffae7a' : '#eadfd4');
      txtFit(ctx, ln, VW / 2, by + 126 + i * 23, bw - 92, col, 'center', i === 0 ? 15 : 13, 9.5);
    });

    const btnY = by + bh - 68, btnH = 44, gap = 16;
    const w1 = Math.floor((bw - 56 - gap) * 0.62);
    const w2 = (bw - 56 - gap) - w1;
    const x1 = bx + 28, x2 = x1 + w1 + gap;
    drawChamferBox(ctx, x1, btnY, w1, btnH, 'rgba(92, 30, 14, 0.96)', '#ff8c42', 7, 2.2);
    txtFit(ctx, '▶ [Enter] 같은 시각 ESF 시점 출격 — M5.6 잿빛 활주로 (BM-335)', x1 + w1 / 2, btnY + 27, w1 - 20, '#fff2dc', 'center', 13.5, 9.5);
    W.debriefHits.push({ x: x1, y: btnY, w: w1, h: btnH, act: 'launchM56' });

    drawChamferBox(ctx, x2, btnY, w2, btnH, 'rgba(26, 44, 52, 0.92)', '#7cd8ff', 7, 1.8);
    txtFit(ctx, '[R] 미션 5 착륙 재시도 (PTO 루트)', x2 + w2 / 2, btnY + 27, w2 - 20, '#cfefff', 'center', 12.5, 9);
    W.debriefHits.push({ x: x2, y: btnY, w: w2, h: btnH, act: 'retryM5' });
    return;
  }
  const clear = W.over === 'CLEAR';
  const st = W.stats || {};
  const sf = st.shotsFired || { aam: 0, agm: 0, ashm: 0, kh47: 0, bomb: 0 };
  const ht = st.hits || { aam: 0, agm: 0, ashm: 0, kh47: 0, bomb: 0 };
  const ic = st.interceptedByEnemy || { ashm: 0, kh47: 0, agm: 0 };
  const es = st.enemySamFired || { sm2: 0, essm: 0, groundSam: 0 };

  const elapsed = Math.max(1, Math.floor(W.t - (st.startTime || 0)));
  const min = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const sec = String(elapsed % 60).padStart(2, '0');
  const rate = (h, s) => s > 0 ? `${Math.round((h / s) * 100)}% (${h}/${s})` : '0% (0/0)';

  if (clear && !W.aar && typeof buildVictoryBlackboxAar === 'function') {
    buildVictoryBlackboxAar(W);
  }
  const aar = W.aar || null;
  const unlockedTr = clear && !W.isTraining && typeof getUnlockedTrainingAfterMission === 'function' ? getUnlockedTrainingAfterMission(W) : null;

  const boxW = Math.min(980, VW - 32);
  const boxH = Math.min(unlockedTr ? 576 : 536, VH - 28);
  const bx = (VW - boxW) / 2, by = (VH - boxH) / 2;

  drawChamferBox(ctx, bx, by, boxW, boxH, 'rgba(10, 20, 18, 0.96)', clear ? '#7dff8a' : '#ff6a5a', 12, 2.4);

  let y = by + 36;
  const _mCodeFull = typeof getMissionFullTitleCode === 'function' ? getMissionFullTitleCode(W.mission) : `MISSION ${W.mission}`;
  const mainTitleStr = clear ? `${_mCodeFull} ACCOMPLISHED — TACTICAL SUMMARY` : `${_mCodeFull} FAILED — TACTICAL SUMMARY`;
  txtFit(ctx, mainTitleStr, VW / 2, y, boxW - 48, clear ? '#7dff8a' : '#ff6a5a', 'center', 23, 14);
  y += 22;

  if (!clear) {
    const causeStr = `실패 원인: ${W.deathCause || '기체 손실'}`;
    txtFit(ctx, causeStr, VW / 2, y, boxW - 56, '#ff9a8a', 'center', 14, 10);
    y += 20;
  } else if (W.unlocked && AIRCRAFT[W.unlocked]) {
    txtFit(ctx, `★ NEW AIRCRAFT UNLOCKED: ${AIRCRAFT[W.unlocked].name} (${ACES[W.unlocked] ? ACES[W.unlocked].callsign : 'SPECIAL'}) ★`, VW / 2, y, boxW - 56, '#ffd24a', 'center', 14.5, 10);
    y += 20;
  } else {
    y += 4;
  }

  // 상단 4대 핵심 지표 스트립
  drawChamferBox(ctx, bx + 24, y, boxW - 48, 30, 'rgba(6, 16, 14, 0.88)', 'rgba(125, 255, 138, 0.35)', 5, 1.2);
  txtFit(
    ctx,
    `작전 시간 ${min}:${sec}   |   격추/파괴 ${W.kills}   |   총 누적 피해량 ${Math.round(st.damageDealt || 0)}   |   잔여 HP ${Math.max(0, Math.round(W.player.hp))}`,
    VW / 2, y + 20, boxW - 72, '#eaf7ef', 'center', 13.5, 9.5
  );
  y += 40;

  // 중앙 2열 균형 레이아웃 (좌: 핵심 전술 요약 / 우: 무장 명중률 & 적 방공망 소모량)
  const footerH = unlockedTr ? 104 : 66;
  const contentH = Math.max(220, (by + boxH - footerH) - y);
  const gapX = 16;
  const leftW = Math.floor((boxW - 48 - gapX) * 0.46);
  const rightW = (boxW - 48 - gapX) - leftW;
  const lx = bx + 24, rx = lx + leftW + gapX;

  // [좌측 카드] 핵심 전술 요약
  drawChamferBox(ctx, lx, y, leftW, contentH, 'rgba(6, 16, 14, 0.90)', clear ? 'rgba(125, 255, 138, 0.38)' : 'rgba(255, 106, 90, 0.42)', 8, 1.4);
  txtFit(ctx, clear ? '■ 핵심 교전 요약 & 전술 코칭' : '■ 교전 손실 원인 & 전술 교정', lx + 14, y + 22, leftW - 28, clear ? '#7dff8a' : '#ff8a7a', 'left', 13.5, 10);

  let cy = y + 34;
  const adviceText = aar && aar.advice
    ? ('💡 전술 교정: ' + aar.advice)
    : (!clear && deathHint(W.deathCause) ? ('💡 ' + deathHint(W.deathCause)) : '💡 3D 리플레이 스튜디오에서 전체 교전 궤적과 AI 심층 분석을 확인하세요.');
  const advLines = wrapTextLines(ctx, adviceText, leftW - 36, '11.5px Consolas, monospace').slice(0, 3);
  const advH = Math.max(40, 12 + advLines.length * 15);
  const advY = y + contentH - advH - 10;

  if (aar && aar.headline) {
    const hlLines = wrapTextLines(ctx, aar.headline, leftW - 36, '12px Consolas, monospace').slice(0, 2);
    const hlH = 12 + hlLines.length * 16;
    drawChamferBox(ctx, lx + 12, cy, leftW - 24, hlH, clear ? 'rgba(18, 46, 30, 0.88)' : 'rgba(48, 18, 20, 0.88)', clear ? '#7dff8a' : '#ff6a5a', 5, 1.2);
    hlLines.forEach((ln, idx) => txtFit(ctx, ln, lx + 20, cy + 16 + idx * 16, leftW - 40, clear ? '#e2ffe8' : '#ffd2c8', 'left', 12, 9));
    cy += hlH + 8;
  }

  const factors = (aar && Array.isArray(aar.factors) && aar.factors.length > 0) ? aar.factors.slice(0, 3) : [];
  if (factors.length > 0) {
    for (const f of factors) {
      const fLines = wrapTextLines(ctx, f.text, leftW - 36, '11.5px Consolas, monospace').slice(0, 2);
      const fh = 22 + fLines.length * 14;
      if (cy + fh > advY - 8) break;
      drawChamferBox(ctx, lx + 12, cy, leftW - 24, fh, 'rgba(14, 26, 22, 0.86)', f.col || '#5cf', 5, 1.1);
      txtFit(ctx, `[${f.tag}]`, lx + 20, cy + 14, leftW - 40, f.col || '#5cf', 'left', 11.5, 9);
      fLines.forEach((ln, idx) => txtFit(ctx, ln, lx + 20, cy + 28 + idx * 14, leftW - 40, '#e4f2ea', 'left', 11, 8.5));
      cy += fh + 6;
    }
  } else {
    const fallbackHint = clear
      ? '이번 출격의 전체 3D 비행 궤적과 BVR/BFM 판정은 하단 [E] 3D 리플레이 & AI 심층 분석에서 확인할 수 있습니다.'
      : (deathHint(W.deathCause) || '전투 직전의 회피 기동 및 적기 배치는 하단 [E] 3D 리플레이에서 입체적으로 복기할 수 있습니다.');
    const fbLines = wrapTextLines(ctx, fallbackHint, leftW - 36, '12px Consolas, monospace');
    fbLines.forEach((ln, idx) => {
      if (cy + 16 < advY - 8) {
        txtFit(ctx, ln, lx + 16, cy + 14 + idx * 18, leftW - 32, '#c8dcd2', 'left', 12, 9.5);
      }
    });
  }

  drawChamferBox(ctx, lx + 12, advY, leftW - 24, advH, 'rgba(28, 38, 18, 0.92)', '#ffd24a', 5, 1.3);
  advLines.forEach((ln, idx) => txtFit(ctx, ln, lx + 20, advY + 17 + idx * 15, leftW - 40, '#ffea8a', 'left', 11.5, 9));

  // [우측 카드] 무장 명중률 & 적 방공망 요격 미사일 소모량
  drawChamferBox(ctx, rx, y, rightW, contentH, 'rgba(6, 16, 14, 0.90)', 'rgba(90, 200, 155, 0.38)', 8, 1.4);
  let ry = y + 22;
  const tx = rx + 14, tw = rightW - 28;
  txtFit(ctx, '■ 아군 무장 운용 및 피요격 통계', tx, ry, tw, '#7dff8a', 'left', 13.5, 10);
  ry += 12;

  const col1 = tx + 10, col2 = tx + tw * 0.45, col3 = tx + tw * 0.74;
  const col1W = Math.max(70, tw * 0.45 - 16);
  const col2W = Math.max(60, tw * 0.29 - 8);
  const col3W = Math.max(55, tw * 0.26 - 8);
  const rowH = 28;
  const rows = [
    ['무장 분류', '명중률 (명중/발사)', '적 방공 요격', true],
    ['공대공 미사일 (AAM)', rate(ht.aam, sf.aam), '-', false],
    ['대함 미사일 (ASHM)', rate(ht.ashm, sf.ashm), `${ic.ashm}발 요격`, false],
    ['극초음속 (Kh-47M2)', rate(ht.kh47, sf.kh47), `${ic.kh47}발 요격`, false],
    ['공대지 유도무장 / 폭탄', rate(ht.agm + ht.bomb, sf.agm + sf.bomb), `${ic.agm}발 요격`, false],
  ];

  for (let i = 0; i < rows.length; i++) {
    const [c1, c2, c3, isHead] = rows[i];
    ctx.fillStyle = isHead ? 'rgba(48, 96, 68, 0.52)' : (i % 2 === 1 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.22)');
    ctx.fillRect(tx, ry, tw, rowH);
    ctx.strokeStyle = 'rgba(120, 180, 140, 0.24)';
    ctx.lineWidth = 1;
    ctx.strokeRect(tx, ry, tw, rowH);
    const col = isHead ? '#ffea55' : '#e6f2ea';
    txtFit(ctx, c1, col1, ry + 19, col1W, col, 'left', 12, 9);
    txtFit(ctx, c2, col2, ry + 19, col2W, col, 'left', 12, 9);
    txtFit(ctx, c3, col3, ry + 19, col3W, !isHead && parseInt(c3, 10) > 0 ? '#ff8a6a' : col, 'left', 12, 9);
    ry += rowH;
  }

  ry += 22;
  txtFit(ctx, '■ 적 방공망 요격 미사일 소모량', tx, ry, tw, '#5cf', 'left', 13, 10);
  ry += 12;
  const samCards = [
    ['SM-2ER (장거리)', `${es.sm2}발`, '#8de4ff'],
    ['RIM-162 ESSM', `${es.essm}발`, '#ffd24a'],
    ['지상 SAM 포대', `${es.groundSam}발`, '#ff8a6a'],
  ];
  const scGap = 8, scW = Math.floor((tw - scGap * 2) / 3), scH = 44;
  for (let i = 0; i < samCards.length; i++) {
    const [lbl, val, col] = samCards[i];
    const sx = tx + i * (scW + scGap);
    drawChamferBox(ctx, sx, ry, scW, scH, 'rgba(12, 24, 24, 0.88)', 'rgba(90, 180, 165, 0.35)', 5, 1.1);
    txtFit(ctx, lbl, sx + scW / 2, ry + 16, scW - 10, '#9ab8b0', 'center', 10.5, 8);
    txtFit(ctx, val, sx + scW / 2, ry + 35, scW - 10, col, 'center', 14, 10);
  }

  // 국가별 테크트리 킬 포인트(KP) 획득 요약 배너
  if (typeof TECH_TREE_CFG !== 'undefined' && TECH_TREE_CFG.enabled && typeof TECH_TREE_STATE !== 'undefined') {
    const kpMap = W.treeKpGained || {};
    const gainedNats = Object.keys(kpMap).filter((n) => kpMap[n] > 0);
    const kpNat = gainedNats[0] || W.treeKpNation || (typeof getAircraftNation === 'function' && W.player && W.player.ac ? getAircraftNation(W.player.ac.key) : 'usa');
    const effNat = (kpNat === 'boss' ? (TECH_TREE_STATE.bossKpTarget || 'usa') : kpNat);
    const natMeta = (typeof TECH_TREE_NATIONS !== 'undefined' && TECH_TREE_NATIONS.find((n) => n.id === effNat)) || { flag: '★', name: effNat.toUpperCase() };
    const gained = kpMap[effNat] || 0;
    const balance = (TECH_TREE_STATE.kp && TECH_TREE_STATE.kp[effNat]) || 0;
    const kpY = ry + scH + 12;
    if (kpY + 34 < y + contentH - 8) {
      drawChamferBox(ctx, tx, kpY, tw, 34, 'rgba(16, 36, 28, 0.92)', gained > 0 ? '#54f0a0' : 'rgba(90, 180, 140, 0.45)', 5, 1.3);
      const kpLine = gained > 0
        ? `🌲 ${natMeta.flag} ${natMeta.name} 트리  +${gained} KP 적립  (현재 보유 ${balance} KP · 격납고 [N] 해금)`
        : `🌲 ${natMeta.flag} ${natMeta.name} 트리  현재 보유 ${balance} KP  (격납고 [N] 기체·무장 해금)`;
      txtFit(ctx, kpLine, tx + tw / 2, kpY + 21, tw - 16, gained > 0 ? '#7dffb2' : '#9cc8b6', 'center', 12, 9);
    }
  }

  // 하단 CTA 영역 (3D 리플레이 & AI 심층 분석을 최우선 CTA로 강조)
  const btnY = by + boxH - 52, btnH = 38;
  if (unlockedTr) {
    const trLabel = `🎯 [T] 신규 해금 훈련 즉시 시작: ${unlockedTr.title}`;
    const trW = Math.min(boxW - 48, Math.max(460, Math.ceil(measureTxtW(ctx, trLabel, 13)) + 36));
    const trH = 34, trX = VW / 2 - trW / 2, trY = btnY - 42;
    drawChamferBox(ctx, trX, trY, trW, trH, 'rgba(35, 95, 75, 0.94)', '#ffd24a', 6, 2);
    txtFit(ctx, trLabel, trX + trW / 2, trY + 22, trW - 20, '#ffd24a', 'center', 13, 9.5);
    W.debriefHits.push({ x: trX, y: trY, w: trW, h: trH, act: 'startTraining', courseKey: unlockedTr.key });
  }
  const hasCp = !clear && W.checkpoint && W.checkpoint.saved;
  const cpFullResupply = hasCp && (W.checkpoint.resupplyMode === 'full' || (W.checkpoint.snapshot && W.checkpoint.snapshot.resupplyMode === 'full'));
  const canReplay = !W.isTraining && (W.lastReplayRecord || (W._replayRec && W._replayRec.keyframes && W._replayRec.keyframes.length > 0));
  const rowBtns = [];
  if (canReplay) {
    rowBtns.push({ label: `🎬 [E] 3D 리플레이 & AI 심층 분석`, act: 'openFullReplay', fill: 'rgba(78, 28, 96, 0.96)', stroke: '#e879ff', col: '#ffffff', weight: 1.25 });
  }
  if (hasCp) {
    const cpTag = cpFullResupply ? ' · 100% 보급' : '';
    rowBtns.push({
      label: `▶ [Enter / C] 체크포인트 재개`,
      subLabel: `${W.checkpoint.label}${cpTag}`,
      act: 'checkpoint',
      fill: 'rgba(26, 92, 128, 0.95)',
      stroke: '#7dff8a',
      col: '#ffffff',
      subCol: '#b7f9c8',
      weight: 1.55,
    });
  } else if (clear) {
    rowBtns.push({ label: `[V] 아웃트로 다시보기`, act: 'replayOutro', fill: 'rgba(36, 74, 108, 0.88)', stroke: '#6cf', col: '#fff', weight: 0.92 });
  }
  rowBtns.push({
    label: clear
      ? (W.mission === 5 ? `[Enter] 극비 명령서 수령 (CLASSIFIED)` : W.mission === 5.6 ? `[Enter] 미션 6 하늘의 영웅으로 합류` : `[Enter] 기체 선택 / 다음 출격`)
      : (hasCp ? `[R] 격납고 / 처음부터` : `[Enter] 격납고 / 처음부터`),
    act: 'restart',
    fill: hasCp ? 'rgba(36, 46, 50, 0.88)' : 'rgba(42, 82, 52, 0.88)',
    stroke: hasCp ? '#8aa4a0' : '#7dff8a',
    col: (clear && (W.mission === 5 || W.mission === 5.6)) ? '#ffd24a' : (hasCp ? '#cfe2de' : '#fff'),
    weight: hasCp ? 0.88 : 1.05,
  });

  const maxRowW = boxW - 48, gap = 12;
  const totalWeight = rowBtns.reduce((s, b) => s + b.weight, 0);
  const availW = Math.min(maxRowW, rowBtns.length === 1 ? 340 : rowBtns.length === 2 ? 680 : 900) - gap * (rowBtns.length - 1);
  const widths = rowBtns.map((b) => Math.floor(availW * (b.weight / totalWeight)));
  const totalW = widths.reduce((s, w) => s + w, 0) + gap * (rowBtns.length - 1);
  let curX = VW / 2 - totalW / 2;
  for (let i = 0; i < rowBtns.length; i++) {
    const b = rowBtns[i], bw = widths[i];
    drawChamferBox(ctx, curX, btnY, bw, btnH, b.fill, b.stroke, 6, 2);
    if (b.subLabel) {
      txtFit(ctx, b.label, curX + bw / 2, btnY + 16, bw - 14, b.col, 'center', 12, 9.5);
      txtFit(ctx, b.subLabel, curX + bw / 2, btnY + 31, bw - 14, b.subCol || '#b7f9c8', 'center', 10, 8.5);
    } else {
      txtFit(ctx, b.label, curX + bw / 2, btnY + 24, bw - 14, b.col, 'center', 13, 9);
    }
    W.debriefHits.push({ x: curX, y: btnY, w: bw, h: btnH, act: b.act });
    curX += bw + gap;
  }
}

function drawPauseMenu(ctx, W, view) {
  if (typeof window === 'undefined' || !window.PAUSE_UI) return;
  const ui = window.PAUSE_UI;
  ui.hits = [];
  ui.volRect = null;
  ui.bgmVolRect = null;

  const settings = window.USER_SETTINGS || { masterVolume: 0.85, bgmVolume: 0.65, muted: false, bgmMuted: false, hudCompact: false, voiceWarnings: true, glocEnabled: true };
  const hasCp = !!(W && W.checkpoint && W.checkpoint.saved);
  const isDesktop = !!(typeof window !== 'undefined' && typeof window.getDesktopBridge === 'function' && window.getDesktopBridge());
  const isFs = !!(typeof window !== 'undefined' && typeof window.isAppFullscreen === 'function' && window.isAppFullscreen());
  const nowPlaying = typeof BGM !== 'undefined' && typeof BGM.getNowPlayingInfo === 'function' ? BGM.getNowPlayingInfo() : null;

  ctx.save();
  ctx.fillStyle = 'rgba(4, 10, 14, 0.78)';
  ctx.fillRect(0, 0, VW, VH);

  const mw = Math.min(568, VW - 32);
  const mh = Math.min((hasCp ? 548 : 504) + (isDesktop ? 42 : 0), VH - 20);
  const mx = Math.floor((VW - mw) / 2);
  const my = Math.floor((VH - mh) / 2);

  drawChamferBox(ctx, mx, my, mw, mh, 'rgba(8, 18, 16, 0.96)', '#7dff8a', 12, 2.2);
  ctx.fillStyle = '#7dff8a';
  ctx.fillRect(mx + 14, my + 12, 4, 34);

  const mCode = typeof getMissionFullTitleCode === 'function' ? getMissionFullTitleCode(W.mission) : `MISSION ${W.mission}`;
  const acName = (W && W.player && W.player.ac && W.player.ac.name) ? W.player.ac.name : 'FIGHTER';
  txtFit(ctx, 'TACTICAL PAUSE // SYSTEM SETTINGS', mx + 26, my + 27, mw - 120, '#7dff8a', 'left', 17, 11);
  txtFit(ctx, `${mCode}  ·  ${acName}  ·  DIFF ${DIFF.name}`, mx + 26, my + 45, mw - 120, '#9ab8a8', 'left', 11.5, 8.5);
  txtFit(ctx, '[ESC / P] 재개', mx + mw - 18, my + 32, 95, '#5cf', 'right', 11.5, 8.5);

  let cy = my + 60;
  const px = mx + 20, pw = mw - 40;

  // [섹션 1] 효과음(SFX) & 배경음(BGM) 분리 볼륨 + RWR / 마스터 코션 미리듣기
  const audH = 164;
  drawChamferBox(ctx, px, cy, pw, audH, 'rgba(5, 14, 14, 0.90)', 'rgba(90, 200, 145, 0.40)', 8, 1.3);
  const curAc = W && W.player && W.player.ac;
  const pauseNoRwr = !!(curAc && typeof hasAircraftRwr === 'function' && !hasAircraftRwr(curAc));
  const pauseSpo15 = !!(!pauseNoRwr && curAc && typeof isSpo15Active === 'function' && isSpo15Active(curAc));
  const pauseL150 = !!(!pauseNoRwr && curAc && typeof isRussianDigitalRwr === 'function' && isRussianDigitalRwr(curAc));
  const pauseIsRu = !!(curAc && typeof isRuAc === 'function' && isRuAc(curAc.key));
  const rwrTitle = pauseNoRwr
    ? '■ 오디오 설정 · RWR 미탑재 (클래식 기체)'
    : pauseSpo15
      ? '■ 오디오 설정 · SPO-15LM / Rita'
      : pauseL150
        ? '■ 오디오 설정 · L-150 / Rita'
        : '■ 오디오 설정 · AN/ALR-67 / Betty';
  txtFit(ctx, rwrTitle, px + 14, cy + 20, nowPlaying ? Math.floor(pw * 0.48) : pw - 28, pauseNoRwr ? '#f86' : pauseSpo15 ? '#ffd24a' : '#5cf', 'left', 12, 9);
  if (nowPlaying) {
    txtFit(ctx, `♪ ${nowPlaying.title}`, px + pw - 14, cy + 20, Math.floor(pw * 0.46), '#ffd24a', 'right', 11, 8.5);
  }

  // [행 1] 효과음(SFX) 볼륨 슬라이더 + 음소거 토글
  const muteW = 114, muteH = 26;
  const muteX = px + pw - muteW - 14, muteY = cy + 30;
  const volX = px + 14, volY = cy + 30, volW = Math.max(120, muteX - volX - 10), volH = 26;
  const volFrac = settings.muted ? 0 : clamp(settings.masterVolume, 0, 1);

  drawChamferBox(ctx, volX, volY, volW, volH, 'rgba(14, 28, 26, 0.92)', 'rgba(125, 255, 138, 0.45)', 5, 1.2);
  ctx.fillStyle = settings.muted ? 'rgba(130, 140, 140, 0.35)' : 'rgba(125, 255, 138, 0.38)';
  ctx.fillRect(volX + 3, volY + 3, Math.max(0, (volW - 6) * volFrac), volH - 6);
  const knobX = volX + 3 + (volW - 6) * volFrac;
  ctx.fillStyle = settings.muted ? '#899' : '#7dff8a';
  ctx.fillRect(Math.max(volX + 3, Math.min(volX + volW - 7, knobX - 2)), volY + 2, 4, volH - 4);
  txtFit(ctx, `효과음(SFX) 볼륨  ${Math.round(settings.masterVolume * 100)}%${settings.muted ? ' (MUTE)' : ''}`, volX + volW / 2, volY + 18, volW - 14, '#effaf2', 'center', 11.5, 9);
  ui.volRect = { x: volX, y: volY, w: volW, h: volH };
  ui.hits.push({ x: volX, y: volY, w: volW, h: volH, act: 'volSlider' });

  drawChamferBox(ctx, muteX, muteY, muteW, muteH, settings.muted ? 'rgba(95, 28, 32, 0.92)' : 'rgba(22, 62, 44, 0.90)', settings.muted ? '#ff6a6a' : '#7dff8a', 5, 1.5);
  txtFit(ctx, settings.muted ? '🔇 전체 음소거' : '🔊 SFX ON', muteX + muteW / 2, muteY + 18, muteW - 10, settings.muted ? '#ffb8b8' : '#d8ffe2', 'center', 11, 8.5);
  ui.hits.push({ x: muteX, y: muteY, w: muteW, h: muteH, act: 'toggleMute' });

  // [행 2] 배경음(BGM) 볼륨 슬라이더 + BGM 음소거 토글
  const bgmY = cy + 62;
  const bgmVolVal = typeof settings.bgmVolume === 'number' ? clamp(settings.bgmVolume, 0, 1) : 0.65;
  const bgmMutedEff = !!(settings.muted || settings.bgmMuted);
  const bgmFrac = bgmMutedEff ? 0 : bgmVolVal;

  drawChamferBox(ctx, volX, bgmY, volW, volH, 'rgba(12, 24, 34, 0.92)', 'rgba(88, 216, 255, 0.5)', 5, 1.2);
  ctx.fillStyle = bgmMutedEff ? 'rgba(130, 140, 140, 0.30)' : 'rgba(88, 216, 255, 0.36)';
  ctx.fillRect(volX + 3, bgmY + 3, Math.max(0, (volW - 6) * bgmFrac), volH - 6);
  const bgmKnobX = volX + 3 + (volW - 6) * bgmFrac;
  ctx.fillStyle = bgmMutedEff ? '#899' : '#58d8ff';
  ctx.fillRect(Math.max(volX + 3, Math.min(volX + volW - 7, bgmKnobX - 2)), bgmY + 2, 4, volH - 4);
  txtFit(ctx, `배경음(BGM) 볼륨  ${Math.round(bgmVolVal * 100)}%${bgmMutedEff ? ' (OFF)' : ''}`, volX + volW / 2, bgmY + 18, volW - 14, '#e6f8ff', 'center', 11.5, 9);
  ui.bgmVolRect = { x: volX, y: bgmY, w: volW, h: volH };
  ui.hits.push({ x: volX, y: bgmY, w: volW, h: volH, act: 'bgmVolSlider' });

  drawChamferBox(ctx, muteX, bgmY, muteW, muteH, settings.bgmMuted ? 'rgba(95, 28, 32, 0.92)' : 'rgba(18, 48, 66, 0.90)', settings.bgmMuted ? '#ff6a6a' : '#58d8ff', 5, 1.5);
  txtFit(ctx, settings.bgmMuted ? '🔇 BGM OFF' : '🎵 BGM ON', muteX + muteW / 2, bgmY + 18, muteW - 10, settings.bgmMuted ? '#ffb8b8' : '#b8f0ff', 'center', 11, 8.5);
  ui.hits.push({ x: muteX, y: bgmY, w: muteW, h: muteH, act: 'toggleBgmMute' });

  // RWR 경보음 4종 + 마스터 코션 음성 미리듣기 버튼 행 (5버튼)
  txtFit(ctx, 'RWR & 조종석 경보음 미리듣기 (클릭 시 상태별 경보음 재생):', px + 14, cy + 112, pw - 28, '#9ab8a8', 'left', 10.5, 8.5);
  const rwrBtns = [
    { label: '신규 탐지', act: 'testRwr', cue: 'new_contact', col: '#7dff8a', fill: 'rgba(18, 48, 34, 0.88)' },
    { label: '전투기 락온', act: 'testRwr', cue: 'air_stt', col: '#ffd24a', fill: 'rgba(54, 42, 16, 0.88)' },
    { label: 'SAM 락온', act: 'testRwr', cue: 'sam_stt', col: '#ff9a3c', fill: 'rgba(58, 32, 16, 0.88)' },
    { label: '미사일 발사', act: 'testRwr', cue: 'msl_radar', col: '#ff4a5a', fill: 'rgba(68, 18, 26, 0.90)' },
    { label: pauseIsRu ? 'Rita 코션' : 'Betty 코션', act: 'testCaution', cue: null, col: '#55d8ff', fill: 'rgba(16, 42, 58, 0.90)' },
  ];
  const rbGap = 6, rbW = Math.floor((pw - 28 - rbGap * (rwrBtns.length - 1)) / rwrBtns.length), rbH = 28, rbY = cy + 122;
  for (let i = 0; i < rwrBtns.length; i++) {
    const b = rwrBtns[i], bx = px + 14 + i * (rbW + rbGap);
    drawChamferBox(ctx, bx, rbY, rbW, rbH, b.fill, b.col, 5, 1.3);
    txtFit(ctx, `♪ ${b.label}`, bx + rbW / 2, rbY + 18, rbW - 6, b.col, 'center', 10.5, 8);
    ui.hits.push({ x: bx, y: rbY, w: rbW, h: rbH, act: b.act, cue: b.cue });
  }
  cy += audH + 10;

  // [섹션 2] HUD 밀도 · 음성 경보 · 조종사 G-LOC · 그래픽 품질 프리셋 · 조작법
  const optH = 148;
  drawChamferBox(ctx, px, cy, pw, optH, 'rgba(5, 14, 14, 0.90)', 'rgba(90, 200, 145, 0.40)', 8, 1.3);
  txtFit(ctx, '■ 전술 HUD · 그래픽 품질 · 시뮬레이션 경보', px + 14, cy + 20, pw - 28, '#5cf', 'left', 12, 9);
  const halfGap = 10, halfW = Math.floor((pw - 28 - halfGap) / 2), obY1 = cy + 32, obY2 = cy + 68, obY3 = cy + 104, obH = 30;
  const col2X = px + 14 + halfW + halfGap;

  drawChamferBox(
    ctx, px + 14, obY1, halfW, obH,
    settings.hudCompact ? 'rgba(28, 68, 86, 0.92)' : 'rgba(20, 48, 36, 0.88)',
    settings.hudCompact ? '#5cf' : '#7dff8a', 5, 1.4
  );
  txtFit(ctx, `HUD 밀도: ${settings.hudCompact ? '간소화 (COMPACT)' : '표준 (FULL)'}`, px + 14 + halfW / 2, obY1 + 20, halfW - 12, '#eefcf4', 'center', 11.5, 8.5);
  ui.hits.push({ x: px + 14, y: obY1, w: halfW, h: obH, act: 'toggleHudCompact' });

  drawChamferBox(ctx, col2X, obY1, halfW, obH, 'rgba(24, 40, 56, 0.88)', '#8de4ff', 5, 1.4);
  txtFit(ctx, '[H] 조작법 오버레이 열기/닫기', col2X + halfW / 2, obY1 + 20, halfW - 12, '#d6f2ff', 'center', 11.5, 8.5);
  ui.hits.push({ x: col2X, y: obY1, w: halfW, h: obH, act: 'toggleHelp' });

  const voiceOn = settings.voiceWarnings !== false;
  drawChamferBox(
    ctx, px + 14, obY2, halfW, obH,
    voiceOn ? 'rgba(20, 52, 42, 0.90)' : 'rgba(42, 26, 26, 0.88)',
    voiceOn ? '#7dff8a' : '#ff8a7a', 5, 1.4
  );
  txtFit(ctx, `음성 경보 (${pauseIsRu ? 'Rita' : 'Betty'}): ${voiceOn ? 'ON' : 'OFF'}`, px + 14 + halfW / 2, obY2 + 20, halfW - 12, voiceOn ? '#e6fff0' : '#ffd0ca', 'center', 11.5, 8.5);
  ui.hits.push({ x: px + 14, y: obY2, w: halfW, h: obH, act: 'toggleVoiceWarnings' });

  const glocOn = settings.glocEnabled !== false;
  drawChamferBox(
    ctx, col2X, obY2, halfW, obH,
    glocOn ? 'rgba(54, 38, 16, 0.90)' : 'rgba(24, 38, 46, 0.88)',
    glocOn ? '#ffd24a' : '#8ab', 5, 1.4
  );
  txtFit(ctx, `조종사 G-LOC (블랙아웃): ${glocOn ? 'ON' : 'OFF'}`, col2X + halfW / 2, obY2 + 20, halfW - 12, glocOn ? '#ffefba' : '#cfe0ea', 'center', 11.5, 8.5);
  ui.hits.push({ x: col2X, y: obY2, w: halfW, h: obH, act: 'toggleGlocEnabled' });

  // 그래픽 품질 프리셋 순환 + 전체화면/창 모드 전환 버튼 (좌/우 2분할)
  const gfxPreset = (typeof window !== 'undefined' && typeof window.getGfxPreset === 'function')
    ? window.getGfxPreset()
    : { key: settings.graphicsQuality || 'balanced', label: '균형 (BALANCED · 1.5x)' };
  const gfxBorder = gfxPreset.key === 'high' ? '#7dff8a' : gfxPreset.key === 'low' ? '#ffd24a' : '#58d8ff';
  const gfxFill = gfxPreset.key === 'high' ? 'rgba(20, 56, 40, 0.92)' : gfxPreset.key === 'low' ? 'rgba(52, 42, 18, 0.90)' : 'rgba(16, 46, 62, 0.92)';
  drawChamferBox(ctx, px + 14, obY3, halfW, obH, gfxFill, gfxBorder, 5, 1.4);
  txtFit(ctx, `그래픽 품질: ${gfxPreset.label}`, px + 14 + halfW / 2, obY3 + 20, halfW - 12, '#eefcf4', 'center', 11, 8);
  ui.hits.push({ x: px + 14, y: obY3, w: halfW, h: obH, act: 'cycleGraphicsQuality' });

  drawChamferBox(
    ctx, col2X, obY3, halfW, obH,
    isFs ? 'rgba(20, 56, 46, 0.92)' : 'rgba(18, 40, 56, 0.90)',
    isFs ? '#7dff8a' : '#58d8ff', 5, 1.4
  );
  txtFit(ctx, `화면 모드: ${isFs ? '전체화면 (FULL)' : '창 모드 (WIN)'} [F11]`, col2X + halfW / 2, obY3 + 20, halfW - 12, '#e6f8ff', 'center', 11, 8);
  ui.hits.push({ x: col2X, y: obY3, w: halfW, h: obH, act: 'toggleFullscreen' });

  cy += optH + 14;

  // [섹션 3] 출격 액션 버튼 (재개 / 체크포인트 / 재시작 / 격납고 복귀)
  const actH = 38;
  drawChamferBox(ctx, px, cy, pw, actH, 'rgba(28, 92, 54, 0.94)', '#7dff8a', 7, 2);
  txtFit(ctx, '▶ [ESC / P] 작전 재개 (RESUME)', px + pw / 2, cy + 24, pw - 20, '#ffffff', 'center', 14, 10);
  ui.hits.push({ x: px, y: cy, w: pw, h: actH, act: 'resume' });
  cy += actH + 10;

  if (hasCp) {
    drawChamferBox(ctx, px, cy, pw, 34, 'rgba(26, 68, 98, 0.90)', '#6cf', 6, 1.6);
    const pCpFull = W.checkpoint.resupplyMode === 'full' || (W.checkpoint.snapshot && W.checkpoint.snapshot.resupplyMode === 'full');
    txtFit(ctx, `↺ 체크포인트에서 재개 (${W.checkpoint.label}${pCpFull ? ' · 100% 보급' : ''})`, px + pw / 2, cy + 22, pw - 20, '#e6f6ff', 'center', 12.5, 9.5);
    ui.hits.push({ x: px, y: cy, w: pw, h: 34, act: 'checkpoint' });
    cy += 44;
  }

  const botW = Math.floor((pw - 10) / 2), botH = 36;
  drawChamferBox(ctx, px, cy, botW, botH, 'rgba(66, 48, 22, 0.90)', '#ffd24a', 6, 1.5);
  txtFit(ctx, '↻ 현재 미션 재시작', px + botW / 2, cy + 23, botW - 12, '#ffea9a', 'center', 12.5, 9);
  ui.hits.push({ x: px, y: cy, w: botW, h: botH, act: 'restartSortie' });

  const hngX = px + botW + 10;
  drawChamferBox(ctx, hngX, cy, botW, botH, 'rgba(68, 24, 28, 0.90)', '#ff6a6a', 6, 1.5);
  txtFit(ctx, '◀ 격납고로 복귀', hngX + botW / 2, cy + 23, botW - 12, '#ffc2c2', 'center', 12.5, 9);
  ui.hits.push({ x: hngX, y: cy, w: botW, h: botH, act: 'returnHangar' });

  if (isDesktop) {
    cy += botH + 8;
    const quitH = 32;
    drawChamferBox(ctx, px, cy, pw, quitH, 'rgba(42, 16, 20, 0.92)', 'rgba(255, 106, 106, 0.72)', 6, 1.4);
    txtFit(ctx, '⏻ 데스크톱 앱 종료 (QUIT TO DESKTOP)', px + pw / 2, cy + 21, pw - 20, '#ffb8b8', 'center', 12, 9);
    ui.hits.push({ x: px, y: cy, w: pw, h: quitH, act: 'quitDesktopApp' });
  }

  ctx.restore();
}

function drawMpLogisticsAndAwacsHud(ctx, W) {
  if (!W || !W.player) return;
  const P = W.player;
  ctx.save();
  // 1) 야간 · 고도 · 기상 · FLIR 보너스/페널티 요약 배지 (상단 우측)
  if (typeof getEnvCombatModifiers === 'function' && P.alive) {
    const em = getEnvCombatModifiers(W, P);
    const tags = [];
    if (em.isNight) {
      tags.push(em.flir
        ? (em.isNightAttack ? '🟢 NAVFLIR 야간특화: 시야+38% · IR+74%' : '🟢 FLIR 활성: 야간시야+22% · IR+58%')
        : '야간: 시야↓ · IR+28%');
    } else if (em.flir && (em.isDusk || em.weather === 'STORM' || em.weather === 'RAIN')) {
      tags.push(em.isNightAttack ? '🟢 NAVFLIR 악기상 보정' : '🟢 FLIR 악기상 보정');
    }
    if (em.weather === 'STORM' || em.weather === 'RAIN') tags.push(em.flir ? '악기상: 레이더-22% · IR-14%' : '악기상: 레이더-22% · IR-30%');
    else if (em.weather === 'CLOUDY' || em.weather === 'OVERCAST') tags.push('구름: 레이더-6% · IR-12%');
    if (em.alt > 6500) tags.push('고고도: 연비↑ · 레이더↑');
    else if (em.alt < 1800) tags.push('저고도: 선회↑ · 연비↓');
    if (tags.length) {
      const txtStr = tags.join('  |  ');
      const bw = Math.min(VW - 40, Math.max(240, txtStr.length * 7.4 + 26));
      const envY = Math.max(52, W._rightTopBottomY || 92);
      drawChamferBox(ctx, VW - bw - 14, envY, bw, 22, em.flir && em.isNight ? 'rgba(8,32,22,0.82)' : 'rgba(10,18,28,0.72)', em.flir && em.isNight ? '#54f0a0' : 'rgba(120,200,255,0.45)', 5, 1);
      txtFit(ctx, txtStr, VW - 14 - bw / 2, envY + 15, bw - 14, em.flir && em.isNight ? '#8dffbe' : '#bfe6ff', 'center', 10, 8);
    }
  }
  if (!W.isMultiplayer) { ctx.restore(); return; }

  // 2) 공중급유 중 HUD 배너
  if (W.mpRefuelState && W.mpRefuelState.active) {
    const bw = 340, bx = (VW - bw) / 2, by = 118;
    drawChamferBox(ctx, bx, by, bw, 32, 'rgba(8,36,24,0.88)', '#54f0a0', 6, 1.5);
    txt(ctx, `⛽ 공중급유 랑데부 중 — FUEL ${W.mpRefuelState.pct}% (${W.mpRefuelState.dist}m)`, VW / 2, by + 20, '#7dffb3', 'center', 12);
  }
  // 3) 중앙 레이더 사이트 활주로 재무장/재급유 진행 바
  if (W.mpRunwayRearmT > 0 && !W.mpRunwayRearmDone) {
    const frac = clamp(W.mpRunwayRearmT / 3.5, 0, 1);
    const bw = 340, bx = (VW - bw) / 2, by = 156;
    drawChamferBox(ctx, bx, by, bw, 34, 'rgba(10,28,44,0.9)', '#58e8ff', 6, 1.5);
    ctx.fillStyle = 'rgba(84,240,160,0.35)';
    ctx.fillRect(bx + 6, by + 22, (bw - 12) * frac, 6);
    txt(ctx, `🛠 전진 활주로 재무장 · 재급유 중 (${Math.round(frac * 100)}%)`, VW / 2, by + 17, '#a8f2ff', 'center', 11);
  }
  // 4) AWACS 직접 지령 배너
  if (W.mpDirectOrder && W.t <= W.mpDirectOrder.t) {
    const bw = 460, bx = (VW - bw) / 2, by = 82;
    drawChamferBox(ctx, bx, by, bw, 28, 'rgba(10,24,42,0.9)', '#38f2ff', 6, 1.4);
    txtFit(ctx, `⚡ AWACS 지령 [${W.mpDirectOrder.targetName}]: ${W.mpDirectOrder.text}`, VW / 2, by + 18, bw - 20, '#8ef5ff', 'center', 11, 9);
  }
  // 4-B) 전 유저 공용 병과별 빠른 무전 핑 메뉴 ([T] 토글 -> [1~4] 즉시 전송)
  if (W.mpPingMenuOpen && typeof window !== 'undefined' && window.MP_NET && typeof window.MP_NET.getMyRolePings === 'function') {
    const pList = window.MP_NET.getMyRolePings(W);
    const mw = 310, mh = 26 + pList.length * 24, mx = 18, my = Math.max(120, VH * 0.42);
    drawChamferBox(ctx, mx, my, mw, mh, 'rgba(8,20,32,0.93)', '#ffd875', 6, 1.5);
    txt(ctx, '📻 병과 빠른 무전 핑 [1~4 선택 · T 닫기]', mx + 10, my + 17, '#ffd875', 'left', 10.5);
    pList.forEach((it, idx) => {
      txtFit(ctx, `[${idx + 1}] ${it.text}`, mx + 12, my + 38 + idx * 24, mw - 24, '#e6f6ff', 'left', 10.5, 8);
    });
  }
  // 5) 공방전 상단 돌발 전장 이벤트 티커 + 3D AWACS 전술 핑 + 하단 좌측 Enter/Tab 지령 채팅 + AWACS 스킬 바
  if (W.mpMode === 'CAPITAL_CONQUEST') {
    const cqHud = W.mpMatch && W.mpMatch.conquest;
    const evHud = cqHud && cqHud.dynamicEvent;
    if (evHud && !view.map) {
      const aliveU = Array.isArray(evHud.units) ? evHud.units.filter((u) => u && u.alive).length : 0;
      const dEvKm = (P && P.pos && evHud.pos) ? (Math.hypot(evHud.pos[0] - P.pos[0], evHud.pos[2] - P.pos[2]) / 1000).toFixed(1) : '-';
      const tw = 460, tx = (VW - tw) * 0.5, ty = 58;
      drawChamferBox(ctx, tx, ty, tw, 30, 'rgba(26,18,6,0.88)', '#ffea55', 6, 1.5);
      txtFit(ctx, `⚡ [전장 이벤트] ${evHud.title} · 잔여 ${aliveU}기 · ${Math.ceil(evHud.remainingSec || 0)}s · ${dEvKm}km (+${evHud.rewardPts || 400}PT)`, VW * 0.5, ty + 19, tw - 16, '#ffe57f', 'center', 10.5, 8);
    }
    // 3D 뷰포트 AWACS 전술 핑 마커
    if (!view.map && Array.isArray(W.mpTacticalPings)) {
      const pCols3 = { CAP: '#38e8ff', SEAD: '#ff6a4a', CAS: '#f59e0b', HELI_SUPPORT: '#7dff8a', RUNWAY_REPAIR: '#54f0a0', EVENT: '#ffea55' };
      for (const tp of W.mpTacticalPings) {
        if (!tp || !tp.pos || (tp.expiresAt && tp.expiresAt < Date.now())) continue;
        const scP = proj(tp.pos);
        if (!scP) continue;
        const c3 = pCols3[tp.kind] || '#38f2ff';
        const dKm = P && P.pos ? (V.dist(P.pos, tp.pos) / 1000).toFixed(1) : '0.0';
        ctx.strokeStyle = c3; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(scP[0], scP[1], 11, 0, Math.PI * 2); ctx.stroke();
        txt(ctx, `📡 ${tp.label || tp.kind} ${dKm}km`, scP[0], scP[1] - 15, c3, 'center', 9.5);
      }
    }
    const cd = W.mpAwacsCd || { hvt: 0, resupply: 0, dlBoost: 0 };
    if (W.mpIsAwacs) {
      const squads = Array.isArray(W.mpSquadrons) ? W.mpSquadrons : [];
      const sqCur = squads[clamp(W.mpAwacsSelSquadIdx || 0, 0, Math.max(0, squads.length - 1))] || null;
      const sqTag = sqCur ? `${sqCur.name}(★${sqCur.leaderCallsign}${sqCur.leaderIsAi ? '·AI' : ''})` : '전 편대';
      const bw = 780, bx = (VW - bw) / 2, by = VH - 62;
      drawChamferBox(ctx, bx, by, bw, 52, 'rgba(8,20,34,0.92)', '#38f2ff', 7, 1.5);
      const items = [
        `[F1] HVT ${cd.hvt > 0 ? Math.ceil(cd.hvt) + 's' : 'OK'}`,
        `[F2] 전군재보급 ${cd.resupply > 0 ? Math.ceil(cd.resupply) + 's' : 'OK'}`,
        `[F3] 편대선택: ${sqTag}`,
        `[F4] DL강화 ${cd.dlBoost > 0 ? Math.ceil(cd.dlBoost) + 's' : 'OK'}`,
        `[F5] 기지대공`,
      ];
      txtFit(ctx, '📡 AWACS | ' + items.join(' · '), VW / 2, by + 19, bw - 18, '#a6f4ff', 'center', 10.5, 8);
      txtFit(ctx, '빠른 명령: [6] 공대공 · [7] 공대지 · [8] 점령 · [9] 호위 · [Enter/Tab] 전체·편대 자연어 지령 채팅', VW / 2, by + 39, bw - 18, '#ffd875', 'center', 10, 8);
    }
  }
  // 5-B) 인게임 자연어 지령 채팅 오버레이 (좌측 하단 · Enter 열기/전송 · Tab 수신 채널 전환)
  if (W.isMultiplayer) {
    const log = Array.isArray(W.mpCmdChatLog) ? W.mpCmdChatLog.slice(-5) : [];
    const canSpeak = !!(W.mpIsAwacs || W.mpIsSquadLeader);
    if (log.length > 0 || W.mpChatOpen || canSpeak) {
      const cw = 360, cx = 18, baseBottomY = VH - (W.mpIsAwacs ? 76 : 196);
      const rowH = 18;
      const boxH = Math.max(24, log.length * rowH + (W.mpChatOpen ? 32 : (canSpeak ? 18 : 6)));
      const cy = Math.max(120, baseBottomY - boxH);
      drawChamferBox(ctx, cx, cy, cw, boxH, W.mpChatOpen ? 'rgba(6,22,34,0.92)' : 'rgba(6,16,24,0.68)', W.mpChatOpen ? '#38f2ff' : 'rgba(88,185,220,0.35)', 6, W.mpChatOpen ? 1.6 : 1.0);
      let ry = cy + 14;
      for (const item of log) {
        const isAw = item.senderRole === 'AWACS';
        const tag = isAw
          ? (item.scope === 'SQUAD' ? `[AWACS→${item.squadName}]` : '[AWACS→전체]')
          : `[편대장→${item.squadName || '편대'}]`;
        txtFit(ctx, `${tag} ${item.text}`, cx + 8, ry, cw - 16, isAw ? '#7beeff' : '#95ffa6', 'left', 9.5, 7.5);
        ry += rowH;
      }
      if (W.mpChatOpen) {
        const chans = (typeof window !== 'undefined' && window.MP_NET && typeof window.MP_NET.getCmdChatChannels === 'function')
          ? window.MP_NET.getCmdChatChannels(W) : [];
        const ch = chans[clamp(W.mpChatChannelIdx || 0, 0, Math.max(0, chans.length - 1))] || { label: '지령 채널' };
        const caret = (((W.t * 3) | 0) % 2 === 0) ? '_' : '';
        txtFit(ctx, `[Tab:${ch.label}] ${W.mpChatText || ''}${caret}`, cx + 8, cy + boxH - 9, cw - 16, '#ffea55', 'left', 10, 8);
      } else if (canSpeak) {
        const roleTag = W.mpIsAwacs ? 'AWACS [Enter] 지령 · [Tab] 전체/편대 전환' : `★${W.mpSquadName || '편대'} 편대장 [Enter] 내 편대 지령`;
        txtFit(ctx, roleTag, cx + 8, cy + boxH - 6, cw - 16, 'rgba(165,220,240,0.78)', 'left', 9, 7.5);
      }
    }
  }
  // 멀티플레이 적 유도폭탄·핵폭탄 수동 요격 마커 & 기총 리드 조준원 (무유도 폭탄 제외 · SAM 락온 불가)
  if (W.isMultiplayer && P && P.alive && !W.mpIsAwacs && !view.map) {
    const gPools = [W.sdbs, W.bombs];
    const gunMuzzle = (P.ac && P.ac.gun && P.ac.gun.muzzle) ? P.ac.gun.muzzle : 1050;
    for (const pool of gPools) {
      for (const bm of (pool || [])) {
        if (!bm || !bm.alive) continue;
        if (pool === W.bombs && (typeof isGuidedBombObj !== 'function' || !isGuidedBombObj(bm))) continue;
        if (bm.owner === P || (bm.owner && bm.owner.team && bm.owner.team === W.mpTeam)) continue;
        const dBm = V.dist(P.pos, bm.pos);
        if (dBm > 5500) continue;
        const scB = proj(bm.pos);
        if (!scB) continue;
        const isNuke = (typeof isNukeBombObj === 'function') ? isNukeBombObj(bm) : !!(bm.isNuke || bm.type === 'b61' || bm.type === 'b61_13');
        const colB = isNuke ? '#ff2a6d' : '#facc15';
        const rB = isNuke ? 13 : 9;
        ctx.strokeStyle = colB;
        ctx.lineWidth = isNuke ? 2.0 : 1.4;
        ctx.beginPath();
        ctx.moveTo(scB[0], scB[1] - rB); ctx.lineTo(scB[0] + rB, scB[1]);
        ctx.lineTo(scB[0], scB[1] + rB); ctx.lineTo(scB[0] - rB, scB[1]);
        ctx.closePath(); ctx.stroke();
        txt(ctx, `${isNuke ? '☢ NUKE' : '💣 유도폭탄'} ${(dBm / 1000).toFixed(1)}km`, scB[0], scB[1] + rB + 12, colB, 'center', 9);
        if (dBm <= 2400) {
          const relSpd = Math.max(300, gunMuzzle + V.len(P.vel));
          const tof = dBm / relSpd;
          const bVel = bm.vel || [0, 0, 0];
          const leadP = [
            bm.pos[0] + bVel[0] * tof,
            bm.pos[1] + bVel[1] * tof + 0.5 * G0 * tof * tof,
            bm.pos[2] + bVel[2] * tof,
          ];
          const lsB = proj(leadP);
          if (lsB) {
            ctx.save();
            ctx.strokeStyle = colB;
            ctx.lineWidth = 1.4;
            ctx.setLineDash([3, 3]);
            ctx.beginPath(); ctx.moveTo(scB[0], scB[1]); ctx.lineTo(lsB[0], lsB[1]); ctx.stroke();
            ctx.setLineDash([]);
            ctx.beginPath(); ctx.arc(lsB[0], lsB[1], 9, 0, Math.PI * 2); ctx.stroke();
            ctx.beginPath(); ctx.arc(lsB[0], lsB[1], 2, 0, Math.PI * 2); ctx.fillStyle = colB; ctx.fill();
            ctx.restore();
          }
        }
      }
    }
  }
  ctx.restore();
}

// 컨퀘스트 AWACS 기지 대공 사통 전용 HUD (진영별 CIWS + 사거리 점등 리드 조준원 + 특수 SAM + 킨잘 ABM + 미니 레이더)
function drawMpBaseAaHud(ctx, W) {
  const aa = W && W.mpBaseAa;
  if (!aa || !aa.active) return;
  const spec = aa.spec;
  const ciws = spec.ciws;
  const sam = spec.sam;
  const isCiws = aa.mode === 'CIWS';

  ctx.save();
  // 1) FLIR 열영상 필터 오버레이
  if (aa.flir) {
    ctx.fillStyle = 'rgba(12, 48, 32, 0.24)';
    ctx.fillRect(0, 0, VW, VH);
    ctx.strokeStyle = 'rgba(84, 255, 168, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(18, 18, VW - 36, VH - 36);
  }

  // 2) 3D 표적 마커 & CIWS 최대 사거리 진입 시 점등되는 예측 리드 조준원
  const targets = (typeof window.MP_NET !== 'undefined' && typeof window.MP_NET.collectBaseAaTargets === 'function')
    ? window.MP_NET.collectBaseAaTargets(W, sam.range) : [];
  for (const item of targets) {
    const ent = item.ent;
    const sc = proj(ent.pos);
    if (!sc) continue;
    const isLocked = (!isCiws && !item.noSamLock && aa.lockTgt === ent);
    const col = item.isNukeBomb
      ? '#ff2a6d'
      : item.isKinzhal
        ? '#ff3878'
        : item.isGuidedBomb
          ? '#facc15'
          : (item.isMsl ? '#ff9f43' : (isLocked ? '#ffd166' : '#ff5a5a'));
    const r = (item.isNukeBomb || item.isKinzhal) ? 15 : ((item.isMsl || item.isGuidedBomb) ? 11 : 13);
    ctx.strokeStyle = col;
    ctx.lineWidth = (isLocked || item.isNukeBomb) ? 2.2 : 1.5;
    if (isLocked) {
      ctx.strokeRect(sc[0] - r - 4, sc[1] - r - 4, (r + 4) * 2, (r + 4) * 2);
      txt(ctx, `LOCK · ${sam.short}`, sc[0], sc[1] - r - 10, '#ffd166', 'center', 10);
    } else {
      ctx.beginPath();
      ctx.moveTo(sc[0], sc[1] - r); ctx.lineTo(sc[0] + r, sc[1]);
      ctx.lineTo(sc[0], sc[1] + r); ctx.lineTo(sc[0] - r, sc[1]);
      ctx.closePath(); ctx.stroke();
      if (!isCiws && item.isGuidedBomb) {
        txt(ctx, '수동요격 전용 (SAM 불가)', sc[0], sc[1] - r - 9, col, 'center', 9);
      }
    }
    const label = item.isNukeBomb
      ? `☢ NUKE ${(item.d / 1000).toFixed(1)}km`
      : item.isKinzhal
        ? `⚡ KINZHAL ${(item.d / 1000).toFixed(1)}km`
        : item.isGuidedBomb
          ? `💣 ${ent.name || '유도폭탄'} ${(item.d / 1000).toFixed(1)}km`
          : `${item.isMsl ? (ent.name || 'MSL') : (ent.callsign || ent.name || 'HOSTILE')} ${(item.d / 1000).toFixed(1)}km`;
    txt(ctx, label, sc[0], sc[1] + r + 13, col, 'center', 9.5);

    // CIWS 모드: 표적(미사일·유도폭탄·적기)이 CIWS 최대 사거리 이내로 진입했을 때부터 예측 리드 조준원 점등!
    if (isCiws && item.d <= ciws.range) {
      const vel = ent.vel || [0, 0, 0];
      const tof = item.d / Math.max(200, ciws.muzzle);
      const leadPos = [
        ent.pos[0] + vel[0] * tof,
        ent.pos[1] + vel[1] * tof + 0.5 * G0 * tof * tof,
        ent.pos[2] + vel[2] * tof,
      ];
      const ls = proj(leadPos);
      if (ls) {
        ctx.save();
        ctx.strokeStyle = item.isNukeBomb ? '#ff2a6d' : ((item.isMsl || item.isGuidedBomb) ? '#ffeb3b' : '#4df0c0');
        ctx.lineWidth = 1.6;
        ctx.setLineDash([4, 3]);
        ctx.beginPath(); ctx.moveTo(sc[0], sc[1]); ctx.lineTo(ls[0], ls[1]); ctx.stroke();
        ctx.setLineDash([]);
        ctx.beginPath(); ctx.arc(ls[0], ls[1], 11, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(ls[0], ls[1], 2.2, 0, Math.PI * 2); ctx.fillStyle = ctx.strokeStyle; ctx.fill();
        ctx.restore();
      }
    }
  }

  // 3) 중앙 조준경 (CIWS 탄도 조준경 vs 특수 SAM 광학 조준경)
  const cx = VW / 2, cy = VH / 2;
  ctx.strokeStyle = isCiws ? (aa.overheated ? '#ff5252' : '#4df0c0') : '#ffd166';
  ctx.lineWidth = 1.6;
  if (isCiws) {
    ctx.beginPath(); ctx.arc(cx, cy, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - 42, cy); ctx.lineTo(cx - 12, cy);
    ctx.moveTo(cx + 12, cy); ctx.lineTo(cx + 42, cy);
    ctx.moveTo(cx, cy - 42); ctx.lineTo(cx, cy - 12);
    ctx.moveTo(cx, cy + 12); ctx.lineTo(cx, cy + 42);
    ctx.stroke();
    // 과열 원호 게이지
    if (aa.heat > 1) {
      ctx.strokeStyle = aa.overheated ? '#ff3b3b' : (aa.heat > 75 ? '#ff9f43' : '#4df0c0');
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(cx, cy, 33, -Math.PI / 2, -Math.PI / 2 + (aa.heat / 100) * Math.PI * 2);
      ctx.stroke();
    }
  } else {
    ctx.strokeRect(cx - 44, cy - 32, 88, 64);
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy); ctx.lineTo(cx + 16, cy);
    ctx.moveTo(cx, cy - 16); ctx.lineTo(cx, cy + 16);
    ctx.stroke();
  }

  // 4) 상단 상태 배너 (진영 · 모드 · 킨잘 ABM 상태)
  const topW = 620, topX = (VW - topW) / 2, topY = 14;
  drawChamferBox(ctx, topX, topY, topW, 46, 'rgba(6, 18, 28, 0.88)', isCiws ? '#4df0c0' : '#ffd166', 6, 1.5);
  txtFit(ctx, `🛡 기지 대공 사통 | ${spec.faction} · ${isCiws ? ciws.name : sam.name}${aa.flir ? ' · [FLIR]' : ''}${!isCiws && aa.samZoom ? ' · [2.5x]' : ''}`, VW / 2, topY + 18, topW - 20, '#e6f9ff', 'center', 11.5, 9);
  const abmTxt = isCiws
    ? '킨잘 ABM 자동요격: 비작동 ([2] 특수 SAM 모드 전환 시 가동) · CIWS 줌 없음'
    : `⚡ 킨잘 ABM 자동요격: 가동 중 (${sam.short} · 사거리 ${(sam.abmRange / 1000).toFixed(0)}km · 예상요격률 ${Math.round(sam.abmPk * 100)}%)`;
  txtFit(ctx, abmTxt, VW / 2, topY + 37, topW - 20, isCiws ? '#94a3b8' : '#00f0ff', 'center', 10, 8);

  // 5) 우상단 미니 전술 레이더 (관제 연속성 유지)
  const mr = 74, mcx = VW - mr - 22, mcy = 84 + mr;
  ctx.fillStyle = 'rgba(4, 18, 26, 0.84)';
  ctx.beginPath(); ctx.arc(mcx, mcy, mr, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(77, 240, 192, 0.55)'; ctx.lineWidth = 1.4; ctx.stroke();
  ctx.beginPath(); ctx.arc(mcx, mcy, mr * 0.5, 0, Math.PI * 2); ctx.strokeStyle = 'rgba(77, 240, 192, 0.22)'; ctx.stroke();
  // 포탑 시선 콘
  const fovRad = 0.32;
  ctx.fillStyle = 'rgba(77, 240, 192, 0.14)';
  ctx.beginPath(); ctx.moveTo(mcx, mcy);
  ctx.arc(mcx, mcy, mr, -aa.yaw - Math.PI / 2 - fovRad, -aa.yaw - Math.PI / 2 + fovRad);
  ctx.closePath(); ctx.fill();
  const rScale = mr / Math.max(12000, sam.range);
  for (const item of targets) {
    const dx = (item.ent.pos[0] - aa.pos[0]) * rScale;
    const dz = -(item.ent.pos[2] - aa.pos[2]) * rScale;
    if (Math.hypot(dx, dz) > mr - 4) continue;
    ctx.fillStyle = item.isKinzhal ? '#ff3878' : (item.isMsl ? '#ffeb3b' : '#ff5a5a');
    ctx.beginPath(); ctx.arc(mcx + dx, mcy + dz, item.isKinzhal ? 4 : 2.6, 0, Math.PI * 2); ctx.fill();
  }
  txt(ctx, `RADAR ${(sam.range / 1000).toFixed(0)}km`, mcx, mcy + mr + 14, '#7de8d0', 'center', 9.5);

  // 6) 하단 무장 · 과열 · 장전 바
  const bw = 760, bx = (VW - bw) / 2, by = VH - 72;
  drawChamferBox(ctx, bx, by, bw, 60, 'rgba(6, 18, 28, 0.92)', isCiws ? '#4df0c0' : '#ffd166', 6, 1.5);
  const ciwsStat = aa.overheated
    ? `🔥 과열/장전 공백 ${aa.coolT.toFixed(1)}s`
    : `열 ${Math.round(aa.heat)}% (사거리 ${(ciws.range / 1000).toFixed(1)}km)`;
  const shortSamStat = ciws.hasShortSam
    ? ` | [우클릭] 57E6-E: ${aa.shortSamReloadT > 0 ? `장전공백 ${Math.ceil(aa.shortSamReloadT)}s` : `${aa.shortSamAmmo}/${ciws.shortSam.ammoMax}`}`
    : '';
  const samStat = aa.samReloadT > 0
    ? `재장전 ${Math.ceil(aa.samReloadT)}s`
    : `${aa.samAmmo}/${sam.ammoMax}발`;
  txtFit(ctx, `[1] CIWS: ${ciws.short} (${ciwsStat}${shortSamStat})   ||   [2] 특수 SAM: ${sam.short} (${samStat})`, VW / 2, by + 22, bw - 20, '#e6f9ff', 'center', 10.5, 8.5);
  txtFit(ctx, isCiws
    ? '[좌클릭] CIWS 사격 · [1/2] 모드 전환 · [F] FLIR · [F5 / ESC] AWACS 관제 복귀'
    : '[Space / 좌클릭] 특수 SAM 발사 · [우클릭] 2.5x 줌 · [T] 표적 전환 · [F] FLIR · [F5 / ESC] AWACS 복귀',
    VW / 2, by + 44, bw - 20, '#9bd6e8', 'center', 9.5, 8);
  ctx.restore();
}

function renderFrame(ctx, W, view, frameDt) {
  VW = view.w; VH = view.h;
  _losFrameCache.clear();
  const isBaseAaView = !!(W.isMultiplayer && W.mpBaseAa && W.mpBaseAa.active);
  const agmZoom = (W.player.alive && W.player.wsel === 6 && (typeof isAgmActiveOnSlot6 === 'function' ? isAgmActiveOnSlot6(W.player) : W.player.hasAgm)) ? AGM.zoom : 1; // AGM-65 활성 시에만 추가 확대 (우클릭 확대와 중첩)
  FOCAL = VH * 1.25 * (view.zoom || 1) * agmZoom;
  if (isBaseAaView) FOCAL = VH * 1.25 * (W.mpBaseAa.mode === 'SAM' && W.mpBaseAa.samZoom ? 2.5 : 1.0);
  else if (W.cutscene) FOCAL = VH * 1.25 * CUTSCENE.focalMul;   // 컷신: 망원
  else if (W.isMultiplayer && W.mpFocusCam && W.mpFocusCam.t > 0) FOCAL = VH * 1.25 * 1.85;
  else if (W.isMultiplayer && W.mpDfmThreat && W.mpDfmThreat.exec && W.mpDfmThreat.exec.t > 0) {
    const ex = W.mpDfmThreat.exec;
    const frac = clamp(1 - ex.t / Math.max(0.1, ex.dur), 0, 1);
    const brakeDip = Math.sin(frac * Math.PI);
    // 반격 시전 FOV: 급제동 순간 부드럽게 살짝 넓어졌다가(×0.88~0.90) 강제 CRA 줌(×1.12)으로 자연 연결
    FOCAL *= (1.0 + 0.12 * frac) - (ex.isPsm ? 0.12 : 0.08) * brakeDip;
  }
  else if (W.isMultiplayer && W.mpDfmCountered && W.mpDfmCountered.t > 0) {
    const ct = W.mpDfmCountered;
    const frac = clamp(1 - ct.t / Math.max(0.1, ct.dur || 1.6), 0, 1);
    // 반격 피격(코브라 오버슈트 쇼크) FOV: 급격한 광각 충격(0.76) -> 정상 시점(1.0) 복귀
    FOCAL *= 0.76 + 0.24 * Math.pow(frac, 1.4);
  }
  else if (W.isMultiplayer && W.mpDfmState && W.mpDfmState.active) FOCAL *= 1.12 + 0.14 * (W.mpDfmState.circleProg || 0);
  else if (W.isMultiplayer && W.mpAsmState && W.mpAsmState.active) FOCAL *= 0.88 - 0.04 * (W.mpAsmState.progress || 0);
  updateCamera(W, view.mode, frameDt || (1 / 60), view);
  const pal = typeof computeSkyPalette === 'function' ? computeSkyPalette(W) : { top: [70, 120, 190], hor: [170, 205, 235], fog: [205, 224, 242], lightMul: 1 };
  const g = ctx.createLinearGradient(0, 0, 0, VH);
  g.addColorStop(0, `rgb(${pal.top[0]},${pal.top[1]},${pal.top[2]})`);
  g.addColorStop(0.55, `rgb(${pal.hor[0]},${pal.hor[1]},${pal.hor[2]})`);
  g.addColorStop(1, `rgb(${pal.fog[0]},${pal.fog[1]},${pal.fog[2]})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
  drawTerrain(ctx, W);
  if (typeof drawWeatherClouds3D === 'function') drawWeatherClouds3D(ctx, W, pal);
  drawWorld(ctx, W);
  if (W.isMultiplayer && W.mpMatch && ((Array.isArray(W.mpMatch.zones) && W.mpMatch.zones.length) || (W.mpMatch.mode === 'CAPITAL_CONQUEST' && W.mpMatch.conquest))) {
    drawMpDominationZones3D(ctx, W);
  }
  if (typeof drawWeatherScreenEffects === 'function') drawWeatherScreenEffects(ctx, W, pal);
  if (W.cutscene) { drawCutsceneOverlay(ctx, W); return; }   // 컷신: HUD/오버레이 없음
  if (W.eject) {
    drawEjectionHud(ctx, W);
  } else if (isBaseAaView) {
    drawMpBaseAaHud(ctx, W);
  } else if (W.player && W.player.isSurface && W.player.alive && typeof drawSurfaceHud === 'function') {
    drawSurfaceHud(ctx, W, W.player);
    drawMpMatchHud(ctx, W, W.player);
    drawMpLogisticsAndAwacsHud(ctx, W);
  } else {
    drawHud(ctx, W, view);
    drawMpLogisticsAndAwacsHud(ctx, W);
    if (typeof drawEjectionHud === 'function') drawEjectionHud(ctx, W);
  }
  drawGlocOverlay(ctx, W);
  drawMissileCam(ctx, W);
  drawKh29Pip(ctx, W);
  drawLantirnPip(ctx, W);
  if (typeof drawTrainingHud === 'function') drawTrainingHud(ctx, W);
  if (view.map) drawMap(ctx, W, view);
  drawSituationalTutorial(ctx, W);
  if (view.paused && !W.over && !W.isMultiplayer) drawPauseMenu(ctx, W, view);
  drawOverlay(ctx, W);
}

function pickTrack(W, mx, my) {
  const P = W.player, R = P.radar; if (!P.alive || P.ac.noRadar || (R.mode === 'STT' && maxStt(P) === 1)) return;
  let best = null, bd = 90;
  for (const tr of Object.values(R.tracks)) {
    if (!tr.e.alive || tr.age > 8) continue;
    const s = proj(V.madd(tr.pos, tr.vel, tr.age)); if (!s) continue;
    const dd = Math.hypot(s[0] - mx, s[1] - my); if (dd < bd) { bd = dd; best = tr.e.id; }
  }
  for (const l of linkOnly(W)) {   // 윙맨 링크 표적도 마우스로 선택
    const s = proj(V.madd(l.pos, l.vel, W.t - l.t)); if (!s) continue;
    const dd = Math.hypot(s[0] - mx, s[1] - my); if (dd < bd) { bd = dd; best = l.e.id; }
  }
  if (best != null) R.tgt = best;
}
