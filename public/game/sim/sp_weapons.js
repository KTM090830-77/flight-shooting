// Extracted from sim/systems.js — Special weapons (Kh-31P ARM, Railgun/EML, ADMM, UAV-45)
function isEmitterLockingPlayer(W, g, P) {
  if (!g || !g.alive || (g.kind !== 'sam' && g.kind !== 'ship')) return false;
  if (g.kind === 'sam' && g.state === 'LOCK') return true;
  if (g.kind === 'ship' && ((g.state === 'LOCK' && g.samTgt === P) || (g.essmState === 'LOCK' && g.essmTgt === P))) return true;
  // 이미 발사되어 나를 향해 날아오는 반능동(SARH) 함대공/지대공 미사일을 유도(조명) 중인 발사대도 전파 발신원으로 인정
  if ((W.sams || []).some((s) => s.alive && !s.lost && s.site === g && s.orig === P)) return true;
  return false;
}

function findArmEmitter(W, P) {
  if (!P || !P.alive) return null;
  const S = armSpec(P);
  const dir = P.seekDir || P.f;
  let best = null, bestScore = Infinity;
  // 1) 나를 락온/유도 중인 활성 레이더 발신원 우선 탐색 (Kh-31P 및 AGM-88G 공통)
  const armPool = [...(W.ground || []), ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []).filter((p) => p.alive) : [])];
  for (const g of armPool) {
    if (!g.isSubPart && !isEmitterLockingPlayer(W, g, P)) continue;
    if (g.isSubPart && g.wpnKind !== 'sm2' && g.wpnKind !== 'ciws' && g.wpnKind !== 'railgun' && !P.hasAargm) continue;
    const d = V.dist(g.pos, P.pos);
    if (d > S.range) continue;
    const ang = V.angle(V.sub(g.pos, P.pos), dir);
    if (ang > 75 * D2R) continue;
    const inFlight = (W.kh31ps || []).filter((m) => m.alive && m.target === g).length;
    const score = ang * 20000 + d * 0.4 + inFlight * 35000;
    if (score < bestScore) { best = g; bestScore = score; }
  }
  // 1-B) 공대공 대레이더(AIR-ARM): 재밍 방사 중인 적 전자전기(EA-18G/J-16D/Tornado ECR 등) 및 레이더 가동 적 AWACS 포착!
  for (const e of (W.escorts || [])) {
    if (!e || !e.alive || e.isFriendly) continue;
    const isAirRad = !!(e.ewActive || (e.jamT || 0) > 0 || e.isAwacs || e.isAwacsPlayer);
    if (!isAirRad) continue;
    const d = V.dist(e.pos, P.pos);
    if (d > S.range * 1.1) continue;
    const ang = V.angle(V.sub(e.pos, P.pos), dir);
    if (ang > 68 * D2R) continue;
    const inFlight = (W.kh31ps || []).filter((m) => m.alive && m.target === e).length;
    const score = ang * 19000 + d * 0.35 + inFlight * 35000;
    if (score < bestScore) { best = e; bestScore = score; }
  }
  if (best) return best;

  // 2) AGM-88G AARGM-ER 전용 다중모드(INS/GPS + 밀리미터파 능동 레이더 시커):
  //    적 레이더가 꺼져 있어도 전술 지도(M키) 지정 좌표 근처 표적이나 기수 전방(±65°)의 적 함선/SAM/사일로/대공포를 즉시 포착!
  if (P.hasAargm) {
    if (P.kh29Pt) {
      const dPin = V.dist(P.kh29Pt, P.pos);
      if (dPin <= S.range) {
        let nearG = null, nearD = 2500;
        for (const g of (W.ground || [])) {
          if (!g.alive || g.friendly) continue;
          const dg = Math.hypot(g.pos[0] - P.kh29Pt[0], g.pos[2] - P.kh29Pt[2]);
          if (dg < nearD) { nearG = g; nearD = dg; }
        }
        if (nearG) return nearG;
        return { alive: true, pos: P.kh29Pt.slice(), name: 'GPS 지정 좌표', isCoord: true };
      }
    }
    const aargmPool = [...(W.ground || []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
    for (const g of aargmPool) {
      if (!g.alive || g.friendly) continue;
      const d = V.dist(g.pos, P.pos);
      if (d > S.range) continue;
      const ang = V.angle(V.sub(g.pos, P.pos), dir);
      if (ang > 65 * D2R) continue;
      const inFlight = (W.kh31ps || []).filter((m) => m.alive && m.target === g).length;
      const priority = (g.kind === 'ship' || g.kind === 'sam' || g.kind === 'silo') ? 0 : 12000;
      const score = priority + ang * 22000 + d * 0.35 + inFlight * 35000;
      if (score < bestScore) { best = g; bestScore = score; }
    }
  }
  return best;
}

function fireKh31p(W) {
  const P = W.player; if (!P.alive) return;
  const S = armSpec(P);
  if ((P.st.kh31p || 0) <= 0) { msg(W, `${S.name} 소진`, 1.5); return; }
  const tgt = findArmEmitter(W, P);
  if (!tgt) {
    msg(W, P.hasAargm
      ? `${S.name}: 전방 ±65° 내 적 지상/함선 표적을 바라보거나 전술 맵(M)에서 좌표를 지정하세요`
      : `${S.name}: 현재 나를 락온/유도 중인 적 레이더(SAM/함선) 전파가 없습니다! (적 락온 시 발사 가능)`, 2.5);
    return;
  }
  const armKey = P.hasAargm ? 'aargm' : (P.armKind || 'kh31p');
  const sideArm = (P.bombSide = -(P.bombSide || 1));
  const relArm = consumePylonStore(P, 'arm', armKey, sideArm);
  const mntArm = (typeof resolveWeaponLaunchMount === 'function') ? resolveWeaponLaunchMount(P, 'arm', armKey, relArm, sideArm) : null;
  const isAirEmitter = !!(tgt && tgt.vel && (tgt.ewActive || (tgt.jamT || 0) > 0 || tgt.isAwacs || tgt.isAwacsPlayer));
  const m = {
    id: ++_id, type: armKey, name: S.name, spec: S, owner: P,
    hp: S.hp, hpMax: S.hp, radius: 4, hitRadius: isAirEmitter ? Math.max(38, S.hitRadius || 38) : S.hitRadius,
    weavePhase: rnd() * Math.PI * 2,
    pos: mntArm ? mntArm.pos : V.madd(V.madd(P.pos, P.f, 8), P.u, -1.0),
    vel: V.add(V.madd(P.vel, P.f, 45 + (typeof calcSupersonicLaunchBonus === 'function' ? calcSupersonicLaunchBonus(P.ac, V.len(P.vel), P.pos[1]).bonusVel : 0)), mntArm ? (mntArm.ejectVel || [0, 0, 0]) : [0, 0, 0]),
    mountType: mntArm ? mntArm.mountType : 'underwing', stationId: mntArm ? mntArm.stationId : null,
    target: tgt, lastKnownPos: tgt.pos.slice(), emitting: true, isAirTarget: isAirEmitter, radiating: false, passiveArm: true,
    t: 0, alive: true, trail: []
  };
  if (!W.kh31ps) W.kh31ps = [];
  W.kh31ps.push(m); P.st.kh31p--;
  if (P.variantAmmo && P.variantAmmo.arm && P.variantAmmo.arm[armKey] != null) {
    P.variantAmmo.arm[armKey] = Math.max(0, P.variantAmmo.arm[armKey] - 1);
  }
  W.stats.launched++; if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++;
  call(W, isAirEmitter ? `MAGNUM AIR-ARM (${S.name})` : `MAGNUM (${S.name} AWAY)`, isAirEmitter ? '#ff9a55' : '#ff5');
  msg(W, isAirEmitter
    ? `${S.name} 공대공 대레이더 발사! [${tgt.callsign || tgt.name || 'EMITTER'}] 재밍/레이더원 수동 역추적 (적 RWR 무경고)`
    : `${S.name} 발사! [${tgt.name || (tgt.kind ? tgt.kind.toUpperCase() : 'TGT')}] 대레이더 추적 개시`, 3.5);
}

function stepKh31pMissile(W, a, dt) {
  const S = a.spec || KH31P;
  a.t += dt;
  const prevPos = a.pos.slice();
  let spd = V.len(a.vel) || 1, dir = V.mul(a.vel, 1 / spd);
  const highAlt = S.highAlt || 6000;
  const altFrac = clamp(a.pos[1] / highAlt, 0, 1);
  const maxSpdAtAlt = (S.speedSea != null && S.speedHigh != null)
    ? (S.speedSea + (S.speedHigh - S.speedSea) * altFrac)
    : S.speed;
  if (spd < maxSpdAtAlt) spd = Math.min(maxSpdAtAlt, spd + S.accel * dt);
  else spd = Math.max(maxSpdAtAlt, spd - 85 * dt);

  const P = W.player;
  // 발신원이 살아있고 전파를 방사 중이거나 AGM-88G AARGM-ER(INS/GPS + 능동 밀리미터파 레이더 시커)이면 실시간 위치를 지속 갱신
  // ACE+ SAM EMCON 간헐 소등 시: Kh-31P는 마지막 좌표 기반 INS 기억 비행(±18~28m CEP 편차 발생), AARGM-ER은 MMW 종말 시커로 소등 포대 정밀 추적 유지!
  if (a.target && a.target.alive) {
    if (a.isAirTarget) {
      const airEmitting = (a.type === 'aargm') || !!(a.target.ewActive || (a.target.jamT || 0) > 0 || a.target.isAwacs || a.target.isAwacsPlayer);
      a.emitting = airEmitting;
      if (airEmitting) {
        const dAir = V.dist(a.pos, a.target.pos);
        const leadT = clamp(dAir / Math.max(250, spd), 0, 2.6);
        a.lastKnownPos = V.madd(a.target.pos, a.target.vel || [0, 0, 0], leadT * 0.72);
        if (dAir <= (a.hitRadius || 38)) {
          a.alive = false;
          if (typeof hurt === 'function') hurt(W, a.target, (S.dmg || 260) * 1.15, `AIR-ARM ${S.name}`);
          if (W.fx) W.fx.push({ type: 'exp', pos: a.target.pos.slice(), t: 0, dur: 0.9, r: 42 });
          if (typeof call === 'function') call(W, `💥 AIR-ARM HIT [${a.target.callsign || a.target.code || 'EMITTER'}]!`, '#ff9a55');
          return;
        }
      }
    } else {
      const emconDark = (a.target.emconOffT || 0) > 0;
      a.emitting = (a.type === 'aargm') || (!emconDark && (isEmitterLockingPlayer(W, a.target, P) || a.target.state === 'SEARCH' || a.target.state === 'LOCK'));
      if (a.emitting) {
        a.lastKnownPos = a.target.pos.slice();
        a._emconScattered = false;
      } else if (emconDark && a.type !== 'aargm' && !a._emconScattered) {
        a._emconScattered = true;
        const cep = 18 + rnd() * 10;
        const th = rnd() * Math.PI * 2;
        a.lastKnownPos = [a.lastKnownPos[0] + Math.cos(th) * cep, a.lastKnownPos[1], a.lastKnownPos[2] + Math.sin(th) * cep];
      }
    }
  } else {
    a.emitting = false;
  }

  const aimBase = (a.target && a.target.alive && a.emitting && !a.isAirTarget) ? a.target.pos : a.lastKnownPos;
  const dTgt = V.dist(aimBase, a.pos);

  // 표적 주변 및 비행 경로상에 산악/지형 장애물이 있는지 검사 (해수면=0 위주로 평탄할 때만 종말 회피기동 수행)
  let nearTerrain = terrainH(aimBase[0], aimBase[2]) > 5 || terrainH(a.pos[0], a.pos[2]) > 5;
  if (!nearTerrain && dTgt < S.weaveRange) {
    for (const f of [0.25, 0.5, 0.75]) {
      const mx = a.pos[0] + (aimBase[0] - a.pos[0]) * f, mz = a.pos[2] + (aimBase[2] - a.pos[2]) * f;
      if (terrainH(mx, mz) > 5) { nearTerrain = true; break; }
    }
  }

  // 중거리 구간 및 산악 지형에서는 지형 충돌 방지를 위해 고도 여유를 확보하며 직선/상부 타격 유도
  let aimPt = [aimBase[0], aimBase[1] + 2, aimBase[2]];
  const groundY = Math.max(terrainH(a.pos[0], a.pos[2]), 0);
  if (dTgt > 4500) {
    aimPt[1] = Math.max(aimPt[1], groundY + 140);
  } else if (nearTerrain && dTgt > 450) {
    // 산악 지형(미션 2 등)에 위치한 지상 SAM 타격 시 능선에 박지 않도록 전방 지형보다 높은 고도를 유지하며 내려꽂음
    const lookX = a.pos[0] + dir[0] * Math.min(dTgt * 0.5, 900), lookZ = a.pos[2] + dir[2] * Math.min(dTgt * 0.5, 900);
    const clearH = Math.max(groundY, terrainH(lookX, lookZ)) + 65;
    if (a.pos[1] < clearH) aimPt[1] = Math.max(aimPt[1], clearH + 40);
  }

  let wantDir = V.norm(V.sub(aimPt, a.pos));
  // 종말 회피 기동(Weave)은 주변에 지형 장애물이 없는 개활지/해상(함선 타격 등)에서만 수행
  if (!nearTerrain && dTgt < S.weaveRange && dTgt > 350) {
    const env = clamp((dTgt - 350) / 1400, 0, 1);
    const wAng = Math.sin(a.t * S.weaveFreq + (a.weavePhase || 0)) * S.weaveDeg * D2R * env;
    const vAng = Math.cos(a.t * S.weaveFreq * 0.8 + (a.weavePhase || 0)) * (S.weaveDeg * 0.35) * D2R * env;
    wantDir = rotV(wantDir, [0, 1, 0], wAng);
    const rt = V.norm(V.cross([0, 1, 0], wantDir));
    wantDir = V.norm(rotV(wantDir, rt, vAng));
  }

  const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
  const maxTurn = ((dTgt < S.weaveRange) ? S.turn * 1.5 : S.turn) * D2R * dt;
  dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);

  a.vel = V.mul(dir, spd);
  a.pos = V.madd(a.pos, a.vel, dt);

  if (((a.t * 20) | 0) !== (((a.t - dt) * 20) | 0)) {
    a.trail.push(a.pos.slice());
    if (a.trail.length > 45) a.trail.shift();
  }

  const armKey = a.type === 'aargm' ? 'aargm' : 'kh31p';
  // 좌표 지정 발사 시 목표 좌표 도달 판정
  if (a.target && a.target.isCoord && V.dist(a.pos, a.lastKnownPos) <= S.radius) {
    a.alive = false;
    W.fx.push({ type: 'boom', pos: a.pos.slice(), t: 0, big: true });
    let hitC = 0;
    for (const o of W.ground) {
      if (o.alive && V.dist(o.pos, a.pos) <= S.radius * 2.2) {
        const mMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul(armKey, o) : 1.0;
        hurt(W, o, S.dmg * mMul, S.name); hitC++;
      }
    }
    if (hitC > 0 && W.stats && W.stats.hits) W.stats.hits.agm++;
    return;
  }
  // 지상/해상 표적 및 부상 잠수함 부위 명중 판정 (스윕 판정)
  const armHitPool = [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
  for (const g of armHitPool) {
    if (!g.alive) continue;
    const d0 = V.sub(g.pos, prevPos), sc = segClosest(d0, V.sub(g.vel || ZERO, a.vel), dt);
    if (sc.dist <= (g.radius || 15) + S.radius) {
      a.alive = false;
      if (W.stats && W.stats.hits) W.stats.hits.agm++;
      W.fx.push({ type: 'boom', pos: a.pos.slice(), t: 0, big: true });
      const mMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul(armKey, g) : 1.0;
      hurt(W, g, S.dmg * mMul, S.name);
      // 주변 밀집 대공포(AAG)에도 파편 스플래시 피해 부여
      for (const o of W.ground) {
        if (o !== g && o.alive && V.dist(o.pos, g.pos) <= S.radius * 2.2) {
          const oMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul(armKey, o) : 1.0;
          hurt(W, o, S.dmg * 0.5 * oMul, S.name);
        }
      }
      return;
    }
  }

  // 지면/해수면 충돌 또는 수명 종료
  if (a.pos[1] <= terrainH(a.pos[0], a.pos[2])) {
    a.alive = false;
    W.fx.push({ type: 'boom', pos: a.pos.slice(), t: 0, big: true });
    return;
  }
  if (a.t > S.life) { a.alive = false; msg(W, `${S.name} 연료 소진`, 2); }
}


// 플레이어 레일건 홀드 차징: 클릭 홀드로 충전(chargeT까지 피해 RAIL_PCHARGE.minFrac→100%), 떼면 발사 · 무장 변경 시 충전 취소(쿨다운 + 레일건 손상 누적)
// 대상: 차징 시간이 있는 단발/점사형 레일건 (X-02S 홀드 단계식 · CFA-44 즉발 탄창식 · 적 AI는 제외)
function isPChargeRail(RSPEC) {
  return !!(RSPEC && !RSPEC.noPCharge && !RSPEC.holdCharge && !(RSPEC.magSize > 0) && !(RSPEC.charges > 1) && (RSPEC.chargeT || 0) >= 0.35);
}
function railPChargeTime(rg, RSPEC) { return RSPEC.chargeT * (1 + ((rg && rg.dmgPct) || 0)); }
function cancelPlayerRailgunCharge(W, u, RSPEC) {
  const rg = u.rg;
  if (!rg || rg.state !== 'PCHARGE') return;
  const C = RAIL_PCHARGE;
  rg.state = 'IDLE'; rg.holdT = 0; rg.pSpec = null; rg.mtList = null;
  rg.cd = Math.max(rg.cd || 0, C.cancelCd);
  rg.dmgPct = Math.min(C.dmgCap, (rg.dmgPct || 0) + C.cancelDmg);
  if (u.kind === 'player') {
    call(W, 'RAILGUN CHARGE ABORTED', '#ffaa33');
    msg(W, `레일건 충전 취소 — ${C.cancelCd}초 냉각 · 코일 손상 ${Math.round(rg.dmgPct * 100)}% (최대 피해 -${Math.round(rg.dmgPct * 100)}% / 충전 시간 +${Math.round(rg.dmgPct * 100)}%)`, 3.0);
  }
}

function getRailgunSpec(u) {
  return (u && (u.railgunSpec || (u.ac && u.ac.railgunSpec))) || RAILGUN;
}

// 전용 다중 락온(ADMM/BML-U 방식): 기수 전방 lockConeDeg 이내 표적에 잔여 HP 기준으로 탄을 배분하고,
// 남는 탄은 포착 표적들에 순환 배분해 multiMax발 전탄을 채운다 (같은 표적 중복 락온 허용)
function calcRailSmartLocks(W, u, RSPEC) {
  if (!W || !u || !u.alive) return [];
  const maxN = RSPEC.multiMax || 6;
  const maxR = RSPEC.range || 24000;
  const maxAng = (RSPEC.lockConeDeg || 15) * D2R;
  const dmgPer = Math.max(1, RSPEC.directDmg || 100);
  const pool = [...(W.bombers || []), ...(W.escorts || []), ...(W.ground || []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
  const cands = [];
  for (const e of pool) {
    if (!e || !e.alive || e.friendly || e.side === 0) continue;
    const rel = V.sub(e.pos, u.pos), d = V.len(rel);
    if (d > maxR || d < 80) continue;
    const ang = V.angle(rel, u.f);
    if (ang > maxAng) continue;
    if (typeof isStealthBlocked === 'function' && isStealthBlocked(u, e)) continue;
    if (!hasLOS(u.pos, [e.pos[0], e.pos[1] + 5, e.pos[2]])) continue;
    cands.push({ e, d, score: ang * 14000 + d * 0.45 });
  }
  cands.sort((a, b) => a.score - b.score);
  let budget = maxN;
  const locks = [];
  for (const c of cands) {
    if (budget <= 0) break;
    const need = Math.min(budget, Math.max(1, Math.ceil(Math.max(1, c.e.hp || 1) / dmgPer)));
    locks.push({ e: c.e, count: need, d: c.d });
    budget -= need;
  }
  let idx = 0;
  while (budget > 0 && locks.length) { locks[idx % locks.length].count++; budget--; idx++; }
  return locks;
}

function flattenRailLocks(locks) {
  const out = [];
  for (const lk of (locks || [])) for (let k = 0; k < lk.count; k++) out.push(lk.e);
  return out;
}

// 지상 추적 레일건: GMTI 락온 > TGP 지정 > 기수 전방 25° 이내 최근접 지상 표적
function findRailGroundTarget(W, u, RSPEC) {
  if (!W || !u) return null;
  const range = (RSPEC && RSPEC.range) || 30000;
  const lock = u.gmtiLock && u.gmtiLock.alive ? u.gmtiLock : null;
  if (lock && V.dist(lock.pos, u.pos) <= range) return lock;
  const tgp = u.tgpTgt && u.tgpTgt.alive ? u.tgpTgt : null;
  if (tgp && V.dist(tgp.pos, u.pos) <= range) return tgp;
  let best = null, ba = 25 * D2R;
  for (const g of (W.ground || [])) {
    if (!g || !g.alive || !g.pos) continue;
    const rel = V.sub(g.pos, u.pos), d = V.len(rel);
    if (d > range || d < 400) continue;
    const a = V.angle(rel, u.f);
    if (a < ba) { ba = a; best = g; }
  }
  return best;
}

// 6표적 추적 레일건: STT 락온 표적 우선, 부족분은 TWS 트랙 근거리순으로 채운다
function getRailgunTargets(W, u, RSPEC) {
  if (RSPEC && RSPEC.lockMode === 'smart') return flattenRailLocks(calcRailSmartLocks(W, u, RSPEC));
  const out = [];
  if (!u || !u.radar || (u.ac && u.ac.noRadar)) return out;
  const R = u.radar, maxN = (RSPEC && RSPEC.multiMax) || 6, range = (RSPEC && RSPEC.range) || 42000;
  const seen = new Set();
  const push = (e) => {
    if (!e || !e.alive || seen.has(e) || out.length >= maxN) return;
    if (V.dist(e.pos, u.pos) > range) return;
    if (typeof isStealthBlocked === 'function' && isStealthBlocked(u, e)) return;
    seen.add(e); out.push(e);
  };
  const ids = (R.sttSet && R.sttSet.length) ? R.sttSet : (R.mode === 'STT' && R.tgt != null ? [R.tgt] : []);
  for (const id of ids) { const tr = R.tracks && R.tracks[id]; if (tr) push(tr.e); }
  const tws = [];
  if (R.tracks) {
    for (const id in R.tracks) {
      const tr = R.tracks[id];
      if (tr && tr.tws && tr.e && tr.e.alive && (tr.age == null || tr.age <= 2.5)) tws.push(tr.e);
    }
  }
  tws.sort((a, b) => V.dist(a.pos, u.pos) - V.dist(b.pos, u.pos));
  for (const e of tws) push(e);
  return out;
}

function getRailgunTarget(W, u, RSPEC) {
  if (!u) return null;
  if (RSPEC && RSPEC.groundTrack) return findRailGroundTarget(W, u, RSPEC);
  if (RSPEC && RSPEC.multi) return getRailgunTargets(W, u, RSPEC)[0] || null;
  return sttLockedTarget(u);
}

function ensureRailgunState(u, RSPEC) {
  const ch = (RSPEC && RSPEC.charges > 1) ? RSPEC.charges : 1;
  const magMax = (RSPEC && RSPEC.magSize > 0) ? RSPEC.magSize : 0;
  if (!u.rg) {
    u.rg = {
      state: 'IDLE', timer: 0, burstLeft: 0, burstT: 0, cd: 0,
      chargeCds: ch > 1 ? Array(ch).fill(0) : null,
      magAmmo: magMax, magMax, magReloading: false,
      dmgPct: 0, shotDmgMul: 1, cdMul: null, pSpec: null,
      holdT: 0, chargedShots: 0, totalBurst: 0, shotsFired: 0, finisherWait: false,
      barrelSide: -1,
      aimDir: (u.f || [0, 0, 1]).slice(),
    };
  } else {
    if (ch > 1 && (!Array.isArray(u.rg.chargeCds) || u.rg.chargeCds.length !== ch)) {
      u.rg.chargeCds = Array(ch).fill(0);
    } else if (ch <= 1 && u.rg.chargeCds) {
      u.rg.chargeCds = null;
    }
    if (magMax > 0 && (u.rg.magMax !== magMax || u.rg.magAmmo == null)) {
      u.rg.magMax = magMax;
      u.rg.magAmmo = magMax;
      u.rg.magReloading = false;
    }
    if (u.rg.barrelSide == null) u.rg.barrelSide = -1;
  }
  return u.rg;
}

function calcRailgunDamageAtDist(RSPEC, distM, isFinisher) {
  let dDmg = (isFinisher && RSPEC.finisherDmg != null) ? RSPEC.finisherDmg : RSPEC.directDmg;
  let gDmg = RSPEC.grazeDmg;
  if (RSPEC.falloffStart != null && RSPEC.falloffEnd != null && RSPEC.minDirectDmg != null) {
    const span = Math.max(1, RSPEC.falloffEnd - RSPEC.falloffStart);
    const f = clamp((distM - RSPEC.falloffStart) / span, 0, 1);
    dDmg = Math.round(dDmg + (RSPEC.minDirectDmg - dDmg) * f);
    const minG = RSPEC.minGrazeDmg != null ? RSPEC.minGrazeDmg : Math.round(gDmg * (RSPEC.minDirectDmg / Math.max(1, RSPEC.directDmg)));
    gDmg = Math.round(gDmg + (minG - gDmg) * f);
  }
  return { directDmg: dDmg, grazeDmg: gDmg };
}

function railTypeMul(W, RSPEC, A) {
  if (!RSPEC || (RSPEC.groundDmgMul == null && RSPEC.airDmgMul == null)) return 1;
  const isGnd = !!(W && W.ground && W.ground.includes(A));
  const m = isGnd ? RSPEC.groundDmgMul : RSPEC.airDmgMul;
  return m != null ? m : 1;
}

function calcRailgunAimDir(shooter, tgt, specOverride) {
  if (!tgt || !tgt.alive) return shooter.f.slice();
  const RSPEC = specOverride || getRailgunSpec(shooter);
  const rel = V.sub(tgt.pos, shooter.pos), d = V.len(rel);
  const tof = d / RSPEC.muzzle;
  // exactLead: 피격 판정(fireRailgunShot)과 동일하게 표적 절대속도 기준으로 리드 — 추적형 레일건(XFA-27 Rail)이 횡방향 오차 없이 명중
  let leadPt = V.madd(tgt.pos, RSPEC.exactLead ? (tgt.vel || ZERO) : V.sub(tgt.vel || ZERO, shooter.vel || ZERO), tof);

  // [에이스 AI 전용] 플레이어 예측 위치에서 미세하게 틀어진 오프셋 조준
  if (shooter.kind !== 'player') {
    const seed = (shooter.rg && shooter.rg.biasSeed != null) ? shooter.rg.biasSeed : (shooter.id || 1);
    const tOsc = (shooter.t || 0) * 1.15 + seed;
    const errMag = 18 + d * 0.0016;
    const perpR = shooter.r || [1, 0, 0];
    const perpU = shooter.u || [0, 1, 0];
    leadPt = V.add(
      leadPt,
      V.add(V.mul(perpR, Math.cos(tOsc) * errMag), V.mul(perpU, Math.sin(tOsc * 0.85) * errMag * 0.85))
    );
  }

  return V.norm(V.sub(leadPt, shooter.pos));
}

function startPlayerRailgun(W) {
  const P = W.player;
  if (!P || !P.alive || !(P.hasRailgun || (P.ac && P.ac.hasRailgun))) return;
  const RSPEC = getRailgunSpec(P);
  const rg = ensureRailgunState(P, RSPEC);
  if (RSPEC.magSize > 0 && rg.magDepleted) {
    msg(W, `${RSPEC.name}: 전 탄창 소진 — 기지 재보급 필요`, 1.5);
    return;
  }
  if (RSPEC.magSize > 0 && rg.magReloading) {
    if (!RSPEC.autoFire) msg(W, `${RSPEC.name} 탄창 교체 중 (${rg.cd.toFixed(1)}s 남음)`, 1.5);
    return;
  }
  const hasReadyCharge = Array.isArray(rg.chargeCds) ? rg.chargeCds.some((c) => c <= 0) : (rg.cd <= 0);
  if (!hasReadyCharge) {
    const rem = Array.isArray(rg.chargeCds) ? Math.min(...rg.chargeCds) : rg.cd;
    msg(W, `${RSPEC.name} 냉각·재장전 중 (${rem.toFixed(1)}s 남음)`, 1.5);
    return;
  }
  if (rg.state !== 'IDLE') {
    if (rg.state !== 'HOLD_CHARGE' && !RSPEC.autoFire) msg(W, `${RSPEC.name} 조준·차징 진행 중입니다`, 1.2);
    return;
  }
  // 헬리오스 EML: 쌍열 탄 2발이 한 점에서 만나 광역 폭발 (락온 없이 고정 거리 / 락온 시 표적 거리)
  if (RSPEC.helios) {
    triggerStealthBayOpen(P, W);
    fireHeliosEml(W, P, RSPEC);
    rg.cd = RSPEC.cooldown;
    return;
  }
  let t;
  if (RSPEC.multi) {
    const list = getRailgunTargets(W, P, RSPEC);
    if (!list.length) {
      msg(W, RSPEC.lockMode === 'smart'
        ? `${RSPEC.name}: 전방 ±${RSPEC.lockConeDeg || 15}° · ${((RSPEC.range || 24000) / 1000).toFixed(0)}km 이내 락온 표적 없음`
        : `${RSPEC.name}: STT/TWS 락온 표적 필요 (최대 ${RSPEC.multiMax || 6}표적 동시 추적)`, 2.0);
      return;
    }
    rg.mtList = list;
    rg.mtIdx = 0;
    t = list[0];
    call(W, `${RSPEC.name.toUpperCase()} — ${list.length} TARGET LOCK`, '#5cf');
  } else {
    t = getRailgunTarget(W, P, RSPEC);
    if (RSPEC.groundTrack && !t) {
      msg(W, `${RSPEC.name}: 지상 표적 없음 (R키 GMTI 락온 / TGP 지정 / 전방 지상 표적 필요)`, 2.2);
      return;
    }
  }
  if (t && V.dist(t.pos, P.pos) > RSPEC.range) {
    msg(W, `${RSPEC.name}: 사거리 초과 (${(RSPEC.range / 1000).toFixed(0)}km 이내 표적 필요)`, 2);
    return;
  }
  // 홀드 차징형 레일건: 클릭을 유지하는 동안 충전되고 떼면 발사 (탭 = 즉발 최소 피해)
  if (isPChargeRail(RSPEC)) {
    rg.state = 'PCHARGE';
    rg.holdT = 0;
    rg.pSpec = RSPEC;
    rg.fullNotified = false;
    rg.aimDir = t ? calcRailgunAimDir(P, t) : P.f.slice();
    const tChg = railPChargeTime(rg, RSPEC);
    call(W, `${RSPEC.name.toUpperCase()} HOLD TO CHARGE (${tChg.toFixed(2)}s)`, '#ff9a3a');
    return;
  }
  // X-02S Arclight EML: 길게 누르고 있으면 1 -> 2 -> 3 -> +1 순차 장전, 떼면 발사 (3발 고속점사 + 마지막 1발 시간차)
  if (RSPEC.holdCharge) {
    rg.state = 'HOLD_CHARGE';
    rg.holdT = 0;
    rg.chargedShots = 1;
    rg.totalBurst = 0;
    rg.shotsFired = 0;
    rg.finisherWait = false;
    rg.aimDir = t ? calcRailgunAimDir(P, t) : P.f.slice();
    call(W, `${RSPEC.name.toUpperCase()} HOLD CHARGE [1/3]`, '#5cf');
    return;
  }
  rg.state = 'CHARGE';
  rg.timer = RSPEC.chargeT;
  rg.aimDir = t ? calcRailgunAimDir(P, t) : P.f.slice();
  const barrelTag = RSPEC.twinBarrels ? (rg.barrelSide < 0 ? ' [L]' : ' [R]') : '';
  const magTag = RSPEC.magSize > 0 ? ` [${rg.magAmmo}/${RSPEC.magSize}]` : '';
  if (RSPEC.chargeT >= 0.35) {
    call(W, `${RSPEC.name.toUpperCase()}${barrelTag}${magTag} CHARGING (${RSPEC.chargeT.toFixed(2)}s)`, '#ff4a4a');
    msg(W, `${RSPEC.name}${barrelTag} 차징 개시 — ${RSPEC.chargeT.toFixed(2)}초 후 ${RSPEC.burstCnt > 1 ? RSPEC.burstCnt + '점사' : '발사'}!`, 2.0);
  }
}

function triggerCamShake(W, mag, dur) {
  if (!W || !(mag > 0)) return;
  const d = dur || 0.3;
  W.camShake = Math.max(W.camShake || 0, mag);
  W.camShakeDur = Math.max(W.camShakeDur || 0, d);
  W.camShakeT = Math.max(W.camShakeT || 0, d);
  W.camShakeSeed = ((W.camShakeSeed || 0) + 1.37) % 100;
}

function stepCamShake(W, dt) {
  if (!W || !(W.camShakeT > 0)) return;
  W.camShakeT = Math.max(0, W.camShakeT - dt);
  if (W.camShakeT <= 0) {
    W.camShake = 0;
    W.camShakeDur = 0;
  }
}

function triggerRailgunShake(W, originPos, scale, isPlayerShooter, fixedMag, fixedDur) {
  if (!W) return;
  if (fixedMag != null) {
    triggerCamShake(W, fixedMag, fixedDur || 0.65);
    return;
  }
  if (isPlayerShooter) {
    triggerCamShake(W, 0.36 + scale * 0.22, 0.24 + scale * 0.06);
    return;
  }
  const refPos = (W.cutscene && W.cutscene.cam) ? W.cutscene.cam.pos : (W.player ? W.player.pos : null);
  if (!refPos || !originPos) return;
  const d = V.dist(originPos, refPos);
  const maxDist = 2600 + scale * 2200;
  if (d > maxDist) return;
  const atten = 1 / (1 + d / (650 + scale * 320));
  const mag = Math.min(2.2, (0.55 + scale * 0.42) * atten);
  if (mag >= 0.08) triggerCamShake(W, mag, 0.32 + Math.min(0.45, scale * 0.09));
}

function emitRailgunFx(W, opts) {
  const p0 = opts.p0.slice();
  const p1 = opts.p1.slice();
  const delta = V.sub(p1, p0);
  const len = V.len(delta);
  const dir = len > 1e-4 ? V.mul(delta, 1 / len) : [0, 0, 1];
  const refUp = Math.abs(dir[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const perpU = V.norm(V.cross(refUp, dir));
  const perpV = V.cross(dir, perpU);
  const scale = opts.scale || 1.0;
  const dur = opts.dur || (1.6 + Math.min(1.2, scale * 0.22));
  const fxObj = {
    type: 'railBeam',
    pos: p0.slice(),
    p0,
    p1,
    dir,
    perpU,
    perpV,
    len,
    t: 0,
    dur,
    scale,
    palette: opts.palette || 'eml_cyan',
    cordiumTrail: !!opts.cordiumTrail,
    trailRadius: opts.trailRadius || 0,
    impactPts: Array.isArray(opts.impactPts) ? opts.impactPts.slice() : [],
    owner: opts.owner || null,
    seed: (Math.random() * 1000) | 0,
  };
  W.fx.push(fxObj);
  return fxObj;
}

function fireRailgunShot(W, shooter, aimDir, opts) {
  if (shooter && shooter.side === 1 && isTestCeasefire(W)) return;
  const RSPEC = (opts && opts.spec) || getRailgunSpec(shooter);
  const isFinisher = !!(opts && opts.isFinisher);
  const sideOv = (opts && opts.barrelSide != null) ? opts.barrelSide : null;
  const acId = (shooter && ((shooter.ac && (shooter.ac.key || shooter.ac.id)) || shooter.ace)) || '';
  const rgAc = (shooter && shooter.ac) || (acId && typeof AIRCRAFT !== 'undefined' ? AIRCRAFT[acId] : null);
  const rgProf = (typeof getWeaponMountProfile === 'function' && rgAc) ? getWeaponMountProfile(rgAc) : null;
  const rVec = shooter.r || [1, 0, 0], uVec = shooter.u || [0, 1, 0], fVec = shooter.f || [0, 0, 1];
  let p0;
  if (opts && Array.isArray(opts.localPos)) {
    // 무장별 고정 발사구 (XFA-27 Rail 측면창 표준 EML · 복부 EML 등)
    const b = opts.localPos;
    p0 = [
      shooter.pos[0] + rVec[0] * b[0] + uVec[0] * b[1] + fVec[0] * b[2],
      shooter.pos[1] + rVec[1] * b[0] + uVec[1] * b[1] + fVec[1] * b[2],
      shooter.pos[2] + rVec[2] * b[0] + uVec[2] * b[1] + fVec[2] * b[2],
    ];
  } else if (rgProf && rgProf.railgunBarrels && rgProf.railgunBarrels.length >= 2) {
    const side = sideOv != null ? sideOv : ((shooter.rg && shooter.rg.barrelSide) ? shooter.rg.barrelSide : -1);
    const b = side < 0 ? rgProf.railgunBarrels[0] : rgProf.railgunBarrels[1];
    p0 = [
      shooter.pos[0] + rVec[0] * b[0] + uVec[0] * b[1] + fVec[0] * b[2],
      shooter.pos[1] + rVec[1] * b[0] + uVec[1] * b[1] + fVec[1] * b[2],
      shooter.pos[2] + rVec[2] * b[0] + uVec[2] * b[1] + fVec[2] * b[2],
    ];
  } else if (rgProf && rgProf.railgunPos) {
    const b = rgProf.railgunPos;
    p0 = [
      shooter.pos[0] + rVec[0] * b[0] + uVec[0] * b[1] + fVec[0] * b[2],
      shooter.pos[1] + rVec[1] * b[0] + uVec[1] * b[1] + fVec[1] * b[2],
      shooter.pos[2] + rVec[2] * b[0] + uVec[2] * b[1] + fVec[2] * b[2],
    ];
  } else {
    p0 = V.madd(shooter.pos, fVec, 10);
    if (RSPEC.twinBarrels && RSPEC.barrelOffset) {
      const side = sideOv != null ? sideOv : ((shooter.rg && shooter.rg.barrelSide) ? shooter.rg.barrelSide : -1);
      p0 = V.madd(p0, rVec, side * RSPEC.barrelOffset);
    }
  }
  const p1 = V.madd(p0, aimDir, RSPEC.range);
  const isCordium = acId === 'pwmk1' || (RSPEC.name && RSPEC.name.includes('코디움')) || (RSPEC.trailDur > 0);
  let rgScale = isFinisher ? 1.38 : 1.0, rgPalette = 'eml_cyan', rgDur = isFinisher ? 2.1 : 1.7;
  if (isCordium) {
    rgScale = 1.45; rgPalette = 'cordium_orange'; rgDur = RSPEC.trailDur || 8.0;
  } else if (acId === 'cfa44' || RSPEC.twinBarrels) {
    rgScale = 1.08; rgPalette = 'cfa_gold'; rgDur = 1.25;
  }
  if (RSPEC.palette) rgPalette = RSPEC.palette;
  if (opts && opts.fxScale) rgScale *= opts.fxScale;
  if (opts && opts.fxDur) rgDur = opts.fxDur;
  const isSubShot = !!(opts && opts.subShot);   // 산탄 EML 2번째 이후 산탄: 진동·통계·네트워크 중복 방지
  const fxObj = emitRailgunFx(W, {
    p0, p1, scale: rgScale, palette: rgPalette, dur: rgDur, owner: shooter,
    cordiumTrail: isCordium && (RSPEC.trailDur > 0),
    trailRadius: RSPEC.trailRadius || 0,
  });
  if (!isSubShot) triggerRailgunShake(W, p0, rgScale, shooter.kind === 'player');
  if (!isSubShot && shooter.kind === 'player' && W.stats && W.stats.shotsFired) W.stats.shotsFired.aam++;
  if (!isSubShot && W && W.isMultiplayer && shooter.kind === 'player' && !(opts && opts.fromRemote) && typeof window !== 'undefined' && window.MP_NET && window.MP_NET.isActive()) {
    window.MP_NET.sendWeaponFire({
      kind: 'railgun',
      wpnKey: acId,
      origin: p0.slice(),
      dir: aimDir.slice(),
      p1: p1.slice(),
      isFinisher,
      cordiumTrail: isCordium && (RSPEC.trailDur > 0),
    });
  }

  const pool = shooter.side === 0
    ? [...W.bombers, ...W.escorts, ...W.ground, ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])]
    : [W.player];
  const directHitSet = new Set();
  const aoeCenters = [];
  let maxImpactProj = 0;

  for (const A of pool) {
    if (!A || !A.alive) continue;
    const distToA = V.dist(A.pos, p0);
    const tof = distToA / RSPEC.muzzle;
    const futurePos = V.madd(A.pos, A.vel || ZERO, tof);

    const toFuture = V.sub(futurePos, p0);
    const projLen = V.dot(toFuture, aimDir);
    if (projLen < 0 || projLen > RSPEC.range) continue;
    const closestPt = V.madd(p0, aimDir, projLen);
    const dist = V.dist(futurePos, closestPt);
    let dmgPair = calcRailgunDamageAtDist(RSPEC, distToA, isFinisher);
    // 지상/공중 표적별 피해 보정 (지상 추적 레일건 등)
    const typeMul = railTypeMul(W, RSPEC, A) * ((opts && opts.dmgMul) || 1);
    if (typeMul !== 1) dmgPair = { directDmg: Math.round(dmgPair.directDmg * typeMul), grazeDmg: Math.round(dmgPair.grazeDmg * typeMul) };

    if (dist <= RSPEC.directR + (A.radius || 6)) {
      directHitSet.add(A);
      aoeCenters.push(A.pos.slice());
      if (projLen > maxImpactProj) maxImpactProj = projLen;
      if (A.isAasPart && A.hitDirRule && !checkAasWeaponDir(W, A, p0, aimDir).ok) {
        hurt(W, A, dmgPair.directDmg, `${RSPEC.name} (직격)`, shooter.kind === 'player' ? { by: 'player', type: 'gun' } : null, p0, aimDir);
        continue;
      }
      if (shooter.kind === 'player') {
        recordPlayerDmg(A, 'gun', dmgPair.directDmg);
        if (W.stats && W.stats.hits) W.stats.hits.aam++;
        W.hitSeq++; W.hitInfo = { t: W.t, kill: A.hp <= dmgPair.directDmg };
      }
      fxObj.impactPts.push({ pos: A.pos.slice(), big: true, scale: rgScale });
      hurt(W, A, dmgPair.directDmg, `${RSPEC.name} (${isFinisher ? '+1 피니시 직격' : '직격'})`, shooter.kind === 'player' ? { by: 'player', type: 'gun' } : null, p0, aimDir);
      W.fx.push({ type: 'boom', pos: A.pos.slice(), t: 0, big: true });
      if (A.kind === 'player') call(W, `RAILGUN DIRECT HIT (-${dmgPair.directDmg})`, '#ff2222');
    } else if (dist <= RSPEC.grazeR + (A.radius || 6)) {
      if (A.isAasPart && A.hitDirRule && !checkAasWeaponDir(W, A, p0, aimDir).ok) continue;
      if (RSPEC.aoeRadius > 0) aoeCenters.push(closestPt.slice());
      if (projLen > maxImpactProj) maxImpactProj = projLen;
      if (shooter.kind === 'player') {
        recordPlayerDmg(A, 'gun', dmgPair.grazeDmg);
        if (W.stats && W.stats.hits) W.stats.hits.aam++;
        W.hitSeq++; W.hitInfo = { t: W.t, kill: A.hp <= dmgPair.grazeDmg };
      }
      fxObj.impactPts.push({ pos: closestPt.slice(), big: false, scale: rgScale * 0.72 });
      hurt(W, A, dmgPair.grazeDmg, `${RSPEC.name} (충격파 스침)`, shooter.kind === 'player' ? { by: 'player', type: 'gun' } : null, p0, aimDir);
      if (A.kind === 'player') {
        A.w[2] += rsym(2.5);
        call(W, `RAILGUN GRAZE (-${dmgPair.grazeDmg})`, '#ffaa33');
      }
    }
  }

  // PW-Mk.I 코디움 RG: 탄착점/지면 교차점 코디움 광역 폭발 + 8초 잔류 피해 궤적 생성
  if (RSPEC.aoeRadius > 0 && RSPEC.aoeDmg > 0) {
    if (aimDir[1] < -0.02) {
      const groundT = clamp((p0[1] - 0) / (-aimDir[1]), 0, RSPEC.trailMaxLen || RSPEC.range);
      const gPt = V.madd(p0, aimDir, groundT);
      if (typeof terrainH === 'function') gPt[1] = Math.max(0, terrainH(gPt[0], gPt[2]));
      aoeCenters.push(gPt);
      fxObj.impactPts.push({ pos: gPt, big: true, scale: rgScale * 1.15 });
      if (groundT > maxImpactProj) maxImpactProj = groundT;
    }
    const aoeHitSet = new Set();
    for (const cPt of aoeCenters) {
      W.fx.push({ type: 'boom', pos: cPt.slice(), t: 0, big: true });
      for (const A of pool) {
        if (!A || !A.alive || directHitSet.has(A) || aoeHitSet.has(A)) continue;
        const dA = V.dist(A.pos, cPt);
        const effR = RSPEC.aoeRadius + (A.radius || 6);
        if (dA <= effR) {
          aoeHitSet.add(A);
          const splashDmg = Math.max(18, Math.round(RSPEC.aoeDmg * railTypeMul(W, RSPEC, A) * ((opts && opts.dmgMul) || 1) * (1 - 0.45 * (dA / Math.max(1, effR)))));
          if (shooter.kind === 'player') {
            recordPlayerDmg(A, 'gun', splashDmg);
            W.hitSeq++; W.hitInfo = { t: W.t, kill: A.hp <= splashDmg };
          }
          hurt(W, A, splashDmg, `${RSPEC.name} (코디움 광역 폭발)`, shooter.kind === 'player' ? { by: 'player', type: 'gun' } : null, cPt, aimDir);
          if (A.kind === 'player') call(W, `CORDIUM BLAST (-${splashDmg})`, '#ff6622');
        }
      }
    }
  }

  if (RSPEC.trailDur > 0 && RSPEC.trailDps > 0 && RSPEC.trailRadius > 0) {
    if (!W.cordiumTrails) W.cordiumTrails = [];
    const trailLen = clamp(maxImpactProj > 400 ? Math.min(RSPEC.trailMaxLen || 18000, maxImpactProj + 600) : (RSPEC.trailMaxLen || 18000), 1500, RSPEC.range);
    W.cordiumTrails.push({
      p0: p0.slice(),
      dir: aimDir.slice(),
      len: trailLen,
      radius: RSPEC.trailRadius,
      dps: RSPEC.trailDps * ((opts && opts.dmgMul) || 1),
      t: 0,
      dur: RSPEC.trailDur,
      tickAcc: 0,
      side: shooter.side,
      owner: shooter,
      name: RSPEC.name,
    });
  }
}

function stepCordiumTrails(W, dt) {
  if (!W || !W.cordiumTrails || !W.cordiumTrails.length) return;
  const tickStep = 0.25;
  for (let i = W.cordiumTrails.length - 1; i >= 0; i--) {
    const tr = W.cordiumTrails[i];
    tr.t += dt;
    if (tr.t >= tr.dur) {
      W.cordiumTrails.splice(i, 1);
      continue;
    }
    tr.tickAcc += dt;
    if (tr.tickAcc < tickStep) continue;
    const ticks = Math.floor(tr.tickAcc / tickStep);
    tr.tickAcc -= ticks * tickStep;
    const tickDmg = tr.dps * tickStep * ticks;
    const pool = tr.side === 0
      ? [...W.bombers, ...W.escorts, ...W.ground, ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])]
      : [W.player];
    for (const A of pool) {
      if (!A || !A.alive) continue;
      const toA = V.sub(A.pos, tr.p0);
      const projLen = V.dot(toA, tr.dir);
      if (projLen < 0 || projLen > tr.len) continue;
      const closestPt = V.madd(tr.p0, tr.dir, projLen);
      const dist = V.dist(A.pos, closestPt);
      if (dist <= tr.radius + (A.radius || 6)) {
        if (tr.owner && tr.owner.kind === 'player') {
          recordPlayerDmg(A, 'gun', tickDmg);
          W.hitSeq++; W.hitInfo = { t: W.t, kill: A.hp <= tickDmg };
        }
        const trCred = (tr.owner && tr.owner.kind === 'player')
          ? { by: 'player', type: 'gun' }
          : { by: (tr.owner && tr.owner.isRemotePlayer) ? 'remote_player' : 'ai', fromRemoteMp: !!(tr.owner && tr.owner.isRemotePlayer), type: 'gun' };
        hurt(W, A, tickDmg, `${tr.name} (잔류 코디움 궤적)`, trCred, closestPt, tr.dir);
        if (W.fx) W.fx.push({ type: 'boom', pos: A.pos.slice(), t: 0, big: false });
        if (A.kind === 'player') call(W, `CORDIUM WAKE BURN (-${Math.round(tickDmg)})`, '#ff6622');
      }
    }
  }
}

function stepRailgun(W, u, dt, inp) {
  if (!u || !u.alive || (!u.hasRailgun && !(u.ac && u.ac.hasRailgun))) return;
  const RSPEC = getRailgunSpec(u);
  const rg = ensureRailgunState(u, RSPEC);
  if (Array.isArray(rg.chargeCds)) {
    for (let i = 0; i < rg.chargeCds.length; i++) {
      if (rg.chargeCds[i] > 0) rg.chargeCds[i] = Math.max(0, rg.chargeCds[i] - dt);
    }
    rg.cd = Math.min(...rg.chargeCds);
  } else if (rg.cd > 0) {
    rg.cd = Math.max(0, rg.cd - dt);
    if (RSPEC.magSize > 0 && rg.magReloading && rg.cd <= 0) {
      rg.magAmmo = RSPEC.magSize;
      rg.magMax = RSPEC.magSize;
      rg.magReloading = false;
      if (u.kind === 'player') {
        call(W, `${RSPEC.name.toUpperCase()} RELOADED (${rg.magAmmo}/${RSPEC.magSize})`, '#7dff8a');
        msg(W, `${RSPEC.name} 탄창 재장전 완료 (${rg.magAmmo}/${RSPEC.magSize})`, 2.2);
      }
    }
  }

  const tgt = u.kind === 'player' ? getRailgunTarget(W, u, RSPEC) : W.player;
  // 전용 다중 락온(6락 EML): 0번 선택 중 매 프레임 락온 배분 갱신 (HUD 표시용)
  u.railLocks = (u.kind === 'player' && u.wsel === 0 && RSPEC.lockMode === 'smart') ? calcRailSmartLocks(W, u, RSPEC) : null;
  // 연사형(산탄 EML): 좌클릭을 누르고 있는 동안 준비되는 즉시 계속 발사
  if (u.kind === 'player' && RSPEC.autoFire && u.wsel === 0 && inp && inp.gun && rg.state === 'IDLE' && rg.cd <= 0 && !rg.magReloading && !rg.magDepleted && W.player === u) {
    startPlayerRailgun(W);
  }

  if (u.kind === 'player' && !u.onGround && !RSPEC.multi && tgt && tgt.alive && V.dist(tgt.pos, u.pos) <= RSPEC.range) {
    const pcRail = isPChargeRail(RSPEC);
    const activeAim = pcRail
      ? (rg.state === 'PCHARGE' || rg.state === 'BURST')
      : ((u.wsel === 0 && rg.cd <= 0 && !rg.magReloading) || rg.state === 'CHARGE' || rg.state === 'HOLD_CHARGE' || rg.state === 'BURST');
    if (activeAim) {
      const leadDir = calcRailgunAimDir(u, tgt);
      const angErr = V.angle(u.f, leadDir);
      const maxCone = (RSPEC.assistConeDeg || 28) * D2R;
      if (angErr > 1e-4 && angErr <= maxCone) {
        const pullRate = (rg.state === 'CHARGE' || rg.state === 'PCHARGE' || rg.state === 'HOLD_CHARGE' || rg.state === 'BURST' ? (RSPEC.assistRate || 0.12) * 1.35 : (RSPEC.assistRate || 0.12)) * dt;
        const stepAng = Math.min(angErr, pullRate);
        const axis = V.norm(V.cross(u.f, leadDir));
        if (V.len(axis) > 1e-5) {
          u.f = V.norm(rotV(u.f, axis, stepAng));
          u.r = V.norm(rotV(u.r, axis, stepAng));
          u.u = V.cross(u.f, u.r);
          const spd = V.len(u.vel);
          if (spd > 20) u.vel = V.mul(V.norm(V.add(V.mul(V.norm(u.vel), 1 - Math.min(1, dt * 8)), V.mul(u.f, Math.min(1, dt * 8)))), spd);
        }
      }
    }
  }

  if (rg.state === 'PCHARGE') {
    const C = RAIL_PCHARGE;
    if (u.kind !== 'player' || u.wsel !== 0 || rg.pSpec !== RSPEC) {
      cancelPlayerRailgunCharge(W, u, RSPEC);   // 무장 변경(슬롯/모드 순환) = 충전 취소
    } else if (inp && inp.gun) {
      rg.holdT += dt;
      const tChg = railPChargeTime(rg, RSPEC);
      if (RSPEC.multi) {
        rg.mtList = getRailgunTargets(W, u, RSPEC);
        const t0 = rg.mtList[0];
        rg.aimDir = t0 ? calcRailgunAimDir(u, t0) : u.f.slice();
      } else {
        rg.aimDir = (tgt && tgt.alive && V.dist(tgt.pos, u.pos) <= RSPEC.range) ? calcRailgunAimDir(u, tgt) : u.f.slice();
      }
      if (!rg.fullNotified && rg.holdT >= tChg) {
        rg.fullNotified = true;
        call(W, `${RSPEC.name.toUpperCase()} FULL CHARGE — 버튼을 놓으면 발사`, '#7dff8a');
      }
    } else {
      // 버튼 해제: 충전 비율에 따라 피해 30%→100% (코일 손상분만큼 최대 피해 감소), 쿨다운도 비례
      const tChg = railPChargeTime(rg, RSPEC);
      const f = clamp(rg.holdT / Math.max(0.05, tChg), 0, 1);
      let list = null;
      if (RSPEC.multi) list = getRailgunTargets(W, u, RSPEC);
      if (RSPEC.multi && !list.length) {
        rg.state = 'IDLE'; rg.holdT = 0; rg.pSpec = null; rg.mtList = null;
        msg(W, `${RSPEC.name}: 락온 표적이 없어 발사를 취소했습니다`, 1.8);
      } else {
        if (list) rg.mtList = list;
        rg.shotDmgMul = (C.minFrac + (1 - C.minFrac) * f) * (1 - (rg.dmgPct || 0));
        rg.cdMul = C.minFrac + (1 - C.minFrac) * f;
        rg.state = 'BURST';
        const mtN = RSPEC.multi ? Math.max(1, list.length) : 0;
        rg.mtIdx = 0;
        rg.burstLeft = RSPEC.multi ? mtN : RSPEC.burstCnt;
        rg.totalBurst = rg.burstLeft;
        rg.shotsFired = 0;
        rg.finisherWait = false;
        rg.burstT = 0;
        rg.pSpec = null;
        if (u.kind === 'player') call(W, `${RSPEC.name.toUpperCase()} FIRE (CHARGE ${Math.round(f * 100)}% · DMG ${Math.round(rg.shotDmgMul * 100)}%)`, '#ff4a4a');
      }
    }
  } else if (rg.state === 'HOLD_CHARGE') {
    const holding = !!(inp && inp.gun && u.wsel === 0);
    rg.aimDir = (tgt && tgt.alive && V.dist(tgt.pos, u.pos) <= RSPEC.range) ? calcRailgunAimDir(u, tgt) : u.f.slice();
    if (holding) {
      const prevStage = rg.chargedShots || 1;
      rg.holdT = (rg.holdT || 0) + dt;
      const stages = RSPEC.stageTimes || [0.0, 0.50, 1.00, 1.75];
      let stg = 1;
      for (let i = 1; i < stages.length; i++) {
        if (rg.holdT >= stages[i]) stg = i + 1;
      }
      rg.chargedShots = stg;
      if (stg > prevStage && u.kind === 'player') {
        const lbl = stg === 4 ? '3+1 MAX OVERCHARGE!' : `${stg}/3`;
        call(W, `${RSPEC.name.toUpperCase()} [${lbl}]`, stg === 4 ? '#ff4a4a' : '#7dffea');
      }
    } else {
      const cnt = clamp(rg.chargedShots || 1, 1, RSPEC.burstCnt || 4);
      rg.state = 'BURST';
      rg.burstLeft = cnt;
      rg.totalBurst = cnt;
      rg.shotsFired = 0;
      rg.finisherWait = false;
      rg.burstT = 0;
    }
  } else if (rg.state === 'CHARGE') {
    rg.timer -= dt;
    if (u.kind === 'player' && RSPEC.multi) {
      const t0 = (rg.mtList || []).find((e) => e && e.alive);
      rg.aimDir = t0 ? calcRailgunAimDir(u, t0) : u.f.slice();
    } else if (u.kind === 'player') {
      rg.aimDir = (tgt && tgt.alive && V.dist(tgt.pos, u.pos) <= RSPEC.range) ? calcRailgunAimDir(u, tgt) : u.f.slice();
    } else if (tgt && tgt.alive) {
      if (rg.biasSeed == null) rg.biasSeed = rnd() * 6.28;
      const wantDir = calcRailgunAimDir(u, tgt);
      const maxTrackRate = (rg.timer < 0.55 ? 8 : 52) * D2R * dt;
      const ang = V.angle(rg.aimDir, wantDir);
      rg.aimDir = ang <= maxTrackRate ? wantDir : rotV(rg.aimDir, V.norm(V.cross(rg.aimDir, wantDir)), maxTrackRate);
    }
    if (rg.timer <= 0) {
      rg.state = 'BURST';
      const mtN = RSPEC.multi ? Math.max(1, (rg.mtList || []).length) : 0;
      rg.mtIdx = 0;
      rg.burstLeft = RSPEC.multi ? mtN : RSPEC.burstCnt;
      rg.totalBurst = RSPEC.multi ? mtN : RSPEC.burstCnt;
      rg.shotsFired = 0;
      rg.finisherWait = false;
      rg.burstT = 0;
      rg.biasSeed = null;
    }
  } else if (rg.state === 'BURST') {
    rg.burstT -= dt;
    if (rg.burstT <= 0 && rg.burstLeft > 0) {
     if (RSPEC.salvo && u.kind === 'player') {
      // 6락 EML: 락온된 전탄을 같은 순간에 동시 발사 (좌우 포신 교대)
      const lst = (rg.mtList && rg.mtList.length) ? rg.mtList : [null];
      lst.forEach((tg, k) => {
        const dir = (tg && tg.alive) ? calcRailgunAimDir(u, tg) : u.f.slice();
        fireRailgunShot(W, u, dir, { dmgMul: rg.shotDmgMul || 1, barrelSide: k % 2 ? 1 : -1, subShot: k > 0 });
      });
      rg.shotsFired = lst.length;
      rg.burstLeft = 0;
      rg.burstT = 0;
      if (u.kind === 'player') call(W, `${RSPEC.name.toUpperCase()} SALVO ×${lst.length}`, '#5cf');
     } else {
      if (RSPEC.multi && u.kind === 'player') {
        const mtTg = (rg.mtList || [])[rg.mtIdx || 0];
        rg.mtIdx = (rg.mtIdx || 0) + 1;
        if (mtTg) rg.aimDir = calcRailgunAimDir(u, mtTg);
      } else if (u.kind === 'player' && tgt && tgt.alive && V.dist(tgt.pos, u.pos) <= RSPEC.range) {
        rg.aimDir = calcRailgunAimDir(u, tgt);
      }
      const isFinisherShot = !!(RSPEC.holdCharge && rg.totalBurst >= 4 && rg.shotsFired === 3);
      if (RSPEC.pellets > 1) {
        // 산탄 EML: 한 번에 pellets발을 조준선 주위 ±spreadDeg 원뿔로 흩뿌림
        const sp = Math.tan((RSPEC.spreadDeg || 1.2) * D2R);
        const rV = u.r || [1, 0, 0], uV = u.u || [0, 1, 0];
        for (let k = 0; k < RSPEC.pellets; k++) {
          const dir = k === 0 ? rg.aimDir : V.norm(V.add(rg.aimDir, V.add(V.mul(rV, rsym(sp)), V.mul(uV, rsym(sp)))));
          fireRailgunShot(W, u, dir, { dmgMul: 1, barrelSide: k % 2 ? 1 : -1, subShot: k > 0, fxScale: 0.5, fxDur: 0.4 });
        }
      } else {
        fireRailgunShot(W, u, rg.aimDir, { isFinisher: isFinisherShot, dmgMul: u.kind === 'player' ? (rg.shotDmgMul || 1) : 1 });
      }
      rg.shotsFired = (rg.shotsFired || 0) + 1;
      rg.burstLeft--;
      if (RSPEC.holdCharge && rg.totalBurst >= 4 && rg.shotsFired === 3 && rg.burstLeft === 1) {
        rg.burstT = RSPEC.finisherGap || 0.72;
        rg.finisherWait = true;
        if (u.kind === 'player') call(W, `${RSPEC.name.toUpperCase()} +1 FINISHER LOCK...`, '#ff4a4a');
      } else {
        rg.burstT = RSPEC.burstGap;
        rg.finisherWait = false;
      }
     }
      if (rg.burstLeft <= 0) {
        rg.state = 'IDLE';
        rg.finisherWait = false;
        if (RSPEC.magSize > 0) {
          rg.magAmmo = Math.max(0, (rg.magAmmo != null ? rg.magAmmo : RSPEC.magSize) - 1);
          rg.barrelSide = -(rg.barrelSide || -1);
          if (rg.magAmmo <= 0 && RSPEC.magCount > 0 && u.st) {
            // 유한 탄창(산탄 EML): 예비 탄창이 남아 있으면 교체, 없으면 기지 재보급 전까지 사용 불가
            if ((u.st.rgMags || 0) > 0) {
              u.st.rgMags--;
              rg.magReloading = true;
              rg.cd = RSPEC.magReloadT || 2.5;
              if (u.kind === 'player') call(W, `${RSPEC.name.toUpperCase()} MAG CHANGE (${rg.cd.toFixed(1)}s · 예비 ${u.st.rgMags})`, '#ffaa33');
            } else {
              rg.magDepleted = true;
              rg.cd = 0;
              if (u.kind === 'player') {
                call(W, `${RSPEC.name.toUpperCase()} — ALL MAGAZINES EXPENDED`, '#ff5555');
                msg(W, `${RSPEC.name} 전 탄창(${RSPEC.magCount}개) 소진 — 기지 재보급 필요`, 2.5);
              }
            }
          } else if (rg.magAmmo <= 0) {
            rg.magReloading = true;
            rg.cd = RSPEC.magReloadT || 28.0;
            if (u.kind === 'player') {
              call(W, `${RSPEC.name.toUpperCase()} MAG EMPTY — RELOAD ${rg.cd.toFixed(0)}s`, '#ffaa33');
              msg(W, `${RSPEC.name} ${RSPEC.magSize}발 탄창 소진 — 전체 재장전(${rg.cd.toFixed(0)}초) 개시`, 2.5);
            }
          } else {
            rg.cd = RSPEC.shotCd || 1.0;
          }
        } else if (RSPEC.multi) {
          rg.cd = (RSPEC.cooldownBase != null ? RSPEC.cooldownBase : 10) + (RSPEC.cooldownPerShot != null ? RSPEC.cooldownPerShot : 3) * Math.max(1, rg.totalBurst || 1);
          rg.mtList = null;
        } else if (RSPEC.holdCharge && Array.isArray(RSPEC.cooldownsByShots)) {
          const idx = clamp((rg.totalBurst || 1) - 1, 0, RSPEC.cooldownsByShots.length - 1);
          rg.cd = RSPEC.cooldownsByShots[idx];
        } else if (Array.isArray(rg.chargeCds)) {
          const slotIdx = rg.chargeCds.findIndex((c) => c <= 0);
          rg.chargeCds[slotIdx >= 0 ? slotIdx : 0] = RSPEC.cooldown;
          rg.cd = Math.min(...rg.chargeCds);
          rg.barrelSide = -(rg.barrelSide || -1);
        } else {
          rg.cd = RSPEC.cooldown;
        }
        if (rg.cdMul != null) { rg.cd *= rg.cdMul; rg.cdMul = null; }
        rg.shotDmgMul = 1;
      }
    }
  }

  if (RSPEC && (RSPEC.jamConeR > 0 || RSPEC.jamVisualGlitch)) {
    const isPreFireJam = rg.state === 'HOLD_CHARGE' || rg.state === 'CHARGE' || (rg.state === 'BURST' && rg.finisherWait);
    if (isPreFireJam) {
      applyArclightLineJamming(W, u, RSPEC, rg, dt);
    }
  }
}

// ============================================================================
// XFA-27 Rail 전용 무장: 헬리오스 EML(쌍탄 교차 폭발) · 측면창 표준 EML(1번) · 복부 EML(0번 길게)
// ============================================================================
function railEnemyPool(W) {
  return [...(W.bombers || []), ...(W.escorts || []), ...(W.ground || []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
}

// 재보급 시 레일건 탄창 상태 복구 (유한 탄창 소진 플래그 포함)
function refillRailgunMagazine(P) {
  if (!P || !P.rg) return;
  const RSPEC = getRailgunSpec(P);
  P.rg.state = 'IDLE';
  P.rg.cd = 0;
  if (RSPEC && RSPEC.magSize > 0) {
    P.rg.magAmmo = RSPEC.magSize;
    P.rg.magMax = RSPEC.magSize;
  }
  P.rg.magReloading = false;
  P.rg.magDepleted = false;
}

// 헬리오스 EML: 좌우 포신에서 쏜 두 탄이 교차점(락온 표적 거리 · 최대 meetMaxM / 락온 없음 meetFreeM)에서 만나면 광역 폭발.
// 비행 중 어느 한 탄이 표적·지형에 먼저 맞으면 그 탄은 직격 피해만 주고 소멸하며, 두 탄이 만나지 못하므로 폭발은 일어나지 않는다.
function fireHeliosEml(W, P, RSPEC) {
  const nose = V.madd(P.pos, P.f, 8);
  const tgt = sttLockedTarget(P);
  let meetPt, locked = false;
  if (tgt && tgt.alive && V.dist(tgt.pos, P.pos) <= RSPEC.meetMaxM) {
    const d = V.dist(tgt.pos, nose);
    meetPt = V.madd(tgt.pos, tgt.vel || ZERO, d / RSPEC.shellSpeed);
    locked = true;
  } else {
    meetPt = V.madd(nose, P.f, RSPEC.meetFreeM);
  }
  const shells = [-1, 1].map((side) => {
    const p0 = V.madd(nose, P.r, side * (RSPEC.barrelHalf || 2.2));
    const toMeet = V.sub(meetPt, p0);
    const len = V.len(toMeet);
    return { pos: p0, vel: V.mul(V.norm(toMeet), RSPEC.shellSpeed), alive: true, trail: [p0.slice()], tMeet: len / RSPEC.shellSpeed };
  });
  if (!W.heliosShells) W.heliosShells = [];
  W.heliosShells.push({ shells, meetPt, t: 0, tMeet: Math.max(shells[0].tMeet, shells[1].tMeet), spec: RSPEC, owner: P, done: false });
  triggerRailgunShake(W, nose, 1.3, true);
  if (W.stats && W.stats.shotsFired) W.stats.shotsFired.aam++;
  call(W, `${RSPEC.name.toUpperCase()} AWAY — ${locked ? 'LOCK' : 'FREE'} ${(V.dist(meetPt, P.pos) / 1000).toFixed(1)}km`, '#ffb43a');
}

function stepHeliosShells(W, dt) {
  if (!W || !W.heliosShells || !W.heliosShells.length) return;
  const pool = railEnemyPool(W);
  for (let i = W.heliosShells.length - 1; i >= 0; i--) {
    const hs = W.heliosShells[i];
    const S = hs.spec;
    hs.t += dt;
    for (const s of hs.shells) {
      if (!s.alive) continue;
      const prev = s.pos.slice();
      const remain = Math.max(0, s.tMeet - (hs.t - dt));
      const stepT = Math.min(dt, remain);
      s.pos = V.madd(s.pos, s.vel, stepT);
      if (((hs.t * 20) | 0) !== (((hs.t - dt) * 20) | 0)) { s.trail.push(s.pos.slice()); if (s.trail.length > 30) s.trail.shift(); }
      // 비행 경로상 끼어든 표적 → 그 탄만 직격 후 소멸 (폭발 불성립)
      for (const A of pool) {
        if (!A || !A.alive || !A.pos) continue;
        const sc = segClosest(V.sub(A.pos, prev), V.sub(A.vel || ZERO, s.vel), stepT);
        if (sc.dist <= (A.radius || 6) + 3) {
          s.alive = false;
          recordPlayerDmg(A, 'gun', S.shellDirectDmg);
          W.hitSeq++; W.hitInfo = { t: W.t, kill: A.hp <= S.shellDirectDmg };
          hurt(W, A, S.shellDirectDmg, `${S.name} (탄체 직격)`, { by: 'player', type: 'gun' }, prev, V.norm(s.vel));
          W.fx.push({ type: 'boom', pos: s.pos.slice(), t: 0, big: false });
          break;
        }
      }
      if (s.alive && typeof terrainH === 'function' && s.pos[1] <= terrainH(s.pos[0], s.pos[2])) {
        s.alive = false;
        W.fx.push({ type: 'boom', pos: s.pos.slice(), t: 0, big: false });
      }
    }
    if (hs.t >= hs.tMeet && !hs.done) {
      hs.done = true;
      if (hs.shells.every((s) => s.alive)) {
        // 교차 성립: Mk84급 피해를 FAB-5000보다 넓은 반경에 (거리 감쇄 = Mk84와 동일 공식)
        const c = hs.meetPt;
        for (const A of pool) {
          if (!A || !A.alive || !A.pos) continue;
          const d = V.dist(A.pos, c);
          const R = S.blastR + (A.radius || 6);
          if (d > R) continue;
          const dmg = Math.round(S.blastDmg * (1 - 0.7 * (d / R)));
          recordPlayerDmg(A, 'gun', dmg);
          W.hitSeq++; W.hitInfo = { t: W.t, kill: A.hp <= dmg };
          hurt(W, A, dmg, `${S.name} (교차 폭발)`, { by: 'player', type: 'gun' }, c, [0, -1, 0]);
        }
        W.fx.push({ type: 'boom', pos: c.slice(), t: 0, big: true });
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          W.fx.push({ type: 'boom', pos: [c[0] + Math.cos(a) * S.blastR * 0.55, c[1] + rsym(S.blastR * 0.25), c[2] + Math.sin(a) * S.blastR * 0.55], t: 0, big: true });
        }
        hs.exploded = true;
        call(W, `${S.name.toUpperCase()} DETONATION`, '#ffb43a');
      } else {
        call(W, `${S.name.toUpperCase()} — 교차 실패 (탄 차단)`, '#ffaa33');
      }
      for (const s of hs.shells) s.alive = false;
    }
    if (hs.done) W.heliosShells.splice(i, 1);
  }
}

// 1번 슬롯 표준 EML (측면창 2문, 좌우 교대 즉발)
function fireStdEml(W) {
  const P = W.player;
  const S = P && P.ac && P.ac.stdEml;
  if (!S || !P.alive) return;
  if ((P.st.stdEml || 0) <= 0) { msg(W, `${S.name} 소진`, 1.5); return; }
  if ((P.stdEmlCd || 0) > 0) return;
  const tgt = sttLockedTarget(P);
  const dir = (tgt && tgt.alive && V.dist(tgt.pos, P.pos) <= S.range) ? calcRailgunAimDir(P, tgt, S) : P.f.slice();
  P.stdEmlSide = -(P.stdEmlSide || 1);
  fireRailgunShot(W, P, dir, { spec: S, localPos: [P.stdEmlSide * (S.barrelX || 1.3), -0.42, 1.6], fxScale: 0.8, fxDur: 1.0 });
  P.st.stdEml--;
  P.stdEmlCd = S.shotCd;
}

// 복부 EML 발사 가능 자세: 폭탄 투하가 가능한 자세 (배면·급경사 불가)
function isBellyAttitudeOk(P, B) {
  if (!P || P.onGround) return false;
  const bankDeg = Math.atan2(Math.abs(P.r[1]), P.u[1]) * R2D;   // 0 수평 · 90 수직 · 180 배면
  const pitchDeg = Math.asin(clamp(P.f[1], -1, 1)) * R2D;
  return bankDeg <= B.bankMaxDeg && pitchDeg >= B.pitchMinDeg && pitchDeg <= B.pitchMaxDeg;
}

function startBellyEml(W) {
  const P = W.player;
  const B = P && P.ac && P.ac.bellyEml;
  if (!B || !P.alive) return;
  if (!P.belly) P.belly = { state: 'IDLE', t: 0, cd: 0 };
  if (P.belly.cd > 0) { msg(W, `${B.name} 재장전 중 (${P.belly.cd.toFixed(1)}s)`, 1.4); return; }
  if (P.belly.state !== 'IDLE') return;
  if (!isBellyAttitudeOk(P, B)) { msg(W, `${B.name}: 발사 불가 자세 (뱅크 ±${B.bankMaxDeg}° · 피치 ${B.pitchMinDeg}°~+${B.pitchMaxDeg}° 이내)`, 1.8); return; }
  triggerStealthBayOpen(P, W);
  P.belly.state = 'CHARGE';
  P.belly.t = B.chargeT;
  call(W, `${B.name.toUpperCase()} CHARGING (${B.chargeT.toFixed(2)}s)`, '#ff9a3a');
}

// XFA-27 Rail 부가 무장 갱신: 표준 EML 연사 간격 · 0번 길게 누르기 판정 · 복부 EML 차징/발사/재장전
function stepRailExtras(W, P, dt) {
  if (!P || !P.ac) return;
  if (P.stdEmlCd > 0) P.stdEmlCd = Math.max(0, P.stdEmlCd - dt);
  const B = P.ac.bellyEml;
  if (!B) return;
  if (!P.belly) P.belly = { state: 'IDLE', t: 0, cd: 0 };
  const bl = P.belly;
  if (bl.cd > 0) bl.cd = Math.max(0, bl.cd - dt);
  if (P.d0Down != null && !P.d0Fired && W.t - P.d0Down >= B.holdT) {
    P.d0Fired = true;
    startBellyEml(W);
  }
  if (bl.state === 'CHARGE' && P.alive) {
    bl.t -= dt;
    if (bl.t <= 0) {
      bl.state = 'IDLE';
      if (!isBellyAttitudeOk(P, B)) {
        msg(W, `${B.name}: 자세 이탈로 발사 취소`, 1.6);
        return;
      }
      const air = sttLockedTarget(P);
      const tg = (air && air.alive && V.dist(air.pos, P.pos) <= B.range) ? air : findRailGroundTarget(W, P, B);
      const dir = tg ? calcRailgunAimDir(P, tg, B) : P.f.slice();
      fireRailgunShot(W, P, dir, { spec: B, localPos: [0, -0.9, 1.2] });
      bl.cd = B.cooldown;
    }
  }
}

// ============================================================================
// ADF-01 Helios (S4 T30): HELIOS 연속 레이저 기총 + HELIOS CORE(FAN / AEGIS)
// ============================================================================
function ensureHeliosState(u) {
  if (!u.hl) {
    u.hl = {
      dwell: 0, tgt: null, lostT: 99, tickAcc: 0, atmMul: 1, dps: 0,
      coreHeat: 0, cd: { fan: 0, aegis: 0 },
      core: { state: 'IDLE', mode: null, t: 0, tickAcc: 0, aegisAcc: 0, kills: 0, targets: [] },
      beams: [], flashes: [],
    };
  }
  return u.hl;
}

function getHeliosMode(u) {
  const modes = (typeof HELIOS_MODES !== 'undefined') ? HELIOS_MODES : [];
  const cur = u && u.slotMode && u.slotMode[0];
  const sub = (typeof cur === 'string' && cur.indexOf(':') > 0) ? cur.slice(cur.indexOf(':') + 1) : null;
  return modes.find((m) => m.key === sub) || modes[0] || null;
}

// 대기 영향: 구름 내부 -60% / 폭풍·비 -40% (둘 중 더 불리한 값) / 고도 8km 이상 +15%
function heliosAtmMul(W, P) {
  const S = HELIOS_GUN_SPEC;
  const env = (W && W.env) || {};
  let m = 1;
  if ((env.inCloud || 0) > 0.1) m = Math.min(m, S.cloudMul);
  const wet = env.weather === 'STORM' || env.weather === 'RAIN' || (W && (W.weather === 'storm' || W.weather === 'rain'));
  if (wet) m = Math.min(m, S.wetMul);
  if (P && P.pos && P.pos[1] >= S.highAltM) m *= S.highAltMul;
  return m;
}

function heliosTargetPool(W) {
  return [
    ...(W.bombers || []), ...(W.escorts || []), ...(W.ground || []),
    ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []),
    ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []),
    ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []),
    ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []),
  ];
}

