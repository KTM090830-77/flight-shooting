// Extracted from sim/weapons.js — Radar, IRST, Stealth, NCTR, DIRCM, CM, EW/Jamming, Datalink, Seeker & RWR
function liveTracks(P) {
  return Object.values(P.radar.tracks).filter((tr) => tr.e.alive && tr.age < 8).sort((a, b) => V.dist(a.pos, P.pos) - V.dist(b.pos, P.pos));
}

const maxStt = (P) => (P && P.hasIepws && typeof IEPWS_SPEC !== 'undefined') ? Math.min(P.ac.maxStt || 1, IEPWS_SPEC.equipMaxStt || 2) : (P.ac.maxStt || 1);

function isStt(P, id) {
  const R = P && (P.radar || P);
  if (!R) return false;
  return (R.sttSet && R.sttSet.includes(id)) || (R.mode === 'STT' && R.tgt === id && !(R.sttSet && R.sttSet.length));
}

function setStt(R, ids) { R.sttSet = ids; if (ids.length) R.mode = 'STT'; else if (R.mode === 'STT') R.mode = 'TWS'; }

function cycleTgpTarget(W, P) {
  const maxR = (typeof LANTIRN !== 'undefined' ? LANTIRN.range : 28000);
  const gimb = ((typeof LANTIRN !== 'undefined' ? LANTIRN.gimbalDeg : 135) * D2R);
  const cands = (W.ground || []).filter((g) => {
    if (!g.alive) return false;
    const rel = V.sub(g.pos, P.pos), d = V.len(rel);
    return d <= maxR && V.angle(rel, P.f) <= gimb && hasLOS(P.pos, [g.pos[0], g.pos[1] + 6, g.pos[2]]);
  }).sort((a, b) => V.angle(V.sub(a.pos, P.pos), P.f) - V.angle(V.sub(b.pos, P.pos), P.f));
  if (!cands.length) {
    P.tgpTgt = null; P.tgpPt = null; P.tgpMode = 'BORE';
    msg(W, 'LANTIRN TGP: 사거리(28km) 및 시야각 내 포착 가능한 지상 표적이 없습니다', 2);
    return;
  }
  const curIdx = cands.indexOf(P.tgpTgt);
  const next = cands[(curIdx + 1) % cands.length];
  P.tgpTgt = next;
  P.tgpPt = next.pos.slice();
  P.tgpMode = 'POINT';
  const tName = next.name || (next.kind === 'sam' ? 'SAM' : next.kind === 'aag' ? 'AAG' : next.kind.toUpperCase());
  call(W, `LANTIRN POINT TRACK [${tName}]`, '#7dff8a');
  msg(W, `LANTIRN 타게팅 포드 락온: ${tName} (${(V.dist(next.pos, P.pos) / 1000).toFixed(1)}km) — AGM-65 매버릭 자동 슬레이빙 완료`, 3);
}

function lockTgpArea(W) {
  const P = W.player;
  if (!P || !P.alive || !P.ac || !P.ac.hasTgp) return false;
  if (P.tgpMode === 'POINT' || P.tgpMode === 'AREA') {
    const pt = agmPoint(P.pos, V.norm(P.seekDir || P.f), 28000);
    if (pt) {
      let snap = null, bestD = 350;
      for (const g of (W.ground || [])) {
        if (!g.alive) continue;
        const d = Math.hypot(g.pos[0] - pt[0], g.pos[2] - pt[2]);
        if (d < bestD) { snap = g; bestD = d; }
      }
      if (snap) {
        P.tgpTgt = snap; P.tgpPt = snap.pos.slice(); P.tgpMode = 'POINT';
        msg(W, `LANTIRN POINT TRACK: ${snap.name || snap.kind.toUpperCase()} 표적 고정`, 2);
      } else {
        P.tgpTgt = null; P.tgpPt = pt.slice(); P.tgpMode = 'AREA';
        msg(W, `LANTIRN AREA TRACK: 지면 좌표 고정 (${(V.dist(pt, P.pos) / 1000).toFixed(1)}km)`, 2);
      }
      return true;
    }
  }
  cycleTgpTarget(W, P);
  return true;
}

function recordHitFeedback(W, opts) {
  if (!W) return;
  const o = opts || {};
  const prev = W.hitInfo;
  if (prev && prev.t === W.t) {
    if (prev.kill) return;
    if (prev.crit && !o.kill && !o.crit) return;
  }
  W.hitSeq++;
  W.hitInfo = { t: W.t, kill: !!o.kill, crit: !!o.crit, partTag: o.partTag || null };
}

function isAirTargetCrippled(e) {
  return !!(e && (e.crippledSpin || e.fcsStall || e.flameout));
}

function cycleTarget(W) {
  const P = W.player;
  if (P.ac.hasTgp && (P.ac.noRadar || P.wsel === 5 || P.wsel === 6)) { cycleTgpTarget(W, P); return; }
  if (P.ac.noRadar) return; // 레이더 없음: 추적 파일 자체가 없다
  const R = P.radar;
  const seen = new Set();
  const activeIds = [], crippledIds = [];
  const pushTrackEnt = (e) => {
    if (!e || seen.has(e.id)) return;
    seen.add(e.id);
    if (isAirTargetCrippled(e)) crippledIds.push(e.id);
    else activeIds.push(e.id);
  };
  for (const t of liveTracks(P)) pushTrackEnt(t.e);
  for (const l of linkOnly(W)) pushTrackEnt(l.e);   // 윙맨이 찾은 링크 표적도 순환에 포함
  for (const s of Object.values(P.psv || {})) if (s.ready && s.e.alive) pushTrackEnt(s.e);   // 수동 위치탐지 항적
  // 정상 교전 가능 표적을 우선 순환하고, 이미 추락 중인 무력화 기체는 후순위 배치
  const ids = activeIds.concat(crippledIds);
  if (!ids.length) { R.tgt = null; if (P.twsSalvo) repinTwsToCurrentTarget(W, P); return; }
  const i = ids.indexOf(R.tgt);
  R.tgt = ids[(i + 1) % ids.length];
  if (maxStt(P) === 1 && R.mode === 'STT') setStt(R, []);   // 단일 STT 기체는 표적을 바꾸면 STT가 풀린다
  if (P.twsSalvo && R.sensor !== 'OFF' && R.sensor !== 'IRST') {
    repinTwsToCurrentTarget(W, P);
  }
}

function isStealthAc(a) {
  return !!(a && ((a.ac && a.ac.stealthLock) || a.stealthLock));
}

function triggerStealthBayOpen(a, W) {
  if (!a || !isStealthAc(a)) return;
  a.bayOpenT = (typeof STEALTH_BAY !== 'undefined' ? STEALTH_BAY.exposeDur : 2.0);
  a._bayOpenRem = 5.0;
  const nowT = (W && typeof W.t === 'number')
    ? W.t
    : (typeof window !== 'undefined' && typeof window._curWorldTime === 'number' ? window._curWorldTime : null);
  if (nowT != null) a._bayOpenUntil = Math.max(a._bayOpenUntil || 0, nowT + 5.0);
}

const STEALTH_TIER_6G_KEYS = new Set([
  'f117a', 'b2a', 'h20', 'pakda', 'pda',
  'f47', 'fx', 'faxx', 'gc', 'gcap', 'fc', 'fcas', 'kx', 'kfxx',
  'j50', 'j36', 'pd', 'pakdp', 'f3', 'f3_jp',
  'x02s', 'adf11f', 'x40', 'cfa44', 'pwmk1', 'pw_mk1', 'xfa27', 'adf01', 'xfa27rail', 'adf01helios', 'fa36', 'ea36',
]);
const STEALTH_TIER_5G_KEYS = new Set([
  'f22', '22s', 'yf23a', 'f35a', 'f35b', 'f35c', 'f35c_nuke', 'f35a_eur', 'f35b_eur',
  'f35a_rok', 'f35a_jp', 'f35b_jp', '35', '35c',
  'j20', 'j35', 'su57', '57s', 'su75', '75', 'kf21_b3', 'k21b3',
]);
const STEALTH_TIER_SEMI_KEYS = new Set([
  'kf21', 'kf21_b2', 'k21', 'rafale', 'rafale_m', 'rafale_f5', 'rf',
  'ef2000', 'ef', 'gripen_e', 'grpe', 'x2_jp', 'f18', '18', 'ea18g', 'j10c', 'b1b', 'sr71a',
]);

function getStealthTier(e) {
  if (!e) return 'none';
  const k = String((e.ac && e.ac.key) || e.acKey || e.model || e.code || '').toLowerCase();
  if (STEALTH_TIER_6G_KEYS.has(k)) return 'gen6';
  if (STEALTH_TIER_5G_KEYS.has(k)) return 'gen5';
  if (STEALTH_TIER_SEMI_KEYS.has(k)) return 'semi';
  const sl = e.stealthLock || (e.ac && e.ac.stealthLock) || 0;
  if (sl > 0) return sl <= 5800 ? 'gen6' : 'gen5';
  return 'none';
}

function isStealthBayPenaltyActive(e, W) {
  if (!e) return false;
  if (e._bayOpenUntil != null) {
    if (W && typeof W.t === 'number') {
      if (e._bayOpenUntil > W.t) return true;
    } else if (typeof window !== 'undefined' && typeof window._curWorldTime === 'number') {
      if (e._bayOpenUntil > window._curWorldTime) return true;
    } else if (e._bayOpenUntil > 0) {
      return true;
    }
  }
  return !!((e._bayOpenRem && e._bayOpenRem > 0) || (e.bayOpenT && e.bayOpenT > 0));
}

function getDynamicStealthRwsRange(P, e, W) {
  const tier = getStealthTier(e);
  if (tier === 'none') return null;
  const k = String((e.ac && e.ac.key) || e.acKey || e.model || e.code || '').toLowerCase();
  const rawLock = e.stealthLock || (e.ac && e.ac.stealthLock) || 0;
  let baseRws;
  let baseLock;
  if (tier === 'gen6') {
    if (k === 'f117a') {
      baseRws = 9500;
      baseLock = rawLock > 0 ? Math.min(rawLock, 4600) : 4200;
    } else if (k === 'b2a' || k === 'h20' || k === 'pakda' || k === 'pda') {
      baseRws = 9200;
      baseLock = rawLock > 0 ? Math.min(rawLock, 5200) : 4600;
    } else {
      baseRws = 10200;
      baseLock = rawLock > 0 ? Math.min(rawLock, 6000) : 5200;
    }
  } else if (tier === 'gen5') {
    baseRws = (k === 'f22' || k === '22s' || k === 'yf23a') ? 12400
      : (k.startsWith('f35') || k === '35' || k === '35c') ? 13200
        : 14200;
    baseLock = rawLock > 0 ? Math.min(rawLock, 8000) : ((k === 'f22' || k === '22s' || k === 'yf23a') ? 6200 : 7200);
  } else {
    baseRws = (k === 'kf21' || k === 'kf21_b2' || k === 'k21' || k === 'x2_jp' || k === 'rafale_f5') ? 45000 : 52000;
    baseLock = Math.round(baseRws * 0.78);
  }

  // 관측 각도 계수 M_aspect (정면 ±45°: 1.00 / 측면 45~135°: 1.75 / 후방 ±45°: 1.45)
  let aspectMul = 1.00;
  if (P && P.pos && e && e.pos && e.f) {
    const toObs = V.sub(P.pos, e.pos);
    const dist = V.len(toObs);
    if (dist > 1) {
      const dot = V.dot(e.f, V.mul(toObs, 1 / dist));
      if (dot >= 0.7071) aspectMul = 1.00;
      else if (dot <= -0.7071) aspectMul = 1.45;
      else aspectMul = 1.75;
    }
  }

  // 애프터버너 점화 계수 M_ab
  const isAb = !!(e.ab || (e.thr != null && e.thr > 1.02) || (e.heat && e.heat > 1.35));
  const abMul = isAb ? 1.25 : 1.00;

  // 관측 레이더 세대 계수 M_sensor
  let sensorMul = 1.00;
  if (P && P.ac) {
    const rProf = (typeof getRadarProfile === 'function') ? getRadarProfile(P.ac) : null;
    const obsGen = (typeof getAircraftGenNum === 'function' && P.ac.key) ? getAircraftGenNum(P.ac.key) : (P.ac.gen || 4.0);
    if (P.ac.counterStealth || obsGen >= 5.9) sensorMul = 1.30;
    else if (rProf && rProf.gen === 'AESA' && obsGen >= 4.9) sensorMul = 1.18;
    else if (rProf && (rProf.gen === 'AESA' || rProf.gen === 'PESA')) sensorMul = 1.08;
    else if (obsGen >= 3.9) sensorMul = 1.00;
    else sensorMul = 0.78;
  }

  const g6StealthMul = ((e.gen6Trait && e.gen6Trait.mods && e.gen6Trait.mods.stealthMul) || 1.0) * (typeof morphStealthMul === 'function' ? morphStealthMul(e) : 1.0);
  const bayOpen = isStealthBayPenaltyActive(e, W);
  const extCount = Math.max(0, Number(e.externalStoreCount) || 0);
  const deltaBayRws = bayOpen ? 12000 : 0;
  const deltaBayLock = bayOpen ? 6000 : 0;
  const deltaPylonRws = Math.min(18000, extCount * 2500);
  const deltaPylonLock = Math.min(9000, extCount * 1250);

  const effRwsDet = baseRws * g6StealthMul * aspectMul * abMul * sensorMul + deltaBayRws + deltaPylonRws;
  const effLock = baseLock * g6StealthMul * aspectMul * abMul * sensorMul + deltaBayLock + deltaPylonLock;
  return {
    tier,
    baseRws,
    baseLock,
    aspectMul,
    abMul,
    sensorMul,
    bayOpen,
    extCount,
    deltaBayRws,
    deltaPylonRws,
    effRwsDet,
    effLock,
  };
}

function getStealthReconResist(e, W) {
  const tier = getStealthTier(e);
  if (tier !== 'gen5' && tier !== 'gen6') {
    return { tier: 'none', rangeMul: 1.0, scanTimeMul: 1.0, durMul: 1.0, weakened: false };
  }
  const baseRangeMul = tier === 'gen6' ? 0.55 : 0.70;
  const baseScanMul = tier === 'gen6' ? 1.45 : 1.25;
  const baseDurMul = tier === 'gen6' ? 0.50 : 0.65;
  const weakened = isStealthBayPenaltyActive(e, W) || (Number(e.externalStoreCount) || 0) > 0;
  if (!weakened) {
    return { tier, rangeMul: baseRangeMul, scanTimeMul: baseScanMul, durMul: baseDurMul, weakened: false };
  }
  // 무장창 개방 또는 외부 파일런 탑재 시 스텔스 정찰 저항 50% 약화
  return {
    tier,
    rangeMul: 1.0 - (1.0 - baseRangeMul) * 0.5,
    scanTimeMul: 1.0 + (baseScanMul - 1.0) * 0.5,
    durMul: 1.0 - (1.0 - baseDurMul) * 0.5,
    weakened: true,
  };
}

function irstDetectRange(sh, e) {
  const rel = V.sub(e.pos, sh.pos), d = V.len(rel) || 1;
  const aspect = clamp(0.5 * (1 - V.dot(e.f, V.mul(rel, -1 / d))), 0, 1); // 0=정면, 1=직후방
  const isAb = !!(e.ab || (e.heat && e.heat > 1.3));
  const minR = (typeof IRST_SPEC !== 'undefined' ? IRST_SPEC.minRange : 20000);
  const maxR = (typeof IRST_SPEC !== 'undefined' ? IRST_SPEC.maxRange : 80000);
  const span = Math.max(0, maxR - minR);
  // Dry: 정면 minR(20km) ~ 직후방 minR+0.38*span(43km) / AB: 정면 minR+0.30*span(38km) ~ 직후방 maxR(80km) 연속 보간
  const dryR = minR + 0.38 * span * aspect;
  const abR  = (minR + 0.30 * span) + 0.70 * span * aspect;
  const cloudCov = (typeof getCloudCoverAt === 'function' && typeof W !== 'undefined') ? getCloudCoverAt(W, e.pos) : 0;
  return (isAb ? abR : dryR) * (1 - 0.55 * cloudCov) * (typeof eotsSigMul === 'function' ? eotsSigMul(sh, e) : 1);
}

