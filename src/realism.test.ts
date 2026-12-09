import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

function createGameSandbox() {
  const store = new Map<string, string>();
  const localStorageMock = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => { store.clear(); },
  };

  const sandbox: Record<string, any> = {
    console,
    Math,
    Date,
    JSON,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Map,
    Set,
    RegExp,
    Error,
    Float32Array,
    Int32Array,
    Uint8Array,
    isFinite,
    isNaN,
    parseInt,
    parseFloat,
    setTimeout: () => 0,
    clearTimeout: () => {},
    performance: { now: () => 0 },
    localStorage: localStorageMock,
    navigator: { userAgent: 'node-test' },
    document: {
      createElement: () => ({ getContext: () => null }),
    },
    Audio: class MockAudio {
      play() { return Promise.resolve(); }
      pause() {}
      load() {}
    },
    SND: new Proxy({}, { get: () => () => {} }),
    addEventListener: () => {},
    removeEventListener: () => {},
    requestAnimationFrame: () => 0,
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;

  const ctx = vm.createContext(sandbox);
  for (const f of ['math.js', 'data.js', 'sim.js', 'ai.js']) {
    const full = path.resolve(process.cwd(), 'public/game', f);
    vm.runInContext(fs.readFileSync(full, 'utf8'), ctx, { filename: f });
  }
  return { ctx, sandbox, store };
}

function evalJson<T = any>(ctx: vm.Context, code: string): T {
  return JSON.parse(vm.runInContext(`JSON.stringify((() => { ${code} })())`, ctx));
}

test('Dual-pulse state machine (PL-15, R-77M, MICA EM/IR NG, R-37M): Mach<=1.2 trigger, terminal distance trigger, and propellant mass conservation', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    const w = WPN.pl15;
    // Case A: Distance trigger (fast Mach 2.6, enters <= 15km after minCoastT)
    const mDist = { w, t: 0, pulsePhase: 'P1', pulseT: 0, coastT: 0, propBurnedKg: 0, noThrust: false, p2Ignited: false };
    const dt = 0.05;
    let p1Steps = 0, coastSteps = 0, p2Steps = 0;
    let massAfterP1 = 0, massEndCoast = 0;
    for (let i = 0; i < 400; i++) {
      const dist = i < 160 ? 40000 : 12000; // enter 12km at t=8.0s (after 5.5s P1 + 2.5s COAST)
      const th = stepDualPulse(mDist, w, 2.6, dist, dt);
      if (mDist.pulsePhase === 'P1' || (p1Steps > 0 && th === w.dualPulse.p1Thrust)) p1Steps++;
      if (th === 0 && mDist.pulsePhase === 'COAST') {
        if (!massAfterP1) massAfterP1 = missileMassFor(mDist);
        coastSteps++;
        massEndCoast = missileMassFor(mDist);
      }
      if (th === w.dualPulse.p2Thrust) p2Steps++;
    }
    const massFinalDist = missileMassFor(mDist);

    // Case B: Mach trigger (stays far at 40km, decelerates to Mach 1.15 during coast)
    const mMach = { w, t: 0, pulsePhase: 'P1', pulseT: 0, coastT: 0, propBurnedKg: 0, noThrust: false, p2Ignited: false };
    let machP2Count = 0;
    for (let i = 0; i < 400; i++) {
      const mach = i < 160 ? 2.4 : 1.15;
      const th = stepDualPulse(mMach, w, mach, 40000, dt);
      if (th === w.dualPulse.p2Thrust) machP2Count++;
    }

    // Verify all 5 dual-pulse weapons have valid dualPulse blocks summing to propMassKg
    const dpKeys = ['pl15', 'r77m', 'mica_em_ng', 'mica_ir_ng', 'r37'];
    const dpValid = dpKeys.every((k) => {
      const sp = WPN[k];
      return sp && sp.dualPulse &&
        Math.abs((sp.dualPulse.p1PropKg + sp.dualPulse.p2PropKg) - sp.propMassKg) < 0.5 &&
        Math.abs((sp.dualPulse.p1Dur + sp.dualPulse.p2Dur) - sp.burn) < 0.05;
    });

    return {
      distPhase: mDist.pulsePhase,
      distTrigger: mDist.p2Trigger,
      distP2Ignited: mDist.p2Ignited,
      p1Steps, coastSteps, p2Steps,
      massAfterP1, massEndCoast, massFinalDist, dryMass: w.dryMassKg,
      machPhase: mMach.pulsePhase,
      machTrigger: mMach.p2Trigger,
      machP2Count,
      dpValid,
      r37Pit: WPN.r37.pit,
      r37ReigniteMach: WPN.r37.dualPulse.reigniteMach,
    };
  `);

  assert.equal(res.dpValid, true);
  assert.equal(res.distPhase, 'DONE');
  assert.equal(res.distTrigger, 'DIST');
  assert.equal(res.distP2Ignited, true);
  assert.ok(res.coastSteps >= 30, 'Must have unpowered coast phase');
  assert.ok(res.p2Steps >= 85, 'Pulse 2 must burn for full 4.5s');
  assert.ok(Math.abs(res.massAfterP1 - res.massEndCoast) < 0.01, 'Mass must stay constant during coast');
  assert.ok(Math.abs(res.massFinalDist - res.dryMass) < 0.5, 'Final mass must equal dryMassKg');
  assert.equal(res.machPhase, 'DONE');
  assert.equal(res.machTrigger, 'MACH');
  assert.ok(res.machP2Count >= 85);
  assert.equal(res.r37Pit, 20000);
  assert.equal(res.r37ReigniteMach, 1.6);
});

test('Short-range TVC IR missiles drop to aerodynamic G-limit after burnout, MICA IR NG regains TVC on P2, AIM-9M stays 35G, and Meteor ramjet is unchanged', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    const W = newWorld({ air: true, aircraft: 'f16', loadout: 0, mission: 1 });
    const P = W.player;
    P.pos = [0, 3000, 0]; P.vel = [0, 0, 260]; P.f = [0, 0, 1];
    const tgt = { id: 999, kind: 'escort', side: 1, alive: true, hp: 200, hpMax: 200, radius: 12, pos: [6000, 3000, 18000], vel: [0, 0, 200], acc: [0, 0, 0], heat: 3, rad: { state: 'NONE', t: 0, lost: 0 } };
    W.escorts = [tgt];

    // AIM-9X burn vs coast
    const m9x = launch(W, P, 'aim9', tgt);
    stepMissile(W, m9x, 0.1);
    const g9xBurn = m9x.curGmax, tvc9xBurn = m9x.tvcActive;
    m9x.t = WPN.aim9.burn + 0.5;
    stepMissile(W, m9x, 0.1);
    const g9xCoast = m9x.curGmax, tvc9xCoast = m9x.tvcActive;

    // AIM-9M (no TVC, always 35G)
    const m9m = launch(W, P, 'aim9m', tgt);
    stepMissile(W, m9m, 0.1);
    const g9mBurn = m9m.curGmax, tvc9mBurn = m9m.tvcActive;
    m9m.t = WPN.aim9m.burn + 0.5;
    stepMissile(W, m9m, 0.1);
    const g9mCoast = m9m.curGmax;

    // MICA IR NG: P1 TVC ON -> COAST TVC OFF -> P2 TVC ON!
    const mNg = launch(W, P, 'mica_ir_ng', tgt);
    stepMissile(W, mNg, 0.1);
    const ngP1 = { g: mNg.curGmax, tvc: mNg.tvcActive, ph: mNg.pulsePhase };
    // Advance into COAST
    mNg.pulsePhase = 'COAST'; mNg.pulseT = 0; mNg.coastT = 0.2;
    mNg.vel = [0, 0, 800]; // fast, and target is ~19km away (> 10km)
    stepMissile(W, mNg, 0.1);
    const ngCoast = { g: mNg.curGmax, tvc: mNg.tvcActive, ph: mNg.pulsePhase };
    // Trigger P2 via Mach <= 1.2 after minCoastT
    mNg.coastT = 2.0; mNg.vel = [0, 0, 350]; // ~Mach 1.06
    stepMissile(W, mNg, 0.1);
    const ngP2 = { g: mNg.curGmax, tvc: mNg.tvcActive, ph: mNg.pulsePhase };

    // Meteor unchanged
    const metLow = missileThrustN(WPN.meteor, 5.0, 0);
    const metHigh = missileThrustN(WPN.meteor, 5.0, 12000);
    return {
      g9xBurn, tvc9xBurn, g9xCoast, tvc9xCoast,
      g9mBurn, tvc9mBurn, g9mCoast,
      ngP1, ngCoast, ngP2,
      meteorHasDualPulse: !!WPN.meteor.dualPulse,
      meteorBurn: WPN.meteor.burn,
      metLow, metHigh,
    };
  `);

  assert.equal(res.tvc9xBurn, true);
  assert.equal(res.g9xBurn, 75);
  assert.equal(res.tvc9xCoast, false);
  assert.equal(res.g9xCoast, 34);

  assert.equal(res.tvc9mBurn, false);
  assert.equal(res.g9mBurn, 35);
  assert.equal(res.g9mCoast, 35);

  assert.equal(res.ngP1.ph, 'P1');
  assert.equal(res.ngP1.tvc, true);
  assert.equal(res.ngP1.g, 65);
  assert.equal(res.ngCoast.ph, 'COAST');
  assert.equal(res.ngCoast.tvc, false);
  assert.equal(res.ngCoast.g, 32);
  assert.equal(res.ngP2.ph, 'P2');
  assert.equal(res.ngP2.tvc, true);
  assert.equal(res.ngP2.g, 65);

  assert.equal(res.meteorHasDualPulse, false);
  assert.equal(res.meteorBurn, 23.0);
  assert.ok(res.metLow > res.metHigh, 'Meteor altSustain ramjet must remain intact');
});