// FAN 조사 대상: 기수 전방 ±coneDeg · range 이내(LOS 확보) 표적 중 가까운 순 상위 maxTargets개 (HUD 표시와 공용)
function heliosFanCandidates(W, P) {
  const M = HELIOS_CORE_SPEC.modes.fan;
  const nose = V.madd(P.pos, P.f, 5.0);
  const cone = M.coneDeg * D2R;
  const cand = [];
  for (const A of heliosTargetPool(W)) {
    if (!A || !A.alive || !A.pos) continue;
    const rel = V.sub(A.pos, nose), d = V.len(rel);
    if (d > M.range || d < 30) continue;
    if (V.angle(rel, P.f) > cone) continue;
    if (!hasLOS(nose, A.pos)) continue;
    cand.push({ A, d });
  }
  cand.sort((a, b) => a.d - b.d);
  return cand.slice(0, M.maxTargets).map((c) => c.A);
}

// 레이저 기총 기수 지향 보정: STT 락온 표적이 기총 사거리·보정 각도 안일 때 트리거를 누르는 동안 기수를 부드럽게 끌어당김
function stepHeliosGunNoseAssist(W, P, dt) {
  if (P.onGround) return;
  const S = HELIOS_GUN_SPEC;
  const tgt = sttLockedTarget(P);
  if (!tgt || !tgt.alive) return;
  const rel = V.sub(tgt.pos, P.pos), d = V.len(rel);
  if (d > S.range || d < 30) return;
  const toT = V.norm(rel);
  const angErr = V.angle(P.f, toT);
  if (angErr < 1e-4 || angErr > S.assistConeDeg * D2R) return;
  const stepAng = Math.min(angErr, S.assistRate * dt);
  const axis = V.norm(V.cross(P.f, toT));
  if (V.len(axis) < 1e-5) return;
  P.f = V.norm(rotV(P.f, axis, stepAng));
  P.r = V.norm(rotV(P.r, axis, stepAng));
  P.u = V.cross(P.f, P.r);
  const spd = V.len(P.vel);
  if (spd > 20) P.vel = V.mul(V.norm(V.add(V.mul(V.norm(P.vel), 1 - Math.min(1, dt * 8)), V.mul(P.f, Math.min(1, dt * 8)))), spd);
}

