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
    VW: 1280,
    VH: 720,
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  const files = ['math.js', 'data.js', 'sim.js', 'ai.js'];
  if (includeRender) files.push('render.js');
  for (const f of files) {
    const code = fs.readFileSync(path.join(process.cwd(), 'public', 'game', f), 'utf8');
    vm.runInContext(code, sandbox, { filename: f });
  }
  const constExports = vm.runInContext('({ AIRCRAFT, GAU22_POD, BOMB, DROP_TANK_SPEC, loadoutsOf })', sandbox);
  Object.assign(sandbox, constExports);
  return sandbox;
}

function makeMockCtx() {
  const noop = () => {};
  return new Proxy({
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    font: '12px Consolas, monospace',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    globalAlpha: 1,
    shadowColor: '',
    shadowBlur: 0,
    canvas: { width: 1280, height: 720 },
    measureText: (txt: string) => ({ width: String(txt || '').length * 7 }),
    createLinearGradient: () => ({ addColorStop: noop }),
    createRadialGradient: () => ({ addColorStop: noop }),
  }, {
    get(target: any, prop: string) {
      if (prop in target) return target[prop];
      return noop;
    },
  });
}

test('1. All 35 playable aircraft expose valid pylon schemas and round-trip compile cleanly', () => {
  const sb = createGameSandbox();
  const keys = Object.keys(sb.AIRCRAFT);
  assert.ok(keys.length >= 35, `Expected at least 35 aircraft, got ${keys.length}`);

  for (const key of keys) {
    const ac = sb.AIRCRAFT[key];
    const schema = sb.getPylonSchema(ac, 1);
    assert.ok(schema && Array.isArray(schema.stations), `Schema missing for ${key}`);
    assert.ok(schema.stations.length > 0, `No stations for ${key}`);

    const seenIds = new Set<string>();
    for (const st of schema.stations) {
      assert.ok(st.id && !seenIds.has(st.id), `Duplicate or missing station id on ${key}: ${st.id}`);
      seenIds.add(st.id);
      assert.ok(Array.isArray(st.options) && st.options.length > 0, `Empty options on ${key}.${st.id}`);
      assert.ok(st.bx >= -1 && st.bx <= 1 && st.by >= -1 && st.by <= 1, `Invalid blueprint coords on ${key}.${st.id}: (${st.bx}, ${st.by})`);
    }

    const presets = sb.loadoutsOf(ac, 1);
    assert.ok(presets.length > 0, `No presets for ${key}`);
    const mapped = sb.presetToPylonConfig(ac, presets[0], 1, false);
    const compiled = sb.compilePylonLoadout(ac, mapped, 1);
    assert.ok(compiled && compiled._pylonMeta, `Compile failed for ${key}`);
    assert.ok(Number.isFinite(compiled._pylonMeta.totalLb), `Non-finite totalLb for ${key}`);
    assert.ok(Number.isFinite(compiled._pylonMeta.netMomentLb), `Non-finite netMomentLb for ${key}`);
  }
});

