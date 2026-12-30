// [sim/missions.js] 잔자스 · 샹들리에 · 훈련장 · AC-130J · 강철의 폭풍 · 스톤헨지 · ADFX-02 · 현실 전술체계 · M5.6

function xanxusToWorld(xb, rel) {
  return V.add(xb.pos, V.add(V.add(V.mul(xb.r, rel[0]), V.mul(xb.u, rel[1])), V.mul(xb.f, rel[2])));
}

function applyXanxusProxFuzeDamage(W, P, srcName) {
  if (!P || !P.alive || W.god) return;
  const sys = typeof initSubsystems === 'function' ? initSubsystems(P) : P.subsys;
  const frac = (MISSION8.mainRailgun && MISSION8.mainRailgun.proxSubsysDmgFrac) || 0.80;
  W.flash = 0.45;
  P.w[0] += rsym(2.2);
  P.w[2] += rsym(3.2);

  if (sys && typeof addSubsysDmg === 'function') {
    const keys = ['radome', 'fuselage', 'wingL', 'wingR', 'engL', 'engR', 'computer'];
    for (const k of keys) {
      if (typeof isSingleEngineAc === 'function' && isSingleEngineAc(P.ac, P) && k === 'engR') continue;
      if (sys[k]) {
        // 완파(100%)로 즉사하지 않도록 최대 96%까지만 누적하거나 80% 피해를 가함
        const addAmt = sys[k].max * frac;
        const capAmt = Math.max(0, sys[k].max * 0.96 - sys[k].dmg);
        addSubsysDmg(W, P, k, Math.min(addAmt, capAmt));
      }
    }
    sys.rearmDone = false;
    const coreRem = Math.min(1 - sys.fuselage.ratio, 1 - sys.cockpit.ratio);
    P.hp = Math.max(5, Math.round(P.ac.hp * coreRem));
  } else {
    P.hp = Math.max(5, P.hp - Math.round(P.ac.hp * frac));
  }
  call(W, 'RAILGUN PROXIMITY FUZE HIT (20m) — ALL SUBSYSTEMS -80%!', '#ff3333');
  msg(W, `[근접신관 폭발] ${srcName} 탄도 20m 이내 피격! 조종석을 제외한 기체 전 계통에 80% 중대 손상이 발생했습니다! (남쪽 8km 기지 착륙 수리 가능)`, 6);
}

function buildMission8(W, opt) {
  const P = W.player, C = MISSION8;
  // 미션 8은 남쪽 원점([0, 0, 0])에 아군 기지 활주로가 있고, 기본 스폰 지점([0, 1800, 8000])은 기지에서 정확히 8km 북쪽!
  const air = opt.air !== false;
  if (air) {
    P.pos = [C.startPos[0], terrainH(C.startPos[0], C.startPos[2]) + C.startPos[1], C.startPos[2]]; // [0, 1800, 8000] -> 기지([0, 0, 0])까지 거리 8.0km
    P.vel = [0, 0, 235];
    P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
    P.onGround = false; P.gear = false; P.thr = 0.80;
  } else {
    P.pos = [0, P.ac.gearH, AIRPORT.rwStartZ];
    P.vel = [0, 0, 0.01];
    P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
    P.onGround = true; P.gear = true; P.thr = 0;
  }

  // 공대지 무장 세팅 기본 선택 (5번 폭탄/SDB 또는 6번 AGM/ADMM)
  P.wsel = (P.bombType || P.hasSdb) ? 5 : (P.hasAgm || P.hasAdmm || P.hasKh29 || P.hasKh31p) ? 6 : P.hasAshm ? 9 : P.hasKh47 ? 8 : P.hasKh69 || P.hasKh59 ? 7 : 2;

  W.m55Awacs = '벨루가';
  spawnWingmen(W, air, 3, 'f15ex');
  // 안티레인 편대 기체 구성: 1-F-15EX(루니샤/플레이어), 2-EA-18G(아스테리아), 3-F-16V(소프), 4-F-35C(로벨라)
  const arSpecs = [
    { ac: 'ea18g', code: 'AR-2', label: "ANTI-RAIN 2 'ASTERIA'", jam: true,  st: { aim120: 8, aim7: 0, aim9: 0, gun: 0,   cm: 0 } },
    { ac: 'f16v',  code: 'AR-3', label: "ANTI-RAIN 3 'SOP'",     jam: false, st: { aim120: 6, aim7: 0, aim9: 2, gun: 511, cm: 0 } },
    { ac: 'f35c',  code: 'AR-4', label: "ANTI-RAIN 4 'ROBELLA'", jam: false, st: { aim120: 6, aim7: 0, aim9: 2, gun: 220, cm: 0 } },
  ];
  for (let i = 0; i < W.wingmen.length; i++) {
    const w = W.wingmen[i], sp = arSpecs[i];
    if (!sp) continue;
    const acObj = AIRCRAFT[sp.ac] || AIRCRAFT.f15;
    w.ac = acObj;
    w.model = sp.ac;
    w.code = sp.code;
    w.squadName = 'ANTI-RAIN';
    w.squadLabel = sp.label;
    w.hp = w.hpMax = acObj.hp;
    w.stealthLock = acObj.stealthLock || 0;
    w.hasJamAura = !!sp.jam;
    w.st = Object.assign({}, w.st, sp.st);
    w.baseSt = Object.assign({}, w.st);
  }
  W.order = 'VIEW';

  const xbY = terrainH(C.xanxusStartPos[0], C.xanxusStartPos[2]);
  const xb = {
    id: ++_id,
    kind: 'xanxus',
    name: 'XANXUS (TARPAN-CLASS #1)',
    alive: true,
    capsized: false,
    phase: 1,                  // 1: 사이드 스커트 4판 & 보조 무한궤도 8개, 2: 고가 철교 교각 4곳 직접 폭파, 3: 로켓 스러스터 2기 & 원자로 코어
    aceSpawned: false,
    jokerJoined: false,
    t: 0,
    pos: [C.xanxusStartPos[0], xbY, C.xanxusStartPos[2]],
    vel: [0, 0, -C.spdFull],
    f: [0, 0, -1],
    r: [-1, 0, 0],
    u: [0, 1, 0],
    samTimer: 4.5,
    uavTimer: 22.0,
    parts: [],
    bridgePiers: [],
  };

  for (const p of C.parts) {
    const wPos = xanxusToWorld(xb, p.relPos);
    const isTrack = p.partType === 'auxTrack';
    const isPhase2 = !!p.phase2Only;
    const isPhase3 = !!p.phase3Only;
    const part = mkBomber(wPos, xb.f, {
      isAasPart: true,
      isXanxusPart: true,
      partKey: p.key,
      partType: p.partType,
      sideKey: p.sideKey || null,
      parentSkirt: p.parentSkirt || null,
      wpnKind: p.wpnKind || null,
      phase2Only: isPhase2,
      phase3Only: isPhase3,
      name: p.name,
      callsign: p.label,
      code: p.partType === 'sideSkirt' ? 'SKT' : isTrack ? 'TRK' : p.partType === 'primaryPower' ? 'PWR' : p.partType === 'thruster' ? 'THR' : p.partType === 'xanxusCore' ? 'COR' : 'WPN',
      hp: p.hp,
      hpMax: p.hp,
      radius: p.radius,
      relPos: p.relPos.slice(),
      destroyed: false,
      alive: !isTrack && !isPhase2 && !isPhase3, // 보조 궤도는 스커트 파괴 시, Phase 2(1차 동력원)는 보조 궤도 완파 시, Phase 3은 완충기 정지 후 활성화
      rgState: 'IDLE',
      rgTimer: 0,
      rgCd: 4.0 + (p.key === 'X_RG2' ? 5.0 : 0),
      rgAimDir: [0, 0.25, -1],
      burstT: 0,
      coolT: 0.4,
      gunAcc: 0,
    });
    xb.parts.push(part);
    W.bombers.push(part);
  }

  // 초동 호위 전투기 제거 (사이드 스커트 1판 파괴 시 조건부 스폰되는 적 에이스 Su-35S '스파이더 1 몰리도'만 등장)

  W.xanxus = xb;
  W.phase = 'XANXUS_BLOCKADE';
  startXanxusIntroCutscene(W);
}

function startXanxusIntroCutscene(W) {
  const xb = W && W.xanxus;
  if (!xb || xb.introCutscenePlayed) return;
  xb.introCutscenePlayed = true;
  const prevPhase = W.phase || 'XANXUS_BLOCKADE';
  W.phase = 'CUTSCENE';

  const camPos = xanxusToWorld(xb, [-120, 26, 420]);
  const lookAt = xanxusToWorld(xb, [0, 28, 120]);
  const cf = V.norm(V.sub(lookAt, camPos));
  const cr = V.norm(V.cross([0, 1, 0], cf)) || [1, 0, 0];

  W.cutscene = {
    key: 'xanxus_intro',
    mode: 'xanxus_intro',
    skippable: true,
    prevPhase,
    t: 0,
    dur: 14.5,
    origXanxusPos: xb.pos.slice(),
    chargeFrac: 0,
    firedRg1: false,
    firedRg2: false,
    beats: {},
    dustPlumes: [],
    shockRings: [],
    actors: [],
    cam: { pos: camPos, f: cf, r: cr, u: V.cross(cf, cr) },
  };
  stepXanxusIntroCutscene(W, 0);
}

function finishXanxusIntroCutscene(W) {
  const cs = W && W.cutscene, xb = W && W.xanxus;
  if (!cs || cs.mode !== 'xanxus_intro') return;
  W.cutscene = null;
  W.flash = 0;
  if (xb) {
    xb.introCutscenePlayed = true;
    if (cs.origXanxusPos) xb.pos = cs.origXanxusPos.slice();
    for (const part of (xb.parts || [])) {
      part.pos = xanxusToWorld(xb, part.relPos);
      if (part.wpnKind === 'railgun') {
        part.rgState = 'IDLE';
        part.rgTimer = 0;
        part.rgCd = 4.0 + (part.partKey === 'X_RG2' ? 5.0 : 0);
        part.rgAimDir = [0, 0.25, -1];
      }
    }
  }
  W.phase = cs.prevPhase || 'XANXUS_BLOCKADE';
  call(W, 'OPERATION IRON TOMB — ENGAGE XANXUS!', '#ffd24a');
  msg(W, 'SP3 육상 전함 절대 저지선: 폭탄·공대지 미사일로 잔자스의 사이드 스커트 4곳을 뜯어내고 보조 무한궤도 8개를 파괴하라! (남쪽 8km 기지 착륙 재보급 가능)', 9);
}

function stepXanxusIntroCutscene(W, dt) {
  const cs = W && W.cutscene, xb = W && W.xanxus, P = W && W.player;
  if (!cs || !xb || cs.mode !== 'xanxus_intro') return;
  cs.t += dt;
  const t = cs.t;
  if (typeof stepRadio === 'function') stepRadio(W, dt);
  if (W.flash > 0) W.flash = Math.max(0, W.flash - dt * 1.45);
  for (const f of W.fx) f.t += dt;
  W.fx = W.fx.filter((f) => f.t < (f.dur || 2.8));
  for (const ring of cs.shockRings) ring.t += dt;
  cs.shockRings = cs.shockRings.filter((ring) => ring.t < 1.45);

  const setLookCam = (pos, target) => {
    const cf = V.norm(V.sub(target, pos));
    const cr = V.norm(V.cross([0, 1, 0], cf)) || [1, 0, 0];
    cs.cam = { pos: pos.slice(), f: cf, r: cr, u: V.cross(cf, cr) };
  };

  // 잔자스가 흙먼지를 가르며 육중하게 남하 (Cut 1~3)
  if (t < 10.8 && dt > 0) {
    xb.pos[2] -= 22 * dt;
    xb.pos[1] = terrainH(xb.pos[0], xb.pos[2]);
    for (const part of xb.parts) part.pos = xanxusToWorld(xb, part.relPos);
  }

  // 궤도 주변 황토 먼지구름 생성 및 업데이트
  if (t < 10.8 && dt > 0 && (((t * 14) | 0) !== (((t - dt) * 14) | 0))) {
    for (const side of [-1, 1]) {
      const dp = xanxusToWorld(xb, [side * (36 + rnd() * 14), 5 + rnd() * 8, rsym(170)]);
      cs.dustPlumes.push({ pos: dp, vel: [side * (6 + rnd() * 6), 5 + rnd() * 6, 12 + rnd() * 10], r: 16 + rnd() * 12, t: 0, dur: 2.8 });
    }
  }
  for (const d of cs.dustPlumes) {
    d.t += dt;
    d.pos[0] += d.vel[0] * dt;
    d.pos[1] += d.vel[1] * dt;
    d.pos[2] += d.vel[2] * dt;
    d.r += 14 * dt;
  }
  cs.dustPlumes = cs.dustPlumes.filter((d) => d.t < d.dur);

  const rg1 = xb.parts.find((p) => p.partKey === 'X_RG1');
  const rg2 = xb.parts.find((p) => p.partKey === 'X_RG2');

  // [Cut 1: 0.0 ~ 4.0s] 흙먼지 속 468m 타르판급 육상전함 잔자스 출현 (로우 앵글)
  if (t < 4.0) {
    cs.actors = [];
    const f1 = clamp(t / 4.0, 0, 1);
    const camPos = xanxusToWorld(xb, [-135 + f1 * 48, 22 + f1 * 24, 430 - f1 * 105]);
    const lookAt = xanxusToWorld(xb, [0, 26 + f1 * 12, 130 - f1 * 40]);
    setLookCam(camPos, lookAt);
    if (dt > 0 && (((t * 4) | 0) !== (((t - dt) * 4) | 0))) {
      triggerCamShake(W, 0.24, 0.28);
    }
    if (t >= 0.35 && !cs.beats.b1) {
      cs.beats.b1 = true;
      pushCutsceneRadio(W, 'AWACS 벨루가', '지진파 규모의 거대 열원 반응… 흙먼지 너머로 타르판급 육상전함 「잔자스」가 밀고 내려온다!', 3.4, true);
      if (typeof beep === 'function') beep(110, 0.28, 0.04);
    }
    return;
  }

  // [Cut 2: 4.0 ~ 7.5s] 함교 & 전·후방 3연장 레일건 주포탑 기동 및 충전 아크
  if (t < 7.5) {
    const f2 = clamp((t - 4.0) / 3.5, 0, 1);
    cs.chargeFrac = f2;
    const aimDir = V.norm([0.14 * (1 - f2), 0.14 + f2 * 0.32, -0.98 + f2 * 0.10]);
    for (const rg of [rg1, rg2]) {
      if (!rg) continue;
      rg.rgState = 'CHARGE';
      rg.rgTimer = Math.max(0.2, 3.5 * (1 - f2));
      rg.rgAimDir = aimDir.slice();
    }
    const camPos = xanxusToWorld(xb, [118 - f2 * 30, 56 + f2 * 36, 250 - f2 * 160]);
    const lookAt = xanxusToWorld(xb, [0, 34, 95 - f2 * 85]);
    setLookCam(camPos, lookAt);
    if (dt > 0 && rg1 && (((t * 14) | 0) !== (((t - dt) * 14) | 0))) {
      W.fx.push({ type: 'boom', pos: [rg1.pos[0] + rsym(10), rg1.pos[1] + 6 + rnd() * 6, rg1.pos[2] - 12], t: 1.85, big: false });
    }
    if (t >= 4.15 && !cs.beats.b2a) {
      cs.beats.b2a = true;
      pushCutsceneRadio(W, '육상전함 부장', '함장님, 전방 상공에 적 전투기 편대가 포착되었습니다!', 1.7, true);
    }
    if (t >= 5.75 && !cs.beats.b2b) {
      cs.beats.b2b = true;
      pushCutsceneRadio(W, '윌리엄 오버슈타인', '계획 변경은 없다. 주포 대공 근접신관탄, 일제 사격.', 2.2, true);
      if (typeof beep === 'function') beep(340, 0.22, 0.04);
    }
    return;
  }

  // [Cut 3: 7.5 ~ 10.8s] 3연장 레일건 주포 2기 일제사격 + 충격파 링 + 상공 근접신관 공중폭발
  if (t < 10.8) {
    const f3 = clamp((t - 7.5) / 3.3, 0, 1);
    const fireDir1 = V.norm([0.04, 0.42, -0.905]);
    const fireDir2 = V.norm([-0.05, 0.46, -0.886]);
    if (rg1) rg1.rgAimDir = fireDir1;
    if (rg2) rg2.rgAimDir = fireDir2;

    if (t >= 7.75 && !cs.firedRg1 && rg1) {
      cs.firedRg1 = true;
      const p0 = [rg1.pos[0], rg1.pos[1] + 6, rg1.pos[2]];
      const p1 = V.madd(p0, fireDir1, 16000);
      emitRailgunFx(W, { p0, p1, scale: 3.1, palette: 'xanxus_amber', dur: 2.5, owner: rg1 });
      triggerRailgunShake(W, p0, 3.6, false);
      W.flash = 0.62;
      for (let k = 0; k < 4; k++) {
        W.fx.push({ type: 'boom', pos: V.madd(p0, fireDir1, 22 + k * 28), t: 0, big: true });
      }
      cs.shockRings.push(
        { pos: V.madd(p0, fireDir1, 35), t: 0, maxR: 135, dir: fireDir1.slice() },
        { pos: V.madd(p0, fireDir1, 120), t: -0.14, maxR: 105, dir: fireDir1.slice() }
      );
      if (typeof beep === 'function') beep(75, 0.36, 0.06);
    }
    if (t >= 8.28 && !cs.firedRg2 && rg2) {
      cs.firedRg2 = true;
      const p0 = [rg2.pos[0], rg2.pos[1] + 6, rg2.pos[2]];
      const p1 = V.madd(p0, fireDir2, 16000);
      emitRailgunFx(W, { p0, p1, scale: 3.0, palette: 'xanxus_amber', dur: 2.5, owner: rg2 });
      triggerRailgunShake(W, p0, 3.4, false);
      W.flash = 0.55;
      for (let k = 0; k < 3; k++) {
        W.fx.push({ type: 'boom', pos: V.madd(p0, fireDir2, 24 + k * 32), t: 0, big: true });
      }
      // 상공 근접신관 공중폭발 연출
      const airBurst1 = V.madd(p0, fireDir2, 1150);
      const airBurst2 = V.madd(p0, fireDir1, 1450);
      W.fx.push({ type: 'boom', pos: airBurst1, t: 0, big: true });
      W.fx.push({ type: 'boom', pos: airBurst2, t: 0.1, big: true });
      cs.shockRings.push(
        { pos: V.madd(p0, fireDir2, 35), t: 0, maxR: 130, dir: fireDir2.slice() },
        { pos: airBurst1, t: -0.12, maxR: 165, dir: fireDir2.slice() }
      );
      if (typeof beep === 'function') beep(68, 0.38, 0.06);
    }
    if (t >= 8.65 && !cs.beats.b3) {
      cs.beats.b3 = true;
      pushCutsceneRadio(W, "안티레인 4 '로벨라'", '으억…! 방금 스친 것 같아! 저 3연장 주포 탄도 안에 들어가면 끝장이야!', 2.6, true);
    }

    const camPos = xanxusToWorld(xb, [-108 - f3 * 45, 52 + f3 * 45, 225 - f3 * 65]);
    const lookAt = xanxusToWorld(xb, [0, 38 + f3 * 220, 145 + f3 * 620]);
    setLookCam(camPos, lookAt);
    return;
  }

  // [Cut 4: 10.8 ~ 14.5s] 남쪽 상공 안티레인 편대 4기 급강하 돌입 + OPERATION IRON TOMB 타이틀
  {
    const lt = t - 10.8;
    const f4 = clamp(lt / 3.7, 0, 1);
    const pKey = (P && P.ac && P.ac.key) ? P.ac.key : 'f15ex';
    const leadZ = 8200 + lt * 290;
    const leadY = 1920 - f4 * 180;
    const flyDir = V.norm([0, -0.11, 1]);
    let arR = V.norm(V.cross([0, 1, 0], flyDir)), arU = V.cross(flyDir, arR);
    const bank = Math.sin(f4 * Math.PI) * 14 * D2R;
    arR = rotV(arR, flyDir, bank); arU = rotV(arU, flyDir, bank);

    const form = [
      { key: pKey,  col: [130, 150, 175], dx: 0,   dy: 0,   dz: 0 },
      { key: 'ea18g', col: [115, 138, 165], dx: -44, dy: 8,   dz: -38 },
      { key: 'f16v',  col: [120, 144, 170], dx: 44,  dy: 6,   dz: -36 },
      { key: 'f35c',  col: [96, 112, 130],  dx: 84,  dy: 14,  dz: -74 },
    ];
    if (!cs.arTrails) cs.arTrails = [[], [], [], []];
    const actors = [];
    for (let i = 0; i < form.length; i++) {
      const fm = form[i];
      const pos = [fm.dx, leadY + fm.dy, leadZ + fm.dz];
      if (dt > 0 && (((t * 25) | 0) !== (((t - dt) * 25) | 0))) {
        cs.arTrails[i].push(pos.slice());
        if (cs.arTrails[i].length > 26) cs.arTrails[i].shift();
      }
      actors.push({ modelKey: fm.key, col: fm.col, pos, f: flyDir, r: arR, u: arU, ab: true, trail: cs.arTrails[i] });
    }
    cs.actors = actors;

    const camPos = [115 - f4 * 55, leadY + 34 - f4 * 20, leadZ + 175 - f4 * 90];
    setLookCam(camPos, [0, leadY - 6, leadZ + 20]);

    if (t >= 11.05 && !cs.beats.b4) {
      cs.beats.b4 = true;
      pushCutsceneRadio(W, "안티레인 1 '루니샤'", '안티레인 편대, 양현 사이드 스커트부터 뜯어냅니다. 전 기체, 돌입!', 3.2, true);
    }
  }

  if (t >= cs.dur) {
    finishXanxusIntroCutscene(W);
  }
}

function spawnM8JokerSquadron(W) {
  const P = W.player;
  if (!W.wingmen) W.wingmen = [];
  W.m55Awacs = '딜러';
  const hv = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, 1];
  const hr = [hv[2], 0, -hv[0]];
  const members = [
    { ac: 'f18', code: 'JKR1', label: 'JOKER 1', tier: 'ace',      fo: 220, so: 0,    yo: -120 },
    { ac: 'f18', code: 'JKR2', label: 'JOKER 2', tier: 'ace_std',  fo: 140, so: -240, yo: -160 },
    { ac: 'f18', code: 'JKR3', label: 'JOKER 3', tier: 'ace_std',  fo: 140, so: 240,  yo: -160 },
    { ac: 'f18', code: 'JKR4', label: 'JOKER 4', tier: 'easy_std', fo: 60,  so: 0,    yo: -200 },
  ];
  for (const m of members) {
    if (W.wingmen.some((w) => w.alive && w.code === m.code)) continue;
    const ac = AIRCRAFT[m.ac] || AIRCRAFT.f18;
    const idx = W.wingmen.length;
    const pos = V.add(V.madd(P.pos, hv, m.fo), V.add(V.mul(hr, m.so), [0, m.yo, 0]));
    const w = mkWingman(idx, pos, V.mul(hv, 305), m.ac);
    // 조커 편대 공대지 무장 세팅 장착 (F/A-18E 공대지 폭장: Mk 84 x2 + AGM-65 매버릭 x4 + AIM-120 x2 + AIM-9X x2)
    const agLoadout = (loadoutsOf(ac, 9) && loadoutsOf(ac, 9)[0]) || { bomb: 'mk84', bombs: 2, bombArms: [0.6, 0.6], aim120: 2, aim7: 0, aim9: 2, agm: 4 };
    const agStores = Object.assign({}, loadoutStores(ac, agLoadout), { agm: 4, bomb: 2 });
    w.st = Object.assign({}, agStores);
    w.baseSt = Object.assign({}, agStores);
    w.bombType = agLoadout.bomb || 'mk84';
    w.hasAgm = true;
    w.agmT = 2.5 + idx * 0.8;
    w.isSquadAlly = true;
    w.isJokerAg = true;
    w.code = m.code;
    w.squadName = 'JOKER';
    w.squadLabel = m.label;
    w.model = m.ac;
    w.aiTier = m.tier;
    w.ace = m.tier === 'ace' ? '18' : null;
    w.hp = w.hpMax = Math.round(ac.hp * 0.55);
    w.gMax = m.tier === 'ace' ? 9.5 : m.tier === 'ace_std' ? 8.5 : 6.5;
    W.wingmen.push(w);
  }
  if (W.order === 'HOLD') W.order = 'VIEW';
  W.wingT = 0;
  call(W, 'JOKER SQUADRON JOINED — AWACS: DEALER', '#ffd24a');
  msg(W, '유지아 연합 해군 제830전술비행대대 제2편대 "JOKER" 합류! (F/A-18E x4 / 관제 지원: E-2D AWACS 딜러)', 6);
  if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'jokerJoin', true);
}

function stepXanxus(W, dt) {
  const xb = W.xanxus, P = W.player, C = MISSION8;
  if (!xb || !xb.alive || W.cutscene) return;
  xb.t += dt;
  W.subRailWarn = false;

  const skirtsLeft = xb.parts.filter((p) => p.partType === 'sideSkirt' && !p.destroyed && p.alive).length;
  const tracksLeft = xb.parts.filter((p) => p.partType === 'auxTrack' && !p.destroyed).length;
  const powerLeft  = xb.parts.filter((p) => p.partType === 'primaryPower' && !p.destroyed).length;
  const thrustersLeft = xb.parts.filter((p) => p.partType === 'thruster' && !p.destroyed).length;
  const corePart = xb.parts.find((p) => p.partType === 'xanxusCore');

  // [조커 편대 단독 합류 이벤트] 사이드 스커트가 2판 이상 파괴되거나 교전 개시 55초 경과 시 조커 편대 등장 컷신!
  if (!xb.jokerJoined && (skirtsLeft <= 2 || xb.t >= 55.0) && P && P.alive && !W.over) {
    xb.jokerJoined = true;
    if (typeof startSquadReinforceCutscene === 'function') {
      startSquadReinforceCutscene(W, 2, 'joker');
      return;
    } else {
      spawnM8JokerSquadron(W);
    }
  }

  // 첫 사이드 스커트 탈거 시(skirtsLeft <= 3) 적 에이스 스파이더 1 '몰리도' (Su-35S) 등장!
  if (!xb.aceSpawned && skirtsLeft <= 3 && P && P.alive && !W.over) {
    xb.aceSpawned = true;
    const ace = mkEscort('15', [xb.pos[0] - 2800, 2600, xb.pos[2] + 3500], 1, [0, 0, -1]);
    ace.ace = 'su35';
    ace.isMolido = true;
    ace.code = '35S';
    ace.callsign = 'SPIDER 1 "MOLIDO"';
    ace.hp = ace.hpMax = 280;
    ace.gMax = 11.0;
    ace.hunt = true;
    W.escorts.push(ace);
    call(W, 'HOSTILE ACE — Su-35S SPIDER 1 "MOLIDO"!', '#ff4a6a');
    msg(W, '북쪽 상공에서 적 에이스 「스파이더 1 몰리도 (Su-35S)」가 난입했습니다!', 6);
  }

  // [Phase 1 -> Phase 2] 보조 무한궤도 8개 모두 파괴 시: 외부 노출 1차 동력원 2기 개방!
  if (xb.phase === 1 && tracksLeft === 0) {

    xb.phase = 2;
    for (const p of xb.parts) {
      if (p.phase2Only) {
        p.alive = true;
        p.destroyed = false;
      }
    }
    call(W, 'PHASE 2 — DESTROY EXPOSED PRIMARY POWER UNITS!', '#ff9a3c');
    msg(W, '보조 무한궤도 8개 완파! 과부하 냉각을 위해 상부 양현에 노출된 「외부 1차 동력원(PRIMARY POWER)」 2기를 파괴해 완충기를 정지시키십시오!', 6.5);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'phase2Bridge', true);
    if (typeof saveCheckpoint === 'function') saveCheckpoint(W, '보조 무한궤도 8개 완파 (Phase 2 진입)', { resupplyOnLoad: true, persistent: true });
  }

  // [Phase 2 -> Phase 3] 외부 1차 동력원 2기 모두 파괴 시: 완충기 정지로 전복될 뻔하며 비상 로켓 스러스터 2기 점화 + 중앙 원자로 코어 노출!
  if (xb.phase === 2 && powerLeft === 0) {
    xb.phase = 3;
    xb.damperFailT = 3.5; // 3.5초간 완충기 정지로 차체가 급격히 기우뚱거리며 전복될 뻔하는 연출
    for (let k = -2; k <= 2; k++) {
      W.fx.push({ type: 'boom', pos: [xb.pos[0] + k * 25, xb.pos[1] + 28, xb.pos[2] - 32], t: 0, big: true });
    }
    for (const p of xb.parts) {
      if (p.phase3Only) {
        p.alive = true;
        p.destroyed = false;
      }
    }
    call(W, 'DAMPERS FAILED! — DESTROY ROCKET THRUSTERS & REACTOR CORE!', '#ff3a5a');
    msg(W, '1차 동력원 완파로 완충기가 정지해 잔자스가 전복될 뻔했습니다! 차체 균형을 유지하려 점화한 「로켓 스러스터 블록」 2기와 「중앙 원자로 코어」를 모두 파괴해 완전히 전복시키십시오!', 7);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'phase3Thruster', true);
    if (typeof saveCheckpoint === 'function') saveCheckpoint(W, '1차 동력원 완파 · 완충기 정지 (Phase 3 진입)', { resupplyOnLoad: true, persistent: true });
  }

  // [Phase 3 클리어 판정] 로켓 스러스터 블록 2기와 중앙 원자로 코어 모두 파괴 시 완전 전복 클리어!
  const coreDead = !corePart || !corePart.alive || corePart.destroyed;
  if (xb.phase === 3 && thrustersLeft === 0 && coreDead && !xb.capsized) {
    xb.capsized = true;
    xb.alive = false;
    for (const p of xb.parts) p.alive = false;
    for (let k = -3; k <= 3; k++) {
      W.fx.push({ type: 'boom', pos: [xb.pos[0] + rsym(35), xb.pos[1] + 20, xb.pos[2] + k * 45], t: 0, big: true });
    }
    call(W, 'XANXUS CAPSIZED — SPECIAL MISSION 3 ACCOMPLISHED!', '#7dff8a');
    msg(W, '로켓 스러스터 및 원자로 코어 완파! 완충기가 정지한 육상전함 잔자스가 완전히 전복되어 무력화되었습니다! — SP3 CLEAR!', 9);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'xanxusCapsized', true);
    W.phase = 'CLEAR';
    W.over = 'CLEAR';
    return;
  }

  // 1) 전진 이동 및 완충기 정지에 따른 차체 롤 기울기(Roll Tilt) 동기화
  const brokenTrackRatio = (8 - tracksLeft) / 8;
  const curSpd = xb.phase === 3
    ? C.spdClimbDebris * (0.5 + 0.25 * thrustersLeft)
    : xb.phase === 2
      ? C.spdTracksBroken * (0.75 + 0.125 * powerLeft)
      : (C.spdFull - (C.spdFull - C.spdTracksBroken) * brokenTrackRatio);
  xb.vel = [0, 0, -curSpd];
  xb.pos = V.madd(xb.pos, xb.vel, dt);
  xb.pos[1] = terrainH(xb.pos[0], xb.pos[2]);

  // 완충기 손상/정지 연출: 1차 동력원이 파괴되면 차체가 한쪽으로 크게 기울어져(최대 22도 → 스러스터 점화 후 12도) 전복 위기를 시각적으로 표현
  if (xb.damperFailT > 0) xb.damperFailT = Math.max(0, xb.damperFailT - dt);
  const targetRollDeg = xb.phase === 3
    ? (xb.damperFailT > 0 ? 22 * Math.cos(xb.t * 3.5) : 12 + (2 - thrustersLeft) * 5)
    : xb.phase === 2
      ? (2 - powerLeft) * 7
      : 0;
  xb.rollDeg = (xb.rollDeg || 0) + (targetRollDeg - (xb.rollDeg || 0)) * Math.min(1, dt * 3.5);
  const rollRad = (xb.rollDeg || 0) * D2R;
  xb.f = [0, 0, -1];
  xb.r = [-Math.cos(rollRad), Math.sin(rollRad), 0];
  xb.u = V.cross(xb.f, xb.r);

  for (const p of xb.parts) {
    if (p.hp <= 0 && !p.destroyed) p.destroyed = true;
    p.pos = xanxusToWorld(xb, p.relPos);
    p.vel = xb.vel.slice();
    p.f = xb.f.slice(); p.r = xb.r.slice(); p.u = xb.u.slice();
  }

  // 최종 저지선(기지 북방 4.5km) 돌파 시 임무 실패
  if (xb.pos[2] <= C.finalLimitZ && !W.over) {
    W.over = 'FAIL';
    W.deathCause = '육상전함 잔자스가 크릭 포스트 최종 방어선을 돌파함 (임무 실패)';
    call(W, 'FINAL DEFENSE LINE BREACHED — MISSION FAILED', '#ff3333');
    return;
  }

  if (!P || !P.alive) return;
  const alliesPool = [P, ...(W.wingmen || [])].filter((u) => u && u.alive);

  if (isTestCeasefire(W)) return;
  // 2) VLS SAM 발사 (초저공 AGL 110m 이하 비행 시 지면 클러터로 락온 불가)
  const aliveSams = xb.parts.filter((p) => p.wpnKind === 'sam' && p.alive);
  xb.samTimer -= dt;
  if (xb.samTimer <= 0 && aliveSams.length > 0) {
    xb.samTimer = 4.6;
    const sp = aliveSams[(xb.t | 0) % aliveSams.length];
    const aglP = P.pos[1] - terrainH(P.pos[0], P.pos[2]);
    if (V.dist(sp.pos, P.pos) <= 24000 && aglP > 110 && !(typeof isStealthBlocked === 'function' && isStealthBlocked({ kind: 'sam', pos: xb.pos }, P))) {
      const dir = V.norm(V.add(V.norm(V.sub(P.pos, sp.pos)), [rsym(0.03), 0.35, rsym(0.03)]));
      W.sams.push({
        id: ++_id, site: { kind: 'ship', alive: true, pos: xb.pos, state: 'LOCK' },
        w: WPN.aasSam, tgt: P, orig: P,
        pos: [sp.pos[0], sp.pos[1] + 3, sp.pos[2]], vel: V.mul(dir, 115),
        t: 0, tick: 0.1, alive: true, lost: false, active: true, radiating: true, supT: 0, zeroP: 0, trail: [], la: 0,
      });
      if (W.stats && W.stats.enemySamFired) W.stats.enemySamFired.groundSam++;
    }
  }

  // 3) 상부 CIWS (미사일 및 근접 항공기 요격) & 대공포(AAG) 사격
  for (const wpn of xb.parts) {
    if (!wpn.alive || (wpn.wpnKind !== 'ciws' && wpn.wpnKind !== 'aag')) continue;
    const isCiws = wpn.wpnKind === 'ciws';
    const maxR = isCiws ? CIWS.range : AAG.range;
    let cTgt = null, bestD = maxR;

    if (isCiws) {
      const mslPool = [...(W.ashms || []), ...(W.kh31ps || []), ...(W.kh69s || []), ...(W.agms || []), ...(W.kh59s || []), ...(W.kh29s || []), ...(W.sdbs || [])];
      for (const m of mslPool) {
        if (!m.alive) continue;
        const dm = V.dist(wpn.pos, m.pos);
        if (dm < bestD && dm >= 60) { bestD = dm; cTgt = m; }
      }
    }
    if (!cTgt) {
      const dp = V.dist(wpn.pos, P.pos);
      if (dp <= maxR && dp >= 120) { cTgt = P; bestD = dp; }
    }
    if (!cTgt) { wpn.burstT = 0; wpn.gunAcc = 0; continue; }

    if (wpn.coolT > 0) { wpn.coolT -= dt; continue; }
    wpn.burstT = (wpn.burstT || 0) + dt;
    const rate = isCiws ? CIWS.rate * 0.75 : AAG.rate;
    const muz = isCiws ? CIWS.muzzle : AAG.muzzle;
    wpn.gunAcc = (wpn.gunAcc || 0) + rate * dt;
    while (wpn.gunAcc >= 1) {
      wpn.gunAcc -= 1;
      const tof = bestD / theMuz(isCiws);
      const lead = V.madd(cTgt.pos, cTgt.vel || ZERO, tof);
      lead[1] += 0.5 * G0 * tof * tof;
      const spread = isCiws ? (cTgt === P ? CIWS.sigma : CIWS.sigmaMsl) : AAG.sigma;
      const fireDir = V.norm(V.add(V.norm(V.sub(lead, wpn.pos)), [rsym(spread), rsym(spread), rsym(spread)]));
      W.bullets.push({
        pos: [wpn.pos[0], wpn.pos[1] + 2, wpn.pos[2]],
        vel: V.mul(fireDir, theMuz(isCiws)),
        t: 0, life: isCiws ? CIWS.life : AAG.life, side: 1,
        dmg: isCiws ? CIWS.dmg : AAG.dmg, isCiws, alive: true, src: wpn.callsign,
      });
    }
    if (wpn.burstT >= (isCiws ? CIWS.burstOn : AAG.burstOn)) {
      wpn.burstT = 0; wpn.coolT = isCiws ? CIWS.burstOff : AAG.burstOff; wpn.gunAcc = 0;
    }
  }

  // 4) 3연장 대구경 레일건 주포탑 2기 대공사격:
  //    - 초당 2도(rotSpeedDeg: 2.0°/s)의 극도로 느린 포탑 회전 속도
  //    - 직격(directRadius: 5.5m) 시 기체 완전 파괴(즉사)
  //    - 탄도 반경 20m 이내(proxFuzeRadius: 20m) 통과 시 근접신관 폭발 -> 콕핏 제외 모든 부위 80% 피해!
  const RGS = C.mainRailgun;
  for (const rg of xb.parts) {
    if (rg.wpnKind !== 'railgun' || !rg.alive) continue;
    if (rg.rgCd > 0) rg.rgCd = Math.max(0, rg.rgCd - dt);
    const dP = V.dist(rg.pos, P.pos);
    const aglP = P.pos[1] - terrainH(P.pos[0], P.pos[2]);

    if (rg.rgState === 'IDLE') {
      if (rg.rgCd <= 0 && dP <= RGS.range && aglP >= RGS.minAimAlt) {
        rg.rgState = 'CHARGE';
        rg.rgTimer = RGS.chargeT;
        // 차징 시작 시점 플레이어 방향으로 포신을 겨누기 시작 (이후 초당 2도로만 매우 느리게 선회!)
        rg.rgAimDir = V.norm(V.sub(V.madd(P.pos, P.vel, Math.min(2.2, dP / 3500)), rg.pos));
        call(W, `WARNING — ${rg.name} AIMING (2°/s · 20m PROX FUZE)!`, '#ff3344');
      }
    } else if (rg.rgState === 'CHARGE') {
      rg.rgTimer -= dt;
      const wantDir = V.norm(V.sub(V.madd(P.pos, P.vel, Math.min(1.8, dP / 4000)), rg.pos));
      // 극도로 느린 초당 2도(2.0°/s) 포탑 선회!
      const maxTurn = (RGS.rotSpeedDeg || 2.0) * D2R * dt;
      const ang = V.angle(rg.rgAimDir, wantDir);
      if (ang > 1e-5) {
        const ax = V.norm(V.cross(rg.rgAimDir, wantDir));
        rg.rgAimDir = (ang <= maxTurn || V.len(ax) < 1e-5) ? wantDir : V.norm(rotV(rg.rgAimDir, ax, maxTurn));
      }
      // 포신이 지면 아래를 향하지 않도록 최소 고각 보정
      if (rg.rgAimDir[1] < 0.03) rg.rgAimDir = V.norm([rg.rgAimDir[0], 0.03, rg.rgAimDir[2]]);

      const p0 = [rg.pos[0], rg.pos[1] + 4, rg.pos[2]];
      const toP = V.sub(P.pos, p0);
      const projL = V.dot(toP, rg.rgAimDir);
      if (projL > 0 && projL <= RGS.range) {
        const perpD = V.dist(P.pos, V.madd(p0, rg.rgAimDir, projL));
        if (perpD <= RGS.warnRadius) W.subRailWarn = true;
      }

      if (rg.rgTimer <= 0) {
        const p1 = V.madd(p0, rg.rgAimDir, RGS.range);
        const fxObj = emitRailgunFx(W, { p0, p1, scale: 2.6, palette: 'xanxus_amber', dur: 2.3, owner: rg });
        triggerRailgunShake(W, p0, 2.6, false);

        for (const u of alliesPool) {
          const toU = V.sub(u.pos, p0);
          const uProj = V.dot(toU, rg.rgAimDir);
          if (uProj <= 0 || uProj > RGS.range) continue;
          const closestPt = V.madd(p0, rg.rgAimDir, uProj);
          const missD = V.dist(u.pos, closestPt);

          if (missD <= (RGS.directRadius || 5.5) + (u.radius || 6)) {
            // 1) 직격: 기체 완전 파괴(즉사)
            fxObj.impactPts.push({ pos: u.pos.slice(), big: true, scale: 2.6 });
            W.fx.push({ type: 'boom', pos: u.pos.slice(), t: 0, big: true });
            killAc(W, u, `${rg.callsign} 직격 (기체 완전 파괴)`);
          } else if (missD <= (RGS.proxFuzeRadius || 20.0) + (u.radius || 6)) {
            // 2) 20m 이내 근접신관 작동: 콕핏 제외 모든 부위 80% 피해!
            fxObj.impactPts.push({ pos: closestPt.slice(), big: true, scale: 2.2 });
            W.fx.push({ type: 'boom', pos: closestPt.slice(), t: 0, big: true });
            if (u === P) {
              applyXanxusProxFuzeDamage(W, P, rg.callsign);
            } else {
              hurt(W, u, (u.hpMax || 100) * 0.80, `${rg.callsign} (20m 근접신관 폭발)`);
            }
          }
        }
        rg.rgState = 'IDLE';
        rg.rgCd = RGS.cooldown;
      }
    }
  }
}

function theMuz(isCiws) { return isCiws ? CIWS.muzzle : AAG.muzzle; }

function stepMission8(W, dt) {
  const P = W.player;
  if (!P || !P.alive || W.cutscene) return;
  if (W.xanxus && !W.xanxus.alive && !W.over) {
    W.phase = 'CLEAR';
    W.over = 'CLEAR';
  }
}

function chandToWorld(ch, rel) {
  return [ch.pos[0] + rel[0], ch.pos[1] + rel[1], ch.pos[2] + rel[2]];
}

function getChandBarrelBasis(ch) {
  const B = (typeof MISSION9 !== 'undefined' && MISSION9.barrel) || {
    originRel: [0, 165, 1250], length: 3800, pitchDeg: 13.0, halfW: 68, halfH: 46, wallThick: 22, coreS: 260,
  };
  const rad = (B.pitchDeg || 13.0) * D2R;
  const sinP = Math.sin(rad), cosP = Math.cos(rad);
  const cx = ch ? ch.pos[0] : 0, cy = ch ? ch.pos[1] : 0, cz = ch ? ch.pos[2] : 22000;
  const oRel = B.originRel || [0, 165, 1250];
  return {
    B,
    origin: [cx + oRel[0], cy + oRel[1], cz + oRel[2]],
    axis: [0, sinP, -cosP],   // 후미 약실(s=0) -> 남쪽 고공 포구(s=length) 단위벡터
    up:   [0, cosP,  sinP],   // 포신 바닥 수직 상방 단위벡터
    right: [1, 0, 0],
    sinP, cosP,
    len: B.length || 3800,
    halfW: B.halfW || 68,
    halfH: B.halfH || 46,
    wallT: B.wallThick || 22,
  };
}

function chandBarrelToWorld(ch, xOff, yOff, s) {
  const b = getChandBarrelBasis(ch);
  return [
    b.origin[0] + xOff,
    b.origin[1] + b.axis[1] * s + b.up[1] * yOff,
    b.origin[2] + b.axis[2] * s + b.up[2] * yOff,
  ];
}

function worldToChandBarrelLocal(ch, pos) {
  const b = getChandBarrelBasis(ch);
  const dx = pos[0] - b.origin[0];
  const dy = pos[1] - b.origin[1];
  const dz = pos[2] - b.origin[2];
  return {
    x: dx,
    y: dy * b.up[1] + dz * b.up[2],
    s: dy * b.axis[1] + dz * b.axis[2],
    basis: b,
  };
}

const CHAND_STRUT_S = [460, 740, 1020, 1300, 1580, 1860, 2140, 2420, 2700, 2980, 3260, 3540];

const CHAND_CROSSBEAM_Z = [-1140, -880, -620, -360, -100, 160, 420, 680, 940, 1180];

const CHAND_RIB_Z = [-1350, -900, -450, 0, 450, 900, 1350];

function getChandStrutPairs(ch) {
  if (!ch) return [];
  const cacheKey = `${ch.pos[0]}|${ch.pos[1]}|${ch.pos[2]}`;
  if (ch._strutCacheKey === cacheKey && ch._strutCache) return ch._strutCache;
  const b = getChandBarrelBasis(ch);
  const cx = ch.pos[0], cy = ch.pos[1];
  const topX = b.halfW + b.wallT - 6;
  const topYOff = -(b.halfH + 8);
  const pairs = [];
  for (const s of CHAND_STRUT_S) {
    const topL = chandBarrelToWorld(ch, -topX, topYOff, s);
    const topR = chandBarrelToWorld(ch,  topX, topYOff, s);
    const h = Math.max(80, topL[1] - (cy + 16));
    const footAbsX = 185 + h * 0.44;
    const footZ = topL[2] + 55;
    pairs.push({
      s,
      topL, botL: [cx - footAbsX, cy + 16, footZ],
      topR, botR: [cx + footAbsX, cy + 16, footZ],
    });
  }
  ch._strutCacheKey = cacheKey;
  ch._strutCache = pairs;
  return pairs;
}

// repairAllSubsystemsFull(P) is defined canonically in sim/damage.js

function buildMission9(W, opt) {
  const P = W.player, C = MISSION9;
  P.pos = C.startPos.slice();
  P.vel = [0, 0, 240];
  P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
  P.onGround = false; P.gear = false; P.thr = 0.80;
  P.wsel = (P.bombType || P.hasSdb) ? 5 : (P.hasAgm || P.hasAdmm || P.hasKh29 || P.hasKh31p) ? 6 : P.hasAshm ? 9 : P.hasKh47 ? 8 : (P.hasKh69 || P.hasKh59) ? 7 : 2;

  W.m55Awacs = '아테나';
  spawnWingmen(W, true, 3, 'f15'); // 베이커리 편대 (BK-2 제퓨티, BK-3 칼, BK-4 제본)
  const bkSpecs = [
    { code: 'BK-2', label: "BAKERY 2 'JEFUTY'" },
    { code: 'BK-3', label: "BAKERY 3 'KARL'" },
    { code: 'BK-4', label: "BAKERY 4 'JEVON'" },
  ];
  for (let i = 0; i < W.wingmen.length; i++) {
    const w = W.wingmen[i], sp = bkSpecs[i];
    if (!sp) continue;
    w.code = sp.code;
    w.squadName = 'BAKERY';
    w.squadLabel = sp.label;
  }
  W.order = 'VIEW';

  const ch = {
    id: ++_id,
    kind: 'chandelier',
    name: 'CHANDELIER FORTRESS',
    alive: true,
    phase: 1,                  // 1: 주 냉각장치 10기(6기 커버), 2: 하부 탄두 운반 통로 예비 냉각장치, 3: 개방된 경사 주포신 내부 코어
    barrelOpen: false,
    barrelOpenFrac: 0,
    introCutscenePlayed: false,
    w2CutscenePlayed: false,
    werewolfDialogDone: false,
    barrelEnteredDone: false,
    t: 0,
    pos: C.chandelierPos.slice(),
    vel: [0, 0, 0],
    f: [0, 0, -1],
    r: [-1, 0, 0],
    u: [0, 1, 0],
    parts: [],
  };

  const bBasis = getChandBarrelBasis(ch);
  let aaIdx = 0;
  for (const p of C.parts) {
    let relPos = p.relPos.slice();
    if (typeof p.barrelS === 'number') {
      const yOff = p.partType === 'barrelCore' ? 0 : (bBasis.halfH + bBasis.wallT + 4);
      const wp = chandBarrelToWorld(ch, 0, yOff, p.barrelS);
      relPos = [wp[0] - ch.pos[0], wp[1] - ch.pos[1], wp[2] - ch.pos[2]];
    }
    const wPos = chandToWorld(ch, relPos);
    const isP2 = !!p.phase2Only;
    const isP3 = !!p.phase3Only;
    const part = mkBomber(wPos, [0, 0, -1], {
      isAasPart: true,
      isChandelierPart: true,
      partKey: p.key,
      partType: p.partType,
      barrelS: typeof p.barrelS === 'number' ? p.barrelS : null,
      covered: !!p.covered,
      coverKey: p.coverKey || null,
      targetCoolKey: p.targetCoolKey || null,
      hitDirRule: p.covered ? 'CHAND_COVERED' : (p.partType === 'backupCooling' ? 'CHAND_TRENCH' : (p.partType === 'barrelCore' ? 'CHAND_BARREL' : null)),
      phase2Only: isP2,
      phase3Only: isP3,
      name: p.name,
      callsign: p.label,
      code: p.partType === 'coolingUnit' ? 'CLU' : p.partType === 'coolingCover' ? 'COV' : p.partType === 'backupCooling' ? 'BCU' : p.partType === 'barrelCore' ? 'COR' : 'FLK',
      hp: p.hp,
      hpMax: p.hp,
      radius: p.radius,
      relPos,
      destroyed: false,
      alive: !isP2 && !isP3,
      burstT: 0,
      coolT: p.partType === 'chandAag' ? ((aaIdx++ % 6) * 0.32 + rnd() * 0.45) : rnd() * 0.8,
      gunAcc: 0,
    });
    part.vel = [0, 0, 0];
    ch.parts.push(part);
    W.bombers.push(part);
  }

  // 상공 초계 호위기 4기 배치 (선두 2기는 구 ESF 북해 에이스 웨어울프 편대: 1 '올레그', 2 '슈가')
  const escortSpecs = [
    { code: '15', werewolfId: 'oleg',  callsign: 'WEREWOLF 1 "OLEG"',  ace: 'su35', hp: 260, gMax: 10.5 },
    { code: '15', werewolfId: 'sugar', callsign: 'WEREWOLF 2 "SUGAR"', ace: 'su35', hp: 280, gMax: 11.0 },
    { code: '18', werewolfId: null,    callsign: null,                 ace: null,   hp: null, gMax: null },
    { code: '16', werewolfId: null,    callsign: null,                 ace: null,   hp: null, gMax: null },
  ];
  escortSpecs.forEach((es, idx) => {
    const ep = [ch.pos[0] + (idx - 1.5) * 1100, 2600, ch.pos[2] - 3800];
    const rCode = es.werewolfId
      ? es.code
      : (typeof resolveEnemyCodeForWorld === 'function' ? resolveEnemyCodeForWorld(W, es.code, { slotIdx: idx, waveKey: 'sp4_chand_escort' }) : es.code);
    const e = mkEscort(rCode, ep, idx % 2 ? 1 : -1, [0, 0, -1]);
    if (es.werewolfId) {
      e.werewolfId = es.werewolfId;
      e.ace = es.ace;
      e.code = '35S';
      e.callsign = es.callsign;
      e.hp = es.hp;
      e.gMax = es.gMax;
    }
    e.hfwd = [0, 0, -1]; e.hside = [1, 0, 0]; e.hunt = true; e.hpMax = e.hp;
    W.escorts.push(e);
  });

  W.chandelier = ch;
  W.phase = 'CHAND_COOLING';
  msg(W, '애프터 미션 4. 겨울의 궁전: 웨어울프 편대와 대공포 24문을 돌파해 냉각 장치 10기를 모두 파괴하라! (6기는 상부 커버 보호 / 남쪽 보급선 통과 시 완전 수리)', 9);

  // SP4 미션 시작 즉시 빙하 안개 속 샹들리에 출현 -> 스타우로스 발사 4컷 인트로 컷신 재생 (14.5초 · Space/ESC 스킵 지원)
  startM9StaurosCutscene(W);
}

const _origCheckAasWeaponDir = checkAasWeaponDir;

checkAasWeaponDir = function(W, part, atkPos, atkVel) {
  if (part && part.isChandelierPart && W.chandelier && W.chandelier.alive) {
    const ch = W.chandelier;
    // 1) 상부 보호 커버가 살아있는 주 냉각 장치 6기: 위에서 떨어지는 폭탄이나 고각 하강 공격은 상부 커버에 막힘!
    if (part.hitDirRule === 'CHAND_COVERED') {
      const cov = ch.parts.find((p) => p.partKey === part.coverKey);
      if (!cov || !cov.alive || cov.destroyed) return { ok: true };
      const refPos = atkPos || (W.player ? W.player.pos : part.pos);
      const dy = refPos[1] - part.pos[1];
      const horizD = Math.hypot(refPos[0] - part.pos[0], refPos[2] - part.pos[2]) || 1;
      const elevAngle = Math.atan2(dy, horizD) * R2D;
      const velDown = (atkVel && V.len(atkVel) > 1) ? (-atkVel[1] / V.len(atkVel)) : 0;
      if (elevAngle > 24 || velDown > 0.45) {
        if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'coverDeflect', false);
        return { ok: false, reason: '상부 보호 커버에 막혔습니다! 저고도 측면에서 수평 사격하거나 상부 커버(ARMOR COVER)를 먼저 파괴' };
      }
      return { ok: true };
    }
    // 2) 하부 탄두 운반 통로 내부의 예비 냉각 장치: 플레이어가 통로 라인(저고도 y < 105m, |x| < 120m)으로 진입해 사격해야 명중!
    if (part.hitDirRule === 'CHAND_TRENCH') {
      const P = W.player;
      const pInLine = P && Math.abs(P.pos[0] - ch.pos[0]) < 125 && P.pos[1] < 108;
      const aInLine = atkPos && Math.abs(atkPos[0] - ch.pos[0]) < 95 && atkPos[1] < 96;
      if (!pInLine && !aInLine) {
        return { ok: false, reason: '하부 탄두 운반 통로(고도 88m 이하 중앙 통로) 내부로 진입해야 타격 가능' };
      }
      return { ok: true };
    }
    // 3) 경사 주포신 배럴 내부 코어: 13° 경사 포신 로컬 축 기준 포신 내부·포구 진입 라인으로 진입해 사격해야 명중!
    if (part.hitDirRule === 'CHAND_BARREL') {
      const P = W.player;
      const pLoc = P ? worldToChandBarrelLocal(ch, P.pos) : null;
      const aLoc = atkPos ? worldToChandBarrelLocal(ch, atkPos) : null;
      const B = (pLoc && pLoc.basis) || getChandBarrelBasis(ch);
      const pInBarrel = !!(pLoc && Math.abs(pLoc.x) < B.halfW + 30 && Math.abs(pLoc.y) < B.halfH + 30 && pLoc.s >= 0 && pLoc.s <= B.len + 1200);
      const aInBarrel = !!(aLoc && Math.abs(aLoc.x) < B.halfW + 16 && Math.abs(aLoc.y) < B.halfH + 16 && aLoc.s >= 0 && aLoc.s <= B.len + 800);
      if (!pInBarrel && !aInBarrel) {
        return { ok: false, reason: '개방된 경사 주포신 포구 입구 [ENTRY](남쪽 상공 고도 ~1,020m) 안으로 13° 하강 진입해야 타격 가능' };
      }
      return { ok: true };
    }
  }
  return _origCheckAasWeaponDir(W, part, atkPos, atkVel);
};

function startM9StaurosCutscene(W) {
  const ch = W && W.chandelier;
  if (!ch || ch.introCutscenePlayed) return;
  ch.introCutscenePlayed = true;
  const prevPhase = W.phase || 'CHAND_COOLING';
  W.phase = 'CUTSCENE';

  const b = getChandBarrelBasis(ch);
  const muzzle = chandBarrelToWorld(ch, 0, 0, b.len);
  const camPos = [ch.pos[0] + 1650, ch.pos[1] + 520, muzzle[2] - 1850];
  const lookAt = [ch.pos[0], ch.pos[1] + 220, ch.pos[2]];
  const cf = V.norm(V.sub(lookAt, camPos));
  const cr = V.norm(V.cross([0, 1, 0], cf)) || [1, 0, 0];
  const cu = V.cross(cf, cr);

  // 극지방 다층 눈보라 입자 120개 시드
  const snowflakes = [];
  for (let i = 0; i < 120; i++) {
    const s1 = ((i * 73 + 17) % 997) / 997;
    const s2 = ((i * 137 + 41) % 991) / 991;
    const s3 = ((i * 53 + 29) % 983) / 983;
    snowflakes.push({
      x: s1,
      y: s2,
      size: 1.2 + s3 * 2.6,
      spdY: 0.10 + s3 * 0.18,
      driftX: -0.06 - s3 * 0.11,
      phase: s1 * Math.PI * 2,
      depth: 0.35 + s3 * 0.65,
    });
  }

  W.cutscene = {
    key: 'm9_stauros',
    mode: 'm9_stauros_intro',
    skippable: true,
    prevPhase,
    t: 0,
    dur: 14.5,
    fired: false,
    chargeFrac: 0,
    stauros: null,
    shockRings: [],
    snowflakes,
    radioFlags: {},
    cam: { pos: camPos, f: cf, r: cr, u: cu },
    actors: [],
  };
  if (W._scFired) W._scFired.staurosIntroCutscene = true;
  stepM9StaurosCutscene(W, 0);
}

function finishM9StaurosCutscene(W) {
  const cs = W && W.cutscene, ch = W && W.chandelier;
  if (!cs || cs.mode !== 'm9_stauros_intro') return;
  W.cutscene = null;
  W.flash = 0;
  if (ch) {
    ch.introCutscenePlayed = true;
    ch.staurosTimer = (MISSION9 && MISSION9.staurosInterval) || 56.0;
    ch.muzzleFlashT = Math.max(ch.muzzleFlashT || 0, 0.8);
  }
  W.phase = cs.prevPhase || 'CHAND_COOLING';
  call(W, 'STAUROS LAUNCHED — DESTROY ALL 10 COOLING UNITS!', '#ff5a4a');
  msg(W, '샹들리에 주포신에서 첫 스타우로스 순항미사일이 발사되었습니다! 차기 발사를 막기 위해 주 냉각 장치 10기를 신속히 파괴하십시오!', 6.0);
}

function stepM9StaurosCutscene(W, dt) {
  const cs = W.cutscene, ch = W.chandelier;
  if (!cs || !ch) return;
  cs.t += dt;
  if (typeof stepRadio === 'function') stepRadio(W, dt);
  for (const f of W.fx) f.t += dt;
  W.fx = W.fx.filter((f) => f.t < (f.dur || 2.8));
  W.flash = Math.max(0, (W.flash || 0) - dt * 1.35);
  if (ch.muzzleFlashT > 0) ch.muzzleFlashT = Math.max(0, ch.muzzleFlashT - dt);

  const t = cs.t;
  const rf = cs.radioFlags || (cs.radioFlags = {});
  const b = getChandBarrelBasis(ch);
  const muzzle = chandBarrelToWorld(ch, 0, 0, b.len);
  const setLookCam = (pos, target) => {
    const cf = V.norm(V.sub(target, pos));
    const cr = V.norm(V.cross([0, 1, 0], cf)) || [1, 0, 0];
    cs.cam = { pos, f: cf, r: cr, u: V.cross(cf, cr) };
  };

  // 무전 타임라인 (기존 SP4 베이커리 편대 / AWACS 아테나 / 베리아 사령관 톤)
  if (t >= 0.25 && !rf.r0) {
    rf.r0 = true;
    pushCutsceneRadio(W, 'AWACS 아테나', "빙하 안개 전방, 목표 '샹들리에' 시인! 저 거대한 전자기 가속 포신이 도시를 조준하고 있습니다.", 3.0, true);
  }
  if (t >= 2.2 && !rf.r1) {
    rf.r1 = true;
    pushCutsceneRadio(W, "베이커리 2 '제퓨티'", '빙하 위에 세워진 4킬로미터짜리 거대 포대… 저게 인류 공동의 자산이었다고?', 2.2, true);
  }
  if (t >= 4.05 && !rf.r2) {
    rf.r2 = true;
    pushCutsceneRadio(W, '베리아 사령관', '냉각 계통 최대 출력! 스타우로스 순항미사일 장전 완료, 사출 시퀀스를 개시하라!', 2.5, true);
  }
  if (t >= 6.0 && !rf.r3) {
    rf.r3 = true;
    pushCutsceneRadio(W, '키릴 소위', '전자기 레일 축전 100퍼센트 도달. 포구 안전장치 해제합니다!', 2.0, true);
  }
  if (t >= 7.85 && !rf.r4) {
    rf.r4 = true;
    pushCutsceneRadio(W, 'AWACS 아테나', '샹들리에에서 화물 사출! 스타우로스 다탄두 순항미사일이 초음속으로 상승 중입니다!', 2.4, true);
  }
  if (t >= 9.65 && !rf.r5) {
    rf.r5 = true;
    pushCutsceneRadio(W, "베이커리 3 '칼'", '님버스 사출용 스타우로스 캡슐이야! 다음 발사가 장전되기 전에 냉각 장치를 부숴야 해!', 2.3, true);
  }
  if (t >= 11.45 && !rf.r6) {
    rf.r6 = true;
    pushCutsceneRadio(W, "베이커리 1 '멘도'", '베이커리 편대, 포메이션 FF로 돌입한다! 웨어울프와 대공 화망을 뚫고 냉각 장치를 박살내자!', 3.0, true);
  }

  // [발사 순간: t >= 7.75s] 초대형 경사 포구에서 스타우로스 순항미사일 사출 + 다중 충격파 링 + 빙금색 레일건 섬광
  if (t >= 7.75 && !cs.fired) {
    cs.fired = true;
    cs.chargeFrac = 1;
    ch.muzzleFlashT = 2.8;
    W.flash = 0.72;
    const launchP0 = chandBarrelToWorld(ch, 0, 0, b.len + 20);
    const launchP1 = chandBarrelToWorld(ch, 0, 0, b.len + 26000);
    for (let k = 0; k < 7; k++) {
      const fp = chandBarrelToWorld(ch, rsym(32), rsym(24), b.len + 30 + k * 75);
      W.fx.push({ type: 'boom', pos: fp, t: 0, big: true });
    }
    emitRailgunFx(W, { p0: launchP0, p1: launchP1, scale: 4.5, palette: 'chandelier_icegold', dur: 2.8, owner: ch });
    triggerRailgunShake(W, launchP0, 4.2, false);
    if (typeof SFX !== 'undefined' && SFX.railgun) SFX.railgun();
    cs.stauros = {
      pos: launchP0.slice(),
      dir: b.axis.slice(),
      speed: 780,
      trail: [launchP0.slice()],
    };
    cs.shockRings = [
      { pos: chandBarrelToWorld(ch, 0, 0, b.len + 45), t: 0, maxR: 265, dir: b.axis.slice() },
      { pos: chandBarrelToWorld(ch, 0, 0, b.len + 160), t: -0.18, maxR: 215, dir: b.axis.slice() },
      { pos: chandBarrelToWorld(ch, 0, 0, b.len + 310), t: -0.36, maxR: 175, dir: b.axis.slice() },
    ];
  }

  // 스타우로스 사출 비행 업데이트
  let stActor = null;
  if (cs.stauros) {
    const st = cs.stauros;
    const flightT = Math.max(0, t - 7.75);
    st.speed = 780 + flightT * 195;
    const pitchUp = (13 + clamp(flightT * 2.3, 0, 12)) * D2R;
    st.dir = [0, Math.sin(pitchUp), -Math.cos(pitchUp)];
    st.pos = V.madd(st.pos, st.dir, st.speed * dt);
    if (dt > 0 && (((t * 30) | 0) !== (((t - dt) * 30) | 0))) {
      st.trail.push(st.pos.slice());
      if (st.trail.length > 65) st.trail.shift();
    }
    const rVec = [1, 0, 0];
    const uVec = V.norm(V.cross(st.dir, rVec));
    stActor = {
      modelKey: 'su34',
      isStauros: true,
      col: [215, 224, 236],
      pos: st.pos.slice(),
      f: st.dir.slice(),
      r: rVec,
      u: uVec,
      ab: true,
      scale: [1.5, 1.5, 3.2],
      trail: st.trail,
    };
  }
  for (const ring of (cs.shockRings || [])) ring.t += dt;

  // [Cut 1: 0.0 ~ 3.8s] 극지 눈보라·빙하 안개 속 4.3km 샹들리에 요새 실루엣 광각 패닝
  if (t < 3.8) {
    const f1 = clamp(t / 3.8, 0, 1);
    cs.chargeFrac = 0;
    cs.actors = [];
    const camPos = [ch.pos[0] + 1580 - f1 * 880, ch.pos[1] + 540 - f1 * 180, muzzle[2] - 1650 + f1 * 480];
    const lookAt = [ch.pos[0], ch.pos[1] + 240, ch.pos[2] - 250];
    setLookCam(camPos, lookAt);
  }
  // [Cut 2: 3.8 ~ 7.6s] 냉각 장치 & 3,800m 전자기 가속 레일 충전광 질주 로우앵글
  else if (t < 7.6) {
    const lt = t - 3.8;
    const f2 = clamp(lt / 3.8, 0, 1);
    cs.chargeFrac = f2;
    cs.actors = [];
    const sweepS = b.len * (0.20 + f2 * 0.78);
    const pulsePos = chandBarrelToWorld(ch, 0, b.halfH + 14, sweepS);
    if (dt > 0 && (((t * 18) | 0) !== (((t - dt) * 18) | 0))) {
      W.fx.push({ type: 'boom', pos: [pulsePos[0] + rsym(22), pulsePos[1] + rsym(12), pulsePos[2]], t: 1.5, big: false });
    }
    const camPos = [ch.pos[0] + 510 - f2 * 185, ch.pos[1] + 145 + f2 * 190, muzzle[2] + 1120 - f2 * 760];
    const lookAt = chandBarrelToWorld(ch, 0, 12, b.len * (0.48 + f2 * 0.48));
    setLookCam(camPos, lookAt);
  }
  // [Cut 3: 7.6 ~ 11.2s] 포구 전방 대각선 클로즈업 — 스타우로스 초음속 발사 충격파 & 하늘 추적
  else if (t < 11.2) {
    const lt = t - 7.6;
    const f3 = clamp(lt / 3.6, 0, 1);
    cs.actors = stActor ? [stActor] : [];
    const camPos = [ch.pos[0] - 320 - f3 * 220, muzzle[1] + 85 + f3 * 130, muzzle[2] - 520 - f3 * 520];
    const lookAt = cs.stauros
      ? [cs.stauros.pos[0], cs.stauros.pos[1] * 0.55 + muzzle[1] * 0.45, cs.stauros.pos[2] * 0.55 + muzzle[2] * 0.45]
      : muzzle;
    setLookCam(camPos, lookAt);
  }
  // [Cut 4: 11.2 ~ 14.5s] 눈보라를 뚫고 샹들리에로 강하 돌입하는 베이커리 편대 4기 샷 & CHANDELIER 타이틀 카드
  else {
    const lt = t - 11.2;
    const f4 = clamp(lt / 3.3, 0, 1);
    const diveDir = V.norm([0, -0.14, 0.99]);
    const rDir = [1, 0, 0];
    const uDir = V.norm(V.cross(diveDir, rDir));
    const anchor = [ch.pos[0], ch.pos[1] + 1280 - lt * 88, muzzle[2] - 3650 + lt * 265];
    const pModel = (W.player && W.player.ac && W.player.ac.model && (typeof MODELS === 'undefined' || MODELS[W.player.ac.model])) ? W.player.ac.model : 'f15';
    const bkForm = [
      { so: 0,   yo: 0,  fo: 20,  m: pModel, col: [98, 152, 214] },
      { so: -34, yo: 8,  fo: -12, m: 'f15',  col: [84, 134, 196] },
      { so: 34,  yo: 8,  fo: -12, m: 'f15',  col: [84, 134, 196] },
      { so: 64,  yo: 16, fo: -40, m: 'f15',  col: [84, 134, 196] },
    ];
    const oldActors = cs.actors || [];
    const nextActors = [];
    bkForm.forEach((fo, idx) => {
      const pos = V.add(anchor, V.add(V.add(V.mul(rDir, fo.so), V.mul(uDir, fo.yo)), V.mul(diveDir, fo.fo)));
      const prev = oldActors[idx] && oldActors[idx]._bakery ? oldActors[idx].trail : [];
      if (dt > 0 && (((t * 25) | 0) !== (((t - dt) * 25) | 0))) {
        prev.push(pos.slice());
        if (prev.length > 20) prev.shift();
      }
      nextActors.push({
        _bakery: true,
        modelKey: fo.m,
        col: fo.col,
        pos,
        f: diveDir,
        r: rDir,
        u: uDir,
        ab: true,
        scale: [1, 1, 1],
        trail: prev,
      });
    });
    if (stActor) nextActors.push(stActor);
    cs.actors = nextActors;

    const lead = nextActors[0].pos;
    const camPos = V.add(lead, V.add(V.add(V.mul(diveDir, -112), V.mul(rDir, -40 + f4 * 28)), V.mul(uDir, 24)));
    setLookCam(camPos, [ch.pos[0], ch.pos[1] + 240, ch.pos[2]]);
  }

  if (t >= cs.dur) {
    finishM9StaurosCutscene(W);
  }
}

function startM9W2TrenchCutscene(W) {
  const ch = W.chandelier;
  if (!ch) return;
  W.phase = 'CUTSCENE';
  ch.w2CutscenePlayed = true;

  let w2 = (W.wingmen || []).find((w) => w.code === 'W2' && w.alive) || (W.wingmen || []).find((w) => w.alive);
  const camPos = [ch.pos[0] - 680, ch.pos[1] + 580, ch.pos[2] - 1250];
  const lookAt = [ch.pos[0], ch.pos[1] + 120, ch.pos[2]];
  const cf = V.norm(V.sub(lookAt, camPos));
  const cr = V.norm(V.cross([0, 1, 0], cf)) || [1, 0, 0];
  const cu = V.cross(cf, cr);

  W.cutscene = {
    key: 'm9_w2',
    mode: 'm9_w2_trench',
    skippable: true,
    t: 0,
    dur: 30.0,
    w2Ref: w2,
    w2Pos: [ch.pos[0] - 240, 420, MISSION9.trench.zStart - 1600],
    shotDown: false,
    ejected: false,
    crashed: false,
    backupRevealed: false,
    chargeFrac: 0,
    cam: { pos: camPos, f: cf, r: cr, u: cu },
    actors: [],
    w2Trail: [],
  };
  if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'w2TrenchCutscene', true);
  stepM9W2TrenchCutscene(W, 0);
}

function finishM9W2TrenchCutscene(W) {
  const cs = W && W.cutscene, ch = W && W.chandelier;
  if (!cs || cs.mode !== 'm9_w2_trench' || !ch) return;
  if (cs.w2Ref && cs.w2Ref.alive) {
    cs.w2Ref.alive = false;
    cs.w2Ref.hp = 0;
  }
  W.cutscene = null;
  ch.phase = 2;
  W.phase = 'CHAND_TRENCH';
  for (const p of ch.parts) {
    if (p.phase2Only) {
      p.alive = true;
      p.destroyed = false;
    }
  }
  call(W, 'MISSION UPDATE — ENTER LOWER TRENCH & DESTROY BACK-UP C.UNIT!', '#ff9a3c');
  msg(W, 'W2가 하부 탄두 운반 통로 내부의 「예비 냉각 장치(BACK-UP C.UNIT)」를 밝혀내고 비상 탈출했습니다! 남쪽 하부 통로 입구 [ENTRY]로 진입해 파괴하고 북쪽 출구로 직진 탈출하십시오!', 8.0);
  if (typeof saveCheckpoint === 'function') saveCheckpoint(W, '주 냉각 장치 10기 완파 (Phase 2 하부 통로 진입)', { resupplyOnLoad: true, persistent: true });
}

function stepM9W2TrenchCutscene(W, dt) {
  const cs = W.cutscene, ch = W.chandelier;
  if (!cs || !ch) return;
  cs.t += dt;
  if (typeof stepRadio === 'function') stepRadio(W, dt);
  for (const f of W.fx) f.t += dt;
  W.fx = W.fx.filter((f) => f.t < 2.6);

  const t = cs.t;
  const cx = ch.pos[0], cy = ch.pos[1], cz = ch.pos[2];
  const tr = MISSION9.trench;
  const b = getChandBarrelBasis(ch);
  const backupPart = ch.parts.find((p) => p.partType === 'backupCooling');
  const backupPos = backupPart ? backupPart.pos : [cx, cy + 40, cz + 300];

  const setLookCam = (camPos, lookAt) => {
    const cf = V.norm(V.sub(lookAt, camPos));
    const cr = V.norm(V.cross([0, 1, 0], cf)) || [1, 0, 0];
    const cu = V.cross(cf, cr);
    cs.cam = { pos: camPos, f: cf, r: cr, u: cu };
  };

  // [컷 1: 0.0 ~ 5.5s] 주 냉각장치 10기 연쇄 폭발·증기 기둥 상공 패닝 + 멈추지 않는 포신 충전광
  if (t < 5.5) {
    const f1 = t / 5.5;
    cs.chargeFrac = 0.35 + 0.45 * Math.abs(Math.sin(t * 2.4));
    if (dt > 0 && (((t * 7) | 0) !== (((t - dt) * 7) | 0))) {
      const sgn = ((t * 7) | 0) % 2 ? 1 : -1;
      const zBay = cz - 900 + (((t * 500) | 0) % 1800);
      W.fx.push({ type: 'boom', pos: [cx + sgn * 148 + rsym(24), cy + 68 + rsym(18), zBay], t: 0.3, big: true });
    }
    const ang = -0.65 + f1 * 1.15;
    const camPos = [cx + Math.sin(ang) * 980, cy + 560 - f1 * 90, cz - 1150 + f1 * 950];
    const lookAt = [cx, cy + 160 + f1 * 90, cz - 100];
    setLookCam(camPos, lookAt);
    cs.actors = [];
    return;
  }

  // [컷 2: 5.5 ~ 11.5s] 방사형 지지 철골 아래 하부 탄두 운반 통로 입구 줌인 + W2 급강하 선회 진입
  if (t < 11.5) {
    const lt = t - 5.5;
    const f2 = lt / 6.0;
    const w2X = cx - 220 * (1 - f2) * (1 - f2);
    const w2Y = 390 * (1 - f2) * (1 - f2) + 48 * (1 - (1 - f2) * (1 - f2));
    const w2Z = (tr.zStart - 1750) + f2 * 1680;
    const w2Pos = [w2X, w2Y, w2Z];
    cs.w2Pos = w2Pos;

    const diveDir = V.norm([220 * 2 * (1 - f2) / 6.0, -342 * 2 * (1 - f2) / 6.0, 1680 / 6.0]);
    const rollAng = (-38 * (1 - f2)) * D2R;
    const r = rotV(V.norm(V.cross([0, 1, 0], diveDir)) || [1, 0, 0], diveDir, rollAng);
    const u = V.cross(diveDir, r);
    if (dt > 0 && (((t * 24) | 0) !== (((t - dt) * 24) | 0))) {
      cs.w2Trail.push(w2Pos.slice());
      if (cs.w2Trail.length > 36) cs.w2Trail.shift();
    }
    cs.actors = [{ modelKey: 'f15', col: [90, 145, 210], pos: w2Pos, f: diveDir, r, u, ab: true, scale: [1, 1, 1], trail: cs.w2Trail }];

    if (lt < 2.8) {
      // 전반부: 거대한 지지대 사이로 어두운 하부 통로 입구와 붉은 컨베이어 레일 클로즈업
      const g = lt / 2.8;
      const camPos = [cx + 150 * (1 - g) + 28, cy + 160 - g * 102, tr.zStart - 720 + g * 360];
      setLookCam(camPos, [cx, cy + 44, tr.zStart + 500]);
    } else {
      // 후반부: 통로 입구로 급강하 돌입하는 W2 기체 측면 포착
      const g = (lt - 2.8) / 3.2;
      const camPos = [cx + 85 - g * 35, cy + 92 - g * 30, tr.zStart - 340 + g * 190];
      setLookCam(camPos, [w2Pos[0], w2Pos[1], w2Pos[2] + 90]);
    }
    return;
  }

  // [컷 3: 11.5 ~ 18.5s] W2 하부 통로 고속 관통 질주 — 천장 크로스빔과 내부 대공 포화 회피
  if (t < 18.5) {
    const lt = t - 11.5;
    const f3 = lt / 7.0;
    const w2Z = (tr.zStart - 70) + f3 * 1640; // cz - 1370 -> cz + 270 (예비 냉각장치 직전)
    const w2X = cx + Math.sin(lt * 2.1) * 18;
    const w2Y = cy + 44 + Math.sin(lt * 3.1) * 5;
    const w2Pos = [w2X, w2Y, w2Z];
    cs.w2Pos = w2Pos;

    if (dt > 0 && (((t * 14) | 0) !== (((t - dt) * 14) | 0))) {
      W.fx.push({ type: 'boom', pos: [cx + rsym(42), cy + 36 + rsym(22), w2Z + 110 + rnd() * 140], t: 1.25, big: false });
    }
    const bank = Math.cos(lt * 2.1) * 24;
    const flyDir = V.norm([Math.cos(lt * 2.1) * 0.08, 0, 1]);
    const r = rotV([1, 0, 0], flyDir, bank * D2R);
    const u = rotV([0, 1, 0], flyDir, bank * D2R);
    if (dt > 0 && (((t * 28) | 0) !== (((t - dt) * 28) | 0))) {
      cs.w2Trail.push(w2Pos.slice());
      if (cs.w2Trail.length > 32) cs.w2Trail.shift();
    }
    cs.actors = [{ modelKey: 'f15', col: [90, 145, 210], pos: w2Pos, f: flyDir, r, u, ab: true, scale: [1, 1, 1], trail: cs.w2Trail }];

    const camSide = lt < 3.6 ? 20 : -22;
    const camPos = [w2X + camSide, cy + 54, w2Z - 115];
    setLookCam(camPos, [cx, cy + 44, w2Z + 260]);
    return;
  }

  // [컷 4: 18.5 ~ 24.5s] 예비 냉각장치(BACK-UP C.UNIT) 발견 스캔 -> W2 피격·스핀·비상탈출·추락
  if (t < 24.5) {
    cs.backupRevealed = true;
    const lt = t - 18.5;
    const w2Z = (cz + 270) + lt * 265;
    const isHit = t >= 20.6;
    if (isHit && !cs.shotDown) {
      cs.shotDown = true;
      W.fx.push({ type: 'boom', pos: [cx, cy + 44, w2Z], t: 0, big: true });
      W.fx.push({ type: 'boom', pos: [cx + 16, cy + 50, w2Z + 25], t: 0.15, big: true });
      if (typeof triggerCamShake === 'function') triggerCamShake(W, 2.2);
      if (cs.w2Ref && cs.w2Ref.alive) {
        cs.w2Ref.alive = false;
        cs.w2Ref.hp = 0;
      }
    }
    const postHitT = Math.max(0, t - 20.6);
    const w2X = cx + (isHit ? Math.sin(postHitT * 3.8) * 28 + postHitT * 26 : Math.sin(lt * 2) * 8);
    const w2Y = isHit
      ? Math.max(cy + 18, (cy + 46) + postHitT * 24 - postHitT * postHitT * 14)
      : cy + 44;
    const w2Pos = [w2X, w2Y, w2Z];
    cs.w2Pos = w2Pos;

    if (isHit && dt > 0 && (((t * 16) | 0) !== (((t - dt) * 16) | 0))) {
      W.fx.push({ type: 'boom', pos: [w2X + rsym(12), w2Y + rsym(8), w2Z], t: 1.0, big: false });
    }
    if (t >= 22.8 && !cs.ejected) {
      cs.ejected = true;
      W.fx.push({ type: 'boom', pos: [w2X, w2Y + 34, w2Z], t: 0.35, big: false });
    }
    if (t >= 23.9 && !cs.crashed) {
      cs.crashed = true;
      W.fx.push({ type: 'boom', pos: [w2X, cy + 20, w2Z], t: 0, big: true });
      W.fx.push({ type: 'boom', pos: [w2X + 25, cy + 26, w2Z + 30], t: 0.1, big: true });
    }

    const flyDir = V.norm([isHit ? 0.14 : 0, isHit ? -0.18 : 0.02, 1]);
    const rollAng = (isHit ? postHitT * 210 : Math.sin(lt * 2) * 10) * D2R;
    const r = rotV([1, 0, 0], flyDir, rollAng);
    const u = rotV([0, 1, 0], flyDir, rollAng);
    if (!cs.crashed && dt > 0 && (((t * 28) | 0) !== (((t - dt) * 28) | 0))) {
      cs.w2Trail.push(w2Pos.slice());
      if (cs.w2Trail.length > 34) cs.w2Trail.shift();
    }
    cs.actors = cs.crashed
      ? []
      : [{ modelKey: 'f15', col: [90, 145, 210], pos: w2Pos, f: flyDir, r, u, ab: !isHit, scale: [1, 1, 1], trail: cs.w2Trail }];

    if (lt < 2.1) {
      // 예비 냉각장치 정면/측면 클로즈업 스캔 샷
      const camPos = [cx - 38, cy + 54, backupPos[2] - 190];
      setLookCam(camPos, backupPos);
    } else {
      // 피격된 W2가 북쪽 출구 너머 빙하로 스핀 추락하는 추적 샷
      const camPos = [w2X - 95, Math.max(cy + 60, w2Y + 42), w2Z - 170];
      setLookCam(camPos, w2Pos);
    }
    return;
  }

  // [컷 5: 24.5 ~ 30.0s] MISSION UPDATE 배너 + 하부 통로 남쪽 진입구 [ENTRY] 및 초대형 샹들리에 전경 조망
  {
    cs.backupRevealed = true;
    cs.actors = [];
    const lt = t - 24.5;
    const f5 = clamp(lt / 5.5, 0, 1);
    const camPos = [cx + 220 * (1 - f5), cy + 280 - f5 * 140, tr.zStart - 1050 + f5 * 320];
    setLookCam(camPos, [cx, cy + 56, tr.zStart + 520]);
  }

  if (t >= cs.dur) {
    finishM9W2TrenchCutscene(W);
  }
}

function skipActiveCutscene(W) {
  if (!W || !W.cutscene || !W.cutscene.skippable) return false;
  const mode = W.cutscene.mode;
  if (Array.isArray(W.radioQ)) W.radioQ.length = 0;
  if (Array.isArray(W.radioQueue)) W.radioQueue.length = 0;
  W.radioCur = null;
  if (mode === 'aas_intro') {
    finishAasIntroCutscene(W);
    return true;
  }
  if (mode === 'sub_surface_intro') {
    finishSubSurfaceCutscene(W);
    return true;
  }
  if (mode === 'sub_cannon_intro') {
    finishSubCannonCutscene(W);
    return true;
  }
  if (mode === 'xanxus_intro') {
    finishXanxusIntroCutscene(W);
    return true;
  }
  if (mode === 'adfx02_intro') {
    finishAdfx02IntroCutscene(W);
    return true;
  }
  if (mode === 'v4_launch') {
    finishV4LaunchCutscene(W);
    return true;
  }
  if (mode === 'm9_stauros_intro') {
    finishM9StaurosCutscene(W);
    return true;
  }
  if (mode === 'm9_w2_trench') {
    finishM9W2TrenchCutscene(W);
    return true;
  }
  if (mode === 'stonehenge_intro') {
    finishStonehengeIntroCutscene(W);
    return true;
  }
  return false;
}

if (typeof window !== 'undefined') window.skipActiveCutscene = skipActiveCutscene;

function getChandelierCollisionBoxes(ch) {
  if (!ch || !ch.alive) return [];
  const cx = ch.pos[0], cy = ch.pos[1], cz = ch.pos[2];
  let coverMask = 0;
  if (ch.parts) {
    let bit = 1;
    for (let i = 0; i < ch.parts.length; i++) {
      const p = ch.parts[i];
      if (p.partType === 'coolingCover') {
        if (p.alive && !p.destroyed) coverMask |= bit;
        bit <<= 1;
      }
    }
  }
  const cacheKey = cx + '|' + cy + '|' + cz + '|' + coverMask;
  if (ch._boxCacheKey === cacheKey && ch._boxCache) return ch._boxCache;

  const boxes = [
    // 0) 초대형 빙하 바지선 하부 데크 좌대 (Iceberg Glacier Foundation: y = 0 ~ 16m, 총 길이 4,300m)
    { label: '샹들리에 주 빙하 좌대 데크',   x0: cx - 780, x1: cx + 780, y0: cy,      y1: cy + 16, z0: cz - 1550, z1: cz + 1850 },
    { label: '샹들리에 전방 빙하 쐐기(중)',  x0: cx - 540, x1: cx + 540, y0: cy,      y1: cy + 16, z0: cz - 2050, z1: cz - 1550 },
    { label: '샹들리에 전방 빙하 선수(첨단)', x0: cx - 310, x1: cx + 310, y0: cy,      y1: cy + 16, z0: cz - 2450, z1: cz - 2050 },

    // 1) 좌·우 외곽 V-윙 중장갑 방파 성벽 (Outer V-Wing Concrete Seawalls — 참고 이미지의 양측 거대 콘크리트 방파 날개)
    { label: '샹들리에 좌현 외곽 성벽(전방)', x0: cx - 640, x1: cx - 495, y0: cy + 16, y1: cy + 74, z0: cz - 1550, z1: cz - 650 },
    { label: '샹들리에 우현 외곽 성벽(전방)', x0: cx + 495, x1: cx + 640, y0: cy + 16, y1: cy + 74, z0: cz - 1550, z1: cz - 650 },
    { label: '샹들리에 좌현 외곽 성벽(중앙)', x0: cx - 615, x1: cx - 465, y0: cy + 16, y1: cy + 80, z0: cz - 650,  z1: cz + 450 },
    { label: '샹들리에 우현 외곽 성벽(중앙)', x0: cx + 465, x1: cx + 615, y0: cy + 16, y1: cy + 80, z0: cz - 650,  z1: cz + 450 },
    { label: '샹들리에 좌현 외곽 성벽(후방)', x0: cx - 590, x1: cx - 440, y0: cy + 16, y1: cy + 88, z0: cz + 450,  z1: cz + 1720 },
    { label: '샹들리에 우현 외곽 성벽(후방)', x0: cx + 440, x1: cx + 590, y0: cy + 16, y1: cy + 88, z0: cz + 450,  z1: cz + 1720 },

    // 2) 중앙 하부 탄두 운반 통로(x: -60 ~ +60, y: 16 ~ 88m, z: cz-1300 ~ cz+1300) 좌·우 내벽 & 내측 냉각 둑
    { label: '샹들리에 하부 통로 좌측 내벽', x0: cx - 84,  x1: cx - 60,  y0: cy + 16, y1: cy + 88, z0: cz - 1300, z1: cz + 1300 },
    { label: '샹들리에 하부 통로 우측 내벽', x0: cx + 60,  x1: cx + 84,  y0: cy + 16, y1: cy + 88, z0: cz - 1300, z1: cz + 1300 },
    { label: '샹들리에 좌현 냉각 둑 기단',   x0: cx - 210, x1: cx - 84,  y0: cy + 16, y1: cy + 34, z0: cz - 1250, z1: cz + 1250 },
    { label: '샹들리에 우현 냉각 둑 기단',   x0: cx + 84,  x1: cx + 210, y0: cy + 16, y1: cy + 34, z0: cz - 1250, z1: cz + 1250 },

    // 3) 후방 거대 포미·장전 요새 블록 (하부 통로 x:-60~+60, y:16~88m는 북쪽 출구까지 100% 개방 유지!)
    { label: '샹들리에 후방 포미 요새 좌측동', x0: cx - 360, x1: cx - 84,  y0: cy + 34,  y1: cy + 176, z0: cz + 820,  z1: cz + 1680 },
    { label: '샹들리에 후방 포미 요새 우측동', x0: cx + 84,  x1: cx + 360, y0: cy + 34,  y1: cy + 176, z0: cz + 820,  z1: cz + 1680 },
    { label: '샹들리에 후방 상부 카운터웨이트', x0: cx - 220, x1: cx + 220, y0: cy + 238, y1: cy + 286, z0: cz + 920,  z1: cz + 1660 },
  ];

  // 4) 하부 탄두 운반 통로 천장을 가로지르는 10열 수평 강철 크로스빔 (y = 88 ~ 98m)
  for (const bz of CHAND_CROSSBEAM_Z) {
    boxes.push({ label: '샹들리에 하부 통로 천장 크로스빔', x0: cx - 84, x1: cx + 84, y0: cy + 88, y1: cy + 98, z0: cz + bz - 18, z1: cz + bz + 18 });
  }

  // 5) 냉각 둑 구획 격벽 블록 & 5쌍의 수직 열교환·배기 타워
  for (const tz of [-1140, -740, -300, 140, 620, 1080]) {
    boxes.push({ label: '샹들리에 좌현 냉각 구획 격벽', x0: cx - 210, x1: cx - 84, y0: cy + 34, y1: cy + 82, z0: cz + tz - 28, z1: cz + tz + 28 });
    boxes.push({ label: '샹들리에 우현 냉각 구획 격벽', x0: cx + 84,  x1: cx + 210, y0: cy + 34, y1: cy + 82, z0: cz + tz - 28, z1: cz + tz + 28 });
  }
  for (const tz of [-740, -300, 140, 620]) {
    boxes.push({ label: '샹들리에 좌현 수직 배기 타워', x0: cx - 206, x1: cx - 172, y0: cy + 82, y1: cy + 165, z0: cz + tz - 22, z1: cz + tz + 22 });
    boxes.push({ label: '샹들리에 우현 수직 배기 타워', x0: cx + 172, x1: cx + 206, y0: cy + 82, y1: cy + 165, z0: cz + tz - 22, z1: cz + tz + 22 });
  }

  // 6) 외곽 성벽 바깥쪽 계단식 버트레스 & 빙하 고정 아웃리거 7쌍
  for (const rz of CHAND_RIB_Z) {
    const outerX = rz < -650 ? 640 : rz < 450 ? 615 : 590;
    boxes.push({ label: '샹들리에 좌현 외벽 버트레스',     x0: cx - outerX - 75,  x1: cx - outerX,      y0: cy + 16, y1: cy + 62, z0: cz + rz - 52, z1: cz + rz + 52 });
    boxes.push({ label: '샹들리에 우현 외벽 버트레스',     x0: cx + outerX,       x1: cx + outerX + 75, y0: cy + 16, y1: cy + 62, z0: cz + rz - 52, z1: cz + rz + 52 });
    boxes.push({ label: '샹들리에 좌현 외곽 빙하 아웃리거', x0: cx - outerX - 210, x1: cx - outerX - 75, y0: cy,      y1: cy + 24, z0: cz + rz - 32, z1: cz + rz + 32 });
    boxes.push({ label: '샹들리에 우현 외곽 빙하 아웃리거', x0: cx + outerX + 75,  x1: cx + outerX + 210, y0: cy,     y1: cy + 24, z0: cz + rz - 32, z1: cz + rz + 32 });
  }

  // 7) 아직 파괴되지 않은 상부 방어벽(SHIELDING #5 ~ #10) 지형 판정
  if (ch.parts) {
    for (const p of ch.parts) {
      if (!p.alive || p.destroyed) continue;
      if (p.partType === 'coolingCover') {
        boxes.push({
          label: p.callsign || '냉각장치 상부 방어벽 [SHIELDING]',
          partRef: p,
          x0: p.pos[0] - 34, x1: p.pos[0] + 34,
          y0: p.pos[1] - 7,  y1: p.pos[1] + 7,
          z0: p.pos[2] - 48, z1: p.pos[2] + 48,
        });
      }
    }
  }
  ch._boxCacheKey = cacheKey;
  ch._boxCache = boxes;
  return boxes;
}

function distPointToSegSq(p, a, b) {
  const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
  const len2 = abx * abx + aby * aby + abz * abz || 1;
  const t = clamp(((p[0] - a[0]) * abx + (p[1] - a[1]) * aby + (p[2] - a[2]) * abz) / len2, 0, 1);
  const dx = p[0] - (a[0] + abx * t);
  const dy = p[1] - (a[1] + aby * t);
  const dz = p[2] - (a[2] + abz * t);
  return dx * dx + dy * dy + dz * dz;
}

function hitChandelierStructure(W, pos, pad) {
  const ch = W && W.chandelier;
  if (!ch || !ch.alive || !pos) return null;
  const r = pad || 0;
  const cx = ch.pos[0], cy = ch.pos[1], cz = ch.pos[2];

  // 빠른 광역 바운딩 체크
  if (Math.abs(pos[0] - cx) > 980 || pos[1] > cy + 1280 || pos[2] < cz - 2700 || pos[2] > cz + 2100) return null;

  // 1) AABB 구조물 블록 검사
  const boxes = getChandelierCollisionBoxes(ch);
  for (const b of boxes) {
    if (pos[0] + r >= b.x0 && pos[0] - r <= b.x1 &&
        pos[1] + r >= b.y0 && pos[1] - r <= b.y1 &&
        pos[2] + r >= b.z0 && pos[2] - r <= b.z1) {
      return b;
    }
  }

  // 2) 13° 상향 경사 주포신 배럴(길이 3,800m) 로컬 좌표계 정밀 판정 — 외벽·내부 터널·후미 마감벽·개폐 방열 게이트 1:1 일치!
  const loc = worldToChandBarrelLocal(ch, pos);
  const B = loc.basis;
  const outW = B.halfW + B.wallT;
  const outH = B.halfH + B.wallT;
  if (loc.s >= -40 - r && loc.s <= B.len + 20 + r &&
      Math.abs(loc.x) <= outW + r && Math.abs(loc.y) <= outH + r) {
    // 2a) 포신 후미 약실 마감벽 (s <= 80)
    if (loc.s <= 80 + r) {
      return { label: '샹들리에 주포신 후미 약실 마감벽' };
    }
    // 2b) 포신 전면 방열 셔터 게이트 (s = len - 24 .. len + 10)
    const openShift = (ch.barrelOpenFrac || 0) * B.halfW;
    if (loc.s >= B.len - 24 - r && loc.s <= B.len + 10 + r && openShift < B.halfW - 2) {
      const clearHalf = openShift;
      if (Math.abs(loc.x) >= clearHalf - r && Math.abs(loc.x) <= B.halfW + r && Math.abs(loc.y) <= B.halfH + r) {
        return { label: '샹들리에 주포신 전면 방열 게이트' };
      }
    }
    // 2c) 포신 좌·우 격벽 / 상·하 장갑판 (내부 비행 터널 |x| < halfW-r, |y| < halfH-r 제외!)
    if (Math.abs(loc.x) >= B.halfW - r || Math.abs(loc.y) >= B.halfH - r) {
      return { label: '샹들리에 경사 주포신 장갑 격벽' };
    }
  }

  // 3) 12쌍(24개) 방사형 사선 지지 철골(Chandelier Ribcage Struts) 정밀 3D 선분 충돌 판정
  const strutRad = 10 + r;
  const strutRadSq = strutRad * strutRad;
  const pairs = getChandStrutPairs(ch);
  for (let i = 0; i < pairs.length; i++) {
    const pr = pairs[i];
    if (Math.abs(pos[2] - pr.topL[2]) > 140) continue;
    if (pos[0] <= cx) {
      if (distPointToSegSq(pos, pr.topL, pr.botL) <= strutRadSq) {
        return { label: '샹들리에 방사형 사선 지지 철골(좌)' };
      }
    } else {
      if (distPointToSegSq(pos, pr.topR, pr.botR) <= strutRadSq) {
        return { label: '샹들리에 방사형 사선 지지 철골(우)' };
      }
    }
  }

  return null;
}

function stepChandelierCollisions(W, dt) {
  const ch = W && W.chandelier;
  if (!ch || !ch.alive || W.cutscene) return;
  const P = W.player;

  // 1) 플레이어 기체와 샹들리에 각 구조물(통로 벽·바닥·천장, 포신 격벽·게이트, 상부 커버) 충돌 판정
  if (P && P.alive) {
    const hitBox = hitChandelierStructure(W, P.pos, 2.2);
    if (hitBox) {
      call(W, 'CRASH — CHANDELIER STRUCTURE COLLISION!', '#ff3a3a');
      killAc(W, P, `CRASH: ${hitBox.label} 충돌`);
      return;
    }
    // 각 파괴 가능 부위(냉각장치, 예비냉각장치, 코어, 대공포) 본체와의 직접 몸통 충돌 판정
    for (const p of (ch.parts || [])) {
      if (!p.alive || p.destroyed) continue;
      if (V.dist(P.pos, p.pos) <= 10.5) {
        call(W, `CRASH — COLLIDED WITH ${p.name}!`, '#ff3a3a');
        killAc(W, P, `CRASH: ${p.callsign || p.name} 구조물 충돌`);
        return;
      }
    }
  }

  // 2) 적기 및 아군 윙맨/무인기의 샹들리에 구조물 충돌 및 통로 외곽 고도 회피
  for (const u of [...(W.escorts || []), ...(W.wingmen || [])]) {
    if (!u || !u.alive) continue;
    const hb = hitChandelierStructure(W, u.pos, 1.8);
    if (hb) {
      if (u.side === 1 && P && P.alive && V.dist(u.pos, P.pos) <= 5500 && typeof awardManeuverKillMastery === 'function') {
        awardManeuverKillMastery(W, u);
      }
      killAc(W, u, `${hb.label} 충돌`);
    }
  }

  // 3) 자유낙하 폭탄(W.bombs): 샹들리에 상부 슬래브/기단/커버에 닿으면 그 표면에서 즉시 착탄 폭발!
  for (const b of (W.bombs || [])) {
    if (!b.alive) continue;
    const hb = hitChandelierStructure(W, b.pos, 1.5);
    if (hb) {
      b.alive = false;
      if (b.isSub) {
        const B = BOMB[b.type] || BOMB.cbu87;
        W.fx.push({ type: 'boom', pos: b.pos.slice(), t: 0.25, big: false });
        if (hb.partRef && hb.partRef.alive) hurt(W, hb.partRef, B.subDmg || 240, B.name + ' 자탄');
      } else {
        bombExplode(W, b, b.pos.slice());
      }
    }
  }

  // 4) 활공폭탄 SDB / JDAM (W.sdbs): 구조물에 닿으면 그 위치에서 폭발
  for (const a of (W.sdbs || [])) {
    if (!a.alive) continue;
    const hb = hitChandelierStructure(W, a.pos, 1.2);
    if (hb) {
      if (hb.partRef && a.targetEntity === hb.partRef) continue;
      sdbExplode(W, a, a.pos.slice());
    }
  }

  // 5) 공대지 미사일 (AGM-65, Kh-59ME, Kh-69, Kh-29TE, Kh-47M2, 대함미사일, Kh-31P/AARGM-ER, ADMM/BML-U) 구조물 충돌
  for (const a of (W.agms || [])) {
    if (!a.alive) continue;
    const hb = hitChandelierStructure(W, a.pos, 1.0);
    if (hb && (!hb.partRef || a.targetEntity !== hb.partRef)) {
      a.alive = false;
      agmExplode(W, a, a.pos.slice());
    }
  }
  for (const a of (W.kh59s || [])) {
    if (!a.alive) continue;
    if (hitChandelierStructure(W, a.pos, 1.2)) kh59Explode(W, a, a.pos.slice());
  }
  for (const a of (W.kh69s || [])) {
    if (!a.alive) continue;
    if (hitChandelierStructure(W, a.pos, 1.2)) kh69Explode(W, a, a.pos.slice());
  }
  for (const a of (W.kh29s || [])) {
    if (!a.alive) continue;
    if (hitChandelierStructure(W, a.pos, 1.2)) kh29Explode(W, a, a.pos.slice());
  }
  for (const a of (W.kh47s || [])) {
    if (!a.alive) continue;
    if (hitChandelierStructure(W, a.pos, 1.5)) kh47Explode(W, a, a.pos.slice());
  }
  for (const a of [...(W.ashms || []), ...(W.kh31ps || [])]) {
    if (!a.alive) continue;
    const hb = hitChandelierStructure(W, a.pos, 1.2);
    if (hb) {
      a.alive = false;
      W.fx.push({ type: 'boom', pos: a.pos.slice(), t: 0, big: true });
      if (hb.partRef && hb.partRef.alive) hurt(W, hb.partRef, a.dmg || 800, a.name || '미사일');
    }
  }
  for (const m of (W.admms || [])) {
    if (!m.alive) continue;
    const hb = hitChandelierStructure(W, m.pos, 0.8);
    if (hb) {
      if (hb.partRef && m.tgt === hb.partRef) continue;
      m.alive = false;
      W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0, big: false });
      if (hb.partRef && hb.partRef.alive) {
        const SPEC = m.spec || ADMM_SPEC;
        hurt(W, hb.partRef, SPEC.dmg, SPEC.name, { by: 'player', type: 'aim120' }, m.pos, m.vel);
      }
    }
  }

  // 6) 공대공 미사일(W.missiles) 및 기총탄(W.bullets): 통로 벽이나 포신 격벽, 닫힌 셔터 게이트, 상부 커버에 막히면 폭발/소멸!
  for (const m of (W.missiles || [])) {
    if (!m.alive) continue;
    const hb = hitChandelierStructure(W, m.pos, 0.8);
    if (hb) {
      if (hb.partRef && m.tgt === hb.partRef) continue;
      m.alive = false;
      W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0, big: false });
      if (hb.partRef && hb.partRef.alive && m.owner && m.owner.side === 0) {
        const dmg = missileDmgVsAir(m, hb.partRef);
        if (m.owner.kind === 'player') recordPlayerDmg(hb.partRef, m.type, dmg);
        hurt(W, hb.partRef, dmg, wpnDisplayName(m.owner, m.type), m.owner.kind === 'player' ? { by: 'player', type: m.type } : null, m.pos, m.vel);
      }
    }
  }
  for (const b of (W.bullets || [])) {
    if (!b.alive) continue;
    const hb = hitChandelierStructure(W, b.pos, 0.4);
    if (hb) {
      b.alive = false;
      if (b.side === 0 && hb.partRef && hb.partRef.alive) {
        recordPlayerDmg(hb.partRef, 'gun', b.dmg);
        hurt(W, hb.partRef, b.dmg, '기총', { by: 'player', type: 'gun' }, b.pos, b.vel);
        W.gunHitT = W.t;
      }
    }
  }
}

function stepChandelier(W, dt) {
  stepChandelierCollisions(W, dt);
  const ch = W.chandelier, P = W.player, C = MISSION9;
  if (!ch || !ch.alive || W.cutscene) return;
  ch.t += dt;

  // [임무 시작 30초 컷신] 첫 스타우로스 순항미사일 경사 주포신 발사 시네마틱 (1회만 재생)
  const introDelay = C.introCutsceneDelay || 30.0;
  if (ch.phase === 1 && !ch.introCutscenePlayed && !W.over && ch.t >= introDelay) {
    startM9StaurosCutscene(W);
    return;
  }

  // 스타우로스(Stauros) 다탄두 순항미사일 주기적 경사 레일건 포구 발사 연출 (첫 30초 컷신 이후부터 주기 발사)
  if (ch.phase < 3 && !W.over && ch.introCutscenePlayed) {
    if (ch.staurosTimer == null) ch.staurosTimer = C.staurosInterval || 56.0;
    const prevSt = ch.staurosTimer;
    ch.staurosTimer -= dt;
    if (prevSt > 12.0 && ch.staurosTimer <= 12.0) {
      call(W, 'STAUROS LOADING — CONVEYOR TRENCH ACTIVE!', '#ffaa44');
      msg(W, '샹들리에 발사실: "스타우로스 발사 준비 중. 하부 탄두 운반 통로를 통해 경사 포신으로 탄두 이송 개시!"', 4.0);
    } else if (prevSt > 5.0 && ch.staurosTimer <= 5.0) {
      call(W, 'STAUROS LAUNCH IN 5 SECONDS!', '#ff4a4a');
    } else if (ch.staurosTimer <= 0) {
      ch.staurosTimer = C.staurosInterval || 56.0;
      ch.muzzleFlashT = 2.6;
      const b = getChandBarrelBasis(ch);
      const mPos = chandBarrelToWorld(ch, 0, 0, b.len + 20);
      const mEnd = chandBarrelToWorld(ch, 0, 0, b.len + 28000);
      for (let k = 0; k < 5; k++) {
        const bp = chandBarrelToWorld(ch, rsym(28), rsym(22), b.len + 30 + k * 65);
        W.fx.push({ type: 'boom', pos: bp, t: 0, big: true });
      }
      emitRailgunFx(W, { p0: mPos, p1: mEnd, scale: 4.0, palette: 'chandelier_icegold', dur: 2.6, owner: ch });
      triggerRailgunShake(W, mPos, 3.8, false);
      call(W, 'STAUROS CRUISE MISSILE LAUNCHED!', '#ff3a3a');
      msg(W, '경고: 샹들리에 경사 주포신에서 스타우로스 다탄두 순항미사일이 발사되었습니다! 냉각 장치를 신속히 파괴해 발사를 저지하십시오!', 4.5);
    }
  }
  if (ch.muzzleFlashT > 0) ch.muzzleFlashT = Math.max(0, ch.muzzleFlashT - dt);

  // 0) 남쪽 특수 공중 재보급 & 기체 전 부위(콕핏 포함!) 100% 완전 수리 라인
  W.airResupplyCd = Math.max(0, (W.airResupplyCd || 0) - dt);
  if (P && P.alive && !W.over && W.airResupplyCd <= 0 && P.pos[2] <= C.resupplyLineZ && Math.abs(P.pos[0]) <= C.resupplyHalfX) {
    const sys = P.subsys;
    const hasAnyDmg = (P.hp < P.ac.hp) || (sys && ['cockpit', 'computer', 'radome', 'fuselage', 'wingL', 'wingR', 'engL', 'engR'].some((k) => sys[k] && sys[k].dmg > 0));
    if (resupplyNeeds(W, P) || hasAnyDmg) {
      const _limAmmoM = typeof isRealismModOn === 'function' && isRealismModOn('limitedAmmo');
      if (!_limAmmoM) {
        const L = P.customLoadout || loadoutsOf(P.ac, W.mission)[P.loadoutIdx];
        P.st = loadoutStores(P.ac, L);
        restorePylonStores(P, L);
        P.bombArms = (L.bombArms || []).slice().sort((a, b) => b - a);
      }
      P.fuel = P.ac.fuelLb;
      if (P.hasDropTank) { P.extFuel = P.extFuelMax || 4000; P._extTankEmptyMsg = false; }
      P.regenT = -1; P.admmRegenT = -1; P.gunHeat = 0; P.gunOverheated = false; P.gunLockT = 0; P._fuelMsg = 0;
      repairAllSubsystemsFull(P);
      for (const w of (W.wingmen || [])) {
        if (w.alive) { w.st = Object.assign({}, w.baseSt || WINGMAN.stores); w.hp = w.hpMax || w.hp; w.wmDmg = 0; }
      }
      W.airResupplyCd = C.resupplyCooldown;
      call(W, 'AIR RESUPPLY & FULL AIRFRAME OVERHAUL COMPLETE!', '#7dff8a');
      msg(W, '특수 공중 보급선 통과 — 모든 무장·연료 재보급 및 조종석 포함 기체 전 부위 100% 완전 수리가 완료되었습니다!', 5);
    }
  }

  for (const p of ch.parts) {
    if (p.hp <= 0 && !p.destroyed) {
      p.destroyed = true;
      p.alive = false;
    }
    p.pos = chandToWorld(ch, p.relPos);
    if (p.partType === 'coolingUnit' && p.covered && p.coverKey) {
      const cov = ch.parts.find((c) => c.partKey === p.coverKey);
      if (cov && (!cov.alive || cov.destroyed)) {
        p.covered = false;
        p.hitDirRule = null;
      }
    }
  }

  const coolUnits = ch.parts.filter((p) => p.partType === 'coolingUnit');
  const coolLeft = coolUnits.filter((p) => !p.destroyed && p.alive).length;
  const backupPart = ch.parts.find((p) => p.partType === 'backupCooling');
  const corePart = ch.parts.find((p) => p.partType === 'barrelCore');

  // [웨어울프 편대 교전 무전] 첫 스타우로스 컷신 종료 직후(또는 샹들리에 15km 접근 시) 웨어울프 1 올레그 & 2 슈가 대사 트리거
  if (!ch.werewolfDialogDone && ch.introCutscenePlayed && !W.over && (W.escorts || []).some((e) => e.alive && e.werewolfId)) {
    const dToCh = P ? V.dist(P.pos, ch.pos) : 99999;
    if (ch.t >= (C.introCutsceneDelay || 30.0) + 1.5 || dToCh <= 15500) {
      ch.werewolfDialogDone = true;
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'werewolfSpawn', false);
    }
  }

  // [Phase 1 -> W2 하부 통로 컷신 -> Phase 2] 주 냉각 장치 10기 모두 파괴 시!
  if (ch.phase === 1 && coolLeft === 0 && !ch.w2CutscenePlayed) {
    startM9W2TrenchCutscene(W);
    return;
  }

  // [Phase 2 -> Phase 3] 하부 통로 내부의 예비 냉각 장치 파괴 시: 거대 주포신 배럴 개방 & 내부 중심 코어 활성화!
  if (ch.phase === 2 && backupPart && (backupPart.destroyed || !backupPart.alive)) {
    ch.phase = 3;
    ch.barrelOpen = true;
    W.phase = 'CHAND_BARREL';
    for (const p of ch.parts) {
      if (p.phase3Only) {
        p.alive = true;
        p.destroyed = false;
      }
    }
    call(W, 'MAIN BARREL OPENED — FLY INSIDE SLOPED BARREL & DESTROY CORE!', '#ff2a55');
    msg(W, '예비 냉각 장치 완파! 뒤쪽 통로 출구로 직진해 탈출한 뒤, 남쪽 상공(고도 ~1,020m)에 활짝 열린 경사 「주포신 배럴 포구 [ENTRY]」로 13° 하강 진입해 내부 코어를 파괴하십시오!', 8.5);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'backupDestroyed', true);
    if (typeof saveCheckpoint === 'function') saveCheckpoint(W, '예비 냉각 장치 파괴 · 주포신 개방 (Phase 3 진입)', { resupplyOnLoad: true, persistent: true });
  }

  // [Phase 3 포신 내부 돌입 감지] 멘도가 개방된 주포신 내부에 진입하면 AM4_G058..G066 무전 재생!
  if (ch.phase === 3 && !ch.barrelEnteredDone && P && P.alive && !W.over) {
    const loc = worldToChandBarrelLocal(ch, P.pos);
    const b = loc.basis;
    if (Math.abs(loc.x) < b.halfW + 35 && Math.abs(loc.y) < b.halfH + 35 && loc.s >= 0 && loc.s <= b.len + 450) {
      ch.barrelEnteredDone = true;
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'barrelEntered', true);
    }
  }

  if (ch.barrelOpen) {
    ch.barrelOpenFrac = Math.min(1, (ch.barrelOpenFrac || 0) + dt * 0.45);
  }

  // [Phase 3 클리어 판정] 포신 내부 코어 파괴 시 샹들리에 대폭발 클리어 & PW-Mk.I 해금!
  if (ch.phase === 3 && corePart && (corePart.destroyed || !corePart.alive)) {
    ch.alive = false;
    for (const p of ch.parts) p.alive = false;
    for (let k = -4; k <= 4; k++) {
      W.fx.push({ type: 'boom', pos: [ch.pos[0] + rsym(80), ch.pos[1] + 95, ch.pos[2] + k * 140], t: 0, big: true });
    }
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'coreDestroyed', true);
    W.phase = 'CLEAR';
    W.over = 'CLEAR';
    if (typeof unlockAce === 'function' && unlockAce('pwmk1')) {
      W.unlocked = 'pwmk1';
      call(W, 'CHANDELIER CORE DESTROYED — PW-Mk.I UNLOCKED!', '#ffd24a');
      msg(W, '샹들리에 주포신 내부 코어 완파! 최종 실험기 PW-Mk.I이 플레이어블 기체로 해금되었습니다! — SP4 CLEAR!', 10);
    } else {
      call(W, 'CHANDELIER CORE DESTROYED — SPECIAL MISSION 4 ACCOMPLISHED!', '#7dff8a');
      msg(W, '샹들리에 주포신 내부 코어 완파! 초대형 레일건 요새가 연쇄 폭발하며 완전히 붕괴되었습니다! — SP4 CLEAR!', 9);
    }
    return;
  }

  if (!P || !P.alive) return;

  if (isTestCeasefire(W)) return;
  // 저연사 대공포(SAM 없음!) 사격 처리
  const AA = C.lowRateAag;
  for (const wpn of ch.parts) {
    if (!wpn.alive || wpn.partType !== 'chandAag') continue;
    const d = V.dist(wpn.pos, P.pos);
    if (d > AA.range || d < 120) { wpn.burstT = 0; wpn.gunAcc = 0; continue; }
    if (wpn.coolT > 0) { wpn.coolT -= dt; continue; }
    wpn.burstT = (wpn.burstT || 0) + dt;
    wpn.gunAcc = (wpn.gunAcc || 0) + AA.rate * dt;
    while (wpn.gunAcc >= 1) {
      wpn.gunAcc -= 1;
      const tof = d / AA.muzzle;
      const lead = V.madd(P.pos, P.vel, tof);
      lead[1] += 0.5 * G0 * tof * tof;
      const fireDir = V.norm(V.add(V.norm(V.sub(lead, wpn.pos)), [rsym(AA.sigma), rsym(AA.sigma), rsym(AA.sigma)]));
      W.bullets.push({
        pos: [wpn.pos[0], wpn.pos[1] + 3, wpn.pos[2]],
        vel: V.mul(fireDir, AA.muzzle),
        t: 0, life: AA.life, side: 1, dmg: AA.dmg, alive: true, src: '샹들리에 저연사 대공포',
      });
    }
    if (wpn.burstT >= AA.burstOn) {
      wpn.burstT = 0; wpn.coolT = AA.burstOff; wpn.gunAcc = 0;
    }
  }
}

function stepMission9(W, dt) {
  if (W.chandelier && !W.chandelier.alive && !W.over) {
    W.phase = 'CLEAR';
    W.over = 'CLEAR';
    if (typeof unlockAce === 'function' && unlockAce('pwmk1')) {
      W.unlocked = 'pwmk1';
    }
  }
}

function buildTrainingWorld(courseKey, preferredAcKey) {
  let course = null;
  if (typeof courseKey === 'string' && courseKey.startsWith('SIG_') && typeof buildSignatureTrainingCourse === 'function') {
    const sigAcKey = (courseKey.length > 4 && AIRCRAFT[courseKey.slice(4)]) ? courseKey.slice(4) : preferredAcKey;
    course = buildSignatureTrainingCourse(sigAcKey);
  }
  if (!course) {
    course = (typeof TRAINING_COURSES !== 'undefined' && TRAINING_COURSES.find((c) => c.key === courseKey)) || TRAINING_COURSES[0];
  }
  let acKey;
  if (course.isSignatureCourse && course.acKey && AIRCRAFT[course.acKey]) {
    acKey = course.acKey;
  } else if (course.isStealthCourse) {
    acKey = (UNLOCKS.f22 ? 'f22' : UNLOCKS.su57 ? 'su57' : UNLOCKS.f35c ? 'f35c' : 'f22');
  } else if (course.isBfmCourse && preferredAcKey && AIRCRAFT[preferredAcKey] && preferredAcKey !== 'ac130' && preferredAcKey !== 'a10' && preferredAcKey !== 'tu160') {
    acKey = preferredAcKey;
  } else {
    acKey = course.defaultAc || 'f18';
  }
  const loMission = course.key === 'T2_AG_SEAD' ? 2 : course.key === 'T3_ASHM_FLEET' ? 4 : course.key === 'T5_CANYON_BOMB' ? 6 : 1;

  const W = newWorld({ air: true, god: true, aircraft: acKey, loadout: 0, mission: loMission, difficulty: 'normal' });
  W.isTraining = true;
  W.trainingCourse = course;
  W.trainingKey = course.key;
  W.trainingCourseKey = course.key;
  W.trainingStep = 0;
  W.god = true;
  W.bombers = []; W.escorts = []; W.ground = []; W.allies = []; W.wingmen = []; W.sams = []; W.missiles = [];
  W.radioQueue = []; W.radioCur = null; W.radioDone = { start: true, airborne: true };

  const P = W.player;
  P.pos = [0, 2200, 0]; P.vel = [0, 0, 230];
  P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
  P.onGround = false; P.gear = false; P.thr = 0.80;

  if (course.isBfmCourse) {
    MISSION3_ACTIVE = true; MISSION4_ACTIVE = false; MISSION45_ACTIVE = false;
    P.st.aim9 = 0; P.st.aim120 = 0; P.st.aim7 = 0; P.st.gun = 0;
    P.wsel = 4;
    setupBfmDrillStep(W, 0);
  } else if (course.key === 'T2_AG_SEAD') {
    MISSION3_ACTIVE = false; MISSION4_ACTIVE = false; MISSION45_ACTIVE = false;
    P.bombType = 'mk84'; P.st.bomb = 6; P.bombArms = [0.6, 0.6, 0.4, 0.4, 0.2, 0.2];
    P.hasAgm = true; P.st.agm = 6;
    P.hasKh31p = true; P.st.kh31p = 6;
    P.slotMode = {};
    setActiveSlotWeapon(P, 6, 'AGM');
    P.wsel = 5;
    W.trainingTgtBomb = mkGround('aag', 0, 5800, { name: '폭격 표적 #1 (CCIP 폭탄용)', burstT: 0, pauseT: 999, gunAcc: 0 });
    W.trainingTgtAgm = mkGround('aag', 900, 10500, { name: '정밀 표적 #2 (AGM-65용)', burstT: 0, pauseT: 999, gunAcc: 0 });
    W.trainingSam = null;
    W.ground.push(W.trainingTgtBomb, W.trainingTgtAgm);
  } else if (course.key === 'T3_ASHM_FLEET') {
    MISSION3_ACTIVE = true; MISSION4_ACTIVE = false; MISSION45_ACTIVE = false;
    P.hasAshm = true; P.st.ashm = 8; P.wsel = 9;
    const spec = SHIPS.ddg;
    W.ground.push({
      id: ++_id, kind: 'ship', shipType: 'ddg', name: '표적 구축함 (CIWS 방공 가동)',
      side: 1, alive: true, hp: spec.hp, hpMax: spec.hp, radius: spec.radius,
      pos: [0, 0, 13500], vel: [0, 0, 0],
      state: 'IDLE', lockT: 0, reloadT: 999, stock: 0,
      samBurstLeft: 0, samBurstT: 0, samBurstTgt: null,
      essmState: 'IDLE', essmLockT: 0, essmReloadT: 999, essmStock: 0,
      essmBurstLeft: 0, essmBurstT: 0, essmBurstTgt: null, essmTgt: null,
      ciwsMounts: 2, ciwsAmmo: 99999, burstT: 0, coolT: 0, gunAcc: 0, rtick: 0, blockT: 0, zeroT: 0, lost: 0
    });
  } else if (course.key === 'T4_MULTI_BVR') {
    MISSION3_ACTIVE = true; MISSION4_ACTIVE = false; MISSION45_ACTIVE = false;
    P.st.aim120 = 12; P.wsel = 2;
    for (let i = 0; i < 4; i++) {
      const e = mkBomber([(i - 1.5) * 3200, 2400 + (i % 2) * 300, 22000], [0, 0, -1]);
      e.name = `연습 표적기 #${i + 1}`; e.hp = e.hpMax = 80;
      W.bombers.push(e);
    }
  } else if (course.key === 'T5_CANYON_BOMB') {
    MISSION3_ACTIVE = false; MISSION4_ACTIVE = true; MISSION45_ACTIVE = false;
    const startZ = MISSION4.totalDist - 8500;
    P.pos = [canyonCenterX(startZ), 420, startZ];
    P.bombType = 'mk84'; P.st.bomb = 6; P.bombArms = [0.6, 0.6, 0.4, 0.4, 0.2, 0.2];
    P.hasAgm = true; P.st.agm = 4; P.wsel = 5;
    const siloX = canyonCenterX(MISSION4.totalDist), siloZ = MISSION4.totalDist;
    const silo = mkGround('silo', siloX, siloZ, { name: '목표 미사일 사일로' });
    W.ground.push(silo); W.silo = silo;
    for (let i = 0; i < 5; i++) {
      const ax = siloX + (i - 2) * 28, az = siloZ - 260;
      const a = mkAc('tank', [ax, terrainH(ax, az) + 1.5, az], [0, 0, 1], { side: 0, hp: 1, hpMax: 1, radius: 4, friendly: true });
      a.vel = [0, 0, 0]; W.allies.push(a);
    }
  } else if (course.key === 'TS_STEALTH') {
    MISSION3_ACTIVE = true; MISSION4_ACTIVE = false; MISSION45_ACTIVE = false;
    P.stealthLock = P.ac.stealthLock || 5000;
    // 전역 AIRCRAFT 템플릿을 변조하지 않고 훈련 세션 인스턴스 복사본에만 IRST 활성화
    P.ac = Object.assign({}, P.ac, { hasIrst: true });
    P.hasSdb = true; P.st.sdb = 8; P.st.aim120 = 6; P.st.aim9 = 4;
    P.wsel = 5;
    const sam = mkGround('sam', 0, 18000, { name: '방공 레이더 SAM (스텔스 테스트)', state: 'IDLE', lockT: 0, stock: 20, reloadT: 0, rtick: 0, blockT: 0, zeroT: 0, lost: 0 });
    W.ground.push(sam);
  }
  call(W, `TRAINING: ${course.title}`, '#7dff8a');
  msg(W, course.isBfmCourse
    ? `${course.title} 개시 — 실제 비행 기동 조건을 충족해야 다음 단계로 진행됩니다 (F7: 현재 단계 재시작 · Backspace: 격납고)`
    : `${course.title} 개시 — 무적 및 탄약 자동 보충이 적용됩니다 (Backspace: 격납고 복귀)`, 6);
  return W;
}

function bfmAngDiffDeg(a, b) {
  let d = ((a - b + 540) % 360) - 180;
  return d;
}

function bfmHdgDeg(vec) {
  const h = Math.atan2(vec[0], vec[2]) * R2D;
  return (h + 360) % 360;
}

function setupBfmDrillStep(W, stepIdx) {
  const course = W.trainingCourse;
  if (!course || !course.steps || !course.steps[stepIdx]) return;
  if (course.isSignatureCourse) {
    setupSignatureDrillStep(W, stepIdx);
    return;
  }
  const step = course.steps[stepIdx];
  const id = step.id;
  const P = W.player;

  // 기본 플레이어 자세/고도/속도 프리셋
  let pPos = [0, 3500, 0], pSpd = 250, pThr = 0.85, pAb = false;
  let dPos = [0, 3500, 1400], dFwd = [0, 0, 1], dSpd = 210, dMode = 'LEVEL';

  if (id === 'BFM_UNLOADING') {
    pPos = [0, 3200, 0]; pSpd = 165; pThr = 0.72; pAb = false;
    dPos = [0, 3250, -1100]; dFwd = [0, 0, 1]; dSpd = 195; dMode = 'GENTLE_FOLLOW';
  } else if (id === 'BFM_IMMELMANN') {
    pPos = [0, 3500, 0]; pSpd = 295; pThr = 1.0; pAb = true;
    dPos = [0, 3900, 2600]; dFwd = [0, 0, -1]; dSpd = 190; dMode = 'LEVEL';
  } else if (id === 'BFM_SPLIT_S') {
    pPos = [0, 5800, 0]; pSpd = 235; pThr = 0.85; pAb = false;
    dPos = [0, 4700, -1600]; dFwd = [0, 0, -1]; dSpd = 210; dMode = 'LEVEL';
  } else if (id === 'BFM_PITCHBACK') {
    pPos = [0, 3200, 0]; pSpd = 285; pThr = 1.0; pAb = true;
    dPos = [900, 3400, 2000]; dFwd = [0, 0, -1]; dSpd = 195; dMode = 'LEVEL';
  } else if (id === 'BFM_HIGH_YOYO') {
    pPos = [0, 3600, 0]; pSpd = 295; pThr = 0.92; pAb = true;
    dPos = [220, 3600, 1350]; dFwd = [0, 0, 1]; dSpd = 195; dMode = 'ORBIT_RIGHT';
  } else if (id === 'BFM_LOW_YOYO') {
    pPos = [0, 4200, 0]; pSpd = 205; pThr = 0.88; pAb = false;
    dPos = [650, 4150, 2200]; dFwd = [0.25, 0, 0.968]; dSpd = 215; dMode = 'ORBIT_RIGHT';
  } else if (id === 'BFM_LAG_ROLL') {
    pPos = [0, 3800, 0]; pSpd = 295; pThr = 0.90; pAb = false;
    dPos = [160, 3800, 1100]; dFwd = [0, 0, 1]; dSpd = 195; dMode = 'ORBIT_RIGHT';
  } else if (id === 'BFM_SLICEBACK') {
    pPos = [0, 5500, 0]; pSpd = 245; pThr = 0.88; pAb = false;
    dPos = [480, 4600, 1200]; dFwd = [0, 0, -1]; dSpd = 205; dMode = 'LEVEL_SOUTH';
  } else if (id === 'BFM_BREAK_TURN') {
    pPos = [0, 3600, 0]; pSpd = 248; pThr = 0.95; pAb = true;
    dPos = [160, 3620, -950]; dFwd = [0, 0, 1]; dSpd = 260; dMode = 'PRESS_SIX';
  } else if (id === 'BFM_BARREL_ROLL_DEF') {
    pPos = [0, 4200, 0]; pSpd = 268; pThr = 0.65; pAb = false;
    dPos = [0, 4220, -1050]; dFwd = [0, 0, 1]; dSpd = 285; dMode = 'PRESS_SIX';
  } else if (id === 'BFM_SCISSORS') {
    pPos = [0, 3800, 0]; pSpd = 240; pThr = 0.60; pAb = false;
    dPos = [220, 3820, -900]; dFwd = [0, 0, 1]; dSpd = 235; dMode = 'PRESS_SIX';
  } else if (id === 'BFM_DEFENSIVE_SPIRAL') {
    pPos = [0, 6000, 0]; pSpd = 265; pThr = 0.55; pAb = false;
    dPos = [0, 6050, -1200]; dFwd = [0, 0, 1]; dSpd = 280; dMode = 'PRESS_SIX';
  }

  P.pos = pPos.slice();
  P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
  P.vel = [0, 0, pSpd];
  P.thr = pThr; P.ab = pAb; P.abToggle = pAb; P.sb = 0; P.G = 1; P.gTime = 0;
  P.onGround = false; P.gear = false; P.flaps = 0;

  // 비무장 협조 표적 드론 1기 배치
  W.escorts = [];
  const drone = mkEscort('16', dPos.slice(), 1, V.norm(dFwd));
  drone.isBfmDrone = true;
  drone.callsign = 'BFM DRONE (비무장)';
  drone.name = '훈련 표적기 (BFM DRONE)';
  drone.hp = drone.hpMax = 99999;
  drone.st = { aim120: 0, aim7: 0, aim9: 0, gun: 0, cm: 0 };
  drone.vel = V.mul(V.norm(dFwd), dSpd);
  drone.droneMode = dMode;
  drone.droneSpd = dSpd;
  drone.droneOrbitAng = 0;
  drone.droneBaseAlt = dPos[1];
  W.escorts.push(drone);

  // 자동 레이더/시각 참조 추적
  if (P.radar) { P.radar.cur = drone.id; }

  const startDist = V.dist(P.pos, drone.pos);
  W.bfmDrill = {
    stepIdx,
    id,
    t: 0,
    phase: 1,
    phaseLabel: 'Phase 1',
    startPos: pPos.slice(),
    startAlt: pPos[1],
    startSpd: pSpd,
    startHdg: bfmHdgDeg(P.f),
    startDist,
    prevHdg: bfmHdgDeg(P.f),
    cumTurnDeg: 0,
    cumRollDeg: 0,
    highGTime: 0,
    unloadTime: 0,
    aimHoldT: 0,
    maxAltGain: 0,
    maxAltDrop: 0,
    minSpdSeen: pSpd,
    maxSpdSeen: pSpd,
    sawPitchUp: false,
    sawInverted: false,
    sawDive: false,
    overshot: false,
    lastBankSign: 0,
    reversals: 0,
    revCooldown: 0,
    spiralTurnDeg: 0,
    metrics: [],
    guidePos: drone.pos.slice(),
    guideDir: [0, 0, 1],
    guideHint: step.guideText || '',
    clearHoldT: 0,
    cleared: false,
  };
  if (typeof CAM !== 'undefined') CAM.init = false;
}

function resetCurrentBfmStep(W) {
  if (!W || !W.isTraining || !W.trainingCourse || !W.trainingCourse.isBfmCourse) return;
  setupBfmDrillStep(W, W.trainingStep || 0);
  call(W, 'BFM STEP RESET — POSITION RESTORED', '#5cf');
  msg(W, '현재 BFM 훈련 단계의 초기 위치·속도로 재배치되었습니다.', 3.2);
}

function stepBfmDrone(W, drone, P, D, dt) {
  if (!drone || !drone.alive) return;
  drone.hp = drone.hpMax = 99999;
  const spd = drone.droneSpd || 200;
  let dd = drone.f.slice();

  if (drone.droneMode === 'LEVEL') {
    dd = V.norm([drone.f[0], (drone.droneBaseAlt - drone.pos[1]) * 0.002, drone.f[2]]) || [0, 0, 1];
  } else if (drone.droneMode === 'LEVEL_SOUTH') {
    dd = V.norm([0, (drone.droneBaseAlt - drone.pos[1]) * 0.002, -1]);
  } else if (drone.droneMode === 'ORBIT_RIGHT') {
    // 부드러운 우측 2.4G 지속 선회 궤도 (공격 BFM 연습용)
    const curH = V.norm([drone.f[0], 0, drone.f[2]]) || [0, 0, 1];
    const nextH = V.norm(rotV(curH, [0, 1, 0], -0.24 * dt)); // 우회전
    const altErr = clamp((drone.droneBaseAlt - drone.pos[1]) * 0.0025, -0.15, 0.15);
    dd = V.norm([nextH[0], altErr, nextH[2]]);
  } else if (drone.droneMode === 'GENTLE_FOLLOW') {
    const toP = V.sub(P.pos, drone.pos);
    const distP = V.len(toP);
    dd = distP > 200 ? V.norm([toP[0], clamp(toP[1] * 0.5, -200, 200), toP[2]]) : drone.f.slice();
  } else if (drone.droneMode === 'PRESS_SIX') {
    // 방어 BFM용 비무장 추격기 (과도한 근접 시 부드럽게 흘러 지나가며 오버슈트 연출)
    const toP = V.sub(P.pos, drone.pos);
    const distP = V.len(toP);
    if (distP > 320 && V.dot(V.norm(toP), drone.f) > -0.15) {
      dd = V.norm(toP);
    } else {
      dd = V.norm([drone.f[0], 0, drone.f[2]]) || [0, 0, 1];
    }
  }
  flyAI(drone, dd, spd, 3.2, dt);
  const minAlt = terrainH(drone.pos[0], drone.pos[2]) + 450;
  if (drone.pos[1] < minAlt) { drone.pos[1] = minAlt; if (drone.vel[1] < 0) drone.vel[1] = 20; }
}

function setupSignatureDrillStep(W, stepIdx) {
  const course = W.trainingCourse;
  const spec = course && course.sigSpec;
  const step = course && course.steps && course.steps[stepIdx];
  const P = W.player;
  if (!spec || !step || !P) return;

  const baseAlt = spec.setupAlt || 2400;
  const baseSpdMs = (spec.setupSpdKt || 290) / 1.94384;
  let pPos = [0, baseAlt, 0];
  let pSpd = baseSpdMs;
  let pThr = 0.85, pAb = false;
  let dPos = [0, baseAlt, 1400], dFwd = [0, 0, 1], dSpd = 195, dMode = 'LEVEL';

  if (spec.id === 'SIG_COBRA' || spec.id === 'SIG_VIFF') {
    pPos = [0, baseAlt, 0];
    pSpd = (spec.id === 'SIG_VIFF' ? 305 : 275) / 1.94384;
    pThr = 0.85; pAb = false;
    // 단계 2(3/3) 시작 시에는 추격기가 앞질러 나간 위치에서 바로 포착 연습 가능하도록 배치
    if (stepIdx === 2) {
      dPos = [80, baseAlt + 40, 820]; dFwd = [0, 0, 1]; dSpd = 215; dMode = 'LEVEL';
    } else {
      dPos = [40, baseAlt + 20, -680]; dFwd = [0, 0, 1]; dSpd = 245; dMode = 'PRESS_SIX';
    }
  } else if (spec.id === 'SIG_JTURN') {
    pPos = [0, 2600, 0]; pSpd = 300 / 1.94384; pThr = 0.88; pAb = false;
    dPos = [180, 2650, stepIdx === 2 ? 1200 : -900]; dFwd = [0, 0, stepIdx === 2 ? 1 : -1]; dSpd = 205; dMode = 'LEVEL';
  } else if (spec.id === 'SIG_PIROUETTE') {
    pPos = [0, 2200, 0]; pSpd = 250 / 1.94384; pThr = 0.80; pAb = false;
    dPos = [320, 2220, 950]; dFwd = [0, 0, 1]; dSpd = 185; dMode = 'ORBIT_RIGHT';
  } else if (spec.id === 'SIG_DELTA_SNAP') {
    pPos = [0, 2500, 0]; pSpd = 405 / 1.94384; pThr = 0.95; pAb = true;
    dPos = [650, 2550, 1250]; dFwd = [-0.4, 0, 0.916]; dSpd = 200; dMode = 'ORBIT_RIGHT';
  } else if (spec.id === 'SIG_TWO_CIRCLE') {
    pPos = [0, 2600, 0]; pSpd = 400 / 1.94384; pThr = 0.96; pAb = true;
    dPos = [550, 2600, 1100]; dFwd = [0, 0, 1]; dSpd = 205; dMode = 'ORBIT_RIGHT';
  } else if (spec.id === 'SIG_ZOOM_CLIMB') {
    pPos = [0, stepIdx === 2 ? 5200 : 3200, 0];
    pSpd = (stepIdx === 1 ? 740 : 580) / 1.94384;
    pThr = 1.0; pAb = true;
    dPos = [0, 5600, 6200]; dFwd = [0, 0, -1]; dSpd = 240; dMode = 'LEVEL';
  } else if (spec.id === 'SIG_POPUP_GROUND') {
    const gH = terrainH(0, 0);
    pPos = [0, gH + (stepIdx === 2 ? 560 : 95), 0];
    pSpd = 215 / 1.94384; pThr = 0.82; pAb = false;
    dPos = [0, terrainH(0, 3400) + 120, 3400]; dFwd = [0, 0, 1]; dSpd = 110; dMode = 'LEVEL';
  }

  P.pos = pPos.slice();
  P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
  P.vel = [0, 0, pSpd];
  P.thr = pThr; P.ab = pAb; P.abToggle = pAb; P.sb = 0; P.G = 1; P.gTime = 0;
  P.onGround = false; P.gear = false; P.flaps = 0;
  if (P.ac.hasViff) { P.viffIdx = 0; P.viffTarget = 0; P.viffAngle = 0; }

  W.escorts = [];
  const drone = mkEscort('16', dPos.slice(), 1, V.norm(dFwd));
  drone.isBfmDrone = true;
  drone.callsign = 'SIG DRONE (비무장)';
  drone.name = '시그니처 실습 표적기';
  drone.hp = drone.hpMax = 99999;
  drone.st = { aim120: 0, aim7: 0, aim9: 0, gun: 0, cm: 0 };
  drone.vel = V.mul(V.norm(dFwd), dSpd);
  drone.droneMode = dMode;
  drone.droneSpd = dSpd;
  drone.droneBaseAlt = dPos[1];
  W.escorts.push(drone);
  if (P.radar) P.radar.cur = drone.id;

  W.bfmDrill = {
    stepIdx,
    id: spec.id,
    sigId: spec.id,
    isSignature: true,
    t: 0,
    phase: stepIdx + 1,
    phaseLabel: step.title,
    startPos: pPos.slice(),
    startAlt: pPos[1],
    startSpd: pSpd,
    startSpdKt: pSpd * 1.94384,
    startHdg: bfmHdgDeg(P.f),
    prevHdg: bfmHdgDeg(P.f),
    cumTurnDeg: 0,
    highAoaTurnDeg: 0,
    rateTurnDeg: 0,
    holdT: 0,
    peakAoaDeg: 0,
    peakG: 1.0,
    peakPitchDeg: 0,
    minSpdKt: pSpd * 1.94384,
    maxSpdKt: pSpd * 1.94384,
    maxViffDeg: 0,
    sawViffDeploy: false,
    sawHighAoa: false,
    sawPeakG: false,
    sawClimbPitch: false,
    metrics: [],
    guidePos: drone.pos.slice(),
    guideDir: [0, 0, 1],
    guideHint: step.tip || '',
    clearHoldT: 0,
    cleared: false,
  };
  if (typeof CAM !== 'undefined') CAM.init = false;
}

function stepSignatureTrainingCourse(W, dt) {
  const course = W.trainingCourse;
  const P = W.player;
  const D = W.bfmDrill;
  if (!course || !course.isSignatureCourse || !D || !P) return;

  const drone = W.escorts.find((e) => e.alive && e.isBfmDrone) || null;
  if (drone) stepBfmDrone(W, drone, P, D, dt);

  P.st.aim9 = 0; P.st.aim120 = 0; P.st.aim7 = 0; P.st.gun = 0;
  D.t += dt;

  const agl = P.pos[1] - terrainH(P.pos[0], P.pos[2]);
  const spd = V.len(P.vel);
  const spdKt = spd * 1.94384;
  const mach = spd / Math.max(240, soundSpd(P.pos[1]));
  const gLoad = P.G != null ? P.G : 1.0;
  const pitchDeg = Math.asin(clamp(P.f[1], -1, 1)) * R2D;
  const aoaDeg = Math.abs((P.aoa || 0) * R2D);
  const curHdg = bfmHdgDeg(P.f);
  const dHdg = Math.abs(bfmAngDiffDeg(curHdg, D.prevHdg));
  D.prevHdg = curHdg;
  D.cumTurnDeg += dHdg;
  D.peakAoaDeg = Math.max(D.peakAoaDeg || 0, aoaDeg);
  D.peakG = Math.max(D.peakG || 1, gLoad);
  D.peakPitchDeg = Math.max(D.peakPitchDeg || 0, pitchDeg);
  D.minSpdKt = Math.min(D.minSpdKt || spdKt, spdKt);
  D.maxSpdKt = Math.max(D.maxSpdKt || spdKt, spdKt);
  D.maxViffDeg = Math.max(D.maxViffDeg || 0, P.viffAngle || 0);

  let noseOffDeg = 180;
  if (drone) {
    const toD = V.sub(drone.pos, P.pos);
    const dl = V.len(toD);
    if (dl > 1) noseOffDeg = Math.acos(clamp(V.dot(P.f, V.mul(toD, 1 / dl)), -1, 1)) * R2D;
    D.guidePos = drone.pos.slice();
    D.guideDir = dl > 1 ? V.mul(toD, 1 / dl) : [0, 0, 1];
  }

  const metrics = [];
  const mkM = (label, val, tgt, pct, ok) => metrics.push({ label, curText: val, targetText: tgt, val, tgt, pct: clamp(pct, 0, 1), ok: !!ok });
  let stepPassed = false;
  const sIdx = W.trainingStep || 0;
  const sid = D.sigId;

  if (sid === 'SIG_COBRA') {
    const readyTvcFcs = !!(P.tvcOn || !P.fcs || P.aoaLimActive);
    if (sIdx === 0) {
      const okBand = agl >= 1200 && agl <= 4200 && spdKt >= 195 && spdKt <= 345;
      if (okBand && readyTvcFcs) D.holdT += dt; else D.holdT = Math.max(0, D.holdT - dt * 0.5);
      mkM('1) 진입 속도 대역', `${Math.round(spdKt)} kt`, '200~340 kt', okBand ? 1 : 0.4, okBand);
      mkM('2) TVC(X) / FCS 해제(V)', readyTvcFcs ? '준비됨' : '미활성', '활성화', readyTvcFcs ? 1 : 0, readyTvcFcs);
      mkM('3) 정렬 유지', `${D.holdT.toFixed(1)}s`, '1.5s', D.holdT / 1.5, D.holdT >= 1.5);
      stepPassed = D.holdT >= 1.5;
    } else if (sIdx === 1) {
      const decelKt = Math.max(0, (D.maxSpdKt || spdKt) - spdKt);
      const okAoa = D.peakAoaDeg >= 55;
      const okDec = decelKt >= 65;
      mkM('1) 최대 받음각 (AoA)', `${Math.round(D.peakAoaDeg)}°`, '55°+', D.peakAoaDeg / 55, okAoa);
      mkM('2) 공중 급감속', `-${Math.round(decelKt)} kt`, '-65 kt', decelKt / 65, okDec);
      stepPassed = okAoa && okDec;
    } else {
      const okRec = aoaDeg <= 22;
      const okAim = noseOffDeg <= 24;
      if (okRec && okAim) D.holdT += dt; else D.holdT = Math.max(0, D.holdT - dt * 0.4);
      mkM('1) 받음각 수평 회복', `${Math.round(aoaDeg)}°`, '22° 이하', okRec ? 1 : 0.35, okRec);
      mkM('2) 표적기 기수 포착', `${Math.round(noseOffDeg)}°`, '24° 이내', clamp(1 - noseOffDeg / 60, 0, 1), okAim);
      mkM('3) 조준 안정 유지', `${D.holdT.toFixed(1)}s`, '0.8s', D.holdT / 0.8, D.holdT >= 0.8);
      stepPassed = D.holdT >= 0.8;
    }
  } else if (sid === 'SIG_JTURN') {
    const readyTvc = !!(P.tvcOn || !P.fcs || P.aoaLimActive);
    if (sIdx === 0) {
      const okSpd = spdKt >= 200 && spdKt <= 380;
      if (okSpd && readyTvc) D.holdT += dt; else D.holdT = Math.max(0, D.holdT - dt * 0.5);
      mkM('1) TVC(X) / FCS 해제', readyTvc ? 'ON' : 'OFF', 'ON', readyTvc ? 1 : 0, readyTvc);
      mkM('2) 진입 속도', `${Math.round(spdKt)} kt`, '210~370 kt', okSpd ? 1 : 0.4, okSpd);
      mkM('3) 진입 안정', `${D.holdT.toFixed(1)}s`, '1.2s', D.holdT / 1.2, D.holdT >= 1.2);
      stepPassed = D.holdT >= 1.2;
    } else if (sIdx === 1) {
      if (aoaDeg >= 30) D.sawHighAoa = true;
      const okAoa = D.sawHighAoa || D.peakAoaDeg >= 32;
      const okTurn = D.cumTurnDeg >= 165;
      mkM('1) 고받음각 피치업', `${Math.round(D.peakAoaDeg)}°`, '32°+', D.peakAoaDeg / 32, okAoa);
      mkM('2) 최소반경 기수 반전', `${Math.round(D.cumTurnDeg)}°`, '165°+', D.cumTurnDeg / 165, okTurn);
      stepPassed = okAoa && okTurn;
    } else {
      const okSpd = spdKt >= 250;
      const okAim = noseOffDeg <= 28;
      if (okSpd && okAim) D.holdT += dt; else D.holdT = Math.max(0, D.holdT - dt * 0.4);
      mkM('1) 가속 이탈 속도', `${Math.round(spdKt)} kt`, '250 kt+', spdKt / 250, okSpd);
      mkM('2) 표적 포착각', `${Math.round(noseOffDeg)}°`, '28° 이내', clamp(1 - noseOffDeg / 65, 0, 1), okAim);
      stepPassed = okSpd && okAim && D.holdT >= 0.7;
    }
  } else if (sid === 'SIG_VIFF') {
    const noz = P.viffAngle || 0;
    if (sIdx === 0) {
      const okNoz = noz <= 5;
      const okSpd = spdKt >= 240;
      if (okNoz && okSpd) D.holdT += dt; else D.holdT = Math.max(0, D.holdT - dt * 0.5);
      mkM('1) 노즐 0° 순항', `${Math.round(noz)}°`, '0°', okNoz ? 1 : 0.2, okNoz);
      mkM('2) 순항 진입 속도', `${Math.round(spdKt)} kt`, '240 kt+', spdKt / 240, okSpd);
      mkM('3) 진입 유지', `${D.holdT.toFixed(1)}s`, '1.2s', D.holdT / 1.2, D.holdT >= 1.2);
      stepPassed = D.holdT >= 1.2;
    } else if (sIdx === 1) {
      const decelKt = Math.max(0, (D.maxSpdKt || spdKt) - spdKt);
      if (noz >= 78) D.sawViffDeploy = true;
      const okViff = D.sawViffDeploy || D.maxViffDeg >= 78;
      const okDec = decelKt >= 80;
      mkM('1) VIFF 노즐 전개(X)', `${Math.round(D.maxViffDeg)}°`, '82° / 98°', D.maxViffDeg / 82, okViff);
      mkM('2) 공중 역추력 급감속', `-${Math.round(decelKt)} kt`, '-80 kt', decelKt / 80, okDec);
      stepPassed = okViff && okDec;
    } else {
      const okCruise = (P.viffTarget || 0) === 0 && noz <= 12;
      const okAim = noseOffDeg <= 24;
      if (okCruise && okAim) D.holdT += dt; else D.holdT = Math.max(0, D.holdT - dt * 0.4);
      mkM('1) 노즐 0° 순항 복귀', `${Math.round(noz)}°`, '0°', okCruise ? 1 : 0.2, okCruise);
      mkM('2) 오버슈트 표적 포착', `${Math.round(noseOffDeg)}°`, '24° 이내', clamp(1 - noseOffDeg / 60, 0, 1), okAim);
      stepPassed = okCruise && okAim && D.holdT >= 0.7;
    }
  } else if (sid === 'SIG_PIROUETTE') {
    if (sIdx === 0) {
      const okSpd = spdKt >= 170 && spdKt <= 295;
      if (okSpd) D.holdT += dt; else D.holdT = Math.max(0, D.holdT - dt * 0.5);
      mkM('1) 저속 근접전 속도', `${Math.round(spdKt)} kt`, '175~295 kt', okSpd ? 1 : 0.4, okSpd);
      mkM('2) 진입 안정', `${D.holdT.toFixed(1)}s`, '1.2s', D.holdT / 1.2, D.holdT >= 1.2);
      stepPassed = D.holdT >= 1.2;
    } else if (sIdx === 1) {
      if (aoaDeg >= 18) D.highAoaTurnDeg += dHdg;
      const okAoa = D.peakAoaDeg >= 20;
      const okRot = D.highAoaTurnDeg >= 115 || (okAoa && D.cumTurnDeg >= 145);
      mkM('1) 고받음각 유지', `${Math.round(D.peakAoaDeg)}°`, '20°+', D.peakAoaDeg / 20, okAoa);
      mkM('2) 피루엣 기수 회전', `${Math.round(Math.max(D.highAoaTurnDeg, D.cumTurnDeg))}°`, '145°+', Math.max(D.highAoaTurnDeg / 115, D.cumTurnDeg / 145), okRot);
      stepPassed = okAoa && okRot;
    } else {
      const okAim = noseOffDeg <= 24;
      if (okAim) D.holdT += dt; else D.holdT = Math.max(0, D.holdT - dt * 0.4);
      mkM('1) 표적 기수 정렬', `${Math.round(noseOffDeg)}°`, '24° 이내', clamp(1 - noseOffDeg / 60, 0, 1), okAim);
      mkM('2) 조준 유지', `${D.holdT.toFixed(1)}s`, '1.0s', D.holdT / 1.0, D.holdT >= 1.0);
      stepPassed = D.holdT >= 1.0;
    }
  } else if (sid === 'SIG_DELTA_SNAP') {
    if (sIdx === 0) {
      const okSpd = spdKt >= 340;
      if (okSpd) D.holdT += dt; else D.holdT = Math.max(0, D.holdT - dt * 0.5);
      mkM('1) 고속 진입 속도', `${Math.round(spdKt)} kt`, '340 kt+', spdKt / 340, okSpd);
      mkM('2) 진입 유지', `${D.holdT.toFixed(1)}s`, '1.2s', D.holdT / 1.2, D.holdT >= 1.2);
      stepPassed = D.holdT >= 1.2;
    } else if (sIdx === 1) {
      const okG = D.peakG >= 6.5;
      const okTurn = D.cumTurnDeg >= 120;
      mkM('1) 순간 선회 G', `${D.peakG.toFixed(1)} G`, '6.5 G+', D.peakG / 6.5, okG);
      mkM('2) 스냅턴 기수 전환', `${Math.round(D.cumTurnDeg)}°`, '120°+', D.cumTurnDeg / 120, okTurn);
      stepPassed = okG && okTurn;
    } else {
      const okUnload = gLoad <= 2.2;
      const okSpd = spdKt >= 320;
      const okAim = noseOffDeg <= 30;
      if (okUnload && okSpd && okAim) D.holdT += dt; else D.holdT = Math.max(0, D.holdT - dt * 0.4);
      mkM('1) 1G 언로드 가속', `${gLoad.toFixed(1)} G · ${Math.round(spdKt)} kt`, '≤2.2G · 320kt+', okUnload && okSpd ? 1 : 0.45, okUnload && okSpd);
      mkM('2) 표적 정렬', `${Math.round(noseOffDeg)}°`, '30° 이내', clamp(1 - noseOffDeg / 65, 0, 1), okAim);
      stepPassed = okUnload && okSpd && okAim && D.holdT >= 0.6;
    }
  } else if (sid === 'SIG_TWO_CIRCLE') {
    if (sIdx === 0) {
      const okBand = spdKt >= 330 && spdKt <= 475;
      if (okBand) D.holdT += dt; else D.holdT = Math.max(0, D.holdT - dt * 0.5);
      mkM('1) 코너스피드 대역', `${Math.round(spdKt)} kt`, '330~470 kt', okBand ? 1 : 0.4, okBand);
      mkM('2) 대역 유지', `${D.holdT.toFixed(1)}s`, '1.2s', D.holdT / 1.2, D.holdT >= 1.2);
      stepPassed = D.holdT >= 1.2;
    } else if (sIdx === 1) {
      if (spdKt >= 285 && gLoad >= 5.5) D.rateTurnDeg += dHdg;
      const okG = D.peakG >= 5.8;
      const okRate = D.rateTurnDeg >= 165 || (D.cumTurnDeg >= 180 && spdKt >= 290);
      mkM('1) 지속선회 G 부하', `${D.peakG.toFixed(1)} G`, '5.8 G+', D.peakG / 5.8, okG);
      mkM('2) 에너지 보존 180° 선회', `${Math.round(Math.max(D.rateTurnDeg, D.cumTurnDeg))}° (${Math.round(spdKt)}kt)`, '180° · 290kt+', Math.max(D.rateTurnDeg / 165, D.cumTurnDeg / 180), okRate);
      stepPassed = okG && okRate;
    } else {
      const okAim = noseOffDeg <= 24;
      if (okAim) D.holdT += dt; else D.holdT = Math.max(0, D.holdT - dt * 0.4);
      mkM('1) 투서클 후미 포착', `${Math.round(noseOffDeg)}°`, '24° 이내', clamp(1 - noseOffDeg / 60, 0, 1), okAim);
      mkM('2) 추격 유지', `${D.holdT.toFixed(1)}s`, '1.0s', D.holdT / 1.0, D.holdT >= 1.0);
      stepPassed = D.holdT >= 1.0;
    }
  } else if (sid === 'SIG_ZOOM_CLIMB') {
    if (sIdx === 0) {
      const okMach = mach >= 1.15;
      mkM('1) 초음속 가속 (Mach)', `M ${mach.toFixed(2)}`, 'M 1.15+', mach / 1.15, okMach);
      stepPassed = okMach;
    } else if (sIdx === 1) {
      const altGain = Math.max(0, P.pos[1] - D.startAlt);
      if (pitchDeg >= 22) D.sawClimbPitch = true;
      const okPitch = D.sawClimbPitch || D.peakPitchDeg >= 22;
      const okGain = altGain >= 1800;
      mkM('1) 줌클라임 피치각', `+${Math.round(D.peakPitchDeg)}°`, '+22°+', D.peakPitchDeg / 22, okPitch);
      mkM('2) 상승 고도 확보', `+${Math.round(altGain)} m`, '+1,800 m', altGain / 1800, okGain);
      stepPassed = okPitch && okGain;
    } else {
      const okAlt = P.pos[1] >= 4800;
      const okAim = noseOffDeg <= 24;
      if (okAlt && okAim) D.holdT += dt; else D.holdT = Math.max(0, D.holdT - dt * 0.4);
      mkM('1) 성층권 고도 유지', `${Math.round(P.pos[1])} m`, '4,800 m+', P.pos[1] / 4800, okAlt);
      mkM('2) 침입기 정면 포착', `${Math.round(noseOffDeg)}°`, '24° 이내', clamp(1 - noseOffDeg / 60, 0, 1), okAim);
      stepPassed = okAlt && okAim && D.holdT >= 0.7;
    }
  } else if (sid === 'SIG_POPUP_GROUND') {
    if (sIdx === 0) {
      const okLow = agl <= 135;
      if (okLow) D.holdT += dt; else D.holdT = Math.max(0, D.holdT - dt * 0.5);
      mkM('1) 초저공 침투 고도', `${Math.round(agl)} m AGL`, '130 m 이하', okLow ? 1 : clamp(135 / Math.max(135, agl), 0.1, 0.9), okLow);
      mkM('2) 지면효과 비행 유지', `${D.holdT.toFixed(1)}s`, '1.8s', D.holdT / 1.8, D.holdT >= 1.8);
      stepPassed = D.holdT >= 1.8;
    } else if (sIdx === 1) {
      const okPitch = D.peakPitchDeg >= 16;
      const okAlt = agl >= 460;
      mkM('1) 팝업 상승 피치', `+${Math.round(D.peakPitchDeg)}°`, '+16°+', D.peakPitchDeg / 16, okPitch);
      mkM('2) 팝업 정점 고도', `${Math.round(agl)} m AGL`, '460 m+', agl / 460, okAlt);
      stepPassed = okPitch && okAlt;
    } else {
      const okAim = noseOffDeg <= 26;
      if (okAim) D.holdT += dt; else D.holdT = Math.max(0, D.holdT - dt * 0.4);
      mkM('1) 목표축 정렬각', `${Math.round(noseOffDeg)}°`, '26° 이내', clamp(1 - noseOffDeg / 65, 0, 1), okAim);
      mkM('2) 공격 축선 유지', `${D.holdT.toFixed(1)}s`, '0.8s', D.holdT / 0.8, D.holdT >= 0.8);
      stepPassed = D.holdT >= 0.8;
    }
  }

  D.metrics = metrics;
  if (stepPassed && !D.cleared) {
    D.cleared = true;
    D.clearHoldT = 1.3;
    if (typeof beep === 'function') beep(880, 0.12, 0.05);
    call(W, `SIGNATURE STAGE ${sIdx + 1}/3 CLEARED!`, '#7dff8a');
    msg(W, `${course.steps[sIdx].title} 통과! 잠시 후 다음 단계로 이동합니다.`, 2.8);
  }
  if (D.cleared) {
    D.clearHoldT -= dt;
    if (D.clearHoldT <= 0) {
      if (W.trainingStep + 1 < course.steps.length) {
        W.trainingStep++;
        setupSignatureDrillStep(W, W.trainingStep);
        call(W, `NEXT STAGE [${W.trainingStep + 1}/${course.steps.length}]`, '#ffd24a');
      } else {
        if (typeof markTrainingCourseCleared === 'function') markTrainingCourseCleared(W.trainingKey);
        W.over = 'CLEAR'; W.phase = 'CLEAR';
        call(W, `${course.badge || 'SIGNATURE'} MASTERED!`, '#7dff8a');
        msg(W, `${course.title} 전 단계 실습을 완벽히 수료했습니다!`, 6);
      }
    }
  }
}

function stepBfmTrainingCourse(W, dt) {
  const course = W.trainingCourse;
  const P = W.player;
  if (!course || !course.isBfmCourse || !W.bfmDrill) return;
  if (course.isSignatureCourse) {
    stepSignatureTrainingCourse(W, dt);
    return;
  }
  const D = W.bfmDrill;
  const drone = W.escorts.find((e) => e.alive && e.isBfmDrone) || null;
  if (drone) stepBfmDrone(W, drone, P, D, dt);

  // 무장 비활성 유지 (순수 기동 실습)
  P.st.aim9 = 0; P.st.aim120 = 0; P.st.aim7 = 0; P.st.gun = 0;

  D.t += dt;
  const agl = P.pos[1] - terrainH(P.pos[0], P.pos[2]);
  const spd = V.len(P.vel);
  const gLoad = P.G != null ? P.G : 1.0;
  const pitchDeg = Math.asin(clamp(P.f[1], -1, 1)) * R2D;
  const rollDeg = Math.atan2(-P.r[1], P.u[1]) * R2D;
  const absRollDeg = Math.abs(rollDeg);
  const curHdg = bfmHdgDeg(P.f);
  const hdgDeltaDeg = Math.abs(bfmAngDiffDeg(curHdg, D.startHdg));
  if (Math.abs(pitchDeg) < 82) {
    D.cumTurnDeg += Math.abs(bfmAngDiffDeg(curHdg, D.prevHdg));
    D.prevHdg = curHdg;
  }
  const bodyRollRateDeg = Math.abs((P.w && P.w[2] ? P.w[2] : 0) * R2D);
  const altDelta = P.pos[1] - D.startAlt;
  const spdDelta = spd - D.startSpd;
  D.maxAltGain = Math.max(D.maxAltGain, altDelta);
  D.maxAltDrop = Math.max(D.maxAltDrop, -altDelta);
  D.minSpdSeen = Math.min(D.minSpdSeen, spd);
  D.maxSpdSeen = Math.max(D.maxSpdSeen, spd);

  const distToDrone = drone ? V.dist(P.pos, drone.pos) : 1500;
  const toDroneDir = drone ? V.norm(V.sub(drone.pos, P.pos)) : [0, 0, 1];
  const aimAngleDeg = drone ? V.angle(P.f, toDroneDir) * R2D : 0;

  // 안전 자동 리셋 (저고도 추락 방지 또는 훈련 공역 과이탈)
  if (!D.cleared && (agl < 210 || (drone && distToDrone > 7200 && D.id !== 'BFM_UNLOADING'))) {
    const reason = agl < 210 ? '저고도 안전 한계 도달 — 현재 단계 초기 위치로 자동 복귀!' : '표적기 과이탈 — 현재 단계 초기 위치로 자동 복귀!';
    setupBfmDrillStep(W, W.trainingStep || 0);
    call(W, 'SAFETY AUTO-RESET', '#ffd24a');
    msg(W, reason, 3.5);
    return;
  }

  let stepPassed = false;
  const metrics = [];
  const mkM = (label, curText, targetText, pct, ok) => metrics.push({ label, curText, targetText, pct: clamp(pct, 0, 1), ok: !!ok });

  // ---------------- [12종 BFM 물리 텔레메트리 통과 판정] ----------------
  if (D.id === 'BFM_UNLOADING') {
    const lowGNow = gLoad >= -0.2 && gLoad <= 1.45 && pitchDeg <= 14 && (P.ab || P.thr >= 0.90);
    if (lowGNow) D.unloadTime += dt;
    const distGain = distToDrone - D.startDist;
    const okG = D.unloadTime >= 2.2;
    const okSpd = spdDelta >= 95;
    const okDist = distGain >= 700;
    mkM('0~1.4G 무부하 가속 유지', `${D.unloadTime.toFixed(1)}s`, '2.2s', D.unloadTime / 2.2, okG);
    mkM('속도 회복량', `+${Math.max(0, Math.round(spdDelta))} m/s`, '+95 m/s', spdDelta / 95, okSpd);
    mkM('표적기 이탈 거리 증가', `+${Math.max(0, Math.round(distGain))} m`, '+700 m', distGain / 700, okDist);
    D.phase = okG ? 2 : 1;
    D.phaseLabel = okSpd && okDist ? 'COMPLETE' : (lowGNow ? 'UNLOADING 가속 중' : '기수 낮추고 0~1.4G + AB 유지');
    D.guideDir = V.norm([0, -0.06, 1]);
    D.guidePos = V.madd(P.pos, D.guideDir, 1500);
    D.guideHint = !lowGNow ? '선회를 풀고 0~1.4G 수평/완강하 + 애프터버너(Z)!' : '가속 유지 중 — 직선으로 속도와 거리를 벌리십시오!';
    stepPassed = okG && okSpd && okDist;
  }
  else if (D.id === 'BFM_IMMELMANN') {
    if (pitchDeg >= 55) D.sawPitchUp = true;
    if (D.sawPitchUp && (absRollDeg >= 120 || P.u[1] < -0.35) && altDelta >= 380) D.sawInverted = true;
    const okClimb = D.sawPitchUp && D.maxAltGain >= 550;
    const okInv = D.sawInverted;
    const okRev = D.sawInverted && absRollDeg <= 40 && Math.abs(pitchDeg) <= 32 && hdgDeltaDeg >= 145;
    mkM('1) 반루프 상승 (+55° & +550m)', `+${Math.max(0, Math.round(D.maxAltGain))} m`, '+550 m', D.maxAltGain / 550, okClimb);
    mkM('2) 배면 정점 통과 (|롤|>120°)', okInv ? 'PASS' : `${Math.round(absRollDeg)}°`, '120°+', okInv ? 1 : (D.sawPitchUp ? absRollDeg / 120 : 0), okInv);
    mkM('3) 수평 반롤 & 145°+ 방향 반전', `${Math.round(hdgDeltaDeg)}°`, '145°+ 수평', okRev ? 1 : (okInv ? hdgDeltaDeg / 145 : 0), okRev);
    D.phase = !D.sawPitchUp ? 1 : !okInv ? 2 : 3;
    D.phaseLabel = D.phase === 1 ? 'Phase 1: 반루프 상승' : D.phase === 2 ? 'Phase 2: 배면 정상 통과' : 'Phase 3: 180° 반롤 수평 회복';
    D.guideDir = D.phase === 1 ? [0, 0.94, 0.34] : D.phase === 2 ? [0, 0.45, -0.89] : [0, 0, -1];
    D.guidePos = V.madd(P.pos, D.guideDir, 1500);
    D.guideHint = D.phase === 1 ? '스틱을 당겨(S) +55° 이상 반루프 상승!' : D.phase === 2 ? '계속 당겨 고도 +550m 배면 정상까지 넘어가십시오!' : '정점에서 A/D로 180° 반롤하여 수평으로 회복하십시오!';
    stepPassed = okClimb && okInv && okRev;
  }
  else if (D.id === 'BFM_SPLIT_S') {
    if (absRollDeg >= 128 || P.u[1] < -0.60) D.sawInverted = true;
    if (D.sawInverted && pitchDeg <= -42) D.sawDive = true;
    const okInv = D.sawInverted;
    const okDive = D.sawDive && D.maxAltDrop >= 500;
    const okRec = okDive && pitchDeg >= -20 && absRollDeg <= 45 && hdgDeltaDeg >= 145 && spdDelta >= 35;
    mkM('1) 180° 배면 롤 진입', okInv ? 'PASS' : `${Math.round(absRollDeg)}°`, '130°+', okInv ? 1 : absRollDeg / 130, okInv);
    mkM('2) 급강하 반루프 (-45° & -500m)', `-${Math.max(0, Math.round(D.maxAltDrop))} m`, '-500 m', D.maxAltDrop / 500, okDive);
    mkM('3) 수평 풀업 & 145°+ 반전/가속', `${Math.round(hdgDeltaDeg)}° / +${Math.max(0, Math.round(spdDelta))}m/s`, '145°+ / +35m/s', okRec ? 1 : (okDive ? Math.min(hdgDeltaDeg / 145, Math.max(0, spdDelta) / 35) : 0), okRec);
    D.phase = !okInv ? 1 : !okDive ? 2 : 3;
    D.phaseLabel = D.phase === 1 ? 'Phase 1: 배면 반롤' : D.phase === 2 ? 'Phase 2: 급강하 반루프' : 'Phase 3: 수평 회복';
    D.guideDir = D.phase === 1 ? [0, -0.15, 0.98] : D.phase === 2 ? [0, -0.88, -0.47] : [0, 0.05, -1];
    D.guidePos = V.madd(P.pos, D.guideDir, 1500);
    D.guideHint = D.phase === 1 ? '먼저 A/D로 180° 배면(인버티드) 상태로 뒤집으십시오!' : D.phase === 2 ? '배면 상태에서 스틱을 당겨(S) -45° 이하로 급강하 반루프!' : '계속 당겨 수평 회복 및 반대 방향(145°+)으로 빠져나오십시오!';
    stepPassed = okInv && okDive && okRec;
  }
  else if (D.id === 'BFM_PITCHBACK') {
    const inChandelle = absRollDeg >= 32 && absRollDeg <= 82 && pitchDeg >= 18;
    if (inChandelle) D.highGTime += dt;
    const okForm = D.highGTime >= 1.6;
    const okAlt = D.maxAltGain >= 450;
    const okTurn = hdgDeltaDeg >= 150 || D.cumTurnDeg >= 165;
    mkM('경사 상승선회 자세 (뱅크 35~78° / 피치 +20°)', `${D.highGTime.toFixed(1)}s`, '1.6s', D.highGTime / 1.6, okForm);
    mkM('획득 고도 (속도→고도 전환)', `+${Math.max(0, Math.round(D.maxAltGain))} m`, '+450 m', D.maxAltGain / 450, okAlt);
    mkM('기수 방향 전환', `${Math.round(Math.max(hdgDeltaDeg, D.cumTurnDeg))}°`, '155°+', Math.max(hdgDeltaDeg / 150, D.cumTurnDeg / 165), okTurn);
    D.phase = okAlt ? 2 : 1;
    D.phaseLabel = inChandelle ? '경사 상승선회 유지 중' : '뱅크 45~70° + 피치 +20°+ 유지';
    D.guideDir = V.norm([0.55, 0.55, -0.62]);
    D.guidePos = V.madd(P.pos, D.guideDir, 1500);
    D.guideHint = !inChandelle ? '기체를 45°~70° 기울이고 피치 +20° 이상 상승 선회!' : '그대로 180° 방향 전환 + 고도 +450m 이상까지 당겨 올리십시오!';
    stepPassed = okForm && okAlt && okTurn;
  }
  else if (D.id === 'BFM_HIGH_YOYO') {
    const altAboveDrone = drone ? (P.pos[1] - drone.pos[1]) : altDelta;
    D.maxAltGain = Math.max(D.maxAltGain, altAboveDrone);
    if (D.maxAltGain >= 280) D.phase = 2;
    const okUp = D.maxAltGain >= 280;
    const aiming = D.phase === 2 && aimAngleDeg <= 26 && distToDrone <= 2200;
    if (aiming) D.aimHoldT += dt; else D.aimHoldT = Math.max(0, D.aimHoldT - dt * 0.5);
    const okAim = D.aimHoldT >= 1.0;
    mkM('1) 표적기 대비 상방 상승 (+280m)', `+${Math.max(0, Math.round(D.maxAltGain))} m`, '+280 m', D.maxAltGain / 280, okUp);
    mkM('2) 6시 재하강 조준 정렬 (25° 이내 1초)', `${D.aimHoldT.toFixed(1)}s (${Math.round(aimAngleDeg)}°)`, '1.0s', D.aimHoldT / 1.0, okAim);
    D.phaseLabel = D.phase === 1 ? 'Phase 1: 상방 외측 상승' : 'Phase 2: 6시 재하강 조준';
    D.guidePos = D.phase === 1 && drone ? [drone.pos[0] - 250, drone.pos[1] + 450, drone.pos[2] - 200] : (drone ? drone.pos.slice() : P.pos);
    D.guideDir = V.norm(V.sub(D.guidePos, P.pos));
    D.guideHint = D.phase === 1 ? '기수를 올려 표적기보다 +280m 위로 상승해 속도를 고도로 저장!' : '이제 표적기 6시로 재하강하며 기수를 25° 이내로 1초 정렬!';
    stepPassed = okUp && okAim;
  }
  else if (D.id === 'BFM_LOW_YOYO') {
    const altBelowDrone = drone ? (drone.pos[1] - P.pos[1]) : -altDelta;
    D.maxAltDrop = Math.max(D.maxAltDrop, altBelowDrone);
    const spdGain = D.maxSpdSeen - D.startSpd;
    if (D.maxAltDrop >= 220 && spdGain >= 45) D.phase = 2;
    const okLow = D.maxAltDrop >= 220 && spdGain >= 45;
    const okClose = D.phase === 2 && distToDrone <= 1450 && aimAngleDeg <= 28;
    mkM('1) 내측 하방 강하 (-220m) & 가속 (+45m/s)', `-${Math.max(0, Math.round(D.maxAltDrop))}m / +${Math.max(0, Math.round(spdGain))}m/s`, '-220m / +45m/s', Math.min(D.maxAltDrop / 220, spdGain / 45), okLow);
    mkM('2) 표적기 6시 거리 단축 (<1,450m & 28°)', `${Math.round(distToDrone)}m / ${Math.round(aimAngleDeg)}°`, '<1,450m / 28°', okClose ? 1 : (okLow ? clamp((2300 - distToDrone) / 900, 0, 0.95) : 0), okClose);
    D.phaseLabel = D.phase === 1 ? 'Phase 1: 내측 하방 강하 가속' : 'Phase 2: 6시 상승 진입';
    D.guidePos = D.phase === 1 && drone ? [drone.pos[0] + 150, drone.pos[1] - 380, drone.pos[2] + 150] : (drone ? drone.pos.slice() : P.pos);
    D.guideDir = V.norm(V.sub(D.guidePos, P.pos));
    D.guideHint = D.phase === 1 ? '선회 안쪽 하방(-220m)으로 기수를 눌러 중력 가속(+45m/s)!' : '확보한 속도로 표적기 1.4km 이내·28° 안쪽으로 파고드십시오!';
    stepPassed = okLow && okClose;
  }
  else if (D.id === 'BFM_LAG_ROLL') {
    if (bodyRollRateDeg > 18) D.cumRollDeg += bodyRollRateDeg * dt;
    // 표적기 전방 추월(오버슈트) 판정: 플레이어가 드론 전방 80m 이상 앞으로 나가면 경고
    if (drone) {
      const droneToP = V.sub(P.pos, drone.pos);
      if (V.dot(droneToP, drone.f) > 120) D.overshot = true;
    }
    const okRoll = D.cumRollDeg >= 290;
    const okLag = okRoll && !D.overshot && aimAngleDeg <= 35 && distToDrone <= 2200;
    mkM('1) 외측 상방 배럴 롤 누적 회전', `${Math.round(D.cumRollDeg)}°`, '290°+', D.cumRollDeg / 290, okRoll);
    mkM('2) 오버슈트 없이 6시 재정렬 (35° 이내)', D.overshot ? '오버슈트! F7 재시도' : `${Math.round(aimAngleDeg)}°`, '35° 이내', okLag ? 1 : (okRoll && !D.overshot ? clamp((90 - aimAngleDeg) / 55, 0, 0.95) : 0), okLag);
    D.phase = okRoll ? 2 : 1;
    D.phaseLabel = D.overshot ? '오버슈트 발생 (F7 재시도)' : (okRoll ? 'Phase 2: 6시 재정렬' : 'Phase 1: 배럴 롤 360°');
    D.guidePos = drone ? [drone.pos[0], drone.pos[1] + (okRoll ? 0 : 280), drone.pos[2]] : P.pos;
    D.guideDir = V.norm(V.sub(D.guidePos, P.pos));
    D.guideHint = D.overshot ? '표적기 앞으로 추월했습니다! F7로 재시작 후 선회 외측 위로 롤하세요!' : (!okRoll ? '기수를 약간 들고 A/D를 유지해 외측 상방으로 배럴 롤(290°+)!' : '오버슈트 없이 표적기 6시(35° 이내)로 기수를 정렬하십시오!');
    stepPassed = okLag;
  }
  else if (D.id === 'BFM_SLICEBACK') {
    const overBankDive = absRollDeg >= 100 && absRollDeg <= 165 && pitchDeg <= -12;
    if (overBankDive) D.highGTime += dt;
    const okBank = D.highGTime >= 1.1 && D.maxAltDrop >= 400;
    const okTurn = hdgDeltaDeg >= 145 || D.cumTurnDeg >= 155;
    const okAim = okBank && okTurn && aimAngleDeg <= 38;
    mkM('1) 과뱅크 하강 선회 (105~160° & -400m)', `-${Math.max(0, Math.round(D.maxAltDrop))}m (${D.highGTime.toFixed(1)}s)`, '-400m / 1.1s', Math.min(D.maxAltDrop / 400, D.highGTime / 1.1), okBank);
    mkM('2) 150°+ 방향 반전 & 하방 표적 조준', `${Math.round(Math.max(hdgDeltaDeg, D.cumTurnDeg))}° / ${Math.round(aimAngleDeg)}°`, '150°+ / 38°', okAim ? 1 : (okBank ? Math.min(Math.max(hdgDeltaDeg, D.cumTurnDeg) / 150, clamp((90 - aimAngleDeg) / 52, 0, 1)) : 0), okAim);
    D.phase = okBank ? 2 : 1;
    D.phaseLabel = D.phase === 1 ? 'Phase 1: 과뱅크(120°+) 하강 선회' : 'Phase 2: 하방 표적 조준 정렬';
    D.guidePos = drone ? drone.pos.slice() : V.madd(P.pos, [0, -600, -1000], 1);
    D.guideDir = V.norm(V.sub(D.guidePos, P.pos));
    D.guideHint = !okBank ? '105°~160° 과뱅크로 기울여 스틱을 당겨 급하강 선회!' : '방향을 150° 이상 반전해 하방 표적기 38° 이내로 조준하십시오!';
    stepPassed = okAim;
  }
  else if (D.id === 'BFM_BREAK_TURN') {
    const hardPull = gLoad >= 4.8;
    if (hardPull) D.highGTime += dt;
    const okG = D.highGTime >= 1.8;
    const okTurn = hdgDeltaDeg >= 95 || D.cumTurnDeg >= 100;
    mkM('1) 최대 G 급선회 유지 (4.8G+)', `${D.highGTime.toFixed(1)}s (현재 ${gLoad.toFixed(1)}G)`, '1.8s', D.highGTime / 1.8, okG);
    mkM('2) 기수 방향 급전환 (95°+)', `${Math.round(Math.max(hdgDeltaDeg, D.cumTurnDeg))}°`, '95°+', Math.max(hdgDeltaDeg / 95, D.cumTurnDeg / 100), okTurn);
    D.phase = okG ? 2 : 1;
    D.phaseLabel = hardPull ? `브레이크 턴 ${gLoad.toFixed(1)}G!` : '즉시 90° 뱅크 + 풀 스틱(S)!';
    D.guideDir = V.norm([1, 0, 0]);
    D.guidePos = V.madd(P.pos, D.guideDir, 1400);
    D.guideHint = !hardPull ? '즉시 90° 뱅크 후 S키로 4.8G 이상 최대로 당겨 꺾으십시오!' : '고G 브레이크 유지! 95° 이상 급전환해 추격기 사격선을 깨십시오!';
    stepPassed = okG && okTurn;
  }
  else if (D.id === 'BFM_BARREL_ROLL_DEF') {
    if (gLoad >= 3.0 && bodyRollRateDeg > 20) D.cumRollDeg += bodyRollRateDeg * dt;
    if (pitchDeg >= 14) D.sawPitchUp = true;
    const decel = D.startSpd - D.minSpdSeen;
    const okPitch = D.sawPitchUp;
    const okRoll = D.cumRollDeg >= 300;
    const okDecel = decel >= 58;
    mkM('1) 피치업 (+15°+) & 고G 배럴 롤 (300°+)', `${Math.round(D.cumRollDeg)}° (${okPitch ? '피치OK' : Math.round(pitchDeg) + '°'})`, '300°+ & +15°', Math.min(D.cumRollDeg / 300, okPitch ? 1 : clamp(pitchDeg / 15, 0, 0.9)), okPitch && okRoll);
    mkM('2) 전진 속도 급감속 (오버슈트 유도)', `-${Math.max(0, Math.round(decel))} m/s`, '-58 m/s', decel / 58, okDecel);
    D.phase = okRoll ? 2 : 1;
    D.phaseLabel = '고G 감속 배럴 롤 수행 중';
    D.guideDir = V.norm([0.45, 0.55, 0.70]);
    D.guidePos = V.madd(P.pos, D.guideDir, 1400);
    D.guideHint = '스로틀 다운(Shift) + 브레이크(B) + S로 당기며 A/D로 300° 이상 나선 배럴 롤!';
    stepPassed = okPitch && okRoll && okDecel;
  }
  else if (D.id === 'BFM_SCISSORS') {
    if (D.revCooldown > 0) D.revCooldown -= dt;
    const sign = rollDeg >= 42 ? 1 : (rollDeg <= -42 ? -1 : 0);
    if (sign !== 0 && gLoad >= 3.3) {
      if (D.lastBankSign === 0) {
        D.lastBankSign = sign;
      } else if (sign !== D.lastBankSign && D.revCooldown <= 0) {
        D.reversals++;
        D.lastBankSign = sign;
        D.revCooldown = 0.65;
        call(W, `SCISSORS REVERSAL #${D.reversals}!`, '#7dff8a');
      }
    }
    const decel = D.startSpd - D.minSpdSeen;
    const okRev = D.reversals >= 2;
    const okDecel = decel >= 35 || spd <= 205;
    mkM('1) 3.5G+ 좌↔우 뱅크 급반전 횟수', `${D.reversals} 회 (현재 ${Math.round(rollDeg)}° / ${gLoad.toFixed(1)}G)`, '2 회+', D.reversals / 2, okRev);
    mkM('2) 감속 유지 (205m/s 이하 또는 -35m/s)', `${Math.round(spd)} m/s (-${Math.max(0, Math.round(decel))})`, '<=205 m/s', okDecel ? 1 : decel / 35, okDecel);
    D.phase = Math.min(2, D.reversals + 1);
    D.phaseLabel = `시저스 반전 ${D.reversals}/2회`;
    const wantSide = D.lastBankSign === 1 ? -1 : 1;
    D.guideDir = V.norm([wantSide * 0.85, 0.12, 0.50]);
    D.guidePos = V.madd(P.pos, D.guideDir, 1400);
    D.guideHint = D.lastBankSign === 1 ? '이제 좌측(-45° 이하)으로 급반전하며 3.5G+ 당기십시오!' : '우측(+45° 이상)으로 뱅크를 꺾고 3.5G+ 당겨 반전하십시오!';
    stepPassed = okRev && okDecel;
  }
  else if (D.id === 'BFM_DEFENSIVE_SPIRAL') {
    const inSpiral = pitchDeg <= -22 && gLoad >= 3.3;
    if (inSpiral) {
      D.spiralTurnDeg += Math.abs(bfmAngDiffDeg(curHdg, D.prevHdg)) + Math.abs((P.w && P.w[0] ? P.w[0] : 0) * R2D * dt * 0.6);
      D.highGTime += dt;
    }
    const okSpiral = D.spiralTurnDeg >= 250 || (D.cumTurnDeg >= 270 && D.highGTime >= 2.2);
    const okDrop = D.maxAltDrop >= 700;
    const okThrottle = P.thr <= 0.72 || P.sb > 0.2 || spd < D.startSpd - 20;
    mkM('1) 급강하(-25°) + 3.5G+ 나선 누적 선회', `${Math.round(Math.max(D.spiralTurnDeg, D.cumTurnDeg))}°`, '270°+', Math.max(D.spiralTurnDeg / 250, D.cumTurnDeg / 270), okSpiral);
    mkM('2) 나선 강하 고도 소모', `-${Math.max(0, Math.round(D.maxAltDrop))} m`, '-700 m', D.maxAltDrop / 700, okDrop);
    mkM('3) 감속 / 브레이크 자세 유지', okThrottle ? 'OK' : `스로틀 ${Math.round(P.thr * 100)}%`, '감속/브레이크', okThrottle ? 1 : 0.3, okThrottle);
    D.phase = okSpiral ? 2 : 1;
    D.phaseLabel = inSpiral ? '방어 나선 강하 수행 중' : '피치 -25° 이하 + 3.5G+ 연속 선회';
    D.guideDir = V.norm([0.65, -0.68, 0.34]);
    D.guidePos = V.madd(P.pos, D.guideDir, 1500);
    D.guideHint = !inSpiral ? '스로틀 감속(Shift/B) + 피치 -25° 이하 급강하하며 3.5G+ 연속 선회!' : '나선 강하 유지! 누적 270° 회전 및 고도 -700m까지 유지하십시오!';
    stepPassed = okSpiral && okDrop && okThrottle;
  }

  D.metrics = metrics;

  if (stepPassed && !D.cleared) {
    D.cleared = true;
    D.clearHoldT = 1.4;
    if (typeof beep === 'function') beep(880, 0.12, 0.05);
    call(W, `MANEUVER VERIFIED: ${course.steps[W.trainingStep].id.replace('BFM_', '')}!`, '#7dff8a');
    msg(W, `기동 검증 통과! (${W.trainingStep + 1}/${course.steps.length}) 잠시 후 다음 단계로 이동합니다.`, 3.0);
  }
  if (D.cleared) {
    D.clearHoldT -= dt;
    if (D.clearHoldT <= 0) {
      if (W.trainingStep + 1 < course.steps.length) {
        W.trainingStep++;
        setupBfmDrillStep(W, W.trainingStep);
        call(W, `NEXT DRILL [${W.trainingStep + 1}/${course.steps.length}]`, '#ffd24a');
      } else {
        if (typeof markTrainingCourseCleared === 'function') markTrainingCourseCleared(W.trainingKey);
        W.over = 'CLEAR'; W.phase = 'CLEAR';
        call(W, `${course.code || 'BFM'} COURSE COMPLETE!`, '#7dff8a');
        msg(W, `${course.title} 전 단계 실습 수료 완료!`, 6);
      }
    }
  }
}

function stepTrainingWorld(W, dt) {
  if (!W || !W.isTraining) return;
  const P = W.player, cKey = W.trainingKey;
  W.god = true; P.hp = P.ac.hp; P.fuel = P.ac.fuelLb;
  if (P.st.cm < 15) P.st.cm = 30;
  if (typeof P.st.flare === 'number' && P.st.flare < 15) P.st.flare = 30;
  if (typeof P.st.chaff === 'number' && P.st.chaff < 15) P.st.chaff = 30;
  if (P.cmReady) P.cmReady.fill(0);

  if (W.trainingCourse && W.trainingCourse.isBfmCourse) {
    stepBfmTrainingCourse(W, dt);
    return;
  }

  // [대함 미사일 훈련 안전장치 & 미사일 시점 카메라 제어]
  if (W.ashmCamActive) {
    P.pos[1] = 10000;
    P.vel = [0, 0, 220];
    P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
    const aliveAshms = (W.ashms || []).filter((m) => m.alive);
    if (aliveAshms.length > 0) {
      W.ashmCamTarget = aliveAshms[aliveAshms.length - 1];
      W.ashmCamLastPos = W.ashmCamTarget.pos.slice();
      W.ashmCamLastDir = V.norm(W.ashmCamTarget.vel);
      for (const m of aliveAshms) {
        const ship = W.ground.find((g) => g.alive && g.kind === 'ship');
        if (m.forceCiwsIntercept && ship && V.dist(m.pos, ship.pos) < 1350) {
          m.alive = false;
          W.fx.push({ type: 'boom', pos: m.pos.slice(), t: 0, big: false });
          call(W, 'SINGLE MISSILE INTERCEPTED BY CIWS!', '#ff6a5a');
          msg(W, '[관찰 완료] 1발만 단독 발사하면 적함의 CIWS 탄막이 화력을 집중해 공중에서 요격합니다!', 6);
        }
      }
    } else {
      W.ashmCamHoldT = (W.ashmCamHoldT || 0) + dt;
      if (W.ashmCamHoldT > 2.2) {
        W.ashmCamActive = false;
        if (cKey === 'T3_ASHM_FLEET' && W.trainingStep === 0) {
          W.trainingStep = 1;
          P.st.ashm = 6;
          call(W, 'STEP 2: FIRE 2-MISSILE SALVO!', '#ffd24a');
          msg(W, '2단계: 이제 9번 대함 미사일을 연속으로 2발 발사(살보)하여 CIWS 방공망을 돌파하십시오!', 6);
        }
      }
    }
  }

  // 코스별 단계 진행 및 탄약 자동 보충
  if (cKey === 'T2_AG_SEAD') {
    if (P.st.bomb <= 0) { P.st.bomb = 4; P.bombArms = [0.6, 0.6, 0.2, 0.2]; }
    if (P.st.agm <= 0) P.st.agm = 4;
    if (P.st.kh31p <= 0) P.st.kh31p = 4;
    const tgt1 = W.trainingTgtBomb || W.ground[0];
    let tgt2 = W.trainingTgtAgm || W.ground[1];
    const hfLen = Math.hypot(P.f[0], P.f[2]);
    const hf = hfLen > 0.05 ? [P.f[0] / hfLen, 0, P.f[2] / hfLen] : [0, 0, 1];
    if (W.trainingStep === 0 && tgt1 && !tgt1.alive) {
      W.trainingStep = 1;
      P.wsel = 6;
      setActiveSlotWeapon(P, 6, 'AGM');
      P.armTgt = null;
      // 1단계 도중 실수로 2번 표적이 먼저 파괴된 경우 전방 9.5km에 새 표적 재배치
      if (!tgt2 || !tgt2.alive) {
        const ax = P.pos[0] + hf[0] * 9500, az = P.pos[2] + hf[2] * 9500;
        tgt2 = mkGround('aag', ax, az, { name: '정밀 표적 #2 (AGM-65용 · 재배치)', burstT: 0, pauseT: 999, gunAcc: 0 });
        W.trainingTgtAgm = tgt2;
        W.ground.push(tgt2);
      }
      call(W, 'STEP 1 CLEAR — SELECT [6] AGM-65', '#7dff8a');
      msg(W, '1단계 통과! 6번(AGM-65 매버릭)이 활성화되었습니다. 전방 두 번째 지상 표적을 조준해 발사하십시오. (6번 재입력 시 Kh-31P 전환 가능)', 5.5);
    } else if (W.trainingStep === 1 && tgt2 && !tgt2.alive) {
      W.trainingStep = 2;
      P.wsel = 6;
      setActiveSlotWeapon(P, 6, 'KH31P');
      P.agmPt = null; P.agmDist = null;
      // 플레이어 현재 수평 전방 13.5km 지점에 적 SAM 포대 소환
      const sx = P.pos[0] + hf[0] * 13500, sz = P.pos[2] + hf[2] * 13500;
      const sam = mkGround('sam', sx, sz, { name: '적 방공 레이더 SAM', state: 'LOCK', lockT: 0, stock: 10, reloadT: 4, rtick: 0, blockT: 0, zeroT: 0, lost: 0 });
      W.trainingSam = sam;
      W.ground.push(sam);
      call(W, 'STEP 2 CLEAR — FIRE [6] Kh-31P ARM AT LOCKING SAM!', '#ffd24a');
      msg(W, '2단계 통과! 전방 13.5km에 적 SAM 포대가 출현해 락온 중입니다. 6번(Kh-31P 대레이더 미사일)로 역추적 파괴하십시오!', 6);
    } else if (W.trainingStep === 2 && W.trainingSam && !W.trainingSam.alive) {
      if (typeof markTrainingCourseCleared === 'function') markTrainingCourseCleared(cKey);
      W.over = 'CLEAR'; W.phase = 'CLEAR';
      call(W, 'TRAINING 1 COMPLETE!', '#7dff8a');
    }
  } else if (cKey === 'T3_ASHM_FLEET') {
    if (P.st.ashm <= 0 && !W.ashmCamActive) P.st.ashm = 6;
    for (const s of W.ground) if (s.alive && s.kind === 'ship') stepShipDefense(W, s, dt);
    const ddg = W.ground[0];
    if (W.trainingStep === 1 && ddg && !ddg.alive && !W.ashmCamActive) {
      W.trainingStep = 2;
      P.pos = [0, 1800, 0]; P.vel = [0, 0, 230];
      P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0];
      const cg = {
        id: ++_id, kind: 'ship', shipType: 'cg', name: '스푸트니크급 방공순양함',
        side: 1, alive: true, hp: 1500, hpMax: 1500, radius: 45,
        pos: [0, 0, 16000], vel: [0, 0, 0], state: 'LOCK', samTgt: P,
        reloadT: 999, stock: 0, samBurstLeft: 0, essmStock: 0, essmBurstLeft: 0, ciwsAmmo: 0
      };
      W.ground.push(cg);
      const dir = V.norm(V.sub(P.pos, [0, 20, 16000]));
      W.sams.push({
        id: ++_id, site: cg, w: WPN.shipSam, tgt: P, orig: P,
        pos: [0, 25, 16000], vel: V.mul(dir, 340),
        t: 0, tick: 0.1, alive: true, lost: false, active: true, radiating: true, supT: 0, zeroP: 0, trail: [], la: 0
      });
      call(W, 'STEP 3: EVADE INCOMING SM-2ER (NOTCH 90° + CHAFF [F])', '#ff5a5a');
      msg(W, '2발 살보로 구축함 격침 확인! 이제 날아오는 장거리 SM-2ER을 해수면 초저공 하강 또는 90° 노칭 + F키(채프)로 회피하십시오!', 6);
    } else if (W.trainingStep === 2 && W.sams.every((s) => !s.alive || s.lost)) {
      if (typeof markTrainingCourseCleared === 'function') markTrainingCourseCleared(cKey);
      W.over = 'CLEAR'; W.phase = 'CLEAR';
      call(W, 'TRAINING 2 COMPLETE!', '#7dff8a');
    }
  } else if (cKey === 'T4_MULTI_BVR') {
    if (P.st.aim120 <= 0) P.st.aim120 = 8;
    // 연습 표적기가 훈련 공역에서 과도하게 이탈(34km 초과)하면 플레이어 측으로 완만하게 복귀 선회
    for (const b of (W.bombers || [])) {
      if (!b.alive) continue;
      const dToP = V.dist(b.pos, P.pos);
      if (dToP > 34000) {
        const toP = V.norm([P.pos[0] - b.pos[0], 0, P.pos[2] - b.pos[2]]);
        const spdB = Math.max(170, V.len(b.vel));
        b.f = V.norm(V.add(V.mul(b.f, 0.94), V.mul(toP, 0.06)));
        b.u = [0, 1, 0];
        b.r = V.norm(V.cross(b.u, b.f));
        b.vel = V.mul(b.f, spdB);
      }
    }
    const twsCnt = Object.values(P.radar.tracks || {}).filter((t) => t.tws && t.e.alive).length;
    const sttCnt = (P.radar.sttSet || []).length;
    if (W.trainingStep === 0 && (twsCnt >= 2 || sttCnt >= 2)) {
      W.trainingStep = 1;
      call(W, 'MULTI-LOCK CONFIRMED — FIRE AIM-120 AT ALL TARGETS!', '#7dff8a');
    } else if (W.trainingStep >= 1 && W.bombers.every((b) => !b.alive)) {
      if (typeof markTrainingCourseCleared === 'function') markTrainingCourseCleared(cKey);
      W.over = 'CLEAR'; W.phase = 'CLEAR';
      call(W, 'TRAINING 3 COMPLETE!', '#7dff8a');
    }
  } else if (cKey === 'T5_CANYON_BOMB') {
    if (P.st.bomb <= 0) { P.st.bomb = 6; P.bombArms = [0.6, 0.6, 0.4, 0.4, 0.2, 0.2]; }
    if (P.st.agm <= 0) P.st.agm = 4;
    if (W.trainingStep === 0 && P.pos[2] >= MISSION4.totalDist - 2500) {
      W.trainingStep = 1;
      call(W, 'BASIN REACHED — DESTROY SILO WITHOUT HITTING ALLIED TANKS!', '#ffd24a');
    }
    if (W.friendlyLost > 0) {
      W.friendlyLost = 0;
      for (const a of W.allies) { a.alive = true; a.hp = 1; }
      if (W.silo) { W.silo.alive = true; W.silo.hp = W.silo.hpMax; }
      call(W, 'FRIENDLY FIRE DETECTED — TARGET RESET! AIM CAREFULLY!', '#ff5a5a');
      msg(W, '아군 전차 오폭 발생! 아군 전차와 사일로가 리셋되었습니다. 아군 전차를 피해서 사일로만 정확히 타격하십시오!', 5);
    } else if (W.silo && !W.silo.alive) {
      if (typeof markTrainingCourseCleared === 'function') markTrainingCourseCleared(cKey);
      W.over = 'CLEAR'; W.phase = 'CLEAR';
      call(W, 'TRAINING 4 COMPLETE!', '#7dff8a');
    }
  } else if (cKey === 'TS_STEALTH') {
    if (P.st.sdb <= 0) P.st.sdb = 8;
    if (P.st.aim120 <= 0) P.st.aim120 = 6;
    if (P.st.aim9 <= 0) P.st.aim9 = 4;
    const sam = W.ground[0];
    if (W.trainingStep === 0 && sam && V.dist(P.pos, sam.pos) <= 12000) {
      W.trainingStep = 1;
      call(W, 'STEALTH VERIFIED — NOW FIRE [5] SDB TO OBSERVE 2.0s BAY EXPOSURE!', '#ffd24a');
    } else if (W.trainingStep === 1 && P.bayOpenT > 0) {
      W._sawBayOpen = true;
      if (sam && sam.alive) { sam.state = 'LOCK'; }
    } else if (W.trainingStep === 1 && W._sawBayOpen && !(P.bayOpenT > 0)) {
      W.trainingStep = 2;
      if (sam) sam.alive = false;
      const e = mkEscort('16', [P.pos[0], P.pos[1] + 200, P.pos[2] + 9500], 1, [0, 0, -1]);
      e.ace = 'su57'; e.code = '57'; e.callsign = 'STEALTH DRONE (Su-57)';
      e.stealthLock = 2500; e.hp = e.hpMax = 100; e.st = { aim120: 0, aim7: 0, aim9: 0, gun: 0, cm: 0 };
      W.escorts.push(e);
      P.wsel = 2;
      call(W, 'STEALTH RESTORED! PRESS [I] FOR IRST MODE & SPLASH THE Su-57!', '#7dff8a');
    } else if (W.trainingStep === 2 && W.escorts.every((e) => !e.alive)) {
      if (typeof markTrainingCourseCleared === 'function') markTrainingCourseCleared(cKey);
      W.over = 'CLEAR'; W.phase = 'CLEAR';
      call(W, 'STEALTH SPECIAL TRAINING COMPLETE!', '#7dff8a');
    }
  }
}

function isAc130GunnerMode(P) {
  return !!(P && P.alive && P.isAc130 && (P.wsel === 2 || P.wsel === 3 || P.wsel === 5));
}

function getAc130MountBasis(P) {
  const depDeg = (typeof AC130_WEAPONS_SPEC !== 'undefined' && AC130_WEAPONS_SPEC.mountDepressionDeg != null)
    ? AC130_WEAPONS_SPEC.mountDepressionDeg : 22;
  const dep = depDeg * D2R;
  const port = V.mul(P.r, -1); // 좌현 방향 (-P.r)
  const cosD = Math.cos(dep), sinD = Math.sin(dep);
  // 좌현에서 아래쪽(-P.u)으로 dep만큼 숙인 벡터가 포가의 정면 중심축(bF)
  const bF = V.norm(V.add(V.mul(port, cosD), V.mul(P.u, -sinD)));
  const bU = V.norm(V.add(V.mul(port, sinD), V.mul(P.u, cosD)));
  const bR = P.f; // 포수 화면 오른쪽 = 기수 전방(+P.f)
  return { bF, bR, bU };
}

function initAc130Turret(P) {
  if (!P || !P.isAc130) return null;
  if (!P.ac130Turret) {
    const { bF } = getAc130MountBasis(P);
    P.ac130Turret = {
      curYaw: 0,
      curPitch: -4 * D2R,    // 하향 포가 중심축에서 추가로 살짝 아래 지면 지향
      cmdYaw: 0,
      cmdPitch: -4 * D2R,
      aimDir: bF.slice(),
      assistTgt: null,
      leadSolutions: [],
      firing: false,
      firingHoldT: 0,
      gun20Acc: 0,
    };
  }
  return P.ac130Turret;
}

function ac130AnglesToDir(P, yaw, pitch) {
  const { bF, bR, bU } = getAc130MountBasis(P);
  const cosP = Math.cos(pitch), sinP = Math.sin(pitch);
  const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
  return V.norm(V.add(V.add(V.mul(bF, cosP * cosY), V.mul(bR, cosP * sinY)), V.mul(bU, sinP)));
}

function dirToAc130Angles(P, dir) {
  const { bF, bR, bU } = getAc130MountBasis(P);
  const x = V.dot(dir, bR);
  const y = V.dot(dir, bU);
  const z = Math.max(1e-5, V.dot(dir, bF));
  return { yaw: Math.atan2(x, z), pitch: Math.asin(clamp(y, -1, 1)) };
}

function getAc130MuzzlePos(P, zOffset) {
  initAc130Turret(P);
  const sideOff = (typeof AC130_WEAPONS_SPEC !== 'undefined' && AC130_WEAPONS_SPEC.sideOffset) || -2.6;
  return V.add(P.pos, V.add(V.mul(P.r, sideOff), V.add(V.mul(P.u, -0.8), V.mul(P.f, zOffset || 0))));
}

function getAc130AimDir(W, P) {
  const tr = initAc130Turret(P);
  return (tr && tr.aimDir) ? tr.aimDir : getAc130MountBasis(P).bF;
}

function toggleAc130ShellMode(W, P) {
  if (!P || !P.alive || !P.isAc130) return false;
  P.c105Mode = (P.c105Mode === 'HEAT') ? 'HE' : 'HEAT';
  const S = AC130_WEAPONS_SPEC.m102_105mm;
  const sh = (S.shells && S.shells[P.c105Mode]) || S;
  call(W, `105MM AMMO: ${sh.name}`, sh.col || '#ffd24a');
  msg(W, `105mm 탄종 전환 → [${sh.name}]: ${sh.desc}`, 3.5);
  return true;
}

function fireAc130Cannon105(W, P) {
  const S = AC130_WEAPONS_SPEC.m102_105mm;
  const modeKey = P.c105Mode || 'HE';
  const sh = (S.shells && S.shells[modeKey]) || S;
  const tr = initAc130Turret(P);
  if (P.c105ReloadT > 0) {
    msg(W, `${sh.name} 장전 중 (${P.c105ReloadT.toFixed(1)}s 남음)`, 1.2);
    return false;
  }
  if ((P.st.c105 || 0) <= 0) {
    msg(W, `${S.name} 탄약 소진 (0/${S.ammo})`, 1.5);
    return false;
  }
  P.st.c105--;
  P.c105ReloadT = S.reloadT; // 12초 장전
  tr.firing = true;
  tr.firingHoldT = Math.max(tr.firingHoldT || 0, 3.5);
  const aimDir = getAc130AimDir(W, P);
  const dir = V.norm(V.add(aimDir, [rsym(S.spread), rsym(S.spread), rsym(S.spread)]));
  const muzPos = getAc130MuzzlePos(P, -1.8);
  W.fx.push({ type: 'boom', pos: muzPos.slice(), t: 1.55, big: false });
  W.bullets.push({
    pos: muzPos,
    vel: V.madd(P.vel, dir, S.muzzle),
    t: 0, life: S.life, side: 0,
    dmg: sh.dmg, splashR: sh.splashR, splashDmg: sh.splashDmg,
    isAc130Shell: '105mm', shellMode: modeKey, src: sh.name,
    owner: P, ownerId: P.id, alive: true,
  });
  if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++;
  call(W, `105MM [${modeKey}] FIRED! (RELOAD ${S.reloadT}s)`, sh.col || '#ff9a3c');
  return true;
}

function fireAc130Bofors40Single(W, P) {
  const S = AC130_WEAPONS_SPEC.bofors_40mm;
  const tr = initAc130Turret(P);
  if (P.c40ReloadT > 0 || (P.st.c40 || 0) <= 0) return false;
  if (P.c40Clip == null) P.c40Clip = S.clipSize;
  if (P.c40Clip <= 0) {
    P.c40ReloadT = S.reloadT;
    return false;
  }
  P.st.c40--;
  P.c40Clip--;
  tr.firing = true;
  tr.firingHoldT = Math.max(tr.firingHoldT || 0, 2.8);
  const aimDir = getAc130AimDir(W, P);
  const dir = V.norm(V.add(aimDir, [rsym(S.spread), rsym(S.spread), rsym(S.spread)]));
  const muzPos = getAc130MuzzlePos(P, 1.2);
  W.bullets.push({
    pos: muzPos,
    vel: V.madd(P.vel, dir, S.muzzle),
    t: 0, life: S.life, side: 0,
    dmg: S.dmg, splashR: S.splashR, splashDmg: S.splashDmg,
    isAc130Shell: '40mm', src: S.name,
    owner: P, ownerId: P.id, alive: true,
  });
  if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++;
  if (P.c40Clip <= 0 && P.st.c40 > 0) {
    P.c40ReloadT = S.reloadT; // 5발 클립 소진 시 5초 탄창 장전
    call(W, `40MM CLIP RELOADING (${S.reloadT}s)`, '#ffd24a');
  }
  return true;
}

function stepAc130WeaponsAndAutoDefense(W, P, inp, dt) {
  if (!P || !P.alive || !P.isAc130) return inp;
  const tr = initAc130Turret(P);
  const SPEC = AC130_WEAPONS_SPEC;
  const maxArcRad = (SPEC.halfArcDeg || 50) * D2R;

  // 1) 105mm (12초 장전) & 40mm (5발 클립 후 5초 장전) 쿨다운 업데이트
  if (P.c105ReloadT > 0) {
    P.c105ReloadT = Math.max(0, P.c105ReloadT - dt);
    if (P.c105ReloadT === 0 && (P.st.c105 || 0) > 0) {
      call(W, `105MM HOWITZER READY (${P.st.c105})`, '#7dff8a');
    }
  }
  if (P.c40ReloadT > 0) {
    P.c40ReloadT = Math.max(0, P.c40ReloadT - dt);
    if (P.c40ReloadT === 0 && (P.st.c40 || 0) > 0) {
      P.c40Clip = Math.min(SPEC.bofors_40mm.clipSize, P.st.c40);
      call(W, `40MM BOFORS CLIP LOADED (${P.c40Clip}/5)`, '#7dff8a');
    }
  }
  if (tr.firingHoldT > 0) tr.firingHoldT = Math.max(0, tr.firingHoldT - dt);

  const inGunnerMode = isAc130GunnerMode(P);
  const turretPos = getAc130MuzzlePos(P, 0);
  const { bF } = getAc130MountBasis(P); // 좌현 하향(-22°) 포가 중심축
  const curMuzzle = P.wsel === 2 ? SPEC.m102_105mm.muzzle : P.wsel === 3 ? SPEC.bofors_40mm.muzzle : SPEC.m61_20mm_he.muzzle;

  // 2) 좌현 하향 포각(반각 50°, 총 100°) 내 지상/함선/공중/보스 표적 리드선 계산 및 포신 회전(초당 95°) 업데이트
  tr.leadSolutions = [];
  tr.assistTgt = null;
  tr.firing = false;

  if (inGunnerMode) {
    const pool = [
      ...(W.ground || []),
      ...(W.escorts || []),
      ...(W.bombers || []),
      ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []),
      ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []),
      ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []),
    ];
    for (const e of pool) {
      if (!e || !e.alive || e.friendly) continue;
      const rel = V.sub(e.pos, turretPos);
      const d = V.len(rel);
      if (d > SPEC.maxRange || d < 20) continue;
      const rv = V.sub(e.vel || ZERO, P.vel || ZERO);
      let tof = d / curMuzzle, aimRel = rel;
      for (let i = 0; i < 4; i++) {
        aimRel = [rel[0] + rv[0] * tof, rel[1] + rv[1] * tof + 0.5 * G0 * tof * tof, rel[2] + rv[2] * tof];
        tof = V.len(aimRel) / curMuzzle;
      }
      const leadWorld = V.add(turretPos, aimRel);
      const leadDir = V.norm(aimRel);
      const angFromMount = V.angle(bF, leadDir);
      const rawAngFromMount = V.angle(bF, rel);
      if (rawAngFromMount <= maxArcRad * 1.22 || angFromMount <= maxArcRad) {
        const leadAngs = dirToAc130Angles(P, leadDir);
        tr.leadSolutions.push({
          e, d, tof, leadWorld, leadDir,
          leadYaw: leadAngs.yaw, leadPitch: leadAngs.pitch,
          inArc: angFromMount <= maxArcRad,
          inRange: d <= SPEC.maxRange,
          isAir: e.kind === 'escort' || e.kind === 'bomber',
        });
      }
    }

    // 키보드(WASD/화살표) 및 마우스 조준 입력 반영
    const keyRate = (SPEC.slewRateDeg || 95) * 1.05 * D2R;
    const dYawKey = (inp.turretYaw || 0) * keyRate * dt;
    const dPitchKey = (inp.turretPitch || 0) * keyRate * dt;
    tr.cmdYaw = clamp(tr.cmdYaw + dYawKey, -maxArcRad, maxArcRad);
    tr.cmdPitch = clamp(tr.cmdPitch + dPitchKey, -maxArcRad, maxArcRad);
    const cmdHyp = Math.hypot(tr.cmdYaw, tr.cmdPitch);
    if (cmdHyp > maxArcRad) {
      tr.cmdYaw *= maxArcRad / cmdHyp;
      tr.cmdPitch *= maxArcRad / cmdHyp;
    }

    let wantYaw = tr.cmdYaw;
    let wantPitch = tr.cmdPitch;

    // 수동 조준 미세 자석 보정(Soft Aim-Assist)
    const assistRad = (SPEC.assistConeDeg || 4.0) * D2R;
    let bestSol = null, bestErr = assistRad;
    for (const sol of tr.leadSolutions) {
      if (!sol.inArc || !sol.inRange) continue;
      const err = Math.hypot(sol.leadYaw - tr.cmdYaw, sol.leadPitch - tr.cmdPitch);
      if (err < bestErr) { bestErr = err; bestSol = sol; }
    }
    if (bestSol) {
      tr.assistTgt = bestSol.e;
      const pull = (1 - bestErr / assistRad) * (SPEC.assistStrength || 0.42);
      wantYaw = tr.cmdYaw + (bestSol.leadYaw - tr.cmdYaw) * pull;
      wantPitch = tr.cmdPitch + (bestSol.leadPitch - tr.cmdPitch) * pull;
      tr.cmdYaw += (bestSol.leadYaw - tr.cmdYaw) * Math.min(1, 2.0 * pull * dt);
      tr.cmdPitch += (bestSol.leadPitch - tr.cmdPitch) * Math.min(1, 2.0 * pull * dt);
    }

    // 포신 회전 속도 제한(초당 95°)으로 실제 포신 각도(curYaw, curPitch) 수렴
    const maxStep = (SPEC.slewRateDeg || 95) * D2R * dt;
    const dy = wantYaw - tr.curYaw, dp = wantPitch - tr.curPitch;
    const distAng = Math.hypot(dy, dp);
    if (distAng <= maxStep || distAng < 1e-6) {
      tr.curYaw = wantYaw;
      tr.curPitch = wantPitch;
    } else {
      tr.curYaw += (dy / distAng) * maxStep;
      tr.curPitch += (dp / distAng) * maxStep;
    }
    tr.aimDir = ac130AnglesToDir(P, tr.curYaw, tr.curPitch);

    // 플레이어가 포수 조준선으로 특정 타겟(assistTgt)을 노리고 사격하거나, 아직 TGP 타겟이 없을 때 해당 타겟을 TGP 선회 타겟으로 자동 동기화!
    const triggerHeld = !!(inp.turretFire || inp.gun);
    if (tr.assistTgt && tr.assistTgt.alive && (triggerHeld || !P.tgpTgt || !P.tgpTgt.alive)) {
      P.tgpTgt = tr.assistTgt;
      P.tgpPt = tr.assistTgt.pos.slice();
      P.tgpMode = 'POINT';
    }
    // 3) 무장 사격 처리 (2번=105mm, 3번=40mm 5발 클립, 5번=20mm 풀연사 고폭탄)
    if (triggerHeld) {
      tr.firingHoldT = Math.max(tr.firingHoldT || 0, 2.2);
      if (P.wsel === 2) {
        if (P.c105ReloadT <= 0 && (P.st.c105 || 0) > 0) fireAc130Cannon105(W, P);
      } else if (P.wsel === 3) {
        if (P.c40ReloadT <= 0 && (P.st.c40 || 0) > 0) {
          const S40 = SPEC.bofors_40mm;
          P.c40Acc = (P.c40Acc || 0) + S40.rate * dt;
          while (P.c40Acc >= 1 && P.c40ReloadT <= 0 && (P.st.c40 || 0) > 0) {
            P.c40Acc -= 1;
            fireAc130Bofors40Single(W, P);
          }
        }
      } else if (P.wsel === 5) {
        const S20 = SPEC.m61_20mm_he;
        if ((P.st.gun || 0) > 0) {
          tr.firing = true;
          tr.gun20Acc = (tr.gun20Acc || 0) + S20.rate * dt;
          const muz20 = getAc130MuzzlePos(P, 3.6);
          while (tr.gun20Acc >= 1 && P.st.gun > 0) {
            tr.gun20Acc -= 1;
            P.st.gun--;
            const dir = V.norm(V.add(tr.aimDir, [rsym(S20.spread), rsym(S20.spread), rsym(S20.spread)]));
            W.bullets.push({
              pos: muz20.slice(),
              vel: V.madd(P.vel, dir, S20.muzzle),
              t: 0, life: S20.life, side: 0,
              dmg: S20.dmg, splashR: S20.splashR, splashDmg: S20.splashDmg,
              isAc130Shell: '20mm', src: S20.name,
              owner: P, ownerId: P.id, alive: true,
            });
          }
        }
      }
    } else {
      P.c40Acc = 0;
      tr.gun20Acc = 0;
    }
  } else {
    tr.aimDir = ac130AnglesToDir(P, tr.curYaw, tr.curPitch);
    P.c40Acc = 0;
    tr.gun20Acc = 0;
  }

  // 4) 1번(직접 조종 모드)이거나 지상일 때는 플레이어가 직접 기체를 조종!
  //    2/3/5번(포수 무장 사용 모드)일 때는 AI가 좌현 포가 지면을 향하도록 좌측 롤링(뱅크) + 피치 당김으로 선회 비행(Pylon Turn) 및 미사일 자동 방어 수행!
  if (!inGunnerMode || P.onGround) {
    P.ac130AutoMode = '';
    P.ac130AutoEvadeT = 0;
    return inp;
  }

  P.ac130AutoEvadeT = 1.0;

  // 나를 추격 중인 가장 가까운 위협 미사일 탐색 (공대공 IR/레이더 미사일 + 지대공/함대공 SAM)
  let threatMsl = null, threatType = null, minD = Infinity;
  for (const m of (W.missiles || [])) {
    if (!m.alive || m.lost || (m.tgt !== P && m.orig !== P)) continue;
    const d = V.dist(m.pos, P.pos);
    if (d < 14000 && d < minD) {
      minD = d; threatMsl = m;
      threatType = (m.w && m.w.seek === 'IR') ? 'IR' : 'RADAR';
    }
  }
  for (const s of (W.sams || [])) {
    if (!s.alive || s.lost || (s.tgt !== P && s.orig !== P)) continue;
    const d = V.dist(s.pos, P.pos);
    if (d < 18000 && d < minD) {
      minD = d; threatMsl = s;
      threatType = 'RADAR';
    }
  }
  let lockSourcePos = null;
  if (!threatMsl) {
    for (const g of (W.ground || [])) {
      if (g.alive && isEmitterLockingPlayer(W, g, P)) {
        const d = V.dist(g.pos, P.pos);
        if (d < minD) { minD = d; lockSourcePos = g.pos; threatType = 'RADAR_LOCK'; }
      }
    }
  }

  const curPitch = Math.asin(clamp(P.f[1], -1, 1));
  // curBank > 0 이면 우익(P.r)이 위로 들리고 좌현(-P.r, 화포 장착면)이 지면 쪽으로 내려간 좌선회 뱅크 상태!
  const curBank = Math.atan2(P.r[1], P.u[1]);
  const groundH = Math.max(0, terrainH(P.pos[0], P.pos[2]));
  const agl = P.pos[1] - groundH;

  // 현재 TGP(타게팅 포드) 또는 포수 조준선으로 노리고 있는 핵심 타겟(orbitTgtPt) 결정
  let orbitTgt = (P.tgpTgt && P.tgpTgt.alive) ? P.tgpTgt : ((tr.assistTgt && tr.assistTgt.alive) ? tr.assistTgt : null);
  if (!orbitTgt && !P.tgpPt) {
    // 아직 찍은 타겟이 없으면 사거리(22km) 내 가장 가까운 적 지상/함선/보스/공중 표적을 자동으로 TGP에 포착
    const autoPool = typeof getTgpTargetPool === 'function' ? getTgpTargetPool(W, P) : (W.ground || []);
    let bestE = null, bestD = 22000;
    for (const e of autoPool) {
      if (!e || !e.alive || e.friendly) continue;
      const d = V.dist(e.pos, P.pos);
      if (d < bestD) { bestD = d; bestE = e; }
    }
    if (bestE) {
      orbitTgt = bestE;
      P.tgpTgt = bestE;
      P.tgpPt = bestE.pos.slice();
      P.tgpMode = 'POINT';
    }
  }
  const orbitTgtPt = orbitTgt
    ? orbitTgt.pos.slice()
    : (P.tgpPt ? P.tgpPt.slice() : (P.kh29Pt ? P.kh29Pt.slice() : null));
  const orbitTgtName = orbitTgt
    ? (orbitTgt.callsign || orbitTgt.name || (orbitTgt.kind || 'TGT').toUpperCase())
    : (P.tgpPt ? 'TGP AREA' : (P.kh29Pt ? 'MAP PIN' : ''));
  tr.orbitTgtPt = orbitTgtPt;
  tr.orbitTgtName = orbitTgtName;

  if (threatMsl || lockSourcePos) {
    const tPos = threatMsl ? threatMsl.pos : lockSourcePos;
    const toThreat = V.sub(tPos, P.pos);
    const hThreat = V.norm([toThreat[0], 0, toThreat[2]]);
    const hFwd = V.norm([P.f[0], 0, P.f[2]]);

    // 위협 미사일 접근 시 2초 쿨타임 고속 기만체(채프·플레어) 자동 사출!
    if (threatMsl && minD <= 8500 && P.st.cm > 0) {
      dropCM(W, P, 3);
    }

    if (threatType === 'RADAR' || threatType === 'RADAR_LOCK') {
      // [최우선 순위 — 레이더 미사일 / 락온 회피]: 위협 방위와 90° 직교하는 방향(3시/9시 노칭)으로 기수를 꺾되,
      // 두 노칭 방향(n1, n2) 중 가능한 한 TGP 타겟(orbitTgtPt)이 좌현(-P.r) 쪽에 놓이는 방향을 우선 선택하고 좌측 뱅크를 유지!
      P.ac130AutoMode = `AI NOTCHING (90°) + CHAFF [EVADE PRIORITY${orbitTgtName ? ' · TGP:' + orbitTgtName : ''}]`;
      const n1 = [-hThreat[2], 0, hThreat[0]];
      const n2 = [hThreat[2], 0, -hThreat[0]];
      let notchDir = V.dot(hFwd, n1) >= V.dot(hFwd, n2) ? n1 : n2;
      if (orbitTgtPt) {
        const toT = V.norm([orbitTgtPt[0] - P.pos[0], 0, orbitTgtPt[2] - P.pos[2]]);
        const port1 = [-n1[2], 0, n1[0]], port2 = [-n2[2], 0, n2[0]];
        const score1 = V.dot(hFwd, n1) + V.dot(port1, toT) * 0.65;
        const score2 = V.dot(hFwd, n2) + V.dot(port2, toT) * 0.65;
        notchDir = score1 >= score2 ? n1 : n2;
      }
      const crossY = hFwd[0] * notchDir[2] - hFwd[2] * notchDir[0];
      const headErr = Math.acos(clamp(V.dot(hFwd, notchDir), -1, 1));
      const turnSign = crossY >= 0 ? -1 : 1;

      const wantBank = headErr > 8 * D2R ? (-turnSign * 44 * D2R) : (32 * D2R);
      const weavePitch = agl < 550 ? 10 * D2R : (3 * D2R + Math.cos(P.t * 2.5) * 6 * D2R);
      return Object.assign({}, inp, {
        thr: 1.0,
        roll: clamp((curBank - wantBank) * 2.8, -1, 1),
        pitch: clamp((weavePitch - curPitch) * 3.2 + 0.38, -0.75, 0.90),
        yaw: clamp(turnSign * 0.45, -1, 1),
        gun: false,
      });
    } else {
      // [최우선 순위 — IR 미사일 회피]: 전방위 360° DIRCM 자동 조사 + 플레어 사출 + 좌현 하향 뱅크를 유지한 채 피치·롤 파동 회피 선회!
      P.ac130AutoMode = `AI 360° DIRCM + FLARE [EVADE PRIORITY${orbitTgtName ? ' · TGP:' + orbitTgtName : ''}]`;
      const jinkBank = (30 + Math.sin(P.t * 3.6) * 14) * D2R; // 좌현이 계속 지면을 향하도록 +16° ~ +44° 범위에서 롤링 회피
      const jinkPitch = agl < 550 ? 11 * D2R : (2 * D2R + Math.cos(P.t * 3.2) * 7 * D2R);
      return Object.assign({}, inp, {
        thr: 1.0,
        roll: clamp((curBank - jinkBank) * 3.0, -1, 1),
        pitch: clamp((jinkPitch - curPitch) * 3.2 + 0.36, -0.75, 0.90),
        yaw: Math.sin(P.t * 3.0) * 0.35,
        gun: false,
      });
    }
  }

  // [평상시 및 사격 중: TGP 타겟 중심 포각 유지 파일런 턴 선회 (Target-Centric Pylon Turn Orbit)]:
  // - 플레이어가 TGP(T/L키)나 포수 조준선으로 노리고 있는 타겟(orbitTgtPt)이 항상 좌현 화포의 포각(반각 50°, 하향 -22° 포가) 중심에 들어오도록
  //   기체의 좌선회 궤도 반경, 롤링(뱅크각), 피치 당김(pitch pull), 요잉(yaw)을 실시간 폐루프(Closed-Loop) 제어한다!
  const isFiringNow = tr.firing || (tr.firingHoldT > 0) || !!(inp.turretFire || inp.gun);
  const depDeg = (SPEC.mountDepressionDeg != null ? SPEC.mountDepressionDeg : 22);
  const hFwd = V.norm([P.f[0], 0, P.f[2]]) || [0, 0, 1];
  const hPort = [-hFwd[2], 0, hFwd[0]]; // 기수 기준 9시 방향(좌현 수평 벡터)

  let wantBankDeg = (SPEC.pylonBankDeg || 28) + (isFiringNow ? 5 : 0) + clamp((-tr.curPitch * R2D) * 0.22, -4, 8);
  let targetAgl = 1150;
  let turnPitchPull = 0.28 + (isFiringNow ? 0.08 : 0);
  let yawCmd = -0.18 - (isFiringNow ? 0.06 : 0);
  let arcStatusTag = '';

  if (orbitTgtPt) {
    const dx = orbitTgtPt[0] - P.pos[0], dz = orbitTgtPt[2] - P.pos[2];
    const horizD = Math.hypot(dx, dz) || 1;
    const toTgtH = [dx / horizD, 0, dz / horizD];
    const altAboveTgt = Math.max(250, P.pos[1] - orbitTgtPt[1]);

    // 타겟 고도 기준 최적 사격 고도(타겟 위 1,100m ~ 1,250m) 및 최적 선회 반경(약 1.5km ~ 2.1km) 설정
    const desiredAlt = Math.max(groundH + 1000, orbitTgtPt[1] + 1150);
    targetAgl = desiredAlt - groundH;
    const idealOrbitR = clamp(altAboveTgt * 1.38, 1250, 2300);

    // 좌선회(반시계) 접선 벡터: 좌현(hPort = 9시 방향)이 정확히 타겟(toTgtH)을 바라보게 만드는 기수 진행 방향
    const tangentH = [toTgtH[2], 0, -toTgtH[0]];
    // 원거리에서는 타겟을 좌전방 포각에 두고 나선형으로 진입(+inwardAng), 가까우면 원궤도 접선(0°), 너무 안쪽이면 바깥으로(-inwardAng) 유도
    const radErr = horizD - idealOrbitR;
    const inwardAng = clamp(radErr / 1350, -0.50, 0.85);
    const wantDirH = V.norm(V.add(V.mul(tangentH, Math.cos(inwardAng)), V.mul(toTgtH, Math.sin(inwardAng))));

    // 현재 기수(hFwd)와 목표 궤도 방향(wantDirH) 사이의 좌회전 오차각(turnLeftErr > 0 이면 좌선회 필요, < 0 이면 우선회/직진 필요)
    const crossY = hFwd[0] * wantDirH[2] - hFwd[2] * wantDirH[0];
    const turnLeftErr = Math.atan2(crossY, clamp(V.dot(hFwd, wantDirH), -1, 1));

    // 좌현 정측면(9시 방향) 기준 타겟의 수평 방위각 편차(azFromPortDeg: 0°=9시 정중앙, +면 기수 쪽, -면 꼬리 쪽)
    const portDot = V.dot(toTgtH, hPort);
    const fwdDot = V.dot(toTgtH, hFwd);
    const azFromPortDeg = Math.atan2(fwdDot, portDot) * R2D;

    // 1) 수직 고저각 매칭: 타겟을 내려다보는 부각(depToTgtDeg)에서 포가 기본 하향각(22°)을 뺀 각도로 좌측 뱅크를 잡으면 포각 수직 중심에 타겟이 정확히 들어옴!
    const depToTgtDeg = Math.atan2(altAboveTgt, Math.max(200, horizD)) * R2D;
    const elevBankDeg = clamp(depToTgtDeg - depDeg, 18, 40);

    // 2) 수평 방위각 매칭: 타겟이 우현(반대편)에 있는지, 좌현 포각 안에 있는지에 따라 선회율(뱅크+피치+요) 제어
    if (portDot < -0.28) {
      // 타겟이 기체 반대편(우현 뒤쪽)에 있을 때: 빠르게 기수를 돌려 타겟을 좌현 포각으로 집어넣음
      wantBankDeg = turnLeftErr >= -15 * D2R ? 42 : -36;
      turnPitchPull = 0.44;
      yawCmd = turnLeftErr >= -15 * D2R ? -0.45 : 0.40;
      arcStatusTag = `REACQUIRING → ${orbitTgtName}`;
    } else {
      // 타겟이 좌현 반구에 있을 때: 포가 지면을 보도록 항상 좌측 뱅크(wantBankDeg > 0)를 유지하면서,
      // 타겟이 포각 뒤쪽(azFromPortDeg < 0)으로 밀리면 좌측 뱅크와 피치 당김을 강하게 주고,
      // 타겟이 포각 앞쪽(azFromPortDeg > 0)에 있으면 뱅크를 살짝 풀고 완만하게 비행해 타겟이 9시 정중앙(0°)으로 들어오게 유지!
      const azBankMod = clamp((turnLeftErr * R2D) * 0.35 - azFromPortDeg * 0.25, -10, 12);
      wantBankDeg = clamp(elevBankDeg + azBankMod + (isFiringNow ? 2 : 0), 15, 43);

      const turnBoost = clamp(turnLeftErr * 0.42 - (azFromPortDeg * D2R) * 0.32, -0.20, 0.28);
      turnPitchPull = clamp(0.28 + (isFiringNow ? 0.06 : 0) + turnBoost, 0.06, 0.56);
      yawCmd = clamp(-0.18 + clamp(-turnLeftErr * 0.35 + (azFromPortDeg * D2R) * 0.25, -0.28, 0.32), -0.46, 0.22);

      // 현재 포각 기준 타겟 오차 각도 확인
      const rel3D = V.norm(V.sub(orbitTgtPt, turretPos));
      const arcAngDeg = Math.round(V.angle(bF, rel3D) * R2D);
      const inArcNow = arcAngDeg <= (SPEC.halfArcDeg || 50);
      tr.tgpInArc = inArcNow;
      tr.tgpArcAngDeg = arcAngDeg;
      arcStatusTag = `TGP:${orbitTgtName} ${(horizD / 1000).toFixed(1)}km [${inArcNow ? 'IN ARC ' + arcAngDeg + '°' : 'ALIGNING ' + arcAngDeg + '°'}]`;
    }
  }

  const wantBank = wantBankDeg * D2R;
  const aglErr = targetAgl - agl;
  const wantClimbRate = clamp(aglErr * 0.085, -18, 24);
  const vertVelErr = wantClimbRate - P.vel[1];
  const wantWorldPitch = clamp(vertVelErr * 0.0045 + (agl < 500 ? 10 * D2R : 1.5 * D2R), -5 * D2R, 14 * D2R);

  const pitchCmd = clamp((wantWorldPitch - curPitch) * 3.2 + turnPitchPull, -0.55, 0.82);
  const rollCmd = clamp((curBank - wantBank) * 2.8, -0.78, 0.78);

  const bankLabel = wantBankDeg >= 0 ? `L${Math.round(wantBankDeg)}°` : `R${Math.round(-wantBankDeg)}°`;
  P.ac130AutoMode = arcStatusTag
    ? `AI PYLON ORBIT (${bankLabel} · ${arcStatusTag})`
    : (isFiringNow
        ? `AI PYLON-TURN FIRING ORBIT (BANK ${bankLabel} · PITCH PULL)`
        : `AI PYLON-TURN ORBIT (BANK ${bankLabel} · ALT HOLD)`);

  return Object.assign({}, inp, {
    thr: isFiringNow ? 0.85 : 0.80,
    pitch: pitchCmd,
    roll: rollCmd,
    yaw: yawCmd,
    gun: false,
  });
}

function buildMission10(W, opt) {
  const P = W.player, C = MISSION10_GROUND;
  W.phase = 'STRIKE';
  P.pos = C.startAirPos.slice();
  P.vel = [0, 0, 210]; P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
  P.onGround = false; P.gear = false; P.thr = 0.78;

  W.ground = [];
  W.escorts = [];
  W.bombers = [];

  C.sectors.forEach((sec, sIdx) => {
    // 1) 중장갑(HEAVY) T-90M 중전차 (HP 520 — Vikhr/AGM/SDB 1발 정밀 격파 보정)
    (sec.mbts || []).forEach(([dx, dz], i) => {
      const x = sec.cx + dx, z = sec.cz + dz;
      const g = mkAc('tank', [x, terrainH(x, z) + 2, z], [0, 0, -1], {
        side: 1, subKind: 'mbt', armorClass: 'HEAVY', sectorIdx: sIdx,
        name: `T-90M 중전차 [HEAVY]`, callsign: `T-90M #${sIdx + 1}-${i + 1}`,
        hp: 520, hpMax: 520, radius: 11, heat: 1.2
      });
      g.vel = [0, 0, 0];
      W.ground.push(g);
    });

    // 2) 중장갑(HEAVY) 강화 콘크리트 지휘 벙커 (HP 950 — Kh-29TE/Mk84/GBU-31 1발, SDB 2발 격파 보정)
    (sec.bunkers || []).forEach(([dx, dz], i) => {
      const x = sec.cx + dx, z = sec.cz + dz;
      const g = mkGround('silo', x, z, {
        subKind: 'bunker', armorClass: 'HEAVY', sectorIdx: sIdx,
        name: `강화 지휘벙커 [HEAVY]`, callsign: `BUNKER #${sIdx + 1}-${i + 1}`,
        hp: 950, hpMax: 950, radius: 18
      });
      W.ground.push(g);
    });

    // 3) 경장갑(LIGHT) 야전 SAM 포대 (HP 120 — 105mm HE 추뎀 +40%, 105mm HEAT는 -50% 감쇄)
    (sec.sams || []).forEach(([dx, dz], i) => {
      const x = sec.cx + dx, z = sec.cz + dz;
      const g = mkGround('sam', x, z, {
        armorClass: 'LIGHT', sectorIdx: sIdx, cluster: sIdx,
        name: `SAM 방공포대 [LIGHT]`,
        state: 'IDLE', lockT: 0, stock: SAM.stock, reloadT: 0, rtick: 0, blockT: 0, zeroT: 0, lost: 0
      });
      W.ground.push(g);
    });

    // 4) 경장갑(LIGHT) 야전 AAG 대공포 (HP 100 — 105mm HE 추뎀 +40%, 105mm HEAT는 -50% 감쇄)
    (sec.aags || []).forEach(([dx, dz], i) => {
      const x = sec.cx + dx, z = sec.cz + dz;
      const g = mkGround('aag', x, z, {
        armorClass: 'LIGHT', sectorIdx: sIdx, cluster: sIdx,
        name: `AAG 대공포 [LIGHT]`,
        burstT: 0, pauseT: rnd() * 1.0, gunAcc: 0
      });
      W.ground.push(g);
    });

    // 5) 경장갑(LIGHT) 탄약·연료 보급 수송차량 (HP 85 — 105mm HE 추뎀 +40%)
    (sec.trucks || []).forEach(([dx, dz], i) => {
      const x = sec.cx + dx, z = sec.cz + dz;
      const g = mkAc('apc', [x, terrainH(x, z) + 2, z], [0, 0, -1], {
        side: 1, subKind: 'truck', armorClass: 'LIGHT', sectorIdx: sIdx,
        name: `군수 보급차량 [LIGHT]`, callsign: `SUPPLY #${sIdx + 1}-${i + 1}`,
        hp: 85, hpMax: 85, radius: 9, heat: 1.0
      });
      g.vel = [0, 0, 0];
      W.ground.push(g);
    });
  });

  W.m10TotalTargets = W.ground.length;
  spawnWingmen(W, true, 2, 'a10'); // 아군 A-10C 풀무장 CAS 윙맨 2기 동행 지원 (확산탄·자유낙하폭탄·AGM-65·Hydra-70·GAU-8 + 자율 착륙/재무장/재이륙)
  if (typeof configureCasWingman === 'function') {
    (W.wingmen || []).forEach((w, idx) => configureCasWingman(w, idx));
  }
  W.order = 'VIEW';
  W.fwd = [0, 0, -1]; W.side = [1, 0, 0];
  msg(W, `미션 3 [강철의 폭풍]: 적 공중기 0기! 지상의 적 기갑·방공·벙커 총 ${W.ground.length}기를 섬멸하라! (아군 A-10C 2기 풀무장 CAS 지원·자율 착륙 재무장)`, 9);
}

function stepMission10(W, dt) {
  const P = W.player, C = MISSION10_GROUND;
  if (!P || !P.alive) return;

  // 남쪽 공중 재보급 라인 통과 또는 기지 활주로 착륙으로 언제든 무장·연료 재보급 가능
  W.airResupplyCd = Math.max(0, (W.airResupplyCd || 0) - dt);
  if (!W.over && W.airResupplyCd <= 0 && P.pos[2] <= C.resupplyLineZ && Math.abs(P.pos[0]) <= C.resupplyHalfX) {
    if (resupplyNeeds(W, P)) {
      const list = loadoutsOf(P.ac, W.mission);
      const L = P.customLoadout || list[clamp(P.loadoutIdx || 0, 0, list.length - 1)];
      P.st = loadoutStores(P.ac, L);
      restorePylonStores(P, L);
      P.bombArms = (L.bombArms || []).slice().sort((a, b) => b - a);
      P.fuel = P.ac.fuelLb; P.regenT = -1; P.admmRegenT = -1;
      P.c105ReloadT = 0; P.c40ReloadT = 0; P.c40Clip = 5;
      if (RESUPPLY.repair) {
        P.hp = P.ac.hp;
        if (typeof repairAllSubsystemsExceptCockpit === 'function') repairAllSubsystemsExceptCockpit(P);
      }
      W.airResupplyCd = C.resupplyCooldown;
      call(W, 'AIR RESUPPLY COMPLETE', '#7dff8a');
      msg(W, '남쪽 공중 재보급 라인 통과 — 모든 공대지 무장·포탄·연료·기만체가 완충되었습니다!', 4.5);
    }
  }

  const total = W.m10TotalTargets || W.ground.length;
  const alive = W.ground.filter((g) => g.alive).length;
  const dead = total - alive;

  if (dead >= 1 && !W.radioDone.firstGroundKill && typeof triggerScenarioEvent === 'function') {
    triggerScenarioEvent(W, 'firstGroundKill', false);
  }
  if (total > 0 && dead >= Math.ceil(total * 0.5) && !W.radioDone.halfGroundKill && typeof triggerScenarioEvent === 'function') {
    triggerScenarioEvent(W, 'halfGroundKill', false);
    if (typeof saveCheckpoint === 'function' && (!W.checkpoint || !W.checkpoint.saved)) {
      saveCheckpoint(W, '적 지상 군단 50% 격파 완료');
    }
  }

  if (alive === 0 && !W.over) {
    W.phase = 'CLEAR';
    W.over = 'CLEAR';
    call(W, 'ALL GROUND FORCES ELIMINATED — MISSION 3 CLEAR!', '#7dff8a');
    msg(W, '적 기갑사단 및 방공·지휘벙커 전원 격멸 확인 — MISSION 3 CLEAR!', 10);
  }
}

function stonehengeTurretMuzzle(t) {
  const yaw = t.yaw || 0;
  const pit = t.pitch || 0;
  const dir = [Math.sin(yaw) * Math.cos(pit), Math.sin(pit), Math.cos(yaw) * Math.cos(pit)];
  const base = [t.pos[0], t.pos[1] + 24, t.pos[2]];
  const tip = V.madd(base, dir, 78);
  return { base, tip, dir };
}

function spawnStonehengeShockwave(W, pos, maxR, dur, col) {
  W.shShockwaves = W.shShockwaves || [];
  W.shShockwaves.push({
    pos: pos.slice(),
    r: 18,
    maxR: maxR || 420,
    t: 0,
    dur: dur || 1.35,
    col: col || 'rgba(130, 225, 255, 0.88)',
  });
}

function buildMission12(W, opt) {
  const P = W.player, C = MISSION12;
  P.pos = C.startPos.slice();
  P.vel = [0, 0, 245]; P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
  P.onGround = false; P.gear = false; P.thr = 0.80;

  W.phase = 'SH_APPROACH';
  W.shAltBreachT = 0;
  W.shZoneOpened = false;
  W.aquilaSpawned = false;
  W.aquilaEntered30km = false;
  W.shShells = [];
  W.shShockwaves = [];

  // 아군 윙맨 3기 스폰 (8km 밖에서는 600m 이하 저공 추종)
  spawnWingmen(W, true, 3, 'f15');
  W.order = 'VIEW';

  const cx = C.centerPos[0], cz = C.centerPos[2], R = C.ringRadius;
  const sh = {
    alive: true,
    t: 0,
    turrets: [],
    parts: [],
    stackCount: 0,
    destroyedCount: 0,
  };

  // 총 8기의 스톤헨지 포대를 원형(45도 간격)으로 배치:
  // - 0번(정남쪽 180° 방향 포대)은 비가동 파손 포탑(포신 하강, 사격 불가)
  // - 나머지 7기(#1 ~ #7)는 가동 포탑(포신 상승, 각각 좌측 전원부 + 우측 냉각부 + 엄호 CIWS 1기 + 엄호 대공포 1문 보유)
  const deadIndex = 4; // 남쪽 정면 방위(pi rad = 180도) 포대가 비가동(포신 하강) -> 남쪽 진입 시 사각지대 역할
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const tx = cx + Math.sin(ang) * R;
    const tz = cz + Math.cos(ang) * R;
    const ty = terrainH(tx, tz);
    const isOperational = i !== deadIndex;

    const turretObj = {
      idx: i,
      num: i + 1,
      operational: isOperational,
      destroyed: false,
      disabledTimer: 0,
      disabledReason: '',
      fireOneAndDisable: false,
      powerUsed: false,
      coolingUsed: false,
      pos: [tx, ty, tz],
      yaw: 0,                                  // 인트로에서는 7기 모두 정북(0도) 동일 방향 정렬
      pitch: isOperational ? (34 * D2R) : (-14 * D2R), // 비가동 1기는 포신이 아래로 내려가 있음
      state: 'IDLE',
      chargeT: 0,
      reloadT: 2.0 + (i % 4) * 1.4,
      aimDir: [0, Math.sin(34 * D2R), Math.cos(34 * D2R)],
      muzzleFlashT: 0,
      guardIds: [],
    };

    if (isOperational) {
      // 1) 포탑 본체 (영구 파괴 -> 영구 1스택)
      const bodyPart = mkAc('bomber', [tx, ty + 18, tz], [0, 0, 1], {
        side: 1, hp: C.turretHp, hpMax: C.turretHp, radius: C.turretRadius, heat: 1.5,
        isStonehengePart: true, partType: 'shTurret', turretIdx: i,
        name: `STONEHENGE #${i + 1}`, callsign: `1200mm 포탑 #${i + 1}`, code: 'SHG',
      });
      bodyPart.vel = [0, 0, 0];
      sh.parts.push(bodyPart);

      // 2) 좌측 붉은색 전원부 (파괴 시 즉시 무력화 & 60초 유지 -> 일시 1스택, 포탑당 1회)
      const pwrPart = mkAc('bomber', [tx - 32, ty + 14, tz], [0, 0, 1], {
        side: 1, hp: C.powerUnitHp, hpMax: C.powerUnitHp, radius: C.subPartRadius, heat: 1.8,
        isStonehengePart: true, partType: 'shPower', turretIdx: i,
        name: `POWER UNIT #${i + 1}`, callsign: `전원부 #${i + 1} [즉시 1분 정지]`, code: 'PWR',
      });
      pwrPart.vel = [0, 0, 0];
      sh.parts.push(pwrPart);

      // 3) 우측 파란색 냉각부 (파괴 시 다음 1발 발사 후 무력화 & 120초 유지 -> 일시 1스택, 포탑당 1회)
      const coolPart = mkAc('bomber', [tx + 32, ty + 14, tz], [0, 0, 1], {
        side: 1, hp: C.coolingUnitHp, hpMax: C.coolingUnitHp, radius: C.subPartRadius, heat: 1.8,
        isStonehengePart: true, partType: 'shCooling', turretIdx: i,
        name: `COOLING UNIT #${i + 1}`, callsign: `냉각부 #${i + 1} [차탄 후 2분 정지]`, code: 'COL',
      });
      coolPart.vel = [0, 0, 0];
      sh.parts.push(coolPart);

      // 4) 포탑 엄호용 CIWS 1기 + 샹들리에형 저연사 대공포 1문 (포탑 파괴 시 동반 무력화)
      const outDir = V.norm([tx - cx, 0, tz - cz]);
      const sideDir = [-outDir[2], 0, outDir[0]];

      const ciwsPos = [tx + outDir[0] * 55 + sideDir[0] * 35, ty + 2, tz + outDir[2] * 55 + sideDir[2] * 35];
      const ciwsG = mkAc('aag', ciwsPos, [0, 0, 1], {
        side: 1, hp: 110, hpMax: 110, radius: 10, heat: 1.0,
        isShCiws: true, turretIdx: i,
        name: `SH-${i + 1} CIWS`, callsign: `스톤헨지 #${i + 1} CIWS`,
        burstT: 0, pauseT: rnd() * 0.5, gunAcc: 0,
      });
      ciwsG.vel = [0, 0, 0];
      W.ground.push(ciwsG);
      turretObj.guardIds.push(ciwsG.id);

      const aagPos = [tx + outDir[0] * 55 - sideDir[0] * 35, ty + 2, tz + outDir[2] * 55 - sideDir[2] * 35];
      const aagG = mkAc('aag', aagPos, [0, 0, 1], {
        side: 1, hp: 120, hpMax: 120, radius: 11, heat: 1.0,
        isChandAag: true, turretIdx: i,
        name: `SH-${i + 1} FLAK AAG`, callsign: `스톤헨지 #${i + 1} 대공포`,
        burstT: 0, pauseT: rnd() * 0.8, gunAcc: 0,
      });
      aagG.vel = [0, 0, 0];
      W.ground.push(aagG);
      turretObj.guardIds.push(aagG.id);
    }

    sh.turrets.push(turretObj);
  }

  W.stonehenge = sh;
  W.fwd = [0, 0, 1]; W.side = [1, 0, 0];

  // 미션 시작 즉시 3D 인트로 컷신 실행: 7개 포대가 한 방향을 향해 일제 사격 및 파동 발생!
  startStonehengeIntroCutscene(W);
}

function startStonehengeIntroCutscene(W) {
  const C = MISSION12;
  const cx = C.centerPos[0], cz = C.centerPos[2];
  W.phase = 'CUTSCENE';

  // 초기 연출 자세: 7문 가동 포탑은 정지각(yaw -24°, pitch 14°)에서 Cut 2에 맞춰 일제 기립
  if (W.stonehenge && W.stonehenge.turrets) {
    for (const tr of W.stonehenge.turrets) {
      if (!tr.operational) continue;
      tr.yaw = -24 * D2R;
      tr.pitch = 14 * D2R;
      tr.aimDir = [Math.sin(tr.yaw) * Math.cos(tr.pitch), Math.sin(tr.pitch), Math.cos(tr.yaw) * Math.cos(tr.pitch)];
      tr.muzzleFlashT = 0;
    }
  }

  const camPos = [cx - 1180, 360, cz - 1650];
  const lookAt = [cx, 130, cz];
  const cf = V.norm(V.sub(lookAt, camPos));
  const cr = V.norm(V.cross([0, 1, 0], cf)) || [1, 0, 0];
  const cu = V.cross(cf, cr);

  W.cutscene = {
    key: 'stonehenge_intro',
    mode: 'stonehenge_intro',
    skippable: true,
    t: 0,
    dur: 14.5,
    fired: false,
    chargeFrac: 0,
    dustPlumes: [],
    radioFlags: {},
    cam: { pos: camPos, f: cf, r: cr, u: cu },
    actors: [],
  };
  if (W._scFired) W._scFired.start = true;
  stepStonehengeIntroCutscene(W, 0);
}

function finishStonehengeIntroCutscene(W) {
  const cs = W && W.cutscene;
  if (!cs || cs.mode !== 'stonehenge_intro') return;
  W.cutscene = null;
  W.flash = 0;
  if (W.stonehenge && W.stonehenge.turrets) {
    for (const tr of W.stonehenge.turrets) {
      if (!tr.operational) continue;
      tr.yaw = 0;
      tr.pitch = 34 * D2R;
      tr.aimDir = [0, Math.sin(34 * D2R), Math.cos(34 * D2R)];
      tr.muzzleFlashT = 0;
    }
  }
  W.phase = 'SH_APPROACH';
  call(W, 'LOW ALTITUDE APPROACH — STAY BELOW AGL 600M!', '#ffd24a');
  msg(W, 'SP5 스톤헨지 공략전: 반경 8km 진입 전까지 AGL 600m(2,000ft) 이하를 유지하라! (초과 5초 시 실패)', 8);
}

function stepStonehengeIntroCutscene(W, dt) {
  const cs = W.cutscene;
  if (!cs) return;
  cs.t += dt;
  if (typeof stepRadio === 'function') stepRadio(W, dt);
  for (const f of W.fx) f.t += dt;
  W.fx = W.fx.filter((f) => f.t < (f.dur || 2.8));
  W.flash = Math.max(0, (W.flash || 0) - dt * 1.15);
  stepStonehengeShockwaves(W, dt);

  if (cs.dustPlumes) {
    for (const d of cs.dustPlumes) {
      d.t += dt;
      d.pos[0] += d.vel[0] * dt;
      d.pos[1] += d.vel[1] * dt;
      d.pos[2] += d.vel[2] * dt;
      d.r += d.grow * dt;
    }
    cs.dustPlumes = cs.dustPlumes.filter((d) => d.t < d.dur);
  }

  const t = cs.t;
  const rf = cs.radioFlags || (cs.radioFlags = {});
  const sh = W.stonehenge;
  const cx = MISSION12.centerPos[0], cz = MISSION12.centerPos[2];
  const setLookCam = (pos, target) => {
    const cf = V.norm(V.sub(target, pos));
    const cr = V.norm(V.cross([0, 1, 0], cf)) || [1, 0, 0];
    cs.cam = { pos, f: cf, r: cr, u: V.cross(cf, cr) };
  };

  // [AM5] 컷신 중에는 무전 없이 연출만 재생한다. 이후 대사는 SCENARIO[12].ingame.start (컷신 종료 후 자동 재생)에서 이어진다.
  void rf;

  if (sh && sh.turrets) {
    for (const tr of sh.turrets) {
      if (tr.muzzleFlashT > 0) tr.muzzleFlashT = Math.max(0, tr.muzzleFlashT - dt);
    }
  }

  // [Cut 1: 0.0 ~ 3.8s] 사막 아지랑이 너머 8문 원형 포대(파손된 남쪽 4번 포탑 포함) 광각 패닝
  if (t < 3.8) {
    const f1 = clamp(t / 3.8, 0, 1);
    cs.chargeFrac = 0;
    cs.actors = [];
    const ang = -0.62 + f1 * 0.42;
    const camR = 1780 - f1 * 180;
    const camPos = [cx + Math.sin(ang) * camR, 340 - f1 * 55, cz - Math.cos(ang) * camR];
    const lookAt = [cx, 120, cz - 140 + f1 * 220];
    setLookCam(camPos, lookAt);
  }
  // [Cut 2: 3.8 ~ 7.6s] 7문 거대 포신 일제 선회·기립 (-24°->0°, 14°->34°) & 축전기 발광
  else if (t < 7.6) {
    const lt = t - 3.8;
    const f2 = clamp(lt / 3.8, 0, 1);
    const sm = f2 * f2 * (3 - 2 * f2);
    cs.chargeFrac = sm;
    cs.actors = [];
    if (sh && sh.turrets) {
      for (const tr of sh.turrets) {
        if (!tr.operational) continue;
        tr.yaw = (-24 + sm * 24) * D2R;
        tr.pitch = (14 + sm * 20) * D2R;
        tr.aimDir = [Math.sin(tr.yaw) * Math.cos(tr.pitch), Math.sin(tr.pitch), Math.cos(tr.yaw) * Math.cos(tr.pitch)];
      }
      if (dt > 0 && (((t * 10) | 0) !== (((t - dt) * 10) | 0))) {
        const pick = sh.turrets[Math.floor(rnd() * sh.turrets.length)];
        if (pick && pick.operational) {
          cs.dustPlumes.push({
            pos: [pick.pos[0] + rsym(35), pick.pos[1] + 6, pick.pos[2] + rsym(35)],
            vel: [rsym(14), 10 + rnd() * 12, rsym(14)],
            r: 22 + rnd() * 16,
            grow: 18,
            t: 0,
            dur: 1.8,
          });
        }
      }
    }
    const focusT = (sh && sh.turrets && sh.turrets[1]) ? sh.turrets[1] : { pos: [cx + 420, terrainH(cx + 420, cz + 420), cz + 420] };
    const camPos = [focusT.pos[0] - 260 + f2 * 380, focusT.pos[1] + 75 + f2 * 55, focusT.pos[2] - 420 + f2 * 140];
    const lookAt = [focusT.pos[0] * 0.65 + cx * 0.35, focusT.pos[1] + 62, focusT.pos[2] * 0.65 + cz * 0.35];
    setLookCam(camPos, lookAt);
  }
  // [Cut 3: 7.6 ~ 11.2s] 7문 동시 1200mm 레일건 일제 사격 & 대지를 뒤흔드는 충격파!
  else if (t < 11.2) {
    const lt = t - 7.6;
    const f3 = clamp(lt / 3.6, 0, 1);
    cs.chargeFrac = 1;
    cs.actors = [];
    if (sh && sh.turrets) {
      for (const tr of sh.turrets) {
        if (!tr.operational) continue;
        tr.yaw = 0;
        tr.pitch = 34 * D2R;
        tr.aimDir = [0, Math.sin(34 * D2R), Math.cos(34 * D2R)];
      }
      if (t >= 7.8 && !cs.fired) {
        cs.fired = true;
        W.flash = 0.90;
        triggerCamShake(W, 2.8, 1.0);
        if (typeof SFX !== 'undefined' && SFX.railgun) SFX.railgun();
        spawnStonehengeShockwave(W, [cx, 40, cz], 1650, 2.5, 'rgba(120, 225, 255, 0.78)');
        spawnStonehengeShockwave(W, [cx, 18, cz], 2100, 2.8, 'rgba(255, 210, 115, 0.56)');
        for (const tr of sh.turrets) {
          if (!tr.operational) continue;
          tr.muzzleFlashT = 2.4;
          const muz = stonehengeTurretMuzzle(tr);
          const p1 = V.madd(muz.tip, muz.dir, 28000);
          emitRailgunFx(W, { p0: muz.tip, p1, scale: 5.2, palette: 'stonehenge_hyper', dur: 2.9, owner: tr });
          spawnStonehengeShockwave(W, muz.tip, 255, 1.6, 'rgba(165, 245, 255, 0.95)');
          spawnStonehengeShockwave(W, [tr.pos[0], tr.pos[1] + 4, tr.pos[2]], 380, 1.9, 'rgba(225, 205, 165, 0.74)');
          for (let k = 0; k < 3; k++) {
            cs.dustPlumes.push({
              pos: [tr.pos[0] + rsym(45), tr.pos[1] + 10, tr.pos[2] + rsym(45)],
              vel: [rsym(45), 24 + rnd() * 28, rsym(45)],
              r: 34 + rnd() * 18,
              grow: 32,
              t: 0,
              dur: 2.4,
            });
          }
        }
      }
    }
    const panAng = -0.34 + f3 * 0.58;
    const camR = 1620 + f3 * 160;
    const camPos = [cx + Math.sin(panAng) * camR, 285 + f3 * 115, cz - Math.cos(panAng) * camR];
    const lookAt = [cx, 180 + (cs.fired ? 140 : 0), cz + 210];
    setLookCam(camPos, lookAt);
  }
  // [Cut 4: 11.2 ~ 14.5s] 사막 지면 초저공(AGL ~180m) 4기 편대 돌입 추격 샷 & STONEHENGE 타이틀 카드
  else {
    const lt = t - 11.2;
    const f4 = clamp(lt / 3.3, 0, 1);
    const fDir = [0, 0, 1], rDir = [1, 0, 0], uDir = [0, 1, 0];
    const baseZ = cz - 5200 + lt * 320;
    const groundY = terrainH(cx, baseZ);
    const anchor = [cx, groundY + 185 - f4 * 25, baseZ];
    const pModel = (W.player && W.player.ac && W.player.ac.model && (typeof MODELS === 'undefined' || MODELS[W.player.ac.model])) ? W.player.ac.model : 'f15';
    const shForm = [
      { so: 0,   yo: 0,  fo: 22,  m: pModel, col: [98, 152, 214] },
      { so: -38, yo: 8,  fo: -12, m: 'f15',  col: [84, 134, 196] },
      { so: 38,  yo: 8,  fo: -12, m: 'f15',  col: [84, 134, 196] },
      { so: 72,  yo: 15, fo: -42, m: 'f15',  col: [84, 134, 196] },
    ];
    const oldActors = cs.actors || [];
    const nextActors = [];
    shForm.forEach((fo, idx) => {
      const pos = [anchor[0] + fo.so, anchor[1] + fo.yo, anchor[2] + fo.fo];
      const prev = oldActors[idx] && oldActors[idx]._sh ? oldActors[idx].trail : [];
      if (dt > 0 && (((t * 25) | 0) !== (((t - dt) * 25) | 0))) {
        prev.push(pos.slice());
        if (prev.length > 20) prev.shift();
      }
      nextActors.push({
        _sh: true,
        modelKey: fo.m,
        col: fo.col,
        pos,
        f: fDir,
        r: rDir,
        u: uDir,
        ab: true,
        scale: [1, 1, 1],
        trail: prev,
      });
    });
    cs.actors = nextActors;

    const lead = nextActors[0].pos;
    const camPos = [lead[0] - 42 + f4 * 30, lead[1] + 22, lead[2] - 115];
    setLookCam(camPos, [cx, groundY + 210, cz]);
  }

  if (t >= cs.dur) {
    finishStonehengeIntroCutscene(W);
  }
}

function startAquilaVictoryBreakCutscene(W) {
  const C = MISSION12;
  const cx = C.centerPos[0], cz = C.centerPos[2];
  W.phase = 'CUTSCENE';

  // 스톤헨지 북쪽 80km 지점에서 마하 2.3으로 남하하며 빅토리 브레이크(4방향 상향 산개)를 펼치는 구도
  const anchor = [cx, 2400, cz + 26000];
  const camPos = [cx + 260, 2320, cz + 25450];
  const lookAt = [cx, 2460, cz + 26100];
  const cf = V.norm(V.sub(lookAt, camPos));
  const cr = V.norm(V.cross([0, 1, 0], cf));
  const cu = V.cross(cf, cr);

  W.cutscene = {
    key: 'aquila_vb',
    mode: 'aquila_victory_break',
    t: 0,
    dur: 5.8,
    anchor,
    cam: { pos: camPos, f: cf, r: cr, u: cu },
    actors: [],
  };
  if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'aquilaSpawn', true);
  stepAquilaVictoryBreakCutscene(W, 0);
}

function stepAquilaVictoryBreakCutscene(W, dt) {
  const cs = W.cutscene;
  cs.t += dt;
  if (typeof stepRadio === 'function') stepRadio(W, dt);
  const t = cs.t, A0 = cs.anchor;
  const oldActors = cs.actors || [];
  const nextActors = [];

  // 0~2.6초: 4기 다이아몬드 밀집 편대로 정면 남하(-Z) -> 2.6초 이후: 빅토리 브레이크(상향 부채꼴 4방향 산개!)
  const breakT = Math.max(0, t - 2.6);
  const breakSpecs = [
    { so: 0,   fo: 25,  yo: 12,  yawOut: -0.48, pitchUp: 0.58, bank: -42 }, // 1번기 좌상향 급상승
    { so: -34, fo: -10, yo: 0,   yawOut: -0.82, pitchUp: 0.34, bank: -68 }, // 2번기 좌측 외곽 브레이크
    { so: 34,  fo: -10, yo: 0,   yawOut: 0.82,  pitchUp: 0.34, bank: 68 },  // 3번기 우측 외곽 브레이크
    { so: 0,   fo: -42, yo: -10, yawOut: 0.42,  pitchUp: 0.68, bank: 38 },  // 4번기 우상향 급상승
  ];

  breakSpecs.forEach((sp, idx) => {
    const fwdProgress = t * 340;
    const bx = A0[0] + sp.so + Math.sin(sp.yawOut) * breakT * breakT * 95;
    const by = A0[1] + sp.yo + Math.sin(sp.pitchUp) * breakT * breakT * 95;
    const bz = A0[2] + sp.fo - fwdProgress;
    const pos = [bx, by, bz];

    const uFrac = clamp(breakT / 1.4, 0, 1);
    const yawAng = sp.yawOut * uFrac;
    const pitAng = sp.pitchUp * uFrac;
    const flyDir = V.norm([
      Math.sin(yawAng) * Math.cos(pitAng),
      Math.sin(pitAng),
      -Math.cos(yawAng) * Math.cos(pitAng),
    ]);
    let r = V.norm(V.cross([0, 1, 0], flyDir));
    if (V.len(r) < 1e-4) r = [1, 0, 0];
    let u = V.cross(flyDir, r);
    const bRad = sp.bank * uFrac * D2R;
    r = rotV(r, flyDir, bRad);
    u = rotV(u, flyDir, bRad);

    const tr = (oldActors[idx] && oldActors[idx].trail) ? oldActors[idx].trail : [];
    if (((t * 28) | 0) !== (((t - dt) * 28) | 0)) {
      tr.push(pos.slice());
      if (tr.length > 34) tr.shift();
    }
    nextActors.push({ modelKey: 'su35', col: [115, 138, 168], pos, f: flyDir, r, u, ab: true, scale: [1, 1, 1], trail: tr });
  });

  cs.actors = nextActors;
  const focus = nextActors[0] ? nextActors[0].pos : A0;
  const cf = V.norm(V.sub([A0[0], focus[1], focus[2]], cs.cam.pos));
  const cr = V.norm(V.cross([0, 1, 0], cf));
  const cu = V.cross(cf, cr);
  cs.cam.f = cf; cs.cam.r = cr; cs.cam.u = cu;

  if (t >= cs.dur) {
    W.cutscene = null;
    W.phase = 'SH_ASSAULT';
    spawnAquilaSquadron(W);
  }
}

function spawnAquilaSquadron(W) {
  const C = MISSION12;
  const cx = C.centerPos[0], cz = C.centerPos[2];
  const spDist = C.aquila.spawnDist; // 스톤헨지 80km 바깥 북쪽
  for (let i = 0; i < 4; i++) {
    const sx = cx + (i - 1.5) * 420;
    const sy = 3600 + (i % 2) * 260;
    const sz = cz + spDist + Math.floor(i / 2) * 350;
    const dir = [0, 0, -1];
    const e = mkEscort('16', [sx, sy, sz], i % 2 ? 1 : -1, dir);
    e.ace = 'su35';
    e.isAquila = true;
    e.code = '35';
    e.callsign = `AQUILA ${i + 1}`;
    e.hfwd = dir; e.hside = [1, 0, 0];
    e.hunt = true;
    e.hp = e.hpMax = C.aquila.hp;
    e.gMax = C.aquila.gMax;
    e.vel = [0, 0, -C.aquila.approachSpd];
    e.st = { aim120: 4, aim7: 0, aim9: 4, gun: 500, cm: 35 };
    W.escorts.push(e);
  }
  call(W, 'WARNING — AQUILA SQUADRON (Su-35S x4) INBOUND AT MACH 2.3!', '#ff4a4a');
  msg(W, '에루지아 공군 제156전술전투비행단 아퀼라 편대(Su-35S x4)가 80km 밖에서 마하 2.3으로 직진 접근 중! 30km 진입 전 마지막 1기를 파괴하거나 아퀼라 1기를 격추하라!', 7);
}

function triggerStonehengeAquilaVictory(W, downedMember) {
  if (W.over) return;
  for (const e of W.escorts) {
    if (e.alive && e.isAquila) {
      e.retreating = true;
      e.aceRetreat = true;
      e.hunt = false;
      e.retreatSide = 0.5;
    }
  }
  if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'aquilaRetreat', true);
  W.phase = 'CLEAR';
  W.over = 'CLEAR';
  call(W, 'AQUILA BREAKING OFF — SPECIAL MISSION 5 ACCOMPLISHED!', '#7dff8a');
  msg(W, `아퀼라 편대기(${downedMember ? downedMember.callsign : 'Su-35S'}) 격추! 아퀼라 편대가 전의를 상실하고 퇴각합니다! — SP5 CLEAR!`, 10);
}

// [AM5] 반경 8km 경계 돌파 시 시설에서 출격하는 NSF 인섹트 편대(Su-35S급 에이스 4기).
// 내부 플래그명(isAquila / aquilaSpawned)은 기존 에이스 처리 경로(데미지·도감·체크포인트·HUD)를 그대로 쓰기 위해 유지한다.
function spawnInsectSquadron(W) {
  const C = MISSION12, IC = C.insect;
  const cx = C.centerPos[0], cz = C.centerPos[2];
  const names = ['HIVE LORD', 'VILE TITAN', 'IMPALER', 'STALKER'];
  W.aquilaSpawned = true;
  for (let i = 0; i < 4; i++) {
    const off = (i - 1.5) * 380;
    const sx = cx + off;
    const sz = cz + IC.spawnDist + Math.floor(i / 2) * 320;
    const sy = terrainH(sx, sz) + IC.spawnAGL + (i % 2) * 240;
    const dir = V.norm([cx + off - sx, 0, cz - sz]);   // 스톤헨지 방향(남쪽) 직진
    const e = mkEscort('16', [sx, sy, sz], i % 2 ? 1 : -1, dir);
    e.ace = 'su35';
    e.isAquila = true;
    e.isInsect = true;
    e.code = '35';
    e.callsign = `INSECT ${i + 1} [${names[i]}]`;
    e.hfwd = dir; e.hside = [1, 0, 0];
    e.hunt = true;
    e.hp = e.hpMax = IC.hp;
    e.gMax = IC.gMax;
    e.vel = V.mul(dir, IC.approachSpd);
    e.st = { aim120: 4, aim7: 0, aim9: 4, gun: 500, cm: 35 };
    // 초기 직진 돌입: 애프터버너 ON, 스톤헨지(편대 간격 유지) 방향으로 직진 (aiEscort → stepInsectRun)
    e.insectRun = { tx: cx + off, tz: cz, y: sy, spd: IC.runSpd, handoffR: IC.handoffR };
    e.abForce = true;
    W.escorts.push(e);
  }
  call(W, 'WARNING — INSECT SQUADRON (Su-35S x4) SCRAMBLED FROM THE FACILITY!', '#ff4a4a');
  msg(W, 'NSF 인섹트 편대(4기)가 스톤헨지 북쪽 25km에서 애프터버너를 켜고 직진 중입니다! 포탑을 공격하기 전에 편대를 먼저 격추하는 것이 안전합니다.', 7);
}

// [AM5] 인섹트 편대 초기 직진 돌입. true를 반환하면 이번 틱의 일반 AI를 건너뛴다.
// 플레이어가 handoffR 안으로 들어오거나, 피격·미사일 위협을 받거나, 시설 2.5km 이내에 닿으면 일반 교전 AI로 전환한다.
function stepInsectRun(W, e, dt) {
  const R = e.insectRun, P = W.player;
  const dPlayer = (P && P.alive) ? V.dist(P.pos, e.pos) : 1e9;
  const threatened = !!(e.def && W.t >= e.def.react);
  if (threatened || e.hp < e.hpMax || dPlayer < R.handoffR || Math.hypot(R.tx - e.pos[0], R.tz - e.pos[2]) < 2500) {
    e.insectRun = null;
    e.abForce = false;
    return false;
  }
  e.abForce = true;
  const dx = R.tx - e.pos[0], dz = R.tz - e.pos[2], h = Math.hypot(dx, dz) || 1;
  const climb = clamp((R.y - e.pos[1]) / 4000, -0.12, 0.12);
  flyAI(e, V.norm([dx / h, climb, dz / h]), R.spd, e.gMax || 9, dt);
  return true;
}

// [AM5] 인섹트 편대 전원 격추 시 1회: 무전(insectCleared) 재생
function onStonehengeInsectKilled(W, a) {
  if (W.insectCleared || W.over) return;
  if (W.escorts.some((e) => e !== a && e.alive && e.isAquila)) return;
  W.insectCleared = true;
  call(W, 'INSECT SQUADRON DESTROYED — FOCUS ON STONEHENGE!', '#7dff8a');
  msg(W, '인섹트 편대 4기 전원 격추! 남은 스톤헨지 포탑에 집중하십시오.', 5);
  if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'insectCleared', false);
}

function onStonehengePartKilled(W, part) {
  const sh = W.stonehenge;
  if (!sh || !sh.alive) return;
  const t = sh.turrets[part.turretIdx];
  if (!t) return;

  W.kills++;
  masteryKill(W, part);
  const kpTag = formatKpTag(acMasteryKill(W, part));
  W.hitSeq++;
  W.hitInfo = { t: W.t, kill: true };

  if (part.partType === 'shPower') {
    t.powerUsed = true;
    if (!t.destroyed) {
      t.disabledTimer = Math.max(t.disabledTimer || 0, MISSION12.powerDisableDur);
      t.disabledReason = 'POWER';
      t.state = 'DISABLED';
      t.chargeT = 0;
      t.fireOneAndDisable = false;
      spawnStonehengeShockwave(W, part.pos, 180, 1.2, 'rgba(255, 90, 70, 0.85)');
      call(W, `TURRET #${t.num} POWER DESTROYED — DISABLED FOR 60s!`, '#7dff8a');
      msg(W, `스톤헨지 #${t.num} 좌측 붉은 전원부 파괴! 즉시 사격·회전이 1분(60초)간 정지됩니다! (+1 스택)${kpTag}`, 4.5);
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'powerDisabled', false);
    }
  } else if (part.partType === 'shCooling') {
    t.coolingUsed = true;
    if (!t.destroyed) {
      t.fireOneAndDisable = true;
      spawnStonehengeShockwave(W, part.pos, 180, 1.2, 'rgba(80, 200, 255, 0.85)');
      call(W, `TURRET #${t.num} COOLING DESTROYED — 1 SHOT LEFT THEN 120s DISABLE!`, '#5cf');
      msg(W, `스톤헨지 #${t.num} 우측 파란 냉각부 파괴! 다음 1발 발사 직후 과열로 2분(120초)간 정지됩니다!`, 4.5);
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'coolingDisabled', false);
    }
  } else if (part.partType === 'shTurret') {
    t.destroyed = true;
    t.disabledTimer = 0;
    t.fireOneAndDisable = false;
    t.state = 'DESTROYED';
    t.pitch = -16 * D2R; // 파괴된 포신도 아래로 주저앉음
    // 해당 포탑에 붙어있던 좌/우 부위 및 보호 CIWS/대공포 동반 무력화!
    for (const p of sh.parts) {
      if (p.turretIdx === t.idx && p.alive) {
        p.alive = false;
        p.hp = 0;
      }
    }
    for (const g of W.ground) {
      if (g.turretIdx === t.idx && g.alive) {
        g.alive = false;
        g.hp = 0;
        W.fx.push({ type: 'boom', pos: g.pos.slice(), t: 0 });
      }
    }
    spawnStonehengeShockwave(W, [t.pos[0], t.pos[1] + 18, t.pos[2]], 360, 1.6, 'rgba(255, 175, 70, 0.90)');
    const stacks = countStonehengeStacks(sh);
    const destCnt = sh.turrets.filter((x) => x.operational && x.destroyed).length;
    call(W, `STONEHENGE #${t.num} DESTROYED! [STACKS ${stacks}/7]`, '#7dff8a');
    msg(W, `스톤헨지 #${t.num} 본체 완파 (영구 +1스택, 보호 CIWS·대공포 동반 파괴) — 현재 스택 ${stacks}/7 (완파 ${destCnt}/7)`, 4.5);
  }
}

function countStonehengeStacks(sh) {
  if (!sh || !sh.turrets) return 0;
  let stacks = 0;
  for (const t of sh.turrets) {
    if (!t.operational) continue;
    if (t.destroyed || (t.disabledTimer || 0) > 0) stacks++;
  }
  return stacks;
}

function stepStonehengeShockwaves(W, dt) {
  if (!W.shShockwaves || !W.shShockwaves.length) return;
  for (const sw of W.shShockwaves) {
    sw.t += dt;
    const f = clamp(sw.t / sw.dur, 0, 1);
    sw.r = 18 + (sw.maxR - 18) * (1 - Math.pow(1 - f, 2.2));
  }
  W.shShockwaves = W.shShockwaves.filter((sw) => sw.t < sw.dur);
}

function stepStonehengeShells(W, dt) {
  if (!W.shShells || !W.shShells.length) return;
  const P = W.player;
  const hitR = MISSION12.gun.hitRadius || 15;

  for (const s of W.shShells) {
    if (!s.alive) continue;
    s.t += dt;
    const p0 = s.pos.slice();
    if (typeof stepBallisticVelocity === 'function') {
      stepBallisticVelocity(s.vel, s.pos, { caliberMm: 1200, armorPen: 1.5 }, dt, W && W.env && W.env.windVec);
    } else {
      s.vel[1] -= G0 * dt;
    }
    s.pos = V.madd(s.pos, s.vel, dt);

    // 매 0.08초마다 탄자 주변 공기 파동(Sonic Shockwave Ring) 생성
    s.waveAcc = (s.waveAcc || 0) + dt;
    if (s.waveAcc >= 0.08) {
      s.waveAcc = 0;
      spawnStonehengeShockwave(W, s.pos, 68, 0.55, 'rgba(135, 230, 255, 0.72)');
    }
    if (((s.t * 30) | 0) !== (((s.t - dt) * 30) | 0)) {
      s.trail.push(s.pos.slice());
      if (s.trail.length > 36) s.trail.shift();
    }

    // 근접신관 없음 — 오직 직격 반경 15m(hitR + P.radius) 스윕 판정만 적용!
    if (P && P.alive) {
      const d0 = V.sub(V.madd(P.pos, P.vel, -dt), p0);
      const sc = segClosest(d0, V.sub(P.vel, s.vel), dt);
      if (sc.dist <= hitR + (P.radius || 6)) {
        s.alive = false;
        W.fx.push({ type: 'boom', pos: s.pos.slice(), t: 0, big: true });
        spawnStonehengeShockwave(W, s.pos, 260, 1.3, 'rgba(255, 80, 50, 0.92)');
        call(W, 'DIRECT HIT BY 1200MM RAILGUN!', '#ff2222');
        killAc(W, P, `${s.srcName} 1200mm 탄자 직격 (즉사)`);
        return;
      }
    }

    // 지면 충돌 시 거대 파동 폭발
    const gh = terrainH(s.pos[0], s.pos[2]);
    if (s.pos[1] <= gh) {
      s.alive = false;
      W.fx.push({ type: 'boom', pos: [s.pos[0], gh + 4, s.pos[2]], t: 0, big: true });
      spawnStonehengeShockwave(W, [s.pos[0], gh + 6, s.pos[2]], 280, 1.4, 'rgba(220, 200, 160, 0.85)');
      continue;
    }

    if (s.t > 14.0 || V.dist(s.pos, MISSION12.centerPos) > MISSION12.gun.range) {
      s.alive = false;
    }
  }
  W.shShells = W.shShells.filter((s) => s.alive);
}

function stepStonehenge(W, dt) {
  const P = W.player, sh = W.stonehenge, C = MISSION12;
  if (!P || !P.alive || !sh || !sh.alive) return;
  sh.t += dt;

  stepStonehengeShockwaves(W, dt);
  stepStonehengeShells(W, dt);

  // 남쪽 공중 재보급 라인 통과 처리
  W.airResupplyCd = Math.max(0, (W.airResupplyCd || 0) - dt);
  if (!W.over && W.airResupplyCd <= 0 && P.pos[2] <= C.resupplyLineZ && Math.abs(P.pos[0]) <= C.resupplyHalfX) {
    if (resupplyNeeds(W, P)) {
      const _limAmmoM = typeof isRealismModOn === 'function' && isRealismModOn('limitedAmmo');
      if (!_limAmmoM) {
        const L = P.customLoadout || loadoutsOf(P.ac, W.mission)[P.loadoutIdx];
        P.st = loadoutStores(P.ac, L);
        restorePylonStores(P, L);
        P.bombArms = (L.bombArms || []).slice().sort((a, b) => b - a);
      }
      P.fuel = P.ac.fuelLb; P.regenT = -1; P.admmRegenT = -1;
      if (RESUPPLY.repair) {
        P.hp = P.ac.hp;
        if (typeof repairAllSubsystemsExceptCockpit === 'function') repairAllSubsystemsExceptCockpit(P);
      }
      W.airResupplyCd = C.resupplyCooldown;
      call(W, 'AIR RESUPPLY COMPLETE', '#7dff8a');
      msg(W, '남쪽 공중 재보급 라인 통과 — 모든 무장·연료·기만체 및 기체 내구도가 복구되었습니다!', 4.5);
    }
  }

  const distToCenter = Math.hypot(P.pos[0] - C.centerPos[0], P.pos[2] - C.centerPos[2]);

  // [페이즈 1: 8km 바깥 접근 구간 — AGL 600m(2,000ft) 고도제한 & 5초 초과 시 실패]
  if (!W.shZoneOpened) {
    if (distToCenter <= C.engageDist) {
      W.shZoneOpened = true;
      W.phase = 'SH_ASSAULT';
      W.shAltBreachT = 0;
      call(W, '8KM PERIMETER BREACHED — ALTITUDE LIMIT LIFTED!', '#ff9a3c');
      msg(W, '스톤헨지 8km 진입: 고도제한 해제! 7기의 1200mm 레일건과 CIWS·대공포가 교전을 개시합니다!', 6);
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'zoneBreach8km', false);
      if (!W.aquilaSpawned) spawnInsectSquadron(W);
    } else {
      const agl = P.pos[1] - terrainH(P.pos[0], P.pos[2]);
      if (agl > C.altLimitAGL) {
        if (W.shAltBreachT <= 0 && typeof triggerScenarioEvent === 'function') {
          triggerScenarioEvent(W, 'altWarn', true);
        }
        W.shAltBreachT = (W.shAltBreachT || 0) + dt;
        if (W.shAltBreachT >= C.altBreachFailT && !W.over) {
          W.over = 'FAIL';
          W.deathCause = '고도제한 초과 (AGL 600m / 2,000ft 이상 5초 지속 — 장거리 방공망 피격)';
          call(W, 'ALTITUDE LIMIT EXCEEDED — MISSION FAILED', '#ff2222');
          return;
        }
      } else {
        if (W.shAltBreachT > 0.5 && typeof triggerScenarioEvent === 'function') {
          triggerScenarioEvent(W, 'altSafe', false);
        }
        W.shAltBreachT = 0;
      }

      // 아군 편대원들도 8km 밖 접근 페이즈에서는 절대 AGL 600m(안전 마진 포함 540m) 이상으로 올라가지 않도록 고도 제한
      for (const w of (W.wingmen || [])) {
        if (!w.alive) continue;
        const maxWy = terrainH(w.pos[0], w.pos[2]) + (C.altLimitAGL - 60);
        if (w.pos[1] > maxWy) {
          w.pos[1] = maxWy;
          if (w.vel[1] > 0) w.vel[1] = -8;
        }
      }
    }
  }

  // [7기 가동 포탑 회전(방위 3°/s, 고저 1°/s), 일시 무력화 타이머 및 1200mm 사격 로직]
  const GSPEC = C.gun;
  const yawRateRad = GSPEC.yawRateDeg * D2R;
  const pitchRateRad = GSPEC.pitchRateDeg * D2R;
  const minPitch = GSPEC.minPitchDeg * D2R;
  const maxPitch = GSPEC.maxPitchDeg * D2R;

  for (const t of sh.turrets) {
    if (!t.operational || t.destroyed) continue;
    if (t.muzzleFlashT > 0) t.muzzleFlashT = Math.max(0, t.muzzleFlashT - dt);

    // 일시 무력화 상태(좌측 전원부 60초 / 우측 냉각부 120초) 카운트다운
    if ((t.disabledTimer || 0) > 0) {
      t.disabledTimer = Math.max(0, t.disabledTimer - dt);
      t.state = 'DISABLED';
      t.chargeT = 0;
      if (t.disabledTimer <= 0) {
        t.state = 'IDLE';
        t.disabledReason = '';
        call(W, `STONEHENGE #${t.num} REBOOTED!`, '#ff9a3c');
        msg(W, `경고: 일시 무력화되었던 스톤헨지 #${t.num} 포탑이 재가동되었습니다!`, 3.5);
      }
      continue;
    }

    // 8km 진입 전까지는 사격하지 않고 대기
    if (!W.shZoneOpened || (typeof isTestCeasefire === 'function' && isTestCeasefire(W))) continue;

    // 1) 포신 회전: 방위 초당 3도, 고저각 초당 1도로 플레이어 미래 예측 위치 추적
    const base = [t.pos[0], t.pos[1] + 24, t.pos[2]];
    const dToP = V.dist(P.pos, base);
    const tof = dToP / GSPEC.muzzle;
    const leadPt = V.madd(P.pos, P.vel, tof * 0.85);
    const rel = V.sub(leadPt, base);
    const horizD = Math.max(1, Math.hypot(rel[0], rel[2]));

    const wantYaw = Math.atan2(rel[0], rel[2]);
    const wantPitch = clamp(Math.atan2(rel[1], horizD), minPitch, maxPitch);

    let dYaw = wantYaw - t.yaw;
    while (dYaw > Math.PI) dYaw -= Math.PI * 2;
    while (dYaw < -Math.PI) dYaw += Math.PI * 2;
    t.yaw += clamp(dYaw, -yawRateRad * dt, yawRateRad * dt);
    t.pitch += clamp(wantPitch - t.pitch, -pitchRateRad * dt, pitchRateRad * dt);

    const muz = stonehengeTurretMuzzle(t);
    t.aimDir = muz.dir;

    // 2) 장전 및 차징-발사 시퀀스
    if (t.reloadT > 0) {
      t.reloadT = Math.max(0, t.reloadT - dt);
      t.state = 'RELOAD';
      continue;
    }

    const angErr = Math.acos(clamp(V.dot(muz.dir, V.norm(rel)), -1, 1)) * R2D;
    if (t.state !== 'CHARGE') {
      if (dToP <= GSPEC.range && angErr <= 18) {
        t.state = 'CHARGE';
        t.chargeT = GSPEC.chargeT;
      }
    } else {
      t.chargeT -= dt;
      if (t.chargeT <= 0) {
        // 1200mm 거포 발사! (빔 섬광 + 파동 충격파 + 초속 3800m/s 탄자 발사)
        t.state = 'RELOAD';
        t.reloadT = GSPEC.reloadT;
        t.muzzleFlashT = 1.6;
        const p1 = V.madd(muz.tip, muz.dir, GSPEC.range);
        emitRailgunFx(W, { p0: muz.tip, p1, scale: 4.4, palette: 'stonehenge_hyper', dur: 2.6, owner: t });
        triggerRailgunShake(W, muz.tip, 4.4, false);
        spawnStonehengeShockwave(W, muz.tip, 220, 1.35, 'rgba(150, 235, 255, 0.92)');
        spawnStonehengeShockwave(W, [t.pos[0], t.pos[1] + 5, t.pos[2]], 280, 1.5, 'rgba(220, 200, 160, 0.65)');

        W.shShells.push({
          id: ++_id,
          turretNum: t.num,
          srcName: `스톤헨지 #${t.num}`,
          pos: muz.tip.slice(),
          vel: V.mul(muz.dir, GSPEC.muzzle),
          t: 0,
          waveAcc: 0,
          alive: true,
          trail: [muz.tip.slice()],
        });

        // 우측 파란 냉각부가 파괴된 상태였다면, 이번 1발을 발사한 직후 즉시 2분(120초) 과열 무력화!
        if (t.fireOneAndDisable) {
          t.fireOneAndDisable = false;
          t.disabledTimer = C.coolingDisableDur;
          t.disabledReason = 'COOLING';
          t.state = 'DISABLED';
          call(W, `TURRET #${t.num} OVERHEATED — DISABLED FOR 120s!`, '#5cf');
          msg(W, `스톤헨지 #${t.num}이 마지막 포탄 발사 직후 냉각 계통 상실로 과열 정지했습니다! (2분간 무력화 · +1 스택)`, 4.5);
        }
      }
    }
  }

  // [스택 집계 및 클리어 판정 (영구 파괴 + 일시 무력화 합산 7스택 달성 시 클리어)]
  const stacks = countStonehengeStacks(sh);
  const destroyedCnt = sh.turrets.filter((t) => t.operational && t.destroyed).length;
  sh.stackCount = stacks;
  sh.destroyedCount = destroyedCnt;

  // [AM5] 포탑 파괴 진행도 무전: 완파 1기(첫 파괴) / 4기(절반) / 6기(하나 남음). 여러 단계를 한 번에 넘어도 순서대로 모두 재생한다.
  const progLvl = destroyedCnt >= 6 ? 3 : destroyedCnt >= 4 ? 2 : destroyedCnt >= 1 ? 1 : 0;
  const PROG_EVENTS = ['turretFirst', 'turretHalf', 'turretLast'];
  while ((sh.progLevel || 0) < progLvl) {
    sh.progLevel = (sh.progLevel || 0) + 1;
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, PROG_EVENTS[sh.progLevel - 1], false);
  }

  // 가동 레일건 포탑 4문 영구 파괴 달성 시 중간 체크포인트 저장
  if (!sh._cpFourTurrets && destroyedCnt >= 4 && stacks < 7 && !W.over) {
    sh._cpFourTurrets = true;
    if (typeof saveCheckpoint === 'function') {
      saveCheckpoint(W, '스톤헨지 가동 포탑 4문 영구 파괴', { resupplyOnLoad: true, persistent: true });
    }
  }

  if (stacks >= 7 && !W.over) {
    sh.alive = false;
    for (const e of W.escorts) {
      if (e.alive && e.isAquila) {
        e.retreating = true;
        e.aceRetreat = true;
        e.hunt = false;
      }
    }
    if (W.aquilaSpawned && typeof triggerScenarioEvent === 'function') {
      triggerScenarioEvent(W, 'aquilaRetreat', true);
    }
    W.phase = 'CLEAR';
    W.over = 'CLEAR';
    call(W, 'STONEHENGE SILENCED (7/7) — SPECIAL MISSION 5 ACCOMPLISHED!', '#7dff8a');
    msg(W, '스톤헨지 1200mm 레일건 포대 7기 전원 무력화/격파 완료! — SP5 CLEAR!', 10);
    return;
  }

  // [AM5] 구 아퀼라 편대(6기 파괴 시 80km 밖에서 출격 · 30km 진입 후 1기 격추 시 퇴각 클리어) 로직은 제거됨.
  // 인섹트 편대는 8km 경계 돌파 시 출격하며(spawnInsectSquadron), 클리어 조건은 7스택 달성뿐이다.
}

function buildMission13(W, opt) {
  const P = W.player, C = MISSION13;
  P.pos = [C.startPos[0], terrainH(C.startPos[0], C.startPos[2]) + C.startPos[1], C.startPos[2]];
  P.vel = [0, 0, 255]; P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.w = [0, 0, 0];
  P.onGround = false; P.gear = false; P.thr = 0.85;

  W.m55Awacs = 'AWACS 이글 아이';
  W.v2Timer = C.v2TimeLimit;
  W.mpbms = [];
  W.mpbmBlasts = [];
  W.wingmen = []; // 완전한 1 대 1 단독 결투 (아군 윙맨 없음)

  // V4 핵융합 미사일 지하 사일로 지상 배경 오브젝트
  const silo = mkGround('silo', 0, 0, { name: 'V4 핵융합 미사일 발사 사일로 [발사 완료]', hp: 99999, hpMax: 99999, friendly: true });
  W.ground.push(silo);

  startAdfx02IntroCutscene(W);
}

function startAdfx02IntroCutscene(W) {
  const P = W.player;
  W.phase = 'CUTSCENE';

  // 화면 다층 눈보라(Snowfall) 시드 생성 (에이스 컴뱃 제로 아발론 댐 눈발 오마주)
  const snowflakes = []; // [FM] 쾌청한 하늘: 눈보라 연출 제거 (엔딩 직전 "눈이…오는군" 대사와 대비)
  for (let i = 0; i < 0; i++) {
    const depth = 0.35 + ((i * 73) % 100) / 100 * 0.95;
    snowflakes.push({
      x: ((i * 197 + 31) % 1000) / 1000,
      y: ((i * 353 + 71) % 1000) / 1000,
      depth,
      spdY: 0.14 + depth * 0.24,
      driftX: -0.055 - depth * 0.05,
      size: 1.2 + depth * 2.4,
      phase: (i * 0.71) % (Math.PI * 2),
    });
  }

  const camPos = [125, 3425, -3340];
  const lookAt = [22, 3400, -3520];
  const cf = V.norm(V.sub(lookAt, camPos));
  const cr = V.norm(V.cross([0, 1, 0], cf)) || [1, 0, 0];

  W.cutscene = {
    key: 'adfx02',
    mode: 'adfx02_intro',
    skippable: true,
    t: 0,
    dur: 16.0,
    cam: { pos: camPos, f: cf, r: cr, u: V.cross(cf, cr) },
    ac: null,
    actors: [],
    cipherTrail: [],
    pjTrail: [],
    morganTrail: [],
    pjPos: [56, 3392, -3560],
    pjVel: [0, 0, 235],
    pjHit: false,
    v2Launched: false,
    v2Pos: [0, 80, 1200],
    v2Trail: [],
    tlsBeam: null,
    shockRings: [],
    snowflakes,
    beats: {},
  };
  stepAdfx02IntroCutscene(W, 0);
}

function finishAdfx02IntroCutscene(W) {
  const cs = W && W.cutscene;
  if (!cs || cs.mode !== 'adfx02_intro') return;
  W.cutscene = null;
  W.flash = 0;
  W.phase = 'ADFX_DUEL';
  W.v2Timer = (typeof MISSION13 !== 'undefined' && MISSION13.v2TimeLimit) ? MISSION13.v2TimeLimit : 240.0;
  if (!W.escorts.some((e) => e.isAdfx02)) {
    spawnAdfx02Boss(W);
  }
  if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'start', false);
}

function stepAdfx02IntroCutscene(W, dt) {
  const cs = W && W.cutscene, P = W && W.player;
  if (!cs || cs.mode !== 'adfx02_intro') return;
  cs.t += dt;
  cs.fly = (cs.fly || 0) + dt;
  const t = cs.t;
  if (typeof stepRadio === 'function') stepRadio(W, dt);
  if (W.flash > 0) W.flash = Math.max(0, W.flash - dt * 1.35);
  for (const f of W.fx) f.t += dt;
  W.fx = W.fx.filter((f) => f.t < (f.dur || 2.8));
  for (const ring of cs.shockRings) ring.t += dt;
  cs.shockRings = cs.shockRings.filter((ring) => ring.t < 1.45);

  const setLookCam = (pos, target) => {
    const cf = V.norm(V.sub(target, pos));
    const cr = V.norm(V.cross([0, 1, 0], cf)) || [1, 0, 0];
    cs.cam = { pos: pos.slice(), f: cf, r: cr, u: V.cross(cf, cr) };
  };

  const pKey = (P && P.ac && P.ac.key) ? P.ac.key : 'f15';

  // [Cut 1: 0.0 ~ 4.4s] 눈 내리는 아발론 댐 상공 — 가름 1 '사이퍼' & 윙맨 가름 2 'PJ' 편대 순항
  if (t < 4.4) {
    cs.ac = null;
    cs.tlsBeam = null;
    const f1 = clamp(t / 4.4, 0, 1);
    const zBase = -3600 + cs.fly * 235;
    const cPos = [-22, 3404 + Math.sin(t * 0.9) * 3, zBase];
    const pPos = [48, 3394 + Math.cos(t * 0.8) * 3, zBase - 34];
    cs.pjPos = pPos.slice();
    const fwd = [0, 0, 1], r = [1, 0, 0], u = [0, 1, 0];
    if (dt > 0 && (((cs.fly * 25) | 0) !== (((cs.fly - dt) * 25) | 0))) {
      cs.cipherTrail.push(cPos.slice()); if (cs.cipherTrail.length > 26) cs.cipherTrail.shift();
      cs.pjTrail.push(pPos.slice()); if (cs.pjTrail.length > 26) cs.pjTrail.shift();
    }
    cs.actors = [
      { modelKey: pKey, col: [130, 152, 182], pos: cPos, f: fwd, r, u, ab: false, trail: cs.cipherTrail },
      { modelKey: 'f16', col: [118, 156, 192], pos: pPos, f: fwd, r, u, ab: false, trail: cs.pjTrail },
    ];
    const camPos = [120 - f1 * 28, 3426 - f1 * 12, zBase + 135 - f1 * 35];
    setLookCam(camPos, [16, 3398, zBase - 14]);

    if (t >= 0.45 && !cs.beats.pjTalk) {
      cs.beats.pjTalk = true;
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'cutBanter', true);
    }
    // 대사(cutBanter)가 끝날 때까지 컷 1을 유지한다 (장면 시계만 정지, 기체는 계속 순항)
    if (t >= 4.3 && !cs.beats.cut1Done) {
      if (W.radioCur || (W.radioQueue && W.radioQueue.length)) cs.t = 4.3; else cs.beats.cut1Done = true;
    }
    return;
  }

  // [Cut 2: 4.4 ~ 8.0s] AWACS 경보 직후 눈구름 너머 진홍색 TLS 기습! 가름 2 'PJ' 직격 격추
  if (t < 8.0) {
    cs.ac = null;
    const lt = t - 4.4;
    const f2 = clamp(lt / 3.6, 0, 1);
    const zBase = -3600 + cs.fly * 235;

    // 가름 1 '사이퍼': t >= 5.25부터 급선회 회피 기동
    const evade = clamp((t - 5.20) / 1.4, 0, 1);
    const cPos = [-22 - evade * evade * 185, 3404 + evade * 68, zBase];
    const cFwd = V.norm([-evade * 0.52, evade * 0.22, 1]);
    let cR = V.norm(V.cross([0, 1, 0], cFwd)), cU = V.cross(cFwd, cR);
    const cBank = -evade * 68 * D2R;
    cR = rotV(cR, cFwd, cBank); cU = rotV(cU, cFwd, cBank);

    if (t >= 4.45 && !cs.beats.awacsWarn) {
      cs.beats.awacsWarn = true;
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'cutLaser', true);
      if (typeof beep === 'function') beep(980, 0.14, 0.05);
    }

    // t = 5.15s: 진홍색 ZOI-TLS 기습 섬광이 PJ 직격!
    if (t >= 5.15 && !cs.pjHit) {
      cs.pjHit = true;
      W.flash = 0.92;
      triggerCamShake(W, 2.4, 0.95);
      cs.shockRings.push(
        { pos: cs.pjPos.slice(), t: 0, maxR: 120, dir: [0, 0, -1] },
        { pos: cs.pjPos.slice(), t: -0.14, maxR: 95, dir: [0.3, 0.2, -0.9] }
      );
      if (typeof beep === 'function') beep(135, 0.42, 0.06);
    }

    // TLS 빔 연출 (t = 5.05 ~ 5.95s 동안 북쪽 눈구름에서 PJ 위치를 관통)
    if (t >= 5.05 && t <= 5.95) {
      const origin = [150, 3820, zBase + 3400];
      const aimEnd = V.madd(origin, V.norm(V.sub(V.add(cs.pjPos, [110, 25, 0]), origin)), 5600); // 정현기 곁을 스치고 지나가는 빔
      cs.tlsBeam = { p0: origin, p1: aimEnd, intense: t >= 5.15 && t <= 5.55 };
    } else {
      cs.tlsBeam = null;
    }

    const actors = [
      { modelKey: pKey, col: [130, 152, 182], pos: cPos, f: cFwd, r: cR, u: cU, ab: evade > 0.1, trail: cs.cipherTrail },
    ];
    if (dt > 0 && (((cs.fly * 25) | 0) !== (((cs.fly - dt) * 25) | 0))) {
      cs.cipherTrail.push(cPos.slice()); if (cs.cipherTrail.length > 28) cs.cipherTrail.shift();
    }

    if (!cs.pjHit) {
      cs.pjPos = [48, 3394, zBase - 34];
      if (dt > 0 && (((cs.fly * 25) | 0) !== (((cs.fly - dt) * 25) | 0))) {
        cs.pjTrail.push(cs.pjPos.slice()); if (cs.pjTrail.length > 26) cs.pjTrail.shift();
      }
      actors.push({ modelKey: 'f16', col: [118, 156, 192], pos: cs.pjPos.slice(), f: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0], ab: false, trail: cs.pjTrail });
    } else {
      // [FM] 정현기는 직격을 피한다: 빔이 기체 곁을 스치고, 급기동으로 이탈했다가 편대로 복귀
      const ev = clamp((t - 5.15) / 2.2, 0, 1);
      const sw = Math.sin(ev * Math.PI);
      cs.pjPos = [48 + sw * 80, 3394 + sw * 26, zBase - 34];
      if (dt > 0 && (((cs.fly * 25) | 0) !== (((cs.fly - dt) * 25) | 0))) {
        cs.pjTrail.push(cs.pjPos.slice()); if (cs.pjTrail.length > 26) cs.pjTrail.shift();
      }
      const pf = V.norm([sw * 0.28, sw * 0.1, 1]);
      let pr = V.norm(V.cross([0, 1, 0], pf)), pu = V.cross(pf, pr);
      const pb = sw * 58 * D2R;
      pr = rotV(pr, pf, pb); pu = rotV(pu, pf, pb);
      actors.push({ modelKey: 'f16', col: [118, 156, 192], pos: cs.pjPos.slice(), f: pf, r: pr, u: pu, ab: false, trail: cs.pjTrail });
    }
    cs.actors = actors;

    const camPos = [110 + f2 * 35, 3425 - f2 * 25, zBase + 125 - f2 * 110];
    const lookTarget = t < 6.8 ? cs.pjPos : [80, 3540, zBase + 1200];
    setLookCam(camPos, lookTarget);
    // 대사(cutLaser)가 끝날 때까지 컷 2를 유지한다
    if (t >= 7.9 && !cs.beats.cut2Done) {
      if (W.radioCur || (W.radioQueue && W.radioQueue.length)) cs.t = 7.9; else cs.beats.cut2Done = true;
    }
    return;
  }

  // [Cut 3: 8.0 ~ 12.2s] 아발론 댐 V2 전략탄도미사일 발사 & 솔로 윙 '픽시' ADFX-02 모르간 등장
  if (t < 12.2) {
    cs.actors = [];
    const lt = t - 8.0;
    const f3 = clamp(lt / 4.2, 0, 1);
    const SHOW_V4_LAUNCH = false; // [FM] 컷신에서는 미사일 발사를 보여주지 않는다 (인게임 "V4 미사일이다!" 대사와 어긋남)
    if (SHOW_V4_LAUNCH && !cs.v2Launched) {
      cs.v2Launched = true;
      cs.v2Pos = [0, 160, 1650];
      cs.v2Trail = [cs.v2Pos.slice()];
      W.fx.push({ type: 'boom', pos: [0, 120, 1650], t: 0, big: true });
      triggerCamShake(W, 1.1, 0.7);
    }
    cs.v2Pos[1] += (420 + lt * 260) * dt;
    if (dt > 0 && (((cs.fly * 25) | 0) !== (((cs.fly - dt) * 25) | 0))) {
      cs.v2Trail.push(cs.v2Pos.slice());
      if (cs.v2Trail.length > 85) cs.v2Trail.shift();
    }

    // ADFX-02 Morgan: V2 화염 기둥을 등지고 카메라 앞으로 우아하게 선회하며 TLS 포드 점등·스윕
    const zPos = 860 - lt * 410;
    const xPos = 190 * Math.cos(lt * 0.85) - 40;
    const yPos = 3460 + Math.sin(lt * 1.15) * 55;
    const pos = [xPos, yPos, zPos];
    const flyDir = V.norm([-Math.sin(lt * 0.85) * 0.34, Math.cos(lt * 1.15) * 0.12, -1]);
    let mr = V.norm(V.cross([0, 1, 0], flyDir)), mu = V.cross(flyDir, mr);
    const bank = (-32 + lt * 16) * D2R;
    mr = rotV(mr, flyDir, bank); mu = rotV(mu, flyDir, bank);

    if (dt > 0 && (((cs.fly * 25) | 0) !== (((cs.fly - dt) * 25) | 0))) {
      cs.morganTrail.push(pos.slice());
      if (cs.morganTrail.length > 34) cs.morganTrail.shift();
    }
    cs.ac = { kind: 'ace', ace: 'adfx02', pos, f: flyDir, r: mr, u: mu, vel: V.mul(flyDir, 410), ab: true, trail: cs.morganTrail };

    if (lt >= 1.2 && lt <= 3.6) {
      const sweepYaw = Math.sin((lt - 1.2) * 2.5) * 16 * D2R;
      const sweepPitch = Math.cos((lt - 1.2) * 1.9) * 7 * D2R;
      let beamDir = rotV(flyDir, mu, sweepYaw);
      beamDir = V.norm(rotV(beamDir, mr, sweepPitch));
      cs.tlsBeam = { p0: V.add(pos, V.add(V.mul(mu, 1.4), V.mul(flyDir, 2.0))), p1: V.madd(pos, beamDir, 6500), intense: false };
    } else {
      cs.tlsBeam = null;
    }

    const camPos = [275 - f3 * 90, 3365 + f3 * 50, -1120 - f3 * 220];
    setLookCam(camPos, pos);

    return;
  }

  // [Cut 4: 12.2 ~ 16.0s] 눈보라 속 가름 1 vs 솔로 윙 '픽시' 정면 교차(Head-On Jousting) & ZERO 타이틀 카드
  {
    cs.ac = null;
    cs.tlsBeam = null;
    const lt = t - 12.2;
    const f4 = clamp(lt / 3.8, 0, 1);
    cs.v2Pos[1] += 540 * dt;
    if (dt > 0 && (((cs.fly * 25) | 0) !== (((cs.fly - dt) * 25) | 0))) {
      cs.v2Trail.push(cs.v2Pos.slice());
      if (cs.v2Trail.length > 85) cs.v2Trail.shift();
    }

    // 좌측(남쪽)에서 북상하는 가름 1과 우측(북쪽)에서 남하하는 ADFX-02 모르간이 정면 고속 교차!
    const gap = Math.max(24, 920 * (1 - f4 * 0.96));
    const cPos = [-16, 3400, -gap];
    const mPos = [16, 3404, gap];
    if (!cs.joustC) cs.joustC = [];
    if (!cs.joustM) cs.joustM = [];
    if (dt > 0 && (((cs.fly * 25) | 0) !== (((cs.fly - dt) * 25) | 0))) {
      cs.joustC.push(cPos.slice()); if (cs.joustC.length > 26) cs.joustC.shift();
      cs.joustM.push(mPos.slice()); if (cs.joustM.length > 26) cs.joustM.shift();
    }
    cs.actors = [
      { modelKey: pKey, col: [130, 152, 182], pos: cPos, f: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0], ab: true, trail: cs.joustC },
      { modelKey: 'adfx02', col: ACES.adfx02.col, pos: mPos, f: [0, 0, -1], r: [-1, 0, 0], u: [0, 1, 0], ab: true, trail: cs.joustM },
    ];

    // 측면 와이드 샷으로 두 에이스의 정면 돌진을 완벽한 대칭 구도로 포착
    const camPos = [580 - f4 * 140, 3418 + f4 * 12, 0];
    setLookCam(camPos, [0, 3402, 0]);

  }

  if (t >= cs.dur) {
    finishAdfx02IntroCutscene(W);
  }
}

// ============================================================
// [FM] V4 발사 컷신 (약 24초) — 래리의 "…It's Time." 직후 1페이즈 전투 중에 삽입
// 컷 구성: A 사일로 내부(0~2.4) → B 외부 원경(~4.4) → C 직하방 화염(~6.4) → D 탄두 근접(~7.4)
//          → E 구름 돌파(~11) → F 원거리 모르간(~12.2) → G 모르간 선회+미사일 스침(~17.8) → H 모르간 근접 통과(~24.4)
// ============================================================
const V4_CUT = { dur: 24.4, len: 130, rad: 7.5, tc: 15.2, morganSpd: 230, msDepth: 1800, msLat: 260 };   // msDepth: 모르간~미사일 궤적 거리(m), msLat: 좌우 오프셋(m)

// 이륙 고도: 초속 8m로 느리게 떠오르다 가속도가 커지며 점점 빨라진다 (속도 8 + 5u + 1.05u² m/s → 15초 후 약 300m/s)
function v4Height(t) { const u = Math.max(0, t - 0.3); return 8 * u + 2.5 * u * u + 0.35 * u * u * u; }

function v4State(cs, t) {
  const h = v4Height(t), k = clamp(h / 500, 0, 1);
  const axis = V.norm([0.12 * k, 1, 0.06 * k]);
  return { h, axis, tail: V.madd(cs.silo, axis, h - V4_CUT.len * 0.96) };   // h=0에서 탄두 끝이 사일로 입구 5m 위
}

function v4MorganDir() { return V.norm([0.55, 0, -0.83]); }

function v4MorganState(cs, t) {
  const dir = v4MorganDir();
  const pos = V.add(V.madd(cs.morganAnchor, dir, V4_CUT.morganSpd * (t - V4_CUT.tc)), [0, 16 * Math.sin(t * 0.7), 0]);
  const f = V.norm([dir[0], 0.04 * Math.sin(t * 0.5), dir[2]]);
  let r = V.norm(V.cross([0, 1, 0], f)), u = V.cross(f, r);
  const bank = (-28 + 20 * Math.sin(t * 0.45)) * D2R;
  r = rotV(r, f, bank); u = rotV(u, f, bank);
  return { pos, f, r, u };
}

function startV4LaunchCutscene(W) {
  if (!W || W.v4CutStarted || W.cutscene || W.over) return;
  W.v4CutStarted = true;
  const silo = (W.ground || []).find((g) => g.kind === 'silo');
  const sp = silo ? silo.pos : [0, 0, 0];
  const S = [sp[0], terrainH(sp[0], sp[2]), sp[2]];
  const cs = {
    key: 'v4', mode: 'v4_launch', skippable: true, t: 0, dur: V4_CUT.dur,
    hideAir: true,            // 컷신 중 실제 플레이어·적기·미사일은 그리지 않는다 (연출용 모르간만 표시)
    prevPhase: W.phase,
    silo: S, puffs: [], puffT: 0, morganTrail: [], beats: {},
    cam: { pos: S.slice(), f: [0, 1, 0], r: [1, 0, 0], u: [0, 0, 1] },
    ac: null, actors: [], v4: null,
  };
  // 모르간 앵커: tc 시점에 미사일 궤적이 모르간의 진행방향 1.8km 앞(배경), 화면 왼쪽 260m 지점에 오도록 모르간을 배치한다.
  // (모르간 뒤에서 따라가는 카메라 시야에 먼 배경의 미사일 연기 줄기가 잡히는 구도)
  const st = v4State(cs, V4_CUT.tc);
  const dir = v4MorganDir(), rightV = [dir[2], 0, -dir[0]];   // 체이스 카메라 기준 오른쪽(수평)
  cs.morganAnchor = V.add(V.madd(V.madd(st.tail, st.axis, V4_CUT.len * 0.5), dir, -V4_CUT.msDepth), V.mul(rightV, V4_CUT.msLat));
  cs.holdCam = null;
  W.phase = 'CUTSCENE';
  W.cutscene = cs;
  stepV4LaunchCutscene(W, 0);
}

function finishV4LaunchCutscene(W) {
  const cs = W && W.cutscene;
  if (!cs || cs.mode !== 'v4_launch') return;
  W.cutscene = null;
  W.flash = 0;
  W.phase = (cs.prevPhase && cs.prevPhase !== 'CUTSCENE') ? cs.prevPhase : 'ADFX_DUEL';
}

function stepV4LaunchCutscene(W, dt) {
  const cs = W && W.cutscene;
  if (!cs || cs.mode !== 'v4_launch') return;
  cs.t += dt;
  const t = cs.t, S = cs.silo;
  if (typeof stepRadio === 'function') stepRadio(W, dt);
  for (const f of W.fx) f.t += dt;
  W.fx = W.fx.filter((f) => f.t < (f.dur || 2.8));
  W.flash = Math.max(0, (W.flash || 0) - dt * 1.2);

  const st = v4State(cs, t);
  const nose = V.madd(st.tail, st.axis, V4_CUT.len);

  // 연기: 지상 발사 연기(0~9초) + 궤적 연기(점화 이후)
  for (const p of cs.puffs) { p.age += dt; p.pos = V.madd(p.pos, p.vel, dt); }
  cs.puffs = cs.puffs.filter((p) => p.age < p.life);
  cs.puffT -= dt;
  while (cs.puffT <= 0) {
    cs.puffT += 0.05;
    if (t > 0.3 && st.tail[1] > S[1] - 5) cs.puffs.push({ kind: 'trail', pos: st.tail.slice(), vel: [rsym(1.5), 0, rsym(1.5)], age: 0, r0: 14, grow: 6, life: 20, a: 0.62 });
    if (t < 12) cs.puffs.push({ kind: 'ground', pos: [S[0] + rsym(60), S[1] + 6, S[2] + rsym(60)], vel: [rsym(14) + 6, 1.5 + rnd() * 2.5, rsym(14) + 3], age: 0, r0: 26, grow: 11, life: 11, a: 0.22 });
    if (cs.puffT > -1e-9) break;
  }
  cs.v4 = { tail: st.tail, axis: st.axis, len: V4_CUT.len, rad: V4_CUT.rad, puffs: cs.puffs, flame: t > 0.2 ? 1 : 0, mid: V.madd(st.tail, st.axis, V4_CUT.len * (0.5 + 0.5 * clamp((S[1] - st.tail[1]) / Math.max(1e-6, st.axis[1] * V4_CUT.len), 0, 1))), groundY: S[1], mouth: S };
  if (t >= 0.3 && !cs.beats.ignite) { cs.beats.ignite = true; W.flash = 0.7; triggerCamShake(W, 1.8, 1.8); }

  const setLookCam = (pos, target, rHint) => {
    const cf = V.norm(V.sub(target, pos));
    let cr = rHint ? V.sub(rHint, V.mul(cf, V.dot(rHint, cf))) : V.cross([0, 1, 0], cf);
    cr = V.len(cr) < 1e-4 ? [1, 0, 0] : V.norm(cr);
    cs.cam = { pos: pos.slice(), f: cf, r: cr, u: V.cross(cf, cr) };
  };

  // Morgan 연출용 기체 (F컷 이후)
  const mg = v4MorganState(cs, t);
  if (t >= 11.0) {
    if (dt > 0 && (((t * 25) | 0) !== (((t - dt) * 25) | 0))) { cs.morganTrail.push(mg.pos.slice()); if (cs.morganTrail.length > 34) cs.morganTrail.shift(); }
    cs.ac = { kind: 'ace', ace: 'adfx02', pos: mg.pos, f: mg.f, r: mg.r, u: mg.u, vel: V.mul(mg.f, V4_CUT.morganSpd), ab: true, trail: cs.morganTrail };
  } else {
    cs.ac = null;
  }

  if (t < 2.4) {                                  // A. 사일로 내부 (오버레이가 전면을 덮는다)
    setLookCam(V.add(S, [0, -8, 0]), V.add(S, [40, 200, 10]));
  } else if (t < 4.4) {                           // B. 외부 원경: 연기 기둥과 사선으로 솟는 미사일
    const k = (t - 2.4) / 2.0;
    setLookCam(V.add(S, [-560 + 40 * k, 150, -720]), V.add(S, [0, 70 + 55 * k, 0]));
  } else if (t < 6.4) {                           // C. 직하방: 미사일 위에서 화염과 연기 고리를 내려다봄
    const camPos = V.add(nose, [20 * Math.sin(t), 190, 14]);
    const tgt = V.madd(st.tail, st.axis, 60);
    const ang = 0.35 * t;
    setLookCam(camPos, tgt, [Math.cos(ang), 0, Math.sin(ang)]);
  } else if (t < 7.4) {                           // D. 탄두 근접
    const side = V.norm(V.cross(st.axis, [0, 0, 1]));
    const camPos = V.add(V.madd(st.tail, st.axis, V4_CUT.len * 1.00), V.mul(side, 105));
    setLookCam(camPos, V.madd(st.tail, st.axis, V4_CUT.len * 0.91));
  } else if (t < 11.0) {                          // E. 구름 속: 안개 오버레이 + 궤적이 구름을 뚫고 올라감
    setLookCam(V.add(S, [700, 380, -260]), V.madd(st.tail, st.axis, 40));
  } else if (t < 12.2) {                          // F. 원거리 모르간
    setLookCam(V.add(v4MorganState(cs, 11.0).pos, [700, -120, 500]), mg.pos);
  } else if (t < 17.8) {                          // G. 모르간 선회: 체이스 캠 + 먼 배경에서 솟는 미사일 연기 줄기
    // 모르간 진행방향 뒤 125m, 약간 아래에서 따라간다. 시선은 모르간보다 살짝 왼쪽·아래를 향해,
    // 모르간(화면 오른쪽 위)과 1.8km 앞 배경에서 솟는 미사일·연기 줄기(화면 중앙~왼쪽)가 같은 화면에 들어온다.
    const dirH = v4MorganDir(), rightH = [dirH[2], 0, -dirH[0]];
    const camPos = V.add(V.add(mg.pos, V.mul(dirH, -125)), [0, -28, 0]);
    setLookCam(camPos, V.add(V.madd(mg.pos, rightH, -15 + 6 * Math.sin(t * 0.5)), [0, -10, 0]));
  } else {                                        // H. 고정 카메라 앞을 모르간이 근접 통과 후 멀어짐
    if (!cs.holdCam) cs.holdCam = V.add(v4MorganState(cs, 20.1).pos, [30, -12, 0]);
    setLookCam(cs.holdCam, mg.pos);
  }

  if (t >= 7.6 && !cs.beats.radio) {
    cs.beats.radio = true;
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'v4Launch', false);
  }
  if (t >= cs.dur) finishV4LaunchCutscene(W);
}

function spawnAdfx02Boss(W) {
  const C = MISSION13, A = ACES.adfx02;
  const dir = [0, 0, -1];
  const e = mkEscort('16', C.bossStartPos.slice(), 1, dir);
  e.ace = 'adfx02';
  e.isAdfx02 = true;
  e.adfxPhase = 1; // Phase 1: TLS -> Phase 2: MPBM -> Phase 3: IEPWS(ECM+DIRCM) + Head-on AI
  e.code = A.code;
  e.callsign = A.callsign;
  e.hfwd = dir; e.hside = [1, 0, 0];
  e.hunt = true;
  e.hp = e.hpMax = C.bossHp;
  e.gLimit = A.gLimit;
  e.gMax = A.aiG;
  e.st = { aim120: 6, aim7: 0, aim9: 4, gun: 9999, cm: 40 };
  e.tls = { state: 'IDLE', timer: 0, cd: 2.5, aimDir: dir.slice(), sweepSeed: 0 };
  e.mpbmCd = 3.0;
  e.joustState = 'CHARGE';
  e.joustTimer = 0;
  W.escorts.push(e);
  call(W, 'PHASE 1 // ZOI-TLS LASER ENGAGED (V4: 04:00)', '#ff3a4a');
  msg(W, 'ADFX-02 Morgan 교전 개시! [1페이즈: 휘두르는 TLS 레이저] — 4분 안에 격추해 V4를 저지하라!', 7);
}

function findPlayerTlsTarget(W, P) {
  if (!P || !P.alive) return null;
  const TSPEC = ADFX_TLS_SPEC;
  const maxR = TSPEC.range || 28000;
  const maxGimbal = (TSPEC.gimbalDeg || 45) * D2R;
  const podPos = V.add(P.pos, V.add(V.mul(P.u, 1.35), V.mul(P.f, 1.5)));
  const refDir = P.seekDir || P.f;

  // 1) STT 락온 표적 또는 현재 선택된 레이더 표적이 짐벌 각도 내에 있으면 최우선 추적
  const stt = sttLockedTarget(P);
  if (stt && stt.alive) {
    const rel = V.sub(stt.pos, podPos), d = V.len(rel);
    if (d <= maxR && V.angle(rel, P.f) <= maxGimbal && hasLOS(podPos, stt.pos)) return stt;
  }
  const R = P.radar;
  if (R && R.tgt && R.tracks[R.tgt] && R.tracks[R.tgt].e && R.tracks[R.tgt].e.alive) {
    const e = R.tracks[R.tgt].e;
    const rel = V.sub(e.pos, podPos), d = V.len(rel);
    if (d <= maxR && V.angle(rel, P.f) <= maxGimbal && hasLOS(podPos, e.pos)) return e;
  }

  // 2) 전방 짐벌(±45°) 내 모든 적 공중/지상/보스 표적 중 기수 중심에 가장 가까운 표적 자동 포착
  const pool = [
    ...(W.escorts || []),
    ...(W.bombers || []),
    ...(W.ground || []),
    ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []),
    ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []),
    ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []),
    ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []),
  ];
  let best = null, bestScore = Infinity;
  for (const e of pool) {
    if (!e || !e.alive || e.friendly || e.side === 0) continue;
    const rel = V.sub(e.pos, podPos), d = V.len(rel);
    if (d > maxR || d < 30) continue;
    const angNose = V.angle(rel, P.f);
    if (angNose > maxGimbal) continue;
    if (!hasLOS(podPos, [e.pos[0], e.pos[1] + 4, e.pos[2]])) continue;
    const angAim = V.angle(rel, refDir);
    const isAirBonus = (e.kind === 'escort' || e.kind === 'bomber') ? 0 : 2500;
    const score = angAim * 20000 + d * 0.35 + isAirBonus;
    if (score < bestScore) { best = e; bestScore = score; }
  }
  return best;
}

function startPlayerAdfxTls(W) {
  const P = W.player;
  if (!P || !P.alive || !(P.hasTls || (P.ac && P.ac.hasTls))) return;
  const TSPEC = ADFX_TLS_SPEC;
  if (!P.tls) P.tls = { state: 'IDLE', timer: 0, cd: 0, aimDir: P.f.slice(), lockTgt: null };
  if (P.tls.cd > 0) {
    msg(W, `${TSPEC.name} 냉각·재충전 중 (${P.tls.cd.toFixed(1)}s 남음)`, 1.5);
    return;
  }
  if (P.tls.state !== 'IDLE') {
    msg(W, `${TSPEC.name} 작동 중입니다`, 1.2);
    return;
  }
  const podPos = V.add(P.pos, V.add(V.mul(P.u, 1.35), V.mul(P.f, 1.5)));
  const tgt = findPlayerTlsTarget(W, P);
  P.tls.state = 'CHARGE';
  P.tls.timer = TSPEC.chargeT;
  P.tls.lockTgt = tgt;
  P.tls.aimDir = tgt ? V.norm(V.sub(tgt.pos, podPos)) : P.f.slice();
  const lockMsg = tgt ? `[AUTO-TRACK: ${tgt.callsign || tgt.name || tgt.code || 'TGT'}]` : '[BORESIGHT]';
  call(W, `ZOI-TLS CHARGING ${lockMsg}`, '#ff2255');
  msg(W, `${TSPEC.name} 차징 개시 ${lockMsg} — 전방 ±${TSPEC.gimbalDeg || 45}° 내 표적에 레이저 포드가 자동 유도 고정됩니다!`, 2.5);
}

function getTlsEmitterPos(u) {
  const ac = (u && u.ac) || (u && u.isAdfx02 && typeof AIRCRAFT !== 'undefined' ? AIRCRAFT.adfx02 : null);
  const prof = (typeof getWeaponMountProfile === 'function' && ac) ? getWeaponMountProfile(ac) : null;
  const off = (prof && prof.tlsPos) ? prof.tlsPos : [0, 1.35, 1.5];
  const rVec = (u && u.r) || [1, 0, 0], uVec = (u && u.u) || [0, 1, 0], fVec = (u && u.f) || [0, 0, 1];
  return [
    u.pos[0] + rVec[0] * off[0] + uVec[0] * off[1] + fVec[0] * off[2],
    u.pos[1] + rVec[1] * off[0] + uVec[1] * off[1] + fVec[1] * off[2],
    u.pos[2] + rVec[2] * off[0] + uVec[2] * off[1] + fVec[2] * off[2],
  ];
}

function stepAdfxTls(W, u, dt) {
  if (!u || !u.alive) return;
  const hasTls = u.kind === 'player' ? !!(u.hasTls || (u.ac && u.ac.hasTls)) : !!(u.isAdfx02 && u.adfxPhase === 1);
  if (!hasTls) {
    if (u.tls && u.tls.state !== 'IDLE') { u.tls.state = 'IDLE'; u.tls.timer = 0; }
    return;
  }
  const TSPEC = ADFX_TLS_SPEC;
  if (!u.tls) u.tls = { state: 'IDLE', timer: 0, cd: 0, aimDir: u.f.slice(), sweepSeed: 0, lockTgt: null };
  const tls = u.tls;
  if (tls.cd > 0) tls.cd = Math.max(0, tls.cd - dt);

  const podPos = getTlsEmitterPos(u);

  // 플레이어 ZOI-TLS 자동 표적 획득 및 기수 유도 보정(Nose-Pull Assist + Gimbal Auto-Tracking)
  if (u.kind === 'player') {
    const maxGimbal = (TSPEC.gimbalDeg || 45) * D2R;
    // 현재 물고 있는 표적이 죽었거나 짐벌 각도(±45°)/사거리 밖으로 벗어나면 즉시 다음 표적을 자동 재포착!
    if (tls.lockTgt && (!tls.lockTgt.alive || V.dist(tls.lockTgt.pos, podPos) > TSPEC.range || V.angle(V.sub(tls.lockTgt.pos, podPos), u.f) > maxGimbal || !hasLOS(podPos, tls.lockTgt.pos))) {
      tls.lockTgt = null;
    }
    if (!tls.lockTgt) {
      tls.lockTgt = findPlayerTlsTarget(W, u);
    }
    const tgt = tls.lockTgt;
    // 0번 슬롯 선택 중(쿨다운 완료)이거나 차징/발사 중일 때 표적 방향으로 기수를 부드럽게 끌어주는 유도 보정
    if (!u.onGround && tgt && tgt.alive) {
      const activeAim = (u.wsel === 0 && tls.cd <= 0) || tls.state === 'CHARGE' || tls.state === 'FIRE';
      if (activeAim) {
        const toTgt = V.norm(V.sub(tgt.pos, podPos));
        const angErr = V.angle(u.f, toTgt);
        const maxCone = (TSPEC.assistConeDeg || 30) * D2R;
        if (angErr > 1e-4 && angErr <= maxCone) {
          const pullRate = ((tls.state === 'CHARGE' || tls.state === 'FIRE') ? (TSPEC.assistRate || 0.16) * 1.45 : (TSPEC.assistRate || 0.16)) * dt;
          const stepAng = Math.min(angErr, pullRate);
          const axis = V.norm(V.cross(u.f, toTgt));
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
  }

  const sdTls = (typeof SIG_DIFF_SCALE !== 'undefined' && typeof DIFF !== 'undefined' && SIG_DIFF_SCALE[DIFF.key]) ? SIG_DIFF_SCALE[DIFF.key] : { cdMul: 1, powerMul: 1 };
  if (tls.state === 'CHARGE') {
    tls.timer -= dt;
    if (u.kind === 'player') {
      tls.aimDir = (tls.lockTgt && tls.lockTgt.alive) ? V.norm(V.sub(tls.lockTgt.pos, podPos)) : u.f.slice();
    } else if (W.player && W.player.alive) {
      // 보스 TLS 차징: 플레이어 진행 경로 앞쪽(+lead, 동일 고도 평면)에 시작 조준점을 고정하여 수평 빗자루 스위핑 준비
      const P = W.player;
      const pvH = [P.vel[0], 0, P.vel[2]];
      const pathDir = V.len(pvH) > 15 ? V.norm(pvH) : (V.norm([P.f[0], 0, P.f[2]]) || [0, 0, 1]);
      const leadDist = clamp(V.len(P.vel) * 2.1, 380, 760);
      tls.sweepPathDir = pathDir;
      tls.sweepAlt = P.pos[1];
      tls.sweepOriginP = P.pos.slice();
      tls.sweepLead = leadDist;
      const startPt = [P.pos[0] + pathDir[0] * leadDist, P.pos[1], P.pos[2] + pathDir[2] * leadDist];
      tls.aimDir = V.norm(V.sub(startPt, podPos));
    }
    if (tls.timer <= 0) {
      tls.state = 'FIRE';
      tls.timer = TSPEC.fireT;
      if (u.kind === 'player') {
        call(W, tls.lockTgt ? 'ZOI-TLS AUTO-TRACKING BEAM!' : 'ZOI-TLS FIRING — SWEEP TARGETS!', '#ff2255');
        if (W.stats && W.stats.shotsFired) W.stats.shotsFired.aam++;
      }
    }
  } else if (tls.state === 'FIRE') {
    tls.timer -= dt;
    if (u.kind === 'player') {
      // 플레이어 TLS: 등판 포드 짐벌이 전방 ±45° 내 표적(tls.lockTgt)을 향해 레이저 빔을 100% 정밀 유도 고정!
      // 표적이 격추되면 즉시 시야 내 다음 표적으로 레이저 빔이 자동으로 옮겨 붙음!
      if (tls.lockTgt && tls.lockTgt.alive) {
        tls.aimDir = V.norm(V.sub(tls.lockTgt.pos, podPos));
      } else {
        tls.aimDir = u.f.slice();
      }
    } else if (W.player && W.player.alive) {
      // 보스(Phase 1) TLS 시그니처 스위핑: 플레이어 진행 경로 앞쪽(+lead)에서 뒤쪽(-lead)으로 수평 빗자루처럼 쓸어 내림!
      // 수평 회피는 빔 스위핑 평면 안에 걸리고, 수직 급강하/급상승을 구사하면 스위핑 평면(sweepAlt) 바깥으로 안전하게 이탈 가능!
      const P = W.player;
      const elapsed = TSPEC.fireT - tls.timer;
      const frac = clamp(elapsed / Math.max(0.1, TSPEC.fireT), 0, 1);
      const pathDir = tls.sweepPathDir || V.norm([P.f[0], 0, P.f[2]]) || [0, 0, 1];
      const sideH = [pathDir[2], 0, -pathDir[0]];
      const leadSpan = tls.sweepLead || 540;
      const curLead = leadSpan * (1.05 - 2.1 * frac); // +1.05*lead(전방) -> -1.05*lead(후방) 확정적 스위핑
      const horizWob = Math.sin(frac * Math.PI * 2.5 + (tls.sweepSeed || 0)) * 55;
      // 수직 고도 추종은 의도적으로 느리게 제한하여 수직 급강하/급상승 파훼가 확실히 성립하도록 설계
      const maxVertTrack = 28 * clamp(sdTls.powerMul, 0.8, 1.15) * dt;
      if (tls.sweepAlt == null) tls.sweepAlt = P.pos[1];
      tls.sweepAlt += clamp(P.pos[1] - tls.sweepAlt, -maxVertTrack, maxVertTrack);
      const sweepPt = [
        P.pos[0] + pathDir[0] * curLead + sideH[0] * horizWob,
        tls.sweepAlt,
        P.pos[2] + pathDir[2] * curLead + sideH[2] * horizWob,
      ];
      const wantDir = V.norm(V.sub(sweepPt, podPos));
      const maxStep = (TSPEC.bossTrackRateDeg || 28) * clamp(sdTls.powerMul, 0.82, 1.28) * D2R * dt;
      const ang = V.angle(tls.aimDir, wantDir);
      tls.aimDir = ang <= maxStep ? wantDir : rotV(tls.aimDir, V.norm(V.cross(tls.aimDir, wantDir)), maxStep);
    }

    // 레이저 빔 충돌 판정
    const pool = u.kind === 'player'
      ? [...W.bombers, ...W.escorts, ...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])]
      : [W.player];
    const dps = u.kind === 'player' ? TSPEC.dpsPlayer : TSPEC.dpsBoss;

    for (const A of pool) {
      if (!A || !A.alive) continue;
      const toA = V.sub(A.pos, podPos);
      const projL = V.dot(toA, tls.aimDir);
      if (projL < 0 || projL > TSPEC.range) continue;
      const closest = V.madd(podPos, tls.aimDir, projL);
      const perpD = V.dist(A.pos, closest);
      if (perpD <= TSPEC.beamR + (A.radius || 6)) {
        const dmg = dps * dt;
        if (u.kind === 'player') {
          recordPlayerDmg(A, 'gun', dmg);
          W.gunHitT = W.t;
          if (!tls._countedHit && W.stats && W.stats.hits) { tls._countedHit = true; W.stats.hits.aam++; }
        } else if (A.kind === 'player') {
          W.lastHitMeta = {
            kind: 'TLS', wpnName: 'ADFX-02 ZOI-TLS 전술 레이저', seek: 'LASER',
            ownerId: u.id, ownerName: u.callsign || 'ADFX-02',
            ownerPos: u.pos.slice(), ownerVel: u.vel.slice(),
            mslPos: podPos.slice(), mslVel: V.mul(tls.aimDir, 3000),
          };
        }
        hurt(W, A, dmg, `${TSPEC.name} (연속 레이저 조사)`, u.kind === 'player' ? { by: 'player', type: 'gun' } : null, podPos, tls.aimDir);
      }
    }

    if (tls.timer <= 0) {
      tls.state = 'IDLE';
      tls.cd = u.kind === 'player' ? TSPEC.cooldown : (TSPEC.cooldown * sdTls.cdMul);
      tls._countedHit = false;
    }
  }
}

// specOpt(선택): MPBM과 같은 탄도 광역 미사일 계열의 별도 제원(예: XFA-33B LSWM_SPEC). 생략하면 MPBM_SPEC 그대로 (MPBM 동작 불변)
function launchMpbm(W, owner, tgtEntity, tgtPoint, isUnguidedRocket, specOpt) {
  if (owner && owner.side === 1 && isTestCeasefire(W)) return null;
  const MSPEC = specOpt || MPBM_SPEC;
  const side = (owner.side9 = -(owner.side9 || 1));
  const mnt = specOpt
    ? null   // 특수 격납부(동체 중심선 하부) 사출
    : ((typeof resolveWeaponLaunchMount === 'function') ? resolveWeaponLaunchMount(owner, 'mpbm', 'mpbm', null, side) : null);
  const pos = mnt ? mnt.pos : (specOpt ? V.madd(owner.pos, owner.u, -2.2) : V.madd(V.madd(owner.pos, owner.r, side * 3.2), owner.u, -0.9));
  let initDir = owner.f.slice();
  if (isUnguidedRocket && tgtPoint) {
    initDir = V.norm(V.sub(tgtPoint, pos));
  }
  const m = {
    id: ++_id,
    type: 'mpbm',
    name: MSPEC.name,
    spec: specOpt || null,
    path: 0,
    owner,
    side: owner.side,
    unguided: !!isUnguidedRocket, // 보스(ADFX-02 Phase 2)는 유도 없이 로켓으로 직진 비행!
    tgt: isUnguidedRocket ? null : (tgtEntity || null),
    targetPt: tgtPoint ? tgtPoint.slice() : (tgtEntity ? tgtEntity.pos.slice() : V.madd(pos, initDir, 8000)),
    pos,
    vel: V.madd(owner.vel, initDir, 55),
    t: 0,
    alive: true,
    trail: [pos.slice()],
  };
  if (!W.mpbms) W.mpbms = [];
  W.mpbms.push(m);
  if (owner.kind === 'player') {
    W.stats.launched++;
    if (W.stats && W.stats.shotsFired) W.stats.shotsFired.aam++;
  }
  return m;
}

function findPlayerMpbmTarget(W, P, specOpt) {
  if (!W || !P || !P.alive) return null;
  const rangeM = (specOpt || MPBM_SPEC).range;
  const R = P.radar;
  if (R && R.tgt && R.tracks[R.tgt] && R.tracks[R.tgt].e && R.tracks[R.tgt].e.alive) {
    return R.tracks[R.tgt].e;
  }
  const dir = P.seekDir || P.f;
  let best = null, bestScore = Infinity;
  const pool = [
    ...(W.escorts || []),
    ...(W.bombers || []),
    ...(W.ground || []),
    ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []),
    ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []),
    ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []),
    ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []),
  ];
  for (const e of pool) {
    if (!e || !e.alive || e.friendly) continue;
    const rel = V.sub(e.pos, P.pos), d = V.len(rel);
    if (d > rangeM) continue;
    const ang = V.angle(rel, dir);
    if (ang > 55 * D2R) continue;
    const score = ang * 18000 + d * 0.4;
    if (score < bestScore) { best = e; bestScore = score; }
  }
  return best;
}

function getTgpTargetPool(W, P) {
  if (!W) return [];
  return [
    ...(W.ground || []),
    ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []).filter((p) => p.alive) : []),
    ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []),
    ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []),
    ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []),
    ...(W.bombers || []),
    ...(W.escorts || []),
  ];
}

function fireMpbm(W) {
  const P = W.player;
  if (!P || !P.alive || !P.hasMpbm) return;
  if ((P.st.mpbm || 0) <= 0) {
    const rem = P.mpbmRegenT > 0 ? ` (${P.mpbmRegenT.toFixed(1)}s 후 재장전)` : '';
    msg(W, `${MPBM_SPEC.name} 재장전 중입니다${rem}`, 1.5);
    return;
  }
  // 플레이어 MPBM은 유도됨: (1) 레이더 선택 표적, (2) 전방 시야 내 가장 가까운 공중/지상/보스 표적, (3) 맵 핑 좌표 순으로 획득
  let tgtE = findPlayerMpbmTarget(W, P), tgtPt = null;
  if (tgtE && isIepwsRearBlocked(P.pos, tgtE)) {
    call(W, 'REAR LOCK BLOCKED BY IEPWS!', '#55d8ff');
    msg(W, 'MPBM 유도 불가: 적 ADFX-02의 후방 IEPWS 방어막이 락온을 차단 중입니다! 정면(헤드온) 각도에서 발사하십시오!', 2.8);
    return;
  }
  if (!tgtE && P.kh29Pt) {
    tgtPt = P.kh29Pt.slice();
  }
  if (!tgtE && !tgtPt) {
    tgtPt = agmPoint(P.pos, P.seekDir || P.f, 18000) || V.madd(P.pos, P.seekDir || P.f, 7500);
  }

  P.st.mpbm--;
  if (P.st.mpbm <= 0 && P.mpbmRegenT < 0) P.mpbmRegenT = MPBM_SPEC.reloadT;
  launchMpbm(W, P, tgtE, tgtPt, false); // 플레이어는 정밀 유도(isUnguidedRocket = false)!
  call(W, 'MPBM HYPERSTHENE AWAY!', '#ff9a3c');
  msg(W, `${MPBM_SPEC.name} 발사! (표적 근접 시 반경 ${MPBM_SPEC.blastRadius}m 대형 화염폭풍 구름 폭발)`, 3.0);
}

function triggerMpbmExplosion(W, m, detPos) {
  if (!m.alive) return;
  m.alive = false;
  const MSPEC = m.spec || MPBM_SPEC;
  const isPlayer = m.owner && m.owner.kind === 'player';
  const blastR = MSPEC.blastRadius;
  const directDmg = isPlayer ? MSPEC.directDmgPlayer : MSPEC.directDmgBoss;
  const dps = isPlayer ? MSPEC.splashDpsPlayer : MSPEC.splashDpsBoss;

  W.fx.push({ type: 'boom', pos: detPos.slice(), t: 0, big: true });
  if (typeof spawnStonehengeShockwave === 'function') {
    spawnStonehengeShockwave(W, detPos, blastR * 1.15, 1.4, 'rgba(255, 130, 45, 0.90)');
  }
  if (!W.mpbmBlasts) W.mpbmBlasts = [];
  W.mpbmBlasts.push({
    id: ++_id,
    owner: m.owner,
    side: m.side,
    pos: detPos.slice(),
    maxR: blastR,
    t: 0,
    dur: MSPEC.blastDur,
    dps,
    label: MSPEC.blastLabel || null,
  });

  const pool = isPlayer
    ? [...W.bombers, ...W.escorts, ...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])]
    : [W.player];

  let hitAny = false;
  for (const A of pool) {
    if (!A || !A.alive) continue;
    const d = V.dist(A.pos, detPos);
    if (d <= blastR + (A.radius || 6)) {
      const k = clamp(d / blastR, 0, 1);
      const dmg = directDmg * (1 - 0.55 * k);
      if (isPlayer) {
        recordPlayerDmg(A, 'aim120', dmg);
        hitAny = true;
      } else if (A.kind === 'player') {
        W.lastHitMeta = {
          kind: 'MPBM', wpnName: 'ADFX-02 MPBM 산탄 화염폭풍', seek: 'ROCKET_PROX',
          ownerId: m.owner ? m.owner.id : null, ownerName: (m.owner && m.owner.callsign) || 'ADFX-02',
          ownerPos: (m.owner && m.owner.pos) ? m.owner.pos.slice() : detPos.slice(),
          ownerVel: (m.owner && m.owner.vel) ? m.owner.vel.slice() : [0, 0, 0],
          mslPos: detPos.slice(), mslVel: m.vel.slice(),
        };
        A.w[0] += rsym(1.4); A.w[2] += rsym(2.2);
        call(W, `MPBM BLAST HIT! (-${Math.round(dmg)}HP — ESCAPE FIREBALL!)`, '#ff4a22');
      }
      hurt(W, A, dmg, MSPEC.hitLabel || `${MSPEC.name} (광역 화염폭풍)`, isPlayer ? { by: 'player', type: 'aim120' } : null, detPos, m.vel);
    }
  }
  if (isPlayer && hitAny) {
    if (W.stats && W.stats.hits) W.stats.hits.aam++;
    W.hitSeq++; W.hitInfo = { t: W.t, kill: false };
  }
}

function stepMpbmMissile(W, m, dt) {
  const MSPEC = m.spec || MPBM_SPEC;
  m.t += dt;
  const p0 = m.pos.slice();
  let spd = V.len(m.vel) || 1;
  let dir = V.mul(m.vel, 1 / spd);
  // holdSpeed(LSWM 지속추진 규칙): 속도 거버너가 순항 속도를 위아래 모두에서 유지 / MPBM은 기존대로 상한까지 가속만
  spd = MSPEC.holdSpeed ? spd + clamp(MSPEC.speed - spd, -MSPEC.accel * dt, MSPEC.accel * dt) : Math.min(MSPEC.speed, spd + MSPEC.accel * dt);

  // 플레이어가 발사한 MPBM(!m.unguided)은 표적을 정밀 유도 추적하며, 보스가 발사한 MPBM(m.unguided)은 유도 없이 로켓 직진!
  if (!m.unguided) {
    if (m.tgt && m.tgt.alive) {
      if (isIepwsRearBlocked(m.pos, m.tgt)) {
        m.tgt = null;
      } else {
        m.targetPt = V.madd(m.tgt.pos, m.tgt.vel || ZERO, clamp(V.dist(m.tgt.pos, m.pos) / Math.max(spd, 300), 0, 1.2) * 0.65);
        if (m.tgt.isAdfx02 && isIepwsRearDeflect(m.pos, m.tgt)) {
          m.targetPt = iepwsDeflectAim(W, m, m.targetPt, m.tgt);
          if (m.lost) { m.tgt = null; m.targetPt = null; } // 빗나간 뒤 직진
        }
      }
    }
    if (m.targetPt) {
      const wantDir = V.norm(V.sub(m.targetPt, m.pos));
      const ang = Math.acos(clamp(V.dot(dir, wantDir), -1, 1));
      const maxTurn = MSPEC.turn * D2R * dt;
      dir = ang <= maxTurn ? wantDir : rotV(dir, V.norm(V.cross(dir, wantDir)), maxTurn);
    }
  }

  m.vel = V.mul(dir, spd);
  m.pos = V.madd(m.pos, m.vel, dt);
  if (((m.t * 20) | 0) !== (((m.t - dt) * 20) | 0)) {
    m.trail.push(m.pos.slice());
    if (m.trail.length > 48) m.trail.shift();
  }

  // 근접신관(Proximity Fuze) 판정: 표적 반경 proxFuzeR(95m) 이내 통과 또는 지정 거리 도달 시 대폭발!
  const isPlayer = m.owner && m.owner.kind === 'player';
  const pool = isPlayer
    ? [...W.bombers, ...W.escorts, ...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])]
    : [W.player];

  for (const A of pool) {
    if (!A || !A.alive) continue;
    const d0 = V.sub(V.madd(A.pos, A.vel || ZERO, -dt), p0);
    const sc = segClosest(d0, V.sub(A.vel || ZERO, m.vel), dt);
    if (sc.dist <= MSPEC.proxFuzeR + (A.radius || 6)) {
      triggerMpbmExplosion(W, m, V.madd(p0, m.vel, sc.t));
      return;
    }
  }

  if (m.targetPt) {
    const scPt = segClosest(V.sub(m.targetPt, p0), V.mul(m.vel, -1), dt);
    if (scPt.dist <= (m.unguided ? 85 : 45)) {
      triggerMpbmExplosion(W, m, V.madd(p0, m.vel, scPt.t));
      return;
    }
  }

  const gh = terrainH(m.pos[0], m.pos[2]);
  m.path = (m.path || 0) + spd * dt;
  const hasPath = Number.isFinite(MSPEC.maxPathM) && MSPEC.maxPathM > 0;
  const pathOut = hasPath && m.path >= MSPEC.maxPathM;   // 지속추진형: 비행거리로 수명 종료
  // 시간 한도는 보조 장치: 지속추진형은 비행거리 시간(maxPathM / speed)의 1.2배보다 먼저 끊지 않는다 (LSWM 48초 x 900m/s = 43km < 사거리 62km)
  const lifeT = hasPath ? Math.max(MSPEC.life, 1.2 * MSPEC.maxPathM / Math.max(1, MSPEC.speed)) : MSPEC.life;
  if (m.pos[1] <= gh + 5 || m.t >= lifeT || pathOut) {
    triggerMpbmExplosion(W, m, [m.pos[0], Math.max(m.pos[1], gh + 10), m.pos[2]]);
  }
}

function stepMpbmBlasts(W, dt) {
  if (!W.mpbmBlasts || !W.mpbmBlasts.length) return;
  for (const b of W.mpbmBlasts) {
    b.t += dt;
    if (b.t >= b.dur) continue;
    const isPlayer = b.owner && b.owner.kind === 'player';
    const curR = b.maxR * (0.45 + 0.55 * Math.pow(b.t / b.dur, 0.35));
    const pool = isPlayer
      ? [...W.bombers, ...W.escorts, ...W.ground, ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []), ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []), ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []), ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : [])]
      : [W.player];
    for (const A of pool) {
      if (!A || !A.alive) continue;
      if (V.dist(A.pos, b.pos) <= curR + (A.radius || 6)) {
        const dmg = b.dps * dt;
        if (isPlayer) recordPlayerDmg(A, 'aim120', dmg);
        hurt(W, A, dmg, b.label || 'MPBM 잔류 열폭풍 구름', isPlayer ? { by: 'player', type: 'aim120' } : null, b.pos, ZERO);
      }
    }
  }
  W.mpbmBlasts = W.mpbmBlasts.filter((b) => b.t < b.dur);
}

function toggleIepws(W) {
  const P = W.player;
  if (!P || !P.alive || !P.hasIepws) return;
  const ISPEC = IEPWS_SPEC;
  if (P.iepwsT > 0) {
    msg(W, `IEPWS 방어막이 이미 가동 중입니다 (${P.iepwsT.toFixed(1)}s 남음 — 후방·측면 레이더/IR 미사일 100% 차단)`, 1.5);
    return;
  }
  if (!P.iepwsReady) P.iepwsReady = Array(ISPEC.charges).fill(0);
  const k = P.iepwsReady.findIndex((r) => W.t >= r);
  if (k < 0) {
    msg(W, `IEPWS 재충전 대기 중 (${(Math.min(...P.iepwsReady) - W.t).toFixed(1)}s 남음)`, 1.5);
    return;
  }
  P.iepwsReady[k] = W.t + ISPEC.cooldown;
  P.iepwsT = ISPEC.duration;
  // 가동 즉시 플레이어를 향한 모든 적기 레이더 락온, 지상/함선 SAM 락온, 비행 중인 모든 미사일(ARH/SARH/IR/SAM)의 유도를 완전히 끊는다 (HOJ 불가)
  for (const e of (W.escorts || [])) {
    if (e.alive && e.rad) { e.rad.state = 'NONE'; e.rad.t = 0; e.rad.lost = 99; }
  }
  for (const g of (W.ground || [])) {
    if (!g.alive) continue;
    if (g.kind === 'sam') { g.state = 'IDLE'; g.lockT = 0; g.salvoLeft = 0; }
    else if (g.kind === 'ship') {
      if (g.samTgt === P) { g.state = 'IDLE'; g.lockT = 0; g.samTgt = null; }
      if (g.samBurstTgt === P) { g.samBurstLeft = 0; g.samBurstTgt = null; }
      if (g.essmTgt === P) { g.essmState = 'IDLE'; g.essmLockT = 0; g.essmTgt = null; }
      if (g.essmBurstTgt === P) { g.essmBurstLeft = 0; g.essmBurstTgt = null; }
    }
  }
  for (const m of (W.missiles || [])) {
    if (m.alive && !m.lost && (m.orig === P || m.tgt === P)) { m.lost = true; m.radiating = false; m.hojMode = false; }
  }
  for (const s of (W.sams || [])) {
    if (s.alive && !s.lost && (s.orig === P || s.tgt === P)) { s.lost = true; s.radiating = false; s.hojMode = false; }
  }
  call(W, `IEPWS (ECM+DIRCM) ACTIVE — ${ISPEC.duration}s ALL-LOCK & GUIDANCE BREAK!`, '#55d8ff');
  msg(W, `IEPWS 가동! ${ISPEC.duration}초 동안 적의 모든 락온(레이더·IR·SAM)과 접근 중인 미사일 유도를 완전히 차단합니다! (HOJ 면역)`, 3.8);
}

function stepMission13(W, dt) {
  const P = W.player, C = MISSION13;
  if (!P || !P.alive || W.cutscene || W.over) return;

  const boss = W.escorts.find((e) => e.alive && e.isAdfx02);
  if (!boss) {
    // 보스 격추 완료! -> V4 킬 스위치 자폭 & ADFX-02 Morgan 해금!
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'bossKilled', true);
    W.phase = 'CLEAR';
    W.over = 'CLEAR';
    if (typeof unlockAce === 'function' && unlockAce('adfx02')) {
      W.unlocked = 'adfx02';
      call(W, 'ADFX-02 MORGAN SPLASH — ADFX-02 MORGAN UNLOCKED!', '#ffd24a');
      msg(W, 'ADFX-02 격추 및 V4 원격 관제 차단 성공! 결전 실험기 ADFX-02 Morgan이 플레이어블 기체로 해금되었습니다! — SP6 CLEAR!', 10);
    } else {
      call(W, 'ADFX-02 MORGAN SPLASH — V4 NEUTRALIZED! SP6 CLEAR!', '#7dff8a');
      msg(W, 'ADFX-02 격추 및 V4 원격 관제 차단 완료! — SP6 CLEAR!', 10);
    }
    return;
  }

  // [FM] V4 발사 컷신: 래리 "…It's Time."(cue v4Launch) 대사가 끝날 즈음 1회 재생 (무전 스킵으로 큐가 비면 즉시, 이벤트가 없으면 150초 후 안전 발동)
  if (!W.v4CutStarted && W.radioDone.start) {
    if (W.v4StartSeenT == null) W.v4StartSeenT = W.t;
    const curCue = W.radioCur && W.radioCur.cue === 'v4Launch';
    const inQueue = (W.radioQueue || []).some((l) => l.cue === 'v4Launch');
    if (curCue || inQueue) W.v4CueArmed = true;
    if ((W.v4CueArmed && !inQueue && (!curCue || W.radioCur.dur <= 0.6)) || (W.t - W.v4StartSeenT > 150)) {
      startV4LaunchCutscene(W);
      return;
    }
  }
  // 1) V4 핵융합 미사일 기폭 제한시간 4분(240초) 카운트다운 (내부 변수명 v2Timer는 호환을 위해 유지)
  if (W.v2Timer != null) {
    const prevT = W.v2Timer;
    W.v2Timer = Math.max(0, W.v2Timer - dt);
    if (prevT > 180 && W.v2Timer <= 180) {
      call(W, 'V4 DETONATION: T-03:00', '#ffd24a');
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'v2_180', false);
    } else if (prevT > 120 && W.v2Timer <= 120) {
      call(W, 'V4 DETONATION: T-02:00', '#ff9a3c');
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'v2_120', false);
    } else if (prevT > 60 && W.v2Timer <= 60) {
      call(W, 'WARNING — V4 DETONATION: T-01:00!', '#ff3a3a');
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'v2_60', true);
    } else if (prevT > 30 && W.v2Timer <= 30) {
      call(W, 'CRITICAL — V4 DETONATION IN 30s!', '#ff2222');
      if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'v2_30', true);
    } else if (W.v2Timer <= 0) {
      W.flash = 1.6;
      W.over = 'FAIL';
      W.deathCause = '시간 초과 (4분 경과): V4 핵융합 미사일 기폭';
      call(W, 'V4 DETONATED — MISSION FAILED', '#ff2222');
      msg(W, W.deathCause, 12);
      return;
    }
  }

  // 2) 보스 체력에 따른 3페이즈 무장 전환 (Phase 1: TLS -> Phase 2: MPBM -> Phase 3: IEPWS + 강제 헤드온)
  const hpFrac = boss.hp / (boss.hpMax || C.bossHp);
  if (boss.adfxPhase === 1 && hpFrac <= C.phase2HpFrac) {
    boss.adfxPhase = 2;
    if (boss.tls) { boss.tls.state = 'IDLE'; boss.tls.timer = 0; }
    boss.mpbmCd = 0.8;
    if (typeof spawnStonehengeShockwave === 'function') {
      spawnStonehengeShockwave(W, boss.pos, 260, 1.2, 'rgba(255, 145, 50, 0.90)');
    }
    call(W, 'PHASE 2 // MPBM UNGUIDED ROCKET BURST!', '#ff9a3c');
    msg(W, 'ADFX-02 2페이즈 돌입 [MPBM 개방]! 보스가 무유도 고속 로켓 산탄(반경 340m 근접신관 화염폭풍)을 발사합니다!', 6);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'phase2_mpbm', false);
  } else if (boss.adfxPhase < 3 && hpFrac <= C.phase3HpFrac) {
    boss.adfxPhase = 3;
    if (boss.tls) { boss.tls.state = 'IDLE'; boss.tls.timer = 0; }
    boss.joustState = 'PASS_COAST';
    boss.joustTimer = 0;
    if (typeof spawnStonehengeShockwave === 'function') {
      spawnStonehengeShockwave(W, boss.pos, 320, 1.4, 'rgba(85, 216, 255, 0.95)');
    }
    call(W, 'PHASE 3 // ECM POD ONLINE — REAR MISSILES DEFLECTED!', '#55d8ff');
    msg(W, 'ADFX-02 3페이즈 돌입 [ECM 포드 전개]! 후방·측면에서 날아드는 미사일은 유도가 흐트러져 기체 옆으로 빗나갑니다! 정면(헤드온) 교차 순간에만 공격이 통합니다!', 7);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'phase3_ecm', false);
  }
}

function calcEntityCloudDensity(W, pos) {
  if (!W || !W.env || !pos) return 0;
  const env = W.env;
  const wt = (typeof WEATHER_TYPES !== 'undefined' && WEATHER_TYPES[env.weather]) || { cloudAltRange: [2000, 3200], cloudCover: 0.1 };
  let densVal = 0;
  // 미션 6 협곡 상부 다우운(CANYON_OVERCAST): 협곡 상단(고도 700m ~ 1320m) 전체에 두꺼운 구름층이 깔려 있음
  if (env.weather === 'CANYON_OVERCAST') {
    const y = pos[1];
    if (y >= 680 && y <= 1360) {
      const mid = 960, half = 320;
      densVal = Math.max(densVal, clamp(1 - Math.abs(y - mid) / half, 0.25, 0.95));
    }
  }
  if (env.clouds && env.clouds.length) {
    for (let i = 0; i < env.clouds.length; i++) {
      const c = env.clouds[i];
      const dy = Math.abs(pos[1] - c.y);
      if (dy > c.thick) continue;
      const dx = pos[0] - c.x, dz = pos[2] - c.z;
      const dh = Math.hypot(dx, dz);
      if (dh < c.r) {
        const k = (1 - dh / c.r) * (1 - dy / c.thick);
        if (k > densVal) densVal = k;
      }
    }
  }
  return clamp(densVal, 0, 1);
}

function buildLightningBolt3D(x, z, topY, botY, hitPlayer) {
  const segs = [];
  const steps = 9;
  let cx = x, cz = z;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const y = topY + (botY - topY) * u;
    if (i > 0 && i < steps) {
      const jitter = hitPlayer ? 55 : 140;
      cx += (rnd() - 0.5) * 2 * jitter;
      cz += (rnd() - 0.5) * 2 * jitter;
    } else if (i === steps) {
      cx = x;
      cz = z;
    }
    segs.push([cx, y, cz]);
  }
  return { x, z, topY, botY, hitPlayer: !!hitPlayer, t: 0, dur: hitPlayer ? 0.52 : 0.36, segs };
}

function triggerStormLightningStrike(W, P) {
  if (!W || !P || !P.alive) return false;
  const env = W.env || (W.env = {});
  const dmg = 9.5;
  if (typeof hurt === 'function') {
    hurt(W, P, dmg, '폭풍우 낙뢰 직격(Lightning Direct Strike)');
  } else {
    P.hp = Math.max(1, (P.hp || 100) - dmg);
  }
  // 1) 일시 레이더 다운/재부팅 (6.0초) + 락온 즉시 해제
  P.radarEmpT = Math.max(P.radarEmpT || 0, 6.0);
  if (P.radar) {
    P.radar.tgt = null;
    P.radar.sttSet = [];
    P.radar.tracks = {};
    P.radar.mode = 'EMP';
  }
  P.irTgt = null;
  P.gmtiLock = null;

  // 2) 기수 하강 피치 킥 (고정익·헬기 모두 기수가 급격히 아래로 내려감)
  if (P.ac && P.ac.isHeli) {
    P.heliPitch = clamp((P.heliPitch || 0) - 0.38, -72 * D2R, 72 * D2R);
    if (P.vel) P.vel[1] -= 6.5;
  } else {
    const dPit = -0.26;
    if (P.f && P.u && P.r) {
      const nf = V.norm(V.add(V.mul(P.f, Math.cos(dPit)), V.mul(P.u, Math.sin(dPit))));
      P.f = nf;
      P.u = V.norm(V.cross(P.f, P.r));
    }
    if (P.w) P.w[0] = (P.w[0] || 0) - 1.25;
    if (P.vel) P.vel[1] -= 8.0;
  }

  // 3) 3D 낙뢰 볼트 + 섬광 + 카메라 흔들림 + 경보
  if (!Array.isArray(W.lightningBolts)) W.lightningBolts = [];
  W.lightningBolts.push(buildLightningBolt3D(P.pos[0], P.pos[2], P.pos[1] + 2400, Math.max(0, P.pos[1] - 40), true));
  env.lightningFlash = 1.0;
  W.camShake = Math.max(W.camShake || 0, 0.75);
  if (typeof SFX !== 'undefined' && SFX && typeof SFX.exp === 'function') SFX.exp();
  if (typeof call === 'function') call(W, '⚡ LIGHTNING DIRECT HIT — RADAR REBOOTING (6s)', '#ffdf5c');
  if (typeof msg === 'function') msg(W, '⚡ 폭풍우 낙뢰 직격! 기체 경미한 손상, 기수 강하 충격 및 레이더 일시 다운 (6초 후 자동 복구)', 4.2);
  return true;
}

function stepEnvironment(W, dt) {
  if (!W.env && typeof initMissionEnvironment === 'function') initMissionEnvironment(W);
  const env = W.env;
  if (!env) return;

  // 0) 멀티플레이 서버 권위 시간대·기상·바람 동기화
  const mpEnv = W.isMultiplayer && W.mpMatch && W.mpMatch.conquest && W.mpMatch.conquest.env;
  if (mpEnv) {
    if (typeof mpEnv.clockMin === 'number') env.clockMin = mpEnv.clockMin;
    if (mpEnv.weather && mpEnv.weather !== env.weather) {
      env.weather = mpEnv.weather;
      env.clouds = typeof generateCloudCells === 'function' ? generateCloudCells(W.mission, env.weather) : env.clouds;
      const wObj = (typeof WEATHER_TYPES !== 'undefined' && WEATHER_TYPES[env.weather]) || WEATHER_TYPES.CLEAR;
      if (typeof call === 'function') call(W, `WEATHER SHIFT — ${wObj.short}`, env.weather === 'STORM' ? '#ff6a5a' : '#7dd3fc');
      if (typeof msg === 'function') msg(W, `[전장 기상 변화] 전선 기상이 [${wObj.name}] 상태로 전환되었습니다. (${formatClockHHMM(env.clockMin)})`, 4.2);
    }
    env.nextWeather = mpEnv.nextWeather || null;
    env.weatherChangeInSec = Number(mpEnv.weatherChangeInSec) || 0;
    env.windVec = Array.isArray(mpEnv.windVec) ? mpEnv.windVec.slice(0, 3) : [6, 0, 2];
    env.gustStrength = Number(mpEnv.gustStrength) || 0.2;
  } else {
    // 1) 싱글플레이 실시간 가속 시각 진행 (미션 5, 미션 6.5, SP 미션 등)
    if (env.dynamicTime && env.timeScale > 0 && !W.over) {
      const dMin = dt * env.timeScale;
      env.clockMin = (env.clockMin + dMin) % 1440;
      env.accumMin = (env.accumMin || 0) + dMin;

      // 미션 5: 매 30분(인게임 시간) 경과마다 40% 확률로 기상이 흐림 -> 악천후로 악화
      if (env.degradeIntervalMin > 0 && env.accumMin >= env.nextDegradeMin) {
        env.nextDegradeMin += env.degradeIntervalMin;
        if (env.weather !== 'STORM' && rnd() < (env.degradeProb || 0.40)) {
          const prevW = env.weather;
          env.weather = (prevW === 'CLEAR' || prevW === 'SCATTERED') ? 'CLOUDY' : 'STORM';
          env.clouds = typeof generateCloudCells === 'function' ? generateCloudCells(W.mission, env.weather) : env.clouds;
          const wObj = WEATHER_TYPES[env.weather] || WEATHER_TYPES.CLOUDY;
          call(W, `WEATHER DETERIORATING — ${wObj.short}`, env.weather === 'STORM' ? '#ff6a5a' : '#ffd24a');
          msg(W, `[기상 악화] 전선 기상이 [${wObj.name}] 상태로 악화되었습니다! (${formatClockHHMM(env.clockMin)})`, 4.5);
        }
      }
    }
    // 싱글플레이 기상별 기본 풍속/돌풍 벡터
    const wMag = env.weather === 'STORM' ? 21.0 : env.weather === 'CLOUDY' ? 10.5 : 4.5;
    const wAng = 0.65 + Math.sin((W.t || 0) * 0.03) * 0.35;
    env.windVec = [Math.cos(wAng) * wMag, 0, Math.sin(wAng) * wMag];
    env.gustStrength = env.weather === 'STORM' ? 0.92 : env.weather === 'CLOUDY' ? 0.36 : 0.14;
  }

  // 2) 플레이어 구름 진입 농도 · 레이더 EMP 타이머 · 악천후 난기류 업데이트
  const P = W.player;
  const wt = (typeof WEATHER_TYPES !== 'undefined' && WEATHER_TYPES[env.weather]) || WEATHER_TYPES.CLEAR;
  if (P && P.alive) {
    if ((P.radarEmpT || 0) > 0) {
      P.radarEmpT = Math.max(0, P.radarEmpT - dt);
      if (P.radarEmpT <= 0 && P.radar && P.radar.mode === 'EMP') {
        P.radar.mode = 'TWS';
        if (typeof call === 'function') call(W, 'RADAR SYSTEMS ONLINE', '#54f0a0');
      }
    }
    const targetCloud = calcEntityCloudDensity(W, P.pos);
    env.inCloud = (env.inCloud || 0) + (targetCloud - (env.inCloud || 0)) * Math.min(1, dt * 4.5);

    // 악천후(STORM) 및 구름 내부 비행 시 미세 난기류(Turbulence) 적용
    const turbAmp = (wt.gustAmp || 0) + (env.inCloud || 0) * 0.10;
    if (!P.onGround && turbAmp > 0.01 && P.w) {
      const t = W.t;
      P.w[0] += Math.sin(t * 6.3 + 1.1) * turbAmp * 0.28 * dt;
      P.w[1] += Math.cos(t * 4.7 + 2.3) * turbAmp * 0.22 * dt;
      P.w[2] += Math.sin(t * 8.1 + 0.5) * turbAmp * 0.55 * dt;
    }
  } else {
    env.inCloud = 0;
  }

  // 3) 3D 번개 볼트 수명 갱신 및 악천후(STORM) 벼락 · 확률적 직격 처리
  if (!Array.isArray(W.lightningBolts)) W.lightningBolts = [];
  for (let i = W.lightningBolts.length - 1; i >= 0; i--) {
    W.lightningBolts[i].t += dt;
    if (W.lightningBolts[i].t >= W.lightningBolts[i].dur) W.lightningBolts.splice(i, 1);
  }
  if (wt.lightning) {
    env.lightningFlash = Math.max(0, (env.lightningFlash || 0) - dt * 2.8);
    env.lightningCd = (env.lightningCd != null ? env.lightningCd : 3.5) - dt;
    if (env.lightningCd <= 0) {
      env.lightningCd = 3.2 + rnd() * 6.5;
      env.lightningFlash = 0.72 + rnd() * 0.28;
      if (P && P.pos) {
        const ang = rnd() * Math.PI * 2;
        const dist = 1400 + rnd() * 6800;
        const bx = P.pos[0] + Math.cos(ang) * dist;
        const bz = P.pos[2] + Math.sin(ang) * dist;
        const gy = typeof terrainH === 'function' ? terrainH(bx, bz) : 0;
        W.lightningBolts.push(buildLightningBolt3D(bx, bz, gy + 4200 + rnd() * 1400, gy, false));
      }
    }
    // 확률적 플레이어 낙뢰 직격 판정 (체공 중일 때만, 구름/고고도일수록 위험 상승, 최소 26~44초 간격)
    if (P && P.alive && !P.onGround && !W.over && !W.god) {
      env.directStrikeCd = (env.directStrikeCd != null ? env.directStrikeCd : 22) - dt;
      if (env.directStrikeCd <= 0) {
        const altBonus = clamp((P.pos[1] - 400) / 5000, 0, 1) * 0.028;
        const cloudBonus = (env.inCloud || 0) * 0.055;
        const hitChancePerSec = 0.022 + altBonus + cloudBonus;
        if (rnd() < hitChancePerSec * dt) {
          triggerStormLightningStrike(W, P);
          env.directStrikeCd = 28 + rnd() * 18;
        }
      }
    }
  } else {
    env.lightningFlash = 0;
  }
}

function getGlocProfile(ac, aoaLimOn, p) {
  if (p && p.ravenCoreDetached) {
    return { tier: 'RAVEN_CORE_IMMUNE', immune: true, posOnset: 99, negOnset: -99, posDiv: 12.0, negDiv: 6.0, strainMul: 0, recMul: 3.5 };
  }
  if (aoaLimOn) {
    return { tier: 'AOA_IMMUNE', immune: true, posOnset: 99, negOnset: -99, posDiv: 10.0, negDiv: 5.0, strainMul: 0, recMul: 3.0 };
  }
  const k = ac && ac.key;
  if (k === 'adf11f') {
    return { tier: 'GEN7_RAVEN', immune: false, posOnset: 28.0, negOnset: -12.0, posDiv: 11.0, negDiv: 5.5, strainMul: 0.12, recMul: 2.8 };
  }
  if (k === 'x40' || k === 'cfa44' || k === 'pwmk1' || k === 'adfx02' || k === 'x02s'
    || k === 'xfa27' || k === 'xfa27rail' || k === 'adf01' || k === 'adf01helios' || k === 'fa36' || k === 'ea36') {
    return { tier: 'FICTIONAL_6G', immune: false, posOnset: 24.0, negOnset: -10.0, posDiv: 10.0, negDiv: 5.0, strainMul: 0.18, recMul: 2.4 };
  }
  if (k === 'f47' || k === 'faxx' || k === 'j50' || k === 'j36' || k === 'pakdp' || k === 'pakda' || k === 'gcap' || k === 'fcas' || k === 'kfxx' || k === 'f3_jp') {
    return { tier: 'REAL_6G', immune: false, posOnset: 14.0, negOnset: -5.5, posDiv: 6.5, negDiv: 3.4, strainMul: 0.42, recMul: 1.7 };
  }
  return { tier: 'STD', immune: false, posOnset: 5.5, negOnset: -2.2, posDiv: 4.2, negDiv: 2.2, strainMul: 1.0, recMul: 1.0 };
}

function getTwsSalvoMax(ac) {
  if (!ac || ac.noRadar) return 0;
  if (ac.twsSalvoMax != null) return ac.twsSalvoMax;
  const rp = (typeof getRadarProfile === 'function') ? getRadarProfile(ac) : null;
  if (rp && rp.noTws) return 0;
  if ((ac.maxStt || 0) >= 4) return 4;
  if ((ac.maxStt || 0) >= 2) return ac.maxStt;
  if (rp && (rp.gen === 'AESA' || rp.gen === 'PESA')) return 4;
  return 0;
}

function repinTwsToCurrentTarget(W, P) {
  if (!P || !P.radar) return [];
  const R = P.radar;
  const maxN = Math.max(1, getTwsSalvoMax(P.ac));
  R.sttSet = [];
  for (const id in R.tracks) {
    if (R.tracks[id]) R.tracks[id].tws = false;
  }
  const live = [];
  for (const id in R.tracks) {
    const tr = R.tracks[id];
    if (!tr || !tr.e || !tr.e.alive || tr.age > 3.0) continue;
    if (isStealthBlocked(P, tr.e, false) || isIepwsRearBlocked(P.pos, tr.e)) continue;
    live.push({ id: tr.e.id, tr, d: V.dist(P.pos, tr.e.pos), crippled: isAirTargetCrippled(tr.e) ? 1 : 0 });
  }
  if (!live.length) {
    P.twsPinnedIds = [];
    R.mode = 'RWS';
    return [];
  }
  let primary = live.find((x) => x.id === R.tgt);
  if (!primary) {
    live.sort((a, b) => (a.crippled - b.crippled) || (a.d - b.d));
    primary = live[0];
    R.tgt = primary.id;
  }
  const rest = live
    .filter((x) => x.id !== primary.id)
    .sort((a, b) => (a.crippled - b.crippled) || (a.d - b.d));
  const chosen = [primary, ...rest].slice(0, maxN);
  const pinned = [];
  for (const item of chosen) {
    item.tr.tws = true;
    pinned.push(item.id);
  }
  P.twsPinnedIds = pinned;
  R.mode = pinned.length ? 'TWS' : 'RWS';
  return pinned;
}

function toggleTwsSalvo(W) {
  const P = W && W.player;
  if (!P || !P.alive) return false;
  const maxN = getTwsSalvoMax(P.ac);
  if (maxN < 2 || P.ac.noRadar) {
    msg(W, `${P.ac ? P.ac.name : '기체'}는 TWS 다표적 동시 살보를 지원하지 않습니다`, 2.0);
    return false;
  }
  if (P.radar && (P.radar.sensor === 'OFF' || P.radar.sensor === 'IRST')) {
    msg(W, 'TWS 살보는 레이더 ON 상태에서만 활성화됩니다 (I키로 레이더 전환)', 2.0);
    return false;
  }
  const R = P.radar;
  const alreadyPinnedOnCurrent = !!(
    P.twsSalvo
    && R.mode === 'TWS'
    && Array.isArray(P.twsPinnedIds)
    && P.twsPinnedIds.length > 0
    && (!R.tgt || P.twsPinnedIds[0] === R.tgt)
  );
  if (alreadyPinnedOnCurrent) {
    P.twsSalvo = false;
    P.twsSalvoQueue = [];
    P.twsPinnedIds = [];
    for (const id in R.tracks) {
      if (R.tracks[id]) R.tracks[id].tws = false;
    }
    if (!R.sttSet.length) R.mode = 'RWS';
    call(W, 'TWS SINGLE FIRE', '#ccc');
    msg(W, 'TWS 다표적 살보 및 자동 추종 해제 (단발 사격 모드)', 1.8);
    return false;
  }
  P.twsSalvo = true;
  const pinned = repinTwsToCurrentTarget(W, P);
  const t1 = pinned[0] && R.tracks[pinned[0]] && R.tracks[pinned[0]].e;
  const t1Name = t1 ? (t1.callsign || t1.name || t1.id) : '표적 대기';
  call(W, `TWS AUTO-FOLLOW ON (MAX ${maxN})`, '#5cf');
  msg(W, `TWS 타겟 재지정 완료: [T1] ${t1Name} 포함 ${pinned.length}기 지정 · 표적 변경(T) 시 자동 추종`, 3.0);
  return true;
}

function getTwsSalvoTargets(W, P, wpnType) {
  if (!P || !P.alive || !P.radar || P.radar.sensor === 'OFF' || P.radar.sensor === 'IRST') return [];
  const maxN = getTwsSalvoMax(P.ac);
  if (maxN < 2) return [];
  const R = P.radar;
  const maxR = wpnType ? maxLaunchRange(wpnType, P.pos[1], P) : 95000;
  const pinnedOrder = Array.isArray(P.twsPinnedIds) ? P.twsPinnedIds : [];
  const cands = [];
  for (const id in R.tracks) {
    const tr = R.tracks[id];
    if (!tr || !tr.e || !tr.e.alive || tr.age > 3.0) continue;
    if (isStealthBlocked(P, tr.e, false) || isIepwsRearBlocked(P.pos, tr.e)) continue;
    const d = V.dist(P.pos, tr.e.pos);
    if (d > maxR) continue;
    const pinIdx = pinnedOrder.indexOf(tr.e.id);
    cands.push({
      e: tr.e,
      d,
      primary: tr.e.id === R.tgt ? 0 : 1,
      pinRank: pinIdx >= 0 ? pinIdx : 99,
      crippled: isAirTargetCrippled(tr.e) ? 1 : 0,
    });
  }
  cands.sort((a, b) => (a.primary - b.primary) || (a.pinRank - b.pinRank) || (a.crippled - b.crippled) || (a.d - b.d));
  return cands.slice(0, maxN).map((c) => c.e);
}

function stepTwsSalvoQueue(W, P, dt) {
  if (!P || !P.alive || !P.twsSalvoQueue || !P.twsSalvoQueue.length) return;
  for (let i = P.twsSalvoQueue.length - 1; i >= 0; i--) {
    const item = P.twsSalvoQueue[i];
    item.delay -= dt;
    if (item.delay <= 0) {
      P.twsSalvoQueue.splice(i, 1);
      if (item.tgt && item.tgt.alive && (P.st[item.sk] || 0) > 0) {
        triggerStealthBayOpen(P);
        P.st[item.sk]--;
        launch(W, P, item.type, item.tgt);
      }
    }
  }
}

function toggleTowedDecoy(W) {
  const P = W && W.player;
  if (!P || !P.alive || !P.ac || !P.ac.towedDecoy) {
    if (P && P.alive) msg(W, '예인형 레이더 디코이 미탑재 기체입니다', 1.8);
    return false;
  }
  const spec = P.ac.towedDecoy;
  if (!P.decoy) {
    P.decoy = { active: false, t: 0, pos: P.pos.slice(), ent: null, ready: Array(spec.charges || 2).fill(0), spec };
  }
  if (P.decoy.active) {
    msg(W, `${spec.name} 예인 디코이 이미 전개 중 (${P.decoy.t.toFixed(0)}s 남음)`, 1.5);
    return false;
  }
  const slotIdx = P.decoy.ready.findIndex((r) => W.t >= r);
  if (slotIdx < 0) {
    const waitS = Math.max(0, Math.min(...P.decoy.ready) - W.t);
    msg(W, `${spec.name} 예인 디코이 재충전 대기 중 (${waitS.toFixed(0)}s)`, 1.8);
    return false;
  }
  P.decoy.ready[slotIdx] = W.t + (spec.cooldown || 28);
  P.decoy.active = true;
  P.decoy.t = spec.duration || 40;
  P.decoy.pos = V.madd(P.pos, P.f, -(spec.cableLen || 120));
  P.decoy.pos[1] = Math.max(terrainH(P.decoy.pos[0], P.decoy.pos[2]) + 8, P.decoy.pos[1]);
  P.decoy.ent = {
    id: ++_id, type: 'chaff', isTowedDecoy: true, alive: true, t: 0, life: (spec.duration || 40) + 5,
    pos: P.decoy.pos.slice(), vel: P.vel.slice(),
  };
  call(W, `${spec.name} TOWED DECOY DEPLOYED`, '#7dff8a');
  msg(W, `${spec.name} 예인형 레이더 디코이 후방 ${spec.cableLen || 120}m 전개! (${P.decoy.t.toFixed(0)}s간 레이더 미사일 ${Math.round((spec.interceptChance || 0.85) * 100)}% 유인)`, 3.2);
  return true;
}

function stepTowedDecoy(W, P, dt) {
  if (!P || !P.alive || !P.decoy || !P.decoy.active) return;
  const D = P.decoy, spec = D.spec || (P.ac && P.ac.towedDecoy) || { cableLen: 120, range: 2500, interceptChance: 0.85, name: 'AN/ALE-50' };
  D.t -= dt;
  const cableLen = spec.cableLen || 120;
  const rearDir = V.len(P.vel) > 20 ? V.mul(V.norm(P.vel), -1) : V.mul(P.f, -1);
  D.pos = V.madd(P.pos, rearDir, cableLen);
  const gh = terrainH(D.pos[0], D.pos[2]);
  if (D.pos[1] < gh + 8) D.pos[1] = gh + 8;
  if (D.ent) {
    D.ent.pos = D.pos.slice();
    D.ent.vel = P.vel.slice();
    D.ent.alive = true;
  }

  // 적 공대공 레이더 미사일(ARH/SARH) 및 적 지대공/함대공 SAM 유인 및 피격 절단 판정
  const checkPool = [
    ...(W.missiles || []).filter((m) => m.alive && !m.lost && m.owner && m.owner.side !== 0 && m.w && (m.w.seek === 'ARH' || m.w.seek === 'SARH')),
    ...(W.sams || []).filter((s) => s.alive && !s.lost),
  ];
  for (const m of checkPool) {
    if (!D.active) break;
    // 이미 디코이로 유인된 미사일이 디코이 근접 시 폭발하며 케이블 절단
    if (m.divertedToDecoy && m.tgt === D.ent) {
      if (V.dist(m.pos, D.pos) < 28) {
        m.alive = false;
        D.active = false;
        D.t = 0;
        if (D.ent) D.ent.alive = false;
        W.fx.push({ type: 'boom', pos: D.pos.slice(), t: 0, big: false });
        call(W, `${spec.name} DECOY INTERCEPTED MISSILE!`, '#7dff8a');
        msg(W, `${spec.name} 예인 디코이가 적 레이더 미사일을 대신 유인하여 피격·절단되었습니다!`, 3.2);
        return;
      }
      continue;
    }
    const targetingPlayer = (m.tgt === P) || (m.orig === P && m.tgt && m.tgt.kind === 'player');
    if (!targetingPlayer || m._decoyRolled === D.ent.id) continue;
    const dToP = V.dist(m.pos, P.pos);
    if (dToP <= (spec.range || 2500)) {
      m._decoyRolled = D.ent.id;
      if (rnd() < (spec.interceptChance || 0.85)) {
        m.tgt = D.ent;
        m.divertedToDecoy = true;
        if (m.pit != null) m.pit = true;
        if (m.active != null) m.active = true;
        msg(W, `${spec.name} 디코이 신호 포착 — 접근 중인 적 레이더 미사일이 후방 디코이로 유인되었습니다!`, 2.2);
      }
    }
  }

  if (D.t <= 0) {
    D.active = false;
    D.t = 0;
    if (D.ent) D.ent.alive = false;
    msg(W, `${spec.name} 예인 디코이 작동 종료 (자동 분리)`, 2.0);
  }
}

function calcRocketCcip(W, P) {
  if (!P || !P.alive || !P.hasRocket) return null;
  const spec = rocketSpec(P);
  let pos = V.madd(P.pos, P.f, 8);
  let vel = V.madd(P.vel, P.f, spec.speed * 0.82);
  const stepDt = 0.08;
  const maxSteps = Math.min(75, Math.ceil((spec.life || 8) / stepDt));
  for (let i = 0; i < maxSteps; i++) {
    const t = i * stepDt;
    if (t < (spec.burnT || 1.0)) {
      const spd = V.len(vel) || 1;
      const dir = V.mul(vel, 1 / spd);
      vel = V.mul(dir, Math.min(spec.speed, spd + (spec.accel || 250) * stepDt));
    }
    if (typeof stepBallisticVelocity === 'function') {
      stepBallisticVelocity(vel, pos, { kind: 'rocket', caliberMm: spec.caliberMm || 70 }, stepDt, W && W.env && W.env.windVec);
    } else {
      vel[1] -= G0 * stepDt;
    }
    const nxt = V.madd(pos, vel, stepDt);
    const gh = terrainH(nxt[0], nxt[2]);
    if (nxt[1] <= gh) {
      const frac = clamp((pos[1] - terrainH(pos[0], pos[2])) / Math.max(0.01, (pos[1] - terrainH(pos[0], pos[2])) - (nxt[1] - gh)), 0, 1);
      const hit = [
        pos[0] + (nxt[0] - pos[0]) * frac,
        gh,
        pos[2] + (nxt[2] - pos[2]) * frac,
      ];
      const dist = V.dist(P.pos, hit);
      return { pos: hit, dist, inRange: dist <= (spec.range || 5500) };
    }
    pos = nxt;
    if (V.dist(P.pos, pos) > (spec.range || 5500) * 1.15) break;
  }
  return null;
}

function fireRocketSingle(W, P) {
  if (!P || !P.alive || !P.hasRocket) return false;
  if ((P.st.rocket || 0) <= 0) {
    msg(W, `${rocketSpec(P).name} 로켓 소진`, 1.5);
    return false;
  }
  const spec = rocketSpec(P);
  P.st.rocket--;
  P.rocketSide = -(P.rocketSide || 1);
  const relRkt = consumePylonStore(P, 'rocket', P.rocketKind || 'hydra70', P.rocketSide);
  P.rocketCd = spec.fireInterval || 0.11;
  const sp = spec.spread || 0.009;
  const dir = V.norm(V.add(V.add(P.f, V.mul(P.r, rsym(sp))), V.mul(P.u, rsym(sp))));
  const mntRkt = (typeof resolveWeaponLaunchMount === 'function')
    ? resolveWeaponLaunchMount(P, 'rocket', P.rocketKind || 'hydra70', relRkt, P.rocketSide)
    : null;
  const launchPos = mntRkt ? mntRkt.pos : V.add(V.madd(P.pos, P.f, 7), V.mul(P.r, P.rocketSide * 3.2));
  if (!W.rockets) W.rockets = [];
  W.rockets.push({
    id: ++_id, spec, name: spec.name, owner: P,
    pos: launchPos, mountType: mntRkt ? mntRkt.mountType : 'underwing',
    vel: V.madd(P.vel, dir, spec.speed * 0.78),
    t: 0, alive: true, trail: [launchPos.slice()],
  });
  if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++;
  return true;
}

function fireWingRocket(W, w, T, wingMul) {
  if (!w || !w.alive || (w.st.rocket || 0) <= 0 || !T || !T.alive) return false;
  const spec = rocketSpec(w);
  w.st.rocket--;
  w.rocketSide = -(w.rocketSide || 1);
  const launchPos = V.add(V.madd(w.pos, w.f, 7), V.mul(w.r, w.rocketSide * 3.0));
  const d = V.dist(launchPos, T.pos);
  const maxSpd = spec.speed || 700;
  const los = V.norm(V.sub(T.pos, launchPos));
  const initSpd = clamp(V.dot(w.vel || ZERO, los) + maxSpd * 0.78, maxSpd * 0.72, maxSpd);
  const avgSpd = 0.5 * (initSpd + maxSpd);
  const tof = clamp(d / Math.max(220, avgSpd), 0.15, 6.0);
  const tv = T.vel || ZERO;
  const aimPos = [
    T.pos[0] + tv[0] * tof,
    T.pos[1] + 0.5 * G0 * tof * tof,
    T.pos[2] + tv[2] * tof,
  ];
  const baseDir = V.norm(V.sub(aimPos, launchPos));
  const sp = (spec.spread || 0.009) * 0.85;
  const dir = V.norm(V.add(V.add(baseDir, V.mul(w.r, rsym(sp))), V.mul(w.u, rsym(sp))));
  if (!W.rockets) W.rockets = [];
  W.rockets.push({
    id: ++_id, spec, name: spec.name + ' (아군)', owner: w,
    fromWing: true, wingMul: wingMul != null ? wingMul : 0.72,
    pos: launchPos,
    vel: V.mul(dir, initSpd),
    t: 0, alive: true, trail: [launchPos.slice()],
  });
  return true;
}

function rocketExplode(W, r, pos) {
  const S = r.spec || ROCKET_HYDRA;
  r.alive = false;
  W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: S.radius >= 24 });
  const wingMul = r.wingMul != null ? r.wingMul : (r.fromWing ? 0.5 : 1.0);
  const pool = [
    ...(W.ground || []),
    ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []),
    ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []),
    ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []),
    ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []),
    ...(W.allies || []),
  ];
  let hit = 0;
  for (const A of pool) {
    if (!A.alive) continue;
    const d = V.dist(A.pos, pos);
    if (d > S.radius + (A.radius || 0)) continue;
    const k = clamp(d / S.radius, 0, 1);
    const matchMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul(S.key || 'hydra70', A) : 1.0;
    const dmg = S.dmg * (1 - 0.55 * k) * wingMul * matchMul;
    hurt(W, A, dmg, r.fromWing ? (S.name + ' (아군)') : S.name);
    if (!A.friendly) hit++;
  }
  if (typeof mpSurfaceSplash === 'function') hit += mpSurfaceSplash(W, pos, S.radius, S.dmg * wingMul, S.name, { skip: !!r.fromWing, includeRemote: true, falloff: 0.55 });
  if (!r.fromWing && hit > 0 && W.stats && W.stats.hits) W.stats.hits.agm++;
}

function stepRockets(W, dt) {
  if (!W.rockets || !W.rockets.length) return;
  const hitPool = [
    ...(W.ground || []),
    ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []),
    ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []),
    ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []),
    ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []),
  ];
  for (const r of W.rockets) {
    if (!r.alive) continue;
    const S = r.spec || ROCKET_HYDRA;
    r.t += dt;
    const p0 = r.pos.slice();
    if (r.t < (S.burnT || 1.0)) {
      const spd = V.len(r.vel) || 1;
      const dir = V.mul(r.vel, 1 / spd);
      r.vel = V.mul(dir, Math.min(S.speed, spd + (S.accel || 250) * dt));
    }
    if (typeof stepBallisticVelocity === 'function') {
      stepBallisticVelocity(r.vel, r.pos, { kind: 'rocket', caliberMm: S.caliberMm || 70 }, dt, W && W.env && W.env.windVec);
    } else {
      r.vel[1] -= G0 * dt;
    }
    r.pos = V.madd(r.pos, r.vel, dt);
    if (r.trail.length < 18) r.trail.push(r.pos.slice());
    else { r.trail.shift(); r.trail.push(r.pos.slice()); }

    let hitObj = null;
    for (const A of hitPool) {
      if (!A.alive) continue;
      const d0 = V.sub(A.pos, p0);
      const sc = segClosest(d0, V.mul(r.vel, -1), dt);
      if (sc.dist < (A.radius || 10) + 4) { hitObj = A; break; }
    }
    if (hitObj) {
      rocketExplode(W, r, r.pos);
      continue;
    }
    const gh = terrainH(r.pos[0], r.pos[2]);
    if (r.pos[1] <= gh) {
      const h0 = p0[1] - terrainH(p0[0], p0[2]);
      const h1 = r.pos[1] - gh;
      const frac = h0 > h1 ? clamp(h0 / Math.max(1e-4, h0 - h1), 0, 1) : 1;
      const ix = p0[0] + (r.pos[0] - p0[0]) * frac;
      const iz = p0[2] + (r.pos[2] - p0[2]) * frac;
      rocketExplode(W, r, [ix, terrainH(ix, iz), iz]);
      continue;
    }
    if (r.t >= (S.life || 8.5)) r.alive = false;
  }
}

function findVikhrTarget(W, P) {
  if (!P || !P.alive || !P.hasVikhr) return null;
  const S = typeof VIKHR !== 'undefined' ? VIKHR : { range: 11000, gimbalDeg: 45, maxAirTargetSpd: 260 };
  const dir = P.seekDir || P.f;
  const gimbRad = (S.gimbalDeg || 45) * D2R;
  const groundPool = [
    ...(W.ground || []),
    ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []),
    ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []),
    ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []),
    ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []),
  ];
  const airPool = [...(W.bombers || []), ...(W.escorts || [])].filter((e) => {
    if (!e.alive) return false;
    const spd = V.len(e.vel || ZERO);
    return spd <= (S.maxAirTargetSpd || 260) || e.kind === 'bomber' || e.isSluav || e.isAasPart || e.isBfmDrone;
  });

  // LANTIRN/SOLT-25 타게팅 포드 락온 표적이 사거리 및 ±45° 짐벌 내라면 최우선
  if (P.tgpTgt && P.tgpTgt.alive) {
    const relT = V.sub(P.tgpTgt.pos, P.pos);
    const dT = V.len(relT);
    if (dT <= S.range && V.angle(relT, P.f) <= gimbRad && hasLOS(P.pos, P.tgpTgt.pos)) {
      return { obj: P.tgpTgt, pos: P.tgpTgt.pos.slice(), isAir: false, dist: dT };
    }
  }

  let best = null, bestAng = 22 * D2R;
  for (const g of groundPool) {
    if (!g.alive) continue;
    const rel = V.sub(g.pos, P.pos), d = V.len(rel);
    if (d > S.range || d < 250) continue;
    if (V.angle(rel, P.f) > gimbRad) continue;
    const ang = V.angle(rel, dir);
    if (ang < bestAng && hasLOS(P.pos, g.pos)) {
      bestAng = ang;
      best = { obj: g, pos: g.pos.slice(), isAir: false, dist: d };
    }
  }
  for (const e of airPool) {
    const rel = V.sub(e.pos, P.pos), d = V.len(rel);
    if (d > S.range || d < 250) continue;
    if (V.angle(rel, P.f) > gimbRad) continue;
    const ang = V.angle(rel, dir);
    if (ang < bestAng && hasLOS(P.pos, e.pos)) {
      bestAng = ang;
      best = { obj: e, pos: e.pos.slice(), isAir: true, dist: d };
    }
  }
  return best;
}

function updateVikhrSeeker(W, P) {
  if (!P || !P.alive || !P.hasVikhr) {
    if (P) { P.vikhrTgt = null; P.vikhrLase = null; }
    return;
  }
  if (P.wsel === 6 && isSlotWeaponActive(P, 6, 'VIKHR')) {
    P.vikhrTgt = findVikhrTarget(W, P);
  } else {
    P.vikhrTgt = null;
  }
  // 비행 중인 Vikhr가 없으면 SOLT-25 빔 조사 UI 초기화
  if (!W.vikhrs || !W.vikhrs.some((v) => v.alive && v.owner === P)) {
    P.vikhrLase = null;
  }
}

function fireVikhr(W) {
  const P = W && W.player;
  if (!P || !P.alive || !P.hasVikhr) return false;
  const S = typeof VIKHR !== 'undefined' ? VIKHR : { name: '9K121 Vikhr-1', range: 11000, speed: 610, accel: 290, gimbalDeg: 45 };
  if ((P.st.vikhr || 0) <= 0) {
    msg(W, `${S.name} 소진`, 1.5);
    return false;
  }
  const found = P.vikhrTgt || findVikhrTarget(W, P);
  let targetObj = found ? found.obj : null;
  let targetPt = found ? found.pos.slice() : (P.tgpPt ? P.tgpPt.slice() : agmPoint(P.pos, V.norm(P.seekDir || P.f), S.range));
  if (!targetPt) {
    msg(W, `${S.name}: ${W.player.ac.key === 'su25sm3' ? 'Shkval' : 'SOLT-25'} 조준점 없음 (사거리 11km 이내 지상·저속 공중 표적 조준 필요)`, 2.0);
    return false;
  }
  const d0 = V.dist(P.pos, targetPt);
  if (d0 > S.range) {
    msg(W, `${S.name}: 사거리 초과 (${(d0 / 1000).toFixed(1)}km / 최대 ${(S.range / 1000).toFixed(0)}km)`, 2.0);
    return false;
  }
  if (V.angle(V.sub(targetPt, P.pos), P.f) > (S.gimbalDeg || 45) * D2R) {
    msg(W, `${S.name}: ${W.player.ac.key === 'su25sm3' ? 'Shkval' : 'SOLT-25'} 짐벌 각도 초과 (기수 ±${S.gimbalDeg || 45}° 이내 유지 필요)`, 2.0);
    return false;
  }
  P.st.vikhr--;
  P.vikhrSide = -(P.vikhrSide || 1);
  const relVik = consumePylonStore(P, 'vikhr', 'vikhr', P.vikhrSide);
  const mntVik = (typeof resolveWeaponLaunchMount === 'function')
    ? resolveWeaponLaunchMount(P, 'vikhr', 'vikhr', relVik, P.vikhrSide)
    : null;
  const launchPos = mntVik ? mntVik.pos : V.add(V.madd(P.pos, P.f, 7), V.mul(P.r, P.vikhrSide * 2.8));
  const initDir = V.norm(V.sub(targetPt, launchPos));
  if (!W.vikhrs) W.vikhrs = [];
  W.vikhrs.push({
    id: ++_id, spec: S, name: S.name, owner: P,
    targetObj, targetPt, isAir: !!(found && found.isAir),
    beamMode: 'LOCKED', beamLostT: 0,
    spiralPhase: rnd() * Math.PI * 2,
    pos: launchPos, mountType: mntVik ? mntVik.mountType : 'underwing',
    vel: V.madd(P.vel, initDir, 180),
    t: 0, alive: true, trail: [launchPos.slice()],
  });
  W.stats.launched++;
  if (W.stats && W.stats.shotsFired) W.stats.shotsFired.agm++;
  call(W, found && found.isAir ? 'VIKHR LASER AWAY (AIR)' : 'VIKHR LASER AWAY', '#7dff8a');
  return true;
}

function vikhrExplode(W, v, pos, directAirTgt) {
  const S = v.spec || VIKHR;
  v.alive = false;
  W.fx.push({ type: 'boom', pos: pos.slice(), t: 0, big: false });
  if (directAirTgt && directAirTgt.alive) {
    const airDmg = directAirTgt.isSluav ? Math.max(directAirTgt.hp || 100, S.airDmg || 110) : (S.airDmg || 110);
    if (v.owner && v.owner.kind === 'player') recordPlayerDmg(directAirTgt, 'vikhr', airDmg);
    hurt(W, directAirTgt, airDmg, S.name, { by: 'player', type: 'vikhr' });
    if (W.stats && W.stats.hits) W.stats.hits.agm++;
    recordHitFeedback(W, { kill: !directAirTgt.alive });
    return;
  }
  const pool = [
    ...(W.ground || []),
    ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []),
    ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []),
    ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []),
    ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []),
    ...(W.allies || []),
  ];
  let hit = 0;
  for (const A of pool) {
    if (!A.alive) continue;
    const d = V.dist(A.pos, pos);
    if (d > S.radius + (A.radius || 0)) continue;
    const k = clamp(d / S.radius, 0, 1);
    const matchMul = (typeof getWeaponMatchupMul === 'function') ? getWeaponMatchupMul('vikhr', A) : 1.0;
    const dmg = S.dmg * (1 - 0.40 * k) * matchMul;
    hurt(W, A, dmg, S.name);
    if (!A.friendly) hit++;
  }
  if (hit > 0 && W.stats && W.stats.hits) W.stats.hits.agm++;
}

function stepVikhrs(W, dt) {
  if (!W.vikhrs || !W.vikhrs.length) return;
  const P = W.player;
  let laseState = null;
  for (const v of W.vikhrs) {
    if (!v.alive) continue;
    const S = v.spec || VIKHR;
    v.t += dt;
    const p0 = v.pos.slice();
    if (v.targetObj && v.targetObj.alive) {
      v.targetPt = v.targetObj.pos.slice();
    }

    // SOLT-25 짐벌 레이저 빔 유지 판정 (±45° 이내 자동 추적, 1.2초 이상 이탈 시 빔 절단 -> 탄도 비행)
    if (v.beamMode === 'LOCKED') {
      const own = v.owner;
      const relOwn = own && own.alive ? V.sub(v.targetPt, own.pos) : null;
      const offDeg = relOwn ? V.angle(relOwn, own.f) * R2D : 180;
      const inGimbal = !!(own && own.alive && offDeg <= (S.gimbalDeg || 45) && V.len(relOwn) <= (S.range || 11000) * 1.18 && hasLOS(own.pos, v.targetPt));
      if (inGimbal) {
        v.beamLostT = 0;
      } else {
        v.beamLostT = (v.beamLostT || 0) + dt;
        if (v.beamLostT >= (S.beamBreakT || 1.2)) {
          v.beamMode = 'BALLISTIC';
          if (own && own.kind === 'player' && !v._breakMsg) {
            v._breakMsg = true;
            msg(W, `${S.name} ${W.player.ac.key === 'su25sm3' ? 'Shkval' : 'SOLT-25'} 레이저 빔 이탈 — 유도 상실 (탄도 비행 전환)`, 2.2);
          }
        }
      }
      if (own === P) {
        laseState = {
          active: true,
          deg: offDeg,
          warn: !inGimbal,
          broken: v.beamMode !== 'LOCKED',
          tgtPos: v.targetPt.slice(),
        };
      }
    }

    let spd = V.len(v.vel) || 1;
    let dir = V.mul(v.vel, 1 / spd);
    spd = Math.min(S.speed || 610, spd + (S.accel || 290) * dt);

    if (v.beamMode === 'LOCKED') {
      const toTgt = V.sub(v.targetPt, v.pos);
      const distT = V.len(toTgt);
      const leadPt = (v.targetObj && v.targetObj.alive && v.targetObj.vel)
        ? V.madd(v.targetPt, v.targetObj.vel, clamp(distT / Math.max(200, spd), 0, 2.5))
        : v.targetPt;
      const aimVec = V.norm(V.sub(leadPt, v.pos));
      // 비흐르 특유의 초음속 나선(Helical) 빔라이딩 궤적 (종말 450m에서는 직격 정밀도를 위해 진폭 수렴)
      const amp = (S.spiralAmp || 10) * clamp((distT - 250) / 1400, 0, 1);
      const sideU = V.norm(V.cross([0, 1, 0], aimVec));
      const upU = V.cross(sideU, aimVec);
      const ph = (v.spiralPhase || 0) + v.t * (S.spiralFreq || 11.5);
      const spiralTarget = V.add(
        V.madd(v.pos, aimVec, Math.min(distT, 220)),
        V.add(V.mul(sideU, Math.cos(ph) * amp), V.mul(upU, Math.sin(ph) * amp))
      );
      const wantDir = V.norm(V.sub(spiralTarget, v.pos));
      const maxTurn = (S.turn || 46) * D2R * dt;
      const ang = V.angle(dir, wantDir);
      if (ang > 1e-5) {
        const k = Math.min(1, maxTurn / ang);
        dir = V.norm(V.add(V.mul(dir, 1 - k), V.mul(wantDir, k)));
      }
      v.vel = V.mul(dir, spd);
    } else {
      v.vel[1] -= G0 * dt;
    }

    v.pos = V.madd(v.pos, v.vel, dt);
    if (v.trail.length < 36) v.trail.push(v.pos.slice());
    else { v.trail.shift(); v.trail.push(v.pos.slice()); }

    // 1) 공중 표적 근접신관 판정 (드론·폭격기·저속기·보스 공중 부위)
    let detonated = false;
    for (const e of [...(W.bombers || []), ...(W.escorts || [])]) {
      if (!e.alive) continue;
      const d0 = V.sub(V.madd(e.pos, e.vel || ZERO, -dt), p0);
      const sc = segClosest(d0, V.sub(e.vel || ZERO, v.vel), dt);
      if (sc.dist < (e.radius || 8) + (S.proxFuzeAir || 14)) {
        vikhrExplode(W, v, v.pos, e);
        detonated = true;
        break;
      }
    }
    if (detonated) continue;

    // 2) 지상/함선/보스 부위 직격 판정
    const gPool = [
      ...(W.ground || []),
      ...((W.sub && W.sub.alive && !W.sub.submerged) ? (W.sub.parts || []) : []),
      ...((W.xanxus && W.xanxus.alive) ? (W.xanxus.parts || []).filter((p) => p.alive) : []),
      ...((W.chandelier && W.chandelier.alive) ? (W.chandelier.parts || []).filter((p) => p.alive) : []),
      ...((W.stonehenge && W.stonehenge.alive) ? (W.stonehenge.parts || []).filter((p) => p.alive) : []),
    ];
    for (const g of gPool) {
      if (!g.alive) continue;
      const d0 = V.sub(g.pos, p0);
      const sc = segClosest(d0, V.mul(v.vel, -1), dt);
      if (sc.dist < (g.radius || 10) + 5) {
        vikhrExplode(W, v, v.pos, null);
        detonated = true;
        break;
      }
    }
    if (detonated) continue;

    // 3) 지형 충돌 / 수명 종료
    const gh = terrainH(v.pos[0], v.pos[2]);
    if (v.pos[1] <= gh) {
      vikhrExplode(W, v, [v.pos[0], gh, v.pos[2]], null);
      continue;
    }
    if (v.t >= (S.life || 28)) v.alive = false;
  }
  if (P) P.vikhrLase = laseState;
}

function triggerMission5EsfBranch(W, p, reason) {
  if (!W || !p || W.over) return;
  p.ejected = true;
  p.alive = false;
  if (typeof spawnEjectChuteFx === 'function') spawnEjectChuteFx(W, p);
  W.over = 'BRANCH_ESF';
  W.m5Branch = 'ESF_BOMBING';
  W.deathCause = reason || '착륙 조건 미달 비상 탈출';
  call(W, 'EJECTION — TIMELINE CONVERGENCE 01:20', '#ff9a4a');
  msg(W, '비상 탈출 완료 — 같은 시각 01:20, 중부 군민 겸용 국제공항 상공의 ESF 전략폭격 편대 시점으로 분기합니다.', 6);
}

function stepHoldBombDrop(W, P, inp, dt) {
  if (!P || !P.alive || !P.ac || !P.ac.holdBombDrop) return;
  P.bombHoldCd = Math.max(0, (P.bombHoldCd || 0) - dt);
  if (!inp || !(inp.bombHold || inp.gun)) return;
  if (P.onGround || P.wsel !== 5) return;
  if ((P.st && P.st.bomb || 0) <= 0) return;
  if (P.bombHoldCd <= 0) {
    dropBomb(W);
  }
}

function stepBm335MultiTurrets(W, P, dt) {
  if (!P || !P.alive || !P.ac || !P.ac.hasMultiTurrets || typeof BM335_MULTI_TURRET_SPEC === 'undefined') return;
  if (!Array.isArray(P.multiTurrets) || P.multiTurrets.length !== BM335_MULTI_TURRET_SPEC.length) {
    P.multiTurrets = BM335_MULTI_TURRET_SPEC.map((s) => ({
      id: s.id,
      label: s.label,
      offset: s.offset,
      dir: s.dir,
      coneCos: s.coneCos,
      range: s.range,
      cd: s.cd,
      dmg: s.dmg,
      bulletSpeed: s.bulletSpeed,
      cdT: 0,
      firing: false,
      targetId: null,
    }));
  }
  const hostiles = [...(W.escorts || []), ...(W.bombers || [])].filter((e) => e && e.alive && !e.isAasPart && !e.isSubPart);
  for (const t of P.multiTurrets) {
    t.cdT = Math.max(0, (t.cdT || 0) - dt);
    t.firing = false;
    t.targetId = null;
    if (!hostiles.length) continue;

    const tPos = V.add(
      P.pos,
      V.add(V.mul(P.r, t.offset[0]), V.add(V.mul(P.u, t.offset[1]), V.mul(P.f, t.offset[2])))
    );
    const tDir = V.norm(
      V.add(V.mul(P.r, t.dir[0]), V.add(V.mul(P.u, t.dir[1]), V.mul(P.f, t.dir[2])))
    );

    let best = null;
    let bestDist = t.range;
    for (const e of hostiles) {
      const rel = V.sub(e.pos, tPos);
      const d = V.len(rel);
      if (d < 15 || d > bestDist) continue;
      const dot = V.dot(V.norm(rel), tDir);
      if (dot < t.coneCos) continue;
      best = e;
      bestDist = d;
    }
    if (!best) continue;

    t.firing = true;
    t.targetId = best.id;
    if (t.cdT <= 0) {
      const rel = V.sub(best.pos, tPos);
      const rv = V.sub(best.vel || ZERO, P.vel || ZERO);
      const spd = t.bulletSpeed || 1050;
      let tof = V.len(rel) / spd;
      let aimRel = rel;
      for (let i = 0; i < 3; i++) {
        aimRel = [rel[0] + rv[0] * tof, rel[1] + rv[1] * tof + 0.5 * G0 * tof * tof, rel[2] + rv[2] * tof];
        tof = V.len(aimRel) / spd;
      }
      const aimDir = V.norm(aimRel);
      const jitDir = V.norm(V.add(aimDir, [rsym(0.014), rsym(0.014), rsym(0.014)]));
      W.bullets.push({
        pos: V.madd(tPos, aimDir, 2.8),
        vel: V.madd(P.vel || ZERO, jitDir, spd),
        t: 0,
        life: 2.6,
        side: 0,
        dmg: t.dmg || 14,
        isRearTurret: true,
        turretId: t.id,
        owner: P,
        ownerId: P.id,
        ownerName: `BM-335 ${t.label}`,
        src: `BM-335 ${t.label}`,
        alive: true,
      });
      t.cdT = t.cd || 0.11;
    }
  }
}

function spawnM56PtoScramble(W, waveIdx) {
  if (!W) return;
  const codes = waveIdx <= 1 ? ['f4e', 'kf5e', 'f4e', 'f8e'] : ['kf5e', 'f8e', 'f4e'];
  const baseZ = 21900;
  const baseH = terrainH(340, baseZ);
  for (let i = 0; i < codes.length; i++) {
    const code = codes[i];
    const px = 340 + (i - (codes.length - 1) * 0.5) * 160;
    const pz = baseZ - i * 220;
    const py = baseH + 720 + i * 260 + (waveIdx > 1 ? 600 : 0);
    const fwd = V.norm([0, 0.14, -1]);
    let e;
    if (typeof mkEscort === 'function') {
      e = mkEscort(code, [px, py, pz], i, fwd);
    } else {
      e = mkAc('escort', [px, py, pz], V.mul(fwd, 230), { side: 1, code, slot: i, hp: 110, radius: 6, st: { aim120: 0, aim7: 1, aim9: 2, gun: 400, cm: 12 }, rad: { state: 'NONE', t: 0, lost: 0 }, mslT: 0, msl9T: 0, rtick: 0, spd: 230, side9: 1, gunAcc: 0, weave: rnd() * 6 });
    }
    e.callsign = `PTO SCRAMBLE-${waveIdx}-${i + 1}`;
    // 3세대 긴급발진기이므로 지나치게 압도적이지 않도록 화력/체력 조율
    e.hp = Math.min(e.hp || 110, 95);
    e.hpMax = e.hp;
    if (e.st) {
      e.st.aim120 = 0;
      e.st.aim7 = Math.min(e.st.aim7 || 1, 1);
      e.st.aim9 = Math.min(e.st.aim9 || 2, 2);
    }
    W.escorts.push(e);
  }
}

function onM56BombImpact(W, hitPt, b) {
  if (!W || !W.m56 || !hitPt) return;
  const m56 = W.m56;
  const isFab5000 = !!(b && b.type === 'fab5000');
  if (!Array.isArray(m56.craters)) m56.craters = [];
  if (m56.craters.length < 140) {
    m56.craters.push({
      x: hitPt[0],
      z: hitPt[2],
      r: isFab5000 ? (92 + rnd() * 34) : (58 + rnd() * 22),
      t: W.t || 0,
    });
  }
  // FAB-5000 초거대 항공폭탄(280m 광역 충격파) / 아군 편대 Mk 84(150m 충격파)
  const splashR = isFab5000 ? 280 : 150;
  const baseDmg = isFab5000 ? 110 : 58;
  const srcLabel = isFab5000 ? 'FAB-5000' : ((b && b.fromWing) ? 'Mk 84 (편대 폭격)' : 'Mk 84');
  for (const g of (W.ground || [])) {
    if (!g || !g.alive) continue;
    const dh = Math.hypot(g.pos[0] - hitPt[0], g.pos[2] - hitPt[2]);
    if (dh <= splashR) {
      const dmg = baseDmg * (1 - 0.55 * clamp(dh / splashR, 0, 1));
      hurt(W, g, dmg, srcLabel);
    }
  }
}

function buildMission56(W, opt) {
  if (typeof MISSION56 === 'undefined') return;
  MISSION56_ACTIVE = true;
  const P = W.player;
  P.pos = MISSION56.spawnPos.slice();
  P.vel = [0, 0, 215];
  P.f = [0, 0, 1];
  P.r = [1, 0, 0];
  P.u = [0, 1, 0];
  P.onGround = false;
  P.gear = false;
  P.thr = 0.72;
  P.wsel = 5;
  P.bombType = 'fab5000';
  if (!P.st) P.st = {};
  P.st.bomb = 50;
  P.bombArms = Array(50).fill(0);
  P.bombHoldCd = 0;
  if (typeof BM335_MULTI_TURRET_SPEC !== 'undefined') {
    P.multiTurrets = BM335_MULTI_TURRET_SPEC.map((s) => ({
      id: s.id,
      label: s.label,
      offset: s.offset,
      dir: s.dir,
      coneCos: s.coneCos,
      range: s.range,
      cd: s.cd,
      dmg: s.dmg,
      bulletSpeed: s.bulletSpeed,
      cdT: 0,
      firing: false,
      targetId: null,
    }));
  }

  W.ground = [];
  W.escorts = [];
  W.bombers = [];
  W.wingmen = [];
  W.allies = [];

  for (const s of MISSION56.structures) {
    const g = mkGround('silo', s.x, s.z, {
      name: s.name,
      hp: s.hp,
      radius: 34,
      m56Id: s.id,
      m56Zone: s.zone,
      m56Shape: s.shape,
    });
    W.ground.push(g);
  }
  for (const a of MISSION56.aaaSites) {
    const g = mkGround('aag', a.x, a.z, {
      name: a.name,
      hp: 18,
      radius: 14,
      m56Zone: 'MIL',
      burstT: 0,
      pauseT: rnd() * 1.2,
      gunAcc: 0,
    });
    W.ground.push(g);
  }

  const armada = MISSION56.armadaOffsets.map((off, idx) => ({
    id: ++_id,
    callsign: `LINDWURM-${idx + 2}`,
    offset: off.slice(),
    pos: [P.pos[0] + off[0], Math.max(1200, P.pos[1] + off[1]), P.pos[2] + off[2]],
    vel: [0, 0, 215],
    f: [0, 0, 1],
    r: [1, 0, 0],
    u: [0, 1, 0],
    hp: 460,
    hpMax: 460,
    alive: true,
    bombsLeft: 50,
    bombCd: 0.12 + rnd() * 0.25,
    dropSeq: idx * 3,
    gunCd: 0,
  }));

  const airliners = MISSION56.airliners.map((a) => {
    const gh = terrainH(a.pos[0], a.pos[2]);
    const towardRwy = a.pos[2] > 22000 ? -1 : 1;
    const f = [0, -0.05, towardRwy];
    const fn = V.norm(f);
    const rn = V.norm(V.cross([0, 1, 0], fn));
    const un = V.cross(fn, rn);
    return {
      id: ++_id,
      callsign: a.callsign,
      pos: [a.pos[0], gh + a.pos[1], a.pos[2]],
      vel: [0, -4.5, towardRwy * 82],
      f: fn,
      r: rn,
      u: un,
      fleeDir: V.norm(a.fleeDir),
      state: 'APPROACH',
      alive: true,
    };
  });

  if (typeof mkWingman === 'function') {
    MISSION56.escortOffsets.forEach((eo, i) => {
      const wp = [P.pos[0] + eo.dx, Math.max(1200, P.pos[1] + eo.dy), P.pos[2] + eo.dz];
      const w = mkWingman(i, wp, [0, 0, 225], eo.code);
      w.callsign = eo.callsign;
      w.squadLabel = eo.callsign;
      w.isMultiRoleWingman = true;
      w.m56Cleanup = true;
      w.bombType = 'kab500';
      if (w.st) {
        w.st.agm = Math.max(w.st.agm || 0, 8);
        w.st.bomb = Math.max(w.st.bomb || 0, 8);
      }
      if (w.baseSt) {
        w.baseSt.agm = Math.max(w.baseSt.agm || 0, 8);
        w.baseSt.bomb = Math.max(w.baseSt.bomb || 0, 8);
      }
      W.wingmen.push(w);
    });
  }

  W.m56 = {
    armada,
    airliners,
    craters: [],
    destructPct: 0,
    inDropZone: false,
    goAroundTriggered: false,
    scramble1Sent: false,
    dropZoneAnnounced: false,
    scramble2Sent: false,
    destroyedAnnounced: false,
    escortCleanupAnnounced: false,
    cleared: false,
    clearHoldT: 0,
  };

  W.order = 'ENGAGE';
  W.fwd = [0, 0, 1];
  W.side = [1, 0, 0];
  W.phase = 'APPROACH';
  msg(W, 'MISSION 5.6 잿빛 활주로 — BM-335 편대와 함께 전방 군민 겸용 국제공항 상공으로 진입해 마우스 좌클릭 홀드로 초거대 폭탄 FAB-5000 50발을 연속 투하하십시오', 8);
}

function stepMission56(W, inp, dt) {
  if (!W || !W.m56 || W.over || typeof MISSION56 === 'undefined') return;
  const P = W.player;
  const m56 = W.m56;

  // 1) 구역 판정 및 페이즈 갱신
  m56.inDropZone = !!(P && P.alive && P.pos[2] >= MISSION56.dropZoneZ0 && P.pos[2] <= MISSION56.dropZoneZ1);

  // 2) 착륙 접근 중이던 민간 여객기 5기 — 관제탑 복행(GO AROUND) 긴급 명령 및 일제 급상승 도주
  if (!m56.goAroundTriggered && ((P && P.pos[2] >= 10500) || W.t >= 20)) {
    m56.goAroundTriggered = true;
    for (const al of (m56.airliners || [])) {
      if (al && al.alive) al.state = 'GO_AROUND';
    }
    call(W, 'ATC: ALL AIRCRAFT GO AROUND!', '#7cd8ff');
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'goAround', true);
  }

  for (const al of (m56.airliners || [])) {
    if (!al || !al.alive) continue;
    const gh = terrainH(al.pos[0], al.pos[2]);
    if (al.state === 'APPROACH') {
      // 서측 국제선 활주로(x = -340, z = 22000)로 하강 접근
      const toX = -340 - al.pos[0];
      const toZ = 22000 - al.pos[2];
      const hd = Math.max(1, Math.hypot(toX, toZ));
      const spd = 80;
      const vy = al.pos[1] > gh + 260 ? -4.5 : 0;
      al.vel = [(toX / hd) * spd, vy, (toZ / hd) * spd];
      al.pos = V.madd(al.pos, al.vel, dt);
    } else {
      // GO_AROUND: 최대 출력 급상승하며 각자의 fleeDir 방향으로 전속 도주
      const fDir = al.fleeDir || [-0.85, 0.28, -0.45];
      const climbY = Math.max(0.26, fDir[1]);
      const dir = V.norm([fDir[0], climbY, fDir[2]]);
      const spd = 168;
      al.vel = V.mul(dir, spd);
      al.pos = V.madd(al.pos, al.vel, dt);
    }
    if (V.len(al.vel) > 1) {
      al.f = V.norm(al.vel);
      const rRaw = V.cross([0, 1, 0], al.f);
      al.r = V.len(rRaw) > 1e-4 ? V.norm(rRaw) : [1, 0, 0];
      al.u = V.cross(al.f, al.r);
    }
  }

  // 3) 긴급 발진 1·2차 및 폭격 구역 진입 이벤트
  if (!m56.scramble1Sent && P && P.pos[2] >= 13000) {
    m56.scramble1Sent = true;
    spawnM56PtoScramble(W, 1);
    call(W, 'PTO 3RD-GEN SCRAMBLE DETECTED', '#ff8c42');
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'scramble1', true);
  }
  if (!m56.dropZoneAnnounced && m56.inDropZone) {
    m56.dropZoneAnnounced = true;
    call(W, 'BOMB BAY OPEN — HOLD LMB TO DROP FAB-5000', '#ffcf66');
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'dropZone', true);
  }
  if (!m56.scramble2Sent && P && P.pos[2] >= 19500) {
    m56.scramble2Sent = true;
    spawnM56PtoScramble(W, 2);
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'scramble2', true);
  }

  // 생존 공항 표적 목록 (동행 폭격기 은닉 유도탄 분산 할당 및 호위 전투기 합동 소탕용)
  const aliveGnd = (W.ground || []).filter((g) => g && g.alive && !g.friendly);

  // 4) 동행 ESF BM-335 대부대 10기: 편대 전진 + 외형상 일반 Mk 84 / 실질 정밀유도 융단폭격 + 자위 방어사격
  for (let bmIdx = 0; bmIdx < (m56.armada || []).length; bmIdx++) {
    const bm = m56.armada[bmIdx];
    if (!bm || !bm.alive) continue;
    const tgtPos = P
      ? [P.pos[0] + bm.offset[0], Math.max(1400, P.pos[1] + bm.offset[1]), P.pos[2] + bm.offset[2]]
      : [bm.pos[0], bm.pos[1], bm.pos[2] + 215 * dt];
    const err = V.sub(tgtPos, bm.pos);
    const baseFwdVel = [0, 0, Math.max(185, P ? Math.max(185, P.vel[2]) : 215)];
    bm.vel = [
      clamp(err[0] * 0.45, -75, 75),
      clamp(err[1] * 0.45, -35, 35),
      baseFwdVel[2] + clamp(err[2] * 0.45, -55, 55),
    ];
    bm.pos = V.madd(bm.pos, bm.vel, dt);
    if (V.len(bm.vel) > 1) {
      bm.f = V.norm(bm.vel);
      const rRaw = V.cross([0, 1, 0], bm.f);
      bm.r = V.len(rRaw) > 1e-4 ? V.norm(rRaw) : [1, 0, 0];
      bm.u = V.cross(bm.f, bm.r);
    }

    // 폭격 구역 진입 ~ 공항 상공 통과 구간: 살아 있는 공항 표적에 분산 유도되는 외형 일반 Mk 84 투하
    if (bm.bombsLeft > 0 && aliveGnd.length > 0 && bm.pos[2] >= MISSION56.dropZoneZ0 - 400 && bm.pos[2] <= 24800) {
      bm.bombCd = (bm.bombCd || 0) - dt;
      if (bm.bombCd <= 0) {
        bm.bombsLeft--;
        bm.dropSeq = (bm.dropSeq || 0) + 1;
        bm.bombCd = 0.28 + rnd() * 0.14;
        const assignedG = aliveGnd[(bmIdx * 3 + bm.dropSeq) % aliveGnd.length];
        const relPos = [bm.pos[0] + rsym(14), bm.pos[1] - 4, bm.pos[2] + rsym(10)];
        const relVel = [bm.vel[0] + rsym(12), bm.vel[1] - 10, bm.vel[2] + rsym(10)];
        W.bombs.push({
          id: ++_id,
          type: 'mk84',
          pos: relPos,
          vel: relVel,
          t: 0,
          alive: true,
          trail: [],
          fromWing: true,
          wingMul: 1.0,
          stealthGuided: true,
          guideGmax: 7.2,
          targetEntity: assignedG,
          target: assignedG.pos.slice(),
        });
      }
    }

    // 편대 폭격기 자위 방어 포탑 사격
    bm.gunCd = Math.max(0, (bm.gunCd || 0) - dt);
    if (bm.gunCd <= 0 && (W.escorts || []).length) {
      for (const e of W.escorts) {
        if (!e || !e.alive) continue;
        const d = V.dist(e.pos, bm.pos);
        if (d > 1900) continue;
        const dir = V.norm(V.sub(e.pos, bm.pos));
        W.bullets.push({
          pos: V.madd(bm.pos, dir, 8),
          vel: V.madd(bm.vel, dir, 1020),
          t: 0,
          life: 2.2,
          side: 0,
          dmg: 10,
          owner: bm,
          ownerId: bm.id,
          ownerName: bm.callsign,
          src: `${bm.callsign} 방어 포탑`,
          alive: true,
        });
        bm.gunCd = 0.26;
        break;
      }
    }
  }

  // 4.5) 호위 ESF 전투기(Su-27·MiG-29SMT) 잔여 표적 지상 마무리 무전 안내
  if (!m56.escortCleanupAnnounced && P && P.pos[2] >= 17500 && aliveGnd.length > 0 && (W.wingmen || []).some((w) => w && w.alive)) {
    m56.escortCleanupAnnounced = true;
    msg(W, 'ESF 호위 전투기 편대: 잔여 공항 표적 확인 — Su-27·MiG-29SMT 공대지 마무리 타격 진입!', 4.2);
  }

  // 5) 공항 파괴율 집계 및 미션 클리어 + BM-335 자동 해금 (테크트리 외)
  const gAll = W.ground || [];
  const totalG = gAll.length;
  const deadG = gAll.filter((g) => !g.alive).length;
  m56.destructPct = totalG > 0 ? Math.round((deadG / totalG) * 100) : 100;

  if (m56.destructPct >= MISSION56.clearThresholdPct || (P && P.pos[2] > MISSION56.dropZoneZ1)) {
    W.phase = 'EGRESS';
  } else if (m56.inDropZone) {
    W.phase = 'BOMBING';
  } else {
    W.phase = 'APPROACH';
  }

  if (!m56.destroyedAnnounced && m56.destructPct >= MISSION56.clearThresholdPct) {
    m56.destroyedAnnounced = true;
    call(W, 'AIRPORT OBLITERATED — EGRESS NORTH', '#ff8c42');
    if (typeof triggerScenarioEvent === 'function') triggerScenarioEvent(W, 'destroyed', true);
  }

  if (!m56.cleared && m56.destructPct >= MISSION56.clearThresholdPct && P && (P.pos[2] >= 22500 || m56.destructPct >= 95)) {
    m56.clearHoldT = (m56.clearHoldT || 0) + dt;
    if (m56.clearHoldT >= 0.8) {
      m56.cleared = true;
      W.phase = 'CLEAR';
      W.over = 'CLEAR';
      if (typeof UNLOCKS !== 'undefined') {
        UNLOCKS.bm335 = true;
        if (typeof saveUnlocks === 'function') saveUnlocks();
      }
      W.unlocked = 'bm335';
      if (typeof recordWorldClear === 'function') recordWorldClear(W);
      call(W, 'OPERATION ASHFALL COMPLETE — BM-335 UNLOCKED', '#ffd24a');
      msg(W, '군민 겸용 국제공항 완전 파괴 확인 — ESF 전략폭격기 BM-335 Lindwurm이 자동 해금되었습니다!', 7);
    }
  }
}
