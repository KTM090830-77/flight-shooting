// [sim/optical_camo.js] 광학 위장 (XFA-33 계열 공통, ac.opticalCamo) — BATTLEPASS_S5_S8_IMPLEMENTATION §5.1 · §9.9 · §9.11
//  - 송신기 40km(3D 거리) 이내에서만 동작: 멀티 공방전 = 아군 점령 레이더 사이트 / 싱글 미션 1~3 = 아군 기지 /
//    SP2(W.mission 8) = 초기 이륙장소(지상 기지 또는 항모) + 떠 있는 초계기 / 그 밖의 싱글 = 가상 AWACS 기준점 / 훈련·아레나·그 밖의 멀티 = 사용 불가
//  - 활성 중 마하 1.5 상한(thrustAt opts.machCap + 과속 감속), 무장 발사 3초 · 피탄 15초 해제, 피탄 해제 중 받는 피해 x1.5
//  - 은신 판정은 cloakVisibility(observerPos, target) 하나로 통일 (AI 레이더·IR·SAM·대공포·미사일 시커·플레이어 레이더·렌더링)
//  - 수치는 OPTICAL_CAMO_SPEC (data/battlepass.js)

function _camoSpec() {
  return (typeof OPTICAL_CAMO_SPEC !== 'undefined') ? OPTICAL_CAMO_SPEC : {
    name: '광학 위장', rangeM: 40000, machCap: 1.5, machCapBand: [0.05, 0.03], machHard: 1.55, overspeedDecel: 40,
    fireBreakT: 3.0, hitBreakT: 15.0, hitDmgMul: 1.5, hideAllM: 8000, eyeOnlyM: 6000, awacsBackM: 20000, awacsAltM: 12000,
  };
}

// 관측자 위치 → 은신 표적의 육안/레이더 시인 여부 (은신 중이 아니면 둘 다 true)
function cloakVisibility(observerPos, target) {
  if (!target || !target.cloaked || !target.pos || !observerPos) return { eye: true, radar: true };
  const S = _camoSpec();
  const d = V.dist(observerPos, target.pos);
  if (d > S.hideAllM) return { eye: false, radar: false };
  if (d > S.eyeOnlyM) return { eye: true, radar: false };
  return { eye: true, radar: true };
}

function getCamoState(P) {
  if (!P || !P.ac || !P.ac.opticalCamo) return null;
  if (!P.camo) {
    P.camo = { on: false, active: false, offT: 0, hitWindowT: 0, breakKind: null, tx: null, lastSig: null, lastReason: '' };
  }
  return P.camo;
}

// 싱글 AWACS 가상 기준점: 플레이어 수평 진행 방향(저속이면 기수 방향) 반대로 20km, 고도 12km
function updateAwacsAnchor(W, P) {
  const S = _camoSpec();
  let hx = P.vel ? P.vel[0] : 0, hz = P.vel ? P.vel[2] : 0;
  let hl = Math.hypot(hx, hz);
  if (hl < 30 && P.f) { hx = P.f[0]; hz = P.f[2]; hl = Math.hypot(hx, hz); }
  if (hl < 1e-6) { hx = 0; hz = 1; hl = 1; }
  const pos = [P.pos[0] - (hx / hl) * S.awacsBackM, S.awacsAltM, P.pos[2] - (hz / hl) * S.awacsBackM];
  W.awacsAnchor = { pos, alt: S.awacsAltM };
  return W.awacsAnchor;
}

function _camoConquest(W) {
  if (W && W.mpMatch && W.mpMatch.conquest) return W.mpMatch.conquest;
  if (typeof MP_STATE !== 'undefined' && MP_STATE && MP_STATE.room && MP_STATE.room.match && MP_STATE.room.match.conquest) return MP_STATE.room.match.conquest;
  return null;
}

