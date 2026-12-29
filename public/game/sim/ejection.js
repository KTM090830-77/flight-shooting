// [sim/ejection.js] 사출 좌석(제로-제로) · 낙하산 · 조종사 구조 작전 (싱글 플레이)
//  - 사출은 언제든 가능하다(Backspace 또는 End 두 번). 좌석은 콕핏 위쪽(P.u)으로 가속하므로 뒤집힌 저고도에서는 땅으로 쏘아진다
//  - 낙하산이 펴져 강하 속도가 줄기 전에 땅에 닿으면 사망
//  - 수치: 사출 가속 12~14G · ACES II 배면 최저 사출 고도 약 40m (Wikipedia "Ejection seat")
//  - 생존하면 기지에서 구조 헬기(UH-60M 또는 CH-53K)를 몰고 가 태워 온 뒤 예비기로 재출격한다 (작전당 1회)
const EJECT_SPEC = {
  boostG: 13, boostT: 0.3,     // 좌석 사출 · 로켓 가속
  chuteT: 0.8,                 // 낙하산이 펼쳐지는 시각
  chuteRate: 3.5,              // 펼쳐진 뒤 강하 속도에 수렴하는 빠르기 (1/s)
  sinkMs: 6.5,                 // 낙하산 강하 속도
  safeSinkMs: 12,              // 이보다 빠르게 닿으면 사망
  seatDragK: 0.0012,
  skipT: 6, skipAgl: 80, skipToAgl: 50,   // 높은 고도의 낙하산 강하는 건너뛴다
  confirmT: 0.8,               // End 두 번 누름 간격
  landedPauseT: 2.5,
};
const RESCUE_SPEC = {
  helis: [
    { key: 'uh60m', label: 'UH-60M 블랙 호크', desc: '민첩하다 · 조종에 바로 따라온다' },
    { key: 'ch53k', label: 'CH-53K 킹 스탤리온', desc: '빠르다 · 3발 엔진 · 맷집이 좋다 · 조종 반응이 묵직하다' },
  ],
  kpMul: 0.7,
  spotMaxDist: 10000,   // 착지한 조종사가 자리 잡는 곳: 구조 헬기 출발 기지에서 이 거리 안의 평지
  pickupR: 45, baseR: 140, agl: 8, spd: 4, vspd: 2, holdT: 3,
  skipMinDist: 9000, skipLeaveDist: 5000, threatR: 15000,
};

