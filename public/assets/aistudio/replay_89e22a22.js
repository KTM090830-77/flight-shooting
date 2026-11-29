// replay.js - 전체 교전 4Hz 자동 녹화 + 60fps 보간 3D 플레이어 시점 리플레이(+ 2D 전술맵) + Gemini 4 Flash 심층 디브리핑 & 1.6x 가중치 프로필 학습

const REPLAY_SAMPLE_DT = 0.25; // 4Hz 키프레임
const REPLAY_MAX_FRAMES = 1200; // 최대 5분 분량 4Hz (초과 시 자동 2:1 간축)
const REPLAY_MAX_EVENTS = 120;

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
  mistakeScroll: 0,
  mistakeMaxScroll: 0,
  loadingAi: false,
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
function _getAircraftDoctrineInfo(acKey) {
  const k = String(acKey || 'f16').toLowerCase();
  if (k === 'a10') {
    return {
      role: '아음속 중장갑 근접항공지원 공격기(CAS)',
      doctrine: '저속 원서클 최소 반경 선회(140~230kt) + 중장갑 내구도(HP 260) 활용 + 30mm GAU-8 기총 및 AIM-9M 근접 역전 교리. 150~230kt는 정상 교전 속도이며 실속이 아님.',
      stallSpdMs: 68, // ~132kt 미만만 실제 실속으로 기록
      isAsymmetricUnderdog: true,
    };
  }
  if (k === 'ac130') {
    return {
      role: '중무장 화력지원 건십',
      doctrine: '저속 선회 궤도 유지 및 대구경 화포 지원 교리. 고속 공중전 기동 불가.',
      stallSpdMs: 62,
      isAsymmetricUnderdog: true,
    };
  }
  if (k === 'su24' || k === 'su34' || k === 'tu22') {
    return {
      role: '전술타격기/폭격기',
      doctrine: '고속 일격이탈(Boom & Zoom) 및 원거리 타격 교리. 저속 지속 선회전 불리, Tu-22M3는 공대공 미사일 없음.',
      stallSpdMs: 112,
      isAsymmetricUnderdog: true,
    };
  }
  if (k === 'mig31' || k === 'mig31k') {
    return {
      role: '초고속 장거리 요격기',
      doctrine: '고고도 초음속 BVR 저격 및 일격이탈 교리. 근접 저속 선회전 회피 필수.',
      stallSpdMs: 122,
      isAsymmetricUnderdog: false,
    };
  }
  if (k === 'f18' || k === 'ea18g' || k === 'su33') {
    return {
      role: '함재 고받음각 다목적기',
      doctrine: '저속 고받음각 원서클 기수 지향(One-Circle) 특화 교리.',
      stallSpdMs: 88,
      isAsymmetricUnderdog: false,
    };
  }
  if (k === 'f15' || k === 'f15ex') {
    return {
      role: '대형 고속 제공·타격기',
      doctrine: '고추중비 수직 에너지전(Vertical / Boom & Zoom) 및 BVR 우세 교리.',
      stallSpdMs: 115,
      isAsymmetricUnderdog: false,
    };
  }
  if (k === 'f22' || k === 'su57' || k === 'f35c' || k === 'f35b' || k === 'x40' || k === 'cfa44' || k === 'pwmk1' || k === 'adfx02') {
    return {
      role: '5세대+/스텔스·초고기동 제공기',
      doctrine: '스텔스 선제 BVR(First Look, First Shot) + 추력편향(TVC) 초고기동 BFM 교리.',
      stallSpdMs: 92,
      isAsymmetricUnderdog: false,
    };
  }
  return {
    role: '다목적 제공 전투기',
    doctrine: '코너 속도 유지 투서클 지속 선회전(Two-Circle Rate) 및 BVR 크랭크·노칭 교리.',
    stallSpdMs: 108,
    isAsymmetricUnderdog: false,
  };
}