// ===== 레이더 조사각 · 가동 안테나 =====
// R.antAz / R.antEl: 안테나 창 중심(도, 기체 좌표, +az = 우측) · R.sweep: O 키 순회 중. 우선순위: STT 추종 > 자유 시점 > 순회 · 정지 위치
function getRadarScanLimits(ac) {
  const p = (typeof getRadarProfile === 'function' && ac) ? getRadarProfile(ac) : null;
  const base = (p && p.fovDeg) || 60;
  const mech = (ac && RADAR_MECH_DRIVE_DEG[ac.key]) || 0;
  if (mech) return { az: RADAR_GIMBAL_WINDOW_DEG, el: RADAR_GIMBAL_WINDOW_DEG, mech };
  const src = ac && RADAR_SCAN_DEG[ac.key];
  if (src) return { az: src[0], el: src[1], mech: 0 };
  return { az: (p && p.azDeg) || base, el: (p && p.elDeg) || Math.min(base, 60), mech: 0 };
}
function isMovableRadarAc(ac) { return !!(ac && RADAR_MECH_DRIVE_DEG[ac.key] && !ac.noRadar); }
function radarScopeAzDeg(ac) { const L = getRadarScanLimits(ac), sa = ac && RADAR_SIDE_ARRAY[ac.key]; return Math.max(60, sa ? sa.azMax : (L.mech ? L.az + L.mech : L.az)); }
// 표적 방향의 레이더 거리 배율: 정면 창 1 · 측면 배열 영역 rangeMul · 밖 0
function radarRangeGain(P, rel, scale) {
  if (radarInScan(P, rel, scale)) return 1;
  const sa = P.ac && RADAR_SIDE_ARRAY[P.ac.key];
  if (!sa) return 0;
  const k = scale || 1, L = getRadarScanLimits(P.ac), a = radarBodyAngles(P, rel), az = Math.abs(a.az);
  return az >= L.az * k && az < sa.azMax * k && Math.abs(a.el) < L.el * k ? sa.rangeMul : 0;
}
function radarBodyAngles(P, rel) {
  const x = V.dot(rel, P.r), y = V.dot(rel, P.u), z = V.dot(rel, P.f);
  return { az: Math.atan2(x, z) * R2D, el: Math.atan2(y, Math.hypot(x, z)) * R2D };
}
function radarInScan(P, rel, scale) {
  const L = getRadarScanLimits(P.ac), R = P.radar || {}, k = scale || 1, a = radarBodyAngles(P, rel);
  const daz = ((a.az - (L.mech ? (R.antAz || 0) : 0) + 540) % 360) - 180;
  return Math.abs(daz) < L.az * k && Math.abs(a.el - (L.mech ? (R.antEl || 0) : 0)) < L.el * k;
}
function stepRadarAntenna(W, P, dt) {
  const R = P.radar;
  if (!R || !isMovableRadarAc(P.ac)) return;
  const mech = RADAR_MECH_DRIVE_DEG[P.ac.key];
  let az = R.antAz || 0, el = R.antEl || 0;
  if (R.sweep && typeof irSeekerModeAvailable === 'function' && irSeekerModeAvailable(P)) R.sweep = false; // IR 시커 무장으로 바꾸면 그 위치에서 정지
  const sttSet = R.sttSet || [];
  const sttId = sttSet.includes(R.tgt) ? R.tgt : sttSet[0];
  const sttTr = sttId != null && R.tracks ? R.tracks[sttId] : null;
  let want = null;
  if (sttTr && sttTr.e && sttTr.e.alive) want = radarBodyAngles(P, V.sub(sttTr.e.pos, P.pos));
  else if (P.seekDir) want = radarBodyAngles(P, P.seekDir);
  else if (R.sweep) {
    R.sweepDir = R.sweepDir || 1;
    let nx = az + R.sweepDir * RADAR_SLEW_DEG_S * dt;
    if (nx >= mech) { nx = mech; R.sweepDir = -1; } else if (nx <= -mech) { nx = -mech; R.sweepDir = 1; }
    az = nx;
    el -= clamp(el, -RADAR_SLEW_DEG_S * dt, RADAR_SLEW_DEG_S * dt);
  }
  if (want) {
    // 기계 구동 한계(원형)로 자른 뒤 구동 속도만큼 접근
    const m = Math.hypot(want.az, want.el), k = m > mech ? mech / m : 1;
    const dx = want.az * k - az, dy = want.el * k - el, d = Math.hypot(dx, dy), step = RADAR_SLEW_DEG_S * dt;
    const f = d > step ? step / d : 1;
    az += dx * f; el += dy * f;
  }
  const mm = Math.hypot(az, el);
  if (mm > mech) { az *= mech / mm; el *= mech / mm; }
  R.antAz = az; R.antEl = el;
}
function toggleRadarSweep(W) {
  const P = W && W.player; if (!P || !P.alive || !isMovableRadarAc(P.ac)) return false;
  const R = P.radar;
  if (R.sensor && R.sensor !== 'RADAR') { msg(W, '레이더가 켜져 있지 않아 안테나를 움직일 수 없습니다 (I키)', 2.0); return false; }
  R.sweep = !R.sweep;
  if (R.sweep) { R.sweepDir = R.sweepDir || 1; msg(W, '레이더 안테나 순회 시작 (O키: 현재 위치에서 정지)', 2.2); }
  else {
    const a = Math.round(R.antAz || 0);
    msg(W, '레이더 안테나 정지: ' + (a === 0 ? '정면' : (a > 0 ? '우 ' : '좌 ') + Math.abs(a) + '°'), 2.2);
  }
  return true;
}

function getEffectiveRadarRanges(P, e, W) {
  const rProf = (typeof getRadarProfile === 'function' && P && P.ac)
    ? getRadarProfile(P.ac)
    : { gen: 'MECH', detRangeM: 100000, lockRangeM: 76000, fovDeg: 60, lookDownMul: 1.0, stealthDetMul: 1.0, lpi: false, noTws: false };
  const baseDet = rProf.detRangeM || ((e && e.kind === 'bomber') ? 120000 : 100000);
  const baseLock = rProf.lockRangeM || Math.round(baseDet * 0.78);
  const bomberMul = (e && e.kind === 'bomber') ? 1.25 : 1.0;
  let lookDown = 1.0;
  if ((rProf.lookDownMul || 1.0) < 1.0 && P && e && e.pos && P.pos) {
    const eAgl = e.pos[1] - (typeof terrainH === 'function' ? terrainH(e.pos[0], e.pos[2]) : 0);
    if (e.pos[1] < P.pos[1] - 400 && eAgl < 3500) lookDown = rProf.lookDownMul;
  }
  const rSev = (P && P.subsys && P.subsys.radome) ? P.subsys.radome.sev : 0;
  const radomeMul = 1 - 0.58 * rSev;
  const csMul = (P && P.ac && P.ac.counterStealth) ? P.ac.counterStealth.normalMul : 1.0;
  const iepwsMul = (P && P.hasIepws && typeof IEPWS_SPEC !== 'undefined' && IEPWS_SPEC.equipRcsMul != null) ? IEPWS_SPEC.equipRcsMul : 1.0;
  const g6RadarMul = (P && P.gen6Trait && P.gen6Trait.mods && P.gen6Trait.mods.radarRangeMul) || 1.0;
  const ewRadarMul = (P && P._ewRadarRangeMul != null) ? P._ewRadarRangeMul : 1.0;
  // INTERCEPTOR 역할군 패시브: 레이더 락온 거리 +20%
  const obsRole = (P && P.ac && typeof getAircraftRoleClass === 'function') ? getAircraftRoleClass(P.ac).id : null;
  const interceptorLockMul = obsRole === 'INTERCEPTOR' ? 1.20 : 1.0;
  const totalMul = bomberMul * lookDown * radomeMul * csMul * iepwsMul * g6RadarMul * ewRadarMul;
  const isObsHeli = !!(P && P.ac && P.ac.isHeli);
  const heliClutterMul = (!isObsHeli && e && typeof getHeliRadarClutterFactor === 'function') ? getHeliRadarClutterFactor(W, e) : 1.0;
  let detR = baseDet * totalMul * heliClutterMul;
  let lockR = baseLock * totalMul * interceptorLockMul * heliClutterMul;
  const stealthDyn = e ? getDynamicStealthRwsRange(P, e, W) : null;
  if (stealthDyn) {
    detR = Math.min(detR, stealthDyn.effRwsDet * radomeMul * ewRadarMul);
    lockR = Math.min(lockR, stealthDyn.effLock * radomeMul * ewRadarMul * interceptorLockMul);
  }
  return {
    detR,
    lockR,
    fovRad: (rProf.fovDeg || 60) * D2R,
    rProf,
    stealthDyn,
  };
}

// 실기 기반 RCS(m²) 데이터베이스 & 3단계 NCTR(비협조 표적 식별: 소/중/대형기 · 계열기 · 정밀 기종)
const AIRCRAFT_RCS_M2 = {
  ch53k: 40,   // 대형 헬기 (게임 설정값)
  // 5~6세대 및 스텔스 침투기 (극소 RCS -> RCS 기반 크기 분류 시 소형기로 오판 가능)
  f117a: 0.001, b2a: 0.001,
  f22: 0.001, '22s': 0.001, yf23a: 0.001, f35a: 0.005, f35a_eur: 0.005, f35b: 0.006, f35c: 0.006, f35c_nuke: 0.006,
  '35': 0.005, '35c': 0.006, su57: 0.12, '57s': 0.12, su75: 0.10, '75': 0.10,
  j20: 0.05, j35: 0.02, j36: 0.02, j50: 0.02, f47: 0.001, fx: 0.002, faxx: 0.002, gc: 0.003, gcap: 0.003,
  fc: 0.003, fcas: 0.003, kx: 0.004, kfxx: 0.004, f3: 0.003, f3_jp: 0.003, pd: 0.08, pakdp: 0.08,
  pda: 0.02, pakda: 0.02, h20: 0.02, k21b3: 0.08, kf21_b3: 0.08, x02s: 0.02, adf11f: 0.04, cfa44: 0.05, pw_mk1: 0.05, x40: 0.03,
  // 배틀패스 S5 T30 FA-36 Game: 무미익 람다 날개 + DSI + 내부 무장창 (X-02S와 같은 0.02 설정값)
  fa36: 0.02,
  // 배틀패스 S7 T30 EA-36 Barricader: FA-36 파생형 (스펙시트 동일 규칙 → 같은 0.02)
  ea36: 0.02,
  // 소형 경전투기 (1.0 ~ 3.0 m²)
  f5: 1.0, kf5e: 1.0, '21': 1.8, mig21: 1.8, j7: 1.8, j7e: 1.8, '16': 1.2, f16: 1.2, '16v': 1.1, f16v: 1.1,
  grpe: 1.1, gripen_c: 1.2, gripen_e: 1.0, m3: 1.6, mirage3: 1.6, m2: 1.8, m2000: 1.8,
  fa50: 1.3, a4m: 1.5, f8e: 2.4, f1_jp: 2.0, q5e: 2.6, j35j: 2.2, yak38m: 2.5, jaguar: 2.8,
  harrier_gr3: 2.6, harrier_na: 2.6, harrier2p: 2.8, x2_jp: 0.6,
  // 중형 전투기 · 공격기 (3.5 ~ 8.5 m²)
  '18': 3.5, f18: 3.5, ea18g: 4.0, '29': 4.5, mig29smt: 4.5, mig29kr: 4.2, rf: 3.2, rafale: 3.2, rafale_m: 3.2, rafale_f5: 2.8,
  ef: 3.2, ef2000: 3.2, j10: 3.5, j10a: 3.5, j10c: 3.2, k21: 2.2, kf21: 2.2, f2a: 2.5,
  f4: 6.5, f4e: 6.5, f4ej_kai: 6.5, a7d: 4.8, a6e: 6.2, a10: 8.5, ya9a: 7.5, su25sm3: 7.5, su17m4: 5.5,
  tornado_ids: 6.8, tornado_gr4: 6.8, tornado_ecr: 6.8, jh7a: 7.2, jh7a2: 7.2, super_etendard: 3.0, ja37: 4.2, yak141: 4.5,
  // 배틀패스 Wave 3·4 T15 시험기 (공개 값 없음: 크기·형상 기반 추정) — XF10F 대면적 직선익 / XFV-12A 소형 탠덤익
  xf10f: 7.0, xfv12a: 3.5,
  // 마하 3 요격기 YF-12A: 차인 동체로 정면 RCS를 줄였으나 기수 레이돔·대형 나셀이 있어 약 10m² 추정
  yf12a: 10.0,
  // 마하 3 시험 폭격기 XB-70A: 56m 대형 기체 · 상자형 엔진 흡입구·쌍수직미익 (공개 값 없음, Tu-22M3급 추정)
  xb70a: 30.0,
  // XFA-33B Fenrir: 다면체 동체 + 내부 무장창이지만 폭격기급 대형 기체 (광학 위장은 레이더 스텔스가 아님, §9.3 약 4m²)
  xfa33b: 4.0,
  // XFA-33A Fenrir: XFA-33B 공중우세 파생형 (스펙시트 동일 규칙 → 같은 4m²)
  xfa33a: 4.0,
  // 대형 중전투기 · 폭격기 (10 ~ 45 m²)
  '15': 12.0, f15: 12.0, f15j: 12.0, f15e: 12.5, '15x': 11.5, f15ex: 11.5, f15smtd: 12.0, f15jsi: 11.5, f14d: 14.0,
  '27': 14.0, su27: 14.0, '33': 15.0, su33: 15.0, '34': 12.0, su34: 12.0, su35: 10.5, su30sm2: 14.5, '47': 9.5, su47: 9.5,
  '31': 18.0, mig31: 18.0, mig31k: 18.0, j15: 15.0, j16: 13.0,
  su24: 11.0, b1b: 14.0, tu22: 28.0, h6k: 32.0, ac130: 42.0, bm335: 36.0,
};

function getAircraftRcsM2(ent) {
  if (!ent) return 5.0;
  if (ent.kind === 'bomber') return 30.0;
  const k = String((ent.ac && ent.ac.key) || ent.acKey || ent.model || ent.code || '').toLowerCase();
  if (Object.prototype.hasOwnProperty.call(AIRCRAFT_RCS_M2, k)) return AIRCRAFT_RCS_M2[k];
  if (ent.stealthLock || (ent.ac && ent.ac.stealthLock)) return 0.08;
  return 5.0;
}

function getAircraftFamilyName(ent) {
  if (!ent) return 'UNKNOWN';
  if (ent.kind === 'bomber') return 'Tu-95/B-1';
  const k = String((ent.ac && ent.ac.key) || ent.acKey || ent.model || ent.code || '').toLowerCase();
  if (/^(f15|15)/.test(k)) return 'F-15';
  if (/^(f16|16)/.test(k)) return 'F-16';
  if (/^(f18|18|ea18)/.test(k)) return 'F/A-18';
  if (/^(f35|35)/.test(k)) return 'F-35';
  if (/^(f117)/.test(k)) return 'F-117';
  if (/^(f22|22)/.test(k)) return 'F-22';
  if (/^yf23/.test(k)) return 'YF-23';
  if (/^ya9/.test(k)) return 'YA-9';
  if (/^(f4|f4e)/.test(k)) return 'F-4';
  if (/^(f5|kf5)/.test(k)) return 'F-5';
  if (/^(su27|27|su30|su33|33|su35|j15|j16)/.test(k)) return 'Su-27';
  if (/^(su34|34)/.test(k)) return 'Su-34';
  if (/^(su57|57)/.test(k)) return 'Su-57';
  if (/^(su75|75)/.test(k)) return 'Su-75';
  if (/^(mig29|29)/.test(k)) return 'MiG-29';
  if (/^(mig31|31|pakdp|pd)/.test(k)) return 'MiG-31';
  if (/^(mig21|21|j7)/.test(k)) return 'MiG-21';
  if (/^(j20|j36|j50)/.test(k)) return 'J-20';
  if (/^(j10)/.test(k)) return 'J-10';
  if (/^(ef|ef2000)/.test(k)) return 'EF2000';
  if (/^(rf|rafale)/.test(k)) return 'Rafale';
  if (/^(grpe|gripen)/.test(k)) return 'JAS 39';
  if (/^(k21|kf21|kx|kfxx)/.test(k)) return 'KF-21';
  if (/^(m3|mirage|m2)/.test(k)) return 'Mirage';
  if (/^(harrier)/.test(k)) return 'Harrier';
  if (/^(tornado)/.test(k)) return 'Tornado';
  if (/^(b1b|tu22|h6k|h20|pakda|pda|bm335)/.test(k)) return 'BOMBER';
  if (/^(f47|fx|faxx|gc|gcap|fc|fcas|f3)/.test(k)) return 'NGAD/6G';
  return 'FIGHTER';
}

// 4단계 NCTR 등급:
// - NONE: 3세대 이하 (기종명 미표시, 육안 거리에서만 식별)
// - SIZE: 4세대 초기/중기 (RCS 기반 소/중/대형기 분류)
// - FAMILY: 4.5세대 본격 NCTR 실용화 (대표 기체명 분류 / 원거리 크기 분류)
// - EXACT: 5~6세대 최신 AESA+HRRP (정밀 기종 / 원거리 대표 기체명 / 초원거리 크기 분류)
function getNctrTier(ac) {
  if (!ac || ac.noRadar) return 'NONE';
  const gen = (typeof getAircraftGenNum === 'function' && ac.key) ? getAircraftGenNum(ac.key) : (ac.gen || 4.0);
  if (gen < 3.8) return 'NONE';
  if (gen < 4.4) return 'SIZE';
  if (gen < 4.9) return 'FAMILY';
  return 'EXACT';
}

function getNctrDisplayLabel(P, ent, distM) {
  if (!ent) return 'UNKNOWN';
  const exactName = ent.callsign || (ent.kind === 'bomber'
    ? (ent.shortName || ent.name || 'BOMBER')
    : (typeof ENEMY_TYPES !== 'undefined' && ENEMY_TYPES[ent.code] ? ENEMY_TYPES[ent.code].name : ((ent.ac && ent.ac.name) || 'FIGHTER')));
  // 육안 식별 거리(4.5km 이내) 또는 EOTS 근거리 광학(12km 이내) 시 즉시 정밀 기종 식별
  if (distM <= 4500) return exactName;
  if (P && P.radar && P.radar.sensor === 'IRST' && P.ac && P.ac.eotsRange && distM <= 12000) return exactName;

  const tier = getNctrTier(P && P.ac);
  if (tier === 'NONE') return 'BOGEY';

  const rcs = getAircraftRcsM2(ent);
  const sizeLabel = rcs < 3.2 ? '소형기' : (rcs <= 9.5 ? '중형기' : '대형기');
  if (tier === 'SIZE') return `${sizeLabel} [RCS]`;

  if (tier === 'FAMILY') {
    if (distM <= 55000) return `${getAircraftFamilyName(ent)} [NCTR]`;
    return `${sizeLabel} [RCS]`;
  }
  // EXACT (5~6G)
  if (distM <= 65000) return exactName;
  if (distM <= 95000) return `${getAircraftFamilyName(ent)} [NCTR]`;
  return `${sizeLabel} [RCS]`;
}

function isStealthBlocked(sh, e, keepIfStt, W) {
  if (!e) return false;
  if (sh && sh.kind === 'player' && sh.radar && sh.radar.sensor === 'IRST') return false;
  if (e.bayOpenT && e.bayOpenT > 0) return false;
  if (e.radarImmune) return true;
  const baseLockDist = e.stealthLock || (e.ac && e.ac.stealthLock) || 0;
  if (baseLockDist > 0) {
    const bayPen = isStealthBayPenaltyActive(e, W);
    const extCount = Math.max(0, Number(e.externalStoreCount) || 0);
    // 지상/함선 SAM은 클린 스텔스(무장창 닫힘 & 외부 파일런 없음) 상태의 스텔스기를 원거리에서 락온 불가
    if (sh && (sh.kind === 'sam' || sh.kind === 'ship')) {
      if (!bayPen && extCount === 0 && getStealthTier(e) !== 'semi') return true;
      const samMaxLock = baseLockDist + (bayPen ? 6000 : 0) + Math.min(9000, extCount * 1250);
      return V.dist(sh.pos, e.pos) > samMaxLock;
    }
    const dyn = getDynamicStealthRwsRange(sh, e, W);
    const obsRole = (sh && sh.ac && typeof getAircraftRoleClass === 'function') ? getAircraftRoleClass(sh.ac).id : null;
    const interceptorLockMul = obsRole === 'INTERCEPTOR' ? 1.20 : 1.0;
    const lockLimit = dyn ? (dyn.effLock * interceptorLockMul) : baseLockDist;
    if (sh && sh.pos && e.pos && V.dist(sh.pos, e.pos) > lockLimit) return true;
  }
  return false;
}