function heliosDealDamage(W, P, A, dmg, label, p0, dir) {
  if (!(dmg > 0)) return;
  recordPlayerDmg(A, 'gun', dmg);
  W.hitSeq++; W.hitInfo = { t: W.t, kill: A.hp <= dmg };
  W.gunHitT = W.t;
  hurt(W, A, dmg, label, { by: 'player', type: 'gun' }, p0, dir);
}

function stepHeliosGun(W, P, inp, dt) {
  const S = HELIOS_GUN_SPEC, ac = P.ac, oh = ac.gunOverheat || { fillT: 10, coolT: 6, dmg: 0 };
  const hl = ensureHeliosState(P);
  let want = !!inp.gun && P.wsel === 4 && P.alive;
  if (want && isStealthAc(P)) {
    if (!(P.bayOpenT > 0)) {
      P.gunBayDelay = (P.gunBayDelay || 0) + dt;
      if (P.gunBayDelay < (typeof STEALTH_BAY !== 'undefined' ? STEALTH_BAY.openDelay : 0.1)) want = false;
      else triggerStealthBayOpen(P);
    } else {
      triggerStealthBayOpen(P);
    }
  } else {
    P.gunBayDelay = 0;
  }
  P.gunRecoilActive = false; P.gunRecoilN = 0;
  P.gunLockT = Math.max(0, (P.gunLockT || 0) - dt);
  hl.atmMul = heliosAtmMul(W, P);
  const gunBeams = [];
  if (want && P.gunLockT <= 0) {
    stepHeliosGunNoseAssist(W, P, dt);
    // 코어 열 일부(coreCarry)가 기총 열 게이지로 이월
    P.gunHeat = Math.max(P.gunHeat || 0, hl.coreHeat * S.coreCarry);
    P.gunHeat = Math.min(1, P.gunHeat + dt / oh.fillT);
    const assist = (typeof calcPlayerGunAimAssist === 'function') ? calcPlayerGunAimAssist(W, P) : null;
    const dir = (assist && assist.active && assist.dir) ? V.norm(assist.dir) : P.f.slice();
    const layout = (typeof getGunMuzzleLayout === 'function') ? getGunMuzzleLayout(ac, false) : { barrels: [[0, 0, 4.8]] };
    const bo = (layout.barrels && layout.barrels[0]) || [0, 0, 4.8];
    const rV = P.r || [1, 0, 0], uV = P.u || [0, 1, 0], fV = P.f || [0, 0, 1];
    const p0 = [
      P.pos[0] + rV[0] * bo[0] + uV[0] * bo[1] + fV[0] * bo[2],
      P.pos[1] + rV[1] * bo[0] + uV[1] * bo[1] + fV[1] * bo[2],
      P.pos[2] + rV[2] * bo[0] + uV[2] * bo[1] + fV[2] * bo[2],
    ];
    // 히트스캔: 빔 선상 최근접 표적
    let hit = null, hitProj = S.range;
    for (const A of heliosTargetPool(W)) {
      if (!A || !A.alive || !A.pos) continue;
      const toA = V.sub(A.pos, p0), pr = V.dot(toA, dir);
      if (pr < 0 || pr > S.range) continue;
      const perp = V.dist(A.pos, V.madd(p0, dir, pr));
      if (perp <= (A.radius || 6) + S.beamR && pr < hitProj) { hit = A; hitProj = pr; }
    }
    if (hit) {
      if (hl.tgt === hit) { hl.dwell += dt; } else { hl.tgt = hit; hl.dwell = 0; }
      hl.lostT = 0;
    } else {
      hl.lostT += dt;
      if (hl.lostT > S.loseT) { hl.dwell = 0; hl.tgt = null; }
    }
    hl.dps = S.dpsMin + (S.dpsMax - S.dpsMin) * clamp(hl.dwell / S.rampT, 0, 1);
    if (hit) {
      hl.tickAcc += dt;
      while (hl.tickAcc >= S.tick) {
        hl.tickAcc -= S.tick;
        heliosDealDamage(W, P, hit, hl.dps * hl.atmMul * S.tick, S.name, p0, dir);
        if (!hit.alive) { hl.tgt = null; hl.dwell = 0; break; }
      }
    }
    gunBeams.push({ p0, p1: V.madd(p0, dir, hit ? hitProj : S.range), kind: 'gun', k: clamp(hl.dwell / S.rampT, 0, 1) });
    if (P.gunHeat >= 1 - 1e-6 && !P.gunOverheated) {
      P.gunHeat = 1; P.gunOverheated = true; P.gunLockT = oh.coolT;
      hl.dwell = 0; hl.tgt = null;
      msg(W, `${S.name} 과열! ${oh.coolT}s간 사격 불가`, 3);
    }
  } else {
    P.gunHeat = Math.max(0, (P.gunHeat || 0) - dt / oh.coolT);
    if (P.gunHeat <= 0) P.gunOverheated = false;
    hl.lostT += dt;
    if (hl.lostT > S.loseT) { hl.dwell = 0; hl.tgt = null; hl.dps = 0; }
  }
  hl.gunBeams = gunBeams;
  hl.beams = gunBeams.concat(hl.coreBeams || []);
}

