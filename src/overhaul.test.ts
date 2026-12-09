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

test('System 1: Per-aircraft PD radar notch gate width varies by radar tier and completely erases RWS/TWS/STT tracks', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    const mech = getRadarProfile('f16');
    const pesa = getRadarProfile('su35');
    const aesa = getRadarProfile('f22');
    const fict = getRadarProfile('cfa44');

    // Player F-16C (MECH, notchGateMs = 34): beaming enemy at 15km with rangeRate ~ 15 m/s MUST be erased from RWS and STT
    const W = newWorld({ air: true, aircraft: 'f16', loadout: 0, mission: 1 });
    const P = W.player;
    P.pos = [0, 5000, 0]; P.vel = [0, 0, -250]; P.f = [0, 0, -1]; P.r = [1, 0, 0]; P.u = [0, 1, 0];
    const e = W.escorts[0] || W.bombers[0];
    e.alive = true;
    e.pos = [0, 5000, -15000];
    e.vel = [250, 0, -235]; // closing speed = 15 m/s -> inside F-16C notch gate (34), outside F-22 notch gate (14)
    e.f = V.norm(e.vel);

    // Pre-populate STT lock on e
    P.radar.mode = 'STT';
    P.radar.tgt = e.id;
    P.radar.sttSet = [e.id];
    P.radar.timer = 0;
    P.radar.tracks[e.id] = { e, pos: e.pos.slice(), vel: e.vel.slice(), age: 0, tws: true };
    stepRadar(W, P, 0.1);
    const f16HasTrack = Boolean(P.radar.tracks[e.id]);
    const f16SttHas = P.radar.sttSet.includes(e.id);
    const f16Mode = P.radar.mode;

    // Now switch to F-22 (AESA, notchGateMs = 11) with same 15 m/s range rate -> stays tracked!
    const W2 = newWorld({ air: true, aircraft: 'f22', loadout: 0, mission: 1 });
    const P2 = W2.player;
    P2.pos = [0, 5000, 0]; P2.vel = [0, 0, -250]; P2.f = [0, 0, -1]; P2.r = [1, 0, 0]; P2.u = [0, 1, 0];
    const e2 = W2.escorts[0] || W2.bombers[0];
    e2.alive = true;
    e2.pos = [0, 5000, -15000];
    e2.vel = [250, 0, -235]; // |rr| = 15 m/s > 11 m/s
    e2.f = V.norm(e2.vel);
    P2.radar.mode = 'STT'; P2.radar.tgt = e2.id; P2.radar.sttSet = [e2.id]; P2.radar.timer = 0;
    P2.radar.tracks[e2.id] = { e: e2, pos: e2.pos.slice(), vel: e2.vel.slice(), age: 0, tws: true };
    stepRadar(W2, P2, 0.1);
    const f22KeepsTrackAt15 = Boolean(P2.radar.tracks[e2.id]);

    // If e2 notches even tighter (|rr| = 5 m/s <= 11 m/s), F-22 also loses it completely
    e2.vel = [250, 0, -245];
    P2.radar.timer = 0;
    stepRadar(W2, P2, 0.1);
    const f22ErasedAt5 = !P2.radar.tracks[e2.id] && !P2.radar.sttSet.includes(e2.id);

    // Enemy aiRadar: beaming player completely blanks enemy radar to NONE
    e.ac = AIRCRAFT.su27;
    e.pos = [0, 5000, -15000]; e.vel = [0, 0, 250]; e.f = [0, 0, 1];
    P.pos = [0, 5000, 0]; P.vel = [250, 0, 240]; P.f = V.norm(P.vel); // |rr| = 10 <= 34
    e.rad = { state: 'STT', t: 2, lost: 0, blockT: 0 };
    aiRadar(W, e, P);
    const enemyStateAfterNotch = e.rad.state;

    return {
      mechGate: mech.notchGateMs,
      pesaGate: pesa.notchGateMs,
      aesaGate: aesa.notchGateMs,
      fictGate: fict.notchGateMs,
      f16HasTrack, f16SttHas, f16Mode,
      f22KeepsTrackAt15, f22ErasedAt5,
      enemyStateAfterNotch,
    };
  `);

  assert.ok(res.mechGate > res.pesaGate && res.pesaGate > res.aesaGate && res.aesaGate >= res.fictGate,
    `Expected MECH(${res.mechGate}) > PESA(${res.pesaGate}) > AESA(${res.aesaGate}) >= FICT(${res.fictGate})`);
  assert.equal(res.f16HasTrack, false, 'MECH radar must completely erase notched target from RWS tracks');
  assert.equal(res.f16SttHas, false, 'MECH radar must drop notched target from STT set');
  assert.equal(res.f22KeepsTrackAt15, true, 'AESA radar with narrower notch gate should retain target at 15 m/s rangeRate');
  assert.equal(res.f22ErasedAt5, true, 'AESA radar must still completely erase target inside its own narrow notch gate');
  assert.equal(res.enemyStateAfterNotch, 'NONE', 'Enemy aiRadar must immediately drop to NONE inside PD notch gate');
});

test('System 2: ARH mid-course datalink loss causes INS predictive flight and Pitbull FOV miss when target turns out of cone', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    const W = newWorld({ air: true, aircraft: 'f16', loadout: 0, mission: 1 });
    const P = W.player;
    P.pos = [0, 6000, 0]; P.vel = [0, 0, -300]; P.f = [0, 0, -1];
    const e = W.escorts[0] || W.bombers[0];
    e.alive = true;
    e.pos = [0, 6000, -24000];
    e.vel = [0, 0, 220];

    // Launch AIM-120D (insFlyout ARH) from player
    const m = launch(W, P, 'aim120d', e);
    m.pos = [0, 6000, -10000];
    m.vel = [0, 0, -900];
    m.pit = false;
    m.t = 3.0;
    // Remove player radar track -> DL drops
    P.radar.tracks = {};
    P.radar.sttSet = [];
    P.radar.tgt = null;
    m.est = { pos: e.pos.slice(), vel: e.vel.slice() };

    // Advance 1s without DL: missile should mark dlActive=false and accrue dlLostT
    for (let i = 0; i < 20; i++) stepMissile(W, m, 0.05);
    const dlActiveAfterLoss = m.dlActive;
    const dlLostT = m.dlLostT;

    // Now move target far outside seeker FOV just as missile crosses pitbull distance to m.est.pos
    m.pos = [0, 6000, -14000];
    m.vel = [0, 0, -900];
    m.est = { pos: [0, 6000, -24000], vel: [0, 0, 0] };
    // Target jinked way off to the side (90° off boresight, >65° seeker cone)
    e.pos = [12000, 6000, -14000];
    stepMissile(W, m, 0.1);
    return { dlActiveAfterLoss, dlLostT, lostAtPitbull: m.lost };
  `);

  assert.equal(res.dlActiveAfterLoss, false, 'ARH missile should lose mid-course datalink when shooter drops radar track');
  assert.ok(res.dlLostT > 0.5, `dlLostT should accumulate while DL is lost (got ${res.dlLostT})`);
  assert.equal(res.lostAtPitbull, true, 'ARH missile with lost DL should miss at Pitbull when target maneuvers outside active seeker cone');
});

