// Extracted from sim/weapons.js — Dumb/Guided/Cluster Bombs, MW-1, CCIP/CCRP, SDB & Tactical Nuke
function bombAccel(type, pos, vel) {
  const B = BOMB[type] || BOMB.mk83;
  const sp = V.len(vel), k = 0.5 * dens(pos[1]) * B.cdA * sp / B.massKg;
  // PBK-500U 드렐 등 활강 날개 내장 집속탄은 수평 활공 속도 유지 시 중력의 일부를 양력으로 상쇄해 사거리를 연장한다.
  const glideFrac = B.glideLift ? (B.glideLift * clamp((sp - 75) / 140, 0, 1)) : 0;
  return [-k * vel[0], -G0 * (1 - glideFrac) - k * vel[1], -k * vel[2]];
}

// 자탄이 모탄에서 갈라질 때의 속도(살포 속도 제외). r* 는 0~1 난수, 모두 0.5 면 살포 패턴 중심의 평균값
function clusterSubVel(B, vel, rx, ry, ry2, rz) {
  const keepX = B.highAltCluster ? 0.52 : 0.82 + 0.14 * (rx - 0.5);
  const keepY = B.highAltCluster ? 0.55 : 0.72 + 0.20 * ry;
  const keepZ = B.highAltCluster ? 0.52 : 0.82 + 0.14 * (rz - 0.5);
  return [vel[0] * keepX, Math.min(-24, vel[1] * keepY) - 8 * ry2, vel[2] * keepZ];
}
// 일반/고고도 집속탄 자탄 물리: 수직은 중력 가속 후 종말속도(subTermSpd)만 제한, 수평은 완만한 지수 감속으로 넓은 확산 반경 유지
function clusterSubDrag(B, v1, dt) {
  const hKeep = Math.exp(-(B.subHorizDrag || 0.18) * dt);
  v1[0] *= hKeep;
  v1[2] *= hKeep;
  const termFall = -(B.subTermSpd || 145);
  if (v1[1] > -55) v1[1] -= G0 * 1.4 * dt; // 개방 직후 공중에 머물지 않고 즉각 강하 가속
  if (v1[1] < termFall) v1[1] = termFall;
}
// 착탄 예측. 비유도 집속탄은 stepBomb 과 같은 조건에서 개방해 자탄 살포 패턴의 중심을 돌려준다.
function bombImpact(type, pos0, vel0, dt, maxT) {
  const B = BOMB[type] || BOMB.mk83;
  const opens = !!(B.cluster && !B.smartSub && !B.mw1Dispenser);
  let pos = pos0.slice(), vel = vel0.slice(), t = 0, isSub = false;
  while (t < maxT) {
    const a = bombAccel(type, pos, vel), v1 = V.madd(vel, a, dt);
    if (isSub) clusterSubDrag(B, v1, dt);
    const p1 = V.madd(pos, v1, dt);
    const h0 = pos[1] - terrainH(pos[0], pos[2]), h1 = p1[1] - terrainH(p1[0], p1[2]);
    if (opens && !isSub && ((t + dt >= 0.35 && v1[1] < 0 && h1 <= (B.burstAGL || 520)) || h1 <= 0)) {
      pos = h1 <= 0 ? [p1[0], terrainH(p1[0], p1[2]) + Math.min(90, Math.max(40, h0)), p1[2]] : p1;
      vel = clusterSubVel(B, vel, 0.5, 0.5, 0.5, 0.5);
      isSub = true;
      t += dt;
      continue;
    }
    if (h1 <= 0) { const f = h0 > h1 ? clamp(h0 / (h0 - h1), 0, 1) : 1; return { pos: V.madd(pos, V.sub(p1, pos), f), t: t + dt * f }; }
    pos = p1; vel = v1; t += dt;
  }
  return null;
}

// FA-36 SOD 자탄 드로그 감속: 수평 속도는 지수 감쇠(dragHoriz/s), 수직 낙하 속도는 termSpd로 제한
function sodSubVel(B, v, dt) {
  const keep = Math.exp(-(B.dragHoriz || 1.6) * dt);
  const out = [v[0] * keep, v[1], v[2] * keep];
  const term = -(B.termSpd || 95);
  if (out[1] < term) out[1] = term;
  return out;
}

function bombReleaseState(p) {
  const arm = p.bombArms.length ? p.bombArms[0] : 0.6;
  return { pos: V.madd(V.madd(p.pos, p.u, -1.4), p.r, p.bombSide * arm * 3.5), vel: p.vel.slice() };
}
// dropBomb 이 실제로 쓰는 투하 위치 · 속도(파일런 위치와 분리 사출 속도). B-61 은 dropBomb 도 기본 위치를 쓴다.
function bombLaunchState(p) {
  const s = bombReleaseState(p);
  if (p.bombType === 'b61' || typeof resolveWeaponLaunchMount !== 'function') return s;
  const rel = consumePylonStore(p, 'bomb', p.bombType, p.bombSide, true);
  const mnt = resolveWeaponLaunchMount(p, 'bomb', p.bombType, rel, p.bombSide);
  return mnt ? { pos: mnt.pos, vel: V.add(s.vel, mnt.ejectVel || [0, 0, 0]) } : s;
}

function ccipPoint(p) {
  if (p.onGround) return null;
  if (p.hasTorpedo && isSlotWeaponActive(p, 5, 'TORPEDO') && (p.st.torpedo || 0) > 0) {
    const s = bombReleaseState(p);
    return bombImpact('mk83', s.pos, s.vel, 1 / 30, 80);
  }
  if (!p.bombType || !isSlotWeaponActive(p, 5, 'BOMB') || (p.st.bomb || 0) <= 0) return null;
  const s = bombLaunchState(p); return bombImpact(p.bombType, s.pos, s.vel, 1 / 30, 80);
}

