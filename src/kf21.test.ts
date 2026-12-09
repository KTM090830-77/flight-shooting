import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

function createGameSandbox(includeRender = false) {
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
  const files = includeRender
    ? ['math.js', 'data.js', 'sim.js', 'ai.js', 'render.js']
    : ['math.js', 'data.js', 'sim.js', 'ai.js'];
  for (const f of files) {
    const full = path.resolve(process.cwd(), 'public/game', f);
    vm.runInContext(fs.readFileSync(full, 'utf8'), ctx, { filename: f });
  }
  return { ctx, sandbox, store };
}

function evalJson<T = any>(ctx: vm.Context, code: string): T {
  return JSON.parse(vm.runInContext(`JSON.stringify((() => { ${code} })())`, ctx));
}

test('KF-21 M5 unlock, 2-stage mastery (Block I -> Block II permanent swap -> Block III U-toggle), and specs', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    const beforeM5 = selAcOrder(1).includes('kf21');

    // Clearing M5 (비상 탈출) unlocks KF-21 Block I
    MISSION_CLEARS.m5 = true;
    const afterM5 = selAcOrder(1).includes('kf21');
    const b2BeforeMast = selAcOrder(1).includes('kf21_b2');

    // Stage 1 mastery: 20 kills permanently upgrades Block I -> Block II (swap: true)
    AC_MASTERY_KILLS.kf21 = 20;
    const orderAfterB2 = selAcOrder(1);
    const hasB1AfterSwap = orderAfterB2.includes('kf21');
    const hasB2AfterSwap = orderAfterB2.includes('kf21_b2');
    const b1MastOn = acMasteryOn('kf21');

    // Stage 2 mastery: 25 kills on Block II unlocks U-key toggle to Block III (swap: false)
    const b3BeforeMast = effectiveAcKey('kf21_b2', true);
    AC_MASTERY_KILLS.kf21_b2 = 25;
    const orderAfterB3 = selAcOrder(1);
    const b2StillInRoster = orderAfterB3.includes('kf21_b2');
    const effB2Off = effectiveAcKey('kf21_b2', false);
    const effB2On = effectiveAcKey('kf21_b2', true);

    // Authentic airframe & radar specs
    const b1 = AIRCRAFT.kf21;
    const b2 = AIRCRAFT.kf21_b2;
    const b3 = AIRCRAFT.kf21_b3;
    const f18 = AIRCRAFT.f18;
    const f35 = AIRCRAFT.f35c;

    // Verify mission loadouts across M1-M6 & M8 Phase 1/2
    const allMissionsOk = ['kf21', 'kf21_b2', 'kf21_b3'].every((k) => {
      const a = AIRCRAFT[k];
      for (const m of [1, 2, 3, 4, 6]) {
        const los = loadoutsOf(a, m);
        if (!Array.isArray(los) || los.length < 1) return false;
      }
      const m8p1 = getMission7Loadouts(a, false);
      const m8p2 = getMission7Loadouts(a, true);
      return m8p1.length > 0 && m8p2.length > 0;
    });

    const b1A2A = loadoutsOf(b1, 1)[0];
    const b3A2A = loadoutsOf(b3, 1)[0];

    return {
      beforeM5,
      afterM5,
      b2BeforeMast,
      hasB1AfterSwap,
      hasB2AfterSwap,
      b1MastOn,
      b3BeforeMast,
      b2StillInRoster,
      effB2Off,
      effB2On,
      wetMatchesF18: b1.wetN === f18.wetN && b2.wetN === f18.wetN && b3.wetN === f18.wetN,
      dryMatchesF18: b1.dryN === f18.dryN && b2.dryN === f18.dryN && b3.dryN === f18.dryN,
      b1EmptyLb: b1.emptyLb,
      b1Gun: b1.gun,
      b1RadarMaxStt: b1.maxStt,
      b1TwsSalvo: b1.twsSalvoMax,
      b1HasIrst: !!b1.hasIrst,
      b1A2AMeteor: b1A2A.aim120,
      b1A2AIrisT: b1A2A.aim9,
      b3A2AMeteor: b3A2A.aim120,
      b3A2AIrisT: b3A2A.aim9,
      b1Stealth: b1.stealthLock,
      b3Stealth: b3.stealthLock,
      f35Stealth: f35.stealthLock,
      allMissionsOk,
    };
  `);

  assert.equal(res.beforeM5, false);
  assert.equal(res.afterM5, true);
  assert.equal(res.b2BeforeMast, false);
  assert.equal(res.hasB1AfterSwap, false);
  assert.equal(res.hasB2AfterSwap, true);
  assert.equal(res.b1MastOn, true);
  assert.equal(res.b3BeforeMast, 'kf21_b2');
  assert.equal(res.b2StillInRoster, true);
  assert.equal(res.effB2Off, 'kf21_b2');
  assert.equal(res.effB2On, 'kf21_b3');
  assert.equal(res.wetMatchesF18, true);
  assert.equal(res.dryMatchesF18, true);
  assert.equal(res.b1EmptyLb, 26015);
  assert.equal(res.b1Gun, 480);
  assert.equal(res.b1RadarMaxStt, 4);
  assert.equal(res.b1TwsSalvo, 4);
  assert.equal(res.b1HasIrst, true);
  assert.equal(res.b1A2AMeteor, 6);
  assert.equal(res.b1A2AIrisT, 2);
  assert.equal(res.b3A2AMeteor, 6);
  assert.equal(res.b3A2AIrisT, 2);
  assert.equal(res.b1Stealth, 20000);
  assert.equal(res.b3Stealth, 6500);
  assert.ok(res.b3Stealth > res.f35Stealth, 'Block III stealthLock should be slightly larger than F-35C');
  assert.equal(res.allMissionsOk, true);
});

test('KF-21 Block III dynamic RCS & drag: clean internal weapons bay vs external strike Beast Mode', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    const m2Los = loadoutsOf(AIRCRAFT.kf21_b3, 2);
    const cleanIdx = m2Los.findIndex((l) => !l.externalStrike);
    const beastIdx = m2Los.findIndex((l) => l.externalStrike && l.cheonryong > 0);

    const Wclean = newWorld({ air: true, aircraft: 'kf21_b3', loadout: cleanIdx, mission: 2 });
    const Wbeast = newWorld({ air: true, aircraft: 'kf21_b3', loadout: beastIdx, mission: 2 });

    const cleanAg = storesAgility(Wclean.player, 'hard');
    const beastAg = storesAgility(Wbeast.player, 'hard');

    return {
      cleanIdx,
      beastIdx,
      cleanStealth: Wclean.player.stealthLock,
      cleanExternal: !!Wclean.player.externalStrike,
      beastStealth: Wbeast.player.stealthLock,
      beastExternal: !!Wbeast.player.externalStrike,
      cleanDrag: cleanAg.stDrag,
      beastDrag: beastAg.stDrag,
      b3InInternalAc: STORES.internalAc.includes('kf21_b3'),
      b1InInternalAc: STORES.internalAc.includes('kf21'),
    };
  `);

  assert.ok(res.cleanIdx >= 0);
  assert.ok(res.beastIdx >= 0);
  assert.equal(res.cleanStealth, 6500);
  assert.equal(res.cleanExternal, false);
  assert.equal(res.beastStealth, 18000);
  assert.equal(res.beastExternal, true);
  assert.equal(res.cleanDrag, 0);
  assert.ok(res.beastDrag > res.cleanDrag, 'Beast Mode external strike loadout must incur higher aerodynamic drag than clean IWB');
  assert.equal(res.b3InInternalAc, true);
  assert.equal(res.b1InInternalAc, false);
});