test('System 3: ACE+ SAM EMCON shuts down radar against incoming ARM; Kh-31P suffers INS CEP scatter while AARGM-ER keeps MMW lock', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    // Verify Normal does NOT trigger EMCON
    setDifficulty('normal');
    const Wn = newWorld({ air: true, aircraft: 'f16', loadout: 0, mission: 2 });
    const gn = Wn.ground.find((g) => g.kind === 'sam');
    gn.alive = true; gn.state = 'LOCK'; gn.emconOffT = 0; gn.emconCdT = 0; gn.rtick = 0;
    Wn.kh31ps.push({
      id: 9001, alive: true, type: 'kh31p', tgt: gn, owner: Wn.player,
      pos: [gn.pos[0], gn.pos[1] + 2000, gn.pos[2] + 9000],
      vel: [0, -100, -800], w: KH31P,
    });
    aiSam(Wn, gn, 0.1);
    const normalEmcon = gn.emconOffT || 0;

    // Verify ACE triggers EMCON when ARM is within 18km
    setDifficulty('ace');
    const Wa = newWorld({ air: true, aircraft: 'su34', loadout: 0, mission: 2 });
    const ga = Wa.ground.find((g) => g.kind === 'sam');
    ga.alive = true; ga.state = 'LOCK'; ga.emconOffT = 0; ga.emconCdT = 0; ga.rtick = 0;
    const kh = {
      id: 9002, alive: true, type: 'kh31p', target: ga, owner: Wa.player,
      pos: [ga.pos[0], ga.pos[1] + 2000, ga.pos[2] + 9000],
      vel: [0, -100, -800], t: 1, trail: [], spec: KH31P,
      lastKnownPos: ga.pos.slice(), emitting: true,
    };
    const aa = {
      id: 9003, alive: true, type: 'aargm', target: ga, owner: Wa.player,
      pos: [ga.pos[0], ga.pos[1] + 2000, ga.pos[2] + 9000],
      vel: [0, -100, -800], t: 1, trail: [], spec: AARGM,
      lastKnownPos: ga.pos.slice(), emitting: true,
    };
    Wa.kh31ps.push(kh, aa);
    aiSam(Wa, ga, 0.1);
    const aceEmconOffT = ga.emconOffT || 0;
    const aceSamState = ga.state;

    // Step both missiles while SAM radar is dark
    stepKh31pMissile(Wa, kh, 0.05);
    stepKh31pMissile(Wa, aa, 0.05);
    const khHasCep = Boolean(kh._emconScattered);
    const khCepDist = V.dist(kh.lastKnownPos, ga.pos);
    const aaHasCep = Boolean(aa._emconScattered);

    return { normalEmcon, aceEmconOffT, aceSamState, khHasCep, khCepDist, aaHasCep };
  `);

  assert.equal(res.normalEmcon, 0, 'Normal difficulty should not activate SAM EMCON');
  assert.ok(res.aceEmconOffT >= 4.4 && res.aceEmconOffT <= 6.6, `ACE SAM should shut down for 4.5..6.5s (got ${res.aceEmconOffT})`);
  assert.equal(res.aceSamState, 'IDLE', 'SAM state must drop to IDLE during EMCON');
  assert.equal(res.khHasCep, true, 'Kh-31P should switch to INS memory with CEP scatter when SAM turns off radar');
  assert.ok(res.khCepDist >= 17 && res.khCepDist <= 30, `Kh-31P INS CEP offset should be 18..28m (got ${res.khCepDist})`);
  assert.equal(res.aaHasCep, false, 'AARGM-ER should retain active MMW lock through SAM EMCON without CEP scatter');
});

test('Physics 1: All 35 aircraft have SPEED_AGILITY_PROFILE, BFM_PROFILE, and THROTTLE_AIRBRAKE_PROFILE coverage', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    const keys = Object.keys(AIRCRAFT);
    const missingSpeed = keys.filter((k) => !SPEED_AGILITY_PROFILE[k]);
    const missingBfm = keys.filter((k) => !BFM_PROFILE[k]);
    const missingThrottle = keys.filter((k) => !THROTTLE_AIRBRAKE_PROFILE[k]);
    return { total: keys.length, missingSpeed, missingBfm, missingThrottle };
  `);

  assert.ok(res.total >= 35, `Expected at least 35 aircraft (got ${res.total})`);
  assert.deepEqual(res.missingSpeed, [], `Missing SPEED_AGILITY_PROFILE entries: ${res.missingSpeed.join(', ')}`);
  assert.deepEqual(res.missingBfm, [], `Missing BFM_PROFILE entries: ${res.missingBfm.join(', ')}`);
  assert.deepEqual(res.missingThrottle, [], `Missing THROTTLE_AIRBRAKE_PROFILE entries: ${res.missingThrottle.join(', ')}`);
});