test('2. Fully independent asymmetric loading produces lateral roll bias and recovers on release/jettison', () => {
  const sb = createGameSandbox();
  const ac = sb.AIRCRAFT.f16;
  const schema = sb.getPylonSchema(ac, 2);

  // Left wing heavy Mk-83 on S3 & S4, right wing completely empty!
  const selMap: Record<string, number> = {};
  for (const st of schema.stations) {
    const emptyIdx = st.options.findIndex((o: any) => o.wpnId === 'empty');
    if (st.id === 'S3' || st.id === 'S4') {
      const mk83Idx = st.options.findIndex((o: any) => o.wpnId === 'mk83');
      assert.ok(mk83Idx >= 0, `F-16 ${st.id} should support Mk-83`);
      selMap[st.id] = mk83Idx;
    } else {
      selMap[st.id] = emptyIdx >= 0 ? emptyIdx : 0;
    }
  }

  const L = sb.compilePylonLoadout(ac, selMap, 2);
  assert.ok(L._pylonMeta.netMomentLb < -1000, `Left-only heavy load must yield negative moment, got ${L._pylonMeta.netMomentLb}`);
  assert.equal(L.bombs, 4, 'Should compile exactly 4 Mk-83 bombs (2x2 on S3+S4)');

  // Launch world with custom asymmetric loadout in air
  const W = sb.newWorld({ aircraft: 'f16', mission: 2, air: true, customLoadout: L, difficulty: 'hard' });
  const P = W.player;
  assert.ok(P.staticAsymMomentLb < -1000, 'Player should inherit negative static asymmetric moment');

  // Fly with zero stick input: static asymmetric roll bias should induce positive wr (left wing drop)
  const neutralInp = { pitch: 0, roll: 0, yaw: 0, thr: 0.8, ab: false, brake: false, gun: false };
  P.w = [0, 0, 0];
  for (let i = 0; i < 15; i++) sb.stepPlayer(W, P, neutralInp, 1 / 60);
  assert.ok(P.w[2] > 0.01, `Left-heavy asymmetric load must roll aircraft left (wr > 0), got ${P.w[2]}`);

  // Drop all 4 bombs and confirm moment returns to 0
  for (let i = 0; i < 4; i++) sb.dropBomb(W);
  assert.equal(P.st.bomb, 0, 'All 4 bombs dropped');
  assert.ok(Math.abs(P.staticAsymMomentLb) < 1e-3, `Moment must return to 0 after dropping asymmetric bombs, got ${P.staticAsymMomentLb}`);
});

test('3. Stealth internal bay vs Beast Mode external pylons dynamically adjusts and recovers RCS', () => {
  const sb = createGameSandbox();
  for (const acKey of ['f22', 'f35c', 'kf21_b3']) {
    const ac = sb.AIRCRAFT[acKey];
    const schema = sb.getPylonSchema(ac, 2);
    assert.ok(schema.hasInternalBay, `${acKey} must declare internal bay`);

    // A) Clean stealth: load internal bays only, external pylons empty
    const cleanSel: Record<string, number> = {};
    for (const st of schema.stations) {
      if (st.zone === 'internal') {
        cleanSel[st.id] = st.defaultIdx || 0;
      } else {
        const emp = st.options.findIndex((o: any) => o.wpnId === 'empty');
        cleanSel[st.id] = emp >= 0 ? emp : 0;
      }
    }
    const cleanL = sb.compilePylonLoadout(ac, cleanSel, 2);
    assert.equal(cleanL._pylonMeta.externalStoreCount, 0, `${acKey} clean config has 0 external stores`);
    assert.equal(cleanL._pylonMeta.dynStealthLock, ac.stealthLock, `${acKey} clean config preserves base stealthLock`);

    // B) Beast Mode: add external heavy stores (drop tank or bombs/missiles) on external pylons
    const beastSel = Object.assign({}, cleanSel);
    let mountedExt = 0;
    for (const st of schema.stations) {
      if (st.zone === 'external') {
        const nonEmpty = st.options.findIndex((o: any) => o.wpnId !== 'empty' && o.wpnId !== 'gunPod' && o.qty > 0);
        if (nonEmpty >= 0) {
          beastSel[st.id] = nonEmpty;
          mountedExt++;
        }
      }
    }
    assert.ok(mountedExt > 0, `${acKey} must have external Beast Mode pylons`);
    const beastL = sb.compilePylonLoadout(ac, beastSel, 2);
    assert.ok(beastL._pylonMeta.externalStoreCount > 0);
    assert.ok(beastL._pylonMeta.dynStealthLock > ac.stealthLock, `${acKey} Beast Mode must increase stealthLock`);

    const W = sb.newWorld({ aircraft: acKey, mission: 2, air: true, customLoadout: beastL, difficulty: 'hard' });
    const P = W.player;
    assert.ok(P.stealthLock > ac.stealthLock, `${acKey} in-flight Beast Mode stealthLock elevated`);
    const agBeast = sb.storesAgility(P, 'hard');

    // Jettison all external A2G/drop-tank stores; clear any remaining external AAMs manually to simulate firing them
    sb.executeEmergencyJettison(W, P);
    for (const it of P.pylonItems) {
      if (it.zone === 'external' && it.qty > 0) it.qty = 0;
    }
    sb.recalcPlayerPylonState(P);
    assert.equal(P.externalStoreCount, 0, `${acKey} all external stores gone`);
    assert.equal(P.stealthLock, ac.stealthLock + (P.hasGunPod ? sb.GAU22_POD.stealthPenalty : 0), `${acKey} stealthLock recovered to clean baseline`);
    const agClean = sb.storesAgility(P, 'hard');
    assert.ok(agClean.stDrag < agBeast.stDrag, `${acKey} drag must decrease after clearing external stores`);
  }
});