test('KGGB glide bomb and Cheonryong ALCM specs and firing mechanics', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    const m2Los = loadoutsOf(AIRCRAFT.kf21_b2, 2);
    const kggbIdx = m2Los.findIndex((l) => l.kggb > 0);
    const cheonIdx = m2Los.findIndex((l) => l.cheonryong > 0);

    // 1) KGGB launch & specs
    const Wk = newWorld({ air: true, aircraft: 'kf21_b2', loadout: kggbIdx, mission: 2 });
    const Pk = Wk.player;
    const kSp = sdbSpec(Pk);
    Pk.pos[1] = 4000;
    Pk.wsel = 5;
    const kTgtPos = V.madd(Pk.pos, Pk.f, 18000);
    kTgtPos[1] = terrainH(kTgtPos[0], kTgtPos[2]);
    Wk.ground = [{ id: 887, kind: 'sam', alive: true, hp: 500, pos: kTgtPos }];
    const kBefore = Pk.st.sdb;
    fireSdb(Wk);
    const kAfter = Pk.st.sdb;
    const kSpawned = Wk.sdbs.length;

    // 2) Cheonryong ALCM auto-target & stealth cruise specs
    const Wc = newWorld({ air: true, aircraft: 'kf21_b2', loadout: cheonIdx, mission: 2 });
    const Pc = Wc.player;
    const cSp = kh69Spec(Pc);
    const gTgt = { id: 888, kind: 'sam', alive: true, hp: 1200, pos: V.madd(Pc.pos, Pc.f, 18000) };
    gTgt.pos[1] = 80;
    Wc.ground = [gTgt];
    Pc.wsel = 7;
    const cBefore = Pc.st.kh69;
    fireKh69(Wc);
    const cAfter = Pc.st.kh69;
    const launched = (Wc.kh69s || []).find((m) => m.type === 'cheonryong');

    return {
      kggbIdx,
      cheonIdx,
      kName: kSp.name,
      kLD: kSp.glideLD,
      kRange: kSp.maxCapRange,
      kDmg: kSp.dmg,
      kFired: kBefore - kAfter,
      kSpawned,
      cName: cSp.name,
      cSpeed: cSp.speed,
      cDmg: cSp.dmg,
      cSamMul: cSp.samDetectMul,
      cCiwsMul: cSp.ciwsInterceptMul,
      cFired: cBefore - cAfter,
      launchedType: launched ? launched.type : null,
      launchedTargetDist: launched && launched.target ? V.dist(launched.target, gTgt.pos) : 999999,
    };
  `);

  assert.ok(res.kggbIdx >= 0);
  assert.ok(res.cheonIdx >= 0);
  assert.equal(res.kName, 'KGGB');
  assert.equal(res.kLD, 17.5);
  assert.equal(res.kRange, 65000);
  assert.equal(res.kDmg, 860);
  assert.equal(res.kFired, 1);
  assert.equal(res.kSpawned, 1);
  assert.equal(res.cName, '천룡 ALCM');
  assert.equal(res.cSpeed, 350);
  assert.equal(res.cDmg, 1400);
  assert.equal(res.cSamMul, 0.42);
  assert.equal(res.cCiwsMul, 0.48);
  assert.equal(res.cFired, 1);
  assert.equal(res.launchedType, 'cheonryong');
  assert.ok(res.launchedTargetDist < 1, `expected Cheonryong auto-target to lock gTgt, got dist ${res.launchedTargetDist}`);
});

test('CBU-105 WCMD SFW GPS/INS lock, 220m airburst (20 Skeets), and BLU-108 active homing kill', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    const m2Los = loadoutsOf(AIRCRAFT.kf21_b2, 2);
    const cbuIdx = m2Los.findIndex((l) => l.bomb === 'cbu105');

    const W = newWorld({ air: true, aircraft: 'kf21_b2', loadout: cbuIdx, mission: 2 });
    const P = W.player;
    P.pos = [0, 1200, 0];
    P.f = [0, 0, -1];
    P.r = [1, 0, 0];
    P.u = [0, 1, 0];
    P.vel = [0, 0, -240];
    P.wsel = 5;

    // Place a ground target ahead and slightly offset laterally
    const tx = 65, tz = -1800;
    const gY = terrainH(tx, tz);
    const tgt = { id: 912, kind: 'tank', side: 1, alive: true, hp: 300, hpMax: 300, pos: [tx, gY, tz] };
    W.ground = [tgt];
    W.ships = [];

    dropBomb(W);
    const canister = W.bombs[0];
    const hasWcmdLock = !!(canister && canister.type === 'cbu105' && Array.isArray(canister.target));

    // Position canister past 0.35s safety fuse just above 220m AGL over the target zone to trigger airburst cleanly
    canister.t = 0.5;
    canister.pos = [0, gY + 230, tz];
    canister.vel = [0, -140, 0];
    stepBomb(W, canister, 0.15);

    const skeets = W.bombs.filter((b) => b.isSub && b.smartSub);
    const skeetCount = skeets.length;

    let anySeeking = false;
    for (let i = 0; i < 120; i++) {
      for (const b of W.bombs.slice()) {
        if (b.alive) stepBomb(W, b, 0.05);
        if (b.smartSub && b.skeetTarget) anySeeking = true;
      }
      if (!tgt.alive) break;
    }

    return {
      cbuIdx,
      hasWcmdLock,
      canisterBurst: !canister.alive,
      skeetCount,
      anySeeking,
      targetDestroyed: !tgt.alive,
      targetHp: tgt.hp,
    };
  `);

  assert.ok(res.cbuIdx >= 0);
  assert.equal(res.hasWcmdLock, true);
  assert.equal(res.canisterBurst, true);
  assert.equal(res.skeetCount, 20);
  assert.equal(res.anySeeking, true);
  assert.equal(res.targetDestroyed, true);
});