const AIRCRAFT_COMBAT_DB = {
  f16:       { name: 'F-16C',      tier: 4.0, rate: 9.5, radius: 6.0, energy: 8.0, corner: 225, style: '2서클', wpn: 'AIM-120(2~4)+AIM-9X(2)/AIM-7', traits: '표준 다목적 2서클 선회기' },
  f16v:      { name: 'F-16V',      tier: 4.7, rate: 9.8, radius: 6.2, energy: 8.2, corner: 225, style: '2서클', wpn: 'AIM-120(6)+AIM-9X(2) or AIM-120(4)+AIM-9X(4)', traits: '3타겟 STT·6~35km 내 STT 표적 레이더 먹통 재밍·최상위 2서클 선회기' },
  f18:       { name: 'F/A-18E',    tier: 4.3, rate: 6.2, radius: 9.5, energy: 6.5, corner: 175, style: '1서클', wpn: 'AIM-120(8) or AIM-7+AIM-9X(2)', traits: '6타겟 STT·저속 고받음각 1서클 특화' },
  ea18g:     { name: 'EA-18G',     tier: 4.7, rate: 5.8, radius: 8.8, energy: 6.2, corner: 180, style: '1서클', wpn: 'AIM-120(8) or AIM-7(8)', traits: '6타겟 STT·ECM 재머(접근 레이더 미사일 HOJ 강제 전환 및 비례항법 유도 방식 변경)·1서클 기동' },
  f15:       { name: 'F-15E',      tier: 4.3, rate: 7.4, radius: 5.8, energy: 9.4, corner: 245, style: '수직에너지', wpn: 'AIM-120(4~8)+AIM-9X(4)', traits: '고추중비 수직 에너지전·다량 BVR' },
  f15ex:     { name: 'F-15EX',     tier: 4.8, rate: 7.2, radius: 5.6, energy: 9.2, corner: 245, style: '수직에너지', wpn: 'AIM-120(최대 22발)+AIM-9X(2)', traits: '초대량 BVR 미사일 트럭·고추중비 수직 에너지전' },
  su24:      { name: 'Su-24M',     tier: 2.5, rate: 5.0, radius: 4.5, energy: 7.5, corner: 250, style: '수직에너지', wpn: 'R-73(4), 레이더 없음', traits: '지상공격기·레이더 부재·기총 과열 페널티(-120HP)' },
  su34:      { name: 'Su-34',      tier: 3.5, rate: 6.5, radius: 6.0, energy: 7.8, corner: 235, style: '2서클', wpn: '공대지/R-77/R-73', traits: '전술 타격기·선회전 불리' },
  tu22:      { name: 'Tu-22M3',    tier: 2.0, rate: 3.0, radius: 2.5, energy: 8.5, corner: 290, style: '수직에너지', wpn: '초음속 대함/순항미사일', traits: '대형 초음속 폭격기·도그파이트 극열세' },
  mig31:     { name: 'MiG-31BM',   tier: 4.0, rate: 4.2, radius: 3.8, energy: 9.8, corner: 280, style: '수직에너지', wpn: 'R-37M(4)+R-77M(2)+R-73(2)', traits: '초고속 장거리 BVR 요격기·근접 선회 극열세·기총 과열 페널티' },
  mig31k:    { name: 'MiG-31K',    tier: 1.5, rate: 3.5, radius: 3.0, energy: 9.5, corner: 285, style: '수직에너지', wpn: '공대공 무장·레이더·기총 없음', traits: '킨잘 발사 플랫폼·공중전 무장 전무' },
  su27:      { name: 'Su-27SM',    tier: 4.3, rate: 8.4, radius: 9.2, energy: 8.8, corner: 195, style: '1서클', wpn: 'R-77M(6)+R-73(4) 등', traits: '고받음각 1서클·균형 잡힌 4세대 제공기' },
  su33:      { name: 'Su-33',      tier: 4.1, rate: 8.0, radius: 9.4, energy: 8.3, corner: 185, style: '1서클', wpn: 'R-27ER(6~8)+R-73(4~6)', traits: '함재 1서클 특화·능동 BVR(ARH) 부재' },
  rafale:    { name: 'Rafale F4',  tier: 4.6, rate: 9.4, radius: 9.3, energy: 8.4, corner: 205, style: '1서클', wpn: 'Meteor(4)+MICA EM(4)+MICA IR(2)', traits: '1·2서클 모두 최상위·미티어 장거리 BVR' },
  rafale_f5: { name: 'Rafale F5',  tier: 4.9, rate: 9.4, radius: 9.3, energy: 8.4, corner: 205, style: '1서클', wpn: 'MICA EM NG(4)+Meteor(4)+MICA IR NG(2)', traits: '4타겟 STT·IRST·MAWS·1·2서클 모두 최상위' },
  a10:       { name: 'A-10C',      tier: 1.8, rate: 7.0, radius: 8.6, energy: 4.5, corner: 145, style: '1서클', wpn: 'AIM-9M(4)+범위피해 30mm 기총, 레이더 없음', traits: '아음속 중장갑 공격기·기총 피해 감소·저속 1서클 특화·속도/BVR 극열세' },
  ac130:     { name: 'AC-130',     tier: 1.0, rate: 2.0, radius: 2.0, energy: 1.5, corner: 130, style: '1서클', wpn: '지상 화력지원 포', traits: '건십·공중전 극열세' },
  f35c:      { name: 'F-35C',      tier: 5.0, rate: 8.2, radius: 9.0, energy: 8.5, corner: 195, style: '1서클', wpn: 'AIM-120(6)+기총선택', traits: '5km 스텔스·4타겟 STT·MAWS·IRST' },
  f35b:      { name: 'F-35B',      tier: 5.0, rate: 8.5, radius: 9.4, energy: 8.2, corner: 185, style: '1서클', wpn: 'AIM-120+STOVL/VIFF', traits: '5km 스텔스·VIFF 추력편향·MAWS·IRST' },
  f35c_nuke: { name: 'F-35C(Nuke)',tier: 4.8, rate: 8.2, radius: 9.0, energy: 8.5, corner: 195, style: '1서클', wpn: '전술핵+자위무장', traits: '5km 스텔스·침투 임무기' },
  su35:      { name: 'Su-35S',     tier: 4.9, rate: 8.6, radius: 9.8, energy: 9.0, corner: 185, style: '1서클', wpn: 'R-77M(10)+R-73(2)', traits: '4.5세대 최상위 제공기·추력편향(TVC)·IRST' },
  f22:       { name: 'F-22A',      tier: 5.5, rate: 9.4, radius: 9.6, energy: 10.0,corner: 200, style: '수직에너지', wpn: 'AIM-120(6)+AIM-9X(2)', traits: '3km 최강 스텔스·슈퍼크루징·TVC·4타겟 STT·IRST·MAWS' },
  su57:      { name: 'Su-57',      tier: 5.4, rate: 9.2, radius: 9.4, energy: 9.5, corner: 195, style: '1서클', wpn: 'R-77M(4)+R-73(2) or R-37(4)+R-74(2)', traits: '15km 스텔스·슈퍼크루징·TVC·DIRCM(IR방어)·IRST·MAWS·2타겟 STT' },
  x40:       { name: 'X-40',       tier: 6.5, rate: 10.0,radius: 10.0,energy: 10.0,corner: 215, style: '1서클', wpn: 'TLS 슬레이브 UAV(4)+30km 3점사 레일건(300DMG)+AIM-120(8)+AIM-9X(4)', traits: '초차세대 실험기·7km 스텔스·카운터스텔스(탐지2배)·슈퍼크루징·TVC·거리측정 EOTS·BFM 전항목 10.0' },
  cfa44:     { name: 'CFA-44',     tier: 6.2, rate: 9.2, radius: 9.4, energy: 9.8, corner: 195, style: '1서클', wpn: 'M61 UAV(2)+ADMM(12발 자동장전/무락온) or 40km 레일건(260DMG)+AIM-120(4)+AIM-9X(2)', traits: '8km 스텔스·슈퍼크루징·TVC·5타겟 STT·IRST' },
  pwmk1:     { name: 'PW-Mk.I',    tier: 6.6, rate: 9.8, radius: 10.0,energy: 10.0,corner: 210, style: '1서클', wpn: 'BML-U(46발 고속 자동장전)+560DMG 레일건+R-77M(4)+R-73(4)', traits: '20km 스텔스·슈퍼크루징·6타겟 STT·무피해 40G AOA 선회장비·IRST' },
  adfx02:    { name: 'ADFX-02',    tier: 6.4, rate: 9.6, radius: 9.8, energy: 9.8, corner: 205, style: '1서클', wpn: 'ZOI-TLS(초당210DMG 4초)+MPBM(300m 970DMG 자동장전)+AIM-120(4)+AIM-9X(4)', traits: '후방 미사일 면역(IEPWS)·슈퍼크루징·TVC·IRST' },
};

