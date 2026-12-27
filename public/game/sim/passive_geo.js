// [sim/passive_geo.js] 수동 위치탐지 + L밴드 방위 경고 (docs/PASSIVE_GEOLOCATION_SPEC.md)
//  - F-22A(ALR-94): RWR에 잡힌 방향으로 레이더를 아주 짧게 큐잉 → 약 1초 뒤 정확한 항적. 적 RWR은 감지하지 못하며 레이더 OFF에서도 동작
//  - F-35 · Rafale(ASQ-239 / SPECTRA): 큐잉 없이 수동 위치추정. 방위 즉시, 거리 확정에 5~12초, 거리 오차 ±3% → ±1%
//  - 완성된 항적은 T 표적 전환에 포함되고 능동(ARH) 미사일만 발사한다. 상대는 시커가 켜질 때까지 경고를 받지 않는다
//  - 적 AI(F-22A · F-35 · Rafale)는 HARD 이상에서 같은 방식을 쓴다
//  - Su-57 L밴드(주익 앞전): 스텔스 표적의 방위만 알려 준다 (거리 · 락 · 사격 불가)
const PASSIVE_GEO = {
  cueKeys: ['f22'],
  esmKeys: ['f35a', 'f35a_rok', 'f35a_eur', 'f35a_jp', 'f35b', 'f35b_eur', 'f35b_jp', 'f35c', 'f35c_nuke', 'rafale', 'rafale_m', 'rafale_f5'],
  aiCueKeys: ['22s', 'f22'],
  aiEsmKeys: ['35', '35c', 'rf', 'f35a', 'f35c', 'rafale', 'rafale_m'],
  aiDiffs: ['hard', 'ace', 'apex', 'omega'],
  cueT: 1.0,            // 레이더 큐잉 항적 완성 시간(초)
  esmHeadOnT: 12,       // 정면 접근 시 거리 확정 시간(초)
  esmBeamT: 5,          // 시선에 직각으로 날 때 (기선이 길어져 빨라진다)
  errStart: 0.03, errMin: 0.01, errSettleT: 10,   // 거리 오차 비율: 확정 직후 ±3% → 10초 뒤 ±1%
  maxRange: 150000,     // 수동 탐지 최대 거리
  decayT: 6,            // 방사가 끊기면 추정 진행도가 0으로 떨어지는 시간
  holdT: 6,             // 확정 항적을 갱신 없이 유지하는 시간
  aiMinRange: 22000, aiRangeFrac: 0.7, aiCooldownT: 25, aiSilentT: 8,
  coopT: 1.0, coopAngleDeg: 4,   // 협동 삼각측량: 두 수동 탐지기의 시선 교차각이 이 이상이면 거리를 바로 확정
};
const LBAND_SPEC = { keys: ['su57'], rangeMul: 2.0, azDeg: 120, elDeg: 60, updateT: 0.5, jitterDeg: 3 };

function passiveGeoMode(ac) {
  if (!ac) return null;
  if (PASSIVE_GEO.cueKeys.includes(ac.key)) return 'CUE';
  return PASSIVE_GEO.esmKeys.includes(ac.key) ? 'ESM' : null;
}
// RWR에 걸리는 방사원인가: 원격 플레이어는 동기화된 radarOn, AI는 RWR과 같은 기준(rad.state)
function passiveEmitting(e) {
  if (!e || !e.alive || e._psvSilentT > 0) return false;
  if (e.isRemotePlayer || e.peerId) return e.radarOn !== false;
  return !!(e.rad && e.rad.state && e.rad.state !== 'NONE');
}
function passiveHidden(obs, e) {
  if (e.cloaked && typeof cloakVisibility === 'function' && !cloakVisibility(obs.pos, e).radar) return true;
  return typeof isIepwsRearBlocked === 'function' && isIepwsRearBlocked(obs.pos, e);
}
// 시선에 대한 자기 속도의 횡성분 비율 (0 = 정면/후면, 1 = 직각)
function passiveBeamFrac(obs, e) {
  const los = V.norm(V.sub(e.pos, obs.pos)), v = obs.vel || [0, 0, 0], s = V.len(v);
  if (s < 1) return 0;
  const c = V.dot(v, los) / s;
  return Math.sqrt(Math.max(0, 1 - c * c));
}
function passiveNewSolution(e, src) {
  return { e, src, prog: 0, ready: false, readyT: 0, age: 0, bias: rsym(1), errFrac: src === 'CUE' ? 0 : PASSIVE_GEO.errStart, errVec: [0, 0, 0] };
}
// 한 프레임 갱신. feeding = 이번 프레임에 정보가 들어오는가, rate = 진행도 증가율(1/s)
function passiveAdvance(obs, s, feeding, rate, dt) {
  if (feeding) {
    s.prog = Math.min(1, s.prog + rate * dt); s.age = 0;
    if (s.prog >= 1 - 1e-9) s.ready = true;
    if (s.ready) s.readyT += dt;
  } else {
    s.age += dt;
    if (!s.ready) s.prog = Math.max(0, s.prog - dt / PASSIVE_GEO.decayT);
  }
  if (s.src === 'ESM') {
    const k = Math.min(1, s.readyT / PASSIVE_GEO.errSettleT);
    s.errFrac = s.coop ? PASSIVE_GEO.errMin : PASSIVE_GEO.errStart - (PASSIVE_GEO.errStart - PASSIVE_GEO.errMin) * k;
  }
  const rel = V.sub(s.e.pos, obs.pos), d = V.len(rel);
  s.errVec = s.src === 'CUE' ? [0, 0, 0] : V.mul(V.norm(rel), d * s.errFrac * s.bias);
}
function passiveEstPos(s) { return V.add(s.e.pos, s.errVec || [0, 0, 0]); }
function passiveSolution(P, id) {
  const s = P && P.psv && id != null ? P.psv[id] : null;
  return s && s.ready && s.e.alive ? s : null;
}