function stealthLockMsg(W, e) {
  const dyn = (W && W.player) ? getDynamicStealthRwsRange(W.player, e, W) : null;
  const lockDist = dyn ? dyn.effLock : (e && (e.stealthLock || (e.ac && e.ac.stealthLock)));
  if (lockDist) msg(W, `LOCK 불가: 스텔스 표적 (${(lockDist / 1000).toFixed(1)}km 이내 접근 또는 무장창 개방 시 레이더 락온 가능)`, 2.5);
  else msg(W, 'LOCK 불가: 스텔스 표적 (레이더 TWS/STT 불가)', 2.5);
}

function toggleRadarSensor(W) {
  const P = W.player; if (!P || !P.alive) return;
  if (P.ac.noRadar) { msg(W, '레이더 및 IRST 미탑재 기체입니다', 1.5); return; }
  const R = P.radar;
  if (P.ac.hasIrst) {
    R.sensor = R.sensor === 'IRST' ? 'RADAR' : 'IRST';
    setStt(R, []);
    for (const id in R.tracks) R.tracks[id].tws = false;
    call(W, R.sensor === 'IRST' ? 'SENSOR: IRST' : 'SENSOR: RADAR', R.sensor === 'IRST' ? '#fa5' : '#5f5');
    msg(W, R.sensor === 'IRST'
      ? 'IRST 모드 전환 - 레이더 전파 차단 / 스텔스 무시 열원 추적 (20~80km, ±40°, ' + (typeof lrfRangeM === 'function' && lrfRangeM(P.ac) ? 'Shift+O: 레이저 거리측정)' : '표적 거리 확인 불가)')
      : '레이더(RADAR) 모드 복귀 - 전파 방사 재개 및 정밀 거리 측정 활성화', 3.5);
  } else {
    R.sensor = R.sensor === 'OFF' ? 'RADAR' : 'OFF';
    setStt(R, []);
    if (R.sensor === 'OFF') {
      R.tracks = {}; R.tgt = null; R.mode = 'OFF';
      call(W, 'RADAR OFF (SILENT)', '#aaa');
      msg(W, '레이더 OFF - 자체 탐지 및 TGT 표시 비활성화 (아군 데이터링크 DL 부정확 유도만 가능)', 3.5);
    } else {
      R.mode = 'RWS';
      call(W, 'RADAR ON', '#5f5');
      msg(W, '레이더 ON - 자체 탐색 및 TGT 표시 재개', 2.5);
    }
  }
}

function stepStealthBay(W, a, dt) {
  if (!a || !a.alive) return;
  if (W && typeof W.t === 'number' && typeof window !== 'undefined') window._curWorldTime = W.t;
  const wasOpen = a.bayOpenT > 0;
  if (a.bayOpenT > 0) a.bayOpenT = Math.max(0, a.bayOpenT - dt);
  if (a._bayOpenRem > 0) a._bayOpenRem = Math.max(0, a._bayOpenRem - dt);

  // 스텔스 모드 유지 및 무장창 닫힘 순간 처리:
  // STT가 걸려 있었더라도 스텔스 모드에 들어가면 즉시 해제되며, SAM도 락온할 수 없다!
  // (단, 이미 PITBULL에 들어간 ARH 미사일 m.pit === true 는 자체 시커로 추적하므로 풀리지 않음)
  if (isStealthAc(a) && !(a.bayOpenT > 0)) {
    if (a.kind === 'player') {
      // 1) 적기 레이더: 스텔스 거리 밖이면 TWS뿐만 아니라 STT까지 즉시 해제
      for (const e of W.escorts) {
        if (e.alive && e.rad && e.rad.state !== 'NONE' && isStealthBlocked(e, a, false, W)) {
          e.rad.state = 'RWS'; e.rad.t = 0;
        }
      }
      // 2) 지상 SAM 및 함선 SAM: 스텔스 모드에서는 플레이어를 절대 락온 불가 (기존 락온 및 반능동 SAM 유도 즉시 해제)
      for (const g of W.ground) {
        if (!g.alive) continue;
        if (g.kind === 'sam' && isStealthBlocked(g, a, false, W)) {
          g.state = 'IDLE'; g.lockT = 0; g.salvoLeft = 0;
        } else if (g.kind === 'ship' && isStealthBlocked(g, a, false, W)) {
          if (g.samTgt === a) { g.state = 'IDLE'; g.lockT = 0; g.samTgt = null; }
          if (g.samBurstTgt === a) { g.samBurstLeft = 0; g.samBurstTgt = null; }
          if (g.essmTgt === a) { g.essmState = 'IDLE'; g.essmLockT = 0; g.essmTgt = null; }
          if (g.essmBurstTgt === a) { g.essmBurstLeft = 0; g.essmBurstTgt = null; }
        }
      }
      for (const s of (W.sams || [])) {
        if (s.alive && !s.lost && s.orig === a && isStealthBlocked(s.launcher || { kind: 'sam', pos: s.pos }, a, false, W)) {
          s.lost = true; s.radiating = false;
        }
      }
      // 3) 적기가 쏜 공대공 레이더 미사일: 아직 PITBULL에 들어가지 않은(!m.pit) SARH/ARH는 모기 STT/TWS가 풀렸으므로 유도 차단 (이미 m.pit 인 ARH는 유지!)
      if (wasOpen) {
        for (const m of W.missiles) {
          if (m.alive && !m.lost && m.orig === a && (m.w.seek === 'SARH' || m.w.seek === 'ARH') && !m.pit) {
            if (isStealthBlocked(m.owner, a, false, W)) {
              if (m.w.seek === 'SARH') m.lost = true;
              else m.fresh = false;
            }
          }
        }
      }
    } else {
      // 적 스텔스기(Su-57 / F-22A)의 무장창이 닫혔을 때: 플레이어가 IRST가 아닌 일반 RADAR 모드이고 스텔스 거리 밖이면 TWS와 STT 모두 즉시 해제!
      // (단, 플레이어가 쏜 ARH 미사일 중 이미 PITBULL에 들어간 미사일은 풀리지 않음)
      const P = W.player, R = P && P.radar;
      if (R && R.sensor !== 'IRST' && isStealthBlocked(P, a, false, W)) {
        const hadStt = isStt(P, a.id);
        const hadTws = !!(R.tracks[a.id] && R.tracks[a.id].tws);
        if (R.tracks[a.id]) R.tracks[a.id].tws = false;
        if (hadStt) {
          R.sttSet = (R.sttSet || []).filter((id) => id !== a.id);
          R.mode = R.sttSet.length ? 'STT' : Object.values(R.tracks).some((t) => t.tws && t.e.alive) ? 'TWS' : 'RWS';
        }
        if (wasOpen && (hadStt || hadTws)) {
          msg(W, (hadStt ? 'STT' : 'TWS') + ' LOST (적 스텔스 모드 진입)', 2);
        }
      }
    }
  }

  // 플레이어 스텔스기 무장 발사 0.1초 딜레이 타이머
  if (a.kind === 'player' && a.bayFireDelay > 0) {
    a.bayFireDelay -= dt;
    if (a.bayFireDelay <= 0) {
      a.bayFireDelay = 0;
      a._bayReadyFire = true;
      fire(W);
      a._bayReadyFire = false;
    }
  }
}

function hasDircm(a) {
  return !!(a && a.alive && ((a.ac && a.ac.dircm) || a.dircm));
}

function isValidDircmMissile(a, m) {
  if (!m || !m.alive || m.lost || !m.w || m.w.seek !== 'IR') return false;
  // 시커가 켜진 IR/IIR 미사일로서 현재 이 기체(a)를 추적 중이어야 함 (플레어에 이미 속았거나 LOAL 시커 미작동 구간은 제외)
  if (m.loal && !m.seekOn) return false;
  if (m.tgt !== a) return false;
  const rel = V.sub(m.pos, a.pos), d = V.len(rel);
  const maxR = (typeof DIRCM !== 'undefined' ? DIRCM.range : 7000);
  const dircmCfg = (a.ac && a.ac.dircmSpec) || (typeof DIRCM !== 'undefined' ? DIRCM : { range: 7000, fovDeg: 90, maxT: 1.5, cooldown: 30, charges: 3 });
  if (d > (dircmCfg.range || maxR) || d < 1) return false;
  // 기수 방향 180도(전방 반구, 반각 90도) 이내만 조사 가능 (단, AC-130·Su-25SM3 Vitebsk-25 등 dircm360 탑재기는 360도 전방위 조사!)
  if (!(a.ac && a.ac.dircm360) && V.dot(rel, a.f) < 0) return false;
  return hasLOS(a.pos, m.pos);
}

function stepDircm(W, a, dt) {
  if (!hasDircm(a)) { a.dircmTgt = null; a.dircmTime = 0; return; }
  const cfg = (a.ac && a.ac.dircmSpec) || (typeof DIRCM !== 'undefined' ? DIRCM : { range: 7000, fovDeg: 90, maxT: 1.5, cooldown: 30, charges: 3 });
  if (!a.dircmReady) a.dircmReady = Array(cfg.charges).fill(0);

  // 현재 레이저로 지지고 있는 대상이 여전히 유효한지 확인
  if (a.dircmTgt) {
    if (!isValidDircmMissile(a, a.dircmTgt)) {
      a.dircmTgt = null;
      a.dircmTime = 0;
    }
  }

  // 대응 중인 미사일이 없으면, 전방 180도 내 가장 가까운 위협 IR/IIR 미사일 1기를 찾아 새 슬롯 소모 후 레이저 조사 개시
  const isKulbitDircm = !!(a.sig && a.sig.active && a.sig.kind === 'KULBIT_DIRCM');
  if (!a.dircmTgt) {
    let slotIdx = a.dircmReady.findIndex((r) => W.t >= r);
    // Su-57 쿨비트 시그니처 기동 중에는 기동당 1회 전방 DIRCM 축전기를 긴급 방전하여 전방 IR 회피 연계 강화 (후방 사각지대는 여전히 미작동)
    if (slotIdx < 0 && isKulbitDircm && !a.sig.dircmBoosted) {
      slotIdx = 0;
      a.dircmReady[0] = W.t;
      a.sig.dircmBoosted = true;
    }
    if (slotIdx >= 0) {
      let best = null, bestD = Infinity;
      for (const m of W.missiles) {
        if (!isValidDircmMissile(a, m)) continue;
        const d = V.dist(m.pos, a.pos);
        if (d < bestD) { best = m; bestD = d; }
      }
      if (best) {
        a.dircmReady[slotIdx] = W.t + cfg.cooldown;
        a.dircmTgt = best;
        a.dircmTime = best.dircmT || 0;
        if (a.kind === 'player') {
          call(W, 'DIRCM LASER ACTIVE', '#ff3a3a');
          msg(W, `DIRCM 작동 - 전방 접근 ${wpnDisplayName(best.owner, best.type)} 시커에 레이저 조사 개시! (1.5초 유지 시 유도 완전 무력화)`, 2.5);
        }
      }
    }
  }

  // 레이저 조사 중: 시간에 비례해 m.dircmT 누적 -> 1.5초 도달 시 미사일 유도 완전 상실(m.lost = true)
  if (a.dircmTgt) {
    const m = a.dircmTgt;
    const sd = (typeof SIG_DIFF_SCALE !== 'undefined' && typeof DIFF !== 'undefined' && SIG_DIFF_SCALE[DIFF.key]) ? SIG_DIFF_SCALE[DIFF.key] : { powerMul: 1 };
    const kulbitRate = isKulbitDircm ? clamp(1.15 * sd.powerMul, 0.95, 1.45) : 1.0;
    m.dircmT = (m.dircmT || 0) + dt * kulbitRate;
    a.dircmTime = m.dircmT;
    if (m.dircmT >= cfg.maxT - 1e-6) {
      m.dircmT = cfg.maxT;
      m.lost = true;
      a.dircmTgt = null;
      a.dircmTime = 0;
      if (a.kind === 'player') {
        call(W, 'DIRCM JAMMED (IR LOST)', '#7dff8a');
        msg(W, 'DIRCM 레이저 1.5초 조사 완료 - 적 적외선 미사일의 시커가 완전히 무력화되었습니다!', 3);
      } else if (m.owner && m.owner.kind === 'player') {
        msg(W, `적 ${a.callsign || 'Su-57'}의 DIRCM 레이저에 의해 ${wpnDisplayName(m.owner, m.type)} 시커가 무력화되었습니다!`, 3);
      }
    }
  }
}

function collectGmtiGroundTargets(W, P) {
  if (!W || !P || !P.alive) return [];
  const maxR = (typeof getGmtiRadarRangeM === 'function') ? getGmtiRadarRangeM(P.ac) : 85000;
  const maxCone = 68 * D2R;
  const pool = [
    ...(W.ground || []),
    ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []),
    ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []) : []),
    ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []) : []),
    ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []) : []),
  ];
  const out = [];
  for (const g of pool) {
    if (!g || !g.alive || g.friendly || !g.pos) continue;
    const rel = V.sub(g.pos, P.pos);
    const d = V.len(rel);
    if (d < 150 || d > maxR) continue;
    const ang = V.angle(rel, P.f);
    if (ang > maxCone) continue;
    if (!hasLOS(P.pos, g.pos)) continue;
    out.push({ ent: g, dist: d, ang });
  }
  out.sort((a, b) => (a.ang * 1.4 + a.dist / maxR) - (b.ang * 1.4 + b.dist / maxR));
  return out;
}

function acquireGmtiRadarLock(W, P, cycleNext) {
  if (!W || !P || !P.alive) return null;
  if (typeof hasGmtiRadarAc !== 'function' || !hasGmtiRadarAc(P.ac)) {
    msg(W, 'GMTI 공대지 레이더 미탑재 기체입니다', 1.8);
    return null;
  }
  if (P.radar && P.radar.sensor === 'OFF') {
    msg(W, '레이더 OFF(EMCON) 상태 — GMTI 지상 락온 불가 (I키로 레이더 ON)', 1.8);
    return null;
  }
  const cands = collectGmtiGroundTargets(W, P);
  if (!cands.length) {
    P.gmtiLock = null;
    if (cycleNext) msg(W, 'GMTI 레이더 탐지 범위 내 지상/해상 표적 없음', 1.6);
    return null;
  }
  let pick = cands[0];
  if (cycleNext && P.gmtiLock && P.gmtiLock.alive) {
    const idx = cands.findIndex((c) => c.ent === P.gmtiLock);
    pick = cands[(idx >= 0 ? (idx + 1) % cands.length : 0)];
  }
  P.gmtiLock = pick.ent;
  P.tgpTgt = pick.ent;
  P.tgpPt = pick.ent.pos.slice();
  const nm = pick.ent.name || pick.ent.callsign || pick.ent.type || 'GROUND TGT';
  if (cycleNext) {
    call(W, `GMTI LOCK // ${nm} (${(pick.dist / 1000).toFixed(1)}KM)`, '#7dff8a');
    msg(W, `GMTI 공대지 레이더 락온: ${nm} (${(pick.dist / 1000).toFixed(1)}km · 전천후 관통 추적)`, 1.8);
  }
  return pick.ent;
}

function stepGmtiRadar(W, P) {
  if (!W || !P || !P.alive) return;
  if (typeof hasGmtiRadarAc !== 'function' || !hasGmtiRadarAc(P.ac)) {
    P.gmtiLock = null;
    return;
  }
  if (P.radar && P.radar.sensor === 'OFF') {
    P.gmtiLock = null;
    return;
  }
  const maxR = (typeof getGmtiRadarRangeM === 'function') ? getGmtiRadarRangeM(P.ac) : 85000;
  if (P.gmtiLock) {
    const g = P.gmtiLock;
    const d = (g.alive && g.pos) ? V.dist(P.pos, g.pos) : 999999;
    const ang = (g.alive && g.pos) ? V.angle(V.sub(g.pos, P.pos), P.f) : 99;
    if (!g.alive || d > maxR * 1.05 || ang > 74 * D2R || !hasLOS(P.pos, g.pos)) {
      P.gmtiLock = null;
    } else {
      P.tgpPt = g.pos.slice();
    }
  }
  // GMTI 필수 공대지 미사일 선택 중 락이 비어 있으면 전방 최우선 표적 자동 포착 보조
  if (!P.gmtiLock && P.wsel === 6 && typeof agmSpec === 'function') {
    const S = agmSpec(P);
    if (S && S.requiresGmti) acquireGmtiRadarLock(W, P, false);
  }
}

function toggleReconPod(W) {
  const P = W && W.player;
  if (!P || !P.alive || !P.ac || !P.ac.isRecon) return;
  P.reconPodActive = !P.reconPodActive;
  if (P.reconPodActive) {
    const sp = P.ac.reconSpec || { airMaxAltM: 18000, gndMaxAltM: 20000 };
    call(W, 'RECON POD VIEW ACTIVE', '#55ffff');
    msg(W, `정찰 포드 시점 전환 (R키: 복귀 · 공중≤${Math.round(sp.airMaxAltM / 1000)}km / 지상≤${Math.round(sp.gndMaxAltM / 1000)}km · 시야 내 전 표적 동시 스캔)`, 2.5);
  } else {
    call(W, 'STANDARD FLIGHT VIEW', '#7dff8a');
  }
}