test('4. Wet-pylon drop tanks support 0, 1, 2, and 3 tanks with exact fuel and jettison recovery', () => {
  const sb = createGameSandbox();
  const ac = sb.AIRCRAFT.f16;
  const schema = sb.getPylonSchema(ac, 1);
  const wetStations = schema.stations.filter((st: any) => st.wet);
  assert.equal(wetStations.length, 3, 'F-16C has 3 wet pylons (L-IN, C, R-IN)');

  for (const tankCount of [0, 1, 2, 3]) {
    const selMap: Record<string, number> = {};
    let placed = 0;
    for (const st of schema.stations) {
      const emp = st.options.findIndex((o: any) => o.wpnId === 'empty');
      if (st.wet && placed < tankCount) {
        const dtIdx = st.options.findIndex((o: any) => o.wpnId === 'droptank');
        assert.ok(dtIdx >= 0, `Wet station ${st.id} must offer droptank`);
        selMap[st.id] = dtIdx;
        placed++;
      } else {
        selMap[st.id] = emp >= 0 ? emp : 0;
      }
    }
    const L = sb.compilePylonLoadout(ac, selMap, 1);
    assert.equal(L._pylonMeta.dropTankCount, tankCount);
    assert.equal(L._pylonMeta.extFuelMax, tankCount * 2000);

    const W = sb.newWorld({ aircraft: 'f16', mission: 1, air: true, customLoadout: L, difficulty: 'normal' });
    const P = W.player;
    assert.equal(P.dropTankCount, tankCount);
    assert.equal(P.extFuel, tankCount * 2000);
    assert.equal(P.hasDropTank, tankCount > 0);

    if (tankCount > 0) {
      const massBefore = sb.massKg(P);
      sb.executeEmergencyJettison(W, P);
      assert.equal(P.hasDropTank, false);
      assert.equal(P.dropTankCount, 0);
      assert.equal(P.extFuel, 0);
      assert.ok(sb.massKg(P) < massBefore - 500, 'Jettisoning wet-pylon tanks must significantly reduce aircraft mass');
    }
  }
});

