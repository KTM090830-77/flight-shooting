// Extracted from sim/systems.js — Subsystem damage, fires, multi-engine, ejection & debris
const SUBSYS_KEYS = ['radome', 'cockpit', 'wingL', 'wingR', 'fuselage', 'engL', 'engR', 'computer'];

const SUBSYS_LABELS = {
  radome: '레이돔(RADAR)',
  cockpit: '콕핏(PILOT)',
  wingL: '좌측 주익(L-WING)',
  wingR: '우측 주익(R-WING)',
  fuselage: '중앙 동체(FUSELAGE)',
  engL: '좌측 엔진(L-ENG)',
  engR: '우측 엔진(R-ENG)',
  eng1: '1번 엔진(ENG-1)',
  eng2: '2번 엔진(ENG-2)',
  eng3: '3번 엔진(ENG-3)',
  eng4: '4번 엔진(ENG-4)',
  eng5: '5번 엔진(ENG-5)',
  eng6: '6번 엔진(ENG-6)',
  computer: '비행·무장 컴퓨터(FCS)',
  mainRotor: '메인 로터(M-ROTOR)',
  tailRotor: '테일 로터(T-ROTOR)',
  avionics: '항전·사통(AVIONICS)',
};

function getPlayerEngineCount(P) {
  if (!P || !P.ac) return 2;
  if (typeof getEngineCountAc === 'function') return Math.max(1, getEngineCountAc(P.ac, P));
  return (typeof isSingleEngineAc === 'function' && isSingleEngineAc(P.ac, P)) ? 1 : 2;
}

function getEngineSlotKeys(P) {
  const n = getPlayerEngineCount(P);
  if (n <= 1) return ['L'];
  if (n === 2) return ['L', 'R'];
  const out = [];
  for (let i = 1; i <= n; i++) out.push(String(i));
  return out;
}

function engSlotToPartKey(slotKey) {
  if (slotKey === 'L') return 'engL';
  if (slotKey === 'R') return 'engR';
  return 'eng' + String(slotKey);
}

function engPartKeyToSlot(partKey) {
  if (partKey === 'engL') return 'L';
  if (partKey === 'engR') return 'R';
  if (typeof partKey === 'string' && /^eng[1-6]$/.test(partKey)) return partKey.slice(3);
  return 'L';
}

function isEnginePartKey(partKey) {
  return partKey === 'engL' || partKey === 'engR' || (typeof partKey === 'string' && /^eng[1-6]$/.test(partKey));
}

function resolveEngineSlotArg(P, arg) {
  const n = getPlayerEngineCount(P);
  if (n <= 1) {
    if (arg === 'L' || arg === 1 || arg === '1' || arg == null) return 'L';
    return null;
  }
  if (n === 2) {
    if (arg === 'L' || arg === 1 || arg === '1') return 'L';
    if (arg === 'R' || arg === 2 || arg === '2') return 'R';
    return null;
  }
  if (arg === 'L') return '1';
  if (arg === 'R') return String(n);
  const idx = parseInt(arg, 10);
  if (idx >= 1 && idx <= n) return String(idx);
  return null;
}

function getEngineSlotLabel(P, slotKey) {
  const n = getPlayerEngineCount(P);
  if (n <= 1) return '단발 엔진';
  if (n === 2) return slotKey === 'L' ? '좌측 엔진(1번)' : '우측 엔진(2번)';
  return `${slotKey}번 엔진`;
}

function syncMultiEngineAggregates(P) {
  if (!P || !P.subsys) return;
  const n = getPlayerEngineCount(P);
  if (n < 3) return;
  const sys = P.subsys;
  const half = Math.floor(n / 2);
  const leftKeys = [];
  const rightKeys = [];
  for (let i = 1; i <= n; i++) {
    const pk = 'eng' + i;
    if (!sys[pk]) continue;
    if (i <= half) leftKeys.push(pk);
    else rightKeys.push(pk);
  }
  const agg = (dst, keys) => {
    if (!dst || !keys.length) return;
    let sumRatio = 0, sumSev = 0, allDead = true;
    for (const k of keys) {
      const pt = sys[k];
      sumRatio += pt.ratio || 0;
      sumSev += pt.sev || 0;
      if (!pt.dead) allDead = false;
    }
    dst.ratio = clamp(sumRatio / keys.length, 0, 1);
    dst.dmg = dst.max * dst.ratio;
    dst.sev = clamp(sumSev / keys.length, 0, 1);
    dst.dead = allDead;
  };
  agg(sys.engL, leftKeys);
  agg(sys.engR, rightKeys);
}

function initSubsystems(P) {
  if (!P || !P.ac) return null;
  if (!P.subsys) {
    const baseHp = P.ac.hp || 120;
    const isHeli = !!P.ac.isHeli;
    const isAtk = typeof isAttackAc === 'function' && isAttackAc(P.ac);
    const isAtkHeli = isHeli && (P.ac.key === 'ah64e' || P.ac.key === 'ka52' || P.ac.key === 'z10me');
    const isCoaxial = !!(isHeli && P.ac.rotorSpec && P.ac.rotorSpec.coaxial);
    const R = SUBSYS_SPEC.hpRatio;
    const mkPart = (ratio, armorMul) => {
      const mx = Math.max(12, Math.round(baseHp * ratio * (armorMul || 1)));
      return { dmg: 0, max: mx, ratio: 0, sev: 0, dead: false };
    };
    P.subsys = {
      isHeli,
      radome:   mkPart(R.radome, 1),
      cockpit:  mkPart(R.cockpit, isAtkHeli ? 2.25 : isHeli ? 1.55 : (isAtk ? 2.1 : 1.15)),
      wingL:    mkPart(R.wingL, 1),
      wingR:    mkPart(R.wingR, 1),
      fuselage: mkPart(R.fuselage, isAtkHeli ? 1.38 : isHeli ? 1.22 : (isAtk ? 1.25 : 1)),
      engL:     mkPart(R.engL, isHeli ? 1.15 : 1),
      engR:     mkPart(R.engR, isHeli ? 1.15 : 1),
      computer: mkPart(R.computer, 1),
      shockWinT: 0,
      shockAccum: 0,
      rearmDone: false,
      repairTotalT: 0,
      repairElapsedT: 0,
      fires: {},
    };
    if (isHeli) {
      P.subsys.mainRotor = mkPart(0.56, isAtkHeli ? 1.15 : 1.0);
      P.subsys.tailRotor = Object.assign(mkPart(0.38, 1.0), { immune: isCoaxial });
      P.subsys.avionics = mkPart(0.46, isAtkHeli ? 1.1 : 1.0);
    }
    const engCnt = getPlayerEngineCount(P);
    if (engCnt >= 3) {
      for (let i = 1; i <= engCnt; i++) {
        P.subsys['eng' + i] = mkPart(R.engL, 1);
      }
    }
  }
  return P.subsys;
}

function repairAllSubsystemsExceptCockpit(P) {
  const sys = initSubsystems(P);
  if (!sys) return;
  for (const k of ['computer', 'radome', 'fuselage', 'wingL', 'wingR', 'engL', 'engR', 'eng1', 'eng2', 'eng3', 'eng4', 'eng5', 'eng6', 'mainRotor', 'tailRotor', 'avionics']) {
    const pt = sys[k];
    if (pt) { pt.dmg = 0; pt.ratio = 0; pt.sev = 0; pt.dead = false; }
  }
  sys.fires = {};
  const allSlots = ['L', 'R', '1', '2', '3', '4', '5', '6'];
  for (const s of allSlots) {
    if (P.engFuelCut) P.engFuelCut[s] = false;
    if (P.engExtinguished) P.engExtinguished[s] = false;
    if (P.engExploded) P.engExploded[s] = false;
    if (P.engFireSec) P.engFireSec[s] = 0;
    if (P.engThermalDmg) P.engThermalDmg[s] = null;
    if (P.engSpoolT) P.engSpoolT[s] = 0;
  }
  P.engVibAmp = 0;
  P.fireFuelBurnLbPerSec = 0;
  const isRavenAc = !!(P.ac && P.ac.key === 'adf11f');
  if (isRavenAc && sys.cockpit) {
    sys.cockpit.dmg = 0; sys.cockpit.ratio = 0; sys.cockpit.sev = 0; sys.cockpit.dead = false;
  }
  P.hp = Math.max(1, Math.round(P.ac.hp * (isRavenAc ? 1 : (1 - sys.cockpit.ratio))));
}

function resetPlayerEngineState(P) {
  if (!P) return;
  const allSlots = ['L', 'R', '1', '2', '3', '4', '5', '6'];
  for (const s of allSlots) {
    if (P.engFuelCut) P.engFuelCut[s] = false;
    if (P.engExtinguished) P.engExtinguished[s] = false;
    if (P.engExploded) P.engExploded[s] = false;
    if (P.engFireSec) P.engFireSec[s] = 0;
    if (P.engThermalDmg) P.engThermalDmg[s] = null;
    if (P.engSpoolT) P.engSpoolT[s] = 0;
  }
  P.engVibAmp = 0;
  P.fireFuelBurnLbPerSec = 0;
  P.lastEngRestartOutcome = null;
  P.mw1Active = null;
  if (P.ccrp) P.ccrp.armed = false;
  if (P.subsys && P.subsys.fires) P.subsys.fires = {};
}

function repairAllSubsystemsFull(P) {
  if (!P) return;
  repairAllSubsystemsExceptCockpit(P);
  const ck = P.subsys && P.subsys.cockpit;
  if (ck) { ck.dmg = 0; ck.ratio = 0; ck.sev = 0; ck.dead = false; }
  resetPlayerEngineState(P);
  P.hp = P.hpMax || (P.ac && P.ac.hp) || P.hp || 100;
}

function applySeveredWingStoreLoss(W, P, wingKey) {
  if (!P || !P.st) return 0;
  const sideSign = wingKey === 'wingL' ? -1 : 1;
  const sideKr = wingKey === 'wingL' ? '좌익' : '우익';
  let totalLost = 0;
  const lostParts = [];

  if (P.pylonItems && P.pylonItems.length) {
    const dtTotalBefore = P.pylonItems.reduce((s, it) => s + (it.cat === 'droptank' && it.qty > 0 ? it.qty : 0), 0);
    let lostTanks = 0;
    const catToSt = (it) => {
      if (it.cat === 'ir') return 'aim9';
      if (it.cat === 'sarh') return 'aim7';
      if (it.cat === 'arh' || it.cat === 'bvr') {
        const wid = String(it.wpnId || it.resolvedKey || '').toLowerCase();
        if (wid === 'aim7' || wid === 'r27er' || wid === 'r27r' || wid === 'super530d' || wid === 'r530' || wid === 'pl11') return 'aim7';
        return 'aim120';
      }
      if (it.cat === 'bomb') return 'bomb';
      if (it.cat === 'glide') return 'sdb';
      if (it.cat === 'agm' || it.cat === 'kab500') return 'agm';
      if (it.cat === 'kh59') return 'kh59';
      if (it.cat === 'cruise') return 'kh69';
      if (it.cat === 'kh29') return 'kh29';
      if (it.cat === 'kh47') return 'kh47';
      if (it.cat === 'ashm') return 'ashm';
      if (it.cat === 'arm') return 'kh31p';
      if (it.cat === 'rocket') return 'rocket';
      if (it.cat === 'vikhr') return 'vikhr';
      if (it.cat === 'torpedo') return 'torpedo';
      if (it.cat === 'asroc') return 'asroc';
      return null;
    };
    const catToVarBucket = { bomb: 'bomb', glide: 'glide', agm: 'agm', kab500: 'agm', arm: 'arm', cruise: 'cruise' };

    for (const it of P.pylonItems) {
      if (!(it.qty > 0)) continue;
      if (it.zone !== 'external') continue; // 내부 무장창은 동체에 있으므로 보존
      if ((it.arm || 0) * sideSign <= 0.05) continue; // 반대편 날개 및 중앙선 파일런은 보존
      const lostQty = it.qty;
      it.qty = 0;
      totalLost += lostQty;
      if (it.cat === 'droptank') {
        lostTanks += lostQty;
      } else {
        const sk = catToSt(it);
        if (sk && (P.st[sk] || 0) > 0) {
          P.st[sk] = Math.max(0, P.st[sk] - lostQty);
        }
        const vb = catToVarBucket[it.cat];
        if (vb && P.variantAmmo && P.variantAmmo[vb]) {
          const sub = it.resolvedKey || it.wpnId;
          if (sub && P.variantAmmo[vb][sub] != null) {
            P.variantAmmo[vb][sub] = Math.max(0, P.variantAmmo[vb][sub] - lostQty);
          }
        }
        if (sk === 'bomb' && Array.isArray(P.bombArms) && P.bombArms.length) {
          let rem = lostQty;
          for (let i = P.bombArms.length - 1; i >= 0 && rem > 0; i--) {
            if (P.bombArms[i] * sideSign > 0.05) { P.bombArms.splice(i, 1); rem--; }
          }
        }
        lostParts.push(`${it.name || it.cat} x${lostQty}`);
      }
    }
    if (lostTanks > 0 && dtTotalBefore > 0) {
      const lostFuel = Math.round((P.extFuel || 0) * clamp(lostTanks / dtTotalBefore, 0, 1));
      P.extFuel = Math.max(0, (P.extFuel || 0) - lostFuel);
      lostParts.push(`보조탱크 x${lostTanks}`);
    }
    recalcPlayerPylonState(P);
  } else {
    // 커스텀 파일런 메타가 없는 기본 로드아웃: 내부 무장창 전용 스텔스기는 보존, 외부 장착 기체는 외장 무장의 절반 손실
    const isInternalOnly = !!(typeof STORES !== 'undefined' && STORES.internalAc && STORES.internalAc.includes(P.ac.key) && !P.externalStrike);
    if (!isInternalOnly) {
      const wingKeys = ['aim9', 'aim120', 'aim7', 'bomb', 'sdb', 'agm', 'kh59', 'kh69', 'kh29', 'ashm', 'kh31p', 'rocket', 'vikhr', 'torpedo'];
      for (const k of wingKeys) {
        const cur = P.st[k] || 0;
        if (cur <= 0) continue;
        const dropN = Math.floor(cur / 2);
        if (dropN > 0) {
          P.st[k] = cur - dropN;
          totalLost += dropN;
          lostParts.push(`${k.toUpperCase()} x${dropN}`);
        }
      }
      if (P.hasDropTank && (P.dropTankCount || 2) >= 2 && (P.extFuel || 0) > 0) {
        const lostF = Math.round(P.extFuel * 0.5);
        P.extFuel = Math.max(0, P.extFuel - lostF);
        P.dropTankCount = Math.max(1, (P.dropTankCount || 2) - 1);
        totalLost += 1;
        lostParts.push(`보조탱크 x1`);
      }
    }
  }

  if (totalLost > 0 && lostParts.length) {
    msg(W, `${sideKr} 절단으로 외장 파일런 무장 소실: ${lostParts.slice(0, 4).join(', ')}`, 4.5);
  }
  return totalLost;
}