// 정찰기가 보내는 항적: 일반 데이터링크와 같은 W.link에 넣는다. 스텔스 · 광학 위장 표적은 제외, 정밀 항적은 덮어쓰지 않는다
function putReconContact(W, from, e, by) {
  if (isStealthBlocked(from, e)) return;
  if (e.cloaked && typeof cloakVisibility === 'function' && !cloakVisibility(from.pos, e).radar) return;
  if (!W.link) W.link = {};
  const cur = W.link[e.id];
  if (cur && cur.precise && W.t - cur.t < 1) return;
  W.link[e.id] = { e, pos: e.pos.slice(), vel: (e.vel || ZERO).slice(), t: W.t, by, precise: false };
}
function stepReconPodAndDl(W, P, dt) {
  if (!W || !P || !P.alive || !P.ac || !P.ac.isRecon) return;
  const sp = P.ac.reconSpec || { airMaxAltM: 18000, gndMaxAltM: 20000, dlMaxAltM: 24000, fovDeg: 14, scanAirSec: 2.5, scanGndSec: 3.2, lowAltBonusMul: 1.0 };
  const alt = P.pos[1] || 0;
  if (!P.reconScanMap) P.reconScanMap = new Map();

  // 1) 패시브 저빈도 데이터링크 송출 (스캔 한도 고도 + 4km 이하에서만 송출)
  const dlMaxAlt = sp.dlMaxAltM || (sp.gndMaxAltM + 4000);
  P.reconDlActive = alt <= dlMaxAlt;
  P._reconDlT = (P._reconDlT || 0) + dt;
  if (P.reconDlActive && P._reconDlT >= 2.5) {
    P._reconDlT = 0;
    const airPool = [...(W.escorts || []), ...(W.bombers || [])];
    for (const e of airPool) {
      if (!e || !e.alive || e.friendly || !e.pos) continue;
      if (V.dist(P.pos, e.pos) <= 135000 && hasLOS(P.pos, e.pos)) {
        e._reconDlSeenT = W.t;
        putReconContact(W, P, e, 'RECON');
      }
    }
  }

  // 2) 정찰 포드 다중 동시 스캔 (R키 활성 시, 포드 시야각 내 모든 공중/지상/함선/본진 표적 동시 진행!)
  if (!P.reconPodActive) {
    P.reconScanMap.clear();
    P.reconActiveTargets = [];
    P.reconAltStatus = alt > sp.gndMaxAltM ? 'ALL_BLOCKED' : (alt > sp.airMaxAltM ? 'AIR_BLOCKED' : 'OK');
    return;
  }

  const canScanAir = alt <= sp.airMaxAltM;
  const canScanGnd = alt <= sp.gndMaxAltM;
  P.reconAltStatus = !canScanGnd ? 'ALL_BLOCKED' : (!canScanAir ? 'AIR_BLOCKED' : 'OK');
  if (!canScanGnd) {
    P.reconScanMap.clear();
    P.reconActiveTargets = [];
    return;
  }

  // 포드 시선 벡터: CAM.f 우선 사용(실제 화면 중앙), 없으면 기체 전방 하향 14°
  const podDir = (typeof CAM !== 'undefined' && CAM && CAM.f)
    ? V.norm(CAM.f)
    : V.norm(V.add(P.f, V.mul(P.u, -0.24)));
  const fovRad = (sp.fovDeg || 14) * D2R;
  const lowMul = (sp.lowAltBonusMul && sp.lowAltThreshM && alt <= sp.lowAltThreshM) ? sp.lowAltBonusMul : 1.0;

  const candidates = [];
  if (canScanAir) {
    for (const e of [...(W.escorts || []), ...(W.bombers || [])]) {
      if (e && e.alive && !e.friendly && e.pos) candidates.push({ ent: e, isAir: true, isBase: false });
    }
  }
  for (const g of [
    ...(W.ground || []),
    ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []),
    ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []) : []),
    ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []) : []),
    ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []) : []),
  ]) {
    if (g && g.alive && !g.friendly && g.pos) {
      candidates.push({ ent: g, isAir: false, isBase: !!g.mpBaseTeam });
    }
  }

  const inFovIds = new Set();
  const activeList = [];
  for (const c of candidates) {
    const e = c.ent;
    const rel = V.sub(e.pos, P.pos);
    const d = V.len(rel);
    const stResist = c.isAir ? getStealthReconResist(e, W) : { rangeMul: 1.0, scanTimeMul: 1.0, durMul: 1.0 };
    const maxReconRange = 95000 * stResist.rangeMul;
    if (d < 120 || d > maxReconRange) continue;
    if (V.angle(rel, podDir) > fovRad) continue;
    if (!hasLOS(P.pos, e.pos)) continue;
    const key = e.peerId || e.mpBaseTeam || e.mpEscortId || e.mpDefenseId || e.id;
    inFovIds.add(key);
    const reqSec = Math.max(0.8, ((c.isAir ? (sp.scanAirSec || 2.5) : (sp.scanGndSec || 3.2)) * stResist.scanTimeMul) / lowMul);
    const prev = P.reconScanMap.get(key) || 0;
    const next = clamp(prev + dt / reqSec, 0, 1);
    P.reconScanMap.set(key, next);
    activeList.push({ ent: e, prog: next, isAir: c.isAir, isBase: c.isBase });

    const markDur = Math.max(6.0, +(25.0 * stResist.durMul).toFixed(1));
    if (next >= 1 && (!e.reconMarkedUntil || e.reconMarkedUntil < W.t + markDur * 0.72)) {
      const dmgMul = c.isBase ? 1.5 : 2.0;
      e.reconMarkedUntil = W.t + markDur;
      e.reconDmgMul = dmgMul;
      e.reconMarkedBy = 'player';
      if (!P._reconBatch || (W.t - P._reconBatch.t) > 4.0) {
        P._reconBatch = { t: W.t, ids: new Set() };
      }
      P._reconBatch.ids.add(key);
      if (P._reconBatch.ids.size >= 5 && typeof window !== 'undefined' && typeof window.mpRecordTelemetryEvent === 'function') {
        window.mpRecordTelemetryEvent('reconMultiSpot', 1);
      }
      const nm = e.callsign || e.name || e.type || 'TARGET';
      if (W.isMultiplayer && typeof window !== 'undefined' && window.MP_NET && typeof window.MP_NET.sendReconMark === 'function') {
        window.MP_NET.sendReconMark({
          targetKind: c.isBase ? 'base' : (e.isRemotePlayer ? 'peer' : (c.isAir ? 'air' : 'ground')),
          targetId: String(e.peerId || e.mpBaseTeam || e.mpEscortId || e.mpDefenseId || e.id || ''),
          targetName: nm,
          dmgMul,
          durationSec: Math.round(markDur),
        });
      }
      call(W, `RECON MARKED: ${nm} (DMG ×${dmgMul.toFixed(1)})`, '#55ffff');
      msg(W, `정찰 스캔 완료! ${nm} — ${Math.round(markDur)}초간 받는 피해 ×${dmgMul.toFixed(1)} & 아군 데이터링크 공유`, 2.2);
    }
  }
  for (const [k, v] of P.reconScanMap.entries()) {
    if (!inFovIds.has(k)) {
      const nv = v - dt * 0.35;
      if (nv <= 0) P.reconScanMap.delete(k);
      else P.reconScanMap.set(k, nv);
    }
  }
  P.reconActiveTargets = activeList;
}

// AI 정찰기(RECON) 자율 정찰 행동 — 플레이어보다 낮은 빈도(14초 주기)와 효율(1회 1표적, 지속 15초, 패시브 DL 6초)
function stepAiReconUnits(W, dt) {
  if (!W) return;
  const reconKeys = new Set(['sr71a', 'mig25rb', 'tornado_gr4a', 'j8fr']);
  const allAi = [...(W.wingmen || []), ...(W.escorts || [])];
  for (const u of allAi) {
    if (!u || !u.alive || !u.pos) continue;
    const acKey = (u.ac && u.ac.key) || u.model || '';
    if (!u.isReconBot && !(u.ac && u.ac.isRecon) && !reconKeys.has(acKey)) continue;
    const acSpec = (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[acKey]) || u.ac || {};
    const sp = acSpec.reconSpec || { airMaxAltM: 18000, gndMaxAltM: 20000, dlMaxAltM: 24000 };
    const alt = u.pos[1] || 0;
    const isFriendly = u.kind === 'wingman' || !!u.friendly || (W.mpTeam && u.team === W.mpTeam);

    // 1) 저빈도 패시브 DL (6초 주기, 스캔 한도 + 4km 이하)
    u._aiReconDlT = (u._aiReconDlT || 0) + dt;
    if (isFriendly && alt <= (sp.dlMaxAltM || 24000) && u._aiReconDlT >= 6.0) {
      u._aiReconDlT = 0;
      for (const e of [...(W.escorts || []), ...(W.bombers || [])]) {
        if (!e || !e.alive || e.friendly || !e.pos) continue;
        if (V.dist(u.pos, e.pos) <= 95000 && hasLOS(u.pos, e.pos)) {
          e._reconDlSeenT = W.t;
          if (W.player && (typeof areDatalinksCompatible !== 'function' || areDatalinksCompatible(W.player.ac, acKey))) putReconContact(W, u, e, 'AI_RECON');
        }
      }
    }

    // 2) AI 정찰 스캔 (14초마다 1표적만 마킹, 지속 15초)
    u._aiReconScanT = (u._aiReconScanT || 0) + dt;
    if (u._aiReconScanT < 14.0) continue;
    u._aiReconScanT = 0;
    if (alt > sp.gndMaxAltM) continue;

    const canAir = alt <= sp.airMaxAltM;
    const targets = [];
    if (isFriendly) {
      if (canAir) {
        for (const e of [...(W.escorts || []), ...(W.bombers || [])]) {
          if (e && e.alive && !e.friendly && e.pos) targets.push({ ent: e, isBase: false, isAir: true });
        }
      }
      for (const g of (W.ground || [])) {
        if (g && g.alive && !g.friendly && g.pos) targets.push({ ent: g, isBase: !!g.mpBaseTeam, isAir: false });
      }
    } else if (canAir && W.player && W.player.alive && W.player.pos) {
      targets.push({ ent: W.player, isBase: false, isAir: true });
    }

    let best = null, bestD = 55000, bestResist = null;
    for (const c of targets) {
      const stResist = c.isAir ? getStealthReconResist(c.ent, W) : { rangeMul: 1.0, scanTimeMul: 1.0, durMul: 1.0 };
      const maxD = 55000 * stResist.rangeMul;
      const d = V.dist(u.pos, c.ent.pos);
      if (d <= maxD && d < bestD && hasLOS(u.pos, c.ent.pos)) {
        bestD = d;
        best = c;
        bestResist = stResist;
      }
    }
    if (!best) continue;
    const tgt = best.ent;
    const dmgMul = best.isBase ? 1.5 : 2.0;
    const aiMarkDur = Math.max(5.0, +(15.0 * (bestResist ? bestResist.durMul : 1.0)).toFixed(1));
    tgt.reconMarkedUntil = W.t + aiMarkDur;
    tgt.reconDmgMul = dmgMul;
    tgt.reconMarkedBy = u.callsign || 'AI RECON';
    if (W.isMultiplayer && typeof window !== 'undefined' && window.MP_NET && typeof window.MP_NET.sendReconMark === 'function') {
      window.MP_NET.sendReconMark({
        fromAiRecon: true,
        byTeam: u.team || (isFriendly ? W.mpTeam : null),
        byCallsign: u.callsign || 'AI RECON',
        targetKind: best.isBase ? 'base' : (tgt.isRemotePlayer ? 'peer' : (best.isAir ? 'air' : 'ground')),
        targetId: String(tgt.peerId || tgt.mpBaseTeam || tgt.mpEscortId || tgt.mpDefenseId || tgt.id || ''),
        targetName: tgt.callsign || tgt.name || tgt.type || 'TARGET',
        dmgMul,
        durationSec: Math.round(aiMarkDur),
      });
    }
  }
}

function toggleStt(W) {
  if (typeof isA2gOnlyRadarAc === 'function' && isA2gOnlyRadarAc(W.player.ac)) {
    acquireGmtiRadarLock(W, W.player, true);
    return;
  }
  if (W.player.ac.noRadar) { msg(W, '레이더 없음 - 육안 교전만 가능', 2); return; }
  if (W.player.radar.sensor === 'OFF') { msg(W, '레이더 OFF 상태입니다 (I키로 켜기)', 1.5); return; }
  const P = W.player, R = P.radar;
  if (R.mode === 'STT') { setStt(R, []); msg(W, 'TWS', 1.5); return; }
  const tr = R.tgt && R.tracks[R.tgt];
  if (tr && isIepwsRearBlocked(P.pos, tr.e)) { msg(W, 'LOCK 불가: ADFX-02 후방 IEPWS(ECM+DIRCM) 재밍 방어막 작동 중! (정면 헤드온 각도에서만 락온 가능)', 2.5); return; }
  if (tr && isStealthBlocked(P, tr.e)) { stealthLockMsg(W, tr.e); return; }
  if (tr && tr.e.alive && R.sensor !== 'IRST') {
    const eff = getEffectiveRadarRanges(P, tr.e);
    if (V.dist(P.pos, tr.e.pos) > eff.lockR * (radarRangeGain(P, V.sub(tr.e.pos, P.pos)) || 1)) {
      msg(W, `LOCK 불가: 레이더 락온 거리 초과 (최대 ${Math.round(eff.lockR / 1000)}km)`, 2.0);
      return;
    }
  }
  if (tr && tr.age < 2 && tr.e.alive) { tr.tws = true; setStt(R, [tr.e.id]); msg(W, 'STT LOCK', 1.5); } else msg(W, 'STT 불가: 표적 트랙 없음', 2);
}

function pressR(W) {
  const P = W.player;
  if (typeof isA2gOnlyRadarAc === 'function' && isA2gOnlyRadarAc(P.ac)) {
    acquireGmtiRadarLock(W, P, true);
    return;
  }
  if (P.ac.noRadar) { msg(W, '레이더 없음 - 육안 교전만 가능', 2); return; }
  if (P.radar.sensor === 'OFF') { msg(W, '레이더 OFF 상태입니다 - DL 표적은 T키로 선택 후 바로 발사 가능 (I키로 레이더 켜기)', 2); return; }
  // 멀티모드 레이더 보유 기체가 공대지 무장 슬롯(5·6·8·9) 선택 중일 때는 R키로 GMTI 지상 레이더 락온
  //  (FA-36 0번 SOD 선택 중에도 같은 방식으로 GMTI 락온)
  const sodSel = P.wsel === 0 && typeof isSlotWeaponActive === 'function' && isSlotWeaponActive(P, 0, 'SOD');
  if (typeof hasGmtiRadarAc === 'function' && hasGmtiRadarAc(P.ac) && ([5, 6, 8, 9].includes(P.wsel) || sodSel)) {
    acquireGmtiRadarLock(W, P, true);
    return;
  }
  const R = P.radar, now = W.t, mx = maxStt(P);
  const modeLbl = (cnt) => (typeof getSttModeLabel === 'function') ? getSttModeLabel(cnt) : (cnt >= 3 ? 'MTT' : cnt === 2 ? 'DTT' : 'STT');
  if (mx === 1) {   // 단일 STT 기체: 기존 동작 (STT 중 R 한 번 = STT 해제)
    if (R.mode === 'STT') { setStt(R, []); msg(W, 'STT 해제 - TWS', 1.5); R.lastR = now; return; }
  } else if (R.tgt != null && isStt(P, R.tgt) && R.sttSet.length) {   // DTT/MTT: 선택 표적이 STT 중이면 한 번 눌러 그 락만 해제
    setStt(R, R.sttSet.filter((id) => id !== R.tgt)); msg(W, `${modeLbl(R.sttSet.length)} 해제 (${R.sttSet.length}/${mx})`, 1.5); R.lastR = now; return;
  }
  const tr = R.tgt && R.tracks[R.tgt];
  if (!tr || !tr.e.alive || tr.age > 6) {
    if (typeof hasGmtiRadarAc === 'function' && hasGmtiRadarAc(P.ac)) {
      acquireGmtiRadarLock(W, P, true);
      return;
    }
    msg(W, '선택된 표적 없음', 1.5);
    return;
  }
  const hasInFlightManualSarh = (tr.tws || R.mode !== 'STT') && (W.missiles || []).some((m) => m.alive && !m.lost && m.owner === P && m.orig === tr.e && m.w && (m.w.manualTerminalStt || m.w.insCoastSarh) && !m.illum);
  if (isIepwsRearBlocked(P.pos, tr.e)) { msg(W, 'LOCK 불가: ADFX-02 후방 IEPWS(ECM+DIRCM) 재밍 방어막 작동 중! (정면 헤드온 각도에서만 락온 가능)', 2.5); return; }
  if (isIepwsActiveOn(tr.e) && !tr.tws) {
    tr.iepwsLockProg = (tr.iepwsLockProg || 0) + 1;
    if (tr.iepwsLockProg < 2) {
      msg(W, 'ECM 재밍 간섭 중 — 락온에 시간이 더 걸립니다 (R키를 한 번 더 눌러 락온 확정)', 2.0);
      return;
    }
  }
  if (isStealthBlocked(P, tr.e)) { stealthLockMsg(W, tr.e); return; }
  const eff = getEffectiveRadarRanges(P, tr.e);
  if (R.sensor !== 'IRST' && V.dist(P.pos, tr.e.pos) > eff.lockR * (radarRangeGain(P, V.sub(tr.e.pos, P.pos)) || 1)) {
    msg(W, `LOCK 불가: 레이더 락온 거리 초과 (최대 ${Math.round(eff.lockR / 1000)}km)`, 2.0);
    return;
  }
  if (R.sensor !== 'IRST' && eff.rProf && eff.rProf.noTws) {
    if (tr.age < 2) {
      tr.tws = true;
      setStt(R, [tr.e.id]);
      msg(W, 'STT LOCK (TWS 미지원 3세대 레이더 — 단일 직접 락온)', 1.8);
    } else {
      msg(W, 'STT 불가: 트랙 갱신 대기', 2);
    }
    R.lastR = null;
    return;
  }
  if ((hasInFlightManualSarh || (R.lastR != null && now - R.lastR < 0.35)) && (tr.tws || hasInFlightManualSarh)) {
    R.lastR = null;
    if (mx > 1 && R.sttSet.length >= mx) { msg(W, `${modeLbl(mx)} 한도 (${mx}기 동시)`, 2); return; }
    if (tr.age < 2) {
      tr.tws = true;
      setStt(R, mx > 1 ? R.sttSet.concat([tr.e.id]) : [tr.e.id]);
      const lbl = modeLbl(R.sttSet.length);
      msg(W, `${lbl} LOCK${mx > 1 ? ` (${R.sttSet.length}/${mx})` : ''}`, 1.5);
    } else msg(W, 'STT 불가: 트랙 갱신 대기', 2);
    return;
  }
  if (!tr.tws) { tr.tws = true; if (R.mode !== 'STT') R.mode = 'TWS'; msg(W, 'TWS 추적 추가 (재탭: STT)', 1.5); }
  R.lastR = now;
}