function stepPassiveGeo(W, P, dt) {
  stepLBand(W, P, dt);
  const mode = P && P.alive ? passiveGeoMode(P.ac) : null;
  if (!mode) { if (P) P.psv = {}; return; }
  const prev = P.psv || {}, next = {};
  const radarOk = !P.ac.noRadar && !((P.radarEmpT || 0) > 0) && !(P.subsys && P.subsys.radome && P.subsys.radome.dead);
  for (const e of [...W.bombers, ...W.escorts]) {
    if (!e.alive || e.friendly || e.side === 0) continue;
    let s = prev[e.id];
    const rel = V.sub(e.pos, P.pos), d = V.len(rel);
    const hidden = passiveHidden(P, e);
    const emitting = !hidden && d < PASSIVE_GEO.maxRange && passiveEmitting(e);
    let feeding = false, rate = 0, mate = null;
    if (mode === 'CUE') {
      // 처음에는 방사원이 필요하고, 항적이 생긴 뒤에는 레이더 반사로 갱신한다 (조사각 · 탐지거리 · 시선 조건)
      if (!hidden && radarOk && (emitting || (s && s.ready)) && radarInScan(P, rel) && d < getEffectiveRadarRanges(P, e, W).detR && hasLOS(P.pos, e.pos)) {
        feeding = true; rate = 1 / PASSIVE_GEO.cueT;
      }
    } else if (emitting && hasLOS(P.pos, e.pos)) {
      mate = passiveCoopPartner(W, P, e);
      const b = passiveBeamFrac(P, e);
      feeding = true; rate = mate ? 1 / PASSIVE_GEO.coopT : 1 / (PASSIVE_GEO.esmHeadOnT + (PASSIVE_GEO.esmBeamT - PASSIVE_GEO.esmHeadOnT) * b);
    }
    if (!s && !feeding) continue;
    if (!s) s = passiveNewSolution(e, mode);
    s.e = e;
    const hadCoop = s.ready && s.coop;
    s.coop = !!mate;
    passiveAdvance(P, s, feeding, rate, dt);
    if (s.ready && s.coop && !hadCoop && !s.coopCalled) { s.coopCalled = true; call(W, 'COOP TRIANGULATION', '#ffb347'); }
    if (s.age > PASSIVE_GEO.holdT || (!s.ready && s.prog <= 0)) continue;
    next[e.id] = s;
  }
  P.psv = next;
  // 레이더 처리(OFF · 노치 등)가 선택 표적을 지워도, 수동 항적으로 고른 표적은 유지한다
  const R = P.radar;
  if (R.tgt != null) P._psvSel = next[R.tgt] && next[R.tgt].ready ? R.tgt : null;
  else if (P._psvSel != null && next[P._psvSel] && next[P._psvSel].ready) R.tgt = P._psvSel;
}

