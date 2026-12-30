// Extracted from sim/weapons.js — Air-to-Ground & Anti-Ship Missiles (AGM, Kh-59/29/69/47, ASHM)
function agmPoint(pos, dir, maxD) {
  maxD = maxD || 26000;
  const step = 60;
  const W = (typeof window !== 'undefined' && window.W) ? window.W : null;
  let prevH = pos[1] - terrainH(pos[0], pos[2]), prevP = pos;
  for (let d = step; d <= maxD; d += step) {
    const p = V.madd(pos, dir, d);
    if (W && W.mission === 10 && W.chandelier && W.chandelier.alive && typeof hitChandelierStructure === 'function' && hitChandelierStructure(W, p, 0)) {
      return p;
    }
    const h = p[1] - terrainH(p[0], p[2]);
    if (h <= 0) { const f = prevH > h ? clamp(prevH / (prevH - h), 0, 1) : 1; return V.madd(prevP, V.sub(p, prevP), f); }
    prevH = h; prevP = p;
  }
  return null;
}

function launchAgm(W, owner, point, specOpt, relOpt, fallbackSide) {
  const S = specOpt || (owner && typeof agmSpec === 'function' ? agmSpec(owner) : AGM);
  let targetEntity = null, bestD = (S && S.trackSnapRange) || AGM.trackSnapRange || 450;
  const candPool = [
    ...(W.ground || []),
    ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []),
    ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []) : []),
    ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []) : []),
    ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []) : []),
  ];
  for (const p of candPool) {
    if (!p || !p.alive || p.friendly) continue;
    const d = V.dist(p.pos, point);
    if (d < bestD) { bestD = d; targetEntity = p; }
  }
  const fromWing = !!(owner && owner.kind !== 'player');
  const side = fallbackSide || (owner.bombSide = -(owner.bombSide || 1));
  const mnt = (typeof resolveWeaponLaunchMount === 'function')
    ? resolveWeaponLaunchMount(owner, 'agm', (S && S.key) || 'agm', relOpt || null, side)
    : null;
  const pos = mnt ? mnt.pos : V.madd(owner.pos, owner.u, -0.6);
  const vel = V.add(V.madd(owner.vel, owner.f, 10), mnt ? (mnt.ejectVel || [0, 0, 0]) : [0, 0, 0]);
  const a = { id: ++_id, fromWing, spec: S, pos, vel, mountType: mnt ? mnt.mountType : 'underwing', stationId: mnt ? mnt.stationId : null, t: 0, alive: true, burning: true, target: targetEntity ? targetEntity.pos.slice() : point.slice(), targetEntity, trail: [] };
  W.agms.push(a); if (!fromWing) W.stats.launched++;
  return a;
}

function fireAgm(W) {
  const P = W.player; if (!P.alive) return;
  const S = agmSpec(P);
  const agmVaKey = P.agmKind || 'agm';
  if ((P.st.agm || 0) <= 0 || (P.variantAmmo && P.variantAmmo.agm && P.variantAmmo.agm[agmVaKey] != null && P.variantAmmo.agm[agmVaKey] <= 0)) { msg(W, S.name + ' 소진', 1.5); return; }
  // GMTI / 공대지 레이더 락온 필수 미사일 (MBDA Brimstone / Kh-25MR / CM-400AKG)
  if (S.requiresGmti) {
    if (typeof hasGmtiRadarAc !== 'function' || !hasGmtiRadarAc(P.ac)) {
      msg(W, `${S.name}: GMTI 공대지 레이더 미탑재 기체는 발사할 수 없습니다`, 2.2);
      return;
    }
    if (P.radar && P.radar.sensor === 'OFF') {
      msg(W, `${S.name}: 레이더 OFF(EMCON) 상태 — I키로 레이더 ON 후 발사 가능`, 2.0);
      return;
    }
    if ((!P.gmtiLock || !P.gmtiLock.alive) && typeof acquireGmtiRadarLock === 'function') {
      acquireGmtiRadarLock(W, P, false);
    }
    if (!P.gmtiLock || !P.gmtiLock.alive) {
      msg(W, `${S.name}: GMTI 지상 레이더 락온 필요 (R키로 지상/해상 표적 락온)`, 2.2);
      return;
    }
    const gDist = V.dist(P.pos, P.gmtiLock.pos);
    if (gDist > S.range) {
      msg(W, `${S.name}: GMTI 표적 사거리 초과 (${(gDist / 1000).toFixed(1)}km / 최대 ${(S.range / 1000).toFixed(0)}km)`, 2.0);
      return;
    }
    P.st.agm--;
    if (P.variantAmmo && P.variantAmmo.agm && P.variantAmmo.agm[agmVaKey] != null) P.variantAmmo.agm[agmVaKey] = Math.max(0, P.variantAmmo.agm[agmVaKey] - 1);
    if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++;
    const sideG = (P.bombSide = -(P.bombSide || 1));
    const relG = consumePylonStore(P, 'agm', S.key || 'agm', sideG);
    if (typeof applyStoreReleaseRollImpulse === 'function') {
      applyStoreReleaseRollImpulse(P, S.lb, relG ? (relG.arm < 0 ? -1 : relG.arm > 0 ? 1 : sideG) : sideG, relG ? Math.abs(relG.arm) : 0.55);
    }
    const aG = launchAgm(W, P, P.gmtiLock.pos.slice(), S, relG, sideG);
    if (aG) { aG.targetEntity = P.gmtiLock; aG.gmtiGuided = true; }
    consumeAsmSpeedBoost(W);
    call(W, `RIFLE GMTI (${S.name} AWAY)`, '#7dff8a');
    return;
  }
  if (!P.agmPt) { msg(W, S.name + ': 조준 지점 없음', 1.5); return; }
  const dist = P.agmDist != null ? P.agmDist : V.dist(P.agmPt, P.pos);
  if (dist > S.range) { msg(W, S.name + ': 사거리 초과 (' + (S.range / 1000) + 'km)', 1.5); return; }
  if (P.agmKind === 'kab500' || P.agmKind === 'walleye') {   // KAB-500 / AGM-62 Walleye: 추진기관 없이 낙하·활공하는 광학유도 폭탄
    const bType = P.agmKind === 'walleye' ? 'walleye' : 'kab500';
    const side = (P.bombSide = -(P.bombSide || 1));
    P.st.agm--;
    if (P.variantAmmo && P.variantAmmo.agm && P.variantAmmo.agm[bType] != null) P.variantAmmo.agm[bType] = Math.max(0, P.variantAmmo.agm[bType] - 1);
    const relK = consumePylonStore(P, bType, bType, side);
    const kMnt = (typeof resolveWeaponLaunchMount === 'function') ? resolveWeaponLaunchMount(P, 'bomb', bType, relK, side) : null;
    W.bombs.push({ id: ++_id, type: bType, pos: kMnt ? kMnt.pos : V.madd(P.pos, P.u, -0.8), vel: kMnt ? V.add(P.vel.slice(), kMnt.ejectVel || [0, 0, 0]) : P.vel.slice(), mountType: kMnt ? kMnt.mountType : 'underwing', t: 0, alive: true, trail: [], target: P.agmPt.slice() });
    W.stats.bombs = (W.stats.bombs || 0) + 1; if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++;
    consumeAsmSpeedBoost(W);
    call(W, bType === 'walleye' ? 'WALLEYE AWAY' : 'KAB AWAY', '#fff'); return;
  }
  P.st.agm--;
  if (P.variantAmmo && P.variantAmmo.agm && P.variantAmmo.agm[agmVaKey] != null) P.variantAmmo.agm[agmVaKey] = Math.max(0, P.variantAmmo.agm[agmVaKey] - 1);
  if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++;
  const side = (P.bombSide = -(P.bombSide || 1));
  const relAgm = consumePylonStore(P, 'agm', S.key || 'agm', side);
  if (typeof applyStoreReleaseRollImpulse === 'function') {
    applyStoreReleaseRollImpulse(P, S.lb, relAgm ? (relAgm.arm < 0 ? -1 : relAgm.arm > 0 ? 1 : side) : side, relAgm ? Math.abs(relAgm.arm) : 0.55);
  }
  launchAgm(W, P, P.agmPt, S, relAgm, side); consumeAsmSpeedBoost(W); call(W, 'RIFLE (' + S.name + ' AWAY)', '#fff');
  // LANTIRN 타게팅 포드 POINT TRACK 중 발사 시, 다음 생존 표적으로 자동 인계(Auto-Handoff)하여 연속 사격 지원
  if (P.ac && P.ac.hasTgp && P.tgpTgt) {
    const prevTgt = P.tgpTgt;
    const nextCands = (W.ground || []).filter((g) => g.alive && g !== prevTgt && V.dist(g.pos, prevTgt.pos) < 3500);
    if (nextCands.length > 0) {
      nextCands.sort((a, b) => V.dist(a.pos, prevTgt.pos) - V.dist(b.pos, prevTgt.pos));
      P.tgpTgt = nextCands[0];
      P.tgpPt = P.tgpTgt.pos.slice();
    }
  }
}

