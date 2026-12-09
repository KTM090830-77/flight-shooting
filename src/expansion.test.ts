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

test('5 new realistic aircraft stats, loadouts across missions, encyclopedia entries, and M1/M2/M3/M4/M6 unlocks', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    const newKeys = ['mig29smt', 'su25sm3', 'ef2000', 'b1b', 'j20'];
    const initOrder = selAcOrder(1);
    const initPresent = newKeys.filter((k) => initOrder.includes(k));

    const steps = [
      ['m1', 'mig29smt'],
      ['m2', 'su25sm3'],
      ['m3', 'ef2000'],
      ['m4', 'b1b'],
      ['m6', 'j20'],
    ];
    const stepOk = [];
    for (const [mk, ak] of steps) {
      MISSION_CLEARS[mk] = true;
      stepOk.push(selAcOrder(1).includes(ak));
    }

    const acValid = newKeys.every((k) => {
      const a = AIRCRAFT[k];
      const f = AC_FLAVOR[k];
      if (!a || !f || !Array.isArray(f) || f.length < 3) return false;
      for (const m of [1, 2, 3, 4, 6]) {
        const los = loadoutsOf(a, m);
        if (!Array.isArray(los) || los.length < 1) return false;
      }
      const m8p1 = getMission7Loadouts(a, false);
      const m8p2 = getMission7Loadouts(a, true);
      if (!m8p1.length || !m8p2.length) return false;
      return true;
    });

    const wpnKeys = [
      'r77_1', 'iris_t', 'pl15', 'pl10',
      'UMPK-500', 'UMPK-1500', 'LS-6/250',
      'AGM-158B JASSM-ER', 'AGM-158C LRASM',
      '9K121 Vikhr-1', 'Hydra-70', 'S-8KOM',
      'GSh-30-2', 'BK-27 27mm', 'Vitebsk-25', 'AN/ALE-50', 'Ariel',
    ];
    const missingWpnFlavor = wpnKeys.filter((k) => !WPN_FLAVOR[k] || !WPN_FLAVOR[k].title || !WPN_FLAVOR[k].lines || !WPN_FLAVOR[k].lines.length);

    const b1bDropTank = canEquipDropTank(AIRCRAFT.b1b, 1);
    const j20Gun = AIRCRAFT.j20.gun;
    const su25Dircm360 = !!(AIRCRAFT.su25sm3.dircm && AIRCRAFT.su25sm3.dircm360 && AIRCRAFT.su25sm3.dircmSpec);

    return { initPresent, stepOk, acValid, missingWpnFlavor, b1bDropTank, j20Gun, su25Dircm360 };
  `);

  assert.deepEqual(res.initPresent, []);
  assert.deepEqual(res.stepOk, [true, true, true, true, true]);
  assert.equal(res.acValid, true);
  assert.deepEqual(res.missingWpnFlavor, []);
  assert.equal(res.b1bDropTank, false);
  assert.equal(res.j20Gun, 0);
  assert.equal(res.su25Dircm360, true);
});

test('unlockAllForDebugCheat unlocks all aircraft, masteries, and main/SP mission clears', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    unlockAllForDebugCheat();
    const order = selAcOrder(1);
    const allNew = ['mig29smt', 'su25sm3', 'ef2000', 'b1b', 'j20'].every((k) => order.includes(k));
    const allBaseCleared = isBaseCampaignAllCleared();
    const allMissionsCleared = ['m1','m2','m3','m4','m5','m55','m6','m65','m7','m8','m9','m10','m12','m13'].every((k) => MISSION_CLEARS[k] === true);
    const allUnlocksTrue = Object.values(UNLOCKS).every((v) => v === true);
    const allAcMastOn = Object.keys(AC_MASTERY).every((k) => acMasteryOn(k));
    const allWpnMastOn = aim120dUnlocked() && aim7pUnlocked() && micaEmNgUnlocked() && micaIrNgUnlocked();
    return { orderLen: order.length, allNew, allBaseCleared, allMissionsCleared, allUnlocksTrue, allAcMastOn, allWpnMastOn };
  `);

  assert.ok(res.orderLen >= 18, `expected >= 18 aircraft in roster, got ${res.orderLen}`);
  assert.equal(res.allNew, true);
  assert.equal(res.allBaseCleared, true);
  assert.equal(res.allMissionsCleared, true);
  assert.equal(res.allUnlocksTrue, true);
  assert.equal(res.allAcMastOn, true);
  assert.equal(res.allWpnMastOn, true);
});

