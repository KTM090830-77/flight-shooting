// sim/heli_physics.js — 전용 회전익(헬리콥터) 비행 물리 엔진
// 고정익 양력/실속/VIFF/STOVL 로직과 완전히 분리되어 ac.isHeli === true 기체에만 실행된다.

function initHeliState(p, air) {
  if (!p || !p.ac || !p.ac.isHeli) return;
  const f = p.f || [0, 0, 1];
  p.heliYaw = Math.atan2(f[0], f[2]);
  p.heliPitch = 0;
  p.heliRoll = 0;
  p.heliCollective = air ? 0.50 : 0.12;
  p.heliAutoHover = true;
  p.heliRotorRpm = air ? 1.0 : 0.65;
  p.heliIge = false;
  p.heliEtl = false;
  p.heliVrs = false;
  p.heliAutorot = false;
  p.heliClutterMasked = false;
  p.heliHoverVel = { fwd: 0, side: 0, vert: 0 };
  p.heliRepairActive = false;
  p.heliTacCd = 0;
  p.heliPrevThr = p.heliCollective;
  p.thr = p.heliCollective;
  p._syncThr = p.heliCollective;
  p.ab = false;
  p.fcs = true;
  p.gear = true;
  p.visGear = 1;
  p.heliGunAz = 0;
  p.heliGunEl = 0;
  p.heliGunDir = (p.f || [0, 0, 1]).slice();
  p.heliGunMode = 'FIXED';
  p.heliGunClamped = false;
  p.heliGunTrackTgt = null;
  p.heliGunSource = 'FIXED';
  p.heliEvadeCd = 0;
  p.heliEvadeT = 0;
  p.heliEvadeDur = 1.1;
  p.heliEvadeDir = 1;
}

function triggerHeliEmergencyEvade(W, p) {
  if (!W || !p || !p.alive || !p.ac || !p.ac.isHeli) return { ok: false, reason: 'NOT_HELI' };
  if (p.onGround) {
    if (typeof call === 'function') call(W, '⚠ 지상에서는 비상 회피 기동 불가!', '#ffcf5c');
    return { ok: false, reason: 'ON_GROUND' };
  }
  if ((p.heliEvadeCd || 0) > 0.01) {
    if (typeof call === 'function') call(W, `비상 회피 쿨다운 (${p.heliEvadeCd.toFixed(1)}초)`, '#ffcf5c');
    return { ok: false, reason: 'COOLDOWN', cdLeft: p.heliEvadeCd };
  }
  // 반경 2km(2000m) 내 날아오는 적 미사일 중 가장 가까운 1발의 유도를 즉시 중단!
  let nearest = null;
  let bestDist = 2000;
  const checkList = (arr) => {
    if (!Array.isArray(arr)) return;
    for (const m of arr) {
      if (!m || !m.alive || m.lost) continue;
      if (m.tgt !== p && m.orig !== p) continue;
      if (m.owner === p) continue;
      const d = V.dist(m.pos, p.pos);
      if (d <= bestDist) {
        bestDist = d;
        nearest = m;
      }
    }
  };
  checkList(W.missiles);
  checkList(W.altMissiles);

  p.heliEvadeCd = 10.0;
  p.heliEvadeDur = 1.1;
  p.heliEvadeT = 1.1;
  p.heliEvadeDir = (p.heliRoll || 0) >= 0 ? 1 : -1;

  let brokeMissile = false;
  if (nearest) {
    nearest.lost = true;
    nearest.tgt = null;
    nearest.radiating = false;
    nearest.evadedByHeli = true;
    brokeMissile = true;
    if (W.stats) W.stats.evaded = (W.stats.evaded || 0) + 1;
    if (typeof call === 'function') call(W, `🌀 비상 회피! (${Math.round(bestDist)}m 미사일 유도 즉시 차단!)`, '#54f0a0');
    if (typeof msg === 'function') msg(W, `비상 배럴롤 회피 발동 — ${Math.round(bestDist)}m 접근 미사일 유도를 즉시 차단했습니다! (쿨다운 10초)`, 2.8);
  } else {
    if (typeof call === 'function') call(W, '🌀 비상 배럴롤 회피 기동! (2km 내 미사일 없음 · CD 10초)', '#55d8ff');
  }
  if (typeof beep === 'function') beep(brokeMissile ? 1040 : 720, 0.11, 0.05);
  return { ok: true, brokeMissile, distM: nearest ? bestDist : null, missile: nearest };
}

function solveHeliGunLeadDir(p, tgtPos, tgtVel) {
  const muzzle = (typeof GUN_MUZZLE !== 'undefined' && GUN_MUZZLE) ? GUN_MUZZLE : 1030;
  const g0 = (typeof G !== 'undefined' && G) ? G : 9.81;
  const rel = V.sub(tgtPos, p.pos);
  const rv = V.sub(tgtVel || [0, 0, 0], p.vel || [0, 0, 0]);
  const d = V.len(rel);
  if (d < 1) return p.f.slice();
  let t = d / muzzle;
  let aim = rel;
  for (let i = 0; i < 4; i++) {
    aim = [rel[0] + rv[0] * t, rel[1] + rv[1] * t + 0.5 * g0 * t * t, rel[2] + rv[2] * t];
    t = V.len(aim) / muzzle;
  }
  return V.norm(aim);
}