test('Independent R-77M slot2/mastery, R-77-1 transonic lattice-fin drag wall, and AIM-120D calibration', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    const w35 = newWorld({ air: true, aircraft: 'su35', loadout: 0, mission: 1 });
    const w57 = newWorld({ air: true, aircraft: 'su57', loadout: 0, mission: 1 });
    const w29 = newWorld({ air: true, aircraft: 'mig29smt', loadout: 0, mission: 1 });
    const cdTransR771 = missileCd(WPN.r77_1, 1.12);
    const cdTransR77m = missileCd(WPN.r77m, 1.12);
    const cdTrans120c = missileCd(WPN.aim120, 1.12);

    MASTERY_KILLS.aim120 = 0;
    MASTERY_CFG.count = true;
    const dummy = { hp: 0, hpMax: 100, pMax: 100, pDmg: { r77m: 100 }, cred: { by: 'player', type: 'r77m' } };
    masteryKill(w57, dummy);

    return {
      su35Slot2: w35.player.slot2,
      su57Slot2: w57.player.slot2,
      mig29Slot2: w29.player.slot2,
      cdTransR771, cdTransR77m, cdTrans120c,
      aim120MasteryAfterR77m: MASTERY_KILLS.aim120,
      aim120dBurn: WPN.aim120d.burn,
      aim120dPit: WPN.aim120d.pit,
      r77mFlavorExists: !!(WPN_FLAVOR.r77m && WPN_FLAVOR.r77m.title.includes('R-77M')),
    };
  `);

  assert.equal(res.su35Slot2, 'r77m');
  assert.equal(res.su57Slot2, 'r77m');
  assert.equal(res.mig29Slot2, 'r77_1');
  assert.ok(res.cdTransR771 > res.cdTrans120c + 0.10, 'R-77-1 must exhibit strong lattice-fin transonic drag');
  assert.ok(res.cdTransR77m < res.cdTrans120c, 'R-77M cross-fin must have lower transonic drag');
  assert.equal(res.aim120MasteryAfterR77m, 1);
  assert.equal(res.aim120dBurn, 10.0);
  assert.equal(res.aim120dPit, 11000);
  assert.equal(res.r77mFlavorExists, true);
});

test('AGM-65 moving target EO/IIR tracking & boost-glide + Kh-29TE solid rocket boost-glide & PIP UX', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    const W = newWorld({ air: true, aircraft: 'a10', loadout: 0, mission: 2 });
    const P = W.player;
    P.pos = [0, 2000, 0]; P.vel = [0, 0, 180]; P.f = [0, 0, 1];
    const movingVeh = { id: 777, kind: 'truck', alive: true, friendly: false, hp: 100, hpMax: 100, radius: 12, pos: [200, 0, 12000], vel: [25, 0, 0] };
    W.ground = [movingVeh];

    // AGM-65 launch near movingVeh (within 450m)
    const agm = launchAgm(W, P, [0, 0, 12000]);
    const lockedToMov = agm.targetEntity === movingVeh;
    // Step 4s (boost)
    for (let i = 0; i < 40; i++) { movingVeh.pos[0] += 2.5; stepAgmMissile(W, agm, 0.1); }
    const agmSpdBoost = V.len(agm.vel);
    const agmBurnDuring = agm.burning;
    const trackedMovedX = agm.target[0];
    // Step 10s (glide)
    for (let i = 0; i < 100; i++) { movingVeh.pos[0] += 2.5; stepAgmMissile(W, agm, 0.1); }
    const agmSpdGlide = V.len(agm.vel);
    const agmBurnAfter = agm.burning;

    // Kh-29TE boost then glide + PIP activation at <= 10km
    const W2 = newWorld({ air: true, aircraft: 'su34', loadout: 0, mission: 2 });
    const P2 = W2.player;
    P2.pos = [0, 2500, 0]; P2.vel = [0, 0, 240]; P2.f = [0, 0, 1];
    P2.st.kh29 = 2;
    P2.kh29Pt = [0, 0, 16000];
    fireKh29(W2);
    const kh = W2.kh29s[0];
    for (let i = 0; i < 65; i++) stepKh29Missile(W2, kh, 0.1); // t=6.5s (boost)
    const khSpdBoost = V.len(kh.vel), khBurnBoost = kh.burning;
    for (let i = 0; i < 150; i++) { if (!kh.alive) break; stepKh29Missile(W2, kh, 0.1); } // glide + enter 10km PIP
    const khSpdGlide = V.len(kh.vel), khBurnGlide = kh.burning, khPip = kh.pip;

    return {
      lockedToMov, agmSpdBoost, agmBurnDuring, trackedMovedX, agmSpdGlide, agmBurnAfter,
      khSpdBoost, khBurnBoost, khSpdGlide, khBurnGlide, khPip,
    };
  `);

  assert.equal(res.lockedToMov, true);
  assert.equal(res.agmBurnDuring, true);
  assert.ok(res.agmSpdBoost > 300);
  assert.ok(res.trackedMovedX > 250, 'AGM-65 must follow moving entity');
  assert.equal(res.agmBurnAfter, false);
  assert.ok(res.agmSpdGlide < res.agmSpdBoost && res.agmSpdGlide >= 214, 'AGM-65 must decelerate in glide with >=215m/s floor');

  assert.equal(res.khBurnBoost, true);
  assert.ok(res.khSpdBoost > 540, 'Kh-29TE must boost to supersonic ~580m/s');
  assert.equal(res.khBurnGlide, false);
  assert.ok(res.khSpdGlide < res.khSpdBoost && res.khSpdGlide >= 259);
  assert.equal(res.khPip, true, 'Kh-29TE must preserve 10km PIP UX');
});