// WCMD 가 노릴 지점: 지정 핀 → 조준선 45° 안의 지상 표적 → CCIP 지점
function wcmdPickTarget(W, P, B) {
  const maxR = B.wcmdRange || 18000;
  if (P.kh29Pt && Math.hypot(P.kh29Pt[0] - P.pos[0], P.kh29Pt[2] - P.pos[2]) <= maxR * 1.25) {
    return [P.kh29Pt[0], terrainH(P.kh29Pt[0], P.kh29Pt[2]), P.kh29Pt[2]];
  }
  const dir = P.seekDir || P.f;
  const pool = [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
  let bestG = null, bestAng = 45 * D2R;
  for (const g of pool) {
    if (!g.alive || g.friendly) continue;
    const dH = Math.hypot(g.pos[0] - P.pos[0], g.pos[2] - P.pos[2]);
    if (dH > maxR || dH < 300) continue;
    const ang = V.angle(V.sub(g.pos, P.pos), dir);
    if (ang < bestAng) { bestAng = ang; bestG = g; }
  }
  if (bestG) return bestG.pos.slice();
  const ccip = ccipPoint(P);
  return ccip && ccip.pos ? ccip.pos.slice() : null;
}
// 유도 확산탄(CBU-105 · PBK-500U)의 스키트가 그 지점의 표적에 닿는지 미리 계산한다.
// stepBomb 의 모탄 · 캐니스터 운동을 그대로 따라가 분리 지점을 구하고, EFP 탐색 거리 안인지 본다
function smartClusterReach(type, pos0, vel0, target) {
  const B = BOMB[type];
  const dt = 1 / 30, chute = B.subChuteSpd || 46, splitH = B.efpSplitAGL || 95;
  const agl = (q) => q[1] - terrainH(q[0], q[2]);
  let pos = pos0.slice(), vel = vel0.slice(), t = 0, canister = false;
  while (t < 120) {
    let v1 = V.madd(vel, bombAccel(type, pos, vel), dt);
    if (!canister) {
      const sp = V.len(v1) || 1, cur = V.mul(v1, 1 / sp), want = V.norm(V.sub(target, pos));
      const ang = V.angle(cur, want), mx = ((B.wcmdGmax || 5.0) * G0 / sp) * dt;
      v1 = V.mul(ang <= mx || ang < 1e-6 ? want : rotV(cur, V.norm(V.cross(cur, want)), mx), sp);
    } else {
      if (v1[1] < -chute) v1[1] += (-chute - v1[1]) * Math.min(1, dt * 3.8);
      const dx = target[0] - pos[0], dz = target[2] - pos[2], hd = Math.hypot(dx, dz);
      if (hd > 12) {
        const des = Math.min(95, hd * 1.15), k = Math.min(1, dt * 3.2);
        v1[0] += ((dx / hd) * des - v1[0]) * k;
        v1[2] += ((dz / hd) * des - v1[2]) * k;
      }
    }
    const p1 = V.madd(pos, v1, dt), h1 = agl(p1);
    t += dt;
    if (!canister) {
      if ((t >= 0.35 && v1[1] < 0 && h1 <= (B.burstAGL || 520)) || h1 <= 0) {
        pos = h1 <= 0 ? [p1[0], terrainH(p1[0], p1[2]) + Math.min(90, Math.max(40, agl(pos))), p1[2]] : p1;
        vel = [vel[0] * 0.42, -Math.max(32, Math.min(chute, Math.abs(vel[1]) * 0.55)), vel[2] * 0.42];
        canister = true; t = 0;
        continue;
      }
    } else {
      const over = Math.hypot(target[0] - p1[0], target[2] - p1[2]) <= 85 && h1 <= splitH + 45;
      if ((t >= 0.35 && (h1 <= splitH || over)) || h1 <= 15) {
        const split = [p1[0], Math.max(terrainH(p1[0], p1[2]) + 28, p1[1]), p1[2]];
        return V.dist(split, target) <= (B.efpSeekRange || 260);
      }
    }
    pos = p1; vel = v1;
  }
  return false;
}
function consumeAsmSpeedBoost(W) {
  if (W && W.mpAsmState && W.mpAsmState.active && !W.mpAsmState.boostConsumed) {
    W.mpAsmState.boostConsumed = true;
    W.mpAsmState.boostFloorSpd = 0;
    W.mpAsmState.boostKt = 0;
  }
}

// 유도 폭탄 판별 (유도폭탄은 수동 조준으로만 요격 가능 · 대공미사일 락온 불가 · 무유도 폭탄은 요격 불가)
const GUIDED_BOMB_TYPES = new Set([
  'kab500', 'gbu27', 'gbu31', 'gbu32', 'gbu57', 'b61', 'b61_13', 'cbu105', 'pbk500u',
  'sdb', 'aasm', 'umpk500', 'umpk1500', 'ls6', 'kggb', 'jsow', 'spear3',
]);
function isGuidedBombObj(b) {
  if (!b || !b.alive) return false;
  if (b.isGuidedBomb) return true;
  if (b.spec && (b.spec.isNukeGlide || b.spec.wcmd || b.spec.glideLift)) return true;
  if (b.type && GUIDED_BOMB_TYPES.has(b.type)) return true;
  if (typeof BOMB !== 'undefined' && b.type && BOMB[b.type] && BOMB[b.type].wcmd) return true;
  return false;
}
function isNukeBombObj(b) {
  if (!b) return false;
  return !!(b.isNuke || b.type === 'b61' || b.type === 'b61_13' || (b.spec && b.spec.isNukeGlide));
}

function dropBomb(W, opts) {
  const P = W.player; if (!P.alive) return false;
  if (!P.bombType || (P.st.bomb || 0) <= 0) { msg(W, '폭탄 없음', 1.5); return false; }
  if (P.onGround) { msg(W, '지상에서는 투하 불가', 1.5); return false; }
  if (P.bombType === 'b61') {
    if (!P.pal) return false;
    if (P.pal.lockedOut) {
      msg(W, 'B61-12: 3회 인증 실패로 신관이 영구 잠금(LOCKOUT)되었습니다! 남쪽 항모로 즉시 복귀하십시오!', 3);
      return false;
    }
    if (!P.pal.armed) {
      msg(W, P.pal.active ? 'B61-12: 먼저 기체를 수평 중립으로 유지하고 35자리 EAM 신관 코드를 모두 입력하십시오!' : 'B61-12: 목표 반경 38km 이내 진입 후 EAM 신관 인증 절차를 먼저 완료해야 합니다!', 2.5);
      return false;
    }
    const tgtPos = W.silo ? W.silo.pos : MISSION45.targetPos;
    const dToTgt = Math.hypot(P.pos[0] - tgtPos[0], P.pos[2] - tgtPos[2]);
    if (dToTgt > 9500) {
      msg(W, `B61-12: 목표 복합단지 반경 9.5km 이내까지 접근해야 정밀 투하할 수 있습니다 (현재 ${(dToTgt / 1000).toFixed(1)}km)`, 2.5);
      return false;
    }
    const s = bombReleaseState(P);
    if (typeof triggerStealthBayOpen === 'function') triggerStealthBayOpen(P, W);
    W.bombs.push({ id: ++_id, type: 'b61', pos: s.pos, vel: s.vel, t: 0, alive: true, trail: [], target: tgtPos.slice() });
    P.st.bomb--; P.bombArms.shift(); P.bombSide = -P.bombSide; W.stats.bombs = (W.stats.bombs || 0) + 1;
    if (W.stats && W.stats.shotsFired) W.stats.shotsFired.bomb++;
    W.b61Dropped = true;
    W.b61DetonationT = MISSION45.detonationDelay;
    W.b61ImpactPos = [tgtPos[0], terrainH(tgtPos[0], tgtPos[2]), tgtPos[2]];
    W.phase = 'ESCAPE';
    call(W, 'SPECIAL WEAPON AWAY — ESCAPE NOW!', '#ff3a3a');
    msg(W, `B61-12 투하 완료! 기폭까지 ${MISSION45.detonationDelay}초 — 즉시 기수를 돌려 반경 ${(MISSION45.lethalRadius / 1000).toFixed(0)}km 바깥으로 전력 이탈하십시오!`, 5);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'bombDropped', true);
    return true;
  }
  const vaBomb = P.variantAmmo && P.variantAmmo.bomb;
  if (vaBomb && (vaBomb[P.bombType] || 0) <= 0) {
    const nextB = Object.keys(vaBomb).find((k) => (vaBomb[k] || 0) > 0);
    if (!nextB) { msg(W, '폭탄 없음', 1.5); return false; }
    P.bombType = nextB;
  }
  const s = bombReleaseState(P);
  const relArm = P.bombArms.length ? P.bombArms[0] : 0.6;
  const relSide = P.bombSide;
  const Bspec = BOMB[P.bombType];
  // 토네이도 전용 MW-1 (112연장 초저공 횡방향 살포 포드): 투하 대신 기체 자체가 저공 통과하며 좌우 횡방향 연속 살포!
  if (Bspec && Bspec.mw1Dispenser) {
    if (P.mw1Active && P.mw1Active.waveIdx < P.mw1Active.waves) {
      msg(W, 'MW-1: 현재 횡방향 살포 진행 중!', 1.2);
      return false;
    }
    const aglNow = P.pos[1] - terrainH(P.pos[0], P.pos[2]);
    if (aglNow > 550) {
      msg(W, `MW-1: 초저공(550m 이하)으로 강하해 표적 상공을 직접 통과하며 살포하십시오! (현재 ${Math.round(aglNow)}m AGL)`, 2.4);
      return false;
    }
    consumePylonStore(P, 'bomb', P.bombType, relSide);
    P.st.bomb--;
    if (vaBomb && vaBomb[P.bombType] > 0) vaBomb[P.bombType]--;
    P.bombArms.shift();
    W.stats.bombs = (W.stats.bombs || 0) + 1;
    if (W.stats && W.stats.shotsFired) W.stats.shotsFired.bomb++;
    P.mw1Active = {
      t: 0,
      dur: Bspec.dispenseDur || 3.2,
      waves: Bspec.waves || 14,
      waveIdx: 0,
      hitMap: new Map(),
    };
    call(W, Bspec.burstCall || 'MW-1 DISPENSER ACTIVE — 112-TUBE LATERAL CARPET RUN!', '#ff9f43');
    msg(W, 'MW-1 112연장 횡방향 살포 개시! 표적 상공을 저공 고속 통과하십시오!', 3.0);
    return true;
  }
  let wcmdTarget = null;
  if (Bspec && Bspec.wcmd) {
    wcmdTarget = (opts && opts.overrideTarget) ? opts.overrideTarget.slice() : wcmdPickTarget(W, P, Bspec);
  }
  const relPylon = consumePylonStore(P, 'bomb', P.bombType, relSide);
  const bMnt = (typeof resolveWeaponLaunchMount === 'function')
    ? resolveWeaponLaunchMount(P, 'bomb', P.bombType, relPylon, relSide)
    : null;
  const bPos = bMnt ? bMnt.pos : s.pos;
  const bVel = bMnt ? V.add(s.vel, bMnt.ejectVel || [0, 0, 0]) : s.vel;
  const bombObj = { id: ++_id, type: P.bombType, name: Bspec ? Bspec.name : P.bombType, pos: bPos, vel: bVel, mountType: bMnt ? bMnt.mountType : 'underwing', stationId: bMnt ? bMnt.stationId : null, owner: P, hp: 65, hpMax: 65, hitRadius: 3.4, t: 0, alive: true, trail: [], target: wcmdTarget, fromCcrp: !!(opts && opts.ccrpSalvoTotal) };
  W.bombs.push(bombObj);
  if (typeof triggerStealthBayOpen === 'function') triggerStealthBayOpen(P, W);
  if (typeof noteCamoFired === 'function') noteCamoFired(W, P);   // 광학 위장 3초 해제
  if (W.isMultiplayer && isGuidedBombObj(bombObj) && typeof window !== 'undefined' && window.MP_NET && window.MP_NET.isActive()) {
    const mpBombId = `bmb_${bombObj.id}_${Math.round((W.t || 0) * 1000)}`;
    bombObj.mpBombId = mpBombId;
    window.MP_NET.sendWeaponFire({
      kind: 'bomb',
      wpnKey: P.bombType,
      origin: bPos.slice(),
      vel: bVel.slice(),
      target: wcmdTarget ? wcmdTarget.slice() : null,
      bombId: mpBombId,
      isNuke: isNukeBombObj(bombObj),
    });
  }
  P.st.bomb--; P.bombArms.shift(); P.bombSide = -P.bombSide; W.stats.bombs = (W.stats.bombs || 0) + 1;
  if (vaBomb && vaBomb[P.bombType] > 0) vaBomb[P.bombType]--;
  if (typeof applyStoreReleaseRollImpulse === 'function' && Bspec) {
    const impSide = relPylon ? (relPylon.arm < 0 ? -1 : relPylon.arm > 0 ? 1 : relSide) : relSide;
    const impArm = relPylon ? Math.abs(relPylon.arm) : relArm;
    applyStoreReleaseRollImpulse(P, Bspec.lb, impSide, impArm);
  }
  if (W.stats && W.stats.shotsFired) W.stats.shotsFired.bomb++;
  if (opts && opts.ccrpSalvoTotal) {
    call(W, `CCRP SALVO ${opts.ccrpSalvoIdx}/${opts.ccrpSalvoTotal} — ${Bspec ? Bspec.name : 'BOMB'}`, '#ffd24a');
  } else if (Bspec && Bspec.wcmd) {
    call(W, `${Bspec.name} AWAY${wcmdTarget ? ' [GPS]' : ''}`, '#ffd24a');
  } else {
    call(W, 'BOMB AWAY', '#fff');
  }
  if (P.ac && P.ac.holdBombDrop) {
    P.bombHoldCd = P.ac.bombSalvoInterval || 0.18;
  }
  consumeAsmSpeedBoost(W);
  return true;
}