test('5. Multi-variant mixed ordnance in the same slot cycles cleanly and decrements independently', () => {
  const sb = createGameSandbox();
  // Mix Mk-84 + CBU-87 in Slot 5 on A-10C
  const a10 = sb.AIRCRAFT.a10;
  const schema = sb.getPylonSchema(a10, 2);
  const selMap: Record<string, number> = {};
  for (const st of schema.stations) {
    const emp = st.options.findIndex((o: any) => o.wpnId === 'empty');
    if (st.id === 'S4') {
      selMap[st.id] = st.options.findIndex((o: any) => o.wpnId === 'mk84');
    } else if (st.id === 'S8') {
      selMap[st.id] = st.options.findIndex((o: any) => o.wpnId === 'cbu87');
    } else {
      selMap[st.id] = emp >= 0 ? emp : 0;
    }
  }
  const L = sb.compilePylonLoadout(a10, selMap, 2);
  const W = sb.newWorld({ aircraft: 'a10', mission: 2, air: true, customLoadout: L });
  const P = W.player;

  const entries = sb.getSlotWeaponEntries(P, 5);
  const ids = entries.map((e: any) => e.id);
  assert.ok(ids.includes('BOMB:mk84'), 'Slot 5 should expose BOMB:mk84');
  assert.ok(ids.includes('BOMB:cbu87'), 'Slot 5 should expose BOMB:cbu87');

  // Fire Mk-84 first
  sb.setActiveSlotWeapon(P, 5, 'BOMB:mk84');
  P.wsel = 5;
  assert.equal(P.bombType, 'mk84');
  const mk84Before = P.variantAmmo.bomb.mk84;
  const cbuBefore = P.variantAmmo.bomb.cbu87;
  sb.fire(W);
  assert.equal(P.variantAmmo.bomb.mk84, mk84Before - 1);
  assert.equal(P.variantAmmo.bomb.cbu87, cbuBefore);
  assert.equal(W.bombs[W.bombs.length - 1].type, 'mk84');

  // Cycle Slot 5 to CBU-87 via selectWeapon(W, 5)
  sb.selectWeapon(W, 5);
  assert.equal(sb.getActiveSlotWeapon(P, 5), 'BOMB:cbu87');
  assert.equal(P.bombType, 'cbu87');
  sb.fire(W);
  assert.equal(P.variantAmmo.bomb.cbu87, cbuBefore - 1);
  assert.equal(W.bombs[W.bombs.length - 1].type, 'cbu87');
});

test('6. Special aircraft & mission rules (B61 locked, CFA-44 required choice, single-SP retained, SP2 Phase 2 preset)', () => {
  const sb = createGameSandbox();

  // A) B61-12 on f35c_nuke / Mission 5.5 is always locked
  const b61Schema = sb.getPylonSchema(sb.AIRCRAFT.f35c_nuke, 5.5);
  assert.equal(b61Schema.lockedAll, true, 'f35c_nuke must always be locked');
  const m55W = sb.newWorld({ aircraft: 'f35c_nuke', mission: 5.5, air: true, customLoadout: { aim120: 10 } });
  assert.equal(m55W.player.customLoadout, null, 'B61 mission must ignore customLoadout overrides');
  assert.equal(m55W.player.bombType, 'b61');

  // B) CFA-44 exclusive-choice SP-BAY: must choose ADMM or Dual EML (cannot be empty!)
  const cfa = sb.AIRCRAFT.cfa44;
  const cfaSchema = sb.getPylonSchema(cfa, 1);
  const spBay = cfaSchema.stations.find((s: any) => s.id === 'SP-BAY');
  assert.ok(spBay && spBay.requiredChoice, 'CFA-44 SP-BAY must be requiredChoice');
  assert.ok(!spBay.options.some((o: any) => o.wpnId === 'empty'), 'CFA-44 SP-BAY must not allow empty');

  const admmIdx = spBay.options.findIndex((o: any) => o.wpnId === 'admm');
  const emlIdx = spBay.options.findIndex((o: any) => o.wpnId === 'dual_eml');
  assert.ok(admmIdx >= 0 && emlIdx >= 0, 'CFA-44 SP-BAY must offer both ADMM and Dual EML');

  const cfaAdmm = sb.compilePylonLoadout(cfa, { 'SP-BAY': admmIdx }, 1);
  assert.equal(cfaAdmm.admm, 12);
  assert.ok(!cfaAdmm.hasRailgun);

  const cfaEml = sb.compilePylonLoadout(cfa, { 'SP-BAY': emlIdx }, 1);
  assert.equal(cfaEml.admm, 0);
  assert.equal(cfaEml.hasRailgun, true);

  // C) Single special weapon fictional aircraft retain special weapons while allowing custom wing pylons
  const pw = sb.AIRCRAFT.pwmk1;
  const pwL = sb.compilePylonLoadout(pw, {}, 1);
  assert.ok(pwL.bmlu > 0, 'PW-Mk.I retains BML-U special bay');
  assert.equal(pwL.hasRailgun, true, 'PW-Mk.I retains integrated railgun');

  const adfx = sb.AIRCRAFT.adfx02;
  const adfxL = sb.compilePylonLoadout(adfx, {}, 1);
  assert.equal(adfxL.hasTls, true, 'ADFX-02 retains TLS');
  assert.ok(adfxL.mpbm > 0, 'ADFX-02 retains MPBM');

  // D) SP2 (Mission 8) Phase 1 fixed ASW + Phase 2 pre-selected preset resupply
  const sp2Schema = sb.getPylonSchema(sb.AIRCRAFT.f18, 8);
  assert.equal(sp2Schema.lockedAll, true, 'SP2 Phase 1 must be locked');
  const p2List = sb.getMission7Loadouts(sb.AIRCRAFT.f18, true);
  assert.ok(p2List.length >= 2, 'F/A-18E should have multiple Phase 2 surface presets');
  const chosenP2Idx = p2List.length - 1;
  sb.setSp2Phase2PresetIdx('f18', chosenP2Idx);
  assert.equal(sb.getSp2Phase2PresetIdx('f18'), chosenP2Idx);

  const sp2W = sb.newWorld({ aircraft: 'f18', mission: 8, air: true, sp2Phase2Idx: chosenP2Idx });
  assert.equal(sp2W.player.hasTorpedo, true, 'SP2 Phase 1 starts with ASW torpedo loadout');
  // Simulate submarine surfacing to Phase 2 and player landing for resupply
  sp2W.sub = sp2W.sub || { alive: true, phase: 2, submerged: false };
  sp2W.sub.phase = 2;
  sb.applyMission7PhaseResupplyAndTakeoff(sp2W, sp2W.player, 'CARRIER', true);
  assert.equal(sp2W.player.loadoutIdx, chosenP2Idx, 'Phase 2 resupply must apply pre-selected sp2Phase2Idx');
  assert.equal(sp2W.player.hasTorpedo, false, 'Phase 2 resupply replaces Phase 1 torpedoes with surface strike loadout');
});

