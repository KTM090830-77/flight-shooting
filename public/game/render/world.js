// [render/world.js] 카메라 · 3D 기체/에이스 모델 · 지형 · 월드 오브젝트 · 레일건 VFX · 지상 표적

const CAM = { pos: [0, 10, -1500], r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1], init: false };

const CAMB = { r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1] };

const SKY = [205, 224, 242];

let VW = 1280, VH = 720, FOCAL = 900;

const toCam = (p) => { const d = V.sub(p, CAM.pos); return [V.dot(d, CAM.r), V.dot(d, CAM.u), V.dot(d, CAM.f)]; };

const toScr = (c) => [VW / 2 + (c[0] / c[2]) * FOCAL, VH / 2 - (c[1] / c[2]) * FOCAL];

function proj(p) { const c = toCam(p); return c[2] < 1 ? null : toScr(c); }

const rgb = (c, k, fog) => {
  const f = fog || 0;
  const v = (i) => Math.max(0, Math.min(255, Math.round((c[i] * k) * (1 - f) + SKY[i] * f)));
  return `rgb(${v(0)},${v(1)},${v(2)})`;
};

function clipNear(cp) {
  const out = [], N = 1;
  for (let i = 0; i < cp.length; i++) {
    const a = cp[i], b = cp[(i + 1) % cp.length], ina = a[2] >= N, inb = b[2] >= N;
    if (ina) out.push(a);
    if (ina !== inb) { const t = (N - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, N]); }
  }
  return out;
}

function clipBeam2D(p0World, p1World) {
  let a = toCam(p0World), b = toCam(p1World);
  const N = 2.0;
  if (a[2] < N && b[2] < N) return null;
  if (a[2] < N) {
    const t = (N - a[2]) / (b[2] - a[2]);
    a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, N];
  } else if (b[2] < N) {
    const t = (N - a[2]) / (b[2] - a[2]);
    b = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, N];
  }
  const s0 = toScr(a), s1 = toScr(b);
  let x0 = s0[0], y0 = s0[1], x1 = s1[0], y1 = s1[1];
  const pad = 160, minX = -pad, maxX = VW + pad, minY = -pad, maxY = VH + pad;
  let t0 = 0, t1 = 1;
  const dx = x1 - x0, dy = y1 - y0;
  const checks = [[-dx, x0 - minX], [dx, maxX - x0], [-dy, y0 - minY], [dy, maxY - y0]];
  for (let i = 0; i < 4; i++) {
    const p = checks[i][0], q = checks[i][1];
    if (Math.abs(p) < 1e-8) {
      if (q < 0) return null;
    } else {
      const r = q / p;
      if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; }
      else { if (r < t0) return null; if (r < t1) t1 = r; }
    }
  }
  return [[x0 + t0 * dx, y0 + t0 * dy], [x0 + t1 * dx, y0 + t1 * dy]];
}

function poly(ctx, pts, fill, stroke) {
  const cp = clipNear(pts.map(toCam)); if (cp.length < 3) return false;
  ctx.beginPath();
  cp.forEach((c, i) => { const s = toScr(c); i ? ctx.lineTo(s[0], s[1]) : ctx.moveTo(s[0], s[1]); });
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 1; ctx.stroke(); }
  return true;
}

function applyCamShake(W, scaleMul) {
  if (!W || !(W.camShake > 0) || !(W.camShakeT > 0)) return;
  const dur = Math.max(0.05, W.camShakeDur || 0.3);
  const ratio = Math.max(0, Math.min(1, W.camShakeT / dur));
  const amp = W.camShake * ratio * ratio * (scaleMul != null ? scaleMul : 1);
  if (amp < 1e-4) return;
  const phase = (dur - W.camShakeT) * 58 + (W.camShakeSeed || 0) * 11.3;
  const ox = (Math.sin(phase) * 0.72 + Math.cos(phase * 1.93) * 0.28) * amp;
  const oy = (Math.cos(phase * 1.31) * 0.72 + Math.sin(phase * 2.17) * 0.28) * amp;
  const oz = -amp * 0.45 * ratio;
  CAM.pos = V.add(CAM.pos, V.add(V.mul(CAM.r, ox), V.add(V.mul(CAM.u, oy), V.mul(CAM.f, oz))));
}

function isPlayerInCameraDangerState(W) {
  const P = W && W.player;
  if (!P || !P.alive) return false;
  // 1) 이착륙 · 기어 전개 · 저공 침투 상황 (AGL < 380m)
  if (P.onGround || P.gear) return true;
  const gH = (typeof terrainH === 'function' && P.pos) ? terrainH(P.pos[0], P.pos[2]) : 0;
  const agl = P.pos ? (P.pos[1] - gH) : 9999;
  if (agl < 380) return true;
  // 2) DFM / ASM / 카운터 기동 진행 중
  if (W.mpDfmState && (W.mpDfmState.active || W.mpDfmState.pursuedBy)) return true;
  if (W.mpAsmState && W.mpAsmState.active) return true;
  if ((W.mpCounterAct && W.mpCounterAct.t > 0) || (W.mpCounteredAct && W.mpCounteredAct.t > 0)) return true;
  // 3) 적 미사일 / SAM / HOJ 접근 경보 중 (14km 이내)
  if (W.playerHojThreat) return true;
  const mList = W.missiles || [];
  for (let i = 0; i < mList.length; i++) {
    const m = mList[i];
    if (m && m.alive && !m.lost && !m.hpmAttached && m.tgt === P && m.pos && V.dist(m.pos, P.pos) < 14000) return true;
  }
  const sList = W.sams || [];
  for (let i = 0; i < sList.length; i++) {
    const s = sList[i];
    if (s && s.alive && s.tgt === P && s.pos && V.dist(s.pos, P.pos) < 14000) return true;
  }
  return false;
}

// 표적 추적 시점(Shift+C): 레이더 · GMTI 지정 표적, 없으면 10km 안에서 시선이 트인 가장 가까운 적기를 계속 바라본다
const PADLOCK = { dir: null, range: 10000 };
function padlockTarget(W, P) {
  const R = P.radar, tr = R && R.tgt != null && R.tracks && R.tracks[R.tgt];
  if (tr && tr.e && tr.e.alive && tr.age < 3) return tr.e;
  if (P.gmtiLock && P.gmtiLock.alive) return P.gmtiLock;
  let best = null, bd = PADLOCK.range;
  for (const e of [...(W.escorts || []), ...(W.bombers || [])]) {
    if (!e || !e.alive || !e.pos || e.friendly || e.side === 0 || e.cloaked) continue;
    const d = V.dist(P.pos, e.pos);
    if (d < bd && hasLOS(P.pos, e.pos)) { best = e; bd = d; }
  }
  return best;
}
// 기체 기준으로 고개를 돌리듯 좌우(yaw)를 먼저 정해, 표적이 머리 위에 있어도 화면이 뒤틀리지 않게 한다
function applyPadlockCamera(P, tgt, mode, dt) {
  const eye = mode === 'cockpit' ? V.madd(V.madd(P.pos, P.f, 4), P.u, 1.3) : P.pos;
  const want = V.norm(V.sub(tgt.pos, eye));
  let cur = PADLOCK.dir || P.f;
  if (V.dot(cur, want) < -0.98) cur = V.norm(V.madd(cur, P.r, 0.3));
  const k = 1 - Math.exp(-12 * clamp(dt || (1 / 60), 0.001, 0.05));
  const f = V.norm(V.add(V.mul(cur, 1 - k), V.mul(want, k)));
  PADLOCK.dir = f;
  const yaw = Math.atan2(V.dot(f, P.r), V.dot(f, P.f));
  const r = V.norm(V.add(V.mul(P.r, Math.cos(yaw)), V.mul(P.f, -Math.sin(yaw))));
  const u = V.cross(f, r);
  CAM.f = f; CAM.r = r; CAM.u = u;
  CAM.pos = mode === 'cockpit' ? eye : V.madd(V.madd(P.pos, f, -26), u, 6.5);
}
function updateCamera(W, mode, dt, view) {
  W.padlockTgt = null;
  if (W.eject && !W.cutscene) {   // 사출한 조종사를 옆에서 따라간다
    const E = W.eject;
    const fwd = V.len(E.heading) ? E.heading : [0, 0, 1];
    const side = V.norm(V.cross([0, 1, 0], fwd));
    const pos = V.add(E.pos, V.add(V.mul(fwd, -20), V.add(V.mul(side, 11), [0, 5, 0])));
    pos[1] = Math.max(pos[1], terrainH(pos[0], pos[2]) + 2.5);
    CAM.pos = pos;
    CAM.f = V.norm(V.sub(E.pos, pos));
    CAM.r = V.norm(V.cross([0, 1, 0], CAM.f));
    CAM.u = V.cross(CAM.f, CAM.r);
    CAM.init = true;
    return;
  }
  if (W.cutscene) { const c = W.cutscene.cam; CAM.pos = c.pos.slice(); CAM.f = c.f; CAM.r = c.r; CAM.u = c.u; applyCamShake(W, 1.0); CAM.init = true; return; }
  // 컨퀘스트 AWACS 기지 대공 직접 조작 1인칭 포탑 시점
  if (W.isMultiplayer && W.mpBaseAa && W.mpBaseAa.active) {
    const aa = W.mpBaseAa;
    const cp = Math.cos(aa.pitch), sp = Math.sin(aa.pitch);
    const sy = Math.sin(aa.yaw), cy = Math.cos(aa.yaw);
    const f = V.norm([sy * cp, sp, cy * cp]);
    const r = V.norm(V.cross([0, 1, 0], f)) || [1, 0, 0];
    const u = V.cross(f, r);
    CAM.pos = [aa.pos[0], aa.pos[1] + 2.8, aa.pos[2]];
    CAM.f = f; CAM.r = r; CAM.u = u;
    if (aa.mode === 'CIWS' && aa.firing && !aa.overheated) {
      W.camShake = Math.max(W.camShake || 0, 0.045);
    }
    applyCamShake(W, 0.6);
    CAM.init = true;
    return;
  }
  // 멀티플레이 육·해군(기갑/함정) 3인칭 / 광학 조준경 카메라
  if (W.player && W.player.isSurface && W.player.alive && typeof updateSurfaceCamera === 'function') {
    updateSurfaceCamera(W, W.player);
    applyCamShake(W, 0.5);
    return;
  }
  // Multiplayer Battlefield Alert Closeup (Bomber / Lindwurm / Nuke / ASM Strike -> TGT / DEFEND)
  // 단, 저공 침투 / DFM·ASM / 미사일 접근 / 이착륙 등 위험 상황에서는 카메라 뺏기 방지 (HUD 알림으로만 표시)
  if (W.isMultiplayer && W.mpFocusCam && W.mpFocusCam.t > 0) {
    const fc = W.mpFocusCam;
    if (isPlayerInCameraDangerState(W)) {
      fc.alertOnly = true;
    } else if (!fc.alertOnly) {
      let ent = fc.botRef && fc.botRef.alive ? fc.botRef : null;
      if (!ent && W.mpPeers && fc.peerId) {
        const rec = W.mpPeers.get(fc.peerId);
        if (rec && rec.ent && rec.ent.alive && rec.ent.pos) ent = rec.ent;
      }
      const tPos = ent ? ent.pos : fc.pos;
      const tFwd = V.norm((ent && ent.f) ? ent.f : (fc.fwd || [0, 0, 1]));
      if (tPos) {
        fc.livePos = tPos.slice();
        const tRight = V.norm(V.cross([0, 1, 0], tFwd)) || [1, 0, 0];
        const tUp = V.cross(tFwd, tRight);
        const frac = 1 - clamp(fc.t / Math.max(0.1, fc.dur || 2.3), 0, 1);
        const sideSign = fc.isHostile ? 1 : -1;
        const distF = 30 - frac * 8;
        const distR = sideSign * (15 - frac * 3);
        CAM.pos = V.add(tPos, V.add(V.mul(tFwd, distF), V.add(V.mul(tRight, distR), V.mul(tUp, 5.5))));
        CAM.f = V.norm(V.sub(tPos, CAM.pos));
        CAM.r = V.norm(V.cross([0, 1, 0], CAM.f)) || [1, 0, 0];
        CAM.u = V.cross(CAM.f, CAM.r);
        applyCamShake(W, 0.35);
        CAM.init = true;
        return;
      }
    }
  }
  if (W.isTraining && W.ashmCamActive) {
    const m = (W.ashmCamTarget && W.ashmCamTarget.alive) ? W.ashmCamTarget : null;
    const mPos = m ? m.pos : (W.ashmCamLastPos || W.player.pos);
    const mDir = m ? V.norm(m.vel) : (W.ashmCamLastDir || [0, 0, 1]);
    const mr = V.norm(V.cross([0, 1, 0], mDir)) || [1, 0, 0];
    const mu = V.cross(mDir, mr);
    CAM.pos = V.add(V.madd(mPos, mDir, -28), V.add(V.mul(mu, 7.5), V.mul(mr, 4.0)));
    CAM.f = V.norm(V.sub(V.madd(mPos, mDir, 120), CAM.pos));
    CAM.r = V.norm(V.cross([0, 1, 0], CAM.f));
    CAM.u = V.cross(CAM.f, CAM.r);
    applyCamShake(W, 0.8);
    CAM.init = true;
    return;
  }   // 컷신: 고정 카메라 (CAMB 추적 상태는 건드리지 않아 종료 후 자연스럽게 복귀)
  const P = W.player;
  if (P && P.alive && typeof isAc130GunnerMode === 'function' && isAc130GunnerMode(P) && typeof ac130AnglesToDir === 'function') {
    const tr = typeof initAc130Turret === 'function' ? initAc130Turret(P) : P.ac130Turret;
    const basis = typeof getAc130MountBasis === 'function' ? getAc130MountBasis(P) : { bR: P.f, bU: P.u };
    // 하향(-22°) 장착된 좌현 포가 축을 기준으로 포신 조준 방향을 65% 따라가 지면 타격 구역이 항상 화면 중앙에 들어오도록 구성
    const cf = ac130AnglesToDir(P, (tr ? tr.curYaw : 0) * 0.65, (tr ? tr.curPitch : 0) * 0.65);
    const cr = V.norm(V.cross(basis.bU, cf)) || basis.bR;
    const cu = V.cross(cf, cr);
    CAM.f = cf; CAM.r = cr; CAM.u = cu;
    // 기체 좌현(-P.r) 하부 포수 관측창 카메라 위치
    CAM.pos = V.add(P.pos, V.add(V.mul(P.r, -3.6), V.add(V.mul(P.u, -0.4), V.mul(P.f, 0.5))));
    applyCamShake(W, 0.45);
    CAM.init = true;
    return;
  }
  if (P && P.alive && P.turret && P.turret.mode === 'MANUAL' && typeof turretAnglesToDir === 'function') {
    const bR = V.mul(P.r, -1), bU = P.u;
    const cf = turretAnglesToDir(P, P.turret.curYaw * 0.35, P.turret.curPitch * 0.35);
    const cr = V.norm(V.cross(bU, cf)) || bR;
    const cu = V.cross(cf, cr);
    CAM.f = cf; CAM.r = cr; CAM.u = cu;
    CAM.pos = V.add(V.madd(P.pos, P.f, -14.2), V.mul(P.u, 2.1));
    applyCamShake(W, 0.5);
    CAM.init = true;
    return;
  }
  if (mode === 'cockpit' || !CAM.init) { CAMB.r = P.r; CAMB.u = P.u; CAMB.f = P.f; }
  else {
    const effDt = clamp(dt || (1 / 60), 0.001, 0.05);
    const k = 1 - Math.exp(-6 * effDt);
    const ku = 1 - Math.exp(-3.6 * effDt);
    const f = V.norm(V.add(V.mul(CAMB.f, 1 - k), V.mul(P.f, k)));
    const uu = V.norm(V.add(V.mul(CAMB.u, 1 - ku), V.mul(P.u, ku)));
    CAMB.f = f; CAMB.r = V.norm(V.cross(uu, f)); CAMB.u = V.cross(f, CAMB.r);
  }
  let f = CAMB.f, r = CAMB.r, u = CAMB.u;
  const ly = (view && view.lookYaw) || 0, lp = (view && view.lookPitch) || 0;
  if (ly || lp) {
    f = rotV(f, u, ly); r = rotV(r, u, ly);
    f = rotV(f, r, -lp); u = rotV(u, r, -lp);
    f = V.norm(f); r = V.norm(V.cross(u, f)); u = V.cross(f, r);
  }
  CAM.f = f; CAM.r = r; CAM.u = u;
  if (W.isMultiplayer && !P.alive && Array.isArray(W.wingmen) && W.wingmen.length) {
    // 리스폰 대기 중 아군 관전 카메라: ASM/DFM 중인 아군 기체를 최우선으로 자동 포커스
    const aliveAllies = W.wingmen.filter((a) => a && a.alive && a.pos);
    if (aliveAllies.length) {
      aliveAllies.sort((a, b) => {
        const score = (x) => ((x.asmActive || x.mpAsmActive) ? 100 : 0) + ((x.dfmActive || x.mpAiDfmActive) ? 60 : 0);
        return score(b) - score(a);
      });
      const sp = aliveAllies[0];
      W.mpSpectateTarget = sp;
      const sf = V.norm(sp.f || [0, 0, -1]);
      const sr = V.norm(V.cross([0, 1, 0], sf)) || [1, 0, 0];
      const su = V.cross(sf, sr);
      CAM.pos = V.madd(V.madd(sp.pos, sf, -28), su, 7.2);
      CAM.f = sf; CAM.r = sr; CAM.u = su;
      applyCamShake(W, 0.25);
      CAM.init = true;
      return;
    }
  }
  W.mpSpectateTarget = null;
  if (P && P.alive && P.ac && P.ac.isRecon && P.reconPodActive) {
    // 정찰 포드 전용 광학/SAR 기체별 고유 하향각 + Alt+마우스 시선 회전(짐벌)
    const rsp = P.ac.reconSpec || {};
    const basePitch = (rsp.podPitchDeg != null ? rsp.podPitchDeg : 18) * D2R;
    const maxYaw = (rsp.podMaxYawDeg || 75) * D2R;
    const podYaw = clamp(ly || 0, -maxYaw, maxYaw);
    const pitchRot = clamp(basePitch - (lp || 0), -25 * D2R, 82 * D2R);
    CAM.pos = V.add(P.pos, V.add(V.mul(P.f, 5.2), V.mul(P.u, -1.2)));
    let podF = P.f.slice(), podR = P.r.slice(), podU = P.u.slice();
    if (podYaw) {
      podF = rotV(podF, podU, podYaw);
      podR = rotV(podR, podU, podYaw);
    }
    if (pitchRot) {
      podF = rotV(podF, podR, pitchRot);
      podU = rotV(podU, podR, pitchRot);
    }
    podF = V.norm(podF);
    podR = V.norm(V.cross(podU, podF)) || P.r.slice();
    podU = V.norm(V.cross(podF, podR)) || P.u.slice();
    CAM.f = podF; CAM.r = podR; CAM.u = podU;
    applyCamShake(W, 0.35);
    CAM.init = true;
    return;
  }
  const padTgt = (view && view.padlock && !view.look && P && P.alive) ? padlockTarget(W, P) : null;
  if (padTgt) {
    W.padlockTgt = padTgt;
    applyPadlockCamera(P, padTgt, mode, dt);
    applyCamShake(W, mode === 'cockpit' ? 0.35 : 1.0);
    CAM.init = true;
    return;
  }
  PADLOCK.dir = null;
  if (mode === 'cockpit') {
    CAM.pos = V.madd(V.madd(P.pos, P.f, 4), P.u, 1.3);
  } else if (W.isMultiplayer && W.mpDfmThreat && W.mpDfmThreat.exec && W.mpDfmThreat.exec.t > 0 && !ly && !lp) {
    // 내가 반격을 "할" 때 카메라: 내 꼬리 뒤를 계속 따라오면서 급제동 관성으로 기체가 렌즈 가까이 압축됐다가 강제 CRA로 자연스럽게 안착
    const ex = W.mpDfmThreat.exec;
    const frac = clamp(1 - ex.t / Math.max(0.1, ex.dur), 0, 1);
    const brakePulse = Math.sin(frac * Math.PI); // 0 -> 1 -> 0 부드러운 급제동 관성 곡선
    const settleEase = frac * frac * (3 - 2 * frac);
    // 기본 추격(-32m) -> 급제동 시 관성으로 기체 가까이 압축(-18~20m) -> CRA 추격(-23.5m) 안착
    const baseDist = 32.0 * (1 - settleEase) + 23.5 * settleEase;
    const surgeClose = ex.isPsm ? (13.0 * brakePulse) : (10.0 * brakePulse);
    const camDist = Math.max(16.5, baseDist - surgeClose);
    const sideOff = (ex.isPsm ? 2.2 : 3.8) * brakePulse;
    const upOff = (7.8 * (1 - settleEase) + 5.4 * settleEase) - (ex.isPsm ? 1.8 : 0.8) * brakePulse;

    // 시선은 항상 내 진행 방향(f)을 유지하되, 적기가 내 전방으로 오버슈트했을 때만 부드럽게 0~20% 조준 보정 (절대 엉뚱한 곳으로 튀지 않음)
    let df = f;
    if (ex.attacker && ex.attacker.alive && ex.attacker.pos) {
      const toAtk = V.norm(V.sub(ex.attacker.pos, P.pos));
      if (V.dot(toAtk, f) > 0.35) {
        const bias = 0.20 * settleEase;
        df = V.norm(V.add(V.mul(f, 1 - bias), V.mul(toAtk, bias)));
      }
    }
    const dr = V.norm(V.cross(u, df)) || r;
    const du = V.cross(df, dr);
    CAM.f = df; CAM.r = dr; CAM.u = du;
    CAM.pos = V.madd(V.madd(V.madd(P.pos, df, -camDist), dr, sideOff), du, upOff);
  } else if (W.isMultiplayer && W.mpDfmCountered && W.mpDfmCountered.t > 0 && !ly && !lp) {
    // 내가 반격을 "당할" 때 시네마틱 카메라 (참고: 에컴 어호 Su-35S 코브라 카운터 피격)
    // 1) 0~0.44: 전방 측상방(+16m, +13m)에서 내 기체를 가로질러 뒤로 빠지는 적기를 정면 포착
    // 2) 0.44~0.76: 윙팁을 감고 후방으로 빠르게 선회하며 꼬리 6시에 안착하는 적기 훑기
    // 3) 0.76~1.00: 정상 후방 시점(-32m, +8m)으로 매끄럽게 복귀
    const ct = W.mpDfmCountered;
    const frac = clamp(1 - ct.t / Math.max(0.1, ct.dur || 1.6), 0, 1);
    const rec = (W.mpPeers && ct.defenderId) ? W.mpPeers.get(ct.defenderId) : null;
    const defPos = (rec && rec.ent && rec.ent.pos) ? rec.ent.pos : V.madd(P.pos, P.f, -240);
    const orbitT = frac < 0.44 ? 0 : clamp((frac - 0.44) / 0.56, 0, 1);
    const orbitEase = orbitT * orbitT * (3 - 2 * orbitT);
    const fwdOff = 16.5 * (1 - orbitEase) + (-32.0) * orbitEase;
    const sideOff = (13.5 * Math.sin(Math.min(1, frac * 1.15) * Math.PI)) * (1 - orbitEase * 0.85);
    const upOff = 5.2 * (1 - orbitEase) + 8.0 * orbitEase;
    const camP = V.madd(V.madd(V.madd(P.pos, f, fwdOff), r, sideOff), u, upOff);
    // 초반에는 뒤로 빠지는 적기를 강하게 주시(0.48), 복귀 단계에서는 내 기체 전방 시선으로 자연 복귀
    const retT = frac > 0.76 ? clamp((frac - 0.76) / 0.24, 0, 1) : 0;
    const retEase = 1 - Math.pow(1 - retT, 3);
    const defLook = V.add(V.mul(P.pos, 0.52), V.mul(defPos, 0.48));
    const normLook = V.madd(P.pos, f, 120);
    const lookTarget = V.add(V.mul(defLook, 1 - retEase), V.mul(normLook, retEase));
    const cf = V.norm(V.sub(lookTarget, camP));
    const shockTilt = -0.24 * Math.sin(frac * Math.PI) * (1 - retEase);
    const rawCr = V.norm(V.cross([0, 1, 0], cf)) || r;
    const rawCu = V.cross(cf, rawCr);
    const cr = V.norm(V.add(V.mul(rawCr, Math.cos(shockTilt)), V.mul(rawCu, Math.sin(shockTilt))));
    const cu = V.cross(cf, cr);
    CAM.pos = camP; CAM.f = cf; CAM.r = cr; CAM.u = cu;
  } else if (W.isMultiplayer && W.mpDfmState && W.mpDfmState.active && W.mpDfmState.tgt && W.mpDfmState.tgt.alive && !ly && !lp) {
    // Hard-DFM dynamic tight chase camera: pulls closer behind tail and biases sightline toward target
    const prog = W.mpDfmState.circleProg || 0;
    const toTgt = V.norm(V.sub(W.mpDfmState.tgt.pos, P.pos));
    const df = V.norm(V.add(V.mul(f, 0.80), V.mul(toTgt, 0.20)));
    const dr = V.norm(V.cross(u, df)) || r;
    const du = V.cross(df, dr);
    CAM.f = df; CAM.r = dr; CAM.u = du;
    CAM.pos = V.madd(V.madd(P.pos, df, -(23.5 - prog * 3.0)), du, 5.4 - prog * 0.6);
  } else if (W.isMultiplayer && W.mpAsmState && W.mpAsmState.active && !ly && !lp) {
    // High-speed ASM low-level penetration camera: low & wide behind aircraft
    const prog = W.mpAsmState.progress || 0;
    CAM.pos = V.madd(V.madd(P.pos, f, -(25.5 - prog * 2.5)), u, 4.5);
  } else {
    CAM.pos = V.madd(V.madd(P.pos, f, -32), u, 8);
  }
  applyCamShake(W, mode === 'cockpit' ? 0.35 : 1.0);
  CAM.init = true;
}

const MODEL = [
  [[[0, .2, 9], [-1.2, .5, 0], [-1, .5, -8], [1, .5, -8], [1.2, .5, 0]], 1.0],
  [[[0, -.2, 9], [-1.2, -.5, 0], [-1, -.5, -8], [1, -.5, -8], [1.2, -.5, 0]], 0.6],
  [[[-1.1, 0, 1.5], [-5.4, 0, -5], [-1.1, 0, -5]], 0.85], [[[1.1, 0, 1.5], [5.4, 0, -5], [1.1, 0, -5]], 0.85],
  [[[-1, 0, -6], [-3.4, 0, -9], [-1, 0, -9]], 0.8], [[[1, 0, -6], [3.4, 0, -9], [1, 0, -9]], 0.8],
  [[[0, .5, -3], [0, 3.4, -8.5], [0, .5, -8.5]], 0.7],
];

const LIGHT = V.norm([0.42, 0.82, -0.35]);

const mir = (parts) => parts.map((item) => [item[0].map((p) => [-p[0], p[1], p[2]]), item[1], item[2]]);

const sym = (parts) => parts.concat(mir(parts));

// 전체 108종 기체 + 특수 변형/비플레이어블 3D 모델은 render/aircraft_models.js에서 등록됨
const MODELS = {};