function addSubsysDmg(W, P, key, amount) {
  const sys = initSubsystems(P);
  if (!sys || amount <= 0) return;
  const singleEng = isSingleEngineAc(P.ac, P);
  if (singleEng && (key === 'engL' || key === 'engR')) {
    for (const ek of ['engL', 'engR']) {
      const pt = sys[ek];
      const wasDead = pt.dead;
      pt.dmg = Math.min(pt.max, pt.dmg + amount);
      pt.ratio = clamp(pt.dmg / pt.max, 0, 1);
      pt.sev = subsysSeverity(pt.ratio);
      pt.dead = pt.ratio >= 1 - 1e-5;
      if (!wasDead && pt.dead && ek === 'engL') {
        call(W, 'ENGINE DESTROYED — FLAME OUT!', '#ff3333');
        msg(W, '단발 엔진 완파! 추력이 완전히 상실되었습니다!', 4.5);
      }
    }
    return;
  }

  const pt = sys[key];
  if (!pt) return;
  const wasDead = pt.dead;
  const wasSev = pt.sev > 0;
  pt.dmg = Math.min(pt.max, pt.dmg + amount);
  pt.ratio = clamp(pt.dmg / pt.max, 0, 1);
  pt.sev = subsysSeverity(pt.ratio);
  pt.dead = pt.ratio >= 1 - 1e-5;

  // 비AESA 레이더 기체(다중 STT나 STT 주변추적이 없는 기체): 레이돔 유효 피탄 시 12% 확률로 레이더 즉시 고장!
  if (key === 'radome' && !pt.dead && amount >= 3.5 && !isAesaRadarAc(P.ac) && !P.ac.noRadar) {
    if (rnd() < SUBSYS_SPEC.nonAesaRadarFailProb) {
      pt.dmg = pt.max;
      pt.ratio = 1;
      pt.sev = 1;
      pt.dead = true;
      call(W, 'RADAR GIMBAL SHATTERED — RADAR OFFLINE!', '#ff4a4a');
      msg(W, '레이돔 피탄 충격으로 비AESA 레이더 구동부가 즉시 파손되었습니다! (레이더 사용 불가)', 4.5);
    }
  }

  if (!wasDead && pt.dead) {
    if (key === 'radome' && !P.ac.noRadar) {
      call(W, 'RADOME DESTROYED — RADAR OFFLINE!', '#ff4a4a');
      msg(W, '레이돔 완파! 레이더 기능이 완전히 상실되었습니다!', 4);
    } else if (key === 'wingL' || key === 'wingR') {
      if (checkRavenCatastrophicDetach(W, P, `${SUBSYS_LABELS[key]} 절단`)) return;
      const liftOk = isLiftingBodyAc(P.ac);
      call(W, `${key === 'wingL' ? 'LEFT' : 'RIGHT'} WING SEVERED!`, '#ff2222');
      msg(W, liftOk
        ? `${SUBSYS_LABELS[key]} 완파(절단)! 리프팅 바디 기체입니다 — FCS ON 및 255kt 이상 고속을 유지하면 스핀을 억제하고 생환할 수 있습니다!`
        : `${SUBSYS_LABELS[key]} 완파(절단)! 비대칭 양력 상실로 급격한 스핀 추락에 들어갑니다!`, 5);
      applySeveredWingStoreLoss(W, P, key);
    } else if (isEnginePartKey(key)) {
      syncMultiEngineAggregates(P);
      const inopL = !!(sys.engL.dead || (P.engExtinguished && P.engExtinguished.L) || (P.engExploded && P.engExploded.L));
      const inopR = !!(sys.engR.dead || (P.engExtinguished && P.engExtinguished.R) || (P.engExploded && P.engExploded.R));
      if (inopL && inopR && checkRavenCatastrophicDetach(W, P, 'RAW-F 양발 엔진 동작 불능')) return;
      const eLbl = getEngineSlotLabel(P, engPartKeyToSlot(key));
      call(W, `${eLbl} DESTROYED!`, '#ff5533');
      msg(W, `${eLbl} 완파! 잔여 엔진 추력 비행 및 비대칭 요잉이 발생합니다!`, 4);
    } else if (key === 'computer') {
      if (checkRavenCatastrophicDetach(W, P, 'RAW-F FCS 컴퓨터 완파')) return;
      P.fcs = false;
      call(W, 'FCS COMPUTER DESTROYED — FBW OFFLINE!', '#ff3355');
      msg(W, '비행·무장 제어 컴퓨터 완파! FCS가 강제 해제됩니다!', 4.5);
    }
  } else if (!wasSev && pt.sev > 0) {
    msg(W, `[계통 손상 30%+] ${SUBSYS_LABELS[key]} 성능 저하 시작 (${Math.round(pt.ratio * 100)}% 손상)`, 2.8);
  }
}

// ---- 플레이어 양측 주익 상실 ----
// 사출할 수 있는 상황이면 바로 끝내지 않고 조종 불능 낙하(stepWinglessFall)로 넘긴다. 사망 처리했으면 true.
const WING_LOSS_SPEC = { dragK: 0.0012, rollRate: 2.2 };   // 게임 설정값: 낙하 종단 속도 약 90 m/s, 초당 약 126° 회전
function loseBothWings(W, P, src) {
  if (!P.wingLoss && (typeof ejectBlockReason !== 'function' || ejectBlockReason(W))) {
    P.hp = 0;
    killAc(W, P, `${src} — 양측 주익(Left & Right Wings) 모두 완파`);
    return true;
  }
  if (!P.wingLoss) {
    P.wingLoss = { src };
    call(W, '⚠ BOTH WINGS GONE — EJECT!', '#ff3322');
    msg(W, '양쪽 주익을 잃었습니다! 조종할 수 없습니다 — 지면에 닿기 전에 비상 탈출하십시오 (Backspace 두 번)', 8);
  }
  return false;
}
function isWinglessFalling(p) {
  return !!(p.wingLoss && p.subsys && p.subsys.wingL.dead && p.subsys.wingR.dead);
}
// 양력 · 추력 · 조종 없이 회전하며 떨어진다. 지면에 닿으면 사망.
function stepWinglessFall(W, p, dt) {
  p.gLocT = Math.max(0, (p.gLocT || 0) - dt);   // 양력이 사라지면 G 가 풀려 의식이 돌아온다
  p.gStrain = Math.max(0, (p.gStrain || 0) - 0.36 * dt);
  p.gInputMul = 1; p.gTime = 0; p.G = 0; p.aoa = 0; p.ab = false; p.thr = 0; p.w = [0, 0, 0];
  if (p.onGround) {   // 지상에서 잃었으면 그 자리에 멈춘다
    p.vel = V.mul(p.vel, Math.max(0, 1 - 1.5 * dt));
    p.vel[1] = 0;
    p.pos = V.madd(p.pos, p.vel, dt);
    return;
  }
  const spd = V.len(p.vel);
  p.acc = V.madd([0, -G0, 0], p.vel, -WING_LOSS_SPEC.dragK * spd);
  p.vel = V.madd(p.vel, p.acc, dt);
  p.pos = V.madd(p.pos, p.vel, dt);
  if (spd > 1) p.f = V.norm(V.add(V.mul(p.f, 1 - 0.8 * dt), V.mul(p.vel, 0.8 * dt / spd)));
  p.r = V.norm(rotV(V.sub(p.r, V.mul(p.f, V.dot(p.r, p.f))), p.f, WING_LOSS_SPEC.rollRate * dt));
  p.u = V.norm(V.cross(p.f, p.r));
  if (p.pos[1] <= ejectGround(W, p.pos) + 2) {
    p.hp = 0;
    killAc(W, p, `${p.wingLoss.src} — 양측 주익 상실 추락`);
  }
}
function applyHeliSubsystemHit(W, P, amt, src, atkPos, atkVel) {
  const sys = initSubsystems(P);
  if (!sys || !P.alive) return;
  const ac = P.ac;
  const isAtkHeli = ac.key === 'ah64e' || ac.key === 'ka52' || ac.key === 'z10me';
  const isCoaxial = !!(ac.rotorSpec && ac.rotorSpec.coaxial);

  // 1) 23mm 미만 소구경 기관총/기총에 대한 헬기 장갑 감쇄 (공격헬기 45% 경감, 수송헬기 22% 경감)
  const srcStr = String(src || '');
  const isSmallArms = /7\.62mm|12\.7mm|14\.5mm|20mm|M61|GAU-12|GAU-22|M134|AAG|CIWS|기총/i.test(srcStr) && !/30mm|미사일|SAM|폭탄|로켓/i.test(srcStr);
  const effAmt = Math.max(1, amt * (isSmallArms ? (isAtkHeli ? 0.55 : 0.78) : 1.0));

  // 2) 피탄 로컬 좌표 산출
  let lx = 0, ly = 0, lz = 0;
  const hitPt = atkPos || (W.lastHitMeta && W.lastHitMeta.mslPos) || null;
  const hitVel = atkVel || (W.lastHitMeta && W.lastHitMeta.mslVel) || null;
  if (hitPt) {
    const rel = V.sub(hitPt, P.pos);
    const d = V.len(rel);
    if (d > 0.01 && d < 35) {
      lx = V.dot(rel, P.r);
      ly = V.dot(rel, P.u);
      lz = V.dot(rel, P.f);
    } else if (hitVel && V.len(hitVel) > 1) {
      const inc = V.norm(V.mul(hitVel, -1));
      lx = V.dot(inc, P.r) * 2.4 + rsym(0.8);
      ly = V.dot(inc, P.u) * 2.2 + rsym(0.7);
      lz = V.dot(inc, P.f) * 5.8 + rsym(1.2);
    }
  } else {
    lx = rsym(2.0); ly = rsym(2.0); lz = rsym(5.5);
  }

  let primary = 'fuselage';
  const zone = takeHitZone(W);
  if (zone) {
    primary = hitZoneKey(zone, true, getPlayerEngineCount(P));
  } else if (ly >= 1.35) {
    primary = 'mainRotor';
  } else if (lz <= -4.4) {
    primary = 'tailRotor';
  } else if (lz <= -1.1 && lz > -4.4) {
    // 3발 헬기: 좌측(1) · 로터 뒤 중앙(2) · 우측(3)
    primary = getPlayerEngineCount(P) >= 3 ? (lx < -0.7 ? 'eng1' : lx > 0.7 ? 'eng3' : 'eng2') : (lx < 0 ? 'engL' : 'engR');
  } else if (lz >= 2.2) {
    primary = ly > 0.25 ? 'cockpit' : 'avionics';
  } else {
    primary = 'fuselage';
  }

  const applyHeliPart = (key, dmgVal) => {
    const pt = sys[key];
    if (!pt || dmgVal <= 0) return;
    if (key === 'tailRotor' && (pt.immune || isCoaxial)) {
      // Ka-52 동축반전 로터: 테일로터가 없어 꼬리 피격 시 요잉 스핀 면역! 동체로 경감 분산
      if (typeof call === 'function') call(W, 'COAXIAL — TAIL ROTOR IMMUNE!', '#7dff8a');
      applyHeliPart('fuselage', dmgVal * 0.45);
      return;
    }
    const wasDead = pt.dead;
    const wasSev = pt.sev > 0;
    pt.dmg = Math.min(pt.max, pt.dmg + dmgVal);
    pt.ratio = clamp(pt.dmg / Math.max(1, pt.max), 0, 1);
    pt.sev = pt.ratio < 0.30 ? 0 : clamp((pt.ratio - 0.30) / 0.70, 0, 1);
    pt.dead = pt.ratio >= 0.999;

    if (!wasDead && pt.dead) {
      if (key === 'mainRotor') {
        call(W, '⚠ MAIN ROTOR CRITICAL — AUTOROTATION!', '#ff3322');
        msg(W, '메인 로터 치명 손상! 양력이 급락합니다 — 콜렉티브를 낮추고 즉시 오토로테이션 비상 착륙을 시도하세요!', 5);
      } else if (key === 'tailRotor') {
        call(W, '⚠ TAIL ROTOR LOST — TORQUE SPIN!', '#ff4433');
        msg(W, '테일 로터 파괴! 토크 반작용으로 기체가 고속 회전합니다! 콜렉티브를 줄이고 전진 속도를 유지하세요!', 5);
      } else if (key === 'avionics') {
        P.heliAutoHover = false;
        P.fcs = false;
        call(W, '⚠ AVIONICS DESTROYED — SAS & TADS OFFLINE!', '#ff6644');
        msg(W, '항전·사통 계통 완파! 자동 호버(SAS)가 해제되고 터렛 구동 속도가 급감합니다!', 4.5);
      } else if (isEnginePartKey(key)) {
        const lbl = key === 'engL' ? '좌측 터보샤프트' : key === 'engR' ? '우측 터보샤프트' : `${key.slice(3)}번 터보샤프트`;
        call(W, `⚠ ${lbl} 정지!`, '#ff5533');
        msg(W, `${lbl} 피탄 정지! 남은 엔진의 비상 정격을 쓰거나 오토로테이션으로 비상 착륙하세요.`, 4);
        syncMultiEngineAggregates(P);
      }
    } else if (!wasSev && pt.sev > 0) {
      msg(W, `[회전익 손상 30%+] ${SUBSYS_LABELS[key] || key} 성능 저하 (${Math.round(pt.ratio * 100)}%)`, 2.6);
    }
  };

  if (isSmallArms) {
    applyHeliPart(primary, effAmt * 0.85);
    if (primary !== 'fuselage') applyHeliPart('fuselage', effAmt * 0.16);
  } else {
    applyHeliPart(primary, effAmt * 0.75);
    applyHeliPart('fuselage', effAmt * 0.32);
    if (primary === 'mainRotor' || isEnginePartKey(primary)) {
      applyHeliPart('avionics', effAmt * 0.18);
    }
  }

  // 항전 계통 상태를 기존 computer/radome 참조 코드와 동기화
  if (sys.avionics && sys.computer && sys.radome) {
    sys.computer.ratio = sys.avionics.ratio;
    sys.computer.sev = sys.avionics.sev;
    sys.computer.dead = sys.avionics.dead;
    sys.radome.ratio = sys.avionics.ratio;
    sys.radome.sev = sys.avionics.sev;
    sys.radome.dead = sys.avionics.dead;
  }

  // 엔진 화재 발화 판정
  if (typeof tryIgnitePart === 'function' && P.alive && !W.god && isEnginePartKey(primary) && effAmt >= 8) {
    tryIgnitePart(W, P, primary, 0.16, 1.0, null, true);
  }

  sys.rearmDone = false;
  const coreRem = Math.min(1 - sys.fuselage.ratio, 1 - sys.cockpit.ratio);
  P.hp = Math.max(1, Math.round(P.ac.hp * coreRem));

  if (sys.cockpit.dead) {
    P.hp = 0;
    killAc(W, P, `${srcStr} — 헬기 장갑 콕핏 관통 / 승무원 전사`);
    return;
  }
  if (sys.fuselage.dead) {
    P.hp = 0;
    killAc(W, P, `${srcStr} — 헬기 동체 기골 완파`);
    return;
  }
}