// ===== 협동 삼각측량 (데이터링크 아군 수동 탐지기) =====
function passiveCanLink(ac) { return !ac || (typeof getAircraftDatalink === 'function' ? getAircraftDatalink(ac).id !== 'NONE' : true); }
function passiveCoopPartner(W, P, e) {
  if (!passiveCanLink(P.ac)) return null;
  const los = V.sub(e.pos, P.pos);
  return (W.wingmen || []).find((w) => w.alive && !w.gs && !w.rtbState && w.ac && passiveGeoMode(w.ac) && passiveCanLink(w.ac) &&
    V.angle(los, V.sub(e.pos, w.pos)) >= PASSIVE_GEO.coopAngleDeg * D2R && hasLOS(w.pos, e.pos)) || null;
}

// ===== 윙맨 전파 통제 (Numpad 6) =====
// 전파 침묵 윙맨은 자체 레이더를 끄고, 플레이어 · 다른 윙맨 · 데이터링크 · 수동 항적이 표적을 갖고 있을 때만 능동탄을 쏜다
function wingExternalTrack(W, w, T) {
  if (!T || !T.alive || !passiveCanLink(w.ac)) return false;
  const P = W.player;
  if (P && P.alive) {
    if (passiveSolution(P, T.id)) return true;
    const R = P.radar, tr = R && R.tracks && R.tracks[T.id];
    if (R && R.sensor === 'RADAR' && tr && (tr.tws || isStt(P, T.id)) && tr.age < 2) return true;
  }
  if ((W.wingmen || []).some((x) => x !== w && x.alive && !x.silent && x.tgt === T && x.rad && (x.rad.state === 'TWS' || x.rad.state === 'STT'))) return true;
  return typeof linkFresh === 'function' && !!linkFresh(W, T);
}
function wingRadarOk(W, w, T) {
  if (w.rad && (w.rad.state === 'TWS' || w.rad.state === 'STT')) return true;
  return !!w.silent && wingExternalTrack(W, w, T);
}
function cycleWingmanEmcon(W) {
  const all = typeof getCoreWingmen === 'function' ? getCoreWingmen(W) : [];
  const core = all.filter((w) => w.alive);
  if (!core.length) { msg(W, '지시할 윙맨이 없습니다', 1.5); return null; }
  const sel = W.wingSel || 0, one = sel >= 1 && all[sel - 1] && all[sel - 1].alive ? all[sel - 1] : null;
  if (one) {
    one.silent = !one.silent;
    msg(W, (one.code || 'WING ' + sel) + (one.silent ? ': 라저 — 전파 침묵' : ': 라저 — 레이더 송신'), 2.5);
    return one.silent ? 'SILENT' : 'ON';
  }
  const order = ['NORMAL', 'SILENT', 'ILLUM'];
  const mode = order[(Math.max(0, order.indexOf(W.wingEmcon || 'NORMAL')) + 1) % order.length];
  W.wingEmcon = mode;
  core.forEach((w, i) => { w.silent = mode === 'SILENT' || (mode === 'ILLUM' && i > 0); });
  msg(W, mode === 'SILENT' ? '전체 편대: 전파 침묵 — 레이더 송신 중지' : mode === 'ILLUM' ? '전체 편대: ' + (core[0].code || '1번기') + '만 조사, 나머지 전파 침묵' : '전체 편대: 레이더 송신 재개', 3);
  return mode;
}

// 미사일 중간유도용: 발사 모기가 이 표적의 수동 항적을 갖고 있는가
function passiveTrackFor(W, own, o, m) {
  if (m && m._fromRemote) return { e: o, errVec: [0, 0, 0] };   // 원격 발사탄: 판정은 발사자 쪽이 한다
  if (!own || !own.alive) return null;
  if (own.kind === 'player') return passiveSolution(own, o.id);
  if (own.side === 0) return wingExternalTrack(W, own, o) ? { e: o, errVec: [0, 0, 0] } : null;   // 전파 침묵 윙맨: 편대가 가진 항적으로 유도
  const s = own._psv;
  return s && s.ready && s.e === o && s.age <= PASSIVE_GEO.holdT ? s : null;
}

