#!/usr/bin/env node
'use strict';
/**
 * 시리즈 교범 · 위협 가이드 생성기.
 *   node scripts/build_series_manuals.cjs                 전체(docs/manual-series/*.cjs)
 *   node scripts/build_series_manuals.cjs f-15c           시리즈 하나
 *   node scripts/build_series_manuals.cjs threat-guide    위협 가이드
 * 본문은 docs/manual-series/, 수치 · 도면은 게임 코드에서 읽는다. 출력은 docs/manuals/ (HTML + PDF).
 * HUD 삽화는 먼저 node scripts/capture_hud.cjs <기체키> 로 만든다.
 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { execFileSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
const SRC_DIR = path.join(ROOT, 'docs', 'manual-series');
const OUT_DIR = path.join(ROOT, 'docs', 'manuals');

// ---- 게임 로드 (flight_bench 의 VM 과 비행 성능 측정을 그대로 쓴다) ----
function loadBench(acKeys) {
  let src = fs.readFileSync(path.join(__dirname, 'flight_bench.cjs'), 'utf8').replace(/^#!.*\r?\n/, '');
  src = src.slice(0, src.indexOf('const args = process.argv.slice(2);'));
  src = src.replace(/const REF_AIRCRAFT = \[[^\]]*\];/, `const REF_AIRCRAFT = ${JSON.stringify(acKeys)};`)
    .replace(/const TEST_ALTS = \[[^\]]*\];/, 'const TEST_ALTS = [300, 3000, 10000];');
  return new Function('require', '__dirname', 'process', 'module', src + '\nreturn { createGameVm, runBench };')(require, __dirname, process, { exports: {} });
}

// VM 안에서 실행: 교범에 필요한 게임 데이터
function extractInGame(acKeys) {
  TECH_TREE_CFG.enabled = false;   // 지급 제한 없이 모든 무장 선택지를 읽는다
  const wpnName = (k) => (WPN[k] && WPN[k].name) || (BOMB[k] && BOMB[k].name) || null;
  const aircraft = {};
  for (const k of acKeys) {
    const ac = AIRCRAFT[k];
    const P = newWorld({ difficulty: 'normal', loadout: 0, aircraft: k, mission: 1, air: true }).player;
    const rp = getRadarProfile(ac);
    const loadouts = [1, 2, 3].map((m) => loadoutsOf(ac, m));
    const stations = getPylonSchema(ac).stations.map((s) => ({
      name: s.name, wet: !!s.wet, bx: s.bx, arm: s.arm,
      options: s.options.filter((o) => o.wpnId !== 'empty').map((o) => ({ id: o.wpnId, qty: o.qty })),
    }));
    aircraft[k] = {
      name: ac.name, emptyLb: ac.emptyLb, fuelLb: ac.fuelLb, wetN: ac.wetN, dryN: ac.dryN, S: ac.S,
      fcsG: ac.fcsG, structG: ac.structG, aoa: ac.fcsAoA * R2D, gun: ac.gun, gunName: ac.gunName || null, gunRate: ac.gunRate, maxStt: ac.maxStt || 1,
      radar: rp, scan: getRadarScanLimits(P), salvo: getTwsSalvoMax(ac), rwr: getAircraftRwrSpec(ac), dl: getAircraftDatalink(ac),
      nctr: getNctrTier(ac), rcs: getAircraftRcsM2(ac), hmd: !!hasHmdAc(ac, P), maws: !!ac.maws, flare: P.st.flare, chaff: P.st.chaff,
      ammoNames: ac.ammoNames || {}, loadouts, stations,
      belt: getGunBeltSpec(ac).rounds.map((r) => r.label),
    };
  }
  // 이름 사전
  const names = {};
  for (const k of Object.keys(WPN)) names[k] = wpnName(k);
  for (const k of Object.keys(BOMB)) if (!names[k]) names[k] = wpnName(k);
  // 공대공 미사일 제원
  const shooterAt = (z) => ({ pos: [0, 5000, z], vel: [0, 0, 0] });
  const missiles = {};
  for (const [k, w] of Object.entries(WPN)) {
    if (!w.seek) continue;
    const tgt = (fz) => ({ pos: [0, 5000, 3000], f: [0, 0, fz], heat: 1 });
    missiles[k] = {
      name: w.name, seek: w.seek, gmax: w.gmax, burn: w.burn, life: w.life, lb: w.lb, pit: w.pit || null,
      irccm: w.irccm ? w.irccm.type : null, rearOnly: !!w.rearAspectOnly, chaffMul: w.chaffMul != null ? w.chaffMul : 1,
      r1: w.seek === 'IR' ? null : maxLaunchRange(k, 1000, null), r10: w.seek === 'IR' ? null : maxLaunchRange(k, 10000, null),
      irTail: w.seek === 'IR' ? irRange(shooterAt(0), tgt(1), k) : null, irHead: w.seek === 'IR' ? irRange(shooterAt(0), tgt(-1), k) : null,
      lengthM: w.lengthM || 3, diaM: w.diaM || 0.18, turn: w.turn,
      // 비행 중 시커가 따라가는 반각(짐벌, 없으면 시야), 발사 전 록온 반각(적외선)
      seekDeg: w.gimbal || w.fov, lockDeg: w.seek !== 'IR' ? null : (w.cagedOnly ? IR_CONE_DEG : (w.hmdConeDeg || w.gimbal || 80)),
      allow5: maxLaunchRange(k, 5000, null), loal: w.loalSeekerRange || null,
    };
  }
  // 위협
  const threats = Object.entries(ENEMY_TYPES).map(([code, e]) => {
    const ac = AIRCRAFT[e.model];
    const rp = getRadarProfile(ac);
    return {
      code, name: e.name, model: e.model, hp: e.hp, gAi: e.g, genIdx: e.genIdx, bloc: e.bloc,
      ir: e.aim9 > 0 && e.irSlot ? { key: e.irSlot, n: e.aim9 } : null,
      bvr: e.aim120 > 0 ? { key: e.bvrSlot || 'aim120', n: e.aim120 } : null,
      sarh: e.aim7 > 0 ? { key: (WPN[e.bvrSlot] && WPN[e.bvrSlot].seek === 'SARH') ? e.bvrSlot : 'aim7', n: e.aim7 } : null,
      radar: ac.noRadar ? null : { name: rp.radar, det: rp.detRangeM, lock: rp.lockRangeM, gen: rp.gen },
      rcs: getAircraftRcsM2(ac), role: (getAircraftRoleMeta(ac) || {}).roleName || '', maws: !!ac.maws,
    };
  });
  return {
    aircraft, names, missiles, threats, rwrIdRange: RWR_ID_RANGE,
    sam: { base: SAM, tiers: ENEMY_SAM_TIERS, msl: WPN.sam },
    aag: { base: AAG, tiers: ENEMY_AAG_TIERS },
    alt: ALTSAM,
    ship: { sam: SHIP_SAM, essm: SHIP_ESSM, msl: WPN.shipSam, essmMsl: WPN.essm, ciws: CIWS, tiers: ENEMY_SHIP_TIERS, hulls: SHIPS },
    bombers: ENEMY_BOMBER_TIERS,
  };
}

// VM 안에서 실행: 고도 3 km 선회율. flight_bench 의 되먹임 제어는 기종에 따라 수렴하지 않아 여기서 직접 잰다.
// 순간 = 속도별로 끝까지 당겼을 때의 최대 선회율. 지속 = 속도별로 '속도가 줄지 않는 G'를 이분 탐색한 선회율의 최댓값.
function sustainedTurn(acKeys) {
  const alt = 3000, DT = 1 / 60, out = {};
  for (const k of acKeys) {
    const ac = AIRCRAFT[k];
    const W = newWorld({ difficulty: 'normal', loadout: 0, aircraft: k, mission: 1, air: true, god: true });
    W.god = true; W.env = { weather: 'CLEAR', windVec: [0, 0, 0], gustStrength: 0, dragMul: 1, turnMul: 1, fuelMul: 1 };
    const P = W.player;
    const fly = (v0, n) => {
      const bank = Math.acos(1 / n);
      P.pos = [0, alt, 0]; P.vel = [0, 0, v0]; P.f = [0, 0, 1]; P.w = [0, 0, 0];
      P.r = [Math.cos(bank), -Math.sin(bank), 0]; P.u = [Math.sin(bank), Math.cos(bank), 0];
      P.fcs = true; P.onGround = false; P.gear = false; P.alive = true;
      let pitch = 0.4, v2 = v0, g = 0, cnt = 0;
      for (let i = 0; i < 5 * 60; i++) {
        P.fuel = ac.fuelLb * 0.5; P.thr = 1; P.abToggle = !ac.noAb; P.gStrain = 0; P.gLocT = 0; P.gInputMul = 1;
        pitch = clamp(pitch + (n - (P.G || 1)) * 0.004, 0, 1);
        const cur = Math.atan2(-P.r[1], P.u[1]);
        stepPlayer(W, P, { pitch, roll: clamp((bank - cur) * 2, -0.5, 0.5), yaw: 0, thr: 1, brake: false, gun: false }, DT);
        P.pos[1] = alt; P.vel[1] *= 0.9;
        if (i === 2 * 60) v2 = V.len(P.vel);
        if (i >= 2 * 60) { g += P.G; cnt++; }
      }
      const v = (v2 + V.len(P.vel)) / 2, G = g / cnt;
      return { dv: V.len(P.vel) - v2, rate: G0 * Math.sqrt(Math.max(G * G - 1, 0)) / v * R2D, v };
    };
    let best = { rate: 0, v: 0 }, inst = 0;
    for (const v0 of [120, 150, 180, 210, 240, 270, 300, 330]) {
      const bank = 80 * D2R;
      P.pos = [0, alt, 0]; P.vel = [0, 0, v0]; P.f = [0, 0, 1]; P.w = [0, 0, 0];
      P.r = [Math.cos(bank), -Math.sin(bank), 0]; P.u = [Math.sin(bank), Math.cos(bank), 0]; P.fcs = true; P.alive = true;
      for (let i = 0; i < 2 * 60; i++) {
        P.fuel = ac.fuelLb * 0.5; P.thr = 1; P.abToggle = !ac.noAb; P.gStrain = 0; P.gLocT = 0; P.gInputMul = 1;
        stepPlayer(W, P, { pitch: 1, roll: 0, yaw: 0, thr: 1, brake: false, gun: false }, DT);
        P.pos[1] = alt;
        const G = Math.min(P.G || 1, ac.fcsG + 0.3);
        inst = Math.max(inst, G0 * Math.sqrt(Math.max(G * G - 1, 0)) / V.len(P.vel) * R2D);
      }
      let lo = 1.5, hi = ac.fcsG;
      for (let i = 0; i < 6; i++) {
        const mid = (lo + hi) / 2, r = fly(v0, mid);
        if (r.dv >= 0) { lo = mid; if (r.rate > best.rate) best = { rate: r.rate, v: r.v }; } else hi = mid;
      }
    }
    out[k] = { rate: best.rate, v: best.v, inst: Math.max(inst, best.rate) };
  }
  return out;
}

// VM 안에서 실행: 게임의 미사일 물리로 실제로 쏴서 최대 명중 거리와 최고 속도를 잰다.
// 조건: 고도 5 km, 발사기 · 표적 280 m/s, 표적(F-16) 직선 비행, 방해 · 기만 없음.
function measureMissiles(keys) {
  const DT = 1 / 60, out = {};
  const fly = (key, head, range) => {
    const W = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 1, air: true });
    const P = W.player;
    W.bombers = []; W.wingmen = []; W.ground = []; W.allies = []; W.missiles = []; W.decoys = [];
    const T = mkAc('escort', [0, 5000, range], [0, 0, head ? -280 : 280], { side: 1, code: 'B', model: 'f16', radius: 6, hp: 1e9, hpMax: 1e9 });
    T.f = [0, 0, head ? -1 : 1]; T.r = [head ? -1 : 1, 0, 0]; T.u = [0, 1, 0];
    W.escorts = [T];
    P.pos = [0, 5000, 0]; P.vel = [0, 0, 280]; P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0];
    const lock = () => { P.radar.mode = 'STT'; P.radar.tgt = T.id; P.radar.sttSet = [T.id]; P.radar.tracks[T.id] = { e: T, pos: T.pos.slice(), vel: T.vel.slice(), age: 0, tws: false }; };
    initAirSubsystems(T);
    lock();
    const m = launch(W, P, key, T);
    let top = 0;
    const dmg = () => Object.values(T.subsys).reduce((s, p) => s + ((p && p.dmg) || 0), 0);
    for (let i = 0; i < 60 * 200 && m.alive; i++) {
      W.t += DT;
      T.pos = V.madd(T.pos, T.vel, DT);
      P.pos = V.madd(P.pos, P.vel, DT);
      lock();
      stepMissile(W, m, DT);
      top = Math.max(top, V.len(m.vel));
      if (dmg() > 0 || !T.alive) return { hit: true, top };
      if (i > 300 && V.dist(m.pos, T.pos) > range + 20000) break;
    }
    return { hit: false, top };
  };
  for (const key of keys) {
    const res = { top: 0 };
    for (const head of [true, false]) {
      // 짧은 거리부터 두 배씩 늘려 처음 빗나가는 거리를 찾고, 그 사이를 이분 탐색한다
      let lo = 0, hi = 0;
      for (let r = 900; r <= 260000; r *= 1.6) {
        const s = fly(key, head, r);
        res.top = Math.max(res.top, s.top);
        if (s.hit) lo = r; else if (lo) { hi = r; break; }
        else if (r > 12000) break;
      }
      for (let i = 0; i < 6 && hi; i++) {
        const mid = (lo + hi) / 2, s = fly(key, head, mid);
        res.top = Math.max(res.top, s.top);
        if (s.hit) lo = mid; else hi = mid;
      }
      res[head ? 'front' : 'rear'] = lo;
    }
    res.mach = res.top / soundSpd(5000);
    out[key] = res;
  }
  return out;
}

// ---- 미사일 카드 (BMS 위협 가이드식) ----
function missileSvg(m) {
  const W = 190, H = 132, cy = H / 2;
  const len = Math.max(28, m.lengthM * 14), d = Math.max(4, m.diaM * 30);
  const x0 = 6, nose = x0 + len;
  const at = (deg, r) => [nose + r * Math.cos(deg * D), cy - r * Math.sin(deg * D)];
  const D = Math.PI / 180;
  const wedge = (half, r, style) => {
    const [ax, ay] = at(half, r), [bx, by] = at(-half, r);
    return `<path d="M${nose},${cy} L${ax.toFixed(1)},${ay.toFixed(1)} A${r},${r} 0 ${half > 90 ? 1 : 0} 1 ${bx.toFixed(1)},${by.toFixed(1)} Z" ${style}/>`;
  };
  const R = Math.min(58, W - nose - 34);
  let svg = '';
  if (m.lockDeg != null) svg += wedge(m.lockDeg, R, 'fill="none" stroke="#b7791f" stroke-width="1" stroke-dasharray="4 2"');
  svg += wedge(m.seekDeg, R * 0.82, 'fill="#4a90d9" fill-opacity="0.28" stroke="#2b6cb0" stroke-width="0.8"');
  // 미사일 측면: 동체 · 기수 · 중앙 날개 · 꼬리 날개
  svg += `<g fill="#4b5668"><rect x="${x0}" y="${cy - d / 2}" width="${len - d * 1.6}" height="${d}"/>`
    + `<path d="M${nose - d * 1.6},${cy - d / 2} Q${nose - d * 0.2},${cy - d / 2} ${nose},${cy} Q${nose - d * 0.2},${cy + d / 2} ${nose - d * 1.6},${cy + d / 2} Z"/>`
    + `<path d="M${x0},${cy - d / 2} l0,${-d * 0.9} l${d * 0.8},0 l${d * 1.1},${d * 0.9} Z M${x0},${cy + d / 2} l0,${d * 0.9} l${d * 0.8},0 l${d * 1.1},${-d * 0.9} Z"/>`
    + `<path d="M${x0 + len * 0.42},${cy - d / 2} l${d * 1.2},${-d * 0.7} l${d * 0.7},0 l${d * 0.3},${d * 0.7} Z M${x0 + len * 0.42},${cy + d / 2} l${d * 1.2},${d * 0.7} l${d * 0.7},0 l${d * 0.3},${-d * 0.7} Z"/></g>`;
  svg += `<text x="${W - 3}" y="12" text-anchor="end" font-size="9" fill="#2b6cb0" font-family="Consolas,monospace">시커 ±${Math.round(m.seekDeg)}°</text>`;
  if (m.lockDeg != null) svg += `<text x="${W - 3}" y="${H - 5}" text-anchor="end" font-size="9" fill="#b7791f" font-family="Consolas,monospace">발사 전 록온 ±${m.lockDeg < 10 ? m.lockDeg : Math.round(m.lockDeg)}°</text>`;
  svg += `<text x="${x0}" y="${H - 5}" font-size="8.5" fill="#4a5568" font-family="Consolas,monospace">${m.lengthM.toFixed(2)} m</text>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${svg}</svg>`;
}
const SEEK_NAME = { IR: '적외선', SARH: '반능동 레이더', ARH: '능동 레이더' };
function resist(m) {
  if (m.seek === 'IR') return m.rearOnly || !m.irccm || m.irccm === 'NONE' ? '매우 큼' : { SUSPEND: '큼', GATEWIDTH: '보통', IIR: '작음' }[m.irccm];
  return m.chaffMul >= 0.9 ? '큼' : m.chaffMul >= 0.5 ? '보통' : '작음';
}
function defence(m) {
  if (m.seek === 'IR') {
    if (m.rearOnly) return '후방에서만 록온한다. 뒤를 주지 않으면 된다.';
    return { IIR: '플레어에 잘 속지 않는다. 애프터버너를 끄고 플레어를 뿌리며 급선회한다.', SUSPEND: '플레어를 만나면 잠시 추적을 멈춘다. 그사이에 시야를 벗어난다.', GATEWIDTH: '가까울수록 플레어를 잘 걸러낸다. 멀 때 뿌린다.' }[m.irccm] || '플레어를 뿌리며 급선회한다.';
  }
  if (m.seek === 'SARH') return '발사기의 록온이 끊기면 유도를 잃는다. 록온을 끊는 것이 최선이다.';
  return `${m.pit ? km(m.pit) + '에서 시커가 켜진다. ' : ''}빔 기동과 채프를 유지한다.${m.chaffMul < 0.6 ? ' 채프에 잘 속지 않으므로 지형을 함께 쓴다.' : ''}`;
}
// 자기 무장을 쓰는 요령 (시리즈 교범용)
function employment(m) {
  if (m.seek === 'IR') {
    if (m.rearOnly) return '표적의 후방에서 기수를 맞춰 록온한다. 발사할 때까지 기수를 표적에 둔다.';
    return { IIR: '록온을 3초가량 유지한 뒤 쏘면 플레어에 거의 속지 않는다.', SUSPEND: '플레어를 만나면 잠시 추적을 멈춘다. 표적이 플레어를 뿌리기 어려운 근거리에서 쏜다.', GATEWIDTH: '표적에 가까워질수록 플레어를 걸러낸다. 먼 거리에서 쏘지 않는다.' }[m.irccm] || '플레어에 약하다. 표적의 후미에서 가까이 붙어 쏜다.';
  }
  if (m.seek === 'SARH') return '명중할 때까지 STT 록온을 유지한다.';
  return `${m.pit ? km(m.pit) + '에서 스스로 탐색을 시작한다. ' : ''}그때까지 추적을 유지하고, 이후에는 이탈할 수 있다.`;
}
function missileCard(k, data, userList, own) {
  const m = data.missiles[k], f = data.flight[k];
  const cap = (r, lockR) => Math.min(r, m.seek === 'IR' ? Math.max(lockR, m.loal || 0) : m.allow5);
  const front = cap(f.front, m.irHead), rear = cap(f.rear, m.irTail);
  const scale = m.seek === 'IR' ? 20000 : 150000;
  const bar = (v) => `<span class="rbar"><i style="width:${Math.min(100, v / scale * 100).toFixed(0)}%"></i></span>${v ? km(v) : '불가'}`;
  const notes = [
    `최대 ${m.gmax} G · 선회 ${m.turn}°/s · 추진 ${m.burn}초 · 비행 ${m.life}초 · ${num(m.lb)} lb`,
    m.seek === 'IR' ? `시커 록온 거리 후미 ${km(m.irTail)} · 정면 ${m.irHead ? km(m.irHead) : '불가'}${m.loal ? ` · 록온 전 발사 ${km(m.loal)}` : ''}`
      : `발사 허용 (고도 1 km / 10 km) ${km(m.r1)} / ${km(m.r10)}${m.seek === 'ARH' && m.pit ? ` · 능동 탐색 ${km(m.pit)}` : ''}`,
  ];
  return `<div class="mcard">
  <div class="mc-art"><b>${m.name}</b>${missileSvg(m)}</div>
  <table class="mc-spec"><tbody>
    <tr><td>유도</td><td class="seek-${m.seek}">${SEEK_NAME[m.seek]}${m.rearOnly ? ' (후방 전용)' : ''}</td></tr>
    <tr><td>정면 사거리</td><td>${bar(front)}</td></tr>
    <tr><td>후방 사거리</td><td>${bar(rear)}</td></tr>
    <tr><td>${m.seek === 'IR' ? '플레어' : '채프'} 영향</td><td>${resist(m)}</td></tr>
    <tr><td>최고 속도</td><td>M ${f.mach.toFixed(1)}</td></tr>
  </tbody></table>
  <div class="mc-notes"><p><b>명칭</b> ${data.nato[k] || m.name}</p><p><b>운용</b> ${userList || '—'}</p><p>${notes.join('<br />')}</p><p>${own ? employment(m) : defence(m)}</p></div>
</div>`;
}
const CARD_LEGEND = `<p>그림의 <b>파란 부채꼴</b>은 비행 중 시커가 표적을 따라갈 수 있는 각, <b>주황 점선</b>은 발사 전에 록온할 수 있는 각(기수 기준, 적외선 미사일)이다. 사거리는 고도 5 km에서 발사기와 직선 비행하는 표적이 모두 280 m/s일 때, 기만 없이 명중한 가장 먼 발사 거리다. 발사가 승인되는 거리와 시커 록온 거리를 넘지 않는다. 고도가 높으면 늘고 표적이 기동하면 준다.</p>`;

function modelShapes(ctx, keys) {
  return JSON.parse(vm.runInContext(`JSON.stringify(Object.fromEntries(${JSON.stringify(keys)}.map((k) => {
    const M = MODELS[k] || MODELS.f16;
    return [k, { parts: M.parts.map((p) => p[0]), rotors: (M.mainRotors || []).map((r) => ({ pos: r.pos, radius: r.radius })) }];
  })))`, ctx));
}

// ---- 도면 (3D 모델을 투영) ----
const AXES = { top: (q) => [q[0], -q[2]], side: (q) => [q[2], -q[1]], front: (q) => [q[0], -q[1]] };
function projectSvg(shape, view, widthPx, extra) {
  const pr = AXES[view];
  const polys = shape.parts.map((p) => p.map(pr));
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
  for (const p of polys) for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const pad = (x1 - x0) * 0.04;
  x0 -= pad; x1 += pad; y0 -= pad; y1 += pad;
  const more = extra ? extra({ x0, x1, y0, y1 }) : { svg: '', y1 };
  y1 = Math.max(y1, more.y1);
  const h = widthPx * (y1 - y0) / (x1 - x0);
  const body = polys.map((p) => `<polygon points="${p.map((q) => q[0].toFixed(2) + ',' + q[1].toFixed(2)).join(' ')}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${widthPx}" height="${h.toFixed(0)}" viewBox="${x0.toFixed(2)} ${y0.toFixed(2)} ${(x1 - x0).toFixed(2)} ${(y1 - y0).toFixed(2)}"><g fill="#6b7a90" stroke="#3b475a" stroke-width="${((x1 - x0) / widthPx * 0.6).toFixed(3)}" stroke-linejoin="round">${body}</g>${more.svg}</svg>`;
}
function stationSvg(shape, stations) {
  let half = 0;
  for (const p of shape.parts) for (const q of p) half = Math.max(half, Math.abs(q[0]));
  return projectSvg(shape, 'front', 660, ({ y1 }) => {
    const r = half * 0.042;
    let svg = '', bottom = y1;
    const sorted = stations.map((s, i) => ({ i, x: s.bx * half })).sort((a, b) => a.x - b.x);
    let lastX = -1e9, row = 0;
    for (const s of sorted) {
      row = s.x - lastX < r * 2.3 ? (row + 1) % 3 : 0;
      lastX = s.x;
      const y = y1 + r * 1.6 + row * r * 2.3;
      svg += `<line x1="${s.x}" y1="${y1 - r}" x2="${s.x}" y2="${y - r}" stroke="#8a98ad" stroke-width="${r * 0.12}"/><circle cx="${s.x}" cy="${y}" r="${r}" fill="#0f2c4c"/><text x="${s.x}" y="${y + r * 0.38}" font-size="${r * 1.15}" text-anchor="middle" fill="#fff" font-family="Consolas,monospace">${s.i + 1}</text>`;
      bottom = Math.max(bottom, y + r * 1.4);
    }
    return { svg, y1: bottom };
  });
}

// ---- 공통 HTML ----
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const km = (m) => (m / 1000 >= 20 ? Math.round(m / 1000) : Math.round(m / 100) / 10) + ' km';
const num = (v, d = 0) => Number(v).toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: d });
const table = (head, rows, cls) => `<table${cls ? ` class="${cls}"` : ''}>${head ? `<thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead>` : ''}<tbody>${rows.map((r) => `<tr>${r.map((c, i) => (i === 0 ? `<td><b>${c}</b></td>` : `<td>${c}</td>`)).join('')}</tr>`).join('')}</tbody></table>`;
const EXTRA_CSS = `
    figure { margin: 8px 0 14px 0; text-align: center; page-break-inside: avoid; break-inside: avoid; }
    figure img { width: 100%; border: 1px solid var(--border-strong); }
    figcaption { font-size: 8.4pt; color: var(--ink-muted); margin-top: 3px; }
    .views { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
    .card { border: 1px solid var(--border-strong); margin: 0 0 9px 0; page-break-inside: avoid; break-inside: avoid; }
    .cover-page { min-height: 244mm; }
    .cover-hero { margin: 12mm 0 8mm 0; }
    .card h3 { margin: 0; padding: 4px 9px; background: var(--accent); color: #fff; font-size: 10pt; display: flex; justify-content: space-between; }
    .card .card-body { display: flex; gap: 9px; padding: 6px 9px; }
    .card .card-art { width: 120px; flex: none; display: flex; align-items: center; justify-content: center; }
    .card .card-art svg { max-width: 120px; max-height: 135px; height: auto; }
    .card table { margin: 0; font-size: 8.3pt; }
    .card td { padding: 2px 6px; }
    .card p { margin: 4px 0 0 0; font-size: 8.6pt; }
    table.compact { font-size: 8pt; page-break-inside: auto; break-inside: auto; }
    .toc-list li { padding: 2.5px 0; }
    .toc-list li.toc-ch { margin-top: 4px; }
    table.compact td, table.compact th { padding: 2px 5px; }
    .mcard { display: flex; gap: 8px; align-items: stretch; border-top: 2px solid var(--border-strong); padding: 5px 0 7px 0; page-break-inside: avoid; break-inside: avoid; }
    .mcard .mc-art { width: 190px; flex: none; font-size: 10pt; }
    .mcard .mc-art svg { display: block; }
    .mcard .mc-spec { width: 190px; flex: none; margin: 0; font-size: 8.2pt; align-self: flex-start; }
    .mcard .mc-spec td { padding: 2px 5px; white-space: nowrap; }
    .mcard .mc-notes { flex: 1; font-size: 7.9pt; line-height: 1.45; }
    .mcard .mc-notes p { margin: 0 0 3px 0; text-align: left; }
    .rbar { display: inline-block; width: 46px; height: 6px; background: #dde3ec; margin-right: 4px; vertical-align: 1px; }
    .rbar i { display: block; height: 6px; background: var(--accent); }
    td.seek-IR { color: #a3308f; font-weight: 700; }
    td.seek-ARH { color: #0b6b52; font-weight: 700; }
    td.seek-SARH { color: #9a5b00; font-weight: 700; }
`;
function baseCss() {
  const html = fs.readFileSync(path.join(ROOT, 'docs', 'TUA-Technical-Manual.html'), 'utf8');
  return html.slice(html.indexOf('<style>') + 7, html.indexOf('</style>')) + EXTRA_CSS;
}
function page(meta, chapters) {
  const toc = chapters.map((c, i) => {
    const subs = [...c.body.matchAll(/<h2>([\s\S]*?)<\/h2>/g)].map((m) => `<li class="toc-sub"><span>${m[1]}</span></li>`).join('');
    return `<li class="toc-ch"><a href="#ch${i + 1}">제${i + 1}장 ${c.title}</a><span>CH ${i + 1}</span></li>${subs}`;
  }).join('');
  const body = chapters.map((c, i) => `
    <section class="page-break" id="ch${i + 1}">
      <div class="running-header"><span>${meta.to}</span><span>${c.title}</span></div>
      <div class="chapter-banner"><span class="ch-num">CHAPTER ${i + 1}</span><h1>제${i + 1}장 ${c.title}</h1></div>
      ${c.body}
    </section>`).join('');
  return `<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <title>${meta.to} — ${meta.title} ${meta.subtitle}</title>
  <style>${baseCss()}</style>
</head>
<body>
  <div class="document-wrap">
    <section class="cover-page">
      <div>
        <div class="cover-top"><span>TECHNICAL ORDER ${meta.to.replace(/^TO /, '')}</span><span>REV 1.0</span></div>
        <div class="cover-class">RESTRICTED // AIRCREW USE ONLY</div>
      </div>
      <div class="cover-hero">
        <div class="cover-to-num">${meta.to}</div>
        <h1 class="cover-title">${meta.title}</h1>
        <div class="cover-subtitle">${meta.subtitle}</div>
        <div class="cover-eng">${meta.english}</div>
        ${meta.art ? `<div style="margin-top:14mm">${meta.art}</div>` : ''}
      </div>
      <div class="cover-meta-box">${meta.coverBox}</div>
      <div class="cover-footer"><span>ISSUED BY: IAF AIR OPERATIONS COMMAND</span><span>DOCUMENT ID: ${meta.docId}</span></div>
    </section>
    <section class="page-break">
      <div class="running-header"><span>${meta.to}</span><span>표기 기준 및 목차</span></div>
      <h2>경고·주의·참고 표기 기준</h2>
      <div class="callout warning"><span class="callout-title">경고 (WARNING)</span>지키지 않으면 기체나 조종사를 잃거나 임무에 실패하는 사항.</div>
      <div class="callout caution"><span class="callout-title">주의 (CAUTION)</span>장비 성능 저하, 무장 유도 실패, 전술적 불이익을 부르는 사항.</div>
      <div class="callout note"><span class="callout-title">참고 (NOTE)</span>운용에 도움이 되는 보충 정보.</div>
      <h2>목차</h2>
      <ul class="toc-list">${toc}</ul>
    </section>${body}
  </div>
</body>
</html>
`;
}

// ---- 시리즈 교범 ----
const SHORT = { droptank: '연료탱크', agm: 'AGM-65', ashm: '하푼', gbu32: 'GBU-32', gbu31: 'GBU-31', sdb: 'SDB', jassm: 'JASSM', lrasm: 'LRASM', brimstone: 'Brimstone' };
function seriesDoc(def, data, shapes, bench) {
  const acs = def.aircraft.map((k) => Object.assign({ key: k, label: def.labels[k] }, data.aircraft[k]));
  const nameOf = (ac, id) => SHORT[id] || ac.ammoNames[id] || data.names[id] || id;
  const cols = ['항목', ...acs.map((a) => a.label)];
  const row = (label, f) => [label, ...acs.map(f)];
  const tw = (a) => a.wetN / ((a.emptyLb + a.fuelLb * 0.5) * 4.448);
  const bm = (a, alt) => bench[a.key][alt];
  const specTable = table(cols, [
    row('공허 중량', (a) => num(a.emptyLb) + ' lb'),
    row('내부 연료', (a) => num(a.fuelLb) + ' lb'),
    row('추력 (애프터버너 / 밀리터리, 2기 합)', (a) => `${num(a.wetN / 4.448)} / ${num(a.dryN / 4.448)} lbf`),
    row('추력 대 중량비 (연료 50%)', (a) => num(tw(a), 2)),
    row('주익 면적', (a) => a.S + ' m²'),
    row('하중 한계 (FCS / 구조)', (a) => `${a.fcsG} G / ${a.structG} G`),
    row('받음각 제한', (a) => Math.round(a.aoa) + '°'),
    row('최대 속도 (해면 / 10 km)', (a) => `M ${num(bm(a, '300').maxMach, 2)} / M ${num(bm(a, '10000').maxMach, 2)}`),
    row('순간 선회율 (3 km)', (a) => num(bench[a.key].sust.inst, 1) + ' °/s'),
    row('지속 선회율 (3 km)', (a) => `${num(bench[a.key].sust.rate, 1)} °/s (${num(bench[a.key].sust.v * 1.944)} kt)`),
    row('360° 롤 시간 (300 kt)', (a) => num(bm(a, '3000').roll360Sec, 1) + ' 초'),
    row('레이더 반사 면적', (a) => a.rcs + ' m²'),
  ]);
  const radarTable = table(cols, [
    row('레이더', (a) => a.radar.radar),
    row('방식', (a) => (a.radar.gen === 'AESA' ? '전자주사 (AESA)' : '기계식 펄스 도플러')),
    row('탐지 / 록온 (전투기급)', (a) => `${km(a.radar.detRangeM)} / ${km(a.radar.lockRangeM)}`),
    row('조사각 (좌우 / 상하)', (a) => `±${a.radar.fovDeg}° / ±${a.scan.el}°`),
    row('하방 탐색 거리', (a) => Math.round(a.radar.lookDownMul * 100) + '%'),
    row('동시 록온', (a) => a.maxStt + '기'),
    row('TWS 다표적 살보', (a) => (a.salvo ? a.salvo + '기' : '불가')),
    row('표적 식별 (NCTR)', (a) => ({ SIZE: '크기 등급', FAMILY: '계열', TYPE: '기종' }[a.nctr] || a.nctr)),
  ]);
  const aamKeys = [];
  for (const a of acs) for (const s of a.stations) for (const o of s.options) if (data.missiles[o.id] && !aamKeys.includes(o.id)) aamKeys.push(o.id);
  const users = (k) => acs.filter((a) => a.stations.some((s) => s.options.some((o) => o.id === k))).map((a) => a.label).join(', ');
  const aamCards = CARD_LEGEND + aamKeys.map((k) => missileCard(k, data, users(k), true)).join('');
  const gunTable = table(cols, [
    row('기총', (a) => a.gunName || 'M61A1 20mm'),
    row('장탄수', (a) => a.gun + '발'),
    row('발사율', (a) => num(a.gunRate * 60) + '발/분'),
    row('총 사격 시간', (a) => num(a.gun / a.gunRate, 1) + '초'),
    row('탄띠 (공대공)', (a) => [...new Set(a.belt)].join(' · ')),
  ]);
  const rwrTable = table(cols, [
    row('장비', (a) => a.rwr.model),
    row('플레어 / 채프', (a) => `${a.flare} / ${a.chaff}`),
    row('미사일 접근 경보', (a) => (a.maws ? '있음' : '없음')),
  ]);
  const stations = acs.map((a) => `
<h3>${a.label}</h3>
<figure>${stationSvg(shapes[a.key], a.stations)}<figcaption>정면에서 본 스테이션 위치</figcaption></figure>
${table(['번호', '위치', '탑재 선택'], a.stations.map((s, i) => [i + 1, s.name, s.options.map((o) => nameOf(a, o.id) + (o.qty > 1 ? ` ×${o.qty}` : '')).join(', ')]), 'compact')}`).join('');
  const loadText = (a, l) => {
    const out = [];
    const add = (id, n) => { if (n > 0) out.push(`${nameOf(a, id)} ×${n}`); };
    add(l.aim9Type || 'aim9', l.aim9); add(l.aim120Type || 'aim120', l.aim120); add(l.aim7Type || 'aim7', l.aim7);
    add(l.bomb, l.bombs);
    for (const id of ['gbu31', 'gbu32', 'sdb', 'jassm', 'lrasm', 'agm', 'ashm']) add(id, l[id]);
    return out.join(', ');
  };
  const loadouts = acs.map((a) => {
    const rows = [], seen = new Set();
    ['제공', '타격', '대함'].forEach((label, m) => a.loadouts[m].forEach((l) => {
      const t = loadText(a, l);
      if (!seen.has(t)) { seen.add(t); rows.push([label, t]); }
    }));
    return `<h3>${a.label}</h3>${table(['임무', '장착'], rows, 'compact')}`;
  }).join('');
  const shot = (key, caption) => {
    const rel = `../manual-series/img/${def.shots}-${key}.jpg`;
    if (!fs.existsSync(path.join(OUT_DIR, rel))) throw new Error(`삽화 없음: ${rel} — node scripts/capture_hud.cjs ${def.shots}`);
    return `<figure><img src="${rel}" alt="${esc(caption)}" /><figcaption>${caption}</figcaption></figure>`;
  };
  const sh = shapes[acs[0].key];
  const blocks = {
    specTable, radarTable, aamCards, gunTable, rwrTable, stations, loadouts, flare: acs[0].flare,
    threeView: `<figure><div class="views">${projectSvg(sh, 'top', 150)}<div>${projectSvg(sh, 'side', 280)}<br />${projectSvg(sh, 'front', 210)}</div></div><figcaption>${acs[0].label} 평면 · 측면 · 정면</figcaption></figure>`,
  };
  const fill = (s) => s.replace(/\{shot:(\w+)\|([^}]*)\}/g, (_, k, c) => shot(k, c))
    .replace(/\{(\w+)\}/g, (m, k) => { if (!(k in blocks)) throw new Error('알 수 없는 표식 ' + m); return blocks[k]; });
  return page({
    to: def.to, title: def.title, subtitle: def.subtitle, english: def.english, docId: def.id.toUpperCase(),
    art: projectSvg(sh, 'top', 170),
    coverBox: `<p><strong>적용 대상:</strong> ${def.applies}</p><p><strong>함께 볼 교범:</strong> TO 1F-TUA-1 (공통 비행교범), TO 1F-TUA-TG (위협 가이드)</p><p><strong>적용 제외:</strong> ${def.related}</p>`,
  }, def.chapters.map((c) => ({ title: c.title, body: fill(c.body) })));
}

// ---- 위협 가이드 ----
const GEN = { '-1': '1세대', 0: '2~3세대', 1: '4세대', 2: '4.5세대', 3: '5세대', 4: '6세대' };
function threatDoc(def, data, shapes, bench) {
  const M = data.missiles;
  const wn = (k) => M[k].name;
  const msl = (t) => [t.ir && `${wn(t.ir.key)} ×${t.ir.n}`, t.bvr && `${wn(t.bvr.key)} ×${t.bvr.n}`, t.sarh && `${wn(t.sarh.key)} ×${t.sarh.n}`].filter(Boolean).join(', ') || '없음 (기총만)';
  const threats = [...data.threats].sort((a, b) => a.genIdx - b.genIdx || a.name.localeCompare(b.name));

  // 1. 일반
  const general = `
<h2>1.1 쓰는 법</h2>
<p>출격 전에 임무 구역의 방공망과 적기를 확인한다. 카드의 수치는 비교용이다. 임무 연대가 낮으면 방공망과 함정이 아래 표의 낮은 단계로 배치된다.</p>
<h2>1.2 공통 원칙</h2>
<ul>${def.general.map((g) => `<li>${g}</li>`).join('')}</ul>`;

  // 2. RWR
  const codeRows = threats.map((t) => `${t.code}&nbsp;=&nbsp;${t.name}`);
  const codeCols = [];
  for (let i = 0; i < codeRows.length; i += 4) codeCols.push([0, 1, 2, 3].map((j) => codeRows[i + j] || ''));
  const rwr = `
<h2>2.1 기호</h2>
${table(['기호', '뜻', '조치'], [
    ['기종 부호', '적 전투기의 레이더. 마름모 안에 부호가 뜬다', '아래 부호표로 기종을 확인한다'],
    ['?', `${km(data.rwrIdRange)} 밖의 공중 레이더`, '접근 방위를 감시한다'],
    ['A', '구형 아날로그 경보기에 잡힌 공중 레이더. 방위가 거칠다', '기수를 돌려 확인한다'],
    ['S', '지대공 포대 또는 함정 레이더', '점멸하면 록온. 지형 뒤로 숨거나 빔 기동'],
    ['M', '유도 중인 레이더 미사일', '즉시 빔 기동 + 채프'],
    ['IR', '적외선 미사일 (접근 경보기 장착기만)', '플레어 + 급선회'],
  ])}
<div class="callout caution"><span class="callout-title">주의 (CAUTION)</span>대공포는 레이더 경보를 내지 않는다. 접근 경보기가 없는 기체는 적외선 미사일도 시현되지 않는다.</div>
<h2>2.2 SPO-15 분류 (동구권 아날로그)</h2>
${table(['글자', '위협'], [['П', '전투기 · 미사일'], ['З', '장거리 지대공 · 함대공'], ['X', '중거리 지대공'], ['H', '단거리 지대공'], ['F', '조기경보 레이더'], ['C', '조기경보기']], 'compact')}
<h2>2.3 기종 부호표</h2>
${table(null, codeCols, 'compact')}`;

  // 3. 지대공
  const S = data.sam, tiers = [['표준', null], ['구세대', S.tiers[1]], ['현대', S.tiers[2]]];
  const samRow = (label, f) => [label, ...tiers.map(([, t]) => f(t))];
  const mul = (t, k) => (t ? t[k] : 1), mm = (t, k) => (t ? t.msl[k] : 1);
  const A = data.aag, atiers = [null, A.tiers[0], A.tiers[1], A.tiers[2]];
  const ground = `
<h2>3.1 지대공 미사일 포대</h2>
${table(['항목', '표준', '구세대 (SA-6)', '현대 (S-300 / Patriot)'], [
    samRow('탐색 / 록온 거리', (t) => `${km(S.base.searchRange * mul(t, 'searchRangeMul'))} / ${km(S.base.lockRange * mul(t, 'lockRangeMul'))}`),
    samRow('록온에 걸리는 시간', (t) => num(S.base.lockTime * mul(t, 'lockTimeMul'), 1) + '초'),
    samRow('재발사 간격', (t) => num(S.base.reload * mul(t, 'reloadMul'), 1) + '초'),
    samRow('록온 가능 최저 고도 (지면 위)', (t) => (t ? t.minAGL : S.base.minAGL) + ' m'),
    samRow('최소 사거리', () => km(S.base.minRange)),
    samRow('미사일 최고 속도', (t) => num(S.msl.vmax * mm(t, 'vmaxMul')) + ' m/s'),
    samRow('미사일 최대 G', (t) => num(S.msl.gmax * mm(t, 'gmaxMul'))),
    samRow('탑재 미사일', () => S.base.stock + '발'),
  ])}
<p>탄두는 근접신관(약 ${S.msl.fuze} m)이며 파편 피해는 운에 좌우된다. 레이더가 3 km 밖의 표적을 쫓을 때 시선 속도가 28 m/s 이하이면 놓치고, 약 2.6초 동안 다시 잡지 못한다.</p>
<div class="callout warning"><span class="callout-title">경고 (WARNING)</span>S 기호가 점멸하면 곧 발사된다. 최저 고도 아래로 내려가거나 지형 뒤로 숨고, 발사됐으면 빔 기동을 유지한다.</div>
<h2>3.2 대공포</h2>
${table(['항목', '표준', '2차대전형', '구형 광학', '현대 레이더'], [
    ['유효 사거리', ...atiers.map((t) => km(A.base.range * (t ? t.rangeMul : 1)))],
    ['발사율 (발/초)', ...atiers.map((t) => num(A.base.rate * (t ? t.rateMul : 1), 0))],
    ['탄착 산포 (클수록 부정확)', ...atiers.map((t) => num(t ? t.sigmaMul : 1, 2) + '×')],
    ['한 발 위력', ...atiers.map((t) => num(t ? t.dmgMul : 1, 2) + '×')],
  ])}
<p>레이더 경보가 없다. 사거리 안에서는 직선 비행을 하지 않고, 폭탄을 떨어뜨린 직후 벗어난다. 가장 오래된 연대에는 지대공 미사일 대신 고사포만 배치된다.</p>
<h2>3.3 협곡 고도제한 요격망</h2>
<p>지정 협곡에서 제한 고도를 넘으면 ${data.alt.warnTime}초 경고 뒤 고속 요격탄(${num(data.alt.speed)} m/s, ${data.alt.gmax} G)이 올라온다. 채프나 급기동으로 벗어나려 하지 말고 고도를 내려 지형에 가린다.</p>`;

  // 4. 함정
  const H = data.ship, st = [H.tiers[1], H.tiers[2]];
  const ships = `
<h2>4.1 함형</h2>
${table(['함형', '장거리 미사일', '단거리 미사일', '근접방어기관포'], Object.values(H.hulls).map((h) => [h.name, h.samStock + '발', h.essmStock + '발', h.ciwsMounts + '문']))}
<h2>4.2 무기 체계</h2>
${table(['항목', '냉전 함대', '현대 함대'], [
    ['장거리 미사일', ...st.map((t) => t.samName)],
    ['장거리 록온 거리 / 시간', ...st.map((t) => `${km(H.sam.lockRange * t.samRangeMul)} / ${num(H.sam.lockTime * t.samLockTimeMul, 1)}초`)],
    ['장거리 연속 발사', ...st.map((t) => Math.min(H.sam.salvo, t.samSalvoCap) + '발, 재장전 ' + num(H.sam.reload * t.samReloadMul, 0) + '초')],
    ['장거리 최고 속도 / G', ...st.map((t) => `${num(H.msl.vmax * t.samVmaxMul)} m/s · ${num(H.msl.gmax * t.samGmaxMul)} G`)],
    ['단거리 미사일', ...st.map((t) => t.essmName)],
    ['단거리 록온 거리', ...st.map((t) => km(H.essm.lockRange * t.essmRangeMul))],
    ['단거리 최고 속도 / G', ...st.map((t) => `${num(H.essmMsl.vmax * t.essmVmaxMul)} m/s · ${num(H.essmMsl.gmax * t.essmGmaxMul)} G`)],
    ['근접방어기관포 사거리', ...st.map((t) => km(H.ciws.range * t.ciwsRangeMul))],
  ])}
<p>장거리 미사일은 최소 ${km(H.sam.minRange)}, 지면·해면 위 ${H.sam.minAGL} m 이상의 표적을 록온한다. 2차대전 함대는 대공포만 갖는다.</p>
<div class="callout warning"><span class="callout-title">경고 (WARNING)</span>현대 함대는 100 km 가까운 거리에서 록온한다. 해면 가까이 접근하고, 대함 미사일은 여러 발을 동시에 도달시킨다. 근접방어기관포 사거리 안에는 들어가지 않는다.</div>`;

  // 5. 항공기
  const card = (t) => {
    const b3 = bench[t.model]['3000'], bH = bench[t.model]['10000'], su = bench[t.model].sust;
    const rows = [
      ['레이더', t.radar ? `${t.radar.name} · 탐지 ${km(t.radar.det)} / 록온 ${km(t.radar.lock)}` : '없음'],
      ['공대공', msl(t)],
      ['속도 / 선회', `M ${num(bH.maxMach, 1)} · 순간 ${num(su.inst, 1)}°/s · 지속 ${num(su.rate, 1)}°/s · 롤 ${num(b3.roll360Sec, 1)}초`],
      ['생존성', `내구 ${t.hp} · 반사 면적 ${t.rcs} m²${t.maws ? ' · 미사일 접근 경보' : ''}`],
    ];
    return `<div class="card"><h3><span>[${t.code}] ${t.name}</span><span>${GEN[t.genIdx]} · ${t.bloc === 'east' ? '동구권' : '서방권'}</span></h3>
<div class="card-body"><div class="card-art">${projectSvg(shapes[t.model], 'top', 120)}</div><div style="flex:1">${table(null, rows)}<p>${def.notes[t.code] || ''}</p></div></div></div>`;
  };
  const missing = threats.filter((t) => !def.notes[t.code]).map((t) => t.code);
  if (missing.length) throw new Error('교전 요령 없음: ' + missing.join(', '));
  const fighters = `
<h2>5.1 비교표</h2>
${table(['기종', '세대', '지속 선회', '최대 속도', '중거리', '단거리'], threats.map((t) => [
    t.name, GEN[t.genIdx], num(bench[t.model].sust.rate, 1) + '°/s', 'M ' + num(bench[t.model]['10000'].maxMach, 1),
    t.bvr ? wn(t.bvr.key) : t.sarh ? wn(t.sarh.key) : '—', t.ir ? wn(t.ir.key) : '—']), 'compact')}
<p>선회율은 고도 3 km, 연료 50%, 무장 없음, 애프터버너 기준이다. 최대 속도는 고도 10 km 기준이다.</p>
<h2>5.2 기종 카드</h2>
${threats.map(card).join('')}`;
  const bombers = `
<h2>6.1 폭격기 편대</h2>
${table(['기종', '연대', '속도', '내구', '방어 기총 사거리', '대항책'], Object.values(data.bombers).flatMap((t) => [t.std, t.fast].map((b) => [
    b.name, t.label.replace(/ \(.*\)/, ''), b.mach1 ? `M ${b.mach0} → ${b.mach1}` : `${b.spd} m/s`, b.hp, km(b.gunRange), b.cm ? b.cm + '회' : '없음'])), 'compact')}
<p>폭격기는 후방 방어 기총을 쓴다. 기총 사거리 안에서 정후방에 머물지 않는다. 고속형은 시간이 갈수록 빨라지므로 정면이나 측면에서 먼저 요격한다.</p>`;

  // 7. 미사일
  const used = [];
  for (const t of threats) for (const s of [t.ir, t.bvr, t.sarh]) if (s && !used.includes(s.key)) used.push(s.key);
  used.sort((a, b) => ({ IR: 0, SARH: 1, ARH: 2 }[M[a].seek] - { IR: 0, SARH: 1, ARH: 2 }[M[b].seek]) || (M[a].r10 || M[a].irTail) - (M[b].r10 || M[b].irTail));
  const users = (k) => threats.filter((t) => [t.ir, t.bvr, t.sarh].some((s) => s && s.key === k)).map((t) => t.name).join(', ');
  const missiles = `
<h2>7.1 읽는 법</h2>
${CARD_LEGEND}
<h2>7.2 미사일 카드</h2>
${used.map((k) => missileCard(k, data, users(k))).join('')}`;

  return page({
    to: def.to, title: def.title, subtitle: def.subtitle, english: def.english, docId: 'TUA-TG-001', art: projectSvg(shapes.su57, 'top', 170),
    coverBox: '<p><strong>적용 대상:</strong> 전 조종사</p><p><strong>문서 목적:</strong> 마주칠 방공망 · 함정 · 적기 · 미사일의 성능과 대응을 정리한다.</p>',
  }, [
    { title: '일반', body: general }, { title: '레이더 경보 기호', body: rwr }, { title: '지대공 방공', body: ground },
    { title: '함정', body: ships }, { title: '적 전투기', body: fighters }, { title: '적 폭격기', body: bombers }, { title: '공대공 미사일', body: missiles },
  ]);
}

function main() {
  const only = process.argv[2];
  const defs = fs.readdirSync(SRC_DIR).filter((f) => f.endsWith('.cjs') && !f.startsWith('_')).map((f) => require(path.join(SRC_DIR, f)))
    .filter((d) => !only || d.id === only);
  if (!defs.length) throw new Error('대상 없음: ' + only);
  const seriesKeys = defs.flatMap((d) => d.aircraft || []);
  const probe = loadBench([]).createGameVm(null);
  const enemyKeys = JSON.parse(vm.runInContext('JSON.stringify([...new Set(Object.values(ENEMY_TYPES).map((e) => e.model))])', probe));
  const needThreat = defs.some((d) => d.id === 'threat-guide');
  const benchKeys = [...new Set([...seriesKeys, ...(needThreat ? enemyKeys : [])])];
  const bench = loadBench(benchKeys).runBench(null).aircraft;

  const ctx = loadBench([]).createGameVm(null);
  vm.runInContext("window.location.search='?test'", ctx);
  const data = JSON.parse(vm.runInContext(`JSON.stringify((${extractInGame})(${JSON.stringify(seriesKeys)}))`, ctx));
  const shapes = modelShapes(ctx, [...new Set([...seriesKeys, ...enemyKeys, 'su57'])]);
  const sust = JSON.parse(vm.runInContext(`JSON.stringify((${sustainedTurn})(${JSON.stringify(benchKeys)}))`, loadBench([]).createGameVm(null)));
  for (const k of benchKeys) bench[k].sust = sust[k];
  const used = new Set(data.threats.flatMap((t) => [t.ir, t.bvr, t.sarh].filter(Boolean).map((s) => s.key)));
  for (const a of Object.values(data.aircraft)) for (const s of a.stations) for (const o of s.options) if (data.missiles[o.id]) used.add(o.id);
  data.flight = JSON.parse(vm.runInContext(`JSON.stringify((${measureMissiles})(${JSON.stringify([...used])}))`, loadBench([]).createGameVm(null)));
  data.nato = require(path.join(SRC_DIR, '_missiles.cjs'));

  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const def of defs) {
    const isThreat = def.id === 'threat-guide';
    const html = isThreat ? threatDoc(def, data, shapes, bench) : seriesDoc(def, data, shapes, bench);
    const base = def.to.replace(/\s+/g, '-');
    const htmlPath = path.join(OUT_DIR, base + '.html');
    fs.writeFileSync(htmlPath, html, 'utf8');
    execFileSync(process.execPath, [path.join(__dirname, 'build_manual_pdf.cjs'), '--in=' + htmlPath, '--out=' + htmlPath.replace(/\.html$/, '.pdf')], { stdio: 'pipe' });
    console.log(`built ${path.relative(ROOT, htmlPath)} (+pdf)`);
  }
}
main();