function applyPlayerSubsystemHit(W, P, amt, src, atkPos, atkVel) {
  const sys = initSubsystems(P);
  if (!sys || !P.alive) return;
  if (P.ac && P.ac.isHeli) {
    applyHeliSubsystemHit(W, P, amt, src, atkPos, atkVel);
    return;
  }

  // 1) 어디에 피탄되든 한 순간에 받은 피해량(Impulse Shock)에 비례해 컴퓨터(무장제어/FCS) 손상 누적
  if (W.t - (sys.shockWinT || 0) > 0.25) {
    sys.shockWinT = W.t;
    sys.shockAccum = 0;
  }
  sys.shockAccum += amt;
  const shockRatio = sys.shockAccum / Math.max(1, P.ac.hp);
  if (shockRatio >= 0.06) {
    const compDmg = amt * clamp(0.22 + shockRatio * 0.95, 0.22, 0.85);
    addSubsysDmg(W, P, 'computer', compDmg);
  }

  // 2) 과G 구조 손상 또는 기총 과열 반동 손상
  if (/과G/.test(String(src))) {
    addSubsysDmg(W, P, 'wingL', amt * 0.45);
    addSubsysDmg(W, P, 'wingR', amt * 0.45);
    addSubsysDmg(W, P, 'fuselage', amt * 0.55);
  } else if (/과열/.test(String(src))) {
    addSubsysDmg(W, P, 'radome', amt * 0.35);
    addSubsysDmg(W, P, 'fuselage', amt * 0.65);
  } else {
    // 3) 피탄 로컬 좌표(lx: 좌-/우+, ly: 하-/상+, lz: 후-/전+) 산출
    const zone = takeHitZone(W);   // 형상 판정이 고른 착탄 부위(있으면 좌표 추정보다 우선)
    let lx = 0, ly = 0, lz = 0;
    const hitPt = atkPos || (W.lastHitMeta && W.lastHitMeta.mslPos) || null;
    const hitVel = atkVel || (W.lastHitMeta && W.lastHitMeta.mslVel) || null;
    if (hitPt) {
      const rel = V.sub(hitPt, P.pos);
      const d = V.len(rel);
      if (d > 0.01 && d < 35) {
        lx = V.dot(rel, P.r);
        ly = V.dot(rel, P.u);
        lz = V.dot(rel, P.f);
      } else if (hitVel && V.len(hitVel) > 1) {
        const inc = V.norm(V.mul(hitVel, -1));
        lx = V.dot(inc, P.r) * 3.2 + rsym(1.2);
        ly = V.dot(inc, P.u) * 1.5 + rsym(0.6);
        lz = V.dot(inc, P.f) * 6.0 + rsym(1.5);
      }
    } else {
      lx = rsym(3.5); ly = rsym(1.2); lz = rsym(6.0);
    }

    const isIrMsl = /\(IR\)/.test(String(src)) || (W.lastHitMeta && W.lastHitMeta.seek === 'IR');
    const isSamFrag = /SAM|SM-2ER|ESSM|AAS-SAM|고도제한|후폭풍/.test(String(src));
    if (isIrMsl) {
      lz = -4.5 + rsym(1.0);
      lx = clamp(lx, -2.2, 2.2);
    }

    let hitPartForFire = 'fuselage';
    let isBulletHit = false;
    if (isSamFrag) {
      const centers = {
        radome:   [0, 0, 7.0],
        cockpit:  [0, 1.1, 3.8],
        fuselage: [0, 0, 0],
        wingL:    [-4.2, 0, -0.8],
        wingR:    [4.2, 0, -0.8],
        engL:     [-1.2, 0, -6.2],
        engR:     [1.2, 0, -6.2],
      };
      const weights = {};
      let wSum = 0, bestW = -1;
      for (const k of Object.keys(centers)) {
        const c = centers[k];
        const distSq = Math.pow(lx - c[0], 2) + Math.pow(ly - c[1], 2) + Math.pow(lz - c[2], 2) + 6.0;
        const w = (k === 'cockpit' ? 0.45 : 1.0) / distSq;
        weights[k] = w;
        wSum += w;
        if (w > bestW) { bestW = w; hitPartForFire = k; }
      }
      for (const k of Object.keys(weights)) {
        addSubsysDmg(W, P, k, amt * 1.35 * (weights[k] / wSum));
      }
    } else {
      let primary = 'fuselage';
      if (zone) {
        primary = hitZoneKey(zone, false, getPlayerEngineCount(P));
      } else if (Math.abs(lx) >= 2.0 && lz > -5.5 && lz < 3.5) {
        primary = lx < 0 ? 'wingL' : 'wingR';
      } else if (lz >= 3.8 && Math.abs(lx) < 1.5) {
        primary = (ly > 0.35 && lz < 6.2) ? 'cockpit' : 'radome';
      } else if (lz >= 1.5 && ly > 0.42 && Math.abs(lx) < 1.1) {
        primary = 'cockpit';
      } else if (lz <= -2.4) {
        const engCnt = getPlayerEngineCount(P);
        if (engCnt >= 3) {
          // 다발기(3/4/6발): 좌·우 피탄 횡방향 좌표(lx)에 따라 정확히 개별 엔진(eng1..engN) 1기만 타격!
          const normX = clamp((lx + 4.5) / 9.0, 0, 0.9999);
          const eIdx = Math.min(engCnt, Math.max(1, Math.floor(normX * engCnt) + 1));
          primary = 'eng' + eIdx;
        } else {
          primary = lx < 0 ? 'engL' : 'engR';
        }
      } else {
        primary = 'fuselage';
      }
      hitPartForFire = primary;

      const isBullet = /기총|기관포|AAG|CIWS|GSh|M61|GAU|GIAT|DEFA|NR-30|M39|BK-27|Type 23|20mm|23mm|30mm|펄스 레이저/i.test(String(src));
      isBulletHit = isBullet;
      if (isBullet) {
        addSubsysDmg(W, P, primary, amt * 0.92);
        if (primary !== 'fuselage') addSubsysDmg(W, P, 'fuselage', amt * 0.18);
      } else {
        addSubsysDmg(W, P, primary, amt * 0.78);
        addSubsysDmg(W, P, 'fuselage', amt * 0.32);
        if (isEnginePartKey(primary)) {
          const isLeftSide = primary === 'engL' || (parseInt(primary.slice(3), 10) <= Math.floor(getPlayerEngineCount(P) / 2));
          addSubsysDmg(W, P, isLeftSide ? 'wingL' : 'wingR', amt * 0.25);
        } else if (primary === 'radome') {
          addSubsysDmg(W, P, 'cockpit', amt * 0.22);
        }
      }
    }

    // 4) 고폭·소이탄 / 미사일·SAM 파편 피탄 시 부위별 화재(Fire) 발화 판정
    if (typeof tryIgnitePart === 'function' && P.alive && !W.god) {
      const fm = W._pendingFireMeta;
      if (fm && fm.fireProb > 0) {
        tryIgnitePart(W, P, hitPartForFire, fm.fireProb, fm.rateNorm, fm.attacker, true);
      } else if (!isBulletHit && amt >= 8) {
        tryIgnitePart(W, P, hitPartForFire, isIrMsl ? 0.18 : 0.12, 1.0, null, true);
      }
    }
  }

  // 새로운 피해 발생 시 1단계 보급 플래그 리셋(기지 착륙 시 수리 가능하도록)
  sys.rearmDone = false;
  const isRavenAc = !!(P.ac && P.ac.key === 'adf11f');
  const coreRem = isRavenAc ? (1 - sys.fuselage.ratio) : Math.min(1 - sys.fuselage.ratio, 1 - sys.cockpit.ratio);
  P.hp = Math.max(1, Math.round(P.ac.hp * coreRem));

  if (isRavenAc) {
    // ADF-11F는 무인 AI 코어(컴퓨터)로 파일럿 즉사 판정이 없으며, 콕핏(광학 코어 모듈) 중파(60%+) 시 RAW-F를 즉시 분리·제거한다.
    if (!P.ravenCoreDetached && (sys.cockpit.ratio >= 0.60 || sys.cockpit.dead)) {
      if (typeof triggerRavenCoreDetach === 'function') {
        triggerRavenCoreDetach(W, P, `${src} — Z.O.E. 광학 코어 모듈 중파`);
      }
      return;
    }
  } else if (sys.cockpit.dead) {
    P.hp = 0;
    killAc(W, P, `${src} — 조종석(Cockpit) 완파 / 파일럿 전사`);
    return;
  }
  if (sys.fuselage.dead) {
    P.hp = 0;
    killAc(W, P, `${src} — 중앙 동체(Fuselage) 완파 및 기골 분해`);
    return;
  }
  if (sys.wingL.dead && sys.wingR.dead) loseBothWings(W, P, src);
}