function canUseCcrpBomb(p) {
  if (!p || !p.alive || !p.hasCcrp || p.onGround) return false;
  if (!p.bombType || p.bombType === 'b61' || (p.st.bomb || 0) <= 0) return false;
  return isSlotWeaponActive(p, 5, 'BOMB');
}

function resetCcrpSeq(p) {
  if (!p || !p.ccrp) return;
  p.ccrp.seqActive = false;
  p.ccrp.seqIdx = 0;
  p.ccrp.seqTotal = 0;
  p.ccrp.seqOffsets = [];
  p.ccrp.seqFwd = null;
  p.ccrp.seqOrigin = null;
  p.ccrp.lastWarnSec = 99;
}

function toggleCcrpArm(W) {
  const P = W && W.player;
  if (!P || !P.alive) return;
  if (!P.hasCcrp) {
    msg(W, 'CCRP 자동 투하는 폭격기 4종 전용 장비입니다 — B-1B · Tu-22M3 · Su-24M · Su-34', 2);
    return;
  }
  if (!P.bombType || P.bombType === 'b61' || (P.st.bomb || 0) <= 0) {
    msg(W, 'CCRP: 장착된 투하용 폭탄 또는 집속탄이 없습니다', 2);
    return;
  }
  if (!P.ccrp) return;
  if (!P.ccrp.armed && !P.kh29Pt) {
    msg(W, 'CCRP: 먼저 M키 전술지도를 열어 좌클릭으로 타격 목표 지점을 지정하세요', 2.5);
    return;
  }
  P.ccrp.armed = !P.ccrp.armed;
  resetCcrpSeq(P);
  if (P.ccrp.armed) {
    if (!isSlotWeaponActive(P, 5, 'BOMB')) selectWeapon(W, 5);
    const effQty = Math.min(P.ccrp.qty, P.st.bomb || 0);
    call(W, `CCRP ARMED — x${effQty} / ${P.ccrp.spacing}m`, '#4cff8a');
    msg(W, `CCRP 무장 완료 · 목표 앞뒤 ${effQty}발 자동 연발 · 간격 ${P.ccrp.spacing}m · 방위선에 맞춰 수평 접근하세요`, 3);
  } else {
    call(W, 'CCRP SAFE', '#9ab4c8');
    msg(W, 'CCRP 자동 투하 무장 해제', 2);
  }
}

function cycleCcrpQty(W) {
  const P = W && W.player;
  if (!P || !P.alive || !P.hasCcrp || !P.ccrp) return;
  const presets = (typeof CCRP_SPEC !== 'undefined' && CCRP_SPEC.qtyPresets) ? CCRP_SPEC.qtyPresets : [1, 2, 4, 6, 8];
  const idx = presets.indexOf(P.ccrp.qty);
  P.ccrp.qty = presets[(idx + 1) % presets.length];
  if (!P.ccrp.seqActive) {
    const effQty = Math.min(P.ccrp.qty, Math.max(1, P.st.bomb || 1));
    msg(W, `CCRP 연발 발수 설정 → ${P.ccrp.qty}발 · 현재 투하 예정 ${effQty}발 · 간격 ${P.ccrp.spacing}m`, 2);
  }
}

function cycleCcrpSpacing(W) {
  const P = W && W.player;
  if (!P || !P.alive || !P.hasCcrp || !P.ccrp) return;
  const presets = (typeof CCRP_SPEC !== 'undefined' && CCRP_SPEC.spacingPresets) ? CCRP_SPEC.spacingPresets : [60, 120, 200];
  const idx = presets.indexOf(P.ccrp.spacing);
  P.ccrp.spacing = presets[(idx + 1) % presets.length];
  if (!P.ccrp.seqActive) {
    msg(W, `CCRP 연발 탄착 간격 설정 → ${P.ccrp.spacing}m · 총 폭격 길이 ${((Math.min(P.ccrp.qty, Math.max(1, P.st.bomb || 1)) - 1) * P.ccrp.spacing)}m`, 2);
  }
}

function computeCcrpSolution(p) {
  if (!p || !p.alive || !p.hasCcrp || p.onGround || !p.kh29Pt || !p.bombType || p.bombType === 'b61' || (p.st.bomb || 0) <= 0) return null;
  const c = p.ccrp;
  if (!c) return null;
  const s = bombLaunchState(p);
  const imp = bombImpact(p.bombType, s.pos, s.vel, 1 / 30, 90);
  if (!imp || !imp.pos) return null;

  const vH = Math.hypot(p.vel[0], p.vel[2]);
  let fx = vH > 10 ? p.vel[0] / vH : p.f[0];
  let fz = vH > 10 ? p.vel[2] / vH : p.f[2];
  const fl = Math.hypot(fx, fz);
  if (fl < 1e-4) return null;
  fx /= fl; fz /= fl;

  const tx = p.kh29Pt[0], tz = p.kh29Pt[2];
  const ty = terrainH(tx, tz);
  const target = [tx, ty, tz];

  // 목표(T) - 현재 탄착예측점(imp)의 종·횡 성분 분해
  const dx = tx - imp.pos[0];
  const dz = tz - imp.pos[2];
  const alongDist = dx * fx + dz * fz;               // >0: 아직 목표 앞쪽, 0: 정조준 직격, <0: 목표 통과
  const crossSigned = dx * (-fz) + dz * fx;          // 좌우 횡편차
  const crossDist = Math.abs(crossSigned);

  const effQty = Math.min(c.qty, p.st.bomb || 0);
  const spacing = c.spacing;
  const halfSpan = (effQty - 1) * spacing * 0.5;
  const firstTriggerAlong = c.seqActive && c.seqIdx < c.seqOffsets.length ? c.seqOffsets[c.seqIdx] : halfSpan;

  const B = BOMB[p.bombType] || BOMB.mk83;
  const minCross = (typeof CCRP_SPEC !== 'undefined' ? CCRP_SPEC.maxCrossMin : 165);
  const maxCross = Math.max(minCross, (B.radius || 45) * 1.15) + (B.wcmd ? 65 : 0);

  const acDx = tx - p.pos[0], acDz = tz - p.pos[2];
  const acDist = Math.hypot(acDx, acDz);
  const approachDot = acDist > 1 ? (acDx * fx + acDz * fz) / acDist : 1;
  const approaching = acDist < 1200 || approachDot > 0.62;
  const aligned = crossDist <= maxCross && approaching;

  const distToRelease = alongDist - firstTriggerAlong;
  const tRel = distToRelease / Math.max(40, vH);

  const sx = tx - fx * halfSpan, sz = tz - fz * halfSpan;
  const ex = tx + fx * halfSpan, ez = tz + fz * halfSpan;

  return {
    target,
    impPos: imp.pos,
    tof: imp.t,
    fwd2D: [fx, fz],
    vH,
    acDist,
    alongDist,
    crossSigned,
    crossDist,
    maxCross,
    approaching,
    aligned,
    effQty,
    spacing,
    halfSpan,
    firstTriggerAlong,
    distToRelease,
    tRel,
    startPt: [sx, terrainH(sx, sz), sz],
    endPt: [ex, terrainH(ex, ez), ez],
  };
}

function stepCcrpAutoRelease(W, p, dt) {
  if (!p || !p.hasCcrp || !p.ccrp) return;
  const c = p.ccrp;
  c.dropCd = Math.max(0, (c.dropCd || 0) - dt);
  const sol = computeCcrpSolution(p);
  c.sol = sol;

  if (!c.armed || !canUseCcrpBomb(p) || !sol) {
    if (c.seqActive) resetCcrpSeq(p);
    if (c.armed && (!p.kh29Pt || (p.st.bomb || 0) <= 0)) c.armed = false;
    return;
  }

  // 투하 3초 전 카운트다운 콜아웃
  if (!c.seqActive && sol.aligned && sol.tRel > 0 && sol.tRel <= 3.0) {
    const sec = Math.ceil(sol.tRel);
    if (sec < c.lastWarnSec && sec >= 1) {
      c.lastWarnSec = sec;
      call(W, `CCRP RELEASE IN ${sec}`, '#ffd24a');
    }
  } else if (!c.seqActive && sol.tRel > 4.0) {
    c.lastWarnSec = 99;
  }

  const singleGate = typeof CCRP_SPEC !== 'undefined' ? CCRP_SPEC.singleGateM : 38;
  const minInterval = typeof CCRP_SPEC !== 'undefined' ? CCRP_SPEC.minDropInterval : 0.12;

  // 시퀀스 개시: 탄착점이 목표 앞쪽 첫 오프셋 지점에 도달했을 때(목표 직격 또는 앞뒤 대칭 구간 진입)
  if (!c.seqActive) {
    const leadBuf = Math.max(12, sol.vH * dt * 0.9);
    const passWindow = Math.max(singleGate * 2, sol.vH * 0.45);
    if (sol.aligned && sol.alongDist <= sol.firstTriggerAlong + leadBuf && sol.alongDist >= sol.firstTriggerAlong - passWindow) {
      const n = sol.effQty;
      const offs = [];
      for (let i = 0; i < n; i++) offs.push(sol.halfSpan - i * sol.spacing);
      c.seqActive = true;
      c.seqIdx = 0;
      c.seqTotal = n;
      c.seqOffsets = offs;
      c.seqFwd = sol.fwd2D.slice();
      c.seqOrigin = sol.target.slice();
    }
  }

  if (c.seqActive) {
    // 기체가 목표 축선에서 완전히 이탈하면 미완료 시퀀스 정리
    if (!sol.approaching && sol.crossDist > sol.maxCross * 2.5) {
      resetCcrpSeq(p);
      return;
    }
    if (c.dropCd <= 0 && c.seqIdx < c.seqTotal) {
      const curAlong = (c.seqOrigin[0] - sol.impPos[0]) * c.seqFwd[0] + (c.seqOrigin[2] - sol.impPos[2]) * c.seqFwd[1];
      const trigAlong = c.seqOffsets[c.seqIdx];
      const leadBuf = Math.max(10, sol.vH * dt * 0.85);
      if (curAlong <= trigAlong + leadBuf) {
        const ox = c.seqOrigin[0] - c.seqFwd[0] * trigAlong;
        const oz = c.seqOrigin[2] - c.seqFwd[1] * trigAlong;
        const overrideTarget = [ox, terrainH(ox, oz), oz];
        const ok = dropBomb(W, { overrideTarget, ccrpSalvoIdx: c.seqIdx + 1, ccrpSalvoTotal: c.seqTotal });
        if (ok) {
          c.seqIdx++;
          c.dropCd = minInterval;
          if (c.seqIdx >= c.seqTotal || (p.st.bomb || 0) <= 0) {
            const released = c.seqIdx;
            resetCcrpSeq(p);
            c.armed = false;
            call(W, `CCRP COMPLETE — ${released} AWAY`, '#7dff8a');
            msg(W, `CCRP 자동 투하 완료 · 총 ${released}발 투하 후 안전 해제되었습니다`, 3);
          }
        } else {
          resetCcrpSeq(p);
          c.armed = false;
        }
      }
    }
  }
}