function startPlayerHeliosCore(W) {
  const P = W.player;
  if (!P || !P.alive || !(P.ac && P.ac.heliosCore)) return;
  const C = HELIOS_CORE_SPEC;
  const hl = ensureHeliosState(P);
  const mode = getHeliosMode(P);
  const M = mode && C.modes[mode.key];
  if (!M) return;
  if (hl.coreLockT > 0) { msg(W, `HELIOS CORE 과열 — ${hl.coreLockT.toFixed(1)}s 후 재가동`, 1.4); return; }
  // FAN은 좌클릭을 누르고 있는 동안 stepHeliosCore에서 조사한다 (재장전 없음)
  if (M.key === 'fan') return;
  if (hl.core.state !== 'IDLE') { msg(W, 'HELIOS CORE 작동 중입니다', 1.2); return; }
  if (hl.cd[M.key] > 0) { msg(W, `${M.name} 재충전 중 (${hl.cd[M.key].toFixed(1)}s 남음)`, 1.5); return; }
  const heatNow = Math.max(hl.coreHeat, (P.gunHeat || 0) * HELIOS_GUN_SPEC.coreCarry);
  if (heatNow + M.heat > 1.0001) {
    msg(W, `${M.name}: 열 용량 부족 — 기총 열 이월 포함 ${(heatNow * 100).toFixed(0)}% (필요 여유 ${(M.heat * 100).toFixed(0)}%)`, 2.2);
    return;
  }
  hl.coreHeat = heatNow + M.heat;
  hl.core = { state: 'ACTIVE', mode: M.key, t: M.durT, tickAcc: 0, aegisAcc: 0, kills: 0, targets: [] };
  call(W, `${M.name} ONLINE`, M.key === 'aegis' ? '#7fe8ff' : '#ffb43a');
  msg(W, M.key === 'aegis'
    ? `${M.name} 가동 — ${M.durT}초간 ${(M.range / 1000).toFixed(0)}km 내 접근 미사일 자동 요격 (대공 공격 불가)`
    : `${M.name} 가동 — ${M.durT}초간 전방 ±${M.coneDeg}° 내 최대 ${M.maxTargets}표적 동시 조사`, 2.4);
}

function stepHeliosCore(W, P, dt, inp) {
  if (!P || !P.ac || !P.ac.heliosCore) return;
  const C = HELIOS_CORE_SPEC, S = HELIOS_GUN_SPEC;
  const hl = ensureHeliosState(P);
  for (const k in hl.cd) if (hl.cd[k] > 0) hl.cd[k] = Math.max(0, hl.cd[k] - dt);
  if (hl.coreLockT > 0) hl.coreLockT = Math.max(0, hl.coreLockT - dt);
  hl.flashes = (hl.flashes || []).filter((f) => (f.t += dt) < f.dur);
  const coreBeams = [];
  const core = hl.core;
  // FAN: 0번(FAN) 선택 상태에서 좌클릭을 누르는 동안 조사 — 동시 조사 빔 수만큼 코어 열이 배수로 상승, 100%면 과열 정지
  const curMode = getHeliosMode(P);
  const fanHeld = !!(P.alive && inp && inp.gun && P.wsel === 0 && curMode && curMode.key === 'fan' && core.state === 'IDLE' && !(hl.coreLockT > 0));
  let fanFiring = false;
  hl.fanTargets = [];
  if (fanHeld) {
    const M = C.modes.fan;
    const nose = V.madd(P.pos, P.f, 5.0);
    const picked = heliosFanCandidates(W, P);
    hl.fanTargets = picked;
    if (picked.length) {
      fanFiring = true;
      triggerStealthBayOpen(P, W);
      hl.coreHeat = Math.max(hl.coreHeat, (P.gunHeat || 0) * S.coreCarry) + M.heatPerBeam * picked.length * dt;
      hl.fanTickAcc = (hl.fanTickAcc || 0) + dt;
      const atm = heliosAtmMul(W, P);
      hl.atmMul = atm;
      while (hl.fanTickAcc >= S.tick) {
        hl.fanTickAcc -= S.tick;
        for (const A of picked) {
          if (!A.alive) continue;
          heliosDealDamage(W, P, A, M.dps * atm * S.tick, M.name, nose, V.norm(V.sub(A.pos, nose)));
        }
      }
      for (const A of picked) coreBeams.push({ p0: nose, p1: A.pos.slice(), kind: 'fan', k: 0.5 });
      if (hl.coreHeat >= 1 - 1e-6) {
        hl.coreHeat = 1;
        hl.coreLockT = M.lockT;
        hl.fanTickAcc = 0;
        call(W, 'HELIOS CORE OVERHEAT', '#ff4444');
        msg(W, `HELIOS CORE 과열! ${M.lockT}초간 FAN·AEGIS 사용 불가`, 2.6);
      }
    }
  }
  if (!fanFiring) hl.fanTickAcc = 0;
  hl.fanFiring = fanFiring;
  // 조사하지 않는 동안에만 냉각
  if (!fanFiring) hl.coreHeat = Math.max(0, hl.coreHeat - C.coolPerSec * dt);
  if (core.state === 'ACTIVE' && P.alive) {
    const M = C.modes[core.mode];
    core.t -= dt;
    const nose = V.madd(P.pos, P.f, 5.0);
    if (core.mode === 'aegis') {
      core.aegisAcc += dt;
      while (core.aegisAcc >= M.interval) {
        core.aegisAcc -= M.interval;
        let best = null, bestD = Infinity;
        for (const m of (W.missiles || [])) {
          if (!m || !m.alive || !m.owner || m.owner.side === 0 || !m.pos) continue;
          const d = V.dist(m.pos, P.pos);
          if (d > M.range) continue;
          const toUs = m.tgt === P ? 0 : 1;   // 본인을 노리는 미사일 우선
          const sc = toUs * 100000 + d;
          if (sc < bestD) { best = m; bestD = sc; }
        }
        if (best) {
          best.alive = false;
          core.kills++;
          W.fx.push({ type: 'boom', pos: best.pos.slice(), t: 0, big: false });
          hl.flashes.push({ p0: nose.slice(), p1: best.pos.slice(), t: 0, dur: 0.28 });
          call(W, `AEGIS INTERCEPT x${core.kills}`, '#7fe8ff');
        }
      }
      for (const f of hl.flashes) coreBeams.push({ p0: nose, p1: f.p1, kind: 'aegis', k: 1 - f.t / f.dur });
    }
    if (core.t <= 0) {
      hl.cd[core.mode] = M.cooldown;
      if (core.mode === 'aegis') msg(W, `AEGIS 종료 — 요격 ${core.kills}기`, 2.0);
      hl.core = { state: 'IDLE', mode: null, t: 0, tickAcc: 0, aegisAcc: 0, kills: 0, targets: [] };
    }
  } else if (core.state === 'ACTIVE' && !P.alive) {
    hl.core = { state: 'IDLE', mode: null, t: 0, tickAcc: 0, aegisAcc: 0, kills: 0, targets: [] };
  }
  hl.coreBeams = coreBeams;
  hl.beams = (hl.gunBeams || []).concat(coreBeams);
}

function applyArclightLineJamming(W, u, RSPEC, rg, dt) {
  if (!W || !u || !u.alive || !RSPEC || !rg) return;
  const aimDir = (rg.aimDir && V.len(rg.aimDir) > 1e-4) ? V.norm(rg.aimDir) : (u.f ? V.norm(u.f) : [0, 0, -1]);
  const jamConeR = RSPEC.jamConeR || 340;
  const maxRange = RSPEC.range || 46000;
  let stage = 1;
  if (rg.state === 'BURST' && rg.finisherWait) {
    stage = 4;
  } else if (rg.state === 'HOLD_CHARGE') {
    stage = clamp(rg.chargedShots || 1, 1, 4);
  } else if (rg.state === 'CHARGE') {
    const dur = Math.max(0.25, RSPEC.chargeT || 1.2);
    const prog = clamp(1 - (rg.timer || 0) / dur, 0, 1);
    stage = clamp(1 + Math.floor(prog * 3.99), 1, 4);
  }
  const stageIdx = clamp(stage - 1, 0, 3);
  const fireDelays = RSPEC.jamStageFireDelay || [0.5, 0.9, 1.4, 2.0];
  const breakGs = RSPEC.jamStageBreakG || [0.55, 0.85, 1.08, 1.25];
  const fireDelay = fireDelays[stageIdx] || 0.9;
  const breakGMul = breakGs[stageIdx] || 0.85;

  if (u.kind === 'player') {
    const targets = [];
    if (Array.isArray(W.escorts)) for (const e of W.escorts) if (e && e.alive && !e.isRemotePlayer) targets.push(e);
    if (Array.isArray(W.bombers)) for (const b of W.bombers) if (b && b.alive) targets.push(b);
    for (const e of targets) {
      const toE = V.sub(e.pos, u.pos);
      const projL = V.dot(toE, aimDir);
      if (projL <= 0 || projL > maxRange) continue;
      const closestPt = V.madd(u.pos, aimDir, projL);
      const perpVec = V.sub(e.pos, closestPt);
      const perpDist = V.len(perpVec);
      if (perpDist > jamConeR) continue;
      const prox = clamp(1 - perpDist / jamConeR, 0.2, 1.0);
      const intensity = clamp((0.35 + stage * 0.16) * (0.65 + 0.35 * prox), 0.25, 1.0);
      const prev = e.arclightJam;
      let breakSide = prev && prev.sideLockT > 0 ? prev.breakSide : 0;
      if (!breakSide) {
        const horizRight = V.norm([aimDir[2], 0, -aimDir[0]]) || [1, 0, 0];
        const latOff = V.dot(perpVec, horizRight);
        const velLat = e.vel ? V.dot(e.vel, horizRight) : 0;
        const score = Math.abs(latOff) > 12 ? latOff : (Math.abs(velLat) > 5 ? velLat : ((e.id || 0) % 2 === 0 ? 1 : -1));
        breakSide = score >= 0 ? 1 : -1;
      }
      e.arclightJam = {
        activeT: Math.max((prev && prev.activeT) || 0, 0.38),
        sideLockT: Math.max((prev && prev.sideLockT) || 0, prev && prev.sideLockT > 0 ? prev.sideLockT : 1.15),
        stage,
        intensity,
        breakGMul,
        aimDir: aimDir.slice(),
        breakSide,
        fireDelayT: Math.max((prev && prev.fireDelayT) || 0, fireDelay),
      };
      if (typeof e.mslT === 'number') e.mslT = Math.max(e.mslT, fireDelay);
      if (typeof e.msl9T === 'number') e.msl9T = Math.max(e.msl9T, fireDelay * 0.85);
    }
  } else if (RSPEC.jamVisualGlitch && W.player && W.player.alive) {
    const P = W.player;
    const toP = V.sub(P.pos, u.pos);
    const projL = V.dot(toP, aimDir);
    if (projL > 0 && projL <= maxRange) {
      const perpDist = V.dist(P.pos, V.madd(u.pos, aimDir, projL));
      if (perpDist <= jamConeR) {
        const prox = clamp(1 - perpDist / jamConeR, 0.18, 1.0);
        const targetGlitch = clamp((0.30 + stage * 0.175) * (0.55 + 0.45 * prox), 0.20, 1.0);
        const riseRate = Math.min(1, (dt || 0.016) * 8.5);
        W.arclightGlitch = Math.max(W.arclightGlitch || 0, (W.arclightGlitch || 0) + (targetGlitch - (W.arclightGlitch || 0)) * riseRate);
        W.arclightGlitch = Math.max(W.arclightGlitch, Math.min(targetGlitch, 0.25 + stage * 0.12));
        W.arclightGlitchStage = Math.max(W.arclightGlitchStage || 0, stage);
        W._arclightGlitchHit = true;
      }
    }
  }
}