function resolveAirAcSpec(a) {
  if (!a) return (typeof AIRCRAFT !== 'undefined' ? AIRCRAFT.f16 : null);
  if (a.ac) return a.ac;
  if (typeof AIRCRAFT !== 'undefined') {
    if (a.ace && AIRCRAFT[a.ace]) return AIRCRAFT[a.ace];
    if (a.model && AIRCRAFT[a.model]) return AIRCRAFT[a.model];
    if (a.code && typeof ENEMY_TYPES !== 'undefined' && ENEMY_TYPES[a.code] && ENEMY_TYPES[a.code].model && AIRCRAFT[ENEMY_TYPES[a.code].model]) {
      return AIRCRAFT[ENEMY_TYPES[a.code].model];
    }
    if (a.kind === 'bomber') return AIRCRAFT.tu22 || AIRCRAFT.f15;
    return AIRCRAFT.f16;
  }
  return null;
}

function usesAirSubsys(a) {
  if (!a || !a.alive) return false;
  if (a.kind === 'player') return false; // 플레이어는 applyPlayerSubsystemHit 경유
  if (a.isAasPart || a.isSubPart || a.isXanxusPart || a.isChandelierPart || a.isStonehengePart || a.isBfmDrone) return false;
  if (a.isAdfx02) return false; // 보스 ADFX-02: 부위 손상 없이 단순 HP 풀로만 피해 처리 (FCS 파괴·주익 절단 일격 방지)
  return a.kind === 'wingman' || a.kind === 'escort' || a.kind === 'bomber';
}

function initAirSubsystems(a) {
  if (!a || typeof SUBSYS_SPEC === 'undefined') return null;
  if (!a.subsys) {
    const ac = resolveAirAcSpec(a);
    const isEnemy = a.side === 1;
    const isAceClass = !!(a.ace || a.isX40 || a.isAdfx02 || a.isAquila || a.isKhan);
    const isAtk = !!(ac && typeof isAttackAc === 'function' && isAttackAc(ac));
    const baseHp = Math.max(85, a.hpMax || a.hp || (ac && ac.hp) || 100);
    // 에이스기는 소폭 내구 보정(1.30x, X-40 1.40x) 적용, 일반 공중 적기는 외곽 부위 파괴를 유도하기 위해 동체·콕핏 내구 소폭 보정
    const aceMul = isEnemy && isAceClass ? (a.isX40 ? 1.40 : 1.30) : 1.0;
    const fuseArmor = isAtk ? 1.25 : (isEnemy ? 1.24 : 1.0);
    const cockArmor = isAtk ? 2.10 : (isEnemy ? (isAceClass ? 1.42 : 1.18) : 1.15);
    const R = SUBSYS_SPEC.hpRatio;
    const mkPart = (ratio, armorMul) => {
      const mx = Math.max(12, Math.round(baseHp * ratio * aceMul * (armorMul || 1)));
      return { dmg: 0, max: mx, ratio: 0, sev: 0, dead: false };
    };
    a.subsys = {
      radome:   mkPart(R.radome, 1),
      cockpit:  mkPart(R.cockpit, cockArmor),
      wingL:    mkPart(R.wingL, isEnemy ? 0.92 : 1),
      wingR:    mkPart(R.wingR, isEnemy ? 0.92 : 1),
      fuselage: mkPart(R.fuselage, fuseArmor),
      engL:     mkPart(R.engL, isEnemy ? 0.94 : 1),
      engR:     mkPart(R.engR, isEnemy ? 0.94 : 1),
      computer: mkPart(R.computer, 1),
      shockWinT: 0,
      shockAccum: 0,
      fires: {},
    };
  }
  return a.subsys;
}

function repairAirSubsystems(a) {
  const sys = initAirSubsystems(a);
  if (!sys) return;
  for (const k of SUBSYS_KEYS) {
    const pt = sys[k];
    if (pt) { pt.dmg = 0; pt.ratio = 0; pt.sev = 0; pt.dead = false; }
  }
  sys.fires = {};
  if (a.engFuelCut) { a.engFuelCut.L = false; a.engFuelCut.R = false; }
  a.hp = a.hpMax || (a.ac && a.ac.hp) || 100;
  a.crippledSpin = 0;
  a.fcsStall = 0;
  a.flameout = false;
  a.radomeDead = false;
  a.fcsDead = false;
  a.dmgRtb = false;
}

function updateAirSubsysState(a) {
  const sys = a && a.subsys;
  if (!sys) return;
  const ac = resolveAirAcSpec(a);
  const singleEng = a.kind !== 'bomber' && !a.isX40 && ac && typeof isSingleEngineAc === 'function' && isSingleEngineAc(ac, a);
  const liftBody = !!(ac && typeof isLiftingBodyAc === 'function' && isLiftingBodyAc(ac));
  a.singleEngine = singleEng;
  a.radomeDead = !!(sys.radome && sys.radome.dead);
  a.fcsDead = !!(sys.computer && sys.computer.dead);
  const engDeadCnt = singleEng ? (sys.engL.dead ? 2 : 0) : ((sys.engL.dead ? 1 : 0) + (sys.engR.dead ? 1 : 0));
  a.engDeadCnt = engDeadCnt;
  a.flameout = engDeadCnt >= 2;
  const oneWingDead = !!(sys.wingL.dead !== sys.wingR.dead);
  a.oneWingSevered = oneWingDead;
  if (oneWingDead && !liftBody) {
    a.crippledSpin = sys.wingL.dead ? -1 : 1;
  } else if (!oneWingDead) {
    a.crippledSpin = 0;
  }
  if (a.fcsDead) {
    if (a.psm) a.psm = null;
    if (a.sig && a.sig.active) {
      a.sig.active = false;
      a.sig.overrideAttitude = false;
      a.sig.dopplerNotch = false;
    }
    // RSS(정적 불안정) 판정 기체(Su-24 제외 수호이 계열, F-16, F/A-18, F-22 등)는 FCS 파괴 시 즉시 회복 불가능한 영구 실속 돌입
    if (!a.fcsStall && !a.isX40 && !a.isAasPart && !a.isSubPart && typeof isRssAc === 'function' && isRssAc(ac)) {
      a.fcsStall = rnd() < 0.5 ? -1 : 1;
    }
  }
}

function addAirSubsysDmg(W, a, key, amount) {
  const sys = initAirSubsystems(a);
  if (!sys || amount <= 0) return;
  const ac = resolveAirAcSpec(a);
  const singleEng = a.kind !== 'bomber' && !a.isX40 && ac && typeof isSingleEngineAc === 'function' && isSingleEngineAc(ac, a);
  if (singleEng && (key === 'engL' || key === 'engR')) {
    for (const ek of ['engL', 'engR']) {
      const pt = sys[ek];
      pt.dmg = Math.min(pt.max, pt.dmg + amount);
      pt.ratio = clamp(pt.dmg / pt.max, 0, 1);
      pt.sev = subsysSeverity(pt.ratio);
      pt.dead = pt.ratio >= 1 - 1e-5;
    }
    return;
  }
  const pt = sys[key];
  if (!pt) return;
  pt.dmg = Math.min(pt.max, pt.dmg + amount);
  pt.ratio = clamp(pt.dmg / pt.max, 0, 1);
  pt.sev = subsysSeverity(pt.ratio);
  pt.dead = pt.ratio >= 1 - 1e-5;

  // 비AESA 레이더 기체(적기/윙맨 공통): 레이돔 유효 피탄 시 12% 확률로 레이더 구동부 즉시 고장
  if (key === 'radome' && !pt.dead && amount >= 3.5 && ac && !ac.noRadar && typeof isAesaRadarAc === 'function' && !isAesaRadarAc(ac)) {
    if (rnd() < SUBSYS_SPEC.nonAesaRadarFailProb) {
      pt.dmg = pt.max;
      pt.ratio = 1;
      pt.sev = 1;
      pt.dead = true;
    }
  }
}