test('KF-21 3D models, hangar colors, loadout labels, and encyclopedia entries exist', () => {
  const { ctx } = createGameSandbox(true);
  const res = evalJson(ctx, `
    const modelsOk = !!(
      MODELS.kf21 && Array.isArray(MODELS.kf21.parts) && MODELS.kf21.parts.length >= 10 &&
      MODELS.kf21_b2 === MODELS.kf21 &&
      MODELS.kf21_b3 && Array.isArray(MODELS.kf21_b3.parts) && MODELS.kf21_b3.parts.length >= 10
    );
    const colorsOk = !!(SEL_COL.kf21 && SEL_COL.kf21_b2 && SEL_COL.kf21_b3);
    const flavorAcOk = ['kf21', 'kf21_b2', 'kf21_b3'].every((k) => Array.isArray(AC_FLAVOR[k]) && AC_FLAVOR[k].length >= 4);
    const flavorWpnOk = ['KGGB', 'kggb', '천룡 ALCM', 'cheonryong', 'CBU-105 WCMD', 'cbu105'].every(
      (k) => WPN_FLAVOR[k] && WPN_FLAVOR[k].title && WPN_FLAVOR[k].lines && WPN_FLAVOR[k].lines.length >= 2
    );

    const b2M2 = loadoutsOf(AIRCRAFT.kf21_b2, 2);
    const b2Labels = b2M2.map((lo) => loadoutLabel(lo, AIRCRAFT.kf21_b2));
    const b3M2 = loadoutsOf(AIRCRAFT.kf21_b3, 2);
    const b3BeastLo = b3M2.find((lo) => lo.externalStrike);
    const b3BeastLabel = b3BeastLo ? loadoutLabel(b3BeastLo, AIRCRAFT.kf21_b3) : '';

    return {
      modelsOk,
      colorsOk,
      flavorAcOk,
      flavorWpnOk,
      hasKggbLabel: b2Labels.some((s) => s.includes('KGGB')),
      hasCheonLabel: b2Labels.some((s) => s.includes('천룡')),
      hasCbu105Label: b2Labels.some((s) => s.includes('CBU-105 WCMD')),
      hasBeastRcsBadge: b3BeastLabel.includes('[외장·RCS↑]'),
    };
  `);

  assert.equal(res.modelsOk, true);
  assert.equal(res.colorsOk, true);
  assert.equal(res.flavorAcOk, true);
  assert.equal(res.flavorWpnOk, true);
  assert.equal(res.hasKggbLabel, true);
  assert.equal(res.hasCheonLabel, true);
  assert.equal(res.hasCbu105Label, true);
  assert.equal(res.hasBeastRcsBadge, true);
});