function agmExplode(W, a, pos) {
  const S = a.spec || AGM;
  W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: true });
  const wingMul = a.wingMul != null ? a.wingMul : (a.fromWing ? 0.5 : 1.0); // 증원 아군/윙맨 AGM 피해 배율
  let hit = 0;
  for (const g of [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies]) {
    if (!g.alive) continue;
    if (V.dist(g.pos, pos) > S.radius + g.radius) continue;
    const matchMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul(S.key || 'agm', g) : 1.0;
    const buddyA = (typeof getBuddyLaserBonusForPos === 'function') ? getBuddyLaserBonusForPos(W, g.pos) : { active: false, dmgMul: 1.0 };
    hurt(W, g, S.dmg * wingMul * matchMul * buddyA.dmgMul, S.name); if (!g.friendly) hit++;
    if (buddyA.active && !a.fromWing && typeof call === 'function') call(W, '🎯 BUDDY LASE AGM HIT (+20% DMG)', '#7dff8a');
  }
  if (typeof mpSurfaceSplash === 'function') hit += mpSurfaceSplash(W, pos, S.radius, S.dmg * wingMul, S.name, { skip: !!a.fromWing, includeRemote: true, falloff: 0.35 });
  if (hit > 0 && !a.fromWing && W.stats && W.stats.hits) W.stats.hits.agm++;
  if (!hit && !a.fromWing && W.mission === 2) msg(W, S.name + ' 빗나감 (표적에서 ' + (W.ground.filter((g) => g.alive).reduce((m, g) => Math.min(m, V.dist(g.pos, pos)), 1e9) | 0) + 'm)', 3);
}

function stepAgmMissile(W, a, dt) {
  const S = a.spec || AGM;
  if (a.targetEntity && a.targetEntity.alive) a.target = a.targetEntity.pos.slice();
  const prevPos = a.pos.slice();
  let spd = V.len(a.vel) || 1;
  const dir = V.mul(a.vel, 1 / spd), wantDir = V.norm(V.sub(a.target, a.pos));
  const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1)), maxTurn = S.turn * D2R * dt;
  const newDir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);
  const boostDur = S.boostDur || 4.5;
  if (a.t < boostDur) {
    a.burning = true;
    spd = Math.min(S.speed, spd + S.accel * dt);
  } else {
    a.burning = false;
    spd = Math.max(S.minGlideSpd || 215, spd - (S.glideDecel || 4.2) * dt);
  }
  a.vel = V.mul(newDir, spd);
  a.pos = V.madd(a.pos, a.vel, dt);
  a.t += dt;
  if (((a.t * 20) | 0) !== (((a.t - dt) * 20) | 0)) { a.trail.push(a.pos.slice()); if (a.trail.length > 50) a.trail.shift(); }
  const d0 = V.sub(a.target, prevPos), sc = segClosest(d0, V.mul(a.vel, -1), dt); // 표적-미사일 상대운동 선분 최근접점
  if (sc.dist <= S.radius || a.pos[1] <= terrainH(a.pos[0], a.pos[2])) { a.alive = false; agmExplode(W, a, V.madd(prevPos, a.vel, sc.t)); return; }
  if (a.t > S.life) { a.alive = false; agmExplode(W, a, a.pos); }
}

function fireKh59(W) {
  const P = W.player; if (!P.alive) return;
  if ((P.st.kh59 || 0) <= 0) { msg(W, 'Kh-59ME 소진', 1.5); return; }
  if (W.guidedMissile && W.guidedMissile.alive) { msg(W, '이미 유도 중인 Kh-59ME가 있음', 1.5); return; }
  const yaw = Math.atan2(P.f[0], P.f[2]), pitch = Math.asin(clamp(P.f[1], -1, 1));
  // 발사 시점 모기 속도를 그대로 물려받는다(고정 80m/s로 시작하면 빠르게 날던 중 쏴도 미사일이 느려 보여 손해였다).
  // 상한(capMach)도 그 순간의 마하수 + KH59.machBonus로 미사일마다 고정 - 빠르게 날다 쏘면 그만큼 더 빨리 날 수 있는 미사일이 된다.
  const launchSpd = Math.max(V.len(P.vel), 60), launchMach = launchSpd / soundSpd(P.pos[1]);
  const side59 = (P.bombSide = -(P.bombSide || 1));
  const rel59 = consumePylonStore(P, 'kh59', 'kh59', side59);
  const mnt59 = (typeof resolveWeaponLaunchMount === 'function') ? resolveWeaponLaunchMount(P, 'kh59', 'kh59', rel59, side59) : null;
  const m = {
    id: ++_id, type: 'kh59', owner: P, pos: mnt59 ? mnt59.pos : V.madd(V.madd(P.pos, P.f, 6), P.u, -0.6), vel: V.mul(P.f, launchSpd),
    mountType: mnt59 ? mnt59.mountType : 'underwing', stationId: mnt59 ? mnt59.stationId : null,
    capMach: launchMach + KH59.machBonus, yaw, pitch, pr: 0, yr: 0, t: 0, alive: true, trail: [],
  };
  W.kh59s.push(m); W.guidedMissile = m; P.st.kh59--; P.wsel = 7;
  consumeAsmSpeedBoost(W);
  W.stats.launched++; if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++; call(W, 'Kh-59 MANUAL GUIDANCE', '#fa5');
  msg(W, 'Kh-59ME 발사 - 화살표키로 조종 (↑하강 ↓상승 ←좌선회 →우선회)', 4);
}

function kh59Explode(W, a, pos) {
  a.alive = false; if (W.guidedMissile === a) W.guidedMissile = null;
  W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: true });
  const pool = [...W.bombers, ...W.escorts, ...(W.ground || []), ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []).filter((p) => p.alive) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies];
  let hit = 0;
  for (const A of pool) {
    if (!A.alive) continue;
    if (V.dist(A.pos, pos) > KH59.radius + (A.radius || 0)) continue;
    const matchMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul('kh59', A) : 1.0;
    hurt(W, A, KH59.dmg * matchMul, KH59.name, A.isRemotePlayer ? { by: 'player', type: 'agm' } : undefined); if (!A.friendly) hit++;
  }
  if (typeof mpSurfaceSplash === 'function') hit += mpSurfaceSplash(W, pos, KH59.radius, KH59.dmg, KH59.name, { includeRemote: false, falloff: 0.35 });
  if (hit > 0 && W.stats && W.stats.hits) W.stats.hits.agm++;
  if (!hit) msg(W, KH59.name + ' 빗나감', 3);
}

function stepKh59Missile(W, a, dt) {
  const want = W.missileArrow || { pitch: 0, yaw: 0 };
  const maxRate = KH59.turn * D2R;
  a.pr += (want.pitch * maxRate - a.pr) * Math.min(1, 6 * dt);
  a.yr += (want.yaw * maxRate - a.yr) * Math.min(1, 6 * dt);
  a.yaw += a.yr * dt;
  a.pitch = clamp(a.pitch + a.pr * dt, -75 * D2R, 75 * D2R);
  const dir = [Math.sin(a.yaw) * Math.cos(a.pitch), Math.sin(a.pitch), Math.cos(a.yaw) * Math.cos(a.pitch)];
  let spd = V.len(a.vel) || 1;
  const vmax = (a.capMach || KH59.maxMach) * soundSpd(a.pos[1]); // capMach: 발사 순간 마하수 + machBonus로 미사일마다 고정된 상한
  spd = a.t < KH59.burn ? Math.min(vmax, spd + KH59.accel * dt) : Math.max(vmax * 0.4, spd - 12 * dt); // 연료 소진 후 서서히 감속(활공)
  a.vel = V.mul(dir, spd);
  const prevPos = a.pos.slice();
  a.pos = V.madd(a.pos, a.vel, dt);
  a.t += dt;
  if (((a.t * 20) | 0) !== (((a.t - dt) * 20) | 0)) { a.trail.push(a.pos.slice()); if (a.trail.length > 50) a.trail.shift(); }
  // 근접신관/직격: 공대공(폭격기·호위기)·공대지(미션2/4 지상표적) 모두 대상 - 수동유도라 "어디를 겨누느냐"가 전부다.
  const pool = [...W.bombers, ...W.escorts, ...(W.ground || []), ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []).filter((p) => p.alive) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies].filter((x) => x.alive);
  for (const A of pool) {
    const d0 = V.sub(A.pos, prevPos), sc = segClosest(d0, V.sub(A.vel || ZERO, a.vel), dt);
    if (sc.dist < KH59.radius + (A.radius || 0)) { kh59Explode(W, a, V.madd(prevPos, a.vel, sc.t)); return; }
  }
  if (a.pos[1] < terrainH(a.pos[0], a.pos[2])) { kh59Explode(W, a, a.pos.slice()); return; }
  if (a.t > KH59.life) { a.alive = false; if (W.guidedMissile === a) W.guidedMissile = null; msg(W, KH59.name + ' 연료 소진', 2); }
}