function _acMixCol(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

// 프란틀-글라우어트 천음속 수증기 응결 원뿔 (Prandtl-Glauert Vapor Cone) 3D 렌더링
function drawMachVaporCone(ctx, a, scale) {
  if (!a || !(a.vaporCone > 0.04) || !a.pos || !a.f || !a.r || !a.u) return;
  const intensity = clamp(a.vaporCone, 0, 1);
  const sc = (scale && scale[0]) ? scale[0] : 1;
  const segs = 14;
  const phase = ((typeof W !== 'undefined' && W && W.t) ? W.t : 0) * 18;

  const drawConeLayer = (apexZ, baseZ, baseR, alphaScale, colRgb) => {
    const apex = V.madd(a.pos, a.f, apexZ * sc);
    const ring = [];
    for (let i = 0; i < segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      const ripple = 1 + 0.10 * Math.sin(i * 2.7 + phase) + 0.05 * Math.cos(i * 4.1 - phase * 1.3);
      const rr = baseR * sc * ripple;
      const pt = V.add(
        V.madd(a.pos, a.f, baseZ * sc),
        V.add(V.mul(a.r, Math.cos(ang) * rr), V.mul(a.u, Math.sin(ang) * rr))
      );
      ring.push(pt);
    }
    for (let i = 0; i < segs; i++) {
      const p1 = ring[i];
      const p2 = ring[(i + 1) % segs];
      const sh = 0.72 + 0.28 * Math.sin((i / segs) * Math.PI * 2 + 0.6);
      const aVal = clamp(intensity * alphaScale * sh, 0.02, 0.78);
      poly(ctx, [apex, p1, p2], `rgba(${colRgb},${aVal.toFixed(3)})`, null);
    }
  };

  // 외곽 수증기 원뿔(넓고 부드러운 응결 구름) + 내부 고밀도 충격파 칼라
  drawConeLayer(1.8, -5.8, 9.6, 0.44, '232,244,255');
  drawConeLayer(2.6, -3.2, 5.4, 0.56, '248,252,255');
}

function drawAc(ctx, a, col, scale, dist, model) {
  const sys = (a && a.subsys) ? a.subsys : null;
  const hasSeveredPart = !!(sys && (sys.wingL.dead || sys.wingR.dead || sys.radome.dead || sys.engL.dead || sys.engR.dead));
  // AWACS 탑승 플레이어·원격 AWACS·승리 컷신 AWACS는 플레이어 전투기 모델이 아닌 전용 AWACS 3D 모델(E-737/A-100/KJ-2000)로 렌더링!
  const isAwacsEnt = !!(a && (a.isAwacsPlayer || a.isAwacs || a.awacsType));
  const awacsKey = isAwacsEnt ? ('awacs_' + (a.awacsType || 'e737')) : null;
  const awacsModel = (awacsKey && MODELS[awacsKey]) ? MODELS[awacsKey] : (isAwacsEnt ? (MODELS.awacs_e737 || MODELS.airliner) : null);
  // 가변 전진익(morph): 전개율(a.morph, 1=전개~0=수납)에 맞는 9단계 연속 형상 모델 선택. AI·원격 기체는 morph가 없어 전개 형상으로 그린다.
  // ADF-11F RAW-F 분리 시에는 코어 단독 형상으로 동적 전환
  let morphModel = null;
  if (!isAwacsEnt && a && a.ac && a.ac.morph && Number.isFinite(a.morph)) {
    const lv = Math.round(Math.max(0, Math.min(1, a.morph)) * 8);
    if (lv < 8) morphModel = (lv <= 0 ? MODELS[a.ac.key + '_folded'] : MODELS[a.ac.key + '_m' + lv]) || null;
  }
  const isMorphModel = !!morphModel;
  const isRavenCore = !isAwacsEnt && !!(a && a.ac && a.ac.key === 'adf11f' && a.ravenCoreDetached && MODELS.adf11_core);
  const effModel = awacsModel || (isRavenCore ? MODELS.adf11_core : (morphModel || model));
  if (!isAwacsEnt && !hasSeveredPart && !isMorphModel && !isRavenCore && window.Model3D && window.Model3D.canRender(a, effModel)) {
    window.Model3D.drawSingleAircraft(ctx, a, scale, effModel);
    if (a && a.vaporCone > 0.04) drawMachVaporCone(ctx, a, scale);
    return;
  }

  const sc = scale || [1, 1, 1];
  const M = effModel || MODELS.f16 || { parts: MODEL, tailZ: -8.5, flames: [0] };
  const toW = (q) => V.add(a.pos, V.add(V.add(V.mul(a.r, q[0] * sc[0]), V.mul(a.u, q[1] * sc[1])), V.mul(a.f, q[2] * sc[2])));
  const fog = Math.min(0.7, (dist || 0) / 90000);

  // 배틀패스 도장·화염 팔레트 해석 (플레이어 / 격납고 프리뷰 / 스킨이 동기화된 멀티 원격 기체만 적용)
  const isPlayerEnt = !!(a && (a.isPlayerPreview || a.isPlayer || (typeof W !== 'undefined' && W && a === W.player)));
  const eqBp = (isPlayerEnt && typeof bpGetEquipped === 'function') ? bpGetEquipped() : null;
  const skinId = (a && a.skinId) ? a.skinId : (eqBp ? eqBp.skinId : null);
  const skin = (skinId && skinId !== 'default' && typeof BP_SKINS !== 'undefined' && BP_SKINS[skinId]) ? BP_SKINS[skinId] : null;
  const flameId = (a && a.flameId) ? a.flameId : (eqBp ? eqBp.flameId : null);
  const customFlame = (flameId && flameId !== 'default' && typeof BP_FLAMES !== 'undefined' && BP_FLAMES[flameId]) ? BP_FLAMES[flameId] : null;

  const baseBody = (skin && skin.body) ? skin.body : (col || [142, 152, 166]);
  const bodyDarkCol = (skin && skin.bodyDark)
    ? skin.bodyDark
    : [Math.round(baseBody[0] * 0.72), Math.round(baseBody[1] * 0.74), Math.round(baseBody[2] * 0.78)];
  const accentCol = (skin && skin.accent)
    ? skin.accent
    : (M.accent || [
        Math.min(255, Math.round(baseBody[0] * 0.72 + 52)),
        Math.min(255, Math.round(baseBody[1] * 0.72 + 56)),
        Math.min(255, Math.round(baseBody[2] * 0.76 + 64)),
      ]);
  const canopyCol = (skin && skin.canopyTint) ? skin.canopyTint : (M.canopyTint || [54, 106, 158]);
  const radomeCol = M.radomeCol || [
    Math.max(26, Math.round(baseBody[0] * 0.44)),
    Math.max(28, Math.round(baseBody[1] * 0.46)),
    Math.max(32, Math.round(baseBody[2] * 0.50)),
  ];
  const intakeCol = [18, 22, 28];
  const nozzleCol = [46, 50, 58];
  const strokeAlpha = dist > 5500 ? 0.14 : (dist > 1800 ? 0.24 : 0.36);

  // 오프스크린 WebGL 하드웨어 Z-Buffer 수집 큐 (WebGL 불가 환경에서는 레이어 보강 Canvas 2D 폴백)
  const queue = [];
  const pushPoly = (w, fill, stroke, layerOpt) => {
    let cx = 0, cy = 0, cz = 0;
    const len = w.length;
    for (let i = 0; i < len; i++) { cx += w[i][0]; cy += w[i][1]; cz += w[i][2]; }
    cx /= len; cy /= len; cz /= len;
    const depth = (cx - CAM.pos[0]) * CAM.f[0] + (cy - CAM.pos[1]) * CAM.f[1] + (cz - CAM.pos[2]) * CAM.f[2];
    queue.push({ depth, w, fill, stroke, layer: layerOpt || 'translucent' });
  };

  // 1) 실시간 가동 파츠(VTOL/TVC 노즐·가변익·에어브레이크·랜딩기어) 및 추력 편향 플룸 합성
  const dynRig = (typeof buildArticulatedAircraftRig === 'function') ? buildArticulatedAircraftRig(a, M, dist) : null;

  // 1-A) 추력 편향 3D 교차 화염/배기 플룸 (TVC 가변 AB 화염 · 해리어 4노즐 · F-35B 리프트팬/3BSD · 야크 리프트제트)
  if (dynRig && dynRig.plumes && dynRig.plumes.length && typeof _rigMakeBasis === 'function') {
    for (let i = 0; i < dynRig.plumes.length; i++) {
      const pl = dynRig.plumes[i];
      let outerCol, innerCol, jitter;
      if (pl.kind === 'super') {
        outerCol = customFlame ? customFlame.outer : 'rgba(110, 210, 255, 0.88)';
        innerCol = customFlame ? customFlame.inner : 'rgba(235, 250, 255, 0.96)';
        jitter = rnd() * 3.2;
      } else if (pl.kind === 'ab') {
        outerCol = customFlame ? customFlame.outer : 'rgba(255, 165, 55, 0.88)';
        innerCol = customFlame ? customFlame.inner : 'rgba(255, 240, 195, 0.96)';
        jitter = rnd() * 2.6;
      } else if (pl.kind === 'jetCold') {
        outerCol = 'rgba(178, 226, 255, 0.30)';
        innerCol = 'rgba(235, 248, 255, 0.46)';
        jitter = rnd() * 0.65;
      } else if (pl.kind === 'liftJet') {
        outerCol = 'rgba(255, 176, 82, 0.62)';
        innerCol = 'rgba(255, 238, 190, 0.78)';
        jitter = rnd() * 1.1;
      } else {
        // jetHot (해리어 후방 노즐 · 비-AB 제트 배기열 · 역추력 배기)
        outerCol = 'rgba(255, 196, 128, 0.38)';
        innerCol = 'rgba(255, 238, 212, 0.52)';
        jitter = rnd() * 0.85;
      }
      const b = _rigMakeBasis(pl.dir);
      const len = pl.len + jitter;
      const rO = pl.r;
      const rI = rO * 0.52;
      const tipO = toW(_rigPt(pl.origin, b, 0, 0, len));
      const tipI = toW(_rigPt(pl.origin, b, 0, 0, len * 0.58));
      pushPoly([toW(_rigPt(pl.origin, b, -rO, 0, 0)), toW(_rigPt(pl.origin, b, rO, 0, 0)), tipO], outerCol, null);
      pushPoly([toW(_rigPt(pl.origin, b, 0, -rO, 0)), toW(_rigPt(pl.origin, b, 0, rO, 0)), tipO], outerCol, null);
      pushPoly([toW(_rigPt(pl.origin, b, -rI, 0, 0)), toW(_rigPt(pl.origin, b, rI, 0, 0)), tipI], innerCol, null);
      pushPoly([toW(_rigPt(pl.origin, b, 0, -rI, 0)), toW(_rigPt(pl.origin, b, 0, rI, 0)), tipI], innerCol, null);
    }
  }

  // 1-B) 일반 고정 노즐 기체의 애프터버너 3D 교차 화염 플룸
  if (!(dynRig && dynRig.skipDefaultFlames) && a.ab && M.flames && M.flames.length) {
    const isSuper = !!a.sigSupercruise;
    const hasSideAb = (a.abL != null || a.abR != null);
    const outerCol = isSuper
      ? (customFlame ? customFlame.outer : 'rgba(110, 210, 255, 0.88)')
      : (customFlame ? customFlame.outer : 'rgba(255, 165, 55, 0.88)');
    const innerCol = isSuper
      ? (customFlame ? customFlame.inner : 'rgba(235, 250, 255, 0.96)')
      : (customFlame ? customFlame.inner : 'rgba(255, 240, 195, 0.96)');
    const flameY = M.flameY || 0;
    const nozR = M.nozzleR || 0.48;
    for (let fi = 0; fi < M.flames.length; fi++) {
      const fItem = M.flames[fi];
      const isVec = Array.isArray(fItem);
      const fx = isVec ? fItem[0] : fItem;
      const fy = isVec ? fItem[1] : flameY;
      const fz = isVec ? fItem[2] : M.tailZ;
      if (Array.isArray(a.abEngs) && a.abEngs.length === M.flames.length) {
        if (!a.abEngs[fi]) continue;
      } else if (hasSideAb) {
        if ((fx < -0.1 && !a.abL) || (fx > 0.1 && !a.abR) || (fx === 0 && !a.abL)) continue;
      } else if (sys) {
        const eInd = M.flames.length >= 3 ? sys['eng' + (fi + 1)] : null;
        if (eInd) {
          const cutInd = !!(a.engFuelCut && a.engFuelCut[String(fi + 1)]);
          if (eInd.dead || cutInd) continue;
        } else if ((fx < -0.1 && sys.engL.dead) || (fx > 0.1 && sys.engR.dead) || (fx === 0 && sys.engL.dead)) {
          continue;
        }
      }
      const len = (isSuper ? 10.5 : 6.4) + rnd() * (isSuper ? 3.2 : 2.6);
      const rO = nozR * (isSuper ? 1.15 : 0.96);
      const rI = rO * 0.52;
      const tipO = toW([fx, fy, fz - len]);
      const tipI = toW([fx, fy, fz - len * 0.58]);
      pushPoly([toW([fx - rO, fy, fz]), toW([fx + rO, fy, fz]), tipO], outerCol, null);
      pushPoly([toW([fx, fy - rO, fz]), toW([fx, fy + rO, fz]), tipO], outerCol, null);
      pushPoly([toW([fx - rI, fy, fz]), toW([fx + rI, fy, fz]), tipI], innerCol, null);
      pushPoly([toW([fx, fy - rI, fz]), toW([fx, fy + rI, fz]), tipI], innerCol, null);
    }
  }

  // 1-C) 터보프롭 기체(AC-130 등) 전방 회전 4엽 프로펠러 및 블러 디스크 렌더링
  if (M.props && M.props.length) {
    const pR = M.propR || 1.50;
    const nowT = (typeof performance !== 'undefined' ? performance.now() * 0.001 : Date.now() * 0.001);
    const thrVal = clamp(a.thr != null ? a.thr : 0.6, 0.12, 1.0);
    for (let pi = 0; pi < M.props.length; pi++) {
      const [px, py, pz] = M.props[pi];
      const eProp = (sys && M.props.length >= 3) ? sys['eng' + (pi + 1)] : null;
      const cutProp = !!(a.engFuelCut && M.props.length >= 3 && a.engFuelCut[String(pi + 1)]);
      const engDead = eProp
        ? (eProp.dead || cutProp)
        : !!(sys && ((px < 0 && sys.engL && sys.engL.dead) || (px > 0 && sys.engR && sys.engR.dead)));
      const spinPhase = engDead ? (pi * 0.65) : (nowT * (16 + 22 * thrVal) + pi * 1.17);
      // 회전 블러 디스크 (엔진 작동 중)
      if (!engDead) {
        const discPts = [];
        for (let s = 0; s < 10; s++) {
          const th = (s / 10) * Math.PI * 2;
          discPts.push(toW([px + Math.cos(th) * pR, py + Math.sin(th) * pR, pz]));
        }
        pushPoly(discPts, 'rgba(180, 195, 210, 0.16)', 'rgba(225, 210, 110, 0.28)');
      }
      // 4엽 회전 프로펠러 블레이드
      const bw = pR * 0.13;
      for (let b = 0; b < 4; b++) {
        const ba = spinPhase + b * (Math.PI * 0.5);
        const ca = Math.cos(ba), sa = Math.sin(ba);
        const nx = -sa * bw, ny = ca * bw;
        pushPoly([
          toW([px + nx * 0.6, py + ny * 0.6, pz + 0.04]),
          toW([px - nx * 0.6, py - ny * 0.6, pz + 0.04]),
          toW([px + ca * pR - nx * 0.45, py + sa * pR - ny * 0.45, pz + 0.04]),
          toW([px + ca * pR + nx * 0.45, py + sa * pR + ny * 0.45, pz + 0.04]),
        ], engDead ? 'rgba(32, 36, 40, 0.92)' : 'rgba(28, 32, 38, 0.72)', null);
      }
      // 중앙 스피너 허브
      const hr = pR * 0.18;
      pushPoly([
        toW([px - hr, py, pz + 0.18]),
        toW([px, py + hr, pz + 0.18]),
        toW([px + hr, py, pz + 0.18]),
        toW([px, py - hr, pz + 0.18]),
      ], 'rgba(72, 78, 86, 0.95)', null);
    }
  }

  // 1-D) 헬리콥터 회전 메인 로터(단일/동축반전) 및 테일 로터 렌더링
  if (M.mainRotors && M.mainRotors.length) {
    const nowT = (typeof performance !== 'undefined' ? performance.now() * 0.001 : Date.now() * 0.001);
    const rpmFrac = clamp(a.heliRotorRpm != null ? a.heliRotorRpm : (0.72 + 0.28 * (a.thr != null ? a.thr : 0.5)), 0.15, 1.15);
    for (let ri = 0; ri < M.mainRotors.length; ri++) {
      const mr = M.mainRotors[ri];
      const [rx, ry, rz] = mr.pos || [0, 1.5, 0.2];
      const rad = mr.radius || 6.5;
      const blades = mr.blades || 4;
      const dir = mr.dir || 1;
      const phase = nowT * (18.5 * rpmFrac) * dir + ri * 0.9;
      // 수평 회전 블러 디스크 (XZ 평면)
      if (rpmFrac > 0.35) {
        const discPts = [];
        for (let s = 0; s < 14; s++) {
          const th = (s / 14) * Math.PI * 2;
          discPts.push(toW([rx + Math.cos(th) * rad, ry, rz + Math.sin(th) * rad]));
        }
        pushPoly(discPts, 'rgba(155, 175, 185, 0.14)', 'rgba(215, 225, 145, 0.24)');
      }
      // 개별 메인 로터 블레이드
      const bw = Math.max(0.18, rad * 0.042);
      for (let b = 0; b < blades; b++) {
        const ba = phase + (b / blades) * Math.PI * 2;
        const ca = Math.cos(ba), sa = Math.sin(ba);
        const nx = -sa * bw, nz = ca * bw;
        pushPoly([
          toW([rx + nx * 0.5, ry + 0.03, rz + nz * 0.5]),
          toW([rx - nx * 0.5, ry + 0.03, rz - nz * 0.5]),
          toW([rx + ca * rad - nx * 0.45, ry + 0.06, rz + sa * rad - nz * 0.45]),
          toW([rx + ca * rad + nx * 0.45, ry + 0.06, rz + sa * rad + nz * 0.45]),
        ], 'rgba(28, 34, 38, 0.78)', null);
      }
      // 중앙 로터 허브 캡
      const hr = 0.36;
      pushPoly([
        toW([rx - hr, ry + 0.10, rz]),
        toW([rx, ry + 0.10, rz + hr]),
        toW([rx + hr, ry + 0.10, rz]),
        toW([rx, ry + 0.10, rz - hr]),
      ], 'rgba(62, 68, 74, 0.95)', null);
    }
  }
  if (M.tailRotors && M.tailRotors.length) {
    const nowT = (typeof performance !== 'undefined' ? performance.now() * 0.001 : Date.now() * 0.001);
    const rpmFrac = clamp(a.heliRotorRpm != null ? a.heliRotorRpm : 0.9, 0.15, 1.15);
    for (let ti = 0; ti < M.tailRotors.length; ti++) {
      const tr = M.tailRotors[ti];
      const [tx, ty, tz] = tr.pos || [-0.35, 1.4, -7.2];
      const rad = tr.radius || 1.35;
      const blades = tr.blades || 4;
      const phase = nowT * (32.0 * rpmFrac) * (tr.dir || 1) + ti * 1.1;
      const tilt = (tr.tiltDeg || 0) * D2R;
      const ct = Math.cos(tilt), st = Math.sin(tilt);
      if (rpmFrac > 0.35) {
        const discPts = [];
        for (let s = 0; s < 10; s++) {
          const th = (s / 10) * Math.PI * 2;
          const cy = Math.cos(th) * rad, cz = Math.sin(th) * rad;
          discPts.push(toW([tx + cy * st, ty + cy * ct, tz + cz]));
        }
        pushPoly(discPts, 'rgba(170, 185, 195, 0.18)', 'rgba(235, 210, 120, 0.30)');
      }
      const bw = Math.max(0.08, rad * 0.08);
      for (let b = 0; b < blades; b++) {
        const ba = phase + (b / blades) * Math.PI * 2;
        const ca = Math.cos(ba), sa = Math.sin(ba);
        const ny = -sa * bw, nz = ca * bw;
        const py1 = ca * rad - ny * 0.5, pz1 = sa * rad - nz * 0.5;
        const py2 = ca * rad + ny * 0.5, pz2 = sa * rad + nz * 0.5;
        pushPoly([
          toW([tx + ny * 0.5 * st, ty + ny * 0.5 * ct, tz + nz * 0.5]),
          toW([tx - ny * 0.5 * st, ty - ny * 0.5 * ct, tz - nz * 0.5]),
          toW([tx + py1 * st, ty + py1 * ct, tz + pz1]),
          toW([tx + py2 * st, ty + py2 * ct, tz + pz2]),
        ], 'rgba(30, 36, 42, 0.80)', null);
      }
    }
  }

  // 1-E) 헬리콥터 시선연동 터렛(AH-64E/Z-10ME) 및 반고정 마운트(Ka-52) 가동 포신 3D 렌더링
  if (a && a.ac && a.ac.isHeli && typeof getHeliGunMount === 'function') {
    const hMount = getHeliGunMount(a.ac);
    if (hMount && hMount.mode !== 'FIXED' && hMount.pivot && hMount.barrelLen) {
      const gDir = (a.heliGunDir && V.len(a.heliGunDir) > 0.1) ? a.heliGunDir : a.f;
      const p0 = toW(hMount.pivot);
      const p1 = V.madd(p0, gDir, hMount.barrelLen);
      const sideV = V.norm(V.cross(gDir, a.u || [0, 1, 0]));
      const sw = sideV && V.len(sideV) > 0.1 ? sideV : (a.r || [1, 0, 0]);
      const bw = 0.08;
      pushPoly([
        V.madd(p0, sw, -bw),
        V.madd(p0, sw, bw),
        V.madd(p1, sw, bw * 0.65),
        V.madd(p1, sw, -bw * 0.65),
      ], 'rgba(34, 40, 44, 0.98)', 'rgba(120, 132, 138, 0.55)', 'opaque');
    }
  }

  // 2) 기체 정적 다면체 + 실시간 가동 파츠 다면체 통합 수집 및 7종 재질 음영 처리
  const staticParts = M.parts || [];
  const partGroups = (dynRig && dynRig.parts && dynRig.parts.length) ? [staticParts, dynRig.parts] : [staticParts];
  for (let gi = 0; gi < partGroups.length; gi++) {
    const parts = partGroups[gi];
    const isDynGroup = gi > 0;
    for (let pi = 0; pi < parts.length; pi++) {
      const item = parts[pi];
      const pts = item[0];
      const k = item[1] != null ? item[1] : 0.9;
      const mat = item[2] || 'body';

      let charred = false;
      if (sys && !isDynGroup) {
        let mx = 0, mz = 0;
        for (let j = 0; j < pts.length; j++) { mx += pts[j][0]; mz += pts[j][2]; }
        mx /= pts.length; mz /= pts.length;
        if (sys.wingL.dead && mx < -1.8 && mz > -7.5 && mz < 4.5) continue;
        if (sys.wingR.dead && mx >  1.8 && mz > -7.5 && mz < 4.5) continue;
        if ((sys.radome.dead && mz > 4.2) ||
            (sys.engL.dead && mz < -5.2 && mx <= 0.2) ||
            (sys.engR.dead && mz < -5.2 && mx >= -0.2)) {
          charred = true;
        }
      }

      const w = pts.map(toW);
      const e1 = V.sub(w[1], w[0]);
      const e2 = V.sub(w[2], w[0]);
      const cr = V.cross(e1, e2);
      const clen = Math.hypot(cr[0], cr[1], cr[2]);
      const n = clen > 1e-6 ? [cr[0] / clen, cr[1] / clen, cr[2] / clen] : [0, 1, 0];

      let cx = 0, cy = 0, cz = 0;
      for (let j = 0; j < w.length; j++) { cx += w[j][0]; cy += w[j][1]; cz += w[j][2]; }
      cx /= w.length; cy /= w.length; cz /= w.length;
      const vx = CAM.pos[0] - cx, vy = CAM.pos[1] - cy, vz = CAM.pos[2] - cz;
      const vlen = Math.hypot(vx, vy, vz) || 1;
      const vDir = [vx / vlen, vy / vlen, vz / vlen];

      let nx = n[0], ny = n[1], nz = n[2];
      if (nx * vDir[0] + ny * vDir[1] + nz * vDir[2] < 0) { nx = -nx; ny = -ny; nz = -nz; }

      const ndotl = Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
      const hemi = 0.5 + 0.5 * ny;
      const hx = LIGHT[0] + vDir[0], hy = LIGHT[1] + vDir[1], hz = LIGHT[2] + vDir[2];
      const hlen = Math.hypot(hx, hy, hz) || 1;
      const ndoth = Math.max(0, (nx * hx + ny * hy + nz * hz) / hlen);

      let partCol = baseBody;
      let sh = (0.36 + 0.22 * hemi + 0.48 * ndotl) * k;
      let stroke = `rgba(18,22,28,${strokeAlpha})`;
      let strokeRgba = [18 / 255, 22 / 255, 28 / 255, strokeAlpha];
      let layer = 'opaque';

      if (charred) {
        partCol = [20, 22, 25];
        sh = 0.55 + 0.35 * ndotl;
      } else if (mat === 'bodyDark') {
        partCol = bodyDarkCol;
        sh = (0.34 + 0.22 * hemi + 0.46 * ndotl) * k;
      } else if (mat === 'canopy') {
        const spec = Math.pow(ndoth, 12) * 0.72;
        const rim = Math.pow(1 - Math.max(0, nx * vDir[0] + ny * vDir[1] + nz * vDir[2]), 2.5) * 0.28;
        partCol = _acMixCol(canopyCol, [235, 248, 255], Math.min(0.85, spec + rim));
        sh = 0.62 + 0.45 * ndotl + spec * 0.45;
        const ca = Math.min(0.75, strokeAlpha + 0.24);
        stroke = `rgba(10,16,24,${ca})`;
        strokeRgba = [10 / 255, 16 / 255, 24 / 255, ca];
      } else if (mat === 'radome') {
        partCol = radomeCol;
        sh = (0.38 + 0.20 * hemi + 0.42 * ndotl) * k;
        const ra = strokeAlpha * 0.85;
        stroke = `rgba(14,16,20,${ra})`;
        strokeRgba = [14 / 255, 16 / 255, 20 / 255, ra];
      } else if (mat === 'intake') {
        partCol = intakeCol;
        sh = 0.32 + 0.22 * ndotl;
        const ia = strokeAlpha * 0.9;
        stroke = `rgba(8,10,14,${ia})`;
        strokeRgba = [8 / 255, 10 / 255, 14 / 255, ia];
      } else if (mat === 'nozzle') {
        const spec = Math.pow(ndoth, 8) * 0.42;
        partCol = a.ab ? _acMixCol(nozzleCol, [180, 95, 50], 0.26) : nozzleCol;
        sh = 0.42 + 0.44 * ndotl + spec;
        stroke = `rgba(12,14,18,${strokeAlpha})`;
        strokeRgba = [12 / 255, 14 / 255, 18 / 255, strokeAlpha];
      } else if (mat === 'accent') {
        const spec = Math.pow(ndoth, 10) * 0.18;
        partCol = accentCol;
        sh = (0.42 + 0.22 * hemi + 0.46 * ndotl + spec) * k;
        layer = 'accent';
      } else {
        const spec = Math.pow(ndoth, 10) * 0.14;
        sh = (0.36 + 0.22 * hemi + 0.48 * ndotl + spec) * k;
      }

      const fFog = fog || 0;
      const r01 = Math.max(0, Math.min(255, Math.round((partCol[0] * sh) * (1 - fFog) + SKY[0] * fFog))) / 255;
      const g01 = Math.max(0, Math.min(255, Math.round((partCol[1] * sh) * (1 - fFog) + SKY[1] * fFog))) / 255;
      const b01 = Math.max(0, Math.min(255, Math.round((partCol[2] * sh) * (1 - fFog) + SKY[2] * fFog))) / 255;
      const depth = (cx - CAM.pos[0]) * CAM.f[0] + (cy - CAM.pos[1]) * CAM.f[1] + (cz - CAM.pos[2]) * CAM.f[2];
      queue.push({
        depth,
        w,
        layer,
        rgba: [r01, g01, b01, 1.0],
        strokeRgba,
        fill: rgb(partCol, sh, fog),
        stroke,
      });
    }
  }

  const glRendered = (typeof AircraftGL !== 'undefined' && AircraftGL && typeof AircraftGL.renderQueue === 'function')
    ? AircraftGL.renderQueue(ctx, queue, CAM, VW, VH, FOCAL)
    : false;
  if (!glRendered) {
    // WebGL 불가 환경 안전 폴백 (레이어 우선순위 미세 보정 포함)
    const layerBias = (ly) => (ly === 'accent' ? -0.35 : (ly === 'translucent' ? -0.15 : 0));
    queue.sort((p1, p2) => (p2.depth + layerBias(p2.layer)) - (p1.depth + layerBias(p1.layer)));
    for (let i = 0; i < queue.length; i++) {
      const q = queue[i];
      poly(ctx, q.w, q.fill, q.stroke);
    }
  }
  if (a && a.vaporCone > 0.04) drawMachVaporCone(ctx, a, scale);
}

function cellColor(h00, h10, h01, h11, S) {
  const hm = (h00 + h10 + h01 + h11) / 4, sx = (h10 + h11 - h00 - h01) / (2 * S), sz = (h01 + h11 - h00 - h10) / (2 * S);
  return {
    sh: clamp(0.8 + sx * 1.2 - sz * 0.5, 0.45, 1.2),
    col: hm < 40 ? [88, 128, 80] : hm < 900 ? [96, 118, 74] : hm < 1700 ? [124, 108, 84] : hm < 2300 ? [130, 126, 120] : [235, 238, 242],
  };
}

function coarseCellColor(x0, z0, S) {
  return cellColor(terrainH(x0, z0), terrainH(x0 + S, z0), terrainH(x0, z0 + S), terrainH(x0 + S, z0 + S), S);
}

function drawGroundPad(ctx, g) {
  const R = 70, C = 10, S = 1500, d = V.dist(CAM.pos, g.pos);
  if (d > 20000) return;
  const cs = coarseCellColor(Math.floor(g.pos[0] / S) * S, Math.floor(g.pos[2] / S) * S, S), fog = clamp(Math.hypot(g.pos[0] - CAM.pos[0], g.pos[2] - CAM.pos[2]) / (24 * S), 0, 1) * 0.85;
  const n = Math.round((2 * R) / C), x0 = g.pos[0] - R, z0 = g.pos[2] - R;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const xa = x0 + i * C, za = z0 + j * C, xb = xa + C, zb = za + C;
    poly(ctx, [[xa, terrainH(xa, za), za], [xb, terrainH(xb, za), za], [xb, terrainH(xb, zb), zb], [xa, terrainH(xa, zb), zb]], rgb(cs.col, cs.sh * (0.92 + 0.08 * (((i + j) & 1) ? 1 : 0)), fog));
  }
}

function calcRadarGroundGlow(W, mx, hm, mz) {
  if (!W || W.mission !== 5.5 || W.b61Detonated) return 0;
  const failCnt = (W.player && W.player.pal) ? W.player.pal.failCount : 0;
  let glow = 0;
  for (const g of W.ground) {
    if (!g.alive || g.kind !== 'sam') continue;
    const dx = mx - g.pos[0], dz = mz - g.pos[2], d = Math.hypot(dx, dz);
    const maxR = g.curDetectR || g.baseDetectR || 5200;
    if (d > maxR) continue;
    if (typeof isPointInRadarCone === 'function' && isPointInRadarCone(g, [mx, hm + 18, mz], failCnt)) {
      const k = 1 - (d / maxR) * 0.65;
      if (k > glow) glow = k;
    }
  }
  return glow;
}

function collectRadarConePolys(ctx, W, drawList) {
  const P = W.player;
  const failCnt = (P && P.pal) ? P.pal.failCount : 0;
  const failMul = 1 + failCnt * 0.15;
  const SEGS = 28, topH = MISSION45.coneMaxH || 3800;

  for (const g of W.ground) {
    if (!g.alive || g.kind !== 'sam') continue;
    const distCam = Math.hypot(g.pos[0] - CAM.pos[0], g.pos[2] - CAM.pos[2]);
    if (distCam > (MISSION45.proxScanRange || 26000)) continue;

    const ant = [g.pos[0], g.pos[1] + 6, g.pos[2]];
    const maxR = (g.baseDetectR || MISSION45.baseDetectRange) * failMul;
    const deg = Math.min(72, (g.coneDeg || MISSION45.coneDeg || 52) * failMul);
    const tanAng = Math.tan(deg * D2R);

    // 28방향 방위각으로 레이더 빔을 쏘아 산벽(지형)에 막히면 그 산 능선 위치에서 원뿔 옆면이 잘리도록 클리핑
    const rimPts = [];
    for (let i = 0; i < SEGS; i++) {
      const a = (i / SEGS) * Math.PI * 2;
      const ca = Math.cos(a), sa = Math.sin(a);
      let reachR = Math.min(maxR, 550 + topH * tanAng);
      let reachY = ant[1] + topH;

      for (let step = 1; step <= 8; step++) {
        const rTest = (reachR * step) / 8;
        const beamY = ant[1] + Math.max(0, (rTest - 550) / tanAng);
        const tx = ant[0] + ca * rTest, tz = ant[2] + sa * rTest;
        const th = terrainH(tx, tz);
        if (th > beamY + 15) {
          reachR = rTest;
          reachY = th + 10;
          break;
        }
      }
      rimPts.push([ant[0] + ca * reachR, reachY, ant[2] + sa * reachR]);
    }

    // 원뿔 옆면 삼각형들을 상/하 2단으로 나누어 깊이 정렬 정밀도를 높임 (내 시선상 산 능선 뒤에 있는 아랫부분은 산에 가려지고 솟아오른 윗부분만 보이도록!)
    for (let i = 0; i < SEGS; i++) {
      const p1 = rimPts[i], p2 = rimPts[(i + 1) % SEGS];
      const m1 = [(ant[0] + p1[0]) * 0.5, (ant[1] + p1[1]) * 0.5, (ant[2] + p1[2]) * 0.5];
      const m2 = [(ant[0] + p2[0]) * 0.5, (ant[1] + p2[1]) * 0.5, (ant[2] + p2[2]) * 0.5];

      // 하단부 (안테나 꼭짓점 ~ 중간 높이): 더 밝고 진한 녹색 코어 빔
      const dLow = Math.hypot((ant[0] + m1[0] + m2[0]) / 3 - CAM.pos[0], (ant[2] + m1[2] + m2[2]) / 3 - CAM.pos[2]);
      drawList.push({
        dd: dLow,
        draw: () => {
          poly(ctx, [ant, m1, m2], 'rgba(55, 255, 105, 0.22)', 'rgba(95, 255, 135, 0.10)');
        }
      });

      // 상단부 (중간 높이 ~ 상단 림): 위로 퍼져나가는 은은한 녹색 역원뿔 기둥
      const dHigh = Math.hypot((m1[0] + m2[0] + p1[0] + p2[0]) * 0.25 - CAM.pos[0], (m1[2] + m2[2] + p1[2] + p2[2]) * 0.25 - CAM.pos[2]);
      drawList.push({
        dd: dHigh,
        draw: () => {
          poly(ctx, [m1, p1, p2, m2], 'rgba(40, 255, 90, 0.14)', 'rgba(80, 255, 120, 0.06)');
        }
      });
    }
  }
}

function drawTerrain(ctx, W, opts) {
  const cx = CAM.pos[0], cz = CAM.pos[2], B = 250000;
  const isSea = W && (W.mission === 4 || W.mission === 7 || W.mission === 8 || W.mission === 10 || (W.mission === 5.5 && CAM.pos[2] < 4000));
  const lm = (W && W.env && W.env._lightMul != null) ? W.env._lightMul : 1.0;
  const scCol = (r, g, b) => `rgb(${Math.round(r * lm)},${Math.round(g * lm)},${Math.round(b * lm)})`;
  poly(ctx, [[cx - B, -50, cz - B], [cx + B, -50, cz - B], [cx + B, -50, cz + B], [cx - B, -50, cz + B]], isSea ? scCol(28, 68, 112) : scCol(96, 130, 88));
  // 3단계 LOD(초근거리/근거리/원거리). 바깥 단계의 "건너뛰기(skip)" 반경을 안쪽 단계의 "그리기(draw)" 반경보다
  // 한 셀만큼 작게 잡아 두 단계가 항상 살짝 겹치게 한다 - 예전엔 바깥 단계가 사각형 범위로 건너뛰고 안쪽은 원형
  // 범위로만 그려 모서리 쪽에 "건너뛰었지만 안 그려진" 틈(구멍)이 생겼다. 겹치는 쪽은 안전(약간의 중복 드로우),
  // 틈이 생기는 쪽은 사이가 비어 보이므로 항상 겹치는 방향으로 여유를 둔다.
  const cells = [];
  function addTier(S, R, skipR) {
    const n = Math.ceil(R / S), ix = Math.floor(CAM.pos[0] / S), iz = Math.floor(CAM.pos[2] / S);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const x0 = (ix + i) * S, z0 = (iz + j) * S, mx = x0 + S / 2, mz = z0 + S / 2;
      const dx = mx - CAM.pos[0], dz = mz - CAM.pos[2], dd = Math.hypot(dx, dz);
      if (dd > R) continue;                         // 이 단계의 그리기 반경 밖
      if (skipR != null && dd < skipR) continue;     // 더 촘촘한 안쪽 단계가 이미 덮는 영역(여유 포함)
      // 카메라 바로 아래/인접 셀(2.8*S 이내)은 뱅크·피치·고도에 관계없이 절대 컬링하지 않음 (지형 소실 추락 원천 방지)
      if (dd >= S * 2.8) {
        const mh = terrainH(mx, mz);
        const cc = toCam([mx, mh, mz]);
        if (cc[2] < -S * 2.2 || (cc[2] < dd * 0.15 && Math.abs(cc[0]) > Math.max(0, cc[2]) * 3.5 + S * 4.5)) continue;
      }
      cells.push([x0, z0, dd, S]);
    }
  }
  if (isSea) {
    if (W.mission === 5.5 && typeof MISSION45 !== 'undefined' && MISSION45.carrierPos) {
      // 미션 5.5 남쪽 해상(CAM.pos[2] < 4000) 진입 시에도 항모 갑판·선체·어레스팅 와이어가 절대 사라지지 않도록 렌더링
      if (typeof drawCarrierArrestingWires3D === 'function') drawCarrierArrestingWires3D(ctx, W, MISSION45.carrierPos);
      return;
    }
    if (W.mission === 4 || W.mission === 8) {
      const ab = MISSION7.airbasePos, hw = MISSION7.airbaseHalfX, hz = MISSION7.airbaseHalfZ;
      poly(ctx, [[ab[0] - hw - 260, 1.5, ab[2] - hz - 350], [ab[0] + hw + 260, 1.5, ab[2] - hz - 350], [ab[0] + hw + 260, 1.5, ab[2] + hz + 350], [ab[0] - hw - 260, 1.5, ab[2] + hz + 350]], 'rgb(88,118,82)');
      poly(ctx, [[ab[0] - 38, 4.1, ab[2] - hz], [ab[0] + 38, 4.1, ab[2] - hz], [ab[0] + 38, 4.1, ab[2] + hz], [ab[0] - 38, 4.1, ab[2] + hz]], 'rgb(58,60,66)');
      for (let z = ab[2] - hz + 120; z < ab[2] + hz - 120; z += 140) {
        poly(ctx, [[ab[0] - 1.4, 4.3, z], [ab[0] + 1.4, 4.3, z], [ab[0] + 1.4, 4.3, z + 55], [ab[0] - 1.4, 4.3, z + 55]], 'rgb(230,230,215)');
      }
      if (W.carrier && W.carrier.alive) {
        const cp = W.carrier.pos;
        if (typeof drawCarrierArrestingWires3D === 'function') drawCarrierArrestingWires3D(ctx, W, cp);
      }
      return;
    }
    const rz = W.mission === 7 ? MISSION6.resupplyLineZ : W.mission === 10 ? MISSION9.resupplyLineZ : MISSION3_FLEET.resupplyLineZ;
    const hx = W.mission === 7 ? MISSION6.resupplyHalfX : W.mission === 10 ? MISSION9.resupplyHalfX : MISSION3_FLEET.resupplyHalfX;
    poly(ctx, [[-hx, 2, rz - 120], [hx, 2, rz - 120], [hx, 2, rz + 120], [-hx, 2, rz + 120]], 'rgba(80,220,255,0.45)');
    return;
  }
  const gfx = (typeof window !== 'undefined' && typeof window.getGfxPreset === 'function') ? window.getGfxPreset() : null;
  const isPip = !!(opts && opts.isPip && (!gfx || gfx.pipLightTerrain !== false));
  const NEAR_ON = !isPip && (gfx ? gfx.nearTerrain !== false : true);
  const NEAR_S = gfx ? (gfx.nearStep || 65) : 65;
  const NEAR_R = gfx ? (gfx.nearRange || 1700) : 1700;
  const FINE_S = isPip ? 400 : (gfx ? (gfx.fineStep || 250) : 250);
  const FINE_R = isPip ? 4400 : (gfx ? (gfx.fineRange || 6000) : 6000);
  const COARSE_S = isPip ? 1800 : (gfx ? (gfx.coarseStep || 1500) : 1500);
  const COARSE_R = isPip ? 24000 : (gfx ? (gfx.coarseRange || 36000) : 36000);
  const nearUsed = NEAR_ON && (CAM.pos[1] - terrainH(CAM.pos[0], CAM.pos[2]) < 2600);
  if (nearUsed) addTier(NEAR_S, NEAR_R, null);
  addTier(FINE_S, FINE_R, nearUsed ? (NEAR_R - FINE_S) : null);
  addTier(COARSE_S, COARSE_R, FINE_R - COARSE_S);

  const hCache = new Map();
  const cachedH = (x, z) => {
    const key = x * 1048576 + z;
    let v = hCache.get(key);
    if (v === undefined) { v = terrainH(x, z); hCache.set(key, v); }
    return v;
  };
  const drawList = cells.map(([x0, z0, dd, cw]) => ({
    dd,
    draw: () => {
      const h00 = cachedH(x0, z0), h10 = cachedH(x0 + cw, z0), h01 = cachedH(x0, z0 + cw), h11 = cachedH(x0 + cw, z0 + cw);
      const cs = cellColor(h00, h10, h01, h11, cw);
      let baseCol = [Math.round(cs.col[0] * lm), Math.round(cs.col[1] * lm), Math.round(cs.col[2] * lm)];
      // 미션 4.5: 레이더 역원뿔에 비춰지고 산벽에 가려지지 않은 지형 타일은 사진처럼 형광 녹색으로 하이라이트!
      if (W && W.mission === 5.5 && !W.b61Detonated && cw <= 250) {
        const glow = calcRadarGroundGlow(W, x0 + cw * 0.5, (h00 + h11) * 0.5, z0 + cw * 0.5);
        if (glow > 0) {
          baseCol = [
            Math.round(baseCol[0] * (1 - glow * 0.72) + 30 * glow),
            Math.round(Math.min(255, baseCol[1] + 140 * glow)),
            Math.round(baseCol[2] * (1 - glow * 0.65) + 50 * glow),
          ];
        }
      }
      poly(ctx, [[x0, h00, z0], [x0 + cw, h10, z0], [x0 + cw, h11, z0 + cw], [x0, h01, z0 + cw]], rgb(baseCol, cs.sh, clamp(dd / COARSE_R, 0, 1) * 0.85));
    }
  }));

  // 미션 4.5: 지상의 레이더 진지에서 하늘로 뻗어 오르는 녹색 역원뿔(Inverted Cone) 조각들을 지형 타일과 함께 카메라 거리순(Painter's Algorithm)으로 정렬!
  // -> 내 시선 앞의 산 능선에 가려진 부분은 산 타일이 덮어써서 자연스럽게 안 보이게 처리됨
  if (W && W.mission === 5.5 && !W.b61Detonated) {
    collectRadarConePolys(ctx, W, drawList);
  }
  drawList.sort((a, b) => b.dd - a.dd);
  for (const item of drawList) item.draw();
  if (W && W.mission === 5.5) {
    // 미션 5.5: 남쪽 해상 PTOS 엔터프라이즈 비행갑판 표시 + 적 전방 공군기지(x=-11000, z=42000) 활주로 표시
    const cp = MISSION45.carrierPos;
    if (typeof drawCarrierArrestingWires3D === 'function') drawCarrierArrestingWires3D(ctx, W, cp);
    const af = MISSION45.airfieldPos, afY = terrainH(af[0], af[2]) + 0.5;
    poly(ctx, [[af[0] - 35, afY, af[2] - 1200], [af[0] + 35, afY, af[2] - 1200], [af[0] + 35, afY, af[2] + 1200], [af[0] - 35, afY, af[2] + 1200]], 'rgb(60,55,55)');
  } else if (W && W.mission === 5.6 && typeof MISSION56 !== 'undefined') {
    // 미션 5.6: 청주급 군민 겸용 국제공항 (동측 군용 활주로 + 서측 민간 국제선 활주로 + 연결 유도로 + 폭격 분화구)
    const az = MISSION56.airportPos[2], ay = 0.35;
    poly(ctx, [[-1050, ay - 0.1, az - 1750], [1050, ay - 0.1, az - 1750], [1050, ay - 0.1, az + 1750], [-1050, ay - 0.1, az + 1750]], 'rgb(44,48,52)');
    // 서측 민간 국제선 주 활주로 (x = -340, 폭 76m, 길이 3200m)
    poly(ctx, [[-378, ay, az - 1600], [-302, ay, az - 1600], [-302, ay, az + 1600], [-378, ay, az + 1600]], 'rgb(64,66,72)');
    for (let z = az - 1500; z < az + 1500; z += 140) {
      poly(ctx, [[-341.5, ay + 0.15, z], [-338.5, ay + 0.15, z], [-338.5, ay + 0.15, z + 55], [-341.5, ay + 0.15, z + 55]], 'rgb(236,240,244)');
    }
    // 서측 민간 여객 계류장(Apron)
    poly(ctx, [[-860, ay, az - 520], [-420, ay, az - 520], [-420, ay, az + 520], [-860, ay, az + 520]], 'rgb(74,78,86)');
    // 동측 군용 전투비행단 활주로 (x = +340, 폭 70m, 길이 3200m)
    poly(ctx, [[305, ay, az - 1600], [375, ay, az - 1600], [375, ay, az + 1600], [305, ay, az + 1600]], 'rgb(56,60,62)');
    for (let z = az - 1500; z < az + 1500; z += 140) {
      poly(ctx, [[338.5, ay + 0.15, z], [341.5, ay + 0.15, z], [341.5, ay + 0.15, z + 55], [338.5, ay + 0.15, z + 55]], 'rgb(232,212,118)');
    }
    // 동서 활주로 연결 유도로 3개소
    for (const tz of [az - 900, az, az + 900]) {
      poly(ctx, [[-340, ay + 0.05, tz - 18], [340, ay + 0.05, tz - 18], [340, ay + 0.05, tz + 18], [-340, ay + 0.05, tz + 18]], 'rgb(58,62,66)');
    }
    // Mk 84 폭격 탄착 지점 잿빛 분화구 & 화염 잔광
    const craters = (W.m56 && W.m56.craters) || [];
    for (const cr of craters) {
      const r = cr.r || 65;
      poly(ctx, [[cr.x - r, ay + 0.3, cr.z - r * 0.7], [cr.x + r, ay + 0.3, cr.z - r * 0.7], [cr.x + r, ay + 0.3, cr.z + r * 0.7], [cr.x - r, ay + 0.3, cr.z + r * 0.7]], 'rgba(20, 18, 17, 0.88)');
      const age = W.t - (cr.t || 0);
      if (age < 45) {
        const er = r * 0.42;
        poly(ctx, [[cr.x - er, ay + 0.45, cr.z - er], [cr.x + er, ay + 0.45, cr.z - er], [cr.x + er, ay + 0.45, cr.z + er], [cr.x - er, ay + 0.45, cr.z + er]], 'rgba(255, 118, 36, 0.72)');
      }
    }
  } else if (!MISSION4_ACTIVE) { // 공항 활주로/표지(원점 기준) - 미션5(협곡)는 공항 생략
    poly(ctx, [[-35, 0.3, -1500], [35, 0.3, -1500], [35, 0.3, 1500], [-35, 0.3, 1500]], 'rgb(60,60,64)');
    for (let z = -1400; z < 1400; z += 120) poly(ctx, [[-1.2, 0.4, z], [1.2, 0.4, z], [1.2, 0.4, z + 45], [-1.2, 0.4, z + 45]], 'rgb(220,220,210)');
    poly(ctx, [[-35, 0.4, 1480], [35, 0.4, 1480], [35, 0.4, 1500], [-35, 0.4, 1500]], 'rgb(230,230,230)');
    poly(ctx, [[-35, 0.4, -1500], [35, 0.4, -1500], [35, 0.4, -1480], [-35, 0.4, -1480]], 'rgb(230,230,230)');
    for (const [bx, bz, bw, bh] of [[160, -200, 60, 14], [160, 80, 40, 10], [220, -420, 50, 18], [-180, 300, 70, 12]]) drawBox(ctx, bx, bz, bw, bh);
  }
}

function drawBox(ctx, x, z, w, h) {
  const a = w / 2, d = w / 3;
  poly(ctx, [[x - a, 0, z - d], [x + a, 0, z - d], [x + a, h, z - d], [x - a, h, z - d]], 'rgb(120,120,125)');
  poly(ctx, [[x - a, 0, z + d], [x + a, 0, z + d], [x + a, h, z + d], [x - a, h, z + d]], 'rgb(105,105,110)');
  poly(ctx, [[x - a, 0, z - d], [x - a, 0, z + d], [x - a, h, z + d], [x - a, h, z - d]], 'rgb(100,100,106)');
  poly(ctx, [[x + a, 0, z - d], [x + a, 0, z + d], [x + a, h, z + d], [x + a, h, z - d]], 'rgb(130,130,136)');
  poly(ctx, [[x - a, h, z - d], [x + a, h, z - d], [x + a, h, z + d], [x - a, h, z + d]], 'rgb(150,150,156)');
}

const _losFrameCache = new Map();

function inCamFrustum(pos, padPx) {
  const c = toCam(pos);
  if (c[2] <= 1) return false;
  const f = Math.max(1, FOCAL);
  const pad = padPx != null ? padPx : 90;
  const limX = (VW * 0.5 + pad) * (c[2] / f);
  const limY = (VH * 0.5 + pad) * (c[2] / f);
  return Math.abs(c[0]) <= limX && Math.abs(c[1]) <= limY;
}

function isTargetVisibleFromPos(eyePos, targetPos, extraY) {
  const ey = extraY != null ? extraY : 12;
  const tpY = targetPos[1] + ey;
  const dx = targetPos[0] - eyePos[0], dy = tpY - eyePos[1], dz = targetPos[2] - eyePos[2];
  const dist = Math.hypot(dx, dy, dz);
  if (dist < 60) return true;
  const qk = `${Math.round(eyePos[0] * 0.1)},${Math.round(eyePos[1] * 0.1)},${Math.round(eyePos[2] * 0.1)}|${Math.round(targetPos[0] * 0.1)},${Math.round(tpY * 0.1)},${Math.round(targetPos[2] * 0.1)}`;
  const cached = _losFrameCache.get(qk);
  if (cached !== undefined) return cached;
  const stepDist = dist > 16000 ? 680 : 400;
  const steps = Math.min(54, Math.max(6, Math.ceil(dist / stepDist)));
  let vis = true;
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = eyePos[0] + dx * t, y = eyePos[1] + dy * t, z = eyePos[2] + dz * t;
    if (y < terrainH(x, z) + 2) { vis = false; break; }
  }
  _losFrameCache.set(qk, vis);
  return vis;
}