function applyAirSubsystemHit(W, a, amt, src, cred, atkPos, atkVel) {
  const sys = initAirSubsystems(a);
  if (!sys || !a.alive) return;
  const prevDead = {
    wingL: !!sys.wingL.dead,
    wingR: !!sys.wingR.dead,
    engL: !!sys.engL.dead,
    engR: !!sys.engR.dead,
    radome: !!sys.radome.dead,
    computer: !!sys.computer.dead,
    fcsStall: !!a.fcsStall,
  };
  if (cred) a.cred = cred;
  else if (!a.cred) a.cred = null;

  // 대형기 5방향 잔해 피탄각 배제용 입사 방향(표적 -> 공격원) 기록
  if (a.pos) {
    if (atkVel && V.len(atkVel) > 1) a._lastHitFromDir = V.norm(V.mul(atkVel, -1));
    else if (atkPos && V.dist(atkPos, a.pos) > 0.1) a._lastHitFromDir = V.norm(V.sub(atkPos, a.pos));
  }

  const baseHp = Math.max(85, a.hpMax || a.hp || 100);
  // 1) 순간 충격량(Impulse Shock)에 비례한 비행·무장 제어 컴퓨터(FCS) 손상
  if (W.t - (sys.shockWinT || 0) > 0.25) {
    sys.shockWinT = W.t;
    sys.shockAccum = 0;
  }
  sys.shockAccum += amt;
  const shockRatio = sys.shockAccum / baseHp;
  if (shockRatio >= 0.06) {
    const compDmg = amt * clamp(0.22 + shockRatio * 0.90, 0.22, 0.80);
    addAirSubsysDmg(W, a, 'computer', compDmg);
  }

  // 2) 기체 로컬 좌표(lx: 좌-/우+, ly: 하-/상+, lz: 후-/전+) 산출
  let lx = 0, ly = 0, lz = 0;
  const af = a.f || [0, 0, 1], ar = a.r || [1, 0, 0], au = a.u || [0, 1, 0];
  if (atkPos) {
    const rel = V.sub(atkPos, a.pos);
    const d = V.len(rel);
    if (d > 0.01 && d < 40) {
      lx = V.dot(rel, ar);
      ly = V.dot(rel, au);
      lz = V.dot(rel, af);
    } else if (atkVel && V.len(atkVel) > 1) {
      const inc = V.norm(V.mul(atkVel, -1));
      lx = V.dot(inc, ar) * 3.8 + rsym(1.6);
      ly = V.dot(inc, au) * 1.5 + rsym(0.7);
      lz = V.dot(inc, af) * 6.2 + rsym(1.8);
    } else {
      lx = rsym(4.2); ly = rsym(1.3); lz = rsym(6.2);
    }
  } else {
    lx = rsym(4.2); ly = rsym(1.3); lz = rsym(6.2);
  }

  const srcStr = String(src || '');
  const isIrMsl = /\(IR\)/.test(srcStr);
  const isSamFrag = /SAM|SM-2ER|ESSM|AAS-SAM|고도제한|후폭풍/.test(srcStr);
  const isBullet = /기총|기관포|AAG|CIWS|GSh|M61|GAU|GIAT|DEFA|NR-30|M39|BK-27|Type 23|20mm|23mm|30mm|펄스 레이저/i.test(srcStr);
  if (isIrMsl) {
    lz = -4.5 + rsym(1.2);
    lx = clamp(lx, -2.6, 2.6);
  }

  let primary = 'fuselage';
  if (isSamFrag) {
    const centers = {
      radome:   [0, 0, 7.0],
      cockpit:  [0, 1.1, 3.8],
      fuselage: [0, 0, 0],
      wingL:    [-4.2, 0, -0.8],
      wingR:    [4.2, 0, -0.8],
      engL:     [-1.2, 0, -6.2],
      engR:     [1.2, 0, -6.2],
    };
    const weights = {};
    let wSum = 0, bestW = -1;
    for (const k of Object.keys(centers)) {
      const c = centers[k];
      const distSq = Math.pow(lx - c[0], 2) + Math.pow(ly - c[1], 2) + Math.pow(lz - c[2], 2) + 6.0;
      const w = (k === 'cockpit' ? 0.48 : 1.0) / distSq;
      weights[k] = w;
      wSum += w;
      if (w > bestW) { bestW = w; primary = k; }
    }
    for (const k of Object.keys(weights)) {
      addAirSubsysDmg(W, a, k, amt * 1.32 * (weights[k] / wSum));
    }
  } else {
    const zone = takeHitZone(W);
    if (zone) {
      primary = hitZoneKey(zone, false, 2);
      lx = zone.x; lz = zone.z;
    } else if (Math.abs(lx) >= 1.85 && lz > -5.5 && lz < 3.6) {
      primary = lx < 0 ? 'wingL' : 'wingR';
    } else if (lz >= 3.6 && Math.abs(lx) < 1.6) {
      primary = (ly > 0.32 && lz < 6.2) ? 'cockpit' : 'radome';
    } else if (lz >= 1.4 && ly > 0.38 && Math.abs(lx) < 1.15) {
      primary = 'cockpit';
    } else if (lz <= -2.2) {
      primary = lx < 0 ? 'engL' : 'engR';
    } else {
      primary = 'fuselage';
    }

    if (isBullet) {
      // 기총은 조준 부위에 집중 타격(주익 절단·엔진 파손·조종석 파일럿 킬·동체 마무리 효율 극대화)
      addAirSubsysDmg(W, a, primary, amt * 0.96);
      if (primary !== 'fuselage') addAirSubsysDmg(W, a, 'fuselage', amt * 0.24);
    } else {
      // 공대공 미사일: 중앙 동체·조종석 직격 시 즉사 가능, 외곽(주익·엔진·레이돔) 피탄 시 부위 완파 + 동체 손상 억제해 기총 마무리 여지 확보
      const fuseSplash = primary === 'fuselage' ? 0.34 : 0.24;
      addAirSubsysDmg(W, a, primary, amt * 0.82);
      addAirSubsysDmg(W, a, 'fuselage', amt * fuseSplash);
      if (primary === 'engL' || primary === 'engR') {
        addAirSubsysDmg(W, a, primary === 'engL' ? 'wingL' : 'wingR', amt * 0.22);
      } else if (primary === 'radome') {
        addAirSubsysDmg(W, a, 'cockpit', amt * 0.20);
      }
    }

    // 3) 측·후방 피탄 시 난이도별 인접 부위 피해 전이 (적기·아군 AI 전용, 저난이도일수록 전이 확률 높음)
    if (typeof SUBSYS_PROPAGATION !== 'undefined' && amt >= (SUBSYS_PROPAGATION.minAmt || 6)) {
      const isSideOrRear = (
        primary === 'wingL' || primary === 'wingR' ||
        primary === 'engL' || primary === 'engR' ||
        (primary === 'fuselage' && (Math.abs(lx) >= 0.7 || lz <= 1.2))
      );
      if (isSideOrRear && SUBSYS_PROPAGATION.weights && SUBSYS_PROPAGATION.weights[primary]) {
        const dk = (typeof DIFF !== 'undefined' && DIFF.key) || 'normal';
        const pProp = (SUBSYS_PROPAGATION.probByDiff && SUBSYS_PROPAGATION.probByDiff[dk] != null)
          ? SUBSYS_PROPAGATION.probByDiff[dk] : 0.25;
        if (rnd() < pProp) {
          const table = SUBSYS_PROPAGATION.weights[primary];
          let roll = rnd(), picked = table[0][0];
          for (let i = 0; i < table.length; i++) {
            roll -= table[i][1];
            if (roll <= 0) { picked = table[i][0]; break; }
          }
          const frac = (SUBSYS_PROPAGATION.dmgFracMin || 0.45) + rnd() * ((SUBSYS_PROPAGATION.dmgFracMax || 0.65) - (SUBSYS_PROPAGATION.dmgFracMin || 0.45));
          let propDmg = amt * frac;
          // 외곽(주익·엔진) 피탄의 2차 전이 파편이 온전한 동체·조종석을 단발 즉사시키지 않도록 1회 전이 상한 적용 (누적 시 격추 가능)
          if ((picked === 'cockpit' || picked === 'fuselage') && primary !== picked && sys[picked] && sys[picked].dmg < sys[picked].max * 0.30) {
            const cap = Math.max(0, sys[picked].max * 0.82 - sys[picked].dmg);
            propDmg = Math.min(propDmg, cap);
          }
          addAirSubsysDmg(W, a, picked, propDmg);
          a._lastPropagatedTo = picked;
        }
      }
    }
  }

  // AI 공중기 피탄 시 고폭·소이탄 / 미사일 화재(Fire) 발화 판정
  if (typeof tryIgnitePart === 'function' && a.alive) {
    const fm = W._pendingFireMeta;
    const atkUnit = (fm && fm.attacker) || (cred && cred.by === 'player' ? W.player : null);
    if (fm && fm.fireProb > 0) {
      tryIgnitePart(W, a, primary, fm.fireProb, fm.rateNorm, atkUnit, false);
    } else if (!isBullet && amt >= 8) {
      tryIgnitePart(W, a, primary, isIrMsl ? 0.18 : 0.12, 1.0, atkUnit, false);
    }
  }

  updateAirSubsysState(a);
  const airAcSpec = (typeof resolveAirAcSpec === 'function') ? resolveAirAcSpec(a) : (a && a.ac);
  const isRavenAir = !!((airAcSpec && airAcSpec.key === 'adf11f') || (a && (a.model === 'adf11f' || a.ace === 'adf11f')));
  const coreRem = isRavenAir ? (1 - sys.fuselage.ratio) : Math.min(1 - sys.fuselage.ratio, 1 - sys.cockpit.ratio);
  a.hp = Math.max(1, Math.round((a.hpMax || baseHp) * coreRem));

  if (!isRavenAir && sys.cockpit.dead) {
    a.hp = 0;
    const isUnmanned = !!(a.isUav || a.isM6Uav || a.isSluav || a.isUav45 || a.isX40TlsUav);
    a.pilotKilled = !isUnmanned;
    killAc(W, a, isUnmanned ? `${src} — 제어 코어 완파` : `${src} — 조종석 관통 / 파일럿 킬`);
    return;
  }
  if (sys.fuselage.dead) {
    a.hp = 0;
    killAc(W, a, `${src} — 중앙 동체 완파`);
    return;
  }
  if (sys.wingL.dead && sys.wingR.dead) {
    a.hp = 0;
    killAc(W, a, `${src} — 양측 주익 절단`);
    return;
  }

  const newSubsysBreak = (
    (!prevDead.wingL && sys.wingL.dead) ||
    (!prevDead.wingR && sys.wingR.dead) ||
    (!prevDead.engL && sys.engL.dead) ||
    (!prevDead.engR && sys.engR.dead) ||
    (!prevDead.radome && sys.radome.dead) ||
    (!prevDead.computer && sys.computer.dead)
  );

  // 4) 저피해 조기 사출 기믹 (일반 적기 및 아군 윙맨만 대상 — 네임드 에이스·보스·무인기 제외)
  if (a.alive && typeof tryEarlyEjection === 'function') {
    if (tryEarlyEjection(W, a, amt, src, !isBullet, newSubsysBreak)) return;
  }

  // 플레이어 공격으로 적기 핵심 부위(주익·엔진·레이돔·FCS·RSS 실속)가 새로 완파됐으나 생존(무력화/추락)한 경우 치명타 히트마커 피드백 발동
  if (a.alive && a.kind !== 'wingman' && cred && cred.by === 'player') {
    const newFcsStall = !prevDead.fcsStall && !!a.fcsStall;
    let critTag = null;
    if ((!prevDead.wingL && sys.wingL.dead) || (!prevDead.wingR && sys.wingR.dead)) critTag = 'WING';
    else if (newFcsStall) critTag = 'FCS STALL';
    else if ((!prevDead.engL && sys.engL.dead) || (!prevDead.engR && sys.engR.dead)) critTag = 'ENG';
    else if (!prevDead.radome && sys.radome.dead) critTag = 'RADAR';
    else if (!prevDead.computer && sys.computer.dead) critTag = 'FCS';
    if (critTag) {
      recordHitFeedback(W, { kill: false, crit: true, partTag: critTag });
    }
    if (newFcsStall) {
      msg(W, `적기 FCS 파괴! 정적 불안정(RSS) 기체가 영구 실속 상태로 추락합니다!`, 3.2);
    }
  }
}

function ensureSubsysFires(sys) {
  if (!sys) return null;
  if (!sys.fires) sys.fires = {};
  return sys.fires;
}

function isEngineFuelCut(unit, partKey) {
  if (!unit || !unit.engFuelCut) return false;
  const ac = unit.ac || (typeof resolveAirAcSpec === 'function' ? resolveAirAcSpec(unit) : null);
  const singleEng = !!(ac && typeof isSingleEngineAc === 'function' && isSingleEngineAc(ac, unit));
  if (singleEng) return !!unit.engFuelCut.L;
  if (partKey === 'engL') return !!unit.engFuelCut.L;
  if (partKey === 'engR') return !!unit.engFuelCut.R;
  if (typeof partKey === 'string' && /^eng[1-6]$/.test(partKey)) return !!unit.engFuelCut[partKey.slice(3)];
  return false;
}

function getActiveFireParts(unit) {
  const fires = unit && unit.subsys && unit.subsys.fires;
  if (!fires) return [];
  return Object.keys(fires).filter((k) => fires[k] && fires[k].active);
}

// 3발 이상 기체의 한쪽 번호 엔진 목록 (좌측 = 1 ~ n/2, 피탄·집계 규칙과 동일)
function sideEnginePartKeys(n, sidePk) {
  const half = Math.floor(n / 2), out = [];
  for (let i = 1; i <= n; i++) if ((i <= half) === (sidePk === 'engL')) out.push('eng' + i);
  return out;
}
function igniteAircraftPart(W, unit, partKey, attacker, isPlayer) {
  if (!unit || !unit.alive || typeof AIR_FIRE_SPEC === 'undefined') return false;
  const sys = isPlayer ? initSubsystems(unit) : initAirSubsystems(unit);
  if (!sys) return false;
  const fires = ensureSubsysFires(sys);
  const ac = unit.ac || (typeof resolveAirAcSpec === 'function' ? resolveAirAcSpec(unit) : null);
  const singleEng = !!(ac && typeof isSingleEngineAc === 'function' && isSingleEngineAc(ac, unit));
  let pk = partKey;
  if (singleEng && pk === 'engR') pk = 'engL';
  // 3발 이상 플레이어기는 좌·우 지정 발화를 그쪽 번호 엔진 1기로 옮긴다 (소화기·연료 차단은 번호 엔진 단위)
  const engCnt = isPlayer ? getPlayerEngineCount(unit) : 2;
  if (engCnt >= 3 && (pk === 'engL' || pk === 'engR')) {
    const cands = sideEnginePartKeys(engCnt, pk).filter((k) => {
      const s = engPartKeyToSlot(k);
      return !(fires[k] && fires[k].active) && !(unit.engExploded && unit.engExploded[s]) && !(unit.engExtinguished && unit.engExtinguished[s]);
    });
    if (!cands.length) return false;
    pk = cands[Math.min(cands.length - 1, Math.floor(rnd() * cands.length))];
  }
  if (AIR_FIRE_SPEC.partBurnRatioPerSec[/^eng[1-6]$/.test(pk) ? 'engL' : pk] == null) return false;
  if (fires[pk] && fires[pk].active) return false;
  fires[pk] = {
    active: true,
    t: 0,
    tickT: AIR_FIRE_SPEC.tickInterval || 2.0,
    intensity: 1.0,
    attacker: attacker || null,
  };
  const label = (typeof SUBSYS_LABELS !== 'undefined' && SUBSYS_LABELS[pk]) ? SUBSYS_LABELS[pk] : pk;
  if (isPlayer) {
    if (isEnginePartKey(pk)) {
      const num = engCnt >= 3 ? engPartKeyToSlot(pk) : null;
      const engLabel = num ? `ENGINE ${num}` : singleEng ? 'ENGINE' : (pk === 'engL' ? 'LEFT ENGINE' : 'RIGHT ENGINE');
      const cutKeys = num ? `Shift+1~${engCnt}` : 'Shift+1/2';
      call(W, `🔥 ${engLabel} FIRE! [Shift+F] 소화기(엔진포기) / [${cutKeys}] 연료차단`, '#ff3318');
      msg(W, `화재 경고! ${label}에 불이 붙었습니다! [Shift+F] 엔진 소화기(즉시 소화·엔진 포기) 또는 [${cutKeys}] 연료 차단 후 저확률 자연 소화를 시도하세요!`, 5.5);
    } else {
      call(W, `🔥 FIRE: ${label}!`, '#ff5522');
      msg(W, `기체 화재 발생: ${label}! 주위 부위로 화염이 확산되고 연료가 급속 연소합니다!`, 4.5);
    }
  } else if (attacker && W && attacker === W.player && unit.side === 1) {
    call(W, `🔥 TARGET ON FIRE (${label})`, '#ff8833');
  }
  return true;
}