test('TWS Multi-Target Salvo ripples ARH missiles to distinct tracked targets', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    const W = newWorld({ air: true, aircraft: 'j20', loadout: 0, mission: 1 });
    const P = W.player;
    P.wsel = 2; // PL-15 ARH
    const initialAmmo = P.st.aim120;
    W.escorts = [];
    for (let i = 0; i < 4; i++) {
      const id = 900 + i;
      const e = {
        id, kind: 'escort', code: '16', alive: true, hp: 100, hpMax: 100,
        pos: V.add(P.pos, V.add(V.mul(P.f, 22000 + i * 2500), V.mul(P.r, (i - 1.5) * 1800))),
        vel: V.mul(P.f, -220), f: V.mul(P.f, -1), r: P.r.slice(), u: P.u.slice(),
      };
      W.escorts.push(e);
      P.radar.tracks[id] = { e, pos: e.pos.slice(), vel: e.vel.slice(), age: 0.1, tws: true };
    }
    P.radar.mode = 'TWS';
    P.radar.tgt = 900;

    toggleTwsSalvo(W);
    const salvoOn = P.twsSalvo;
    const candidates = getTwsSalvoTargets(W, P).map((e) => e.id);

    fire(W);
    for (let step = 0; step < 60; step++) {
      stepStealthBay(W, P, 0.02);
      stepTwsSalvoQueue(W, P, 0.02);
    }
    const launched = W.missiles.filter((m) => m.owner === P);
    const uniqueTargets = new Set(launched.map((m) => m.orig && m.orig.id));
    return {
      salvoOn,
      candidates,
      launchedCount: launched.length,
      uniqueTargetCount: uniqueTargets.size,
      ammoSpent: initialAmmo - P.st.aim120,
    };
  `);

  assert.equal(res.salvoOn, true);
  assert.equal(res.candidates.length, 4);
  assert.equal(res.launchedCount, 4);
  assert.equal(res.uniqueTargetCount, 4);
  assert.equal(res.ammoSpent, 4);
});

test('Towed Radar Decoy diverts incoming radar missiles & Su-25SM3 Vitebsk-25 DIRCM jams all-aspect IR missiles', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    const W1 = newWorld({ air: true, aircraft: 'b1b', loadout: 0, mission: 4 });
    const P1 = W1.player;
    toggleTowedDecoy(W1);
    const deployed = P1.decoy.active;
    const readyAfterDeploy = P1.decoy.ready.filter((r) => W1.t >= r).length;
    const cableDist = V.dist(P1.pos, P1.decoy.pos);

    // Force deterministic diversion (interceptChance = 1) to verify mechanics without RNG flake
    P1.decoy.spec = Object.assign({}, P1.decoy.spec, { interceptChance: 1.0 });
    const m = {
      owner: { kind: 'escort', side: 1, alive: true },
      w: WPN.aim120,
      tgt: P1, orig: P1, alive: true, lost: false, t: 1.0,
      pos: V.madd(P1.decoy.pos, P1.f, -900),
      vel: V.mul(P1.f, 700),
      trail: [],
    };
    W1.missiles.push(m);
    stepTowedDecoy(W1, P1, 0.05);
    const diverted = m.divertedToDecoy === true && m.tgt === P1.decoy.ent;

    m.pos = P1.decoy.pos.slice();
    stepTowedDecoy(W1, P1, 0.05);
    const severed = !P1.decoy.active && !m.alive;

    // Su-25SM3 Vitebsk-25 360-degree DIRCM jams an incoming enemy IR missile even from rear aspect
    const W2 = newWorld({ air: true, aircraft: 'su25sm3', loadout: 0, mission: 2 });
    const P2 = W2.player;
    const irM = {
      owner: { kind: 'escort', side: 1, alive: true },
      type: 'aim9',
      w: WPN.aim9,
      tgt: P2, orig: P2, alive: true, lost: false, t: 0.5,
      pos: V.madd(P2.pos, P2.f, -1800),
      vel: V.mul(P2.f, 550),
      trail: [],
    };
    W2.missiles.push(irM);
    for (let i = 0; i < 30; i++) stepDircm(W2, P2, 0.05);
    const irJammed = irM.lost === true && irM.dircmT >= DIRCM_VITEBSK.maxT - 1e-6;

    return { deployed, readyAfterDeploy, cableDist, diverted, severed, irJammed };
  `);

  assert.equal(res.deployed, true);
  assert.equal(res.readyAfterDeploy, 3);
  assert.ok(res.cableDist > 100 && res.cableDist < 140, `expected ~120m tow cable, got ${res.cableDist}`);
  assert.equal(res.diverted, true);
  assert.equal(res.severed, true);
  assert.equal(res.irJammed, true);
});