test('Kh-31P/AARGM-ER altitude speed, Kh-47M2 atmospheric dive decel, and GBU-39 SDB low-RCS defense detection', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    const W = newWorld({ air: true, aircraft: 'su35', loadout: 0, mission: 4 });
    const emitter = { id: 888, kind: 'ship', shipType: 'cvn', alive: true, state: 'LOCK', pos: [0, 0, 50000], vel: [0, 0, 0], radius: 60 };
    W.ground = [emitter];

    // Kh-31P at sea level vs high alt
    const kLow = { id: 1, type: 'kh31p', name: 'Kh-31P', spec: KH31P, owner: W.player, pos: [0, 80, 0], vel: [0, 0, 400], target: emitter, lastKnownPos: emitter.pos.slice(), emitting: true, t: 0, alive: true, trail: [], weavePhase: 0 };
    const kHigh = { id: 2, type: 'kh31p', name: 'Kh-31P', spec: KH31P, owner: W.player, pos: [0, 7500, 0], vel: [0, 0, 400], target: emitter, lastKnownPos: emitter.pos.slice(), emitting: true, t: 0, alive: true, trail: [], weavePhase: 0 };
    for (let i = 0; i < 40; i++) {
      stepKh31pMissile(W, kLow, 0.1);
      stepKh31pMissile(W, kHigh, 0.1);
    }
    const kh31LowSpd = V.len(kLow.vel), kh31HighSpd = V.len(kHigh.vel);

    // Kh-47M2 dive atmospheric deceleration below 12km
    const k47 = { id: 3, type: 'kh47', name: 'Kh-47M2', owner: W.player, phase: 'DIVE', pos: [0, 14000, 0], vel: [0, -1800, 2000], target: [0, 0, 15000], t: 0, alive: true, trail: [], spiralPhase: 0 };
    const spdStart = V.len(k47.vel);
    for (let i = 0; i < 65; i++) { if (!k47.alive) break; stepKh47Missile(W, k47, 0.1); }
    const spdLowAlt = V.len(k47.vel);

    // SDB low-RCS spec vs UMPK-500
    return {
      kh31LowSpd, kh31HighSpd,
      spdStart, spdLowAlt,
      kh47SpiralAmp: KH47.spiralAmp,
      sdbRadius: SDB.radius,
      sdbSamMul: SDB.samDetectMul,
      sdbCiwsMul: SDB.ciwsInterceptMul,
      umpkSamMul: UMPK500.samDetectMul,
    };
  `);

  assert.ok(res.kh31HighSpd > res.kh31LowSpd + 200, 'Kh-31P must fly substantially faster at high altitude than sea level');
  assert.ok(res.kh31LowSpd <= 720, 'Kh-31P sea level speed must be capped near ~680 m/s');
  assert.ok(res.spdLowAlt < res.spdStart - 250, 'Kh-47M2 must decelerate in dense lower atmosphere');
  assert.equal(res.kh47SpiralAmp, 280);
  assert.equal(res.sdbRadius, 18);
  assert.equal(res.sdbSamMul, 0.45);
  assert.equal(res.sdbCiwsMul, 0.50);
  assert.equal(res.umpkSamMul, 1.0);
});

test('3 distinct ASHM profiles: AGM-84 Harpoon terminal pop-up, Kh-35 4m ultra-low sea-skim, and AM39 Exocet fast solid-rocket direct profile', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    const spHarpoon = ashmSpec(AIRCRAFT.f18);
    const spKh35 = ashmSpec(AIRCRAFT.su33);
    const spExocet = ashmSpec(AIRCRAFT.rafale);
    const spExocetF5 = ashmSpec(AIRCRAFT.rafale_f5);

    const W = newWorld({ air: true, aircraft: 'f18', loadout: 0, mission: 4 });
    const ship = { id: 500, kind: 'ship', shipType: 'ddg', alive: true, hp: 5000, hpMax: 5000, radius: 40, pos: [0, 0, 2600], vel: [0, 0, 0] };
    W.ground = [ship];

    // 1) Harpoon starting at 2.6km away at 12m sea-skim -> should pop up > 55m then dive
    const harp = { id: 10, type: 'ashm', name: 'AGM-84', spec: spHarpoon, owner: W.player, pos: [0, 12, 0], vel: [0, 0, 290], waypoint: [0, 0, 2600], active: true, target: ship, t: 0, alive: true, trail: [], weavePhase: 0 };
    let harpMaxY = 0, harpPopped = false, harpDived = false;
    for (let i = 0; i < 120 && harp.alive; i++) {
      stepAshmMissile(W, harp, 0.1);
      if (harp.pos[1] > harpMaxY) harpMaxY = harp.pos[1];
      if (harp.poppingUp) harpPopped = true;
      if (harp.popupDiving) harpDived = true;
    }

    // 2) Kh-35 starting at 2.6km away at 8m -> drops to ~4m ultra-low sea-skim without pop-up
    const kh35 = { id: 11, type: 'ashm', name: 'Kh-35', spec: spKh35, owner: W.player, pos: [0, 8, 0], vel: [0, 0, 285], waypoint: [0, 0, 2600], active: true, target: ship, t: 0, alive: true, trail: [], weavePhase: 0 };
    let kh35MaxY = 0, kh35MinY = 999;
    for (let i = 0; i < 60 && kh35.alive; i++) {
      stepAshmMissile(W, kh35, 0.1);
      if (kh35.pos[1] > kh35MaxY) kh35MaxY = kh35.pos[1];
      if (kh35.pos[1] < kh35MinY) kh35MinY = kh35.pos[1];
    }

    // 3) AM39 Exocet solid-rocket faster acceleration from 180 m/s over 1.2s
    const exo = { id: 12, type: 'ashm', name: 'AM39 Exocet', spec: spExocet, owner: W.player, pos: [0, 9, 0], vel: [0, 0, 180], waypoint: [0, 0, 8000], active: true, target: null, t: 0, alive: true, trail: [], weavePhase: 0 };
    const harpAccel = { id: 13, type: 'ashm', name: 'AGM-84', spec: spHarpoon, owner: W.player, pos: [0, 12, 0], vel: [0, 0, 180], waypoint: [0, 0, 8000], active: true, target: null, t: 0, alive: true, trail: [], weavePhase: 0 };
    for (let i = 0; i < 12; i++) {
      stepAshmMissile(W, exo, 0.1);
      stepAshmMissile(W, harpAccel, 0.1);
    }

    return {
      keys: [spHarpoon.key, spKh35.key, spExocet.key, spExocetF5.key],
      harpMaxY, harpPopped, harpDived,
      kh35MaxY, kh35MinY,
      exoSpd12: V.len(exo.vel),
      harpSpd12: V.len(harpAccel.vel),
      exoAccel: spExocet.accel,
      harpAccel: spHarpoon.accel,
    };
  `);

  assert.deepEqual(res.keys, ['harpoon', 'kh35', 'exocet', 'exocet_f5']);
  assert.equal(res.harpPopped, true);
  assert.equal(res.harpDived, true);
  assert.ok(res.harpMaxY > 65, `Harpoon must pop up significantly (got ${res.harpMaxY}m)`);
  assert.ok(res.kh35MaxY < 16, `Kh-35 must stay ultra-low sea-skimming (got max ${res.kh35MaxY}m)`);
  assert.ok(res.kh35MinY <= 5.5, `Kh-35 must drop near 4m terminal skim (got min ${res.kh35MinY}m)`);
  assert.ok(res.exoSpd12 > res.harpSpd12 + 45 && res.exoAccel > res.harpAccel * 2, 'Exocet solid rocket must accelerate much faster than Harpoon turbojet');
});