function kh29TargetPool(W) {
  return [
    ...(W.ground || []),
    ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []).filter((p) => p.alive) : []),
    ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []),
    ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []),
    ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []),
  ];
}

function fireKh29(W) {
  const P = W.player; if (!P.alive) return;
  const S = kh29Spec(P);
  const isSlamEr = !!P.hasSlamEr;
  if ((P.st.kh29 || 0) <= 0) { msg(W, S.name + ' 소진', 1.5); return; }
  let wp = P.kh29Pt ? P.kh29Pt.slice() : null;
  if (!wp) {
    // 맵 핀 미지정 시 전방 ±55° 내 최우선 지상/함선/보스 표적 또는 전방 지면 교차점을 LOAL 초기 경유점으로 자동 지정
    const dir = P.seekDir || P.f;
    const scanMax = isSlamEr ? 65000 : 48000;
    let bestG = null, bestAng = 55 * D2R;
    const asmNoMin = !!(W && W.mpAsmState && W.mpAsmState.active);
    for (const g of kh29TargetPool(W)) {
      if (!g.alive || g.friendly) continue;
      const d = V.dist(g.pos, P.pos);
      if ((!asmNoMin && d < 1500) || d > scanMax) continue;
      const ang = V.angle(V.sub(g.pos, P.pos), dir);
      if (ang < bestAng) { bestAng = ang; bestG = g; }
    }
    if (bestG) {
      wp = bestG.pos.slice();
    } else {
      const groundHit = typeof agmPoint === 'function' ? agmPoint(P.pos, dir, 22000) : null;
      if (groundHit) wp = groundHit.slice();
      else {
        const fx = dir[0], fz = dir[2], fl = Math.hypot(fx, fz) || 1;
        const tx = P.pos[0] + (fx / fl) * 16000, tz = P.pos[2] + (fz / fl) * 16000;
        wp = [tx, terrainH(tx, tz), tz];
      }
    }
  }
  const pylonKey = isSlamEr ? 'slamer' : 'kh29';
  const side29 = (P.bombSide = -(P.bombSide || 1));
  const rel29 = consumePylonStore(P, pylonKey, pylonKey, side29);
  const mnt29 = (typeof resolveWeaponLaunchMount === 'function') ? resolveWeaponLaunchMount(P, 'kh29', pylonKey, rel29, side29) : null;
  const m = {
    id: ++_id, type: isSlamEr ? 'slamer' : 'kh29', wpnKey: isSlamEr ? 'slamer' : 'kh29', name: S.name, spec: S,
    isSlamEr, owner: P, pos: mnt29 ? mnt29.pos : V.madd(V.madd(P.pos, P.f, 6), P.u, -0.6), vel: V.add(V.madd(P.vel, P.f, 20), mnt29 ? (mnt29.ejectVel || [0, 0, 0]) : [0, 0, 0]),
    mountType: mnt29 ? mnt29.mountType : 'underwing', stationId: mnt29 ? mnt29.stationId : null,
    waypoint: wp, t: 0, alive: true, locked: false, pip: false, passedWp: false,
    retargetMax: isSlamEr ? (S.retargetMax != null ? S.retargetMax : 2) : 0, retargetUsed: 0,
    noAutoLock: !!(isSlamEr && S.noAutoLock),
    target: null, targetEntity: null, snapEntity: null,
    aimPt: wp.slice(), loalDir: null, desYaw: 0, desPitch: 0, trail: [],
  };
  W.kh29s.push(m); P.st.kh29--; P.wsel = 6;
  consumeAsmSpeedBoost(W);
  W.stats.launched++; if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++;
  call(W, isSlamEr ? (S.isKd88 ? 'KD-88 MITL AWAY' : 'SLAM-ER MITL AWAY') : 'Kh-29TE LOAL AWAY', '#fa5');
  msg(W, isSlamEr
    ? `${S.name} MITL 발사 — 비행 중 맵(M) 핑으로 최대 ${m.retargetMax}회 목표 재지정 가능 · 12km 광학 PIP 수동 락온 필수(자동 돌입 불가)`
    : `${S.name} LOAL 발사 — 목표 12km 진입 시 광학 PIP 시커 활성 · 화살표 조준 / 우측Shift·Enter·L 고정`, 4.2);
}

function retargetInFlightSlamEr(W, pt) {
  if (!W || !pt || !W.kh29s || !W.kh29s.length) return false;
  const active = W.kh29s.filter((a) => a.alive && a.isSlamEr && !a.locked);
  if (!active.length) return false;
  let updated = 0, exhausted = 0, minLeft = 99;
  for (const a of active) {
    const maxR = a.retargetMax != null ? a.retargetMax : 2;
    if ((a.retargetUsed || 0) < maxR) {
      a.waypoint = pt.slice();
      a.aimPt = pt.slice();
      a.retargetUsed = (a.retargetUsed || 0) + 1;
      a.desYaw = 0; a.desPitch = 0;
      a.passedWp = false;
      updated++;
      minLeft = Math.min(minLeft, maxR - a.retargetUsed);
    } else {
      exhausted++;
    }
  }
  if (updated > 0) {
    const mitlName = kh29Spec(W.player).isKd88 ? 'KD-88' : 'SLAM-ER';
  call(W, `${mitlName} RETARGET OK (LEFT ${minLeft}/2)`, '#ffd24a');
    msg(W, `${mitlName} 비행 중 목표 좌표 재지정 완료 (${updated}기 갱신 · 잔여 재지정 ${minLeft}/2회)`, 3.2);
    return true;
  }
  if (exhausted > 0) {
    msg(W, (kh29Spec(W.player).isKd88 ? 'KD-88' : 'SLAM-ER') + ' 목표 재지정 한도(2회) 소진 — 기존 경유 좌표를 유지합니다', 2.6);
    return true;
  }
  return false;
}

function kh29Explode(W, a, pos) {
  const S = a.spec || KH29;
  a.alive = false; if (W.kh29Guide === a) W.kh29Guide = null;
  W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: true });
  const pool = [...W.bombers, ...W.escorts, ...kh29TargetPool(W), ...W.allies];
  let hit = 0;
  for (const A of pool) {
    if (!A.alive) continue;
    if (V.dist(A.pos, pos) > S.radius + (A.radius || 0)) continue;
    const matchMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul(a.wpnKey || 'kh29', A) : 1.0;
    hurt(W, A, S.dmg * matchMul, S.name, A.isRemotePlayer ? { by: 'player', type: 'agm' } : undefined); if (!A.friendly) hit++;
  }
  if (typeof mpSurfaceSplash === 'function') hit += mpSurfaceSplash(W, pos, S.radius, S.dmg, S.name, { includeRemote: false, falloff: 0.35 });
  if (hit > 0 && W.stats && W.stats.hits) W.stats.hits.agm++;
  if (!hit) msg(W, S.name + ' 빗나감', 3);
}

function lockKh29(W, optMissile) {
  const m = optMissile || W.kh29Guide;
  if (!m || !m.alive || m.locked) return;
  const S = m.spec || KH29;
  if (!m.pip || !m.aimPt) {
    if (!optMissile) msg(W, `${S.name}: 목표 ${Math.round((S.lockRange || 12000) / 1000)}km 이내 광학 PIP 진입 후 락온 가능합니다`, 1.5);
    return;
  }
  m.locked = true;
  if (m.snapEntity && m.snapEntity.alive) {
    m.targetEntity = m.snapEntity;
    m.target = m.snapEntity.pos.slice();
  } else {
    m.targetEntity = null;
    m.target = m.aimPt.slice();
  }
  m.lockedAt = m.t;
  if (W.kh29Guide === m) W.kh29Guide = null;
  call(W, m.targetEntity ? `${S.name} EO LOCK` : `${S.name} POINT LOCK`, '#fa5');
  msg(W, m.targetEntity ? `${S.name} 종말 광학 락온 [${m.targetEntity.name || m.targetEntity.kind}]` : `${S.name} 조준점 고정 — 종말 급강하 개시`, 2.5);
}