function lockAllStt(W) {
  const P = W.player;
  if (!P || !P.alive) return;
  if (typeof isA2gOnlyRadarAc === 'function' && isA2gOnlyRadarAc(P.ac)) {
    acquireGmtiRadarLock(W, P, true);
    return;
  }
  if (P.ac.noRadar || P.radar.sensor === 'OFF') return;
  const R = P.radar, mx = maxStt(P);
  const cands = liveTracks(P).filter((tr) => {
    if (tr.age >= 2.5 || isStealthBlocked(P, tr.e)) return false;
    if (R.sensor !== 'IRST') {
      const eff = getEffectiveRadarRanges(P, tr.e);
      if (V.dist(P.pos, tr.e.pos) > eff.lockR * (radarRangeGain(P, V.sub(tr.e.pos, P.pos)) || 1)) return false;
    }
    return true;
  });
  if (!cands.length) { msg(W, '일괄 STT 실패: 락온 거리 내 유효한 트랙이 없습니다', 1.5); return; }
  const ids = cands.slice(0, mx).map((tr) => { tr.tws = true; return tr.e.id; });
  setStt(R, ids);
  if (!ids.includes(R.tgt)) R.tgt = ids[0];
  const lbl = (typeof getSttModeLabel === 'function') ? getSttModeLabel(ids.length) : 'STT';
  call(W, `${lbl} LOCK (${ids.length}/${mx})`, '#7dff8a');
  msg(W, `시야 내 표적 ${ids.length}기 일괄 ${lbl} 락온 완료!`, 2);
}

function dropTws(W) {
  if (W.player.ac.noRadar) { msg(W, '레이더 없음 - 육안 교전만 가능', 2); return; }
  const R = W.player.radar, tr = R.tgt != null && R.tracks[R.tgt];
  if (!tr || !tr.e.alive) { msg(W, '선택된 표적 없음', 1.5); return; }
  const wasStt = isStt(W.player, tr.e.id);
  if (!tr.tws && !wasStt) { msg(W, '선택 표적이 TWS 추적 중이 아님', 1.5); return; }
  if (wasStt) setStt(R, R.sttSet.filter((id) => id !== tr.e.id));
  tr.tws = false; R.lastR = null;
  R.mode = R.sttSet.length ? 'STT' : Object.values(R.tracks).some((t) => t.tws && t.e.alive) ? 'TWS' : 'RWS';
  msg(W, 'TWS 해제' + (wasStt ? ' (STT 포함)' : ''), 1.5);
}

function ensureSplitCm(a) {
  if (!a || !a.st) return;
  const st = a.st;
  if (st.flare == null || st.chaff == null) {
    const base = Math.max(0, st.cm || 0);
    if (st.flare == null) st.flare = base;
    if (st.chaff == null) st.chaff = base;
  }
  // 미션 스크립트 등에서 st.cm을 직접 보충한 경우 분리 탄창도 자동 동기화
  if (st.cm > Math.max(st.flare, st.chaff)) {
    st.flare = Math.max(st.flare, st.cm);
    st.chaff = Math.max(st.chaff, st.cm);
  }
  st.cm = Math.max(st.flare, st.chaff);
}

function cycleCmMode(W) {
  const P = W && W.player; if (!P || !P.alive) return;
  const modes = ['AUTO', 'FLARE', 'CHAFF', 'BOTH'];
  const cur = P.cmMode || 'AUTO';
  const next = modes[(modes.indexOf(cur) + 1) % modes.length];
  P.cmMode = next;
  const labels = {
    AUTO: 'AUTO (위협별 플레어/채프 자동 분배)',
    FLARE: 'FLARE ONLY (적외선 미사일 전용)',
    CHAFF: 'CHAFF ONLY (레이더·SAM 노칭 전용)',
    BOTH: 'BOTH (플레어+채프 동시 사출)',
  };
  msg(W, `기만체 모드: ${labels[next]}`, 2.2);
}

function toggleCmProg(W) {
  const P = W && W.player; if (!P || !P.alive) return;
  P.cmProg = (P.cmProg === 'BURST') ? 'STD' : 'BURST';
  if (P.cmProg === 'STD') { P.cmBurstLeft = 0; P.cmBurstT = 0; }
  msg(W, P.cmProg === 'BURST' ? '기만체 프로그램: BURST (F키 1회당 0.45초 간격 3연사)' : '기만체 프로그램: STD (단발 수동 사출)', 2.4);
}

function resolveAutoCmTypes(W, P) {
  const rwr = W.rwr || [];
  const hasRadarThreat = rwr.some((it) => (it.missile && !it.irMissile) || (!it.missile && it.mode === 'STT'))
    || (W.sams || []).some((s) => s.alive && s.radiating)
    || (W.altMissiles || []).some((m) => m.alive && !m.lost);
  const hasIrThreat = (W.missiles || []).some((m) => m.alive && m.tgt === P && !m.radiating && m.w && m.w.seek === 'IR' && V.dist(m.pos, P.pos) < 8500)
    || rwr.some((it) => it.irMissile);
  const closeEnemyNoStt = !hasRadarThreat && (W.escorts || []).some((e) => e.alive && V.dist(e.pos, P.pos) < 4200);
  if (hasRadarThreat && hasIrThreat) return ['flare', 'chaff'];
  if (hasIrThreat || closeEnemyNoStt) return ['flare'];
  if (hasRadarThreat) return ['chaff'];
  return ['flare', 'chaff'];
}

function triggerPlayerCM(W, P) {
  if (!P || !P.alive) return false;
  ensureSplitCm(P);
  if (P.cmProg === 'BURST') {
    const ok = dropCM(W, P, 3, null, false);
    if (ok) {
      P.cmBurstLeft = 2;
      P.cmBurstT = 0.45;
    }
    return ok;
  }
  return dropCM(W, P, 3);
}

function stepCmBurst(W, P, dt) {
  if (!P || !P.alive || !(P.cmBurstLeft > 0)) return;
  P.cmBurstT -= dt;
  if (P.cmBurstT <= 0) {
    const ok = dropCM(W, P, 2, null, true);
    if (ok) {
      P.cmBurstLeft--;
      P.cmBurstT = 0.45;
    } else {
      P.cmBurstLeft = 0;
    }
  }
}

function dropCM(W, a, pairs, forcedMode, bypassSlotLimit) { // pairs: 1회 사출당 발수. 플레이어는 플레어/채프 분리 운용
  const st = a.st;
  if (a.kind !== 'player') {
    if (st.cm <= 0) return false;
    const numCmSlots = CM_BUNDLE.slots;
    if (!a.cmReady || a.cmReady.length !== numCmSlots) a.cmReady = Array(numCmSlots).fill(0);
    const k = a.cmReady.findIndex((r) => W.t >= r);
    if (k < 0) return false;
    a.cmReady[k] = W.t + CM_BUNDLE.reload;
    st.cm--;
    for (let i = 0; i < (pairs || 3); i++) {
      for (const type of ['flare', 'chaff']) {
        const off = V.add(V.mul(a.r, rsym(10)), V.mul(a.u, rsym(8)));
        W.decoys.push({ type, pos: V.madd(V.madd(a.pos, a.f, -12 - i * 6), off, 0.3), vel: V.add(V.mul(a.vel, 0.9), off), t: 0, life: type === 'flare' ? 5 : 4, alive: true, heat: 3, ownerId: a.id });
      }
    }
    return true;
  }

  ensureSplitCm(a);
  const mode = forcedMode || a.cmMode || 'AUTO';
  let types = mode === 'FLARE' ? ['flare'] : mode === 'CHAFF' ? ['chaff'] : mode === 'BOTH' ? ['flare', 'chaff'] : resolveAutoCmTypes(W, a);
  // 선택한 탄창이 비었을 때 AUTO/BOTH는 잔여 탄창으로 안전 폴백, 수동 전용 모드는 경고 표시
  types = types.filter((tp) => (tp === 'flare' ? st.flare > 0 : st.chaff > 0));
  if (types.length === 0) {
    if (mode === 'AUTO') {
      if (st.flare > 0) types = ['flare'];
      else if (st.chaff > 0) types = ['chaff'];
    }
    if (types.length === 0) {
      msg(W, mode === 'FLARE' ? 'FLARE EMPTY (,키로 모드 전환)' : mode === 'CHAFF' ? 'CHAFF EMPTY (,키로 모드 전환)' : 'CM EMPTY', 1.5);
      return false;
    }
  }

  const numCmSlots = (a.ac && a.ac.cmSlots) || CM_BUNDLE.playerSlots;
  if (!a.cmReady || a.cmReady.length !== numCmSlots) a.cmReady = Array(numCmSlots).fill(0);
  if (!bypassSlotLimit) {
    const k = a.cmReady.findIndex((r) => W.t >= r);
    if (k < 0) { msg(W, 'CM 재장전 중 (' + (Math.min(...a.cmReady) - W.t).toFixed(1) + 's)', 1.2); return false; }
    const cmReloadSec = (a.ac && a.ac.cmReload) ? a.ac.cmReload : CM_BUNDLE.reload;
    a.cmReady[k] = W.t + cmReloadSec;
  } else {
    const k = a.cmReady.findIndex((r) => W.t >= r);
    if (k >= 0) {
      const cmReloadSec = (a.ac && a.ac.cmReload) ? a.ac.cmReload : CM_BUNDLE.reload;
      a.cmReady[k] = W.t + cmReloadSec * 0.75;
    }
  }

  for (const tp of types) {
    if (tp === 'flare') st.flare = Math.max(0, st.flare - 1);
    else st.chaff = Math.max(0, st.chaff - 1);
  }
  st.cm = Math.max(st.flare, st.chaff);
  if (typeof recordBlackboxCm === 'function') recordBlackboxCm(W, a);

  const count = pairs || 3;
  for (let i = 0; i < count; i++) {
    for (const type of types) {
      const off = V.add(V.mul(a.r, rsym(10)), V.mul(a.u, rsym(8)));
      W.decoys.push({ type, pos: V.madd(V.madd(a.pos, a.f, -12 - i * 6), off, 0.3), vel: V.add(V.mul(a.vel, 0.9), off), t: 0, life: type === 'flare' ? 5 : 4, alive: true, heat: 3, ownerId: a.id });
    }
  }
  return true;
}


const EW_MODES = {
  ESM:     { name: 'ESM (전자지원 · 아군 레이더 강화)', range: 30000, burnThrough: 0,    falloffPow: 1.0,  coneDeg: 180, hojDetectBase: 0,    emcon: false, isEsm: true },
  EMCON:   { name: 'EMCON (적 전자침묵)',             range: 0,     burnThrough: 0,    falloffPow: 1.0,  coneDeg: 180, hojDetectBase: 0,    emcon: true,  isEsm: false },
  BARRAGE: { name: 'BARRAGE (광대역 전방위)',          range: 16000, burnThrough: 4200, falloffPow: 1.25, coneDeg: 180, hojDetectBase: 0.42, emcon: false, isEsm: false },
  SPOT:    { name: 'SPOT (협대역 전방집중)',           range: 36000, burnThrough: 1600, falloffPow: 2.20, coneDeg: 16,  hojDetectBase: 0.18, emcon: false, isEsm: false },
  // EA-36 IEWS (ECM + ESM 동시 전개, IEWS_SPEC): 원격 아군(멀티)이 ewMode 'IEWS'를 보낼 때도 같은 50km 전방위 재밍으로 해석
  IEWS:    { name: 'IEWS (ECM+ESM 통합 전자전)',        range: 50000, burnThrough: 3200, falloffPow: 1.25, coneDeg: 180, hojDetectBase: 0.30, emcon: false, isEsm: false },
};

function findActiveJammerSource(W, pos, origTgt) {
  let best = null;
  let bestEff = 0;
  const checkJammer = (ent, modeKey, range, burnThrough, falloffPow, coneDeg, hojDetectBase, isEscort) => {
    if (!ent || !ent.alive || !ent.pos) return;
    const rel = V.sub(pos, ent.pos);
    const d = V.len(rel);
    if (d > range) return;
    if (coneDeg < 180 && ent.f && d > 50) {
      const angDeg = V.angle(rel, ent.f) * R2D;
      if (angDeg > coneDeg) return;
    }
    // 거리별 재밍 정도 감소: 사거리 끝으로 갈수록 재밍 위력 감쇄 (Spot은 감쇄가 적음)
    const jamEff = clamp(1 - Math.pow(clamp(d / Math.max(1, range), 0, 1), falloffPow), 0.12, 1.0);
    if (jamEff > bestEff) {
      bestEff = jamEff;
      best = { ent, pos: ent.pos, dist: d, range, burnThrough, jamEff, mode: modeKey, coneDeg, hojDetectBase, isEscort };
    }
  };
  if (W.player && W.player.alive && W.player.ac && W.player.ac.hasJammer) {
    const pm = W.player.ewMode || 'ESM';
    if (pm === 'BARRAGE' || pm === 'SPOT') {
      const cfg = EW_MODES[pm];
      checkJammer(W.player, pm, cfg.range, cfg.burnThrough, cfg.falloffPow, cfg.coneDeg, cfg.hojDetectBase, true);
    }
  }
  // EA-36 IEWS 가동 중: 플레이어가 반경 50km 전방위 재머 (적 락온·레이더 미사일 유도 저하 + inJamRange 아군 미사일 유도 이득 JAM.allyMul)
  if (W.player && W.player.alive && W.player.ac && W.player.ac.iews && typeof isIewsActive === 'function' && isIewsActive(W.player) && typeof IEWS_SPEC !== 'undefined') {
    checkJammer(W.player, 'IEWS', IEWS_SPEC.range, IEWS_SPEC.burnThrough, IEWS_SPEC.falloffPow, 180, IEWS_SPEC.hojDetectBase, true);
  }
  if (W.wingmen && W.wingmen.length) {
    for (const w of W.wingmen) {
      if (!w.alive) continue;
      if (w.hasJamAura || w.ewJamming) {
        const wm = w.ewMode || 'BARRAGE';
        const cfg = EW_MODES[wm] || EW_MODES.BARRAGE;
        if (!cfg.emcon && !cfg.isEsm) checkJammer(w, wm, cfg.range, cfg.burnThrough, cfg.falloffPow, cfg.coneDeg, cfg.hojDetectBase, true);
      }
    }
  }
  if (origTgt && origTgt.alive && origTgt.ac && origTgt.ac.alq131) {
    const r = (typeof ALQ131 !== 'undefined' ? ALQ131.range : 15000);
    checkJammer(origTgt, 'ALQ131', r, 2600, 1.35, 180, 0.36, false);
  }
  return best;
}

// 아군 레이더에 대한 ESM 보너스 및 Barrage/Spot 재밍 간섭 계산 (매 프레임 플레이어 레이더 보정용)
function updatePlayerEwRadarEffects(W) {
  const P = W && W.player;
  if (!P || !P.alive) return;
  let rangeMul = 1.0;
  let twsPenMul = 1.0;
  // 1) ESM 모드(자신 또는 반경 30km 내 아군 EW기): 탐지거리 +22%, TWS 패널티 50% 완화
  //    EA-36(IEWS)은 상시 ESM이 아니라 IEWS 가동 중에만 ESM 보너스를 받는다
  const selfEsm = (P.ac && P.ac.iews)
    ? !!(typeof isIewsActive === 'function' && isIewsActive(P))
    : !!(P.ac && P.ac.hasJammer && (P.ewMode || 'ESM') === 'ESM');
  let allyEsm = false;
  let friendlyJamInterfere = 0;
  for (const w of (W.wingmen || [])) {
    if (!w || !w.alive || !w.pos) continue;
    const isEw = !!(w.hasJamAura || w.ewJamming || (w.ac && w.ac.hasJammer));
    if (!isEw) continue;
    const d = V.dist(P.pos, w.pos);
    const wm = w.ewMode || 'ESM';
    if (wm === 'ESM' && d <= EW_MODES.ESM.range) {
      allyEsm = true;
    } else if (wm === 'IEWS' && d <= EW_MODES.IEWS.range) {
      allyEsm = true;   // 아군 EA-36 IEWS: ESM 성분은 아군 레이더를 강화하고, ECM 성분은 아군 레이더를 간섭하지 않는다 (통합 체계)
    } else if (wm === 'BARRAGE' && d <= EW_MODES.BARRAGE.range) {
      const eff = clamp(1 - Math.pow(d / EW_MODES.BARRAGE.range, EW_MODES.BARRAGE.falloffPow), 0.12, 1.0);
      friendlyJamInterfere = Math.max(friendlyJamInterfere, 0.24 * eff);
    } else if (wm === 'SPOT' && d <= EW_MODES.SPOT.range && w.f) {
      const angDeg = V.angle(V.sub(P.pos, w.pos), w.f) * R2D;
      if (angDeg <= EW_MODES.SPOT.coneDeg) {
        const eff = clamp(1 - Math.pow(d / EW_MODES.SPOT.range, EW_MODES.SPOT.falloffPow), 0.12, 1.0);
        friendlyJamInterfere = Math.max(friendlyJamInterfere, 0.30 * eff);
      }
    }
  }
  if (selfEsm || allyEsm) {
    rangeMul *= 1.22;
    twsPenMul *= 0.50;
  }
  if (friendlyJamInterfere > 0) {
    rangeMul *= (1 - friendlyJamInterfere);
  }
  // 2) 적기 EW 재밍 수신 판정 (적 EW 기체가 플레이어 레이더를 재밍할 때 B-Scope 노이즈 + STT/RWS 교란 발생)
  let hostileJamLvl = 0;
  let hostileJamAzFrac = null;
  for (const e of (W.escorts || [])) {
    if (!e || !e.alive || !e.pos) continue;
    const isEnemyEw = !!(e.ewJamming || e.hasJamAura || (e.ac && e.ac.hasJammer) || e.code === '34' || e.code === 'ef');
    if (!isEnemyEw) continue;
    const rel = V.sub(e.pos, P.pos);
    const d = V.len(rel);
    const maxR = 26000;
    if (d > maxR || d < 2800) continue; // 번스루(2.8km) 이내면 정상 락온
    const eff = clamp(1 - Math.pow(d / maxR, 1.45), 0.12, 1.0) * 0.85;
    if (eff > hostileJamLvl) {
      hostileJamLvl = eff;
      const fwdHor = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, 1];
      const rightHor = [fwdHor[2], 0, -fwdHor[0]];
      const azRad = Math.atan2(rel[0] * rightHor[0] + rel[2] * rightHor[2], rel[0] * fwdHor[0] + rel[2] * fwdHor[2]);
      hostileJamAzFrac = clamp(azRad / (radarScopeAzDeg(P.ac) * D2R), -0.95, 0.95);
    }
  }
  const totalJamLvl = Math.max(hostileJamLvl, friendlyJamInterfere * 2.2);
  if (hostileJamLvl > 0) rangeMul *= (1 - 0.35 * hostileJamLvl);
  P._ewRadarRangeMul = rangeMul;
  P._ewTwsPenMul = twsPenMul;
  P._ewAllyInterfere = friendlyJamInterfere;
  P._radarJamLevel = clamp(totalJamLvl, 0, 1);
  P._radarJamAzFrac = hostileJamLvl >= friendlyJamInterfere * 2.2 ? hostileJamAzFrac : null;
  P._radarJamKind = hostileJamLvl > 0.10 ? 'HOSTILE' : (friendlyJamInterfere > 0.05 ? 'FRIENDLY' : null);
  // 능동 환경 전술 상태 캐시 (구름 IR 차폐 / 초저공·빌딩 멀티패스 방패)
  P._cloudCover = getCloudCoverAt(W, P.pos);
  const mpP = getMultipathEnv(W, P);
  P._multipathActive = !!mpP.active;
  P._multipathBuilding = !!mpP.building;
}