function tryIgnitePart(W, unit, partKey, baseFireProb, rateNorm, attacker, isPlayer) {
  if (!unit || !unit.alive || typeof AIR_FIRE_SPEC === 'undefined') return false;
  if (!(baseFireProb > 0)) return false;
  const mulKey = (typeof partKey === 'string' && /^eng[1-6]$/.test(partKey)) ? 'engL' : partKey;
  const mul = (AIR_FIRE_SPEC.partIgnitionMul && AIR_FIRE_SPEC.partIgnitionMul[mulKey]) || 0;
  if (!(mul > 0)) return false;
  const rn = rateNorm != null ? rateNorm : 1.0;
  const prob = clamp(baseFireProb * rn * mul, 0, 0.85);
  if (rnd() < prob) {
    return igniteAircraftPart(W, unit, partKey, attacker, isPlayer);
  }
  return false;
}

function triggerPlayerEngineExtinguisher(W, P) {
  if (!P || !P.alive) return false;
  const sys = initSubsystems(P);
  const fires = ensureSubsysFires(sys);
  const slots = getEngineSlotKeys(P);
  const burningSlots = slots.filter((s) => {
    const pk = engSlotToPartKey(s);
    return fires[pk] && fires[pk].active;
  });
  if (!burningSlots.length) {
    msg(W, '소화할 엔진 화재가 없습니다.', 2.0);
    return false;
  }
  const singleEng = slots.length === 1;
  if (!P.engExtinguished) P.engExtinguished = { L: false, R: false };
  if (!P.engFuelCut) P.engFuelCut = { L: false, R: false };
  const extNames = [];
  for (const s of burningSlots) {
    const ek = engSlotToPartKey(s);
    delete fires[ek];
    if (singleEng) {
      P.engExtinguished.L = true;
      P.engExtinguished.R = true;
      for (const k2 of ['engL', 'engR']) {
        if (sys[k2]) { sys[k2].dmg = sys[k2].max; sys[k2].ratio = 1; sys[k2].sev = 1; sys[k2].dead = true; }
      }
      extNames.push('단발 엔진');
    } else {
      P.engExtinguished[s] = true;
      P.engFuelCut[s] = true;
      if (sys[ek]) { sys[ek].dmg = sys[ek].max; sys[ek].ratio = 1; sys[ek].sev = 1; sys[ek].dead = true; }
      extNames.push(getEngineSlotLabel(P, s));
    }
  }
  syncMultiEngineAggregates(P);
  const inopL = !!(sys.engL.dead || P.engExtinguished.L || (P.engExploded && P.engExploded.L));
  const inopR = !!(sys.engR.dead || P.engExtinguished.R || (P.engExploded && P.engExploded.R));
  if (inopL && inopR && checkRavenCatastrophicDetach(W, P, 'RAW-F 양발 엔진 소화 정지')) return true;
  call(W, `HALON DISCHARGED — ${extNames.join('·')} 화재 진압 (해당 엔진 영구 정지)`, '#55e5ff');
  msg(W, `엔진 할론 소화기 작동! ${extNames.join(', ')} 화재를 즉시 진압했으나 해당 엔진은 영구 정지되었습니다 (기지 착륙 수리 시 복구).`, 5.0);
  return true;
}

function getPlayerEngineRestartRisk(P, side) {
  const s = resolveEngineSlotArg(P, side) || 'L';
  const partKey = engSlotToPartKey(s);
  const fireSec = (P && P.engFireSec && P.engFireSec[s]) || 0;
  const fires = P && P.subsys && P.subsys.fires;
  const isStillBurning = !!(fires && fires[partKey] && fires[partKey].active);
  if (typeof getEngineRestartRiskSpec === 'function') {
    return getEngineRestartRiskSpec(fireSec, isStillBurning);
  }
  return { tier: 'NONE', col: '#7dff8a', reigniteProb: 0, explodeProb: 0, totalFailProb: 0, fireSec, burning: isStillBurning };
}

function computeEngineThermalDegradation(fireSec) {
  const td = (typeof AIR_FIRE_SPEC !== 'undefined' && AIR_FIRE_SPEC.thermalDegradation) || {
    baseThrustLoss: 0.10, thrustLossPerSec: 0.018, minThrustMul: 0.52, abLockSec: 8.0,
    baseFuelPenalty: 0.15, fuelPenaltyPerSec: 0.025, maxFuelMul: 1.65,
    baseVibAmp: 0.018, vibAmpPerSec: 0.0032, maxVibAmp: 0.082,
  };
  const t = Math.max(0.1, Number(fireSec) || 0.1);
  const thrustMul = clamp(1 - (td.baseThrustLoss + t * td.thrustLossPerSec), td.minThrustMul, 0.95);
  const fuelMul = clamp(1 + td.baseFuelPenalty + t * td.fuelPenaltyPerSec, 1.05, td.maxFuelMul);
  const vibAmp = clamp(td.baseVibAmp + t * td.vibAmpPerSec, td.baseVibAmp, td.maxVibAmp);
  const abLocked = t >= td.abLockSec;
  const severity = clamp(t / 20, 0.08, 1.0);
  return { fireSec: t, severity, thrustMul, fuelMul, vibAmp, abLocked };
}

function triggerUncontainedEngineExplosion(W, P, side) {
  const sys = initSubsystems(P);
  const fires = ensureSubsysFires(sys);
  const engCnt = getPlayerEngineCount(P);
  const singleEng = engCnt <= 1;
  const s = resolveEngineSlotArg(P, side) || 'L';
  const ek = engSlotToPartKey(s);
  const isLeftSide = s === 'L' || (engCnt >= 3 && parseInt(s, 10) <= Math.floor(engCnt / 2));
  const oppEk = engCnt >= 3 ? null : (s === 'L' ? 'engR' : 'engL');
  const adjWing = isLeftSide ? 'wingL' : 'wingR';
  if (!P.engExploded) P.engExploded = { L: false, R: false };
  if (!P.engFuelCut) P.engFuelCut = { L: false, R: false };
  if (!P.engSpoolT) P.engSpoolT = { L: 0, R: 0 };

  delete fires[ek];
  P.engFuelCut[s] = true;
  P.engSpoolT[s] = 0;
  if (singleEng) {
    P.engExploded.L = true;
    P.engExploded.R = true;
    for (const k2 of ['engL', 'engR']) {
      if (sys[k2]) { sys[k2].dmg = sys[k2].max; sys[k2].ratio = 1; sys[k2].sev = 1; sys[k2].dead = true; }
    }
  } else {
    P.engExploded[s] = true;
    if (sys[ek]) { sys[ek].dmg = sys[ek].max; sys[ek].ratio = 1; sys[ek].sev = 1; sys[ek].dead = true; }
    syncMultiEngineAggregates(P);
  }

  // 비격납 엔진 폭발(Uncontained Failure): 인접 부위 고정 폭압 피해 (이미 손상된 기체는 즉사 가능)
  const bl = (typeof AIR_FIRE_SPEC !== 'undefined' && AIR_FIRE_SPEC.uncontainedBlast) || {
    fuselageRatio: 0.48, wingRatio: 0.38, computerRatio: 0.25, oppEngRatio: 0.22, fuselageFireProb: 0.55,
  };
  if (sys.fuselage && !sys.fuselage.dead) addSubsysDmg(W, P, 'fuselage', sys.fuselage.max * bl.fuselageRatio);
  if (sys[adjWing] && !sys[adjWing].dead) addSubsysDmg(W, P, adjWing, sys[adjWing].max * bl.wingRatio);
  if (sys.computer && !sys.computer.dead) addSubsysDmg(W, P, 'computer', sys.computer.max * bl.computerRatio);
  if (!singleEng && oppEk && sys[oppEk] && !sys[oppEk].dead) addSubsysDmg(W, P, oppEk, sys[oppEk].max * bl.oppEngRatio);
  if (P.ac && P.ac.key === 'adf11f' && P.ravenCoreDetached) return;
  const inopL = !!(sys.engL.dead || (P.engExtinguished && P.engExtinguished.L) || P.engExploded.L);
  const inopR = !!(sys.engR.dead || (P.engExtinguished && P.engExtinguished.R) || P.engExploded.R);
  if (inopL && inopR && checkRavenCatastrophicDetach(W, P, 'RAW-F 양발 엔진 폭발 불능')) return;

  // 폭발 충격(자세 요동) 및 3D 폭발 화구 FX
  if (P.w) {
    P.w[0] += rsym(0.55);
    P.w[1] += (isLeftSide ? -0.45 : 0.45);
    P.w[2] += (isLeftSide ? 0.65 : -0.65);
  }
  if (W && W.fx && P.pos) {
    const rVec = P.r || [1, 0, 0], uVec = P.u || [0, 1, 0], fVec = P.f || [0, 0, 1];
    const lx = singleEng ? 0 : (isLeftSide ? -1.25 : 1.25);
    const fxPos = [
      P.pos[0] + rVec[0] * lx + uVec[0] * (-0.10) + fVec[0] * (-5.6),
      P.pos[1] + rVec[1] * lx + uVec[1] * (-0.10) + fVec[1] * (-5.6),
      P.pos[2] + rVec[2] * lx + uVec[2] * (-0.10) + fVec[2] * (-5.6),
    ];
    W.fx.push({ type: 'boom', pos: fxPos, t: 0, big: true });
  }

  const label = getEngineSlotLabel(P, s);
  call(W, `💥 UNCONTAINED ENGINE FAILURE — ${label} 폭발!`, '#ff2211');
  msg(W, `치명적 사고! ${label} 재시동 중 비격납 터빈 폭발 발생! 엔진 영구 완파 및 동체·인접 주익에 심대한 폭압 피해!`, 5.5);

  const isRavenAc = !!(P.ac && P.ac.key === 'adf11f');
  const coreRem = isRavenAc ? (1 - sys.fuselage.ratio) : Math.min(1 - sys.fuselage.ratio, 1 - sys.cockpit.ratio);
  P.hp = Math.max(1, Math.round(P.ac.hp * coreRem));
  if (sys.fuselage.dead || (!isRavenAc && sys.cockpit.dead)) {
    P.hp = 0;
    killAc(W, P, `${label} 재시동 비격납 폭발 — 동체 완파`);
    return;
  }
  if (sys.wingL.dead && sys.wingR.dead && loseBothWings(W, P, `${label} 재시동 비격납 폭발`)) return;
  if (rnd() < (bl.fuselageFireProb || 0.55)) {
    igniteAircraftPart(W, P, 'fuselage', null, true);
  }
}