function stepHeliGunTurret(W, p, dt) {
  if (!p || !p.ac || !p.ac.isHeli) return;
  const mount = (typeof getHeliGunMount === 'function') ? getHeliGunMount(p.ac) : null;
  if (!mount || mount.mode === 'FIXED') {
    p.heliGunAz = 0;
    p.heliGunEl = 0;
    p.heliGunDir = (p.f || [0, 0, 1]).slice();
    p.heliGunMode = 'FIXED';
    p.heliGunClamped = false;
    p.heliGunTrackTgt = null;
    p.heliGunSource = 'FIXED';
    return;
  }

  const azMin = (mount.azMinDeg || 0) * D2R;
  const azMax = (mount.azMaxDeg || 0) * D2R;
  const elMin = (mount.elMinDeg || 0) * D2R;
  const elMax = (mount.elMaxDeg || 0) * D2R;
  const maxRange = mount.autoTrackRangeM || 3000;

  const toLocalAzEl = (dir) => {
    const lr = V.dot(dir, p.r);
    const lu = V.dot(dir, p.u);
    const lf = V.dot(dir, p.f);
    return {
      az: Math.atan2(lr, lf),
      el: Math.asin(clamp(lu, -1, 1)),
    };
  };

  const inGimbal = (az, el, padRad) => (
    az >= azMin - (padRad || 0) && az <= azMax + (padRad || 0) &&
    el >= elMin - (padRad || 0) && el <= elMax + (padRad || 0)
  );

  // 적 공중/지상 표적 후보 수집 (자동 리드/HMD 근접 스냅용)
  const collectCandidates = () => {
    const out = [];
    if (!W) return out;
    const addAir = (arr) => {
      if (!Array.isArray(arr)) return;
      for (const e of arr) {
        if (!e || !e.alive || !e.pos || e.friendly || e.side === 0) continue;
        const d = V.dist(p.pos, e.pos);
        if (d < 40 || d > maxRange) continue;
        out.push({ e, pos: e.pos, vel: e.vel || [0, 0, 0], d, isAir: true });
      }
    };
    addAir(W.bombers);
    addAir(W.escorts);
    if (Array.isArray(W.enemies)) addAir(W.enemies);
    if (Array.isArray(W.ground)) {
      for (const g of W.ground) {
        if (!g || !g.alive || !g.pos || g.friendly || g.side === 0) continue;
        const d = V.dist(p.pos, g.pos);
        if (d < 40 || d > maxRange) continue;
        out.push({ e: g, pos: g.pos, vel: g.vel || [0, 0, 0], d, isAir: false });
      }
    }
    return out;
  };

  let rawAz = 0;
  let rawEl = 0;
  let src = 'BORE';
  let trackTgt = null;
  let wantClampedCheck = false;

  // 1순위: 조종사 시선(Alt+마우스 자유시점 = p.seekDir)
  // - HMD_TURRET(AH-64E/Z-10ME): IHADSS/HMS 헬멧 시선 완전 연동 (시선 6° 이내 표적은 탄도 리드 미세 보정)
  // - LIMITED_MOUNT(Ka-52): 우현 반고정 한계(-2.5°~+9° / -37°~+3.5°) 안에서만 추종, 한계 밖은 기계적 클램프
  if (p.seekDir && V.len(p.seekDir) > 0.1) {
    let lookDir = V.norm(p.seekDir);
    wantClampedCheck = true;
    src = mount.canHmdSlave ? 'HMD' : 'LIMITED';
    if (mount.canHmdSlave && p.wsel === 4) {
      const cands = collectCandidates();
      let best = null, bestAng = 6.5 * D2R;
      for (const c of cands) {
        const dirTo = V.norm(V.sub(c.pos, p.pos));
        const ang = V.angle(lookDir, dirTo);
        if (ang < bestAng) {
          const lead = solveHeliGunLeadDir(p, c.pos, c.vel);
          const le = toLocalAzEl(lead);
          if (inGimbal(le.az, le.el, 0.02)) {
            bestAng = ang;
            best = { c, lead };
          }
        }
      }
      if (best) {
        lookDir = best.lead;
        trackTgt = best.c.e;
      }
    }
    const loc = toLocalAzEl(lookDir);
    rawAz = loc.az;
    rawEl = loc.el;
  } else if (p.wsel === 4) {
    // 2순위: 기총(4번 슬롯) 선택 중 TADS/YH-96/GOES-451 광학 자동 추적 (짐벌 한계 내 표적)
    const cands = collectCandidates();
    let best = null;
    let bestScore = 1e9;
    const lockedId = (p.radar && p.radar.tgt != null && p.radar.tracks && p.radar.tracks[p.radar.tgt])
      ? p.radar.tracks[p.radar.tgt].e.id
      : null;
    for (const c of cands) {
      const lead = solveHeliGunLeadDir(p, c.pos, c.vel);
      const loc = toLocalAzEl(lead);
      if (!inGimbal(loc.az, loc.el, 0)) continue;
      if (typeof hasLOS === 'function' && !hasLOS(p.pos, c.pos)) continue;
      const boreAng = V.angle(p.f, lead);
      const maxAutoCone = (mount.autoConeDeg != null ? mount.autoConeDeg : mount.canHmdSlave ? 42 : 38) * D2R;
      if (boreAng > maxAutoCone) continue;
      let score = boreAng * 3200 + c.d * 0.45;
      if (lockedId != null && c.e.id === lockedId) score *= 0.25;
      if (score < bestScore) {
        bestScore = score;
        best = { c, loc };
      }
    }
    if (best) {
      rawAz = best.loc.az;
      rawEl = best.loc.el;
      trackTgt = best.c.e;
      src = 'AUTO';
    }
  }

  const clampedAz = clamp(rawAz, azMin, azMax);
  const clampedEl = clamp(rawEl, elMin, elMax);
  const isClamped = wantClampedCheck && (
    Math.abs(rawAz - clampedAz) > 0.006 || Math.abs(rawEl - clampedEl) > 0.006
  );

  const avSev = (p.subsys && p.subsys.avionics) ? (p.subsys.avionics.dead ? 0.65 : p.subsys.avionics.sev * 0.45) : 0;
  const maxStep = (mount.slewDegS || 90) * (1 - avSev) * D2R * dt;
  const curAz = Number.isFinite(p.heliGunAz) ? p.heliGunAz : 0;
  const curEl = Number.isFinite(p.heliGunEl) ? p.heliGunEl : 0;
  p.heliGunAz = clamp(curAz + clamp(clampedAz - curAz, -maxStep, maxStep), azMin, azMax);
  p.heliGunEl = clamp(curEl + clamp(clampedEl - curEl, -maxStep, maxStep), elMin, elMax);

  const ca = Math.cos(p.heliGunAz), sa = Math.sin(p.heliGunAz);
  const ce = Math.cos(p.heliGunEl), se = Math.sin(p.heliGunEl);
  const lx = sa * ce, ly = se, lz = ca * ce;
  const gDir = V.norm([
    p.r[0] * lx + p.u[0] * ly + p.f[0] * lz,
    p.r[1] * lx + p.u[1] * ly + p.f[1] * lz,
    p.r[2] * lx + p.u[2] * ly + p.f[2] * lz,
  ]);
  p.heliGunDir = (Number.isFinite(gDir[0]) && Number.isFinite(gDir[1]) && Number.isFinite(gDir[2])) ? gDir : p.f.slice();
  p.heliGunMode = mount.mode;
  p.heliGunClamped = isClamped;
  p.heliGunTrackTgt = trackTgt;
  p.heliGunSource = src;
}

function toggleHeliAutoHover(W) {
  const p = W && W.player;
  if (!p || !p.ac || !p.ac.isHeli) return false;
  p.heliAutoHover = !p.heliAutoHover;
  p.fcs = p.heliAutoHover;
  if (typeof call === 'function') {
    call(W, p.heliAutoHover ? 'AUTO-HOVER / SAS ON' : 'MANUAL CYCLIC (AGILE)', p.heliAutoHover ? '#7dff8a' : '#ffcf5c');
  }
  if (typeof msg === 'function') {
    msg(W, p.heliAutoHover
      ? '자동 호버링(AUTO-HOVER/SAS) 켜짐 — 수평 복원 및 호버 안정화 활성화'
      : '수동 사이클릭 모드(AGILE) — 고기동 틸트 허용, 토크·드리프트 수동 보정', 2.4);
  }
  return true;
}

function buildHeliBasis(p, yaw, pitch, roll) {
  const sy = Math.sin(yaw), cy = Math.cos(yaw);
  const sp = Math.sin(pitch), cp = Math.cos(pitch);
  const sr = Math.sin(roll), cr = Math.cos(roll);
  const hf = [sy, 0, cy];
  const hr = [cy, 0, -sy];
  const f = [hf[0] * cp, sp, hf[2] * cp];
  const u0 = [-hf[0] * sp, cp, -hf[2] * sp];
  const r = [hr[0] * cr - u0[0] * sr, hr[1] * cr - u0[1] * sr, hr[2] * cr - u0[2] * sr];
  const u = [u0[0] * cr + hr[0] * sr, u0[1] * cr + hr[1] * sr, u0[2] * cr + hr[2] * sr];
  p.f = f;
  p.r = r;
  p.u = u;
  sanitizeBasis(p);
}

function getHeliDeckHeight(W, p) {
  let deckH = terrainH(p.pos[0], p.pos[2]);
  if (W && (W.mission === 4 || W.mission === 5.5 || W.mission === 8)) {
    const cPos = (W.mission === 4 || W.mission === 8)
      ? (W.carrier && W.carrier.alive ? W.carrier.pos : null)
      : (typeof MISSION45 !== 'undefined' ? MISSION45.carrierPos : null);
    if (cPos && Math.abs(p.pos[0] - cPos[0]) < 140 && Math.abs(p.pos[2] - cPos[2]) < 520) {
      deckH = Math.max(deckH, 16);
    }
    if ((W.mission === 4 || W.mission === 8) && typeof MISSION7 !== 'undefined' && MISSION7.airbasePos) {
      const abPos = MISSION7.airbasePos;
      if (Math.abs(p.pos[0] - abPos[0]) < MISSION7.airbaseHalfX + 220 && Math.abs(p.pos[2] - abPos[2]) < MISSION7.airbaseHalfZ + 300) {
        deckH = Math.max(deckH, 4);
      }
    }
  }
  return deckH;
}