test('MBDA Meteor VFDR throttling, Bank-to-Turn roll-and-pitch lag, high-AoA intake stall/flameout & automatic relight, and terminal NEZ buff', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    const W = newWorld({ air: true, aircraft: 'ef2000', loadout: 0, mission: 1 });
    const P = W.player;
    P.pos = [0, 6000, 0]; P.vel = [0, 0, 320]; P.f = [0, 0, 1]; P.u = [0, 1, 0]; P.r = [1, 0, 0];
    const tgt = { id: 950, kind: 'escort', side: 1, alive: true, hp: 200, hpMax: 200, radius: 14, pos: [0, 6000, 60000], vel: [0, 0, -250], acc: [0, 0, 0], heat: 3, rad: { state: 'NONE', t: 0, lost: 0 } };
    W.escorts = [tgt];

    // 1) Bank-to-Turn (BTT): missile upright (+Y) commanded to pull 180 deg downward (-Y)
    const mBtt = launch(W, P, 'meteor', tgt);
    mBtt.up = [0, 1, 0];
    const dir = [0, 0, 1];
    const cmdDown = [0, -350, 0]; // ~35.7G downward reversal
    const aStep1 = applyBankToTurn(mBtt, WPN.meteor, cmdDown, dir, 1000, dens(6000), 0.05);
    const magStep1 = V.len(aStep1);
    const errAfter1 = mBtt.bttRollErrDeg;
    // Roll for 0.55s total (420 deg/s -> >180 deg) so it aligns into positive lift (+up == -Y)
    let aAligned = aStep1;
    for (let i = 0; i < 10; i++) aAligned = applyBankToTurn(mBtt, WPN.meteor, cmdDown, dir, 1000, dens(6000), 0.05);
    const magAligned = V.len(aAligned);
    const errAligned = mBtt.bttRollErrDeg;

    // 2) VFDR Throttling: BOOST (3s) -> CRUISE (low throttle fuel saving at 50km, Mach 3.3) -> TERMINAL (100% full throttle <=18km)
    const mRam = launch(W, P, 'meteor', tgt);
    const dt = 0.1;
    let boostThrust = 0, cruiseThrust = 0, cruiseThrottle = 0, termThrust = 0, termThrottle = 0;
    let cruiseBurnSteps = 0;
    for (let i = 0; i < 32; i++) {
      mRam.t += dt;
      const th = stepDuctedRocket(W, mRam, WPN.meteor, 2.8, 6000, 50000, dt);
      if (i === 5) boostThrust = th;
    }
    const stateAfterBoost = mRam.ramState;
    const fuelAfterBoost = mRam.ramFuelKg;
    // Cruise for 30s at 50km distance, Mach 3.3, low AoA (0 deg -> zero stall risk)
    mRam.aoaDeg = 3.0;
    for (let i = 0; i < 300; i++) {
      mRam.t += dt;
      const th = stepDuctedRocket(W, mRam, WPN.meteor, 3.3, 6000, 50000, dt);
      if (i === 5) { cruiseThrust = th; cruiseThrottle = mRam.ramThrottle; }
      if (th > 0) cruiseBurnSteps++;
    }
    const fuelAfter30sCruise = mRam.ramFuelKg;
    // Enter terminal <= 18km -> 100% full throttle
    mRam.t += dt;
    termThrust = stepDuctedRocket(W, mRam, WPN.meteor, 3.3, 6000, 15000, dt);
    termThrottle = mRam.ramThrottle;
    const stateTerminal = mRam.ramState;

    // 3) High-AoA Intake Stall (FLAMEOUT) & Automatic Relight (fuel preserved during flameout)
    const mStall = launch(W, P, 'meteor', tgt);
    mStall.t = 5.0; mStall.ramState = 'TERMINAL'; mStall.ramFuelKg = 30.0; mStall.aoaDeg = 28.0;
    let stalled = false;
    for (let i = 0; i < 600 && !stalled; i++) {
      mStall.t += 0.1;
      stepDuctedRocket(W, mStall, WPN.meteor, 2.4, 9000, 14000, 0.1);
      if (mStall.ramState === 'FLAMEOUT') stalled = true;
    }
    const fuelAtStall = mStall.ramFuelKg;
    // Stay in FLAMEOUT at high AoA (18 deg) for 2s -> must NOT relight and must preserve fuel
    mStall.aoaDeg = 18.0;
    for (let i = 0; i < 20; i++) {
      mStall.t += 0.1;
      stepDuctedRocket(W, mStall, WPN.meteor, 2.2, 9000, 14000, 0.1);
    }
    const stateStillStalled = mStall.ramState;
    const fuelHeld = mStall.ramFuelKg;
    // Recover to low AoA (6 deg) & Mach 2.0 -> must relight automatically!
    mStall.aoaDeg = 6.0;
    mStall.t += 0.1;
    const thRelight = stepDuctedRocket(W, mStall, WPN.meteor, 2.0, 9000, 14000, 0.1);
    const stateAfterRelight = mStall.ramState;
    const relightCount = mStall.relightCount;

    // 4) Mass conservation when burning to empty
    const mDry = launch(W, P, 'meteor', tgt);
    mDry.aoaDeg = 2.0;
    for (let i = 0; i < 1200 && mDry.ramState !== 'DONE'; i++) {
      mDry.t += 0.1;
      stepDuctedRocket(W, mDry, WPN.meteor, 2.5, 4000, 12000, 0.1);
    }
    const finalDryMass = missileMassFor(mDry);

    return {
      magStep1, errAfter1, magAligned, errAligned,
      boostThrust, stateAfterBoost, fuelAfterBoost, cruiseBurnSteps, fuelAfter30sCruise,
      cruiseThrust, cruiseThrottle, termThrust, termThrottle, stateTerminal,
      stalled, fuelAtStall, stateStillStalled, fuelHeld, thRelight, stateAfterRelight, relightCount,
      finalDryMass, drySpec: WPN.meteor.dryMassKg,
      gmax: WPN.meteor.gmax, pit: WPN.meteor.pit, nezFrac: WPN.meteor.nezFrac,
    };
  `);

  // BTT assertions
  assert.ok(res.magStep1 < 140, `Initial 180° BTT reversal must throttle turn force while rolling (got ${res.magStep1})`);
  assert.ok(res.errAfter1 > 120, 'Roll error must still be large after 0.05s');
  assert.ok(res.errAligned < 1, 'BTT must finish rolling into pitch plane within 0.55s');
  assert.ok(res.magAligned > 345, `Aligned BTT pitch plane must deliver full commanded acceleration (got ${res.magAligned})`);

  // VFDR Throttling & NEZ assertions
  assert.equal(res.boostThrust, 19500);
  assert.equal(res.stateAfterBoost, 'CRUISE');
  assert.equal(res.cruiseBurnSteps, 300, 'Meteor must sustain 30s+ continuous throttled cruise without burning dry');
  assert.ok(res.fuelAfter30sCruise > 10, `Significant gas-generator fuel must remain for terminal NEZ (got ${res.fuelAfter30sCruise}kg)`);
  assert.ok(res.cruiseThrottle < 0.65 && res.termThrottle === 1.0);
  assert.equal(res.stateTerminal, 'TERMINAL');
  assert.ok(res.termThrust > res.cruiseThrust * 1.6, 'Terminal full throttle must surge thrust strongly over cruise');

  // High-AoA Flameout & Relight assertions
  assert.equal(res.stalled, true, 'Sustained high-AoA maneuver must eventually trigger probabilistic intake stall');
  assert.equal(res.stateStillStalled, 'FLAMEOUT', 'Must not relight while AoA remains above safe margin');
  assert.ok(Math.abs(res.fuelHeld - res.fuelAtStall) < 0.001, 'Flameout must preserve remaining ducted rocket fuel');
  assert.equal(res.stateAfterRelight, 'TERMINAL');
  assert.equal(res.relightCount, 1);
  assert.ok(res.thRelight > 6000, 'Relighted ducted rocket must restore thrust immediately');

  // Mass conservation & NEZ buffs
  assert.ok(Math.abs(res.finalDryMass - res.drySpec) < 0.5, `Burned-out mass must match dryMassKg (got ${res.finalDryMass})`);
  assert.equal(res.gmax, 44);
  assert.equal(res.pit, 12000);
  assert.equal(res.nezFrac, 0.64);
});

test('Mission 3 allied A-10C wingmen: full CAS ordnance (CBU-87/Mk84/AGM-65/Hydra-70/GAU-8), fromWing propagation, and individual RTB->LAND->REARM->TKOFF cycle', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    const W = newWorld({ air: true, aircraft: 'f16', loadout: 0, mission: 3 });
    const [w1, w2] = W.wingmen;
    const initStores1 = Object.assign({}, w1.st);
    const initLanes = [w1.laneX, w2.laneX];

    // Turn player completely south (away from targets) -> Mission 3 CAS A-10C must still autonomously assign ground targets
    W.player.f = [0, 0, -1];
    W.player.seekDir = null;
    assignWingTargets(W);
    const autoAssigned = !!(w1.tgt && w2.tgt && w1.tgt !== w2.tgt);

    // Bomb type selection: clustered light targets -> cbu87, isolated heavy bunker -> mk84
    const lightTgt = W.ground.find((g) => g.armorClass === 'LIGHT' && g.alive);
    const isolatedBunker = { id: 9999, kind: 'silo', armorClass: 'HEAVY', alive: true, pos: [8000, 2, 8000], hp: 1100, hpMax: 1100, radius: 14 };
    const pickCluster = wingPickCasBombType(W, w1, lightTgt);
    const pickHeavy = wingPickCasBombType(W, w1, isolatedBunker);

    // CBU-87 airburst from wingman propagates fromWing & wingMul to BLU-97 submunitions and damages targets without polluting player bomb hits
    W.stats.hits.bomb = 0;
    const targetCluster = W.ground[0];
    const hpBeforeCbu = targetCluster.hp;
    const cbuBaseY = targetCluster.pos[1];
    const cbuBomb = { id: 7001, fromWing: true, wingMul: 0.72, type: 'cbu87', pos: [targetCluster.pos[0], cbuBaseY + 190, targetCluster.pos[2]], vel: [0, -40, 0], t: 0.5, alive: true, trail: [] };
    W.bombs.push(cbuBomb);
    cbuAirburst(W, cbuBomb, [targetCluster.pos[0], cbuBaseY + 160, targetCluster.pos[2]]);
    const subBombs = W.bombs.filter((b) => b.isSub && b.alive);
    const allSubsFromWing = subBombs.length >= 20 && subBombs.every((b) => b.fromWing === true && Math.abs(b.wingMul - 0.72) < 1e-6);
    for (let i = 0; i < 60; i++) {
      for (const b of W.bombs.slice()) if (b.alive) stepBomb(W, b, 0.1);
    }
    const cbuDamaged = targetCluster.hp < hpBeforeCbu;
    const playerBombHitsAfterWingCbu = W.stats.hits.bomb;

    // Wingman Hydra-70 rocket salvo fires and damages ground target without polluting player agm hits
    W.stats.hits.agm = 0;
    const rocketTgt = W.ground.find((g) => g.alive && g.hp === g.hpMax);
    const hpBeforeRocket = rocketTgt.hp;
    w1.pos = [rocketTgt.pos[0], rocketTgt.pos[1] + 550, rocketTgt.pos[2] - 1500];
    w1.vel = [0, -55, 185];
    wingSetBasis(w1, V.norm(V.sub(rocketTgt.pos, w1.pos)));
    let rocketFired = false;
    for (let k = 0; k < 4; k++) if (fireWingRocket(W, w1, rocketTgt, 0.72)) rocketFired = true;
    for (let i = 0; i < 120; i++) stepRockets(W, 0.05);
    const rocketDamaged = rocketTgt.hp < hpBeforeRocket;
    const playerAgmHitsAfterWingRocket = W.stats.hits.agm;

    // Individual RTB -> APPROACH -> ROLLOUT -> REARM (8s) -> TKOFF -> ENGAGE cycle for w1 while w2 stays fighting
    w1.st.cbu87 = 0; w1.st.bomb = 0; w1.st.agm = 0; w1.st.rocket = 0; w1.st.gun = 120;
    w1.pos = [-24, 900, 1500];
    w1.vel = [0, 0, -180];
    wingSetBasis(w1, [0, 0, -1]);
    const phases = new Set();
    let touchedRunway = false;
    let maxRolloutSpdDrop = false;
    let rearmCompleted = false;
    for (let i = 0; i < 1800; i++) {
      aiWingman(W, w1, 0.1);
      if (w1.rtbState) phases.add(w1.rtbState);
      if (w1.gs) phases.add('GS_' + w1.gs);
      if (w1.rtbState === 'ROLLOUT' && w1.pos[1] <= 3.0) touchedRunway = true;
      if (w1.rtbState === 'REARM' && V.len(w1.vel) < 1.0) maxRolloutSpdDrop = true;
      if (w1.rearmCount >= 1 && !w1.rtbState && !w1.gs) { rearmCompleted = true; break; }
    }
    const w2StillCombat = !w2.rtbState && !w2.gs && w2.st.cbu87 === 4;

    return {
      isCas: [!!w1.isCasWingman, !!w2.isCasWingman],
      initStores1, initLanes, autoAssigned,
      pickCluster, pickHeavy,
      allSubsFromWing, cbuDamaged, playerBombHitsAfterWingCbu,
      rocketFired, rocketDamaged, playerAgmHitsAfterWingRocket,
      phases: [...phases], touchedRunway, maxRolloutSpdDrop, rearmCompleted,
      rearmedStores: Object.assign({}, w1.st),
      w1AltAfterTakeoff: w1.pos[1],
      w2StillCombat,
    };
  `);

  assert.deepEqual(res.isCas, [true, true]);
  assert.equal(res.initStores1.cbu87, 4);
  assert.equal(res.initStores1.bomb, 4);
  assert.equal(res.initStores1.agm, 6);
  assert.equal(res.initStores1.rocket, 38);
  assert.equal(res.initStores1.gun, 1174);
  assert.deepEqual(res.initLanes, [-24, 24]);
  assert.equal(res.autoAssigned, true);
  assert.equal(res.pickCluster, 'cbu87');
  assert.equal(res.pickHeavy, 'mk84');
  assert.equal(res.allSubsFromWing, true);
  assert.equal(res.cbuDamaged, true);
  assert.equal(res.playerBombHitsAfterWingCbu, 0);
  assert.equal(res.rocketFired, true);
  assert.equal(res.rocketDamaged, true);
  assert.equal(res.playerAgmHitsAfterWingRocket, 0);
  for (const ph of ['RTB', 'APPROACH', 'ROLLOUT', 'REARM', 'GS_ROLL', 'GS_CLIMB']) {
    assert.ok(res.phases.includes(ph), `RTB cycle must pass through ${ph} (got ${res.phases.join(',')})`);
  }
  assert.equal(res.touchedRunway, true);
  assert.equal(res.maxRolloutSpdDrop, true);
  assert.equal(res.rearmCompleted, true);
  assert.equal(res.rearmedStores.cbu87, 4);
  assert.equal(res.rearmedStores.bomb, 4);
  assert.equal(res.rearmedStores.agm, 6);
  assert.equal(res.rearmedStores.rocket, 38);
  assert.equal(res.rearmedStores.gun, 1174);
  assert.ok(res.w1AltAfterTakeoff > 580, `Re-launched A-10C must climb past handoffAGL (got ${res.w1AltAfterTakeoff})`);
  assert.equal(res.w2StillCombat, true, 'W2 must stay in combat independently while W1 rearms');
});