// 광학 위장 기체 렌더링: 로컬 플레이어(추적 시점)와 육안 구간(6~8km 이내)의 원격 기체는 반투명·일렁임, 육안 밖이면 그리지 않는다
//  아군(위장 중인 원격 아군)은 위치 공유를 위해 같은 반투명으로만 그린다
function withCamoAlpha(ctx, W, e, fn) {
  if (!e || !e.cloaked || typeof camoRenderAlpha !== 'function') { fn(); return; }
  const isFriendly = !!(W && e !== W.player && (e.side === 0 || e.isFriendly || e.friendly));
  const a = isFriendly ? 0.34 : camoRenderAlpha(W, e, W && W.player ? W.player.pos : null);
  if (a <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = ctx.globalAlpha * clamp(a, 0, 1);
  try { fn(); } finally { ctx.restore(); }
}

function drawWorld(ctx, W) {
  const items = [], P = W.player;
  const hideAir = !!(W.cutscene && W.cutscene.hideAir);   // V4 발사 컷신: 실제 플레이어/적기/아군/미사일은 숨김
  const add = (pos, fn) => { const c = toCam(pos); if (c[2] > 1) items.push([c[2], fn]); };
  if (P.alive && P.hasTfr && P.tfrOn && typeof drawTfrRibbon3D === 'function') {
    drawTfrRibbon3D(ctx, W, P);
  }
  if (P.alive && !hideAir) {
    if (P.isSurface && typeof drawSurfaceUnit3D === 'function') {
      if (!P.surfZoom) add(P.pos, () => drawSurfaceUnit3D(ctx, P, V.dist(CAM.pos, P.pos)));
    } else {
      add(P.pos, () => withCamoAlpha(ctx, W, P, () => drawAc(ctx, P, (P.ac && typeof SEL_COL !== 'undefined' && SEL_COL[P.ac.key]) ? SEL_COL[P.ac.key] : [150, 160, 178], null, 0, MODELS[P.ac.key] || (P.ac && P.ac.modelKey && MODELS[P.ac.modelKey]))));
    }
  }
  for (const k of (W.wrecks || [])) if (k.alive && !hideAir) add(k.pos, () => drawAc(ctx, k, [120, 126, 138], null, V.dist(CAM.pos, k.pos), MODELS[k.ac.key] || (k.ac.modelKey && MODELS[k.ac.modelKey])));
  for (const jo of (W.jettisonObjs || [])) if (jo.alive) add(jo.pos, () => {
    const s = proj(jo.pos); if (!s) return;
    ctx.fillStyle = '#89a'; ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.ellipse(s[0], s[1], 6, 2.5, jo.t * 2.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  });
  for (const e of W.escorts) if (!hideAir && e.alive && inCamFrustum(e.pos, 110) && isTargetVisibleFromPos(CAM.pos, e.pos, 4) && (e.isSurface || typeof isAirTargetSpotted !== 'function' || isAirTargetSpotted(W, P, e))) {
    if (e.isSurface && typeof drawSurfaceUnit3D === 'function') {
      add(e.pos, () => {
        const dE = V.dist(CAM.pos, e.pos);
        drawSurfaceUnit3D(ctx, e, dE);
        const spE = proj([e.pos[0], e.pos[1] + (e.isNaval ? 18 : 5), e.pos[2]]);
        if (spE && dE < 14000) txt(ctx, `${e.callsign || e.surfaceClass} ${(dE / 1000).toFixed(1)}km`, spE[0], spE[1] - 10, '#ff6b6b', 'center', 10);
      });
    } else {
      if (e.cloaked) { add(e.pos, () => withCamoAlpha(ctx, W, e, () => drawEnemy(ctx, e, [175, 85, 70], [1, 1, 1], airBaseModel(e).model))); continue; }
      // 모델 선택은 sim/hit_shape.js airBaseModel (히트박스와 같은 규칙)
      add(e.pos, () => drawEnemy(ctx, e, (e.ace && ACES[e.ace]) ? ACES[e.ace].col : e.isSubRafale ? [122, 136, 152] : e.isM6Uav ? (e.uavRole === 'SHIELD' ? [85, 110, 135] : [62, 70, 84]) : [175, 85, 70], [1, 1, 1], airBaseModel(e).model));
    }
  }
  for (const a of W.allies || []) if (inCamFrustum(a.pos, 110) && isTargetVisibleFromPos(CAM.pos, a.pos, 8)) add(a.pos, () => drawAlly(ctx, a));
  // 멀티플레이 공중급유기(Tanker) 3D 렌더링 + 급유 붐/바스켓 가이드 링
  if (W.isMultiplayer && W.mpTanker && W.mpTanker.alive && inCamFrustum(W.mpTanker.pos, 260)) {
    const tk = W.mpTanker;
    add(tk.pos, () => {
      drawEnemy(ctx, tk, [120, 148, 178], [2.6, 2.0, 2.8], MODELS.tu160 || undefined);
      const boomPt = [tk.pos[0] - tk.f[0] * 58, tk.pos[1] - 14, tk.pos[2] - tk.f[2] * 58];
      const spT = proj(tk.pos), spB = proj(boomPt);
      if (spT && spB) {
        ctx.save();
        ctx.strokeStyle = '#54f0a0'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(spT[0], spT[1]); ctx.lineTo(spB[0], spB[1]); ctx.stroke();
        const dP = P && P.alive ? V.dist(P.pos, boomPt) : 9999;
        if (dP < 4200) {
          ctx.strokeStyle = (W.mpRefuelState && W.mpRefuelState.active) ? '#54f0a0' : 'rgba(84,240,160,0.75)';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(spB[0], spB[1], Math.max(8, Math.min(28, 12000 / Math.max(120, dP))), 0, Math.PI * 2); ctx.stroke();
          txt(ctx, `⛽ ${tk.name} (${(dP / 1000).toFixed(1)}km)`, spT[0], spT[1] - 24, '#54f0a0', 'center', 11);
        }
        ctx.restore();
      }
    });
  }
  // 멀티플레이 전장 투입 아군 AWACS 3D 렌더링 (본인 탑승 시 P가 이미 AWACS 모델로 그려지므로 중복 방지)
  const _myAw = W.isMultiplayer && W.mpAwacs && W.mpAwacs[W.mpTeam || 'BLUE'];
  if (_myAw && _myAw.deployed && _myAw.alive && !(W.mpIsAwacs && W.player && W.player.isAwacsPlayer) && inCamFrustum(_myAw.pos, 240)) {
    add(_myAw.pos, () => {
      const awMod = MODELS['awacs_' + (_myAw.awacsType || 'e737')] || MODELS.awacs_e737;
      drawAc(ctx, _myAw, [202, 214, 228], [1, 1, 1], V.dist(CAM.pos, _myAw.pos), awMod);
      const sp = proj(_myAw.pos);
      if (sp) txt(ctx, `📡 아군 AWACS (DL강화 ${Math.ceil(_myAw.t)}s)`, sp[0], sp[1] - 24, '#38f2ff', 'center', 11);
    });
  }
  // 멀티플레이 공방전 중앙 레이더 사이트 전진 보급 활주로 (x=550, z=0, 길이 1600m)
  const _cqRw = W.isMultiplayer && W.mpMatch && W.mpMatch.conquest;
  if (_cqRw && !_cqRw.isNaval && _cqRw.radarSite && _cqRw.radarSite.enabled !== false) {
    const rwY = terrainH(550, 0) + 1.2;
    const rwCenter = [550, rwY, 0];
    if (V.dist(CAM.pos, rwCenter) < 16000) {
      add(rwCenter, () => {
        const segs = 8, halfL = 800, hw = 24;
        for (let i = 0; i < segs; i++) {
          const z0 = -halfL + (i / segs) * (halfL * 2);
          const z1 = -halfL + ((i + 1) / segs) * (halfL * 2);
          const y0 = terrainH(550, z0) + 1.2, y1 = terrainH(550, z1) + 1.2;
          const p0 = proj([550 - hw, y0, z0]), p1 = proj([550 + hw, y0, z0]);
          const p2 = proj([550 + hw, y1, z1]), p3 = proj([550 - hw, y1, z1]);
          if (p0 && p1 && p2 && p3) {
            ctx.fillStyle = '#2d333c';
            ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p3[0], p3[1]); ctx.closePath(); ctx.fill();
            const c0 = proj([550, y0 + 0.3, z0]), c1 = proj([550, y1 + 0.3, z1]);
            if (c0 && c1) { ctx.strokeStyle = 'rgba(240,245,255,0.65)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(c0[0], c0[1]); ctx.lineTo(c1[0], c1[1]); ctx.stroke(); }
          }
        }
      });
    }
  }
  // 멀티플레이 공방전 BLUE/RED 진영 활주로 (2200m x 90m) · 독립 헬리패드 · 파괴 크레이터 · FARP · EW 비콘 · 버디 레이징 3D 렌더링
  if (_cqRw && !_cqRw.isNaval && _cqRw.runways) {
    for (const sideKey of ['BLUE', 'RED']) {
      const rw = _cqRw.runways[sideKey];
      if (!rw || !rw.enabled || !rw.pos) continue;
      const rwX = rw.pos[0], rwZ = rw.pos[2];
      const rwHalfL = rw.halfL || 1100, rwHalfW = rw.halfW || 45;
      const rwCenter = [rwX, terrainH(rwX, rwZ) + 1.2, rwZ];
      const teamCol = sideKey === 'BLUE' ? '#4da6ff' : '#ff5566';
      if (V.dist(CAM.pos, rwCenter) < 22000) {
        add(rwCenter, () => {
          const segs = 10;
          const isDown = (rw.disabledT || 0) > 0;
          for (let i = 0; i < segs; i++) {
            const z0 = rwZ - rwHalfL + (i / segs) * (rwHalfL * 2);
            const z1 = rwZ - rwHalfL + ((i + 1) / segs) * (rwHalfL * 2);
            const y0 = terrainH(rwX, z0) + 1.2, y1 = terrainH(rwX, z1) + 1.2;
            const p0 = proj([rwX - rwHalfW, y0, z0]), p1 = proj([rwX + rwHalfW, y0, z0]);
            const p2 = proj([rwX + rwHalfW, y1, z1]), p3 = proj([rwX - rwHalfW, y1, z1]);
            if (p0 && p1 && p2 && p3) {
              ctx.fillStyle = isDown ? '#261e20' : '#2a303a';
              ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p3[0], p3[1]); ctx.closePath(); ctx.fill();
              ctx.strokeStyle = isDown ? 'rgba(255,75,90,0.45)' : (sideKey === 'BLUE' ? 'rgba(95,180,255,0.45)' : 'rgba(255,105,120,0.45)');
              ctx.lineWidth = 1.2;
              ctx.stroke();
              if (!isDown) {
                const c0 = proj([rwX, y0 + 0.35, z0]), c1 = proj([rwX, y1 + 0.35, z1]);
                if (c0 && c1) {
                  ctx.strokeStyle = 'rgba(245,248,255,0.72)'; ctx.lineWidth = 1.5;
                  ctx.setLineDash([8, 8]);
                  ctx.beginPath(); ctx.moveTo(c0[0], c0[1]); ctx.lineTo(c1[0], c1[1]); ctx.stroke();
                  ctx.setLineDash([]);
                }
              }
            }
          }
          // 파괴 시 크레이터·화염·연기 및 적색 폐쇄 X 마킹
          if (isDown) {
            const craters = rw.craters || [{ dx: 0, dz: 0, r: 28 }];
            for (let ci = 0; ci < craters.length; ci++) {
              const cr = craters[ci];
              const cx = rwX + (cr.dx || 0), cz = rwZ + (cr.dz || 0);
              const cy = terrainH(cx, cz) + 1.6;
              const sp = proj([cx, cy, cz]);
              if (!sp) continue;
              const cDist = V.dist(CAM.pos, [cx, cy, cz]);
              const sc = clamp(FOCAL / Math.max(80, cDist), 0.12, 2.2);
              const rad = Math.max(5, (cr.r || 24) * sc);
              ctx.fillStyle = '#120d0e';
              ctx.beginPath(); ctx.ellipse(sp[0], sp[1], rad, rad * 0.55, 0, 0, Math.PI * 2); ctx.fill();
              const flick = 0.72 + 0.28 * Math.sin(W.t * 11 + ci * 2.1);
              ctx.fillStyle = `rgba(255,120,30,${(0.75 * flick).toFixed(2)})`;
              ctx.beginPath(); ctx.ellipse(sp[0], sp[1] - rad * 0.15, rad * 0.45, rad * 0.28, 0, 0, Math.PI * 2); ctx.fill();
              const smokeTop = proj([cx + Math.sin(W.t * 1.4 + ci) * 14, cy + 48 + (ci % 3) * 12, cz]);
              if (smokeTop) {
                ctx.strokeStyle = 'rgba(42,42,46,0.52)';
                ctx.lineWidth = Math.max(4, rad * 0.7);
                ctx.lineCap = 'round';
                ctx.beginPath(); ctx.moveTo(sp[0], sp[1]); ctx.lineTo(smokeTop[0], smokeTop[1]); ctx.stroke();
              }
            }
            // 활주로 중앙 적색 폐쇄 X 마킹
            const xA = proj([rwX - 36, terrainH(rwX, rwZ) + 2, rwZ - 140]);
            const xB = proj([rwX + 36, terrainH(rwX, rwZ) + 2, rwZ + 140]);
            const xC = proj([rwX + 36, terrainH(rwX, rwZ) + 2, rwZ - 140]);
            const xD = proj([rwX - 36, terrainH(rwX, rwZ) + 2, rwZ + 140]);
            if (xA && xB && xC && xD) {
              ctx.strokeStyle = '#ff384c'; ctx.lineWidth = 3.2;
              ctx.beginPath(); ctx.moveTo(xA[0], xA[1]); ctx.lineTo(xB[0], xB[1]); ctx.moveTo(xC[0], xC[1]); ctx.lineTo(xD[0], xD[1]); ctx.stroke();
            }
            // 수송헬기 공병 신속 복구 가동 중 녹색 펄스 링
            if ((rw.repairBoostMul || 1) > 1.1) {
              const pulseR = 95 + Math.sin(W.t * 6) * 18;
              ctx.strokeStyle = '#54f0a0'; ctx.lineWidth = 2.4;
              let prev = null;
              for (let k = 0; k <= 16; k++) {
                const ang = (k / 16) * Math.PI * 2;
                const pt = proj([rwX + Math.cos(ang) * pulseR, terrainH(rwX, rwZ) + 3, rwZ + Math.sin(ang) * pulseR]);
                if (pt && prev) { ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(pt[0], pt[1]); ctx.stroke(); }
                prev = pt;
              }
            }
          }
          // 독립 헬리패드 (H 마킹 — 활주로 파괴와 무관하게 상시 가동)
          if (rw.helipadPos) {
            const hx = rw.helipadPos[0], hz = rw.helipadPos[2], hy = terrainH(hx, hz) + 1.3;
            const hr = 42;
            const p0 = proj([hx - hr, hy, hz - hr]), p1 = proj([hx + hr, hy, hz - hr]);
            const p2 = proj([hx + hr, hy, hz + hr]), p3 = proj([hx - hr, hy, hz + hr]);
            if (p0 && p1 && p2 && p3) {
              ctx.fillStyle = '#363d47';
              ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.lineTo(p3[0], p3[1]); ctx.closePath(); ctx.fill();
              ctx.strokeStyle = teamCol; ctx.lineWidth = 2; ctx.stroke();
              const hc = proj([hx, hy + 0.5, hz]);
              if (hc) txt(ctx, 'H', hc[0], hc[1] + 5, '#ffd24a', 'center', 13);
            }
          }
        });
      }
    }
  }
  // 수송헬기 전방 야전 보급기지(FARP) · 이동식 EW 비콘 · 공격헬기 버디 레이징 3D 렌더링
  const _farpZones = [].concat((_cqRw && _cqRw.fieldSupplies) || [], (W.localFarp && W.localFarp.expiresT > W.t) ? [W.localFarp] : []);
  for (const fz of _farpZones) {
    if (!fz || !fz.pos || V.dist(CAM.pos, fz.pos) > 16000) continue;
    add([fz.pos[0], terrainH(fz.pos[0], fz.pos[2]) + 2, fz.pos[2]], () => {
      const fx = fz.pos[0], fzZ = fz.pos[2], fy = terrainH(fx, fzZ) + 1.5;
      const pulse = 36 + Math.sin(W.t * 4.5) * 6;
      ctx.strokeStyle = '#54f0a0'; ctx.lineWidth = 2.0;
      let prev = null;
      for (let i = 0; i <= 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        const pt = proj([fx + Math.cos(a) * pulse, fy + 1, fzZ + Math.sin(a) * pulse]);
        if (pt && prev) { ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(pt[0], pt[1]); ctx.stroke(); }
        prev = pt;
      }
      const sp = proj([fx, fy + 14, fzZ]);
      if (sp) txt(ctx, `📦 FARP [${fz.team || 'ALLY'}]`, sp[0], sp[1], '#54f0a0', 'center', 10.5);
    });
  }
  const _ewZones = [].concat((_cqRw && _cqRw.ewBeacons) || [], (W.localEwBeacon && W.localEwBeacon.expiresT > W.t) ? [W.localEwBeacon] : []);
  for (const ez of _ewZones) {
    if (!ez || !ez.pos || V.dist(CAM.pos, ez.pos) > 20000) continue;
    add([ez.pos[0], terrainH(ez.pos[0], ez.pos[2]) + 4, ez.pos[2]], () => {
      const ex = ez.pos[0], ezZ = ez.pos[2], ey = terrainH(ex, ezZ) + 2;
      const rad = 180 + Math.sin(W.t * 5) * 28;
      ctx.strokeStyle = 'rgba(192,132,252,0.78)'; ctx.lineWidth = 2.0;
      let prev = null;
      for (let i = 0; i <= 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        const pt = proj([ex + Math.cos(a) * rad, ey + 18, ezZ + Math.sin(a) * rad]);
        if (pt && prev) { ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(pt[0], pt[1]); ctx.stroke(); }
        prev = pt;
      }
      const sp = proj([ex, ey + 34, ezZ]);
      if (sp) txt(ctx, `📡 EW BEACON (${ez.team || 'ALLY'})`, sp[0], sp[1], '#d8b4fe', 'center', 10.5);
    });
  }
  const _laseMarks = [].concat((_cqRw && _cqRw.laserMarks) || [], (W.localLaserMark && W.localLaserMark.expiresT > W.t) ? [W.localLaserMark] : []);
  for (const lm of _laseMarks) {
    if (!lm || !lm.pos || V.dist(CAM.pos, lm.pos) > 22000) continue;
    add(lm.pos, () => {
      const lx = lm.pos[0], lz = lm.pos[2], ly = Math.max(lm.pos[1] || 0, terrainH(lx, lz) + 2);
      const pBot = proj([lx, ly, lz]), pTop = proj([lx, ly + 420, lz]);
      if (pBot && pTop) {
        ctx.save();
        ctx.strokeStyle = 'rgba(125,255,138,0.85)'; ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 4]);
        ctx.beginPath(); ctx.moveTo(pBot[0], pBot[1]); ctx.lineTo(pTop[0], pTop[1]); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    });
  }
  if (W.mission === 5.6 && W.m56) {
    // 미션 5.6 동행 ESF BM-335 폭격기 대부대 10기
    for (const bm of (W.m56.armada || [])) {
      if (!bm.alive || !inCamFrustum(bm.pos, 140)) continue;
      add(bm.pos, () => drawAc(ctx, bm, [92, 98, 108], [1, 1, 1], V.dist(CAM.pos, bm.pos), MODELS.bm335));
    }
    // 미션 5.6 상공 착륙 접근 → 긴급 복행(GO AROUND) 회피 중인 민간 여객기 5기
    for (const al of (W.m56.airliners || [])) {
      if (!al.alive || !inCamFrustum(al.pos, 140)) continue;
      add(al.pos, () => {
        drawAc(ctx, al, [236, 240, 246], [1, 1, 1], V.dist(CAM.pos, al.pos), MODELS.airliner);
        const sp = proj(al.pos);
        if (sp && Math.sin(W.t * 9 + al.id) > 0.25) {
          ctx.fillStyle = al.state === 'GO_AROUND' ? '#ff5555' : '#ffffff';
          ctx.beginPath(); ctx.arc(sp[0], sp[1], 3.2, 0, Math.PI * 2); ctx.fill();
        }
      });
    }
  }
  if (W.cutscene) {
    const cs = W.cutscene;
    if (cs.mode === 'icbm_fail') {
      const imp = cs.reentry && cs.reentry.impacted;
      for (const b of (cs.hqBldgs || [])) {
        const bp = [b.x, terrainH(b.x, b.z), b.z];
        add(bp, () => {
          if (!imp) {
            drawBlock(ctx, bp, b.hw, b.h, b.hd, 0, b.col, 0.12);
          } else {
            drawBlock(ctx, bp, b.hw, Math.max(4, b.h * 0.22), b.hd, 0, [32, 28, 26], 0.12);
          }
        });
      }
      if (cs.reentry && !cs.reentry.impacted) {
        add(cs.reentry.pos, () => drawCutsceneReentry(ctx, cs.reentry));
      } else if (imp) {
        add(cs.hqPos, () => drawMushroomCloud(ctx, cs.hqPos, cs.t - 2.8));
      }
    }
    if (cs.icbm) add(cs.icbm.pos, () => drawCutsceneIcbm(ctx, cs.icbm));
    if (cs.v4) {
      for (const p of cs.v4.puffs || []) add(p.kind === 'ground' ? V.madd(p.pos, CAM.f, 220) : p.pos, () => drawV4Puff(ctx, p));
      add(cs.v4.mid, () => drawCutsceneV4(ctx, cs.v4));
    }
    if (cs.missiles && cs.missiles.length) {
      for (const cm of cs.missiles) add(cm.pos, () => drawCutsceneMissile(ctx, cm));
    }
    if (cs.ac) {
      const ca = cs.ac;
      add(ca.pos, () => { drawAc(ctx, ca, (ACES[ca.ace] ? ACES[ca.ace].col : [140, 150, 165]), null, V.dist(CAM.pos, ca.pos), MODELS[ca.ace]); drawCutsceneTrail(ctx, ca); });
    }
    if (cs.actors && cs.actors.length) {
      for (const act of cs.actors) {
        add(act.pos, () => {
          if (act.isStauros) {
            drawCutsceneStauros(ctx, act);
          } else {
            drawAc(ctx, act, act.col, act.scale || [1, 1, 1], V.dist(CAM.pos, act.pos), MODELS[act.modelKey]);
            drawCutsceneTrail(ctx, act);
          }
        });
      }
    }
    if (cs.shockRings && cs.shockRings.length) {
      for (const ring of cs.shockRings) {
        if (ring.t >= 0 && ring.t < 1.4) {
          add(ring.pos, () => drawCutsceneShockRing(ctx, ring));
        }
      }
    }
    if (cs.dustPlumes && cs.dustPlumes.length) {
      for (const d of cs.dustPlumes) {
        add(d.pos, () => {
          const c = toCam(d.pos);
          if (c[2] < 4) return;
          const q = toScr(c);
          const rad = Math.max(4, (d.r * FOCAL) / c[2]);
          const life = clamp(1 - d.t / d.dur, 0, 1);
          const alpha = Math.min(0.42, life * 0.48 * Math.min(1, d.t * 2.5));
          if (alpha <= 0.01) return;
          const grd = ctx.createRadialGradient(q[0], q[1], rad * 0.15, q[0], q[1], rad);
          grd.addColorStop(0, `rgba(196, 162, 114, ${alpha.toFixed(3)})`);
          grd.addColorStop(0.55, `rgba(164, 134, 92, ${(alpha * 0.65).toFixed(3)})`);
          grd.addColorStop(1, 'rgba(130, 108, 76, 0)');
          ctx.fillStyle = grd;
          ctx.beginPath(); ctx.arc(q[0], q[1], rad, 0, Math.PI * 2); ctx.fill();
        });
      }
    }
    if (cs.waterPlumes && cs.waterPlumes.length) {
      for (const wp of cs.waterPlumes) {
        add(wp.pos, () => {
          const c = toCam(wp.pos);
          if (c[2] < 4) return;
          const q = toScr(c);
          const rad = Math.max(5, (wp.r * FOCAL) / c[2]);
          const life = clamp(1 - wp.t / wp.dur, 0, 1);
          const alpha = Math.min(0.68, life * 0.72 * Math.min(1, wp.t * 4.5));
          if (alpha <= 0.01) return;
          const grd = ctx.createRadialGradient(q[0], q[1], rad * 0.12, q[0], q[1], rad);
          grd.addColorStop(0, `rgba(242, 250, 255, ${alpha.toFixed(3)})`);
          grd.addColorStop(0.55, `rgba(182, 224, 245, ${(alpha * 0.65).toFixed(3)})`);
          grd.addColorStop(1, 'rgba(120, 185, 220, 0)');
          ctx.fillStyle = grd;
          ctx.beginPath(); ctx.arc(q[0], q[1], rad, 0, Math.PI * 2); ctx.fill();
        });
      }
    }
    if (cs.mode === 'aas_intro' && cs.apsAlpha > 0.01 && W.aas && W.aas.alive) {
      const ap = W.aas.pos;
      add(ap, () => {
        const c = toCam(ap);
        if (c[2] < 20) return;
        const q = toScr(c);
        const pulse = 1 + Math.sin((cs.apsPulse || 0) * 6.5) * 0.04;
        const radX = Math.max(48, (640 * pulse * FOCAL) / c[2]);
        const radY = Math.max(36, (340 * pulse * FOCAL) / c[2]);
        const a = clamp(cs.apsAlpha, 0, 1);
        ctx.save();
        const grd = ctx.createRadialGradient(q[0], q[1], radY * 0.25, q[0], q[1], radX);
        grd.addColorStop(0, `rgba(95, 220, 255, ${(a * 0.10).toFixed(3)})`);
        grd.addColorStop(0.72, `rgba(85, 215, 255, ${(a * 0.28).toFixed(3)})`);
        grd.addColorStop(0.92, `rgba(255, 218, 128, ${(a * 0.56).toFixed(3)})`);
        grd.addColorStop(1, 'rgba(95, 225, 255, 0)');
        ctx.fillStyle = grd;
        ctx.beginPath();
        ctx.ellipse(q[0], q[1], radX, radY, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(165, 242, 255, ${(a * 0.78).toFixed(3)})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(q[0], q[1], radX * 0.94, radY * 0.94, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 215, 110, ${(a * 0.45).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([12, 8]);
        ctx.beginPath();
        ctx.ellipse(q[0], q[1], radX * 0.72, radY * 0.72, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      });
    }
    if (cs.awacs) {
      const aw = cs.awacs;
      add(aw.pos, () => {
        const awMod = MODELS['awacs_' + (aw.awacsType || 'e737')] || MODELS.awacs_e737 || MODELS[aw.modelKey];
        drawAc(ctx, aw, aw.col || [208, 218, 232], [1, 1, 1], V.dist(CAM.pos, aw.pos), awMod);
        drawCutsceneTrail(ctx, aw);
      });
    }
  }
  if (W.aas && W.aas.alive) add(W.aas.pos, () => drawAasObj(ctx, W, W.aas));
  if (W.sub && W.sub.alive) add([W.sub.pos[0], 0, W.sub.pos[2]], () => drawSubmarineObj(ctx, W, W.sub));
  if (W.xanxus && W.xanxus.alive) add(W.xanxus.pos, () => drawXanxusObj(ctx, W, W.xanxus));
  if (W.chandelier && W.chandelier.alive) add(W.chandelier.pos, () => drawChandelierObj(ctx, W, W.chandelier));
  if (W.stonehenge && W.stonehenge.alive) add(W.stonehenge.pos || MISSION12.centerPos, () => drawStonehengeObj(ctx, W, W.stonehenge));
  for (const shl of (W.shShells || [])) if (shl.alive) add(shl.pos, () => drawStonehengeShellObj(ctx, shl));
  for (const sw of (W.shShockwaves || [])) add(sw.pos, () => drawStonehengeShockwaveObj(ctx, sw));
  for (const b of W.bombers) if (b.alive && !b.isAasPart && !b.isSubPart && (typeof isAirTargetSpotted !== 'function' || isAirTargetSpotted(W, P, b))) add(b.pos, () => {
    const shB = airBaseModel(b);
    drawEnemy(ctx, b, b.col || [88, 94, 82], shB.scale, shB.model);
    if (b.isMpEnemyTanker) {
      const sp = proj(b.pos);
      if (sp) txt(ctx, `⛽ ${b.name || 'ENEMY TANKER'} (${Math.max(0, Math.round(b.hp || 0))} HP)`, sp[0], sp[1] - 26, '#ff6b78', 'center', 11);
    }
  });
  // 폭풍우 3D 벼락(Lightning Bolts) 렌더링
  for (const lb of (W.lightningBolts || [])) {
    if (!lb || !Array.isArray(lb.segs) || lb.segs.length < 2) continue;
    const alpha = clamp(1 - (lb.t / Math.max(0.08, lb.dur || 0.4)), 0, 1);
    if (alpha <= 0.02) continue;
    add([lb.x, (lb.topY + lb.botY) * 0.5, lb.z], () => {
      const pts = [];
      for (const s of lb.segs) {
        const p2 = proj(s);
        if (p2) pts.push(p2);
      }
      if (pts.length < 2) return;
      ctx.save();
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.strokeStyle = lb.hitPlayer
        ? `rgba(170, 225, 255, ${(alpha * 0.72).toFixed(2)})`
        : `rgba(140, 185, 255, ${(alpha * 0.50).toFixed(2)})`;
      ctx.lineWidth = lb.hitPlayer ? 9.5 : 6.0;
      ctx.beginPath();
      pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt[0], pt[1]) : ctx.lineTo(pt[0], pt[1])));
      ctx.stroke();
      ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(1, alpha * 1.15).toFixed(2)})`;
      ctx.lineWidth = lb.hitPlayer ? 3.2 : 2.0;
      ctx.stroke();
      ctx.restore();
    });
  }
  for (const t of (W.torpedoes || [])) if (t.alive) add(t.pos, () => drawTorpedoObj(ctx, t));
  for (const r of (W.asrocs || [])) if (r.alive) add(r.pos, () => drawKh47MissileObj(ctx, r));
  for (const w of W.wingmen || []) if (w.alive && !hideAir) {
    if (w.isSurface && typeof drawSurfaceUnit3D === 'function') {
      add(w.pos, () => {
        const dW = V.dist(CAM.pos, w.pos);
        drawSurfaceUnit3D(ctx, w, dW);
        const spW = proj([w.pos[0], w.pos[1] + (w.isNaval ? 18 : 5), w.pos[2]]);
        if (spW && dW < 18000) {
          const deckTag = (w.isNaval && w.surfaceClass === 'APC') ? ' ⚓[헬기갑판]' : '';
          txt(ctx, `${w.code || w.surfaceClass}${deckTag}`, spW[0], spW[1] - 10, '#62d4ff', 'center', 10);
        }
      });
      continue;
    }
    const wCol = w.isX40TlsUav ? [210, 218, 228] : w.isRavenPlslUav ? [44, 54, 72] : [70, 130, 200];
    add(w.pos, () => withCamoAlpha(ctx, W, w, () => drawEnemy(ctx, w, wCol, [1, 1, 1], w.model ? MODELS[w.model] : undefined)));
    if (w.isX40TlsUav && w.uavTls && w.uavTls.beamP0 && w.uavTls.beamP1) {
      const bp0 = w.uavTls.beamP0, bp1 = w.uavTls.beamP1;
      add(bp0, () => {
        const seg = clipBeam2D(bp0, bp1);
        if (!seg) return;
        const s0 = seg[0], s1 = seg[1];
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 35, 95, 0.55)';
        ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 215, 230, 0.96)';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        const g = ctx.createRadialGradient(s1[0], s1[1], 1, s1[0], s1[1], 11);
        g.addColorStop(0, 'rgba(255, 240, 245, 0.95)');
        g.addColorStop(0.45, 'rgba(255, 45, 95, 0.75)');
        g.addColorStop(1, 'rgba(255, 0, 60, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(s1[0], s1[1], 11, 0, 7); ctx.fill();
        ctx.restore();
      });
    }
  }
  for (const pt of (W.patrols || [])) if (pt.alive) add(pt.pos, () => drawEnemy(ctx, pt, [110, 180, 195], [1.75, 1.45, 1.75], MODELS.su24));
  for (const g of W.ground) if (inCamFrustum(g.pos, 130) && isTargetVisibleFromPos(CAM.pos, g.pos, g.kind === 'ship' ? 22 : 12)) add(g.pos, () => drawGround(ctx, g));
  // 15+5+1 합동전 AI 육·해군 유닛 (기갑/함정 3D 모델 + 구축함 헬기 비행갑판 표지)
  if (W.isMultiplayer && Array.isArray(W.mpSurfaceUnits) && typeof drawSurfaceUnit3D === 'function') {
    for (const su of W.mpSurfaceUnits) {
      if (!su || !su.alive || !su.pos) continue;
      if (!inCamFrustum(su.pos, su.isNaval ? 160 : 40)) continue;
      add(su.pos, () => {
        const dS = V.dist(CAM.pos, su.pos);
        drawSurfaceUnit3D(ctx, su, dS);
        const sp = proj([su.pos[0], su.pos[1] + (su.isNaval ? 20 : 5.2), su.pos[2]]);
        if (sp && dS < (su.isNaval ? 22000 : 12000)) {
          const isAlly = su.side === 0;
          const col = isAlly ? '#62d4ff' : '#ff6b6b';
          const deckTag = (isAlly && su.isNaval && su.surfaceClass === 'APC') ? ' ⚓[헬기갑판]' : '';
          txt(ctx, `${su.name || su.surfaceClass}${deckTag} ${(dS / 1000).toFixed(1)}km`, sp[0], sp[1] - 10, col, 'center', 9.5);
        }
      });
    }
  }
  // APC 하차 보병 분대 (맨패즈 반 / 대전차 반) 3D 마커
  if (W.isMultiplayer && Array.isArray(W.mpInfantrySquads)) {
    for (const iq of W.mpInfantrySquads) {
      if (!iq || !iq.alive || !iq.pos) continue;
      if (!inCamFrustum(iq.pos, 25)) continue;
      add(iq.pos, () => {
        const dI = V.dist(CAM.pos, iq.pos);
        if (dI > 9000) return;
        const sp = proj([iq.pos[0], iq.pos[1] + 2.2, iq.pos[2]]);
        if (!sp) return;
        const isAlly = iq.side === 0;
        const col = isAlly ? '#7dff8a' : '#ff6b6b';
        ctx.save();
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(sp[0], sp[1] - 6); ctx.lineTo(sp[0] + 5, sp[1] + 4); ctx.lineTo(sp[0] - 5, sp[1] + 4);
        ctx.closePath(); ctx.fill();
        txt(ctx, (iq.role || iq.kind) === 'MANPADS' ? '🪖MANPADS' : '🚀AT', sp[0], sp[1] - 10, col, 'center', 9);
        ctx.restore();
      });
    }
  }
  // 육·해군 포탄 / 76mm 대공포 / MLRS 로켓 / 맨패즈 / 재블린 3D 궤적 렌더링
  if (Array.isArray(W.surfaceProjectiles) && W.surfaceProjectiles.length) {
    for (const pr of W.surfaceProjectiles) {
      if (!pr || !pr.alive || !pr.pos) continue;
      add(pr.pos, () => {
        const sp = proj(pr.pos);
        if (!sp) return;
        ctx.save();
        const isRocket = pr.kind === 'rocket' || pr.kind === 'manpads' || pr.kind === 'javelin' || pr.kind === 'sam' || pr.kind === 'asm';
        if (Array.isArray(pr.trail) && pr.trail.length >= 2) {
          ctx.strokeStyle = isRocket ? 'rgba(255, 215, 130, 0.72)' : 'rgba(255, 240, 170, 0.55)';
          ctx.lineWidth = isRocket ? 2.4 : 1.4;
          ctx.beginPath();
          let started = false;
          for (let ti = 0; ti < pr.trail.length; ti++) {
            const tp = proj(pr.trail[ti]);
            if (!tp) continue;
            if (!started) { ctx.moveTo(tp[0], tp[1]); started = true; }
            else ctx.lineTo(tp[0], tp[1]);
          }
          ctx.lineTo(sp[0], sp[1]);
          ctx.stroke();
        }
        ctx.fillStyle = pr.kind === 'javelin' ? '#55f5ff' : pr.kind === 'manpads' ? '#ff9f43' : isRocket ? '#ffd24a' : '#fff2a8';
        ctx.beginPath();
        ctx.arc(sp[0], sp[1], isRocket ? 3.4 : (pr.caliberMm >= 76 ? 2.8 : 1.8), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    }
  }
  // Capital Conquest: Urban Capital 3D Skyscrapers (physical collision + LOS masking, 26km cull for high-density 60fps)
  if (W.isMultiplayer && Array.isArray(W.mpCityBuildings) && W.mpCityBuildings.length) {
    for (let i = 0; i < W.mpCityBuildings.length; i++) {
      const b = W.mpCityBuildings[i];
      const bCenter = [b.x, b.h * 0.5, b.z];
      const d = V.dist(CAM.pos, bCenter);
      if (d > 26000 || !inCamFrustum(bCenter, Math.max(b.h, 130))) continue;
      add(bCenter, () => {
        const fog = Math.min(0.76, d / 48000);
        drawBlock(ctx, [b.x, 0, b.z], b.hw, b.h, b.hd, 0, b.col || [82, 94, 108], fog);
        // Subtle illuminated architectural crown strip on taller towers
        if (b.h >= 200 && d < 12000) {
          drawBlock(ctx, [b.x, b.h - 14, b.z], b.hw * 1.01, 5, b.hd * 1.01, 0, [118, 178, 212], fog * 0.5);
        }
        if (b.beacon && d < 14000 && Math.sin(W.t * 4.5 + i) > 0.1) {
          const topP = proj([b.x, b.h + 5, b.z]);
          if (topP) {
            ctx.fillStyle = '#ff3b4f';
            ctx.beginPath(); ctx.arc(topP[0], topP[1], Math.max(2, Math.min(4.5, 4200 / (d + 400))), 0, 7); ctx.fill();
          }
        }
      });
    }
  }
  // Capital Conquest: JTAC 지정 ASM 루트 3D 홀로그램 게이트 (전술 지도 M 경로와 동일, 진행 방향에 수직으로 세움)
  if (W.isMultiplayer && W.mpMode === 'CAPITAL_CONQUEST' && W.mpAsmState && W.mpAsmState.unlocked && W.mpAsmState.eligible
    && W.mpAsmState.targetPos && Array.isArray(W.mpAsmState.gates) && W.mpAsmState.gates.length && W.mpAsmState.gates[0].pos) {
    const tp = W.mpAsmState.targetPos;
    const engaged = !!W.mpAsmState.active;
    const passedMask = W.mpAsmState.passedMask || 0;
    const nextGate = W.mpAsmState.nextGate || 0;
    const asmGates = W.mpAsmState.gates;
    for (let gi = 0; gi < asmGates.length; gi++) {
      const g = asmGates[gi];
      const gx = g.pos[0], gz = g.pos[2], gy = g.y || 600;
      const gPos = [gx, gy, gz];
      const gd = V.dist(CAM.pos, gPos);
      if (gd > 34000 || !inCamFrustum(gPos, 650)) continue;
      const isPassed = !!(passedMask & (1 << gi));
      const isNext = engaged && gi === nextGate;
      const nxt = gi + 1 < asmGates.length ? asmGates[gi + 1].pos : tp;
      const prv = gi > 0 ? asmGates[gi - 1].pos : null;
      let dx = nxt[0] - gx, dz = nxt[2] - gz;
      if (prv) { dx += gx - prv[0]; dz += gz - prv[2]; }
      const dl = Math.hypot(dx, dz) || 1;
      const lx = dz / dl, lz = -dx / dl;
      add(gPos, () => {
        const hw = W.mpAsmState.strict ? 300 : 370, hh = W.mpAsmState.strict ? 155 : 185;
        const corners = [
          proj([gx - lx * hw, gy - hh, gz - lz * hw]),
          proj([gx + lx * hw, gy - hh, gz + lz * hw]),
          proj([gx + lx * hw, gy + hh, gz + lz * hw]),
          proj([gx - lx * hw, gy + hh, gz - lz * hw]),
        ];
        if (!corners[0] || !corners[1] || !corners[2] || !corners[3]) return;
        const pulse = 0.55 + 0.25 * Math.sin(W.t * 6 - gi * 0.9);
        ctx.save();
        ctx.strokeStyle = isPassed
          ? `rgba(85, 216, 255, ${(pulse * 0.65).toFixed(2)})`
          : engaged
            ? `rgba(125, 255, 138, ${(isNext ? Math.min(1, pulse + 0.25) : pulse).toFixed(2)})`
            : `rgba(245, 158, 11, ${(pulse * 0.85).toFixed(2)})`;
        ctx.lineWidth = isPassed ? 1.6 : (isNext ? 3.4 : (engaged ? 2.8 : 2.0));
        ctx.beginPath();
        ctx.moveTo(corners[0][0], corners[0][1]);
        ctx.lineTo(corners[1][0], corners[1][1]);
        ctx.lineTo(corners[2][0], corners[2][1]);
        ctx.lineTo(corners[3][0], corners[3][1]);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      });
    }
  }
  // ASM Corridor AAA flak visual tracers
  if (W.isMultiplayer && W.mpAsmTracers && W.mpAsmTracers.length) {
    for (const tr of W.mpAsmTracers) {
      const p1 = proj(tr.pos);
      const tail = V.madd(tr.pos, tr.vel, -0.055);
      const p2 = proj(tail);
      if (!p1 || !p2) continue;
      add(tr.pos, () => {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 176, 66, 0.82)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(p1[0], p1[1]);
        ctx.lineTo(p2[0], p2[1]);
        ctx.stroke();
        ctx.restore();
      });
    }
  }
  for (const b of W.bombs) add(b.pos, () => drawBombObj(ctx, b));
  for (const sm of W.sams) add(sm.pos, () => drawSamMissile(ctx, sm));
  for (const am of W.altMissiles) add(am.pos, () => drawAltMissile(ctx, am));
  for (const a of W.agms) add(a.pos, () => drawAgmMissileObj(ctx, a));
  for (const a of W.kh59s) add(a.pos, () => drawKh59MissileObj(ctx, a));
  for (const a of W.kh47s) add(a.pos, () => drawKh47MissileObj(ctx, a));
  for (const a of (W.ashms || [])) if (a.alive) add(a.pos, () => drawKh47MissileObj(ctx, a));
  for (const a of (W.kh31ps || [])) if (a.alive) add(a.pos, () => drawKh47MissileObj(ctx, a));
  for (const a of (W.kh69s || [])) if (a.alive) add(a.pos, () => drawKh47MissileObj(ctx, a));
  for (const a of (W.sdbs || [])) if (a.alive) add(a.pos, () => drawSdbBombObj(ctx, a));
  // 다연장 로켓(Hydra-70 / S-8KOM) 3D 궤적 렌더링
  for (const r of (W.rockets || [])) if (r.alive) add(r.pos, () => {
    if (r.trail && r.trail.length > 1) {
      ctx.strokeStyle = 'rgba(255, 210, 140, 0.58)'; ctx.lineWidth = 1.6; ctx.beginPath();
      let first = true; for (const pt of [...r.trail, r.pos]) { const q = proj(pt); if (!q) { first = true; continue; } first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); first = false; }
      ctx.stroke();
    }
    const s = proj(r.pos), s2 = proj(V.madd(r.pos, V.norm(r.vel), -6));
    if (s && s2) { ctx.strokeStyle = '#ffdf78'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s2[0], s2[1]); ctx.stroke(); }
  });
  // 9K121 Vikhr-1 초음속 나선 빔라이딩 미사일 + SOLT-25 레이저 유도선 렌더링
  for (const v of (W.vikhrs || [])) if (v.alive) add(v.pos, () => {
    const isGuided = v.beamMode === 'LOCKED';
    if (v.trail && v.trail.length > 1) {
      ctx.strokeStyle = isGuided ? 'rgba(130, 255, 175, 0.72)' : 'rgba(180, 180, 180, 0.45)';
      ctx.lineWidth = 2.0; ctx.beginPath();
      let first = true; for (const pt of [...v.trail, v.pos]) { const q = proj(pt); if (!q) { first = true; continue; } first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); first = false; }
      ctx.stroke();
    }
    if (isGuided && v.owner && v.owner.alive && v.targetPt) {
      const nose = V.madd(v.owner.pos, v.owner.f, 7);
      const seg = clipBeam2D(nose, v.targetPt);
      if (seg) {
        ctx.save();
        ctx.strokeStyle = (v.beamLostT || 0) > 0 ? 'rgba(255, 185, 60, 0.55)' : 'rgba(90, 255, 150, 0.34)';
        ctx.lineWidth = 1.4; ctx.setLineDash([7, 5]);
        ctx.beginPath(); ctx.moveTo(seg[0][0], seg[0][1]); ctx.lineTo(seg[1][0], seg[1][1]); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }
    const s = proj(v.pos), s2 = proj(V.madd(v.pos, V.norm(v.vel), -8));
    if (s && s2) {
      ctx.strokeStyle = isGuided ? '#7dff8a' : '#ccc'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s2[0], s2[1]); ctx.stroke();
    }
  });
  // 예인형 레이더 디코이(AN/ALE-50 / Ariel) 3D 케이블 + 발진체 렌더링
  if (P && P.alive && P.decoy && P.decoy.active) {
    const D = P.decoy;
    add(D.pos, () => {
      const tailPos = V.madd(P.pos, P.f, -8);
      const seg = clipBeam2D(tailPos, D.pos);
      if (seg) {
        ctx.save();
        ctx.strokeStyle = 'rgba(180, 230, 255, 0.55)'; ctx.lineWidth = 1.4; ctx.setLineDash([5, 4]);
        ctx.beginPath(); ctx.moveTo(seg[0][0], seg[0][1]); ctx.lineTo(seg[1][0], seg[1][1]); ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
      const sd = proj(D.pos);
      if (sd) {
        const pulse = 5 + Math.sin(W.t * 14) * 2;
        ctx.save();
        ctx.strokeStyle = '#55ffff'; ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(sd[0], sd[1], pulse, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#ffd24a'; ctx.beginPath(); ctx.arc(sd[0], sd[1], 3, 0, Math.PI * 2); ctx.fill();
        txt(ctx, `${D.spec ? D.spec.name : 'DECOY'} (${Math.ceil(D.t)}s)`, sd[0], sd[1] - 12, '#55ffff', 'center', 10);
        ctx.restore();
      }
    });
  }
  // ADFX-02 ZOI-TLS 연속 레이저 빔 & 조준선 3D 렌더링 (플레이어 및 보스 공통)
  for (const u of [W.player, ...(W.escorts || [])]) {
    if (!u || !u.alive || !u.tls || u.tls.state === 'IDLE') continue;
    const podPos = (typeof getTlsEmitterPos === 'function')
      ? getTlsEmitterPos(u)
      : V.add(u.pos, V.add(V.mul(u.u, 1.35), V.mul(u.f, 1.5)));
    const p1 = V.madd(podPos, u.tls.aimDir, (typeof ADFX_TLS_SPEC !== 'undefined' ? ADFX_TLS_SPEC.range : 28000));
    add(podPos, () => {
      const seg = clipBeam2D(podPos, p1);
      if (seg) {
        const s0 = seg[0], s1 = seg[1];
        ctx.save();
        if (u.tls.state === 'CHARGE') {
          ctx.strokeStyle = 'rgba(255, 60, 90, 0.55)';
          ctx.lineWidth = 2;
          ctx.setLineDash([12, 8]);
          ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
          ctx.setLineDash([]);
        } else if (u.tls.state === 'FIRE') {
          ctx.strokeStyle = 'rgba(255, 25, 65, 0.36)';
          ctx.lineWidth = 18;
          ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 75, 110, 0.85)';
          ctx.lineWidth = 7;
          ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
          ctx.strokeStyle = 'rgba(255, 240, 245, 0.98)';
          ctx.lineWidth = 2.4;
          ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        }
        ctx.restore();
      }
    });
  }
  // ADF-01 Helios: 연속 레이저 기총 / HELIOS CORE FAN·AEGIS 빔 렌더링
  for (const u of [W.player]) {
    if (!u || !u.alive || !u.hl || !u.hl.beams || !u.hl.beams.length) continue;
    for (const b of u.hl.beams) {
      add(b.p0, () => {
        const seg = clipBeam2D(b.p0, b.p1);
        if (!seg) return;
        const s0 = seg[0], s1 = seg[1];
        const aegis = b.kind === 'aegis', fan = b.kind === 'fan';
        const k = clamp(b.k || 0, 0, 1);
        ctx.save();
        ctx.strokeStyle = aegis ? 'rgba(110, 230, 255, 0.40)' : fan ? 'rgba(255, 160, 40, 0.38)' : `rgba(255, ${190 - Math.round(k * 70)}, 60, ${0.30 + k * 0.25})`;
        ctx.lineWidth = aegis ? 9 : fan ? 8 : 6 + k * 8;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.strokeStyle = aegis ? 'rgba(190, 245, 255, 0.92)' : 'rgba(255, 215, 120, 0.92)';
        ctx.lineWidth = aegis ? 3.2 : 2.6 + k * 2.2;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 255, 250, 0.98)';
        ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.restore();
      });
    }
  }
  // ADFX-02 IEPWS (ECM+DIRCM) 후방·측면 방어막 3D 링 연출
  for (const u of [W.player, ...(W.escorts || [])]) {
    if (!u || !u.alive || typeof isIepwsActiveOn !== 'function' || !isIepwsActiveOn(u)) continue;
    add(u.pos, () => {
      const s = proj(u.pos);
      const c = toCam(u.pos);
      if (s && c[2] > 10) {
        const rPx = clamp((28 * FOCAL) / c[2], 18, 95);
        ctx.save();
        ctx.strokeStyle = 'rgba(85, 216, 255, 0.72)';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([8, 5]);
        ctx.beginPath(); ctx.arc(s[0], s[1], rPx, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
        txt(ctx, u.kind === 'player' ? `IEPWS SHIELD (${u.iepwsT.toFixed(1)}s)` : 'IEPWS REAR SHIELD [HEAD-ON ONLY]', s[0], s[1] + rPx + 14, '#55d8ff', 'center', 11);
        ctx.restore();
      }
    });
  }
  // MPBM 비행 탄체 및 거대 화염폭풍 구름(340m 반경) 3D 렌더링
  for (const m of (W.mpbms || [])) if (m.alive) add(m.pos, () => {
    if (m.trail && m.trail.length > 1) {
      ctx.strokeStyle = 'rgba(255, 155, 60, 0.75)'; ctx.lineWidth = 2.8; ctx.beginPath();
      let first = true; for (const p of [...m.trail, m.pos]) { const q = proj(p); if (!q) { first = true; continue; } if (first) { ctx.moveTo(q[0], q[1]); first = false; } else ctx.lineTo(q[0], q[1]); }
      ctx.stroke();
    }
    const s = proj(m.pos);
    if (s) {
      ctx.fillStyle = '#ffb84a'; ctx.beginPath(); ctx.arc(s[0], s[1], 4.5, 0, Math.PI * 2); ctx.fill();
      txt(ctx, m.unguided ? 'MPBM ROCKET' : 'MPBM', s[0], s[1] - 10, '#ff9a3c', 'center', 10);
    }
  });
  for (const b of (W.mpbmBlasts || [])) add(b.pos, () => {
    const s = proj(b.pos), c = toCam(b.pos);
    if (s && c[2] > 15) {
      const curR = b.maxR * (0.45 + 0.55 * Math.pow(b.t / b.dur, 0.35));
      const rPx = clamp((curR * FOCAL) / c[2], 12, 420);
      const alpha = clamp(1 - b.t / b.dur, 0, 1);
      ctx.save();
      const g = ctx.createRadialGradient(s[0], s[1], rPx * 0.08, s[0], s[1], rPx);
      g.addColorStop(0, `rgba(255, 245, 190, ${(0.88 * alpha).toFixed(2)})`);
      g.addColorStop(0.45, `rgba(255, 115, 30, ${(0.68 * alpha).toFixed(2)})`);
      g.addColorStop(0.85, `rgba(185, 35, 15, ${(0.35 * alpha).toFixed(2)})`);
      g.addColorStop(1, 'rgba(80, 15, 10, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(s[0], s[1], rPx, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = `rgba(255, 165, 65, ${(0.75 * alpha).toFixed(2)})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(s[0], s[1], rPx, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  });
  for (const a of (W.admms || [])) if (a.alive) add(a.pos, () => {
    const isBmlu = a.type === 'bmlu';
    if (a.trail.length > 1) {
      ctx.strokeStyle = isBmlu ? 'rgba(255, 145, 45, 0.78)' : 'rgba(255, 85, 120, 0.72)'; ctx.lineWidth = 2; ctx.beginPath();
      let first = true; for (const p of [...a.trail, a.pos]) { const q = proj(p); if (!q) { first = true; continue; } first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); first = false; }
      ctx.stroke();
    }
    const s = proj(a.pos), s2 = proj(V.madd(a.pos, V.norm(a.vel), -9));
    if (s && s2) { ctx.strokeStyle = isBmlu ? '#ff9a3c' : '#ff4a6a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s2[0], s2[1]); ctx.stroke(); }
  });
  for (const m of (hideAir ? [] : W.missiles)) add(m.pos, () => {
    const isBurn = m.burning != null ? !!m.burning : (m.w ? m.t <= (m.w.burn || 6) : true);
    const isP2 = m.pulsePhase === 'P2';
    const isRamCruise = m.ramState === 'CRUISE' && isBurn;
    const isRamMax = m.ramState === 'TERMINAL' && isBurn;
    const isRamStall = m.ramState === 'FLAMEOUT';
    if (m.trail.length > 1) {
      ctx.strokeStyle = isRamMax ? 'rgba(195,242,255,0.82)' : isRamCruise ? 'rgba(175,230,255,0.56)' : isRamStall ? 'rgba(130,136,145,0.42)' : isP2 ? 'rgba(255,210,140,0.74)' : isBurn ? 'rgba(235,235,235,0.62)' : 'rgba(205,210,218,0.26)';
      ctx.lineWidth = (isP2 || isRamMax) ? 2.6 : isBurn ? 2 : 1.3; ctx.beginPath();
      let first = true; for (const p of [...m.trail, m.pos]) { const s = proj(p); if (!s) { first = true; continue; } first ? ctx.moveTo(s[0], s[1]) : ctx.lineTo(s[0], s[1]); first = false; }
      ctx.stroke();
    }
    const vDir = V.norm(m.vel);
    const s = proj(m.pos), s2 = proj(V.madd(m.pos, vDir, -10));
    if (s && s2) { ctx.strokeStyle = m.owner.kind === 'player' ? '#fff' : '#ff6a4a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s2[0], s2[1]); ctx.stroke(); }
    if (isBurn && s2) {
      const flameLen = (isP2 || isRamMax) ? -24 : isRamCruise ? -15 : -17;
      const sFlame = proj(V.madd(m.pos, vDir, flameLen));
      if (sFlame) {
        ctx.strokeStyle = isRamMax ? '#ffcf68' : isRamCruise ? '#9ceeff' : isP2 ? '#ffae38' : '#ffd27a';
        ctx.lineWidth = (isP2 || isRamMax) ? 3.8 : isRamCruise ? 2.2 : 2.6;
        ctx.beginPath(); ctx.moveTo(s2[0], s2[1]); ctx.lineTo(sFlame[0], sFlame[1]); ctx.stroke();
      }
      if (isP2 || isRamMax) {
        const g = ctx.createRadialGradient(s2[0], s2[1], 0, s2[0], s2[1], 11);
        if (isRamMax) {
          g.addColorStop(0, 'rgba(235,252,255,0.96)');
          g.addColorStop(0.45, 'rgba(95,220,255,0.68)');
          g.addColorStop(1, 'rgba(255,175,65,0)');
        } else {
          g.addColorStop(0, 'rgba(255,248,200,0.95)');
          g.addColorStop(0.45, 'rgba(255,155,45,0.65)');
          g.addColorStop(1, 'rgba(255,110,20,0)');
        }
        ctx.fillStyle = g;
        ctx.fillRect(s2[0] - 11, s2[1] - 11, 22, 22);
      }
    }
    if (s && m.owner.kind === 'player') { // 내 미사일 마커 (유도 상실 시 회색). IIR(AIM-9X)은 발사 전 락온 유지 시간으로 시드된 lockT(발사 후 고정)를 초록→파랑으로 표시, 100%(면역)면 점멸
      let col = '#fff';
      if (m.lost) col = 'rgba(150,150,150,0.9)';
      else if (isRamStall) col = '#ff9c38'; // Meteor 인테이크 스톨(Flameout): 주황 경고
      else if (isRamMax) col = '#5ff0ff';   // Meteor 종말 풀스로틀(MAX): 청백 강조
      else if (m.hpmAttached) col = '#c9a2ff';   // XFA-33A HPM 부착 중: 보라색
      else if (m.reacq) col = '#fa0';   // 재포착 탐색 중(자체 레이더 가동, 추진 없음): 주황
      else if (m.w && m.w.manualTerminalStt && !m.illum) col = '#ffd24a'; // R-27ER: TWS 중간유도 중 (수동 STT 대기: 노란색)
      else if (m.insMode) col = '#6cf'; // MICA EM NG: INS 관성항법 예상 위치 비행 중: 하늘색
      else if (m.loal && !m.seekOn) col = '#6cf';   // LOAL 데이터링크 구간(시커 꺼짐): 하늘색, 시커 활성 후에는 IIR 색(면역 0%)
      else if (isIirAim9(m)) col = iirDwellColor(clamp(m.lockT / iirFullLockT(m), 0, 1), W);
      else if (isP2) col = '#ffb84a'; // 이중 펄스 2차 재점화: 주황금색 강조
      ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.strokeRect(s[0] - 7, s[1] - 7, 14, 14);
      if (!m.lost && isRamStall) {
        txt(ctx, 'STALL', s[0], s[1] - 10, '#ff9c38', 'center', 9);
      } else if (!m.lost && isRamMax) {
        txt(ctx, 'MAX', s[0], s[1] - 10, '#5ff0ff', 'center', 9);
      } else if (!m.lost && isP2) {
        txt(ctx, 'P2', s[0], s[1] - 10, '#ffb84a', 'center', 9);
      }
    }
  });
  for (const d of W.decoys) add(d.pos, () => {
    const s = proj(d.pos); if (!s) return;
    if (d.type === 'flare') { const g = ctx.createRadialGradient(s[0], s[1], 0, s[0], s[1], 12); g.addColorStop(0, 'rgba(255,240,180,1)'); g.addColorStop(1, 'rgba(255,120,30,0)'); ctx.fillStyle = g; ctx.fillRect(s[0] - 12, s[1] - 12, 24, 24); }
    else { ctx.fillStyle = 'rgba(235,235,235,0.5)'; ctx.fillRect(s[0] - 2, s[1] - 2, 4, 4); }
  });
  for (const f of W.fx) if (f.type !== 'railBeam' && f.type !== 'sigVapor' && f.type !== 'sigSnap' && f.type !== 'dmgSmoke' && f.type !== 'dmgFire' && f.type !== 'fireFlame' && f.type !== 'ejectChute') add(f.pos, () => {
    if (f.t < 0) return;
    const c = toCam(f.pos); if (!c || c[2] <= 0.5) return;
    const s = toScr(c), r = Math.min(200, (f.t * (f.big ? 90 : 60) + 6) * FOCAL / c[2]);
    if (!s || !(r > 0) || !Number.isFinite(r)) return;
    ctx.fillStyle = `rgba(255,${clamp(160 - f.t * 70, 0, 255) | 0},40,${Math.max(0, 0.8 - f.t * 0.4)})`; ctx.beginPath(); ctx.arc(s[0], s[1], r, 0, 7); ctx.fill();
  });
  for (const f of W.fx) if (f.type === 'ejectChute') add(f.pos, () => {
    const c = toCam(f.pos); if (!c || c[2] < 2) return;
    const s = toScr(c);
    const dur = Math.max(2, f.dur || 14);
    const fade = f.t > dur - 2.0 ? clamp((dur - f.t) / 2.0, 0, 1) : 1;
    if (fade <= 0.02) return;
    const scale = clamp((10 * FOCAL) / c[2], 3, 46);
    ctx.save();
    ctx.globalAlpha = fade;
    if (f.t < 0.7) {
      // 사출 좌석 로켓 점화 화염
      const rFlare = clamp((7 * FOCAL) / c[2], 3, 28) * (1 - f.t * 0.5);
      const g = ctx.createRadialGradient(s[0], s[1], 0, s[0], s[1], rFlare);
      g.addColorStop(0, 'rgba(255,252,225,0.98)');
      g.addColorStop(0.4, 'rgba(255,175,65,0.85)');
      g.addColorStop(1, 'rgba(255,95,20,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(s[0], s[1], rFlare, 0, Math.PI * 2); ctx.fill();
    }
    if (f.t >= 0.45) {
      const openFrac = clamp((f.t - 0.45) / 0.45, 0.2, 1);
      const canopyR = scale * openFrac;
      const canopyY = s[1] - canopyR * 1.35;
      // 산줄 (shroud lines)
      ctx.strokeStyle = 'rgba(220,228,236,0.72)';
      ctx.lineWidth = Math.max(0.7, scale * 0.06);
      ctx.beginPath();
      ctx.moveTo(s[0], s[1]); ctx.lineTo(s[0] - canopyR * 0.88, canopyY);
      ctx.moveTo(s[0], s[1]); ctx.lineTo(s[0] + canopyR * 0.88, canopyY);
      ctx.moveTo(s[0], s[1]); ctx.lineTo(s[0] - canopyR * 0.35, canopyY - canopyR * 0.12);
      ctx.moveTo(s[0], s[1]); ctx.lineTo(s[0] + canopyR * 0.35, canopyY - canopyR * 0.12);
      ctx.stroke();
      // 낙하산 반구 캐노피 (아군: 오렌지/화이트 스트라이프, 적군: 크림/다크오렌지)
      ctx.fillStyle = f.ally ? '#ff7b29' : '#e6dfd0';
      ctx.beginPath();
      ctx.arc(s[0], canopyY, canopyR, Math.PI, 0, false);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = f.ally ? '#f5f7fa' : '#d65a31';
      ctx.beginPath();
      ctx.arc(s[0], canopyY, canopyR, Math.PI * 1.28, Math.PI * 1.72, false);
      ctx.lineTo(s[0], canopyY);
      ctx.closePath();
      ctx.fill();
      // 매달린 조종사 실루엣
      ctx.fillStyle = f.ally ? '#5cf' : '#2a2e35';
      const pR = Math.max(1.4, scale * 0.16);
      ctx.beginPath(); ctx.arc(s[0], s[1] + pR * 0.6, pR, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  });
  if (W.debris && W.debris.length) for (const d of W.debris) add(d.pos, () => {
    const c = toCam(d.pos); if (!c || c[2] < 2) return;
    const s = toScr(c);
    const maxLife = d.life || 7.5;
    const rad = d.radius || 7.5;
    const fade = d.t > maxLife - 1.2 ? clamp((maxLife - d.t) / 1.2, 0, 1) : 1;
    if (fade <= 0.02) return;
    ctx.save();
    // 대형 잔해 검은 연기 + 화염 궤적
    if (d.trail && d.trail.length > 1) {
      for (let i = 1; i < d.trail.length; i++) {
        const p0 = proj(d.trail[i - 1]), p1 = proj(d.trail[i]);
        if (!p0 || !p1) continue;
        const frac = i / d.trail.length;
        ctx.strokeStyle = frac > 0.72
          ? `rgba(255,140,40,${(0.68 * frac * fade).toFixed(2)})`
          : `rgba(38,40,46,${(0.55 * frac * fade).toFixed(2)})`;
        ctx.lineWidth = clamp((rad * 0.85 * frac * FOCAL) / c[2], 1.5, 18);
        ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
      }
    }
    const coreR = clamp((rad * 1.45 * FOCAL) / c[2], 2.5, 42);
    // 화염 글로우
    const g = ctx.createRadialGradient(s[0], s[1], 0, s[0], s[1], coreR * 1.85);
    g.addColorStop(0, `rgba(255,245,180,${(0.95 * fade).toFixed(2)})`);
    g.addColorStop(0.45, `rgba(255,115,28,${(0.78 * fade).toFixed(2)})`);
    g.addColorStop(1, 'rgba(140,25,10,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(s[0], s[1], coreR * 1.85, 0, Math.PI * 2); ctx.fill();
    // 회전하는 불타는 기체 파편 폴리곤
    const ang = d.t * (d.spin || 5) + (d.id || 0);
    ctx.translate(s[0], s[1]);
    ctx.rotate(ang);
    ctx.fillStyle = `rgba(32,34,38,${(0.94 * fade).toFixed(2)})`;
    ctx.strokeStyle = `rgba(255,160,65,${(0.9 * fade).toFixed(2)})`;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-coreR * 0.9, -coreR * 0.35);
    ctx.lineTo(coreR * 0.25, -coreR * 0.72);
    ctx.lineTo(coreR * 0.95, coreR * 0.1);
    ctx.lineTo(coreR * 0.15, coreR * 0.7);
    ctx.lineTo(-coreR * 0.75, coreR * 0.45);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  });
  for (const f of W.fx) if (f.type === 'dmgSmoke' || f.type === 'dmgFire') add(f.pos, () => {
    const c = toCam(f.pos); if (!c || c[2] < 2) return;
    const s = toScr(c);
    const dur = Math.max(0.15, f.dur || (f.type === 'dmgFire' ? 0.55 : 2.1));
    const frac = clamp(f.t / dur, 0, 1);
    const worldR = (f.r0 || (f.type === 'dmgFire' ? 2.2 : 3.2)) + ((f.r1 || (f.type === 'dmgFire' ? 8.5 : 22)) - (f.r0 || 2.5)) * frac;
    const scrR = clamp((worldR * FOCAL) / c[2], 1.5, 110);
    const alpha = Math.max(0, (1 - frac) * (f.type === 'dmgFire' ? 0.88 : 0.56));
    if (alpha <= 0.01) return;
    ctx.save();
    const g = ctx.createRadialGradient(s[0], s[1], 0, s[0], s[1], scrR);
    if (f.type === 'dmgFire') {
      g.addColorStop(0, `rgba(255,248,185,${alpha.toFixed(2)})`);
      g.addColorStop(0.45, `rgba(255,125,30,${(alpha * 0.85).toFixed(2)})`);
      g.addColorStop(1, 'rgba(180,30,10,0)');
    } else {
      g.addColorStop(0, `rgba(28,30,34,${alpha.toFixed(2)})`);
      g.addColorStop(0.55, `rgba(48,52,58,${(alpha * 0.65).toFixed(2)})`);
      g.addColorStop(1, 'rgba(60,64,70,0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(s[0], s[1], scrR, 0, 7); ctx.fill();
    ctx.restore();
  });
  for (const f of W.fx) if (f.type === 'fireFlame') add(f.pos, () => {
    const c = toCam(f.pos); if (!c || c[2] < 2) return;
    const s = toScr(c);
    const dur = Math.max(0.15, f.dur || 0.48);
    const frac = clamp(f.t / dur, 0, 1);
    const sc = f.scale || 1.0;
    const worldR = (1.6 + 5.8 * frac) * sc;
    const scrR = clamp((worldR * FOCAL) / c[2], 2.0, 96);
    const alpha = Math.max(0, (1 - frac) * (f.fuelCut ? 0.65 : 0.92));
    if (alpha <= 0.01) return;
    ctx.save();
    const g = ctx.createRadialGradient(s[0], s[1], 0, s[0], s[1], scrR);
    if (frac < 0.55) {
      g.addColorStop(0, `rgba(255,250,190,${alpha.toFixed(2)})`);
      g.addColorStop(0.38, `rgba(255,115,24,${(alpha * 0.90).toFixed(2)})`);
      g.addColorStop(0.75, `rgba(170,35,10,${(alpha * 0.55).toFixed(2)})`);
      g.addColorStop(1, 'rgba(30,28,28,0)');
    } else {
      g.addColorStop(0, `rgba(55,40,32,${(alpha * 0.85).toFixed(2)})`);
      g.addColorStop(0.55, `rgba(28,28,32,${(alpha * 0.65).toFixed(2)})`);
      g.addColorStop(1, 'rgba(20,20,24,0)');
    }
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(s[0], s[1], scrR, 0, 7); ctx.fill();
    ctx.restore();
  });
  for (const f of W.fx) if (f.type === 'sonicRing') add(f.pos, () => {
    const frac = clamp(f.t / Math.max(0.1, f.dur || 0.55), 0, 1);
    const alpha = Math.max(0, (1 - frac) * 0.78);
    if (alpha <= 0.01) return;
    const rad = 7 + frac * 34;
    const dirN = V.norm(f.dir || [0, 0, 1]);
    const refU = Math.abs(dirN[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const rV = V.norm(V.cross(refU, dirN));
    const uV = V.cross(dirN, rV);
    const pts = [];
    const segs = 20;
    for (let i = 0; i <= segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      const wp = V.add(f.pos, V.add(V.mul(rV, Math.cos(ang) * rad), V.mul(uV, Math.sin(ang) * rad)));
      const sp = proj(wp);
      if (sp) pts.push(sp);
    }
    if (pts.length < 4) return;
    ctx.save();
    ctx.strokeStyle = `rgba(235, 248, 255, ${alpha.toFixed(2)})`;
    ctx.lineWidth = Math.max(1.2, 4.5 * (1 - frac));
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  });
  for (const f of W.fx) if (f.type === 'sigVapor' || f.type === 'sigSnap') add(f.pos, () => {
    const c = toCam(f.pos); if (!c || c[2] < 2) return;
    const s = toScr(c);
    const frac = clamp(f.t / Math.max(0.1, f.dur || 0.75), 0, 1);
    const worldR = (f.r0 || 4) + ((f.r1 || 26) - (f.r0 || 4)) * frac;
    const scrR = clamp((worldR * FOCAL) / c[2], 1.5, 160);
    const alpha = Math.max(0, (1 - frac) * (f.type === 'sigSnap' ? 0.85 : 0.48));
    if (alpha <= 0.01) return;
    ctx.save();
    if (f.type === 'sigVapor') {
      const g = ctx.createRadialGradient(s[0], s[1], 0, s[0], s[1], scrR);
      g.addColorStop(0, `rgba(242,248,255,${alpha.toFixed(2)})`);
      g.addColorStop(0.55, `rgba(218,232,248,${(alpha * 0.55).toFixed(2)})`);
      g.addColorStop(1, 'rgba(200,220,245,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(s[0], s[1], scrR, 0, 7); ctx.fill();
    } else {
      const snapC = f.col || [150, 238, 255];   // HPM 마이크로파탄 기폭 링은 보라 / 흰색(f.col)
      ctx.strokeStyle = `rgba(${snapC[0]},${snapC[1]},${snapC[2]},${alpha.toFixed(2)})`;
      ctx.lineWidth = Math.max(1.2, 4.2 * (1 - frac));
      ctx.beginPath(); ctx.arc(s[0], s[1], scrR, 0, 7); ctx.stroke();
      ctx.strokeStyle = `rgba(255,255,255,${(alpha * 0.75).toFixed(2)})`;
      ctx.lineWidth = Math.max(0.8, 1.8 * (1 - frac));
      ctx.beginPath(); ctx.arc(s[0], s[1], scrR * 0.72, 0, 7); ctx.stroke();
    }
    ctx.restore();
  });
  for (const b of W.bullets) {
    const isLaser = !!(b.isPlsl || b.isPulseLaser);
    const streak = isLaser ? (b.isPlsl ? -0.042 : -0.055) : -(b.streakSec || 0.03);
    const s = proj(b.pos), s2 = proj(V.madd(b.pos, b.vel, streak));
    if (s && s2) {
      if (isLaser) {
        ctx.strokeStyle = b.side === 0 ? 'rgba(40, 235, 255, 0.52)' : 'rgba(85, 255, 255, 0.45)';
        ctx.lineWidth = b.isPlsl ? 5.6 : 4.8;
        ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s2[0], s2[1]); ctx.stroke();
        ctx.strokeStyle = b.side === 0 ? '#e6ffff' : '#88ffff';
        ctx.lineWidth = b.isPlsl ? 2.2 : 2.0;
        ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s2[0], s2[1]); ctx.stroke();
      } else if (b.isTracer === false) {
        ctx.save();
        ctx.globalAlpha = b.nonTracerAlpha != null ? b.nonTracerAlpha : 0.24;
        ctx.strokeStyle = b.side === 0 ? '#e5dec8' : '#d8b09a';
        ctx.lineWidth = b.nonTracerPx || 0.95;
        ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s2[0], s2[1]); ctx.stroke();
        ctx.restore();
      } else {
        const wPx = b.widthPx || (b.isDu ? 2.8 : 1.5);
        ctx.strokeStyle = b.tracerCol || (b.side === 0 ? (b.isDu ? '#ff7830' : '#ffe36a') : '#ff9a6a');
        ctx.lineWidth = wPx;
        ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s2[0], s2[1]); ctx.stroke();
        if (wPx >= 2.0) {
          ctx.strokeStyle = b.coreCol || '#fffbe0';
          ctx.lineWidth = Math.max(0.85, wPx * 0.44);
          ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s2[0], s2[1]); ctx.stroke();
        }
      }
    }
  }
  if (W.muzzleFlashes && W.muzzleFlashes.length) {
    for (const mf of W.muzzleFlashes) {
      const own = mf.owner;
      let fPos = mf.pos;
      if (own && own.alive && own.pos && mf.localOff) {
        const rv = own.r || [1, 0, 0], uv = own.u || [0, 1, 0], fv = own.f || [0, 0, 1], lo = mf.localOff;
        fPos = [
          own.pos[0] + rv[0] * lo[0] + uv[0] * lo[1] + fv[0] * lo[2],
          own.pos[1] + rv[1] * lo[0] + uv[1] * lo[1] + fv[1] * lo[2],
          own.pos[2] + rv[2] * lo[0] + uv[2] * lo[1] + fv[2] * lo[2],
        ];
      }
      const c = toCam(fPos);
      if (!c || c[2] < 1.2) continue;
      const s = toScr(c);
      const frac = clamp(mf.t / Math.max(0.02, mf.dur || 0.055), 0, 1);
      const alpha = Math.max(0, 1 - frac);
      const scrR = clamp(((1.25 * (mf.scale || 1.0)) * FOCAL) / c[2], 3, 28) * (0.65 + 0.55 * alpha);
      ctx.save();
      ctx.globalAlpha = alpha * 0.92;
      const g = ctx.createRadialGradient(s[0], s[1], 0, s[0], s[1], scrR);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, mf.col || '#ffd866');
      g.addColorStop(1, 'rgba(255,140,20,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(s[0], s[1], scrR, 0, 7); ctx.fill();
      ctx.restore();
    }
  }
  // Su-57 DIRCM 붉은 레이저 빔 렌더링 (기체 -> 적 IR/IIR 미사일)
  for (const unit of [P, ...W.escorts]) {
    if (unit && unit.alive && unit.dircmTgt && unit.dircmTgt.alive) {
      const mTgt = unit.dircmTgt;
      add(mTgt.pos, () => {
        const origPos = V.madd(unit.pos, unit.u, 0.9);
        const s0 = proj(origPos), s1 = proj(mTgt.pos);
        if (!s0 || !s1) return;
        ctx.save();
        // 외곽 붉은 글로우 빔 + 중심 코어 레이저 + 미사일 시커 위 레이저 스팟
        ctx.strokeStyle = 'rgba(255, 35, 35, 0.45)';
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 90, 90, 0.95)';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        const g = ctx.createRadialGradient(s1[0], s1[1], 1, s1[0], s1[1], 14);
        g.addColorStop(0, 'rgba(255, 220, 220, 1)');
        g.addColorStop(0.4, 'rgba(255, 40, 40, 0.9)');
        g.addColorStop(1, 'rgba(255, 0, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(s1[0], s1[1], 14, 0, 7); ctx.fill();
        if (unit.kind === 'player') {
          const dSpec = (unit.ac && unit.ac.dircmSpec) || (typeof DIRCM !== 'undefined' ? DIRCM : { maxT: 1.5, name: 'DIRCM' });
          const pct = Math.min(100, Math.round(((unit.dircmTime || 0) / (dSpec.maxT || 1.5)) * 100));
          txt(ctx, `${dSpec.name ? dSpec.name.split(' ')[0].toUpperCase() : 'DIRCM'} LASER ${pct}%`, s1[0], s1[1] - 16, '#ff4a4a', 'center', 12);
        }
        ctx.restore();
      });
    }
  }
  // EML 레일건 조준 레이저(5초 차징 중 붉은 빛) 및 플레이어 0번 슬롯 선택 시 리드 조준선 렌더링
  for (const unit of [P, ...W.escorts]) {
    if (!unit || !unit.alive || !unit.rg) continue;
    const isCharging = unit.rg.state === 'CHARGE' || unit.rg.state === 'PCHARGE';
    const hasRgUnit = !!(unit.hasRailgun || (unit.ac && unit.ac.hasRailgun));
    const hasReadyRg = Array.isArray(unit.rg.chargeCds) ? unit.rg.chargeCds.some((c) => c <= 0) : (unit.rg.cd <= 0);
    const isPlayerAim = unit.kind === 'player' && unit.wsel === 0 && hasRgUnit && hasReadyRg;
    if (isCharging || isPlayerAim) {
      const rSpec = (typeof getRailgunSpec === 'function') ? getRailgunSpec(unit) : RAILGUN;
      const rgAimTgt = (typeof getRailgunTarget === 'function') ? getRailgunTarget(W, P, rSpec) : sttLockedTarget(P);
      const aimDir = isCharging ? unit.rg.aimDir : (rgAimTgt ? calcRailgunAimDir(P, rgAimTgt) : P.f);
      const rgAc = unit.ac || (unit.ace && typeof AIRCRAFT !== 'undefined' ? AIRCRAFT[unit.ace] : null);
      const rgProf = (typeof getWeaponMountProfile === 'function' && rgAc) ? getWeaponMountProfile(rgAc) : null;
      const rv = unit.r || [1, 0, 0], uv = unit.u || [0, 1, 0], fv = unit.f || [0, 0, 1];
      let p0;
      if (rgProf && rgProf.railgunBarrels && rgProf.railgunBarrels.length >= 2) {
        const b = (unit.rg.barrelSide || -1) < 0 ? rgProf.railgunBarrels[0] : rgProf.railgunBarrels[1];
        p0 = [unit.pos[0] + rv[0] * b[0] + uv[0] * b[1] + fv[0] * b[2], unit.pos[1] + rv[1] * b[0] + uv[1] * b[1] + fv[1] * b[2], unit.pos[2] + rv[2] * b[0] + uv[2] * b[1] + fv[2] * b[2]];
      } else if (rgProf && rgProf.railgunPos) {
        const b = rgProf.railgunPos;
        p0 = [unit.pos[0] + rv[0] * b[0] + uv[0] * b[1] + fv[0] * b[2], unit.pos[1] + rv[1] * b[0] + uv[1] * b[1] + fv[1] * b[2], unit.pos[2] + rv[2] * b[0] + uv[2] * b[1] + fv[2] * b[2]];
      } else {
        p0 = V.madd(unit.pos, fv, 9);
        if (rSpec.twinBarrels && rSpec.barrelOffset) p0 = V.madd(p0, rv, (unit.rg.barrelSide || -1) * rSpec.barrelOffset);
      }
      const p1 = V.madd(p0, aimDir, rSpec.range);
      add(p0, () => {
        const cp = clipBeam2D(p0, p1);
        if (!cp) return;
        const s0 = cp[0], s1 = cp[1];
        ctx.save();
        ctx.strokeStyle = isCharging ? 'rgba(255, 25, 25, 0.58)' : 'rgba(110, 220, 255, 0.35)';
        ctx.lineWidth = isCharging ? 6 : 2;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        if (isCharging) {
          ctx.strokeStyle = 'rgba(255, 175, 175, 0.95)';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        }
        ctx.restore();
      });
    }
  }
  // XFA-27 Rail 헬리오스 EML 쌍탄 (교차점까지 비행 중인 탄체 + 짧은 궤적)
  for (const hs of (W.heliosShells || [])) {
    for (const s of hs.shells) {
      if (!s.alive) continue;
      add(s.pos, () => {
        const a = proj(s.pos);
        if (!a) return;
        ctx.save();
        if (s.trail && s.trail.length > 1) {
          ctx.strokeStyle = 'rgba(255, 180, 70, 0.55)'; ctx.lineWidth = 2.2; ctx.beginPath();
          let first = true;
          for (const p of [...s.trail, s.pos]) { const q = proj(p); if (!q) { first = true; continue; } if (first) { ctx.moveTo(q[0], q[1]); first = false; } else ctx.lineTo(q[0], q[1]); }
          ctx.stroke();
        }
        ctx.fillStyle = '#fff3d0'; ctx.beginPath(); ctx.arc(a[0], a[1], 3.2, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(255, 170, 60, 0.85)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.arc(a[0], a[1], 6, 0, 7); ctx.stroke();
        ctx.restore();
      });
    }
  }
  for (const f of W.fx) {
    if (f.type !== 'railBeam') continue;
    add(f.p0, () => drawRailgunBeam3D(ctx, f));
    if (f.impactPts && f.impactPts.length) {
      const pal = RAILGUN_PALETTES[f.palette] || RAILGUN_PALETTES.eml_cyan;
      for (let i = 0; i < f.impactPts.length; i++) {
        const imp = f.impactPts[i];
        if (!imp || !imp.pos) continue;
        add(imp.pos, () => drawRailgunImpactStarburst(ctx, imp, f.t, pal, (f.seed || 17) + i * 31));
      }
    }
  }
  if (W.nukeWave) {
    const nw = W.nukeWave;
    add(nw.pos, () => drawNukeBlastWave(ctx, nw));
  }
  items.sort((a, b) => b[0] - a[0]);
  for (const g of W.ground) if (g.kind === 'sam' && isTargetVisibleFromPos(CAM.pos, g.pos, 12)) drawGroundPad(ctx, g); // 묶음(SAM 기준 ±70m) 지표 패치: 표적 모델 전에
  for (const it of items) it[1]();
}

const RAILGUN_PALETTES = {
  eml_cyan: {
    core: [255, 255, 255], mid: [115, 228, 255], outer: [38, 148, 255],
    ring: [222, 246, 255], ringRim: [78, 128, 168], smoke: [188, 220, 242], burst: [152, 236, 255],
  },
  cfa_gold: {
    core: [255, 255, 252], mid: [255, 228, 152], outer: [255, 162, 58],
    ring: [250, 244, 232], ringRim: [118, 108, 96], smoke: [232, 224, 212], burst: [255, 214, 118],
  },
  cordium_orange: {
    core: [255, 246, 230], mid: [255, 134, 38], outer: [248, 46, 18],
    ring: [255, 198, 138], ringRim: [152, 46, 22], smoke: [238, 152, 112], burst: [255, 118, 30],
  },
  naval_blue: {
    core: [255, 255, 255], mid: [92, 196, 255], outer: [26, 102, 255],
    ring: [204, 236, 255], ringRim: [64, 106, 148], smoke: [176, 208, 236], burst: [116, 212, 255],
  },
  xanxus_amber: {
    core: [255, 250, 238], mid: [255, 180, 68], outer: [232, 92, 22],
    ring: [255, 226, 180], ringRim: [118, 88, 66], smoke: [218, 198, 174], burst: [255, 166, 54],
  },
  chandelier_icegold: {
    core: [255, 255, 255], mid: [255, 222, 136], outer: [88, 198, 255],
    ring: [234, 246, 255], ringRim: [112, 134, 156], smoke: [214, 230, 242], burst: [255, 208, 116],
  },
  stonehenge_hyper: {
    core: [255, 255, 255], mid: [148, 236, 255], outer: [48, 162, 255],
    ring: [240, 248, 255], ringRim: [164, 156, 142], smoke: [220, 226, 234], burst: [178, 242, 255],
  },
};

function rgRgba(c, a) {
  return `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;
}

function traceRailgunRing3D(ctx, center, perpU, perpV, radius, segs) {
  let pen = false;
  let drawn = 0;
  ctx.beginPath();
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const ca = Math.cos(a) * radius, sa = Math.sin(a) * radius;
    const wp = [
      center[0] + perpU[0] * ca + perpV[0] * sa,
      center[1] + perpU[1] * ca + perpV[1] * sa,
      center[2] + perpU[2] * ca + perpV[2] * sa,
    ];
    const cam = toCam(wp);
    if (cam[2] < 1.5) { pen = false; continue; }
    const sc = toScr(cam);
    if (sc[0] < -400 || sc[0] > VW + 400 || sc[1] < -400 || sc[1] > VH + 400) {
      if (pen) { ctx.lineTo(sc[0], sc[1]); drawn++; }
      pen = false;
      continue;
    }
    if (pen) { ctx.lineTo(sc[0], sc[1]); drawn++; }
    else ctx.moveTo(sc[0], sc[1]);
    pen = true;
  }
  return drawn > 0;
}

function drawRailgunBeam3D(ctx, f) {
  const t = f.t || 0;
  const dur = f.dur || 2.0;
  if (t >= dur) return;
  const s = f.scale || (f.widthMul ? f.widthMul * 1.4 : 1.0);
  const pal = RAILGUN_PALETTES[f.palette] || RAILGUN_PALETTES.eml_cyan;
  const seed = f.seed || 17;
  const p0 = f.p0, p1 = f.p1;
  let dir = f.dir, perpU = f.perpU, perpV = f.perpV, len = f.len;
  if (!dir || !perpU || !perpV) {
    const dVec = V.sub(p1, p0);
    len = V.len(dVec);
    dir = len > 1e-4 ? V.mul(dVec, 1 / len) : [0, 0, 1];
    const refUp = Math.abs(dir[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    perpU = V.norm(V.cross(refUp, dir));
    perpV = V.cross(dir, perpU);
  }
  const pScale = Math.pow(s, 0.78);
  const rScale = Math.pow(s, 1.2);

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // [Layer 4] 잔류 이온화 연기 / 코디움 8초 피해 궤적 (섬광이 사라진 뒤에도 dur까지 부드럽게 잔류)
  const smokeFade = Math.min(1, t / 0.12) * Math.pow(Math.max(0, 1 - t / dur), f.cordiumTrail ? 0.68 : 1.32);
  if (smokeFade > 0.015) {
    const smokeLen = f.cordiumTrail ? Math.min(len || 18000, 18000) : Math.min(len || 4000, 1800 * rScale);
    const pSmokeEnd = V.madd(p0, dir, smokeLen);
    const cpSmoke = clipBeam2D(p0, pSmokeEnd);
    if (cpSmoke) {
      const s0 = cpSmoke[0], s1 = cpSmoke[1];
      if (f.cordiumTrail) {
        const pulse = 0.78 + 0.22 * Math.sin(t * 7.5 + seed);
        const wOuter = Math.min(68, (18 + t * 2.4) * pScale);
        ctx.strokeStyle = rgRgba(pal.outer, smokeFade * 0.44 * pulse);
        ctx.lineWidth = Math.max(4, wOuter);
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();

        ctx.strokeStyle = rgRgba(pal.mid, smokeFade * 0.56 * pulse);
        ctx.lineWidth = Math.max(2.5, wOuter * 0.46);
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();

        ctx.strokeStyle = rgRgba(pal.core, smokeFade * 0.36);
        ctx.lineWidth = Math.max(1.2, wOuter * 0.16);
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
      } else {
        const sw = Math.min(54, (5.5 + t * 11.5) * pScale);
        ctx.strokeStyle = rgRgba(pal.smoke, smokeFade * 0.24);
        ctx.lineWidth = Math.max(1.5, sw);
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();

        ctx.strokeStyle = rgRgba(pal.ring, smokeFade * 0.14);
        ctx.lineWidth = Math.max(1, sw * 0.45);
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
      }
    }

    const puffDists = [2.5, 9, 20, 38, 65, 105, 165, 250, 380, 560, 820];
    for (let i = 0; i < puffDists.length; i++) {
      const dist = puffDists[i] * rScale;
      if (dist > (len || 4000)) break;
      const drift = t * (1.1 + (i % 3) * 0.55) * rScale;
      const ang = seed * 0.37 + i * 2.13;
      const wp = [
        p0[0] + dir[0] * dist + (perpU[0] * Math.cos(ang) + perpV[0] * Math.sin(ang)) * drift,
        p0[1] + dir[1] * dist + (perpU[1] * Math.cos(ang) + perpV[1] * Math.sin(ang)) * drift + t * 1.4 * rScale,
        p0[2] + dir[2] * dist + (perpU[2] * Math.cos(ang) + perpV[2] * Math.sin(ang)) * drift,
      ];
      const cam = toCam(wp);
      if (cam[2] < 2.5) continue;
      const sc = toScr(cam);
      if (sc[0] < -160 || sc[0] > VW + 160 || sc[1] < -160 || sc[1] > VH + 160) continue;
      const worldR = (1.6 + t * 3.4 + i * 0.35) * rScale;
      const rPx = Math.max(2.5, Math.min(125, (worldR / cam[2]) * FOCAL));
      const pAlpha = smokeFade * (0.28 - i * 0.014);
      if (pAlpha <= 0.01) continue;
      const g = ctx.createRadialGradient(sc[0], sc[1], rPx * 0.1, sc[0], sc[1], rPx);
      g.addColorStop(0, rgRgba(pal.smoke, pAlpha));
      g.addColorStop(0.55, rgRgba(pal.ringRim, pAlpha * 0.45));
      g.addColorStop(1, rgRgba(pal.smoke, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sc[0], sc[1], rPx, 0, Math.PI * 2); ctx.fill();
    }
  }

  // [Layer 3] 초고속 플라즈마 빔 코어 + 외곽 글로우 + 포구 아크 스파크
  const beamDur = 0.56 + Math.min(0.32, s * 0.06);
  if (t < beamDur) {
    const beamA = Math.pow(Math.max(0, 1 - t / beamDur), 1.45);
    const cp = clipBeam2D(p0, p1);
    if (cp) {
      const s0 = cp[0], s1 = cp[1];
      ctx.strokeStyle = rgRgba(pal.outer, beamA * 0.34);
      ctx.lineWidth = Math.max(2, Math.min(68, 22 * pScale * beamA));
      ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();

      ctx.strokeStyle = rgRgba(pal.mid, beamA * 0.74);
      ctx.lineWidth = Math.max(1.5, Math.min(34, 10.5 * pScale * beamA));
      ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();

      ctx.strokeStyle = rgRgba(pal.core, Math.min(1, beamA * 1.15));
      ctx.lineWidth = Math.max(1, Math.min(14, 3.8 * pScale * beamA));
      ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
    }

    // 포구 전방 초고에너지 전자기 아크 지글 (발사 직후 0.26초)
    if (t < 0.26) {
      const arcA = (1 - t / 0.26) * 0.72;
      const arcMaxD = Math.min(len || 2000, 150 * rScale);
      ctx.strokeStyle = rgRgba(pal.mid, arcA);
      ctx.lineWidth = Math.max(1, 1.8 * Math.min(2.4, pScale));
      for (let strand = 0; strand < 2; strand++) {
        let pen = false;
        ctx.beginPath();
        for (let k = 0; k <= 7; k++) {
          const frac = k / 7;
          const dist = frac * arcMaxD;
          const env = Math.sin(frac * Math.PI);
          const ang = seed * 0.7 + strand * 3.1 + k * 2.4 + t * 28;
          const rad = (0.7 + (k % 2) * 0.9) * rScale * env;
          const wp = [
            p0[0] + dir[0] * dist + (perpU[0] * Math.cos(ang) + perpV[0] * Math.sin(ang)) * rad,
            p0[1] + dir[1] * dist + (perpU[1] * Math.cos(ang) + perpV[1] * Math.sin(ang)) * rad,
            p0[2] + dir[2] * dist + (perpU[2] * Math.cos(ang) + perpV[2] * Math.sin(ang)) * rad,
          ];
          const cam = toCam(wp);
          if (cam[2] < 1.5) { pen = false; continue; }
          const sc = toScr(cam);
          if (pen) ctx.lineTo(sc[0], sc[1]); else ctx.moveTo(sc[0], sc[1]);
          pen = true;
        }
        ctx.stroke();
      }
    }
  }

  // [Layer 2] 포구 수직 3D 마하 충격파 링 + 궤적 소닉 콘덴세이션 링 (AC:AH CFA-44 시그니처 링)
  const ringDur = 0.92 + Math.min(0.45, s * 0.09);
  if (t < ringDur) {
    const ringU = Math.min(1, t / ringDur);
    const ringA = Math.pow(1 - ringU, 1.22);
    const muzzleRings = [
      // [포구 전방 오프셋 계수, 전진 속도 계수, 초기 반경, 최대 팽창 반경, 두께 배수, 진한 외곽 림 여부]
      [1.8, 12.0, 1.5, 10.5, 1.0, true],   // 메인 대형 마하 충격파 링
      [0.5, 4.5, 0.9, 6.2, 0.72, false],   // 후속 내측 고온 플라즈마 링
      [7.2, 22.0, 1.9, 7.8, 0.62, true],   // 전방 선단 압축 링
    ];
    for (let i = 0; i < muzzleRings.length; i++) {
      const mr = muzzleRings[i];
      const offD = (mr[0] + t * mr[1]) * rScale;
      const rad = (mr[2] + Math.pow(ringU, 0.54) * mr[3]) * rScale;
      const center = V.madd(p0, dir, offD);
      const camC = toCam(center);
      if (camC[2] < 1.2) continue;
      const distScale = Math.max(0.65, Math.min(2.6, (FOCAL / Math.max(30, camC[2])) * 0.08 * rScale + 0.65));
      const wMul = mr[4] * distScale * ringA;
      if (traceRailgunRing3D(ctx, center, perpU, perpV, rad, 24)) {
        if (mr[5]) {
          ctx.strokeStyle = rgRgba(pal.ringRim, ringA * 0.62);
          ctx.lineWidth = Math.max(1.5, Math.min(18, 9.2 * wMul));
          ctx.stroke();
        }
        ctx.strokeStyle = rgRgba(pal.ring, ringA * 0.88);
        ctx.lineWidth = Math.max(1.1, Math.min(11, 5.0 * wMul));
        ctx.stroke();

        ctx.strokeStyle = rgRgba(i === 1 ? pal.core : pal.mid, ringA * 0.72);
        ctx.lineWidth = Math.max(0.8, Math.min(5, 2.0 * wMul));
        ctx.stroke();
      }
    }

    // 탄도상 이격 소닉 링 (초고속 탄자 통과 압축파)
    const downDists = [28, 72, 148, 270];
    const downDur = 0.68 + Math.min(0.32, s * 0.06);
    for (let i = 0; i < downDists.length; i++) {
      const d = downDists[i] * rScale;
      if (d > (len || 4000)) break;
      const tl = t - i * 0.022;
      if (tl <= 0 || tl >= downDur) continue;
      const du = tl / downDur;
      const da = Math.pow(1 - du, 1.35) * (0.68 - i * 0.1);
      if (da <= 0.02) continue;
      const rad = (1.1 + Math.pow(du, 0.56) * (4.8 + i * 1.15)) * rScale;
      const center = V.madd(p0, dir, d);
      if (traceRailgunRing3D(ctx, center, perpU, perpV, rad, 20)) {
        ctx.strokeStyle = rgRgba(pal.ringRim, da * 0.48);
        ctx.lineWidth = Math.max(1, Math.min(10, 4.8 * pScale * da));
        ctx.stroke();
        ctx.strokeStyle = rgRgba(pal.ring, da * 0.8);
        ctx.lineWidth = Math.max(0.8, Math.min(5.5, 2.2 * pScale * da));
        ctx.stroke();
      }
    }
  }

  // [Layer 1] 포구 플라즈마 섬광 & 방사형 스파이크 (발사 직후 0.45초)
  const flashDur = 0.38 + Math.min(0.20, s * 0.045);
  if (t < flashDur) {
    const cam0 = toCam(p0);
    if (cam0[2] >= 1.5) {
      const s0 = toScr(cam0);
      if (s0[0] >= -260 && s0[0] <= VW + 260 && s0[1] >= -260 && s0[1] <= VH + 260) {
        const fu = t / flashDur;
        const fa = Math.pow(1 - fu, 1.55);
        const worldR = (5.2 + fu * 4.0) * rScale;
        const flashR = Math.max(10, Math.min(240, (worldR / cam0[2]) * FOCAL));

        const g = ctx.createRadialGradient(s0[0], s0[1], 0, s0[0], s0[1], flashR);
        g.addColorStop(0, rgRgba(pal.core, fa));
        g.addColorStop(0.28, rgRgba(pal.mid, fa * 0.85));
        g.addColorStop(0.65, rgRgba(pal.outer, fa * 0.38));
        g.addColorStop(1, rgRgba(pal.outer, 0));
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(s0[0], s0[1], flashR, 0, Math.PI * 2); ctx.fill();

        // 8방향 테이퍼드 포구 플라즈마 스파이크
        const rays = 8;
        for (let i = 0; i < rays; i++) {
          const ang = (i / rays) * Math.PI * 2 + seed * 0.19;
          const rLen = flashR * ((i % 2 === 0 ? 1.55 : 1.05) + Math.sin(seed + i * 1.9) * 0.22);
          const halfW = Math.max(1.2, flashR * (i % 2 === 0 ? 0.12 : 0.07));
          const ca = Math.cos(ang), sa = Math.sin(ang);
          ctx.fillStyle = rgRgba(i % 2 === 0 ? pal.core : pal.mid, fa * 0.78);
          ctx.beginPath();
          ctx.moveTo(s0[0] - sa * halfW, s0[1] + ca * halfW);
          ctx.lineTo(s0[0] + ca * rLen, s0[1] + sa * rLen);
          ctx.lineTo(s0[0] + sa * halfW, s0[1] - ca * halfW);
          ctx.closePath();
          ctx.fill();
        }
      }
    }
  }

  ctx.restore();
}

function drawRailgunImpactStarburst(ctx, imp, t, pal, seed) {
  const is = imp.scale || 1.0;
  const bigMul = imp.big ? 1.28 : 0.80;
  const impDur = 0.82 + Math.min(0.38, is * 0.08);
  if (t < 0 || t >= impDur) return;

  const ci = toCam(imp.pos);
  if (ci[2] < 1.5) return;
  const si = toScr(ci);
  if (si[0] < -360 || si[0] > VW + 360 || si[1] < -360 || si[1] > VH + 360) return;

  const u = t / impDur;
  const impA = Math.pow(1 - u, 1.32);
  const worldR = 11.5 * is * bigMul * (0.42 + Math.pow(u, 0.45) * 1.25);
  const baseR = Math.max(16, Math.min(320, (worldR / ci[2]) * FOCAL));

  ctx.save();

  // 1) 중심 방사형 플라즈마 블룸
  const g = ctx.createRadialGradient(si[0], si[1], 0, si[0], si[1], baseR * 1.35);
  g.addColorStop(0, rgRgba(pal.core, impA));
  g.addColorStop(0.24, rgRgba(pal.burst, impA * 0.88));
  g.addColorStop(0.60, rgRgba(pal.outer, impA * 0.42));
  g.addColorStop(1, rgRgba(pal.outer, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(si[0], si[1], baseR * 1.35, 0, Math.PI * 2); ctx.fill();

  // 2) 10방향 테이퍼드 스타버스트 충격파 광선 (AC:AH 탄착 폭발 연출)
  const rayCnt = 10;
  for (let i = 0; i < rayCnt; i++) {
    const ang = (i / rayCnt) * Math.PI * 2 + seed * 0.13 + Math.sin(seed + i * 2.7) * 0.18;
    const isLong = i % 2 === 0;
    const rayLen = baseR * ((isLong ? 2.15 : 1.35) + Math.cos(seed + i * 1.7) * 0.28) * (0.55 + Math.pow(u, 0.38) * 0.65);
    const halfW = Math.max(1.5, baseR * (isLong ? 0.14 : 0.085) * (1 - u * 0.45));
    const ca = Math.cos(ang), sa = Math.sin(ang);

    ctx.fillStyle = rgRgba(pal.burst, impA * (isLong ? 0.72 : 0.54));
    ctx.beginPath();
    ctx.moveTo(si[0] - sa * halfW, si[1] + ca * halfW);
    ctx.lineTo(si[0] + ca * rayLen, si[1] + sa * rayLen);
    ctx.lineTo(si[0] + sa * halfW, si[1] - ca * halfW);
    ctx.closePath();
    ctx.fill();

    if (isLong && u < 0.65) {
      const innerA = impA * (1 - u / 0.65);
      ctx.fillStyle = rgRgba(pal.core, innerA * 0.9);
      ctx.beginPath();
      ctx.moveTo(si[0] - sa * halfW * 0.45, si[1] + ca * halfW * 0.45);
      ctx.lineTo(si[0] + ca * rayLen * 0.72, si[1] + sa * rayLen * 0.72);
      ctx.lineTo(si[0] + sa * halfW * 0.45, si[1] - ca * halfW * 0.45);
      ctx.closePath();
      ctx.fill();
    }
  }

  // 3) 탄착 팽창 충격파 링
  const ringR = baseR * (0.52 + u * 1.15);
  ctx.strokeStyle = rgRgba(pal.ringRim, impA * 0.45);
  ctx.lineWidth = Math.max(1.5, baseR * 0.085 * impA);
  ctx.beginPath(); ctx.arc(si[0], si[1], ringR, 0, Math.PI * 2); ctx.stroke();

  ctx.strokeStyle = rgRgba(pal.ring, impA * 0.82);
  ctx.lineWidth = Math.max(1, baseR * 0.042 * impA);
  ctx.beginPath(); ctx.arc(si[0], si[1], ringR, 0, Math.PI * 2); ctx.stroke();

  // 4) 직격 백열 코어 플래시
  if (u < 0.35) {
    const coreA = 1 - u / 0.35;
    ctx.fillStyle = rgRgba(pal.core, coreA);
    ctx.beginPath(); ctx.arc(si[0], si[1], Math.max(4, baseR * 0.32 * coreA), 0, Math.PI * 2); ctx.fill();
  }

  ctx.restore();
}

function drawNukeBlastWave(ctx, nw) {
  const s = proj([nw.pos[0], nw.pos[1] + 120, nw.pos[2]]);
  ctx.save();
  // 지면 충격파 링 (투영 다각형)
  for (const [rad, col, lw] of [[nw.r, 'rgba(255, 95, 40, 0.85)', 3.5], [Math.min(nw.r, nw.lethalR), 'rgba(255, 230, 140, 0.7)', 2.0]]) {
    ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath();
    let pen = false;
    for (let i = 0; i <= 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      const p = proj([nw.pos[0] + Math.cos(a) * rad, nw.pos[1] + 40, nw.pos[2] + Math.sin(a) * rad]);
      if (!p) { pen = false; continue; }
      pen ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]);
      pen = true;
    }
    ctx.stroke();
  }
  if (s) {
    const c = toCam(nw.pos);
    const scrR = Math.min(VW * 0.9, (nw.r * FOCAL) / Math.max(c[2], 100));
    const g = ctx.createRadialGradient(s[0], s[1], scrR * 0.05, s[0], s[1], Math.max(40, scrR));
    g.addColorStop(0, 'rgba(255, 255, 240, 0.95)');
    g.addColorStop(0.35, 'rgba(255, 140, 40, 0.75)');
    g.addColorStop(0.75, 'rgba(220, 40, 20, 0.45)');
    g.addColorStop(1, 'rgba(80, 10, 5, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(s[0], s[1], Math.max(40, scrR), 0, 7); ctx.fill();
  }
  ctx.restore();
}

function drawEnemy(ctx, e, col, sc, model) {
  const c = toCam(e.pos), px = (sc[0] * 10 * FOCAL) / c[2];
  if (px < 5) { const s = toScr(c); ctx.fillStyle = 'rgba(30,30,30,0.9)'; ctx.fillRect(s[0] - 1.5, s[1] - 1.5, 3, 3); return; }
  drawAc(ctx, e, col, sc, c[2], model);
}

function drawBlock(ctx, base, hw, h, hd, yaw, col, fog) {
  const c = Math.cos(yaw), s = Math.sin(yaw), P = (x, y, z) => [base[0] + x * c + z * s, base[1] + y, base[2] - x * s + z * c];
  const faces = [
    [[-hw, 0, -hd], [hw, 0, -hd], [hw, h, -hd], [-hw, h, -hd], 0.7], [[-hw, 0, hd], [hw, 0, hd], [hw, h, hd], [-hw, h, hd], 0.8],
    [[-hw, 0, -hd], [-hw, 0, hd], [-hw, h, hd], [-hw, h, -hd], 0.55], [[hw, 0, -hd], [hw, 0, hd], [hw, h, hd], [hw, h, -hd], 0.62],
    [[-hw, h, -hd], [hw, h, -hd], [hw, h, hd], [-hw, h, hd], 1.0],
  ];
  for (const f of faces) poly(ctx, f.slice(0, 4).map((q) => P(q[0], q[1], q[2])), rgb(col, f[4], fog), 'rgba(20,20,20,0.5)');
}

function drawGround(ctx, g) {
  const base = [g.pos[0], g.pos[1] - 2, g.pos[2]], d = V.dist(CAM.pos, base), fog = Math.min(0.7, d / 90000), yaw = g.kind === 'ship' ? 0 : (g.id * 1.7) % 6.28;
  const c = Math.cos(yaw), s = Math.sin(yaw), L = (x, y, z) => [base[0] + x * c + z * s, base[1] + y, base[2] - x * s + z * c];
  if (g.kind === 'ship') {
    const hw = g.shipType === 'cvn' ? 20 : g.shipType === 'cg' ? 10 : 8;
    const hd = g.shipType === 'cvn' ? 75 : g.shipType === 'cg' ? 45 : 35;
    const h = g.shipType === 'cvn' ? 14 : 9;
    if (!g.alive) {
      drawBlock(ctx, base, hw, 3, hd, 0, [30, 32, 35], fog);
      poly(ctx, [L(-6, 2, 0), L(6, 2, 0), L(18, 90, 0), L(-18, 90, 0)], 'rgba(40,40,40,0.6)');
      return;
    }
    drawBlock(ctx, base, hw, h, hd, 0, [95, 105, 115], fog);
    drawBlock(ctx, [base[0] + (g.shipType === 'cvn' ? hw * 0.55 : 0), base[1] + h, base[2]], hw * 0.35, h * 0.9, hd * 0.25, 0, [115, 125, 135], fog);
    return;
  }
  if (g.isNukeDevice) {
    // 설치된 핵 장치: 금속 케이스 + 경고 표식 + 신관 진행에 따라 빨라지는 점멸 링
    if (!g.alive) { drawBlock(ctx, base, 3, 0.6, 3, 0, [30, 30, 32], fog); return; }
    const fuse = Math.max(0, g.fuseLeftSec || 0);
    const tNow = (typeof performance !== 'undefined' ? performance.now() / 1000 : 0);
    const blink = Math.sin(tNow * (4 + (30 - Math.min(30, fuse)) * 0.5)) > 0;
    drawBlock(ctx, base, 2.4, 2.2, 1.6, 0, [88, 94, 86], fog);
    drawBlock(ctx, [base[0], base[1] + 2.2, base[2]], 1.0, 0.7, 0.9, 0, blink ? [255, 70, 50] : [120, 30, 24], fog);
    return;
  }
  if (g.m56Shape) {
    const sh = g.m56Shape;
    const hw = sh === 'terminal' ? 58 : sh === 'concourse' ? 42 : sh === 'cargo' ? 34 : sh === 'has' ? 18 : sh === 'tower' ? 10 : sh === 'fuel' ? 16 : sh === 'parked_jet' ? 14 : 12;
    const hd = sh === 'terminal' ? 26 : sh === 'concourse' ? 14 : sh === 'cargo' ? 22 : sh === 'has' ? 22 : sh === 'tower' ? 10 : sh === 'fuel' ? 16 : sh === 'parked_jet' ? 20 : 12;
    const hh = sh === 'tower' ? 42 : sh === 'terminal' ? 20 : sh === 'concourse' ? 14 : sh === 'cargo' ? 16 : sh === 'has' ? 11 : sh === 'fuel' ? 12 : sh === 'radar' ? 18 : 6;
    if (!g.alive) {
      drawBlock(ctx, base, hw * 0.85, Math.max(2.2, hh * 0.16), hd * 0.85, 0, [28, 25, 24], fog);
      drawBlock(ctx, [base[0], base[1] + 2, base[2]], hw * 0.35, 3.2, hd * 0.35, 0, [215, 84, 28], fog);
      poly(ctx, [L(-hw * 0.32, 3, 0), L(hw * 0.32, 3, 0), L(hw * 0.85, 190, 0), L(-hw * 0.85, 190, 0)], 'rgba(32, 30, 30, 0.62)');
      return;
    }
    if (sh === 'terminal') {
      drawBlock(ctx, base, hw, hh, hd, 0, [152, 162, 174], fog);
      drawBlock(ctx, [base[0], base[1] + hh, base[2]], hw * 0.92, 4, hd * 0.85, 0, [196, 206, 218], fog);
      drawBlock(ctx, [base[0] + hw * 0.72, base[1] + 4, base[2]], hw * 0.25, hh * 0.5, hd * 0.92, 0, [92, 178, 232], fog);
    } else if (sh === 'tower') {
      drawBlock(ctx, base, 6, hh * 0.75, 6, 0, [175, 182, 190], fog);
      drawBlock(ctx, [base[0], base[1] + hh * 0.75, base[2]], 11, hh * 0.25, 11, 0, [104, 198, 242], fog);
      drawBlock(ctx, [base[0], base[1] + hh, base[2]], 12.5, 2.2, 12.5, 0, [225, 230, 236], fog);
    } else if (sh === 'concourse') {
      drawBlock(ctx, base, hw, hh, hd, 0, [138, 152, 168], fog);
      drawBlock(ctx, [base[0], base[1] + hh * 0.55, base[2]], hw * 0.95, 3.5, hd * 1.04, 0, [104, 182, 226], fog);
    } else if (sh === 'has') {
      drawBlock(ctx, base, hw, hh, hd, 0, [92, 98, 86], fog);
      drawBlock(ctx, [base[0], base[1] + hh, base[2]], hw * 0.75, 4.5, hd * 0.94, 0, [74, 80, 72], fog);
    } else if (sh === 'cargo') {
      drawBlock(ctx, base, hw, hh, hd, 0, [118, 126, 134], fog);
    } else if (sh === 'fuel') {
      for (const [ox, oz] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) {
        drawBlock(ctx, [base[0] + ox, base[1], base[2] + oz], 6.5, hh, 6.5, 0, g.m56Zone === 'CIV' ? [210, 212, 218] : [132, 136, 118], fog);
      }
    } else if (sh === 'radar') {
      drawBlock(ctx, base, 5, 12, 5, 0, [112, 118, 114], fog);
      drawBlock(ctx, [base[0], base[1] + 12, base[2]], 8, 6, 8, 0, [215, 220, 224], fog);
    } else if (sh === 'parked_jet') {
      drawBlock(ctx, [base[0], base[1] + 2, base[2]], 3.2, 4.2, 19, 0, [235, 240, 246], fog);
      drawBlock(ctx, [base[0], base[1] + 2.5, base[2] - 2], 16, 1.4, 4.5, 0, [214, 222, 232], fog);
    } else {
      drawBlock(ctx, base, 14, 2.2, 14, 0, [185, 175, 92], fog);
    }
    return;
  }
  if (!g.alive) { // 잔해 + 연기 기둥
    drawBlock(ctx, base, g.kind === 'silo' ? 9 : g.kind === 'sam' ? 4 : 2.4, g.kind === 'silo' ? 2 : 0.8, g.kind === 'silo' ? 9 : g.kind === 'sam' ? 3 : 2.4, yaw, [38, 36, 34], fog);
    poly(ctx, [L(-3, 1, 0), L(3, 1, 0), L(9, 70, 0), L(-9, 70, 0)], 'rgba(45,45,45,0.55)');
    return;
  }
  if (g.kind === 'tank') {
    drawBlock(ctx, base, 2.2, 1.2, 4.0, yaw, [92, 86, 68], fog);
    drawBlock(ctx, L(0, 1.2, -0.2), 1.6, 0.85, 1.8, yaw, [78, 72, 56], fog);
    poly(ctx, [L(-0.16, 1.7, 1.4), L(0.16, 1.7, 1.4), L(0.16, 1.85, 6.2), L(-0.16, 1.85, 6.2)], rgb([50, 48, 42], 0.9, fog), 'rgba(10,10,10,0.6)');
    return;
  } else if (g.kind === 'apc') {
    drawBlock(ctx, base, 1.8, 1.5, 3.6, yaw, [105, 98, 76], fog);
    drawBlock(ctx, L(0, 1.5, 1.1), 1.6, 0.7, 1.1, yaw, [82, 78, 62], fog);
    return;
  } else if (g.kind === 'aag') {
    drawBlock(ctx, base, 2.4, 1.1, 2.4, yaw, [84, 96, 70], fog);                       // 포대
    drawBlock(ctx, L(0, 1.1, 0), 1.2, 0.9, 1.2, yaw, [70, 80, 60], fog);               // 포탑
    for (const sx of [-0.55, 0.55]) poly(ctx, [L(sx - 0.18, 1.7, 0.6), L(sx + 0.18, 1.7, 0.6), L(sx + 0.18, 3.4, 4.2), L(sx - 0.18, 3.4, 4.2)], rgb([40, 44, 40], 0.9, fog), 'rgba(10,10,10,0.6)'); // 쌍열 포신
  } else if (g.kind === 'redtarget') {   // [테스트] 붉은 목표: 붉은 기단 + 기둥 + 밝은 캡
    drawBlock(ctx, base, 8, 2, 8, yaw, [170, 36, 36], fog);
    drawBlock(ctx, L(0, 2, 0), 2.5, 14, 2.5, yaw, [205, 50, 50], fog);
    drawBlock(ctx, L(0, 16, 0), 4, 1.2, 4, yaw, [255, 90, 70], fog);
  } else if (g.kind === 'silo') {
    drawBlock(ctx, base, 10, 2.5, 10, yaw, [92, 90, 84], fog);                         // 콘크리트 기지
    drawBlock(ctx, L(0, 2.5, 0), 6, 15, 6, yaw, [72, 70, 66], fog);                     // 사일로 본체
    drawBlock(ctx, L(0, 17.5, 0), 6.6, 1, 6.6, yaw, [60, 58, 54], fog);                 // 상단 캡
  } else {
    drawBlock(ctx, base, 3.2, 1.3, 5.5, yaw, [88, 100, 76], fog);                      // 발사차량
    for (const sx of [-1.5, 1.5]) {                                                       // 경사 발사대 + 미사일
      poly(ctx, [L(sx - 0.35, 1.3, -4), L(sx + 0.35, 1.3, -4), L(sx + 0.35, 5.4, 3), L(sx - 0.35, 5.4, 3)], rgb([62, 70, 58], 0.9, fog), 'rgba(10,10,10,0.6)');
      if (g.stock > 0) poly(ctx, [L(sx - 0.18, 1.6, -3.5), L(sx + 0.18, 1.6, -3.5), L(sx + 0.18, 5.2, 3.6), L(sx - 0.18, 5.2, 3.6)], rgb([200, 200, 196], 0.95, fog));
    }
    drawBlock(ctx, L(-5.5, 0, -2), 0.4, 4, 0.4, yaw, [70, 74, 70], fog);                // 레이더 마스트
    poly(ctx, [L(-7.5, 3.4, -2), L(-3.5, 3.4, -2), L(-3.5, 7, -2), L(-7.5, 7, -2)], g.state === 'LOCK' ? 'rgb(220,60,50)' : rgb([150, 154, 150], 0.9, fog), 'rgba(10,10,10,0.6)'); // 안테나
  }
}

function drawAlly(ctx, a) {
  if (a.kind === 'ship') {
    const base = [a.pos[0], a.pos[1], a.pos[2]], d = V.dist(CAM.pos, base), fog = Math.min(0.7, d / 90000);
    drawBlock(ctx, base, 34, 16, 460, 0, [82, 92, 105], fog);
    drawBlock(ctx, [base[0] + 22, base[1] + 16, base[2] - 60], 8, 15, 75, 0, [105, 115, 128], fog);
    return;
  }
  const base = [a.pos[0], a.pos[1] - 1.5, a.pos[2]], d = V.dist(CAM.pos, base), fog = Math.min(0.7, d / 90000), yaw = (a.id * 1.3) % 6.28;
  const c = Math.cos(yaw), s = Math.sin(yaw), L = (x, y, z) => [base[0] + x * c + z * s, base[1] + y, base[2] - x * s + z * c];
  if (!a.alive) {
    drawBlock(ctx, base, a.kind === 'tank' ? 1.8 : 1.5, 0.6, a.kind === 'tank' ? 3.2 : 2.6, yaw, [34, 33, 32], fog);
    poly(ctx, [L(-1.2, 1, 0), L(1.2, 1, 0), L(4, 40, 0), L(-4, 40, 0)], 'rgba(45,45,45,0.5)');
    return;
  }
  // render.js의 drawAlly(ctx, a) 함수 안, `if (a.kind === 'tank') {` 바로 위에 아래 4줄을 추가하세요.
  if (a.kind === 'aag') {
    drawBlock(ctx, base, 2.4, 1.1, 2.4, yaw, [64, 104, 112], fog);
    drawBlock(ctx, L(0, 1.1, 0), 1.2, 0.9, 1.2, yaw, [56, 92, 100], fog);
    for (const sx of [-0.55, 0.55]) poly(ctx, [L(sx - 0.18, 1.7, 0.6), L(sx + 0.18, 1.7, 0.6), L(sx + 0.18, 3.8, 4.2), L(sx - 0.18, 3.8, 4.2)], rgb([40, 60, 66], 0.9, fog), 'rgba(10,10,10,0.6)');
    return;
  }
  if (a.kind === 'tank') {
    drawBlock(ctx, base, 1.8, 1.0, 3.4, yaw, [64, 104, 112], fog);                    // 차체
    drawBlock(ctx, L(0, 1.0, -0.2), 1.3, 0.7, 1.5, yaw, [56, 92, 100], fog);          // 포탑
    poly(ctx, [L(-0.12, 1.5, 1.2), L(0.12, 1.5, 1.2), L(0.12, 1.6, 5.2), L(-0.12, 1.6, 5.2)], rgb([40, 60, 66], 0.9, fog), 'rgba(10,10,10,0.6)'); // 포신
  } else {
    drawBlock(ctx, base, 1.5, 1.1, 2.9, yaw, [70, 110, 116], fog);                    // 차체
    drawBlock(ctx, L(0, 1.1, 0.4), 0.8, 0.45, 0.9, yaw, [58, 94, 100], fog);          // 소형 포탑
  }
}

function drawCutsceneTrail(ctx, ca) {
  const tr = ca.trail; if (!tr || tr.length < 2) return;
  ctx.lineWidth = 2;
  for (let i = 1; i < tr.length; i++) {
    const p = proj(tr[i - 1]), q = proj(tr[i]); if (!p || !q) continue;
    ctx.strokeStyle = `rgba(235,240,245,${(0.55 * i / tr.length).toFixed(2)})`; ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
  }
}

function drawCutsceneReentry(ctx, rv) {
  const tr = rv.trail || [];
  if (tr.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < tr.length; i++) {
      const p = proj(tr[i - 1]), q = proj(tr[i]);
      if (!p || !q) continue;
      const frac = i / tr.length;
      ctx.strokeStyle = `rgba(255, ${Math.round(120 + 110 * frac)}, ${Math.round(60 + 120 * frac)}, ${(0.25 + 0.65 * frac).toFixed(2)})`;
      ctx.lineWidth = 4 + 14 * frac;
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
    }
    ctx.restore();
  }
  const s = proj(rv.pos);
  if (s) {
    const g = ctx.createRadialGradient(s[0], s[1], 2, s[0], s[1], 44);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.35, 'rgba(255, 180, 60, 0.95)');
    g.addColorStop(0.7, 'rgba(255, 60, 20, 0.65)');
    g.addColorStop(1, 'rgba(255, 20, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(s[0], s[1], 44, 0, 7); ctx.fill();
  }
}

function drawMushroomCloud(ctx, hqPos, elapsed) {
  const t = Math.max(0.05, elapsed);
  const stemH = Math.min(1350, t * 340);
  const capY = hqPos[1] + stemH;
  const capR = Math.min(680, 140 + t * 135);

  // 기둥(Stem)
  const sBase = proj(hqPos), sTop = proj([hqPos[0], capY, hqPos[2]]);
  if (sBase && sTop) {
    const stemW = Math.min(260, (95 + t * 25) * FOCAL / Math.max(200, toCam(hqPos)[2]));
    const gStem = ctx.createLinearGradient(sBase[0] - stemW, sBase[1], sBase[0] + stemW, sTop[1]);
    gStem.addColorStop(0, 'rgba(90, 35, 20, 0.88)');
    gStem.addColorStop(0.5, 'rgba(235, 110, 35, 0.92)');
    gStem.addColorStop(1, 'rgba(70, 28, 18, 0.88)');
    ctx.fillStyle = gStem;
    ctx.beginPath();
    ctx.moveTo(sBase[0] - stemW * 0.75, sBase[1]);
    ctx.lineTo(sBase[0] + stemW * 0.75, sBase[1]);
    ctx.lineTo(sTop[0] + stemW * 0.48, sTop[1]);
    ctx.lineTo(sTop[0] - stemW * 0.48, sTop[1]);
    ctx.closePath();
    ctx.fill();
  }

  // 상단 버섯구름 갓(Cap) & 중심 화구
  if (sTop) {
    const cDist = Math.max(200, toCam([hqPos[0], capY, hqPos[2]])[2]);
    const scrR = Math.min(VW * 0.55, (capR * FOCAL) / cDist);
    const gCap = ctx.createRadialGradient(sTop[0], sTop[1], scrR * 0.1, sTop[0], sTop[1], Math.max(30, scrR));
    gCap.addColorStop(0, 'rgba(255, 245, 200, 0.98)');
    gCap.addColorStop(0.4, 'rgba(255, 130, 35, 0.92)');
    gCap.addColorStop(0.75, 'rgba(130, 40, 20, 0.78)');
    gCap.addColorStop(1, 'rgba(40, 15, 10, 0)');
    ctx.fillStyle = gCap;
    ctx.beginPath();
    ctx.ellipse(sTop[0], sTop[1], Math.max(30, scrR * 1.35), Math.max(20, scrR * 0.82), 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCutsceneIcbm(ctx, ic) {
  // 1) 거대 발사 연기 기둥 (지면 ~ 미사일 하단)
  const tr = ic.trail || [];
  if (tr.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < tr.length; i++) {
      const p = proj(tr[i - 1]), q = proj(tr[i]);
      if (!p || !q) continue;
      const frac = i / tr.length;
      ctx.strokeStyle = `rgba(225, 220, 215, ${(0.35 + 0.45 * frac).toFixed(2)})`;
      ctx.lineWidth = 24 * (1 - frac * 0.55);
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
    }
    ctx.restore();
  }
  // 2) ICBM 동체 (원통형 3D 블록 + 탄두 콘)
  const pos = ic.pos;
  drawBlock(ctx, pos, 5.5, 55, 5.5, 0, [215, 220, 225], 0.15);
  drawBlock(ctx, [pos[0], pos[1] + 55, pos[2]], 3.2, 18, 3.2, 0, [60, 65, 70], 0.15);

  // 3) 1단 부스터 초대형 로켓 화염
  const s = proj(pos);
  if (s) {
    const g = ctx.createRadialGradient(s[0], s[1] + 18, 2, s[0], s[1] + 28, 52);
    g.addColorStop(0, 'rgba(255, 255, 230, 1)');
    g.addColorStop(0.35, 'rgba(255, 165, 40, 0.92)');
    g.addColorStop(1, 'rgba(255, 60, 10, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(s[0], s[1] + 24, 52, 0, 7); ctx.fill();
  }
}

function drawCutsceneMissile(ctx, cm) {
  const tr = cm.trail || [];
  if (tr.length > 1) {
    ctx.strokeStyle = 'rgba(240, 240, 240, 0.78)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    let first = true;
    for (const p of tr) {
      const s = proj(p);
      if (!s) { first = true; continue; }
      first ? ctx.moveTo(s[0], s[1]) : ctx.lineTo(s[0], s[1]);
      first = false;
    }
    ctx.stroke();
  }
  const s = proj(cm.pos), s2 = proj(V.madd(cm.pos, V.norm(cm.vel), -12));
  if (s && s2) {
    ctx.strokeStyle = '#ff5a3a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s2[0], s2[1]); ctx.stroke();
    const g = ctx.createRadialGradient(s[0], s[1], 1, s[0], s[1], 14);
    g.addColorStop(0, 'rgba(255, 245, 200, 1)');
    g.addColorStop(1, 'rgba(255, 90, 20, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(s[0], s[1], 14, 0, 7); ctx.fill();
  }
}

function drawCutsceneStauros(ctx, act) {
  const tr = act.trail || [];
  if (tr.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 1; i < tr.length; i++) {
      const p = proj(tr[i - 1]), q = proj(tr[i]);
      if (!p || !q) continue;
      const frac = i / tr.length;
      ctx.strokeStyle = `rgba(235, 240, 248, ${(0.22 + 0.62 * frac).toFixed(2)})`;
      ctx.lineWidth = Math.max(2, 22 * (0.35 + 0.65 * frac));
      ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
    }
    ctx.restore();
  }
  const f = act.f || [0, 0.22, -0.97];
  const r = act.r || [1, 0, 0];
  const u = act.u || [0, 0.97, 0.22];
  const p = act.pos;
  const pt = (lx, ly, lz) => [
    p[0] + r[0] * lx + u[0] * ly + f[0] * lz,
    p[1] + r[1] * lx + u[1] * ly + f[1] * lz,
    p[2] + r[2] * lx + u[2] * ly + f[2] * lz,
  ];
  const nose = pt(0, 0, 52);
  const fTop = pt(0, 5.5, 22), fBot = pt(0, -5.5, 22), fL = pt(-5.5, 0, 22), fR = pt(5.5, 0, 22);
  const tTop = pt(0, 5.5, -38), tBot = pt(0, -5.5, -38), tL = pt(-5.5, 0, -38), tR = pt(5.5, 0, -38);
  // 본체 원통/각주 동체
  poly(ctx, [fL, fTop, tTop, tL], 'rgba(218, 226, 236, 0.98)', 'rgba(60, 72, 86, 0.6)');
  poly(ctx, [fTop, fR, tR, tTop], 'rgba(186, 198, 212, 0.98)', 'rgba(60, 72, 86, 0.6)');
  poly(ctx, [fL, fBot, tBot, tL], 'rgba(130, 144, 160, 0.95)');
  poly(ctx, [fBot, fR, tR, tBot], 'rgba(116, 130, 148, 0.95)');
  // 탄두 콘 (어두운 스텔스 세라믹 노즈)
  poly(ctx, [nose, fL, fTop], 'rgba(72, 82, 96, 0.98)');
  poly(ctx, [nose, fTop, fR], 'rgba(56, 66, 80, 0.98)');
  poly(ctx, [nose, fR, fBot], 'rgba(46, 54, 66, 0.98)');
  poly(ctx, [nose, fBot, fL], 'rgba(54, 62, 74, 0.98)');
  // 후방 안정익 (4면 대형 델타핀)
  poly(ctx, [pt(-5.5, 0, -14), pt(-22, 0, -38), pt(-5.5, 0, -38)], 'rgba(165, 178, 192, 0.95)');
  poly(ctx, [pt(5.5, 0, -14), pt(22, 0, -38), pt(5.5, 0, -38)], 'rgba(165, 178, 192, 0.95)');
  poly(ctx, [pt(0, 5.5, -16), pt(0, 20, -38), pt(0, 5.5, -38)], 'rgba(195, 206, 218, 0.95)');
  // 로켓 부스터 초대형 화염
  const exhaust = proj(pt(0, 0, -44));
  if (exhaust) {
    const rad = clamp(42000 / Math.max(250, V.dist(CAM.pos, p)), 18, 95);
    const g = ctx.createRadialGradient(exhaust[0], exhaust[1], 2, exhaust[0], exhaust[1], rad);
    g.addColorStop(0, 'rgba(255, 255, 240, 1)');
    g.addColorStop(0.32, 'rgba(255, 190, 75, 0.94)');
    g.addColorStop(0.68, 'rgba(255, 95, 25, 0.55)');
    g.addColorStop(1, 'rgba(255, 40, 10, 0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(exhaust[0], exhaust[1], rad, 0, 7); ctx.fill();
  }
}

function drawCutsceneShockRing(ctx, ring) {
  if (!ring || ring.t < 0 || ring.t > 1.4) return;
  const f = clamp(ring.t / 1.35, 0, 1);
  const rad = 26 + (ring.maxR || 220) * Math.pow(f, 0.65);
  const alpha = (1 - f) * (1 - f) * 0.82;
  if (alpha <= 0.02) return;
  const dir = ring.dir || [0, 0.22, -0.97];
  const rVec = V.norm(V.cross([0, 1, 0], dir)) || [1, 0, 0];
  const uVec = V.norm(V.cross(dir, rVec));
  const segs = 22;
  ctx.save();
  ctx.beginPath();
  let started = false;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const ca = Math.cos(a) * rad, sa = Math.sin(a) * rad;
    const wp = [
      ring.pos[0] + rVec[0] * ca + uVec[0] * sa,
      ring.pos[1] + rVec[1] * ca + uVec[1] * sa,
      ring.pos[2] + rVec[2] * ca + uVec[2] * sa,
    ];
    const sp = proj(wp);
    if (!sp) { started = false; continue; }
    if (!started) { ctx.moveTo(sp[0], sp[1]); started = true; }
    else ctx.lineTo(sp[0], sp[1]);
  }
  ctx.strokeStyle = `rgba(195, 240, 255, ${alpha.toFixed(3)})`;
  ctx.lineWidth = Math.max(1.5, 7 * (1 - f));
  ctx.stroke();
  ctx.strokeStyle = `rgba(255, 215, 130, ${(alpha * 0.65).toFixed(3)})`;
  ctx.lineWidth = Math.max(1, 2.5 * (1 - f));
  ctx.stroke();
  ctx.restore();
}

// ───── [FM] V4 발사 컷신 렌더 ─────
// 연기 퍼프 1개 (지상 발사 연기 / 비행 궤적): 2겹 원으로 가장자리를 부드럽게
function drawV4Puff(ctx, p) {
  const c = toCam(p.pos);
  if (c[2] < 3) return;
  const q = toScr(c);
  const rad = Math.min(900, ((p.r0 + p.grow * p.age) * FOCAL) / c[2]);
  if (q[0] < -rad || q[0] > VW + rad || q[1] < -rad || q[1] > VH + rad) return;
  const a = p.a * clamp(1 - p.age / p.life, 0, 1) * Math.min(1, p.age * 3);
  if (a <= 0.01) return;
  const rgb = p.kind === 'ground' ? '200,196,190' : '248,248,252';
  ctx.fillStyle = `rgba(${rgb}, ${(a * 0.45).toFixed(3)})`;
  ctx.beginPath(); ctx.arc(q[0], q[1], rad, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `rgba(${rgb}, ${(a * 0.75).toFixed(3)})`;
  ctx.beginPath(); ctx.arc(q[0], q[1], rad * 0.62, 0, Math.PI * 2); ctx.fill();
}

// V2/V4 동체 프로파일: s는 노즐(0) → 탄두 끝(1), r은 최대 반경(rad) 대비 비율.
// 사진 비교 기준: 탄두 콘 7% / 탄두부 원통 12%(적색 마킹, 반경 0.6) / 전이부 12% / 주 동체 55% / 모따기 3% / 후미 스커트(반경 0.8)
const V4_PROFILE = [
  { s0: 0.000, s1: 0.020, r0: 0.74, r1: 0.80, col: '#3a3f35' },
  { s0: 0.020, s1: 0.120, r0: 0.80, r1: 0.80, col: '#41463a' },
  { s0: 0.120, s1: 0.146, r0: 0.80, r1: 1.00, col: '#464c3e' },
  { s0: 0.146, s1: 0.691, r0: 1.00, r1: 1.00, col: '#4b5243' },
  { s0: 0.691, s1: 0.810, r0: 1.00, r1: 0.60, col: '#cfcdbf' },
  { s0: 0.810, s1: 0.927, r0: 0.60, r1: 0.60, col: '#d9d6c8' },
  { s0: 0.927, s1: 1.000, r0: 0.60, r1: 0.04, col: '#c8c1a6' },
];
const V4_BANDS = [{ s: 0.655, w: 0.016, a: 0.62 }, { s: 0.480, w: 0.008, a: 0.45 }, { s: 0.300, w: 0.008, a: 0.45 }];

function drawCutsceneV4(ctx, v) {
  const L = v.len, R = v.rad, NEAR = 1.5;
  const camAt = (s) => toCam(V.madd(v.tail, v.axis, L * s));
  // 지면 아래(사일로 안)에 있는 동체 구간은 그리지 않는다
  const clipS = clamp((v.groundY - v.tail[1]) / Math.max(1e-6, v.axis[1] * L), 0, 1);
  // 구간 [sa, sb]를 near-plane에 맞춰 잘라 화면 좌표/폭(px)을 구한다
  const seg = (sa, sb, ra, rb) => {
    let ca = camAt(sa), cb = camAt(sb);
    if (ca[2] < NEAR && cb[2] < NEAR) return null;
    if (ca[2] < NEAR) { const k = (NEAR - ca[2]) / (cb[2] - ca[2]); ca = [ca[0] + (cb[0] - ca[0]) * k, ca[1] + (cb[1] - ca[1]) * k, NEAR]; }
    else if (cb[2] < NEAR) { const k = (NEAR - cb[2]) / (ca[2] - cb[2]); cb = [cb[0] + (ca[0] - cb[0]) * k, cb[1] + (ca[1] - cb[1]) * k, NEAR]; }
    return { a: toScr(ca), b: toScr(cb), wa: Math.min(4000, (2 * ra * R * FOCAL) / ca[2]), wb: Math.min(4000, (2 * rb * R * FOCAL) / cb[2]) };
  };
  const quad = (a, b, wa, wb, col) => {
    let dx = b[0] - a[0], dy = b[1] - a[1];
    const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const nx = -dy, ny = dx;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(a[0] + nx * wa / 2, a[1] + ny * wa / 2); ctx.lineTo(b[0] + nx * wb / 2, b[1] + ny * wb / 2);
    ctx.lineTo(b[0] - nx * wb / 2, b[1] - ny * wb / 2); ctx.lineTo(a[0] - nx * wa / 2, a[1] - ny * wa / 2);
    ctx.closePath(); ctx.fill();
  };
  const radAt = (p, s) => { const u = (s - p.s0) / Math.max(1e-6, p.s1 - p.s0); return p.r0 + (p.r1 - p.r0) * u; };
  let axisDir = null;
  for (const p of V4_PROFILE) {
    const sa = Math.max(p.s0, clipS), sb = p.s1;
    if (sb <= sa) continue;
    const sg = seg(sa, sb, radAt(p, sa), radAt(p, sb));
    if (!sg) continue;
    quad(sg.a, sg.b, sg.wa, sg.wb, p.col);
    quad(sg.a, sg.b, sg.wa * 0.26, sg.wb * 0.26, 'rgba(255,255,255,0.10)');   // 하이라이트
    if (!axisDir) axisDir = [sg.b[0] - sg.a[0], sg.b[1] - sg.a[1]];
  }
  // 주 동체의 어두운 띠
  for (const b of V4_BANDS) {
    if (b.s < clipS) continue;
    const c0 = camAt(b.s - b.w / 2), c1 = camAt(b.s + b.w / 2);
    if (c0[2] < NEAR || c1[2] < NEAR) continue;
    const s0 = toScr(c0), s1 = toScr(c1), wd = (2 * R * FOCAL) / c0[2];
    quad(s0, s1, wd * 1.005, wd * 1.005, `rgba(14,14,12,${b.a})`);
  }
  // 탄두부의 적색 원형 마킹 (탄두부 원통 중앙)
  const cR = camAt(0.87);
  if (cR[2] >= NEAR && 0.87 >= clipS) {
    const sR = toScr(cR), wR = Math.min(2400, (2 * R * 0.6 * FOCAL) / cR[2]);
    ctx.strokeStyle = 'rgba(206,60,48,0.92)'; ctx.lineWidth = Math.max(1.5, wR * 0.07);
    ctx.beginPath(); ctx.ellipse(sR[0], sR[1], Math.max(2, wR * 0.30), Math.max(2, wR * 0.30), 0, 0, Math.PI * 2); ctx.stroke();
  }
  // 로켓 화염 (노즐이 지면 아래면 사일로 입구에서 분출)
  const fp = v.tail[1] >= v.groundY ? v.tail : v.mouth;
  const cT = toCam(fp);
  if (v.flame > 0 && cT[2] >= NEAR) {
    const sT = toScr(cT);
    const rad = clamp((34 * FOCAL) / cT[2], 10, 560);
    const g = ctx.createRadialGradient(sT[0], sT[1], 1, sT[0], sT[1], rad);
    g.addColorStop(0, 'rgba(255,252,230,0.98)');
    g.addColorStop(0.3, 'rgba(255,190,90,0.85)');
    g.addColorStop(1, 'rgba(255,80,20,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(sT[0], sT[1], rad, 0, Math.PI * 2); ctx.fill();
  }
}

// 컷 A: 사일로 내부에서 올려다본 이륙 (화면 전체를 덮는 2D 연출)
function drawV4SiloInterior(ctx, t) {
  const cx = VW * 0.5, cy = VH * 0.30, R = VH * 0.21;
  ctx.fillStyle = '#0a0b0d'; ctx.fillRect(0, 0, VW, VH);
  const hex = (r) => { const pts = []; for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.92]); } return pts; };
  const inner = hex(R), outer = hex(R * 3.6);
  for (let i = 0; i < 6; i++) {
    const a = inner[i], b = inner[(i + 1) % 6], c = outer[(i + 1) % 6], d = outer[i];
    ctx.fillStyle = i % 2 ? '#15171a' : '#1c1e22';
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#2b2e35'; ctx.lineWidth = 2; ctx.stroke();
    // 패널 이음선
    for (const k of [0.4, 0.7]) {
      const p0 = [a[0] + (d[0] - a[0]) * k, a[1] + (d[1] - a[1]) * k], p1 = [b[0] + (c[0] - b[0]) * k, b[1] + (c[1] - b[1]) * k];
      ctx.strokeStyle = 'rgba(60,64,72,0.7)'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke();
    }
  }
  // 개구부(하늘)
  const sky = ctx.createLinearGradient(0, cy - R, 0, cy + R);
  sky.addColorStop(0, '#9a95a8'); sky.addColorStop(1, '#5d596c');
  ctx.fillStyle = sky;
  ctx.beginPath(); ctx.moveTo(inner[0][0], inner[0][1]); for (let i = 1; i < 6; i++) ctx.lineTo(inner[i][0], inner[i][1]); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = '#3a3d44'; ctx.lineWidth = 4; ctx.stroke();
  // 미사일: 아래에서 위로 상승
  const p = clamp(t / 2.2, 0, 1), e = p * p * (3 - 2 * p);
  const noseY = VH * (1.08 - 0.80 * e), lean = 10 + 22 * e;
  const bw0 = VW * 0.075, bw1 = VW * 0.135;
  const body = ctx.createLinearGradient(cx - bw1, 0, cx + bw1, 0);
  body.addColorStop(0, '#20241c'); body.addColorStop(0.45, '#4b5340'); body.addColorStop(1, '#232820');
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.moveTo(cx + lean - bw0, noseY); ctx.lineTo(cx + lean + bw0, noseY); ctx.lineTo(cx + bw1, VH + 20); ctx.lineTo(cx - bw1, VH + 20); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#cfc6a6';
  ctx.beginPath(); ctx.moveTo(cx + lean - bw0, noseY); ctx.lineTo(cx + lean + bw0, noseY); ctx.lineTo(cx + lean + 4, noseY - VH * 0.16); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(206,60,48,0.85)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(cx + lean - bw0 * 0.9, noseY - 6); ctx.lineTo(cx + lean + bw0 * 0.9, noseY - 6); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 3;
  for (const k of [0.3, 0.6]) { const y = noseY + (VH + 20 - noseY) * k, w = bw0 + (bw1 - bw0) * k; ctx.beginPath(); ctx.moveTo(cx + lean * (1 - k) - w, y); ctx.lineTo(cx + lean * (1 - k) + w, y); ctx.stroke(); }
  // 점화 열기 + 불티
  const hg = ctx.createRadialGradient(cx, VH, 10, cx, VH, VH * 0.7);
  hg.addColorStop(0, `rgba(255,170,70,${(0.55 * p).toFixed(2)})`); hg.addColorStop(1, 'rgba(255,90,20,0)');
  ctx.fillStyle = hg; ctx.fillRect(0, 0, VW, VH);
  ctx.fillStyle = 'rgba(255,240,210,0.7)';
  for (let i = 0; i < 46; i++) {
    const x = ((i * 211 + 37) % VW), y = VH - (((t * 210 + i * 61) % (VH + 40)));
    ctx.fillRect(x, y, 2, 2);
  }
}

// 컷 E: 구름 안개
function drawV4Fog(ctx, t, a) {
  ctx.fillStyle = `rgba(172,164,180,${a.toFixed(3)})`; ctx.fillRect(0, 0, VW, VH);
  for (let i = 0; i < 16; i++) {
    const x = ((i * 197) % VW) + Math.sin(t * 0.4 + i) * 60, y = ((i * 131) % VH) + Math.cos(t * 0.3 + i * 1.7) * 40;
    const r = 180 + ((i * 37) % 160);
    const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r);
    g.addColorStop(0, `rgba(214,208,220,${(a * 0.45).toFixed(3)})`); g.addColorStop(1, 'rgba(214,208,220,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
}

function drawV4LaunchOverlay(ctx, W) {
  const cs = W.cutscene, t = cs.t, bar = VH * 0.11;
  if (t < 2.4) drawV4SiloInterior(ctx, t);
  if (t >= 7.2 && t < 11.0) drawV4Fog(ctx, t, clamp((t - 7.2) / 0.3, 0, 1) * (0.9 - 0.4 * ((t - 7.4) / 3.6)));
  if (W.flash > 0.01) { ctx.fillStyle = `rgba(255,236,200,${Math.min(0.7, W.flash * 0.8).toFixed(3)})`; ctx.fillRect(0, 0, VW, VH); }
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);
  const a = clamp((t - 0.25) / 0.35, 0, 1) * clamp((cs.dur - 0.35 - t) / 0.35, 0, 1);
  if (a > 0) {
    ctx.save(); ctx.globalAlpha = a;
    const hdr = t < 2.4 ? 'LAUNCH SILO // V4 FUSION MISSILE — IGNITION'
      : t < 7.4 ? 'V4 FUSION MISSILE — LIFT-OFF'
      : t < 11.0 ? 'V4 — CLIMBING THROUGH CLOUD COVER'
      : 'ADFX-02 MORGAN — V4 REMOTE CONTROL LINK ESTABLISHED';
    txt(ctx, hdr, VW / 2, bar + 32, t < 11.0 ? '#ffd24a' : '#ff5a62', 'center', 17);
    ctx.restore();
  }
  if (cs.skippable) txt(ctx, '[SPACE / ESC] SKIP CUTSCENE', VW - 24, VH - Math.max(16, bar * 0.42), 'rgba(210, 232, 245, 0.82)', 'right', 13);
  drawRadioComms(ctx, W);
  const dark = Math.max(clamp(1 - t / 0.35, 0, 1), clamp((t - (cs.dur - 0.45)) / 0.45, 0, 1));
  if (dark > 0) { ctx.fillStyle = `rgba(0,0,0,${dark.toFixed(3)})`; ctx.fillRect(0, 0, VW, VH); }
}

function drawCutsceneOverlay(ctx, W) {
  const cs = W.cutscene, C = CUTSCENE, A = ACES[cs.key], t = cs.t, bar = VH * 0.11;
  if (cs.mode === 'v4_launch') { drawV4LaunchOverlay(ctx, W); return; }

  if (cs.mode === 'xanxus_intro') {
    // Cut 1~3 사막 황토 대기 헤이즈 & 레일건 발사 플래시
    if (t < 10.8) {
      ctx.fillStyle = 'rgba(175, 136, 82, 0.08)';
      ctx.fillRect(0, 0, VW, VH);
    }
    if (W.flash > 0.01) {
      ctx.fillStyle = `rgba(255, 226, 165, ${Math.min(0.68, W.flash * 0.72).toFixed(3)})`;
      ctx.fillRect(0, 0, VW, VH);
    }

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);

    const a = clamp((t - 0.25) / 0.35, 0, 1) * clamp((cs.dur - 0.35 - t) / 0.35, 0, 1);
    if (a > 0) {
      ctx.save(); ctx.globalAlpha = a;
      let hdr = 'TARPAN-CLASS LAND BATTLESHIP #1 — "XANXUS"';
      let hdrCol = '#ffd24a';
      let sub = 'LENGTH 468M · TRACKED NUCLEAR SUPERWEAPON ADVANCING SOUTH';
      let subCol = '#f2dcb4';
      if (t >= 4.0 && t < 7.5) {
        hdr = 'XANXUS CITADEL — TWIN TRIPLE 1000MM RAILGUN TURRETS';
        hdrCol = '#ffaa44';
        sub = `ELECTROMAGNETIC CAPACITORS CHARGING (${Math.round((cs.chargeFrac || 0) * 100)}%) — AIR DEFENSE TRACKING...`;
        subCol = '#ffd24a';
      } else if (t >= 7.5 && t < 10.8) {
        hdr = '⚠ 1000MM RAILGUN PROXIMITY VOLLEY DISCHARGED';
        hdrCol = '#ff4a3a';
        sub = '20M PROXIMITY FUZE AIRBURST — AVOID RAILGUN LINE OF FIRE!';
        subCol = '#ff6a5a';
      } else if (t >= 10.8) {
        hdr = 'IAF ANTI-RAIN SQUADRON — ENGAGING LAND BATTLESHIP';
        hdrCol = '#7dff8a';
        sub = 'STRIP ALL 4 SIDE SKIRTS TO EXPOSE AUXILIARY TRACKS!';
        subCol = '#d8f4e2';
      }
      txt(ctx, hdr, VW / 2, bar + 32, hdrCol, 'center', 17);
      txt(ctx, sub, VW / 2, VH - bar - 20, subCol, 'center', 18);
      ctx.restore();
    }

    // Cut 4 중앙 작전 타이틀 카드
    if (t >= 11.2 && t <= 14.1) {
      const ta = clamp((t - 11.2) / 0.45, 0, 1) * clamp((14.1 - t) / 0.45, 0, 1);
      if (ta > 0.01) {
        ctx.save(); ctx.globalAlpha = ta;
        ctx.fillStyle = 'rgba(8, 12, 16, 0.56)';
        ctx.fillRect(VW * 0.20, VH * 0.37, VW * 0.60, VH * 0.20);
        ctx.strokeStyle = 'rgba(255, 200, 74, 0.85)';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(VW * 0.20, VH * 0.37, VW * 0.60, VH * 0.20);
        txt(ctx, 'OPERATION IRON TOMB', VW / 2, VH * 0.455, '#ffd24a', 'center', Math.round(VH * 0.052));
        txt(ctx, 'SP3 · 육상 전함 절대 저지선', VW / 2, VH * 0.525, '#eef5fa', 'center', Math.round(VH * 0.025));
        ctx.restore();
      }
    }

    if (cs.skippable) {
      txt(ctx, '[SPACE / ESC] SKIP CUTSCENE', VW - 24, VH - Math.max(16, bar * 0.42), 'rgba(210, 232, 245, 0.82)', 'right', 13);
    }
    drawRadioComms(ctx, W);
    const dark = Math.max(clamp(1 - t / 0.35, 0, 1), clamp((t - (cs.dur - 0.45)) / 0.45, 0, 1));
    if (dark > 0) { ctx.fillStyle = `rgba(0,0,0,${dark.toFixed(3)})`; ctx.fillRect(0, 0, VW, VH); }
    return;
  }

  if (cs.mode === 'adfx02_intro') {
    // 1) 차가운 설산 대기 톤 & 다층 눈보라(Snowfall) 레이어
    ctx.fillStyle = 'rgba(18, 32, 52, 0.14)';
    ctx.fillRect(0, 0, VW, VH);
    if (cs.snowflakes && cs.snowflakes.length) {
      ctx.save();
      for (const sf of cs.snowflakes) {
        const sx = (((sf.x + sf.driftX * t + Math.sin(t * 1.4 + sf.phase) * 0.015) % 1) + 1) % 1;
        const sy = (((sf.y + sf.spdY * t) % 1) + 1) % 1;
        ctx.fillStyle = `rgba(235, 244, 255, ${(0.28 + sf.depth * 0.52).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx * VW, sy * VH, sf.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 2) Cut 3~4 아발론 댐 V2 전략탄도미사일 발사 배기 기둥
    if (cs.v2Launched && cs.v2Trail && cs.v2Trail.length > 1) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 224, 168, 0.84)'; ctx.lineWidth = 6; ctx.beginPath();
      let first = true;
      for (const p of cs.v2Trail) {
        const q = proj(p);
        if (!q) { first = true; continue; }
        if (first) { ctx.moveTo(q[0], q[1]); first = false; } else ctx.lineTo(q[0], q[1]);
      }
      ctx.stroke();
      const vs = proj(cs.v2Pos);
      if (vs) {
        ctx.fillStyle = '#fff5cc'; ctx.beginPath(); ctx.arc(vs[0], vs[1], 7.5, 0, Math.PI * 2); ctx.fill();
        txt(ctx, 'V4 FUSION MISSILE LAUNCHED [T-04:00]', vs[0], vs[1] - 22, '#ff5a5a', 'center', 13);
      }
      ctx.restore();
    }

    // 3) 진홍색 ZOI-TLS 전술 레이저 빔 (Cut 2 PJ 기습 직격 / Cut 3 모르간 스윕)
    if (cs.tlsBeam) {
      const seg = clipNear([toCam(cs.tlsBeam.p0), toCam(cs.tlsBeam.p1)]);
      if (seg.length >= 2) {
        const s0 = toScr(seg[0]), s1 = toScr(seg[1]);
        const intense = !!cs.tlsBeam.intense;
        ctx.save();
        ctx.strokeStyle = intense ? 'rgba(255, 22, 58, 0.65)' : 'rgba(255, 30, 65, 0.42)';
        ctx.lineWidth = intense ? 28 : 18;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.strokeStyle = intense ? 'rgba(255, 160, 175, 0.90)' : 'rgba(255, 110, 130, 0.72)';
        ctx.lineWidth = intense ? 11 : 7;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 245, 248, 0.98)';
        ctx.lineWidth = intense ? 4.5 : 3;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.restore();
      }
    }

    // TLS 피격 순간 눈부신 진홍-백색 섬광
    if (W.flash > 0.01) {
      ctx.fillStyle = `rgba(255, 180, 188, ${Math.min(0.82, W.flash * 0.85).toFixed(3)})`;
      ctx.fillRect(0, 0, VW, VH);
    }

    // 4) 시네마틱 레터박스 & 컷별 자막
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);

    const a = clamp((t - 0.25) / 0.35, 0, 1) * clamp((cs.dur - 0.35 - t) / 0.35, 0, 1);
    if (a > 0) {
      ctx.save(); ctx.globalAlpha = a;
      let hdr = 'FORMER PTO 7TH FLIGHT TRAINING CAMP // CLEAR SKY';
      let hdrCol = '#b8dcff';
      let sub = 'WASP SQUADRON — FINAL OPERATION [14:25]';
      let subCol = '#d8ecff';
      if (t >= 4.4 && t < 8.0) {
        hdr = t < 5.15 ? '⚠ WARNING — UNKNOWN HIGH-ENERGY LASER SIGNATURE' : '⚠ CRITICAL — AWACS "FLASK" HIT! SIGNAL LOST';
        hdrCol = '#ff3a4a';
        sub = t < 5.15 ? 'INCOMING TACTICAL LASER FROM THE NORTH!' : 'HOSTILE PROTOTYPE DETECTED OVER THE TRAINING CAMP!';
        subCol = '#ff707a';
      } else if (t >= 8.0 && t < 12.2) {
        hdr = 'NSF FINAL WEAPON — ADFX-02 MORGAN';
        hdrCol = '#ff4a4a';
        sub = 'TLS · MPBM · ECM POD ONLINE // V4 REMOTE LINK ESTABLISHED';
        subCol = '#ffd24a';
      } else if (t >= 12.2) {
        hdr = 'FINAL DUEL — WASP SQUADRON & STRAY vs ADFX-02 MORGAN';
        hdrCol = '#ff5a5a';
        sub = 'SHOOT DOWN ADFX-02 BEFORE V4 DETONATES (04:00)';
        subCol = '#eef4fa';
      }
      txt(ctx, hdr, VW / 2, bar + 32, hdrCol, 'center', 17);
      txt(ctx, sub, VW / 2, VH - bar - 20, subCol, 'center', 18);
      ctx.restore();
    }

    // 5) Cut 4 아이코닉 "ZERO" 타이틀 카드
    if (t >= 13.0 && t <= 15.7) {
      const ta = clamp((t - 13.0) / 0.45, 0, 1) * clamp((15.7 - t) / 0.45, 0, 1);
      if (ta > 0.01) {
        ctx.save(); ctx.globalAlpha = ta;
        ctx.fillStyle = 'rgba(6, 10, 16, 0.46)';
        ctx.fillRect(0, VH * 0.35, VW, VH * 0.25);
        ctx.strokeStyle = 'rgba(255, 58, 74, 0.85)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(VW * 0.30, VH * 0.495); ctx.lineTo(VW * 0.70, VH * 0.495);
        ctx.stroke();
        txt(ctx, '무한히 푸른 하늘', VW / 2, VH * 0.475, '#ffffff', 'center', Math.round(VH * 0.095));
        txt(ctx, 'FINAL MISSION  //  ADFX-02 MORGAN', VW / 2, VH * 0.555, '#ff5a62', 'center', Math.round(VH * 0.025));
        ctx.restore();
      }
    }

    if (cs.skippable) {
      txt(ctx, '[SPACE / ESC] SKIP CUTSCENE', VW - 24, VH - Math.max(16, bar * 0.42), 'rgba(210, 232, 245, 0.82)', 'right', 13);
    }
    drawRadioComms(ctx, W);
    const dark = Math.max(clamp(1 - t / 0.35, 0, 1), clamp((t - (cs.dur - 0.45)) / 0.45, 0, 1));
    if (dark > 0) { ctx.fillStyle = `rgba(0,0,0,${dark.toFixed(3)})`; ctx.fillRect(0, 0, VW, VH); }
    return;
  }
  if (cs.mode === 'aas_intro') {
    // Cut 2 아스널 버드 기수 TLS 전술 레이저 경고 조사
    if (cs.tlsBeam) {
      const seg = clipNear([toCam(cs.tlsBeam.p0), toCam(cs.tlsBeam.p1)]);
      if (seg.length >= 2) {
        const s0 = toScr(seg[0]), s1 = toScr(seg[1]);
        const intense = !!cs.tlsBeam.intense;
        ctx.save();
        ctx.strokeStyle = intense ? 'rgba(90, 210, 255, 0.58)' : 'rgba(90, 190, 255, 0.36)';
        ctx.lineWidth = intense ? 26 : 16;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 145, 215, 0.85)';
        ctx.lineWidth = intense ? 10 : 6;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 250, 255, 0.98)';
        ctx.lineWidth = intense ? 4 : 2.5;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.restore();
      }
    }
    if (W.flash > 0.01) {
      ctx.fillStyle = `rgba(185, 238, 255, ${Math.min(0.65, W.flash * 0.72).toFixed(3)})`;
      ctx.fillRect(0, 0, VW, VH);
    }

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);

    const a = clamp((t - 0.25) / 0.35, 0, 1) * clamp((cs.dur - 0.35 - t) / 0.35, 0, 1);
    if (a > 0) {
      ctx.save(); ctx.globalAlpha = a;
      let hdr = 'HIGH-ALTITUDE RADAR CONTACT // MASSIVE AIRFRAME';
      let hdrCol = '#8ee6ff';
      let sub = 'ARSENAL BIRD #2 "JUSTICE" — WINGSPAN 1,100M FLYING WING';
      let subCol = '#e2f4ff';
      if (t >= 3.8 && t < 7.6) {
        hdr = '⚠ WARNING — APS MICROWAVE SHIELD & FORWARD TLS ACTIVE';
        hdrCol = '#ffd24a';
        sub = 'HIGH-ENERGY LASER & ENERGY BARRIER DETECTED — AVOID FRONTAL CONE!';
        subCol = '#ff8a6a';
      } else if (t >= 7.6 && t < 11.2) {
        hdr = 'VENTRAL DOCKING BAYS OPEN — MQ-101 UAV SWARM LAUNCHING';
        hdrCol = '#ffaa44';
        sub = 'MULTIPLE UNMANNED FIGHTERS DEPLOYING FROM UNDERWING RACKS!';
        subCol = '#ffe2a8';
      } else if (t >= 11.2) {
        hdr = 'IAF KNIGHT SQUADRON — INTERCEPTING ARSENAL BIRD';
        hdrCol = '#7dff8a';
        sub = 'DESTROY ALL 8 PROPELLERS TO EXPOSE THE VENTRAL CORE!';
        subCol = '#d8f4e2';
      }
      txt(ctx, hdr, VW / 2, bar + 32, hdrCol, 'center', 17);
      txt(ctx, sub, VW / 2, VH - bar - 20, subCol, 'center', 18);
      ctx.restore();
    }

    if (t >= 11.4 && t <= 14.1) {
      const ta = clamp((t - 11.4) / 0.45, 0, 1) * clamp((14.1 - t) / 0.45, 0, 1);
      if (ta > 0.01) {
        ctx.save(); ctx.globalAlpha = ta;
        ctx.fillStyle = 'rgba(6, 14, 24, 0.54)';
        ctx.fillRect(VW * 0.20, VH * 0.36, VW * 0.60, VH * 0.22);
        ctx.strokeStyle = 'rgba(110, 224, 255, 0.88)';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(VW * 0.20, VH * 0.36, VW * 0.60, VH * 0.22);
        txt(ctx, 'ARSENAL BIRD', VW / 2, VH * 0.455, '#ffffff', 'center', Math.round(VH * 0.064));
        txt(ctx, 'JUSTICE  //  OPERATION LIGHTHOUSE', VW / 2, VH * 0.535, '#8ee6ff', 'center', Math.round(VH * 0.025));
        ctx.restore();
      }
    }

    if (cs.skippable) {
      txt(ctx, '[SPACE / ESC] SKIP CUTSCENE', VW - 24, VH - Math.max(16, bar * 0.42), 'rgba(210, 232, 245, 0.82)', 'right', 13);
    }
    drawRadioComms(ctx, W);
    const dark = Math.max(clamp(1 - t / 0.35, 0, 1), clamp((t - (cs.dur - 0.45)) / 0.45, 0, 1));
    if (dark > 0) { ctx.fillStyle = `rgba(0,0,0,${dark.toFixed(3)})`; ctx.fillRect(0, 0, VW, VH); }
    return;
  }
  if (cs.mode === 'sub_surface_intro') {
    ctx.fillStyle = 'rgba(12, 34, 48, 0.10)';
    ctx.fillRect(0, 0, VW, VH);
    if (W.flash > 0.01) {
      ctx.fillStyle = `rgba(220, 245, 255, ${Math.min(0.65, W.flash * 0.72).toFixed(3)})`;
      ctx.fillRect(0, 0, VW, VH);
    }

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);

    const a = clamp((t - 0.25) / 0.35, 0, 1) * clamp((cs.dur - 0.35 - t) / 0.35, 0, 1);
    if (a > 0) {
      ctx.save(); ctx.globalAlpha = a;
      let hdr = 'SONAR CONTACT // EMERGENCY BLOW DETECTED';
      let hdrCol = '#72e8ff';
      let sub = 'ALICORN-CLASS SUBMERSIBLE AVIATION CRUISER SURFACING!';
      let subCol = '#dcf4ff';
      if (t >= 4.0 && t < 7.8) {
        hdr = 'LENGTH 495M // TWIN-HULL SUBMERSIBLE AIRCRAFT CARRIER';
        hdrCol = '#ffaa44';
        sub = 'DECK VLS, RAILGUN TURRETS & BALLAST TANKS EXPOSED!';
        subCol = '#ffd24a';
      } else if (t >= 7.8 && t < 11.2) {
        hdr = '⚠ FLIGHT DECK CATAPULT ACTIVE — RAFALE-M AIR WING LAUNCHING';
        hdrCol = '#ff5a4a';
        sub = 'HOSTILE CARRIER AIRCRAFT SCRAMBLING FROM SUBMARINE DECK!';
        subCol = '#ff9a88';
      } else if (t >= 11.2) {
        hdr = 'IAF WHALE SQUADRON — ENGAGING SURFACED ALICORN';
        hdrCol = '#7dff8a';
        sub = 'DESTROY ALL 4 BALLAST TANKS TO PREVENT SUBMERSION!';
        subCol = '#d8f4e2';
      }
      txt(ctx, hdr, VW / 2, bar + 32, hdrCol, 'center', 17);
      txt(ctx, sub, VW / 2, VH - bar - 20, subCol, 'center', 18);
      ctx.restore();
    }

    if (t >= 11.4 && t <= 14.1) {
      const ta = clamp((t - 11.4) / 0.45, 0, 1) * clamp((14.1 - t) / 0.45, 0, 1);
      if (ta > 0.01) {
        ctx.save(); ctx.globalAlpha = ta;
        ctx.fillStyle = 'rgba(6, 12, 20, 0.56)';
        ctx.fillRect(VW * 0.22, VH * 0.36, VW * 0.56, VH * 0.22);
        ctx.strokeStyle = 'rgba(92, 216, 255, 0.85)';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(VW * 0.22, VH * 0.36, VW * 0.56, VH * 0.22);
        txt(ctx, 'ALICORN', VW / 2, VH * 0.46, '#ffffff', 'center', Math.round(VH * 0.072));
        txt(ctx, 'SUBMERSIBLE AVIATION CRUISER', VW / 2, VH * 0.535, '#72e8ff', 'center', Math.round(VH * 0.025));
        ctx.restore();
      }
    }

    if (cs.skippable) {
      txt(ctx, '[SPACE / ESC] SKIP CUTSCENE', VW - 24, VH - Math.max(16, bar * 0.42), 'rgba(210, 232, 245, 0.82)', 'right', 13);
    }
    drawRadioComms(ctx, W);
    const dark = Math.max(clamp(1 - t / 0.35, 0, 1), clamp((t - (cs.dur - 0.45)) / 0.45, 0, 1));
    if (dark > 0) { ctx.fillStyle = `rgba(0,0,0,${dark.toFixed(3)})`; ctx.fillRect(0, 0, VW, VH); }
    return;
  }
  if (cs.mode === 'stonehenge_intro') {
    // 사막 열기·황사 아지랑이 & 7문 일제 사격 섬광
    if (t < 11.2) {
      ctx.fillStyle = 'rgba(195, 148, 86, 0.09)';
      ctx.fillRect(0, 0, VW, VH);
    }
    if (W.flash > 0.01) {
      ctx.fillStyle = `rgba(215, 244, 255, ${Math.min(0.82, W.flash * 0.85).toFixed(3)})`;
      ctx.fillRect(0, 0, VW, VH);
    }

    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);
    const a = clamp((t - 0.25) / 0.35, 0, 1) * clamp((cs.dur - 0.35 - t) / 0.35, 0, 1);
    if (a > 0) {
      ctx.save(); ctx.globalAlpha = a;
      let hdr = 'SAN SALVACION DESERT // ANTI-ASTEROID RAILGUN NETWORK';
      let hdrCol = '#ffaa44';
      let sub = '8× 1200MM TURRETS SIGHTED (TURRET #4 INOPERABLE · 7 ACTIVE)';
      let subCol = '#f2dcb4';
      if (t >= 3.8 && t < 7.6) {
        hdr = 'STONEHENGE NETWORK — ALL 7 TURRETS SYNCHRONIZING ELEVATION';
        hdrCol = '#ffd24a';
        sub = `ELECTROMAGNETIC CAPACITORS CHARGING (${Math.round((cs.chargeFrac || 0) * 100)}%)...`;
        subCol = '#ffe29a';
      } else if (t >= 7.6 && t < 11.2) {
        hdr = '⚠ WARNING — 1200MM 7-GUN VOLLEY DISCHARGED!';
        hdrCol = '#ff3a3a';
        sub = 'MASSIVE AIRBURST SHOCKWAVE — STAY BELOW 2,000 FT (AGL 600M)!';
        subCol = '#ff6a5a';
      } else if (t >= 11.2) {
        hdr = 'IAF STRIKE FLIGHT — LOW-ALTITUDE DESERT INFILTRATION';
        hdrCol = '#7dff8a';
        sub = 'MAINTAIN AGL 600M OR BELOW UNTIL 8KM RADAR BLIND ZONE!';
        subCol = '#d8f4e2';
      }
      txt(ctx, hdr, VW / 2, bar + 32, hdrCol, 'center', 17);
      txt(ctx, sub, VW / 2, VH - bar - 20, subCol, 'center', 18);
      ctx.restore();
    }

    if (t >= 11.4 && t <= 14.1) {
      const ta = clamp((t - 11.4) / 0.45, 0, 1) * clamp((14.1 - t) / 0.45, 0, 1);
      if (ta > 0.01) {
        ctx.save(); ctx.globalAlpha = ta;
        ctx.fillStyle = 'rgba(12, 10, 8, 0.56)';
        ctx.fillRect(VW * 0.20, VH * 0.36, VW * 0.60, VH * 0.22);
        ctx.strokeStyle = 'rgba(255, 184, 72, 0.88)';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(VW * 0.20, VH * 0.36, VW * 0.60, VH * 0.22);
        txt(ctx, 'STONEHENGE', VW / 2, VH * 0.458, '#ffd24a', 'center', Math.round(VH * 0.066));
        txt(ctx, 'STONEHENGE OFFENSIVE  //  궤도의 파수꾼', VW / 2, VH * 0.535, '#f2e8d4', 'center', Math.round(VH * 0.025));
        ctx.restore();
      }
    }

    if (cs.skippable) {
      txt(ctx, '[SPACE / ESC] SKIP CUTSCENE', VW - 24, VH - Math.max(16, bar * 0.42), 'rgba(210, 232, 245, 0.82)', 'right', 13);
    }
    drawRadioComms(ctx, W);
    const dark = Math.max(clamp(1 - t / 0.35, 0, 1), clamp((t - (cs.dur - 0.45)) / 0.45, 0, 1));
    if (dark > 0) { ctx.fillStyle = `rgba(0,0,0,${dark.toFixed(3)})`; ctx.fillRect(0, 0, VW, VH); }
    return;
  }
  if (cs.mode === 'aquila_victory_break') {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);
    const a = clamp((t - 0.6) / 0.4, 0, 1) * clamp((cs.dur - 0.6 - t) / 0.4, 0, 1);
    if (a > 0) {
      ctx.save(); ctx.globalAlpha = a;
      txt(ctx, 'Erusean Air Force, 156th Tactical Fighter Wing', VW / 2, VH * 0.47, '#e8eef2', 'center', Math.round(VH * 0.03));
      txt(ctx, '"AQUILA"', VW / 2, VH * 0.47 + VH * 0.105, '#ff6a5a', 'center', Math.round(VH * 0.095));
      ctx.restore();
    }
    drawRadioComms(ctx, W);
    const dark = Math.max(clamp(1 - t / 0.4, 0, 1), clamp((t - (cs.dur - 0.55)) / 0.55, 0, 1));
    if (dark > 0) { ctx.fillStyle = `rgba(0,0,0,${dark.toFixed(3)})`; ctx.fillRect(0, 0, VW, VH); }
    return;
  }
  if (cs.mode === 'm9_stauros_intro') {
    // 극지방 빙하 안개 & 다층 강설(Snowfall) 레이어
    ctx.fillStyle = 'rgba(18, 34, 52, 0.12)';
    ctx.fillRect(0, 0, VW, VH);
    if (cs.snowflakes && cs.snowflakes.length) {
      ctx.save();
      for (const sf of cs.snowflakes) {
        const sx = (((sf.x + sf.driftX * t + Math.sin(t * 1.3 + sf.phase) * 0.014) % 1) + 1) % 1;
        const sy = (((sf.y + sf.spdY * t) % 1) + 1) % 1;
        ctx.fillStyle = `rgba(232, 244, 255, ${(0.25 + sf.depth * 0.48).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(sx * VW, sy * VH, sf.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    if (W.flash > 0.01) {
      ctx.fillStyle = `rgba(210, 245, 255, ${Math.min(0.75, W.flash * 0.78).toFixed(3)})`;
      ctx.fillRect(0, 0, VW, VH);
    }

    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);
    const a = clamp((t - 0.25) / 0.35, 0, 1) * clamp((cs.dur - 0.35 - t) / 0.35, 0, 1);
    if (a > 0) {
      ctx.save(); ctx.globalAlpha = a;
      let hdr = 'ARCTIC SECTOR // SONNE ISLAND GLACIAL FORTRESS';
      let hdrCol = '#8ae6ff';
      let sub = '4.3KM ELECTROMAGNETIC LAUNCH FACILITY "CHANDELIER" SIGHTED';
      let subCol = '#dcf4ff';
      if (t >= 3.8 && t < 7.6) {
        hdr = 'CHANDELIER RAILGUN — 3,800M ACCELERATOR CHARGING';
        hdrCol = '#ffd24a';
        sub = `COOLING UNITS AT MAX OUTPUT — RAIL CHARGE ${Math.round((cs.chargeFrac || 0) * 100)}%`;
        subCol = '#ffe6a8';
      } else if (t >= 7.6 && t < 11.2) {
        hdr = '⚠ WARNING — STAUROS CRUISE MISSILE LAUNCH DETECTED';
        hdrCol = '#ff5a4a';
        sub = 'SUPERSONIC MULTI-WARHEAD CAPSULE DISCHARGED — SHOCKWAVE!';
        subCol = '#ff8a7a';
      } else if (t >= 11.2) {
        hdr = 'IAF BAKERY SQUADRON — DIVING ON CHANDELIER FORTRESS';
        hdrCol = '#7dff8a';
        sub = 'DESTROY ALL 10 COOLING UNITS BEFORE NEXT SALVO!';
        subCol = '#d8f4e2';
      }
      txt(ctx, hdr, VW / 2, bar + 32, hdrCol, 'center', 17);
      txt(ctx, sub, VW / 2, VH - bar - 20, subCol, 'center', 18);
      ctx.restore();
    }

    if (t >= 11.4 && t <= 14.1) {
      const ta = clamp((t - 11.4) / 0.45, 0, 1) * clamp((14.1 - t) / 0.45, 0, 1);
      if (ta > 0.01) {
        ctx.save(); ctx.globalAlpha = ta;
        ctx.fillStyle = 'rgba(6, 14, 24, 0.56)';
        ctx.fillRect(VW * 0.20, VH * 0.36, VW * 0.60, VH * 0.22);
        ctx.strokeStyle = 'rgba(138, 230, 255, 0.88)';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(VW * 0.20, VH * 0.36, VW * 0.60, VH * 0.22);
        txt(ctx, 'CHANDELIER', VW / 2, VH * 0.458, '#e8f8ff', 'center', Math.round(VH * 0.066));
        txt(ctx, 'OPERATION SNOWFALL  //  겨울의 궁전', VW / 2, VH * 0.535, '#8ae6ff', 'center', Math.round(VH * 0.025));
        ctx.restore();
      }
    }

    if (cs.skippable) {
      txt(ctx, '[SPACE / ESC] SKIP CUTSCENE', VW - 24, VH - Math.max(16, bar * 0.42), 'rgba(210, 232, 245, 0.82)', 'right', 13);
    }
    drawRadioComms(ctx, W);
    const dark = Math.max(clamp(1 - t / 0.35, 0, 1), clamp((t - (cs.dur - 0.45)) / 0.45, 0, 1));
    if (dark > 0) { ctx.fillStyle = `rgba(0,0,0,${dark.toFixed(3)})`; ctx.fillRect(0, 0, VW, VH); }
    return;
  }
  if (cs.mode === 'm9_w2_trench') {
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);
    const a = clamp((t - 0.3) / 0.4, 0, 1) * clamp((cs.dur - 0.4 - t) / 0.4, 0, 1);
    if (a > 0) {
      ctx.save(); ctx.globalAlpha = a;
      let hdr = 'ALL 10 MAIN COOLING UNITS DESTROYED — THERMAL OVERLOAD FAILURE';
      let hdrCol = '#ff8a4a';
      let sub = '⚠ BARREL CORE STILL CHARGING — HIDDEN BACKUP COOLING DETECTED!';
      let subCol = '#ffd24a';
      if (t >= 5.5 && t < 11.5) {
        hdr = 'WASP 3 [W2] — DIVING INTO LOWER WARHEAD CONVEYOR TRENCH';
        hdrCol = '#6cf';
        sub = 'RECONNAISSANCE IN PROGRESS — ENTERING UNDER-BARREL CONVEYOR ACCESS...';
        subCol = '#a8e6ff';
      } else if (t >= 11.5 && t < 18.5) {
        hdr = 'WASP 3 [W2] — HIGH-SPEED TRENCH RUN (AGL 45M)';
        hdrCol = '#6cf';
        sub = 'EVADING INTERNAL CROSSBEAMS & FLAK FIRE — SCANNING CORE SECTION...';
        subCol = '#ffd24a';
      } else if (t >= 18.5 && t < 24.5) {
        if (t < 20.6) {
          hdr = 'TARGET CONFIRMED — BACK-UP COOLING UNIT LOCATED INSIDE TRENCH';
          hdrCol = '#ff9a3c';
          sub = 'TRANSMITTING BACK-UP C.UNIT COORDINATES TO FLIGHT LEAD...';
          subCol = '#ffd24a';
        } else {
          hdr = '⚠ MAYDAY! WASP 3 [W2] HIT BY INTERNAL AA — PILOT EJECTING!';
          hdrCol = '#ff3a3a';
          sub = cs.ejected
            ? 'EJECTION CONFIRMED OVER ICE SHEET — COMPLETE W2\'S MISSION!'
            : 'W2 LOSING CONTROL — EXITING NORTH TRENCH PORTAL!';
          subCol = '#ff5a4a';
        }
      } else if (t >= 24.5) {
        hdr = 'NEW PRIMARY OBJECTIVE — LOWER WARHEAD CONVEYOR TRENCH';
        hdrCol = '#7dff8a';
        sub = 'APPROACH FROM SOUTH [ENTRY] PORTAL AT LOW ALTITUDE — DESTROY BACK-UP C.UNIT!';
        subCol = '#7dff8a';
        const bannerA = clamp((t - 24.7) / 0.45, 0, 1) * clamp((cs.dur - 0.5 - t) / 0.45, 0, 1);
        if (bannerA > 0) {
          ctx.save();
          ctx.globalAlpha = bannerA;
          ctx.fillStyle = 'rgba(8, 16, 26, 0.72)';
          ctx.fillRect(VW * 0.16, VH * 0.36, VW * 0.68, VH * 0.21);
          ctx.strokeStyle = 'rgba(255, 195, 70, 0.88)';
          ctx.lineWidth = 2;
          ctx.strokeRect(VW * 0.16, VH * 0.36, VW * 0.68, VH * 0.21);
          txt(ctx, 'MISSION UPDATE', VW / 2, VH * 0.445, '#ffd24a', 'center', Math.round(VH * 0.056));
          txt(ctx, 'DESTROY BACK-UP COOLING UNIT INSIDE LOWER TRENCH [ENTRY]', VW / 2, VH * 0.525, '#e8f5ff', 'center', Math.round(VH * 0.024));
          ctx.restore();
        }
      }
      txt(ctx, hdr, VW / 2, bar + 32, hdrCol, 'center', 17);
      txt(ctx, sub, VW / 2, VH - bar - 20, subCol, 'center', 19);
      ctx.restore();
    }
    if (cs.skippable) {
      txt(ctx, '[SPACE / ESC] SKIP CUTSCENE', VW - 24, VH - Math.max(16, bar * 0.42), 'rgba(210, 232, 245, 0.82)', 'right', 13);
    }
    drawRadioComms(ctx, W);
    const dark = Math.max(clamp(1 - t / 0.38, 0, 1), clamp((t - (cs.dur - 0.5)) / 0.5, 0, 1));
    if (dark > 0) { ctx.fillStyle = `rgba(0,0,0,${dark.toFixed(3)})`; ctx.fillRect(0, 0, VW, VH); }
    return;
  }
  if (cs.mode === 'sub_cannon_intro') {
    if (W.flash > 0.01) {
      ctx.fillStyle = `rgba(255, 226, 178, ${Math.min(0.75, W.flash * 0.82).toFixed(3)})`;
      ctx.fillRect(0, 0, VW, VH);
    }
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);
    const a = clamp((t - 0.25) / 0.35, 0, 1) * clamp((cs.dur - 0.35 - t) / 0.35, 0, 1);
    if (a > 0) {
      ctx.save(); ctx.globalAlpha = a;
      let hdr = 'ALICORN — AFT TRIM TANKS FLOODING · BALLAST SYSTEM DESTROYED';
      let hdrCol = '#ff9a4a';
      let sub = '600MM STRATEGIC RAIL CANNON ELEVATING (' + Math.round((W.sub && W.sub.cannonPitch) || 0) + '°)';
      let subCol = '#ffd24a';
      if (t >= 3.8 && t < 7.4) {
        hdr = '⚠ CRITICAL — 600MM RAIL CANNON CAPACITORS CHARGING (' + Math.round((cs.chargeFrac || 0) * 100) + '%)';
        hdrCol = '#ff3a3a';
        sub = cs.testShotFired
          ? '⚠ WARNING DISCHARGE FIRED — NEXT SHOT TARGETING CAPITAL!'
          : 'WMD WARHEAD LOADED — ELECTROMAGNETIC DISCHARGE IMMINENT!';
        subCol = '#ff6a5a';
      } else if (t >= 7.4) {
        hdr = 'PHASE 3 — SALVATION // STRATEGIC RAIL CANNON DEPLOYED';
        hdrCol = '#ff4a5a';
        sub = 'STRIKE THE EXPOSED LOWER RAIL CANNON CORE (4,500HP)!';
        subCol = '#ffe2a8';
      }
      txt(ctx, hdr, VW / 2, bar + 32, hdrCol, 'center', 17);
      txt(ctx, sub, VW / 2, VH - bar - 20, subCol, 'center', 18);
      ctx.restore();
    }

    if (t >= 7.6 && t <= 10.1) {
      const ta = clamp((t - 7.6) / 0.4, 0, 1) * clamp((10.1 - t) / 0.4, 0, 1);
      if (ta > 0.01) {
        ctx.save(); ctx.globalAlpha = ta;
        ctx.fillStyle = 'rgba(14, 6, 10, 0.56)';
        ctx.fillRect(VW * 0.20, VH * 0.36, VW * 0.60, VH * 0.22);
        ctx.strokeStyle = 'rgba(255, 68, 88, 0.88)';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(VW * 0.20, VH * 0.36, VW * 0.60, VH * 0.22);
        txt(ctx, 'SALVATION', VW / 2, VH * 0.458, '#ff5a62', 'center', Math.round(VH * 0.068));
        txt(ctx, '600MM STRATEGIC RAIL CANNON DEPLOYED', VW / 2, VH * 0.535, '#f4e8e8', 'center', Math.round(VH * 0.025));
        ctx.restore();
      }
    }

    if (cs.skippable) {
      txt(ctx, '[SPACE / ESC] SKIP CUTSCENE', VW - 24, VH - Math.max(16, bar * 0.42), 'rgba(210, 232, 245, 0.82)', 'right', 13);
    }
    drawRadioComms(ctx, W);
    const dark = Math.max(clamp(1 - t / 0.35, 0, 1), clamp((t - (cs.dur - 0.45)) / 0.45, 0, 1));
    if (dark > 0) { ctx.fillStyle = `rgba(0,0,0,${dark.toFixed(3)})`; ctx.fillRect(0, 0, VW, VH); }
    return;
  }
  if (cs.mode === 'squad_reinforce' || cs.mode === 'm6_grand_formation') {
    if (cs.awacs) {
      const aws = proj([cs.awacs.pos[0], cs.awacs.pos[1] + 18, cs.awacs.pos[2]]);
      if (aws) {
        ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 1.8;
        ctx.strokeRect(aws[0] - 22, aws[1] - 14, 44, 28);
        txt(ctx, cs.awacs.label || 'AWACS', aws[0], aws[1] - 20, '#ffd24a', 'center', 13);
      }
    }
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);
    const dur = cs.dur || 6.2;
    const a = clamp((t - 0.8) / 0.4, 0, 1) * clamp((dur - 0.7 - t) / 0.4, 0, 1);
    if (a > 0) {
      ctx.save(); ctx.globalAlpha = a;
      txt(ctx, cs.unitText, VW / 2, VH * 0.47, '#e8eef2', 'center', Math.round(VH * 0.03));
      txt(ctx, cs.callsignText, VW / 2, VH * 0.47 + VH * 0.105, cs.badgeCol || '#ffffff', 'center', Math.round(VH * 0.09));
      ctx.restore();
    }
    drawRadioComms(ctx, W);
    const dark = Math.max(clamp(1 - t / 0.45, 0, 1), clamp((t - (dur - 0.65)) / 0.65, 0, 1));
    if (dark > 0) { ctx.fillStyle = `rgba(0,0,0,${dark.toFixed(3)})`; ctx.fillRect(0, 0, VW, VH); }
    return;
  }

  if (cs.mode === 'icbm_fail') {
    if (!cs.reentry.impacted) {
      const rs = proj(cs.reentry.pos);
      if (rs) {
        ctx.strokeStyle = '#ff3a3a'; ctx.lineWidth = 2.5;
        ctx.strokeRect(rs[0] - 22, rs[1] - 22, 44, 44);
        txt(ctx, `R-36 MIRV WARHEAD [ALT ${(cs.reentry.pos[1] | 0)}m] — TERMINAL IMPACT`, rs[0], rs[1] - 30, '#ff4a4a', 'center', 14);
      }
      const hs = proj([cs.hqPos[0], cs.hqPos[1] + 25, cs.hqPos[2]]);
      if (hs) {
        txt(ctx, 'PTO ASIAN COMMAND HQ [JINHAE]', hs[0], hs[1] + 44, '#7dff8a', 'center', 13);
      }
    }
    if (cs.flash > 0) {
      ctx.fillStyle = `rgba(255, 250, 240, ${clamp(cs.flash, 0, 1).toFixed(3)})`;
      ctx.fillRect(0, 0, VW, VH);
    }
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);
    if (cs.reentry.impacted && t > 3.4) {
      const a2 = clamp((t - 3.4) / 0.8, 0, 1);
      ctx.save(); ctx.globalAlpha = a2;
      txt(ctx, 'R-36 ICBM IMPACT CONFIRMED — PTO ASIAN HQ DESTROYED', VW / 2, bar + 38, '#ff4a4a', 'center', 20);
      ctx.restore();
    }
    drawRadioComms(ctx, W);
    const dur = cs.dur || 8.6;
    const dark = Math.max(clamp(1 - t / 0.4, 0, 1), clamp((t - (dur - 0.9)) / 0.9, 0, 1));
    if (dark > 0) { ctx.fillStyle = `rgba(0,0,0,${dark.toFixed(3)})`; ctx.fillRect(0, 0, VW, VH); }
    return;
  }

  // X-40 (MOON 11) 등장 컷신 전용 오버레이: 급강하 중 붉은 레일건 조준 레이저 & 수직 상승 경보 HUD
  if (cs.mode === 'x40_intro' && cs.ac) {
    if (t < 1.6) {
      const p0 = V.madd(cs.ac.pos, cs.ac.f, 10), p1 = V.madd(p0, cs.ac.f, 3800);
      const cp = clipBeam2D(p0, p1);
      if (cp) {
        const s0 = cp[0], s1 = cp[1];
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 25, 25, 0.72)'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 190, 190, 0.95)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
        ctx.restore();
      }
    }
    const as = proj(cs.ac.pos);
    if (as) {
      ctx.strokeStyle = '#ff3a3a'; ctx.lineWidth = 2;
      ctx.strokeRect(as[0] - 24, as[1] - 24, 48, 48);
      txt(ctx, t < 2.4 ? 'WARNING: HIGH-ENERGY EML SIGNATURE' : t < 4.2 ? '60G PULL-UP DETECTED [ENSI ACTIVE]' : 'BOGEY ASCENDING — THE SKY IS NO LIMIT', as[0], as[1] - 32, '#ff5a5a', 'center', 13);
    }
  }

  // Su-57 컷신: 상승하는 ICBM에 전략 탄도미사일 추적 경보 마커 표시
  if (cs.mode === 'icbm' && cs.icbm) {
    const icS = proj([cs.icbm.pos[0], cs.icbm.pos[1] + 30, cs.icbm.pos[2]]);
    if (icS) {
      ctx.strokeStyle = '#ff4a4a'; ctx.lineWidth = 2;
      ctx.strokeRect(icS[0] - 24, icS[1] - 24, 48, 48);
      txt(ctx, `R-36 ICBM LAUNCH DETECTED [ALT ${(cs.icbm.pos[1] | 0)}m]`, icS[0], icS[1] - 32, '#ff5a5a', 'center', 13);
    }
  }

  // F-22A 컷신: 커미사르 1(F-22A)의 전술 HUD 시점에서 플레이어(STRAY)에게 처형 락온 박스를 걸고 미사일을 쏘는 연출
  if (cs.mode === 'f22pov' && W.player) {
    const ps = proj(W.player.pos);
    if (ps) {
      const locked = t >= 1.5;
      const col = locked ? '#ff3a3a' : '#ffaa3a';
      const sz = locked ? 26 : Math.max(26, 68 - t * 28);
      ctx.strokeStyle = col; ctx.lineWidth = 2.5;
      ctx.strokeRect(ps[0] - sz, ps[1] - sz, sz * 2, sz * 2);
      if (locked) {
        ctx.beginPath();
        ctx.moveTo(ps[0], ps[1] - sz - 8); ctx.lineTo(ps[0] + sz + 8, ps[1]);
        ctx.lineTo(ps[0], ps[1] + sz + 8); ctx.lineTo(ps[0] - sz - 8, ps[1]);
        ctx.closePath(); ctx.stroke();
      }
      txt(ctx, locked ? 'TGT: WASP 2 [STRAY] — EXECUTION LOCK' : 'ACQUIRING TARGET: WASP 2 [STRAY]...', ps[0], ps[1] - sz - 14, col, 'center', 14);
      if (t >= 3.0) {
        txt(ctx, ((t * 6) | 0) % 2 === 0 ? '◀ FOX 3 — INTERNAL BAY LAUNCH ▶' : '◀ WEAPON AWAY ▶', ps[0], ps[1] + sz + 24, '#ff3a3a', 'center', 15);
      }
    }
  }

  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);
  const a = clamp((t - C.textIn) / 0.4, 0, 1) * clamp((C.textOut - t) / 0.4, 0, 1);
  if (a > 0) {
    ctx.save(); ctx.globalAlpha = a;
    txt(ctx, A.unit, VW / 2, VH * 0.47, '#e8eef2', 'center', Math.round(VH * 0.03));
    txt(ctx, A.callsign, VW / 2, VH * 0.47 + VH * 0.11, '#ffffff', 'center', Math.round(VH * 0.095));
    ctx.restore();
  }
  drawRadioComms(ctx, W);
  const dark = Math.max(clamp(1 - t / C.fadeIn, 0, 1), clamp((t - (C.dur - C.fadeOut)) / C.fadeOut, 0, 1));
  if (dark > 0) { ctx.fillStyle = `rgba(0,0,0,${dark.toFixed(3)})`; ctx.fillRect(0, 0, VW, VH); }
}

let _hudLabelBoxes = [];

function resetHudLabelDeconflict() { _hudLabelBoxes = []; }

function deconflictHudLabelY(x, y, textStr, align, fontSize, dirPref) {
  const fs = fontSize || 12;
  const w = Math.max(44, String(textStr || '').length * (fs * 0.62) + 10);
  const h = fs + 3;
  const x0 = align === 'left' ? x : align === 'right' ? x - w : x - w * 0.5;
  const x1 = x0 + w;
  const step = (dirPref < 0 ? -1 : 1) * (fs + 3);
  let curY = y;
  for (let tries = 0; tries < 7; tries++) {
    const y0 = curY - fs, y1 = curY + 3;
    let hit = false;
    for (const b of _hudLabelBoxes) {
      if (x0 < b.x1 && x1 > b.x0 && y0 < b.y1 && y1 > b.y0) { hit = true; break; }
    }
    if (!hit) break;
    curY += step;
  }
  const finalY = clamp(curY, 24, VH - 20);
  _hudLabelBoxes.push({ x0, x1, y0: finalY - fs, y1: finalY + 3 });
  return finalY;
}

function txtHudMarker(ctx, s, x, y, col, align, size, dirPref) {
  const safeY = deconflictHudLabelY(x, y, s, align || 'center', size || 12, dirPref || 1);
  txt(ctx, s, x, safeY, col, align, size);
}

function drawAllyMarkers(ctx, W) {
  const P = W.player;
  const groups = (typeof ALLIES !== 'undefined' && ALLIES.groups) ? ALLIES.groups : [];
  for (let gi = 0; gi < groups.length; gi++) {
    const g = (W.allies || []).filter((a) => a.grp === gi && a.alive); if (!g.length) continue;
    const cen = g.reduce((m, a) => V.add(m, V.mul(a.pos, 1 / g.length)), [0, 0, 0]), s = proj(cen); if (!s) continue;
    const dk = V.dist(cen, P.pos) / 1000, r = 10;
    const lbl = groups[gi].label || (groups[gi].kind === 'tank' ? 'FRIENDLY ARMOR' : 'FRIENDLY APC');
    ctx.strokeStyle = '#5fd'; ctx.lineWidth = 2; ctx.strokeRect(s[0] - r, s[1] - r, r * 2, r * 2);
    txtHudMarker(ctx, `${lbl} x${g.length} ${dk.toFixed(1)}km`, s[0], s[1] + r + 14, '#5fd', 'center', 11, 1);
  }
}

function drawRetreatInfo(ctx, W) {
  const P = W.player;
  if (W.phase === 'RETREAT' && W.retreatPt) {
    const rp = W.retreatPt, dx = rp[0] - P.pos[0], dz = rp[2] - P.pos[2], dk = Math.hypot(dx, dz) / 1000;
    const hf = V.norm([P.f[0], 0, P.f[2]]), hr = [hf[2], 0, -hf[0]], brg = Math.atan2(dx * hr[0] + dz * hr[2], dx * hf[0] + dz * hf[2]) * R2D;
    txt(ctx, `RETREAT ${dk.toFixed(1)}km  상대방위 ${brg.toFixed(0)}°  (서쪽)`, 20, 66, '#ffd24a', 'left', 14);
    const s = proj(rp);
    if (s) {
      ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 3; const r = 18;
      ctx.beginPath(); ctx.moveTo(s[0], s[1] - r); ctx.lineTo(s[0] + r, s[1]); ctx.lineTo(s[0], s[1] + r); ctx.lineTo(s[0] - r, s[1]); ctx.closePath(); ctx.stroke();
      txt(ctx, `RETREAT ${dk.toFixed(0)}km`, s[0], s[1] - r - 6, '#ffd24a', 'center', 13);
    }
  }
  if (W.tpAt != null && W.t - W.tpAt < 1.2) { ctx.fillStyle = `rgba(0,0,0,${(1 - (W.t - W.tpAt) / 1.2).toFixed(3)})`; ctx.fillRect(0, 0, VW, VH); }
}

function drawBombObj(ctx, b) {
  if (b.isSub) {
    const isHomingSkeet = !!(b.smartSub && b.skeetTarget && b.skeetTarget.alive);
    if (b.trail.length > 1) {
      ctx.strokeStyle = isHomingSkeet ? 'rgba(110, 240, 255, 0.72)' : 'rgba(255, 220, 110, 0.55)'; ctx.lineWidth = isHomingSkeet ? 1.6 : 1.2; ctx.beginPath();
      let first = true; for (const p of [...b.trail, b.pos]) { const q = proj(p); if (!q) { first = true; continue; } first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); first = false; }
      ctx.stroke();
    }
    const c = toCam(b.pos); if (c[2] < 1) return;
    const q = toScr(c);
    ctx.fillStyle = isHomingSkeet ? '#7df3ff' : '#ffd24a'; ctx.beginPath(); ctx.arc(q[0], q[1], isHomingSkeet ? 2.8 : 2.2, 0, 7); ctx.fill();
    return;
  }
  if (b.trail.length > 1) { ctx.strokeStyle = 'rgba(200,200,200,0.45)'; ctx.lineWidth = 1.5; ctx.beginPath(); let first = true; for (const p of [...b.trail, b.pos]) { const q = proj(p); if (!q) { first = true; continue; } first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); first = false; } ctx.stroke(); }
  const c = toCam(b.pos), q = toScr(c);
  if (!q || c[2] <= 0.1) return;
  const bSpec = (typeof BOMB !== 'undefined' && b.type && BOMB[b.type]) ? BOMB[b.type] : null;
  const bRad = (bSpec && Number.isFinite(bSpec.radius)) ? bSpec.radius : 40;
  const r = Math.max(2.5, (bRad * 0.12 * FOCAL) / c[2]);
  ctx.fillStyle = '#2b2b2b'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 7); ctx.fill(); ctx.stroke();
}

function drawSamMissile(ctx, s) {
  if (s.trail.length > 1) { ctx.strokeStyle = 'rgba(235,235,235,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); let first = true; for (const p of [...s.trail, s.pos]) { const q = proj(p); if (!q) { first = true; continue; } first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); first = false; } ctx.stroke(); }
  const a = proj(s.pos), b = proj(V.madd(s.pos, V.norm(s.vel), -12));
  if (a && b) { ctx.strokeStyle = s.lost ? '#999' : '#ff6a4a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
}

function drawAltMissile(ctx, m) {
  if (m.trail.length > 1) { ctx.strokeStyle = 'rgba(255,90,90,0.65)'; ctx.lineWidth = 2; ctx.beginPath(); let first = true; for (const p of [...m.trail, m.pos]) { const q = proj(p); if (!q) { first = true; continue; } first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); first = false; } ctx.stroke(); }
  const a = proj(m.pos), b = proj(V.madd(m.pos, V.norm(m.vel), -14));
  if (a && b) { ctx.strokeStyle = m.lost ? '#999' : '#f22'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
}

function drawAgmMissileObj(ctx, a) {
  if (a.trail.length > 1) { ctx.strokeStyle = 'rgba(235,225,180,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); let first = true; for (const p of [...a.trail, a.pos]) { const q = proj(p); if (!q) { first = true; continue; } first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); first = false; } ctx.stroke(); }
  const s = proj(a.pos), s2 = proj(V.madd(a.pos, V.norm(a.vel), -10));
  if (s && s2) { ctx.strokeStyle = '#ffd36a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s2[0], s2[1]); ctx.stroke(); }
}

function drawKh59MissileObj(ctx, a) {
  if (a.trail.length > 1) { ctx.strokeStyle = 'rgba(255,190,140,0.6)'; ctx.lineWidth = 2; ctx.beginPath(); let first = true; for (const p of [...a.trail, a.pos]) { const q = proj(p); if (!q) { first = true; continue; } first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); first = false; } ctx.stroke(); }
  const s = proj(a.pos), s2 = proj(V.madd(a.pos, V.norm(a.vel), -10));
  if (s && s2) { ctx.strokeStyle = '#ff9a4a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s2[0], s2[1]); ctx.stroke(); }
}

function drawGroundTargets(ctx, W) {
  const P = W.player;
  if (W.mission === 4 || W.mission === 8) {
    if (W.carrier && W.carrier.alive) {
      const cs = proj([W.carrier.pos[0], 24, W.carrier.pos[2]]);
      const cdk = V.dist(W.carrier.pos, P.pos) / 1000;
      const cPct = Math.max(1, Math.round((W.carrier.hp / W.carrier.hpMax) * 100));
      if (cs) {
        const cCol = cPct < 40 ? '#ff5555' : '#5cf';
        ctx.strokeStyle = cCol; ctx.lineWidth = 2;
        ctx.strokeRect(cs[0] - 16, cs[1] - 12, 32, 24);
        txt(ctx, `PTOS ENTERPRISE ${cdk.toFixed(1)}km [HP ${cPct}%]`, cs[0], cs[1] - 16, cCol, 'center', 11);
      }
    }
    const ab = MISSION7.airbasePos;
    const as = proj([ab[0], 12, ab[2]]);
    const adk = V.dist(ab, P.pos) / 1000;
    if (as) {
      ctx.strokeStyle = '#7dff8a'; ctx.lineWidth = 1.8;
      ctx.strokeRect(as[0] - 14, as[1] - 10, 28, 20);
      txt(ctx, `AIRBASE ${adk.toFixed(1)}km`, as[0], as[1] - 14, '#7dff8a', 'center', 11);
    }
    for (const pt of (W.patrols || [])) {
      if (!pt.alive) continue;
      const ps = proj(pt.pos);
      if (!ps) continue;
      const pdk = V.dist(pt.pos, P.pos) / 1000;
      const pPct = Math.max(1, Math.round((pt.hp / pt.hpMax) * 100));
      const pCol = pPct < 45 ? '#ff6a4a' : '#6ef2b8';
      ctx.strokeStyle = pCol; ctx.lineWidth = 1.8;
      ctx.strokeRect(ps[0] - 13, ps[1] - 9, 26, 18);
      txt(ctx, `${pt.callsign} [초계기 · HP ${pPct}%] ${pdk.toFixed(1)}km`, ps[0], ps[1] - 14, pCol, 'center', 11);
    }
  }
  if (W.mission === 5.5) {
    // 1) 남쪽 PTOS 엔터프라이즈 귀환/이함 마커
    if (W.carrier) {
      const cs = proj([W.carrier.pos[0], 24, W.carrier.pos[2]]);
      const cdk = V.dist(W.carrier.pos, P.pos) / 1000;
      if (cs) {
        const isRtb = W.phase === 'RTB' || W.phase === 'ABORT_RTB';
        const cCol = isRtb ? '#7dff8a' : '#5cf';
        ctx.strokeStyle = cCol; ctx.lineWidth = isRtb ? 2.8 : 1.8;
        ctx.strokeRect(cs[0] - 16, cs[1] - 12, 32, 24);
        txt(ctx, `PTOS ENTERPRISE ${cdk.toFixed(1)}km${isRtb ? ' [LAND HERE - GEAR DN]' : ''}`, cs[0], cs[1] - 18, cCol, 'center', 12);
      }
    }
    // 2) 북쪽 목표 복합단지(SILO) 마커
    if (W.silo && W.silo.alive && isTargetVisibleFromPos(P.pos, W.silo.pos, 18)) {
      const s = proj(W.silo.pos);
      const dk = V.dist(W.silo.pos, P.pos) / 1000;
      if (s) {
        const armed = P.pal && P.pal.armed;
        const col = armed ? '#ff3a3a' : '#ffd24a';
        ctx.strokeStyle = col; ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.moveTo(s[0], s[1] - 18); ctx.lineTo(s[0] + 18, s[1]); ctx.lineTo(s[0], s[1] + 18); ctx.lineTo(s[0] - 18, s[1]); ctx.closePath(); ctx.stroke();
        txt(ctx, `PRIMARY TARGET [ESF COMPLEX] ${dk.toFixed(1)}km`, s[0], s[1] - 24, col, 'center', 13);
      }
    }
    // 3) 레이더 진지 마커: 내 시선(카메라)에서 산벽에 가려지지 않고 직접 보이는(hasLOS) 레이더 진지만 마커를 표시
    const failCnt = (P && P.pal) ? P.pal.failCount : 0;
    for (const g of W.ground) {
      if (!g.alive || g.kind !== 'sam') continue;
      const d = V.dist(g.pos, P.pos);
      if (d > (MISSION45.proxScanRange || 26000)) continue;
      const ant = [g.pos[0], g.pos[1] + 10, g.pos[2]];
      if (!hasLOS(CAM.pos, ant)) continue; // 산 뒤에 가려진 레이더는 내 시선에서 안 보이므로 HUD 마커도 띄우지 않음!
      const s = proj(ant);
      if (s) {
        const inside = typeof isPointInRadarCone === 'function' && isPointInRadarCone(g, P.pos, failCnt);
        const col = inside ? '#ff3a3a' : '#7dff8a';
        ctx.strokeStyle = col; ctx.lineWidth = 1.8;
        ctx.strokeRect(s[0] - 8, s[1] - 8, 16, 16);
        txt(ctx, `RADAR ${(d / 1000).toFixed(1)}km`, s[0], s[1] - 12, col, 'center', 11);
      }
    }
    return;
  }
  if (W.mission === 5.6 && W.m56 && typeof MISSION56 !== 'undefined') {
    const m56 = W.m56;
    const ap = MISSION56.airportPos;
    const aps = proj([ap[0], 35, ap[2]]);
    const apk = V.dist(ap, P.pos) / 1000;
    if (aps) {
      const col = m56.inDropZone ? '#ff4a3a' : '#ffd24a';
      ctx.strokeStyle = col; ctx.lineWidth = 2.6;
      ctx.beginPath(); ctx.moveTo(aps[0], aps[1] - 20); ctx.lineTo(aps[0] + 20, aps[1]); ctx.lineTo(aps[0], aps[1] + 20); ctx.lineTo(aps[0] - 20, aps[1]); ctx.closePath(); ctx.stroke();
      txt(ctx, `TARGET: 군민겸용 국제공항 ${apk.toFixed(1)}km [파괴 ${m56.destructPct || 0}%]`, aps[0], aps[1] - 26, col, 'center', 13);
    }
    for (const g of W.ground || []) {
      if (!g.alive) continue;
      const d = V.dist(g.pos, P.pos);
      if (d > 22000) continue;
      const gs = proj([g.pos[0], g.pos[1] + 10, g.pos[2]]);
      if (!gs) continue;
      const isMil = g.kind === 'aag' || g.m56Zone === 'MIL';
      const col = g.kind === 'aag' ? '#ff5555' : (isMil ? '#ff8a4a' : '#ffcf66');
      ctx.strokeStyle = col; ctx.lineWidth = 1.4;
      ctx.strokeRect(gs[0] - 6, gs[1] - 6, 12, 12);
      if (d < 9500) txt(ctx, g.name || (g.kind === 'aag' ? 'AAA' : 'TGT'), gs[0], gs[1] - 10, col, 'center', 9.5);
    }
    for (const bm of (m56.armada || [])) {
      if (!bm.alive) continue;
      const bs = proj(bm.pos);
      if (!bs) continue;
      const bd = V.dist(bm.pos, P.pos) / 1000;
      if (bd > 16) continue;
      ctx.strokeStyle = '#6ef2b8'; ctx.lineWidth = 1.3;
      ctx.strokeRect(bs[0] - 8, bs[1] - 6, 16, 12);
      txt(ctx, `${bm.callsign} ${bd.toFixed(1)}km`, bs[0], bs[1] - 10, '#6ef2b8', 'center', 9.5);
    }
    for (const al of (m56.airliners || [])) {
      if (!al.alive) continue;
      const als = proj(al.pos);
      if (!als) continue;
      const ad = V.dist(al.pos, P.pos) / 1000;
      if (ad > 28) continue;
      const isGo = al.state === 'GO_AROUND';
      const col = isGo ? '#7cd8ff' : '#d8f4ff';
      ctx.strokeStyle = col; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(als[0], als[1], 8, 0, Math.PI * 2); ctx.stroke();
      txt(ctx, `✈ ${al.callsign} [${isGo ? 'GO AROUND 복행' : 'APPROACH'}] ${ad.toFixed(1)}km`, als[0], als[1] - 13, col, 'center', 10.5);
    }
    return;
  }
  if (W.mission === 3 || W.mission === 4 || W.mission === 10) {
    // 공중 재보급 라인 방향 마커
    const rz = W.mission === 3 ? MISSION10_GROUND.resupplyLineZ : W.mission === 10 ? MISSION9.resupplyLineZ : MISSION3_FLEET.resupplyLineZ;
    const rhx = W.mission === 3 ? MISSION10_GROUND.resupplyHalfX : W.mission === 10 ? MISSION9.resupplyHalfX : MISSION3_FLEET.resupplyHalfX;
    const rPt = [clamp(P.pos[0], -rhx, rhx), Math.max(500, P.pos[1]), rz];
    const rs = proj(rPt), rdk = Math.abs(P.pos[2] - rz) / 1000;
    if (rs) {
      ctx.strokeStyle = '#5cf'; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
      ctx.strokeRect(rs[0] - 18, rs[1] - 10, 36, 20); ctx.setLineDash([]);
      txt(ctx, `AIR RESUPPLY LINE ${rdk.toFixed(1)}km${W.airResupplyCd > 0 ? ' (' + Math.ceil(W.airResupplyCd) + 's)' : ''}`, rs[0], rs[1] - 16, '#5cf', 'center', 12);
    }
  }
  for (const g of W.ground) {
    if (!g.alive) continue;
    if (!inCamFrustum(g.pos, 70)) continue;
    if (!isTargetVisibleFromPos(P.pos, g.pos, g.kind === 'ship' ? 22 : 10)) continue;
    if (g.kind === 'ship') {
      if (!g.alive) continue;
      const s = proj(g.pos); if (!s) continue;
      const dk = V.dist(g.pos, P.pos) / 1000, lock = g.state === 'LOCK', r = g.shipType === 'cvn' ? 18 : 14;
      const col = lock ? '#f44' : '#ff9a4a';
      ctx.strokeStyle = col; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(s[0], s[1] - r); ctx.lineTo(s[0] + r, s[1]); ctx.lineTo(s[0], s[1] + r); ctx.lineTo(s[0] - r, s[1]); ctx.closePath(); ctx.stroke();
      txtHudMarker(ctx, `${g.name} ${dk.toFixed(1)}km (${g.hp}HP)${lock ? ' [SAM LOCK]' : ''}`, s[0], s[1] - r - 6, col, 'center', 12, -1);
      continue;
    }
    if (g.kind === 'silo') {
      if (!g.alive) continue;
      const s = proj(g.pos); if (!s) continue;
      const dk = V.dist(g.pos, P.pos) / 1000, r = 17;
      ctx.strokeStyle = '#f84'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(s[0], s[1] - r); ctx.lineTo(s[0] + r, s[1]); ctx.lineTo(s[0], s[1] + r); ctx.lineTo(s[0] - r, s[1]); ctx.closePath(); ctx.stroke();
      txtHudMarker(ctx, `SILO ${dk.toFixed(1)}km (${Math.max(0, Math.round(g.hp / g.hpMax * 100))}%)`, s[0], s[1] - r - 6, '#f84', 'center', 12, -1);
      continue;
    }
    if (g.kind === 'redtarget') {   // [테스트] 붉은 목표 마커
      if (!g.alive) continue;
      const s = proj(g.pos); if (!s) continue;
      const dk = V.dist(g.pos, P.pos) / 1000, r = 15;
      ctx.strokeStyle = '#f33'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(s[0], s[1] - r); ctx.lineTo(s[0] + r, s[1]); ctx.lineTo(s[0], s[1] + r); ctx.lineTo(s[0] - r, s[1]); ctx.closePath(); ctx.stroke();
      txtHudMarker(ctx, `RED TGT (TEST) ${dk.toFixed(1)}km`, s[0], s[1] - r - 6, '#f33', 'center', 12, -1);
      continue;
    }
    if (!g.alive) continue;
    const s = proj(g.pos); if (!s) continue;
    const dk = V.dist(g.pos, P.pos) / 1000;
    if (g.kind === 'tank' || g.kind === 'apc') {
      const isHeavy = g.armorClass === 'HEAVY' || g.kind === 'tank';
      const col = isHeavy ? '#55ffff' : '#ffd24a';
      const r = isHeavy ? 12 : 9;
      ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(s[0], s[1] - r); ctx.lineTo(s[0] + r, s[1]); ctx.lineTo(s[0], s[1] + r); ctx.lineTo(s[0] - r, s[1]); ctx.closePath(); ctx.stroke();
      if (dk < 14) {
        const tag = isHeavy ? 'MBT [HEAT+]' : 'TRUCK [HE+]';
        txtHudMarker(ctx, `${tag} ${dk.toFixed(1)}km`, s[0], s[1] - r - 5, col, 'center', 11, -1);
      }
      continue;
    }
    const sam = g.kind === 'sam', lock = sam && g.state === 'LOCK';
    const col = lock ? '#f44' : '#ffb347', r = sam ? 14 : 9;
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(s[0], s[1] - r); ctx.lineTo(s[0] + r, s[1]); ctx.lineTo(s[0], s[1] + r); ctx.lineTo(s[0] - r, s[1]); ctx.closePath(); ctx.stroke();
    if (sam || dk < 8) txtHudMarker(ctx, `${sam ? 'SAM' : 'AAG'} ${dk.toFixed(dk < 10 ? 1 : 0)}km${lock ? ' LOCK' : ''}`, s[0], sam ? s[1] - r - 6 : s[1] + r + 14, col, 'center', 12, sam ? -1 : 1); // SAM 라벨은 마커 위, AAG는 아래 (같은 묶음이 겹치지 않게)
  }
}

function drawSdbBombObj(ctx, a) {
  const isAasm = a.type === 'aasm';
  if (a.trail && a.trail.length > 1) {
    ctx.strokeStyle = isAasm ? 'rgba(255, 200, 130, 0.72)' : 'rgba(130, 240, 175, 0.55)';
    ctx.lineWidth = isAasm ? 2.4 : 1.8;
    ctx.beginPath();
    let first = true;
    for (const p of [...a.trail, a.pos]) {
      const q = proj(p); if (!q) { first = true; continue; }
      first ? ctx.moveTo(q[0], q[1]) : ctx.lineTo(q[0], q[1]); first = false;
    }
    ctx.stroke();
  }
  const s = proj(a.pos), s2 = proj(V.madd(a.pos, V.norm(a.vel), isAasm ? -11 : -8));
  if (s && s2) {
    ctx.strokeStyle = isAasm ? (a.rocketBoosting ? '#ff9a3c' : '#ffd24a') : (a.wingsOpen ? '#7dff8a' : '#ffd24a');
    ctx.lineWidth = isAasm ? 3.5 : 3;
    ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s2[0], s2[1]); ctx.stroke();
    if (isAasm && a.rocketBoosting) {
      ctx.fillStyle = '#fff2aa';
      ctx.beginPath(); ctx.arc(s2[0], s2[1], 3.2, 0, 7); ctx.fill();
    }
  }
}

function drawCcip(ctx, W) {
  const P = W.player;
  // FA-36 SOD: GMTI 락온 표적(비행 중이면 미사일 목표) 중심의 지상 투영 원형 마커 + 10발 일렬 살포 패턴(360m) · 발사 가능 분홍 / 사거리 밖 주황 / 미사일 비행 중 초록
  if (P && P.alive && !P.onGround && P.wsel === 0 && P.ac && P.ac.fa36Specials && typeof isSlotWeaponActive === 'function' && isSlotWeaponActive(P, 0, 'SOD') && typeof getFa36SpState === 'function') {
    const D = getFa36SpState(P).sod, S = FA36_SOD_SPEC;
    const tgt = (P.gmtiLock && P.gmtiLock.alive) ? P.gmtiLock : null;
    const sol = D.sol || (typeof computeSodSolution === 'function' ? computeSodSolution(W, P, tgt) : null);
    if (!sol) return;
    const col = sol.inFlight ? '#5dff8a' : (sol.inRange ? '#ff7ad9' : '#fa4');
    const groundRing = (c, r, seg) => {
      ctx.beginPath();
      let pen = false;
      for (let i = 0; i <= seg; i++) {
        const a = (i / seg) * Math.PI * 2;
        const x = c[0] + Math.cos(a) * r, z = c[2] + Math.sin(a) * r;
        const q = proj([x, terrainH(x, z) + 2.0, z]);
        if (!q) { pen = false; continue; }
        pen ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]);
        pen = true;
      }
      ctx.stroke();
    };
    ctx.save();
    ctx.strokeStyle = col;
    // 투하 범위 중심선 (첫 자탄 ~ 마지막 자탄)
    const a0 = proj([sol.pattern[0][0], sol.pattern[0][1] + 2.0, sol.pattern[0][2]]);
    const a1 = proj([sol.pattern[sol.pattern.length - 1][0], sol.pattern[sol.pattern.length - 1][1] + 2.0, sol.pattern[sol.pattern.length - 1][2]]);
    if (a0 && a1) {
      ctx.globalAlpha = 0.55; ctx.setLineDash([6, 5]); ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(a1[0], a1[1]); ctx.stroke();
      ctx.setLineDash([]);
    }
    // 10발 낙하 지점 (작은 원) — 비행 중이면 이미 살포한 자탄 자리는 흐리게
    const relCnt = sol.released || 0;
    for (let i = 0; i < sol.pattern.length; i++) {
      ctx.globalAlpha = i < relCnt ? 0.25 : 0.85; ctx.lineWidth = 1.3;
      groundRing(sol.pattern[i], 9, 14);
    }
    // 표적 중심 마커 (큰 원 2겹) — 표적이 GMTI 락온 상태이면 그 위에 표시, 사거리 밖이면 주황
    ctx.globalAlpha = 1.0; ctx.lineWidth = 2.4;
    groundRing(sol.center, S.markerR, 28);
    ctx.globalAlpha = 0.6; ctx.lineWidth = 1.4;
    groundRing(sol.center, S.markerR * 0.55, 20);
    ctx.globalAlpha = 1.0;
    const lp = proj([sol.center[0], sol.center[1] + 2.0, sol.center[2]]);
    if (lp) txt(ctx, sol.inFlight ? `SOD 비행 · ${(sol.distH / 1000).toFixed(1)}km · 자탄 ${sol.released}/${S.count}` : `SOD x${D.ammo} · ${(sol.distH / 1000).toFixed(1)}km${sol.inRange ? '' : ' (사거리 밖)'}`, lp[0], lp[1] - 16, col, 'center', 12);
    ctx.restore();
    return;
  }
  // 토네이도 전용 MW-1 횡방향 살포 포드 전용 CCIP: 기체 주위·진행 경로 좌우에 3D 지상 카펫 회랑 투영!
  if (P.wsel === 5 && P.alive && !P.onGround && P.bombType === 'mw1' && ((P.st.bomb || 0) > 0 || P.mw1Active) && (typeof isSlotWeaponActive !== 'function' || isSlotWeaponActive(P, 5, 'BOMB'))) {
    const agl = P.pos[1] - terrainH(P.pos[0], P.pos[2]);
    const inAlt = agl <= 550;
    const active = !!P.mw1Active;
    const spd = Math.max(120, Math.hypot(P.vel[0], P.vel[2]));
    const hf = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, 1];
    const hr = [-hf[2], 0, hf[0]];
    const halfW = clamp(120 + Math.min(agl, 550) * 0.32, 150, 260);
    const backL = -60;
    const fwdL = clamp(spd * 3.0, 520, 1150);
    const col = active ? '#ffd166' : (inAlt ? '#4df0c0' : '#ff6b6b');
    const ptAt = (fDist, rDist) => {
      const x = P.pos[0] + hf[0] * fDist + hr[0] * rDist;
      const z = P.pos[2] + hf[2] * fDist + hr[2] * rDist;
      return [x, terrainH(x, z) + 3.0, z];
    };
    const drawGroundSeg = (a3, b3) => {
      const sa = proj(a3), sb = proj(b3);
      if (!sa || !sb) return;
      ctx.beginPath(); ctx.moveTo(sa[0], sa[1]); ctx.lineTo(sb[0], sb[1]); ctx.stroke();
    };
    ctx.save();
    ctx.strokeStyle = col;
    ctx.lineWidth = active ? 2.4 : 1.8;
    // 좌·우 외곽 경계선 + 중앙선 (다분할로 지형 굴곡 추종)
    const steps = 8;
    for (const rMul of [-1, -0.5, 0, 0.5, 1]) {
      ctx.globalAlpha = Math.abs(rMul) === 1 ? 0.92 : (rMul === 0 ? 0.55 : 0.35);
      ctx.setLineDash(Math.abs(rMul) === 1 ? [] : [6, 5]);
      for (let i = 0; i < steps; i++) {
        const f0 = backL + (fwdL - backL) * (i / steps);
        const f1 = backL + (fwdL - backL) * ((i + 1) / steps);
        drawGroundSeg(ptAt(f0, halfW * rMul), ptAt(f1, halfW * rMul));
      }
    }
    // 횡방향 살포 구간 가로선
    ctx.setLineDash([5, 4]);
    for (let i = 0; i <= 4; i++) {
      const f = backL + (fwdL - backL) * (i / 4);
      ctx.globalAlpha = (i === 0 || i === 4) ? 0.9 : 0.45;
      drawGroundSeg(ptAt(f, -halfW), ptAt(f, halfW));
    }
    ctx.setLineDash([]);
    ctx.globalAlpha = 1.0;
    const lblPt = proj(ptAt(Math.min(220, fwdL * 0.3), 0));
    if (lblPt) {
      const statusTxt = active
        ? `MW-1 횡방향 살포 중 (${Math.round((P.mw1Active.waveIdx / Math.max(1, P.mw1Active.waves)) * 100)}%)`
        : (inAlt ? `MW-1 CARPET READY · 폭 ${Math.round(halfW * 2)}m × ${Math.round(fwdL)}m` : `MW-1 고도 높음 (${Math.round(agl)}m > 550m 강하 필요)`);
      txt(ctx, statusTxt, lblPt[0], lblPt[1] - 12, col, 'center', 12);
    }
    ctx.restore();
    return;
  }
  if (P.wsel === 5 && P.alive && P.hasSdb && (typeof isSlotWeaponActive !== 'function' || isSlotWeaponActive(P, 5, 'SDB'))) {
    const sol = P.sdbSol || (typeof getSdbSolution === 'function' ? getSdbSolution(W, P) : null);
    if (!sol) return;
    const shortTag = P.hasB61_13 ? 'B61-13' : P.hasSpear3 ? 'SPEAR 3' : P.hasJsow ? 'JSOW' : P.hasAasm ? 'AASM' : P.hasGbu27 ? 'GBU-27' : P.hasGbu31 ? 'JDAM' : 'SDB';
    const rngKind = P.hasB61_13 ? '전술핵 활공 사거리' : P.hasSpear3 ? '터보젯 추진 사거리' : P.hasJsow ? '스텔스 활공 사거리' : P.hasAasm ? '로켓추진 사거리' : P.hasGbu27 ? 'FLIR 레이저 유도 사거리' : '활공 사거리';
    const readyTag = P.hasB61_13 ? '  [NUKE GLIDE READY]' : P.hasSpear3 ? '  [TURBOJET READY]' : P.hasAasm ? '  [BOOSTER READY]' : P.hasGbu27 ? '  [FLIR LGB READY]' : '  [GLIDE READY]';
    const maxRk = (sol.maxRange / 1000).toFixed(1);
    if (sol.multi && sol.targets && sol.targets.length > 0) {
      sol.targets.forEach((t, idx) => {
        const s = proj(t.pt);
        if (!s) return;
        const c = t.ok ? (P.hasB61_13 ? '#ff5a5a' : '#3f3') : '#fa4';
        ctx.strokeStyle = c; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(s[0], s[1] - 15); ctx.lineTo(s[0] + 15, s[1]);
        ctx.lineTo(s[0], s[1] + 15); ctx.lineTo(s[0] - 15, s[1]);
        ctx.closePath(); ctx.stroke();
        txt(ctx, `${P.hasB61_13 ? '☢ ' : ''}${shortTag} #${idx + 1} ${(t.d / 1000).toFixed(1)}km`, s[0], s[1] - 20, c, 'center', 11);
      });
      const col = sol.ok ? (P.hasB61_13 ? '#ff6a6a' : '#3f3') : '#fa4';
      const fireN = Math.min(P.st.sdb, sol.inRangeCount);
      txt(ctx, `${sdbSpec(P).name} 다중 타겟 [${sol.inRangeCount}/${sol.totalCount}개 사거리 내]  |  최대 ${rngKind} ${maxRk}km  ${sol.ok ? '— 좌클릭 시 ' + fireN + '발 동시 일제 발사!' : '— 사거리 밖 (더 접근 필요)'}`, VW / 2, VH * 0.64, col, 'center', 14);
      return;
    }
    if (!sol.pt) {
      txt(ctx, `${sdbSpec(P).name} x${P.st.sdb}  |  현재 ${rngKind}: ${maxRk}km  (${sol.label})`, VW / 2, VH * 0.64, '#fa4', 'center', 14);
      return;
    }
    const dk = (sol.d / 1000).toFixed(1);
    const col = sol.ok ? (P.hasB61_13 ? '#ff6a6a' : '#3f3') : '#fa4';
    const s = proj(sol.pt);
    if (s) {
      ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s[0], s[1] - 18); ctx.lineTo(s[0] + 18, s[1]);
      ctx.lineTo(s[0], s[1] + 18); ctx.lineTo(s[0] - 18, s[1]);
      ctx.closePath(); ctx.stroke();
      ctx.beginPath(); ctx.arc(s[0], s[1], 6, 0, 7); ctx.stroke();
      txt(ctx, `${P.hasB61_13 ? '☢ ' : ''}${shortTag} [${sol.mode}] ${sol.label}`, s[0], s[1] - 24, col, 'center', 12);
      txt(ctx, `${dk}km / DLZ ${maxRk}km${sol.ok ? readyTag : '  [OUT OF RANGE]'}`, s[0], s[1] + 32, col, 'center', 12);
    }
    txt(ctx, `${sdbSpec(P).name} [${sol.mode}: ${sol.label}]  거리 ${dk}km / 최대 ${rngKind} ${maxRk}km  ${sol.ok ? '— 좌클릭 발사 (Fire & Forget)' : '— 사거리 밖 (더 접근 필요)'}`, VW / 2, VH * 0.64, col, 'center', 14);
    return;
  }
  if (P.wsel === 5 && P.alive && P.hasTorpedo && (P.st.torpedo || 0) > 0 && (typeof isSlotWeaponActive !== 'function' || isSlotWeaponActive(P, 5, 'TORPEDO'))) {
    const c = P.onGround ? null : ccipPoint(P);
    if (!c) return;
    const sub = W.sub;
    const detected = !!(sub && sub.detected);
    const dSub = (sub && sub.alive && detected) ? Math.hypot(sub.pos[0] - c.pos[0], sub.pos[2] - c.pos[2]) : Infinity;
    const inAcq = detected && dSub <= TORPEDO_SPEC.acqRadius;
    const col = inAcq ? '#3f3' : '#5cf';
    const s = proj(c.pos);
    if (s) {
      ctx.strokeStyle = col; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(s[0], s[1], 16, 0, 7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(s[0] - 22, s[1]); ctx.lineTo(s[0] + 22, s[1]); ctx.moveTo(s[0], s[1] - 22); ctx.lineTo(s[0], s[1] + 22); ctx.stroke();
      const torpMsg = !detected
        ? `TORPEDO SPLASH (잠수함 미확정 — 자기탐색장치로 위치 확정 후 투하 권장)`
        : inAcq
          ? `TORPEDO ACOUSTIC LOCK IN RANGE (${(dSub / 1000).toFixed(2)}km <= 1.5km)`
          : `TORPEDO SPLASH (잠수함까지 ${(dSub / 1000).toFixed(1)}km — 1.5km 내 자동유도)`;
      txt(ctx, torpMsg, s[0], s[1] + 28, col, 'center', 12);
    }
    return;
  }
  if (P.wsel !== 5 || !P.alive || !P.bombType || P.st.bomb <= 0) return;
  const c = P.onGround ? null : ccipPoint(P);
  if (!c) { txt(ctx, P.onGround ? 'BOMB: 이륙 후 사용' : 'CCIP: 착탄 불가', VW / 2, VH * 0.66, '#fa4', 'center', 14); return; }
  const near = W.ground.filter((g) => g.alive).reduce((m, g) => { const d = V.dist(g.pos, c.pos); return !m || d < m.d ? { g, d } : m; }, null);
  const B = BOMB[P.bombType];
  // 유도 확산탄: 지금 던지면 스키트가 유도 지점에 닿는지
  let aim = null, unreachable = false;
  if (B.smartSub && B.wcmd) {
    aim = wcmdPickTarget(W, P, B);
    const rs = bombLaunchState(P);
    unreachable = !aim || !smartClusterReach(P.bombType, rs.pos, rs.vel, aim);
  }
  const hit = !unreachable && near && near.d < B.radius, col = unreachable ? '#ff5a4a' : hit ? '#3f3' : '#fff';
  if (aim) {
    const q = proj(aim);
    if (q) {
      ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.beginPath();
      ctx.moveTo(q[0], q[1] - 9); ctx.lineTo(q[0] + 9, q[1]); ctx.lineTo(q[0], q[1] + 9); ctx.lineTo(q[0] - 9, q[1]); ctx.closePath(); ctx.stroke();
      txt(ctx, unreachable ? 'GPS · 도달 불가' : 'GPS', q[0], q[1] - 14, col, 'center', 11);
    }
  }
  if (unreachable) txt(ctx, `${B.name}: 도달 불가 — 고도를 높이거나 강하하며 투하하십시오`, VW / 2, VH * 0.66, col, 'center', 14);
  const s = proj(c.pos);
  if (s) {
    ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s[0], s[1], 15, 0, 7);
    ctx.moveTo(s[0] - 26, s[1]); ctx.lineTo(s[0] - 15, s[1]); ctx.moveTo(s[0] + 15, s[1]); ctx.lineTo(s[0] + 26, s[1]); ctx.moveTo(s[0], s[1] - 26); ctx.lineTo(s[0], s[1] - 15); ctx.moveTo(s[0], s[1] + 15); ctx.lineTo(s[0], s[1] + 26); ctx.stroke();
    // 폭발 반경 원 (지면 위 투영)
    ctx.strokeStyle = hit ? 'rgba(80,255,80,0.7)' : 'rgba(255,255,255,0.35)'; ctx.lineWidth = 1; ctx.beginPath(); let pen = false;
    for (let i = 0; i <= 24; i++) { const a = (i / 24) * Math.PI * 2, q = proj([c.pos[0] + Math.cos(a) * B.radius, c.pos[1], c.pos[2] + Math.sin(a) * B.radius]); if (!q) { pen = false; continue; } pen ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); pen = true; }
    ctx.stroke();
    txt(ctx, `${B.name}${B.cluster ? ' [CLUSTER R=' + B.radius + 'm · AIRBURST ' + (B.burstAGL || 180) + 'm]' : ''}  T+${c.t.toFixed(0)}s${near ? '  ' + (near.d | 0) + 'm' : ''}${hit ? '  RELEASE' : ''}`, s[0], s[1] + 44 > VH - 24 ? s[1] - 36 : s[1] + 44, col, 'center', 13);
  } else txt(ctx, 'CCIP 화면 밖', VW / 2, VH * 0.66, '#fa4', 'center', 14);
  if (P.hasCcrp && P.bombType !== 'b61') drawCcrpHud(ctx, W, P, B);
}