function missileSupportsHoj(w) {
  if (!w) return false;
  if (w.seek === 'ARH') return true;
  if (w.seek === 'SARH') {
    const nm = String(w.name || '').toUpperCase();
    return nm.includes('7M') || nm.includes('7P') || nm.includes('27ER') || !!w.hojCapable;
  }
  return false;
}

function calcBurnThroughRange(w, jamSrc) {
  const baseBt = (jamSrc && jamSrc.burnThrough) || 3200;
  const isModernAesa = !!(w && (w.dualPulse || w.ductedRocket || (w.chaffMul != null && w.chaffMul <= 0.45)));
  return isModernAesa ? Math.round(baseBt * 0.80) : baseBt;
}

function inJamRange(W, pos) {
  return !!findActiveJammerSource(W, pos, null);
}

function toggleJam(W) {
  const P = W.player; if (!P.alive || !P.ac.hasJammer) { if (P.alive) msg(W, '재밍 포드 없음', 1.5); return; }
  // EA-36: 범용 ESM/BARRAGE/SPOT 순환 대신 J키 = IEWS 가동 (0번 슬롯 IEWS 발사와 같은 동작 · 90초 · 3회 · 회당 60초)
  if (P.ac.iews && typeof startIews === 'function') { startIews(W); return; }
  const order = ['ESM', 'BARRAGE', 'SPOT'];
  const cur = P.ewMode || 'ESM';
  const next = order[(order.indexOf(cur) + 1) % order.length];
  P.ewMode = next;
  P.jamT = next === 'ESM' ? 0 : 9999; // ESM은 EMCON, Barrage/Spot은 능동 재밍
  if (typeof beep === 'function') beep(next === 'ESM' ? 420 : next === 'BARRAGE' ? 680 : 920, 0.08, 0.035);
  if (next === 'ESM') {
    call(W, 'EW MODE: ESM (EMCON)', '#7dff8a');
    msg(W, 'ESM 모드(EMCON): 재밍 소등(HOJ 락 해제) · 아군 레이더 탐지거리 +22% & TWS 패널티 50% 완화', 3.0);
  } else if (next === 'BARRAGE') {
    call(W, 'EW MODE: BARRAGE JAMMING', '#ffd24a');
    msg(W, 'BARRAGE 재밍: 전방위 16km 광대역 RPVGO 교란 (주의: 반경 내 아군 레이더도 간섭)', 3.0);
  } else {
    call(W, 'EW MODE: SPOT JAMMING', '#38e8ff');
    msg(W, 'SPOT 재밍: 화면 중앙 ±16° 36km 집중 RPVGO 교란 · 초단 번스루(1.6km) · 감쇄 최소', 3.0);
  }
}


const RCS_RANGE = { bomber: 120000, escort: 100000 };

function stepRadar(W, P, dt) {
  const R = P.radar;
  if (P.ac.noRadar) { R.mode = 'NONE'; R.tgt = null; return; }
  if (!R.sensor) R.sensor = 'RADAR';
  if ((P.radarEmpT || 0) > 0) {
    R.mode = 'EMP';
    R.tracks = {};
    R.sttSet = [];
    R.tgt = null;
    P.gmtiLock = null;
    return;
  }
  const rSys = (P.subsys && P.subsys.radome) ? P.subsys.radome : null;
  if (rSys && rSys.dead && R.sensor === 'RADAR') {
    if (P.ac.hasIrst) {
      R.sensor = 'IRST';
      setStt(R, []);
      msg(W, '레이돔 완파로 레이더가 고장나 IRST 광학 모드로 자동 전환되었습니다', 3);
    } else {
      R.mode = 'FAIL'; R.tracks = {}; R.sttSet = []; R.tgt = null;
      return;
    }
  }
  if (R.sensor === 'OFF') {
    R.mode = 'OFF'; R.tracks = {}; R.sttSet = [];
    P.gmtiLock = null;
    return;
  }
  stepRadarAntenna(W, P, dt);
  R.timer -= dt; if (R.timer > 0) return; R.timer += 0.1;
  if (typeof stepGmtiRadar === 'function') stepGmtiRadar(W, P);
  if (typeof stepReconPodAndDl === 'function') stepReconPodAndDl(W, P, 0.1);
  if (typeof isA2gOnlyRadarAc === 'function' && isA2gOnlyRadarAc(P.ac)) {
    R.mode = (P.gmtiLock && P.gmtiLock.alive) ? 'GMTI' : 'A2G';
    R.tracks = {}; R.sttSet = []; R.tgt = null;
    return;
  }
  if (!R.sttSet) R.sttSet = [];
  if (R.mode === 'STT' && !R.sttSet.length && R.tgt != null) R.sttSet = [R.tgt];
  const isIrst = R.sensor === 'IRST';
  const sttN = R.sttSet.length, per = P.ac.sttPeriphery || 0;
  const ewTwsMul = (P && P._ewTwsPenMul != null) ? P._ewTwsPenMul : 1.0;
  const twsN = Object.values(R.tracks).filter((t) => t.tws && t.e.alive).length, twsPen = ((P.hasIepws && typeof IEPWS_SPEC !== 'undefined' && IEPWS_SPEC.equipTwsPenalty != null) ? Math.max(P.ac.twsPenalty || 0.3, IEPWS_SPEC.equipTwsPenalty) : (P.ac.twsPenalty != null ? P.ac.twsPenalty : 1)) * ewTwsMul;
  const rProf = (typeof getRadarProfile === 'function') ? getRadarProfile(P.ac) : { gen: 'MECH', notchGateMs: 36, notchBlockT: 2.4 };
  if (!R._notchBlock) R._notchBlock = {};
  for (const e of [...W.bombers, ...W.escorts]) {
    if (!e.alive) {
      delete R.tracks[e.id]; delete R._notchBlock[e.id];
      R.sttSet = R.sttSet.filter((id) => id !== e.id);
      if (R.tgt === e.id) { R.tgt = null; if (!R.sttSet.length) R.mode = 'TWS'; }
      continue;
    }
    // 고고도 AWACS 보호: 일반 기체 레이더에서는 표적 소거(요격기만 예외적으로 포착·추격 가능)
    if (typeof isHighAltAwacsProtected === 'function' && isHighAltAwacsProtected(W, e, P)) {
      delete R.tracks[e.id];
      R.sttSet = R.sttSet.filter((id) => id !== e.id);
      if (R.tgt === e.id) { R.tgt = null; if (!R.sttSet.length) R.mode = 'TWS'; }
      continue;
    }
    if (R._notchBlock[e.id] > 0) R._notchBlock[e.id] = Math.max(0, R._notchBlock[e.id] - 0.1);
    const rel = V.sub(e.pos, P.pos), d = V.len(rel);
    // 펄스 도플러(PD) 노치 게이트 완전 소거: 기체 레이더별 제로-도플러 폭(|rangeRate| <= notchGateMs) 진입 시 RWS·TWS·STT 전부에서 즉시 소거
    if (!isIrst && d > 4500) {
      const rrNow = (typeof notchSpeed === 'function') ? notchSpeed(P.pos, e.pos, e.vel) : Math.abs(rangeRate(P.pos, P.vel, e.pos, e.vel));
      const inPdNotch = rrNow <= rProf.notchGateMs;
      const inSigNotch = !!(e.sig && e.sig.active && e.sig.dopplerNotch);
      if (inPdNotch || inSigNotch || R._notchBlock[e.id] > 0) {
        if (inPdNotch) R._notchBlock[e.id] = Math.max(R._notchBlock[e.id] || 0, rProf.notchBlockT || 2.0);
        if (inSigNotch) R._notchBlock[e.id] = Math.max(R._notchBlock[e.id] || 0, 0.55);
        const hadStt = R.sttSet.includes(e.id);
        delete R.tracks[e.id];
        if (hadStt) { R.sttSet = R.sttSet.filter((x) => x !== e.id); msg(W, 'STT LOST — 표적 PD 도플러 노치', 1.8); }
        if (R.tgt === e.id) R.tgt = null;
        continue;
      }
      // ECM 재밍 피격 효과: STT 락이 간헐적으로 RWS로 풀리거나, RWS 표적이 노치처럼 갑자기 소실됨
      const pJam = P._radarJamLevel || 0;
      if (pJam > 0.12) {
        const isSttNow = R.sttSet.includes(e.id);
        if (isSttNow && rnd() < 0.045 * pJam) {
          R.sttSet = R.sttSet.filter((x) => x !== e.id);
          if (!R.sttSet.length) R.mode = 'RWS';
          msg(W, '⚠ ECM 재밍 간섭 — STT 락 소실 (RWS 복귀)', 1.8);
        } else if (!isSttNow && R.tracks[e.id] && rnd() < 0.055 * pJam) {
          R._notchBlock[e.id] = 1.0 + rnd() * 1.2;
          delete R.tracks[e.id];
          if (R.tgt === e.id) R.tgt = null;
          continue;
        }
      }
    }
    let tr = R.tracks[e.id];
    if (!tr) tr = R.tracks[e.id] = { e, age: 99, pos: e.pos.slice(), vel: e.vel.slice(), nt: 0, blockT: 0, zeroT: 0, noRange: isIrst };
    tr.age += 0.1; tr.nt -= 0.1; tr.blockT = Math.max(0, tr.blockT - 0.1); if (tr.age > 8) tr.tws = false;
    const isS = R.sttSet.includes(e.id);
    if (sttN > 0 && !isS && !per) continue;
    if (!isS && tr.nt > 0) continue;
    const realRadOn = typeof isRealismModOn === 'function' && isRealismModOn('realisticRadar');
    const iv = (isS ? 0 : sttN > 0 ? per : tr.tws ? 0.9 + 0.35 * Math.max(0, twsN - 1) * twsPen : 2.4) * (realRadOn && !isS ? 1.40 : 1.0); tr.nt = iv;
    let det = false;
    const eff = !isIrst ? getEffectiveRadarRanges(P, e, W) : null;
    const envModR = (typeof getEnvCombatModifiers === 'function') ? getEnvCombatModifiers(W, P) : null;
    const docR = (typeof getNationDoctrine === 'function' && P.ac) ? getNationDoctrine(P.ac.key) : null;
    const radEnvMul = (envModR ? envModR.radarMul : 1) * (docR ? (docR.radarRangeMul || 1) : 1);
    const irEnvMul = (envModR ? envModR.irMul : 1) * (docR ? (docR.irLockMul || 1) : 1);
    if (isIrst) {
      // IRST 모드: 스텔스·도플러 노치 무관, 적의 열원(AB/Dry) 및 야간/기상·국가 교리 반영
      const maxIrD = irstDetectRange(P, e) * irEnvMul;
      const irFov = ((typeof IRST_SPEC !== 'undefined' && IRST_SPEC.fovDeg) || 40) * D2R;
      det = d <= maxIrD && V.angle(rel, P.f) < irFov && hasLOS(P.pos, e.pos);
    } else {
      const rGain = radarRangeGain(P, rel, realRadOn ? 0.76 : 1.0);
      det = rGain > 0 && d < eff.detR * radEnvMul * rGain && tr.blockT <= 0 && hasLOS(P.pos, e.pos);
    }
    // 광학 위장 기체(원격 플레이어 등): 거리 구간 규칙 — 레이더는 radar, IRST는 육안(eye) 규칙 (sim/optical_camo.js cloakVisibility)
    if (e.cloaked && typeof cloakVisibility === 'function') {
      const cv = cloakVisibility(P.pos, e);
      if (!(isIrst ? cv.eye : cv.radar)) {
        det = false;
        tr.tws = false;
        if (R.sttSet.includes(e.id)) { R.sttSet = R.sttSet.filter((x) => x !== e.id); msg(W, 'STT LOST — 광학 위장 표적', 2); }
        if (R.tgt === e.id && !isIrst) R.tgt = null;
      }
    }
    if (det) { tr.pos = e.pos.slice(); tr.vel = e.vel.slice(); tr.age = 0; tr.noRange = isIrst; }
    // 레이더 기체별 최대 락온 거리(lockRangeM) 초과 시 STT 자동 해제
    if (!isIrst && R.sttSet.includes(e.id) && d > eff.lockR * radEnvMul * (radarRangeGain(P, rel) || 1) * 1.08) {
      R.sttSet = R.sttSet.filter((x) => x !== e.id);
      msg(W, `STT LOST — 레이더 락온 거리 이탈 (최대 ${Math.round((eff.lockR * radEnvMul) / 1000)}km)`, 2);
    }
    // ADFX-02 IEPWS 후방·측면 락온 완전 봉인
    if (isIepwsRearBlocked(P.pos, e)) {
      tr.tws = false;
      tr.iepwsLockProg = 0;
      if (R.sttSet.includes(e.id)) { R.sttSet = R.sttSet.filter((x) => x !== e.id); msg(W, 'STT LOST — 적 후방 IEPWS 재밍 영역 진입', 2); }
    }
    // 스텔스기 거리 제한
    if (!isIrst && isStealthBlocked(P, e, isS, W)) {
      tr.tws = false;
      if (R.sttSet.includes(e.id)) { R.sttSet = R.sttSet.filter((x) => x !== e.id); msg(W, 'STT LOST — 스텔스 거리 이탈', 2); }
    }
  }
  if (typeof stepLaserRanger === 'function') stepLaserRanger(W, P);
  for (const id of R.sttSet.slice()) { const tr = R.tracks[id]; if (!tr || tr.age > 3) { R.sttSet = R.sttSet.filter((x) => x !== id); msg(W, 'STT LOST', 2); } }
  if (P.twsSalvo && !isIrst && R.sensor !== 'OFF' && !R.sttSet.length) {
    const curTr = R.tgt ? R.tracks[R.tgt] : null;
    const pinned0 = Array.isArray(P.twsPinnedIds) ? P.twsPinnedIds[0] : null;
    if (!curTr || !curTr.e || !curTr.e.alive || curTr.age > 3.0 || pinned0 !== R.tgt || !curTr.tws) {
      repinTwsToCurrentTarget(W, P);
    }
  }
  R.mode = R.sttSet.length ? 'STT' : Object.values(R.tracks).some((t) => t.tws && t.e.alive) ? 'TWS' : 'RWS';

  // F-16V AESA 스팟 재밍(aesaSpotJam): 주 STT 표적 1기(6~35km, 6km 미만 번스루)의 레이더를 먹통(NONE)으로 만들고 유도 중인 비능동 레이더 미사일 차단!
  for (const e of [...W.bombers, ...W.escorts]) {
    if (!e || !e.alive) continue;
    const jammed = isAesaSpotJammed(W, e);
    e.aesaJammed = jammed;
    if (jammed) {
      e.aesaJamCred = true; // 아군 윙맨이 격추하더라도 플레이어의 전자전 어시스트 전과로 인정
      if (e.rad && e.rad.state !== 'NONE') {
        e.rad.state = 'NONE'; e.rad.t = 0; e.rad.lost = 99;
      }
      for (const m of (W.missiles || [])) {
        if (m.alive && !m.lost && m.owner === e && (m.w.seek === 'ARH' || m.w.seek === 'SARH') && !m.pit) {
          m.fresh = false;
          if (m.w.seek === 'SARH') m.lost = true;
        }
      }
    }
  }
}

function sttLockedTarget(P) {
  if (P.ac.noRadar) return null; // 레이더가 없는 기체는 STT 자체가 불가능 -> SEAM 슬레이빙도 불가
  const R = P.radar, ids = R.sttSet && R.sttSet.length ? R.sttSet : (R.mode === 'STT' && R.tgt != null ? [R.tgt] : []);   // 다중 STT면 선택 표적(없으면 첫 STT 표적)으로 슬레이빙
  const id = ids.includes(R.tgt) ? R.tgt : ids[0], tr = id != null ? R.tracks[id] : null;
  return tr && tr.e.alive ? tr.e : null;
}