function _resolveEnemyCombatKey(label) {
  const s = String(label || '').toLowerCase();
  if (s.includes('x40') || s.includes('x-40')) return 'x40';
  if (s.includes('adfx02') || s.includes('adfx-02') || s.includes('pixy')) return 'adfx02';
  if (s.includes('pwmk1') || s.includes('pw-mk')) return 'pwmk1';
  if (s.includes('cfa44') || s.includes('cfa-44')) return 'cfa44';
  if (s.includes('su57') || s.includes('su-57')) return 'su57';
  if (s.includes('f22') || s.includes('f-22')) return 'f22';
  if (s.includes('su35') || s.includes('su-35')) return 'su35';
  if (s.includes('f35b') || s.includes('f-35b')) return 'f35b';
  if (s.includes('f35') || s.includes('f-35')) return 'f35c';
  if (s.includes('rafale')) return 'rafale';
  if (s.includes('mig31k') || s.includes('mig-31k')) return 'mig31k';
  if (s.includes('mig31') || s.includes('mig-31')) return 'mig31';
  if (s.includes('tu22') || s.includes('tu-22')) return 'tu22';
  if (s.includes('su34') || s.includes('su-34') || s.includes('-34')) return 'su34';
  if (s.includes('su33') || s.includes('su-33') || s.includes('-33')) return 'su33';
  if (s.includes('su27') || s.includes('su-27') || s.includes('-27')) return 'su27';
  if (s.includes('su24') || s.includes('su-24') || s.includes('-24')) return 'su24';
  if (s.includes('f18') || s.includes('f-18') || s.includes('-18')) return 'f18';
  if (s.includes('f15') || s.includes('f-15') || s.includes('-15')) return 'f15';
  if (s.includes('f16') || s.includes('f-16') || s.includes('-16')) return 'f16';
  if (s.includes('a10') || s.includes('a-10')) return 'a10';
  return null;
}