function getMultiMslSpec(P) {
  return (P && P.hasBmlu && typeof BMLU_SPEC !== 'undefined') ? BMLU_SPEC : ADMM_SPEC;
}

function calcAdmmSmartLocks(W, P) {
  if (!P || !P.alive || !P.hasAdmm) return [];
  const avail = P.st.admm || 0;
  if (avail <= 0) return [];

  const SPEC = getMultiMslSpec(P);
  const dir = P.seekDir || P.f;
  const maxR = SPEC.range;
  const maxAng = SPEC.fovDeg * D2R;

  const cands = [];
  const pool = [...(W.bombers || []), ...(W.escorts || []), ...(W.ground || []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
  for (const e of pool) {
    if (!e || !e.alive || e.friendly || e.side === 0) continue;
    if (e.isAasPart && e.hitDirRule && !checkAasWeaponDir(W, e, P.pos, P.f).ok) continue;
    const rel = V.sub(e.pos, P.pos), d = V.len(rel);
    if (d > maxR || d < 80) continue;
    const ang = V.angle(rel, dir);
    if (ang > maxAng) continue;
    if (!hasLOS(P.pos, [e.pos[0], e.pos[1] + 5, e.pos[2]])) continue;
    const score = ang * 14000 + d * 0.45;
    cands.push({ e, d, ang, score });
  }
  cands.sort((a, b) => a.score - b.score);

  const inFlightDmg = {};
  for (const m of (W.admms || [])) {
    if (m.alive && !m.lost && m.tgt && m.tgt.alive) {
      const mDmg = (m.spec && m.spec.dmg) || ADMM_SPEC.dmg;
      inFlightDmg[m.tgt.id] = (inFlightDmg[m.tgt.id] || 0) + mDmg;
    }
  }

  let budget = Math.min(avail, SPEC.maxLocks);
  const locks = [];
  for (const c of cands) {
    if (budget <= 0) break;
    const alreadyIncomingDmg = inFlightDmg[c.e.id] || 0;
    const effHp = Math.max(0, c.e.hp - alreadyIncomingDmg);
    if (effHp <= 0 && !P.hasBmlu) continue;
    let need = Math.min(budget, Math.max(1, Math.ceil(Math.max(1, effHp) / SPEC.dmg)));
    // AAS 중장갑 추진기/코어는 열원 분산 설계로 1차 배분 시 부위별 마이크로 미사일 락온 수가 제한됨 (남은 미사일은 무인기 및 타 부위로 분산)
    if (c.e.isAasPart) {
      const partCap = P.hasBmlu ? 7 : 2;
      need = Math.min(need, partCap);
    }
    locks.push({ e: c.e, count: need, d: c.d });
    budget -= need;
  }
  // [BML-U 원작 고증: 46발 전탄 일제 사격(Full Salvo) 메커니즘]
  // 1차 격파 필요량 배분 후 남은 미사일이 있으면, 포착된 표적들에게 라운드로빈으로 끝까지 배분하여 무조건 46발 전탄을 일제 락온·사격한다!
  if (P.hasBmlu && budget > 0 && locks.length > 0) {
    const nonAasLocks = locks.filter((lk) => !lk.e.isAasPart);
    const poolLocks = nonAasLocks.length > 0 ? nonAasLocks : locks;
    let idx = 0;
    while (budget > 0) {
      poolLocks[idx % poolLocks.length].count++;
      budget--;
      idx++;
    }
  }
  return locks;
}

function fireAdmm(W) {
  const P = W.player; if (!P || !P.alive) return;
  const SPEC = getMultiMslSpec(P);
  if ((P.st.admm || 0) <= 0) {
    const rem = P.admmRegenT > 0 ? ` (${P.admmRegenT.toFixed(1)}s 후 재장전)` : '';
    msg(W, `${SPEC.name} 재장전 중입니다${rem}`, 1.5);
    return;
  }
  const locks = calcAdmmSmartLocks(W, P);
  if (!locks.length) {
    msg(W, `${SPEC.name}: 전방 ±${SPEC.fovDeg}° (${SPEC.range / 1000}km) 내 락온된 표적이 없습니다`, 1.5);
    return;
  }
  if (!W.admms) W.admms = [];

  let totalFired = 0;
  const gapDelay = P.hasBmlu ? 0.015 : 0.03;
  for (const lk of locks) {
    for (let k = 0; k < lk.count; k++) {
      const isTop = (totalFired % 2 === 0);
      const vSign = isTop ? 1 : -1;
      const latSign = ((totalFired >> 1) % 2 === 0 ? 1 : -1) * (0.6 + ((totalFired % 4) * 0.35));

      const ejectDir = V.norm(V.add(V.mul(P.u, vSign * 0.92), V.add(V.mul(P.r, latSign * 0.32), V.mul(P.f, 0.15))));
      const spawnPos = V.add(P.pos, V.add(V.mul(P.u, vSign * 1.8), V.add(V.mul(P.r, latSign * 1.1), V.mul(P.f, -1.2 + (totalFired % 4) * 0.7))));
      const initVel = V.madd(P.vel, ejectDir, SPEC.coldSpd + (totalFired % 4) * 4);

      W.admms.push({
        id: ++_id,
        type: P.hasBmlu ? 'bmlu' : 'admm',
        name: SPEC.name,
        spec: SPEC,
        owner: P,
        tgt: lk.e,
        orig: lk.e,
        pos: spawnPos,
        vel: initVel,
        fDir: P.f.slice(),
        isTop,
        delayT: totalFired * gapDelay,
        ignited: false,
        t: 0,
        alive: true,
        lost: false,
        trail: [],
      });
      P.st.admm--;
      totalFired++;
      W.stats.launched++;
      if (W.stats && W.stats.shotsFired) {
        if (lk.e.kind === 'bomber' || lk.e.kind === 'escort') W.stats.shotsFired.aam++;
        else W.stats.shotsFired.agm++;
      }
    }
  }

  // BML-U는 1회 살보 시 잔여 탄수와 무관하게 즉시 35초 전체 재장전에 돌입!
  if (P.hasBmlu) {
    P.st.admm = 0;
    P.admmRegenT = SPEC.reloadT;
  } else if (P.st.admm <= 0 && P.admmRegenT < 0) {
    P.admmRegenT = SPEC.reloadT;
  }

  call(W, `${SPEC.name} SALVO (${totalFired} LAUNCHED)`, P.hasBmlu ? '#ff9a3c' : '#ff4a6a');
  msg(W, `${SPEC.name} ${totalFired}발 일제 콜드런치 사출! (${locks.length}개 표적 스마트 배분 타격${P.hasBmlu ? ' — 35초 재장전 개시' : ''})`, 3);
}

function stepAdmmMissile(W, m, dt) {
  const SPEC = m.spec || ADMM_SPEC;
  if (m.delayT > 0) {
    m.delayT -= dt;
    m.pos = V.madd(m.pos, m.owner ? m.owner.vel : m.vel, dt);
    return;
  }
  m.t += dt;
  const prevPos = m.pos.slice();
  const T = m.tgt;
  if (!T || !T.alive) m.lost = true;

  let spd = V.len(m.vel) || 1;
  let dir = V.mul(m.vel, 1 / spd);

  if (m.t < SPEC.coldT) {
    m.vel[1] -= G0 * 0.35 * dt;
  } else {
    if (!m.ignited) {
      m.ignited = true;
      W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 1.6, big: false });
    }
    spd = Math.min(SPEC.speed, spd + SPEC.accel * dt);
    if (!m.lost && T && T.alive) {
      const isAir = T.kind === 'bomber' || T.kind === 'escort';
      const tof = clamp(V.dist(T.pos, m.pos) / Math.max(spd, 350), 0, 1.4);
      const leadPt = isAir ? V.madd(T.pos, T.vel || ZERO, tof * 0.72) : [T.pos[0], T.pos[1] + 2, T.pos[2]];
      const wantDir = V.norm(V.sub(leadPt, m.pos));
      const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
      const maxTurn = (m.t < SPEC.coldT + 0.8 ? SPEC.turn * 1.7 : SPEC.turn) * D2R * dt;
      dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);
    }
    m.vel = V.mul(dir, spd);
  }

  m.pos = V.madd(m.pos, m.vel, dt);
  if (m.ignited && ((m.t * 25) | 0) !== (((m.t - dt) * 25) | 0)) {
    m.trail.push(m.pos.slice());
    if (m.trail.length > 42) m.trail.shift();
  }

  if (!m.lost && T && T.alive) {
    const d0 = V.sub(V.madd(T.pos, T.vel || ZERO, -dt), prevPos);
    const sc = segClosest(d0, V.sub(T.vel || ZERO, m.vel), dt);
    const hitR = (T.radius || 8) + SPEC.radius;
    if (sc.dist <= hitR) {
      m.alive = false;
      W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0, big: T.kind !== 'escort' && SPEC.dmg >= 50 });
      const isAir = T.kind === 'bomber' || T.kind === 'escort';
      if (T.isAasPart && T.hitDirRule && !checkAasWeaponDir(W, T, prevPos, m.vel).ok) {
        hurt(W, T, SPEC.dmg, `${SPEC.name} (다목적 마이크로 유도탄)`, { by: 'player', type: 'aim120' }, prevPos, m.vel);
        return;
      }
      if (isAir) recordPlayerDmg(T, 'aim120', SPEC.dmg);
      hurt(W, T, SPEC.dmg, `${SPEC.name} (다목적 마이크로 유도탄)`, { by: 'player', type: 'aim120' }, prevPos, m.vel);
      if (W.stats && W.stats.hits) {
        if (isAir) W.stats.hits.aam++;
        else W.stats.hits.agm++;
      }
      recordHitFeedback(W, { kill: !T.alive });
      return;
    }
  }

  const gh = terrainH(m.pos[0], m.pos[2]);
  if (m.pos[1] <= gh) {
    m.alive = false;
    W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0, big: false });
    return;
  }
  if (m.t > SPEC.life) m.alive = false;
}

function pickUav45FirstSightTarget(W, uav, assignedSet) {
  const P = W.player;
  const refPos = uav ? uav.pos : (P ? P.pos : [0, 0, 0]);
  const refFwd = (uav && uav.f && V.len(uav.f) > 0.1) ? uav.f : (P ? (P.seekDir || P.f) : [0, 0, 1]);
  const pool = [
    ...(W.escorts || []),
    ...(W.bombers || []),
    ...(W.ground || []),
  ].filter((e) => e && e.alive && !e.friendly && e.side !== 0);
  if (!pool.length) return null;

  // 1순위: 시야(전방 콘 ±65° 및 가시선 hasLOS) 안에서 기수 정면에 가장 먼저 들어오고 가까운 적
  let bestSight = null, bestSightScore = Infinity;
  let bestAny = null, bestAnyScore = Infinity;

  for (const e of pool) {
    const rel = V.sub(e.pos, refPos), d = V.len(rel) || 1;
    const ang = V.angle(rel, refFwd);
    const hasSight = hasLOS(refPos, [e.pos[0], e.pos[1] + 5, e.pos[2]]);
    const dupPenalty = (assignedSet && assignedSet.has(e) && pool.length > 1) ? 14000 : 0;
    const airBonus = (e.kind === 'escort' || e.kind === 'bomber') ? 0 : 4500;

    if (ang <= 65 * D2R && hasSight) {
      const score = ang * 18000 + d * 0.45 + dupPenalty + airBonus;
      if (score < bestSightScore) {
        bestSightScore = score;
        bestSight = e;
      }
    }
    const anyScore = ang * 9000 + d * 0.65 + (hasSight ? 0 : 12000) + dupPenalty + airBonus;
    if (anyScore < bestAnyScore) {
      bestAnyScore = anyScore;
      bestAny = e;
    }
  }
  return bestSight || bestAny;
}

function deployUav45(W) {
  const P = W.player; if (!P || !P.alive) return;
  const isRavenPlsl = P.uavType === 'raven_plsl' || (P.ac && P.ac.key === 'adf11f' && P.uavType !== 'x40tls');
  const isX40Tls = !isRavenPlsl && (P.uavType === 'x40tls' || (P.ac && P.ac.key === 'x40'));
  const spec = (isRavenPlsl && typeof RAVEN_UAV_SPEC !== 'undefined')
    ? RAVEN_UAV_SPEC
    : ((isX40Tls && typeof X40_TLS_UAV_SPEC !== 'undefined') ? X40_TLS_UAV_SPEC : UAV45_SPEC);
  if ((P.st.uav45 || 0) <= 0) {
    msg(W, isRavenPlsl
      ? `${spec.name}: 이미 ${spec.maxCount}기를 모두 사출했습니다 (PLSL 펄스 레이저 자율 교전 중)`
      : isX40Tls
        ? `${spec.name}: 이미 ${spec.maxCount}기를 모두 사출했습니다 (저출력 TLS 자율 교전 중)`
        : 'UAV-45 Malebolge: 이미 2기를 모두 사출했습니다 (명령 무관 시야 내 적 자율 교전 중)', 2);
    return;
  }
  if (!W.wingmen) W.wingmen = [];
  const count = P.st.uav45;
  const assigned = new Set();
  for (let i = 0; i < count; i++) {
    const side = (i % 2 === 0) ? -1 : 1;
    const latOff = isX40Tls ? (i < 2 ? 16 : 28) : (isRavenPlsl ? 22 : 18);
    const vOff = isX40Tls ? (i < 2 ? -1.8 : 1.6) : -2.5;
    const spawnPos = V.add(P.pos, V.add(V.mul(P.r, side * latOff), V.mul(P.u, vOff)));
    const idx = W.wingmen.length;
    const uav = mkWingman(idx, spawnPos, V.madd(P.vel, P.r, side * 12), 'f16');
    uav.isUav45 = true;
    uav.isX40TlsUav = isX40Tls;
    uav.isRavenPlslUav = isRavenPlsl;
    uav.uavParent = P;
    uav.uavParentId = P.id;
    uav.uavSpec = spec;
    uav.autonomousSightHunt = true; // 편대 명령(HOLD 등)과 무관하게 시야 내 표적 자율 추적
    uav.ace = '16';
    uav.code = isRavenPlsl ? `WPN-UAV-${i + 1}` : (isX40Tls ? `TLS-UAV-${i + 1}` : `UAV-${i + 1}`);
    uav.model = (isRavenPlsl || isX40Tls) ? (spec.model || 'x40uav') : 'f16';
    uav.hp = uav.hpMax = spec.hp;
    uav.gMax = spec.gMax || 28;
    uav.fuel = uav.fuelMax = spec.fuelLb;
    if (isRavenPlsl) {
      uav.st = { aim120: 0, aim7: 0, aim9: 0, gun: 9999, cm: 0 };
      uav.ravenPlsl = { burstLeft: 0, burstT: 0, cd: 0 };
    } else if (isX40Tls) {
      uav.st = { aim120: 0, aim7: 0, aim9: 0, gun: 0, cm: 0 };
      uav.uavTls = { activeT: 0, cd: 0, beamP0: null, beamP1: null };
    } else {
      uav.st = { aim120: 0, aim7: 0, aim9: 0, gun: spec.gun, cm: 0 };
    }
    uav.baseSt = Object.assign({}, uav.st);
    const firstTgt = pickUav45FirstSightTarget(W, uav, assigned);
    if (firstTgt) {
      uav.tgt = firstTgt;
      uav.status = 'ENGAGE';
      assigned.add(firstTgt);
    }
    W.wingmen.push(uav);
  }
  P.st.uav45 = 0;
  if (isRavenPlsl) {
    call(W, `PLSL WEAPON UAV x${count} DEPLOYED!`, '#38f2ff');
    msg(W, `ADF-11F PLSL Weapon UAV ${count}기 사출 완료! (HP ${spec.hp} · ${spec.gMax}G 초고기동 · 2.6km 청백색 PLSL 4연발 점사 자율 교전!)`, 5);
  } else if (isX40Tls) {
    call(W, `X-40 WING-UNIT TLS UAV x${count} DEPLOYED!`, '#ff6a8a');
    msg(W, `X-40 윙 유닛 저출력 TLS UAV ${count}기 사출 완료! (HP ${spec.hp} · ${spec.gMax}G 초고기동 · 장탄 무제한 저출력 TLS ${spec.tlsDps} DPS 자율 교전!)`, 5);
  } else {
    call(W, 'UAV-45 MALEBOLGE DEPLOYED — AUTONOMOUS HUNT!', '#6cf');
    msg(W, 'UAV-45 말레볼제 2기 사출 완료! (편대 명령과 무관하게 사출 직후 시야에서 가장 먼저 보이는 적부터 자율 추적·격멸합니다!)', 5);
  }
}

if (typeof window !== 'undefined' && !window._cfa44KeyHooked) {
  window._cfa44KeyHooked = true;
  window.addEventListener('keydown', (ev) => {
    if (ev.repeat) return;
    const k = ev.code || ev.key;
    const is6 = k === 'Digit6' || k === '6';
    const is7 = k === 'Digit7' || k === '7';
    if (!is6 && !is7) return;
    setTimeout(() => {
      try {
        const W = window.W || (typeof getWorld === 'function' ? getWorld() : null);
        const P = W && W.player;
        if (!P || !P.alive) return;
        if (is6 && (P.hasAdmm || P.hasMpbm)) {
          P.wsel = 6;
          if (W.msgs) W.msgs = W.msgs.filter((m) => !String(m.text).includes('6번 무장'));
        } else if (is7 && P.hasUav45) {
          P.wsel = 7;
          if (W.msgs) W.msgs = W.msgs.filter((m) => !String(m.text).includes('7번 무장'));
        }
      } catch (e) {}
    }, 0);
  }, true);
}