test('28. Wingman vulnerability, threat-based enemy targeting, Mission 2 multi-role, Mission 3 DMG_RTB/repair & permanent pilot kill', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    // 1) Enemy target prioritization: player first, threat override, surplus fallback
    const W = newWorld({ air: true, aircraft: 'f16', loadout: 0, mission: 2 });
    W.player.onGround = false; W.player.gear = false;
    W.player.pos = [0, 3500, 14000]; W.player.vel = [0, 0, 280];
    const w1 = W.wingmen[0], w2 = W.wingmen[1], w3 = W.wingmen[2];
    const m2Stores = Object.assign({}, w1.st);
    const m2Flags = W.wingmen.map((w) => !!w.isMultiRoleWingman);

    // Clear takeoff state for wingmen
    for (const w of W.wingmen) {
      w.gs = null; w.pos = [w.idx * 500, 3400, 14500]; w.vel = [0, 0, 280]; wingSetBasis(w, [0, 0, 1]);
    }
    // Mission 2 A2G targeting when no airborne escorts are alive
    W.order = 'VIEW';
    W.escorts = [];
    assignWingTargets(W);
    const m2A2gTargetKind = w1.tgt ? w1.tgt.kind : null;
    const m2HasA2gWeapons = m2Stores.agm === 4 && m2Stores.bomb === 4 && m2Stores.aim120 === 4 && m2Stores.aim9 === 2 && m2Stores.cm >= 30;

    // Mission 2 dynamic A2A switching when enemy interceptors spawn
    const enemy1 = mkEscort('E1', [0, 3500, 24000], [0, 0, 0], [0, 0, -1]);
    enemy1.model = 'f15';
    W.escorts.push(enemy1);
    assignWingTargets(W);
    const m2SwitchedToA2a = w1.tgt === enemy1;

    // Enemy targeting: player at 10km, wingman at 11km -> picks player
    w1.pos = [400, 3500, 13000]; w2.pos = [-400, 3500, 13000]; w3.pos = [800, 3500, 13000];
    const pickNormal = pickEnemyAirTarget(W, enemy1, 55000, 'escort');

    // Threat override: wingman is dangerously close (1.8km) and targeting shooter while player is 14km away
    W.player.pos = [0, 3500, 10000];
    w1.pos = [0, 3500, 22200]; w1.tgt = enemy1;
    const pickThreatOverride = pickEnemyAirTarget(W, enemy1, 55000, 'escort');

    // Surplus/masked fallback: player out of AAG range (9km) while wingman is within AAG range (1.5km)
    const aag = W.ground.find((g) => g.kind === 'aag' && g.alive) || { pos: [0, 5, 22000], kind: 'aag', alive: true };
    W.player.pos = [aag.pos[0], aag.pos[1] + 3500, aag.pos[2] - 9000];
    w1.pos = [aag.pos[0], aag.pos[1] + 1400, aag.pos[2] - 1200];
    const pickAagFallback = pickEnemyAirTarget(W, aag, 3400, 'aag');

    // 2) Mission 3 A-10C severe damage -> DMG_RTB -> APPROACH -> ROLLOUT -> REPAIR -> TKOFF -> full restore
    const W3 = newWorld({ air: true, aircraft: 'f16', loadout: 0, mission: 3 });
    W3.player.onGround = false; W3.player.gear = false;
    W3.player.pos = [0, 1800, 8000]; W3.player.vel = [0, 0, 220];
    const cas1 = W3.wingmen[0], cas2 = W3.wingmen[1];
    cas1.gs = null; cas1.pos = [-24, 900, 1800]; cas1.vel = [0, 0, -180]; wingSetBasis(cas1, [0, 0, -1]);
    cas2.gs = null; cas2.pos = [24, 900, 8000]; cas2.vel = [0, 0, 180]; wingSetBasis(cas2, [0, 0, 1]);

    // Save checkpoint before cas2 is pilot-killed
    saveCheckpoint(W3, 'TEST_CP');

    // Damage cas1 right engine + fuselage severely (survivable but severe)
    addAirSubsysDmg(W3, cas1, 'engR', cas1.subsys.engR.max * 0.72);
    cas1.hp = cas1.hpMax * 0.44;
    updateAirSubsysState(cas1);
    const cas1Severe = isCasSevereDamage(cas1);
    const dmgPhases = new Set();
    let sawDmgRtbStatus = false;
    let sawRepairStatus = false;
    let repairTimerGT8 = false;
    let repairDone = false;
    for (let i = 0; i < 2000; i++) {
      aiWingman(W3, cas1, 0.1);
      if (cas1.status === 'DMG_RTB') sawDmgRtbStatus = true;
      if (cas1.status === 'REPAIR') { sawRepairStatus = true; if (cas1.rearmT > 8.5) repairTimerGT8 = true; }
      if (cas1.rtbState) dmgPhases.add(cas1.rtbState);
      if (cas1.rearmCount >= 1 && !cas1.rtbState && !cas1.gs) { repairDone = true; break; }
    }
    const cas1Restored = cas1.hp === cas1.hpMax && !cas1.dmgRtb && cas1.subsys.engR.dmg === 0 && !cas1.subsys.engR.dead;

    // 3) Wingman pilot kill via real hurt() cockpit hit -> permanent death (no mid-sortie respawn), restored on checkpoint restart
    const cas2CockpitPos = V.add(cas2.pos, V.add(V.mul(cas2.u, 0.8), V.mul(cas2.f, 2.5)));
    hurt(W3, cas2, cas2.subsys.cockpit.max * 3.0, '기총', null, cas2CockpitPos, [0, 0, -500]);
    const cas2DeadAfterPilotKill = !cas2.alive && !!cas2.pilotKilled;
    const aliveWingmenAfterKill = W3.wingmen.filter((w) => w.alive).length;
    loadCheckpoint(W3);
    const aliveWingmenAfterCpRestore = W3.wingmen.filter((w) => w.alive).length;

    return {
      m2Flags, m2HasA2gWeapons, m2A2gTargetKind, m2SwitchedToA2a,
      pickNormalIsPlayer: pickNormal === W.player,
      pickThreatIsWing: pickThreatOverride === w1,
      pickAagIsWing: pickAagFallback === w1,
      cas1Severe, sawDmgRtbStatus, sawRepairStatus, repairTimerGT8, repairDone, cas1Restored,
      dmgPhases: [...dmgPhases],
      cas2DeadAfterPilotKill, aliveWingmenAfterKill, aliveWingmenAfterCpRestore,
    };
  `);

  assert.deepEqual(res.m2Flags, [true, true, true], 'All 3 Mission 2 wingmen must be multi-role');
  assert.equal(res.m2HasA2gWeapons, true, 'Mission 2 wingmen must carry A2A + A2G stores + CM');
  assert.ok(res.m2A2gTargetKind === 'sam' || res.m2A2gTargetKind === 'aag', `Mission 2 wingmen must engage SAM/AAG first (got ${res.m2A2gTargetKind})`);
  assert.equal(res.m2SwitchedToA2a, true, 'Mission 2 wingmen must dynamically switch to A2A when interceptors spawn');
  assert.equal(res.pickNormalIsPlayer, true, 'Enemies must prioritize player under normal conditions');
  assert.equal(res.pickThreatIsWing, true, 'Enemies must switch to an immediately threatening wingman');
  assert.equal(res.pickAagIsWing, true, 'AAG must engage in-range wingman when player is out of range');
  assert.equal(res.cas1Severe, true, 'Damaged A-10C must trigger severe damage check');
  assert.equal(res.sawDmgRtbStatus, true, 'Damaged A-10C must enter DMG_RTB status');
  assert.equal(res.sawRepairStatus, true, 'Damaged A-10C must enter REPAIR status on runway');
  assert.equal(res.repairTimerGT8, true, 'Damaged A-10C repair duration must exceed normal 8s rearm');
  assert.equal(res.repairDone, true, 'Damaged A-10C must complete repair, rearm, and re-launch');
  assert.equal(res.cas1Restored, true, 'Repaired A-10C must have HP and subsystems restored');
  assert.equal(res.cas2DeadAfterPilotKill, true, 'Pilot kill must immediately kill wingman');
  assert.equal(res.aliveWingmenAfterKill, 1, 'Killed wingman must not respawn mid-sortie');
  assert.equal(res.aliveWingmenAfterCpRestore, 2, 'Checkpoint restart must restore killed wingmen');
});

test('29. Enemy aircraft unified subsystem damage, debuffs, spin crash credit, ace durability bonus, and 3D damage FX', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    const W = newWorld({ air: true, aircraft: 'f16', loadout: 0, mission: 1 });
    W.player.onGround = false; W.player.gear = false;
    W.player.pos = [0, 4000, 0]; W.player.vel = [0, 0, 300];

    // Standard single-engine enemy vs Ace durability bonus vs BFM drone / Giant boss exclusion
    const stdF16 = mkAc('escort', [0, 4000, 12000], [0, 0, -280], { side: 1, code: 'E1', model: 'f16', hp: 100, hpMax: 100 });
    const aceSu57 = mkAc('escort', [500, 4000, 12000], [0, 0, -280], { side: 1, code: 'ACE', model: 'su57', ace: true, hp: 150, hpMax: 150 });
    const bfmDrone = mkAc('escort', [-500, 4000, 12000], [0, 0, -280], { side: 1, code: 'DRONE', model: 'f16', isBfmDrone: true, hp: 100, hpMax: 100 });
    const bossPart = { kind: 'escort', isAasPart: true, alive: true, hp: 500, hpMax: 500 };

    const stdUsesSub = usesAirSubsys(stdF16);
    const aceUsesSub = usesAirSubsys(aceSu57);
    const bfmUsesSub = usesAirSubsys(bfmDrone);
    const bossUsesSub = usesAirSubsys(bossPart);
    const aceMoreDurable = aceSu57.subsys.fuselage.max > stdF16.subsys.fuselage.max && aceSu57.subsys.cockpit.max > stdF16.subsys.cockpit.max;

    // 1) Radome destruction via real hurt() disables aiRadar
    const radTarget = mkAc('escort', [0, 4000, 8000], [0, 0, -280], { side: 1, code: 'E2', model: 'f15', hp: 140, hpMax: 140, rad: { state: 'STT', t: 2, lost: 0 } });
    const radHitPos = V.add(radTarget.pos, V.mul(radTarget.f, 7.0));
    hurt(W, radTarget, radTarget.subsys.radome.max * 1.6, '기총', 'player', radHitPos, [0, 0, 500]);
    aiRadar(W, radTarget, W.player);
    const radDisabled = radTarget.radomeDead === true && radTarget.rad.state === 'NONE';

    // 2) Single-engine flameout via real hurt() drops speed & descends
    const flameF16 = mkAc('escort', [0, 4000, 10000], [0, 0, -300], { side: 1, code: 'E3', model: 'f16', hp: 100, hpMax: 100 });
    const engHitPos = V.add(flameF16.pos, V.mul(flameF16.f, -5.0));
    hurt(W, flameF16, flameF16.subsys.engL.max * 1.5, '기총', 'player', engHitPos, [0, 0, 500]);
    const isFlameout = flameF16.flameout === true;
    const yBeforeGlide = flameF16.pos[1];
    for (let i = 0; i < 40; i++) flyAI(flameF16, [0, 0.5, -1], 340, 8, 0.1);
    const descendedOnFlameout = flameF16.pos[1] < yBeforeGlide - 100;

    // 3) One-wing sever via peripheral missile hurt() survives fuselage, triggers crippledSpin, emits 3D dmgSmoke/dmgFire, and crashes with player kill credit
    const spinJet = mkAc('escort', [0, 750, 9000], [0, 0, -260], { side: 1, code: 'E4', model: 'f16', hp: 120, hpMax: 120 });
    W.escorts = [spinJet];
    W.kills = 0;
    const wingHitPos = V.add(spinJet.pos, V.mul(spinJet.r, -4.0));
    hurt(W, spinJet, 105, 'AIM-9X', 'player', wingHitPos, [0, 0, 500]);
    const survivedPeripheralMsl = spinJet.alive === true;
    const enteredSpin = !!spinJet.crippledSpin;
    W.fx = [];
    for (let i = 0; i < 20; i++) stepAirDamageFx(W, 0.05);
    const emittedSmoke = W.fx.some((f) => f.type === 'dmgSmoke');
    const emittedFire = W.fx.some((f) => f.type === 'dmgFire');
    let spinCrashed = false;
    for (let i = 0; i < 300; i++) {
      if (!spinJet.alive) { spinCrashed = true; break; }
      flyAI(spinJet, [0, 0.4, -1], 320, 8, 0.1);
      if (spinJet.pos[1] < terrainH(spinJet.pos[0], spinJet.pos[2]) + 8) {
        killAc(W, spinJet, '기체 파손 추락', spinJet.cred || null);
        spinCrashed = true;
        break;
      }
    }
    const spinAwardedKill = W.kills >= 1;

    // 4) FCS destruction cancels active ace signature
    aceSu57.sig = { active: true, kind: 'COBRA_SNAP', t: 1 };
    addAirSubsysDmg(W, aceSu57, 'computer', aceSu57.subsys.computer.max * 1.5);
    updateAirSubsysState(aceSu57);
    flyAI(aceSu57, [0, 0, -1], 320, 9, 0.1);
    const fcsCancelledSig = aceSu57.fcsDead === true && !aceSu57.sig.active;

    // 5) Cockpit destruction via real hurt() causes immediate pilot kill
    const pkJet = mkAc('escort', [0, 3800, 7000], [0, 0, -260], { side: 1, code: 'E5', model: 'f15', hp: 140, hpMax: 140 });
    W.escorts = [pkJet];
    const pkHitPos = V.add(pkJet.pos, V.add(V.mul(pkJet.u, 0.8), V.mul(pkJet.f, 2.5)));
    hurt(W, pkJet, pkJet.subsys.cockpit.max * 2.5, '기총', 'player', pkHitPos, [0, 0, 500]);
    const pilotKilledEnemy = !pkJet.alive && pkJet.pilotKilled === true;

    return {
      stdUsesSub, aceUsesSub, bfmUsesSub, bossUsesSub, aceMoreDurable,
      radDisabled, isFlameout, descendedOnFlameout,
      survivedPeripheralMsl, enteredSpin, emittedSmoke, emittedFire, spinCrashed, spinAwardedKill,
      fcsCancelledSig, pilotKilledEnemy,
    };
  `);

  assert.equal(res.stdUsesSub, true);
  assert.equal(res.aceUsesSub, true);
  assert.equal(res.bfmUsesSub, false, 'BFM training drones must stay excluded from subsystem model');
  assert.equal(res.bossUsesSub, false, 'Giant boss parts must stay excluded from subsystem model');
  assert.equal(res.aceMoreDurable, true, 'Ace aircraft must have modest subsystem durability bonus');
  assert.equal(res.radDisabled, true, 'Destroyed radome must disable enemy radar');
  assert.equal(res.isFlameout, true, 'Destroyed engine on single-engine jet must trigger flameout');
  assert.equal(res.descendedOnFlameout, true, 'Flameout jet must lose altitude even when trying to climb');
  assert.equal(res.survivedPeripheralMsl, true, 'Peripheral wing missile hit should cripple wing without instant fuselage vaporization');
  assert.equal(res.enteredSpin, true, 'Severed wing must trigger crippledSpin tumble');
  assert.equal(res.emittedSmoke, true, 'Damaged aircraft must emit 3D dmgSmoke particles');
  assert.equal(res.emittedFire, true, 'Burning/severed aircraft must emit 3D dmgFire particles');
  assert.equal(res.spinCrashed, true, 'Spinning crippled jet must lose altitude and crash');
  assert.equal(res.spinAwardedKill, true, 'Player-crippled jet crashing must award kill credit');
  assert.equal(res.fcsCancelledSig, true, 'Destroyed FCS must disable ace signature maneuvers');
  assert.equal(res.pilotKilledEnemy, true, 'Destroyed cockpit must instantly kill enemy via pilot kill');
});