// ── 엔진 상실(OEI) 출력 정격
//  단계 배율 · 시간 제한은 T700-GE-701C 값 (연속 1,662 / 중간 1,800 / 최대 1,890 / 비상 1,940 shp, 2.5분 · 10분 · 30분).
//  다른 엔진은 같은 배율을 적용한 게임 설정값. 시간은 그 단계의 출력을 실제로 끌어 쓸 때만 줄어든다
const HELI_OEI_STAGES = [
  { key: 'CONT', label: '연속', mul: 1.0, limit: Infinity },
  { key: 'INT', label: '중간', mul: 1800 / 1662, limit: 1800 },
  { key: 'MAX', label: '최대', mul: 1890 / 1662, limit: 600 },
  { key: 'OEI', label: '비상', mul: 1940 / 1662, limit: 150 },
];
// 엔진 1기의 연속 정격 (shp). uh60m · ah64e는 T700 제원, ch53k는 T408 최대 7,500shp를 '최대' 단계로 환산, 나머지는 게임 설정값
const HELI_ENGINE_SHP = { uh60m: 1662, ah64e: 1662, ka52: 2000, mi8amtsh: 1700, z10me: 1400, z20: 2000, ch53k: Math.round(7500 * 1662 / 1890) };
const HELI_FIGURE_OF_MERIT = 0.65;   // 테일로터 · 보기류 손실까지 포함한 제자리 비행 효율
function heliEngineSlots(p) {
  return typeof getEngineSlotKeys === 'function' ? getEngineSlotKeys(p) : ['L', 'R'];
}
function heliEngineOut(p, sys, slot) {
  const pt = sys && sys[engSlotToPartKey(slot)];
  return !!((pt && pt.dead) || (p.engFuelCut && p.engFuelCut[slot]) || (p.engExtinguished && p.engExtinguished[slot]) || (p.engExploded && p.engExploded[slot]));
}
// 제자리 비행에 필요한 출력 (운동량 이론, shp). 무겁고 공기가 옅을수록 커진다
function heliHoverShp(ac, massKg, rho) {
  const r = (ac.rotorSpec && ac.rotorSpec.rotorRadiusM) || 8;
  const thrust = massKg * G0;
  return Math.pow(thrust, 1.5) / Math.sqrt(2 * rho * Math.PI * r * r) / HELI_FIGURE_OF_MERIT / 745.7;
}
// 지금 낼 수 있는 양력(중량 배수)을 구하고, 끌어 쓴 정격의 시간을 줄인다. 양력 ∝ 출력^(2/3)
function stepHeliOei(W, p, dt, alive, liftWanted, massKg, rho) {
  const used = p.heliStageUsed || (p.heliStageUsed = {});
  const shp = (HELI_ENGINE_SHP[p.ac.key] || 1662) * alive * clamp(rho / 1.225, 0.5, 1.05);
  const hover = heliHoverShp(p.ac, massKg, rho);
  const usable = HELI_OEI_STAGES.filter((st) => st.limit === Infinity || (used[st.key] || 0) < st.limit);
  const need = hover * Math.pow(Math.max(0.05, liftWanted), 1.5);
  const stage = usable.find((st) => shp * st.mul >= need) || usable[usable.length - 1];
  if (stage.limit !== Infinity && !p.onGround) {
    used[stage.key] = (used[stage.key] || 0) + dt;
    if (used[stage.key] >= stage.limit) call(W, `${stage.label} 정격 소진`, '#ff4a4a');
  }
  p.heliStage = stage.key;
  p.heliLiftCap = Math.pow((shp * usable[usable.length - 1].mul) / hover, 2 / 3);
  return p.heliLiftCap;
}
// 조종 보조(SAS)가 켜져 있을 때의 게임 설정값
const HELI_SAS_SPEC = {
  climbMs: 8,            // Space: 목표 상승률
  sinkMs: 5,             // Ctrl: 목표 강하률 (저속에서는 와류링 진입 속도보다 느리게)
  sinkFastMs: 8,         // 전진 중 Ctrl
  flareAgl: 30, flareSinkMs: 3,     // 지면 가까이에서는 Ctrl 을 눌러도 천천히 내려간다
  touchAgl: 10, touchSinkMs: 1.6,
  landTiltDeg: 16, landAgl: 14,     // 착륙 자세 제한
  trackRate: 3.5, manualTrackRate: 1.4,   // 진행 방향이 기수를 따라오는 빠르기 (1/s)
};
function stepHelicopterPlayer(W, p, inp, dt) {
  if (!p || !p.ac || !p.ac.isHeli) return;
  if (!Number.isFinite(dt) || dt <= 0) return;
  const ac = p.ac;
  const rs = ac.rotorSpec || {
    coaxial: false,
    maxSpeedMs: 78,
    maxClimbMs: 12,
    maxPitchDeg: 42,
    maxRollDeg: 54,
    yawRateDeg: 65,
    etlSpeedMs: 12,
    vrsSinkMs: -5.5,
  };

  if (typeof p.heliYaw !== 'number' || !Number.isFinite(p.heliYaw)) {
    initHeliState(p, !p.onGround);
  }

  // 멀티플레이 재스폰 직후 방향 동기화 감지 (외부에서 p.f를 덮어쓴 경우)
  if (p._heliSyncBasis) {
    p.heliYaw = Math.atan2(p.f[0], p.f[2]);
    p.heliPitch = 0;
    p.heliRoll = 0;
    p._heliSyncBasis = false;
  }

  const sys = (typeof initSubsystems === 'function') ? initSubsystems(p) : null;
  if (sys) {
    if (sys.computer && sys.computer.dead && p.heliAutoHover) {
      p.heliAutoHover = false;
      p.fcs = false;
      if (typeof call === 'function') call(W, 'SAS OFFLINE — FCS DAMAGED', '#ff4a4a');
    }
    if (!p.onGround && sys.fuselage && sys.fuselage.sev > 0 && p.fuel > 0) {
      p.fuel = Math.max(0, p.fuel - (2.2 + 10.0 * sys.fuselage.sev) * dt);
    }
    if (!p.onGround && ((sys.cockpit && sys.cockpit.sev > 0) || (sys.computer && sys.computer.sev > 0))) {
      const jit = ((sys.computer ? sys.computer.sev : 0) * 0.12) + ((sys.cockpit ? sys.cockpit.sev : 0) * 0.06);
      const atten = 1 - (sys.cockpit ? sys.cockpit.sev : 0) * 0.18;
      inp = Object.assign({}, inp, {
        pitch: clamp((inp.pitch || 0) * atten + Math.sin(p.t * 15.1) * jit, -1, 1),
        roll: clamp((inp.roll || 0) * atten + Math.cos(p.t * 12.7) * jit, -1, 1),
        yaw: clamp((inp.yaw || 0) * atten + Math.sin(p.t * 9.3) * jit * 0.5, -1, 1),
      });
    }
  }

  if (p.jamT > 0) p.jamT = Math.max(0, p.jamT - dt);
  if (p.heliTacCd > 0) p.heliTacCd = Math.max(0, p.heliTacCd - dt);
  if (p.heliEvadeCd > 0) p.heliEvadeCd = Math.max(0, p.heliEvadeCd - dt);
  if (p.heliEvadeT > 0) p.heliEvadeT = Math.max(0, p.heliEvadeT - dt);
  p.ab = false;
  p.brake = !!(inp && inp.brake);
  p.tvcOn = false;
  p.aoa = 0;

  // 1) 콜렉티브(Collective) 입력 처리
  const collUp = !!(inp && inp.collUp);
  const collDn = !!(inp && inp.collDn);
  if (collUp || collDn) {
    const rate = 0.55;
    p.heliCollective = clamp(p.heliCollective + ((collUp ? 1 : 0) - (collDn ? 1 : 0)) * rate * dt, 0, 1);
    p._syncThr = p.heliCollective;
  } else if (inp && typeof inp.thr === 'number' && Number.isFinite(inp.thr)) {
    // 자동 테스트 또는 직접 thr 제어 입력 연동
    if (Math.abs(inp.thr - (p.heliPrevThr != null ? p.heliPrevThr : p.heliCollective)) > 1e-4) {
      p.heliCollective = clamp(inp.thr, 0, 1);
    }
  }
  p.heliPrevThr = p.heliCollective;
  p.thr = p.heliCollective;

  // 2) 엔진 가용 출력 및 메인 로터 손상 / 오토로테이션 계산
  let engPower = 1.0;
  let mainRotorLiftMul = 1.0;
  let mainRotorVib = 0;
  let heliAlive = 2, heliSlotN = 2;
  if (sys) {
    const slots = heliEngineSlots(p);
    const out = slots.filter((k) => heliEngineOut(p, sys, k)).length;
    heliSlotN = slots.length;
    heliAlive = slots.length - out;
    const sevSum = slots.reduce((t, k) => t + ((sys[engSlotToPartKey(k)] || {}).sev || 0), 0) * (2 / slots.length);
    const rotorLost = !!(sys.mainRotor && sys.mainRotor.dead);
    engPower = out === 0 ? clamp(1 - sevSum * 0.14, 0.45, 1.0) : (heliAlive / slots.length) * (slots.length === 2 ? 1.16 : 1.0);
    if (out > (p.heliEnginesOut || 0) && !p.onGround) {
      if (!heliAlive) {
        call(W, rotorLost ? 'ALL ENGINES FAILED' : 'ALL ENGINES FAILED — AUTOROTATION', '#ff3333');
        msg(W, rotorLost ? '엔진과 로터를 모두 잃었습니다.' : '전 엔진 정지: 콜렉티브를 내려 로터 회전을 살리고, 접지 직전에 올려 강하를 줄이십시오.', 5);
      } else {
        call(W, `ENGINE OUT — ${heliAlive}/${slots.length}`, '#ff9848');
        msg(W, `엔진 ${out}기 상실: 남은 엔진의 비상 정격(2분 30초) · 최대(10분) · 중간(30분) 정격을 끌어 쓸 수 있습니다. 콜렉티브를 낮추면 시간이 줄지 않습니다.`, 5);
      }
    }
    p.heliEnginesOut = out;
    // 지상에서 모든 엔진이 정상이면 (정비 완료) 정격 시간을 되돌린다
    if (out === 0 && p.onGround) p.heliStageUsed = {};
    if (out === 0) { p.heliStage = null; p.heliLiftCap = null; }
    if (sys.mainRotor) {
      if (sys.mainRotor.dead) {
        engPower = 0;
        mainRotorLiftMul = 0.42;
        mainRotorVib = 0.085;
      } else if (sys.mainRotor.sev > 0) {
        mainRotorLiftMul = clamp(1 - sys.mainRotor.sev * 0.36, 0.58, 1.0);
        mainRotorVib = sys.mainRotor.sev * 0.048;
      }
    }
    if (sys.avionics && sys.avionics.dead && p.heliAutoHover) {
      p.heliAutoHover = false;
      p.fcs = false;
    }
  }
  if (p.fuel <= 0) engPower = 0;

  const deckH = getHeliDeckHeight(W, p);
  const gy = deckH + (ac.gearH || 2.8);
  const agl = Math.max(0, p.pos[1] - deckH);
  const horizSpd = Math.hypot(p.vel[0], p.vel[2]);

  if (engPower <= 0.01) {
    p.heliAutorot = !p.onGround && !(sys && sys.mainRotor && sys.mainRotor.dead);   // 로터가 없으면 자동회전 불가
    if (!p.onGround) {
      // 오토로테이션: 하강 중 콜렉티브를 낮추면 상승 기류가 로터 RPM을 유지/회복
      const windDrive = (p.vel[1] < -2.0 && p.heliCollective < 0.42)
        ? clamp((-p.vel[1] - 2.0) * 0.06 * (1 - p.heliCollective * 1.4), 0, 0.35)
        : 0;
      const collDrain = 0.08 + p.heliCollective * 0.38;
      p.heliRotorRpm = clamp(p.heliRotorRpm + (windDrive - collDrain) * dt, 0.15, 1.02);
    } else {
      p.heliRotorRpm = Math.max(0, p.heliRotorRpm - 0.22 * dt);
    }
  } else {
    p.heliAutorot = false;
    const targetRpm = p.onGround ? clamp(0.62 + p.heliCollective * 0.38, 0.62, 1.0) : clamp(0.92 + engPower * 0.08, 0.78, 1.0);
    p.heliRotorRpm += (targetRpm - p.heliRotorRpm) * Math.min(1, 2.2 * dt);
  }

  // 3) 사이클릭(Cyclic) 피치·롤 및 안티토크 요(Yaw) 자세 제어
  const inPitch = clamp((inp && inp.pitch) || 0, -1, 1); // W=-1(전진/기수하강), S=+1(후진/기수상승)
  const inRoll = clamp((inp && inp.roll) || 0, -1, 1);   // A=-1(좌경사), D=+1(우경사)
  const inYaw = clamp((inp && inp.yaw) || 0, -1, 1);     // Q=-1(좌선회), E=+1(우선회)

  const autoH = !!p.heliAutoHover;
  let maxPitRad = (rs.maxPitchDeg || 42) * D2R * (autoH ? 1.0 : 1.35);
  let maxRolRad = (rs.maxRollDeg || 54) * D2R * (autoH ? 1.0 : 1.35);
  // 지면 가까이에서 내려가거나 저속이면 기울기를 줄여, 조종간을 민 채로 닿아도 전복하지 않게 한다
  if (autoH && !p.onGround && agl < HELI_SAS_SPEC.landAgl && (collDn || horizSpd < 15)) {
    maxPitRad = Math.min(maxPitRad, HELI_SAS_SPEC.landTiltDeg * D2R);
    maxRolRad = Math.min(maxRolRad, HELI_SAS_SPEC.landTiltDeg * D2R);
  }
  const yawRateRad = (rs.yawRateDeg || 65) * D2R * (rs.coaxial ? 1.15 : 1.0);

  // 수평 기준 전방/우측 벡터로 현재 수평 속도 분해
  const sy0 = Math.sin(p.heliYaw), cy0 = Math.cos(p.heliYaw);
  const fwdSpd = p.vel[0] * sy0 + p.vel[2] * cy0;
  const sideSpd = p.vel[0] * cy0 - p.vel[2] * sy0;
  p.heliHoverVel = { fwd: fwdSpd, side: sideSpd, vert: p.vel[1] };

  if (p.onGround) {
    // 지상 접지 상태: 수평 유지 및 저속 페달 회전만 허용
    p.heliPitch += (0 - p.heliPitch) * Math.min(1, 7 * dt);
    p.heliRoll += (0 - p.heliRoll) * Math.min(1, 7 * dt);
    p.heliYaw += inYaw * yawRateRad * 0.45 * dt;
  } else {
    let targetPitch = inPitch * maxPitRad;
    let targetRoll = inRoll * maxRolRad;

    // Auto-Hover / SAS 활성 & 사이클릭 중립 시 자동 수평 복원 + 저속 정지 브레이크
    if (autoH && Math.abs(inPitch) < 0.04 && Math.abs(inRoll) < 0.04) {
      if (horizSpd < 22) {
        // 부드러운 역기울기로 호버 정지 유도
        targetPitch = clamp(fwdSpd * 0.025, -14 * D2R, 14 * D2R);
        targetRoll = clamp(-sideSpd * 0.028, -16 * D2R, 16 * D2R);
      } else {
        targetPitch = 0;
        targetRoll = 0;
      }
    }

    const attResp = (autoH ? 6.8 : 8.2) * (rs.respMul || 1);
    p.heliPitch = clamp(p.heliPitch + (targetPitch - p.heliPitch) * Math.min(1, attResp * dt), -72 * D2R, 72 * D2R);
    p.heliRoll = clamp(p.heliRoll + (targetRoll - p.heliRoll) * Math.min(1, attResp * dt), -82 * D2R, 82 * D2R);

    // 요(Yaw) 페달 + 고속 선회 협조 요 + 비동축기 토크 반작용
    let yawVel = inYaw * yawRateRad;
    if (fwdSpd > 14 && Math.abs(inYaw) < 0.05) {
      // 전진 비행 중 뱅크 시 자연스러운 협조 선회
      const coordFactor = clamp((fwdSpd - 14) / 35, 0, 1);
      yawVel += Math.sin(p.heliRoll) * 0.72 * coordFactor;
    }
    if (!rs.coaxial && !autoH) {
      // 수동 모드에서 테일로터 토크 반작용 미세 적용 (동축반전 Ka-52는 0)
      yawVel += (p.heliCollective - 0.50) * 0.18;
    }
    // 테일로터 피격 손상 시 토크 스핀 발생 (동축반전 Ka-52는 immune: true로 완전 면역!)
    if (!rs.coaxial && sys && sys.tailRotor && !sys.tailRotor.immune) {
      if (sys.tailRotor.dead) {
        yawVel += (1.85 + p.heliCollective * 0.85);
      } else if (sys.tailRotor.sev > 0) {
        yawVel += (0.28 + sys.tailRotor.sev * 0.92) * (0.45 + p.heliCollective);
      }
    }
    p.heliYaw += yawVel * dt;
  }

  // 요 각도 정규화 [-PI, PI]
  if (p.heliYaw > Math.PI) p.heliYaw -= Math.PI * 2;
  if (p.heliYaw < -Math.PI) p.heliYaw += Math.PI * 2;

  // VRS 버펫 + 메인 로터 손상 진동 + 비상 배럴롤 회피 모션 (시각/자세 피드백)
  let visPit = p.heliPitch;
  let visRol = p.heliRoll;
  if (p.heliVrs && !p.onGround) {
    visPit += Math.sin(p.t * 21.3) * 0.045;
    visRol += Math.cos(p.t * 18.7) * 0.055;
  }
  if (mainRotorVib > 0 && !p.onGround) {
    visPit += Math.sin(p.t * 29.0) * mainRotorVib;
    visRol += Math.cos(p.t * 25.5) * mainRotorVib;
  }
  const evadingNow = !p.onGround && (p.heliEvadeT || 0) > 0;
  if (evadingNow) {
    const dur = Math.max(0.2, p.heliEvadeDur || 1.1);
    const u = clamp(1 - p.heliEvadeT / dur, 0, 1);
    const dirSign = p.heliEvadeDir || 1;
    // 배럴롤과 유사한 360도 급격한 횡회전 + 측면 회피 피치 아크
    visRol += dirSign * u * Math.PI * 2;
    visPit += Math.sin(u * Math.PI) * 0.24;
  }
  buildHeliBasis(p, p.heliYaw, visPit, visRol);

  // 4) 질량(무장·연료 포함), 공기밀도(dens), 지면효과(IGE), 전이양력(ETL), 와류링(VRS)
  const heliMassKg = (typeof massKg === 'function')
    ? Math.max(2500, massKg(p))
    : Math.max(2500, ((ac.emptyLb || 12000) + (p.fuel || 0) + (p.extFuel || 0)) * 0.453592);
  const rho = (typeof dens === 'function') ? dens(Math.max(0, p.pos[1])) : 1.225;
  // 터보샤프트 엔진은 설계 호버 고도(~1,200m) 이하에서 출력 여유로 표준 밀도 성능을 유지하고, 고고도에서 점진 감쇄
  const rhoRatio = clamp(Math.pow(rho / 1.12, 0.72), 0.40, 1.02);

  // IGE (지면효과: 고도 15m 이하 최대 +18% 양력 쿠션)
  const igeBonus = agl <= 15 ? 0.18 * (1 - agl / 15) : 0;
  p.heliIge = !p.onGround && agl <= 14.5;

  // ETL (전이양력: 전진 속도 >= etlSpeedMs 시 최대 +15% 양력 효율)
  const etlSpd = rs.etlSpeedMs || 12;
  const etlBonus = (!p.onGround && horizSpd >= etlSpd)
    ? 0.15 * clamp((horizSpd - etlSpd) / 14, 0, 1)
    : 0;
  p.heliEtl = !p.onGround && horizSpd >= etlSpd;

  // VRS (와류링 상태: 저속 급강하 시 로터가 자체 하향류에 갇혀 양력 35% 급락)
  const vrsSink = rs.vrsSinkMs || -5.5;
  const inVrs = !p.onGround && agl > 8 && horizSpd < 9.5 && p.vel[1] < vrsSink && p.heliCollective > 0.32;
  p.heliVrs = inVrs;
  const vrsMul = inVrs ? 0.65 : 1.0;

  // 추중비 기반 콜렉티브 추력 곡선 (0.50 = 호버 평형 1.00G, 무장 중량 증가 시 rawTwr 자동 감소)
  const rawTwr = (ac.wetN || (heliMassKg * G0 * 1.62)) / (heliMassKg * G0);
  const maxLiftMul = clamp(rawTwr, 1.52, 1.92);
  // SAS 수직 제어: Space/Ctrl 은 상승률 · 강하률 지시이고, 손을 떼면 고도를 유지한다 (콜렉티브는 비행제어가 맞춘다)
  // 콜렉티브 값을 직접 넣는 입력(collUp 미지정)은 레버 방식 그대로 둔다
  const sasKeys = autoH && !!inp && typeof inp.collUp === 'boolean';
  if (sasKeys && !p.onGround && !p.heliAutorot && engPower > 0 && !(sys && sys.mainRotor && sys.mainRotor.dead)) {
    const S = HELI_SAS_SPEC;
    let want = 0;
    if (collUp) want = Math.min(S.climbMs, (rs.maxClimbMs || 12) * 0.8);
    else if (collDn) {
      want = -(horizSpd < 12 ? S.sinkMs : S.sinkFastMs);
      if (agl < S.flareAgl) want = Math.max(want, -S.flareSinkMs);
      if (agl < S.touchAgl) want = Math.max(want, -S.touchSinkMs);
    }
    const vy = p.vel[1], climbRef = rs.maxClimbMs || 12;
    const dragA = Math.sign(vy) * (G0 * 0.45 / (climbRef * climbRef)) * vy * vy + vy * 0.25;
    const eff = Math.max(0.25, p.heliRotorRpm * p.heliRotorRpm * rhoRatio * (1 + igeBonus + etlBonus) * vrsMul * mainRotorLiftMul * Math.max(0.5, p.u[1]));
    const need = (G0 + dragA + 1.6 * (want - vy)) / (G0 * eff);
    p.heliCollective = clamp(need >= 1 ? 0.5 + 0.5 * (need - 1) / (maxLiftMul - 1) : 0.5 * (need - 0.16) / 0.84, 0.08, 1);
    p.thr = p.heliPrevThr = p._syncThr = p.heliCollective;
  }
  let liftMul;
  if (p.heliCollective >= 0.50) {
    liftMul = 1.0 + ((p.heliCollective - 0.50) / 0.50) * (maxLiftMul - 1.0);
  } else {
    liftMul = 0.16 + (p.heliCollective / 0.50) * 0.84;
  }
  if (heliAlive > 0 && heliAlive < heliSlotN) liftMul = Math.min(liftMul, stepHeliOei(W, p, dt, heliAlive, liftMul, heliMassKg, rho));
  const rpmMul = p.heliRotorRpm * p.heliRotorRpm;
  const thrustN = heliMassKg * G0 * liftMul * rpmMul * rhoRatio * (1 + igeBonus + etlBonus) * vrsMul * mainRotorLiftMul;

  // 5) 합력 계산: 로터 추력(배럴롤 회피 중에는 수직 양력 유지 + 횡방향 회피 임펄스 부여) + 중력
  const liftUp = evadingNow ? [Math.sin(p.heliYaw) * Math.sin(p.heliPitch), Math.max(0.78, Math.cos(p.heliPitch)), Math.cos(p.heliYaw) * Math.sin(p.heliPitch)] : p.u;
  const F = [
    liftUp[0] * thrustN,
    liftUp[1] * thrustN - heliMassKg * G0,
    liftUp[2] * thrustN,
  ];
  if (evadingNow) {
    const evDir = p.heliEvadeDir || 1;
    const hrX = Math.cos(p.heliYaw), hrZ = -Math.sin(p.heliYaw);
    F[0] += hrX * evDir * heliMassKg * 24;
    F[2] += hrZ * evDir * heliMassKg * 24;
  }


  // 직접 값 입력일 때의 고도 유지 보조 (콜렉티브가 중립 호버대 [0.43..0.57])
  if (!p.onGround && autoH && !sasKeys && !collUp && !collDn && !p.heliAutorot && !inVrs && p.heliCollective >= 0.43 && p.heliCollective <= 0.57) {
    const hoverTrimY = (heliMassKg * G0 - p.u[1] * thrustN) * 0.85 - p.vel[1] * heliMassKg * 2.1;
    F[1] += clamp(hoverTrimY, -heliMassKg * 6.5, heliMassKg * 6.5);
  }
  // 공력 항력 + 후퇴익 실속 속도 상한 벽 (Retreating Blade Drag Wall)
  const maxSpd = rs.maxSpeedMs || 78;
  const dragHorizK = (heliMassKg * G0 * 0.42) / (maxSpd * maxSpd);
  const overspeedMul = horizSpd > maxSpd * 0.85 ? (1 + 2.8 * Math.pow((horizSpd - maxSpd * 0.85) / (maxSpd * 0.15), 2)) : 1.0;
  const horizDragN = dragHorizK * horizSpd * horizSpd * overspeedMul + heliMassKg * 0.025 * horizSpd;
  if (horizSpd > 0.05) {
    F[0] -= (p.vel[0] / horizSpd) * horizDragN;
    F[2] -= (p.vel[2] / horizSpd) * horizDragN;
  }

  // 수직 공력 감쇠 (과도한 승강 속도 자연 제한)
  const maxClimb = rs.maxClimbMs || 12;
  const vertDragK = (heliMassKg * G0 * 0.45) / (maxClimb * maxClimb);
  // 하강 저항의 대부분은 도는 로터면에서 나온다. 로터를 잃으면 자동회전 없이 거의 자유 낙하
  const discDrag = (sys && sys.mainRotor && sys.mainRotor.dead) ? 0.12 : 1.0;
  F[1] -= (Math.sign(p.vel[1]) * vertDragK * p.vel[1] * p.vel[1] + p.vel[1] * heliMassKg * 0.25) * discDrag;

  // Auto-Hover 저속 수평 드리프트 감쇠 + 에어브레이크(B키) 추가 감속
  if (!p.onGround && autoH && Math.abs(inPitch) < 0.04 && Math.abs(inRoll) < 0.04 && horizSpd < 18) {
    F[0] -= p.vel[0] * heliMassKg * 0.85;
    F[2] -= p.vel[2] * heliMassKg * 0.85;
  }
  if (!p.onGround && p.brake && horizSpd > 1) {
    F[0] -= p.vel[0] * heliMassKg * 0.9;
    F[2] -= p.vel[2] * heliMassKg * 0.9;
  }

  // 바람은 공기 덩어리의 이동이므로 기체를 가속하지 않는다. SAS 가 켜져 있으면 비행제어가 편류를 상쇄하고,
  // 수동 모드에서만 지상 위치가 밀린다 (고정익과 같은 규칙). 돌풍은 상하로만 흔든다.
  if (!p.onGround && W && W.env && Array.isArray(W.env.windVec)) {
    const wv = W.env.windVec;
    const gust = Number(W.env.gustStrength) || 0;
    if (!autoH) {
      const drift = 0.45 * (1.0 + gust * 0.55 * Math.sin((W.t || 0) * 2.3 + 0.4));
      p.pos[0] += (wv[0] || 0) * drift * dt;
      p.pos[2] += (wv[2] || 0) * drift * dt;
    }
    if (gust > 0.4) {
      F[1] += Math.sin((W.t || 0) * 2.9 + 0.9) * heliMassKg * gust * (autoH ? 0.8 : 2.6);
    }
  }

  // 가속도 및 속도·위치 적분
  const ax = F[0] / heliMassKg;
  const ay = F[1] / heliMassKg;
  const az = F[2] / heliMassKg;

  if (p.onGround) {
    // 지상 접지 상태: 수직 양력이 중력을 넘어서야 부드럽게 수직 이륙
    if (F[1] > heliMassKg * 0.4 && p.heliCollective > 0.48 && !p.heliAutorot) {
      p.onGround = false;
      p.vel[1] = Math.max(0.5, ay * dt);
    } else {
      p.vel[1] = 0;
      const groundFric = p.brake ? 4.5 : 1.8;
      p.vel[0] *= Math.max(0, 1 - groundFric * dt);
      p.vel[2] *= Math.max(0, 1 - groundFric * dt);
    }
  } else {
    p.vel[0] += ax * dt;
    p.vel[1] += ay * dt;
    p.vel[2] += az * dt;
    // 테일핀 효과: 전진 중에는 진행 방향이 기수를 따라온다. 속력은 그대로 두고 방향만 돌린다.
    // 제자리 비행 근처의 횡이동 · 후진은 건드리지 않는다
    const sy = Math.sin(p.heliYaw), cy = Math.cos(p.heliYaw);
    const along = p.vel[0] * sy + p.vel[2] * cy, across = p.vel[0] * cy - p.vel[2] * sy;
    const rate = (autoH ? HELI_SAS_SPEC.trackRate : HELI_SAS_SPEC.manualTrackRate) * clamp((along - 6) / 10, 0, 1);
    if (rate > 0 && !evadingNow) {
      const spd = Math.hypot(p.vel[0], p.vel[2]);
      const dir = p.heliYaw + Math.atan2(across, along) * Math.exp(-rate * dt);
      p.vel[0] = spd * Math.sin(dir);
      p.vel[2] = spd * Math.cos(dir);
    }
  }

  // NaN 가드
  if (!Number.isFinite(p.vel[0]) || !Number.isFinite(p.vel[1]) || !Number.isFinite(p.vel[2])) {
    p.vel = [0, 0, 0];
  }

  p.pos[0] += p.vel[0] * dt;
  p.pos[1] += p.vel[1] * dt;
  p.pos[2] += p.vel[2] * dt;

  // 실용 상승한도 소프트 캡 (~6800m)
  if (p.pos[1] > 6800) {
    p.pos[1] = 6800;
    if (p.vel[1] > 0) p.vel[1] *= 0.4;
  }

  // 6) 지면/활주로/헬리패드 수직 착륙 판정
  const newDeckH = getHeliDeckHeight(W, p);
  const newGy = newDeckH + (ac.gearH || 2.8);
  if (p.pos[1] <= newGy) {
    if (!p.onGround) {
      const sinkSpd = -p.vel[1];
      const maxSafeSink = p.heliAutorot ? 13.0 : 10.5;
      const maxSafeTilt = 36 * D2R;
      const tiltBad = Math.abs(p.heliPitch) > maxSafeTilt || Math.abs(p.heliRoll) > maxSafeTilt;
      if ((sinkSpd > maxSafeSink || tiltBad) && !(W && (W.god || W.arenaGod))) {
        if (sinkSpd > 17.5 || tiltBad) {
          // 치명적 추락
          if (typeof killAc === 'function') killAc(W, p, '헬리콥터 경착륙 추락');
          else { p.alive = false; p.hp = 0; }
          return;
        } else {
          // 경착륙 손상
          const hardDmg = Math.round((sinkSpd - maxSafeSink) * 6.5);
          p.hp = Math.max(1, p.hp - hardDmg);
          if (typeof call === 'function') call(W, `HARD LANDING (-${hardDmg} HP)`, '#ff9848');
        }
      }
    }
    // SAS: 접지하면 콜렉티브를 내려 다시 떠오르지 않게 한다
    if (!p.onGround && sasKeys && !collUp) p.heliCollective = p.thr = p.heliPrevThr = p._syncThr = 0.12;
    p.onGround = true;
    p.pos[1] = newGy;
    if (p.vel[1] < 0) p.vel[1] = 0;
  } else if (p.pos[1] > newGy + 0.6) {
    p.onGround = false;
  }

  // 7) 연료 소모, 열신호, 텔레메트리 및 공용 시스템 호환 동기화
  const burnRate = (ac.burnDry || 0.42) * (0.28 + 0.72 * p.heliCollective) * (engPower > 0 ? 1 : 0);
  if (p.fuel > 0 && !(W && W.arenaGod)) {
    p.fuel = Math.max(0, p.fuel - burnRate * dt);
  }
  const curSpd = V.len(p.vel);
  p.spd = curSpd;
  p.mach = curSpd / ((typeof soundSpd === 'function') ? soundSpd(p.pos[1]) : 340);
  p.G = clamp((ay + G0) / G0, -1.5, ac.fcsG || 3.5);
  p.g = p.G;
  p.heat = 0.42 + p.heliCollective * 0.25; // 터보샤프트 저적외선 배기 (제트기 애프터버너 대비 낮음)
  p.visGear = 1;
  p.w = [0, 0, 0];
  p.wd = [0, 0, 0];

  // 저공·저속 도플러 클러터 은폐 상태 (AGL <= 120m && 속도 <= 34 m/s)
  const curAgl = Math.max(0, p.pos[1] - newDeckH);
  p.heliClutterMasked = !p.onGround && curAgl <= 120 && curSpd <= 34;

  // 헬기 기총 시선연동 터렛 / 반고정 마운트 / 고정 포드 조준 갱신
  stepHeliGunTurret(W, p, dt);

  // 기존 보급/재장전 루프 연동
  if (typeof stepResupply === 'function') stepResupply(W, p, dt);
  const _limAmmoRegen = typeof isRealismModOn === 'function' && isRealismModOn('limitedAmmo');
  if (!_limAmmoRegen && p.maxAim9 > 0 && p.st && p.st.aim9 === 0) {
    if (p.regenT < 0) p.regenT = 45;
    p.regenT -= dt;
    if (p.regenT <= 0) {
      p.st.aim9 = p.maxAim9;
      refillPylonCat(p, 'ir');
      p.regenT = -1;
      if (typeof msg === 'function') msg(W, wpnDisplayName(p, resolveIrWpnKey(p)) + ' 재장전 완료', 3);
    }
  } else if (_limAmmoRegen) {
    p.regenT = -1;
  }

  if (p.fuel <= 0 && !p._fuelMsg) {
    p._fuelMsg = 1;
    if (typeof msg === 'function') msg(W, 'FUEL EMPTY — 오토로테이션 비상 착륙 모드!', 5);
  }
}