// 현재 사용할 수 있는 송신기: { ok, kind, dist, pos, reason } — HPM(XFA-33A)도 같은 규칙을 쓴다
function getCamoTransmitterStatus(W, P) {
  const S = _camoSpec();
  const none = (reason) => ({ ok: false, kind: 'NONE', dist: Infinity, pos: null, reason });
  if (!W || !P || !P.pos) return none('송신기 없음');
  if (W.isTraining || W.isArena || (!W.isMultiplayer && W.mission === 11)) return none('훈련·아레나 모드에는 송신기가 없습니다');
  const cands = [];
  const th = (x, z) => (typeof terrainH === 'function' ? terrainH(x, z) : 0);
  if (W.isMultiplayer) {
    if (W.mpMode !== 'CAPITAL_CONQUEST') return none('공방전(CAPITAL CONQUEST) 외 멀티 모드에는 송신기가 없습니다');
    const cq = _camoConquest(W);
    const rs = cq && cq.radarSite;
    const myTeam = W.mpTeam || 'BLUE';
    if (!rs || rs.enabled === false || rs.owner !== myTeam) return none('아군이 점령한 레이더 사이트가 없습니다');
    const gp = Array.isArray(rs.groundPos) ? rs.groundPos : (Array.isArray(rs.pos) ? rs.pos : [0, 0, 0]);
    cands.push({ kind: 'RADAR_SITE', pos: [gp[0], th(gp[0], gp[2]), gp[2]] });
  } else if (W.mission === 1 || W.mission === 2 || W.mission === 3) {
    cands.push({ kind: 'BASE', pos: [0, th(0, 0), 0] });   // 아군 기지 (AIRPORT 원점)
  } else if (W.mission === 8) {
    // SP2 대잠전: 이동 조사식 송신기 — 항모(함재기로 출격해 항모가 생성된 경우, 침몰 시 소멸) 또는 지상 기지 + 떠 있는 모든 초계기
    if (W.carrier) {
      if (W.carrier.alive && W.carrier.pos) cands.push({ kind: 'CARRIER', pos: W.carrier.pos.slice() });
    } else if (typeof MISSION7 !== 'undefined' && Array.isArray(MISSION7.airbasePos)) {
      const ab = MISSION7.airbasePos;
      cands.push({ kind: 'AIRBASE', pos: [ab[0], th(ab[0], ab[2]), ab[2]] });
    }
    for (const pa of (W.patrols || [])) if (pa && pa.alive && !pa.onGround && pa.pos) cands.push({ kind: 'PATROL', pos: pa.pos.slice() });
    if (!cands.length) return none('송신기(기지·항모·초계기)가 모두 사라졌습니다');
  } else {
    const an = updateAwacsAnchor(W, P);
    cands.push({ kind: 'AWACS', pos: an.pos.slice() });
  }
  let best = null, bestD = Infinity;
  for (const c of cands) {
    const d = V.dist(P.pos, c.pos);
    if (d < bestD) { bestD = d; best = c; }
  }
  if (!best) return none('송신기 없음');
  const ok = bestD <= S.rangeM;
  return { ok, kind: best.kind, dist: bestD, pos: best.pos, reason: ok ? '' : `송신기(${camoTxLabel(best.kind)}) ${(bestD / 1000).toFixed(1)}km — ${(S.rangeM / 1000).toFixed(0)}km 이내 필요` };
}

function camoTxLabel(kind) {
  return kind === 'RADAR_SITE' ? '아군 레이더 사이트'
    : kind === 'BASE' ? '아군 기지'
    : kind === 'CARRIER' ? '항모'
    : kind === 'AIRBASE' ? '지상 기지'
    : kind === 'PATROL' ? '초계기'
    : kind === 'AWACS' ? 'AWACS'
    : '없음';
}

// 무장 발사: 위장 켜짐 상태면 3초 해제 (launch / 기총 / 폭탄 / LSWM 등에서 호출 + stepOpticalCamo의 탄약 감소 감지가 나머지를 잡는다)
function noteCamoFired(W, P) {
  const st = getCamoState(P);
  if (!st || !st.on) return;
  const S = _camoSpec();
  if (st.offT < S.fireBreakT) {
    st.offT = S.fireBreakT;
    if (!(st.hitWindowT > 0)) st.breakKind = 'FIRE';
  }
  if (st.active) {
    st.active = false;
    P.cloaked = false;
    if (W && typeof call === 'function') call(W, `OPTICAL CAMO BREAK — WEAPON FIRED (${S.fireBreakT.toFixed(0)}s)`, '#ffb347');
  }
}