test('UMPK/LS-6 glide specs, JASSM-ER/LRASM low-observable stealth specs, Rocket pods & Vikhr SOLT-25 gimbal guidance', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    // 1) Stealth cruise missiles (B-1B loadout 0 = JASSM-ER, loadout 1 = LRASM; F/A-18E M4 last loadout = LRASM)
    const Wb0 = newWorld({ air: true, aircraft: 'b1b', loadout: 0, mission: 2 });
    const jassmSp = kh69Spec(Wb0.player);
    const f18M4Los = loadoutsOf(AIRCRAFT.f18, 4);
    const lrasmIdx = f18M4Los.findIndex((l) => l.lrasm > 0);
    const Wf = newWorld({ air: true, aircraft: 'f18', loadout: lrasmIdx, mission: 4 });
    const lrasmSp = kh69Spec(Wf.player);

    // 2) UMPK-500 on Su-24M & LS-6/250 on J-20
    const su24M2Los = loadoutsOf(AIRCRAFT.su24, 2);
    const umpkIdx = su24M2Los.findIndex((l) => l.umpk500 > 0);
    const Wsu24 = newWorld({ air: true, aircraft: 'su24', loadout: umpkIdx, mission: 2 });
    const umpkSp = sdbSpec(Wsu24.player);
    const Wj20 = newWorld({ air: true, aircraft: 'j20', loadout: 0, mission: 2 });
    const ls6Sp = sdbSpec(Wj20.player);

    // 3) Su-25SM3 S-8KOM Rocket Pods + 9K121 Vikhr-1 SOLT-25 gimballed beam-riding
    const Wc = newWorld({ air: true, aircraft: 'su25sm3', loadout: 0, mission: 2 });
    const Pc = Wc.player;
    const rSp = rocketSpec(Pc);
    const startRockets = Pc.st.rocket;
    Pc.wsel = 5;
    if (Pc.slotSub) Pc.slotSub[5] = 'ROCKET';
    fire(Wc);
    for (let i = 0; i < 18; i++) stepPlayerGun(Wc, Pc, { gun: true }, 0.02);
    const rocketsFired = startRockets - Pc.st.rocket;

    // Vikhr SOLT-25 targeting ground target & slow air target (<= 260 m/s), plus gimbal breakoff after >1.2s
    const gTgt = { id: 701, kind: 'tank', alive: true, hp: 100, pos: V.madd(Pc.pos, Pc.f, 4500) };
    const fastAir = { id: 702, kind: 'escort', alive: true, hp: 100, pos: V.madd(Pc.pos, Pc.f, 4000), vel: V.mul(Pc.f, 340) };
    const slowAir = { id: 703, kind: 'escort', alive: true, hp: 100, pos: V.madd(Pc.pos, Pc.f, 4200), vel: V.mul(Pc.f, 180) };
    Wc.ground = [gTgt];
    Wc.escorts = [fastAir];
    Wc.bombers = [];
    const foundGnd = findVikhrTarget(Wc, Pc);

    Wc.ground = [];
    const foundFast = findVikhrTarget(Wc, Pc);
    Wc.escorts = [slowAir];
    const foundSlow = findVikhrTarget(Wc, Pc);

    // Fire Vikhr at slowAir, then move target outside ±45 deg SOLT-25 gimbal for >1.2s -> BALLISTIC
    Pc.wsel = 6;
    if (Pc.slotSub) Pc.slotSub[6] = 'VIKHR';
    Pc.vikhrTgt = foundSlow;
    fire(Wc);
    const v = Wc.vikhrs[0];
    const launchedGuided = !!(v && v.beamMode === 'LOCKED');
    slowAir.pos = V.madd(Pc.pos, Pc.f, -3500);
    for (let i = 0; i < 28; i++) stepVikhrs(Wc, 0.05);
    const brokeOffToBallistic = !!(v && v.beamMode === 'BALLISTIC');

    return {
      jassmName: jassmSp.name, jassmSamMul: jassmSp.samDetectMul,
      lrasmName: lrasmSp.name, lrasmSeaSkimAlt: lrasmSp.seaSkimAlt, lrasmCiwsMul: lrasmSp.ciwsInterceptMul,
      umpkName: umpkSp.name, ls6Name: ls6Sp.name,
      rocketName: rSp.name, rocketsFired,
      foundGndId: foundGnd && foundGnd.obj && foundGnd.obj.id,
      foundFastId: foundFast && foundFast.obj && foundFast.obj.id,
      foundSlowId: foundSlow && foundSlow.obj && foundSlow.obj.id,
      launchedGuided, brokeOffToBallistic,
    };
  `);

  assert.equal(res.jassmName, 'AGM-158B JASSM-ER');
  assert.ok(res.jassmSamMul <= 0.45);
  assert.equal(res.lrasmName, 'AGM-158C LRASM');
  assert.equal(res.lrasmSeaSkimAlt, 18);
  assert.ok(res.lrasmCiwsMul <= 0.40);
  assert.equal(res.umpkName, 'FAB-500 UMPK');
  assert.equal(res.ls6Name, 'LS-6/250');
  assert.equal(res.rocketName, 'S-8KOM');
  assert.ok(res.rocketsFired >= 3, `expected >= 3 rockets fired on hold, got ${res.rocketsFired}`);
  assert.equal(res.foundGndId, 701);
  assert.equal(res.foundFastId, null);
  assert.equal(res.foundSlowId, 703);
  assert.equal(res.launchedGuided, true);
  assert.equal(res.brokeOffToBallistic, true);
});