test('Physics 2: Transonic wave drag differentiation, high-AoA bleed differentiation, high-alt missile G decay, and Meteor ramjet high-alt thrust drop', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    // Transonic wave drag peak at Mach 1.05: F-22 (supercruise) < F-16C < A-10C
    const cdF22 = waveCD(1.05, true, AIRCRAFT.f22);
    const cdF16 = waveCD(1.05, false, AIRCRAFT.f16);
    const cdA10 = waveCD(1.05, false, AIRCRAFT.a10);

    // High-AoA induced drag bleed multiplier: Rafale (delta) > F-16C
    const bleedRafale = getHighAoaBleedMul(AIRCRAFT.rafale);
    const bleedF16 = getHighAoaBleedMul(AIRCRAFT.f16);

    // Non-TVC missile high-alt aerodynamic G decay: 12km < SL
    const W = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 1 });
    const e = W.escorts[0] || W.bombers[0];
    e.alive = true;
    const mLow = launch(W, W.player, 'aim120', e);
    mLow.pos = [0, 500, 0]; mLow.vel = [0, 0, -900]; mLow.t = 3;
    stepMissile(W, mLow, 0.05);
    const gMulLow = mLow.aeroAltGMul;

    const mHigh = launch(W, W.player, 'aim120', e);
    mHigh.pos = [0, 12000, 0]; mHigh.vel = [0, 0, -900]; mHigh.t = 3;
    stepMissile(W, mHigh, 0.05);
    const gMulHigh = mHigh.aeroAltGMul;

    // Meteor air-breathing ramjet thrust density scaling: 12km intake/thrust MUST be lower than 2km!
    const wMet = WPN.meteor;
    const metLow = { w: wMet, t: 3.5, ramState: 'CRUISE', ramFuelKg: wMet.ductedRocket.ramPropKg, propBurnedKg: 20, pos: [0, 2000, 0] };
    const metHigh = { w: wMet, t: 3.5, ramState: 'CRUISE', ramFuelKg: wMet.ductedRocket.ramPropKg, propBurnedKg: 20, pos: [0, 12000, 0] };
    const thLow = stepDuctedRocket(W, metLow, wMet, 3.0, 2000, 40000, 0.05);
    const thHigh = stepDuctedRocket(W, metHigh, wMet, 3.0, 12000, 40000, 0.05);

    return {
      cdF22, cdF16, cdA10,
      bleedRafale, bleedF16,
      gMulLow, gMulHigh,
      thLow, thHigh,
      ramLow: metLow.ramIntakeFactor,
      ramHigh: metHigh.ramIntakeFactor,
    };
  `);

  assert.ok(res.cdF22 < res.cdF16 && res.cdF16 < res.cdA10,
    `Expected transonic wave drag F-22(${res.cdF22}) < F-16(${res.cdF16}) < A-10(${res.cdA10})`);
  assert.ok(res.bleedRafale > res.bleedF16,
    `Expected delta-wing Rafale high-AoA bleed(${res.bleedRafale}) > F-16(${res.bleedF16})`);
  assert.ok(res.gMulHigh < res.gMulLow && res.gMulHigh >= 0.58,
    `Expected high-alt missile aero G decay (${res.gMulHigh}) < sea-level (${res.gMulLow})`);
  assert.ok(res.thHigh < res.thLow && res.ramHigh < res.ramLow,
    `Expected Meteor ramjet thrust at 12km (${res.thHigh}, intake=${res.ramHigh}) < 2km (${res.thLow}, intake=${res.ramLow})`);
});

test('Weapons 1: 5-class armor matchup matrix, target HP calibration, and Kh-29TE 1-hit bunker kill', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    const tank = { kind: 'tank', hp: 520, hpMax: 520 };
    const bunker = { kind: 'silo', subKind: 'bunker', hp: 950, hpMax: 950 };
    const silo = { kind: 'silo', hp: SILO.hp, hpMax: SILO.hp };
    const sam = { kind: 'sam', hp: 100, hpMax: 100 };
    const ship = { kind: 'ship', hp: 1200, hpMax: 1200 };
    const bossPart = { kind: 'silo', isAasPart: true, hp: 1000 };

    return {
      sdbVsSiloDmg: SDB.dmg * getWeaponMatchupMul('sdb', silo),
      sdbVsBunkerDmg: SDB.dmg * getWeaponMatchupMul('sdb', bunker),
      sdbVsTankDmg: SDB.dmg * getWeaponMatchupMul('sdb', tank),
      sdbVsShipMul: getWeaponMatchupMul('sdb', ship),
      vikhrVsTankDmg: VIKHR.dmg * getWeaponMatchupMul('vikhr', tank),
      vikhrVsBunkerMul: getWeaponMatchupMul('vikhr', bunker),
      aargmVsSamMul: getWeaponMatchupMul('aargm', sam),
      aargmVsBunkerMul: getWeaponMatchupMul('aargm', bunker),
      lrasmVsShipDmg: LRASM.dmg * getWeaponMatchupMul('lrasm', ship),
      kh29VsBunkerDmg: KH29.dmg * getWeaponMatchupMul('kh29', bunker),
      bunkerHp: 950,
      siloHp: SILO.hp,
      bossFloorMul: getWeaponMatchupMul('vikhr', bossPart),
      aasmName: AASM.name,
      aasmLb: AASM.lb,
    };
  `);

  assert.ok(res.sdbVsTankDmg >= 520, `SDB direct hit (${res.sdbVsTankDmg}) should 1-hit T-90M (520 HP)`);
  assert.ok(res.sdbVsSiloDmg >= res.siloHp, `SDB direct hit (${res.sdbVsSiloDmg}) should 1-hit Silo (${res.siloHp} HP)`);
  assert.ok(res.sdbVsBunkerDmg < res.bunkerHp && res.sdbVsBunkerDmg * 2 >= res.bunkerHp,
    `SDB (${res.sdbVsBunkerDmg}) should 2-hit Bunker (${res.bunkerHp} HP)`);
  assert.ok(res.sdbVsShipMul < 0.7, `SDB should have low armor multiplier vs SHIP (got ${res.sdbVsShipMul})`);
  assert.ok(res.vikhrVsTankDmg >= 520, `Vikhr ATGM (${res.vikhrVsTankDmg}) should 1-hit T-90M (520 HP)`);
  assert.ok(res.vikhrVsBunkerMul < 0.7, `Vikhr shaped-charge should underperform vs FORTIFIED bunker (got ${res.vikhrVsBunkerMul})`);
  assert.ok(res.aargmVsSamMul > 1.2 && res.aargmVsBunkerMul <= 0.65, 'ARM should excel vs RADAR and underperform vs FORTIFIED');
  assert.ok(res.lrasmVsShipDmg > 1500, `LRASM vs SHIP (${res.lrasmVsShipDmg}) should deal massive anti-ship damage`);
  assert.ok(res.kh29VsBunkerDmg >= res.bunkerHp, `Kh-29TE (${res.kh29VsBunkerDmg}) should 1-hit fortified Bunker (${res.bunkerHp} HP)`);
  assert.ok(res.bossFloorMul >= 0.85, `Boss parts must have >= 0.85 damage floor (got ${res.bossFloorMul})`);
  assert.equal(res.aasmLb, 750);
});