function drawCcrpHud(ctx, W, P, B) {
  const c = P.ccrp || { armed: false, qty: 4, spacing: 120 };
  const isArena = W.mission === 11;
  const kArm = isArena ? '-' : 'F7/-';
  const kQty = isArena ? 'PgUp' : 'F8/PgUp';
  const kSpc = isArena ? 'PgDn' : 'F9/PgDn';

  if (!P.kh29Pt || P.onGround) {
    const bw = 540, bh = 26, bx = VW / 2 - bw / 2, by = VH * 0.74;
    ctx.fillStyle = 'rgba(4, 14, 18, 0.72)';
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = 'rgba(120, 216, 255, 0.45)';
    ctx.lineWidth = 1;
    ctx.strokeRect(bx, by, bw, bh);
    txtFit(ctx, `CCRP STANDBY · M 전술지도 목표지정 · ${kArm} 무장 · ${kQty} x${c.qty} · ${kSpc} ${c.spacing}m`, VW / 2, by + 17, bw - 16, '#8cd8ff', 'center', 12, 9.5);
    return;
  }

  const sol = c.sol || (typeof computeCcrpSolution === 'function' ? computeCcrpSolution(P) : null);
  if (!sol) return;

  const isDropping = !!c.seqActive;
  const isArmed = !!c.armed;
  const col = isDropping ? '#ffd24a' : (isArmed ? (sol.aligned ? '#4cff8a' : '#ffaa3c') : '#78d8ff');

  // 1) 3D 지면 목표 마커 + 앞뒤 연발 투하 구간(straddle footprint)
  if (sol.effQty > 1) {
    const sp = proj(sol.startPt), ep = proj(sol.endPt);
    if (sp && ep) {
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = isArmed || isDropping ? 2.5 : 1.6;
      if (!isArmed && !isDropping) ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.moveTo(sp[0], sp[1]); ctx.lineTo(ep[0], ep[1]); ctx.stroke();
      ctx.restore();
    }
    const [fx, fz] = sol.fwd2D;
    for (let i = 0; i < sol.effQty; i++) {
      const off = sol.halfSpan - i * sol.spacing;
      const ox = sol.target[0] - fx * off, oz = sol.target[2] - fz * off;
      const op = proj([ox, terrainH(ox, oz), oz]);
      if (!op) continue;
      ctx.strokeStyle = col; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(op[0] - 5, op[1]); ctx.lineTo(op[0] + 5, op[1]);
      ctx.moveTo(op[0], op[1] - 5); ctx.lineTo(op[0], op[1] + 5);
      ctx.stroke();
    }
  }
  const st = proj(sol.target);
  if (st) {
    ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(st[0], st[1] - 14); ctx.lineTo(st[0] + 14, st[1]);
    ctx.lineTo(st[0], st[1] + 14); ctx.lineTo(st[0] - 14, st[1]);
    ctx.closePath(); ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(st[0], st[1], 2.5, 0, 7); ctx.fill();
    txt(ctx, `CCRP TGT ${(sol.acDist / 1000).toFixed(1)}km`, st[0], st[1] - 19, col, 'center', 11);
  }

  // 2) 방위 유도선(ASL) + 하강 투하 큐 바(Release Cue Bar)
  const tc = toCam(sol.target);
  let aslX = VW * 0.5, offSide = 0;
  if (tc[2] >= 1) {
    const scr = toScr(tc);
    if (scr[0] < VW * 0.14) { aslX = VW * 0.14; offSide = -1; }
    else if (scr[0] > VW * 0.86) { aslX = VW * 0.86; offSide = 1; }
    else aslX = scr[0];
  } else {
    offSide = tc[0] >= 0 ? 1 : -1;
    aslX = offSide > 0 ? VW * 0.86 : VW * 0.14;
  }

  const aslTop = VH * 0.17, aslBot = VH * 0.70, refY = VH * 0.50;
  ctx.save();
  ctx.strokeStyle = col;
  ctx.globalAlpha = isArmed || isDropping ? 0.78 : 0.45;
  ctx.lineWidth = isArmed || isDropping ? 1.8 : 1.2;
  if (!isArmed && !isDropping) ctx.setLineDash([7, 5]);
  ctx.beginPath(); ctx.moveTo(aslX, aslTop); ctx.lineTo(aslX, aslBot); ctx.stroke();
  ctx.restore();

  // 중앙 기준선 틱
  ctx.strokeStyle = col; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(aslX - 10, refY); ctx.lineTo(aslX + 10, refY);
  ctx.stroke();

  if (offSide !== 0) {
    txt(ctx, offSide < 0 ? '◀ ASL' : 'ASL ▶', aslX + (offSide < 0 ? 28 : -28), VH * 0.28, col, 'center', 12);
  }

  if (isDropping) {
    const pulse = 8 + Math.sin(W.t * 18) * 3;
    ctx.strokeStyle = '#ffd24a'; ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(aslX, refY - pulse); ctx.lineTo(aslX + pulse, refY);
    ctx.lineTo(aslX, refY + pulse); ctx.lineTo(aslX - pulse, refY);
    ctx.closePath(); ctx.stroke();
    txt(ctx, `SALVO ${c.seqIdx}/${c.seqTotal}`, aslX + (aslX > VW * 0.72 ? -14 : 14), refY + 4, '#ffd24a', aslX > VW * 0.72 ? 'right' : 'left', 12);
  } else if (sol.approaching && sol.tRel > -0.6 && sol.tRel <= 18) {
    const frac = clamp(sol.tRel / 15, 0, 1);
    const cueY = refY - frac * (VH * 0.28);
    ctx.strokeStyle = col; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(aslX - 24, cueY); ctx.lineTo(aslX + 24, cueY); ctx.stroke();
    const lblAlign = aslX > VW * 0.72 ? 'right' : 'left';
    const lblX = aslX + (lblAlign === 'right' ? -28 : 28);
    txt(ctx, `T-${Math.max(0, sol.tRel).toFixed(1)}s`, lblX, cueY + 4, col, lblAlign, 12);
  }

  // 3) 하단 CCRP 상태 스트립
  const modeLbl = isDropping
    ? `CCRP DROPPING ${c.seqIdx}/${c.seqTotal}`
    : (isArmed ? (sol.aligned ? 'CCRP ARMED' : 'CCRP ARMED · ALIGN ASL') : 'CCRP SAFE');
  const timeTag = isDropping
    ? '연발 투하 중'
    : (!sol.approaching
      ? '목표 통과 · 선회 진입'
      : (!sol.aligned
        ? `횡편차 ${Math.round(sol.crossDist)}m`
        : (sol.tRel > 0 ? `T-REL ${sol.tRel.toFixed(1)}s` : 'RELEASE ZONE')));
  const spanM = (sol.effQty - 1) * sol.spacing;
  const line1 = `[${modeLbl}]  ${B.name}  x${sol.effQty} · ${sol.spacing}m${spanM > 0 ? ' (구간 ' + spanM + 'm)' : ''}  |  ${(sol.acDist / 1000).toFixed(1)}km  |  ${timeTag}`;
  const line2 = `${kArm} 무장전환  ·  ${kQty} 발수(${c.qty})  ·  ${kSpc} 간격(${c.spacing}m)  ·  M 목표재지정`;
  const bw = 620, bh = 42, bx = VW / 2 - bw / 2, by = VH * 0.74;
  ctx.fillStyle = 'rgba(4, 14, 18, 0.78)';
  ctx.fillRect(bx, by, bw, bh);
  ctx.strokeStyle = col; ctx.lineWidth = isArmed || isDropping ? 1.6 : 1;
  ctx.strokeRect(bx, by, bw, bh);
  txtFit(ctx, line1, VW / 2, by + 17, bw - 18, col, 'center', 12.5, 9.5);
  txtFit(ctx, line2, VW / 2, by + 34, bw - 18, '#9cb8c8', 'center', 11, 8.5);
}

function storesLine(P) {
  const ag = storesAgility(P);
  if (ag.hardMode) {
    if (ag.totalLb <= 0 && ag.roll >= 0.995) return [];
    return [`STORES +${Math.round(ag.totalLb).toLocaleString()}lb  롤 ${(ag.roll * 100).toFixed(0)}% 피치 ${(ag.pitch * 100).toFixed(0)}% 요 ${(ag.yaw * 100).toFixed(0)}%`];
  }
  if (!P.bombType || P.st.bomb <= 0) return [];
  return [`STORES ${BOMB[P.bombType].name} x${P.st.bomb}  롤 ${(ag.roll * 100).toFixed(0)}% 피치 ${(ag.pitch * 100).toFixed(0)}%`];
}