function stepLink(W, dt) {
  if (!W.link) W.link = {};
  const P = W.player;
  const pAc = P && P.ac;
  const pDl = (typeof getAircraftDatalink === 'function') ? getAircraftDatalink(pAc) : { id: 'LINK16', name: 'Link-16', short: 'L16', color: '#54f0a0' };
  const pCanDl = (typeof playerCanUseDatalink === 'function') ? playerCanUseDatalink(pAc) : true;
  const stats = {
    playerDl: pDl.id,
    playerDlName: pDl.name,
    playerDlShort: pDl.short,
    playerDlColor: pDl.color,
    playerCanDl: pCanDl,
    linked: 0,
    total: 0,
    mismatch: 0,
    noWingDl: 0,
    rxOnlyWing: 0,
  };
  for (const w of W.wingmen || []) {
    if (!w.alive) continue;
    const wAc = w.ac || (w.isUav45 ? pAc : (typeof AIRCRAFT !== 'undefined' ? AIRCRAFT.f15 : null));
    const compat = (typeof getDatalinkCompatStatus === 'function')
      ? getDatalinkCompatStatus(pAc, wAc)
      : { ok: true, reason: 'ok', playerDl: pDl.id, wingDl: 'LINK16', label: 'DL 연동' };
    w.dlCompat = compat;
    stats.total++;
    if (compat.ok && !w.radomeDead) stats.linked++;
    else if (compat.code === 'MISMATCH') stats.mismatch++;
    else if (compat.code === 'NO_WING_DL') stats.noWingDl++;
    else if (compat.code === 'WING_NO_RADAR') stats.rxOnlyWing++;
  }
  W.dlStats = stats;

  if (!pCanDl) {
    W.link = {};
    return;
  }

  W.linkT = (W.linkT || 0) - dt;
  if (W.linkT <= 0) {
    W.linkT += LINK.period;
    const doc = (typeof getNationDoctrine === 'function' && pAc) ? getNationDoctrine(pAc.key) : null;
    const docDlMul = (doc && doc.dlRangeMul) ? doc.dlRangeMul : 1.0;
    const myTeam = W.mpTeam || 'BLUE';
    const awacsTeam = W.mpAwacs && W.mpAwacs[myTeam];
    const awacsBoosted = !!(awacsTeam && awacsTeam.deployed && awacsTeam.alive);
    const awacsMul = awacsBoosted ? 1.35 : 1.0;
    const envMod = (typeof getEnvCombatModifiers === 'function') ? getEnvCombatModifiers(W, P) : null;
    const wxRadarMul = (envMod && envMod.radarMul) ? envMod.radarMul : 1.0;
    const dlRangeMul = docDlMul * awacsMul * wxRadarMul;
    const allTargets = [...(W.bombers || []), ...(W.escorts || [])];

    // 1) 싱글 윙맨 + 멀티플레이 아군 편대기(W.allies) 전체에서 규격 호환 데이터링크만 엄격 공유 (LINK16 / TKS2 / JIDS / OMNI)
    const friendlySensors = [...(W.wingmen || []), ...(W.allies || [])];
    for (const w of friendlySensors) {
      if (!w.alive || w.gs || w.radomeDead || w.silent) continue;
      if (w.dlCompat && !w.dlCompat.ok) continue;
      const wAcKey = (w.ac && w.ac.key) || w.model || w.code || 'f15';
      if (typeof areDatalinksCompatible === 'function' && !areDatalinksCompatible(pAc, wAcKey)) continue;
      const wFwd = w.f || [0, 0, 1];
      for (const e of allTargets) {
        if (!e.alive || isStealthBlocked(w, e)) continue;
        const rel = V.sub(e.pos, w.pos);
        const maxR = (RCS_RANGE[e.kind] || 42000) * dlRangeMul;
        if (V.len(rel) < maxR && V.angle(rel, wFwd) < (LINK.radarDeg + (awacsBoosted ? 15 : 0)) * D2R && hasLOS(w.pos, e.pos)) {
          W.link[e.id] = { e, pos: e.pos.slice(), vel: e.vel.slice(), t: W.t, by: w.code || w.callsign || 'ALLY', precise: awacsBoosted || docDlMul >= 1.15 };
        }
      }
    }
    // 2) 멀티플레이 아군 점령 레이더 사이트 및 전장 투입 AWACS(E-737/A-100/KJ-2000 규격 호환 시에만!) 정밀 DL 공유
    const cq = W.mpMatch && W.mpMatch.conquest;
    if (cq && cq.radarSite && cq.radarSite.owner === myTeam && cq.radarSite.pos) {
      for (const e of allTargets) {
        if (!e.alive) continue;
        if (V.dist(cq.radarSite.pos, e.pos) < 38000 * dlRangeMul && hasLOS([cq.radarSite.pos[0], cq.radarSite.pos[1] + 60, cq.radarSite.pos[2]], e.pos)) {
          W.link[e.id] = { e, pos: e.pos.slice(), vel: e.vel.slice(), t: W.t, by: 'RADAR-SITE', precise: true };
        }
      }
    }
    const awacsKey = (awacsTeam && awacsTeam.awacsType) || 'e737';
    const awacsCompat = (typeof areDatalinksCompatible !== 'function') || areDatalinksCompatible(pAc, awacsKey);
    if (awacsBoosted && awacsCompat && awacsTeam.pos) {
      for (const e of allTargets) {
        if (!e.alive) continue;
        if (V.dist(awacsTeam.pos, e.pos) < 68000 * wxRadarMul) {
          W.link[e.id] = { e, pos: e.pos.slice(), vel: e.vel.slice(), t: W.t, by: awacsKey.toUpperCase() + '-DL', precise: true };
        }
      }
    }
  }
  for (const id in W.link) { const l = W.link[id]; if (!l.e.alive || W.t - l.t > LINK.showT) delete W.link[id]; }
}

// 육안 시인 거리 계산 (기종 크기 · 야간/AB 화염 · 기상 · FLIR/NAVFLIR 탑재 여부 반영)
function getVisualSpotRange(W, e) {
  let baseR = (e && (e.kind === 'bomber' || e.isAwacs || e.isTanker)) ? 6400 : ((e && (e.isUav || e.isM6Uav)) ? 2400 : 3800);
  const env = W && W.env;
  const clockMin = env && typeof env.clockMin === 'number' ? env.clockMin : 14 * 60 + 30;
  const isNight = clockMin < 5 * 60 + 30 || clockMin >= 20 * 60;
  const wx = (env && env.weather) || 'CLEAR';
  const P = W && W.player;
  const hasFlir = !!(P && typeof hasFlirSystem === 'function' && hasFlirSystem(P.ac));
  const isHarrierNa = !!(P && P.ac && P.ac.key === 'harrier_na');
  if (isNight) {
    // FLIR 기체(특히 Harrier NA Night Attack)는 야간 시야 페널티 대신 열영상 시인 거리 대폭 확대!
    baseR *= hasFlir ? (isHarrierNa ? 1.38 : 1.22) : 0.52;
    const spd = e && e.vel ? V.len(e.vel) : 0;
    if ((e && e.ab) || spd > 305) baseR += hasFlir ? 2100 : 1450;
  }
  if (wx === 'STORM' || wx === 'RAIN') baseR *= hasFlir ? 0.82 : 0.48;
  else if (wx === 'CLOUDY' || wx === 'OVERCAST') baseR *= hasFlir ? 0.94 : 0.78;
  return baseR;
}

// 고고도(7,200m 이상 또는 STANDOFF 궤도) AWACS는 일반 적기가 타겟팅·격추 불가(타겟에서 소거), 요격기만 예외적으로 격추 가능!
function isHighAltInterceptorUnit(u) {
  if (!u) return false;
  const k = String((u.ac && u.ac.key) || u.acKey || u.model || u.code || '').toLowerCase();
  if (typeof isInterceptorAc === 'function' && isInterceptorAc(k)) return true;
  return ['mig31', 'mig31k', 'pakdp', 'f14d', 'f15jsi', 'ja37', 'j35j', '31'].includes(k);
}

function isHighAltAwacsProtected(W, target, attacker) {
  if (!W || !W.isMultiplayer || !target) return false;
  const isPlayerAw = !!(target === W.player && (W.mpIsAwacs || target.isAwacsPlayer));
  const isEntAw = !!(target.isAwacs || target.isAwacsPlayer || target.awacsType);
  if (!isPlayerAw && !isEntAw) return false;
  const alt = (target.pos && target.pos[1]) || 0;
  let inStandoff = false;
  if (W.mpAwacs) {
    const tSide = isPlayerAw ? (W.mpTeam || 'BLUE') : (target.team || (W.mpTeam === 'BLUE' ? 'RED' : 'BLUE'));
    const awSt = W.mpAwacs[tSide];
    if (awSt && (!awSt.deployed || awSt.phase === 'STANDOFF')) inStandoff = true;
  }
  if (!inStandoff && alt < 7200) return false;
  // 요격기(MiG-31/PAK DP/F-14D/F-15JSI/JA-37/J-35J 등)는 예외적으로 고고도 AWACS 격추 가능!
  if (isHighAltInterceptorUnit(attacker)) return false;
  return true;
}

// 내 레이더/IRST, 아군 DL, 또는 육안 시인 거리 내에 있는 적기만 화면/HUD에 표시 (미탐지 기체 완전 제거)
function isAirTargetSpotted(W, P, e) {
  if (!e || !e.alive) return false;
  if (!W || !P || !P.alive) return true;
  if (W.isTraining || W.cutscene) return true;
  if (e.side === 0 || e.isFriendly || e.isTanker) return true;
  if (isHighAltAwacsProtected(W, e, P)) return false;
  if (W.mpDfmState && W.mpDfmState.active && W.mpDfmState.tgt === e) return true;
  // 광학 위장 기체: 육안 규칙(8km 초과 완전 은신)이 데이터링크·레이더 트랙보다 우선
  if (e.cloaked && typeof cloakVisibility === 'function' && !cloakVisibility(P.pos, e).eye) return false;
  if (P.irTgt === e) return true;
  // 0) 1~2세대 클래식 제트기(무레이더): 거리와 무관하게 시선(LOS)만 확보되면 표적 식별·마커 표시!
  if (P.ac && P.ac.isClassicJet && isTargetVisibleFromPos(P.pos, e.pos, 4)) return true;
  // 1) 자체 레이더 / IRST 트랙
  const tr = P.radar && P.radar.tracks && P.radar.tracks[e.id];
  if (tr && tr.age < 4.0) return true;
  // 2) 아군 데이터링크(DL)
  if (linkFresh(W, e)) return true;
  // 3) 육안 시인 거리 이내 (기상/야간/지형 차폐 반영)
  const d = V.dist(P.pos, e.pos);
  const visR = getVisualSpotRange(W, e);
  if (d <= visR && isTargetVisibleFromPos(P.pos, e.pos, 4)) return true;
  return false;
}

function linkFresh(W, e) {
  if (!W || !W.player || (typeof playerCanUseDatalink === 'function' && !playerCanUseDatalink(W.player.ac))) return false;
  const l = W.link && W.link[e.id];
  return !!l && e.alive && W.t - l.t <= LINK.holdT;
}

function linkOnly(W) {
  const P = W && W.player;
  if (!P || (typeof playerCanUseDatalink === 'function' && !playerCanUseDatalink(P.ac))) return [];
  const R = P.radar, out = [];
  for (const id in (W.link || {})) { const l = W.link[id], tr = R.tracks[id]; if (l.e.alive && !(tr && tr.age < 2.5)) out.push(l); }
  return out.sort((a, b) => V.dist(a.pos, P.pos) - V.dist(b.pos, P.pos));
}

function loalTarget(P, W) {
  const w1 = WPN[resolveIrWpnKey(P)] || WPN.aim9;
  if (P.ac.noRadar || (w1 && w1.noIir && !w1.loalCapable)) return null;
  let e = sttLockedTarget(P), link = false;
  if (!e && W && P.radar.tgt != null) { const l = W.link && W.link[P.radar.tgt]; if (l && linkFresh(W, l.e)) { e = l.e; link = true; } }   // STT가 없으면 선택한 링크 표적(윙맨이 찾은 적)으로
  if (!e) return null;
  const d = V.dist(e.pos, P.pos);
  const maxRange = (w1 && w1.loalRange) || LOAL.range;
  const seekerRange = (w1 && w1.loalSeekerRange) || LOAL.seekerRange;
  return { e, d, link, maxRange, seekerRange, ok: d <= maxRange && (link || hasLOS(P.pos, e.pos)) };
}

// ===== IR 시커 모드 (P.irMode: MAN 기본 / HOLD 락 유지 / SCAN 전방 탐색) =====
// 상수: data/core.js IR_TRACK_RATE_DEG(70deg/s) · IR_TRACK_RATE_HYST_T(0.15s) · IR_SCAN. AI 기체는 AI_IR_CONE_DEG 로직을 그대로 쓰며 이 함수들을 거치지 않는다.
function irSeekerReleaseLatch(P, resetLock) {
  P.irLatch = null; P.irLatchKey = null; P.irRateT = 0; P.irRateDeg = 0; P.irScanT = 0; P.irScanTgt = null;
  if (resetLock) P.irLockPrev = null; // 래치 해제 시 IIR dwell(irLockT)은 0부터 다시 쌓는다
}

// 시선(LOS) 각속도 (deg/s): omega = |r x vrel| / |r|^2
function irLosRateDeg(P, e) {
  const r = V.sub(e.pos, P.pos), r2 = V.dot(r, r) || 1;
  const vrel = V.sub(e.vel || [0, 0, 0], P.vel || [0, 0, 0]);
  return V.len(V.cross(r, vrel)) / r2 * R2D;
}

// 래치된 표적을 계속 추적할 수 있는지 판정. 가능하면 null, 불가하면 사유 문자열
function irHoldCheck(W, P, e, irKey, wSpec, maxGimbalDeg) {
  if (!e || !e.alive) return 'DEAD';
  if (W.bombers.indexOf(e) < 0 && W.escorts.indexOf(e) < 0) return 'INVALID';
  const rel = V.sub(e.pos, P.pos);
  if (V.angle(rel, P.f) >= maxGimbalDeg * D2R) return 'GIMBAL';
  const dirTo = V.norm(rel);
  if (isPreFlared(W, P, e, dirTo, wSpec)) return 'PREFLARE';
  if (!irLockOK(P, e, dirTo, 180, W, irKey)) return 'LOST'; // 사거리 · LOS · 헬기 IR 면역 · 광학위장 · IEPWS
  return null;
}

// 현재 선택 무장이 IR 시커 모드를 지원하는가 (IR 무장이고 영구 케이지드가 아님). 지원하면 IR 무장 키, 아니면 null
function irSeekerModeAvailable(P) {
  const k = P && activeIrWpnKey(P);
  if (!k) return null;
  const s = WPN[k];
  if (!s || s.cagedOnly) return null;
  return k;
}

// O 키: MAN -> HOLD -> SCAN -> MAN. 반환: 새 모드 문자열, 불가 시 null
function cycleIrSeekerMode(W) {
  const P = W && W.player; if (!P || !P.alive) return null;
  const k = activeIrWpnKey(P);
  if (!k) return null;
  const s = WPN[k];
  if (s && s.cagedOnly) {
    P.irMode = 'MAN'; irSeekerReleaseLatch(P, false);
    msg(W, '영구 케이지드 시커(' + (s.name || k) + ')는 락 유지·전방 탐색 모드를 쓸 수 없습니다', 2.2);
    return null;
  }
  const order = ['MAN', 'HOLD', 'SCAN'];
  const nxt = order[(Math.max(0, order.indexOf(P.irMode)) + 1) % order.length];
  P.irMode = nxt; irSeekerReleaseLatch(P, false); P.irLatchBlockTgt = null; P.irLatchBlockUntil = 0;
  if (nxt === 'HOLD') {
    call(W, 'IR SEEKER: TRACK HOLD', '#5f5');
    msg(W, 'IR 시커: 락 유지(TRACK HOLD) - 한 번 잡은 표적을 짐벌 한계·사거리·시선 각속도 ' + IR_TRACK_RATE_DEG + '°/s 이내에서 계속 추적합니다', 3.0);
  } else if (nxt === 'SCAN') {
    call(W, 'IR SEEKER: FWD SCAN', '#5cf');
    msg(W, 'IR 시커: 전방 탐색(SCAN) - 기준 방향 ±' + IR_SCAN.coneDeg + '° 안의 표적을 스스로 찾아 락온 후 유지합니다', 3.0);
  } else {
    call(W, 'IR SEEKER: MANUAL', '#aaa');
    msg(W, 'IR 시커: 수동(MAN) - ' + IR_CONE_DEG + '° 원 안에서만 락온합니다', 2.5);
  }
  return nxt;
}

// O 키 핸들러: IR 무장 선택 중이면 시커 모드 순환, 그 외에는 I 키와 같은 레이더 센서 토글. 반환 'IR' | 'REFUSED' | 'RADAR' | null
function handleIrModeKey(W) {
  const P = W && W.player; if (!P || !P.alive) return null;
  if (irSeekerModeAvailable(P)) { cycleIrSeekerMode(W); return 'IR'; }
  if (isMovableRadarAc(P.ac)) return toggleRadarSweep(W) ? 'SWEEP' : null;   // 가동 안테나 기체: O = 순회 시작/정지 (레이더 토글은 I)
  const k = activeIrWpnKey(P);
  if (k && WPN[k] && WPN[k].cagedOnly && P.ac && P.ac.noRadar) { cycleIrSeekerMode(W); return 'REFUSED'; }
  toggleRadarSensor(W);
  return 'RADAR';
}