test('Weapons 2: Kh-29TE SLAM-ER LOAL revived on Su-34 — auto-waypoint, downward seeker, 650m snap, moving target tracking & hit', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    const su34Preset0 = SU34_LOADOUT[0];
    const W = newWorld({ air: true, aircraft: 'su34', loadout: 0, mission: 3 });
    const P = W.player;
    P.pos = [0, 3200, 0];
    P.vel = [0, 0, -250];
    P.f = [0, 0, -1]; P.r = [1, 0, 0]; P.u = [0, 1, 0];
    P.st.kh29 = 2;

    // Place a live moving armored target 8.5km ahead (NO map waypoint pre-set!)
    const tgt = W.ground.find((g) => g.alive);
    tgt.pos = [200, terrainH(200, -8500), -8500];
    tgt.hp = 800; tgt.hpMax = 800;
    W.mapTarget = null;

    fireKh29(W);
    const fired = W.kh29s.length === 1;
    const m = W.kh29s[0];
    const hasAutoWp = Boolean(m && m.waypoint);

    // Advance flight inside lockRange (12km) -> PIP opens, W.kh29Guide activates, loalDir points down, snapEntity latches
    for (let i = 0; i < 40; i++) stepKh29Missile(W, m, 0.05);
    const hasGuide = W.kh29Guide === m;
    const loalDownY = m.loalDir ? m.loalDir[1] : 0;
    const snappedToTgt = m.snapEntity === tgt;

    // Lock seeker onto snapped target
    lockKh29(W);
    const locked = m.locked;
    const lockedEntity = m.targetEntity === tgt;

    // Move target slightly while missile homes in, verify hit
    for (let i = 0; i < 600 && m.alive; i++) {
      tgt.pos[0] += 8 * 0.05;
      tgt.pos[1] = terrainH(tgt.pos[0], tgt.pos[2]);
      stepKh29Missile(W, m, 0.05);
    }
    return {
      su34HasKh29: su34Preset0.kh29,
      fired, hasAutoWp, hasGuide,
      loalDownY, snappedToTgt, locked, lockedEntity,
      targetDamagedOrDead: !tgt.alive || tgt.hp < 800,
    };
  `);

  assert.equal(res.su34HasKh29, 2, 'Su-34 Preset 0 must carry 2x Kh-29TE');
  assert.equal(res.fired, true, 'Su-34 must launch Kh-29TE without requiring a pre-placed map pin');
  assert.equal(res.hasAutoWp, true, 'Kh-29TE must auto-assign waypoint if mapTarget is absent');
  assert.equal(res.hasGuide, true, 'Kh-29TE must register as W.kh29Guide for EO-LOAL guidance');
  assert.ok(res.loalDownY < -0.05, `Kh-29TE LOAL seeker baseline must look down toward ground target (y=${res.loalDownY})`);
  assert.equal(res.snappedToTgt, true, 'Kh-29TE EO seeker must snap onto live target within 650m');
  assert.equal(res.locked, true, 'lockKh29 must lock seeker');
  assert.equal(res.lockedEntity, true, 'Locked Kh-29TE must track live targetEntity');
  assert.equal(res.targetDamagedOrDead, true, 'Kh-29TE must hit the moving target');
});

test('Gameplay: Difficulty IADS/Salvo Pacer scaling and per-wingman ALL/1..4 control with joined squadron inheritance', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    // 1) Difficulty curve monotonicity: EASY < NORMAL < HARD < ACE
    const dEasy = DIFFICULTIES.easy;
    const dNorm = DIFFICULTIES.normal;
    const dHard = DIFFICULTIES.hard;
    const dAce = DIFFICULTIES.ace;

    // 2) Salvo Pacer cap check on Easy (maxInFlightMsl = 2)
    setDifficulty('easy');
    const W = newWorld({ air: true, aircraft: 'f16', loadout: 0, mission: 1 });
    W.t = 10;
    W.lastEnemyMslT = 0;
    const e1 = W.escorts[0];
    const can1 = canSquadFireMissile(W, e1, W.player, false);
    W.missiles.push(
      { alive: true, lost: false, side: 1, tgt: W.player },
      { alive: true, lost: false, side: 1, tgt: W.player },
    );
    const canAtCap = canSquadFireMissile(W, e1, W.player, false);
    W.missiles = [];
    W.lastEnemyMslT = 9.0; // only 1.0s ago < easy squadShotGap (3.4s)
    const canDuringGap = canSquadFireMissile(W, e1, W.player, false);

    // 3) Per-wingman selection (ALL -> 1 -> 2 -> ... -> ALL) + joined squadron follows ALL
    const Wm = newWorld({ air: true, aircraft: 'f16', loadout: 0, mission: 1 });
    // Ensure 2 core wingmen + 1 joined squadron wingman
    Wm.wingmen = [
      { id: 1, idx: 0, code: 'WING 1', alive: true, gs: null, rtbState: null, st: { aim120: 4, aim9: 2 }, hp: 100, hpMax: 100, pos: [0, 3000, 0], vel: [0, 0, -250], f: [0, 0, -1], rad: { state: 'NONE', t: 0, lost: 0 } },
      { id: 2, idx: 1, code: 'WING 2', alive: true, gs: null, rtbState: null, st: { aim120: 4, aim9: 2 }, hp: 100, hpMax: 100, pos: [50, 3000, 0], vel: [0, 0, -250], f: [0, 0, -1], rad: { state: 'NONE', t: 0, lost: 0 } },
      { id: 3, idx: 2, code: 'JOKER 1', squadLabel: 'JOKER 1', alive: true, gs: null, rtbState: null, st: { aim120: 4, aim9: 2 }, hp: 100, hpMax: 100, pos: [100, 3000, 0], vel: [0, 0, -250], f: [0, 0, -1], rad: { state: 'NONE', t: 0, lost: 0 } },
    ];
    Wm.wingSel = 0;
    Wm.order = 'ENGAGE';

    // Cycle selector: 0 -> 1 -> 2 -> 0 (skips joined squadron!)
    const cycleSeq = [Wm.wingSel];
    cycleWingmanSelect(Wm); cycleSeq.push(Wm.wingSel);
    cycleWingmanSelect(Wm); cycleSeq.push(Wm.wingSel);
    cycleWingmanSelect(Wm); cycleSeq.push(Wm.wingSel);

    // Select Wingman #1 and issue HOLD (4): ONLY Wing 1 becomes HOLD, Wing 2 and JOKER 1 stay ENGAGE
    cycleWingmanSelect(Wm); // sel = 1
    wingCommand(Wm, 4);     // HOLD
    const afterIndHold = Wm.wingmen.map((w) => getWingmanOrder(Wm, w));

    // Select Wingman #2 and issue RTB (5): ONLY Wing 2 enters manual RTB
    cycleWingmanSelect(Wm); // sel = 2
    wingCommand(Wm, 5);     // RTB
    const w2Rtb = Wm.wingmen[1].rtbState;
    const w1Rtb = Wm.wingmen[0].rtbState;
    const jokerRtb = Wm.wingmen[2].rtbState;

    // Back to ALL (0) and issue COVER (1): ALL wingmen including JOKER 1 switch to COVER and W2 cancels manual RTB
    cycleWingmanSelect(Wm); // sel = 0
    wingCommand(Wm, 1);     // COVER
    const afterAllCover = Wm.wingmen.map((w) => getWingmanOrder(Wm, w));
    const w2RtbAfterAll = Wm.wingmen[1].rtbState;

    return {
      samLockMonotonic: dEasy.samLockMul > dNorm.samLockMul && dNorm.samLockMul > dHard.samLockMul && dHard.samLockMul > dAce.samLockMul,
      maxMslMonotonic: dEasy.maxInFlightMsl <= dNorm.maxInFlightMsl && dNorm.maxInFlightMsl <= dHard.maxInFlightMsl && dHard.maxInFlightMsl <= dAce.maxInFlightMsl,
      can1, canAtCap, canDuringGap,
      cycleSeq, afterIndHold, w2Rtb, w1Rtb, jokerRtb, afterAllCover, w2RtbAfterAll,
    };
  `);

  assert.equal(res.samLockMonotonic, true, 'SAM lock time multiplier must scale strictly from Easy to Ace');
  assert.equal(res.maxMslMonotonic, true, 'Max simultaneous enemy missiles must scale monotonically from Easy to Ace');
  assert.equal(res.can1, true, 'Squadron should be able to fire when below cap and outside shot gap');
  assert.equal(res.canAtCap, false, 'Salvo pacer must block firing at maxInFlightMsl cap');
  assert.equal(res.canDuringGap, false, 'Salvo pacer must block firing inside squadShotGap');
  assert.deepEqual(res.cycleSeq, [0, 1, 2, 0], 'Selector must cycle ALL -> 1 -> 2 -> ALL skipping joined squadrons');
  assert.deepEqual(res.afterIndHold, ['HOLD', 'ENGAGE', 'ENGAGE'], 'Individual command must affect ONLY the selected core wingman');
  assert.equal(res.w2Rtb, 'RTB', 'Individual RTB command must send selected wingman to RTB');
  assert.equal(res.w1Rtb, null, 'Unselected wingman must not be affected by individual RTB');
  assert.equal(res.jokerRtb, null, 'Joined reinforcement squadron must not be affected by individual RTB');
  assert.deepEqual(res.afterAllCover, ['COVER', 'COVER', 'COVER'], 'Global ALL command must sync all core wingmen and joined squadrons');
  assert.equal(res.w2RtbAfterAll, null, 'Global non-RTB command must cancel manual RTB');
});