// ===== 적 AI =====
function passiveAiMode(e) {
  const keys = [e.code, e.model, e.ac && e.ac.key, e.ace].map((k) => String(k || '').toLowerCase());
  if (keys.some((k) => PASSIVE_GEO.aiCueKeys.includes(k))) return 'CUE';
  return keys.some((k) => PASSIVE_GEO.aiEsmKeys.includes(k)) ? 'ESM' : null;
}
function stepAiPassive(W, dt) {
  const P = W.player;
  for (const e of W.escorts) {
    if (e._psvSilentT > 0) e._psvSilentT -= dt;
    if (e._psvCd > 0) e._psvCd -= dt;
  }
  if (!P || !P.alive || typeof DIFF === 'undefined' || !PASSIVE_GEO.aiDiffs.includes(DIFF.key)) return;
  if (W.testNoEnemyFire) return;
  const pEmit = !!(!P.ac.noRadar && P.radar && P.radar.sensor === 'RADAR' && !((P.radarEmpT || 0) > 0));
  const emitters = pEmit ? [P] : [];
  for (const w of (typeof getCoreWingmen === 'function' ? getCoreWingmen(W) : [])) if (w.alive && !w.gs && !w.silent && w.rad && w.rad.state !== 'NONE') emitters.push(w);
  for (const e of W.escorts) {
    if (!e.alive || e.isRemotePlayer || e.friendly || e.side === 0) continue;
    const mode = passiveAiMode(e);
    if (!mode) continue;
    let s = e._psv;
    let T = s && s.e && s.e.alive && (emitters.includes(s.e) || (mode === 'CUE' && s.ready)) ? s.e : null;
    if (!T) { T = emitters.slice().sort((a, b) => V.dist(a.pos, e.pos) - V.dist(b.pos, e.pos))[0] || (s && s.e && s.e.alive ? s.e : null); if (s && T !== s.e) s = e._psv = null; }
    if (!T) { e._psv = null; continue; }
    const emit = emitters.includes(T);
    const rel = V.sub(T.pos, e.pos), d = V.len(rel);
    let feeding = false, rate = 0;
    const seen = d < PASSIVE_GEO.maxRange && !passiveHidden(e, T) && hasLOS(e.pos, T.pos);
    if (mode === 'CUE') {
      const stealth = typeof getDynamicStealthRwsRange === 'function' ? getDynamicStealthRwsRange(e, T, W) : null;
      const cueR = Math.min(60000 * (DIFF.rangeMul || 1), stealth ? stealth.effRwsDet : Infinity);
      if (seen && (emit || (s && s.ready)) && d < cueR && V.angle(rel, e.f) < 72 * D2R) { feeding = true; rate = 1 / PASSIVE_GEO.cueT; }
    } else if (seen && emit) {
      const b = passiveBeamFrac(e, T);
      feeding = true; rate = 1 / (PASSIVE_GEO.esmHeadOnT + (PASSIVE_GEO.esmBeamT - PASSIVE_GEO.esmHeadOnT) * b);
    }
    if (!s && !feeding) continue;
    if (!s) s = e._psv = passiveNewSolution(T, mode);
    s.e = T;
    passiveAdvance(e, s, feeding, rate, dt);
    if (s.age > PASSIVE_GEO.holdT || (!s.ready && s.prog <= 0)) { e._psv = null; continue; }
    if (!s.ready || !e.st || !(e.st.aim120 > 0) || e.mslT > 0 || e._psvCd > 0 || e.crippledSpin || e.fcsStall) continue;
    if (e.rad && e.rad.state === 'STT') continue;   // 이미 레이더로 락한 상태면 일반 교전 로직이 쏜다
    const key = (e.slot2 && WPN[e.slot2] && WPN[e.slot2].seek === 'ARH') ? e.slot2 : 'aim120';
    if (d < PASSIVE_GEO.aiMinRange || d > maxLaunchRange(key, e.pos[1]) * PASSIVE_GEO.aiRangeFrac || V.angle(rel, e.f) > 48 * D2R) continue;
    if (typeof canSquadFireMissile === 'function' && !canSquadFireMissile(W, e, T, true)) continue;
    e.st.aim120--; e.mslT = 10.5; e._psvCd = PASSIVE_GEO.aiCooldownT; e._psvSilentT = PASSIVE_GEO.aiSilentT;
    e._psvShot = true;
    launch(W, e, key, T);
    e._psvShot = false;
    if (typeof markSquadMissileFired === 'function') markSquadMissileFired(W, e, T);
  }
}