function togglePlayerEngineFuelCut(W, P, side, opts) {
  if (!P || !P.alive) return false;
  const engCnt = getPlayerEngineCount(P);
  const s = resolveEngineSlotArg(P, side);
  if (!s) return false;
  const ek = engSlotToPartKey(s);
  if (!P.engFuelCut) P.engFuelCut = { L: false, R: false };
  if (!P.engExtinguished) P.engExtinguished = { L: false, R: false };
  if (!P.engExploded) P.engExploded = { L: false, R: false };
  if (!P.engFireSec) P.engFireSec = { L: 0, R: 0 };
  if (!P.engThermalDmg) P.engThermalDmg = { L: null, R: null };
  if (!P.engSpoolT) P.engSpoolT = { L: 0, R: 0 };
  if (P.engExploded[s]) {
    msg(W, `${getEngineSlotLabel(P, s)}: 비격납 폭발로 완파된 엔진은 공중 재시동할 수 없습니다 (기지 수리 필요).`, 3.0);
    return false;
  }
  if (P.engExtinguished[s]) {
    msg(W, `${getEngineSlotLabel(P, s)}: 소화기로 영구 정지된 엔진은 공중 재시동할 수 없습니다 (기지 수리 필요).`, 3.0);
    return false;
  }
  const label = getEngineSlotLabel(P, s);
  const cutHint = engCnt <= 1 ? '[Shift+1]' : (engCnt === 2 ? '[Shift+1/2]' : `[Shift+1~${engCnt}]`);
  P.engFuelCut[s] = !P.engFuelCut[s];
  if (P.engFuelCut[s]) {
    P.engSpoolT[s] = 0;
    P.lastEngRestartOutcome = { side: s, outcome: 'cut', risk: getPlayerEngineRestartRisk(P, s) };
    call(W, `${label} 연료 차단 — 추력 정지 (엔진 화재 자연 소화 허용)`, '#ffbb44');
    msg(W, `${label} 연료 공급 차단! 추력이 정지되며, 엔진 화재 시 저확률 자연 소화 판정이 활성화됩니다.`, 3.8);
    return true;
  }

  // 연료 재공급(공중 재시동 시도): 화재 누적 노출 이력이 있으면 위험도 판정 수행!
  const risk = getPlayerEngineRestartRisk(P, s);
  const fireSec = P.engFireSec[s] || 0;
  if (fireSec > 0 || risk.burning) {
    const roll = (opts && typeof opts.roll === 'number') ? opts.roll : rnd();
    if (roll < risk.explodeProb) {
      triggerUncontainedEngineExplosion(W, P, s);
      P.lastEngRestartOutcome = { side: s, outcome: 'exploded', risk };
      return false;
    }
    if (roll < risk.explodeProb + risk.reigniteProb) {
      const addSec = (typeof AIR_FIRE_SPEC !== 'undefined' && AIR_FIRE_SPEC.reigniteExposureAddSec) || 2.5;
      const dmgRatio = (typeof AIR_FIRE_SPEC !== 'undefined' && AIR_FIRE_SPEC.reigniteEngDmgRatio) || 0.12;
      P.engFireSec[s] = fireSec + addSec;
      const sys = initSubsystems(P);
      if (sys && sys[ek] && !sys[ek].dead) addSubsysDmg(W, P, ek, sys[ek].max * dmgRatio);
      P.engSpoolT[s] = 0;
      igniteAircraftPart(W, P, ek, null, true);
      call(W, `🔥 ENGINE FIRE REIGNITED — ${label} 재시동 중 화재 재발!`, '#ff3318');
      msg(W, `${label} 재시동 실패! 잔열에 연료가 점화되어 화재가 재발했습니다! 즉시 [Shift+F] 소화기 또는 ${cutHint} 연료 차단을 실행하세요!`, 5.0);
      P.lastEngRestartOutcome = { side: s, outcome: 'reignited', risk };
      return true;
    }
    // 생존 재시동 성공 → 영구 열손상 후유증 확정 (추력 감소 · AB 봉인 · 지속 진동 · 연비 악화)
    const td = computeEngineThermalDegradation(fireSec);
    const prev = P.engThermalDmg[s];
    P.engThermalDmg[s] = prev
      ? {
          fireSec: Math.max(prev.fireSec, td.fireSec),
          severity: Math.max(prev.severity, td.severity),
          thrustMul: Math.min(prev.thrustMul, td.thrustMul),
          fuelMul: Math.max(prev.fuelMul, td.fuelMul),
          vibAmp: Math.max(prev.vibAmp, td.vibAmp),
          abLocked: !!(prev.abLocked || td.abLocked),
        }
      : td;
    const spool = (typeof AIR_FIRE_SPEC !== 'undefined' && AIR_FIRE_SPEC.extinguisherSpoolRestartSec) || 3.5;
    P.engSpoolT[s] = spool;
    const abNote = P.engThermalDmg[s].abLocked ? ' · AB 봉인' : '';
    call(W, `${label} 재시동 성공 (열손상: 추력↓·진동·연비악화${abNote})`, '#ffaa44');
    msg(W, `${label} 공중 재시동 성공! 화염 열손상으로 출력 감소·기체 진동·연비 악화가 지속됩니다${abNote} (기지 수리 시 복구).`, 4.8);
    P.lastEngRestartOutcome = { side: s, outcome: 'degraded', risk, thermal: P.engThermalDmg[s] };
    return true;
  }

  // 화재 이력 없는 깨끗한 엔진 재시동
  const spool = (typeof AIR_FIRE_SPEC !== 'undefined' && AIR_FIRE_SPEC.extinguisherSpoolRestartSec) || 3.5;
  P.engSpoolT[s] = spool;
  P.lastEngRestartOutcome = { side: s, outcome: 'clean', risk };
  call(W, `${label} 연료 재공급 — 엔진 재시동 (${spool.toFixed(1)}s 스풀업)`, '#66ffaa');
  msg(W, `${label} 연료 밸브 개방! ${spool.toFixed(1)}초 동안 출력이 회복됩니다.`, 3.0);
  return true;
}

function stepAircraftFires(W, unit, dt, isPlayer) {
  if (!unit || !unit.alive || typeof AIR_FIRE_SPEC === 'undefined') return;
  const sys = unit.subsys;
  if (!sys || !sys.fires) {
    if (isPlayer) unit.fireFuelBurnLbPerSec = 0;
    return;
  }
  const activeKeys = Object.keys(sys.fires).filter((k) => sys.fires[k] && sys.fires[k].active);
  if (!activeKeys.length) {
    if (isPlayer) unit.fireFuelBurnLbPerSec = 0;
    return;
  }
  const ac = unit.ac || (typeof resolveAirAcSpec === 'function' ? resolveAirAcSpec(unit) : null);
  const singleEng = !!(ac && typeof isSingleEngineAc === 'function' && isSingleEngineAc(ac, unit));
  const addDmgFn = isPlayer ? addSubsysDmg : addAirSubsysDmg;
  const rVec = unit.r || [1, 0, 0], uVec = unit.u || [0, 1, 0], fVec = unit.f || [0, 0, 1];
  const spdKt = V.len(unit.vel || ZERO) * 1.944;
  const isWetWeather = (W.weather === 'rain' || W.weather === 'storm');
  let totalFuelBurnLbPerSec = 0;
  let lastAttacker = null;

  for (const partKey of activeKeys) {
    const f = sys.fires[partKey];
    if (!f || !f.active) continue;
    if (f.attacker) lastAttacker = f.attacker;
    f.t += dt;
    f.tickT -= dt;

    const isEng = isEnginePartKey(partKey);
    const fuelCut = isEng && isEngineFuelCut(unit, partKey);
    const intensityMul = fuelCut ? 0.45 : 1.0;
    const burnSpecKey = (isEng && partKey !== 'engL' && partKey !== 'engR') ? 'engL' : partKey;
    const baseRate = AIR_FIRE_SPEC.partBurnRatioPerSec[burnSpecKey] || 0.02;

    // 0) 엔진 화재 지속 시간 누적 (재시동 시 폭발·재발화 확률 및 열손상 후유증 산정 기준)
    if (isEng) {
      if (!unit.engFireSec) unit.engFireSec = { L: 0, R: 0 };
      const expMul = fuelCut ? ((AIR_FIRE_SPEC.fireExposureCutMul != null) ? AIR_FIRE_SPEC.fireExposureCutMul : 0.35) : 1.0;
      const sideK = singleEng ? 'L' : engPartKeyToSlot(partKey);
      unit.engFireSec[sideK] = (unit.engFireSec[sideK] || 0) + dt * expMul;
    }

    // 1) 발화 부위 자체 지속 피해
    const pt = sys[partKey];
    if (pt && !pt.dead) {
      addDmgFn(W, unit, partKey, pt.max * baseRate * intensityMul * dt);
    }

    // 2) 인접 부위 화염/열 확산 피해
    const adjSpecKey = (isEng && partKey !== 'engL' && partKey !== 'engR')
      ? (parseInt(partKey.slice(3), 10) <= Math.floor(getPlayerEngineCount(unit) / 2) ? 'engL' : 'engR')
      : partKey;
    const adjs = (AIR_FIRE_SPEC.adjacentParts && AIR_FIRE_SPEC.adjacentParts[adjSpecKey]) || [];
    for (const adjKey of adjs) {
      if (singleEng && adjKey === 'engR') continue;
      // 3발 이상기는 engL/engR이 번호 엔진의 집계값이므로 열 확산 피해를 번호 엔진에 나눠 준다
      let targets = [adjKey];
      if (isPlayer && (adjKey === 'engL' || adjKey === 'engR')) {
        const n = getPlayerEngineCount(unit);
        if (n >= 3) targets = sideEnginePartKeys(n, adjKey);
      }
      for (const tk of targets) {
        const apt = sys[tk];
        if (apt && !apt.dead) {
          addDmgFn(W, unit, tk, apt.max * baseRate * (AIR_FIRE_SPEC.spreadRatio || 0.40) * intensityMul * dt / targets.length);
        }
      }
    }

    // 3) 동체/엔진/주익 화재 연료 급속 연소 (기존 연료 누출보다 훨씬 빠름!)
    if (isPlayer && unit.fuel > 0) {
      const fRates = AIR_FIRE_SPEC.fuelBurnRatioPerSec || {};
      const fRate = isEng ? (fuelCut ? (fRates.engCut || 0.002) : (fRates[partKey] || 0.016)) : (fRates[partKey] || 0);
      if (fRate > 0) {
        const acFuelMax = (ac && ac.fuelLb) || 7000;
        const lbPerSec = acFuelMax * fRate;
        totalFuelBurnLbPerSec += lbPerSec;
        unit.fuel = Math.max(0, unit.fuel - lbPerSec * dt);
      }
    }

    // 4) AI 쌍발기 엔진 화재 시 3.5초 경과 후 해당 엔진 연료 차단 시도
    if (!isPlayer && isEng && !singleEng && !fuelCut && f.t >= 3.5) {
      if (!unit.engFuelCut) unit.engFuelCut = { L: false, R: false };
      unit.engFuelCut[partKey === 'engL' ? 'L' : 'R'] = true;
    }

    // 5) 부위 로컬 좌표 기준 3D 화염/흑연 파티클 방출 (~15Hz)
    if (unit.pos && (((f.t * 15) | 0) !== (((f.t - dt) * 15) | 0))) {
      const offMap = AIR_FIRE_SPEC.partLocalOffset || {};
      const numIdx = /^eng[1-6]$/.test(partKey) ? Number(partKey.slice(3)) : 0;
      const off = (singleEng && partKey === 'engL') ? [0, -0.10, -5.8]
        : numIdx ? [((numIdx - 0.5) / getPlayerEngineCount(unit)) * 9 - 4.5, -0.10, -5.8]
          : (offMap[partKey] || [0, 0.2, -1]);
      const fxPos = [
        unit.pos[0] + rVec[0] * off[0] + uVec[0] * off[1] + fVec[0] * off[2],
        unit.pos[1] + rVec[1] * off[0] + uVec[1] * off[1] + fVec[1] * off[2],
        unit.pos[2] + rVec[2] * off[0] + uVec[2] * off[1] + fVec[2] * off[2],
      ];
      if (W.fx && W.fx.length < 480) {
        W.fx.push({
          type: 'fireFlame',
          pos: fxPos,
          vel: V.add(V.mul(unit.vel || ZERO, 0.22), [rsym(2.2), 2.5 + rnd() * 3.0, rsym(2.2)]),
          t: 0,
          dur: 0.48,
          scale: (partKey === 'fuselage' || isEng) ? 1.25 : 0.85,
          fuelCut,
          partKey,
        });
      }
    }

    // 6) 주기적 자동 소화 판정 (2.0초 틱)
    // 단, 엔진 화재는 연료가 공급 중인 한 절대 자동 소화 불가(0%)! 연료 차단 시에만 낮은 확률 돌파 가능!
    if (f.tickT <= 0) {
      f.tickT += (AIR_FIRE_SPEC.tickInterval || 2.0);
      const probs = AIR_FIRE_SPEC.autoExtinguishProb || {};
      let extProb = 0;
      if (isEng) {
        extProb = fuelCut ? (probs.engFuelCut != null ? probs.engFuelCut : 0.12) : (probs.engActive != null ? probs.engActive : 0.00);
      } else {
        extProb = probs[partKey] != null ? probs[partKey] : 0.14;
      }
      if (extProb > 0) {
        if (spdKt >= (AIR_FIRE_SPEC.highSpeedDiveKt || 450)) extProb += (AIR_FIRE_SPEC.highSpeedBonus || 0.06);
        if (isWetWeather) extProb += (AIR_FIRE_SPEC.rainBonus || 0.06);
        if (rnd() < clamp(extProb, 0, 0.92)) {
          delete sys.fires[partKey];
          const label = (typeof SUBSYS_LABELS !== 'undefined' && SUBSYS_LABELS[partKey]) ? SUBSYS_LABELS[partKey] : partKey;
          if (isPlayer) {
            call(W, `FIRE EXTINGUISHED — ${label}`, '#55ff99');
            msg(W, isEng
              ? `${label} 화재가 자연 소화되었습니다! [Shift+${/^eng[1-6]$/.test(partKey) ? '1~' + getPlayerEngineCount(unit) : '1/2'}]로 연료를 다시 공급해 엔진을 재시동할 수 있습니다.`
              : `${label} 화재가 소화되었습니다!`, 4.0);
          }
          continue;
        }
      }
    }
  }

  if (isPlayer) {
    unit.fireFuelBurnLbPerSec = totalFuelBurnLbPerSec;
    const isRavenAc = !!(unit.ac && unit.ac.key === 'adf11f');
    const coreRem = isRavenAc ? (1 - sys.fuselage.ratio) : Math.min(1 - sys.fuselage.ratio, 1 - sys.cockpit.ratio);
    unit.hp = Math.max(1, Math.round(unit.ac.hp * coreRem));
    if (isRavenAc) {
      if (!unit.ravenCoreDetached && (sys.cockpit.ratio >= 0.60 || sys.cockpit.dead)) {
        if (typeof triggerRavenCoreDetach === 'function') {
          triggerRavenCoreDetach(W, unit, '기체 화재 연소 — 광학 코어 모듈 중파');
        }
      } else if (sys.fuselage.dead) {
        unit.hp = 0;
        killAc(W, unit, '기체 화재 연소 — 중앙 동체 완파 및 폭발');
      } else if (sys.wingL.dead && sys.wingR.dead) {
        unit.hp = 0;
        killAc(W, unit, '기체 화재 연소 — 양측 주익 완파');
      }
    } else if (sys.cockpit.dead) {
      unit.hp = 0;
      killAc(W, unit, '기체 화재 연소 — 조종석 완파');
    } else if (sys.fuselage.dead) {
      unit.hp = 0;
      killAc(W, unit, '기체 화재 연소 — 중앙 동체 완파 및 폭발');
    } else if (sys.wingL.dead && sys.wingR.dead) {
      loseBothWings(W, unit, '기체 화재 연소');
    }
  } else {
    updateAirSubsysState(unit);
    const isRavenAir = !!(ac && ac.key === 'adf11f');
    const baseHp = Math.max(85, unit.hpMax || unit.hp || (ac && ac.hp) || 100);
    const coreRem = isRavenAir ? (1 - sys.fuselage.ratio) : Math.min(1 - sys.fuselage.ratio, 1 - sys.cockpit.ratio);
    unit.hp = Math.max(1, Math.round(baseHp * coreRem));
    if ((!isRavenAir && sys.cockpit.dead) || sys.fuselage.dead || (sys.wingL.dead && sys.wingR.dead)) {
      if (!unit.cred && lastAttacker && lastAttacker === W.player) {
        unit.cred = { by: 'player', type: 'gun' };
      }
      unit.hp = 0;
      killAc(W, unit, '기체 화재 연소 격추');
    }
  }
}