// ============================================================================
// 회전익-고정익-스텔스-전자전 합동 시너지 헬퍼 & 전술 액션 ([X] 키)
// ============================================================================

function getHeliRadarClutterFactor(W, target) {
  if (!target || !target.pos) return 1.0;
  const ac = target.ac || (typeof AIRCRAFT !== 'undefined' && target.acKey ? AIRCRAFT[target.acKey] : null);
  const isHeli = !!(ac && ac.isHeli) || !!(target.isHeli);
  if (!isHeli) return 1.0;
  // 정찰기 마킹(Recon Mark)이 활성화된 헬기는 클러터 은폐 무력화
  if (W && target.reconMarkedUntil && target.reconMarkedUntil > W.t) return 1.0;
  const deckH = (typeof terrainH === 'function') ? terrainH(target.pos[0], target.pos[2]) : 0;
  const agl = target.pos[1] - deckH;
  const spd = target.vel ? Math.hypot(target.vel[0], target.vel[1], target.vel[2]) : 0;
  let mul = 1.0;
  // 저공(AGL <= 120m) · 저속(<= 34 m/s) 호버/포복 비행 시 도플러 클러터 은폐 (-55%)
  if (agl <= 120 && spd <= 34) {
    mul *= 0.45;
  }
  // 반경 25km 이내 아군 전자전기(SEAD_EW) 엄호 시 추가 레이더 탐지 억제 (-20%)
  if (W) {
    const tgtSide = target.side != null ? target.side : (target.friendly ? 0 : 1);
    const checkList = [];
    if (W.player && W.player.alive) checkList.push(W.player);
    if (Array.isArray(W.allies)) checkList.push(...W.allies);
    if (W.mpPeers && typeof W.mpPeers.values === 'function') {
      for (const rec of W.mpPeers.values()) { if (rec && rec.ent && rec.ent.alive) checkList.push(rec.ent); }
    }
    const hasEwCover = checkList.some((u) => {
      if (!u || !u.alive || u === target || !u.pos) return false;
      const uSide = u.side != null ? u.side : (u.friendly ? 0 : 1);
      if (uSide !== tgtSide) return false;
      const uKey = (u.ac && u.ac.key) || u.acKey || '';
      const role = (typeof getAircraftRoleClass === 'function' && uKey) ? getAircraftRoleClass(uKey).id : '';
      if (role !== 'SEAD_EW') return false;
      return Math.hypot(u.pos[0] - target.pos[0], u.pos[2] - target.pos[2]) <= 25000;
    });
    if (hasEwCover) mul *= 0.80;
  }
  return mul;
}