// 사출할 수 없는 이유 (가능하면 null)
function ejectBlockReason(W) {
  const P = W && W.player;
  if (!P || !P.alive || W.over || W.cutscene || W.eject) return '지금은 사출할 수 없습니다';
  if (W.isMultiplayer) return '멀티플레이에서는 아직 사출을 지원하지 않습니다';
  if (W.isTraining) return '훈련 과정에서는 사출할 수 없습니다';
  const k = P.ac.key;
  if (P.isSurface || P.ac.isAc130 || (P.ac.isHeli && k !== 'ka52')) return '이 기체에는 사출 좌석이 없습니다';
  if (k === 'adf11f') return '무인 코어 기체에는 사출 좌석이 없습니다';
  return null;
}
// 생존해도 구조 작전을 벌일 수 없는 이유 (가능하면 null)
function rescueBlockReason(W) {
  if (W.reserveUsed) return '남은 예비기가 없습니다';
  if (W.mission === 5.6 || W.mission === 6 || W.mission === 11) return '이 작전에는 구조 헬기를 보낼 수 없습니다';
  return null;
}
function requestEject(W) {
  const why = ejectBlockReason(W);
  if (why) { msg(W, why, 2); return false; }
  if (W.ejectArmT == null || W.t - W.ejectArmT > EJECT_SPEC.confirmT) {
    W.ejectArmT = W.t;
    call(W, 'EJECT ARMED — 한 번 더', '#ffd24a');
    return false;
  }
  startEject(W);
  return true;
}
function startEject(W) {
  const P = W.player;
  // 미션 5 착륙 단계의 비상 탈출은 기존 스토리 분기를 따른다
  if (W.mission === 5 && W.phase === 'LANDING') { killAc(W, P, '비상 탈출'); return; }
  const up = V.norm(P.u);
  const pos = V.madd(P.pos, up, 1.5);
  W.wrecks = W.wrecks || [];
  W.wrecks.push(Object.assign({}, P, { kind: 'wreck', alive: true, pos: P.pos.slice(), vel: P.vel.slice(), f: P.f.slice(), r: P.r.slice(), u: P.u.slice() }));
  W.eject = { pos, vel: P.vel.slice(), up, t: 0, landedT: 0, landed: false, heading: V.norm([P.f[0], 0, P.f[2]]) };
  W.fx.push({ type: 'ejectChute', pos, t: 0, dur: 600, ally: true, manual: true });
  P.alive = false; P.ejected = true; W.ejectArmT = null;
  call(W, 'EJECT! EJECT! EJECT!', '#ff4a4a');
  msg(W, '비상 탈출! 낙하산이 펴지기를 기다립니다', 3);
}
function ejectGround(W, pos) {
  return typeof getHeliDeckHeight === 'function' ? getHeliDeckHeight(W, { pos }) : terrainH(pos[0], pos[2]);
}
function failEject(W) {
  const P = W.player, E = W.eject;
  W.over = 'DEAD';
  W.deathCause = '사출 실패 — 낙하산이 펴지기 전에 지면에 충돌';
  W.lastHitMeta = { kind: 'ENV', wpnName: W.deathCause, seek: 'NONE', ownerId: null, ownerName: W.deathCause, ownerPos: E.pos.slice(), ownerVel: [0, 0, 0], mslPos: E.pos.slice(), mslVel: [0, 0, 0] };
  P.pos = E.pos.slice();
  if (typeof buildBlackboxAar === 'function') { try { buildBlackboxAar(W, W.deathCause); } catch (e) { console.warn('AAR skip:', e); } }
  call(W, 'PILOT KIA', '#ff3333');
}
function stepSeat(W, dt) {
  const E = W.eject, S = EJECT_SPEC;
  if (!E.landed) {
    E.t += dt;
    if (E.t < S.chuteT) {
      const sp = V.len(E.vel);
      for (let i = 0; i < 3; i++) {
        let a = -S.seatDragK * sp * E.vel[i] - (i === 1 ? G0 : 0);
        if (E.t <= S.boostT) a += E.up[i] * S.boostG * G0;
        E.vel[i] += a * dt;
      }
    } else {
      const wind = (W.env && W.env.windVec) || [0, 0, 0];
      const want = [(wind[0] || 0) * 0.5, -S.sinkMs, (wind[2] || 0) * 0.5];
      const k = Math.min(1, S.chuteRate * dt);
      for (let i = 0; i < 3; i += 2) E.vel[i] += (want[i] - E.vel[i]) * k;
      // 올라가는 동안에는 산줄이 팽팽하지 않아 중력만 받는다
      if (E.vel[1] > 0) E.vel[1] -= G0 * dt;
      else E.vel[1] += (want[1] - E.vel[1]) * k;
    }
    // 낙하산 효과가 같은 위치 배열을 쓰므로 제자리에서 갱신한다
    for (let i = 0; i < 3; i++) E.pos[i] += E.vel[i] * dt;
    // 높은 곳에서 펴진 낙하산은 몇 분씩 걸리므로, 바람에 밀린 거리만 반영해 지면 근처로 넘긴다
    const agl = E.pos[1] - ejectGround(W, E.pos);
    if (E.t >= S.skipT && agl > S.skipAgl && -E.vel[1] <= S.safeSinkMs) {
      const wind = (W.env && W.env.windVec) || [0, 0, 0], secs = (agl - S.skipToAgl) / S.sinkMs;
      E.pos[0] += (wind[0] || 0) * 0.5 * secs;
      E.pos[2] += (wind[2] || 0) * 0.5 * secs;
      E.pos[1] = ejectGround(W, E.pos) + S.skipToAgl;
      call(W, '강하 구간 통과', '#8de4ff');
    }
    const gh = ejectGround(W, E.pos) + 1;
    if (E.pos[1] <= gh) {
      const sink = -E.vel[1];
      E.pos[1] = gh;
      if (E.t < S.chuteT || sink > S.safeSinkMs) { failEject(W); return; }
      E.landed = true; E.vel = [0, 0, 0];
      call(W, 'PILOT ON THE GROUND — SURVIVED', '#7dff8a');
    }
    return;
  }
  E.landedT += dt;
  if (E.landedT < S.landedPauseT) return;
  if (E.choosing) return;   // 헬기를 고를 때까지 대기
  const why = rescueBlockReason(W);
  if (why) {
    W.over = 'FAIL';
    W.deathCause = '조종사는 생존했으나 작전 실패 — ' + why;
    return;
  }
  E.choosing = true;
  msg(W, '구조 헬기를 고르십시오: [1] UH-60M 블랙 호크  [2] CH-53K 킹 스탤리온', 6);
}
function chooseRescueHeli(W, idx) {
  const h = RESCUE_SPEC.helis[idx];
  if (!W.eject || !W.eject.choosing || !h || W.over) return false;
  startRescue(W, h.key);
  return true;
}
function stepWrecks(W, dt) {
  for (const k of (W.wrecks || [])) {
    if (!k.alive) continue;
    k.vel[1] -= G0 * 0.7 * dt;
    k.vel = V.mul(k.vel, 1 - 0.02 * dt);
    k.pos = V.madd(k.pos, k.vel, dt);
    if (V.len(k.vel) > 1) {
      k.f = V.norm(k.vel);
      k.r = V.norm(rotV(k.r, k.f, 0.9 * dt));
      k.u = V.norm(V.cross(k.f, k.r));
      k.r = V.cross(k.u, k.f);
    }
    if (k.pos[1] <= ejectGround(W, k.pos) + 2) {
      k.alive = false;
      W.fx.push({ type: 'boom', pos: k.pos.slice(), t: 0, big: true });
    }
  }
  if (W.wrecks) W.wrecks = W.wrecks.filter((k) => k.alive);
}