function buildMatchupSummary(playerKey, enemyLabels) {
  const p = AIRCRAFT_COMBAT_DB[String(playerKey || 'f16').toLowerCase()] || AIRCRAFT_COMBAT_DB.f16;
  const list = Array.isArray(enemyLabels) ? enemyLabels : [];
  const seen = new Set();
  const lines = [];
  for (const lbl of list) {
    const ek = _resolveEnemyCombatKey(lbl);
    if (!ek || seen.has(ek)) continue;
    seen.add(ek);
    const e = AIRCRAFT_COMBAT_DB[ek];
    if (!e) continue;
    const tDiff = p.tier - e.tier;
    const verdict = tDiff <= -1.2 ? `적(${e.name}) 압도적 우세`
      : tDiff <= -0.4 ? `적(${e.name}) 우세`
      : tDiff >= 1.2 ? `플레이어(${p.name}) 압도적 우세`
      : tDiff >= 0.4 ? `플레이어(${p.name}) 우세`
      : '대등한 매치업';

    const advP = [], advE = [];
    if (p.rate - e.rate >= 0.8) advP.push('2서클'); else if (e.rate - p.rate >= 0.8) advE.push('2서클');
    if (p.radius - e.radius >= 0.8) advP.push('1서클'); else if (e.radius - p.radius >= 0.8) advE.push('1서클');
    if (p.energy - e.energy >= 0.8) advP.push('수직에너지'); else if (e.energy - p.energy >= 0.8) advE.push('수직에너지');

    const bfmCmp = `BFM[${p.name}(2C:${p.rate}/1C:${p.radius}/E:${p.energy},최적${p.corner}kt) vs ${e.name}(2C:${e.rate}/1C:${e.radius}/E:${e.energy},최적${e.corner}kt)`
      + (advP.length ? ` · 아군우위:${advP.join(',')}` : '')
      + (advE.length ? ` · 적우위:${advE.join(',')}` : '') + ']';
    lines.push(`${p.name} vs ${e.name}: ${verdict}. ${bfmCmp}. 아군특징(${p.wpn}; ${p.traits}) vs 적특징(${e.wpn}; ${e.traits}).`);
  }
  if (!lines.length) {
    return `${p.name}(2C:${p.rate}/1C:${p.radius}/E:${p.energy}, 최적${p.corner}kt, ${p.style}): ${p.wpn}; ${p.traits}.`;
  }
  return lines.slice(0, 3).join(' | ');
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
      lastHp: P ? P.hp : 100,
      lastKills: W.kills || 0,
      lastStallT: -99,
      lastNotchT: -99,
      seenPlayerMsl: new Set(),
      seenEnemyMsl: new Set(),
      damageTakenCount: 0,
      cmUsed: 0,
      meta: {
        mission: W.mission || 1,
        missionName: mName,
        aircraftKey: (P && P.ac && P.ac.key) || 'f16',
        aircraft: (P && P.ac && P.ac.name) || 'F-16C',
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

function recordReplayEvent(W, type, detail) {
  if (!W || W.isTraining) return;
  const rec = ensureReplayRecorder(W);
  if (!rec || rec.events.length >= REPLAY_MAX_EVENTS) return;
  const P = W.player;
  const tRel = Math.max(0, (W.t || 0) - rec.startT);
  let nearD = 99999;
  for (const e of (W.escorts || [])) {
    if (!e.alive || e.isAasPart || e.isSubPart) continue;
    const d = V.dist(e.pos, P.pos);
    if (d < nearD) nearD = d;
  }
  rec.events.push({
    t: _rNum(tRel, 1),
    type: String(type || 'EVENT'),
    detail: String(detail || '').slice(0, 120),
    altM: P ? Math.round(P.pos[1]) : 0,
    spdKt: P ? Math.round(V.len(P.vel) * 1.94384) : 0,
    nearDistKm: nearD < 90000 ? _rNum(nearD / 1000, 1) : 0,
  });
}

function stepReplayRecorder(W, dt) {
  if (!W || !W.player || W.isTraining || W._replaySaved) return;
  const rec = ensureReplayRecorder(W);
  if (!rec) return;
  const P = W.player;
  const tRel = Math.max(0, (W.t || 0) - rec.startT);

  // 주요 이벤트 실시간 탐지 (플레이어 무장 발사, 적 미사일 발사, CM 사출, 피격, 격추, 에너지 실속)
  if (P.st && P.st.cm < rec.lastCm) {
    const used = rec.lastCm - P.st.cm;
    rec.cmUsed += used;
    let nearMsl = 99999;
    for (const m of (W.missiles || [])) {
      if (m.alive && m.tgt === P) {
        const d = V.dist(m.pos, P.pos);
        if (d < nearMsl) nearMsl = d;
      }
    }
    const tag = nearMsl > 3400 ? `조기 CM 사출 (최근접 미사일 ${nearMsl < 90000 ? (nearMsl / 1000).toFixed(1) + 'km' : '없음'})` : `근접 방어 CM 사출 (${(nearMsl / 1000).toFixed(1)}km)`;
    recordReplayEvent(W, 'CM_DROP', tag);
  }
  rec.lastCm = P.st ? P.st.cm : 0;

  if (P.hp < rec.lastHp - 0.5) {
    const lost = Math.round(rec.lastHp - P.hp);
    rec.damageTakenCount += 1;
    const cause = (W.lastHitMeta && W.lastHitMeta.wpnName) ? W.lastHitMeta.wpnName : '적 공격 피격';
    recordReplayEvent(W, 'DAMAGE_TAKEN', `${cause} (-${lost}HP, 잔여 ${Math.max(0, Math.round(P.hp))}HP)`);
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
      recordReplayEvent(W, 'ENEMY_LAUNCH', `적 ${(m.w && m.w.name) || m.type || '미사일'} 경보 (${dKm}km)`);
    }
  }

  // 저속 에너지 실속 감지 (기종별 고유 실속 기준 반영 — A-10C 등 저속 공격기 오판 방지)
  const pSpd = V.len(P.vel);
  const pAgl = P.pos[1] - terrainH(P.pos[0], P.pos[2]);
  const docInfo = _getAircraftDoctrineInfo(P.ac && P.ac.key);
  const stallLim = docInfo.stallSpdMs || 108;
  if (P.alive && !P.onGround && pAgl > 180 && pSpd < stallLim && tRel - rec.lastStallT > 6.5) {
    rec.lastStallT = tRel;
    recordReplayEvent(W, 'ENERGY_STALL', `저속 에너지 고갈 위험 (${Math.round(pSpd * 1.94384)}kt, 고도 ${Math.round(P.pos[1])}m)`);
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
        kind: d.kind || 'flare',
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

  const savedRecord = {
    id: rec.id,
    savedAt: Date.now(),
    meta: Object.assign({}, rec.meta, {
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
      w: (typeof WEAPONS !== 'undefined' && WEAPONS[m0.type]) || { name: m0.type || 'AAM', burn: 6 },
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
// 3. Gemini 4 Flash 심층 디브리핑 요청 + 결정론적 로컬 폴백 분석기
// =====================================================================
function compressReplayForAi(rec) {
  const kfs = rec.keyframes || [];
  const step = Math.max(1, Math.ceil(kfs.length / 48));
  const timeline = [];
  for (let i = 0; i < kfs.length; i += step) {
    const kf = kfs[i];
    const p = kf.p;
    let nearKm = 99;
    for (const e of (kf.e || [])) {
      const dk = V.dist(e.pos, p.pos) / 1000;
      if (dk < nearKm) nearKm = dk;
    }
    const agl = Math.max(0, p.pos[1] - (typeof terrainH === 'function' ? terrainH(p.pos[0], p.pos[2]) : 0));
    const rightVec = V.cross(p.u || [0, 1, 0], p.f || [0, 0, 1]);
    const bankDeg = Math.round(Math.asin(clamp(rightVec[1] || 0, -1, 1)) * R2D);
    timeline.push({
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
    });
  }
  // 교전한 적 기체 목록 추출 (에이스 콜사인 및 기종 포함)
  const enemySet = new Set();
  for (const kf of kfs) {
    for (const e of (kf.e || [])) {
      const label = e.ace
        ? `${String(e.ace).toUpperCase()} [ACE]`
        : (e.isSubRafale ? 'Rafale M' : e.isM6Uav ? 'MQ-101 UAV' : (e.code ? `F/Su-${e.code}` : 'FIGHTER'));
      enemySet.add(label);
    }
    if ((kf.b || []).length > 0) enemySet.add('BOMBER');
  }
  const acKey = (rec.meta && rec.meta.aircraftKey) || 'f16';
  const docInfo = _getAircraftDoctrineInfo(acKey);
  const enemyArr = Array.from(enemySet).slice(0, 12);
  const matchupSummary = buildMatchupSummary(acKey, enemyArr);
  const enrichedMeta = Object.assign({}, rec.meta || {}, {
    aircraftRole: docInfo.role,
    aircraftDoctrine: docInfo.doctrine,
    enemies: enemyArr,
    matchupSummary,
  });

  return {
    meta: enrichedMeta,
    events: (rec.events || []).slice(0, 45),
    timeline,
    profile: rec.profileSnapshot || (typeof AI_PROFILE !== 'undefined' ? Object.assign({}, AI_PROFILE) : {}),
  };
}

function buildLocalFallbackDebrief(rec, fallbackReason) {
  const meta = rec.meta || {};
  const kfs = rec.keyframes || [];
  const events = rec.events || [];
  const dur = Math.max(1, meta.durationSec || (kfs.length ? kfs[kfs.length - 1].t : 10));

  const dmgEvents = events.filter((e) => e.type === 'DAMAGE_TAKEN');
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

  // 1) 피격 이벤트 기반 실수 진단
  for (const ev of dmgEvents.slice(0, 2)) {
    const isMissile = /AIM|R-|SAM|미사일|FOX/i.test(ev.detail || '');
    mistakes.push({
      tSec: ev.t,
      severity: 'HIGH',
      traitKey: isMissile ? 'notchSkill' : 'tunnelVision',
      title: isMissile ? '미사일 방어·노칭 실패로 피격' : '다수 교전 중 측면/근접 피격',
      whatHappened: `${_fmtMMSS(ev.t)} 시점(${ev.spdKt}kt, 고도 ${ev.altM}m)에서 ${ev.detail}.`,
      advice: isMissile
        ? 'RWR 미사일 경보 즉시 90° 빔(노칭)으로 진입하고 채프/플레어를 2초 간격으로 분산 사출하세요.'
        : '단일 적기 추격에 고착하지 말고 2~3초마다 RWR과 측면 사각을 확인해 협공을 차단하세요.',
    });
  }
  if (dmgEvents.length > 0) {
    reinforcements.push({
      traitKey: 'notchSkill',
      targetValue: clamp(0.18 + notchEvents.length * 0.08, 0.10, 0.45),
      reason: `교전 중 피격 ${dmgEvents.length}회 — 노칭·방어 취약 구간 강화 학습`,
    });
  }

  // 2) 에너지 실속 진단
  if (stallEvents.length > 0) {
    const ev = stallEvents[0];
    mistakes.push({
      tSec: ev.t,
      severity: 'HIGH',
      traitKey: 'circlePref',
      title: '근접전 저속 실속(에너지 고갈) 발생',
      whatHappened: `${_fmtMMSS(ev.t)}에 속도가 ${ev.spdKt}kt까지 하락해 기동성·회피 여력을 상실했습니다.`,
      advice: '과도한 풀스틱 지속 선회를 줄이고, 기수를 잠시 낮춰(언로드) 코너 속도(350~430kt)를 회복하세요.',
    });
    reinforcements.push({
      traitKey: 'circlePref',
      targetValue: -0.78,
      reason: `저속 실속 ${stallEvents.length}회 감지 — 원서클·에너지 소모 성향 강화 반영`,
    });
  }

  // 3) 조기 CM 남발 진단
  if (earlyCmEvents.length >= 2) {
    const ev = earlyCmEvents[0];
    mistakes.push({
      tSec: ev.t,
      severity: 'MED',
      traitKey: 'flareEarly',
      title: '원거리 조기 CM(플레어/채프) 소모',
      whatHappened: `${_fmtMMSS(ev.t)} 등 총 ${earlyCmEvents.length}회 적 미사일이 3.4km 밖일 때 조기 CM을 사출했습니다.`,
      advice: '적 AI의 플레어 유인탄에 속지 않도록 종말 접근 구간(2.5~3.2km)과 90° 빔 타이밍에 맞춰 사출하세요.',
    });
    reinforcements.push({
      traitKey: 'flareEarly',
      targetValue: 0.85,
      reason: `조기 CM 남발 ${earlyCmEvents.length}회 — 유인 사격(Flare Bait) 대응 강화`,
    });
  }

  // 4) 선회 편향 / 저공 습관 보강
  if (Math.abs(turnBias) >= 0.35) {
    const sideStr = turnBias > 0 ? '좌선회' : '우선회';
    if (mistakes.length < 4) {
      mistakes.push({
        tSec: _rNum(dur * 0.45, 1),
        severity: 'MED',
        traitKey: 'turnBias',
        title: `반복적인 ${sideStr} 편향 기동 노출`,
        whatHappened: `교전 중 뱅크 기동의 ${Math.round(Math.abs(turnBias) * 100)}%가 ${sideStr} 방향에 집중되었습니다.`,
        advice: '예측 가능한 선회 방향은 측면 매복기(FLANKER)의 사각 포위에 취약합니다. 좌/우 전환을 의도적으로 섞으세요.',
      });
    }
    reinforcements.push({
      traitKey: 'turnBias',
      targetValue: _rNum(turnBias, 2),
      reason: `일관된 ${sideStr} 편향 패턴 감지`,
    });
  } else if (deckRatio > 0.58) {
    if (mistakes.length < 4) {
      mistakes.push({
        tSec: _rNum(dur * 0.5, 1),
        severity: 'MED',
        traitKey: 'deckHabit',
        title: '저고도 비행 비중 과다로 에너지 열세',
        whatHappened: `전체 교전의 ${Math.round(deckRatio * 100)}%를 저고도(1,100m 미만)에서 전개했습니다.`,
        advice: '저공은 지형 차폐에 유리하지만 적의 상공 퍼치(Boom & Zoom) 압박에 노출됩니다. 중·고고도 전환을 병행하세요.',
      });
    }
    reinforcements.push({
      traitKey: 'deckHabit',
      targetValue: _rNum(clamp(deckRatio, 0.55, 0.95), 2),
      reason: '저고도 은폐 비행 편향 감지',
    });
  }

  // 실수가 적고 승리한 경우에도 건설적 피드백 1개 이상 제공
  if (mistakes.length === 0) {
    const refT = killEvents.length ? killEvents[0].t : _rNum(dur * 0.5, 1);
    mistakes.push({
      tSec: refT,
      severity: 'MED',
      traitKey: wvrFrames > bvrFrames ? 'aggression' : 'notchSkill',
      title: '전반적 교전 안정 — BVR 선제 포지셔닝 고도화',
      whatHappened: `치명적 피격이나 실속 없이 ${meta.kills || 0}기 격추를 기록했습니다.`,
      advice: 'OMEGA/APEX 다수 편대 상대로는 Fox-3 발사 직후 45° F-Pole 크랭크로 반격 사거리를 줄이는 습관을 유지하세요.',
    });
    reinforcements.push({
      traitKey: 'aggression',
      targetValue: wvrFrames > bvrFrames ? 0.72 : 0.30,
      reason: wvrFrames > bvrFrames ? '근접 교전 주도 성향 반영' : 'BVR 원거리 교전 성향 반영',
    });
  }

  const accRate = meta.shotsFired > 0 ? meta.hits / meta.shotsFired : 0.5;
  const bvr = Math.round(clamp(55 + accRate * 32 + (meta.outcome === 'WIN' ? 12 : -8) - dmgEvents.length * 6, 20, 98));
  const bfm = Math.round(clamp(68 + (meta.kills || 0) * 5 - stallEvents.length * 14 - (meta.outcome === 'LOSE' ? 12 : 0), 20, 98));
  const defense = Math.round(clamp(74 + notchEvents.length * 7 - dmgEvents.length * 18 - earlyCmEvents.length * 6, 15, 98));
  const awareness = Math.round(clamp(72 + (meta.outcome === 'WIN' ? 14 : -10) - dmgEvents.length * 12 - (Math.abs(turnBias) > 0.45 ? 8 : 0), 20, 98));
  const avg = (bvr + bfm + defense + awareness) / 4;
  const grade = meta.outcome === 'WIN'
    ? (avg >= 86 ? 'S' : avg >= 75 ? 'A' : avg >= 62 ? 'B' : 'C')
    : (avg >= 68 ? 'B' : avg >= 52 ? 'C' : 'D');

  const summary = meta.outcome === 'WIN'
    ? `${meta.missionName || '출격'} 임무를 ${_fmtMMSS(dur)} 만에 완수(${meta.kills || 0}기 격추)했습니다. ${stallEvents.length ? '근접전 저속 실속 관리' : dmgEvents.length ? '피격 시점 노칭·사각 경계' : 'BVR 크랭크 및 CM 절약'}을 보강하면 OMEGA 편대 대응력이 크게 올라갑니다.`
    : `${_fmtMMSS(dur)} 시점에 임무가 종료되었습니다(${meta.deathCause || '피격'}). 아래 타임스탬프 실수 카드를 클릭해 사고 3초 전 기동과 에너지·RWR 상태를 복기하세요.`;

  return {
    source: 'local-fallback',
    fallbackReason: fallbackReason || '로컬 전술 엔진으로 분석했습니다.',
    grade,
    scores: { bvr, bfm, defense, awareness },
    summary,
    mistakes: mistakes.slice(0, 5),
    profileReinforcements: reinforcements.slice(0, 4),
  };
}

async function requestReplayAiDebrief(rec, forceRetry) {
  if (!rec) return null;
  if (rec.debrief && !forceRetry) {
    REPLAY_UI.loadingAi = false;
    REPLAY_UI.aiError = rec.debrief.fallbackReason || '';
    return rec.debrief;
  }
  REPLAY_UI.loadingAi = true;
  REPLAY_UI.aiError = '';

  let debrief = null;
  try {
    const payload = compressReplayForAi(rec);
    const res = await fetch('/api/ai/debrief-replay', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(body.detail || body.error || `HTTP ${res.status}`);
    }
    debrief = body;
  } catch (err) {
    const reason = err instanceof Error ? err.message : '서버 연결 오류';
    REPLAY_UI.aiError = reason;
    debrief = buildLocalFallbackDebrief(rec, reason);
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
  REPLAY_UI.mistakeScroll = 0;
  REPLAY_UI.draggingScrub = false;
  if (typeof CAM !== 'undefined') CAM.init = false;

  requestReplayAiDebrief(rec, false);
  return true;
}

function closeReplayStudio() {
  REPLAY_UI.active = false;
  REPLAY_UI.draggingScrub = false;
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
      drawChamferBox(ctx, VW - 270, 12, 258, 44, 'rgba(28, 10, 32, 0.80)', '#e066ff', 6, 1.2);
      txtFit(ctx, `OMEGA CMD [${Wp.omegaCmdSnap.dir}] (${Wp.omegaCmdSnap.st})`, VW - 260, 28, 238, '#f0a6ff', 'left', 10.5, 8.5);
      txtFit(ctx, Wp.omegaCmdSnap.call || '', VW - 260, 44, 238, '#f8dcff', 'left', 10, 8);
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
  const panelW = clamp(Math.floor(VW * 0.38), 360, 540);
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

  // 이벤트 핀 (격추=초록, 실속=노랑, 피격=빨강)
  for (const ev of (rec.events || [])) {
    if (!['KILL', 'DAMAGE_TAKEN', 'ENERGY_STALL'].includes(ev.type)) continue;
    const px = barX + clamp(ev.t / maxT, 0, 1) * barW;
    ctx.fillStyle = ev.type === 'KILL' ? '#7dff8a' : ev.type === 'DAMAGE_TAKEN' ? '#ff4a4a' : '#ffd24a';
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

  txtFit(ctx, `${_fmtMMSS(REPLAY_UI.playT)} / ${_fmtMMSS(maxT)}  ·  핀: ■격추  ■실속  ■피격  ▼AI실수`, bx, bY + 16, Math.max(120, leftX + leftW - bx - 14), '#a8c8bc', 'left', 10.5, 8);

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

  // 분석 소스 배지 (투명한 Gemini vs 로컬 폴백 표시)
  const isGem = deb && deb.source === 'gemini';
  const badgeH = REPLAY_UI.loadingAi ? 26 : (isGem ? 24 : 38);
  drawChamferBox(
    ctx, rightX + padR, py, innerW, badgeH,
    REPLAY_UI.loadingAi ? 'rgba(28, 36, 56, 0.9)' : isGem ? 'rgba(20, 48, 62, 0.9)' : 'rgba(58, 38, 14, 0.9)',
    REPLAY_UI.loadingAi ? '#6cf' : isGem ? '#55e0ff' : '#ffb84d', 5, 1.2
  );
  if (REPLAY_UI.loadingAi) {
    txtFit(ctx, '⏳ Gemini 4 Flash 서버 심층 분석 요청 중...', rightX + padR + 10, py + 17, innerW - 20, '#8de4ff', 'left', 11, 8.5);
  } else if (isGem) {
    txtFit(ctx, `✦ GEMINI AI 분석 완료 (${deb.model || 'gemini-4-hydrogen'})`, rightX + padR + 10, py + 16, innerW - 20, '#78eeff', 'left', 10.5, 8.5);
  } else {
    txtFit(ctx, '⚡ 로컬 전술 엔진 폴백 분석 (Gemini 응답 불가)', rightX + padR + 10, py + 14, innerW - 20, '#ffd24a', 'left', 10.5, 8.5);
    txtFit(ctx, `사유: ${(deb && deb.fallbackReason) || REPLAY_UI.aiError || '서버 미연결'}`, rightX + padR + 10, py + 30, innerW - 20, '#ffe4b5', 'left', 9.5, 7.5);
  }
  py += badgeH + 8;

  if (!deb) {
    txtFit(ctx, '리플레이 데이터를 분석 중입니다. 좌측 3D 리플레이는 지금 바로 재생할 수 있습니다.', rightX + padR, py + 20, innerW, '#9ab', 'left', 11, 8.5);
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

  // 요약 박스
  const sumLines = wrapTextLines(ctx, deb.summary || '', innerW - 18, '11px Consolas, monospace').slice(0, 7);
  const sumH = Math.max(36, 10 + sumLines.length * 14);
  drawChamferBox(ctx, rightX + padR, py, innerW, sumH, 'rgba(14, 24, 28, 0.88)', 'rgba(125, 255, 138, 0.3)', 5, 1.1);
  sumLines.forEach((ln, idx) => txtFit(ctx, ln, rightX + padR + 9, py + 15 + idx * 14, innerW - 18, '#dff2e8', 'left', 10.5, 8.5));
  py += sumH + 8;

  // 하단 1.6x 프로필 반영 카드 높이 선계산
  const changes = rec.appliedChanges || [];
  const profH = changes.length ? Math.min(96, 30 + Math.min(3, changes.length) * 18) : 44;
  const profY = mainY + mainH - profH - 10;

  // 타임스탬프 실수 & 개선 포인트 카드 (클릭 시 t - 3s 즉시 점프 · 마우스 휠 스크롤 지원)
  txtFit(ctx, '■ 핵심 실수 타임스탬프 (클릭: 3초 전 이동 · 휠: 스크롤)', rightX + padR, py + 11, innerW, '#ffd24a', 'left', 11, 8.5);
  py += 18;

  const listTop = py;
  const listH = Math.max(40, profY - 8 - listTop);
  const mistakes = deb.mistakes || [];

  // 카드별 줄 수 및 전체 높이 선계산 (잘림 없이 전체 표시)
  const cardInfos = mistakes.map((m) => {
    const l1 = wrapTextLines(ctx, m.whatHappened || '', innerW - 24, '10.5px Consolas, monospace');
    const l2 = m.advice ? wrapTextLines(ctx, `→ ${m.advice}`, innerW - 24, '10.5px Consolas, monospace') : [];
    const mLines = l1.concat(l2);
    const cardH = 22 + mLines.length * 13.5 + 8;
    return { m, mLines, cardH };
  });

  const totalListH = cardInfos.reduce((acc, c) => acc + c.cardH + 6, 0);
  REPLAY_UI.mistakeMaxScroll = Math.max(0, totalListH - listH);
  REPLAY_UI.mistakeScroll = clamp(REPLAY_UI.mistakeScroll || 0, 0, REPLAY_UI.mistakeMaxScroll);

  const hasScroll = REPLAY_UI.mistakeMaxScroll > 0;
  const cardW = hasScroll ? innerW - 8 : innerW;

  ctx.save();
  ctx.beginPath();
  ctx.rect(rightX + padR - 2, listTop, innerW + 4, listH);
  ctx.clip();

  let curY = listTop - REPLAY_UI.mistakeScroll;
  for (let i = 0; i < cardInfos.length; i++) {
    const { m, mLines, cardH } = cardInfos[i];
    if (curY + cardH >= listTop && curY <= listTop + listH) {
      const isSel = REPLAY_UI.selectedMistakeIdx === i;
      const borderC = isSel ? '#fff' : (m.severity === 'HIGH' ? '#ff6a5a' : '#ffd24a');
      drawChamferBox(ctx, rightX + padR, curY, cardW, cardH, isSel ? 'rgba(52, 24, 42, 0.94)' : 'rgba(14, 22, 26, 0.9)', borderC, 5, isSel ? 1.8 : 1.1);
      const tagStr = `[${_fmtMMSS(m.tSec)}] ${m.title}`;
      txtFit(ctx, tagStr, rightX + padR + 9, curY + 14, cardW - 58, m.severity === 'HIGH' ? '#ff8a7a' : '#ffd24a', 'left', 11, 8.5);
      txtFit(ctx, '▶ 점프', rightX + padR + cardW - 8, curY + 14, 46, '#6cf', 'right', 10, 8);
      mLines.forEach((ln, li) => txtFit(ctx, ln, rightX + padR + 9, curY + 28 + li * 13.5, cardW - 18, '#dcece4', 'left', 10, 8));

      const hitTop = Math.max(curY, listTop);
      const hitBot = Math.min(curY + cardH, listTop + listH);
      if (hitBot > hitTop) {
        REPLAY_UI.hits.push({ x: rightX + padR, y: hitTop, w: cardW, h: hitBot - hitTop, act: 'jumpMistake', idx: i });
      }
    }
    curY += cardH + 6;
  }
  ctx.restore();

  if (hasScroll) {
    const sbX = rightX + padR + innerW - 4;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.fillRect(sbX, listTop, 4, listH);
    const thumbH = Math.max(24, listH * (listH / totalListH));
    const thumbY = listTop + (REPLAY_UI.mistakeScroll / REPLAY_UI.mistakeMaxScroll) * (listH - thumbH);
    ctx.fillStyle = '#e066ff';
    ctx.fillRect(sbX, thumbY, 4, thumbH);
  }

  // 하단 1.6x 가중치 APEX/OMEGA 프로필 반영 내역
  drawChamferBox(ctx, rightX + padR, profY, innerW, profH, 'rgba(34, 14, 42, 0.92)', '#e066ff', 6, 1.3);
  txtFit(ctx, '⚡ APEX · OMEGA 성향 프로필 1.6× 가중치 반영', rightX + padR + 9, profY + 15, innerW - 18, '#f0a6ff', 'left', 10.5, 8.5);
  if (!changes.length) {
    txtFit(ctx, '반영할 치명적 습관 변화가 없어 기존 프로필을 유지합니다.', rightX + padR + 9, profY + 32, innerW - 18, '#d0b8dc', 'left', 10, 8);
  } else {
    changes.slice(0, 3).forEach((c, idx) => {
      const sign = c.delta >= 0 ? '+' : '';
      const line = `• ${c.label}: ${c.prev} → ${c.next} (${sign}${c.delta}) · ${c.reason}`;
      txtFit(ctx, line, rightX + padR + 9, profY + 32 + idx * 17, innerW - 18, '#f5d8ff', 'left', 9.8, 7.8);
    });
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
      } else if (h.act === 'jumpMistake') {
        jumpReplayToMistake(h.idx);
      } else if (h.act === 'retryAi') {
        requestReplayAiDebrief(REPLAY_UI.record, true);
      }
      return true;
    }
  }
  return true;
}

function handleReplayStudioMouseMove(mx, _my) {
  if (!REPLAY_UI.active || !REPLAY_UI.draggingScrub || !REPLAY_UI.scrubRect) return false;
  const kfs = (REPLAY_UI.record && REPLAY_UI.record.keyframes) || [];
  const maxT = kfs.length ? (kfs[kfs.length - 1].t || 1) : 1;
  const r = REPLAY_UI.scrubRect;
  REPLAY_UI.playT = clamp((mx - r.x) / Math.max(1, r.w), 0, 1) * maxT;
  return true;
}

function handleReplayStudioMouseUp() {
  if (REPLAY_UI.draggingScrub) {
    REPLAY_UI.draggingScrub = false;
    return true;
  }
  return false;
}

function handleReplayStudioWheel(deltaY) {
  if (!REPLAY_UI.active) return false;
  const maxS = REPLAY_UI.mistakeMaxScroll || 0;
  if (maxS <= 0) return false;
  const step = deltaY > 0 ? 48 : -48;
  REPLAY_UI.mistakeScroll = clamp((REPLAY_UI.mistakeScroll || 0) + step, 0, maxS);
  return true;
}