function isEarlyEjectEligible(a) {
  if (!a || !a.alive) return false;
  if (a.kind !== 'escort' && a.kind !== 'bomber' && a.kind !== 'wingman') return false;
  if (a.ace || a.isX40 || a.isAdfx02 || a.isAquila || a.isKhan || a.isMolido || a.werewolfId) return false;
  if (a.isUav || a.isM6Uav || a.isSluav || a.isUav45 || a.isX40TlsUav || a.isAasPart || a.isSubPart || a.isBfmDrone || a.isPatrol) return false;
  return true;
}

function tryEarlyEjection(W, a, amt, src, isHeavy, newSubsysBreak) {
  if (!isEarlyEjectEligible(a)) return false;
  if (a.crippledSpin || a.fcsStall || a.flameout) return false;
  const cfg = typeof EARLY_EJECT_SPEC !== 'undefined' ? EARLY_EJECT_SPEC : {
    cooldown: 1.5, minAmt: 8, minHpFrac: 0.30, maxHpFrac: 0.96,
    enemyHeavyProb: 0.07, enemyLightProb: 0.035, wingHeavyProb: 0.065, wingLightProb: 0.045, subsysBreakBonus: 0.025,
  };
  if (amt < (cfg.minAmt || 8)) return false;
  const hpFrac = (a.hp || 0) / Math.max(1, a.hpMax || 100);
  if (hpFrac < (cfg.minHpFrac || 0.30) || hpFrac > (cfg.maxHpFrac || 0.96)) return false;
  if (a._ejectCheckT != null && (W.t - a._ejectCheckT) < (cfg.cooldown || 1.5)) return false;
  a._ejectCheckT = W.t;

  const isWing = a.kind === 'wingman';
  let prob = isWing
    ? (isHeavy ? cfg.wingHeavyProb : cfg.wingLightProb)
    : (isHeavy ? cfg.enemyHeavyProb : cfg.enemyLightProb);
  if (newSubsysBreak) prob += (cfg.subsysBreakBonus || 0.025);
  if (rnd() >= prob) return false;

  a.ejected = true;
  a.pilotKilled = false;
  a.hp = 0;
  killAc(W, a, `${src || '위협 감지'} — 긴급 조기 사출`);
  return true;
}

function stepDebris(W, dt) {
  if (!W || !W.debris || !W.debris.length) return;
  const cfg = typeof DEBRIS_SPEC !== 'undefined' ? DEBRIS_SPEC : { drag: 0.045 };
  const dragK = cfg.drag || 0.045;
  const P = W.player;
  const victims = [
    ...(P && P.alive && !P.onGround ? [P] : []),
    ...(W.bombers || []).filter((u) => u && u.alive && !u.isAasPart && !u.isSubPart && !u.isXanxusPart && !u.isChandelierPart && !u.isStonehengePart),
    ...(W.escorts || []).filter((u) => u && u.alive && !u.isBfmDrone),
    ...(W.wingmen || []).filter((w) => w && w.alive && !w.gs),
    ...(W.patrols || []).filter((p) => p && p.alive),
  ];

  for (const d of W.debris) {
    if (!d.alive) continue;
    d.t += dt;
    if (d.t >= d.life) { d.alive = false; continue; }
    const p0 = d.pos.slice();
    const dragMul = Math.max(0.2, 1 - dragK * dt);
    d.vel[0] *= dragMul;
    d.vel[2] *= dragMul;
    d.vel[1] = d.vel[1] * dragMul - G0 * dt;
    d.pos = V.madd(d.pos, d.vel, dt);

    if (((d.t * 22) | 0) !== (((d.t - dt) * 22) | 0)) {
      d.trail.push(d.pos.slice());
      if (d.trail.length > 26) d.trail.shift();
    }

    // 지면 충돌 소멸
    if (d.pos[1] <= terrainH(d.pos[0], d.pos[2]) + 1.5) {
      d.alive = false;
      W.fx.push({ type: 'boom', pos: d.pos.slice(), t: 0.25, big: false });
      continue;
    }

    // 다른 항공기와의 공중 선분 충돌 판정
    for (const v of victims) {
      if (!v.alive || v.id === d.sourceId) continue;
      const hitR = (d.radius || 7.5) + (v.radius || 6);
      const d0 = V.sub(v.pos, p0);
      const sc = segClosest(d0, V.sub(v.vel || [0, 0, 0], d.vel), dt);
      if (sc.dist <= hitR) {
        d.alive = false;
        W.fx.push({ type: 'boom', pos: v.pos.slice(), t: 0, big: true });
        if (v.kind === 'player') {
          if (!W.god) {
            killAc(W, v, '대형기 폭발 잔해 공중 충돌');
          }
        } else {
          v._debrisChainDepth = d.chainDepth || 1;
          v._lastHitFromDir = V.len(d.vel) > 0.1 ? V.norm(V.mul(d.vel, -1)) : null;
          if (d.cred && d.cred.by === 'player' && v.side === 1) {
            v.cred = Object.assign({}, d.cred, { type: d.cred.type || 'debris' });
            v.pDmg = v.pDmg || {};
            v.pDmg.player = Math.max(v.pDmg.player || 0, v.hpMax || 100);
            call(W, 'CHAIN KILL — DEBRIS IMPACT!', '#7dff8a');
          }
          killAc(W, v, '폭격기 잔해 충돌 (연쇄 격추)');
        }
        break;
      }
    }
  }
}

function stepFallingMidAirCollisions(W, dt) {
  if (!W) return;
  const P = W.player;
  const fallers = [
    ...(W.escorts || []).filter((u) => u && u.alive && !u.isBfmDrone && (u.crippledSpin || u.fcsStall || u.flameout)),
    ...(W.wingmen || []).filter((w) => w && w.alive && !w.gs && (w.crippledSpin || w.fcsStall || w.flameout)),
  ];
  if (!fallers.length) return;

  const others = [
    ...(P && P.alive && !P.onGround ? [P] : []),
    ...(W.escorts || []).filter((u) => u && u.alive && !u.isBfmDrone),
    ...(W.bombers || []).filter((u) => u && u.alive && !u.isAasPart && !u.isSubPart && !u.isXanxusPart && !u.isChandelierPart && !u.isStonehengePart),
    ...(W.wingmen || []).filter((w) => w && w.alive && !w.gs),
    ...(W.patrols || []).filter((p) => p && p.alive),
  ];

  for (const u of fallers) {
    if (!u.alive) continue;
    for (const v of others) {
      if (!v.alive || v.id === u.id) continue;
      const hitR = (u.radius || 6) + (v.radius || 6) + 2;
      const d0 = V.sub(v.pos, u.pos);
      const sc = segClosest(d0, V.sub(v.vel || [0, 0, 0], u.vel || [0, 0, 0]), dt);
      if (sc.dist <= hitR) {
        W.fx.push({ type: 'boom', pos: v.pos.slice(), t: 0, big: true });
        if (v.kind === 'player') {
          if (!W.god) {
            killAc(W, v, u.kind === 'wingman' ? '추락 아군기와 공중 충돌' : '추락 적기와 공중 충돌');
          }
          if (u.alive) killAc(W, u, '플레이어와 공중 충돌');
        } else {
          if (u.cred && u.cred.by === 'player' && v.side === 1) {
            v.cred = Object.assign({}, u.cred);
            v.pDmg = v.pDmg || {};
            v.pDmg.player = Math.max(v.pDmg.player || 0, v.hpMax || 100);
            call(W, 'MID-AIR COLLISION — CHAIN KILL!', '#7dff8a');
          }
          if (v.kind === 'bomber' && u.vel && V.len(u.vel) > 0.1) {
            v._lastHitFromDir = V.norm(V.mul(u.vel, -1));
          }
          killAc(W, v, '추락 기체 공중 충돌 (연쇄 격추)');
          if (u.alive) killAc(W, u, '추락 중 공중 충돌');
        }
        break;
      }
    }
  }
}

function stepAirDamageFx(W, dt) {
  if (!W || !W.fx) return;
  const units = [...(W.bombers || []), ...(W.escorts || []), ...(W.wingmen || [])];
  for (const a of units) {
    if (!a || !a.alive || !a.subsys) continue;
    const sys = a.subsys;
    const maxDmg = Math.max(sys.engL.ratio, sys.engR.ratio, sys.fuselage.ratio, sys.wingL.ratio, sys.wingR.ratio);
    const hasFire = sys.engL.dead || sys.engR.dead || sys.wingL.dead || sys.wingR.dead || sys.fuselage.ratio >= 0.65;
    if (maxDmg < 0.35 && !hasFire && !a.crippledSpin && !a.flameout) continue;
    a.smokeAcc = (a.smokeAcc || 0) + dt;
    const interval = hasFire ? 0.08 : 0.14;
    if (a.smokeAcc < interval) continue;
    a.smokeAcc = 0;
    if (W.fx.length >= 240) continue;
    const af = a.f || [0, 0, 1], ar = a.r || [1, 0, 0];
    let emitPos = V.madd(a.pos, af, -5.5);
    if (sys.wingL.dead && !sys.engL.dead && !sys.engR.dead) emitPos = V.madd(a.pos, ar, -2.4);
    else if (sys.wingR.dead && !sys.engL.dead && !sys.engR.dead) emitPos = V.madd(a.pos, ar, 2.4);
    else if (sys.engL.dead && !sys.engR.dead) emitPos = V.add(V.madd(a.pos, af, -6.5), V.mul(ar, -1.2));
    else if (sys.engR.dead && !sys.engL.dead) emitPos = V.add(V.madd(a.pos, af, -6.5), V.mul(ar, 1.2));
    W.fx.push({
      type: 'dmgSmoke',
      pos: [emitPos[0] + rsym(0.8), emitPos[1] + rsym(0.8), emitPos[2] + rsym(0.8)],
      t: 0,
      dur: hasFire ? 1.5 : 1.15,
      r0: hasFire ? 2.6 : 1.8,
      r1: hasFire ? 15 : 10,
      dark: hasFire ? 0.85 : 0.62,
    });
    if (hasFire && W.fx.length < 240) {
      W.fx.push({
        type: 'dmgFire',
        pos: emitPos.slice(),
        t: 0,
        dur: 0.28,
        r0: 2.2,
        r1: 5.8,
      });
    }
  }
}