test('7. Persistence, resupply, checkpoint save/load, and hangar CAD modal render smoke test', () => {
  const sb = createGameSandbox(true);

  // Persistence round-trip
  sb.setCustomPylonState('f15', 1, { 'S2A': 1, 'CL': 1 }, true);
  const loaded = sb.getCustomPylonState('f15', 1);
  assert.ok(loaded && loaded.active && loaded.selections['CL'] === 1);

  // Compile custom F-15C loadout with 1 centerline drop tank + custom missiles
  const ac = sb.AIRCRAFT.f15;
  const schema = sb.getPylonSchema(ac, 1);
  const selMap = sb.presetToPylonConfig(ac, sb.loadoutsOf(ac, 1)[0], 1, false);
  const cSt = schema.stations.find((s: any) => s.id === 'CL');
  selMap['CL'] = cSt.options.findIndex((o: any) => o.wpnId === 'droptank');
  const L = sb.compilePylonLoadout(ac, selMap, 1);

  const W = sb.newWorld({ aircraft: 'f15', mission: 1, air: true, customLoadout: L, difficulty: 'hard' });
  const P = W.player;
  assert.equal(P.dropTankCount, 1);
  assert.equal(P.extFuel, 2000);

  // Checkpoint save & load preserves customLoadout, pylonItems, dropTankCount
  sb.saveCheckpoint(W, 'PYLON_TEST', { persistent: false });
  P.st.aim120 = 0;
  P.dropTankCount = 0;
  P.hasDropTank = false;
  P.extFuel = 0;
  const okLoad = sb.loadCheckpoint(W);
  assert.equal(okLoad, true);
  assert.equal(P.dropTankCount, 1);
  assert.equal(P.extFuel, 2000);
  assert.ok(P.customLoadout && P.pylonItems && P.pylonItems.length > 0);

  // Hangar drawSelect + drawPylonEditorModal render smoke test (F-22 stealth, CFA-44 required choice, SP2 M8)
  const ctx = makeMockCtx();
  const baseSel: any = {
    ai: 0,
    lo: Array(32).fill(0),
    acUp: Array(32).fill(false),
    dropTank: Array(32).fill(false),
    t: 1.5,
    hits: [],
    wpnHits: [],
    mission: 1,
    diff: 'hard',
    spMode: false,
    arena: { modeIdx: 0, enemyIdx: 0, countIdx: 0, startIdx: 0, altIdx: 0, terrainIdx: 0, surfaceIdx: 0, wingmenIdx: 0, loMission: 1 },
    pylonModal: {
      open: true,
      acKey: 'f22',
      effMs: 1,
      stationIdx: 0,
      selections: sb.presetToPylonConfig(sb.AIRCRAFT.f22, sb.loadoutsOf(sb.AIRCRAFT.f22, 1)[0], 1, false),
    },
  };

  // Smoke render F-22 CAD modal
  sb.drawPylonEditorModal(ctx, baseSel, sb.AIRCRAFT.f22, 1, sb.getPylonSchema(sb.AIRCRAFT.f22, 1), 'hard');
  assert.ok(baseSel.hits.some((h: any) => h.act === 'pylonSelectStation'), 'Modal must register station hitboxes');
  assert.ok(baseSel.hits.some((h: any) => h.act === 'pylonPickOpt'), 'Modal must register option hitboxes');
  assert.ok(baseSel.hits.some((h: any) => h.act === 'pylonApply'), 'Modal must register apply hitbox');

  // Smoke render CFA-44 CAD modal
  baseSel.pylonModal.acKey = 'cfa44';
  baseSel.pylonModal.selections = sb.presetToPylonConfig(sb.AIRCRAFT.cfa44, sb.loadoutsOf(sb.AIRCRAFT.cfa44, 1)[0], 1, false);
  sb.drawPylonEditorModal(ctx, baseSel, sb.AIRCRAFT.cfa44, 1, sb.getPylonSchema(sb.AIRCRAFT.cfa44, 1), 'hard');
  assert.ok(baseSel.hits.some((h: any) => h.act === 'pylonSelectStation'));

  // Clear persistence store
  sb.clearCustomPylonsStore();
  assert.equal(sb.getCustomPylonState('f15', 1), null);
});