function getEwBeaconSamDelayMul(W, target) {
  if (!W || !target || !target.pos) return 1.0;
  const myTeam = W.mpTeam || 'BLUE';
  const isFriendlyTgt = target === W.player || !!target.friendly || target.side === 0;
  const beacons = [];
  if (W.mpMatch && W.mpMatch.conquest && Array.isArray(W.mpMatch.conquest.ewBeacons)) {
    for (const b of W.mpMatch.conquest.ewBeacons) {
      if (b && b.pos && ((isFriendlyTgt && b.team === myTeam) || (!isFriendlyTgt && b.team !== myTeam))) {
        beacons.push(b);
      }
    }
  }
  if (W.localEwBeacon && W.localEwBeacon.expiresT > W.t && isFriendlyTgt) {
    beacons.push(W.localEwBeacon);
  }
  for (const b of beacons) {
    const r = b.radius || 3500;
    const d = Math.hypot(target.pos[0] - b.pos[0], target.pos[2] - b.pos[2]);
    if (d <= r) return 1.40; // 이동식 EW 재밍 비콘 반경 내 적 방공망 락온 +40% 지연
  }
  return 1.0;
}

function getBuddyLaserBonusForPos(W, pos) {
  if (!W || !pos) return { active: false, dmgMul: 1.0, pilot: '' };
  const myTeam = W.mpTeam || 'BLUE';
  const marks = [];
  if (W.mpMatch && W.mpMatch.conquest && Array.isArray(W.mpMatch.conquest.laserMarks)) {
    for (const lm of W.mpMatch.conquest.laserMarks) {
      if (lm && lm.pos && lm.team === myTeam) marks.push(lm);
    }
  }
  if (W.localLaserMark && W.localLaserMark.expiresT > W.t) {
    marks.push(W.localLaserMark);
  }
  for (const lm of marks) {
    const d = Math.hypot(pos[0] - lm.pos[0], pos[2] - lm.pos[2]);
    if (d <= 450) {
      return { active: true, dmgMul: 1.20, pilot: lm.pilot || 'ATTACK HELI' };
    }
  }
  return { active: false, dmgMul: 1.0, pilot: '' };
}