function stepUav45SuperAgility(W, u, dt) {
  if (!u || !u.alive) return;
  const parentDead = (u.uavParent && !u.uavParent.alive) || (!u.uavParent && W && W.player && !W.player.alive);
  if (parentDead) {
    u.alive = false;
    u.hp = 0;
    if (W && W.fx && u.pos) W.fx.push({ type: 'boom', pos: u.pos.slice(), t: 0, big: false });
    return;
  }
  if (!u || !u.alive) return;
  const S = u.uavSpec || (u.isX40TlsUav && typeof X40_TLS_UAV_SPEC !== 'undefined' ? X40_TLS_UAV_SPEC : (typeof UAV45_SPEC !== 'undefined' ? UAV45_SPEC : {
    gMax: 28, turnDeg: 155, evadeTurnDeg: 245, minSpd: 135, cornerSpd: 195, maxSpd: 580,
    accel: 185, decel: 225, evadeDetectR: 4200, evadeBreakR: 980,
  }));
  u.t = (u.t || 0) + dt;
  u.gMax = S.gMax || 28;
  if (u.isX40TlsUav) {
    if (!u.uavTls) u.uavTls = { activeT: 0, cd: 0, beamP0: null, beamP1: null };
    u.uavTls.beamP0 = null;
    u.uavTls.beamP1 = null;
    if (u.uavTls.cd > 0) u.uavTls.cd = Math.max(0, u.uavTls.cd - dt);
  }

  let spd = V.len(u.vel) || 220;
  let dir = V.norm(u.vel) || u.f || [0, 0, 1];

  // 1) 나를 노리는 모든 미사일(AAM / SAM) 감지 및 직교 스냅 징크(Snap-Jink) 회피
  let threat = null, bestD = S.evadeDetectR || 4200;
  for (const m of [...(W.missiles || []), ...(W.sams || [])]) {
    if (!m || !m.alive || m.lost) continue;
    if (m.tgt === u || m.orig === u) {
      const d = V.dist(m.pos, u.pos);
      if (d < bestD) { bestD = d; threat = m; }
    }
  }

  let wantDir = dir.slice();
  let targetSpd = S.cornerSpd || 195;
  let maxTurnRate = (S.turnDeg || 155) * D2R;
  u.uavEvading = false;

  if (threat) {
    // [미사일 회피 모드] 미사일 진행 벡터에 직교(90°)하는 방향으로 배럴롤 스냅 기동 + 급가감속 변칙 기동!
    u.uavEvading = true;
    if (u.isX40TlsUav && u.uavTls && u.uavTls.activeT > 0) {
      u.uavTls.activeT = 0;
      u.uavTls.cd = Math.max(u.uavTls.cd, (S.tlsCooldown || 2.4) * 0.5);
    }
    maxTurnRate = (S.evadeTurnDeg || 245) * D2R;
    const mDir = V.norm(threat.vel || V.sub(u.pos, threat.pos));
    const sideSign = ((u.id + ((u.t * 4.5) | 0)) % 2 === 0) ? 1 : -1;
    const ortho = V.norm(V.cross(mDir, [0, 1, 0])) || [1, 0, 0];
    const vertJink = Math.sin(u.t * 11 + u.id) * 0.55;
    wantDir = V.norm(V.add(V.mul(ortho, sideSign), [0, vertJink, 0]));
    // 종말 구간에서는 급브레이크/급가속을 교차하며 미사일 리드각을 완전히 무너뜨림
    targetSpd = (bestD < (S.evadeBreakR || 980)) ? (S.minSpd || 135) : (S.maxSpd || 580) * 0.88;
    if (bestD <= (S.evadeBreakR || 980)) threat.lost = true;
  } else if (u.tgt && u.tgt.alive) {
    // [자율 추적·격멸 모드] 거리와 각도에 따라 폭발적으로 가속하거나 코너 속도로 급감속하여 적기 꼬리를 즉각 점유
    u.status = 'ENGAGE';
    const T = u.tgt;
    const rel = V.sub(T.pos, u.pos), d = V.len(rel) || 1;
    const tlsDirectDir = V.norm(rel);
    if (u.isX40TlsUav) {
      // 저출력 TLS는 광속 직사 무장이므로 표적 중심을 직접 지향
      wantDir = tlsDirectDir;
    } else if (u.isRavenPlslUav) {
      const pSpd = S.plslSpeed || 2600;
      const tof = clamp(d / pSpd, 0, 1.2);
      const leadPt = V.madd(T.pos, T.vel || ZERO, tof);
      wantDir = V.norm(V.sub(leadPt, u.pos));
    } else {
      const tof = clamp(d / GUN_MUZZLE, 0, 1.5);
      const leadPt = V.add(V.madd(T.pos, V.sub(T.vel || ZERO, u.vel), tof), [0, 0.5 * G0 * tof * tof, 0]);
      wantDir = V.norm(V.sub(leadPt, u.pos));
    }

    const offBore = V.angle(dir, wantDir);
    const tSpd = V.len(T.vel || ZERO);
    if (d > ((u.isX40TlsUav || u.isRavenPlslUav) ? 2800 : 2400)) {
      targetSpd = S.maxSpd || 580;
    } else if (offBore > 38 * D2R) {
      targetSpd = S.minSpd || 135;
      maxTurnRate = (S.evadeTurnDeg || 245) * 0.9 * D2R;
    } else if (d < ((u.isX40TlsUav || u.isRavenPlslUav) ? 580 : 420)) {
      targetSpd = Math.max(S.minSpd || 135, tSpd * 0.95);
    } else {
      targetSpd = Math.max(S.cornerSpd || 195, tSpd + 45);
    }

    if (u.isRavenPlslUav) {
      // ADF-11F PLSL Weapon UAV: 사거리 2.6km · 정면 ±18° 내 4연발 청백색 PLSL 펄스 레이저 자율 점사
      if (!u.ravenPlsl) u.ravenPlsl = { burstLeft: 0, burstT: 0, cd: 0 };
      const rp = u.ravenPlsl;
      if (rp.cd > 0) rp.cd = Math.max(0, rp.cd - dt);
      if (rp.burstT > 0) rp.burstT = Math.max(0, rp.burstT - dt);
      const pRange = S.plslRange || 2600;
      const pCone = (S.plslConeDeg || 18) * D2R;
      const inArc = d <= pRange && offBore <= pCone && hasLOS(u.pos, T.pos);
      if (rp.burstLeft <= 0 && rp.cd <= 0 && inArc) {
        rp.burstLeft = S.plslBurstN || 4;
        rp.burstT = 0;
      }
      if (rp.burstLeft > 0 && rp.burstT <= 0 && inArc) {
        const pSpd = S.plslSpeed || 2600;
        const shotDir = V.norm(V.add(V.add(wantDir, V.mul(u.r || [1, 0, 0], rsym(0.002))), V.mul(u.u || [0, 1, 0], rsym(0.002))));
        W.bullets.push({
          pos: V.madd(u.pos, dir, 5),
          vel: V.mul(shotDir, pSpd),
          t: 0, life: pRange / pSpd,
          side: 0, dmg: S.plslDmg || 28, splashR: 0, splashDmg: 0, isDu: false,
          isPlsl: true, isPulseLaser: true, noGravity: true,
          src: 'PLSL Weapon UAV',
          owner: u, ownerId: u.id, ownerName: u.code || 'WPN-UAV',
          alive: true, wing: u, wingMul: 1.0,
        });
        rp.burstLeft--;
        if (rp.burstLeft > 0) rp.burstT = S.plslBurstInt || 0.08;
        else rp.cd = S.plslCooldown || 1.25;
      } else if (!inArc && rp.burstLeft > 0) {
        rp.burstLeft = 0;
        rp.cd = Math.max(rp.cd, (S.plslCooldown || 1.25) * 0.5);
      }
    } else if (u.isX40TlsUav) {
      // X-40 TLS UAV: 장탄 무제한 저출력 TLS (사거리 3.2km · 정면 ±20° · 2.2초 연속 × 65 DPS · 냉각 2.4초)
      const tlsRange = S.tlsRange || 3200;
      const tlsCone = (S.tlsConeDeg || 20) * D2R;
      const inArc = d <= tlsRange && V.angle(dir, tlsDirectDir) <= tlsCone && hasLOS(u.pos, T.pos);
      if (u.uavTls.activeT > 0) {
        if (inArc) {
          const dmg = (S.tlsDps || 65) * dt;
          const podPos = V.add(u.pos, V.add(V.mul(u.u || [0, 1, 0], -0.55), V.mul(dir, 2.4)));
          u.uavTls.beamP0 = podPos;
          u.uavTls.beamP1 = T.pos.slice();
          if (typeof recordPlayerDmg === 'function') recordPlayerDmg(T, 'gun', dmg);
          hurt(W, T, dmg, 'X-40 TLS UAV 저출력 레이저', { by: 'player', type: 'uav_tls' }, podPos, tlsDirectDir);
          u.uavTls.activeT -= dt;
          if (u.uavTls.activeT <= 0 || !T.alive) {
            u.uavTls.activeT = 0;
            u.uavTls.cd = S.tlsCooldown || 2.4;
          }
        } else {
          u.uavTls.activeT = 0;
          u.uavTls.cd = S.tlsCooldown || 2.4;
        }
      } else if (u.uavTls.cd <= 0 && inArc) {
        u.uavTls.activeT = Math.max(0, (S.tlsDur || 2.2) - dt);
        const dmg = (S.tlsDps || 65) * dt;
        const podPos = V.add(u.pos, V.add(V.mul(u.u || [0, 1, 0], -0.55), V.mul(dir, 2.4)));
        u.uavTls.beamP0 = podPos;
        u.uavTls.beamP1 = T.pos.slice();
        if (typeof recordPlayerDmg === 'function') recordPlayerDmg(T, 'gun', dmg);
        hurt(W, T, dmg, 'X-40 TLS UAV 저출력 레이저', { by: 'player', type: 'uav_tls' }, podPos, tlsDirectDir);
        if (!T.alive) {
          u.uavTls.activeT = 0;
          u.uavTls.cd = S.tlsCooldown || 2.4;
        }
      }
    } else if (d <= 1800 && offBore <= 9 * D2R && (u.st.gun || 0) > 0 && hasLOS(u.pos, T.pos)) {
      // UAV-45 말레볼제: 사거리 1.8km 이내 & 기수 오차 9° 이내에서 M61A2 기관포 고밀도 사격
      gunFire(W, u, dt, 0.0028, 7.5, 115);
    }
  } else {
    // 표적 없을 때: 모기(플레이어) 상공 고속 초계
    u.status = 'WAIT';
    if (u.isX40TlsUav && u.uavTls && u.uavTls.activeT > 0) {
      u.uavTls.activeT = 0;
      u.uavTls.cd = S.tlsCooldown || 2.4;
    }
    const P = W.player;
    if (P && P.alive) {
      const side = (u.idx % 2 === 0 ? -1 : 1) * (u.isX40TlsUav ? (150 + (u.idx % 4) * 35) : 180);
      const formPt = V.add(P.pos, V.add(V.mul(P.r, side), [0, 65, 0]));
      const dForm = V.dist(formPt, u.pos);
      wantDir = dForm > 60 ? V.norm(V.sub(formPt, u.pos)) : P.f.slice();
      targetSpd = dForm > 600 ? (S.maxSpd || 580) : Math.max(160, V.len(P.vel));
    }
  }

  // 2) 저공 지형 충돌 방지 자동 풀업
  const gh = terrainH(u.pos[0] + dir[0] * spd * 0.9, u.pos[2] + dir[2] * spd * 0.9);
  const minAlt = gh + 95;
  if (u.pos[1] < minAlt && wantDir[1] < 0.45) {
    wantDir = V.norm([wantDir[0], Math.max(0.55, (minAlt - u.pos[1]) / 120), wantDir[2]]);
    maxTurnRate = (S.evadeTurnDeg || 245) * D2R;
  }

  // 3) 28G 초고각 선회 및 급가감속 적분
  const gTurnCap = ((S.gMax || 28) * G0) / Math.max(spd, 110);
  const effTurn = Math.min(maxTurnRate, gTurnCap) * dt;
  const ang = V.angle(dir, wantDir);
  if (ang > 1e-5) {
    const axis = V.norm(V.cross(dir, wantDir));
    dir = (ang <= effTurn || V.len(axis) < 1e-5) ? wantDir : V.norm(rotV(dir, axis, effTurn));
  }

  if (spd < targetSpd) spd = Math.min(targetSpd, spd + (S.accel || 185) * dt);
  else spd = Math.max(targetSpd, spd - (S.decel || 225) * dt);

  u.ab = spd > 310 || targetSpd > spd + 35;
  u.vel = V.mul(dir, spd);
  u.pos = V.madd(u.pos, u.vel, dt);
  u.f = dir.slice();
  const baseR = V.norm(V.cross([0, 1, 0], u.f)) || [1, 0, 0];
  const baseU = V.cross(u.f, baseR);
  const bankAng = u.uavEvading ? (u.t * 14) : clamp(V.dot(wantDir, baseR) * 2.4, -1.35, 1.35);
  u.r = rotV(baseR, u.f, bankAng);
  u.u = rotV(baseU, u.f, bankAng);

  // 연료 소모
  if (u.fuel > 0) {
    const burn = (S.burnDry || 1.8) * (u.ab ? 1.8 : 0.85) * dt;
    u.fuel = Math.max(0, u.fuel - burn);
    if (u.fuel <= 0) killAc(W, u, '연료 소진');
  }
}

function stepWingmenWithUav45Autonomy(W, dt) {
  const ws = W.wingmen || [];
  const uavs = ws.filter((w) => w && w.alive && w.isUav45);
  const hasRemote = ws.some((w) => w && w.isRemotePlayer);
  if (!uavs.length && !hasRemote) {
    stepWingmen(W, dt);
    return;
  }

  // 1) 일반 AI 윙맨만 기존 W.order 명령대로 스텝 실행 (멀티플레이 원격 아군 제외)
  const normalWings = ws.filter((w) => !w || (!w.isUav45 && !w.isRemotePlayer));
  W.wingmen = normalWings;
  stepWingmen(W, dt);
  W.wingmen = ws;

  // 2) UAV-45 말레볼제는 편대 명령과 무관하게 시야 내 최우선 표적을 잡고 28G 초고기동·급가감속·미사일 스냅 회피 스텝 실행!
  const assigned = new Set();
  for (const u of uavs) {
    if (!u.tgt || !u.tgt.alive) {
      u.tgt = pickUav45FirstSightTarget(W, u, assigned);
    }
    if (u.tgt) assigned.add(u.tgt);
    stepUav45SuperAgility(W, u, dt);
  }
}


// ============================================================================
// FA-36 Game 특수 무장 (0번 슬롯 순환): HPAA 2발 일제 / SOD 순항형 스탠드오프 디스펜서(자탄 10발 살포)
//  사양: FA36_HPAA_SPEC · FA36_SOD_SPEC · WPN.hpaa · BOMB.sod_sub (data/battlepass.js, BATTLEPASS_S5_S8_IMPLEMENTATION §9.12)
// ============================================================================
function getFa36SpState(P) {
  if (!P || !P.ac || !P.ac.fa36Specials || typeof FA36_HPAA_SPEC === 'undefined' || typeof FA36_SOD_SPEC === 'undefined') return null;
  if (!P.fa36Sp) {
    P.fa36Sp = {
      hpaa: { ammo: FA36_HPAA_SPEC.mag, reloadT: 0 },
      sod: { ammo: 1, reloadT: 0, msl: null, lastRun: null, sol: null },
    };
  }
  return P.fa36Sp;
}

// HPAA: 1번 IR 미사일과 같은 시커 락(P.irTgt, activeIrWpnKey → 'hpaa')이 있어야 발사. 1회 조작에 1발, 격납부 2발을 모두 쏘면 reloadT 뒤 2발 재장전
function fireHpaa(W) {
  const P = W && W.player;
  const st = getFa36SpState(P);
  if (!st || !P.alive || typeof WPN === 'undefined' || !WPN.hpaa) return false;
  const H = st.hpaa, S = FA36_HPAA_SPEC;
  if (H.reloadT > 0 || H.ammo <= 0) { msg(W, `HPAA 재장전 중 (${Math.max(0, H.reloadT).toFixed(1)}s)`, 1.4); return false; }
  const tgt = (P.irTgt && P.irTgt.alive) ? P.irTgt : null;
  if (!tgt) { msg(W, 'HPAA: IR 락온 필요 — 시커 원 안에 표적을 넣어 락온하세요', 1.6); return false; }
  triggerStealthBayOpen(P, W);
  H.ammo--;
  launch(W, P, S.key, tgt);
  if (H.ammo <= 0) H.reloadT = S.reloadT;
  P.irLockT = 0; P.irLockPrev = null;
  call(W, 'FOX TWO (HPAA)', '#ff9a3c');
  return true;
}

// SOD (스탠드오프 디스펜서): 먼 거리에서 쏘는 순항형 살포 미사일. 발사 후 W.kh69s(순항미사일 풀)에 들어가 지형을 따라 표적 쪽으로 날아가고,
//  표적 3.5km 이내에서 살포 고도로 내려와 표적 상공을 통과하며 자탄 10발을 40m 간격(표적 중심 ±180m)으로 뿌린 뒤 소멸한다.
//  W.kh69s에 두므로 함정 CIWS · 지대공 요격, 3D 렌더, 전술 지도 표시, 체크포인트 초기화가 순항미사일과 같다 (stepKh69Missile이 spec.sodMissile이면 stepSodMissile로 넘긴다).

// 자탄 사출 상태: 미사일 하부에서 미사일 속도 그대로 분리
function sodReleaseState(m) {
  return { pos: [m.pos[0], m.pos[1] - 0.8, m.pos[2]], vel: m.vel.slice() };
}

// 자탄 낙하 예측: 실제 stepBomb와 같은 식(항력 + 드로그 감속) — 지금 분리하면 떨어질 지점(pos)과 낙하 시간(t)
function sodBombletImpact(pos0, vel0) {
  const S = FA36_SOD_SPEC, B = BOMB[S.subType], dt = S.simDt;
  let pos = pos0.slice(), vel = vel0.slice(), t = 0;
  while (t < 30) {
    let v1 = V.madd(vel, bombAccel(S.subType, pos, vel), dt);
    v1 = sodSubVel(B, v1, dt);
    const p1 = V.madd(pos, v1, dt);
    const h0 = pos[1] - terrainH(pos[0], pos[2]), h1 = p1[1] - terrainH(p1[0], p1[2]);
    if (h1 <= 0) { const f = h0 > h1 ? clamp(h0 / (h0 - h1), 0, 1) : 1; return { pos: V.madd(pos, V.sub(p1, pos), f), t: t + dt * f }; }
    pos = p1; vel = v1; t += dt;
  }
  return null;
}

// HUD용 탄착선 해: 비행 중이면 미사일이 향하는 표적, 아니면 현재 GMTI 락온 표적을 중심으로 발사 방향(플레이어 → 표적)을 따라 10개 낙하 지점을 늘어놓는다
function computeSodSolution(W, P, tgt) {
  if (!P || !P.alive || typeof FA36_SOD_SPEC === 'undefined') return null;
  const st = getFa36SpState(P);
  if (!st) return null;
  const S = FA36_SOD_SPEC, D = st.sod;
  const m = (D.msl && D.msl.alive) ? D.msl : null;
  const center = m ? m.target : ((tgt && tgt.alive && tgt.pos) ? tgt.pos : null);
  if (!center) return null;
  const from = m ? m.pos : P.pos;
  const dx = center[0] - from[0], dz = center[2] - from[2], distH = Math.hypot(dx, dz);
  let fx = distH > 1 ? dx / distH : P.f[0], fz = distH > 1 ? dz / distH : P.f[2];
  const fl = Math.hypot(fx, fz) || 1;
  fx /= fl; fz /= fl;
  const offs = [];
  for (let i = 0; i < S.count; i++) offs.push((i - (S.count - 1) / 2) * S.spacingM);
  const pattern = offs.map((o) => {
    const x = center[0] + fx * o, z = center[2] + fz * o;
    return [x, terrainH(x, z), z];
  });
  return {
    tgt: m ? (m.tgt && m.tgt.alive ? m.tgt : null) : tgt, center: [center[0], terrainH(center[0], center[2]), center[2]], fwd: [fx, fz],
    distH, offs, pattern, inFlight: !!m, released: m ? m.sod.released : 0,
    inRange: distH >= S.minRangeM && distH <= S.maxRangeM,
  };
}

// SOD 발사(좌클릭): GMTI 락온 필수 · 수평 거리 4~70km · 발사 후 미사일이 단독 비행 (재장전은 발사 시점부터 30초)
function fireSod(W) {
  const P = W && W.player;
  const st = getFa36SpState(P);
  if (!st || !P.alive) return false;
  const S = FA36_SOD_SPEC, D = st.sod;
  if (P.onGround) { msg(W, '지상에서는 SOD를 발사할 수 없습니다', 1.5); return false; }
  if (D.reloadT > 0 || D.ammo <= 0) { msg(W, `SOD 재장전 중 (${Math.max(0, D.reloadT).toFixed(1)}s)`, 1.4); return false; }
  const tgt = (P.gmtiLock && P.gmtiLock.alive) ? P.gmtiLock : null;
  if (!tgt) { msg(W, 'SOD: GMTI 지상 레이더 락온 필요 (R키로 지상/해상 표적 락온)', 2.2); return false; }
  const distH = Math.hypot(tgt.pos[0] - P.pos[0], tgt.pos[2] - P.pos[2]);
  if (distH < S.minRangeM) { msg(W, `SOD: 표적이 너무 가깝습니다 (${(distH / 1000).toFixed(1)}km · 최소 ${S.minRangeM / 1000}km)`, 2.0); return false; }
  if (distH > S.maxRangeM) { msg(W, `SOD: 사거리 초과 (${(distH / 1000).toFixed(1)}km · 최대 ${S.maxRangeM / 1000}km)`, 2.0); return false; }
  triggerStealthBayOpen(P, W);
  const dir = V.norm(V.add(V.mul(P.vel, 1 / Math.max(1, V.len(P.vel))), V.mul(P.f, 0.6)));
  const m = {
    id: ++_id, type: 'sod', name: S.name, spec: S, owner: P, hp: S.hp, hpMax: S.hp, radius: S.radius, hitRadius: S.hitRadius,
    pos: V.madd(P.pos, P.u || [0, 1, 0], -1.4), vel: V.add(P.vel, V.mul(dir, 30)),
    target: tgt.pos.slice(), tgt, t: 0, alive: true, trail: [],
    sod: { idx: 0, released: 0, runId: 'sod_' + Math.round((W.t || 0) * 1000), done: false, tercomFloor: null },
  };
  if (!W.kh69s) W.kh69s = [];
  W.kh69s.push(m);
  D.msl = m; D.ammo = 0; D.reloadT = S.reloadT;
  if (W.stats) {
    W.stats.launched++;
    if (W.stats.shotsFired) W.stats.shotsFired.agm++;
  }
  call(W, `SOD AWAY — ${(distH / 1000).toFixed(1)}km`, '#ff7ad9');
  msg(W, `SOD 발사: 지형을 따라 표적 상공으로 날아가 자탄 ${S.count}발을 ${S.spacingM}m 간격으로 살포합니다 (비행 약 ${Math.round(distH / S.speed)}초 · 요격되면 살포 실패)`, 3.2);
  return true;
}

function releaseSodBomblet(W, P, m) {
  const S = FA36_SOD_SPEC, B = BOMB[S.subType], Z = m.sod;
  const rs = sodReleaseState(m);
  W.bombs.push({
    id: ++_id, type: S.subType, name: B ? B.name : 'SOD', pos: rs.pos, vel: rs.vel, mountType: 'main_bay', stationId: 'SP-FA36',
    owner: P, hp: 40, hpMax: 40, hitRadius: 1.6, t: 0, alive: true, trail: [], target: null, sodRunId: Z.runId, sodIdx: Z.idx,
  });
  Z.idx++;
  Z.released++;
  if (W.stats) {
    W.stats.bombs = (W.stats.bombs || 0) + 1;
    if (W.stats.shotsFired) W.stats.shotsFired.bomb++;
  }
}

function finishSodMissile(W, m, why, completed) {
  const Z = m.sod;
  if (!m.alive && Z.done) return;
  m.alive = false;
  Z.done = true;
  Z.why = why;
  Z.completed = !!completed;
  W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0, big: false });
  const P = m.owner;
  if (P && P.kind === 'player') {
    if (completed) call(W, `SOD DISPENSE COMPLETE — ${Z.released} AWAY`, '#7dff8a');
    else msg(W, `SOD 소멸 (${why}) · 자탄 ${Z.released}/${FA36_SOD_SPEC.count}발 살포`, 2.6);
  }
}

// SOD 미사일 비행: 지형 추종 순항 → 표적 3.5km 이내에서 살포 고도로 강하 → 표적 상공 통과 중 자탄 낙하 지점이 40m 간격으로 표적을 가로지르도록 순차 분리
function stepSodMissile(W, m, dt) {
  const S = FA36_SOD_SPEC, Z = m.sod;
  if (!m.alive || Z.done) return;
  const P = m.owner;
  m.t += dt;
  let spd = V.len(m.vel) || 1, dir = V.mul(m.vel, 1 / spd);
  spd = Math.min(S.speed, spd + S.accel * dt);
  if (m.tgt && m.tgt.alive && m.tgt.pos) m.target = m.tgt.pos.slice();   // 이동 표적 추종 (표적 소실 시 마지막 위치로 계속 비행)
  const tgtG = terrainH(m.target[0], m.target[2]);
  const tgtPos = [m.target[0], tgtG, m.target[2]];
  const dx = tgtPos[0] - m.pos[0], dz = tgtPos[2] - m.pos[2];
  const horiz = Math.hypot(dx, dz);
  const hDir = horiz > 1 ? [dx / horiz, 0, dz / horiz] : V.norm([dir[0], 0, dir[2]]);
  const terminal = horiz <= S.terminalM;

  // 지형 추종: 전방 지형 최고점 기준 고도 유지 (상승은 즉시, 하강은 완만하게) / 종말에는 살포 고도(표적 지면 +dispAglM)
  let maxTerr = Math.max(0, terrainH(m.pos[0], m.pos[2]));
  const scanTo = Math.min(horiz, terminal ? 1200 : 4500);
  for (let d = 150; d <= scanTo; d += 150) maxTerr = Math.max(maxTerr, terrainH(m.pos[0] + hDir[0] * d, m.pos[2] + hDir[2] * d));
  const rawFloor = terminal
    ? Math.max(tgtG + S.dispAglM, maxTerr + 30)
    : maxTerr + (maxTerr <= 2 ? S.seaSkimM : S.cruiseMarginM);
  if (Z.tercomFloor == null || rawFloor >= Z.tercomFloor) Z.tercomFloor = rawFloor;
  else Z.tercomFloor = Math.max(rawFloor, Z.tercomFloor - S.descendRate * 0.7 * dt);
  const altErr = Z.tercomFloor - m.pos[1];
  const vRate = altErr >= 0 ? Math.min(S.climbRate, altErr * 1.4) : Math.max(-S.descendRate, altErr * 0.5);
  const wantDir = V.norm([hDir[0], vRate / Math.max(spd, 1), hDir[2]]);
  const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
  const maxTurn = S.turn * D2R * dt;
  dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);
  m.vel = V.mul(dir, spd);
  m.pos = V.madd(m.pos, m.vel, dt);
  const gh = terrainH(m.pos[0], m.pos[2]);
  if (m.pos[1] < gh + 6) { m.pos[1] = gh + 6; if (m.vel[1] < 0) m.vel[1] = 0; }
  if (((m.t * 20) | 0) !== (((m.t - dt) * 20) | 0)) {
    m.trail.push(m.pos.slice());
    if (m.trail.length > 50) m.trail.shift();
  }

  // 살포: 지금 분리했을 때 자탄이 떨어질 지점의 진행 방향 성분이 다음 자탄의 목표 오프셋(표적 기준)에 도달하면 분리
  const vH = Math.hypot(m.vel[0], m.vel[2]) || 1;
  const fx = m.vel[0] / vH, fz = m.vel[2] / vH;
  if (terminal && Z.idx < S.count && P) {
    const imp = sodBombletImpact(m.pos, m.vel);
    if (imp) {
      const along = (imp.pos[0] - tgtPos[0]) * fx + (imp.pos[2] - tgtPos[2]) * fz;
      while (Z.idx < S.count && along >= (Z.idx - (S.count - 1) / 2) * S.spacingM) releaseSodBomblet(W, P, m);
    }
  }
  if (Z.idx >= S.count) { finishSodMissile(W, m, '완료', true); return; }
  // 표적 상공을 지나쳤는데(300m 이상) 남은 자탄이 있으면 소멸 / 시간 초과
  const passed = (m.pos[0] - tgtPos[0]) * fx + (m.pos[2] - tgtPos[2]) * fz;
  if (terminal && passed > 300) { finishSodMissile(W, m, '표적 통과', false); return; }
  if (m.t > S.life) { finishSodMissile(W, m, '연료 소진', false); }
}