function updateSeeker(W, P) {
  P.loalTgt = null; P.irTgt = null; W.irLock = false; P.agmPt = null; P.agmDist = null; P.seekSlaved = false;
  P.irPreFlared = false; P.irSlaveTgt = null; P.irSlaveLockR = 0; P.irSlaveOutOfGimbal = false;
  if (!P.alive) return;
  const irKey = activeIrWpnKey(P);
  if (irKey) {
    // 1번 단거리 IR(AIM-9X/R-73/R-74/MICA IR) 및 2번 장거리 열추적(R-27ET) 통합 시커 제어
    // SEAM / IRST 슬레이빙: 레이더 STT 표적 (R-27ET는 레이더 TWS / IRST 선택 표적 포함)이 있으면 그쪽으로 시커를 자동 지향한다.
    const wSpec = WPN[irKey] || WPN.aim9;
    const isCagedOnly = !!(wSpec && wSpec.cagedOnly); // AIM-9B / R-3S: 영구 케이지드(SEAM·언케이지·HMD 전부 불가, 기수 정면 고정)
    const hasHmd = !isCagedOnly && (typeof hasHmdAc === 'function' ? hasHmdAc(P.ac) : true);
    const maxGimbalDeg = isCagedOnly ? IR_CONE_DEG : ((wSpec && (wSpec.hmdConeDeg || wSpec.gimbal)) || 80);
    // SEAM (Sidewinder Expanded Acquisition Mode): HMD 미탑재 기체라도 레이더 STT가 있으면 시커 슬레이빙은 여전히 유효! (단, 영구 케이지드 AIM-9B/R-3S 제외)
    let slaved = isCagedOnly ? null : sttLockedTarget(P);
    if (!isCagedOnly && !slaved && wSpec.irFrontRange && P.radar && P.radar.sensor !== 'OFF' && P.radar.tgt != null) {
      const tr = P.radar.tracks[P.radar.tgt];
      if (tr && tr.e && tr.e.alive && tr.age < 3.5) slaved = tr.e;
    }
    if (slaved) {
      P.seekSlaved = true;
      P.irSlaveTgt = slaved;
      const relS = V.sub(slaved.pos, P.pos);
      const offGimbal = wSpec.noLoal && (V.angle(relS, P.f) > maxGimbalDeg * D2R);
      P.irSlaveOutOfGimbal = offGimbal;
      P.irSlaveLockR = irRange(P, slaved, irKey);
      if (!offGimbal) {
        if (isPreFlared(W, P, slaved, null, wSpec)) P.irPreFlared = true;
        if (irLockOK(P, slaved, null, wSpec.noLoal ? maxGimbalDeg : 180, W, irKey)) {
          P.irTgt = slaved;
          W.irLock = true;
        }
      }
    }
    // 슬레이브 락이 없거나 보어사이트 직접 조준 모드일 때: HMD 보유 시 자유시점(P.seekDir), HMD 미보유/케이지드 시 기수 정면(P.f) 고정!
    if (!P.irTgt && (!slaved || wSpec.noLoal)) {
      const dir = hasHmd ? (P.seekDir || P.f) : P.f; let best = null, ba = 9;
      for (const e of [...W.bombers, ...W.escorts]) {
        if (!e.alive) continue;
        const rel = V.sub(e.pos, P.pos), ang = V.angle(rel, dir);
        if (ang < IR_CONE_DEG * D2R && V.angle(rel, P.f) < maxGimbalDeg * D2R && isPreFlared(W, P, e, dir, wSpec)) {
          P.irPreFlared = true;
        }
        if (ang < ba && V.angle(rel, P.f) < maxGimbalDeg * D2R && irLockOK(P, e, dir, null, W, irKey)) { best = e; ba = ang; }
      }
      if (best) { P.irTgt = best; W.irLock = true; }
    }
    // ---- IR 시커 모드 (MAN / HOLD / SCAN) ----
    P.irScanOn = false;
    if (isCagedOnly && P.irMode && P.irMode !== 'MAN') P.irMode = 'MAN';
    const irMode = P.irMode || 'MAN';
    const irBlocked = (e) => !!(e && P.irLatchBlockTgt === e && W.t < (P.irLatchBlockUntil || 0));
    if (irMode === 'MAN') {
      if (P.irLatch || P.irScanTgt) irSeekerReleaseLatch(P, false);
    } else {
      if (P.irLatch && P.irLatchKey !== irKey) irSeekerReleaseLatch(P, true); // 다른 IR 무장으로 전환
      // 래치는 SEAM 슬레이브 · HMD 시점 · 보어사이트보다 우선한다: 레이더 STT 표적이나 HMD 시선이 바뀌어도 O 키로 모드를 바꾸거나 해제 조건이 맞기 전에는 래치 표적을 유지한다
      if (P.irLatch) {
        const le = P.irLatch;
        const bad = irHoldCheck(W, P, le, irKey, wSpec, maxGimbalDeg);
        let rateRel = false;
        if (!bad) {
          const om = irLosRateDeg(P, le);
          P.irRateDeg = om;
          P.irRateT = om > IR_TRACK_RATE_DEG ? P.irRateT + DT : 0;
          rateRel = P.irRateT >= IR_TRACK_RATE_HYST_T;
        }
        if (bad || rateRel) {
          if (bad === 'PREFLARE') P.irPreFlared = true;
          if (rateRel) {
            P.irLatchBlockTgt = le; P.irLatchBlockUntil = W.t + IR_RATE_RELEASE_BLOCK_T; P.irRateRelT = W.t;
            msg(W, 'IR 락 해제: 추적 각속도 초과', 2.0);
          }
          irSeekerReleaseLatch(P, true);
        } else {
          P.irTgt = le; W.irLock = true; // 래치 유지: 1.5° 원 밖이어도 시커가 표적을 따라간다
        }
      }
      // SCAN: 락이 없으면 기준 방향(HMD 자유시점 / 기수) 주변 IR_SCAN.coneDeg 안의 후보를 찾아 획득시간 후 락온
      if (irMode === 'SCAN' && !P.irLatch && !P.irTgt) {
        const scanDir = hasHmd ? (P.seekDir || P.f) : P.f;
        let cand = null, cOff = 1e9, cD = 0;
        for (const e of [...W.bombers, ...W.escorts]) {
          if (!e.alive || irBlocked(e)) continue;
          const rel = V.sub(e.pos, P.pos), off = V.angle(rel, scanDir) * R2D;
          if (off > IR_SCAN.coneDeg || V.angle(rel, P.f) >= maxGimbalDeg * D2R) continue;
          const dirTo = V.norm(rel);
          if (isPreFlared(W, P, e, dirTo, wSpec)) { P.irPreFlared = true; continue; }
          if (!irLockOK(P, e, dirTo, 180, W, irKey)) continue;
          const dd = V.len(rel);
          if (off < cOff - 1e-6 || (Math.abs(off - cOff) <= 1e-6 && dd < cD)) { cand = e; cOff = off; cD = dd; }
        }
        if (cand) {
          if (P.irScanTgt !== cand) { P.irScanTgt = cand; P.irScanT = 0; }
          P.irScanT += DT;
          P.irScanAcq = clamp(cOff / IR_SCAN.sweepDegPerSec, IR_SCAN.minAcqT, IR_SCAN.maxAcqT);
          if (P.irScanT >= P.irScanAcq - 1e-9) { P.irTgt = cand; W.irLock = true; }
        } else { P.irScanTgt = null; P.irScanT = 0; }
      }
      // 락이 생기면(보어사이트 · HMD · SEAM · SCAN) 래치. 각속도 초과로 막 해제한 표적은 잠시 재래치하지 않는다
      if (!P.irLatch && P.irTgt && !irBlocked(P.irTgt)) {
        P.irLatch = P.irTgt; P.irLatchKey = irKey; P.irRateT = 0; P.irScanT = 0; P.irScanTgt = null;
      }
      P.irScanOn = irMode === 'SCAN' && !P.irTgt;
    }
    // 발사 전 락온 유지 시간(dwell): IIR 미사일 전용 (R-27ET/R-73 등 noIir는 누적 생략)
    // 공방전 전용 Hard-DFM 근접 추격 중에는 AIM-9X/IRIS-T 등 IIR 학습시간을 1.85배 가속 (카운터 직후 역락온 보너스 포함)
    const dfmIirMul = (W && W.isMultiplayer && W.mpDfmState && W.mpDfmState.active && P.irTgt && P.irTgt === W.mpDfmState.tgt) ? 1.85 : ((W && W.mpDfmThreat && W.mpDfmThreat.counterSuccessT > 0) ? 1.65 : 1.0);
    P.irLockT = (!wSpec.noIir && P.irTgt && P.irTgt === P.irLockPrev) ? P.irLockT + DT * dfmIirMul : 0;
    P.irLockPrev = P.irTgt;
    if (!P.irTgt && !wSpec.noLoal) P.loalTgt = loalTarget(P, W);
  } else {
    P.irLockT = 0; P.irLockPrev = null; // 시커를 다른 데로 돌리면(무장 변경) 추적이 끊긴 것으로 간주
    P.irScanOn = false; if (P.irLatch || P.irScanTgt) irSeekerReleaseLatch(P, false); // IR 시커 모드 래치도 함께 해제 (모드 값 자체는 유지)
    // AN/AAQ-14 LANTIRN 타게팅 포드 업데이트 (A-10C 등 hasTgp 기체)
    if (P.ac && P.ac.hasTgp) {
      const maxR = (typeof LANTIRN !== 'undefined' ? LANTIRN.range : 28000);
      const gimb = ((typeof LANTIRN !== 'undefined' ? LANTIRN.gimbalDeg : 135) * D2R);
      if (P.tgpTgt) {
        if (!P.tgpTgt.alive) {
          const prevPos = P.tgpPt || P.tgpTgt.pos;
          const next = (W.ground || []).filter((g) => g.alive && !g.friendly && V.dist(g.pos, prevPos) < 4000).sort((a, b) => V.dist(a.pos, prevPos) - V.dist(b.pos, prevPos))[0] || null;
          if (next) {
            P.tgpTgt = next; P.tgpPt = next.pos.slice(); P.tgpMode = 'POINT';
          } else {
            P.tgpTgt = null; P.tgpMode = P.tgpPt ? 'AREA' : 'BORE';
          }
        } else {
          P.tgpPt = P.tgpTgt.pos.slice();
          P.tgpMode = 'POINT';
        }
      }
      if (P.seekDir) {
        const ptLook = agmPoint(P.pos, V.norm(P.seekDir), maxR);
        if (ptLook) {
          let snap = null, bestD = 320;
          for (const g of (W.ground || [])) {
            if (!g.alive || g.friendly) continue;
            const d = Math.hypot(g.pos[0] - ptLook[0], g.pos[2] - ptLook[2]);
            if (d < bestD) { snap = g; bestD = d; }
          }
          if (snap) { P.tgpTgt = snap; P.tgpPt = snap.pos.slice(); P.tgpMode = 'POINT'; }
          else { P.tgpTgt = null; P.tgpPt = ptLook; P.tgpMode = 'AREA'; }
        }
      } else if (!P.tgpPt) {
        const autoG = (W.ground || []).filter((g) => g.alive && !g.friendly && V.dist(g.pos, P.pos) <= maxR && V.angle(V.sub(g.pos, P.pos), P.f) <= 35 * D2R)
          .sort((a, b) => V.angle(V.sub(a.pos, P.pos), P.f) - V.angle(V.sub(b.pos, P.pos), P.f))[0];
        if (autoG) { P.tgpTgt = autoG; P.tgpPt = autoG.pos.slice(); P.tgpMode = 'POINT'; }
      }
      if (P.tgpPt && (V.dist(P.tgpPt, P.pos) > maxR * 1.15 || V.angle(V.sub(P.tgpPt, P.pos), P.f) > gimb)) {
        P.tgpTgt = null; P.tgpPt = null; P.tgpMode = 'BORE';
      }
    }
    if (P.wsel === 6 && isAsrocActiveOnSlot6(P)) {
      if (P.kh29Pt) {
        P.asrocPt = [P.kh29Pt[0], 0, P.kh29Pt[2]];
      } else {
        const pt = agmPoint(P.pos, V.norm(P.seekDir || P.f), ASROC_SPEC.range);
        const fallbackSubPt = W.sub ? (W.sub.detected ? [W.sub.pos[0], 0, W.sub.pos[2]] : (W.sub.searchCenter || [W.sub.pos[0], 0, W.sub.pos[2]])) : null;
        P.asrocPt = pt ? [pt[0], 0, pt[2]] : fallbackSubPt;
      }
      P.asrocDist = P.asrocPt ? V.dist(P.asrocPt, P.pos) : null;
    } else {
      P.asrocPt = null; P.asrocDist = null;
    }
    if (P.wsel === 6 && isAgmActiveOnSlot6(P)) { // AGM-65: LANTIRN 타게팅 포드 락온 표적이 있으면 포드로 자동 슬레이빙, 없으면 프리캠/기수 시선 지형 교차점 사용
      if (P.ac && P.ac.hasTgp && P.tgpPt && !P.seekDir) {
        P.agmPt = P.tgpPt.slice();
        P.agmDist = V.dist(P.agmPt, P.pos);
      } else {
        const pt = agmPoint(P.pos, V.norm(P.seekDir || P.f));
        if (pt) { P.agmPt = pt; P.agmDist = V.dist(pt, P.pos); }
        else { P.agmPt = null; P.agmDist = null; }
      }
    } else {
      P.agmPt = null; P.agmDist = null;
    }
    const armSlotActive = (P.wsel === 6 && isKh31pActiveOnSlot6(P)) || (P.wsel === 0 && P.hasKh31p && !getSlotWeaponEntries(P, 0).length);
    if (armSlotActive) {
      P.armTgt = findArmEmitter(W, P);
    } else {
      P.armTgt = null;
    }
    if (P.wsel === 5 && isSlotWeaponActive(P, 5, 'SDB')) {
      P.sdbSol = getSdbSolution(W, P);
    } else {
      P.sdbSol = null;
    }
    if (P.wsel === 6 && isAdmmActiveOnSlot6(P)) {
      P.admmLocks = calcAdmmSmartLocks(W, P);
    } else {
      P.admmLocks = [];
    }
  }
}

function stepRwr(W, P, dt) {
  const rwrSpec = (typeof getAircraftRwrSpec === 'function') ? getAircraftRwrSpec(P.ac) : { type: 'DIGITAL' };
  if (rwrSpec && (rwrSpec.type === 'NONE' || rwrSpec.noRwr)) {
    W.rwr = [];
    return;
  }
  W.rwrT -= dt; if (W.rwrT > 0) return; W.rwrT += 0.4;
  const out = [];
  // 롤/피치에 영향받지 않도록 기수 방향(수평 투영)을 기준으로 방위 계산
  const hf = V.norm([P.f[0], 0, P.f[2]]), hr = [hf[2], 0, -hf[0]];
  const isWestAnalog = rwrSpec && rwrSpec.type === 'WEST_ANALOG';
  const coarseRad = isWestAnalog ? ((rwrSpec.coarseAzDeg || 15) * D2R) : 0;
  const effRwrDeg = (typeof isL150Upgraded === 'function' && isL150Upgraded(P.ac)) ? (P.ac.rwrDeg * 0.65) : P.ac.rwrDeg;
  const brgOf = (pos) => {
    const rel = V.sub(pos, P.pos);
    let ang = Math.atan2(V.dot(rel, hr), V.dot(rel, hf)) + rsym(effRwrDeg * D2R) * DIFF.rwrErr;
    if (coarseRad > 0) ang = Math.round(ang / coarseRad) * coarseRad;
    return ang;
  };
  const pwrOf = (d, mode, maxR) => {
    const base = clamp(1 - d / (maxR || 55000), 0.06, 1);
    if (mode === 'MSL') return clamp(0.45 + clamp(1 - d / 28000, 0, 1) * 0.55, 0.45, 1);
    if (mode === 'STT') return clamp(base * 0.82 + 0.24, 0.28, 1);
    return clamp(base * 0.78, 0.06, 0.82);
  };
  for (const e of W.escorts) if (e.alive && e.rad && e.rad.state !== 'NONE' && !(e._psvSilentT > 0)) {
    if (e.cloaked && typeof cloakVisibility === 'function' && !cloakVisibility(P.pos, e).radar) continue;   // 광학 위장 원격 기체: 레이더 규칙 밖이면 RWR 접촉도 숨김
    const d = V.dist(e.pos, P.pos);
    const dy = e.pos[1] - P.pos[1];
    const isAw = !!(e.isAwacs || e.code === 'AWACS' || /AWACS/i.test(e.callsign || ''));
    const cat = isAw ? 'C' : 'П';
    const rCode = isWestAnalog ? 'A' : (d > RWR_ID_RANGE ? '?' : e.code);
    out.push({ brg: brgOf(e.pos), code: rCode, mode: e.rad.state, d, dy, cat, pwr: pwrOf(d, e.rad.state, 56000) });
  }
  for (const m of W.missiles) if (m.alive && m.tgt === P && m.radiating) {
    const d = V.dist(m.pos, P.pos);
    out.push({ brg: brgOf(m.pos), missile: true, d, dy: m.pos[1] - P.pos[1], cat: 'П', pwr: pwrOf(d, 'MSL', 28000) });
  }
  // MAWS(현대기 전용, 구형 서방/동구 아날로그 RWR 미지원): IR 미사일 접근 시 RWR에 `IR` 마커 표시
  if (P.ac.maws && !isWestAnalog) for (const m of W.missiles) if (m.alive && !m.hpmAttached && m.tgt === P && !m.radiating && V.dist(m.pos, P.pos) < P.ac.maws.range) {
    const d = V.dist(m.pos, P.pos);
    out.push({ brg: brgOf(m.pos), missile: true, irMissile: m.w && m.w.seek === 'IR', d, dy: m.pos[1] - P.pos[1], cat: 'П', pwr: pwrOf(d, 'MSL', 14000), maws: true });
  }
  // 지상 SAM / 함정 레이더: 탐색(RWS 심볼) / 록온(STT, 점멸) / 발사된 미사일(M). 심볼 코드 'S' + SPO-15 키릴 분류(З/X/H/F)
  for (const g of W.ground) if (g.alive && !g.friendly && (g.kind === 'sam' || g.kind === 'ship') && ((g.state && g.state !== 'IDLE') || (g.essmState && g.essmState !== 'IDLE'))) {
    const d = V.dist(g.pos, P.pos);
    const dy = g.pos[1] - P.pos[1];
    const essmLock = (g.essmState === 'LOCK' && g.essmTgt === P);
    const isStt = ((g.state === 'LOCK' && (g.kind !== 'ship' || g.samTgt === P)) || essmLock);
    const mode = isStt ? 'STT' : 'RWS';
    let cat = 'X';
    if (g.isEw || g.kind === 'radar') cat = 'F';
    else if (g.kind === 'ship') cat = essmLock ? 'X' : 'З';
    else if (g.shortRange || (g.range && g.range < 14000)) cat = 'H';
    else if (g.range && g.range >= 32000) cat = 'З';
    out.push({ brg: brgOf(g.pos), code: 'S', mode, d, dy, cat, pwr: pwrOf(d, mode, 52000) });
  }
  for (const s of W.sams) if (s.alive && s.radiating) {
    const d = V.dist(s.pos, P.pos);
    const cat = (s.site && s.site.kind === 'ship' && !s.isEssm) ? 'З' : 'X';
    out.push({ brg: brgOf(s.pos), missile: true, d, dy: s.pos[1] - P.pos[1], cat, pwr: pwrOf(d, 'MSL', 28000) });
  }
  for (const m of W.altMissiles) if (m.alive && !m.lost) {
    const d = V.dist(m.pos, P.pos);
    out.push({ brg: brgOf(m.pos), missile: true, d, dy: m.pos[1] - P.pos[1], cat: 'З', pwr: pwrOf(d, 'MSL', 30000) });
  }
  W.rwr = out;
}