function stepKh29Missile(W, a, dt) {
  const S = a.spec || KH29;
  a.t += dt;
  const prevPos = a.pos.slice();
  let spd = V.len(a.vel) || 1, dir = V.mul(a.vel, 1 / spd);
  const boostDur = S.boostDur || 7.0;
  const boosting = a.t <= boostDur;
  a.burning = boosting;
  if (a.locked) {   // 종말: EO/TV 락온 확정 후 고속 급강하 (이동 표적 실시간 추적 지원)
    if (a.targetEntity && a.targetEntity.alive) {
      a.target = a.targetEntity.pos.slice();
    }
    const wantDir = V.norm(V.sub(a.target, a.pos));
    const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1)), maxTurn = S.turn * D2R * dt;
    dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);
    if (boosting) {
      spd = Math.min(S.speed, spd + (S.boostAccel || S.accel || 95) * dt);
    } else {
      const diveAssist = Math.max(0, -dir[1]) * G0 * 1.4;
      spd = clamp(spd + (diveAssist - (S.glideDecel || 5.5)) * dt, S.minGlideSpd || 260, S.speed * 1.15);
    }
  } else if (a.passedWp) {
    // SLAM-ER 개량 전 버전: 수동 락온 없이 목표 상공을 통과하면 자동 돌입하지 않고 수평 직진 비행 (재지정 시 복구 가능)
    const curHz = V.norm([dir[0], 0.0001, dir[2]]);
    const lookPt = V.madd(a.pos, curHz, 2000);
    const wantAlt = Math.max(terrainH(lookPt[0], lookPt[2]) + S.terrainMargin, Math.min(a.pos[1], S.cruiseAlt));
    const vRate = clamp((wantAlt - a.pos[1]) * 0.5, -S.climbRate, S.climbRate);
    dir = V.norm([curHz[0], vRate / Math.max(spd, 1), curHz[2]]);
    spd = boosting ? Math.min(S.speed, spd + (S.boostAccel || S.accel || 95) * dt) : Math.max(S.minGlideSpd || 240, spd - (S.glideDecel || 5.5) * dt);
  } else {
    const toWp = V.sub(a.waypoint, a.pos), hz = [toWp[0], 0, toWp[2]], hzLen = Math.hypot(hz[0], hz[2]) || 1;
    const wantHz = V.norm(hz), curHz = V.norm([dir[0], 0.0001, dir[2]]);
    const hAng = Math.acos(clamp(V.dot(curHz, wantHz), -1, 1)), hMax = S.turn * D2R * dt;
    const newHz = hAng <= hMax ? wantHz : rotV(curHz, V.norm(V.cross(curHz, wantHz)), hMax);
    const lookPt = V.madd(a.pos, newHz, 2000);
    const wantAlt = Math.max(terrainH(lookPt[0], lookPt[2]) + S.terrainMargin, Math.min(a.pos[1], S.cruiseAlt));
    const vRate = clamp((wantAlt - a.pos[1]) * 0.6, -S.climbRate, S.climbRate);
    dir = V.norm([newHz[0], vRate / Math.max(spd, 1), newHz[2]]);
    if (boosting) {
      spd = Math.min(S.speed, spd + (S.boostAccel || S.accel || 95) * dt);
    } else {
      spd = Math.max(S.minGlideSpd || 260, spd - (S.glideDecel || 5.5) * dt);
    }
    if (hzLen <= S.lockRange) {
      if (!a.pip) {
        a.pip = true;
        if (!W.kh29Guide || !W.kh29Guide.alive) W.kh29Guide = a;
        msg(W, a.noAutoLock
          ? `${S.name} 광학 PIP 활성 — 화살표 조준 후 우측Shift·Enter·L 수동 락온 필수! (자동 돌입 불가)`
          : `${S.name} LOAL PIP 활성 — 화살표 조준 / 우측Shift·Enter·L 락온`, 3.2);
      }
      if (W.kh29Guide === a) {
        const ma = W.missileArrow || { pitch: 0, yaw: 0 };
        a.desYaw = clamp(a.desYaw + ma.yaw * S.seekTurn * dt, -S.seekFov, S.seekFov);
        a.desPitch = clamp(a.desPitch + -ma.pitch * S.seekTurn * dt, -S.seekFov, S.seekFov);
      }
      // SLAM-ER식 LOAL 시커 기준선: 수평 비행축이 아니라 목표 지면(waypoint)을 직접 내려다보는 시선(baseDir)을 기준으로 오프셋 조준!
      const wpGnd = [a.waypoint[0], Math.max(terrainH(a.waypoint[0], a.waypoint[2]), a.waypoint[1] || 0), a.waypoint[2]];
      const baseDir = V.norm(V.sub(wpGnd, a.pos));
      const rr = V.norm(V.cross([0, 1, 0], baseDir)), uu = V.cross(baseDir, rr);
      let cdir = V.norm(V.add(V.mul(baseDir, Math.cos(a.desYaw * D2R)), V.mul(rr, Math.sin(a.desYaw * D2R))));
      cdir = V.norm(V.add(V.mul(cdir, Math.cos(a.desPitch * D2R)), V.mul(uu, Math.sin(a.desPitch * D2R))));
      a.loalDir = cdir;
      let aimPt = (typeof agmPoint === 'function' ? agmPoint(a.pos, cdir, 16000) : null) || wpGnd.slice();
      // 광학 자동 스냅: 조준점 반경 snapRange(650m) 내 가장 가까운 생존 표적 포착
      let bestSnap = null, bestSnapD = S.snapRange || 650;
      for (const g of kh29TargetPool(W)) {
        if (!g.alive || g.friendly) continue;
        const dg = V.dist(g.pos, aimPt);
        if (dg < bestSnapD) { bestSnapD = dg; bestSnap = g; }
      }
      a.snapEntity = bestSnap;
      a.aimPt = bestSnap ? bestSnap.pos.slice() : aimPt;
      if (a.noAutoLock) {
        if (hzLen <= 650) {
          a.passedWp = true;
          a.pip = false;
          if (W.kh29Guide === a) W.kh29Guide = null;
          msg(W, `${S.name} 수동 락온 미입력 — 목표 상공 통과 (자동 돌입 불가 · 재지정 잔여 ${(a.retargetMax || 2) - (a.retargetUsed || 0)}회)`, 3.5);
        }
      } else if (hzLen <= (S.autoLockDist || 2200)) {
        lockKh29(W, a);
      }
    } else if (a.pip) { a.pip = false; if (W.kh29Guide === a) W.kh29Guide = null; }
  }
  a.vel = V.mul(dir, spd);
  a.pos = V.madd(a.pos, a.vel, dt);
  if (((a.t * 20) | 0) !== (((a.t - dt) * 20) | 0)) { a.trail.push(a.pos.slice()); if (a.trail.length > 50) a.trail.shift(); }
  const pool = [...W.bombers, ...W.escorts, ...kh29TargetPool(W), ...W.allies];
  for (const A of pool) {
    if (!A.alive) continue;
    const d0 = V.sub(A.pos, prevPos), sc = segClosest(d0, V.sub(A.vel || [0, 0, 0], a.vel), dt);
    if (sc.dist < S.radius + (A.radius || 0)) { kh29Explode(W, a, V.madd(prevPos, a.vel, sc.t)); return; }
  }
  if (a.pos[1] < terrainH(a.pos[0], a.pos[2])) { kh29Explode(W, a, a.pos.slice()); return; }
  if (a.t > S.life) { a.alive = false; if (W.kh29Guide === a) W.kh29Guide = null; msg(W, S.name + ' 연료 소진', 2); }
}