function subBombResistMul(type) {
  if (type === 'cbu87') return 0.30;
  if (type === 'rbk500') return 0.32;
  if (type === 'bl755') return 0.38;
  if (type === 'cbu105') return 0.72;
  if (type === 'pbk500u') return 0.76;
  if (type === 'kab500' || type === 'walleye' || type === 'gbu27' || type === 'gbu31' || type === 'sdb' || type === 'kggb') return 0.80;
  return 0.55; // Mk 83, Mk 84, FAB-1500 등 일반 자유낙하 폭탄
}

function bombExplode(W, b, pos) {
  const B = BOMB[b.type];
  W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: true });
  // FAB-5000 초거대 항공폭탄: 다중 화구·충격파 연출
  if (B && B.heavyBlast) {
    for (let k = 0; k < 3; k++) {
      const ang = (k * 2.094) + rnd() * 0.7;
      const r = 38 + rnd() * 34;
      W.fx.push({ type: 'boom', pos: [pos[0] + Math.cos(ang) * r, pos[1] + 6 + rnd() * 14, pos[2] + Math.sin(ang) * r], t: -0.05 * k, big: true });
    }
  }
  const wingMul = b.wingMul != null ? b.wingMul : (b.fromWing ? 0.5 : 1.0); // 아군/윙맨 폭탄 피해 배율
  let hit = 0;
  for (const g of [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies]) {
    if (!g.alive) continue;
    const d = V.dist(g.pos, pos); if (d > B.radius + g.radius) continue;
    const k = clamp(d / B.radius, 0, 1);
    const resMul = g.isSubPart ? subBombResistMul(b.type) : 1.0;
    const matchMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul(b.type, g) : 1.0;
    const buddyB = (typeof getBuddyLaserBonusForPos === 'function') ? getBuddyLaserBonusForPos(W, g.pos) : { active: false, dmgMul: 1.0 };
    const dmg = B.dmg * (1 - 0.7 * k) * resMul * wingMul * matchMul * buddyB.dmgMul;
    // FA-36 SOD 자탄: 런 ID를 피해 출처에 실어 멀티플레이 기지 피격 신고(sendBaseHit)로 전달 → 서버가 런당 기지 피해 합계를 제한
    const sodCred = b.sodRunId ? { by: 'player', type: 'bomb', sodRunId: b.sodRunId } : undefined;
    hurt(W, g, dmg, b.fromWing ? (B.name + ' (아군)') : B.name, sodCred); if (!g.friendly) hit++;
    if (buddyB.active && !b.fromWing && typeof call === 'function') call(W, '🎯 BUDDY LASE HIT (+20% DMG)', '#7dff8a');
  }
  if (typeof mpSurfaceSplash === 'function' && B) hit += mpSurfaceSplash(W, pos, B.radius, B.dmg * wingMul, B.name, { skip: !!b.fromWing, includeRemote: true, falloff: 0.7 });
  if (hit > 0 && !b.fromWing && W.stats && W.stats.hits) {
    if (b.type === 'kab500' || b.type === 'walleye') W.stats.hits.agm++;
    else W.stats.hits.bomb++;
  }
  if (!hit && !b.fromWing && !b.sodRunId && W.mission === 2) msg(W, B.name + ' 빗나감 (표적에서 ' + (W.ground.filter((g) => g.alive).reduce((m, g) => Math.min(m, V.dist(g.pos, pos)), 1e9) | 0) + 'm)', 3);
}