test('Bombers: faction-authentic cluster munitions (CBU-87/105, RBK-500/PBK-500U Drel) loadouts, glide range, and airburst submunitions', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    // 1) CCRP eligibility covers bombers, modern strike fighters (F-15E/EX/K, J-16), and SVP-24 Su-25SM3
    const eligible = ['b1b', 'tu22', 'su24', 'su34'].map((k) => isCcrpBomberAc(k));
    const nonEligible = ['f16', 'f4e', 'f18', 'a10', 'f22', 'su57', 'ac130'].map((k) => isCcrpBomberAc(k));

    // 2) Verify faction cluster presets & custom pylon options
    const b1bHasCbu87 = B1B_LOADOUTS_STD.some((l) => l.bomb === 'cbu87' && l.bombs >= 20);
    const b1bHasCbu105 = B1B_LOADOUTS_STD.some((l) => l.bomb === 'cbu105' && l.bombs >= 12);
    const tu22HasRbk = TU22_LOADOUT.some((l) => l.bomb === 'rbk500' && l.bombs >= 12);
    const tu22HasPbk = TU22_LOADOUT.some((l) => l.bomb === 'pbk500u' && l.bombs >= 6);
    const su24HasRbk = AIRCRAFT.su24.loadouts.some((l) => l.bomb === 'rbk500' && l.bombs >= 4);
    const su24HasPbk = AIRCRAFT.su24.loadouts.some((l) => l.bomb === 'pbk500u' && l.bombs >= 4);
    const su34HasRbk = SU34_LOADOUT.some((l) => l.bomb === 'rbk500' && l.bombs >= 4);
    const su34HasPbk = SU34_LOADOUT.some((l) => l.bomb === 'pbk500u' && l.bombs >= 4);

    // 3) PBK-500U Drel glide range must noticeably exceed unguided RBK-500 from same high-altitude release
    const rbkImp = bombImpact('rbk500', [0, 4000, 0], [0, 0, -240], 1 / 30, 90);
    const pbkImp = bombImpact('pbk500u', [0, 4000, 0], [0, 0, -240], 1 / 30, 90);
    const rbkDist = Math.abs(rbkImp.pos[2]);
    const pbkDist = Math.abs(pbkImp.pos[2]);

    // 4) RBK-500 airbursts at ~200m AGL deploying 34 submunitions
    const W1 = newWorld({ air: true, aircraft: 'tu22', loadout: 0, mission: 3 });
    const P1 = W1.player;
    P1.bombType = 'rbk500'; P1.st.bomb = 4; P1.wsel = 5;
    P1.pos = [0, 900, 0]; P1.vel = [0, 0, -220]; P1.f = [0, 0, -1]; P1.r = [1, 0, 0]; P1.u = [0, 1, 0];
    dropBomb(W1);
    let rbkMaxSub = 0;
    for (let i = 0; i < 400; i++) {
      for (const b of W1.bombs) if (b.alive) stepBomb(W1, b, 0.05);
      const subCount = W1.bombs.filter((b) => b.isSub).length;
      if (subCount > rbkMaxSub) rbkMaxSub = subCount;
    }

    // 5) PBK-500U Drel airbursts at ~240m AGL deploying 15 smart SPBE-K submunitions that seek & destroy a tank
    const W2 = newWorld({ air: true, aircraft: 'su34', loadout: 0, mission: 3 });
    const P2 = W2.player;
    P2.bombType = 'pbk500u'; P2.st.bomb = 4; P2.wsel = 5;
    P2.pos = [0, 1400, 0]; P2.vel = [0, 0, -220]; P2.f = [0, 0, -1]; P2.r = [1, 0, 0]; P2.u = [0, 1, 0];
    const pred = bombImpact('pbk500u', bombReleaseState(P2).pos, bombReleaseState(P2).vel, 1 / 30, 90);
    const tank = W2.ground.find((g) => g.alive);
    tank.kind = 'tank'; tank.hp = 520; tank.hpMax = 520;
    tank.pos = [pred.pos[0], terrainH(pred.pos[0], pred.pos[2]), pred.pos[2]];
    dropBomb(W2, { overrideTarget: tank.pos.slice() });
    let pbkMaxSub = 0;
    for (let i = 0; i < 600; i++) {
      for (const b of W2.bombs) if (b.alive) stepBomb(W2, b, 0.05);
      const subCount = W2.bombs.filter((b) => b.isSub && b.smartSub).length;
      if (subCount > pbkMaxSub) pbkMaxSub = subCount;
    }

    return {
      eligible, nonEligible,
      b1bHasCbu87, b1bHasCbu105, tu22HasRbk, tu22HasPbk, su24HasRbk, su24HasPbk, su34HasRbk, su34HasPbk,
      rbkDist, pbkDist, rbkMaxSub, pbkMaxSub,
      tankDestroyed: !tank.alive || tank.hp < 520,
    };
  `);

  assert.deepEqual(res.eligible, [true, true, true, true], 'B-1B, Tu-22M3, Su-24M, Su-34 must be CCRP bombers');
  assert.deepEqual(res.nonEligible, [false, false, false, false, false, false, false], 'Non-CCRP fighters/A-10/gunship must not enable CCRP');
  assert.equal(res.b1bHasCbu87 && res.b1bHasCbu105, true, 'B-1B must include CBU-87 and CBU-105 loadouts');
  assert.equal(res.tu22HasRbk && res.tu22HasPbk, true, 'Tu-22M3 must include RBK-500 and PBK-500U loadouts');
  assert.equal(res.su24HasRbk && res.su24HasPbk, true, 'Su-24M must include RBK-500 and PBK-500U loadouts');
  assert.equal(res.su34HasRbk && res.su34HasPbk, true, 'Su-34 must include RBK-500 and PBK-500U loadouts');
  assert.ok(res.pbkDist > res.rbkDist * 1.15, `PBK-500U glide range (${res.pbkDist.toFixed(0)}m) must exceed RBK-500 (${res.rbkDist.toFixed(0)}m)`);
  assert.equal(res.rbkMaxSub, 34, 'RBK-500 must deploy 34 PTAB-1M submunitions');
  assert.equal(res.pbkMaxSub, 15, 'PBK-500U Drel must deploy 15 smart SPBE-K submunitions');
  assert.equal(res.tankDestroyed, true, 'PBK-500U smart submunitions must damage/destroy armored target');
});

test('Bombers: tactical-map CCRP auto-release straddles target before/after, honors guided offsets, blocks off-azimuth, and auto-safes', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    // Helper to fly a straight level CCRP run with stepCcrpAutoRelease
    function runCcrpPass(acKey, bombType, qty, spacing, lateralOffsetM) {
      const W = newWorld({ air: true, aircraft: acKey, loadout: 0, mission: 3 });
      const P = W.player;
      P.bombType = bombType;
      P.st.bomb = 12;
      P.wsel = 5;
      P.onGround = false;
      P.pos = [lateralOffsetM, 2500, 0];
      P.vel = [0, 0, -240];
      P.f = [0, 0, -1]; P.r = [1, 0, 0]; P.u = [0, 1, 0];
      const tgtZ = -9000;
      P.kh29Pt = [0, terrainH(0, tgtZ), tgtZ];
      P.ccrp.qty = qty;
      P.ccrp.spacing = spacing;
      toggleCcrpArm(W);
      const armedAtStart = P.ccrp.armed;

      const dt = 0.05;
      for (let i = 0; i < 650; i++) {
        P.pos[2] += P.vel[2] * dt;
        stepCcrpAutoRelease(W, P, dt);
      }
      const dropped = W.bombs.slice();
      const predImpactsZ = dropped.map((b) => {
        const imp = bombImpact(b.type, b.pos.slice(), b.vel.slice(), 1 / 30, 90);
        return imp ? imp.pos[2] : null;
      });
      const guidedTargetZs = dropped.map((b) => (b.target ? b.target[2] : null));
      return {
        armedAtStart,
        armedAfter: P.ccrp.armed,
        droppedCount: dropped.length,
        tgtZ,
        predImpactsZ,
        guidedTargetZs,
      };
    }

    // Case 1: Single bomb direct hit on B-1B (CBU-87)
    const single = runCcrpPass('b1b', 'cbu87', 1, 120, 0);

    // Case 2: 4-bomb straddle (120m spacing -> offsets +180, +60, -60, -180 around target) on Su-34 (PBK-500U guided)
    const straddle = runCcrpPass('su34', 'pbk500u', 4, 120, 0);

    // Case 3: Off-azimuth flight (800m lateral offset) MUST NOT release bombs!
    const offAxis = runCcrpPass('tu22', 'rbk500', 4, 120, 800);

    return { single, straddle, offAxis };
  `);

  // Case 1 assertions: single direct hit + auto-safe
  assert.equal(res.single.armedAtStart, true, 'CCRP should arm when target is designated');
  assert.equal(res.single.droppedCount, 1, 'CCRP qty=1 should drop exactly 1 bomb');
  assert.equal(res.single.armedAfter, false, 'CCRP must auto-safe after completing salvo');
  assert.ok(Math.abs(res.single.predImpactsZ[0] - res.single.tgtZ) < 55,
    `Single CCRP drop should land near target center (err=${Math.abs(res.single.predImpactsZ[0] - res.single.tgtZ).toFixed(1)}m)`);

  // Case 2 assertions: 4-bomb straddle before & after target + distinct guided targets + auto-safe
  assert.equal(res.straddle.droppedCount, 4, 'CCRP qty=4 should drop all 4 bombs');
  assert.equal(res.straddle.armedAfter, false, 'CCRP must auto-safe after 4-bomb salvo');
  const relImpacts = res.straddle.predImpactsZ.map((z: number) => z - res.straddle.tgtZ);
  // Flight is toward -Z, so >0 is BEFORE target and <0 is AFTER target
  assert.ok(relImpacts[0] > 80 && relImpacts[3] < -80,
    `4-bomb straddle must bracket before and after target (rel Zs: ${relImpacts.map((v: number) => v.toFixed(0)).join(', ')})`);
  const relGuided = res.straddle.guidedTargetZs.map((z: number) => Math.round(z - res.straddle.tgtZ));
  assert.deepEqual(relGuided, [180, 60, -60, -180],
    'Guided PBK-500U/CBU-105 CCRP drops must receive symmetric straddle offset coordinates');

  // Case 3 assertions: off-azimuth safety gate
  assert.equal(res.offAxis.droppedCount, 0, 'Off-azimuth bomber (800m lateral error) must NOT auto-drop bombs');
});