function fireKh69(W) {
  const P = W.player; if (!P.alive) return;
  const S = kh69Spec(P);
  if ((P.st.kh69 || 0) <= 0) { msg(W, `${S.name} 소진`, 1.5); return; }
  let tgtPt = P.kh29Pt ? P.kh29Pt.slice() : null;
  if (!tgtPt && (P.hasScalp || P.hasJassm || P.hasLrasm || P.hasCheonryong || P.hasTaurus || S === KH101)) {
    // SCALP-EG / 천룡 ALCM / TAURUS / JASSM-ER / LRASM 편의 기능: 맵 좌표가 없으면 전방 시야 내 가장 가까운 지상/함선/보스 부위를 자동 타겟팅 (LRASM은 함선·해상 보스 최우선)
    const dir = P.seekDir || P.f;
    let bestG = null, bestScore = Infinity;
    const pool = [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
    for (const g of pool) {
      if (!g.alive) continue;
      const a = V.angle(V.sub(g.pos, P.pos), dir);
      if (a >= 55 * D2R) continue;
      const navalBonus = (P.hasLrasm && (g.kind === 'ship' || g.isSubPart)) ? -0.45 : 0;
      const score = a + navalBonus;
      if (score < bestScore) { bestScore = score; bestG = g; }
    }
    if (bestG) tgtPt = bestG.pos.slice();
  }
  if (!tgtPt) { msg(W, `${S.name}: 맵(M)에서 타격 목표 지점을 먼저 지정하세요`, 2); return; }
  const mType = P.hasTaurus ? 'taurus' : P.hasLrasm ? 'lrasm' : P.hasJassm ? 'jassm' : P.hasCheonryong ? 'cheonryong' : P.hasScalp ? 'scalp' : 'kh69';
  const sideCr = (P.bombSide = -(P.bombSide || 1));
  const relCr = consumePylonStore(P, 'cruise', mType, sideCr);
  const mntCr = (typeof resolveWeaponLaunchMount === 'function') ? resolveWeaponLaunchMount(P, 'cruise', mType, relCr, sideCr) : null;
  const m = {
    id: ++_id, type: mType, name: S.name, spec: S, owner: P,
    hp: S.hp, hpMax: S.hp, radius: 5, hitRadius: S.hitRadius,
    weavePhase: rnd() * Math.PI * 2,
    weavePhase2: rnd() * Math.PI * 2,
    jinkT: 0, jinkYaw: 0, jinkPitch: 0, jinkAltOff: 0,
    pos: mntCr ? mntCr.pos : V.madd(V.madd(P.pos, P.f, 8), P.u, -1.0),
    vel: V.add(V.madd(P.vel, P.f, 35), mntCr ? (mntCr.ejectVel || [0, 0, 0]) : [0, 0, 0]),
    mountType: mntCr ? mntCr.mountType : 'underwing', stationId: mntCr ? mntCr.stationId : null,
    target: tgtPt,
    t: 0, alive: true, trail: []
  };
  if (!W.kh69s) W.kh69s = [];
  W.kh69s.push(m); P.st.kh69--; P.wsel = 7;
  if (P.variantAmmo && P.variantAmmo.cruise && P.variantAmmo.cruise[mType] > 0) P.variantAmmo.cruise[mType]--;
  if (relCr && relCr.zone === 'external' && S && S.lb >= 500 && typeof applyStoreReleaseRollImpulse === 'function') {
    applyStoreReleaseRollImpulse(P, S.lb, relCr.arm < 0 ? -1 : relCr.arm > 0 ? 1 : sideCr, Math.abs(relCr.arm));
  }
  W.stats.launched++; if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++;
  consumeAsmSpeedBoost(W);
  call(W, `${S.name} CRUISE AWAY`, '#5cf');
  msg(W, `${S.name} 저피탐 순항미사일 발사 - ${P.hasLrasm ? '해상 18m 초저공 시스키밍 및 스텔스 종말 회피기동!' : P.hasTaurus ? '초장거리 TERCOM 비행 후 MEPHISTO 이중 관통탄두로 강화·대형 표적을 정밀 관통 타격합니다!' : '자동 지형회피(TERCOM) 및 종말 3차원 회피기동 후 타격합니다'}`, 3.5);
}

function kh69Explode(W, a, pos) {
  const S = a.spec || KH69;
  a.alive = false;
  W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: true });
  const pool = [...W.bombers, ...W.escorts, ...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies];
  let hit = 0;
  const hitBaseTeams = new Set();
  for (const A of pool) {
    if (!A.alive) continue;
    if (A.mpBaseTeam && hitBaseTeams.has(A.mpBaseTeam)) continue;
    const d = V.dist(A.pos, pos);
    if (d > S.radius + (A.radius || 0)) continue;
    if (A.mpBaseTeam) hitBaseTeams.add(A.mpBaseTeam);
    const k = clamp(d / S.radius, 0, 1);
    const matchMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul(a.type || 'kh69', A) : 1.0;
    const dmg = (A.kind === 'ship' ? S.dmg : S.dmg * (1 - 0.35 * k)) * matchMul;
    hurt(W, A, dmg, S.name, { by: 'player', type: a.type || 'kh69' });
    if (!A.friendly) hit++;
  }
  if (typeof mpSurfaceSplash === 'function') hit += mpSurfaceSplash(W, pos, S.radius, S.dmg, S.name, { includeRemote: false, falloff: 0.35 });
  if (hit > 0 && W.stats && W.stats.hits) W.stats.hits.agm++;
  if (!hit) msg(W, `${S.name} 지정 좌표 착탄 폭발`, 2.5);
}

function stepKh69Missile(W, a, dt) {
  if (a.sod && typeof stepSodMissile === 'function') { stepSodMissile(W, a, dt); return; }   // FA-36 SOD 순항형 살포 미사일 (sim/sp_weapons.js)
  const S = a.spec || KH69;
  a.t += dt;
  const prevPos = a.pos.slice();
  let spd = V.len(a.vel) || 1, dir = V.mul(a.vel, 1 / spd);
  spd = Math.min(S.speed, spd + S.accel * dt);

  // 지정 좌표 근처(2.5km 이내)에 생존 중인 적 함선이 있으면 이동/위치 보정을 위해 그 함선 좌표를 최종 탄착점으로 삼고,
  // 그 외에는 맵에 찍은 좌표(a.target) 그대로 날아간다.
  let tgtPos = [a.target[0], terrainH(a.target[0], a.target[2]), a.target[2]];
  for (const g of W.ground) {
    if (g.alive && g.kind === 'ship' && Math.hypot(g.pos[0] - a.target[0], g.pos[2] - a.target[2]) <= 2500) {
      tgtPos = [g.pos[0], g.pos[1] + 4, g.pos[2]];
      break;
    }
  }

  const dx = tgtPos[0] - a.pos[0], dz = tgtPos[2] - a.pos[2];
  const horizDist = Math.hypot(dx, dz);
  const hDir = horizDist > 1 ? [dx / horizDist, 0, dz / horizDist] : [dir[0], 0, dir[2]];

  let wantDir;
  if (horizDist <= (S.weaveRange || 4200)) {
    // 종말 단계(4.2km 이내): 신형 미사일 특유의 3차원 불규칙 회피기동(고도 + 좌우 방향 동시 랜덤 변조)
    a.jinkT = (a.jinkT || 0) - dt;
    if (a.jinkT <= 0) {
      const iv = S.jinkInterval || [0.22, 0.48];
      a.jinkT = iv[0] + rnd() * (iv[1] - iv[0]);
      a.jinkYaw = rsym(S.weaveYawDeg || 26);
      a.jinkPitch = rsym(S.weavePitchDeg || 18);
      a.jinkAltOff = rsym(55);
    }

    const env = clamp((horizDist - 420) / 1800, 0, 1);
    const localGround = Math.max(0, terrainH(a.pos[0], a.pos[2]));

    let aimPt = [tgtPos[0], tgtPos[1] + 2, tgtPos[2]];
    if (horizDist > 450) {
      // 종말 진입 구간에서도 전방 능선/협곡 벽면이 있으면 충돌하지 않도록 전방 최고 지형 높이를 감안해 부드럽게 강하
      let maxTermTerr = localGround;
      for (const lookD of [250, 550, 900]) {
        if (lookD >= horizDist) break;
        const lx = a.pos[0] + hDir[0] * lookD, lz = a.pos[2] + hDir[2] * lookD;
        maxTermTerr = Math.max(maxTermTerr, terrainH(lx, lz));
      }
      if (maxTermTerr > tgtPos[1] + 20 && horizDist > 850) {
        aimPt = [a.pos[0] + hDir[0] * 600, maxTermTerr + 65, a.pos[2] + hDir[2] * 600];
      } else {
        const chaosAlt = (a.jinkAltOff || 0) + 28 * Math.sin(a.t * 5.3 + (a.weavePhase || 0)) + 18 * Math.cos(a.t * 8.7 + (a.weavePhase2 || 0));
        aimPt[1] = Math.max(localGround + 18, aimPt[1] + chaosAlt * env);
      }
    }

    wantDir = V.norm(V.sub(aimPt, a.pos));
    if (env > 0.01) {
      const p1 = a.weavePhase || 0, p2 = a.weavePhase2 || 0;
      const yawDeg = ((a.jinkYaw || 0) * 0.65 + 14 * Math.sin(a.t * 4.1 + p1) + 9 * Math.cos(a.t * 9.3 + p2)) * env;
      let pitchDeg = ((a.jinkPitch || 0) * 0.65 + 11 * Math.cos(a.t * 5.7 + p2) + 7 * Math.sin(a.t * 11.1 + p1)) * env;
      if (a.pos[1] - localGround < 38 && pitchDeg < 0) pitchDeg = -pitchDeg * 0.8 + 6;

      wantDir = rotV(wantDir, [0, 1, 0], yawDeg * D2R);
      const rt = V.norm(V.cross([0, 1, 0], wantDir));
      wantDir = V.norm(rotV(wantDir, rt, pitchDeg * D2R));
    }
  } else {
    // 순항 단계: 전방 200m ~ 4,500m 구간의 지형을 촘촘하게 스캔 + 고도 홀드(Altitude Hold Envelope) 적용!
    // 구불구불한 협곡에서 협곡 고원(760m) 위로 올라간 뒤 잠시 협곡 바닥(60m) 상공을 가로지를 때
    // 수직으로 급강하했다가 다음 협곡 벽에서 대각선으로 급상승하는 톱니바퀴(Sawtooth) 궤적을 방지하기 위해,
    // 전방 4.5km 내에 고지대/협곡 벽이 계속 존재하면 고도를 떨어뜨리지 않고 수평 직선 순항을 유지한다!
    let maxTerr = Math.max(0, terrainH(a.pos[0], a.pos[2]));
    for (let lookD = 200; lookD <= 4500; lookD += 250) {
      if (lookD > horizDist) break;
      const lx = a.pos[0] + hDir[0] * lookD, lz = a.pos[2] + hDir[2] * lookD;
      maxTerr = Math.max(maxTerr, terrainH(lx, lz));
    }
    const margin = maxTerr <= 2 ? (S.seaSkimAlt || 30) : (S.terrainMargin || 110);
    // 미션 5 협곡 지형에서도 억지로 협곡 고도(760m) 아래인 720m로 눌러 벽에 충돌·급강하하지 않도록 제한 캡을 제거하고,
    // 고원 위(760m + margin)에서 일직선 수평 비행하도록 홀드 필터(tercomFloor) 적용
    const rawFloor = maxTerr + margin;
    if (a.tercomFloor == null || rawFloor >= a.tercomFloor) {
      a.tercomFloor = rawFloor;
    } else {
      // 전방 4.5km 전체가 완전히 평지로 낮아졌을 때만 초당 18m의 완만한 비율로 순항 고도를 낮춤 (급강하 금지)
      a.tercomFloor = Math.max(rawFloor, a.tercomFloor - 18 * dt);
    }
    const wantAlt = a.tercomFloor;
    const altErr = wantAlt - a.pos[1];
    // 상승은 신속하게(climbRate), 하강은 아주 완만하게(최대 -22m/s) 제한하여 수평 직선 순항 궤적 유지
    const vRate = altErr >= 0
      ? Math.min(S.climbRate || 160, altErr * 1.4)
      : Math.max(-22, altErr * 0.45);
    wantDir = V.norm([hDir[0], vRate / Math.max(spd, 1), hDir[2]]);
  }

  const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
  const maxTurn = (horizDist <= (S.weaveRange || 4200) ? S.turn * 1.65 : S.turn) * D2R * dt;
  dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);

  a.vel = V.mul(dir, spd);
  a.pos = V.madd(a.pos, a.vel, dt);

  if (((a.t * 20) | 0) !== (((a.t - dt) * 20) | 0)) {
    a.trail.push(a.pos.slice());
    if (a.trail.length > 50) a.trail.shift();
  }

  // 1) 지정 목표 좌표 도달 판정 (스윕 판정)
  const scTgt = segClosest(V.sub(tgtPos, prevPos), V.mul(a.vel, -1), dt);
  if (scTgt.dist <= 24) {
    kh69Explode(W, a, tgtPos);
    return;
  }

  // 2) 경로상 지상/해상 표적 직격 판정
  const hitPool = [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
  for (const g of hitPool) {
    if (!g.alive) continue;
    const d0 = V.sub(g.pos, prevPos), sc = segClosest(d0, V.sub(g.vel || ZERO, a.vel), dt);
    if (sc.dist <= (g.radius || 15) + 12) {
      kh69Explode(W, a, g.pos);
      return;
    }
  }

  // 3) 지면 충돌 시: 순항 구간에서 급경사 산지에 닿을 뻔하면 살짝 밀어 올려 지형회피를 보장하고, 종말 구간이면 즉시 폭발
  const gh = terrainH(a.pos[0], a.pos[2]);
  if (a.pos[1] <= gh + 2) {
    if (horizDist <= S.diveDist * 0.6) {
      kh69Explode(W, a, a.pos.slice());
      return;
    }
    a.pos[1] = gh + 18;
    if (a.vel[1] < 20) a.vel[1] = 20;
  }

  if (a.t > S.life) { a.alive = false; msg(W, `${S.name} 연료 소진`, 2); }
}