// 피탄: 위장 켜짐(또는 피탄 해제 중)이면 15초 해제, 피탄 해제 중의 추가 피탄은 피해 x1.5 → 보정한 피해량 반환
//  breakOnly: 서버 권위 피해(멀티 hit:confirmed)처럼 배율을 다시 곱하면 안 되는 경우 해제 타이머만 갱신
function noteCamoHit(W, P, amt, src, breakOnly) {
  const st = getCamoState(P);
  if (!st || !(amt > 0)) return amt;
  if (/지형|지면|충돌|추락|과G|TERRAIN|CRASH|GROUND/i.test(String(src || ''))) return amt;
  const S = _camoSpec();
  const inWindow = st.hitWindowT > 0;
  if (!st.on && !inWindow) return amt;
  const out = (inWindow && !breakOnly) ? amt * S.hitDmgMul : amt;
  st.hitWindowT = S.hitBreakT;
  st.offT = Math.max(st.offT, S.hitBreakT);
  st.breakKind = 'HIT';
  if (st.active) {
    st.active = false;
    P.cloaked = false;
    if (W && typeof call === 'function') call(W, `OPTICAL CAMO MALFUNCTION — HIT (${S.hitBreakT.toFixed(0)}s · DMG +${Math.round((S.hitDmgMul - 1) * 100)}%)`, '#ff5a4a');
  }
  return out;
}

// 플레이어가 쏘거나 투하해 줄어드는 탄약 합계 (채프·플레어 제외) — 감소하면 무장 발사로 본다
function _camoAmmoSig(P) {
  let s = 0;
  const st = P.st || {};
  for (const key in st) {
    if (key === 'cm' || key === 'flare' || key === 'chaff') continue;
    const v = st[key];
    if (typeof v === 'number' && Number.isFinite(v)) s += v;
  }
  if (P.lswmSp && Number.isFinite(P.lswmSp.ammo)) s += P.lswmSp.ammo;
  return s;
}

// Home / Numpad9: 광학 위장 켜기/끄기 (송신기 범위 밖·발사 후 3초·피탄 후 15초 동안은 메시지만)
function toggleOpticalCamo(W) {
  const P = W && W.player;
  if (!P || !P.alive) return false;
  const st = getCamoState(P);
  if (!st) { msg(W, '광학 위장 미탑재 기체입니다', 1.5); return false; }
  const S = _camoSpec();
  if (st.on && st.offT > 0) {
    msg(W, `광학 위장 ${st.breakKind === 'HIT' ? '피탄 오작동' : '발사 노출'} — ${st.offT.toFixed(1)}초 후 자동 재가동`, 1.8);
    return false;
  }
  if (st.on) {
    st.on = false; st.active = false; P.cloaked = false;
    call(W, 'OPTICAL CAMO OFF', '#9fb6c8');
    return true;
  }
  if (st.offT > 0) {
    msg(W, `광학 위장 재가동 불가 — ${st.breakKind === 'HIT' ? '피탄 오작동' : '발사 노출'} ${st.offT.toFixed(1)}초 남음`, 1.8);
    return false;
  }
  if (P.onGround) { msg(W, '광학 위장: 이륙 후 공중에서만 사용할 수 있습니다', 1.6); return false; }
  const tx = getCamoTransmitterStatus(W, P);
  st.tx = tx;
  if (!tx.ok) { msg(W, `광학 위장 사용 불가 — ${tx.reason}`, 2.2); return false; }
  st.on = true; st.active = true; P.cloaked = true;
  st.lastSig = _camoAmmoSig(P);
  call(W, `OPTICAL CAMO ACTIVE — ${camoTxLabel(tx.kind)} ${(tx.dist / 1000).toFixed(1)}km`, '#7dffdc');
  msg(W, `광학 위장 가동 · 8km 밖 육안·레이더 은신 / 6~8km 육안만 노출 · 최고 마하 ${S.machCap.toFixed(1)} · 발사 시 ${S.fireBreakT.toFixed(0)}초 · 피탄 시 ${S.hitBreakT.toFixed(0)}초 해제`, 3.0);
  return true;
}

