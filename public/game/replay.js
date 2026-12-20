// replay.js - 전체 교전 4Hz 자동 녹화 + 60fps 보간 3D 플레이어 시점 리플레이(+ 2D 전술맵) + Gemini 4 Hydrogen 심층 디브리핑 & 1.6x 가중치 프로필 학습

const REPLAY_SAMPLE_DT = 0.25; // 4Hz 키프레임
const REPLAY_MAX_FRAMES = 1200; // 최대 5분 분량 4Hz (초과 시 자동 2:1 간축)
const REPLAY_MAX_EVENTS = 260;

const REPLAY_UI = {
  active: false,
  fromHangar: false,
  archiveOpen: false,
  record: null,
  playT: 0,
  paused: false,
  speed: 1.0,
  viewMode: '3d',     // '3d' | '2d'
  camMode: 'chase',   // 'chase' | 'cockpit'
  mapZoom: 1.0,
  draggingScrub: false,
  scrubRect: null,
  selectedMistakeIdx: -1,
  panelScroll: 0,
  scrollMax: 0,
  panelRect: null,
  vpRect: null,
  scrollTrack: null,
  draggingScroll: false,
  scrollDragOffsetY: 0,
  loadingAi: false,
  aiStage: '',
  aiStageLabel: '',
  aiStartMs: 0,
  aiStreamChars: 0,
  aiAbortCtrl: null,
  aiError: '',
  hits: [],
  archiveHits: [],
};

function _rNum(v, dec) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  const p = dec === 1 ? 10 : dec === 2 ? 100 : dec === 3 ? 1000 : 1;
  return Math.round(n * p) / p;
}

function _rVec(vec, dec) {
  if (!vec || vec.length < 3) return [0, 0, 0];
  return [_rNum(vec[0], dec), _rNum(vec[1], dec), _rNum(vec[2], dec)];
}