function fireKh47(W) {
  const P = W.player; if (!P.alive) return;
  const S = typeof kh47Spec === 'function' ? kh47Spec(P) : KH47;
  const isYj21 = !!(S && S.isAntiShipBallistic);
  if ((P.st.kh47 || 0) <= 0) { msg(W, `${S.name} 소진`, 1.5); return; }
  let tgtPt = P.kh29Pt ? P.kh29Pt.slice() : null;
  if (!tgtPt && isYj21) {
    // YJ-21 극초음속 대함 탄도탄: 맵 핑이 없어도 전방/최근접 적 함선(항모·구축함)을 자동 표적화!
    const ships = (W.ground || []).filter((g) => g && g.alive && !g.friendly && g.kind === 'ship');
    if (ships.length) {
      ships.sort((a, b) => V.dist(P.pos, a.pos) - V.dist(P.pos, b.pos));
      tgtPt = ships[0].pos.slice();
    }
  }
  if (!tgtPt) { msg(W, `${S.name}: 맵(M)에서 타격 목표 지점을 먼저 지정하세요`, 2); return; }

  const isSkybolt = !!(S && S.isSkybolt);
  const wpn47 = isSkybolt ? 'skybolt' : (isYj21 ? 'yj21' : 'kh47');
  const rel47 = consumePylonStore(P, 'kh47', wpn47, 0);
  const mnt47 = (typeof resolveWeaponLaunchMount === 'function') ? resolveWeaponLaunchMount(P, 'kh47', wpn47, rel47, 0) : null;
  const m = {
    id: ++_id, type: 'kh47', name: S.name, spec: S, owner: P,
    hp: S.hp || 90, hpMax: S.hp || 90, radius: 5, hitRadius: 2.5,
    spiralPhase: rnd() * Math.PI * 2,
    pos: mnt47 ? mnt47.pos : V.madd(V.madd(P.pos, P.f, 10), P.u, -1.0),
    vel: V.add(V.madd(P.vel, P.f, 50 + ((typeof calcSupersonicLaunchBonus === 'function' ? calcSupersonicLaunchBonus(P.ac, V.len(P.vel), P.pos[1]).bonusVel : 0) * 1.5)), mnt47 ? (mnt47.ejectVel || [0, 0, 0]) : [0, 0, 0]),
    mountType: mnt47 ? mnt47.mountType : 'centerline', stationId: mnt47 ? mnt47.stationId : null,
    target: tgtPt, t: 0, alive: true,
    phase: 'CLIMB',
    trail: [],
  };
  W.kh47s.push(m); P.st.kh47--;
  consumeAsmSpeedBoost(W);
  W.stats.launched++; if (W.stats && W.stats.shotsFired) W.stats.shotsFired.kh47++;
  if (isSkybolt) {
    call(W, 'GAM-87 SKYBOLT-C AWAY', '#ff5a4a');
    msg(W, 'GAM-87 Skybolt-C 발사 - 2단 고체 로켓으로 성층권까지 탄도 상승한 뒤 재래식 탄두로 극초음속 급강하합니다', 4);
    return;
  }
  call(W, isYj21 ? 'YJ-21 HYPERSONIC ASBM AWAY' : 'Kh-47M2 KINZHAL AWAY', isYj21 ? '#ff7043' : '#fa5');
  msg(W, isYj21
    ? 'YJ-21 공중발사 극초음속 대함 탄도탄 발사! 마하 8+ 급강하로 적 함대를 강타합니다'
    : 'Kh-47M2 킨잘 발사 - 고고도 상승 후 종말 나선 회피 기동으로 극초음속 급강하합니다', 4);
}

function kh47Explode(W, a, pos) {
  a.alive = false;
  const S = a.spec || KH47;
  W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: true });
  const pool = [...W.bombers, ...W.escorts, ...W.ground, ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies];
  let hit = 0;
  for (const A of pool) {
    if (!A.alive) continue;
    if (V.dist(A.pos, pos) > (S.radius || KH47.radius) + (A.radius || 0)) continue;
    const matchMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul(S.isSkybolt ? 'skybolt' : (S.isAntiShipBallistic ? 'yj21' : 'kh47'), A) : 1.0;
    const shipBonus = (S.isAntiShipBallistic && (A.kind === 'ship' || A.isSubPart)) ? 1.55 : 1.0;
    hurt(W, A, (S.dmg || KH47.dmg) * matchMul * shipBonus, S.name, A.isRemotePlayer ? { by: 'player', type: 'kh47' } : undefined); if (!A.friendly) hit++;
  }
  if (typeof mpSurfaceSplash === 'function') hit += mpSurfaceSplash(W, pos, (S.radius || KH47.radius), (S.dmg || KH47.dmg), S.name, { includeRemote: false, falloff: 0.35 });
  if (hit > 0 && W.stats && W.stats.hits) W.stats.hits.kh47++;
  if (!hit) msg(W, (S.name || KH47.name) + ' 목표 주변 낙하 폭발', 3);
}