test('30) Rendering optimization, frame-rate-independent camera, CRIT hitmarker, and crippled-target deprioritization', () => {
  const gameDir = path.join(process.cwd(), 'public', 'game');
  const renderSrc = fs.readFileSync(path.join(gameDir, 'render.js'), 'utf8');
  const mainSrc = fs.readFileSync(path.join(gameDir, 'main.js'), 'utf8');

  // 1) Zero shadowBlur left in render.js + HiDPI / auto-pause wired in main.js
  assert.equal(/\.shadowBlur\s*=/.test(renderSrc), false, 'render.js must not use expensive Canvas 2D shadowBlur');
  assert.equal(mainSrc.includes('GFX_PRESETS') && mainSrc.includes('cycleGraphicsQuality'), true, 'main.js must define graphics quality presets');
  assert.equal(mainSrc.includes('visibilitychange') && mainSrc.includes('autoPauseOnFocusLoss'), true, 'main.js must auto-pause on blur/visibilitychange');

  // 2) Simulation tests: crippled target deprioritization + CRIT hitmarker preservation + delayed crash splash
  const { ctx } = createGameSandbox();
  const simRes = evalJson(ctx, `
    const W = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 1 });
    const P = W.player;
    P.pos = [0, 4000, 0];
    P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0];
    P.ac = Object.assign({}, P.ac, { twsSalvoMax: 4 });

    const crip = mkAc('escort', [0, 4000, 9000], [0, 0, -250], { side: 1, code: 'C1', model: 'f16', hp: 120, hpMax: 120 });
    const healthy1 = mkAc('escort', [800, 4000, 14000], [0, 0, -250], { side: 1, code: 'H1', model: 'f16', hp: 120, hpMax: 120 });
    const healthy2 = mkAc('escort', [-800, 4000, 18000], [0, 0, -250], { side: 1, code: 'H2', model: 'f16', hp: 120, hpMax: 120 });
    crip.crippledSpin = 1;
    W.escorts = [crip, healthy1, healthy2];
    P.radar.tracks = {
      [crip.id]: { e: crip, pos: crip.pos.slice(), vel: crip.vel.slice(), age: 0, tws: true },
      [healthy1.id]: { e: healthy1, pos: healthy1.pos.slice(), vel: healthy1.vel.slice(), age: 0, tws: true },
      [healthy2.id]: { e: healthy2, pos: healthy2.pos.slice(), vel: healthy2.vel.slice(), age: 0, tws: true },
    };
    P.radar.tgt = null;

    // cycleTarget must visit healthy1 -> healthy2 -> crip
    cycleTarget(W); const pick1 = P.radar.tgt;
    cycleTarget(W); const pick2 = P.radar.tgt;
    cycleTarget(W); const pick3 = P.radar.tgt;

    // TWS salvo must prioritize healthy1 & healthy2 ahead of closer crippled enemy when R.tgt is null
    P.radar.tgt = null;
    const salvoOrder = getTwsSalvoTargets(W, P, 'aim120').map((e) => e.id);

    // If crippled target is the ONLY remaining target, it must still be selectable
    P.radar.tracks = { [crip.id]: { e: crip, pos: crip.pos.slice(), vel: crip.vel.slice(), age: 0, tws: true } };
    P.radar.tgt = null;
    cycleTarget(W);
    const onlyCripPicked = P.radar.tgt === crip.id;

    // Critical wing sever emits CRIT · WING and is NOT overwritten by plain HIT on the same tick
    const tgt = mkAc('escort', [0, 4000, 10000], [0, 0, -260], { side: 1, code: 'E9', model: 'f16', hp: 120, hpMax: 120 });
    W.escorts = [tgt];
    W.hitInfo = null;
    W.t = 42.5;
    const wingPos = V.add(tgt.pos, V.mul(tgt.r, -4.0));
    hurt(W, tgt, 105, 'AIM-9X', { by: 'player', type: 'aim9' }, wingPos, [0, 0, 500]);
    const critAfterHurt = W.hitInfo ? { ...W.hitInfo } : null;
    // Simulate caller invoking plain HIT right after hurt() on same tick
    recordHitFeedback(W, { kill: !tgt.alive });
    const critPreserved = W.hitInfo ? { ...W.hitInfo } : null;

    // Later delayed crash into terrain sets kill: true splash confirmation
    W.t = 48.0;
    killAc(W, tgt, '기체 파손 추락');
    const killAfterCrash = W.hitInfo ? { ...W.hitInfo } : null;

    return {
      pickOrderOk: pick1 === healthy1.id && pick2 === healthy2.id && pick3 === crip.id,
      salvoOrderOk: salvoOrder[0] === healthy1.id && salvoOrder[1] === healthy2.id && salvoOrder[2] === crip.id,
      onlyCripPicked,
      critAfterHurt,
      critPreserved,
      killAfterCrash,
    };
  `);

  assert.equal(simRes.pickOrderOk, true, 'cycleTarget must cycle healthy targets before crippled/falling enemies');
  assert.equal(simRes.salvoOrderOk, true, 'TWS salvo must deprioritize crippled/falling enemies behind active threats');
  assert.equal(simRes.onlyCripPicked, true, 'Crippled target must still be selectable when it is the only track left');
  assert.equal(simRes.critAfterHurt?.crit, true, 'Severing enemy wing must set CRIT hitmarker');
  assert.equal(simRes.critAfterHurt?.partTag, 'WING', 'Severing enemy wing must tag WING');
  assert.equal(simRes.critPreserved?.crit, true, 'Same-tick plain HIT must not overwrite CRIT hitmarker');
  assert.equal(simRes.killAfterCrash?.kill, true, 'Delayed crash of player-crippled enemy must emit splash kill hitmarker');

  // 3) Render VM test: frame-rate-independent updateCamera + renderFrame smoke (PIP + SPO-15LM + CRIT + Pause menu)
  const noop = () => {};
  const ctxProxy: Record<string, unknown> = {
    save: noop, restore: noop, translate: noop, rotate: noop, scale: noop, setTransform: noop,
    beginPath: noop, closePath: noop, moveTo: noop, lineTo: noop, arc: noop, arcTo: noop,
    quadraticCurveTo: noop, bezierCurveTo: noop, ellipse: noop, rect: noop, clip: noop,
    fill: noop, stroke: noop, fillRect: noop, strokeRect: noop, clearRect: noop,
    setLineDash: noop, fillText: noop, strokeText: noop,
    measureText: (s: string) => ({ width: String(s || '').length * 7 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
  };
  const winStub: Record<string, unknown> = {
    addEventListener: noop,
    removeEventListener: noop,
    USER_SETTINGS: { masterVolume: 0.85, bgmVolume: 0.65, muted: false, bgmMuted: false, hudCompact: false, voiceWarnings: true, glocEnabled: true, graphicsQuality: 'balanced' },
    PAUSE_UI: { hits: [], volRect: null, draggingVol: false, bgmVolRect: null, draggingBgmVol: false },
    getGfxPreset: () => ({ key: 'balanced', label: '균형 (BALANCED · 1.5x)', maxDpr: 1.5, nearTerrain: true, nearStep: 65, nearRange: 1700, fineStep: 250, fineRange: 6000, coarseStep: 1500, coarseRange: 36000, pipLightTerrain: true }),
  };
  const renderCtx: Record<string, unknown> = {
    Math, console, Date, Map, Set, Array, Object, Number, String, Boolean, JSON,
    Float32Array, Uint8Array, isFinite, isNaN, parseInt, parseFloat,
    window: winStub,
    document: { hidden: false },
    performance: { now: () => 0 },
  };
  vm.createContext(renderCtx);
  for (const f of ['math.js', 'data.js', 'sim.js', 'ai.js', 'render.js']) {
    vm.runInContext(fs.readFileSync(path.join(gameDir, f), 'utf8'), renderCtx, { filename: f });
  }
  const renRes = vm.runInContext(`(() => {
    const W = newWorld({ air: true, aircraft: 'su27', loadout: 0, mission: 3 });
    const P = W.player;
    P.f = V.norm([0.35, 0.1, 0.93]); P.r = V.norm(V.cross([0, 1, 0], P.f)); P.u = V.cross(P.f, P.r);
    // Test frame-rate independence: 60Hz (1x 1/60s) vs 120Hz (2x 1/120s)
    CAM.init = true; CAMB.f = [0, 0, 1]; CAMB.r = [1, 0, 0]; CAMB.u = [0, 1, 0];
    updateCamera(W, 'chase', 1 / 60, {});
    const f60 = CAMB.f.slice();
    CAM.init = true; CAMB.f = [0, 0, 1]; CAMB.r = [1, 0, 0]; CAMB.u = [0, 1, 0];
    updateCamera(W, 'chase', 1 / 120, {});
    updateCamera(W, 'chase', 1 / 120, {});
    const f120 = CAMB.f.slice();
    const camDiff = Math.hypot(f60[0] - f120[0], f60[1] - f120[1], f60[2] - f120[2]);

    // Smoke render full frame with CRIT hitmarker, Master Caution, SPO-15LM RWR, LANTIRN PIP, and Pause Menu open
    W.hitInfo = { t: W.t, kill: false, crit: true, partTag: 'WING' };
    W._masterCautionT = 2.0;
    W._masterCautionLabel = 'WARNING · ENGINE';
    W.guidedMissile = { alive: true, pos: [0, 1200, 1000], vel: [0, -20, 260], yaw: 0, pitch: -0.1, t: 3 };
    const view = { w: 1280, h: 720, mode: 'chase', zoom: 1, paused: true, map: false };
    renderFrame(ctxProxy, W, view, 1 / 120);
    const hasGfxBtn = window.PAUSE_UI.hits.some((h) => h.act === 'cycleGraphicsQuality');
    const hasPipRect = !!(W._pipRect && W._pipRect.w === 300);
    return { camDiff, hasGfxBtn, hasPipRect };
  })()`, Object.assign(renderCtx, { ctxProxy })) as { camDiff: number; hasGfxBtn: boolean; hasPipRect: boolean };

  assert.equal(renRes.camDiff < 0.002, true, `updateCamera must be frame-rate independent (diff=${renRes.camDiff})`);
  assert.equal(renRes.hasGfxBtn, true, 'Pause menu must expose cycleGraphicsQuality button');
  assert.equal(renRes.hasPipRect, true, 'renderFrame must track active PIP bounds for HUD deconfliction');
});