function _lerp3(a, b, t) {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

function _slerpBasis(f0, u0, f1, u1, t) {
  const f = V.norm(_lerp3(f0 || [0, 0, 1], f1 || [0, 0, 1], t)) || [0, 0, 1];
  const uRaw = _lerp3(u0 || [0, 1, 0], u1 || [0, 1, 0], t);
  let r = V.cross(uRaw, f);
  if (V.len(r) < 1e-4) r = V.cross([0, 1, 0], f);
  if (V.len(r) < 1e-4) r = [1, 0, 0];
  r = V.norm(r);
  const u = V.norm(V.cross(f, r));
  return { f, r, u };
}

function _fmtMMSS(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = String(Math.floor(s / 60)).padStart(2, '0');
  const r = String(s % 60).padStart(2, '0');
  return `${m}:${r}`;
}

// 플레이어 기체의 위협 경보 장비 보유 여부 (디브리핑이 "경보 무시"를 경보 장비 없는 기체에 씌우지 않도록)
// - 레이더 미사일: RWR 보유 시 경보 / IR 미사일: MAWS 보유 시에만 경보 (서방 구형 아날로그 RWR은 MAWS 미연동, stepRwr 기준)
function _replaySensorFlags(acOrKey) {
  const key = String((acOrKey && typeof acOrKey === 'object') ? (acOrKey.key || 'f16') : (acOrKey || 'f16'));
  const ac = (acOrKey && typeof acOrKey === 'object') ? acOrKey : ((typeof AIRCRAFT !== 'undefined' && AIRCRAFT[key]) || null);
  const ref = ac || key;
  const hasRwr = typeof hasAircraftRwr === 'function' ? !!hasAircraftRwr(ref) : true;
  const westAnalog = typeof isWestAnalogRwr === 'function' ? !!isWestAnalogRwr(ref) : false;
  const hasMaws = !!(ac && ac.maws) && hasRwr && !westAnalog;
  return { hasRwr, hasMaws };
}

function _isIrMissileName(name) {
  return /AIM-9|R-73|R-74|R-60|R-3S|R-13|K-13|PL-5|PL-8|PL-10|MICA-IR|ASRAAM|IRIS-T|Python|AAM-5|열추적|\(IR\)/i.test(String(name || ''));
}

// =====================================================================
// 1. 4Hz 전체 교전 리플레이 레코더 (sim.js stepWorld에서 호출)
// =====================================================================
function ensureReplayRecorder(W) {
  if (!W || W.isTraining) return null;
  if (!W._replayRec) {
    const P = W.player;
    const mName = (typeof MISSION_NAMES !== 'undefined' && MISSION_NAMES[W.mission])
      ? `${typeof getMissionShortCode === 'function' ? getMissionShortCode(W.mission) : 'M' + W.mission} ${MISSION_NAMES[W.mission]}`
      : `MISSION ${W.mission || 1}`;
    W._replayRec = {
      id: `replay_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
      startT: W.t || 0,
      sampleAcc: 0,
      sampleDt: REPLAY_SAMPLE_DT,
      keyframes: [],
      events: [],
      lastCm: P && P.st ? P.st.cm : 0,
      // 플레이어 CM은 플레어/채프 분리 탄창이고 st.cm = max(flare, chaff)라서 한쪽만 쓰면 st.cm이 줄지 않음 → 각각 추적
      lastFlare: P && P.st && typeof P.st.flare === 'number' ? P.st.flare : null,
      lastChaff: P && P.st && typeof P.st.chaff === 'number' ? P.st.chaff : null,
      trackedEnemyMsl: {},
      lastMslDamageT: -99,
      lastHp: P ? P.hp : 100,
      lastKills: W.kills || 0,
      lastStallT: -99,
      lastNotchT: -99,
      lastHookedDamageT: -99,
      lastGunBurst: null,
      seenPlayerMsl: new Set(),
      seenEnemyMsl: new Set(),
      enemyRosterMap: {},
      damageTakenCount: 0,
      missileHits: 0,
      radarMissileHits: 0,
      irMissileHits: 0,
      gunBursts: 0,
      gunRoundsHit: 0,
      missileDmg: 0,
      gunDmg: 0,
      specialHits: 0,
      cmUsed: 0,
      meta: {
        mission: W.mission || 1,
        missionName: mName,
        aircraftKey: (P && P.ac && P.ac.key) || 'f16',
        aircraft: (P && P.ac && P.ac.name) || 'F-16C',
        playerSpec: typeof getAirframeCombatProfile === 'function' ? getAirframeCombatProfile(P && P.ac) : null,
        sensors: _replaySensorFlags(P && P.ac),
        difficulty: (typeof DIFF !== 'undefined' && DIFF.key) || 'normal',
        difficultyName: (typeof DIFF !== 'undefined' && DIFF.name) || 'NORMAL',
        terrainFlags: {
          m3: typeof MISSION3_ACTIVE !== 'undefined' ? !!MISSION3_ACTIVE : false,
          m4: typeof MISSION4_ACTIVE !== 'undefined' ? !!MISSION4_ACTIVE : false,
          m45: typeof MISSION45_ACTIVE !== 'undefined' ? !!MISSION45_ACTIVE : false,
        },
        env: W.env ? {
          weather: W.env.weather || 'CLEAR',
          clockMin: W.env.clockMin || 720,
        } : { weather: 'CLEAR', clockMin: 720 },
      },
    };
  }
  return W._replayRec;
}

function _classifyDamageKind(src, hitMeta, cred) {
  const s = String((hitMeta && hitMeta.wpnName) || src || '');
  const isSpecial = /EML|RG|레일건|TLS|레이저|핵|충격파|폭탄|파편|충돌|지형/i.test(s);
  const isIr = (hitMeta && hitMeta.seek === 'IR')
    || /\(IR\)|AIM-9|R-73|R-74|MICA-IR|ASRAAM|열추적/i.test(s);
  const isRadarMsl = (hitMeta && (hitMeta.seek === 'ARH' || hitMeta.seek === 'SARH' || hitMeta.seek === 'RADAR'))
    || /AIM-120|AIM-7|R-77|R-27|R-37|SAM|SM-2|ESSM|ADMM|MPBM|미사일|ARH|SARH|FOX/i.test(s);
  const isGun = !isSpecial && !isIr && !isRadarMsl && (
    /기총|HGP|GSh|M61|GAU|GIAT|AAG|CIWS|방어 터렛|기관포|보포스|gun/i.test(s)
    || (cred && (cred.type === 'gun' || cred.type === 'rear_turret'))
  );
  if (isGun) return 'GUN';
  if (isIr) return 'MISSILE_IR';
  if (isRadarMsl) return 'MISSILE_RADAR';
  if (isSpecial) return 'SPECIAL';
  return 'OTHER';
}

function recordReplayEvent(W, type, detail, extra) {
  if (!W || W.isTraining) return null;
  const rec = ensureReplayRecorder(W);
  if (!rec || rec.events.length >= REPLAY_MAX_EVENTS) return null;
  const P = W.player;
  const tRel = Math.max(0, (W.t || 0) - rec.startT);
  let nearD = 99999;
  for (const e of (W.escorts || [])) {
    if (!e.alive || e.isAasPart || e.isSubPart) continue;
    const d = V.dist(e.pos, P.pos);
    if (d < nearD) nearD = d;
  }
  const ev = Object.assign({
    t: _rNum(tRel, 1),
    type: String(type || 'EVENT'),
    detail: String(detail || '').slice(0, 140),
    altM: P ? Math.round(P.pos[1]) : 0,
    spdKt: P ? Math.round(V.len(P.vel) * 1.94384) : 0,
    nearDistKm: nearD < 90000 ? _rNum(nearD / 1000, 1) : 0,
  }, extra || {});
  rec.events.push(ev);
  return ev;
}

// sim.js에서 플레이어 피격 직후(lastHitMeta 초기화 전) 호출되어 미사일 vs 기총 연사를 정밀 분류·병합
function recordReplayPlayerDamage(W, amt, src, hitMeta, cred) {
  if (!W || !W.player || W.isTraining || W._replaySaved) return;
  const rec = ensureReplayRecorder(W);
  if (!rec) return;
  const P = W.player;
  const lost = Math.max(1, Math.round(amt || 0));
  const tRel = Math.max(0, (W.t || 0) - rec.startT);
  const hpAfter = Math.max(0, Math.round((P.hp || 0) - (amt || 0)));
  const wpnLabel = String((hitMeta && hitMeta.wpnName) || src || '적 공격').slice(0, 48);
  const kind = _classifyDamageKind(src, hitMeta, cred);

  rec.lastHookedDamageT = tRel;
  rec.lastHp = hpAfter;

  if (kind === 'GUN') {
    rec.gunRoundsHit += 1;
    rec.gunDmg += lost;
    const prev = rec.lastGunBurst;
    if (prev && (tRel - prev.endT) <= 1.6) {
      prev.endT = _rNum(tRel, 1);
      prev.rounds += 1;
      prev.dmg += lost;
      prev.hpAfter = hpAfter;
      prev.detail = `${prev.wpnLabel} 연사 피격 (${prev.rounds}발, -${prev.dmg}HP, ${_fmtMMSS(prev.t)}~${_fmtMMSS(prev.endT)}, 잔여 ${hpAfter}HP)`;
      return;
    }
    rec.gunBursts += 1;
    rec.damageTakenCount += 1;
    const ev = recordReplayEvent(
      W,
      'DAMAGE_GUN',
      `${wpnLabel} 피격 (1발, -${lost}HP, 잔여 ${hpAfter}HP)`,
      { dmgKind: 'GUN', wpnLabel, rounds: 1, dmg: lost, endT: _rNum(tRel, 1), hpAfter },
    );
    rec.lastGunBurst = ev;
    return;
  }

  rec.lastGunBurst = null;
  rec.damageTakenCount += 1;

  if (kind === 'MISSILE_IR' || kind === 'MISSILE_RADAR') {
    rec.lastMslDamageT = tRel;
    rec.missileHits += 1;
    if (kind === 'MISSILE_IR') rec.irMissileHits += 1;
    else rec.radarMissileHits += 1;
    rec.missileDmg += lost;
    const seekTag = kind === 'MISSILE_IR' ? 'IR 미사일' : '레이더 미사일';
    recordReplayEvent(
      W,
      'DAMAGE_MISSILE',
      `${wpnLabel} [${seekTag}] 피격 (-${lost}HP, 잔여 ${hpAfter}HP)`,
      { dmgKind: kind, wpnLabel, dmg: lost, hpAfter },
    );
    return;
  }

  rec.specialHits += 1;
  recordReplayEvent(
    W,
    'DAMAGE_TAKEN',
    `${wpnLabel} 피격 (-${lost}HP, 잔여 ${hpAfter}HP)`,
    { dmgKind: kind, wpnLabel, dmg: lost, hpAfter },
  );
}

function stepReplayRecorder(W, dt) {
  if (!W || !W.player || W.isTraining || W._replaySaved) return;
  const rec = ensureReplayRecorder(W);
  if (!rec) return;
  const P = W.player;
  const tRel = Math.max(0, (W.t || 0) - rec.startT);

  // 교전 적기 로스터 누적 기록 (기체 상성/언더독 분석용)
  for (const e of (W.escorts || [])) {
    if (!e || !e.alive || e.isAasPart || e.isSubPart) continue;
    const ek = e.id != null ? String(e.id) : `${e.ace || e.code || '16'}_${Math.round(e.hpMax || 150)}`;
    if (!rec.enemyRosterMap[ek]) {
      const ep = typeof getAirframeCombatProfile === 'function' ? getAirframeCombatProfile(e.ace || e.code || '16') : null;
      rec.enemyRosterMap[ek] = {
        code: String(e.code || '16'),
        ace: e.ace ? String(e.ace) : null,
        isAce: !!e.ace,
        label: e.ace ? `${ep ? ep.name : String(e.ace).toUpperCase()} [ACE]` : (ep ? ep.name : `F-${e.code || '16'}`),
        count: 1,
      };
    }
  }

  // 주요 이벤트 실시간 탐지 (플레이어 무장 발사, 적 미사일 발사, CM 사출, 피격, 격추, 기체 맞춤형 에너지 실속)
  if (P.st) {
    const st = P.st;
    const hasSplit = typeof st.flare === 'number' && typeof st.chaff === 'number';
    let usedF = 0, usedC = 0, used = 0;
    if (hasSplit) {
      // 분리 탄창 생성 직후(lastFlare=null)는 생성 전 공용 st.cm을 기준값으로 사용 (첫 사출 누락 방지)
      const lf = rec.lastFlare != null ? rec.lastFlare : rec.lastCm;
      const lc = rec.lastChaff != null ? rec.lastChaff : rec.lastCm;
      usedF = Math.max(0, lf - st.flare);
      usedC = Math.max(0, lc - st.chaff);
      used = usedF + usedC;
    } else if (st.cm < rec.lastCm) {
      used = rec.lastCm - st.cm;
    }
    if (used > 0) {
      rec.cmUsed += used;
      let nearMsl = 99999;
      for (const m of (W.missiles || [])) {
        if (m.alive && m.tgt === P) {
          const d = V.dist(m.pos, P.pos);
          if (d < nearMsl) nearMsl = d;
        }
      }
      const kindTag = hasSplit ? `${usedF ? '플레어' : ''}${usedF && usedC ? '+' : ''}${usedC ? '채프' : ''}` : 'CM';
      const tag = nearMsl > 3400
        ? `조기 ${kindTag} 사출 (최근접 미사일 ${nearMsl < 90000 ? (nearMsl / 1000).toFixed(1) + 'km' : '없음'})`
        : `근접 방어 ${kindTag} 사출 (${(nearMsl / 1000).toFixed(1)}km)`;
      recordReplayEvent(W, 'CM_DROP', tag, { flare: usedF, chaff: usedC });
    }
    rec.lastFlare = hasSplit ? st.flare : null;
    rec.lastChaff = hasSplit ? st.chaff : null;
  }
  rec.lastCm = P.st ? P.st.cm : 0;

  // sim.js 훅을 타지 않은 특수 HP 감소(지형 충돌/환경 피해 등) 보조 포착
  if (P.hp < rec.lastHp - 0.5 && (tRel - rec.lastHookedDamageT) > 0.12) {
    const lost = Math.round(rec.lastHp - P.hp);
    const fallbackSrc = P.lastSrc || (W.lastHitMeta && W.lastHitMeta.wpnName) || '환경/기타 피해';
    recordReplayPlayerDamage(W, lost, fallbackSrc, W.lastHitMeta, null);
  }
  rec.lastHp = P.hp;

  if ((W.kills || 0) > rec.lastKills) {
    const diffK = W.kills - rec.lastKills;
    recordReplayEvent(W, 'KILL', `적 표적 격추/파괴 (+${diffK}, 누적 ${W.kills})`);
  }
  rec.lastKills = W.kills || 0;

  // 신규 발사 미사일 추적
  for (const m of (W.missiles || [])) {
    if (!m.alive || !m.id) continue;
    if (m.owner === P && !rec.seenPlayerMsl.has(m.id)) {
      rec.seenPlayerMsl.add(m.id);
      const tgtD = m.tgt ? (V.dist(P.pos, m.tgt.pos) / 1000).toFixed(1) + 'km' : '?';
      recordReplayEvent(W, 'MISSILE_FIRED', `${(m.w && m.w.name) || m.type || 'AAM'} 발사 (사거리 ${tgtD})`);
    } else if (m.tgt === P && !rec.seenEnemyMsl.has(m.id)) {
      rec.seenEnemyMsl.add(m.id);
      const dKm = (V.dist(m.pos, P.pos) / 1000).toFixed(1);
      const mName = (m.w && m.w.name) || m.type || '미사일';
      const isIr = m.w ? m.w.seek === 'IR' : _isIrMissileName(mName);
      const sens = rec.meta.sensors || _replaySensorFlags(P.ac);
      const warned = isIr ? sens.hasMaws : sens.hasRwr;
      const warnTag = warned
        ? (isIr ? 'MAWS 경보 수신' : 'RWR 경보 수신')
        : (isIr ? 'MAWS 미탑재 — 경보 없음, 육안 확인만 가능' : 'RWR 미탑재 — 경보 없음, 육안 확인만 가능');
      recordReplayEvent(W, 'ENEMY_LAUNCH', `적 ${mName} 발사 (${dKm}km · ${warnTag})`, { warned, seek: isIr ? 'IR' : 'RADAR' });
      rec.trackedEnemyMsl[m.id] = { name: mName, t: tRel };
    }
  }
  // 플레이어를 노린 적 미사일이 피격 없이 소멸 → 회피 성공 기록 (CM/기동 방어 성과를 디브리핑에 전달)
  const trk = rec.trackedEnemyMsl || (rec.trackedEnemyMsl = {});
  const trkIds = Object.keys(trk);
  if (trkIds.length) {
    const liveIds = new Set();
    for (const m of (W.missiles || [])) if (m.alive && m.tgt === P) liveIds.add(String(m.id));
    for (const id of trkIds) {
      if (liveIds.has(id)) continue;
      const info = trk[id];
      delete trk[id];
      if (!P.alive || (tRel - (rec.lastMslDamageT || -99)) < 0.6) continue;
      const cmNear = (rec.events || []).some((ev) => ev.type === 'CM_DROP' && ev.t >= info.t - 1 && ev.t <= tRel + 0.1);
      recordReplayEvent(W, 'MISSILE_DEFEATED', `적 ${info.name} 회피 성공 (${cmNear ? 'CM 기만+기동' : '기동/에너지 고갈'}, 발사 후 ${(tRel - info.t).toFixed(1)}초)`);
    }
  }

  // 기체별 비행 포락선(Envelope) 기반 동적 실속 감지 (저속 공격기/건십 오탐 제거)
  const pSpd = V.len(P.vel);
  const pAgl = P.pos[1] - terrainH(P.pos[0], P.pos[2]);
  const pProf = rec.meta.playerSpec || (typeof getAirframeCombatProfile === 'function' ? getAirframeCombatProfile(P.ac) : null);
  const stallWarnMs = pProf ? pProf.stallWarnMs : 98;
  const cornerSpdMs = pProf ? pProf.cornerSpdMs : 200;
  const aStallRad = pProf ? pProf.aStallRad : (24 * D2R);
  const aoaAbs = Math.abs(P.aoa || 0);
  const trueStall = (pSpd < stallWarnMs) || (aoaAbs > aStallRad * 0.96 && pSpd < cornerSpdMs * 0.84);
  if (P.alive && !P.onGround && pAgl > 180 && trueStall && tRel - rec.lastStallT > 7.5) {
    rec.lastStallT = tRel;
    recordReplayEvent(
      W,
      'ENERGY_STALL',
      `기체 한계 저속/실속 진입 (${Math.round(pSpd * 1.94384)}kt, AoA ${Math.round(aoaAbs * R2D)}°, 고도 ${Math.round(P.pos[1])}m)`,
    );
  }

  // 노칭 방어 성공 감지 (레이더 미사일 접근 중 90도 빔 유지)
  if (P.alive && tRel - rec.lastNotchT > 5.0) {
    for (const m of (W.missiles || [])) {
      if (m.alive && m.tgt === P && m.w && m.w.seek !== 'IR') {
        const md = V.dist(m.pos, P.pos);
        if (md < 12000 && md > 1200 && Math.abs(rangeRate(m.pos, m.vel, P.pos, P.vel)) < 26) {
          rec.lastNotchT = tRel;
          recordReplayEvent(W, 'NOTCH_SUCCESS', `레이더 미사일 노칭 기동 유지 (${(md / 1000).toFixed(1)}km)`);
          break;
        }
      }
    }
  }

  // 4Hz 키프레임 스냅샷 캡처
  rec.sampleAcc += dt;
  if (rec.keyframes.length === 0 || rec.sampleAcc >= rec.sampleDt) {
    rec.sampleAcc = 0;
    const escortsSnap = [];
    for (const e of (W.escorts || [])) {
      if (!e.alive || e.isAasPart || e.isSubPart) continue;
      escortsSnap.push({
        id: e.id,
        code: e.code || '16',
        ace: e.ace || null,
        model: e.model || null,
        isM6Uav: !!e.isM6Uav,
        uavRole: e.uavRole || null,
        isSubRafale: !!e.isSubRafale,
        pos: _rVec(e.pos, 1),
        vel: _rVec(e.vel, 1),
        f: _rVec(e.f, 3),
        u: _rVec(e.u, 3),
        hp: Math.round(e.hp || 0),
        hpMax: Math.round(e.hpMax || 150),
        role: (e.apex && e.apex.role) || '',
        tactic: (e.apex && e.apex.tactic) || e.bfmMode || '',
        emcon: !!(e.apex && e.apex.emcon),
      });
    }
    const bombersSnap = [];
    for (const b of (W.bombers || [])) {
      if (!b.alive || b.isAasPart || b.isSubPart) continue;
      bombersSnap.push({
        id: b.id,
        pos: _rVec(b.pos, 1),
        vel: _rVec(b.vel, 1),
        f: _rVec(b.f, 3),
        u: _rVec(b.u, 3),
      });
    }
    const wingmenSnap = [];
    for (const w of (W.wingmen || [])) {
      if (!w.alive) continue;
      wingmenSnap.push({
        id: w.id,
        model: w.model || 'f16',
        pos: _rVec(w.pos, 1),
        vel: _rVec(w.vel, 1),
        f: _rVec(w.f, 3),
        u: _rVec(w.u, 3),
      });
    }
    const missilesSnap = [];
    for (const m of (W.missiles || [])) {
      if (!m.alive) continue;
      missilesSnap.push({
        id: m.id,
        type: m.type || 'aim120',
        side: m.owner === P ? 0 : 1,
        pos: _rVec(m.pos, 1),
        vel: _rVec(m.vel, 1),
      });
    }
    const decoysSnap = [];
    for (const d of (W.decoys || [])) {
      if (!d.alive) continue;
      decoysSnap.push({
        pos: _rVec(d.pos, 1),
        kind: d.type || d.kind || 'flare',
        own: d.ownerId != null && d.ownerId === P.id ? 1 : 0,
      });
    }
    rec.keyframes.push({
      t: _rNum(tRel, 2),
      p: {
        pos: _rVec(P.pos, 1),
        vel: _rVec(P.vel, 1),
        f: _rVec(P.f, 3),
        u: _rVec(P.u, 3),
        hp: Math.max(0, Math.round(P.hp || 0)),
        hpMax: Math.round((P.ac && P.ac.hp) || 100),
        cm: P.st ? P.st.cm : 0,
        thr: _rNum(P.thr || 0, 2),
        ab: !!P.ab,
        vf: _rNum(P.viffAngle || 0, 1),
        sw: P.sweep != null ? _rNum(P.sweep, 1) : null,
        mf: P.morph != null ? _rNum(P.morph, 2) : null,
        sb: _rNum(P.sb || 0, 2),
        gr: _rNum(P.visGear != null ? P.visGear : (P.gear ? 1 : 0), 2),
        tp: _rNum(P.visTvcPitch || 0, 2),
        ty: _rNum(P.visTvcYaw || 0, 2),
        tr: _rNum(P.visTvcRoll || 0, 2),
        rv: _rNum(P.visReverser || 0, 2),
        alive: !!P.alive,
      },
      e: escortsSnap,
      b: bombersSnap,
      w: wingmenSnap,
      m: missilesSnap,
      d: decoysSnap,
      oc: (W.omegaCmd && W.omegaCmd.directive) ? {
        st: W.omegaCmd.status,
        dir: W.omegaCmd.directive,
        call: W.omegaCmd.radioCallout || '',
      } : null,
    });

    // 장기 출격(5분 초과) 시 메모리 절약을 위해 2:1 간축
    if (rec.keyframes.length > REPLAY_MAX_FRAMES) {
      rec.keyframes = rec.keyframes.filter((_, idx) => idx % 2 === 0 || idx === rec.keyframes.length - 1);
      rec.sampleDt = Math.min(1.0, rec.sampleDt * 2);
    }
  }
}

function finalizeAndSaveSortieReplay(W) {
  if (!W || W.isTraining || W._replaySaved || !W._replayRec) return null;
  W._replaySaved = true;
  const rec = W._replayRec;
  const tRel = Math.max(0.5, (W.t || 0) - rec.startT);
  recordReplayEvent(W, 'SORTIE_END', W.over === 'CLEAR' ? '임무 완수 (CLEAR)' : (W.deathCause || W.over || '출격 종료'));

  // 최종 프레임 추가 확보
  if (!rec.keyframes.length || tRel - rec.keyframes[rec.keyframes.length - 1].t > 0.08) {
    rec.sampleAcc = rec.sampleDt;
    W._replaySaved = false;
    stepReplayRecorder(W, 0);
    W._replaySaved = true;
  }

  const st = W.stats || {};
  const sf = st.shotsFired || {};
  const ht = st.hits || {};
  const totalShots = (sf.aam || 0) + (sf.agm || 0) + (sf.ashm || 0) + (sf.kh47 || 0) + (sf.bomb || 0);
  const totalHits = (ht.aam || 0) + (ht.agm || 0) + (ht.ashm || 0) + (ht.kh47 || 0) + (ht.bomb || 0);

  const enemyRoster = Object.values(rec.enemyRosterMap || {});
  const playerSpec = rec.meta.playerSpec || (typeof getAirframeCombatProfile === 'function' ? getAirframeCombatProfile(W.player && W.player.ac) : null);
  const matchup = typeof evaluateAirframeMatchup === 'function'
    ? evaluateAirframeMatchup(W.player && W.player.ac, enemyRoster, rec.meta.difficulty)
    : null;
  const damageSummary = {
    missileHits: rec.missileHits || 0,
    radarMissileHits: rec.radarMissileHits || 0,
    irMissileHits: rec.irMissileHits || 0,
    gunBursts: rec.gunBursts || 0,
    gunRoundsHit: rec.gunRoundsHit || 0,
    missileDmg: rec.missileDmg || 0,
    gunDmg: rec.gunDmg || 0,
    specialHits: rec.specialHits || 0,
  };

  const savedRecord = {
    id: rec.id,
    savedAt: Date.now(),
    meta: Object.assign({}, rec.meta, {
      playerSpec,
      enemyRoster,
      matchup,
      damageSummary,
      outcome: W.over === 'CLEAR' ? 'WIN' : 'LOSE',
      deathCause: W.over === 'CLEAR' ? '' : (W.deathCause || ''),
      durationSec: _rNum(tRel, 1),
      kills: W.kills || 0,
      damageTakenCount: rec.damageTakenCount,
      cmUsed: rec.cmUsed,
      shotsFired: totalShots,
      hits: totalHits,
    }),
    keyframes: rec.keyframes,
    events: rec.events,
    profileSnapshot: typeof AI_PROFILE !== 'undefined' ? Object.assign({}, AI_PROFILE) : {},
    debrief: null,
    appliedToProfile: false,
    appliedChanges: [],
  };

  W.lastReplayRecord = savedRecord;
  if (typeof saveSortieReplay === 'function') {
    saveSortieReplay(savedRecord).catch(() => {});
  }
  return savedRecord;
}

// =====================================================================
// 2. 60fps 보간 3D 리플레이 월드 프록시 생성기
// =====================================================================
function buildReplayWorldProxy(rec, tSec) {
  const kfs = (rec && rec.keyframes) || [];
  if (!kfs.length) return null;
  const maxT = kfs[kfs.length - 1].t || 0;
  const clampedT = clamp(tSec, 0, maxT);

  // 이진 탐색으로 [i0, i1] 구간 검색
  let lo = 0, hi = kfs.length - 1;
  while (lo < hi - 1) {
    const mid = (lo + hi) >> 1;
    if (kfs[mid].t <= clampedT) lo = mid;
    else hi = mid;
  }
  const k0 = kfs[lo];
  const k1 = kfs[Math.min(hi, kfs.length - 1)];
  const span = Math.max(0.0001, (k1.t || 0) - (k0.t || 0));
  const alpha = k0 === k1 ? 0 : clamp((clampedT - k0.t) / span, 0, 1);

  const p0 = k0.p, p1 = k1.p;
  const pBasis = _slerpBasis(p0.f, p0.u, p1.f, p1.u, alpha);
  const acKey = (rec.meta && rec.meta.aircraftKey) || 'f16';
  const acObj = (typeof AIRCRAFT !== 'undefined' && AIRCRAFT[acKey]) || (typeof AIRCRAFT !== 'undefined' && AIRCRAFT.f16) || { key: 'f16', name: 'F-16C', hp: 100 };

  const player = {
    kind: 'player',
    alive: p0.alive,
    ac: acObj,
    pos: _lerp3(p0.pos, p1.pos, alpha),
    vel: _lerp3(p0.vel, p1.vel, alpha),
    f: pBasis.f,
    r: pBasis.r,
    u: pBasis.u,
    hp: Math.round(p0.hp + (p1.hp - p0.hp) * alpha),
    hpMax: p0.hpMax || acObj.hp || 100,
    thr: p0.thr + (p1.thr - p0.thr) * alpha,
    ab: p0.ab,
    viffAngle: (p0.vf || 0) + ((p1.vf || 0) - (p0.vf || 0)) * alpha,
    sweep: (p0.sw != null && p1.sw != null) ? (p0.sw + (p1.sw - p0.sw) * alpha) : (p0.sw != null ? p0.sw : undefined),
    morph: (p0.mf != null && p1.mf != null) ? (p0.mf + (p1.mf - p0.mf) * alpha) : (p0.mf != null ? p0.mf : undefined),
    sb: (p0.sb || 0) + ((p1.sb || 0) - (p0.sb || 0)) * alpha,
    visGear: (p0.gr || 0) + ((p1.gr || 0) - (p0.gr || 0)) * alpha,
    gear: ((p0.gr || 0) + ((p1.gr || 0) - (p0.gr || 0)) * alpha) > 0.5,
    visTvcPitch: (p0.tp || 0) + ((p1.tp || 0) - (p0.tp || 0)) * alpha,
    visTvcYaw: (p0.ty || 0) + ((p1.ty || 0) - (p0.ty || 0)) * alpha,
    visTvcRoll: (p0.tr || 0) + ((p1.tr || 0) - (p0.tr || 0)) * alpha,
    visReverser: (p0.rv || 0) + ((p1.rv || 0) - (p0.rv || 0)) * alpha,
    st: { cm: p0.cm || 0 },
    hasTfr: false,
    tfrOn: false,
    turret: null,
    isAc130: false,
  };

  // 적기 ID 매칭 보간
  const e1Map = new Map();
  for (const e1 of (k1.e || [])) e1Map.set(e1.id, e1);
  const escorts = (k0.e || []).map((e0) => {
    const e1 = e1Map.get(e0.id) || e0;
    const eb = _slerpBasis(e0.f, e0.u, e1.f, e1.u, alpha);
    return {
      id: e0.id,
      kind: 'escort',
      alive: true,
      code: e0.code || '16',
      ace: e0.ace || null,
      model: e0.model || null,
      isM6Uav: !!e0.isM6Uav,
      uavRole: e0.uavRole || null,
      isSubRafale: !!e0.isSubRafale,
      pos: _lerp3(e0.pos, e1.pos, alpha),
      vel: _lerp3(e0.vel, e1.vel, alpha),
      f: eb.f,
      r: eb.r,
      u: eb.u,
      hp: e0.hp,
      hpMax: e0.hpMax || 150,
      ab: V.len(e0.vel) > 260,
      thr: V.len(e0.vel) > 260 ? 0.9 : 0.65,
      apex: { role: e0.role || '', tactic: e0.tactic || '', emcon: !!e0.emcon },
    };
  });

  const b1Map = new Map();
  for (const b1 of (k1.b || [])) b1Map.set(b1.id, b1);
  const bombers = (k0.b || []).map((b0) => {
    const b1 = b1Map.get(b0.id) || b0;
    const bb = _slerpBasis(b0.f, b0.u, b1.f, b1.u, alpha);
    return {
      id: b0.id,
      kind: 'bomber',
      alive: true,
      pos: _lerp3(b0.pos, b1.pos, alpha),
      vel: _lerp3(b0.vel, b1.vel, alpha),
      f: bb.f, r: bb.r, u: bb.u,
      thr: 0.7, ab: false,
    };
  });

  const w1Map = new Map();
  for (const w1 of (k1.w || [])) w1Map.set(w1.id, w1);
  const wingmen = (k0.w || []).map((w0) => {
    const w1 = w1Map.get(w0.id) || w0;
    const wb = _slerpBasis(w0.f, w0.u, w1.f, w1.u, alpha);
    return {
      id: w0.id,
      kind: 'wingman',
      alive: true,
      model: w0.model || 'f16',
      pos: _lerp3(w0.pos, w1.pos, alpha),
      vel: _lerp3(w0.vel, w1.vel, alpha),
      f: wb.f, r: wb.r, u: wb.u,
      thr: 0.75, ab: false,
    };
  });

  const m1Map = new Map();
  for (const m1 of (k1.m || [])) m1Map.set(m1.id, m1);
  const missiles = (k0.m || []).map((m0) => {
    const m1 = m1Map.get(m0.id);
    const pos = m1 ? _lerp3(m0.pos, m1.pos, alpha) : V.madd(m0.pos, m0.vel, alpha * span);
    const vel = m1 ? _lerp3(m0.vel, m1.vel, alpha) : m0.vel.slice();
    return {
      id: m0.id,
      alive: true,
      type: m0.type || 'aim120',
      owner: m0.side === 0 ? player : { kind: 'escort', side: 1 },
      pos,
      vel,
      t: 1.0,
      w: (typeof WPN !== 'undefined' && WPN[m0.type]) || { name: m0.type || 'AAM', burn: 6 },
      trail: [V.madd(pos, V.norm(vel) || [0, 0, 1], -65), pos],
    };
  });

  const decoys = (k0.d || []).map((d0) => ({
    alive: true,
    pos: d0.pos.slice(),
    kind: d0.kind || 'flare',
    t: 0.5,
  }));

  return {
    mission: (rec.meta && rec.meta.mission) || 1,
    t: clampedT,
    env: (rec.meta && rec.meta.env) ? Object.assign({ clouds: [], cloudCount: 0, inCloud: 0 }, rec.meta.env) : { weather: 'CLEAR', clockMin: 720, clouds: [], inCloud: 0 },
    player,
    escorts,
    bombers,
    wingmen,
    missiles,
    decoys,
    bullets: [],
    bombs: [],
    sdbs: [],
    agms: [],
    kh59s: [],
    kh69s: [],
    kh29s: [],
    kh47s: [],
    ashms: [],
    kh31ps: [],
    admms: [],
    mpbms: [],
    torpedoes: [],
    asrocs: [],
    sams: [],
    altMissiles: [],
    ground: [],
    fx: [],
    allies: [],
    patrols: [],
    jettisonObjs: [],
    shShells: [],
    shShockwaves: [],
    cutscene: null,
    camShake: null,
    omegaCmdSnap: k0.oc || null,
  };
}

// =====================================================================
// 3. 기체 상성·비행 포락선 기반 장기 교전 압축 + Gemini 4 Hydrogen SSE 디브리핑
// =====================================================================
function _deriveReplayContext(rec) {
  const meta = rec.meta || {};
  const kfs = rec.keyframes || [];
  const rawEvents = rec.events || [];
  const playerSpec = meta.playerSpec || (typeof getAirframeCombatProfile === 'function'
    ? getAirframeCombatProfile(meta.aircraftKey || meta.aircraft || 'f16')
    : {
        key: 'f16', name: meta.aircraft || 'F-16C', airframeClass: 'GEN4_FIGHTER', classLabelKo: '4세대 전술 전투기',
        powerRating: 74, bfmStyle: 'TWO_CIRCLE', cornerKt: 430, optimalBandKt: [345, 465], stallWarnMs: 98, stallWarnKt: 190,
        maxKt: 1150, hp: 150, noRadar: false, hasBvr: true, hasTvc: false, hasStealth: false, hasEcm: false, hasHeavyArmor: false,
        doctrineKo: '코너 속도 유지와 에너지 관리',
      });

  // 구버전 저장 리플레이 호환: enemyRoster가 비어있으면 키프레임에서 역추출
  let enemyRoster = Array.isArray(meta.enemyRoster) && meta.enemyRoster.length ? meta.enemyRoster : null;
  if (!enemyRoster) {
    const eMap = {};
    for (const kf of kfs) {
      for (const e of (kf.e || [])) {
        const ek = e.id != null ? String(e.id) : `${e.ace || e.code || '16'}`;
        if (!eMap[ek]) {
          const ep = typeof getAirframeCombatProfile === 'function' ? getAirframeCombatProfile(e.ace || e.code || '16') : null;
          eMap[ek] = {
            code: String(e.code || '16'),
            ace: e.ace ? String(e.ace) : null,
            isAce: !!e.ace,
            label: e.ace ? `${ep ? ep.name : String(e.ace).toUpperCase()} [ACE]` : (ep ? ep.name : `F-${e.code || '16'}`),
            count: 1,
          };
        }
      }
    }
    enemyRoster = Object.values(eMap);
  }

  const matchup = meta.matchup || (typeof evaluateAirframeMatchup === 'function'
    ? evaluateAirframeMatchup(playerSpec.key, enemyRoster, meta.difficulty)
    : {
        tier: 'EVEN', labelKo: '일반 교전', powerDelta: 0, avgEnemyPower: 74, enemyCount: enemyRoster.length,
        playerStrengthsKo: playerSpec.doctrineKo, playerWeaknessesKo: '', enemySummary: '',
      });

  // 구버전 리플레이 호환: 기총 연사 스팸(짧은 시간 내 다수 DAMAGE_TAKEN) 자동 병합 & 저속기 거짓 실속 필터링
  const normalizedEvents = [];
  let legacyGunBurst = null;
  for (const ev of rawEvents) {
    if (!ev) continue;
    // 저속 공격기/건십의 정상 전투속도 구간에서 구버전 레코더가 오탐한 ENERGY_STALL 걸러내기
    if (ev.type === 'ENERGY_STALL' && ev.spdKt > (playerSpec.stallWarnKt + 18) && !String(ev.detail || '').includes('AoA')) {
      continue;
    }
    if (ev.type === 'DAMAGE_TAKEN') {
      const det = String(ev.detail || '');
      const isMsl = /AIM|R-|SAM|미사일|FOX|ARH|SARH|IR/i.test(det);
      const isGunLike = /기총|GSh|M61|GAU|GIAT|AAG|CIWS|기관포/i.test(det) || (!isMsl && (ev.nearDistKm || 99) < 1.8);
      if (isMsl) {
        legacyGunBurst = null;
        normalizedEvents.push(Object.assign({}, ev, { type: 'DAMAGE_MISSILE', dmgKind: /AIM-9|R-73|IR/i.test(det) ? 'MISSILE_IR' : 'MISSILE_RADAR' }));
        continue;
      }
      if (isGunLike) {
        const dmgMatch = det.match(/-(\d+)HP/);
        const dVal = dmgMatch ? Number(dmgMatch[1]) : 8;
        if (legacyGunBurst && (ev.t - legacyGunBurst.endT) <= 1.6) {
          legacyGunBurst.endT = ev.t;
          legacyGunBurst.rounds += 1;
          legacyGunBurst.dmg += dVal;
          legacyGunBurst.detail = `적 근접 기총 연사 피격 (${legacyGunBurst.rounds}발, -${legacyGunBurst.dmg}HP, ${_fmtMMSS(legacyGunBurst.t)}~${_fmtMMSS(legacyGunBurst.endT)})`;
          continue;
        }
        legacyGunBurst = Object.assign({}, ev, {
          type: 'DAMAGE_GUN',
          dmgKind: 'GUN',
          rounds: 1,
          dmg: dVal,
          endT: ev.t,
          detail: `적 근접 기총 피격 (1발, -${dVal}HP)`,
        });
        normalizedEvents.push(legacyGunBurst);
        continue;
      }
    }
    legacyGunBurst = null;
    normalizedEvents.push(ev);
  }

  // 피격 요약 계산 (신규 meta.damageSummary 우선, 없으면 normalizedEvents에서 정확히 복원)
  let damageSummary = meta.damageSummary;
  if (!damageSummary) {
    let missileHits = 0, radarMissileHits = 0, irMissileHits = 0, gunBursts = 0, gunRoundsHit = 0, missileDmg = 0, gunDmg = 0, specialHits = 0;
    for (const ev of normalizedEvents) {
      if (ev.type === 'DAMAGE_MISSILE') {
        missileHits++;
        if (ev.dmgKind === 'MISSILE_IR') irMissileHits++;
        else radarMissileHits++;
        const m = String(ev.detail || '').match(/-(\d+)HP/);
        missileDmg += ev.dmg || (m ? Number(m[1]) : 25);
      } else if (ev.type === 'DAMAGE_GUN') {
        gunBursts++;
        gunRoundsHit += ev.rounds || 1;
        gunDmg += ev.dmg || 15;
      } else if (ev.type === 'DAMAGE_TAKEN') {
        specialHits++;
      }
    }
    damageSummary = { missileHits, radarMissileHits, irMissileHits, gunBursts, gunRoundsHit, missileDmg, gunDmg, specialHits };
  }

  // 경보 장비 보유 여부 (구버전 리플레이는 기체 키로 재계산)
  const sensors = meta.sensors || _replaySensorFlags(meta.aircraftKey || playerSpec.key || 'f16');
  const specOut = Object.assign({}, playerSpec, { hasRwr: !!sensors.hasRwr, hasMaws: !!sensors.hasMaws });

  // 구버전 리플레이: "적 X 경보 (N km)" 표기를 실제 경보 수신 가능 여부로 교정
  for (let i = 0; i < normalizedEvents.length; i++) {
    const ev = normalizedEvents[i];
    if (ev.type !== 'ENEMY_LAUNCH') continue;
    const mOld = String(ev.detail || '').match(/^적 (.+) 경보 \(([\d.]+km)\)$/);
    if (!mOld) continue;
    const isIr = _isIrMissileName(mOld[1]);
    const warned = isIr ? sensors.hasMaws : sensors.hasRwr;
    const warnTag = warned
      ? (isIr ? 'MAWS 경보 수신' : 'RWR 경보 수신')
      : (isIr ? 'MAWS 미탑재 — 경보 없음, 육안 확인만 가능' : 'RWR 미탑재 — 경보 없음, 육안 확인만 가능');
    normalizedEvents[i] = Object.assign({}, ev, { detail: `적 ${mOld[1]} 발사 (${mOld[2]} · ${warnTag})`, warned });
  }

  // 구버전 리플레이 CM 복원: 플레어/채프 분리 탄창 도입 후 한쪽만 사출하면 st.cm이 줄지 않아 CM_DROP이 누락됐음
  // → 키프레임 기만체 스냅샷에서 플레이어 300m 이내 기만체 수가 늘어난 시점을 사출로 복원
  let cmUsed = Number(meta.cmUsed) || 0;
  const hasCmEvents = normalizedEvents.some((ev) => ev.type === 'CM_DROP');
  if (cmUsed <= 0 && hasCmEvents) {
    cmUsed = normalizedEvents.reduce((s, ev) => s + (ev.type === 'CM_DROP' ? Math.max(1, (ev.flare || 0) + (ev.chaff || 0)) : 0), 0);
  }
  if (!hasCmEvents && cmUsed <= 0 && kfs.length > 1) {
    let prevNear = 0;
    const inferred = [];
    for (const kf of kfs) {
      const p = kf.p;
      if (!p) continue;
      let near = 0;
      for (const d of (kf.d || [])) {
        if (d.own === 0) continue;
        if (V.dist(d.pos, p.pos) < 300) near++;
      }
      if (near >= prevNear + 2) {
        let nearMsl = 99999;
        for (const m of (kf.m || [])) if (m.side === 1) nearMsl = Math.min(nearMsl, V.dist(m.pos, p.pos));
        const tag = nearMsl > 3400
          ? `조기 CM 사출 (최근접 미사일 ${nearMsl < 90000 ? (nearMsl / 1000).toFixed(1) + 'km' : '없음'}, 리플레이 궤적 복원)`
          : `근접 방어 CM 사출 (${(nearMsl / 1000).toFixed(1)}km, 리플레이 궤적 복원)`;
        inferred.push({
          t: _rNum(kf.t || 0, 1), type: 'CM_DROP', detail: tag,
          altM: Math.round(p.pos[1]), spdKt: Math.round(V.len(p.vel) * 1.94384), nearDistKm: 0, inferred: true,
        });
      }
      prevNear = near;
    }
    if (inferred.length) {
      normalizedEvents.push(...inferred);
      normalizedEvents.sort((a, b) => (a.t || 0) - (b.t || 0));
      cmUsed = inferred.length;
    }
  }

  return { playerSpec: specOut, enemyRoster, matchup, normalizedEvents, damageSummary, sensors, cmUsed };
}

function _selectPriorityEvents(events, maxCount) {
  if (events.length <= maxCount) return events;
  const criticalTypes = new Set(['SORTIE_END', 'DAMAGE_MISSILE', 'DAMAGE_GUN', 'DAMAGE_TAKEN', 'ENERGY_STALL', 'KILL', 'NOTCH_SUCCESS', 'MISSILE_DEFEATED', 'ENEMY_LAUNCH']);
  const critical = [];
  const secondary = [];
  for (const ev of events) {
    if (criticalTypes.has(ev.type) || ev.type === 'CM_DROP') {
      critical.push(ev);
    } else {
      secondary.push(ev);
    }
  }
  const picked = [];
  if (critical.length <= maxCount) {
    picked.push(...critical);
    const rem = maxCount - picked.length;
    if (rem > 0 && secondary.length) {
      const step = secondary.length / rem;
      for (let i = 0; i < rem; i++) {
        picked.push(secondary[Math.min(secondary.length - 1, Math.floor(i * step))]);
      }
    }
  } else {
    // 치명 이벤트가 많을 때도 초반/중반/후반 균등 보존 + 마지막 SORTIE_END 반드시 포함
    const lastEv = critical[critical.length - 1];
    const step = (critical.length - 1) / Math.max(1, maxCount - 1);
    for (let i = 0; i < maxCount - 1; i++) {
      picked.push(critical[Math.min(critical.length - 2, Math.floor(i * step))]);
    }
    picked.push(lastEv);
  }
  picked.sort((a, b) => (a.t || 0) - (b.t || 0));
  return picked;
}

function _computePhaseStats(kfs, events, dur, playerSpec) {
  const labels = ['초반', '중반', '후반'];
  const bandLo = (playerSpec && playerSpec.optimalBandKt && playerSpec.optimalBandKt[0]) || 320;
  const bandHi = (playerSpec && playerSpec.optimalBandKt && playerSpec.optimalBandKt[1]) || 460;
  const span = Math.max(1, dur) / 3;
  const phases = labels.map((name, idx) => ({
    phase: name,
    startSec: _rNum(idx * span, 1),
    endSec: _rNum((idx + 1) * span, 1),
    _n: 0,
    _spdSum: 0,
    _inBand: 0,
    _deck: 0,
    _wvr: 0,
    _turnSum: 0,
    _turnN: 0,
    kills: 0,
    missileHits: 0,
    gunBursts: 0,
    stalls: 0,
    cmDrops: 0,
  }));

  for (const kf of kfs) {
    const p = kf.p;
    if (!p) continue;
    const pi = Math.min(2, Math.max(0, Math.floor((kf.t || 0) / span)));
    const ph = phases[pi];
    ph._n++;
    const spdKt = V.len(p.vel) * 1.94384;
    ph._spdSum += spdKt;
    if (spdKt >= bandLo && spdKt <= bandHi) ph._inBand++;
    if (p.pos[1] < 1100) ph._deck++;
    const r = V.cross(p.u || [0, 1, 0], p.f || [0, 0, 1]);
    if (Math.abs(r[1]) > 0.30) { ph._turnSum += r[1] > 0 ? 1 : -1; ph._turnN++; }
    let near = 99999;
    for (const e of (kf.e || [])) {
      const d = V.dist(e.pos, p.pos);
      if (d < near) near = d;
    }
    if (near < 6500) ph._wvr++;
  }

  for (const ev of events) {
    const pi = Math.min(2, Math.max(0, Math.floor((ev.t || 0) / span)));
    const ph = phases[pi];
    if (ev.type === 'KILL') ph.kills++;
    else if (ev.type === 'DAMAGE_MISSILE') ph.missileHits++;
    else if (ev.type === 'DAMAGE_GUN') ph.gunBursts++;
    else if (ev.type === 'ENERGY_STALL') ph.stalls++;
    else if (ev.type === 'CM_DROP') ph.cmDrops++;
  }

  return phases.map((ph) => ({
    phase: ph.phase,
    rangeSec: `${ph.startSec}~${ph.endSec}s`,
    avgSpdKt: ph._n ? Math.round(ph._spdSum / ph._n) : 0,
    inOptimalBandPct: ph._n ? Math.round((ph._inBand / ph._n) * 100) : 0,
    lowAltPct: ph._n ? Math.round((ph._deck / ph._n) * 100) : 0,
    wvrPct: ph._n ? Math.round((ph._wvr / ph._n) * 100) : 0,
    turnBias: ph._turnN >= 3 ? _rNum(ph._turnSum / ph._turnN, 2) : 0,
    kills: ph.kills,
    missileHits: ph.missileHits,
    gunBursts: ph.gunBursts,
    stalls: ph.stalls,
    cmDrops: ph.cmDrops,
  }));
}

function compressReplayForAi(rec) {
  const kfs = rec.keyframes || [];
  const dur = Math.max(1, (rec.meta && rec.meta.durationSec) || (kfs.length ? kfs[kfs.length - 1].t : 10));
  const ctx = _deriveReplayContext(rec);
  const priorityEvents = _selectPriorityEvents(ctx.normalizedEvents, 55);
  const phaseStats = _computePhaseStats(kfs, ctx.normalizedEvents, dur, ctx.playerSpec);

  // 치명 이벤트 전후 고밀도 앵커 + 전체 흐름 매크로 포인트 결합 (최대 42포인트)
  const chosenIdx = new Set();
  const macroTarget = 22;
  const macroStep = Math.max(1, Math.floor(kfs.length / macroTarget));
  for (let i = 0; i < kfs.length; i += macroStep) chosenIdx.add(i);
  if (kfs.length) chosenIdx.add(kfs.length - 1);

  const anchorTimes = [];
  for (const ev of priorityEvents) {
    if (['DAMAGE_MISSILE', 'DAMAGE_GUN', 'ENERGY_STALL', 'KILL', 'SORTIE_END'].includes(ev.type)) {
      anchorTimes.push(Math.max(0, (ev.t || 0) - 3.0), ev.t || 0);
    }
  }
  for (const at of anchorTimes.slice(0, 24)) {
    if (chosenIdx.size >= 42) break;
    let bestI = 0, bestDiff = 1e9;
    for (let i = 0; i < kfs.length; i++) {
      const df = Math.abs((kfs[i].t || 0) - at);
      if (df < bestDiff) { bestDiff = df; bestI = i; }
    }
    chosenIdx.add(bestI);
  }

  const sortedIndices = Array.from(chosenIdx).sort((a, b) => a - b).slice(0, 44);
  const timeline = sortedIndices.map((idx) => {
    const kf = kfs[idx];
    const p = kf.p;
    let nearKm = 99;
    for (const e of (kf.e || [])) {
      const dk = V.dist(e.pos, p.pos) / 1000;
      if (dk < nearKm) nearKm = dk;
    }
    const agl = Math.max(0, p.pos[1] - (typeof terrainH === 'function' ? terrainH(p.pos[0], p.pos[2]) : 0));
    const rightVec = V.cross(p.u || [0, 1, 0], p.f || [0, 0, 1]);
    const bankDeg = Math.round(Math.asin(clamp(rightVec[1] || 0, -1, 1)) * R2D);
    return {
      t: kf.t,
      altM: Math.round(p.pos[1]),
      aglM: Math.round(agl),
      spdKt: Math.round(V.len(p.vel) * 1.94384),
      hpPct: Math.round(clamp((p.hp / Math.max(1, p.hpMax || 100)) * 100, 0, 100)),
      cm: p.cm || 0,
      nearEnemyKm: nearKm < 90 ? _rNum(nearKm, 1) : 50,
      enemyCount: (kf.e || []).length,
      incomingMsl: (kf.m || []).filter((m) => m.side === 1).length,
      bankDeg,
    };
  });

  const baseMeta = rec.meta || {};
  return {
    meta: {
      missionName: baseMeta.missionName || 'MISSION',
      aircraft: baseMeta.aircraft || ctx.playerSpec.name,
      difficulty: baseMeta.difficulty || 'normal',
      outcome: baseMeta.outcome || 'END',
      deathCause: baseMeta.deathCause || '',
      durationSec: dur,
      kills: baseMeta.kills || 0,
      damageTakenCount: (ctx.damageSummary.missileHits + ctx.damageSummary.gunBursts + ctx.damageSummary.specialHits) || baseMeta.damageTakenCount || 0,
      cmUsed: ctx.cmUsed || baseMeta.cmUsed || 0,
      shotsFired: baseMeta.shotsFired || 0,
      hits: baseMeta.hits || 0,
    },
    playerSpec: {
      name: ctx.playerSpec.name,
      airframeClass: ctx.playerSpec.airframeClass,
      classLabelKo: ctx.playerSpec.classLabelKo,
      bfmStyle: ctx.playerSpec.bfmStyle,
      cornerKt: ctx.playerSpec.cornerKt,
      optimalBandKt: ctx.playerSpec.optimalBandKt,
      stallWarnKt: ctx.playerSpec.stallWarnKt,
      maxKt: ctx.playerSpec.maxKt,
      hp: ctx.playerSpec.hp,
      hasBvr: ctx.playerSpec.hasBvr,
      hasTvc: ctx.playerSpec.hasTvc,
      hasStealth: ctx.playerSpec.hasStealth,
      hasEcm: ctx.playerSpec.hasEcm,
      hasHeavyArmor: ctx.playerSpec.hasHeavyArmor,
      hasRwr: ctx.playerSpec.hasRwr,
      hasMaws: ctx.playerSpec.hasMaws,
      doctrineKo: ctx.playerSpec.doctrineKo,
    },
    matchup: ctx.matchup,
    damageSummary: ctx.damageSummary,
    phaseStats,
    events: priorityEvents.map((ev) => ({
      t: ev.t,
      type: ev.type,
      detail: ev.detail,
      altM: ev.altM,
      spdKt: ev.spdKt,
      nearDistKm: ev.nearDistKm,
    })),
    timeline,
    profile: rec.profileSnapshot || (typeof AI_PROFILE !== 'undefined' ? Object.assign({}, AI_PROFILE) : {}),
  };
}

function buildLocalFallbackDebrief(rec, fallbackReason) {
  const meta = rec.meta || {};
  const kfs = rec.keyframes || [];
  const dur = Math.max(1, meta.durationSec || (kfs.length ? kfs[kfs.length - 1].t : 10));
  const ctx = _deriveReplayContext(rec);
  const events = ctx.normalizedEvents;
  const pSpec = ctx.playerSpec;
  const matchup = ctx.matchup;
  const dSum = ctx.damageSummary;
  const isSlowCraft = pSpec.airframeClass === 'SUBSONIC_ATTACKER' || pSpec.airframeClass === 'GUNSHIP';
  const bandStr = `${pSpec.optimalBandKt[0]}~${pSpec.optimalBandKt[1]}kt`;

  const mslHitEvents = events.filter((e) => e.type === 'DAMAGE_MISSILE');
  const gunHitEvents = events.filter((e) => e.type === 'DAMAGE_GUN');
  const stallEvents = events.filter((e) => e.type === 'ENERGY_STALL');
  const earlyCmEvents = events.filter((e) => e.type === 'CM_DROP' && String(e.detail || '').includes('조기'));
  const notchEvents = events.filter((e) => e.type === 'NOTCH_SUCCESS');
  const killEvents = events.filter((e) => e.type === 'KILL');

  // 비행 습관 통계 추출
  let deckFrames = 0, turnSum = 0, turnN = 0, wvrFrames = 0, bvrFrames = 0;
  for (const kf of kfs) {
    const p = kf.p;
    if (!p) continue;
    if (p.pos[1] < 1100) deckFrames++;
    const r = V.cross(p.u || [0, 1, 0], p.f || [0, 0, 1]);
    if (Math.abs(r[1]) > 0.30) { turnSum += r[1] > 0 ? 1 : -1; turnN++; }
    let near = 99999;
    for (const e of (kf.e || [])) {
      const d = V.dist(e.pos, p.pos);
      if (d < near) near = d;
    }
    if (near < 6500) wvrFrames++;
    else if (near < 38000) bvrFrames++;
  }
  const deckRatio = kfs.length ? deckFrames / kfs.length : 0.3;
  const turnBias = turnN >= 4 ? clamp(turnSum / turnN, -1, 1) : 0;

  const mistakes = [];
  const reinforcements = [];

  // 1) 미사일 피격 진단 (노칭/CM 방어 영역 — 기총 피탄과 명확히 분리!)
  for (const ev of mslHitEvents.slice(0, 2)) {
    const isIr = ev.dmgKind === 'MISSILE_IR';
    mistakes.push({
      tSec: ev.t,
      severity: 'HIGH',
      traitKey: isIr ? 'flareEarly' : 'notchSkill',
      title: isIr ? '근접 IR 미사일 방어 지연 피격' : '레이더 미사일 노칭·회피 지연 피격',
      whatHappened: `${_fmtMMSS(ev.t)} 시점(${ev.spdKt}kt, 고도 ${ev.altM}m)에서 ${ev.detail}.`,
      advice: isIr
        ? (pSpec.hasMaws
          ? 'IR 미사일 경보 시 스로틀을 잠시 줄이며 종말 접근 구간(2.5km 이내)에 맞춰 플레어를 단발 분산 사출하세요.'
          : `${pSpec.name}은(는) MAWS가 없어 IR 미사일 경보를 받을 수 없습니다. 적기가 후방 사격 위치에 들어오기 전 체크 식스로 육안 경계하고, 예방 플레어와 급선회를 미리 섞으세요.`)
        : (pSpec.hasRwr
          ? 'RWR 레이더 미사일 경보 즉시 90° 빔(노칭)으로 진입하고 채프를 2초 간격으로 분산 사출하세요.'
          : `${pSpec.name}은(는) RWR가 없어 레이더 미사일 경보를 받을 수 없습니다. 적기 기수 방향과 거리를 육안·전술맵으로 확인해 사거리 진입 전에 빔 기동과 예방 채프를 준비하세요.`),
    });
  }
  if (dSum.missileHits > 0) {
    reinforcements.push({
      traitKey: 'notchSkill',
      targetValue: clamp(0.28 + notchEvents.length * 0.10 - dSum.missileHits * 0.08, 0.15, 0.55),
      reason: `미사일 피격 ${dSum.missileHits}회(${dSum.missileDmg}HP) — 미사일 방어 타이밍 보강`,
    });
  }

  // 2) 기총 연사 버스트 피격 진단 (기총 사선 노출/근접 롤 전환 영역 — 노칭 실패로 오판하지 않음)
  if (gunHitEvents.length > 0) {
    const ev = gunHitEvents[0];
    mistakes.push({
      tSec: ev.t,
      severity: dSum.gunDmg >= 100 ? 'HIGH' : 'MED',
      traitKey: 'tunnelVision',
      title: '근접 기총 교전 중 적 사선 정면 노출',
      whatHappened: `${_fmtMMSS(ev.t)} 근접전(${ev.spdKt}kt, 거리 ${ev.nearDistKm}km)에서 ${ev.detail}.`,
      advice: isSlowCraft
        ? `${pSpec.name}의 최적 저속 선회 대역(${bandStr})을 유지하되, 교차 직전 반전 기동을 피하고 깊은 뱅크를 유지해 적 기총 리드각을 깨세요.`
        : '근접 교차 구간에서 평면 정면 노출을 피하고, 수직 배럴롤·평면 외 기동으로 적 기총 사선을 벗어나세요.',
    });
  }

  // 3) 기체 맞춤형 에너지 실속 진단 (저속기 정상 기동은 제외)
  if (stallEvents.length > 0) {
    const ev = stallEvents[0];
    mistakes.push({
      tSec: ev.t,
      severity: 'HIGH',
      traitKey: 'circlePref',
      title: `${pSpec.name} 한계 저속·실속 구간 진입`,
      whatHappened: `${_fmtMMSS(ev.t)}에 속도가 ${ev.spdKt}kt까지 하락해 기체 양력 한계(${pSpec.stallWarnKt}kt)에 진입했습니다.`,
      advice: `기수를 잠시 낮춰(언로드) ${pSpec.name}의 적정 전투 속도 대역(${bandStr})을 회복한 뒤 다시 기동을 이어가세요.`,
    });
    reinforcements.push({
      traitKey: 'circlePref',
      targetValue: isSlowCraft ? -0.45 : -0.75,
      reason: `실제 실속 한계 진입 ${stallEvents.length}회 감지`,
    });
  }

  // 4) 조기 CM 남발 진단
  if (earlyCmEvents.length >= 2) {
    const ev = earlyCmEvents[0];
    mistakes.push({
      tSec: ev.t,
      severity: 'MED',
      traitKey: 'flareEarly',
      title: '미사일 위협 외 구간 조기 CM 소모',
      whatHappened: `${_fmtMMSS(ev.t)} 등 총 ${earlyCmEvents.length}회 미사일 위협이 없거나 원거리(3.4km 밖)일 때 CM을 사출했습니다.`,
      advice: '기총 교전 중에는 플레어가 무효하므로 사출을 멈추고, 실제 미사일 종말 접근(2.8km 이내)에 맞춰 절약 투하하세요.',
    });
    reinforcements.push({
      traitKey: 'flareEarly',
      targetValue: 0.80,
      reason: `조기/비위협 CM 소모 ${earlyCmEvents.length}회 감지`,
    });
  }

  // 5) 선회 편향 / 저공 습관 보강
  if (Math.abs(turnBias) >= 0.38 && mistakes.length < 4) {
    const sideStr = turnBias > 0 ? '좌선회' : '우선회';
    mistakes.push({
      tSec: _rNum(dur * 0.45, 1),
      severity: 'MED',
      traitKey: 'turnBias',
      title: `반복적인 ${sideStr} 편향 기동 노출`,
      whatHappened: `교전 중 뱅크 기동의 ${Math.round(Math.abs(turnBias) * 100)}%가 ${sideStr}에 집중되었습니다.`,
      advice: '예측 가능한 선회 방향은 OMEGA 측면 매복기(FLANKER)의 사각 포위에 노출됩니다. 좌/우 전환을 섞어 주세요.',
    });
    reinforcements.push({
      traitKey: 'turnBias',
      targetValue: _rNum(turnBias, 2),
      reason: `일관된 ${sideStr} 편향 패턴 감지`,
    });
  }

  if (mistakes.length === 0) {
    const refT = killEvents.length ? killEvents[0].t : _rNum(dur * 0.5, 1);
    mistakes.push({
      tSec: refT,
      severity: 'MED',
      traitKey: wvrFrames > bvrFrames ? 'aggression' : 'notchSkill',
      title: `${pSpec.name} 기체 특성을 살린 안정적 교전 운영`,
      whatHappened: `치명적 실속이나 다중 미사일 피격 없이 ${meta.kills || 0}기 격추(${matchup.labelKo})를 달성했습니다.`,
      advice: isSlowCraft
        ? `${pSpec.name}의 저속 선회 반경(${bandStr})과 중장갑·화력 우위를 활용해 적 고속기를 근접 원서클로 끌어들이는 운영을 유지하세요.`
        : 'OMEGA 다수 편대 상대로는 Fox-3 발사 직후 45° F-Pole 크랭크와 사각 경계를 병행하세요.',
    });
  }

  // 언더독 승리 가산점 반영
  const underdogWinBonus = (meta.outcome === 'WIN')
    ? (matchup.tier === 'EXTREME_UNDERDOG' ? 14 : matchup.tier === 'UNDERDOG' ? 8 : matchup.tier === 'SLIGHT_UNDERDOG' ? 4 : 0)
    : 0;
  const accRate = meta.shotsFired > 0 ? meta.hits / meta.shotsFired : 0.55;
  const bvr = Math.round(clamp(
    (pSpec.noRadar ? 70 : 58) + accRate * 26 + (meta.outcome === 'WIN' ? 10 : -8) - dSum.missileHits * 8 + underdogWinBonus * 0.4,
    25, 98,
  ));
  const bfm = Math.round(clamp(
    70 + (meta.kills || 0) * 5 + underdogWinBonus - stallEvents.length * 10 - (meta.outcome === 'LOSE' ? 12 : 0),
    25, 99,
  ));
  const defense = Math.round(clamp(
    78 + notchEvents.length * 7 - dSum.missileHits * 15 - dSum.gunBursts * 6 - earlyCmEvents.length * 5,
    20, 98,
  ));
  const awareness = Math.round(clamp(
    74 + (meta.outcome === 'WIN' ? 12 : -10) + underdogWinBonus * 0.5 - dSum.missileHits * 10 - dSum.gunBursts * 5,
    25, 98,
  ));
  const avg = (bvr + bfm + defense + awareness) / 4;
  const grade = meta.outcome === 'WIN'
    ? (avg >= 86 ? 'S' : avg >= 75 ? 'A' : avg >= 62 ? 'B' : 'C')
    : (avg >= 68 ? 'B' : avg >= 52 ? 'C' : 'D');

  const matchupTag = matchup.enemySummary ? `${pSpec.name} vs ${matchup.enemySummary} (${matchup.labelKo})` : pSpec.name;
  const summary = meta.outcome === 'WIN'
    ? `[${matchupTag}] ${_fmtMMSS(dur)} 만에 ${meta.kills || 0}기 격추로 임무를 완수했습니다(미사일 피격 ${dSum.missileHits}회 · 기총 교전 피격 ${dSum.gunBursts}회). ${dSum.missileHits ? '초기 미사일 회피 타이밍' : dSum.gunBursts ? '근접 기총 교차 사선 회피' : '기체 최적 속도 대역 유지'}만 다듬으면 완벽한 S등급 교전이 가능합니다.`
    : `[${matchupTag}] ${_fmtMMSS(dur)} 시점에 임무가 종료되었습니다(${meta.deathCause || '피격'}). 미사일 피격 ${dSum.missileHits}회·기총 교전 ${dSum.gunBursts}회 시점을 클릭해 3초 전 기동을 복기하세요.`;

  return {
    source: 'local-fallback',
    fallbackReason: fallbackReason || '로컬 전술 엔진으로 분석했습니다.',
    matchupBanner: matchupTag,
    grade,
    scores: { bvr, bfm, defense, awareness },
    summary,
    mistakes: mistakes.slice(0, 5),
    profileReinforcements: reinforcements.slice(0, 4),
  };
}

function abortActiveReplayDebrief() {
  if (REPLAY_UI.aiAbortCtrl) {
    try { REPLAY_UI.aiAbortCtrl.abort(); } catch (_) {}
    REPLAY_UI.aiAbortCtrl = null;
  }
}

async function requestReplayAiDebrief(rec, forceRetry) {
  if (!rec) return null;
  if (rec.debrief && !forceRetry) {
    REPLAY_UI.loadingAi = false;
    REPLAY_UI.aiStage = 'done';
    REPLAY_UI.aiStageLabel = '';
    REPLAY_UI.aiError = rec.debrief.fallbackReason || '';
    return rec.debrief;
  }

  abortActiveReplayDebrief();
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  REPLAY_UI.aiAbortCtrl = ctrl;
  REPLAY_UI.loadingAi = true;
  REPLAY_UI.aiStage = 'compressing';
  REPLAY_UI.aiStageLabel = '기체 상성·핵심 교전 구간 압축 중...';
  REPLAY_UI.aiStartMs = Date.now();
  REPLAY_UI.aiStreamChars = 0;
  REPLAY_UI.aiError = '';

  let debrief = null;
  let aborted = false;
  try {
    const payload = compressReplayForAi(rec);
    const matchupTag = payload.matchup && payload.matchup.enemySummary
      ? `${payload.playerSpec.name} vs ${payload.matchup.enemySummary} (${payload.matchup.labelKo})`
      : payload.playerSpec.name;

    REPLAY_UI.aiStage = 'connecting';
    REPLAY_UI.aiStageLabel = 'Gemini 4 Hydrogen 전용 분석 채널 연결 중...';

    const res = await fetch('/api/ai/debrief-replay', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'text/event-stream, application/json',
      },
      body: JSON.stringify(payload),
      signal: ctrl ? ctrl.signal : undefined,
    });

    const ct = (res.headers.get('content-type') || '').toLowerCase();
    if (ct.includes('text/event-stream') && res.body && typeof res.body.getReader === 'function') {
      const reader = res.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buf = '';
      let sseError = '';

      const processBlock = (rawBlock) => {
        const lines = rawBlock.split('\n');
        let evName = 'message';
        const dataLines = [];
        for (const ln of lines) {
          if (!ln || ln.startsWith(':')) continue;
          if (ln.startsWith('event:')) evName = ln.slice(6).trim();
          else if (ln.startsWith('data:')) dataLines.push(ln.slice(5).trim());
        }
        if (!dataLines.length) return;
        let dataObj = null;
        try {
          dataObj = JSON.parse(dataLines.join('\n'));
        } catch (_) {
          if (evName === 'result') sseError = 'Gemini 최종 리포트 JSON 파싱에 실패했습니다.';
          return;
        }

        if (evName === 'stage') {
          REPLAY_UI.aiStage = dataObj.stage || 'thinking';
          REPLAY_UI.aiStageLabel = dataObj.label || 'Gemini 4 Hydrogen 심층 분석 중...';
        } else if (evName === 'progress') {
          if (dataObj.stage) REPLAY_UI.aiStage = dataObj.stage;
          if (dataObj.label) REPLAY_UI.aiStageLabel = dataObj.label;
          if (typeof dataObj.chars === 'number') REPLAY_UI.aiStreamChars = dataObj.chars;
        } else if (evName === 'result') {
          debrief = dataObj;
          if (!debrief.matchupBanner) debrief.matchupBanner = matchupTag;
        } else if (evName === 'error') {
          sseError = dataObj.detail || dataObj.error || 'Gemini 분석 스트림 오류';
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        buf = buf.replace(/\r\n/g, '\n');
        let idx;
        while ((idx = buf.indexOf('\n\n')) !== -1) {
          const block = buf.slice(0, idx);
          buf = buf.slice(idx + 2);
          if (block.trim()) processBlock(block);
        }
      }
      buf += decoder.decode();
      buf = buf.replace(/\r\n/g, '\n');
      for (const rem of buf.split('\n\n')) {
        if (rem.trim()) processBlock(rem);
      }

      if (!debrief) {
        throw new Error(sseError || 'Gemini 스트림에서 최종 리포트를 수신하지 못했습니다.');
      }
    } else {
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body.detail || body.error || `HTTP ${res.status}`);
      }
      debrief = body;
      if (!debrief.matchupBanner) debrief.matchupBanner = matchupTag;
    }
  } catch (err) {
    if (err && err.name === 'AbortError') {
      aborted = true;
    } else {
      const reason = err instanceof Error ? err.message : '서버 연결 오류';
      REPLAY_UI.aiError = reason;
      debrief = buildLocalFallbackDebrief(rec, reason);
    }
  } finally {
    if (REPLAY_UI.aiAbortCtrl === ctrl) {
      REPLAY_UI.aiAbortCtrl = null;
    }
  }

  if (aborted) {
    REPLAY_UI.loadingAi = false;
    return null;
  }

  rec.debrief = debrief;

  // 핵심 실수를 APEX/OMEGA 성향 프로필에 1.6x 강화 가중치로 1회만(멱등) 반영
  if (!rec.appliedToProfile && debrief && Array.isArray(debrief.profileReinforcements) && debrief.profileReinforcements.length) {
    if (typeof applyReplayMistakeReinforcement === 'function') {
      const changes = applyReplayMistakeReinforcement(debrief.profileReinforcements);
      rec.appliedToProfile = true;
      rec.appliedChanges = changes;
    }
  }

  if (typeof updateSortieReplayDebrief === 'function') {
    updateSortieReplayDebrief(rec.id, rec.debrief, rec.appliedToProfile, rec.appliedChanges).catch(() => {});
  }
  REPLAY_UI.loadingAi = false;
  REPLAY_UI.aiStage = 'done';
  REPLAY_UI.aiStageLabel = '';
  return debrief;
}

// =====================================================================
// 4. 3D 리플레이 & AI 심층 코칭 스튜디오 상태 제어
// =====================================================================
async function openReplayStudio(recordOrId, fromHangar) {
  let rec = null;
  if (typeof recordOrId === 'string') {
    rec = typeof loadSortieReplay === 'function' ? await loadSortieReplay(recordOrId) : null;
  } else {
    rec = recordOrId;
  }
  if (!rec || !rec.keyframes || !rec.keyframes.length) return false;

  REPLAY_UI.active = true;
  REPLAY_UI.fromHangar = !!fromHangar;
  REPLAY_UI.archiveOpen = false;
  REPLAY_UI.record = rec;
  REPLAY_UI.playT = 0;
  REPLAY_UI.paused = false;
  REPLAY_UI.speed = 1.0;
  REPLAY_UI.viewMode = '3d';
  REPLAY_UI.camMode = 'chase';
  REPLAY_UI.mapZoom = 1.0;
  REPLAY_UI.selectedMistakeIdx = -1;
  REPLAY_UI.panelScroll = 0;
  REPLAY_UI.scrollMax = 0;
  REPLAY_UI.draggingScrub = false;
  REPLAY_UI.draggingScroll = false;
  if (typeof CAM !== 'undefined') CAM.init = false;

  requestReplayAiDebrief(rec, false);
  return true;
}

function closeReplayStudio() {
  abortActiveReplayDebrief();
  REPLAY_UI.active = false;
  REPLAY_UI.loadingAi = false;
  REPLAY_UI.draggingScrub = false;
  REPLAY_UI.draggingScroll = false;
  if (typeof CAM !== 'undefined') CAM.init = false;
}

function stepReplayStudio(dt) {
  if (!REPLAY_UI.active || !REPLAY_UI.record) return;
  const kfs = REPLAY_UI.record.keyframes || [];
  const maxT = kfs.length ? (kfs[kfs.length - 1].t || 1) : 1;
  if (!REPLAY_UI.paused && !REPLAY_UI.draggingScrub) {
    REPLAY_UI.playT += dt * REPLAY_UI.speed;
    if (REPLAY_UI.playT >= maxT) {
      REPLAY_UI.playT = maxT;
      REPLAY_UI.paused = true;
    }
  }
}

function jumpReplayToMistake(idx) {
  const rec = REPLAY_UI.record;
  if (!rec || !rec.debrief || !rec.debrief.mistakes || !rec.debrief.mistakes[idx]) return;
  const m = rec.debrief.mistakes[idx];
  REPLAY_UI.selectedMistakeIdx = idx;
  REPLAY_UI.playT = Math.max(0, (Number(m.tSec) || 0) - 3.0);
  REPLAY_UI.paused = false;
  if (typeof CAM !== 'undefined') CAM.init = false;
  if (typeof beep === 'function') beep(740, 0.05, 0.03);
}

// =====================================================================
// 5. 3D 뷰포트 & 2D 전술 탑다운 뷰 렌더러 + AI 코칭 패널
// =====================================================================
function _renderReplay3DViewport(ctx, rec, Wp, x, y, w, h) {
  const savedVW = VW, savedVH = VH, savedFocal = FOCAL;
  const savedM3 = typeof MISSION3_ACTIVE !== 'undefined' ? MISSION3_ACTIVE : false;
  const savedM4 = typeof MISSION4_ACTIVE !== 'undefined' ? MISSION4_ACTIVE : false;
  const savedM45 = typeof MISSION45_ACTIVE !== 'undefined' ? MISSION45_ACTIVE : false;

  const tf = (rec.meta && rec.meta.terrainFlags) || {};
  if (typeof MISSION3_ACTIVE !== 'undefined') MISSION3_ACTIVE = !!tf.m3;
  if (typeof MISSION4_ACTIVE !== 'undefined') MISSION4_ACTIVE = !!tf.m4;
  if (typeof MISSION45_ACTIVE !== 'undefined') MISSION45_ACTIVE = !!tf.m45;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(x, y);

  VW = w;
  VH = h;
  FOCAL = VH * 1.25;

  try {
    updateCamera(Wp, REPLAY_UI.camMode, 1 / 60, { lookYaw: 0, lookPitch: 0 });
    const pal = typeof computeSkyPalette === 'function'
      ? computeSkyPalette(Wp)
      : { top: [65, 115, 185], hor: [160, 198, 232], fog: [195, 218, 238], lightMul: 1 };
    const grad = ctx.createLinearGradient(0, 0, 0, VH);
    grad.addColorStop(0, `rgb(${pal.top[0]},${pal.top[1]},${pal.top[2]})`);
    grad.addColorStop(0.55, `rgb(${pal.hor[0]},${pal.hor[1]},${pal.hor[2]})`);
    grad.addColorStop(1, `rgb(${pal.fog[0]},${pal.fog[1]},${pal.fog[2]})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VW, VH);

    drawTerrain(ctx, Wp);
    drawWorld(ctx, Wp);

    // 3D 리플레이 경량 전술 HUD 마커 (적기 다이아몬드 + 역할 배지 + 미사일 경고)
    const P = Wp.player;
    for (const e of Wp.escorts) {
      const s = proj(e.pos);
      if (!s || s[0] < -40 || s[0] > VW + 40 || s[1] < -40 || s[1] > VH + 40) continue;
      const dKm = (V.dist(e.pos, P.pos) / 1000).toFixed(1);
      const roleTag = e.apex && e.apex.role ? ` [${e.apex.role}${e.apex.emcon ? '·EMCON' : ''}]` : '';
      const col = e.ace ? '#ff55aa' : '#ff6b57';
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(s[0], s[1] - 9); ctx.lineTo(s[0] + 9, s[1]);
      ctx.lineTo(s[0], s[1] + 9); ctx.lineTo(s[0] - 9, s[1]);
      ctx.closePath();
      ctx.stroke();
      txtFit(ctx, `${e.ace ? e.ace.toUpperCase() : 'F-' + e.code} ${dKm}km${roleTag}`, s[0], s[1] - 13, 190, col, 'center', 10.5, 8.5);
    }

    // 경량 리플레이 비행 계기 오버레이
    const pSpdKt = Math.round(V.len(P.vel) * 1.94384);
    const pAltM = Math.round(P.pos[1]);
    const pAglM = Math.max(0, Math.round(P.pos[1] - terrainH(P.pos[0], P.pos[2])));
    const incMsl = Wp.missiles.filter((m) => m.owner !== P).length;
    drawChamferBox(ctx, 12, 12, 236, 62, 'rgba(6, 16, 14, 0.76)', 'rgba(125, 255, 138, 0.5)', 6, 1.2);
    txtFit(ctx, `3D REPLAY · ${REPLAY_UI.camMode === 'cockpit' ? 'COCKPIT' : 'CHASE'} VIEW`, 22, 28, 216, '#7dff8a', 'left', 11, 8.5);
    txtFit(ctx, `SPD ${pSpdKt}kt  |  ALT ${pAltM}m (AGL ${pAglM}m)`, 22, 46, 216, '#e8f6ee', 'left', 11, 8.5);
    txtFit(ctx, `HP ${P.hp}/${P.hpMax}  |  CM ${P.st.cm}  |  적 미사일 ${incMsl}`, 22, 62, 216, incMsl > 0 ? '#ff6a5a' : '#8de4ff', 'left', 10.5, 8.5);

    if (Wp.omegaCmdSnap && Wp.omegaCmdSnap.dir) {
      drawChamferBox(ctx, VW - 276, 12, 264, 44, 'rgba(28, 10, 32, 0.80)', '#e066ff', 6, 1.2);
      const rawSt = Wp.omegaCmdSnap.st;
      const stLabel = (rawSt === 'LOCAL_TAC' || rawSt === 'FALLBACK' || !rawSt) ? 'TAC CMD' : rawSt;
      txtFit(ctx, `OMEGA AWACS [${Wp.omegaCmdSnap.dir}] (${stLabel})`, VW - 266, 28, 244, '#f0a6ff', 'left', 10.5, 8.5);
      txtFit(ctx, Wp.omegaCmdSnap.call || '', VW - 266, 44, 244, '#f8dcff', 'left', 10, 8);
    }
  } finally {
    ctx.restore();
    VW = savedVW;
    VH = savedVH;
    FOCAL = savedFocal;
    if (typeof MISSION3_ACTIVE !== 'undefined') MISSION3_ACTIVE = savedM3;
    if (typeof MISSION4_ACTIVE !== 'undefined') MISSION4_ACTIVE = savedM4;
    if (typeof MISSION45_ACTIVE !== 'undefined') MISSION45_ACTIVE = savedM45;
  }
}

function _renderReplay2DViewport(ctx, rec, Wp, x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  ctx.fillStyle = '#061116';
  ctx.fillRect(x, y, w, h);

  const P = Wp.player;
  const cx = x + w * 0.5, cy = y + h * 0.5;
  const kfs = rec.keyframes || [];

  // 현재 교전 범위 자동 스케일링 (플레이어 중심)
  let maxSpan = 14000;
  for (const e of Wp.escorts) {
    const d = Math.hypot(e.pos[0] - P.pos[0], e.pos[2] - P.pos[2]);
    if (d > maxSpan && d < 65000) maxSpan = d * 1.25;
  }
  const rangeM = clamp(maxSpan / (REPLAY_UI.mapZoom || 1), 4000, 75000);
  const scale = Math.min(w, h) * 0.44 / rangeM;
  const toMap = (pos) => [cx + (pos[0] - P.pos[0]) * scale, cy - (pos[2] - P.pos[2]) * scale];

  // 거리 동심원 & 그리드
  ctx.strokeStyle = 'rgba(70, 175, 130, 0.16)';
  ctx.lineWidth = 1;
  for (let rFrac = 0.25; rFrac <= 1.0; rFrac += 0.25) {
    const rr = Math.min(w, h) * 0.44 * rFrac;
    ctx.beginPath();
    ctx.arc(cx, cy, rr, 0, Math.PI * 2);
    ctx.stroke();
    txtFit(ctx, `${(rangeM * rFrac / 1000).toFixed(0)}km`, cx + 4, cy - rr + 11, 60, 'rgba(130,210,170,0.65)', 'left', 9.5, 8);
  }
  ctx.beginPath();
  ctx.moveTo(x, cy); ctx.lineTo(x + w, cy);
  ctx.moveTo(cx, y); ctx.lineTo(cx, y + h);
  ctx.stroke();

  // 플레이어 전체 비행 궤적 (현재 시각까지)
  ctx.strokeStyle = 'rgba(110, 255, 155, 0.72)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  let started = false;
  for (const kf of kfs) {
    if (kf.t > Wp.t + 0.05) break;
    const pt = toMap(kf.p.pos);
    if (!started) { ctx.moveTo(pt[0], pt[1]); started = true; }
    else ctx.lineTo(pt[0], pt[1]);
  }
  ctx.stroke();

  // 적기별 최근 궤적 (최대 25초)
  const enemyTrails = new Map();
  const trailStart = Math.max(0, Wp.t - 25);
  for (const kf of kfs) {
    if (kf.t < trailStart || kf.t > Wp.t + 0.05) continue;
    for (const e of (kf.e || [])) {
      if (!enemyTrails.has(e.id)) enemyTrails.set(e.id, []);
      enemyTrails.get(e.id).push(e.pos);
    }
  }
  ctx.strokeStyle = 'rgba(255, 105, 85, 0.48)';
  ctx.lineWidth = 1.4;
  for (const pts of enemyTrails.values()) {
    if (pts.length < 2) continue;
    ctx.beginPath();
    pts.forEach((p, idx) => {
      const mp = toMap(p);
      if (idx === 0) ctx.moveTo(mp[0], mp[1]);
      else ctx.lineTo(mp[0], mp[1]);
    });
    ctx.stroke();
  }

  // 활성 미사일
  for (const m of Wp.missiles) {
    const mp = toMap(m.pos);
    const col = m.owner === P ? '#55e0ff' : '#ff4055';
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(mp[0], mp[1], 3.5, 0, Math.PI * 2);
    ctx.fill();
    const vn = V.norm(m.vel) || [0, 0, 1];
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(mp[0], mp[1]);
    ctx.lineTo(mp[0] - vn[0] * 14, mp[1] + vn[2] * 14);
    ctx.stroke();
  }

  // 적기 아이콘 + 헤딩 화살표 + 역할/고도 라벨
  for (const e of Wp.escorts) {
    const ep = toMap(e.pos);
    const col = e.ace ? '#ff55bb' : '#ff6b57';
    const ang = Math.atan2(e.f[0], e.f[2]);
    ctx.save();
    ctx.translate(ep[0], ep[1]);
    ctx.rotate(ang);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, -8); ctx.lineTo(6, 6); ctx.lineTo(0, 3); ctx.lineTo(-6, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    const roleStr = e.apex && e.apex.role ? `[${e.apex.role}${e.apex.emcon ? '·EM' : ''}] ` : '';
    txtFit(ctx, `${roleStr}${Math.round(e.pos[1])}m`, ep[0] + 10, ep[1] + 4, 130, col, 'left', 10, 8);
  }

  // 플레이어 기체 중심 아이콘 + 기수선
  const pAng = Math.atan2(P.f[0], P.f[2]);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(pAng);
  ctx.fillStyle = '#7dff8a';
  ctx.beginPath();
  ctx.moveTo(0, -10); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  drawChamferBox(ctx, x + 12, y + 12, 250, 46, 'rgba(6, 18, 22, 0.85)', '#5cf', 6, 1.2);
  txtFit(ctx, `2D TACTICAL TOP-DOWN · 반경 ${(rangeM / 1000).toFixed(1)}km`, x + 22, y + 28, 230, '#8de4ff', 'left', 11, 8.5);
  txtFit(ctx, `SPD ${Math.round(V.len(P.vel) * 1.94384)}kt · ALT ${Math.round(P.pos[1])}m · HP ${P.hp}/${P.hpMax}`, x + 22, y + 46, 230, '#e8f6ee', 'left', 10.5, 8.5);

  ctx.restore();
}

function renderReplayStudio(ctx, view) {
  if (!REPLAY_UI.active || !REPLAY_UI.record) return;
  VW = view.w;
  VH = view.h;
  REPLAY_UI.hits = [];

  const rec = REPLAY_UI.record;
  const meta = rec.meta || {};
  const kfs = rec.keyframes || [];
  const maxT = kfs.length ? Math.max(0.5, kfs[kfs.length - 1].t || 1) : 1;
  const Wp = buildReplayWorldProxy(rec, REPLAY_UI.playT);

  // 배경
  ctx.fillStyle = '#040a0d';
  ctx.fillRect(0, 0, VW, VH);

  // 1) 상단 헤더 바 (48px)
  const topH = 48;
  drawChamferBox(ctx, 10, 8, VW - 20, topH - 6, 'rgba(8, 20, 18, 0.96)', 'rgba(125, 255, 138, 0.5)', 8, 1.5);
  const resTag = meta.outcome === 'WIN' ? 'CLEAR' : 'FAILED';
  const resCol = meta.outcome === 'WIN' ? '#7dff8a' : '#ff6a5a';
  const titleStr = `3D REPLAY & AI DEBRIEF // ${meta.missionName || 'SORTIE'} · ${meta.aircraft || 'JET'} · [${meta.difficultyName || 'NORMAL'}] · ${resTag}`;

  // 우측 헤더 컨트롤 버튼들
  const closeW = 92, viewW = 128, camW = 112, hBtnH = 26, hBtnY = 16;
  const closeX = VW - 18 - closeW;
  const viewX = closeX - viewW - 8;
  const camX = viewX - camW - 8;

  txtFit(ctx, titleStr, 22, 34, Math.max(200, camX - 32), resCol, 'left', 14.5, 9.5);

  drawChamferBox(ctx, camX, hBtnY, camW, hBtnH, REPLAY_UI.viewMode === '3d' ? 'rgba(22, 55, 68, 0.92)' : 'rgba(20, 26, 28, 0.65)', REPLAY_UI.viewMode === '3d' ? '#6cf' : '#455', 5, 1.3);
  txtFit(ctx, REPLAY_UI.camMode === 'chase' ? '[V] 3인칭 체이스' : '[V] 1인칭 콕핏', camX + camW / 2, hBtnY + 17, camW - 10, REPLAY_UI.viewMode === '3d' ? '#8de4ff' : '#788', 'center', 10.5, 8.5);
  if (REPLAY_UI.viewMode === '3d') REPLAY_UI.hits.push({ x: camX, y: hBtnY, w: camW, h: hBtnH, act: 'toggleCam' });

  drawChamferBox(ctx, viewX, hBtnY, viewW, hBtnH, REPLAY_UI.viewMode === '2d' ? 'rgba(42, 72, 95, 0.95)' : 'rgba(22, 50, 42, 0.9)', '#7dff8a', 5, 1.4);
  txtFit(ctx, REPLAY_UI.viewMode === '3d' ? '[M] 2D 전술맵 보기' : '[M] 3D 시점 복귀', viewX + viewW / 2, hBtnY + 17, viewW - 10, '#e8fff0', 'center', 10.5, 8.5);
  REPLAY_UI.hits.push({ x: viewX, y: hBtnY, w: viewW, h: hBtnH, act: 'toggleView' });

  drawChamferBox(ctx, closeX, hBtnY, closeW, hBtnH, 'rgba(72, 24, 28, 0.92)', '#ff6a5a', 5, 1.4);
  txtFit(ctx, '[ESC] 닫기', closeX + closeW / 2, hBtnY + 17, closeW - 10, '#ffd0cc', 'center', 11, 8.5);
  REPLAY_UI.hits.push({ x: closeX, y: hBtnY, w: closeW, h: hBtnH, act: 'close' });

  // 2) 메인 영역 분할 (좌 65% 뷰포트 + 타임라인 / 우 35% AI 심층 코칭 패널)
  const mainY = topH + 10;
  const mainH = VH - mainY - 12;
  const panelW = clamp(Math.floor(VW * 0.34), 320, 460);
  const leftW = VW - panelW - 30;
  const leftX = 10;
  const rightX = leftX + leftW + 10;

  const ctrlH = 74;
  const vpH = Math.max(200, mainH - ctrlH - 8);

  // 좌측 3D / 2D 뷰포트 프레임
  drawChamferBox(ctx, leftX, mainY, leftW, vpH, '#050c10', 'rgba(100, 210, 155, 0.5)', 8, 1.5);
  if (Wp) {
    if (REPLAY_UI.viewMode === '3d') {
      _renderReplay3DViewport(ctx, rec, Wp, leftX + 2, mainY + 2, leftW - 4, vpH - 4);
    } else {
      _renderReplay2DViewport(ctx, rec, Wp, leftX + 2, mainY + 2, leftW - 4, vpH - 4);
    }
  }

  // 선택된 실수 시점 근접 시 뷰포트 하단 중앙에 코칭 배너 표시
  const deb = rec.debrief;
  if (deb && deb.mistakes && deb.mistakes.length) {
    const activeM = deb.mistakes.find((m) => Math.abs(REPLAY_UI.playT - (m.tSec || 0)) <= 3.2);
    if (activeM) {
      const bw = Math.min(leftW - 36, 560), bh = 46;
      const bx = leftX + (leftW - bw) / 2, by = mainY + vpH - bh - 12;
      drawChamferBox(ctx, bx, by, bw, bh, 'rgba(38, 12, 16, 0.88)', activeM.severity === 'HIGH' ? '#ff5a5a' : '#ffd24a', 6, 1.5);
      txtFit(ctx, `⚠ [${_fmtMMSS(activeM.tSec)}] ${activeM.title}`, bx + 12, by + 17, bw - 24, activeM.severity === 'HIGH' ? '#ff9080' : '#ffd24a', 'left', 11.5, 8.5);
      txtFit(ctx, activeM.advice || activeM.whatHappened || '', bx + 12, by + 35, bw - 24, '#fff2dc', 'left', 10.5, 8);
    }
  }

  // 3) 좌측 하단 타임라인 스크러버 & 재생 컨트롤
  const ctrlY = mainY + vpH + 8;
  drawChamferBox(ctx, leftX, ctrlY, leftW, ctrlH, 'rgba(8, 18, 22, 0.94)', 'rgba(95, 195, 145, 0.45)', 8, 1.4);

  const barX = leftX + 16, barY = ctrlY + 18, barW = leftW - 32, barH = 14;
  REPLAY_UI.scrubRect = { x: barX, y: barY - 6, w: barW, h: barH + 12 };
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(barX, barY, barW, barH);
  const prog = clamp(REPLAY_UI.playT / maxT, 0, 1);
  ctx.fillStyle = '#5cf';
  ctx.fillRect(barX, barY, barW * prog, barH);

  // 이벤트 핀 (격추=초록, 실속=노랑, 미사일피격=빨강, 기총피격=주황)
  for (const ev of (rec.events || [])) {
    if (!['KILL', 'DAMAGE_MISSILE', 'DAMAGE_GUN', 'DAMAGE_TAKEN', 'ENERGY_STALL'].includes(ev.type)) continue;
    const px = barX + clamp(ev.t / maxT, 0, 1) * barW;
    ctx.fillStyle = ev.type === 'KILL'
      ? '#7dff8a'
      : ev.type === 'DAMAGE_MISSILE' || ev.type === 'DAMAGE_TAKEN'
        ? '#ff4a4a'
        : ev.type === 'DAMAGE_GUN'
          ? '#ff9248'
          : '#ffd24a';
    ctx.fillRect(px - 1.5, barY - 4, 3, barH + 8);
  }
  // AI 판정 실수 마커 (마젠타 삼각형)
  if (deb && deb.mistakes) {
    deb.mistakes.forEach((m, idx) => {
      const px = barX + clamp((m.tSec || 0) / maxT, 0, 1) * barW;
      ctx.fillStyle = REPLAY_UI.selectedMistakeIdx === idx ? '#fff' : '#ff66cc';
      ctx.beginPath();
      ctx.moveTo(px, barY - 8); ctx.lineTo(px - 5, barY - 1); ctx.lineTo(px + 5, barY - 1);
      ctx.closePath();
      ctx.fill();
    });
  }
  // 재생 헤드
  const headX = barX + barW * prog;
  ctx.fillStyle = '#fff';
  ctx.fillRect(headX - 2, barY - 5, 4, barH + 10);
  REPLAY_UI.hits.push({ x: barX, y: barY - 8, w: barW, h: barH + 16, act: 'scrub', barX, barW });

  // 하단 재생 버튼 줄
  const bY = ctrlY + 40, bH = 24;
  let bx = leftX + 16;
  const playW = 98;
  drawChamferBox(ctx, bx, bY, playW, bH, 'rgba(30, 72, 58, 0.92)', '#7dff8a', 5, 1.3);
  txtFit(ctx, REPLAY_UI.paused ? '▶ [Space] 재생' : '⏸ [Space] 정지', bx + playW / 2, bY + 16, playW - 8, '#fff', 'center', 10.5, 8.5);
  REPLAY_UI.hits.push({ x: bx, y: bY, w: playW, h: bH, act: 'togglePause' });
  bx += playW + 8;

  const rwW = 62;
  drawChamferBox(ctx, bx, bY, rwW, bH, 'rgba(22, 42, 54, 0.9)', '#6cf', 5, 1.2);
  txtFit(ctx, '⏪ -5초', bx + rwW / 2, bY + 16, rwW - 8, '#cfefff', 'center', 10.5, 8.5);
  REPLAY_UI.hits.push({ x: bx, y: bY, w: rwW, h: bH, act: 'seekRel', delta: -5 });
  bx += rwW + 6;

  drawChamferBox(ctx, bx, bY, rwW, bH, 'rgba(22, 42, 54, 0.9)', '#6cf', 5, 1.2);
  txtFit(ctx, '⏩ +5초', bx + rwW / 2, bY + 16, rwW - 8, '#cfefff', 'center', 10.5, 8.5);
  REPLAY_UI.hits.push({ x: bx, y: bY, w: rwW, h: bH, act: 'seekRel', delta: 5 });
  bx += rwW + 8;

  const spdW = 78;
  drawChamferBox(ctx, bx, bY, spdW, bH, 'rgba(48, 36, 68, 0.9)', '#e066ff', 5, 1.2);
  txtFit(ctx, `배속 ${REPLAY_UI.speed}x`, bx + spdW / 2, bY + 16, spdW - 8, '#f0c8ff', 'center', 10.5, 8.5);
  REPLAY_UI.hits.push({ x: bx, y: bY, w: spdW, h: bH, act: 'cycleSpeed' });
  bx += spdW + 12;

  txtFit(ctx, `${_fmtMMSS(REPLAY_UI.playT)} / ${_fmtMMSS(maxT)}  ·  핀: ■격추  ■실속  ■미사일  ■기총  ▼AI실수`, bx, bY + 16, Math.max(120, leftX + leftW - bx - 14), '#a8c8bc', 'left', 10.5, 8);

  // 4) 우측 AI 심층 코칭 패널
  drawChamferBox(ctx, rightX, mainY, panelW, mainH, 'rgba(8, 17, 22, 0.96)', 'rgba(224, 102, 255, 0.55)', 8, 1.6);
  let py = mainY + 22;
  const padR = 14, innerW = panelW - padR * 2;
  txtFit(ctx, 'AI 심층 교전 분석 & 코칭 리포트', rightX + padR, py, innerW - 76, '#f0a6ff', 'left', 13.5, 10);

  // 재분석 버튼
  const retryW = 68, retryH = 21, retryX = rightX + panelW - padR - retryW, retryY = mainY + 8;
  drawChamferBox(ctx, retryX, retryY, retryW, retryH, 'rgba(38, 28, 58, 0.9)', '#c084fc', 4, 1.1);
  txtFit(ctx, '↻ 재분석', retryX + retryW / 2, retryY + 14, retryW - 8, '#e8d0ff', 'center', 10, 8);
  REPLAY_UI.hits.push({ x: retryX, y: retryY, w: retryW, h: retryH, act: 'retryAi' });

  py += 10;

  // 분석 소스 및 실시간 SSE 스트리밍 진행 배지
  const isGem = deb && deb.source === 'gemini';
  const badgeH = REPLAY_UI.loadingAi ? 44 : (isGem ? 24 : 38);
  drawChamferBox(
    ctx, rightX + padR, py, innerW, badgeH,
    REPLAY_UI.loadingAi ? 'rgba(18, 32, 48, 0.94)' : isGem ? 'rgba(20, 48, 62, 0.9)' : 'rgba(58, 38, 14, 0.9)',
    REPLAY_UI.loadingAi ? '#55e0ff' : isGem ? '#55e0ff' : '#ffb84d', 5, 1.2
  );
  if (REPLAY_UI.loadingAi) {
    const elapsedSec = Math.max(0, Math.floor((Date.now() - (REPLAY_UI.aiStartMs || Date.now())) / 1000));
    const stText = REPLAY_UI.aiStageLabel || 'Gemini 4 Hydrogen 심층 분석 중...';
    const streamNote = REPLAY_UI.aiStreamChars > 0 ? ` · 수신 ${REPLAY_UI.aiStreamChars}자` : '';
    txtFit(ctx, `⏳ ${stText} (${elapsedSec}s${streamNote})`, rightX + padR + 10, py + 16, innerW - 20, '#8de4ff', 'left', 10.5, 8);
    // SSE 진행 바
    const pbX = rightX + padR + 10, pbY = py + 26, pbW = innerW - 20, pbH = 8;
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fillRect(pbX, pbY, pbW, pbH);
    let fillFrac = 0.16;
    if (REPLAY_UI.aiStage === 'thinking') fillFrac = Math.min(0.68, 0.25 + (elapsedSec / 35) * 0.43);
    else if (REPLAY_UI.aiStage === 'streaming') fillFrac = Math.min(0.95, 0.65 + Math.min(1, REPLAY_UI.aiStreamChars / 1400) * 0.30);
    ctx.fillStyle = '#55e0ff';
    ctx.fillRect(pbX, pbY, pbW * fillFrac, pbH);
  } else if (isGem) {
    const elapsedTxt = deb.elapsedSec ? ` · ${deb.elapsedSec}s` : '';
    txtFit(ctx, `✦ GEMINI 4 HYDROGEN 전용 분석 완료 (${deb.model || 'gemini-4-hydrogen'}${elapsedTxt})`, rightX + padR + 10, py + 16, innerW - 20, '#78eeff', 'left', 10.2, 8);
  } else {
    txtFit(ctx, '⚡ 로컬 전술 엔진 폴백 분석 (Gemini 응답 불가)', rightX + padR + 10, py + 14, innerW - 20, '#ffd24a', 'left', 10.5, 8.5);
    txtFit(ctx, `사유: ${(deb && deb.fallbackReason) || REPLAY_UI.aiError || '서버 미연결'}`, rightX + padR + 10, py + 30, innerW - 20, '#ffe4b5', 'left', 9.5, 7.5);
  }
  py += badgeH + 6;

  // 기체 상성 배지 (언더독/기종 비교 시각화)
  const matchupBanner = (deb && deb.matchupBanner)
    || (meta.matchup && meta.matchup.enemySummary ? `${meta.aircraft || 'JET'} vs ${meta.matchup.enemySummary} (${meta.matchup.labelKo})` : '');
  if (matchupBanner) {
    const isUnderdog = matchupBanner.includes('언더독') || (meta.matchup && ['EXTREME_UNDERDOG', 'UNDERDOG'].includes(meta.matchup.tier));
    drawChamferBox(ctx, rightX + padR, py, innerW, 20, isUnderdog ? 'rgba(54, 38, 12, 0.88)' : 'rgba(16, 30, 36, 0.86)', isUnderdog ? '#ffd24a' : 'rgba(120, 220, 190, 0.45)', 4, 1.0);
    txtFit(ctx, `⚔ 상성: ${matchupBanner}`, rightX + padR + 8, py + 14, innerW - 16, isUnderdog ? '#ffe082' : '#bfe8dc', 'left', 9.8, 7.8);
    py += 25;
  }

  if (!deb) {
    txtFit(ctx, '리플레이 데이터를 심층 분석 중입니다. 좌측 3D 리플레이는 지금 바로 재생할 수 있습니다.', rightX + padR, py + 20, innerW, '#9ab', 'left', 11, 8.5);
    return;
  }

  // 종합 등급 + 4대 전술 점수 바
  const gradeW = 54, gradeH = 62;
  const gCol = { S: '#ffd24a', A: '#7dff8a', B: '#55e0ff', C: '#ffaa44', D: '#ff5a5a' }[deb.grade] || '#fff';
  drawChamferBox(ctx, rightX + padR, py, gradeW, gradeH, 'rgba(18, 28, 34, 0.95)', gCol, 6, 1.8);
  txtFit(ctx, 'RANK', rightX + padR + gradeW / 2, py + 15, gradeW - 8, '#9ab', 'center', 9.5, 8);
  txtFit(ctx, deb.grade || 'B', rightX + padR + gradeW / 2, py + 47, gradeW - 8, gCol, 'center', 28, 18);

  const scX = rightX + padR + gradeW + 10;
  const scW = innerW - gradeW - 10;
  const scItems = [
    ['BVR', (deb.scores && deb.scores.bvr) || 65, '#55e0ff'],
    ['BFM', (deb.scores && deb.scores.bfm) || 65, '#7dff8a'],
    ['방어/CM', (deb.scores && deb.scores.defense) || 65, '#ffd24a'],
    ['상황인식', (deb.scores && deb.scores.awareness) || 65, '#e066ff'],
  ];
  scItems.forEach(([lbl, val, col], idx) => {
    const sy = py + idx * 15.5;
    txtFit(ctx, lbl, scX, sy + 11, 52, '#cfe0d8', 'left', 10, 8);
    const barLeft = scX + 54, bw = Math.max(40, scW - 86);
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(barLeft, sy + 4, bw, 8);
    ctx.fillStyle = col;
    ctx.fillRect(barLeft, sy + 4, bw * clamp(val / 100, 0, 1), 8);
    txtFit(ctx, `${val}`, scX + scW, sy + 11, 28, col, 'right', 10, 8);
  });
  py += gradeH + 8;

  // 스크롤/휠 영역 기록
  REPLAY_UI.vpRect = { x: leftX, y: mainY, w: leftW, h: vpH };
  REPLAY_UI.panelRect = { x: rightX, y: mainY, w: panelW, h: mainH };

  // 점수 블록 아래 전 영역을 "자동 확장 + 수직 스크롤" 뷰포트로 구성하여 단 한 글자도 잘리지 않게 표시
  const scrollTop = py;
  const scrollBottom = mainY + mainH - 10;
  const scrollH = Math.max(80, scrollBottom - scrollTop);
  const mistakes = deb.mistakes || [];
  const changes = rec.appliedChanges || [];

  const measureLayout = (cw) => {
    const sumLines = wrapTextLines(ctx, deb.summary || '', cw - 18, '11px Consolas, monospace');
    const sumH = Math.max(38, 12 + sumLines.length * 14.5);

    const mCards = mistakes.map((m) => {
      const sitLines = m.whatHappened
        ? wrapTextLines(ctx, m.whatHappened, cw - 18, '10.5px Consolas, monospace')
        : [];
      const advLines = m.advice
        ? wrapTextLines(ctx, `→ ${m.advice}`, cw - 18, '10.5px Consolas, monospace')
        : [];
      const bodyH = sitLines.length * 13.5 + (advLines.length ? (sitLines.length ? 3 : 0) + advLines.length * 13.5 : 0);
      const cardH = 22 + Math.max(14, bodyH) + 7;
      return { m, sitLines, advLines, cardH };
    });

    const changeBlocks = changes.map((c) => {
      const sign = c.delta >= 0 ? '+' : '';
      const rawLine = `• ${c.label}: ${c.prev} → ${c.next} (${sign}${c.delta}) · ${c.reason}`;
      return wrapTextLines(ctx, rawLine, cw - 18, '10px Consolas, monospace');
    });
    const profBodyLines = changeBlocks.reduce((acc, ls) => acc + ls.length, 0);
    const profH = changes.length
      ? 24 + profBodyLines * 13.5 + Math.max(0, changeBlocks.length - 1) * 3 + 7
      : 42;

    let totalH = sumH + 8 + 18;
    for (const c of mCards) totalH += c.cardH + 6;
    if (!mCards.length) totalH += 22;
    totalH += 4 + profH + 4;
    return { cw, sumLines, sumH, mCards, changeBlocks, profH, totalH };
  };

  let lay = measureLayout(innerW);
  const needScroll = lay.totalH > scrollH;
  if (needScroll) {
    lay = measureLayout(innerW - 12);
  }
  const scrollMax = Math.max(0, lay.totalH - scrollH);
  REPLAY_UI.scrollMax = scrollMax;
  REPLAY_UI.panelScroll = clamp(REPLAY_UI.panelScroll || 0, 0, scrollMax);
  REPLAY_UI.scrollTrack = null;

  const contentX = rightX + padR;
  const cw = lay.cw;

  ctx.save();
  ctx.beginPath();
  ctx.rect(contentX - 2, scrollTop, innerW + 4, scrollH);
  ctx.clip();

  let cy = scrollTop - REPLAY_UI.panelScroll;

  // 1) 요약 박스 (전체 줄 자동 확장 — 문장 잘림 없음)
  drawChamferBox(ctx, contentX, cy, cw, lay.sumH, 'rgba(14, 24, 28, 0.90)', 'rgba(125, 255, 138, 0.34)', 5, 1.1);
  lay.sumLines.forEach((ln, idx) => {
    txtFit(ctx, ln, contentX + 9, cy + 16 + idx * 14.5, cw - 18, '#dff2e8', 'left', 10.5, 8.5);
  });
  cy += lay.sumH + 8;

  // 2) 핵심 실수 타임스탬프 헤더
  txtFit(
    ctx,
    '■ 핵심 실수 타임스탬프 (클릭 시 3초 전으로 즉시 이동)',
    contentX,
    cy + 11,
    needScroll ? cw - 62 : cw,
    '#ffd24a',
    'left',
    11,
    8.5
  );
  if (needScroll) {
    txtFit(ctx, '↕ 휠 스크롤', contentX + cw, cy + 11, 58, '#7ccfe8', 'right', 9.5, 8);
  }
  cy += 18;

  // 3) 핵심 실수 카드 전체 (모든 항목·전체 줄 표시)
  if (!lay.mCards.length) {
    txtFit(ctx, '치명적인 전술 실수가 감지되지 않았습니다.', contentX + 6, cy + 13, cw - 12, '#9ec4b4', 'left', 10.5, 8.5);
    cy += 22;
  } else {
    for (let i = 0; i < lay.mCards.length; i++) {
      const { m, sitLines, advLines, cardH } = lay.mCards[i];
      const isSel = REPLAY_UI.selectedMistakeIdx === i;
      const borderC = isSel ? '#fff' : (m.severity === 'HIGH' ? '#ff6a5a' : '#ffd24a');
      drawChamferBox(ctx, contentX, cy, cw, cardH, isSel ? 'rgba(52, 24, 42, 0.94)' : 'rgba(14, 22, 26, 0.92)', borderC, 5, isSel ? 1.8 : 1.1);
      const tagStr = `[${_fmtMMSS(m.tSec)}] ${m.title}`;
      txtFit(ctx, tagStr, contentX + 9, cy + 14, cw - 58, m.severity === 'HIGH' ? '#ff8a7a' : '#ffd24a', 'left', 11, 8.5);
      txtFit(ctx, '▶ 점프', contentX + cw - 8, cy + 14, 46, '#6cf', 'right', 10, 8);

      let ly = cy + 28;
      for (const ln of sitLines) {
        txtFit(ctx, ln, contentX + 9, ly, cw - 18, '#dcece4', 'left', 10, 8);
        ly += 13.5;
      }
      if (advLines.length) {
        if (sitLines.length) ly += 3;
        for (const ln of advLines) {
          txtFit(ctx, ln, contentX + 9, ly, cw - 18, '#ffe7a8', 'left', 10, 8);
          ly += 13.5;
        }
      }

      // 스크롤 뷰포트 안에 실제로 보이는 영역만 클릭 히트박스로 등록
      const visTop = Math.max(scrollTop, cy);
      const visBot = Math.min(scrollBottom, cy + cardH);
      if (visBot > visTop + 2) {
        REPLAY_UI.hits.push({ x: contentX, y: visTop, w: cw, h: visBot - visTop, act: 'jumpMistake', idx: i });
      }
      cy += cardH + 6;
    }
  }

  cy += 4;

  // 4) 하단 1.6x 가중치 APEX/OMEGA 프로필 반영 내역 (줄바꿈 지원)
  drawChamferBox(ctx, contentX, cy, cw, lay.profH, 'rgba(34, 14, 42, 0.92)', '#e066ff', 6, 1.3);
  txtFit(ctx, '⚡ APEX · OMEGA 성향 프로필 1.6× 가중치 반영', contentX + 9, cy + 15, cw - 18, '#f0a6ff', 'left', 10.5, 8.5);
  if (!changes.length) {
    txtFit(ctx, '반영할 치명적 습관 변화가 없어 기존 프로필을 유지합니다.', contentX + 9, cy + 31, cw - 18, '#d0b8dc', 'left', 10, 8);
  } else {
    let ply = cy + 31;
    lay.changeBlocks.forEach((lines, bIdx) => {
      for (const ln of lines) {
        txtFit(ctx, ln, contentX + 9, ply, cw - 18, '#f5d8ff', 'left', 9.8, 8);
        ply += 13.5;
      }
      if (bIdx < lay.changeBlocks.length - 1) ply += 3;
    });
  }

  ctx.restore();

  // 스크롤 가능 시 상/하단 페이드 힌트 + 네온 스크롤바 렌더링
  if (scrollMax > 0) {
    if (REPLAY_UI.panelScroll > 2) {
      const topFade = ctx.createLinearGradient(0, scrollTop, 0, scrollTop + 14);
      topFade.addColorStop(0, 'rgba(8, 17, 22, 0.92)');
      topFade.addColorStop(1, 'rgba(8, 17, 22, 0)');
      ctx.fillStyle = topFade;
      ctx.fillRect(contentX, scrollTop, cw, 14);
    }
    if (REPLAY_UI.panelScroll < scrollMax - 2) {
      const botFade = ctx.createLinearGradient(0, scrollBottom - 18, 0, scrollBottom);
      botFade.addColorStop(0, 'rgba(8, 17, 22, 0)');
      botFade.addColorStop(1, 'rgba(8, 17, 22, 0.94)');
      ctx.fillStyle = botFade;
      ctx.fillRect(contentX, scrollBottom - 18, cw, 18);
    }

    const sbW = 5;
    const sbX = rightX + padR + innerW - sbW;
    const sbY = scrollTop + 2;
    const sbH = Math.max(24, scrollH - 4);
    const thumbH = Math.max(28, sbH * (scrollH / lay.totalH));
    const thumbRange = Math.max(1, sbH - thumbH);
    const thumbY = sbY + thumbRange * (REPLAY_UI.panelScroll / scrollMax);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.fillRect(sbX, sbY, sbW, sbH);
    ctx.fillStyle = REPLAY_UI.draggingScroll ? '#8de4ff' : 'rgba(130, 220, 255, 0.72)';
    ctx.fillRect(sbX, thumbY, sbW, thumbH);

    REPLAY_UI.scrollTrack = { x: sbX - 6, y: sbY, w: sbW + 10, h: sbH, sbY, sbH, thumbH, thumbY };
    REPLAY_UI.hits.push({ x: sbX - 6, y: sbY, w: sbW + 10, h: sbH, act: 'scrollTrack' });
  }
}

// =====================================================================
// 6. 행거 리플레이 보관함 모달 (최근 5회 자동 저장 출격 열람)
// =====================================================================
function drawReplayArchiveModal(ctx, sel, view) {
  if (!REPLAY_UI.archiveOpen) return;
  REPLAY_UI.archiveHits = [];
  ctx.fillStyle = 'rgba(3, 8, 12, 0.84)';
  ctx.fillRect(0, 0, VW, VH);

  const mw = Math.min(760, VW - 40);
  const mh = Math.min(460, VH - 48);
  const mx = (VW - mw) / 2, my = (VH - mh) / 2;

  drawChamferBox(ctx, mx, my, mw, mh, 'rgba(8, 18, 22, 0.97)', '#5cf', 10, 2);
  txtFit(ctx, '📼 자동 저장 리플레이 보관함 (최근 5회 출격 · 3D 시점 + AI 심층 코칭)', mx + 20, my + 28, mw - 120, '#8de4ff', 'left', 15, 10);

  const closeW = 78, closeH = 26, closeX = mx + mw - closeW - 16, closeY = my + 12;
  drawChamferBox(ctx, closeX, closeY, closeW, closeH, 'rgba(72, 24, 28, 0.92)', '#ff6a5a', 5, 1.3);
  txtFit(ctx, '[ESC] 닫기', closeX + closeW / 2, closeY + 17, closeW - 10, '#ffd0cc', 'center', 10.5, 8.5);
  REPLAY_UI.archiveHits.push({ x: closeX, y: closeY, w: closeW, h: closeH, act: 'closeArchive' });

  const list = typeof getCachedReplayList === 'function' ? getCachedReplayList() : [];
  let ry = my + 56;
  if (!list.length) {
    txtFit(ctx, '아직 저장된 출격 리플레이가 없습니다.', mx + mw / 2, my + mh / 2 - 12, mw - 48, '#cfe0d8', 'center', 15, 11);
    txtFit(ctx, '미션 또는 아레나 출격을 완료(격추/클리어)하면 전체 교전이 자동 녹화되어 이곳에 표시됩니다.', mx + mw / 2, my + mh / 2 + 16, mw - 48, '#8ab', 'center', 12, 9);
    return;
  }

  for (let i = 0; i < Math.min(5, list.length); i++) {
    const it = list[i];
    const mt = it.meta || {};
    const rowH = 66;
    const isWin = mt.outcome === 'WIN';
    drawChamferBox(ctx, mx + 18, ry, mw - 36, rowH, 'rgba(14, 26, 30, 0.92)', isWin ? 'rgba(125,255,138,0.55)' : 'rgba(255,106,90,0.55)', 6, 1.4);
    const dtStr = new Date(it.savedAt || Date.now()).toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
    const title = `${i + 1}. ${mt.missionName || 'MISSION'} · ${mt.aircraft || 'JET'} · [${mt.difficultyName || 'NORMAL'}] · ${isWin ? 'CLEAR' : 'FAILED'}`;
    txtFit(ctx, title, mx + 30, ry + 24, mw - 210, isWin ? '#7dff8a' : '#ff8a7a', 'left', 13, 9.5);
    const sub = `교전 ${_fmtMMSS(mt.durationSec)} · 격추 ${mt.kills || 0} · 피격 ${mt.damageTakenCount || 0} · 저장 ${dtStr}`
      + (it.hasDebrief ? ` · AI 등급 [${it.debriefGrade || 'B'}]${it.appliedToProfile ? ' · 1.6× 반영완료' : ''}` : ' · AI 미분석');
    txtFit(ctx, sub, mx + 30, ry + 48, mw - 210, '#b8d4c8', 'left', 11, 8.5);

    const openW = 136, openH = 34, openX = mx + mw - 30 - openW, openY = ry + 16;
    drawChamferBox(ctx, openX, openY, openW, openH, 'rgba(34, 62, 84, 0.95)', '#6cf', 5, 1.5);
    txtFit(ctx, '▶ 3D 리플레이 & AI', openX + openW / 2, openY + 21, openW - 10, '#fff', 'center', 11, 8.5);
    REPLAY_UI.archiveHits.push({ x: openX, y: openY, w: openW, h: openH, act: 'openReplay', id: it.id });
    ry += rowH + 10;
  }
}

// =====================================================================
// 7. 입력 핸들러 (main.js에서 위임 호출)
// =====================================================================
function handleReplayStudioKey(code) {
  if (REPLAY_UI.archiveOpen) {
    if (code === 'Escape') { REPLAY_UI.archiveOpen = false; return true; }
    return true;
  }
  if (!REPLAY_UI.active) return false;
  const kfs = (REPLAY_UI.record && REPLAY_UI.record.keyframes) || [];
  const maxT = kfs.length ? (kfs[kfs.length - 1].t || 1) : 1;
  if (code === 'Escape') { closeReplayStudio(); return true; }
  if (code === 'Space') { REPLAY_UI.paused = !REPLAY_UI.paused; return true; }
  if (code === 'KeyM') { REPLAY_UI.viewMode = REPLAY_UI.viewMode === '3d' ? '2d' : '3d'; return true; }
  if (code === 'KeyV' || code === 'KeyC') { REPLAY_UI.camMode = REPLAY_UI.camMode === 'chase' ? 'cockpit' : 'chase'; return true; }
  if (code === 'ArrowLeft') { REPLAY_UI.playT = clamp(REPLAY_UI.playT - 5, 0, maxT); return true; }
  if (code === 'ArrowRight') { REPLAY_UI.playT = clamp(REPLAY_UI.playT + 5, 0, maxT); return true; }
  if (code === 'ArrowUp' || code === 'PageUp') {
    const step = code === 'PageUp' ? 180 : 48;
    REPLAY_UI.panelScroll = clamp((REPLAY_UI.panelScroll || 0) - step, 0, REPLAY_UI.scrollMax || 0);
    return true;
  }
  if (code === 'ArrowDown' || code === 'PageDown') {
    const step = code === 'PageDown' ? 180 : 48;
    REPLAY_UI.panelScroll = clamp((REPLAY_UI.panelScroll || 0) + step, 0, REPLAY_UI.scrollMax || 0);
    return true;
  }
  return true;
}

function handleReplayStudioClick(mx, my) {
  if (REPLAY_UI.archiveOpen) {
    for (const h of REPLAY_UI.archiveHits) {
      if (mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h) {
        if (h.act === 'closeArchive') {
          REPLAY_UI.archiveOpen = false;
        } else if (h.act === 'openReplay' && h.id) {
          openReplayStudio(h.id, true);
        }
        return true;
      }
    }
    return true;
  }
  if (!REPLAY_UI.active) return false;
  const kfs = (REPLAY_UI.record && REPLAY_UI.record.keyframes) || [];
  const maxT = kfs.length ? (kfs[kfs.length - 1].t || 1) : 1;

  for (const h of REPLAY_UI.hits) {
    if (mx >= h.x && mx <= h.x + h.w && my >= h.y && my <= h.y + h.h) {
      if (h.act === 'close') closeReplayStudio();
      else if (h.act === 'toggleView') REPLAY_UI.viewMode = REPLAY_UI.viewMode === '3d' ? '2d' : '3d';
      else if (h.act === 'toggleCam') REPLAY_UI.camMode = REPLAY_UI.camMode === 'chase' ? 'cockpit' : 'chase';
      else if (h.act === 'togglePause') REPLAY_UI.paused = !REPLAY_UI.paused;
      else if (h.act === 'seekRel') REPLAY_UI.playT = clamp(REPLAY_UI.playT + (h.delta || 0), 0, maxT);
      else if (h.act === 'cycleSpeed') {
        const spds = [0.5, 1.0, 2.0, 4.0];
        REPLAY_UI.speed = spds[(spds.indexOf(REPLAY_UI.speed) + 1) % spds.length];
      } else if (h.act === 'scrub') {
        REPLAY_UI.draggingScrub = true;
        REPLAY_UI.paused = true;
        REPLAY_UI.playT = clamp((mx - h.barX) / Math.max(1, h.barW), 0, 1) * maxT;
      } else if (h.act === 'scrollTrack' && REPLAY_UI.scrollTrack && REPLAY_UI.scrollMax > 0) {
        const st = REPLAY_UI.scrollTrack;
        REPLAY_UI.draggingScroll = true;
        if (my >= st.thumbY && my <= st.thumbY + st.thumbH) {
          REPLAY_UI.scrollDragOffsetY = my - st.thumbY;
        } else {
          REPLAY_UI.scrollDragOffsetY = st.thumbH * 0.5;
          const frac = clamp((my - st.sbY - st.thumbH * 0.5) / Math.max(1, st.sbH - st.thumbH), 0, 1);
          REPLAY_UI.panelScroll = frac * REPLAY_UI.scrollMax;
        }
      } else if (h.act === 'jumpMistake') {
        jumpReplayToMistake(h.idx);
      } else if (h.act === 'retryAi') {
        REPLAY_UI.panelScroll = 0;
        requestReplayAiDebrief(REPLAY_UI.record, true);
      }
      return true;
    }
  }
  return true;
}

function handleReplayStudioWheel(mx, my, deltaY) {
  if (!REPLAY_UI.active || REPLAY_UI.archiveOpen) return false;
  const pr = REPLAY_UI.panelRect;
  if (pr && mx >= pr.x && mx <= pr.x + pr.w && my >= pr.y && my <= pr.y + pr.h) {
    if (REPLAY_UI.scrollMax > 0) {
      const step = Math.sign(deltaY) * Math.min(90, Math.max(28, Math.abs(deltaY) * 0.55));
      REPLAY_UI.panelScroll = clamp((REPLAY_UI.panelScroll || 0) + step, 0, REPLAY_UI.scrollMax);
    }
    return true;
  }
  const vr = REPLAY_UI.vpRect;
  if (REPLAY_UI.viewMode === '2d' && vr && mx >= vr.x && mx <= vr.x + vr.w && my >= vr.y && my <= vr.y + vr.h) {
    REPLAY_UI.mapZoom = clamp((REPLAY_UI.mapZoom || 1.0) * (deltaY < 0 ? 1.14 : 0.88), 0.5, 3.5);
    return true;
  }
  return true;
}

function handleReplayStudioMouseMove(mx, my) {
  if (!REPLAY_UI.active) return false;
  if (REPLAY_UI.draggingScroll && REPLAY_UI.scrollTrack && REPLAY_UI.scrollMax > 0) {
    const st = REPLAY_UI.scrollTrack;
    const frac = clamp((my - st.sbY - (REPLAY_UI.scrollDragOffsetY || 0)) / Math.max(1, st.sbH - st.thumbH), 0, 1);
    REPLAY_UI.panelScroll = frac * REPLAY_UI.scrollMax;
    return true;
  }
  if (!REPLAY_UI.draggingScrub || !REPLAY_UI.scrubRect) return false;
  const kfs = (REPLAY_UI.record && REPLAY_UI.record.keyframes) || [];
  const maxT = kfs.length ? (kfs[kfs.length - 1].t || 1) : 1;
  const r = REPLAY_UI.scrubRect;
  REPLAY_UI.playT = clamp((mx - r.x) / Math.max(1, r.w), 0, 1) * maxT;
  return true;
}

function handleReplayStudioMouseUp() {
  let handled = false;
  if (REPLAY_UI.draggingScrub) {
    REPLAY_UI.draggingScrub = false;
    handled = true;
  }
  if (REPLAY_UI.draggingScroll) {
    REPLAY_UI.draggingScroll = false;
    handled = true;
  }
  return handled;
}