function triggerHeliTacticalAction(W, shiftKey) {
  const P = W && W.player;
  if (!P || !P.alive || !P.ac || !P.ac.isHeli) return false;
  const role = (typeof getAircraftRoleClass === 'function' && P.ac && P.ac.key) ? getAircraftRoleClass(P.ac.key).id : '';
  const agl = P.pos[1] - ((typeof terrainH === 'function') ? terrainH(P.pos[0], P.pos[2]) : 0);
  const spd = V.len(P.vel || ZERO);
  const cq = W.mpMatch && W.mpMatch.conquest;
  const myTeam = W.mpTeam || 'BLUE';

  // 1) 수송헬기 (TRANSPORT_HELI): 마비된 아군 활주로 공병 복구(x2.5) OR FARP 보급 투하 / EW 비콘 전개
  if (role === 'TRANSPORT_HELI') {
    const myRw = cq && cq.runways && cq.runways[myTeam];
    if (myRw && myRw.enabled && myRw.disabledT > 0) {
      const nearRw = Math.abs(P.pos[0] - myRw.pos[0]) < 460 && Math.abs(P.pos[2] - myRw.pos[2]) < (myRw.halfL + 360);
      if (nearRw) {
        if (agl > 55 || spd > 22) {
          if (typeof call === 'function') call(W, '⚠ 공병 복구: 고도 55m 이하 · 저속 호버링/착륙 필요!', '#ffcf5c');
          return false;
        }
        P.heliRepairActive = !P.heliRepairActive;
        if (P.heliRepairActive) {
          if (W.isMultiplayer && typeof window !== 'undefined' && window.MP_NET && typeof window.MP_NET.sendHeliRunwayRepair === 'function') {
            window.MP_NET.sendHeliRunwayRepair(P.pos);
          }
          if (typeof call === 'function') call(W, '🛠 공병 신속 복구 가동! (활주로 복구 속도 ×2.5)', '#54f0a0');
          if (typeof msg === 'function') msg(W, '아군 활주로에 공병팀을 투입했습니다! 근접 호버/착륙 유지 시 복구 속도가 2.5배 빨라집니다.', 3.2);
        } else {
          if (typeof call === 'function') call(W, '공병 복구 중단', '#ffd24a');
        }
        return true;
      }
    }

    if ((P.heliTacCd || 0) > 0) {
      if (typeof call === 'function') call(W, `전술 전개 재사용 대기 (${Math.ceil(P.heliTacCd)}초)`, '#ffcf5c');
      return false;
    }

    // 기본 [X]: 고도 65m 이하 시 FARP 야전 보급기지 투하, [Shift+X] 또는 고도 > 65m 시 이동식 EW 재밍 비콘 전개
    const kind = (shiftKey || agl > 65) ? 'EW_BEACON' : 'FARP';
    const dropPos = [P.pos[0], 0, P.pos[2]];
    P.heliTacCd = 18.0;
    if (W.isMultiplayer && typeof window !== 'undefined' && window.MP_NET && typeof window.MP_NET.sendHeliDeploySupport === 'function') {
      window.MP_NET.sendHeliDeploySupport(kind, dropPos);
    } else {
      if (kind === 'FARP') {
        W.localFarp = { id: 'LOCAL_FARP', team: myTeam, pos: dropPos, radius: 1200, pilot: 'PLAYER', expiresT: W.t + 90 };
      } else {
        W.localEwBeacon = { id: 'LOCAL_EW', team: myTeam, pos: dropPos, radius: 3500, pilot: 'PLAYER', expiresT: W.t + 60 };
      }
    }
    if (typeof call === 'function') {
      call(W, kind === 'FARP' ? '📦 전방 보급기지(FARP) 투하! (90초 · 1.2km 재보급)' : '📡 이동식 EW 재밍 비콘 전개! (60초 · 적 SAM +40% 지연)', kind === 'FARP' ? '#54f0a0' : '#c084fc');
    }
    if (typeof msg === 'function') {
      msg(W, kind === 'FARP'
        ? '전방 야전 보급기지(FARP)를 전개했습니다! 90초간 아군 재보급 및 중앙 레이더 점령 속도 +80%!'
        : '이동식 EW 재밍 비콘을 전개했습니다! 60초간 반경 3.5km 적 방공망 락온이 40% 지연됩니다.', 3.4);
    }
    return true;
  }

  // 2) 공격헬기 (ATTACK_HELI): 버디 레이징(Buddy Lasing) — 아군 스텔스기/침투기 유도폭탄 +20% 보너스
  if (role === 'ATTACK_HELI') {
    // Shift+X 시 현재 레이저 지정 해제
    if (shiftKey && W.localLaserMark) {
      W.localLaserMark = null;
      if (W.isMultiplayer && typeof window !== 'undefined' && window.MP_NET && typeof window.MP_NET.sendHeliLaserMark === 'function') {
        window.MP_NET.sendHeliLaserMark({ clear: true });
      }
      if (typeof call === 'function') call(W, '버디 레이징 해제', '#ffd24a');
      return true;
    }

    // 조준선/TGP 기준 12km 이내 가장 가까운 적 지상/방공/활주로/본진 표적 탐색
    let bestTgt = null;
    let bestScore = 1e9;
    const grounds = Array.isArray(W.ground) ? W.ground : [];
    for (const g of grounds) {
      if (!g || !g.alive || g.friendly || g.side === 0) continue;
      const d = V.dist(P.pos, g.pos);
      if (d > 12000) continue;
      const dir = V.norm(V.sub(g.pos, P.pos));
      const ang = V.angle(P.f, dir);
      if (ang > 42 * D2R) continue;
      const sc = ang * 4000 + d;
      if (sc < bestScore) { bestScore = sc; bestTgt = g; }
    }
    if (!bestTgt) {
      if (typeof call === 'function') call(W, '⚠ 버디 레이징: 전방 12km 내 적 지상/방공 표적 없음', '#ffcf5c');
      return false;
    }
    const lasePos = bestTgt.pos.slice();
    const label = bestTgt.name || bestTgt.callsign || '지상 표적';
    W.localLaserMark = {
      id: 'LOCAL_LASE',
      team: myTeam,
      pos: lasePos,
      targetId: String(bestTgt.id || ''),
      targetLabel: label,
      pilot: 'ATTACK HELI',
      expiresT: W.t + 25.0,
    };
    if (W.isMultiplayer && typeof window !== 'undefined' && window.MP_NET && typeof window.MP_NET.sendHeliLaserMark === 'function') {
      window.MP_NET.sendHeliLaserMark({ pos: lasePos, targetId: String(bestTgt.id || ''), targetLabel: label });
    }
    if (typeof call === 'function') call(W, `🎯 버디 레이징 지정: ${label} (25초 · 아군 정밀유도 +20%)`, '#7dff8a');
    if (typeof msg === 'function') msg(W, `${label}에 레이저를 조사 중입니다! 아군 스텔스기/침투기의 정밀유도폭탄·AGM 피해가 +20% 증가합니다.`, 3.2);
    return true;
  }

  return false;
}