// ── 구조 작전
function rescueCarrier(W) {
  if ((W.mission === 4 || W.mission === 8) && W.carrier && W.carrier.alive) return W.carrier.pos;
  if (W.mission === 5.5 && typeof MISSION45 !== 'undefined') return MISSION45.carrierPos;
  return null;
}
function rescueBase(W) {
  const c = rescueCarrier(W);
  if (c) return [c[0], 16, c[2] + 60];
  if ((W.mission === 4 || W.mission === 8) && typeof MISSION7 !== 'undefined') return [MISSION7.airbasePos[0], 4, MISSION7.airbasePos[2]];
  return [60, terrainH(60, -200), -200];
}
const RESCUE_PROJECTILES = ['missiles', 'bullets', 'sams', 'bombs', 'sdbs', 'agms', 'kh59s', 'kh69s', 'kh29s', 'kh47s', 'ashms', 'kh31ps', 'admms', 'mpbms', 'torpedoes', 'asrocs', 'rockets', 'vikhrs', 'altMissiles', 'decoys'];
// 구조 비행 동안 본 전선은 멈춘다: 가장 가까운 적 전투기 1~2기와 지상 방공망만 헬기를 쫓는다
function stashBattle(W, from) {
  const hunterN = (typeof DIFF !== 'undefined' && (DIFF.key === 'hard' || DIFF.key === 'ace' || DIFF.key === 'apex' || DIFF.key === 'omega')) ? 2 : 1;
  const special = (e) => e.isAasPart || e.isSubPart || e.isXanxusPart || e.isChandelierPart || e.isStonehengePart;
  const hunters = (W.escorts || []).filter((e) => e.alive && !e.friendly).sort((a, b) => V.dist(a.pos, from) - V.dist(b.pos, from)).slice(0, hunterN);
  const stash = {
    escorts: (W.escorts || []).filter((e) => !hunters.includes(e)),
    bombers: (W.bombers || []).filter((b) => !special(b)),
    wingmen: W.wingmen || [],
  };
  W.escorts = hunters;
  W.bombers = (W.bombers || []).filter(special);
  W.wingmen = [];
  for (const k of RESCUE_PROJECTILES) if (Array.isArray(W[k])) W[k] = [];
  W.rwr = [];
  return stash;
}
function placeHeli(W, pos, towards, key) {
  const h = makePlayer(false, 0, key, W.mission, false, null);
  h.pos = [pos[0], pos[1] + (h.ac.gearH || 2.8), pos[2]];
  h.vel = [0, 0, 0];
  h.f = V.norm([towards[0] - pos[0], 0, towards[2] - pos[2]]);
  if (!V.len(h.f)) h.f = [0, 0, 1];
  h.u = [0, 1, 0]; h.r = V.norm(V.cross(h.u, h.f));
  h.onGround = true;
  initHeliState(h, false);
  return h;
}
// 반지름 80m 안의 높낮이 차가 2m 이내인 곳
function isFlatSpot(W, x, z) {
  const h = ejectGround(W, [x, 0, z]);
  for (const r of [35, 80]) for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    if (Math.abs(ejectGround(W, [x + Math.cos(a) * r, 0, z + Math.sin(a) * r]) - h) > 2) return false;
  }
  return true;
}
// 착지 지점이 기지에서 10km 안의 평지면 그대로, 아니면 착지한 방향으로 가장 가까운 평지
function pickPilotSpot(W, landed, base) {
  const reach = RESCUE_SPEC.spotMaxDist;
  const dx = landed[0] - base[0], dz = landed[2] - base[2], d = Math.hypot(dx, dz);
  if (d <= reach && isFlatSpot(W, landed[0], landed[2])) return [landed[0], ejectGround(W, landed), landed[2]];
  const k = d > reach * 0.9 ? (reach * 0.9) / d : 1;
  const cx = base[0] + dx * k, cz = base[2] + dz * k;
  for (let rad = 0; rad <= reach * 2; rad += 250) {
    const n = rad ? Math.ceil((2 * Math.PI * rad) / 250) : 1;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad;
      const fromBase = Math.hypot(x - base[0], z - base[2]);
      if (fromBase <= reach && fromBase >= 600 && isFlatSpot(W, x, z)) return [x, ejectGround(W, [x, 0, z]), z];
    }
  }
  return [landed[0], ejectGround(W, landed), landed[2]];
}
function startRescue(W, heliKey) {
  const E = W.eject, orig = W.player;
  const base = rescueBase(W);
  const pilot = pickPilotSpot(W, E.pos, base);
  const moved = Math.hypot(pilot[0] - E.pos[0], pilot[2] - E.pos[2]) > 50;
  for (let i = 0; i < 3; i++) E.pos[i] = pilot[i] + (i === 1 ? 1 : 0);   // 낙하산 표시가 같은 배열을 쓴다
  W.rescue = {
    phase: 'OUTBOUND', pilot, base, holdT: 0, stash: stashBattle(W, pilot), origP: orig,
    acKey: orig.ac.key, loadoutIdx: orig.loadoutIdx || 0, custom: orig.customLoadout || null, dropTank: !!orig.hasDropTank,
  };
  W.eject = null;
  W.player = placeHeli(W, base, pilot, heliKey);
  if (typeof CAM !== 'undefined') CAM.init = false;
  call(W, 'JOLLY 11 — 조종사 구조 출동', '#7dff8a');
  msg(W, `${W.player.ac.name}에 탑승했습니다. ${moved ? '조종사는 평지의 집결 지점으로 이동했습니다. ' : ''}집결 지점(${(V.dist(base, pilot) / 1000).toFixed(1)}km)에 착륙해 조종사를 태우고 기지로 돌아오십시오. 격추되면 작전 실패입니다.`, 7);
}
function rescueTarget(W) { return W.rescue.phase === 'OUTBOUND' ? W.rescue.pilot : W.rescue.base; }
function finishRescue(W) {
  const R = W.rescue;
  W.escorts = R.stash.escorts.concat(W.escorts);
  W.bombers = R.stash.bombers.concat(W.bombers);
  W.wingmen = R.stash.wingmen;
  for (const k of RESCUE_PROJECTILES) if (Array.isArray(W[k])) W[k] = [];
  const p = makePlayer(false, R.loadoutIdx, R.acKey, W.mission, R.dropTank, R.custom);
  const c = rescueCarrier(W);
  if (c) p.pos = [c[0] - 18, 16 + p.ac.gearH, c[2] - 165];
  else if (W.mission === 4 || W.mission === 8) p.pos = [R.base[0], R.base[1] + p.ac.gearH, R.base[2]];
  p.vel = [0, 0, 0]; p.f = [0, 0, 1]; p.r = [1, 0, 0]; p.u = [0, 1, 0];
  p.onGround = true; p.gear = true; p.thr = 0; p._syncThr = 0;
  if (p.ac.isHeli) initHeliState(p, false);
  W.player = p;
  W.rescue = null;
  W.reserveUsed = true;
  if (typeof CAM !== 'undefined') CAM.init = false;
  call(W, 'PILOT RECOVERED — 예비기 준비 완료', '#7dff8a');
  msg(W, `조종사가 예비기(${p.ac.name})에 탑승했습니다. 이륙해 작전에 복귀하십시오. 예비기를 쓴 작전은 클리어 KP가 ${Math.round((1 - RESCUE_SPEC.kpMul) * 100)}% 줄어듭니다.`, 7);
}
function stepRescue(W, dt) {
  const R = W.rescue, P = W.player, S = RESCUE_SPEC;
  if (!P.alive) return;
  const tgt = rescueTarget(W);
  const agl = P.pos[1] - ejectGround(W, P.pos) - (P.ac.gearH || 2.8);
  const near = Math.hypot(P.pos[0] - tgt[0], P.pos[2] - tgt[2]) <= (R.phase === 'OUTBOUND' ? S.pickupR : S.baseR);
  const still = agl <= S.agl && Math.hypot(P.vel[0], P.vel[2]) <= S.spd && Math.abs(P.vel[1]) <= S.vspd;
  R.holdT = near && still ? R.holdT + dt : 0;
  if (R.holdT < S.holdT) return;
  R.holdT = 0;
  if (R.phase === 'OUTBOUND') {
    R.phase = 'RETURN';
    call(W, 'PILOT ABOARD — 기지로 복귀', '#7dff8a');
    msg(W, '조종사를 태웠습니다. 기지에 착륙하십시오.', 4);
  } else finishRescue(W);
}
// 위협이 없는 순항 구간 건너뛰기
function skipRescueCruise(W) {
  const P = W.player, S = RESCUE_SPEC;
  if (!W.rescue || !P.alive) return false;
  const tgt = rescueTarget(W);
  const dx = tgt[0] - P.pos[0], dz = tgt[2] - P.pos[2], d = Math.hypot(dx, dz);
  if (P.onGround) { msg(W, '이륙한 뒤에 순항 구간을 건너뛸 수 있습니다', 2); return false; }
  if (d < S.skipMinDist) { msg(W, '목적지가 가까워 건너뛸 수 없습니다', 2); return false; }
  const to = [tgt[0] - (dx / d) * S.skipLeaveDist, 0, tgt[2] - (dz / d) * S.skipLeaveDist];
  const threats = [...(W.escorts || []), ...(W.ground || []).filter((g) => g.kind === 'sam' || g.kind === 'aag' || g.kind === 'ship')];
  if (threats.some((t) => t.alive && !t.friendly && t.side !== 0 && (V.dist(t.pos, P.pos) < S.threatR || Math.hypot(t.pos[0] - to[0], t.pos[2] - to[2]) < S.threatR))) {
    msg(W, '주변에 위협이 있어 순항을 건너뛸 수 없습니다', 2.5); return false;
  }
  P.pos = [to[0], terrainH(to[0], to[2]) + 180, to[2]];
  P.vel = [(dx / d) * 55, 0, (dz / d) * 55];
  P.heliYaw = Math.atan2(dx, dz); P.heliPitch = 0; P.heliRoll = 0; P.heliCollective = 0.5; P.heliRotorRpm = 1; P._syncThr = 0.5;
  if (typeof CAM !== 'undefined') CAM.init = false;
  call(W, '순항 구간 통과', '#8de4ff');
  return true;
}
// Backspace / End 키: 전투기에서는 사출(두 번), 구조 헬기에서는 순항 생략
function handleEjectKey(W) {
  if (W.rescue) return skipRescueCruise(W);
  return requestEject(W);
}
function stepEjection(W, dt) {
  stepWrecks(W, dt);
  if (W.over) return;
  if (W.eject) stepSeat(W, dt);
  else if (W.rescue) stepRescue(W, dt);
}
// 체크포인트 복귀: 원래 기체로 되돌리고 사출 상태를 지운다
function abortEjection(W) {
  if (W.rescue) W.player = W.rescue.origP;
  if (W.player) W.player.ejected = false;
  W.eject = null; W.rescue = null; W.wrecks = []; W.ejectArmT = null;
  W.fx = (W.fx || []).filter((f) => !f.manual);
}