function stepKh47Missile(W, a, dt) {
  a.t += dt;
  const prevPos = a.pos.slice();
  let spd = V.len(a.vel) || 1, dir = V.mul(a.vel, 1 / spd);

  const dx = a.target[0] - a.pos[0], dz = a.target[2] - a.pos[2];
  const horizDist = Math.hypot(dx, dz);
  const horizDir = horizDist > 1 ? [dx / horizDist, 0, dz / horizDist] : [dir[0], 0, dir[2]];

  if (a.phase === 'CLIMB') {
    // 표적 방향으로 전진하며 약 55도 각도로 성층권(30,000m)까지 급상승
    const wantDir = V.norm([horizDir[0] * 0.57, 0.82, horizDir[2] * 0.57]);
    const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
    const maxTurn = (KH47.turn || 65) * D2R * dt;
    dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);
    spd = Math.min(KH47.speed, spd + KH47.accel * dt);

    if (a.pos[1] >= KH47.cruiseAlt) {
      a.phase = 'CRUISE';
    } else if (horizDist <= (KH47.diveDist || 22000)) {
      a.phase = 'DIVE';
    }
  } else if (a.phase === 'CRUISE') {
    // 고도 30,000m에서 마하 9(3000m/s)로 수평 순항 비행하다가 목표 수평거리 22km 이내 진입 시 급강하 전환
    const vy = clamp((KH47.cruiseAlt - a.pos[1]) * 2.0, -200, 200);
    const wantDir = V.norm([horizDir[0], vy / Math.max(spd, 1), horizDir[2]]);
    const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
    const maxTurn = (KH47.turn || 65) * D2R * dt;
    dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);
    spd = Math.min(KH47.speed, spd + KH47.accel * dt);

    if (horizDist <= (KH47.diveDist || 22000)) {
      a.phase = 'DIVE';
    }
  } else {
    // 종말 단계(DIVE): 30,000m 고도에서 급강하하며 12km 이하 밀집 대기권 진입 시 공력 감속(마하 4.6 ≈ 1550m/s) + 준탄도 고속 S자 회피 기동
    const targetSpot = [a.target[0], terrainH(a.target[0], a.target[2]), a.target[2]];
    const toTgt = V.sub(targetSpot, a.pos), d3d = V.len(toTgt) || 1;
    const baseDir = V.mul(toTgt, 1 / d3d);
    const rt = V.norm(V.cross([0, 1, 0], baseDir)), up = V.cross(baseDir, rt);
    // 목표 거리 800m~3000m 구간까지 준탄도 S자 회피 유지 후 마지막 800m에서 탄착점으로 수렴
    const env = clamp((d3d - 800) / 2200, 0, 1);
    const amp = (KH47.spiralAmp || 280) * env;
    const angS = a.t * (KH47.spiralFreq || 2.2) + (a.spiralPhase || 0);
    const spiralOffset = V.add(V.mul(rt, Math.cos(angS) * amp), V.mul(up, Math.sin(angS) * amp * 0.55));
    const aimSpot = V.add(targetSpot, spiralOffset);

    const wantDir = V.norm(V.sub(aimSpot, a.pos));
    const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
    const maxTurn = (KH47.turn || 65) * 1.4 * D2R * dt;
    dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);
    const decelAlt = KH47.decelAlt || 12000;
    const altFrac = clamp(a.pos[1] / decelAlt, 0, 1);
    const diveMaxSpd = (KH47.speedLow || 1550) + (KH47.speed - (KH47.speedLow || 1550)) * altFrac;
    if (spd > diveMaxSpd) spd = Math.max(diveMaxSpd, spd - 260 * dt);
    else spd = Math.min(diveMaxSpd, spd + KH47.accel * 1.2 * dt);
  }

  a.vel = V.mul(dir, spd);
  a.pos = V.madd(a.pos, a.vel, dt);

  if (((a.t * 20) | 0) !== (((a.t - dt) * 20) | 0)) {
    a.trail.push(a.pos.slice());
    if (a.trail.length > 50) a.trail.shift();
  }

  // 초속 3000m/s(프레임당 50m 이동)에서도 목표를 뚫고 지나치지 않도록 선분 최근접(스윕) + 지면 보간 판정 적용
  const targetSpot = [a.target[0], terrainH(a.target[0], a.target[2]), a.target[2]];
  const scTgt = segClosest(V.sub(targetSpot, prevPos), V.mul(a.vel, -1), dt);
  if (a.phase === 'DIVE' && scTgt.dist <= 40) {
    kh47Explode(W, a, targetSpot);
    return;
  }
  const gh = terrainH(a.pos[0], a.pos[2]);
  if (a.pos[1] <= gh) {
    const h0 = Math.max(0, prevPos[1] - terrainH(prevPos[0], prevPos[2]));
    const h1 = a.pos[1] - gh;
    const frac = h0 > h1 ? clamp(h0 / (h0 - h1), 0, 1) : 1;
    const hitPos = V.madd(prevPos, V.sub(a.pos, prevPos), frac);
    kh47Explode(W, a, Math.hypot(hitPos[0] - targetSpot[0], hitPos[2] - targetSpot[2]) < 75 ? targetSpot : hitPos);
    return;
  }

  if (a.t > KH47.life) { a.alive = false; msg(W, ((a.spec && a.spec.name) || KH47.name) + ' 연료 소진', 2); }
}


function fireAshm(W) {
  const P = W.player; if (!P.alive) return;
  const name = ashmName(P.ac);
  if ((P.st.ashm || 0) <= 0) { msg(W, `${name} 소진`, 1.5); return; }
  let launchWaypoint = P.kh29Pt ? P.kh29Pt.slice() : null;
  if (!launchWaypoint && W.isMultiplayer && W.mpConquestIsNaval) {
    // Auto-designate closest hostile Escort Destroyer, or hostile Flagship Carrier if escorts are cleared
    const hostileShips = (W.ground || []).filter((g) => g.alive && g.kind === 'ship' && !g.friendly);
    const escorts = hostileShips.filter((g) => g.mpEscortId);
    const pool = escorts.length ? escorts : hostileShips;
    if (pool.length) {
      pool.sort((a, b) => V.dist(P.pos, a.pos) - V.dist(P.pos, b.pos));
      launchWaypoint = [pool[0].pos[0], 0, pool[0].pos[2]];
    }
  }
  if (!launchWaypoint) { msg(W, `${name}: 맵(M)에서 함선 위치에 핑을 표시할 것`, 2); return; }

  const S = typeof ashmSpec === 'function' ? ashmSpec(P.ac) : ASHM;
  const sideAs = (P.bombSide = -(P.bombSide || 1));
  const relAs = consumePylonStore(P, 'ashm', 'ashm', sideAs);
  const mntAs = (typeof resolveWeaponLaunchMount === 'function') ? resolveWeaponLaunchMount(P, 'ashm', 'ashm', relAs, sideAs) : null;
  const m = {
    id: ++_id, type: 'ashm', name, spec: S, owner: P,
    hp: S.hp || 120, hpMax: S.hp || 130, radius: 5, hitRadius: 2,
    weavePhase: rnd() * Math.PI * 2,
    pos: mntAs ? mntAs.pos : V.madd(V.madd(P.pos, P.f, 8), P.u, -1.2),
    vel: V.add(V.madd(P.vel, P.f, 40), mntAs ? (mntAs.ejectVel || [0, 0, 0]) : [0, 0, 0]),
    mountType: mntAs ? mntAs.mountType : 'underwing', stationId: mntAs ? mntAs.stationId : null,
    waypoint: launchWaypoint,
    active: false, target: null, t: 0, alive: true, trail: []
  };
  if (!W.ashms) W.ashms = [];
  W.ashms.push(m); P.st.ashm--;
  consumeAsmSpeedBoost(W);
  if (W.isTraining && W.trainingKey === 'T3_ASHM_FLEET') {
    // [안전장치] 대함 미사일 발사 즉시 플레이어 기체 무적 판정 및 고도 10,000m 상공으로 자동 이동 (충돌 원천 차단)
    W.god = true;
    P.pos[1] = 10000;
    P.vel = [0, 0, 220];
    P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
    W.ashmCamActive = true;
    W.ashmCamTarget = m;
    W.ashmCamHoldT = 0;

    const activeAshms = W.ashms.filter((x) => x.alive);
    if (W.trainingStep === 0) {
      // 1단계(1발 단독 사격): CIWS 탄막에 의한 확정 요격 관찰용 내구도 보정
      m.forceCiwsIntercept = true;
      m.hp = 35;
    } else if (W.trainingStep === 1) {
      // 2단계(2발 연속 살보): 1번탄이 CIWS 화력을 끄는 사이 2번탄이 확정 돌파하여 격침하도록 보정
      if (activeAshms.length === 1) {
        m.forceCiwsIntercept = true;
        m.hp = 45;
      } else if (activeAshms.length >= 2) {
        m.hp = 9999;
        W.ashmCamTarget = m;
      }
    }
  }
  if (typeof applyStoreReleaseRollImpulse === 'function') applyStoreReleaseRollImpulse(P, S.lb || ASHM.lb, (P.bombSide = -(P.bombSide || 1)), 0.65);
  W.stats.launched++; if (W.stats && W.stats.shotsFired) W.stats.shotsFired.ashm++; call(W, 'BRUISER', '#5cf');
  const srKm = ((S.seekerRange || ASHM.seekerRange) / 1000).toFixed(0);
  const modeHint = S.popupDist ? '종말 팝업 급강하' : S.terminalSkimAlt ? `${S.terminalSkimAlt}m 극초저공 시스키밍` : '고속 시스키밍 직격';
  msg(W, `${name} 발사 (HP ${m.hp}) - 목표 ${srKm}km 반경 능동 추적 및 ${modeHint}`, 3.5);
}