// 매 프레임 (stepWorld, stepPlayer 직전): 송신기 판정 · 해제 타이머 · 발사 감지 · 활성 상태(P.cloaked) · 마하 상한 과속 감속
function stepOpticalCamo(W, P, dt) {
  const st = getCamoState(P);
  if (!st) { if (P) P.cloaked = false; return; }
  const S = _camoSpec();
  if (!P.alive) {
    st.on = false; st.active = false; st.offT = 0; st.hitWindowT = 0; P.cloaked = false;
    return;
  }
  if (st.offT > 0) st.offT = Math.max(0, st.offT - dt);
  if (st.hitWindowT > 0) st.hitWindowT = Math.max(0, st.hitWindowT - dt);
  const sig = _camoAmmoSig(P);
  if (st.lastSig != null && sig < st.lastSig - 1e-6) noteCamoFired(W, P);
  st.lastSig = sig;
  const tx = getCamoTransmitterStatus(W, P);
  st.tx = tx;
  if (st.on && !tx.ok) {
    st.on = false;
    st.lastReason = tx.reason;
    call(W, 'OPTICAL CAMO LOST — NO TRANSMITTER', '#ff9a3c');
    msg(W, `광학 위장 종료 — ${tx.reason}`, 2.4);
  }
  const wasActive = st.active;
  st.active = !!(st.on && st.offT <= 0 && tx.ok && !P.onGround);
  if (st.active && !wasActive && st.on) call(W, 'OPTICAL CAMO RE-ENGAGED', '#7dffdc');
  P.cloaked = st.active;
  // 마하 상한: 추력 거버너(thrustAt machCap)에 더해, 강하로 machHard를 넘으면 완만하게 감속
  if (st.active && P.vel) {
    const spd = V.len(P.vel);
    const vMax = S.machHard * soundSpd(P.pos[1]);
    if (spd > vMax && spd > 1) {
      const nSpd = Math.max(vMax, spd - S.overspeedDecel * dt);
      P.vel = V.mul(P.vel, nSpd / spd);
    }
  }
}

// HUD 표시용 요약: { show, active, text, col }
function getOpticalCamoHudInfo(W, P) {
  const st = getCamoState(P);
  if (!st) return { show: false };
  const tx = st.tx || getCamoTransmitterStatus(W, P);
  const txTxt = tx.kind !== 'NONE' ? `${camoTxLabel(tx.kind)} ${Number.isFinite(tx.dist) ? (tx.dist / 1000).toFixed(1) : '--'}km` : '송신기 없음';
  if (st.active) return { show: true, active: true, text: `OPT CAMO ACTIVE · ${txTxt} · MAX M${_camoSpec().machCap.toFixed(1)}`, col: '#7dffdc', pill: 'CAMO:ON' };
  if (st.on && st.offT > 0) {
    const why = st.breakKind === 'HIT' ? 'HIT' : 'FIRED';
    return { show: true, active: false, text: `OPT CAMO OFF (${why}) ${st.offT.toFixed(1)}s${st.hitWindowT > 0 ? ' · DMG +50%' : ''} · ${txTxt}`, col: st.breakKind === 'HIT' ? '#ff5a4a' : '#ffb347', pill: `CAMO:${Math.ceil(st.offT)}s` };
  }
  if (st.hitWindowT > 0) return { show: true, active: false, text: `OPT CAMO OFF · 피탄 손상 ${st.hitWindowT.toFixed(1)}s (DMG +50%) · ${txTxt}`, col: '#ff5a4a', pill: 'CAMO:DMG' };
  return { show: true, active: false, text: `OPT CAMO STBY [Home] · ${tx.ok ? txTxt : (tx.reason || txTxt)}`, col: tx.ok ? '#8fb8c8' : '#789', pill: tx.ok ? 'CAMO:RDY' : 'CAMO:N/A' };
}

// 렌더링 투명도: 은신 표적을 관측자(로컬 플레이어)가 육안으로 볼 수 있을 때 반투명·일렁임, 볼 수 없으면 0
function camoRenderAlpha(W, e, observerPos) {
  if (!e || !e.cloaked) return 1;
  const t = (W && W.t) || 0;
  const shimmer = 0.06 * Math.sin(t * 9.0 + ((e.id || 0) % 7));
  if (W && e === W.player) return 0.30 + shimmer;
  const cv = cloakVisibility(observerPos || (W && W.player && W.player.pos) || e.pos, e);
  if (!cv.eye) return 0;
  return 0.34 + shimmer;
}