function cbuCollectSmartTargets(W, centerPos, maxR) {
  const pool = [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
  const out = [];
  for (const g of pool) {
    if (!g.alive || g.friendly) continue;
    const d = Math.hypot(g.pos[0] - centerPos[0], g.pos[2] - centerPos[2]);
    if (d <= maxR + (g.radius || 0)) out.push({ g, d });
  }
  out.sort((a, b) => a.d - b.d);
  return out.map((o) => o.g);
}

function stepMw1Dispenser(W, dt) {
  const P = W && W.player;
  if (!P || !P.alive || !P.mw1Active) return;
  const st = P.mw1Active;
  const B = BOMB.mw1;
  if (!B) { P.mw1Active = null; return; }
  st.t += dt;
  const interval = st.dur / Math.max(1, st.waves);
  while (st.waveIdx < st.waves && st.t >= st.waveIdx * interval) {
    const wIdx = st.waveIdx++;
    const perSide = B.perSidePerWave || 4;
    const minLat = B.lateralSpdMin || 35, maxLat = B.lateralSpdMax || 138;
    const fwdV = P.vel || [0, 0, 0];
    const right = P.r || [1, 0, 0];
    const up = P.u || [0, 1, 0];
    for (const side of [-1, 1]) {
      for (let k = 0; k < perSide; k++) {
        const frac = (k + 0.5) / perSide;
        const latSpd = minLat + (maxLat - minLat) * frac + (rnd() - 0.5) * 14;
        const sv = [
          fwdV[0] * 0.72 + right[0] * side * latSpd,
          Math.min(-18, fwdV[1] * 0.6) - 10 - rnd() * 14,
          fwdV[2] * 0.72 + right[2] * side * latSpd,
        ];
        W.bombs.push({
          id: ++_id,
          type: 'mw1',
          isSub: true,
          smartSub: false,
          clusterHitMap: st.hitMap,
          masterSub: wIdx === 0 && side === -1 && k === 0,
          pos: V.add(V.madd(P.pos, up, -1.6), V.mul(right, side * (1.2 + k * 0.4))),
          vel: sv,
          t: 0,
          alive: true,
          trail: [],
        });
      }
    }
    W.camShake = Math.max(W.camShake || 0, 0.08);
    if (wIdx % 3 === 0) W.fx.push({ type: 'boom', pos: V.madd(P.pos, up, -2.2), t: 0.55, big: false });
  }
  if (st.waveIdx >= st.waves) {
    P.mw1Active = null;
    msg(W, 'MW-1 112연장 횡방향 살포 완료 — 즉시 이탈하십시오!', 2.2);
  }
}

function cbuAirburst(W, b, burstPos) {
  b.alive = false;
  const B = BOMB[b.type] || BOMB.cbu87;
  W.fx.push({ type: 'boom', pos: burstPos.slice(), t: 0.35, big: !!B.highAltCluster });
  if (!b.fromWing) {
    call(W, B.burstCall || (B.smartSub ? 'CBU-105 WCMD AIRBURST — 10× BLU-108 DEPLOY' : 'CBU-87 AIRBURST — BLU-97 DISPENSE'), '#ffd24a');
  }

  const nSub = B.subCount || 30;
  const clusterHitMap = new Map();
  const isSmart = !!B.smartSub;
  const hasEfpSplit = !!(isSmart && B.efpPerSkeet && B.efpPerSkeet > 1);
  const aglBurst = Math.max(20, burstPos[1] - terrainH(burstPos[0], burstPos[2]));
  const altScale = B.highAltCluster ? clamp(aglBurst / Math.max(300, B.burstAGL || 1550), 0.28, 1.08) : 1.0;
  const smartTgts = isSmart ? cbuCollectSmartTargets(W, b.target || burstPos, (B.subSeekRange || 360) * 1.4) : [];
  for (let i = 0; i < nSub; i++) {
    const ringFrac = Math.sqrt((i + 0.5) / nSub);
    const theta = i * 2.39996 + rnd() * 0.35;
    const spreadSpd = (B.subSpreadSpd || (isSmart ? 52 : 40)) * altScale * ringFrac;
    const assigned = (isSmart && smartTgts.length) ? smartTgts[i % smartTgts.length] : null;
    const sv = isSmart
      ? [
          b.vel[0] * 0.42 + Math.cos(theta) * spreadSpd,
          -Math.max(32, Math.min(B.subChuteSpd || 46, Math.abs(b.vel[1]) * 0.55)),
          b.vel[2] * 0.42 + Math.sin(theta) * spreadSpd,
        ]
      : V.add(clusterSubVel(B, b.vel, rnd(), rnd(), rnd(), rnd()), [Math.cos(theta) * spreadSpd, 0, Math.sin(theta) * spreadSpd]);
    W.bombs.push({
      id: ++_id,
      type: b.type,
      fromWing: !!b.fromWing,
      wingMul: b.wingMul,
      isSub: true,
      smartSub: isSmart,
      isSkeetCanister: hasEfpSplit,
      skeetIdx: i,
      skeetTarget: assigned,
      clusterHitMap,
      masterSub: i === 0,
      pos: [burstPos[0] + Math.cos(theta) * 6 * ringFrac, burstPos[1], burstPos[2] + Math.sin(theta) * 6 * ringFrac],
      vel: sv,
      t: 0,
      alive: true,
      trail: [],
    });
  }
}

// 2단계: BLU-108 / SPBE-K 자탄 회전 로켓 점화 → 각 자탄에서 4개의 스키트(Skeet) 분리 후 EFP(폭발성형관통자) 탑어택!
function cbuSkeetSplitEfp(W, b, splitPos) {
  b.alive = false;
  const B = BOMB[b.type] || BOMB.cbu105;
  const nEfp = B.efpPerSkeet || 4;
  const efpSpd = B.efpSpd || 420;
  const seekR = B.efpSeekRange || 260;
  W.fx.push({ type: 'boom', pos: splitPos.slice(), t: 0.48, big: false });

  const nearTgts = cbuCollectSmartTargets(W, splitPos, seekR);
  // 기존 지정 표적이 생존해 있으면 1순위로 포함
  if (b.skeetTarget && b.skeetTarget.alive && !nearTgts.includes(b.skeetTarget) && V.dist(splitPos, b.skeetTarget.pos) <= seekR * 1.25) {
    nearTgts.unshift(b.skeetTarget);
  }
  const hitMap = b.clusterHitMap || new Map();

  for (let k = 0; k < nEfp; k++) {
    const az = (k / nEfp) * Math.PI * 2 + (b.skeetIdx || 0) * 0.55;
    const tgt = nearTgts.length ? nearTgts[(k + (b.skeetIdx || 0)) % nearTgts.length] : null;
    let dir;
    if (tgt && tgt.alive) {
      const leadP = tgt.vel ? V.madd(tgt.pos, tgt.vel, V.dist(splitPos, tgt.pos) / efpSpd) : tgt.pos;
      dir = V.norm(V.sub(leadP, splitPos));
    } else {
      dir = V.norm([Math.cos(az) * 0.55, -0.84, Math.sin(az) * 0.55]);
    }
    W.bombs.push({
      id: ++_id,
      type: b.type,
      fromWing: !!b.fromWing,
      wingMul: b.wingMul,
      isSub: true,
      smartSub: true,
      isEfp: true,
      skeetTarget: tgt,
      clusterHitMap: hitMap,
      masterSub: !!(b.masterSub && k === 0),
      pos: [splitPos[0] + Math.cos(az) * 3.5, splitPos[1], splitPos[2] + Math.sin(az) * 3.5],
      vel: V.mul(dir, efpSpd),
      t: 0,
      alive: true,
      trail: [],
    });
  }
}

function stepBomb(W, b, dt) {
  b.t += dt;
  const B = BOMB[b.type] || BOMB.mk83;
  const a = b.isEfp ? [0, -G0 * 0.25, 0] : bombAccel(b.type, b.pos, b.vel);
  let v1 = V.madd(b.vel, a, dt);
  if (B.sodSub) v1 = sodSubVel(B, v1, dt);   // FA-36 SOD 자탄: 드로그 감속 (낙하 예측 sodBombletImpact와 같은 식)
  if (b.isSub && !b.smartSub) clusterSubDrag(B, v1, dt);
  if (b.stealthGuided && !b.isSub) {
    // 외형상 일반 Mk 84이나 실질적으로는 생존 중인 공항 지상 표적을 추적·동적 리타깃하는 아군 편대 정밀유도탄
    if (!b.targetEntity || !b.targetEntity.alive) {
      let bestG = null, bestD = Infinity;
      for (const g of (W.ground || [])) {
        if (!g || !g.alive || g.friendly) continue;
        const dg = V.dist(g.pos, b.pos);
        if (dg < bestD) { bestD = dg; bestG = g; }
      }
      b.targetEntity = bestG;
    }
    if (b.targetEntity && b.targetEntity.alive) {
      b.target = b.targetEntity.pos.slice();
    }
  }
  if (b.target && !b.isSub) {   // KAB-500, AGM-62 Walleye, B61-12, CBU-105 WCMD, 아군 은닉 정밀유도탄: 낙하하며 지정 지점 쪽으로 유도 선회
    const gLim = b.guideGmax || (B.wcmd ? (B.wcmdGmax || 5.0) : (b.type === 'b61' ? 5.5 : (b.type === 'walleye' ? (B.gmax || 4.0) : KAB.gmax)));
    const sp = V.len(v1) || 1, cur = V.mul(v1, 1 / sp), want = V.norm(V.sub(b.target, b.pos)), ang = V.angle(cur, want), mx = (gLim * G0 / sp) * dt;
    v1 = V.mul(ang <= mx || ang < 1e-6 ? want : rotV(cur, V.norm(V.cross(cur, want)), mx), sp);
  } else if (b.isSub && b.isSkeetCanister) {
    // 1단계 BLU-108 / SPBE-K 스키트 캐니스터: 낙하산 감속 하강하며 표적 상공으로 수평 활강·분산 이동
    const chuteSpd = B.subChuteSpd || 46;
    if (v1[1] < -chuteSpd) v1[1] += ( -chuteSpd - v1[1] ) * Math.min(1, dt * 3.8);
    if (!b.skeetTarget || !b.skeetTarget.alive) {
      const near = cbuCollectSmartTargets(W, b.pos, B.subSeekRange || 360);
      b.skeetTarget = near.length ? near[(b.skeetIdx || 0) % near.length] : null;
    }
    if (b.skeetTarget && b.skeetTarget.alive) {
      const dx = b.skeetTarget.pos[0] - b.pos[0];
      const dz = b.skeetTarget.pos[2] - b.pos[2];
      const hd = Math.hypot(dx, dz);
      if (hd > 12) {
        const desHoriz = Math.min(95, hd * 1.15);
        const wantVx = (dx / hd) * desHoriz, wantVz = (dz / hd) * desHoriz;
        const steerK = Math.min(1, dt * 3.2);
        v1[0] += (wantVx - v1[0]) * steerK;
        v1[2] += (wantVz - v1[2]) * steerK;
      }
    }
  } else if (b.isSub && b.smartSub) {
    // 2단계 고속 EFP(또는 지능형 자탄): 28G 정밀 탑어택 능동 유도!
    const seekR = b.isEfp ? (B.efpSeekRange || 260) : (B.subSeekRange || 165);
    if (!b.skeetTarget || !b.skeetTarget.alive) {
      const near = cbuCollectSmartTargets(W, b.pos, seekR);
      b.skeetTarget = near.length ? near[0] : null;
    }
    if (b.skeetTarget && b.skeetTarget.alive) {
      const gLim = b.isEfp ? (B.efpGmax || 28.0) : (B.subGmax || 14.0);
      const sp = b.isEfp ? (B.efpSpd || 420) : Math.max(85, V.len(v1));
      const tPos = (b.skeetTarget.vel && b.isEfp)
        ? V.madd(b.skeetTarget.pos, b.skeetTarget.vel, V.dist(b.pos, b.skeetTarget.pos) / sp)
        : b.skeetTarget.pos;
      const cur = V.norm(v1), want = V.norm(V.sub(tPos, b.pos));
      const ang = V.angle(cur, want), mx = (gLim * G0 / sp) * dt;
      v1 = V.mul(ang <= mx || ang < 1e-6 ? want : rotV(cur, V.norm(V.cross(cur, want)), mx), sp);
    }
  }
  const p1 = V.madd(b.pos, v1, dt);
  const h0 = b.pos[1] - terrainH(b.pos[0], b.pos[2]), h1 = p1[1] - terrainH(p1[0], p1[2]);
  if (!b.isSub && ((b.t * 12) | 0) !== (((b.t - dt) * 12) | 0)) { b.trail.push(b.pos.slice()); if (b.trail.length > 40) b.trail.shift(); }
  else if (b.isSub && ((b.t * 25) | 0) !== (((b.t - dt) * 25) | 0)) { b.trail.push(b.pos.slice()); if (b.trail.length > (b.isEfp ? 14 : 10)) b.trail.shift(); }

  // 1단계: CBU-87 / RBK-500 / BL755 / CBU-105 / PBK-500U 디스펜서 공중 개방 (고증 개방고도 420~700m AGL)
  if (B.cluster && !b.isSub) {
    const burstH = B.burstAGL || 520;
    if ((b.t >= 0.35 && v1[1] < 0 && h1 <= burstH) || h1 <= 0) {
      const bp = h1 <= 0 ? [p1[0], terrainH(p1[0], p1[2]) + Math.min(90, Math.max(40, h0)), p1[2]] : p1;
      cbuAirburst(W, b, bp);
      return;
    }
  }

  // 2단계: BLU-108 / SPBE-K 스키트 캐니스터 → 95m AGL 도달 시(또는 표적 직상공 포착 시) 4발 EFP 분리 사출!
  if (b.isSub && b.isSkeetCanister) {
    const splitH = B.efpSplitAGL || 95;
    const overTgt = !!(b.skeetTarget && b.skeetTarget.alive && Math.hypot(b.skeetTarget.pos[0] - p1[0], b.skeetTarget.pos[2] - p1[2]) <= 85 && h1 <= splitH + 45);
    if ((b.t >= 0.35 && (h1 <= splitH || overTgt)) || h1 <= 15) {
      const sp = [p1[0], Math.max(terrainH(p1[0], p1[2]) + 28, p1[1]), p1[2]];
      cbuSkeetSplitEfp(W, b, sp);
      return;
    }
  }

  // EFP / Skeet 자탄 / 아군 은닉 정밀유도탄: 표적 직격 근접신관 체크
  let skeetDirectHit = false;
  let guidedDirectHit = false;
  if (b.isSub && b.smartSub && !b.isSkeetCanister && b.skeetTarget && b.skeetTarget.alive) {
    const dT = V.dist(p1, b.skeetTarget.pos);
    if (dT <= Math.max(b.isEfp ? 16 : 12, (b.skeetTarget.radius || 0) + (b.isEfp ? 10 : 8))) skeetDirectHit = true;
  } else if (b.stealthGuided && b.targetEntity && b.targetEntity.alive) {
    const dT = V.dist(p1, b.targetEntity.pos);
    if (dT <= Math.max(28, (b.targetEntity.radius || 0) + 14)) guidedDirectHit = true;
  }

  if (h1 <= 0 || skeetDirectHit || guidedDirectHit) {
    b.alive = false;
    const f = (!skeetDirectHit && !guidedDirectHit && h0 > h1) ? clamp(h0 / (h0 - h1), 0, 1) : 1;
    const hitPt = skeetDirectHit
      ? b.skeetTarget.pos.slice()
      : (guidedDirectHit ? b.targetEntity.pos.slice() : V.madd(b.pos, V.sub(p1, b.pos), f));
    if (b.type === 'b61') { W.b61ImpactPos = hitPt; return; } // B61-12는 지연 신관 타이머(W.b61DetonationT) 만료 시 기폭
    if (b.isSub) {
      W.fx.push({ type: 'boom', pos: hitPt.slice(), t: b.isEfp ? 0.32 : 0.25, big: false });
      const subR = b.isEfp ? (B.efpRadius || 15) : (B.subRadius || 38);
      const subD = b.isEfp ? (B.efpDmg || 115) : (B.subDmg || 145);
      const hitCap = b.isEfp ? (B.maxEfpHitsPerTgt || 6) : (B.maxHitsPerTgt || 5);
      const subWingMul = b.wingMul != null ? b.wingMul : (b.fromWing ? 0.5 : 1.0);
      const subLabel = B.subLabel || (B.smartSub ? ' BLU-108 EFP' : ' BLU-97/B 자탄');
      let hit = 0;
      for (const g of [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies]) {
        if (!g.alive) continue;
        const d = V.dist(g.pos, hitPt);
        if (d > subR + (g.radius || 0)) continue;
        const resMul = g.isSubPart ? subBombResistMul(b.type) : 1.0;
        const matchMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul(b.type, g) : 1.0;
        // 동일 집속탄 투하에서 한 표적에 과도한 자탄/EFP가 중첩될 경우 감쇠 적용 (벨붕 방지, 광역 제압 본연 유지)
        const prevHits = b.clusterHitMap ? (b.clusterHitMap.get(g) || 0) : 0;
        const stackMul = prevHits < hitCap ? 1.0 : (B.highAltCluster ? 0.15 : 0.25);
        if (b.clusterHitMap) b.clusterHitMap.set(g, prevHits + 1);
        hurt(W, g, subD * (1 - 0.35 * clamp(d / subR, 0, 1)) * resMul * subWingMul * matchMul * stackMul, B.name + (b.fromWing ? `${subLabel} (아군)` : subLabel));
        if (!g.friendly) hit++;
      }
      if (!b.fromWing && b.masterSub && hit > 0 && W.stats && W.stats.hits) W.stats.hits.bomb++;
      return;
    }
    bombExplode(W, b, hitPt);
    if (W.mission === 5.6 && typeof onM56BombImpact === 'function') onM56BombImpact(W, hitPt, b);
    return;
  }
  b.pos = p1; b.vel = v1;
}

function calcSdbMaxRange(P, tgtY) {
  const S = sdbSpec(P);
  const spd = V.len(P.vel);
  const hDiff = Math.max(80, P.pos[1] - (tgtY != null ? tgtY : terrainH(P.pos[0], P.pos[2])));
  if (P.hasAasm || P.hasSpear3 || (S && S.rocketBoostRange)) {
    // AASM Hammer / MBDA SPEAR 3: 추진 부스터·소형 터보젯으로 초저공·저속에서도 높은 기본 스탠드오프 사거리 보장
    const rocketBase = S.rocketBoostRange || 25500;
    const altBonus = hDiff * (P.hasSpear3 ? 4.2 : 3.0);
    const spdBonus = Math.max(0, spd - 110) * (P.hasSpear3 ? 42 : 32);
    return clamp(rocketBase + altBonus + spdBonus, rocketBase, S.maxCapRange || 42000);
  }
  const glideFromAlt = hDiff * S.glideLD * 0.78;
  const speedBoost = Math.max(0, (spd * spd - 160 * 160) / (2 * G0)) * (P.hasB61_13 ? 2.6 : (P.hasGbu27 || P.hasGbu31) ? 1.8 : 3.2);
  const minCap = P.hasB61_13 ? 3800 : (P.hasGbu27 || P.hasGbu31) ? 2000 : 3500;
  return clamp(glideFromAlt + speedBoost, minCap, S.maxCapRange);
}

function resolveSdbPoint(W, P, rawPt, idx) {
  const S = sdbSpec(P);
  let pt = rawPt.slice(), entity = null, label = `TGT #${(idx || 0) + 1}`;
  let bestG = null, bestD = 1500;
  const sdbPool = [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
  for (const g of sdbPool) {
    if (!g.alive || g.friendly) continue;
    const d = Math.hypot(g.pos[0] - pt[0], g.pos[2] - pt[2]);
    if (d < bestD) { bestG = g; bestD = d; }
  }
  if (bestG) {
    entity = bestG;
    pt = bestG.pos.slice();
    label = bestG.name || (bestG.kind === 'silo' ? 'SILO' : bestG.kind.toUpperCase());
  }
  const maxR = calcSdbMaxRange(P, pt[1]);
  const d = Math.hypot(pt[0] - P.pos[0], pt[2] - P.pos[2]);
  const asmNoMin = !!(W && W.mpAsmState && W.mpAsmState.active);
  const ok = d <= maxR && (asmNoMin || d >= S.minRange) && !P.onGround;
  return { pt, entity, label, d, maxRange: maxR, ok, rawPt };
}

function getSdbSolution(W, P) {
  if (!P || !P.alive || !P.hasSdb) return null;
  const S = sdbSpec(P);
  if (P.sdbPts && P.sdbPts.length > 0) {
    const targets = P.sdbPts.map((rp, idx) => resolveSdbPoint(W, P, rp, idx));
    const inRangeList = targets.filter((t) => t.ok);
    const maxD = Math.max(...targets.map((t) => t.d));
    const maxR = calcSdbMaxRange(P, targets[0].pt[1]);
    return {
      multi: true,
      targets,
      inRangeCount: inRangeList.length,
      totalCount: targets.length,
      ok: inRangeList.length > 0,
      pt: targets[0].pt,
      entity: targets[0].entity,
      d: maxD,
      maxRange: maxR,
      mode: `MULTI-GPS (${inRangeList.length}/${targets.length})`,
      label: `${targets.length}개 타겟 지정됨`
    };
  }

  let pt = null, label = '', entity = null, mode = 'NONE';
  const dir = P.seekDir || P.f;
  let best = null, bestScore = Infinity;
  const sdbPool = [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
  for (const g of sdbPool) {
    if (!g.alive || g.friendly) continue;
    const rel = V.sub(g.pos, P.pos), d = V.len(rel);
    const ang = V.angle(rel, dir);
    if (ang > S.autoSnapConeDeg * D2R) continue;
    const inFlight = (W.sdbs || []).filter((m) => m.alive && m.targetEntity === g).length;
    const score = ang * 18000 + d * 0.35 + inFlight * 12000;
    if (score < bestScore) { best = g; bestScore = score; }
  }
  if (best) {
    entity = best;
    pt = best.pos.slice();
    mode = P.hasB61_13 ? 'NUKE-GPS' : P.hasSpear3 ? 'TRI-AUTO' : P.hasJsow ? 'JSOW-AUTO' : P.hasAasm ? 'IIR-AUTO' : P.hasGbu27 ? 'FLIR-LGB' : P.hasGbu31 ? 'EOTS-AUTO' : 'AUTO-TGT';
    label = best.name || (best.kind === 'silo' ? 'SILO' : best.kind.toUpperCase());
  }

  const maxR = calcSdbMaxRange(P, pt ? pt[1] : 0);
  const maxPinCnt = getSdbPinCap(P);
  if (!pt) return { ok: false, maxRange: maxR, mode: 'NO TGT', label: `맵(M) 좌표 지정(최대 ${maxPinCnt}개) 또는 전방 표적 조준 필요` };
  const d = Math.hypot(pt[0] - P.pos[0], pt[2] - P.pos[2]);
  const asmNoMin = !!(W && W.mpAsmState && W.mpAsmState.active);
  const inRange = d <= maxR && (asmNoMin || d >= S.minRange) && !P.onGround;
  return { multi: false, ok: inRange, pt, entity, d, maxRange: maxR, mode, label };
}

function launchSingleSdb(W, P, tgtPt, tgtEntity, idxOffset) {
  const S = sdbSpec(P);
  const side = (P.bombSide = -(P.bombSide || 1));
  const bayIdx = idxOffset || 0;
  const glideKey = P.hasB61_13 ? 'b61_13' : P.hasSpear3 ? 'spear3' : P.hasJsow ? 'jsow' : P.hasKggb ? 'kggb' : P.hasLs6 ? 'ls6' : P.hasUmpk1500 ? 'umpk1500' : P.hasUmpk500 ? 'umpk500' : P.hasAasm ? 'aasm' : P.hasGbu27 ? 'gbu27' : P.hasGbu32 ? 'gbu32' : P.hasGbu31 ? 'gbu31' : 'sdb';
  const bombType = P.hasB61_13 ? 'b61_13' : P.hasSpear3 ? 'spear3' : P.hasJsow ? 'jsow' : P.hasAasm ? 'aasm' : P.hasGbu27 ? 'gbu27' : P.hasGbu31 ? 'gbu31' : glideKey;
  const relGlide = consumePylonStore(P, 'glide', glideKey, side);
  const sMnt = (typeof resolveWeaponLaunchMount === 'function')
    ? resolveWeaponLaunchMount(P, 'sdb', glideKey, relGlide, side)
    : null;
  const pos = sMnt ? V.madd(sMnt.pos, P.u, -(bayIdx % 3) * 0.14) : V.madd(V.madd(V.madd(P.pos, P.r, side * (1.0 + (bayIdx % 2) * 0.5)), P.u, -1.1 - (bayIdx * 0.12)), P.f, (1.5 - (bayIdx % 4)) * 0.8);
  const isPowered = !!(P.hasAasm || P.hasSpear3 || (S && S.boostAccel));
  const initBoost = isPowered ? V.mul(P.f, 35) : [0, 0, 0];
  const vel = V.add(V.add(V.add(P.vel.slice(), initBoost), sMnt ? (sMnt.ejectVel || [0, 0, 0]) : [0, 0, 0]), [side * (1.0 + (bayIdx % 3) * 0.4), isPowered ? -0.8 : (-2.0 - (bayIdx % 3) * 0.5), 0]);
  if (!W.sdbs) W.sdbs = [];
  const sdbObj = {
    id: ++_id, type: bombType, name: S.name, spec: S, owner: P,
    hp: S.hp, hpMax: S.hp, radius: P.hasB61_13 ? 5.2 : (P.hasGbu27 || P.hasGbu31) ? 4.5 : 3, hitRadius: S.hitRadius,
    pos, vel, mountType: sMnt ? sMnt.mountType : 'underwing', stationId: sMnt ? sMnt.stationId : null,
    target: tgtPt.slice(), targetEntity: tgtEntity || null,
    wingsOpen: false, rocketBoosting: isPowered, phase: 'DEPLOY', t: 0, alive: true, trail: []
  };
  W.sdbs.push(sdbObj);
  if (typeof triggerStealthBayOpen === 'function') triggerStealthBayOpen(P, W);
  if (typeof noteCamoFired === 'function') noteCamoFired(W, P);   // 광학 위장 3초 해제
  if (W.isMultiplayer && typeof window !== 'undefined' && window.MP_NET && window.MP_NET.isActive()) {
    const mpBombId = `sdb_${sdbObj.id}_${Math.round((W.t || 0) * 1000)}`;
    sdbObj.mpBombId = mpBombId;
    window.MP_NET.sendWeaponFire({
      kind: 'sdb',
      wpnKey: bombType,
      origin: pos.slice(),
      vel: vel.slice(),
      target: tgtPt.slice(),
      bombId: mpBombId,
      isNuke: isNukeBombObj(sdbObj),
    });
  }
  P.st.sdb--;
  if (P.variantAmmo && P.variantAmmo.glide && P.variantAmmo.glide[glideKey] > 0) P.variantAmmo.glide[glideKey]--;
  if (relGlide && relGlide.zone === 'external' && S && S.lb >= 400 && typeof applyStoreReleaseRollImpulse === 'function') {
    applyStoreReleaseRollImpulse(P, S.lb, relGlide.arm < 0 ? -1 : relGlide.arm > 0 ? 1 : side, Math.abs(relGlide.arm));
  }
  W.stats.launched++;
  if (W.stats && W.stats.shotsFired) {
    if (P.hasGbu27 || (P.hasGbu31 && !P.hasAasm) || P.hasB61_13) W.stats.shotsFired.bomb++;
    else W.stats.shotsFired.agm++;
  }
  consumeAsmSpeedBoost(W);
}

function fireSdb(W) {
  const P = W.player; if (!P.alive) return;
  const S = sdbSpec(P);
  if ((P.st.sdb || 0) <= 0) { msg(W, `${S.name} 소진`, 1.5); return; }
  if (P.onGround) { msg(W, '지상에서는 투하 불가', 1.5); return; }
  const sol = getSdbSolution(W, P);
  if (!sol || (!sol.pt && !sol.multi)) {
    msg(W, `${S.name}: 맵(M)에서 표적을 찍거나 전방 ±${S.autoSnapConeDeg}° 내 지상 표적을 바라보세요`, 2);
    return;
  }

  const wTag = P.hasB61_13 ? 'B61-13 NUKE' : P.hasSpear3 ? 'SPEAR 3' : P.hasJsow ? 'JSOW' : P.hasKggb ? 'KGGB' : P.hasAasm ? 'AASM HAMMER' : P.hasGbu27 ? 'GBU-27 LGB' : P.hasGbu31 ? 'JDAM' : 'SDB';
  const guideTxt = P.hasB61_13
    ? 'INS/GPS 전술핵 활공 유도 (치명 9.0km · 충격파 14.5km — 안전 이탈 권고)'
    : P.hasSpear3
      ? '소형 터보젯 추진 및 삼중모드 INS/GPS'
      : P.hasAasm
        ? '로켓 부스터 점화 및 INS/GPS+IIR'
        : P.hasGbu27
          ? 'FLIR/DLIR 정밀 레이저 유도 (BLU-109 벙커버스터)'
          : 'INS/GPS';

  // [다중 표적 동시 일제 투하 모드 (MULTI-GPS SALVO)]
  if (sol.multi) {
    const readyList = sol.targets.filter((t) => t.ok);
    const outList = sol.targets.filter((t) => !t.ok);
    if (readyList.length === 0) {
      const minD = (Math.min(...sol.targets.map((t) => t.d)) / 1000).toFixed(1);
      msg(W, `${S.name}: 지정된 ${sol.totalCount}개 타겟 모두 투하 가능 사거리(${(sol.maxRange / 1000).toFixed(1)}km) 밖입니다! (최단 표적 ${minD}km — 고도·속도를 높이거나 더 접근하세요)`, 2.8);
      return;
    }
    const fireCount = Math.min(P.st.sdb, readyList.length);
    for (let i = 0; i < fireCount; i++) {
      const t = readyList[i];
      launchSingleSdb(W, P, t.pt, t.entity, i);
    }
    const remainingTargets = readyList.slice(fireCount).concat(outList);
    P.sdbPts = remainingTargets.map((t) => t.rawPt);
    P.kh29Pt = P.sdbPts.length ? P.sdbPts[P.sdbPts.length - 1].slice() : null;

    call(W, `${wTag} SALVO AWAY x${fireCount}`, P.hasB61_13 ? '#ff9e44' : '#7dff8a');
    msg(W, `${S.name} ${fireCount}발 동시 일제 발사! ${guideTxt}로 정밀 유도됩니다${P.sdbPts.length ? ' (사거리 밖 잔여 핀 ' + P.sdbPts.length + '개 유지)' : ''}`, 3.8);
    return;
  }

  // [단일 전방 자동 포착 모드 (AUTO-TGT / EOTS-AUTO / IIR-AUTO / NUKE-GPS)]
  if (!sol.ok) {
    if (sol.d > sol.maxRange) {
      msg(W, `${S.name}: 사거리 부족! (거리 ${(sol.d / 1000).toFixed(1)}km > 현재 사거리 ${(sol.maxRange / 1000).toFixed(1)}km — 더 접근하세요)`, 2.5);
    } else {
      msg(W, `${S.name}: 최소 사거리(${S.minRange}m) 이내입니다`, 1.5);
    }
    return;
  }

  launchSingleSdb(W, P, sol.pt, sol.entity, 0);
  call(W, `${wTag} AWAY [${sol.mode}]`, P.hasB61_13 ? '#ff9e44' : '#7dff8a');
  msg(W, `${S.name} 발사 [${sol.label}] — ${guideTxt}로 목표까지 정밀 타격합니다`, 3.5);
}

function stepTacticalNukeWave(W, dt) {
  if (!W || !W.nukeWave || !W.nukeWave.isTacticalB6113) return;
  const nw = W.nukeWave;
  const P = W.player;
  nw.t += dt;
  nw.r += nw.spd * dt;
  if (P && P.alive && !nw.hitPlayer) {
    const dPlayer = V.dist(P.pos, nw.pos);
    if (nw.r >= dPlayer) {
      nw.hitPlayer = true;
      if (dPlayer <= nw.lethalR) {
        if (!W.god && !W.arenaGod) {
          call(W, 'CAUGHT IN B61-13 NUCLEAR BLAST', '#f44');
          killAc(W, P, `B61-13 전술핵 치명 반경(${(nw.lethalR / 1000).toFixed(1)}km) 내 피폭`);
        }
      } else if (dPlayer <= nw.maxR) {
        const shk = clamp(1 - (dPlayer - nw.lethalR) / Math.max(1, nw.maxR - nw.lethalR), 0.12, 1);
        if (P.w) { P.w[0] += rsym(1.5) * shk; P.w[2] += rsym(2.2) * shk; }
        if (!W.god && !W.arenaGod) hurt(W, P, Math.round(30 * shk), 'B61-13 전술핵 외곽 충격파');
        call(W, 'B61-13 SHOCKWAVE IMPACT', '#fa4');
      } else {
        call(W, 'B61-13 SAFE SEPARATION', '#7dff8a');
      }
    }
  }
  if (nw.r > nw.maxR * 1.35) W.nukeWave = null;
}

function sdbExplode(W, a, pos) {
  pos = pos || (a && a.pos) || [0, 0, 0];
  const S = a.spec || SDB;
  a.alive = false;
  const pool = [...W.bombers, ...W.escorts, ...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []), ...W.allies];

  // B61-13 전술핵 활공폭탄: 실제 3차원 거리 기반 정직한 광역 핵폭발 (치명 9.0km / 충격파 14.5km — 맵 전체 강제 즉사 없음)
  if (a.type === 'b61_13' || S.isNukeGlide) {
    const lethalR = S.lethalRadius || 9000;
    const shockR = S.shockwaveRadius || 14500;
    W.flash = Math.max(W.flash || 0, 1.45);
    W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: true, dur: 4.5 });
    W.nukeWave = {
      pos: pos.slice(),
      r: 120,
      maxR: shockR,
      lethalR,
      spd: 1200,
      t: 0,
      hitPlayer: false,
      isTacticalB6113: true,
      name: S.name,
    };
    let hit = 0;
    const nukeEventId = `b61_${Math.round((W.t || 0) * 1000)}_${Math.round(pos[0])}_${Math.round(pos[2])}`;
    const hitBaseTeams = new Set();
    for (const A of pool) {
      if (!A || !A.alive) continue;
      if (A.mpBaseTeam) {
        if (hitBaseTeams.has(A.mpBaseTeam)) continue;
      }
      const d = V.dist(A.pos, pos);
      const effR = A.radius || 0;
      if (d > shockR + effR) continue;
      if (A.mpBaseTeam) hitBaseTeams.add(A.mpBaseTeam);
      let dmg = 0;
      let cause = 'B61-13 전술핵 열폭풍';
      if (d <= lethalR + effR) {
        const frac = clamp(d / Math.max(1, lethalR), 0, 1);
        dmg = Math.round(18000 - 13800 * frac);
      } else {
        const frac = clamp((d - lethalR) / Math.max(1, shockR - lethalR), 0, 1);
        dmg = Math.round(1400 * (1 - 0.90 * frac));
        cause = 'B61-13 전술핵 외곽 충격파';
      }
      hurt(W, A, dmg, cause, { by: 'player', type: 'b61_13', isNuke: true, nukeEventId });
      if (!A.friendly) hit++;
    }
    // 치명 핵반경 내 비행 중인 적 미사일·SAM만 정직하게 소멸
    for (const s of (W.sams || [])) {
      if (s.alive && V.dist(s.pos, pos) <= lethalR) s.alive = false;
    }
    for (const m of (W.missiles || [])) {
      if (m.alive && m.owner !== W.player && V.dist(m.pos, pos) <= lethalR) m.alive = false;
    }
    if (hit > 0 && W.stats && W.stats.hits) W.stats.hits.bomb++;
    call(W, `B61-13 DETONATION (${hit} TARGETS IN BLAST)`, '#ff9e44');
    msg(W, `☢ ${S.name} 착탄 기폭! 치명 ${(lethalR / 1000).toFixed(1)}km · 충격파 ${(shockR / 1000).toFixed(1)}km 내 ${hit}개 표적 피폭`, 4.2);
    return;
  }

  W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: true });
  let hit = 0;
  const hitBaseTeams = new Set();
  for (const A of pool) {
    if (!A.alive) continue;
    if (A.mpBaseTeam && hitBaseTeams.has(A.mpBaseTeam)) continue;
    const d = V.dist(A.pos, pos);
    if (d > S.radius + (A.radius || 0)) continue;
    if (A.mpBaseTeam) hitBaseTeams.add(A.mpBaseTeam);
    const k = clamp(d / S.radius, 0, 1);
    const resMul = A.isSubPart ? subBombResistMul(a.type) : 1.0;
    const matchMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul(a.type || 'sdb', A) : 1.0;
    const buddyS = (typeof getBuddyLaserBonusForPos === 'function') ? getBuddyLaserBonusForPos(W, A.pos) : { active: false, dmgMul: 1.0 };
    const dmg = (A.kind === 'ship' ? S.dmg : S.dmg * (1 - 0.35 * k)) * resMul * matchMul * buddyS.dmgMul;
    hurt(W, A, dmg, S.name, { by: 'player', type: a.type || 'sdb' });
    if (buddyS.active && typeof call === 'function') call(W, '🎯 BUDDY LASE PRECISION HIT (+20% DMG)', '#7dff8a');
    if (!A.friendly) hit++;
  }
  if (hit > 0 && W.stats && W.stats.hits) {
    if (a.type === 'gbu27' || a.type === 'gbu31') W.stats.hits.bomb++;
    else W.stats.hits.agm++;
  }
  if (typeof mpSurfaceSplash === 'function') hit += mpSurfaceSplash(W, pos, S.radius, S.dmg * 0.8, S.name, { includeRemote: false, falloff: 0.35 });
  if (!hit) msg(W, `${S.name} 착탄 폭발`, 2);
}