function stepAshmMissile(W, a, dt) {
  const S = a.spec || ASHM;
  const seekerR = S.seekerRange || ASHM.seekerRange;
  const turnDeg = S.turn || ASHM.turn;
  const hitRad = S.radius || ASHM.radius;
  const maxLife = S.life || ASHM.life;
  a.t += dt;
  const prevPos = a.pos.slice();
  let spd = V.len(a.vel) || 1, dir = V.mul(a.vel, 1 / spd);
  spd = Math.min(S.speed, spd + S.accel * dt);

  // 지정 핑 또는 가장 가까운 적함과 시커 거리 이내에 들어오면 자체 능동 레이더 가동
  let minShipDist = Math.hypot(a.waypoint[0] - a.pos[0], a.waypoint[2] - a.pos[2]);
  const groundPool = W.isMultiplayer ? W.ground.filter((g) => !g.friendly) : W.ground;
  const ashmTargets = [...groundPool, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
  for (const g of ashmTargets) {
    if (g.alive) minShipDist = Math.min(minShipDist, V.dist(a.pos, g.pos));
  }
  if (!a.active && minShipDist <= seekerR) {
    a.active = true;
    call(W, `${a.name} ACTIVE`, '#ff5');
  }

  // 자체 레이더 가동 시 시커 범위 내 가장 가까운 함선 탐색 및 락온
  if (a.active && (!a.target || !a.target.alive)) {
    let best = null, bestD = seekerR;
    for (const g of ashmTargets) {
      if (!g.alive) continue;
      const d = V.dist(a.pos, g.pos);
      if (d <= bestD) { best = g; bestD = d; }
    }
    if (best) a.target = best;
  }

  // 시스키밍(해수면 밀착 비행) + 기종별 종말 기동(Harpoon 팝업 급강하 / Kh-35 4m 초저공 / Exocet 고속 직격)
  let tgtX, tgtZ, dTgt = Infinity;
  if (a.target && a.target.alive) {
    tgtX = a.target.pos[0]; tgtZ = a.target.pos[2];
    dTgt = Math.hypot(tgtX - a.pos[0], tgtZ - a.pos[2]);
  } else {
    tgtX = a.waypoint[0]; tgtZ = a.waypoint[2];
    dTgt = Math.hypot(tgtX - a.pos[0], tgtZ - a.pos[2]);
  }

  const groundY = Math.max(terrainH(a.pos[0], a.pos[2]), 0);
  const baseSkimAlt = (S.terminalSkimAlt && dTgt <= (S.terminalSkimDist || 3000)) ? S.terminalSkimAlt : (S.skimAlt || ASHM.skimAlt);
  const skimY = groundY + baseSkimAlt;
  const altDiff = a.pos[1] - skimY;

  const inPopupClimb = !!(S.popupDist && dTgt <= S.popupDist && dTgt > (S.popupPeakDist || 850));
  const inPopupDive = !!(S.popupDist && dTgt <= (S.popupPeakDist || 850));

  let aimPt;
  if (inPopupClimb) {
    // AGM-84 Harpoon 종말 팝업(Pop-up): 표적 1.6km 전방에서 120m 상공으로 급상승
    a.poppingUp = true;
    const hDir = [(tgtX - a.pos[0]) / (dTgt || 1), 0, (tgtZ - a.pos[2]) / (dTgt || 1)];
    const climbLook = Math.max(220, dTgt - (S.popupPeakDist || 850) + 120);
    aimPt = [a.pos[0] + hDir[0] * climbLook, groundY + (S.popupAlt || 120), a.pos[2] + hDir[2] * climbLook];
  } else if (inPopupDive) {
    // AGM-84 Harpoon 종말 급강하: 팝업 정점 도달 후 함선 갑판으로 수직에 가깝게 급강하
    a.poppingUp = false;
    a.popupDiving = true;
    aimPt = [tgtX, (a.target ? a.target.pos[1] + 2 : groundY + 2), tgtZ];
  } else if (altDiff > 15 && dTgt > 2500) {
    // 1단계(급강하): 아직 시스키밍 고도보다 높으면, 목표 방향 전방 1.2km 지점의 해수면으로 즉시 내려꽂음
    const hDir = [(tgtX - a.pos[0]) / (dTgt || 1), 0, (tgtZ - a.pos[2]) / (dTgt || 1)];
    const diveLook = clamp(altDiff * 1.2, 400, 1200);
    aimPt = [a.pos[0] + hDir[0] * diveLook, skimY, a.pos[2] + hDir[2] * diveLook];
  } else {
    // 2단계(시스키밍 순항 & 종말 타격): 해수면 밀착 고도에 진입하면 수평을 유지하며 목표로 직행
    const finalY = dTgt > 2500 ? skimY : (a.target ? a.target.pos[1] + 4 : skimY);
    aimPt = [tgtX, finalY, tgtZ];
  }

  let wantDir = V.norm(V.sub(aimPt, a.pos));
  // 적함 근접 시 CIWS 리드 사격을 흔드는 좌우 S자 회피기동 수행 (Harpoon 팝업·급강하 중에는 직선 급기동 유지)
  if (!inPopupClimb && !inPopupDive && dTgt < (S.weaveRange || 3600) && dTgt > 450) {
    const env = clamp((dTgt - 450) / 1500, 0, 1);
    const wAng = Math.sin(a.t * (S.weaveFreq || 2.6) + (a.weavePhase || 0)) * (S.weaveDeg || 18) * D2R * env;
    wantDir = rotV(wantDir, [0, 1, 0], wAng);
  }

  const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
  const turnMul = (inPopupClimb || inPopupDive) ? 1.85 : (altDiff > 15 || dTgt < 3600) ? 1.45 : 1.0;
  const maxTurn = turnDeg * turnMul * D2R * dt;
  dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);

  a.vel = V.mul(dir, spd);
  a.pos = V.madd(a.pos, a.vel, dt);

  if (((a.t * 20) | 0) !== (((a.t - dt) * 20) | 0)) {
    a.trail.push(a.pos.slice());
    if (a.trail.length > 45) a.trail.shift();
  }

  // 함선 및 부상 잠수함 부위 명중 판정 (스윕 판정 + 반경 충돌)
  for (const g of ashmTargets) {
    if (!g.alive) continue;
    const d0 = V.sub(g.pos, prevPos), sc = segClosest(d0, V.sub(g.vel || ZERO, a.vel), dt);
    if (sc.dist <= (g.radius || 20) + hitRad) {
      a.alive = false;
      if (W.stats && W.stats.hits) W.stats.hits.ashm++;
      W.fx.push({ type: 'boom', pos: a.pos.slice(), t: 0, big: true });
      const matchMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul('ashm', g) : 1.0;
      hurt(W, g, (S.dmg || ASHM.dmg) * matchMul, a.name);
      return;
    }
  }

  // 지면/해수면 충돌 또는 수명 종료
  if (a.pos[1] <= terrainH(a.pos[0], a.pos[2])) {
    a.alive = false;
    W.fx.push({ type: 'boom', pos: a.pos.slice(), t: 0, big: false });
    return;
  }
  if (a.t > maxLife) { a.alive = false; msg(W, `${a.name} 연료 소진`, 2); }
}