// ===== Su-57 L밴드 방위 경고 =====
function stepLBand(W, P, dt) {
  if (!P || !P.ac || !LBAND_SPEC.keys.includes(P.ac.key)) { if (P) P.lband = []; return; }
  P.lbandT = (P.lbandT || 0) - dt;
  if (P.lbandT > 0) return;
  P.lbandT = LBAND_SPEC.updateT;
  const R = P.radar, out = [];
  const on = P.alive && R && R.sensor === 'RADAR' && !((P.radarEmpT || 0) > 0) && !(P.subsys && P.subsys.radome && P.subsys.radome.dead);
  if (on) {
    for (const e of [...W.bombers, ...W.escorts]) {
      if (!e.alive || e.friendly || e.side === 0) continue;
      const tier = getStealthTier(e);
      if (tier !== 'gen5' && tier !== 'gen6') continue;
      const tr = R.tracks && R.tracks[e.id];
      if (tr && tr.age < 2.5) continue;   // X밴드가 이미 잡은 표적은 일반 항적으로 표시
      const rel = V.sub(e.pos, P.pos), a = radarBodyAngles(P, rel), sr = getDynamicStealthRwsRange(P, e, W);
      if (!sr || Math.abs(a.az) > LBAND_SPEC.azDeg || Math.abs(a.el) > LBAND_SPEC.elDeg) continue;
      if (V.len(rel) > sr.effRwsDet * LBAND_SPEC.rangeMul || !hasLOS(P.pos, e.pos)) continue;
      out.push({ id: e.id, az: a.az + rsym(LBAND_SPEC.jitterDeg) });
    }
  }
  const had = new Set((P.lband || []).map((c) => c.id));
  const fresh = out.find((c) => !had.has(c.id));
  if (fresh && (W.t || 0) >= (P.lbandMsgT || 0)) {
    P.lbandMsgT = (W.t || 0) + 8;
    const a = Math.round(fresh.az);
    call(W, 'L-BAND: STEALTH BEARING ' + (a >= 0 ? 'R' : 'L') + Math.abs(a) + '°', '#ffb347');
  }
  P.lband = out;
}

// ===== HUD / 레이더 화면 =====
function drawPassiveGeoHud(ctx, W) {
  const P = W.player;
  if (!P || !P.psv) return;
  for (const s of Object.values(P.psv)) {
    const pos = passiveEstPos(s), d = V.dist(pos, P.pos), q = dirScr(V.norm(V.sub(pos, P.pos)));
    if (!q || q[0] < 0 || q[0] > VW || q[1] < 0 || q[1] > VH) continue;
    const sel = P.radar && P.radar.tgt === s.e.id, col = sel ? '#ffea55' : '#ffb347';
    if (!s.ready) { txt(ctx, s.src + ' ' + Math.round(s.prog * 100) + '%', q[0], q[1] + 24, 'rgba(255,179,71,0.8)', 'center', 10); continue; }
    ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = sel ? 2 : 1.3; ctx.beginPath();
    ctx.moveTo(q[0], q[1] - 11); ctx.lineTo(q[0] + 11, q[1]); ctx.lineTo(q[0], q[1] + 11); ctx.lineTo(q[0] - 11, q[1]); ctx.closePath(); ctx.stroke(); ctx.restore();
    txt(ctx, (s.src === 'CUE' ? 'CUE ' : s.coop ? 'COOP ' : 'ESM ') + (d / 1000).toFixed(1) + 'km' + (sel ? '' : ' [T]'), q[0], q[1] + 24, col, 'center', 10.5);
  }
}
function drawPassiveScope(ctx, W, box) {
  const P = W.player, { x0, y0, w, h, RNG, SAZ } = box;
  const half = (w / 2 - 10) / SAZ, hf = V.norm([P.f[0], 0, P.f[2]]), hr = [hf[2], 0, -hf[0]];
  ctx.save();
  for (const c of (P.lband || [])) {
    const x = x0 + w / 2 + clamp(c.az, -SAZ, SAZ) * half;
    ctx.fillStyle = 'rgba(255,179,71,0.28)'; ctx.fillRect(x - 4, y0 + 36, 8, h - 42);
    txt(ctx, 'L', x, y0 + 40, '#ffb347', 'center', 9);
  }
  for (const s of Object.values(P.psv || {})) {
    if (!s.ready) continue;
    const rel = V.sub(passiveEstPos(s), P.pos), d = V.len(rel), az = Math.atan2(V.dot(rel, hr), V.dot(rel, hf)) * R2D;
    if (Math.abs(az) > SAZ) continue;
    const x = x0 + w / 2 + az * half, y = y0 + h - 6 - Math.min(1, d / RNG) * (h - 26), sel = P.radar.tgt === s.e.id;
    ctx.strokeStyle = sel ? '#ffea55' : '#ffb347'; ctx.lineWidth = 1.4; ctx.beginPath();
    ctx.moveTo(x, y - 6); ctx.lineTo(x + 6, y); ctx.lineTo(x, y + 6); ctx.lineTo(x - 6, y); ctx.closePath(); ctx.stroke();
  }
  ctx.restore();
}