// ── VTOL 호버 (고정익 VTOL · STOVL 기체의 수직 모드 전용) ─────────────────────
//  노즐을 75° 이상 내리고 저속이면 비행제어가 수평을 잡고, 조종은 헬기처럼 바뀐다:
//  W/S 전후 · A/D 좌우 (기울여서 이동) · Q/E 선회 · Space/Ctrl 상승 · 강하 (손을 떼면 고도 유지)
//  수직 추력이 기체 중량보다 작으면(중무장 · 엔진 손상 · 연료 고갈) 적용하지 않고 고정익 비행으로 둔다.
const VTOL_HOVER_SPEC = {
  minNozDeg: 75, enterSpd: 75, exitSpd: 90,          // 진입 · 이탈 수평 속도 (m/s)
  tiltDeg: 12, yawRateDeg: 40, attResp: 3.0,
  climbMs: 12, sinkMs: 10, flareAgl: 30, flareSinkMs: 4, touchAgl: 8, touchSinkMs: 2, vertResp: 1.6,
  maxHorizMs: 45, brakeDecel: 4,
};
// 수직으로 낼 수 있는 최대 추력(N). 고정익 STOVL 추력 계산(sim/core.js)과 같은 식이다
function vtolHoverMaxN(p, altFactor, engMul) {
  return (p.ac.stovlMaxN || p.ac.wetN) * altFactor * engMul * Math.sin(Math.min(90, p.viffAngle || 0) * D2R);
}
function isVtolHover(p, inp, weightN, maxN) {
  const S = VTOL_HOVER_SPEC;
  if (!p.ac.hasViff || !inp || typeof inp.collUp !== 'boolean') return false;
  if ((p.viffAngle || 0) < S.minNozDeg || (p.viffTarget || 0) < S.minNozDeg || p.fuel <= 0) return false;
  if (Math.hypot(p.vel[0], p.vel[2]) > (p.vtolHover ? S.exitSpd : S.enterSpd)) return false;
  return maxN >= weightN * 1.01;
}
// 자세: 조종간만큼만 살짝 기울이고 놓으면 수평으로 돌아온다
function stepVtolHoverAttitude(p, inp, dt) {
  const S = VTOL_HOVER_SPEC;
  if (!Number.isFinite(p.vtolYaw)) {
    p.vtolYaw = Math.atan2(p.f[0], p.f[2]);
    p.vtolPitch = Math.asin(clamp(p.f[1], -1, 1));
    p.vtolRoll = Math.atan2(-p.r[1], p.u[1]);
  }
  const k = Math.min(1, S.attResp * dt);
  const tilt = p.onGround ? 0 : S.tiltDeg * D2R;
  p.vtolPitch += (clamp(inp.pitch || 0, -1, 1) * tilt - p.vtolPitch) * k;
  p.vtolRoll += (clamp(inp.roll || 0, -1, 1) * tilt - p.vtolRoll) * k;
  p.vtolYaw += clamp(inp.yaw || 0, -1, 1) * S.yawRateDeg * D2R * (p.onGround ? 0.45 : 1) * dt;
  buildHeliBasis(p, p.vtolYaw, p.vtolPitch, p.vtolRoll);
  p.w = [0, 0, 0];
  p.wd = [0, 0, 0];
}
// 힘(중력 제외, N). 스로틀은 필요한 수직 추력에 맞춰 비행제어가 잡는다 (연료 소모 · 배기 표현이 따라온다)
function vtolHoverForce(p, inp, massKgNow, maxN, agl) {
  const S = VTOL_HOVER_SPEC;
  let want = 0;
  if (inp.collUp) want = S.climbMs;
  else if (inp.collDn) {
    want = -S.sinkMs;
    if (agl < S.flareAgl) want = -S.flareSinkMs;
    if (agl < S.touchAgl) want = -S.touchSinkMs;
  } else if (p.onGround) want = -S.touchSinkMs;
  const vertMax = maxN / massKgNow;
  const vert = clamp(G0 + (want - p.vel[1]) * S.vertResp, G0 * 0.35, vertMax);
  // 최대 추력은 스로틀 1 일 때다: T = maxN x (0.08 + 0.92 t)
  p.thr = clamp((vert * massKgNow / Math.max(1, maxN) - 0.08) / 0.92, 0, 1);
  p._syncThr = p.thr;
  let ax = 0, az = 0;
  if (!p.onGround) {
    const sy = Math.sin(p.vtolYaw), cy = Math.cos(p.vtolYaw);
    const fwd = -Math.tan(p.vtolPitch) * G0, side = Math.tan(p.vtolRoll) * G0;
    ax = fwd * sy + side * cy;
    az = fwd * cy - side * sy;
    const spd = Math.hypot(p.vel[0], p.vel[2]);
    if (spd > 0.05) {
      // 최대 기울기에서 maxHorizMs 에 수렴하는 공기저항
      const top = Math.tan(S.tiltDeg * D2R) * G0;
      let drag = 0.02 * spd + Math.max(0, top - 0.02 * S.maxHorizMs) / (S.maxHorizMs * S.maxHorizMs) * spd * spd;
      // 조종간 중립이면 속도를 줄여 제자리에 선다. 에어브레이크(B)는 더 세게 줄인다
      if (Math.abs(inp.pitch || 0) < 0.04 && Math.abs(inp.roll || 0) < 0.04) drag += Math.min(S.brakeDecel, spd * (spd < 40 ? 0.45 : 0.2));
      if (p.brake) drag += Math.min(S.brakeDecel, spd * 0.5);
      ax -= p.vel[0] / spd * drag;
      az -= p.vel[2] / spd * drag;
    }
  }
  p.G = vert / G0;
  return [ax * massKgNow, vert * massKgNow, az * massKgNow];
}