function stepFa36Specials(W, P, dt) {
  const st = getFa36SpState(P);
  if (!st || !P.alive) return;
  const H = st.hpaa, HS = FA36_HPAA_SPEC, D = st.sod, S = FA36_SOD_SPEC;
  // HPAA: 격납부 2발을 모두 쏘면 재장전(reloadT 후 2발)
  if (H.reloadT > 0) {
    H.reloadT -= dt;
    if (H.reloadT <= 0) { H.reloadT = 0; H.ammo = HS.mag; call(W, 'HPAA RELOADED', '#9fe0ff'); }
  }
  // SOD: 발사한 미사일이 끝났는지 확인(요격 포함) / 재장전(발사 시점부터) / HUD용 탄착선 갱신
  if (D.msl && !D.msl.alive) {
    const Z = D.msl.sod;
    D.lastRun = { released: Z.released, why: Z.why || '요격', completed: !!Z.completed, runId: Z.runId };
    if (!Z.done) { Z.done = true; Z.why = '요격'; msg(W, `SOD 요격됨 · 자탄 ${Z.released}/${S.count}발 살포`, 2.6); D.lastRun.why = '요격'; }
    D.msl = null;
  }
  if (D.reloadT > 0) {
    D.reloadT -= dt;
    if (D.reloadT <= 0) { D.reloadT = 0; D.ammo = 1; call(W, 'SOD RELOADED', '#9fe0ff'); }
  }
  D.sol = (P.wsel === 0 && isSlotWeaponActive(P, 0, 'SOD')) ? computeSodSolution(W, P, (P.gmtiLock && P.gmtiLock.alive) ? P.gmtiLock : null) : null;
}

// ============================================================================
// XFA-33B Fenrir 특수 무장 (0번 슬롯): LSWM 장거리 충격미사일 2발 · 전량 소진 후 75초 재장전
//  사양: LSWM_SPEC (data/battlepass.js, BATTLEPASS_S5_S8_IMPLEMENTATION §9.7) · 비행·폭발은 MPBM 함수에 제원을 넘겨 재사용 (launchMpbm / stepMpbmMissile / stepMpbmBlasts)
// ============================================================================
function getLswmState(P) {
  if (!P || !P.ac || !P.ac.xfa33Lswm || typeof LSWM_SPEC === 'undefined') return null;
  if (!P.lswmSp) P.lswmSp = { ammo: LSWM_SPEC.stock, reloadT: 0 };
  return P.lswmSp;
}

function findPlayerLswmTarget(W, P) {
  return (typeof findPlayerMpbmTarget === 'function' && typeof LSWM_SPEC !== 'undefined') ? findPlayerMpbmTarget(W, P, LSWM_SPEC) : null;
}

function fireLswm(W) {
  const P = W && W.player;
  const st = getLswmState(P);
  if (!st || !P.alive) return false;
  const S = LSWM_SPEC;
  if (st.ammo <= 0) { msg(W, `${S.name} 재장전 중 (${Math.max(0, st.reloadT).toFixed(1)}s)`, 1.5); return false; }
  if (P.onGround) { msg(W, '지상에서는 발사 불가', 1.5); return false; }
  // 유도 표적: (1) 레이더 선택 표적, (2) 전방 55° · 62km 이내 가장 가까운 공중·지상 표적, (3) 맵 좌표, (4) 전방 지면 지점
  let tgtE = findPlayerLswmTarget(W, P), tgtPt = null;
  if (tgtE && typeof isIepwsRearBlocked === 'function' && isIepwsRearBlocked(P.pos, tgtE)) {
    msg(W, 'LSWM 유도 불가: 적 IEPWS 후방 방어막이 락온을 차단 중입니다 — 정면에서 발사하십시오', 2.4);
    return false;
  }
  if (!tgtE && P.kh29Pt) tgtPt = P.kh29Pt.slice();
  if (!tgtE && !tgtPt) tgtPt = agmPoint(P.pos, P.seekDir || P.f, 24000) || V.madd(P.pos, P.seekDir || P.f, 12000);
  triggerStealthBayOpen(P, W);
  st.ammo--;
  if (st.ammo <= 0) st.reloadT = S.reloadT;
  launchMpbm(W, P, tgtE, tgtPt, false, S);
  if (typeof noteCamoFired === 'function') noteCamoFired(W, P);
  call(W, 'LSWM AWAY — SHOCKWAVE MISSILE!', '#ff7a3c');
  msg(W, `${S.name} 발사! (속도 ${S.speed}m/s 유지 · 사거리 ${(S.range / 1000).toFixed(0)}km · 반경 ${S.blastRadius}m 광역 충격파)`, 3.0);
  return true;
}

function stepXfa33Specials(W, P, dt) {
  const st = getLswmState(P);
  if (!st || !P.alive) return;
  if (st.ammo <= 0 && st.reloadT > 0) {
    st.reloadT -= dt;
    if (st.reloadT <= 0) {
      st.reloadT = 0;
      st.ammo = LSWM_SPEC.stock;
      call(W, `LSWM RELOADED (${st.ammo}/${LSWM_SPEC.stock})`, '#9fe0ff');
    }
  }
}

// ============================================================================
// EA-36 Barricader 특수 장비 (0번 슬롯 순환): IEWS 통합 전자전 체계 / 4AAM 4표적 동시 교전 (AIM-120D)
//  사양: IEWS_SPEC · EA36_AAM4_SPEC (data/battlepass.js, BATTLEPASS_S5_S8_IMPLEMENTATION §5.4 · §9.8)
//  - IEWS 가동 중: findActiveJammerSource(sensors.js)가 플레이어를 반경 50km 'IEWS' 재머로, updatePlayerEwRadarEffects가 ESM 원천으로 본다
//    P.ewMode = 'IEWS' · P.jamT = 남은 시간(멀티 ewJamming 미러 · HUD ECM 줄) · 종료 시 ESM / 0으로 복귀
//  - 4AAM: 레이더 추적 표적 최대 4기(중복 없음)에 1발씩 0.22초 간격 · 탄은 ea36Sp.aam4(복부창 4발, 19초/발 순차 재충전) · 일반 P.st 재고 미소모
// ============================================================================
function getEa36SpState(P) {
  if (!P || !P.ac || !P.ac.ea36Specials || typeof IEWS_SPEC === 'undefined' || typeof EA36_AAM4_SPEC === 'undefined') return null;
  if (!P.ea36Sp) {
    P.ea36Sp = {
      iews: { t: 0, ready: Array(IEWS_SPEC.charges).fill(0), uses: 0 },
      aam4: { ammo: EA36_AAM4_SPEC.mag, regenT: -1, queue: [], lastTargets: [] },
    };
  }
  return P.ea36Sp;
}

function isIewsActive(P) {
  return !!(P && P.alive && P.ea36Sp && P.ea36Sp.iews && P.ea36Sp.iews.t > 0);
}

// 사용 가능한 IEWS 충전 수 (재사용 대기가 끝난 회차)
function getIewsReadyCount(W, P) {
  const st = getEa36SpState(P);
  if (!st) return 0;
  const t = (W && W.t) || 0;
  return st.iews.ready.filter((r) => t >= r).length;
}

// J키 / 0번 슬롯 IEWS 발사: 90초 가동 · 충전 1회 소모 · 해당 충전은 가동 종료 60초 후 다시 준비
function startIews(W) {
  const P = W && W.player;
  const st = getEa36SpState(P);
  if (!st || !P.alive) return false;
  const S = IEWS_SPEC, I = st.iews;
  if (I.t > 0) { msg(W, `IEWS 가동 중 (${I.t.toFixed(0)}s 남음 · 반경 ${(S.range / 1000).toFixed(0)}km ECM + ESM)`, 1.5); return false; }
  const k = I.ready.findIndex((r) => W.t >= r);
  if (k < 0) { msg(W, `IEWS 재충전 대기 중 (${(Math.min(...I.ready) - W.t).toFixed(1)}s)`, 1.5); return false; }
  I.ready[k] = W.t + S.duration + S.cooldown;
  I.t = S.duration;
  I.uses++;
  P.ewMode = 'IEWS';
  P.jamT = I.t;
  if (typeof beep === 'function') beep(760, 0.09, 0.035);
  call(W, `IEWS ACTIVE — ECM + ESM ${S.duration}s / ${(S.range / 1000).toFixed(0)}km`, '#55d8ff');
  msg(W, `IEWS 가동! ${S.duration}초 동안 반경 ${(S.range / 1000).toFixed(0)}km 적의 락온·레이더 미사일 유도 저하 + 아군 레이더 탐지거리 +22% · 아군 미사일 유도 강화 (남은 충전 ${getIewsReadyCount(W, P)}/${S.charges})`, 3.4);
  return true;
}

function endIews(W, P) {
  const st = P && P.ea36Sp;
  if (!st) return;
  st.iews.t = 0;
  if (P.ewMode === 'IEWS') P.ewMode = 'ESM';
  P.jamT = 0;
  if (W && typeof call === 'function') call(W, 'IEWS OFF', '#9fb6c8');
}

// 4AAM 표적: 레이더 추적(나이 3초 이내) 적기 중 AIM-120D 사거리 안 · 스텔스/IEPWS 차단 제외 · 같은 표적 중복 없음
//  우선순위: 선택 표적(R.tgt) → TWS 지정 순서 → 격추 직전 아닌 표적 → 가까운 순 (getTwsSalvoTargets와 같은 순서)
function getAam4Targets(W, P, maxN) {
  if (!P || !P.alive || !P.radar || !P.ac || P.ac.noRadar || P.radar.sensor === 'OFF' || P.radar.sensor === 'IRST') return [];
  const S = EA36_AAM4_SPEC, R = P.radar;
  const maxR = (typeof maxLaunchRange === 'function') ? maxLaunchRange(S.key, P.pos[1], P) : 95000;
  const pinned = Array.isArray(P.twsPinnedIds) ? P.twsPinnedIds : [];
  const seen = new Set();
  const cands = [];
  for (const id in R.tracks) {
    const tr = R.tracks[id];
    if (!tr || !tr.e || !tr.e.alive || !tr.e.pos || tr.age > 3.0) continue;
    const e = tr.e;
    if (seen.has(e) || e.side === 0 || e.friendly) continue;
    if ((typeof isStealthBlocked === 'function' && isStealthBlocked(P, e, false)) || (typeof isIepwsRearBlocked === 'function' && isIepwsRearBlocked(P.pos, e))) continue;
    const d = V.dist(P.pos, e.pos);
    if (d > maxR) continue;
    seen.add(e);
    const pinIdx = pinned.indexOf(e.id);
    cands.push({ e, d, primary: e.id === R.tgt ? 0 : 1, pinRank: pinIdx >= 0 ? pinIdx : 99, crippled: (typeof isAirTargetCrippled === 'function' && isAirTargetCrippled(e)) ? 1 : 0 });
  }
  cands.sort((a, b) => (a.primary - b.primary) || (a.pinRank - b.pinRank) || (a.crippled - b.crippled) || (a.d - b.d));
  return cands.slice(0, Math.max(0, maxN | 0)).map((c) => c.e);
}

function launchAam4Round(W, P, tgt) {
  const st = P && P.ea36Sp;
  if (!st || !tgt || !tgt.alive) return null;
  const A = st.aam4, S = EA36_AAM4_SPEC;
  if (A.ammo <= 0) return null;
  A.ammo--;
  // 복부 대형창(IB-C) 사출: 일반 ARH 파일런 재고(consumePylonStore)를 쓰지 않는다
  P._slot0LaunchStation = S.stationId;
  let m = null;
  try { m = launch(W, P, S.key, tgt); } finally { P._slot0LaunchStation = null; }
  if (m) m.aam4 = true;
  if (!(A.regenT > 0)) A.regenT = S.regenT;
  return m;
}

// 0번 슬롯 4AAM 발사: 표적 n기(<= 남은 탄 · 4)에 1발씩 · 첫 발 즉시 + 나머지 0.22초 간격 대기열
function fire4aam(W) {
  const P = W && W.player;
  const st = getEa36SpState(P);
  if (!st || !P.alive || typeof WPN === 'undefined' || !WPN[EA36_AAM4_SPEC.key]) return false;
  const S = EA36_AAM4_SPEC, A = st.aam4;
  if (A.queue.length) return false;
  if (A.ammo <= 0) { msg(W, `4AAM 재충전 중 (+1 ${Math.max(0, A.regenT).toFixed(1)}s)`, 1.4); return false; }
  if (P.ac.noRadar || !P.radar || P.radar.sensor === 'OFF' || P.radar.sensor === 'IRST') { msg(W, '4AAM: 레이더 ON 필요 (I키)', 1.6); return false; }
  const tgts = getAam4Targets(W, P, Math.min(S.maxTargets, A.ammo));
  if (!tgts.length) { msg(W, 'NO TARGET', 1.5); return false; }
  triggerStealthBayOpen(P, W);
  launchAam4Round(W, P, tgts[0]);
  for (let i = 1; i < tgts.length; i++) A.queue.push({ tgt: tgts[i], delay: S.salvoGap * i });
  A.lastTargets = tgts.slice();
  call(W, `FOX THREE ×${tgts.length} (4AAM)`, '#5cf');
  msg(W, `4AAM 다표적 동시 교전: ${tgts.length}개 표적에 AIM-120D 1발씩 순차 발사${A.ammo - A.queue.length > 0 ? ` · ${A.ammo - A.queue.length}발 보존` : ''}`, 2.4);
  return true;
}

function stepEa36Specials(W, P, dt) {
  const st = getEa36SpState(P);
  if (!st) return;
  const I = st.iews, A = st.aam4, S = EA36_AAM4_SPEC;
  if (!P.alive) { if (I.t > 0) endIews(W, P); A.queue = []; return; }
  // IEWS 가동 시간
  if (I.t > 0) {
    I.t = Math.max(0, I.t - dt);
    P.ewMode = 'IEWS';
    P.jamT = I.t;
    if (I.t <= 0) endIews(W, P);
  }
  // 4AAM 순차 발사 대기열 (표적이 그 사이 격추되면 그 탄은 보존)
  if (A.queue.length) {
    for (const q of A.queue) q.delay -= dt;
    while (A.queue.length && A.queue[0].delay <= 0) {
      const q = A.queue.shift();
      if (q.tgt && q.tgt.alive) launchAam4Round(W, P, q.tgt);
    }
  }
  // 다크파이어식 순차 재충전: 19초마다 1발
  if (A.ammo < S.mag) {
    if (!(A.regenT > 0)) A.regenT = S.regenT;
    A.regenT -= dt;
    if (A.regenT <= 0) {
      A.ammo = Math.min(S.mag, A.ammo + 1);
      A.regenT = A.ammo < S.mag ? S.regenT : -1;
      call(W, `4AAM +1 (${A.ammo}/${S.mag})`, '#7dff8a');
    }
  } else {
    A.regenT = -1;
  }
}

// ============================================================================
// XFA-33A Fenrir 특수 장비 (0번 슬롯): HPM 마이크로파탄 — 완전 발사 후 망각(fire-and-forget) ARH 유도탄 · 표적 항공기에 부착해 12초간 엔진 정지 + 화상
//  사양: HPM_SPEC · WPN.hpm (data/battlepass.js, §9.6 개정) · 송신기 규칙은 광학 위장과 같다(getCamoTransmitterStatus, 40km)
//  - 발사(fireHpm): 레이더 표적(STT 락 > 선택 트랙)의 적 항공기 1기 · 1회 조작에 1발 · 일반 ARH 파이프라인(launch → stepMissile)이라 채프·노치·재밍·지형 규칙이 AIM-120과 같다
//    탄창 2발을 모두 쓰면 reloadT(40초) 뒤 2발 재장전 (HPAA 방식)
//  - 발사 후 망각: WPN.hpm.pit = 30km(>= 최대 발사 거리 25km)이고 hpmArmFireAndForget이 발사 순간 m.pit = true로 능동 시커를 켠다.
//    stepMissile의 발사기 의존 구간(!m.pit: 중간유도 m.fresh/cutNow/hold/blind/reacq · linkFresh · 발사기 STT)은 통째로 건너뛰므로 발사기가 락을 놓거나
//    레이더를 끄거나 기수를 돌려도 유도는 끊기지 않는다. 노치·채프 뒤 재탐색(reacq)도 발사기 정보를 쓰지 않는 자체 시커 탐색이다.
//  - 부착(hpmTryAttach / hpmAttach): 시커가 잡고 있는 적 항공기(m.tgt, 채프에 속았으면 부착 불가)와 hpmAttachR(150m) 이내가 되면 폭발 없이 기체에 붙는다.
//    부착한 미사일은 W.missiles에 남지만(m.hpmAttached) stepMissile 맨 앞에서 hpmStepAttached로 분기해 일반 유도 · 피격 · 지면 충돌 · 연료 소진 처리를 하지 않는다.
//    표적 기체 기준 오른쪽 35 · 위 12 · 뒤 45m(약 55m) 편대 위치를 시간상수 0.2초로 따라가며 속도는 표적과 같다
//  - 부착 중 효과(attachT 12초, 실제 dt 기준): 엔진 정지 유지(hpmFlameoutT 갱신 → 해제 뒤 기존 3.5초 스풀업) · 부위 화상 초당 burnFracPerSec x 부위 최대 내구
//    (엔진 · 동체 · 주익 · 레이돔, 조종석 · 컴퓨터 제외) · 1초마다 발화 판정 · 엔진 열손상(engThermalDmg)은 부착 시작 때 1회
//      AI: unit.hpmFlameoutT / hpmSpoolT를 flyAI(escort) · aiBomber가 읽는다 / 플레이어(적 HPM 피격): engFuelCut + engSpoolT를 재사용(core.js stepPlayer가 해제)
//      원격 플레이어 · 서버 관리 호위기 · 부위 시스템이 없는 특수기: 직접 피해만 약 1초마다 합쳐 hurt() → hit claim (열 · 발화 · 엔진 정지는 피격자 클라이언트 상태)
//  - 대응: ① 부착탄 HP(missileHp 70)를 기총탄이 맞히면 격추(hpmBulletHit, stepBullet) ② 표적이 shakeG(8G) 이상 부하를 누적 shakeT(2.0초) 버티면 떨어져 나감
//    (플레이어는 P.G, AI · 원격은 속도 변화에서 유도한 비력 부하 · 0.12초 지수 평활) ③ 부착 중 채프 · 플레어는 무효 ④ 표적이 격추되면 미사일도 사라진다
//  - 피격자 쪽 경고 없음 [확정]: AI 대상 경로는 call/msg를 쓰지 않고, 부착탄은 RWR · MAWS · 경보음 목록에서 빠지며(hpmAttached), 멀티 hit:confirmed 'HIT BY' 알림도 HPM 라벨은 생략한다 (isHpmLabel)
// ============================================================================
function getHpmState(P) {
  if (!P || !P.ac || !P.ac.xfa33Hpm || typeof HPM_SPEC === 'undefined') return null;
  if (!P.hpmSp) P.hpmSp = { ammo: HPM_SPEC.mag, reloadT: 0, tx: null };
  return P.hpmSp;
}

function isHpmLabel(label) {
  return typeof HPM_SPEC !== 'undefined' && String(label || '').indexOf(HPM_SPEC.hitLabel) >= 0;
}

function isHpmAirTarget(e, W) {
  if (!e || !e.alive || !e.pos) return false;
  if (e.isSurface || e.friendly || e.side === 0) return false;
  if (W && W.mpTeam && e.mpBotTeam && e.mpBotTeam === W.mpTeam) return false;       // 멀티: 아군 팀 AI 봇 제외
  if (W && W.mpTeam && e.mpEscortTeam && e.mpEscortTeam === W.mpTeam) return false;   // 멀티: 아군 서버 관리 호위기 제외
  if (e.isAasPart || e.isSubPart || e.isXanxusPart || e.isChandelierPart || e.isStonehengePart) return false;
  return e.kind === 'escort' || e.kind === 'bomber';
}

// 발사 표적: STT 락 표적 > 레이더 선택 트랙(3초 이내 갱신) — 항공기만 (지상 · 미사일 · 아군 제외)
function findPlayerHpmTarget(W, P) {
  if (!P || !P.alive || !P.radar || (P.ac && P.ac.noRadar)) return null;
  const stt = (typeof sttLockedTarget === 'function') ? sttLockedTarget(P) : null;
  if (stt && isHpmAirTarget(stt, W)) return stt;
  const R = P.radar;
  const tr = (R.tgt != null && R.tracks) ? R.tracks[R.tgt] : null;
  if (tr && tr.e && tr.age <= 3.0 && isHpmAirTarget(tr.e, W)) return tr.e;
  return null;
}

// 이 플레이어가 쏜 HPM 중 지금 기체에 부착해 있는 미사일 목록 (HUD · 무장 목록 'ATT' 표시용)
function getPlayerHpmAttached(W, P) {
  const out = [];
  const L = W && W.hpmAtt;
  if (!L) return out;
  for (const m of L) if (m && m.alive && m.hpmAttached && m.owner === P) out.push(m);
  return out;
}

// 발사 후 망각: 발사 순간 능동 시커를 켜고(m.pit) 표적을 시커에 못박는다 — 이후 발사기 정보(락 · 레이더 · 기수 방향)는 유도에 쓰이지 않는다
function hpmArmFireAndForget(m, tgt) {
  if (!m || !tgt) return;
  m.hpm = true; m.fnf = true;
  m.pit = true; m.reacq = false; m.hold = false; m.insMode = false;
  m.tgt = tgt; m.orig = tgt;
  m.est = { pos: tgt.pos.slice(), vel: (tgt.vel || [0, 0, 0]).slice() };
}

// 0번 슬롯 HPM 발사: 송신기 40km · 레이더 표적 · 사거리 25km · 시커 시야 · 탄창 확인 후 마이크로파탄 1발
function fireHpm(W) {
  const P = W && W.player;
  const st = getHpmState(P);
  if (!st || !P.alive || typeof WPN === 'undefined' || !WPN.hpm) return false;
  const S = HPM_SPEC;
  if (P.onGround) { msg(W, '지상에서는 HPM을 발사할 수 없습니다', 1.5); return false; }
  if (st.ammo <= 0) { msg(W, `HPM 재장전 중 (${Math.max(0, st.reloadT).toFixed(1)}s)`, 1.5); return false; }
  const tx = (typeof getCamoTransmitterStatus === 'function') ? getCamoTransmitterStatus(W, P) : { ok: false, reason: '송신기 없음' };
  st.tx = tx;
  if (!tx.ok) { msg(W, `HPM 사용 불가 — ${tx.reason}`, 2.2); return false; }
  const tgt = findPlayerHpmTarget(W, P);
  if (!tgt) { msg(W, 'HPM: 레이더 표적 필요 — R키로 적 항공기를 추적하세요', 1.8); return false; }
  const d = V.dist(tgt.pos, P.pos);
  if (d > S.range) { msg(W, `HPM: 사거리 초과 (${(d / 1000).toFixed(1)}km · 최대 ${(S.range / 1000).toFixed(0)}km)`, 1.8); return false; }
  if (typeof isIepwsRearBlocked === 'function' && isIepwsRearBlocked(P.pos, tgt)) { msg(W, 'HPM: 적 IEPWS 후방 방어막이 락온을 차단 중입니다 — 정면에서 발사하십시오', 2.2); return false; }
  if (typeof isStealthBlocked === 'function' && isStealthBlocked(P, tgt, typeof isStt === 'function' && isStt(P, tgt.id))) { if (typeof stealthLockMsg === 'function') stealthLockMsg(W, tgt); return false; }
  // 시커 시야: 능동 시커가 발사 순간부터 켜지므로 표적이 발사 방향(기체 속도 방향) 기준 시야 안에 있어야 한다
  const heading = V.len(P.vel || [0, 0, 0]) > 30 ? V.norm(P.vel) : P.f;
  const offDeg = V.angle(V.sub(tgt.pos, P.pos), heading) / D2R;
  if (offDeg > S.launchConeDeg) { msg(W, `HPM: 표적이 시커 시야 밖입니다 (${offDeg.toFixed(0)}° · 최대 ${S.launchConeDeg}°) — 기수를 표적 쪽으로 돌리세요`, 2.0); return false; }
  st.ammo--;
  if (st.ammo <= 0) st.reloadT = S.reloadT;
  // 특수 격납부(SP-XFA33A)에서 사출: 일반 ARH 파일런 재고(consumePylonStore)를 쓰지 않는다
  P._slot0LaunchStation = 'SP-XFA33A';
  let m = null;
  try { m = launch(W, P, S.key, tgt); } finally { P._slot0LaunchStation = null; }
  if (m) hpmArmFireAndForget(m, tgt);
  call(W, 'FOX THREE (HPM)', '#c9a2ff');
  msg(W, `HPM 마이크로파탄 발사 — ${(d / 1000).toFixed(1)}km · 발사 후 락 유지 불필요 · 표적 ${S.attachR}m 이내에서 부착해 ${S.attachT.toFixed(0)}초 (잔여 ${st.ammo}/${S.mag})`, 2.8);
  return true;
}