function stepSdbBomb(W, a, dt) {
  const S = a.spec || SDB;
  a.t += dt;
  const prevPos = a.pos.slice();

  if (a.targetEntity && a.targetEntity.alive) {
    a.target = a.targetEntity.pos.slice();
  }
  const tgtPos = [a.target[0], Math.max(0, terrainH(a.target[0], a.target[2])), a.target[2]];
  if (a.targetEntity && a.targetEntity.alive) tgtPos[1] = a.targetEntity.pos[1];

  let spd = V.len(a.vel) || 1;
  let dir = V.mul(a.vel, 1 / spd);
  const dx = tgtPos[0] - a.pos[0], dz = tgtPos[2] - a.pos[2];
  const horizDist = Math.hypot(dx, dz);
  const hDir = horizDist > 1 ? [dx / horizDist, 0, dz / horizDist] : [dir[0], 0, dir[2]];

  const isAasm = a.type === 'aasm' || !!S.boostAccel;
  const boosting = isAasm && a.t >= S.deployT && a.t < (S.boostDur || 16.0);
  a.rocketBoosting = boosting;

  if (a.t < S.deployT) {
    a.phase = 'DEPLOY';
    a.vel[1] -= G0 * (isAasm ? 0.35 : 0.75) * dt;
  } else {
    if (!a.wingsOpen) a.wingsOpen = true;
    const altAboveTgt = a.pos[1] - tgtPos[1];

    if (horizDist <= S.diveDist || (!boosting && altAboveTgt > horizDist * 0.85)) {
      a.phase = 'DIVE';
      const wantDir = V.norm(V.sub([tgtPos[0], tgtPos[1] + 1.5, tgtPos[2]], a.pos));
      const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
      const maxTurn = S.turn * 1.45 * D2R * dt;
      dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);
      const diveSin = -dir[1];
      const boostAcc = boosting ? (S.boostAccel || 135) : 0;
      const maxDiveSpd = isAasm ? (S.maxBoostSpd || 540) : 420;
      spd = clamp(spd + (boostAcc + G0 * diveSin - 0.00014 * spd * spd) * dt, S.minGlideSpd, maxDiveSpd);
      a.vel = V.mul(dir, spd);
    } else {
      a.phase = boosting ? 'BOOST' : 'GLIDE';
      let maxTerr = Math.max(0, terrainH(a.pos[0], a.pos[2]));
      for (const lookD of [400, 900, 1600, 2400]) {
        if (lookD > horizDist) break;
        const lx = a.pos[0] + hDir[0] * lookD, lz = a.pos[2] + hDir[2] * lookD;
        maxTerr = Math.max(maxTerr, terrainH(lx, lz));
      }
      // AASM 로켓 부스트 중에는 저공에서 발사해도 순항 고도(표적+320m 또는 지형+140m)로 상승·유지하며 미사일처럼 고속 비행!
      let reqSlope;
      if (boosting) {
        const cruiseY = Math.max(tgtPos[1] + 280, maxTerr + S.terrainMargin + 60);
        reqSlope = clamp((cruiseY - a.pos[1]) / Math.max(horizDist * 0.35, 600), -0.15, 0.28);
      } else {
        reqSlope = clamp((tgtPos[1] + 35 - a.pos[1]) / Math.max(horizDist, 1), -0.22, -0.045);
      }
      let wantVy = spd * reqSlope;
      if (a.pos[1] < maxTerr + S.terrainMargin) {
        wantVy = Math.max(wantVy, boosting ? 65 : 25);
      }
      const wantDir = V.norm([hDir[0], wantVy / Math.max(spd, 1), hDir[2]]);
      const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
      const maxTurn = S.turn * (boosting ? 1.25 : 1.0) * D2R * dt;
      dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);

      if (boosting) {
        spd = Math.min(S.maxBoostSpd || 520, spd + (S.boostAccel || 135) * dt);
      } else {
        const sinGamma = -dir[1];
        const dragDecel = (G0 / S.glideLD) * (spd / 230);
        spd = Math.max(S.minGlideSpd, spd + (G0 * sinGamma - dragDecel) * dt);
      }
      a.vel = V.mul(dir, spd);
    }
  }

  a.pos = V.madd(a.pos, a.vel, dt);
  if (((a.t * 15) | 0) !== (((a.t - dt) * 15) | 0)) {
    a.trail.push(a.pos.slice());
    if (a.trail.length > 40) a.trail.shift();
  }

  const scTgt = segClosest(V.sub(tgtPos, prevPos), V.mul(a.vel, -1), dt);
  if (scTgt.dist <= 16) {
    sdbExplode(W, a, tgtPos);
    return;
  }
  const sdbPool = [...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])];
  for (const g of sdbPool) {
    if (!g.alive) continue;
    const d0 = V.sub(g.pos, prevPos), sc = segClosest(d0, V.sub(g.vel || ZERO, a.vel), dt);
    if (sc.dist <= (g.radius || 12) + 8) {
      sdbExplode(W, a, g.pos);
      return;
    }
  }
  const gh = terrainH(a.pos[0], a.pos[2]);
  if (a.pos[1] <= gh) {
    sdbExplode(W, a, a.pos.slice());
    return;
  }
  if (a.t > S.life) a.alive = false;
}