test('8. Real-world pylon capacity audit and zero outer parentheses in all descriptions (keeping 「...」)', () => {
  const sb = createGameSandbox();
  const tables = vm.runInContext(
    '({ AC_FLAVOR, WPN_FLAVOR, ENEMY_ENCYCLOPEDIA, TRAINING_COURSES, TUTORIAL_DEFS, DIFFICULTIES, THROTTLE_AIRBRAKE_PROFILE, GUN_BALLISTICS_SPEC, SPEED_AGILITY_PROFILE, SP_CAMPAIGN_PROLOGUE, SP_MISSION_META })',
    sb
  );

  const maxCap = (acKey: string, wpnId: string) => {
    const sch = sb.getPylonSchema(sb.AIRCRAFT[acKey], 2);
    let sum = 0;
    for (const st of sch.stations) {
      let best = 0;
      for (const o of st.options) {
        if (o.wpnId === wpnId && o.qty > best) best = o.qty;
      }
      sum += best;
    }
    return sum;
  };
  const wetCount = (acKey: string) => sb.getPylonSchema(sb.AIRCRAFT[acKey], 2).stations.filter((s: any) => s.wet).length;

  // Audited real-world capacity assertions
  assert.equal(maxCap('kf21', 'meteor'), 6, 'KF-21 Block I max Meteor must be 6');
  assert.equal(maxCap('kf21_b2', 'meteor'), 6, 'KF-21 Block II max Meteor must be 6');
  assert.equal(maxCap('kf21_b3', 'meteor'), 6, 'KF-21 Block III max Meteor must be 6');
  assert.equal(maxCap('ef2000', 'meteor'), 6, 'EF-2000 Typhoon max Meteor must be 6');
  assert.equal(maxCap('f15ex', 'aim120'), 22, 'F-15EX AMBER max AMRAAM must be 22');
  assert.equal(maxCap('f15ex', 'jassm'), 5, 'F-15EX max JASSM must be 5');
  assert.equal(maxCap('f16', 'aim120'), 6, 'F-16C max AMRAAM must be 6');
  assert.equal(maxCap('f16v', 'aim120'), 6, 'F-16V max AMRAAM must be 6');
  assert.equal(maxCap('f15', 'aim120'), 8, 'F-15C max AMRAAM must be 8');
  assert.equal(maxCap('f15', 'agm'), 6, 'F-15 max AGM-65 must be 6');
  assert.equal(maxCap('su25sm3', 'vikhr'), 16, 'Su-25SM3 max 9K121 Vikhr must be 16');
  assert.equal(maxCap('a10', 'agm'), 6, 'A-10C max AGM-65 on LAU-88 must be 6');
  assert.equal(maxCap('mig31', 'r37'), 6, 'MiG-31BM max R-37M must be 6');
  assert.equal(maxCap('mig31', 'kh31p'), 6, 'MiG-31BM max Kh-31P must be 6');
  assert.equal(maxCap('su24', 'umpk500'), 6, 'Su-24M max UMPK-500 must be 6');
  assert.equal(wetCount('su24'), 3, 'Su-24M has 3 wet pylons');
  assert.equal(wetCount('su27'), 0, 'Su-27 has 0 wet drop-tank pylons');
  assert.equal(wetCount('su33'), 0, 'Su-33 has 0 wet drop-tank pylons');
  assert.equal(wetCount('su35'), 2, 'Su-35S has 2 inner wet pylons');

  // EA-18G has AN/ALQ-218 wingtip pods -> 9 weapon stations, no S1/S11
  const eaSch = sb.getPylonSchema(sb.AIRCRAFT.ea18g, 1);
  assert.equal(eaSch.stations.length, 9, 'EA-18G must have 9 weapon stations');
  assert.ok(!eaSch.stations.some((s: any) => s.id === 'S1' || s.id === 'S11'), 'EA-18G must not expose wingtip missile rails');

  // F-35B cannot mount Sidekick (max 8 AIM-120 even if mastery unlocked)
  assert.equal(maxCap('f35b', 'aim120'), 8, 'F-35B max AIM-120 must be 8');

  // KAB-500Kr compiles to Slot 6 agm (not Slot 5 free-fall bomb)
  const su35Sch = sb.getPylonSchema(sb.AIRCRAFT.su35, 2);
  const kabMap: Record<string, string> = {};
  for (const st of su35Sch.stations) {
    const kabOpt = st.options.find((o: any) => o.wpnId === 'kab500');
    kabMap[st.id] = kabOpt ? kabOpt.key : 'empty';
  }
  const su35Kab = sb.compilePylonLoadout(sb.AIRCRAFT.su35, kabMap, 2);
  assert.equal(su35Kab.agm, 4, 'Su-35S KAB-500Kr must compile into Slot 6 agm count');
  assert.equal(su35Kab.agmKind, 'kab500');
  assert.equal(su35Kab.bombs, 0, 'KAB-500Kr must not leak into Slot 5 bombs');

  // Global description parenthesis audit: ZERO outer parentheses on non-AC_FLAVOR tables, <= 2 critical acronym parens per AC_FLAVOR aircraft, 「...(...)...」 preserved
  const leaks: string[] = [];
  const checkStr = (label: string, val: any) => {
    if (typeof val === 'string') {
      if (sb.stripOuterParentheses(val) !== val) leaks.push(`${label}: ${val}`);
    } else if (Array.isArray(val)) {
      val.forEach((item, idx) => checkStr(`${label}[${idx}]`, item));
    } else if (val && typeof val === 'object') {
      for (const k of Object.keys(val)) checkStr(`${label}.${k}`, val[k]);
    }
  };

  for (const k of Object.keys(sb.AIRCRAFT)) {
    const a = sb.AIRCRAFT[k];
    if (a.desc) checkStr(`AIRCRAFT.${k}.desc`, a.desc);
    if (a.special) checkStr(`AIRCRAFT.${k}.special`, a.special);
    for (const ms of [1, 5.5, 8]) {
      const sch = sb.getPylonSchema(a, ms);
      if (sch.lockBanner) checkStr(`SCHEMA.${k}.lockBanner`, sch.lockBanner);
      for (const st of sch.stations) {
        checkStr(`SCHEMA.${k}.${st.id}.name`, st.name);
        for (const opt of st.options) {
          checkStr(`OPT.${k}.${st.id}.${opt.wpnId}`, sb.getPylonOptMeta(a, opt).name);
        }
      }
    }
  }
  for (const [tName, tVal] of Object.entries(tables)) {
    if (tName === 'AC_FLAVOR') {
      for (const [acKey, lines] of Object.entries(tVal as Record<string, string[]>)) {
        const outerParens = (lines || []).reduce((acc, s) => {
          const clean = String(s || '').replace(/「[^」]*」/g, '');
          const m = clean.match(/\([^()]*\)/g);
          return acc + (m ? m.length : 0);
        }, 0);
        if (outerParens > 2) leaks.push(`AC_FLAVOR.${acKey}: ${outerParens} outer parens (>2)`);
      }
      continue;
    }
    if (tName === 'WPN_FLAVOR') {
      for (const [wKey, entry] of Object.entries(tVal as Record<string, { title?: string; sub?: string; lines?: string[] }>)) {
        if (!entry) continue;
        checkStr(`WPN_FLAVOR.${wKey}.title`, entry.title);
        checkStr(`WPN_FLAVOR.${wKey}.sub`, entry.sub);
        const outerParens = (entry.lines || []).reduce((acc, s) => {
          const clean = String(s || '').replace(/「[^」]*」/g, '');
          const m = clean.match(/\([^()]*\)/g);
          return acc + (m ? m.length : 0);
        }, 0);
        if (outerParens > 2) leaks.push(`WPN_FLAVOR.${wKey}: ${outerParens} outer parens (>2)`);
      }
      continue;
    }
    checkStr(tName, tVal);
  }
  assert.equal(leaks.length, 0, `Unexpected outer parentheses in descriptions:\n${leaks.slice(0, 10).join('\n')}`);

  // Confirm parentheses inside 「...」 are preserved across AC_FLAVOR and WPN_FLAVOR
  assert.ok(/「라이트닝 II\(번개\)」/.test(tables.AC_FLAVOR.f35c.join(' ')), 'Corner-bracketed parens in AC_FLAVOR.f35c must be preserved');
  assert.ok(/「보라매\(길들여진 매\)」/.test(tables.AC_FLAVOR.kf21.join(' ')), 'Corner-bracketed parens in AC_FLAVOR.kf21 must be preserved');
  assert.equal(tables.WPN_FLAVOR.gbu32.title, 'GBU-32/B JDAM', 'Legacy typo GBU-322/B must be fixed to GBU-32/B JDAM');
  assert.equal(tables.WPN_FLAVOR.gbu31.title, 'GBU-31/B JDAM', 'Legacy typo GBU-313/B must be fixed to GBU-31/B JDAM');
  assert.equal(tables.WPN_FLAVOR.r73.title, 'R-73 Archer', 'R-73 title must include NATO codename Archer');
  assert.ok(/「아처\(궁수\)」/.test(tables.WPN_FLAVOR.r73.lines.join(' ')), 'Corner-bracketed NATO nickname in WPN_FLAVOR.r73 must be preserved');
});