// ── 화면 표시
function drawEjectionHud(ctx, W) {
  const E = W.eject;
  if (E && E.choosing) {
    const bw = 520, bh = 118, bx = VW / 2 - bw / 2, by = VH * 0.5 - 30;
    ctx.fillStyle = 'rgba(8, 18, 16, 0.86)'; ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = 1.5; ctx.strokeRect(bx, by, bw, bh);
    txt(ctx, '조종사 생존 — 구조 헬기를 고르십시오', VW / 2, by + 24, '#ffd24a', 'center', 14);
    RESCUE_SPEC.helis.forEach((h, i) => {
      txtFit(ctx, `[${i + 1}] ${h.label}`, VW / 2, by + 50 + i * 36, bw - 30, '#e6fff4', 'center', 13, 10);
      txtFit(ctx, h.desc, VW / 2, by + 66 + i * 36, bw - 30, '#8de4ff', 'center', 10.5, 9);
    });
    return;
  }
  if (E) {
    const agl = Math.max(0, E.pos[1] - ejectGround(W, E.pos) - 1);
    txt(ctx, `EJECTED  ·  고도 ${Math.round(agl)}m  ·  강하 ${Math.max(0, -E.vel[1]).toFixed(0)}m/s`, VW / 2, 70, '#ffd24a', 'center', 14);
    return;
  }
  const P = W.player;
  if (W.rescue) {
    const tgt = rescueTarget(W), out = W.rescue.phase === 'OUTBOUND';
    const d = Math.hypot(tgt[0] - P.pos[0], tgt[2] - P.pos[2]);
    const brg = Math.round((Math.atan2(tgt[0] - P.pos[0], tgt[2] - P.pos[2]) * R2D + 360) % 360);
    const q = proj([tgt[0], tgt[1] + 4, tgt[2]]);
    if (q) {
      ctx.strokeStyle = '#ff8844'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(q[0], q[1], 11, 0, Math.PI * 2); ctx.stroke();
      const top = proj([tgt[0], tgt[1] + 60, tgt[2]]);   // 신호 연막
      if (top) { ctx.strokeStyle = 'rgba(255,110,60,0.55)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(top[0], top[1]); ctx.stroke(); }
      txt(ctx, out ? 'PILOT' : 'BASE', q[0], q[1] - 16, '#ffb070', 'center', 11);
    }
    txt(ctx, `${out ? '조종사 구조' : '기지 복귀'}  ·  ${(d / 1000).toFixed(1)}km  ·  방위 ${String(brg % 360).padStart(3, '0')}`, VW / 2, 70, '#ffd24a', 'center', 13);
    // 목표 근처에서는 탑승 · 착륙 조건 가운데 무엇이 모자라는지 보여 준다
    if (d < 400) {
      const S = RESCUE_SPEC;
      const agl = Math.max(0, P.pos[1] - ejectGround(W, P.pos) - (P.ac.gearH || 2.8));
      const items = [
        ['거리', d, out ? S.pickupR : S.baseR, 'm'], ['고도', agl, S.agl, 'm'],
        ['속도', Math.hypot(P.vel[0], P.vel[2]), S.spd, 'm/s'], ['승강', Math.abs(P.vel[1]), S.vspd, 'm/s'],
      ];
      items.forEach(([label, v, lim, suffix], i) => {
        txt(ctx, `${label} ${v.toFixed(0)}/${lim}${suffix}`, VW / 2 + (i - 1.5) * 105, 106, v <= lim ? '#7dff8a' : '#ff8a5a', 'center', 12);
      });
    }
    if (W.rescue.holdT > 0) txt(ctx, `${out ? '탑승 중' : '착륙 확인'} ${Math.ceil(RESCUE_SPEC.holdT - W.rescue.holdT)}`, VW / 2, 88, '#7dff8a', 'center', 13);
    else if (d >= RESCUE_SPEC.skipMinDist && !P.onGround) txt(ctx, 'BACKSPACE: 위협 없는 순항 구간 건너뛰기', VW / 2, 88, '#8de4ff', 'center', 11);
    return;
  }
  // 위급 상태에서는 사출 안내를 띄운다
  if (!P || !P.alive || !P.subsys || ejectBlockReason(W)) return;
  const s = P.subsys;
  const critical = (s.wingL && s.wingL.dead) || (s.wingR && s.wingR.dead) || (s.engL && s.engL.dead && s.engR && s.engR.dead)
    || (s.fuselage && s.fuselage.ratio >= 0.65) || (s.fires && Object.values(s.fires).some((f) => f && f.active));
  if (critical && ((W.t * 2) | 0) % 2 === 0) txt(ctx, 'BACKSPACE 두 번: 비상 탈출', VW / 2, VH * 0.5 + 150, '#ff5a5a', 'center', 13);
}