test('Cutscenes: SP3 Xanxus 4-cut intro and SP6 ZERO 4-cut intro run all beats and skip atomically', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    // --- 1) SP3 (Mission 9): Xanxus 4-cut intro full playback ---
    const W3 = newWorld({ air: true, aircraft: 'f15ex', loadout: 0, mission: 9 });
    const sp3Init = {
      mode: W3.cutscene && W3.cutscene.mode,
      skippable: !!(W3.cutscene && W3.cutscene.skippable),
      phase: W3.phase,
    };
    let sp3DustPeak = 0, sp3Cut3RailBeams = 0, sp3Cut4Actors = 0, sp3FiredBoth = false;
    for (let i = 0; i < 320 && W3.cutscene; i++) {
      stepCutscene(W3, 0.05);
      if (W3.cutscene) {
        if (W3.cutscene.dustPlumes.length > sp3DustPeak) sp3DustPeak = W3.cutscene.dustPlumes.length;
        if (W3.cutscene.firedRg1 && W3.cutscene.firedRg2) sp3FiredBoth = true;
        const rb = W3.fx.filter((f) => f.type === 'railBeam').length;
        if (rb > sp3Cut3RailBeams) sp3Cut3RailBeams = rb;
        if (W3.cutscene.t >= 11.0 && W3.cutscene.actors.length > sp3Cut4Actors) sp3Cut4Actors = W3.cutscene.actors.length;
      }
    }
    const sp3RgReset = W3.xanxus.parts.filter((p) => p.wpnKind === 'railgun').every((p) => p.rgState === 'IDLE');

    // SP3 mid-cutscene skip test
    const W3s = newWorld({ air: true, aircraft: 'f15ex', loadout: 0, mission: 9 });
    for (let i = 0; i < 60; i++) stepCutscene(W3s, 0.05);
    const sp3SkipOk = skipActiveCutscene(W3s);

    // --- 2) SP6 (Mission 13): Ace Combat Zero 4-cut intro full playback ---
    const W6 = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 13 });
    const sp6Init = {
      mode: W6.cutscene && W6.cutscene.mode,
      skippable: !!(W6.cutscene && W6.cutscene.skippable),
      snowCount: W6.cutscene && W6.cutscene.snowflakes ? W6.cutscene.snowflakes.length : 0,
    };
    let sp6Cut1Pair = false, sp6PjHit = false, sp6Cut2Tls = false, sp6V2Rise = false, sp6MorganReveal = false, sp6JoustPair = false;
    for (let i = 0; i < 360 && W6.cutscene; i++) {
      stepCutscene(W6, 0.05);
      const cs = W6.cutscene;
      if (!cs) break;
      if (cs.t < 4.4 && cs.actors.length === 2) sp6Cut1Pair = true;
      if (cs.t >= 4.4 && cs.t < 8.0) {
        if (cs.pjHit) sp6PjHit = true;
        if (cs.tlsBeam && cs.tlsBeam.intense) sp6Cut2Tls = true;
      }
      if (cs.t >= 8.0 && cs.t < 12.2) {
        if (cs.v2Launched && cs.v2Pos[1] > 1200) sp6V2Rise = true;
        if (cs.ac && cs.ac.ace === 'adfx02') sp6MorganReveal = true;
      }
      if (cs.t >= 12.2 && cs.actors.length === 2 && cs.actors.some((a) => a.modelKey === 'adfx02')) {
        sp6JoustPair = true;
      }
    }
    const sp6BossCountFull = W6.escorts.filter((e) => e.isAdfx02).length;

    // SP6 mid-cutscene skip test (must spawn boss exactly once and stay pure 1v1)
    const W6s = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 13 });
    for (let i = 0; i < 50; i++) stepCutscene(W6s, 0.05);
    const sp6SkipOk = skipActiveCutscene(W6s);
    const sp6BossCountSkip = W6s.escorts.filter((e) => e.isAdfx02).length;

    return {
      sp3Init,
      sp3DustPeak,
      sp3FiredBoth,
      sp3Cut3RailBeams,
      sp3Cut4Actors,
      sp3EndPhase: W3.phase,
      sp3EndCutscene: W3.cutscene,
      sp3RgReset,
      sp3SkipOk,
      sp3SkipPhase: W3s.phase,
      sp3SkipCutscene: W3s.cutscene,
      sp6Init,
      sp6Cut1Pair,
      sp6PjHit,
      sp6Cut2Tls,
      sp6V2Rise,
      sp6MorganReveal,
      sp6JoustPair,
      sp6EndPhase: W6.phase,
      sp6EndCutscene: W6.cutscene,
      sp6BossCountFull,
      sp6WingmenFull: W6.wingmen.length,
      sp6SkipOk,
      sp6SkipPhase: W6s.phase,
      sp6SkipCutscene: W6s.cutscene,
      sp6BossCountSkip,
      pjSpeakerOk: Boolean(SPEAKER_STYLE["가름 2 'PJ'"]),
    };
  `);

  assert.equal(res.sp3Init.mode, 'xanxus_intro', 'SP3 must launch xanxus_intro cutscene on start');
  assert.equal(res.sp3Init.skippable, true, 'SP3 intro cutscene must be skippable');
  assert.ok(res.sp3DustPeak > 0, 'SP3 Cut 1-3 must generate desert dust plumes');
  assert.equal(res.sp3FiredBoth, true, 'SP3 Cut 3 must fire both forward and aft triple railgun turrets');
  assert.ok(res.sp3Cut3RailBeams >= 2, 'SP3 Cut 3 must emit 2 volumetric railgun beams');
  assert.equal(res.sp3Cut4Actors, 4, 'SP3 Cut 4 must render 4-ship Anti-Rain Squadron formation');
  assert.equal(res.sp3EndPhase, 'XANXUS_BLOCKADE', 'SP3 must transition to XANXUS_BLOCKADE after intro');
  assert.equal(res.sp3EndCutscene, null);
  assert.equal(res.sp3RgReset, true, 'Xanxus railguns must reset to IDLE after intro');
  assert.equal(res.sp3SkipOk, true);
  assert.equal(res.sp3SkipPhase, 'XANXUS_BLOCKADE');
  assert.equal(res.sp3SkipCutscene, null);

  assert.equal(res.sp6Init.mode, 'adfx02_intro', 'SP6 must launch adfx02_intro cutscene on start');
  assert.equal(res.sp6Init.skippable, true, 'SP6 ZERO intro cutscene must be skippable');
  assert.ok(res.sp6Init.snowCount >= 100, 'SP6 ZERO intro must seed snowfall particles');
  assert.equal(res.pjSpeakerOk, true, 'Galm 2 PJ speaker style must be registered');
  assert.equal(res.sp6Cut1Pair, true, 'SP6 Cut 1 must show Cipher + PJ wingman pair');
  assert.equal(res.sp6PjHit, true, 'SP6 Cut 2 must shoot down PJ');
  assert.equal(res.sp6Cut2Tls, true, 'SP6 Cut 2 must fire intense crimson TLS ambush beam');
  assert.equal(res.sp6V2Rise, true, 'SP6 Cut 3 must launch V2 ICBM from Avalon Dam');
  assert.equal(res.sp6MorganReveal, true, 'SP6 Cut 3 must reveal ADFX-02 Morgan');
  assert.equal(res.sp6JoustPair, true, 'SP6 Cut 4 must stage head-on jousting pair with ADFX-02');
  assert.equal(res.sp6EndPhase, 'ADFX_DUEL');
  assert.equal(res.sp6EndCutscene, null);
  assert.equal(res.sp6BossCountFull, 1, 'SP6 must spawn exactly 1 ADFX-02 boss after cutscene');
  assert.equal(res.sp6WingmenFull, 0, 'SP6 must remain pure 1v1 duel after PJ is shot down');
  assert.equal(res.sp6SkipOk, true);
  assert.equal(res.sp6SkipPhase, 'ADFX_DUEL');
  assert.equal(res.sp6SkipCutscene, null);
  assert.equal(res.sp6BossCountSkip, 1, 'Skipping SP6 cutscene must spawn exactly 1 ADFX-02 boss');
});

test('Cutscenes: SP1 Justice, SP2 Alicorn (Surface + Cannon), SP4 Chandelier, and SP5 Stonehenge 4-cut intros & atomic skips', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    // --- 1) SP1 (Mission 7): Arsenal Bird Justice 4-cut intro ---
    const W1 = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 7 });
    const sp1Init = { mode: W1.cutscene && W1.cutscene.mode, skippable: !!(W1.cutscene && W1.cutscene.skippable) };
    let sp1ApsPeak = 0, sp1TlsFired = false, sp1DronesPeak = 0, sp1Cut4Actors = 0;
    for (let i = 0; i < 320 && W1.cutscene; i++) {
      stepCutscene(W1, 0.05);
      const cs = W1.cutscene;
      if (!cs) break;
      if (cs.apsAlpha > sp1ApsPeak) sp1ApsPeak = cs.apsAlpha;
      if (cs.tlsFired) sp1TlsFired = true;
      if (cs.t >= 7.6 && cs.t < 11.2 && cs.actors.length > sp1DronesPeak) sp1DronesPeak = cs.actors.length;
      if (cs.t >= 11.2 && cs.actors.length > sp1Cut4Actors) sp1Cut4Actors = cs.actors.length;
    }
    const W1s = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 7 });
    for (let i = 0; i < 40; i++) stepCutscene(W1s, 0.05);
    const sp1SkipOk = skipActiveCutscene(W1s);

    // --- 2) SP2 (Mission 8): Alicorn Phase 1->2 Forced Surfacing + Phase 3 Rail Cannon ---
    const W2 = newWorld({ air: true, aircraft: 'f18', loadout: 0, mission: 8 });
    const sp2HasStartCutscene = Boolean(W2.cutscene);
    triggerSubForcedSurface(W2);
    const sp2SurfInit = { mode: W2.cutscene && W2.cutscene.mode, skippable: !!(W2.cutscene && W2.cutscene.skippable) };
    let sp2WaterPeak = 0, sp2Breached = false, sp2RafalePeak = 0, sp2WhaleActors = 0;
    for (let i = 0; i < 320 && W2.cutscene; i++) {
      stepCutscene(W2, 0.05);
      const cs = W2.cutscene;
      if (!cs) break;
      if (cs.waterPlumes && cs.waterPlumes.length > sp2WaterPeak) sp2WaterPeak = cs.waterPlumes.length;
      if (cs.breachBoomed) sp2Breached = true;
      if (cs.t >= 7.8 && cs.t < 11.2 && cs.actors.length > sp2RafalePeak) sp2RafalePeak = cs.actors.length;
      if (cs.t >= 11.2 && cs.actors.length > sp2WhaleActors) sp2WhaleActors = cs.actors.length;
    }
    const sp2SurfEnd = {
      cutscene: W2.cutscene,
      phase: W2.phase,
      subPhase: W2.sub.phase,
      submerged: W2.sub.submerged,
      subY: W2.sub.pos[1],
    };

    // SP2 Phase 2 skip test
    const W2s = newWorld({ air: true, aircraft: 'f18', loadout: 0, mission: 8 });
    triggerSubForcedSurface(W2s);
    for (let i = 0; i < 35; i++) stepCutscene(W2s, 0.05);
    const sp2SurfSkipOk = skipActiveCutscene(W2s);

    // SP2 Phase 3 rail cannon cutscene playback + skip
    startSubCannonCutscene(W2);
    const sp2CanInit = { mode: W2.cutscene && W2.cutscene.mode, skippable: !!(W2.cutscene && W2.cutscene.skippable) };
    let sp2CanTestShot = false, sp2CanWaterPeak = 0;
    for (let i = 0; i < 240 && W2.cutscene; i++) {
      stepCutscene(W2, 0.05);
      const cs = W2.cutscene;
      if (!cs) break;
      if (cs.testShotFired) sp2CanTestShot = true;
      if (cs.waterPlumes && cs.waterPlumes.length > sp2CanWaterPeak) sp2CanWaterPeak = cs.waterPlumes.length;
    }
    const sp2CanEnd = { cutscene: W2.cutscene, phase: W2.phase, subPhase: W2.sub.phase, cannonPitch: W2.sub.cannonPitch, subY: W2.sub.pos[1] };

    startSubCannonCutscene(W2s);
    for (let i = 0; i < 30; i++) stepCutscene(W2s, 0.05);
    const sp2CanSkipOk = skipActiveCutscene(W2s);
    const sp2CanSkipEnd = { cutscene: W2s.cutscene, phase: W2s.phase, subPhase: W2s.sub.phase, cannonPitch: W2s.sub.cannonPitch, subY: W2s.sub.pos[1] };

    // --- 3) SP4 (Mission 10): Chandelier Mission-Start 4-cut Intro ---
    const W4 = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 10 });
    const sp4Init = {
      mode: W4.cutscene && W4.cutscene.mode,
      skippable: !!(W4.cutscene && W4.cutscene.skippable),
      snowCount: W4.cutscene && W4.cutscene.snowflakes ? W4.cutscene.snowflakes.length : 0,
    };
    let sp4Fired = false, sp4StaurosActive = false, sp4Cut4Actors = 0;
    for (let i = 0; i < 320 && W4.cutscene; i++) {
      stepCutscene(W4, 0.05);
      const cs = W4.cutscene;
      if (!cs) break;
      if (cs.fired) sp4Fired = true;
      if (cs.stauros) sp4StaurosActive = true;
      if (cs.t >= 11.2 && cs.actors.length > sp4Cut4Actors) sp4Cut4Actors = cs.actors.length;
    }
    const W4s = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 10 });
    for (let i = 0; i < 40; i++) stepCutscene(W4s, 0.05);
    const sp4SkipOk = skipActiveCutscene(W4s);

    // --- 4) SP5 (Mission 12): Stonehenge 4-cut Intro & Skip ---
    const W5 = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 12 });
    const sp5Init = { mode: W5.cutscene && W5.cutscene.mode, skippable: !!(W5.cutscene && W5.cutscene.skippable) };
    let sp5Fired = false, sp5ShockPeak = 0, sp5Cut4Actors = 0, sp5DustPeak = 0;
    for (let i = 0; i < 320 && W5.cutscene; i++) {
      stepCutscene(W5, 0.05);
      const cs = W5.cutscene;
      if (!cs) break;
      if (cs.fired) sp5Fired = true;
      if (W5.shShockwaves && W5.shShockwaves.length > sp5ShockPeak) sp5ShockPeak = W5.shShockwaves.length;
      if (cs.dustPlumes && cs.dustPlumes.length > sp5DustPeak) sp5DustPeak = cs.dustPlumes.length;
      if (cs.t >= 11.2 && cs.actors.length > sp5Cut4Actors) sp5Cut4Actors = cs.actors.length;
    }
    const W5s = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 12 });
    for (let i = 0; i < 40; i++) stepCutscene(W5s, 0.05);
    const sp5SkipOk = skipActiveCutscene(W5s);
    const sp5TurretsAligned = W5s.stonehenge.turrets
      .filter((tr) => tr.operational)
      .every((tr) => tr.yaw === 0 && Math.abs(tr.pitch - 34 * D2R) < 1e-6);

    return {
      sp1Init, sp1ApsPeak, sp1TlsFired, sp1DronesPeak, sp1Cut4Actors,
      sp1EndCutscene: W1.cutscene, sp1SkipOk, sp1SkipCutscene: W1s.cutscene,
      sp2HasStartCutscene, sp2SurfInit, sp2WaterPeak, sp2Breached, sp2RafalePeak, sp2WhaleActors, sp2SurfEnd,
      sp2SurfSkipOk, sp2SurfSkipPhase: W2s.phase, sp2SurfSkipY: W2s.sub.pos[1],
      sp2CanInit, sp2CanTestShot, sp2CanWaterPeak, sp2CanEnd, sp2CanSkipOk, sp2CanSkipEnd,
      sp4Init, sp4Fired, sp4StaurosActive, sp4Cut4Actors, sp4EndPhase: W4.phase, sp4EndCutscene: W4.cutscene,
      sp4SkipOk, sp4SkipPhase: W4s.phase, sp4SkipCutscene: W4s.cutscene,
      sp5Init, sp5Fired, sp5ShockPeak, sp5DustPeak, sp5Cut4Actors, sp5EndPhase: W5.phase, sp5EndCutscene: W5.cutscene,
      sp5SkipOk, sp5SkipPhase: W5s.phase, sp5SkipCutscene: W5s.cutscene, sp5TurretsAligned,
    };
  `);

  // SP1 Justice assertions
  assert.equal(res.sp1Init.mode, 'aas_intro', 'SP1 must auto-start aas_intro cutscene');
  assert.equal(res.sp1Init.skippable, true);
  assert.ok(res.sp1ApsPeak > 0.8, 'SP1 Cut 2 must activate APS microwave shield dome');
  assert.equal(res.sp1TlsFired, true, 'SP1 Cut 2 must fire forward TLS warning beam');
  assert.ok(res.sp1DronesPeak >= 12, 'SP1 Cut 3 must drop MQ-101 UAV drone swarm');
  assert.equal(res.sp1Cut4Actors, 4, 'SP1 Cut 4 must show 4-ship Knight Squadron');
  assert.equal(res.sp1EndCutscene, null);
  assert.equal(res.sp1SkipOk, true);
  assert.equal(res.sp1SkipCutscene, null);

  // SP2 Alicorn Phase 2 + Phase 3 assertions
  assert.equal(res.sp2HasStartCutscene, false, 'SP2 must start in ASW hunt without opening cutscene');
  assert.equal(res.sp2SurfInit.mode, 'sub_surface_intro', 'SP2 forced surface must trigger sub_surface_intro');
  assert.equal(res.sp2SurfInit.skippable, true);
  assert.ok(res.sp2WaterPeak > 0, 'SP2 surface cutscene must emit 3D ocean water plumes');
  assert.equal(res.sp2Breached, true);
  assert.equal(res.sp2RafalePeak, 4, 'SP2 Cut 3 must catapult 4 Rafale-M fighters from flight deck');
  assert.equal(res.sp2WhaleActors, 4, 'SP2 Cut 4 must show 4-ship Whale Squadron');
  assert.equal(res.sp2SurfEnd.cutscene, null);
  assert.equal(res.sp2SurfEnd.phase, 'SUB_SURFACE');
  assert.equal(res.sp2SurfEnd.subPhase, 2);
  assert.equal(res.sp2SurfEnd.submerged, false);
  assert.equal(res.sp2SurfEnd.subY, 0);
  assert.equal(res.sp2SurfSkipOk, true);
  assert.equal(res.sp2SurfSkipY, 0);

  assert.equal(res.sp2CanInit.mode, 'sub_cannon_intro');
  assert.equal(res.sp2CanInit.skippable, true, 'SP2 Phase 3 rail cannon cutscene must be skippable');
  assert.equal(res.sp2CanTestShot, true, 'SP2 Phase 3 Cut 2 must fire warning rail cannon discharge');
  assert.ok(res.sp2CanWaterPeak > 0, 'SP2 Phase 3 must show aft ballast trim water plumes');
  assert.equal(res.sp2CanEnd.phase, 'SUB_CANNON');
  assert.equal(res.sp2CanEnd.cannonPitch, 38);
  assert.equal(res.sp2CanEnd.subY, 0);
  assert.equal(res.sp2CanSkipOk, true);
  assert.equal(res.sp2CanSkipEnd.phase, 'SUB_CANNON');
  assert.equal(res.sp2CanSkipEnd.cannonPitch, 38);
  assert.equal(res.sp2CanSkipEnd.subY, 0);

  // SP4 Chandelier assertions
  assert.equal(res.sp4Init.mode, 'm9_stauros_intro', 'SP4 must immediately start m9_stauros_intro at mission launch');
  assert.equal(res.sp4Init.skippable, true);
  assert.ok(res.sp4Init.snowCount >= 100, 'SP4 intro must render arctic snowfall');
  assert.equal(res.sp4Fired, true, 'SP4 Cut 3 must fire Stauros cruise missile');
  assert.equal(res.sp4StaurosActive, true);
  assert.ok(res.sp4Cut4Actors >= 4, 'SP4 Cut 4 must show 4-ship Bakery Squadron');
  assert.equal(res.sp4EndPhase, 'CHAND_COOLING');
  assert.equal(res.sp4EndCutscene, null);
  assert.equal(res.sp4SkipOk, true);
  assert.equal(res.sp4SkipPhase, 'CHAND_COOLING');
  assert.equal(res.sp4SkipCutscene, null);

  // SP5 Stonehenge assertions
  assert.equal(res.sp5Init.mode, 'stonehenge_intro', 'SP5 must auto-start stonehenge_intro');
  assert.equal(res.sp5Init.skippable, true, 'SP5 stonehenge_intro must be skippable');
  assert.equal(res.sp5Fired, true, 'SP5 Cut 3 must fire 7-gun 1200mm volley');
  assert.ok(res.sp5ShockPeak >= 10, 'SP5 Cut 3 must generate multi-turret shockwaves');
  assert.ok(res.sp5DustPeak > 0, 'SP5 Cut 2-3 must kick up desert dust plumes');
  assert.equal(res.sp5Cut4Actors, 4, 'SP5 Cut 4 must show 4-ship low-altitude strike flight');
  assert.equal(res.sp5EndPhase, 'SH_APPROACH');
  assert.equal(res.sp5EndCutscene, null);
  assert.equal(res.sp5SkipOk, true);
  assert.equal(res.sp5SkipPhase, 'SH_APPROACH');
  assert.equal(res.sp5SkipCutscene, null);
  assert.equal(res.sp5TurretsAligned, true, 'Skipping SP5 intro must align all 7 turrets cleanly to 34 deg');
});