// 매 프레임: 재장전 · HUD용 송신기 상태 (HPM 선택 중에만 갱신)
function stepPlayerHpm(W, P, dt) {
  const st = getHpmState(P);
  if (!st) return;
  if (st.ammo <= 0 && st.reloadT > 0) {
    st.reloadT -= dt;
    if (st.reloadT <= 0) {
      st.reloadT = 0;
      st.ammo = HPM_SPEC.mag;
      if (P.alive) call(W, `HPM RELOADED (${st.ammo}/${HPM_SPEC.mag})`, '#9fe0ff');
    }
  }
  if (P.alive && P.wsel === 0 && typeof isSlotWeaponActive === 'function' && isSlotWeaponActive(P, 0, 'HPM') && typeof getCamoTransmitterStatus === 'function') {
    st.tx = getCamoTransmitterStatus(W, P);
  }
}

// 엔진 열손상(engThermalDmg {L,R,...}): 추력 x0.85 · AB 봉인 — 플레이어 thrustAt(core.js) · AI flyAI(ai.js)가 읽는다
function applyHpmEngineDegrade(A, slotKey) {
  if (!A.engThermalDmg) A.engThermalDmg = { L: null, R: null };
  if (A.engThermalDmg[slotKey]) return false;
  A.engThermalDmg[slotKey] = { fireSec: 0, severity: 0.15, thrustMul: HPM_SPEC.engThrustMul, fuelMul: 1.0, vibAmp: 0, abLocked: !!HPM_SPEC.engAbLock, src: 'HPM' };
  return true;
}

// AI 호위기 · 폭격기의 부위 손상 마무리: 기체 HP를 부위에서 다시 계산하고 치명 부위가 완파되면 격추 (applyAirSubsystemHit 말미와 같은 규칙)
function hpmFinishAirDamage(W, A, label) {
  const sys = A.subsys;
  if (!sys || !A.alive) return;
  updateAirSubsysState(A);
  const ac = (typeof resolveAirAcSpec === 'function') ? resolveAirAcSpec(A) : A.ac;
  const isRaven = !!((ac && ac.key === 'adf11f') || A.model === 'adf11f' || A.ace === 'adf11f');
  const baseHp = Math.max(85, A.hpMax || A.hp || 100);
  const coreRem = isRaven ? (1 - sys.fuselage.ratio) : Math.min(1 - sys.fuselage.ratio, 1 - sys.cockpit.ratio);
  A.hp = Math.max(1, Math.round((A.hpMax || baseHp) * coreRem));
  if ((!isRaven && sys.cockpit.dead) || sys.fuselage.dead || (sys.wingL.dead && sys.wingR.dead)) {
    A.hp = 0;
    killAc(W, A, `${label} — 마이크로파 화상 격추`);
  }
}

// 부위 시스템을 쓰는 로컬 AI(호위기 · 폭격기)인가 — 아니면(원격 플레이어 · 서버 관리 호위기 · 특수기) 직접 피해 경로
function hpmUsesLocalSubsys(A) {
  return !(A.isRemotePlayer || A.mpEscortId || !(typeof usesAirSubsys === 'function' && usesAirSubsys(A)));
}

function hpmIsSingleEngine(A) {
  const ac = (typeof resolveAirAcSpec === 'function') ? resolveAirAcSpec(A) : A.ac;
  return !!(A.kind !== 'bomber' && !A.isX40 && ac && typeof isSingleEngineAc === 'function' && isSingleEngineAc(ac, A));
}

// AI 로컬 표적의 화상 한 틱: 엔진 · 동체 · 주익 · 레이돔에 부위 최대 내구 x burnFracPerSec x dt (조종석 · 컴퓨터는 직접 피해 없음). 반환: 이번 틱 HP 손실
//  피격자에게 call/msg를 보내지 않는다 (경고 없음 [확정])
function hpmBurnTickAi(W, A, dt, cred) {
  const S = HPM_SPEC;
  const sys = (typeof initAirSubsystems === 'function') ? initAirSubsystems(A) : null;
  if (!sys || !A.alive) return 0;
  const singleEng = hpmIsSingleEngine(A);
  const parts = singleEng ? ['engL', 'fuselage', 'wingL', 'wingR', 'radome'] : ['engL', 'engR', 'fuselage', 'wingL', 'wingR', 'radome'];
  const before = A.hp;
  for (const k of parts) {
    const pt = sys[k];
    if (!pt || pt.dead) continue;
    addAirSubsysDmg(W, A, k, pt.max * S.burnFracPerSec * dt);
  }
  if (cred) A.cred = cred;
  hpmFinishAirDamage(W, A, S.hitLabel);
  return Math.max(0, before - (A.alive ? A.hp : 0));
}

// AI 로컬 표적의 발화 판정(1초마다): 이미 불타는 부위는 건너뛴다. AIR_FIRE_SPEC.partIgnitionMul이 tryIgnitePart 안에서 곱해지므로 최종 확률(S.igniteRoll)을 배율로 나눠 넘긴다
function hpmIgniteRollAi(W, A, shooter) {
  const S = HPM_SPEC;
  const sys = A.subsys;
  const fires = [];
  if (!sys || typeof tryIgnitePart !== 'function') return fires;
  const mulT = (typeof AIR_FIRE_SPEC !== 'undefined' && AIR_FIRE_SPEC.partIgnitionMul) || {};
  const singleEng = hpmIsSingleEngine(A);
  const baseP = { engL: S.igniteRoll.engine, engR: S.igniteRoll.engine, fuselage: S.igniteRoll.fuselage, wingL: S.igniteRoll.wing, wingR: S.igniteRoll.wing };
  for (const k of Object.keys(baseP)) {
    if (!A.alive || (singleEng && k === 'engR')) continue;
    const pt = sys[k];
    if (!pt || pt.dead) continue;
    if (sys.fires && sys.fires[k] && sys.fires[k].active) continue;
    if (tryIgnitePart(W, A, k, baseP[k] / (mulT[k] || 1), 1, shooter || null, false)) fires.push(k);
  }
  return fires;
}

// 플레이어(적 HPM 피격, 멀티 원격 미사일의 복제 부착): 엔진 연료 차단(engFuelCut)으로 추력·AB를 끊고 hpmFlameoutT가 소진되면 자동 재시동(engSpoolT = spoolT)
//  직접 피해는 슈터 쪽 hit claim이 서버 권위로 보내므로 여기서는 비피해 효과(엔진 정지 · 열손상 · 발화)만 적용한다. 매 프레임 호출해도 안전하다(이미 끊긴 엔진은 건드리지 않음)
function hpmCutPlayerEngines(P) {
  if (!P || !P.alive) return;
  if (!P.engFuelCut) P.engFuelCut = { L: false, R: false };
  if (!P.engExtinguished) P.engExtinguished = { L: false, R: false };
  if (!P.engExploded) P.engExploded = { L: false, R: false };
  if (!P.engSpoolT) P.engSpoolT = { L: 0, R: 0 };
  const slots = (typeof getEngineSlotKeys === 'function') ? getEngineSlotKeys(P) : ['L', 'R'];
  const mine = P.hpmCutSlots || (P.hpmCutSlots = []);
  for (const sk of slots) {
    if (!P.engFuelCut[sk] && !P.engExtinguished[sk] && !P.engExploded[sk]) {
      P.engFuelCut[sk] = true;
      P.engSpoolT[sk] = 0;
      if (mine.indexOf(sk) < 0) mine.push(sk);
    }
    applyHpmEngineDegrade(P, sk);
  }
  P.hpmFlameoutT = Math.max(P.hpmFlameoutT || 0, HPM_SPEC.flameoutHoldT);
}

// 플레이어 발화 판정(1초마다): 엔진 · 동체 · 주익 — 이미 불타는 부위는 건너뛴다
function hpmIgniteRollPlayer(W, P, shooter) {
  const S = HPM_SPEC;
  const fires = [];
  if (!P || !P.alive || typeof tryIgnitePart !== 'function') return fires;
  const mulT = (typeof AIR_FIRE_SPEC !== 'undefined' && AIR_FIRE_SPEC.partIgnitionMul) || {};
  const burning = (pk) => !!(P.subsys && P.subsys.fires && P.subsys.fires[pk] && P.subsys.fires[pk].active);
  const slots = (typeof getEngineSlotKeys === 'function') ? getEngineSlotKeys(P) : ['L', 'R'];
  for (const sk of slots) {
    const pk = (typeof engSlotToPartKey === 'function') ? engSlotToPartKey(sk) : (sk === 'L' ? 'engL' : 'engR');
    if (burning(pk)) continue;
    if (tryIgnitePart(W, P, pk, S.igniteRoll.engine / (mulT.engL || 1), 1, shooter || null, true)) fires.push(pk);
  }
  if (!burning('fuselage') && tryIgnitePart(W, P, 'fuselage', S.igniteRoll.fuselage / (mulT.fuselage || 1), 1, shooter || null, true)) fires.push('fuselage');
  for (const wk of ['wingL', 'wingR']) if (!burning(wk) && tryIgnitePart(W, P, wk, S.igniteRoll.wing / (mulT[wk] || 1), 1, shooter || null, true)) fires.push(wk);
  return fires;
}

// 플레이어 엔진 정지 해제(core.js stepPlayer가 flameoutT 소진 시 호출): 우리가 끊은 엔진만 연료를 다시 공급하고 스풀업 시간을 준다
function endHpmFlameoutPlayer(P) {
  const spool = HPM_SPEC.spoolT || (typeof AIR_FIRE_SPEC !== 'undefined' && AIR_FIRE_SPEC.extinguisherSpoolRestartSec) || 3.5;
  const mine = P.hpmCutSlots || [];
  for (const sk of mine) {
    if (P.engFuelCut && P.engFuelCut[sk]) {
      P.engFuelCut[sk] = false;
      if (P.engSpoolT) P.engSpoolT[sk] = spool;
    }
  }
  P.hpmCutSlots = [];
}

// 부착 기준축: 표적 기체의 f/r/u (없으면 속도 방향에서 유도)
function hpmFormationBasis(A) {
  let f = A.f, r = A.r, u = A.u;
  if (!f || !r || !u) {
    const v = A.vel || [0, 0, 1];
    f = V.len(v) > 1 ? V.norm(v) : [0, 0, 1];
    r = V.cross([0, 1, 0], f);
    r = V.len(r) > 0.01 ? V.norm(r) : [1, 0, 0];
    u = V.cross(f, r);
  }
  return { f, r, u };
}

// 표적 기준 편대 위치: 오른쪽 attachOff.r · 위 attachOff.u · 뒤 attachOff.f(음수) — 약 55m
function hpmFormationPos(A) {
  const b = hpmFormationBasis(A), o = HPM_SPEC.attachOff;
  return [
    A.pos[0] + b.r[0] * o.r + b.u[0] * o.u + b.f[0] * o.f,
    A.pos[1] + b.r[1] * o.r + b.u[1] * o.u + b.f[1] * o.f,
    A.pos[2] + b.r[2] * o.r + b.u[2] * o.u + b.f[2] * o.f,
  ];
}

// 부착 시도(stepMissile이 이동 직후 호출): 시커가 잡은 적 항공기(m.tgt)가 hpmAttachR 이내면 부착 → true (stepMissile은 즉시 반환)
//  pool = stepMissile의 적 풀(플레이어 미사일은 적 호위기·폭격기, 적/원격 미사일은 플레이어 쪽). 채프에 속았거나 유도를 잃은 미사일은 부착하지 못한다
function hpmTryAttach(W, m, pool) {
  if (m.hpmAttached || m.lost || !m.alive) return false;
  const T = m.tgt;
  if (!T || !T.alive || !T.pos || T === m.owner || T.friendly) return false;
  if (pool.indexOf(T) < 0) return false;
  const fromPlayer = !!(m.owner && m.owner.kind === 'player' && !m._fromRemote);
  if (fromPlayer) { if (!isHpmAirTarget(T, W)) return false; }
  else if (T !== W.player) return false;
  const R = (m.w && m.w.hpmAttachR) || HPM_SPEC.attachR;
  if (V.dist(m.pos, T.pos) > R) return false;
  hpmAttach(W, m, T);
  return true;
}

function hpmRingFx(W, pos, dur, r0, r1, col) {
  if (W.fx && W.fx.length < 480) W.fx.push({ type: 'sigSnap', pos: pos.slice(), t: 0, dur, r0, r1, col });
}

// 부착 시작: 상태 생성 · 작은 보라 링 · 엔진 열손상(1회) · 엔진 정지 시작 · 슈터 알림
function hpmAttach(W, m, A) {
  const S = HPM_SPEC;
  const owner = m.owner;
  const fromPlayer = !!(owner && owner.kind === 'player' && !m._fromRemote);
  const mode = A.kind === 'player' ? 'player' : (hpmUsesLocalSubsys(A) ? 'ai' : 'direct');
  m.hpmAttached = {
    tgt: A, t: 0, mode, fromPlayer,
    cred: fromPlayer ? { by: 'player', type: 'hpm' } : null,
    burnAcc: 0, rollAcc: 0, hurtAcc: 0, pv: A.vel ? A.vel.slice() : null, lastPos: A.pos.slice(), gSm: 1, shakeT: 0, dmgHp: 0,
  };
  m.hp = S.missileHp; m.hitRadius = S.bulletHitR;
  m.tgt = A; m.orig = A;
  m.lost = false; m.radiating = false; m.burning = false; m.thrustN = 0; m.tvcActive = false; m.reacq = false; m.la = 0;
  m.trail = [];
  if (A.vel) m.vel = A.vel.slice();
  W.hpmAtt = (W.hpmAtt || []).filter((x) => x && x.alive);
  W.hpmAtt.push(m);
  hpmRingFx(W, m.pos, 0.5, 5, 45, [200, 150, 255]);
  if (mode === 'player') {
    hpmCutPlayerEngines(A);
  } else if (mode === 'ai') {
    if (typeof initAirSubsystems === 'function') initAirSubsystems(A);
    applyHpmEngineDegrade(A, 'L');
    if (!hpmIsSingleEngine(A)) applyHpmEngineDegrade(A, 'R');
    A.hpmFlameoutT = Math.max(A.hpmFlameoutT || 0, S.flameoutHoldT);
    A.hpmSpoolT = 0;
    if (fromPlayer) A.cred = m.hpmAttached.cred;
  }
  if (fromPlayer) {
    call(W, 'HPM ATTACHED', '#c9a2ff');
    msg(W, `HPM 부착 — ${A.callsign || A.name || (A.kind === 'bomber' ? '폭격기' : '호위기')} · ${S.attachT.toFixed(0)}초간 엔진 정지 + 화상`, 2.6);
    if (W.stats && W.stats.hits) W.stats.hits.aam++;
    if (typeof recordHitFeedback === 'function') recordHitFeedback(W, { kill: false });
  }
}

// 표적이 받는 비력 부하(G): 플레이어는 P.G, 그 밖(AI · 원격)은 속도 변화에서 유도한 속도 수직 성분 비력(중력 보상 +1G 포함)을 0.12초 지수 평활
function hpmSampleLoadG(A, st, dt) {
  const S = HPM_SPEC;
  let g = null;
  if (A.kind === 'player' && Number.isFinite(A.G)) g = Math.abs(A.G);
  else if (A.vel && st.pv && dt > 1e-6) {
    const ax = (A.vel[0] - st.pv[0]) / dt, ay = (A.vel[1] - st.pv[1]) / dt + G0, az = (A.vel[2] - st.pv[2]) / dt;
    const sp = V.len(A.vel);
    if (sp > 20) {
      const vx = A.vel[0] / sp, vy = A.vel[1] / sp, vz = A.vel[2] / sp;
      const along = ax * vx + ay * vy + az * vz;
      const perp2 = ax * ax + ay * ay + az * az - along * along;
      g = Math.sqrt(Math.max(0, perp2)) / G0;
    }
  }
  st.pv = A.vel ? A.vel.slice() : null;
  if (g == null) return st.gSm;
  st.gSm += (g - st.gSm) * (1 - Math.exp(-dt / S.shakeSmoothT));
  return st.gSm;
}

// 부착 해제: why = 'time' 12초 만료 / 'target' 표적 사망 / 'shake' 고G 기동으로 떨어짐 / 'shot' 기총에 격추. 남은 직접 피해를 마저 보낸다
function hpmDetach(W, m, why) {
  const S = HPM_SPEC, st = m.hpmAttached;
  if (!m.alive) return;
  if (st && st.mode === 'direct' && st.hurtAcc > 0.2 && st.tgt && st.tgt.alive) hpmDirectHurt(W, m, st, st.hurtAcc);
  m.alive = false;
  if (why === 'shot') {
    W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0 });
  } else if (why === 'target') {
    hpmRingFx(W, m.pos, 0.5, 5, 40, [200, 150, 255]);
  } else {
    hpmRingFx(W, m.pos, 0.9, 8, 110, [200, 150, 255]);
    hpmRingFx(W, m.pos, 0.6, 4, 50, [255, 255, 255]);
  }
  if (st && st.fromPlayer) {
    if (why === 'shake') msg(W, 'HPM 이탈 — 표적의 급기동에 떨어져 나갔습니다', 2.4);
    else if (why === 'shot') msg(W, 'HPM 격추됨 — 부착한 마이크로파탄이 기총에 맞았습니다', 2.4);
    else if (why === 'time') msg(W, 'HPM 작동 종료', 1.6);
  }
}

// 직접 피해 경로(원격 플레이어 · 서버 관리 호위기 · 특수기): acc초 분량을 hurt() 한 번으로 보낸다 (특수기는 절반)
function hpmDirectHurt(W, m, st, accSec) {
  const S = HPM_SPEC, A = st.tgt;
  const frac = (A.isRemotePlayer || A.mpEscortId) ? 1 : 0.5;
  const amt = Math.max(0.5, Math.round((A.hpMax || A.hp || 100) * S.burnFracPerSec * accSec * frac * 10) / 10);
  if (st.fromPlayer && typeof recordPlayerDmg === 'function') recordPlayerDmg(A, 'hpm', amt);
  hurt(W, A, amt, S.hitLabel, st.cred, m.pos, V.norm(V.sub(A.pos, m.pos)));
}

// 부착 중 매 프레임(stepMissile 맨 앞에서 분기): 편대 추종 · 효과 · 해제 조건
function hpmStepAttached(W, m, dt) {
  const S = HPM_SPEC, st = m.hpmAttached, A = st.tgt;
  m.t += dt; st.t += dt;
  if (!A || !A.alive || !A.pos) { hpmDetach(W, m, 'target'); return; }
  // 편대 추종: 위치는 시간상수 attachLerpT로 편대 위치에 수렴, 속도는 표적과 같다 (표적에 붙어 있는 모습)
  const want = hpmFormationPos(A);
  const k = 1 - Math.exp(-dt / S.attachLerpT);
  // 표적이 이번 프레임에 움직인 만큼 함께 이동한 뒤(기준 좌표계 고정) 남은 편대 위치 오차만 부드럽게 줄인다 — 이동 중에도 오프셋이 시간상수 지연으로 벌어지지 않는다
  const mv = st.lastPos ? [A.pos[0] - st.lastPos[0], A.pos[1] - st.lastPos[1], A.pos[2] - st.lastPos[2]] : [0, 0, 0];
  st.lastPos = A.pos.slice();
  const px = m.pos[0] + mv[0], py = m.pos[1] + mv[1], pz = m.pos[2] + mv[2];
  m.pos = [px + (want[0] - px) * k, py + (want[1] - py) * k, pz + (want[2] - pz) * k];
  if (A.vel) m.vel = A.vel.slice();
  m.radiating = false; m.lost = false;
  // 고G 기동으로 떨어뜨리기
  const g = hpmSampleLoadG(A, st, dt);
  if (g >= S.shakeG) st.shakeT += dt;
  if (st.shakeT >= S.shakeT) { hpmDetach(W, m, 'shake'); return; }
  // 효과
  const shooter = m.owner;
  if (st.mode === 'player') {
    hpmCutPlayerEngines(A);
    st.rollAcc += dt;
    while (st.rollAcc >= S.igniteRollT) { st.rollAcc -= S.igniteRollT; hpmIgniteRollPlayer(W, A, shooter); }
  } else if (st.mode === 'ai') {
    A.hpmFlameoutT = Math.max(A.hpmFlameoutT || 0, S.flameoutHoldT);
    A.hpmSpoolT = 0;
    st.burnAcc += dt;
    if (st.burnAcc >= S.burnTickT) {
      const dtB = st.burnAcc; st.burnAcc = 0;
      const dHp = hpmBurnTickAi(W, A, dtB, st.cred);
      if (st.fromPlayer && dHp > 0 && typeof recordPlayerDmg === 'function') recordPlayerDmg(A, 'hpm', dHp);
      if (!A.alive) { hpmDetach(W, m, 'target'); return; }
    }
    st.rollAcc += dt;
    while (st.rollAcc >= S.igniteRollT && A.alive) { st.rollAcc -= S.igniteRollT; hpmIgniteRollAi(W, A, shooter); }
  } else {
    st.hurtAcc += dt;
    if (st.hurtAcc >= S.hurtAggT) { const acc = st.hurtAcc; st.hurtAcc = 0; hpmDirectHurt(W, m, st, acc); }
    if (!A.alive) { hpmDetach(W, m, 'target'); return; }
  }
  if (st.t >= S.attachT) hpmDetach(W, m, 'time');
}

// 부착탄에 대한 기총탄 명중 판정(stepBullet이 탄마다 호출 · 부착탄이 없으면 즉시 반환): 어느 쪽 탄이든 맞으면 b.dmg x bulletDmgMul(최소 bulletDmgMin)만큼 HP 감소
function hpmBulletHit(W, b, p0, dt) {
  const L = W.hpmAtt;
  if (!L || !L.length) return false;
  const S = HPM_SPEC;
  for (let i = 0; i < L.length; i++) {
    const m = L[i];
    if (!m || !m.alive || !m.hpmAttached) continue;
    const d0 = V.sub(V.madd(m.pos, m.vel, -dt), p0);
    const sc = segClosest(d0, V.sub(m.vel, b.vel), dt);
    if (sc.dist < S.bulletHitR) {
      b.alive = false;
      m.hp -= clamp((b.dmg || 3) * S.bulletDmgMul, S.bulletDmgMin, S.missileHp);
      if (m.hp <= 0) hpmDetach(W, m, 'shot');
      else if (W.fx && W.fx.length < 480) W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 1.2, big: false });
      return true;
    }
  }
  return false;
}
