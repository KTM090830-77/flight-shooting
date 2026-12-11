import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

function createGameSandbox(includeRender = false, preseed?: Record<string, string>) {
  const store = new Map<string, string>(Object.entries(preseed || {}));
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
  const ev = <T = any>(code: string): T => vm.runInContext(code, ctx);
  return { ctx, store, ev };
}

test('All 49 aircraft have complete data, profiles, 3D models, 4-gen tags, and 5x4 nation-generation coverage', () => {
  const { ev } = createGameSandbox(true);
  const AIRCRAFT = ev('AIRCRAFT');
  const MODELS = ev('MODELS');
  const SEL_COL = ev('SEL_COL');
  const AC_FLAVOR = ev('AC_FLAVOR');
  const SPEED_AGILITY_PROFILE = ev('SPEED_AGILITY_PROFILE');
  const BFM_PROFILE = ev('BFM_PROFILE');
  const THROTTLE_AIRBRAKE_PROFILE = ev('THROTTLE_AIRBRAKE_PROFILE');
  const RADAR_PROFILE = ev('RADAR_PROFILE');
  const TECH_TREE_AIRCRAFT = ev('TECH_TREE_AIRCRAFT');
  const WPN = ev('WPN');
  const WPN_FLAVOR = ev('WPN_FLAVOR');

  const allAcKeys = Object.keys(AIRCRAFT);
  assert.ok(allAcKeys.length >= 53, `expected >= 53 aircraft, got ${allAcKeys.length}`);

  const newKeys = ['kf5e', 'fa50', 'kf16u', 'f15k', 'f15k_upg', 'j10c', 'j16', 'f4e', 'mig21', 'su75', 'mirage3', 'm2000', 'f35a_eur', 'j7e', 'f47', 'j50', 'pakdp', 'gcap'];
  for (const k of newKeys) {
    assert.ok(AIRCRAFT[k], `AIRCRAFT.${k} missing`);
    assert.ok(MODELS[k], `MODELS.${k} missing`);
    assert.ok(SEL_COL[k], `SEL_COL.${k} missing`);
    assert.ok(AC_FLAVOR[k], `AC_FLAVOR.${k} missing`);
    assert.ok(SPEED_AGILITY_PROFILE[k], `SPEED_AGILITY_PROFILE.${k} missing`);
    assert.ok(BFM_PROFILE[k], `BFM_PROFILE.${k} missing`);
    assert.ok(THROTTLE_AIRBRAKE_PROFILE[k], `THROTTLE_AIRBRAKE_PROFILE.${k} missing`);
    assert.ok(RADAR_PROFILE[k], `RADAR_PROFILE.${k} missing`);

    const ac = AIRCRAFT[k];
    const loadoutsOf = ev('loadoutsOf');
    for (const ms of [1, 2, 3, 4, 6, 7, 8]) {
      const los = loadoutsOf(ac, ms);
      assert.ok(Array.isArray(los) && los.length > 0, `${k} has no loadouts for mission ${ms}`);
      for (const L of los) {
        if (L.aim9Type) assert.ok(WPN[L.aim9Type], `${k} M${ms} invalid aim9Type ${L.aim9Type}`);
        if (L.aim120Type) assert.ok(WPN[L.aim120Type], `${k} M${ms} invalid aim120Type ${L.aim120Type}`);
        if (L.aim7Type) assert.ok(WPN[L.aim7Type], `${k} M${ms} invalid aim7Type ${L.aim7Type}`);
      }
    }
  }

  // Every regular aircraft in AIRCRAFT must belong to TECH_TREE_AIRCRAFT with valid generation index 0..5 (special auto-unlock bm335 is intentionally outside the tech tree)
  assert.equal(TECH_TREE_AIRCRAFT.bm335, undefined, 'bm335 must NOT appear in TECH_TREE_AIRCRAFT (auto-unlock special aircraft)');
  for (const k of allAcKeys) {
    if (k === 'bm335') continue;
    const node = TECH_TREE_AIRCRAFT[k];
    assert.ok(node, `TECH_TREE_AIRCRAFT missing entry for ${k}`);
    assert.ok(node.genIdx >= 0 && node.genIdx <= 5, `${k} invalid genIdx ${node.genIdx}`);
    assert.ok(['3', '4', '4.5', '5', '6', '7'].includes(node.gen), `${k} invalid gen ${node.gen}`);
    for (const req of (node.prereq || [])) {
      assert.ok(TECH_TREE_AIRCRAFT[req], `${k} references unknown prereq ${req}`);
    }
  }

  // Every real nation must cover ALL 4 generations (3세대, 4세대, 4.5세대, 5세대) with regular non-boss aircraft
  for (const nat of ['usa', 'rus', 'rok', 'eur', 'chn']) {
    const natNodes = Object.values(TECH_TREE_AIRCRAFT).filter((n: any) => n.nation === nat && !n.bossKey) as any[];
    assert.ok(natNodes.length >= 4, `nation ${nat} has fewer than 4 regular aircraft (${natNodes.length})`);
    for (const g of [0, 1, 2, 3]) {
      assert.ok(natNodes.some((n) => n.genIdx === g), `nation ${nat} missing regular aircraft for genIdx=${g}`);
    }
  }

  // PL-12 weapon exists and has flavor
  assert.ok(WPN.pl12, 'WPN.pl12 missing');
  assert.ok(WPN_FLAVOR.pl12, 'WPN_FLAVOR.pl12 missing');
});

test('Fresh Tech Tree starts with 16 role-line 3rd-gen starters and supports free-choice KP spending', () => {
  const { ctx, ev } = createGameSandbox(false);
  ctx.loadTechTree();
  assert.equal(ev('TECH_TREE_CFG.enabled'), true);

  const starters = ['f4e', 'a7d', 'f8e', 'a4m', 'mig21', 'su17m4', 'yak38m', 'kf5e', 'mirage3', 'jaguar', 'harrier_gr3', 'j35j', 'j7e', 'q5e', 'f4ej_kai', 'f1_jp'];
  for (const k of starters) {
    assert.equal(ctx.isTreeAircraftUnlocked(k), true, `3rd-gen starter ${k} should be unlocked`);
  }
  assert.equal(ctx.isTreeAircraftUnlocked('f16'), false);
  assert.equal(ctx.isTreeAircraftUnlocked('f15'), false);
  assert.equal(ctx.isTreeAircraftUnlocked('mig29smt'), false);
  assert.equal(ctx.isTreeAircraftUnlocked('fa50'), false);
  assert.equal(ctx.isTreeAircraftUnlocked('m2000'), false);
  assert.equal(ctx.isTreeAircraftUnlocked('j10c'), false);

  const orderM1 = [...ctx.selAcOrder(1)];
  assert.equal(orderM1.length, starters.length, `Fresh M1 hangar should expose all ${starters.length} role starters`);
  for (const k of starters) {
    assert.ok(orderM1.includes(k), `Fresh M1 hangar should include starter ${k}`);
  }

  // Earn 30 KP flying F-4E -> adds ONLY to USA pool
  ctx.awardNationKillPoints('f4e', 30);
  assert.equal(ev('TECH_TREE_STATE.kp.usa'), 30);
  assert.equal(ev('TECH_TREE_STATE.kp.rok'), 0);
  assert.equal(ev('TECH_TREE_STATE.kp.rus'), 0);

  // Free choice from F-4E: with 30 USA KP, can unlock F-16C (15) OR F-15E (25) OR AIM-120D (30)
  assert.equal(ctx.canUnlockTreeAircraft('f16').ok, true);
  assert.equal(ctx.canUnlockTreeAircraft('f15').ok, true);
  assert.equal(ctx.canUnlockTreeWeapon('us_aim120d').ok, true);
  // Cannot skip prerequisite: F-16V requires F-16C first, F-15EX requires F-15E first
  assert.equal(ctx.canUnlockTreeAircraft('f16v').ok, false);
  assert.equal(ctx.canUnlockTreeAircraft('f15ex').ok, false);

  // Choose to spend 30 KP on AIM-120D weapon first (also grants AIM-120C)
  const wRes = ctx.unlockTreeWeapon('us_aim120d');
  assert.equal(wRes.ok, true);
  assert.equal(ev('TECH_TREE_STATE.kp.usa'), 0);
  assert.equal(ctx.isTreeWeaponUnlocked('us_aim120d'), true);
  assert.equal(ctx.isTreeWeaponUnlocked('us_aim120c'), true);

  // Now F-15E (25 KP) cannot be purchased until earning 25 more USA KP
  assert.equal(ctx.canUnlockTreeAircraft('f15').ok, false);
  ctx.awardNationKillPoints('f4e', 25);
  const aRes = ctx.unlockTreeAircraft('f15');
  assert.equal(aRes.ok, true);
  assert.equal(ctx.isTreeAircraftUnlocked('f15'), true);
  assert.equal(ev('TECH_TREE_STATE.kp.usa'), 0);
  assert.ok(ctx.selAcOrder(1).includes('f15'));
});

test('Nation chains progress cleanly from Gen 3 to Gen 5 across ROK, Europe, Russia, and China', () => {
  const { ctx } = createGameSandbox(false);
  ctx.loadTechTree();
  ctx.awardNationKillPoints('kf5e', 500);
  ctx.awardNationKillPoints('mirage3', 500);
  ctx.awardNationKillPoints('mig21', 500);
  ctx.awardNationKillPoints('j7e', 500);

  // ROK: KF-5E -> FA-50 -> KF-16U -> F-15K -> (KF-21 B1 -> B2 -> B3 & F-15K UPG)
  assert.equal(ctx.canUnlockTreeAircraft('kf16u').ok, false);
  assert.equal(ctx.unlockTreeAircraft('fa50').ok, true);
  assert.equal(ctx.unlockTreeAircraft('kf16u').ok, true);
  assert.equal(ctx.unlockTreeAircraft('f15k').ok, true);
  assert.equal(ctx.canUnlockTreeAircraft('kf21').ok, true);
  assert.equal(ctx.canUnlockTreeAircraft('f15k_upg').ok, true);
  assert.equal(ctx.unlockTreeAircraft('f15k_upg').ok, true);
  assert.equal(ctx.unlockTreeAircraft('kf21').ok, true);
  assert.equal(ctx.unlockTreeAircraft('kf21_b2').ok, true);
  assert.equal(ctx.unlockTreeAircraft('kf21_b3').ok, true);

  // Europe: Mirage III -> Mirage 2000-5 -> EF2000 -> F-35A (EUR)
  assert.equal(ctx.canUnlockTreeAircraft('ef2000').ok, false);
  assert.equal(ctx.unlockTreeAircraft('m2000').ok, true);
  assert.equal(ctx.unlockTreeAircraft('ef2000').ok, true);
  assert.equal(ctx.unlockTreeAircraft('f35a_eur').ok, true);

  // Russia: MiG-21bis -> MiG-29SMT -> Su-27SM -> Su-33 -> Su-47 Berkut -> Su-75 Checkmate -> PAK-DP
  assert.equal(ctx.canUnlockTreeAircraft('su75').ok, false);
  assert.equal(ctx.unlockTreeAircraft('mig29smt').ok, true);
  assert.equal(ctx.unlockTreeAircraft('su27').ok, true);
  assert.equal(ctx.unlockTreeAircraft('su33').ok, true);
  assert.equal(ctx.canUnlockTreeAircraft('su75').ok, false);
  assert.equal(ctx.unlockTreeAircraft('su47').ok, true);
  assert.equal(ctx.unlockTreeAircraft('su75').ok, true);
  assert.equal(ctx.unlockTreeAircraft('pakdp').ok, true);

  // China: J-7E -> J-10C -> J-16 -> J-20
  assert.equal(ctx.canUnlockTreeAircraft('j10c').ok, true);
  assert.equal(ctx.unlockTreeAircraft('j10c').ok, true);
  assert.equal(ctx.unlockTreeAircraft('j16').ok, true);
  assert.equal(ctx.unlockTreeAircraft('j20').ok, true);
});

test('All 7 boss-defeat aircraft cannot be bought with KP and unlock via UNLOCKS', () => {
  const { ctx, ev } = createGameSandbox(false);
  ctx.loadTechTree();
  const state = ev('TECH_TREE_STATE');
  const UNLOCKS = ev('UNLOCKS');
  for (const nat of ['usa', 'rus', 'rok', 'eur', 'chn']) {
    state.kp[nat] = 9999;
  }

  const bossKeys = ['f22', 'su35', 'su57', 'x40', 'cfa44', 'pwmk1', 'adfx02'];
  for (const k of bossKeys) {
    assert.equal(ctx.isTreeAircraftUnlocked(k), false, `${k} should be locked before boss defeat`);
    const attempt = ctx.unlockTreeAircraft(k);
    assert.equal(attempt.ok, false, `${k} must not be unlockable via KP`);

    UNLOCKS[k] = true;
    assert.equal(ctx.isTreeAircraftUnlocked(k), true, `${k} should unlock when UNLOCKS.${k} = true`);
  }
});

test('Locked nation weapons fallback automatically and upgrade immediately upon unlock', () => {
  const { ctx, ev } = createGameSandbox(false);
  ctx.loadTechTree();
  const AIRCRAFT = ev('AIRCRAFT');
  const loadoutsOf = ev('loadoutsOf');

  // China J-20 carries PL-15 + PL-10 by default; with PL-15/PL-12/PL-10 locked, it downgrades to starter PL-5E II
  const j20 = AIRCRAFT.j20;
  const loAllLocked = loadoutsOf(j20, 1)[0];
  assert.equal(loAllLocked.aim120, 0);
  assert.equal(loAllLocked.aim9Type, 'pl5e');

  // Unlock PL-10 -> IR upgrades immediately to PL-10
  ctx.awardNationKillPoints('j7e', 60);
  assert.equal(ctx.unlockTreeWeapon('cn_pl10').ok, true);
  const loWithPl10 = loadoutsOf(j20, 1)[0];
  assert.equal(loWithPl10.aim9Type, 'pl10');

  // Unlock PL-12 -> PL-15 falls back cleanly to PL-12
  assert.equal(ctx.unlockTreeWeapon('cn_pl12').ok, true);
  const loWithPl12 = loadoutsOf(j20, 1)[0];
  assert.equal(loWithPl12.aim120Type, 'pl12');
  assert.ok(loWithPl12._treeSubst && loWithPl12._treeSubst.length > 0);

  // Unlock PL-15 with China KP -> immediately restores PL-15 without substitution
  assert.equal(ctx.unlockTreeWeapon('cn_pl15').ok, true);
  const loAfter = loadoutsOf(j20, 1)[0];
  assert.equal(loAfter.aim120Type, 'pl15');
  assert.equal(loAfter._treeSubst, undefined);

  // Europe EF2000 starts with Magic 2 (no MICA/Meteor unlocked yet), upgrades progressively to MICA IR -> MICA EM -> Meteor
  const ef = AIRCRAFT.ef2000;
  const efStarter = loadoutsOf(ef, 1)[0];
  assert.equal(efStarter.aim9Type, 'magic2');
  assert.equal(efStarter.aim120, 0);
  ctx.awardNationKillPoints('mirage3', 100);
  assert.equal(ctx.unlockTreeWeapon('eu_mica_ir').ok, true);
  assert.equal(ctx.unlockTreeWeapon('eu_mica_em').ok, true);
  const efWithMica = loadoutsOf(ef, 1)[0];
  assert.equal(efWithMica.aim9Type, 'mica_ir');
  assert.equal(efWithMica.aim120Type, 'mica_em');
  assert.equal(ctx.unlockTreeWeapon('eu_meteor').ok, true);
  const efAfter = loadoutsOf(ef, 1)[0];
  assert.equal(efAfter.aim120Type, 'meteor');
  assert.ok(efAfter.aim120 > 0);
});

test('Dynamic ±1 generation enemy matching caps normal fighters and preserves Aces', () => {
  const { ctx, ev } = createGameSandbox(false);
  ctx.loadTechTree();
  const ENEMY_TYPES = ev('ENEMY_TYPES');

  // 1) ROK with only KF-5E (Gen 3, idx 0) -> window [0, 1], bomberTier 1
  const win3 = ctx.getNationGenerationWindow('kf5e');
  assert.equal(win3.maxGenIdx, 0);
  assert.equal(win3.minEnemyIdx, 0);
  assert.equal(win3.maxEnemyIdx, 1);
  assert.equal(win3.bomberTier, 1);

  // Spawn Mission 5 (8 fighters) flying KF-5E: all spawned enemies must be Gen 3 or Gen 4 (NO 4.5G/5G), and Gen 3 fighters have 0 Fox-3!
  const W3 = ctx.newWorld({ mission: 5, aircraft: 'kf5e', air: true });
  assert.equal(W3.escorts.length, 8);
  let gen3Count = 0;
  for (const e of W3.escorts) {
    const et = ENEMY_TYPES[e.code];
    assert.ok(et, `unknown enemy code ${e.code}`);
    assert.ok(et.genIdx >= 0 && et.genIdx <= 1, `expected genIdx in [0,1] for KF-5E, got ${e.code} (genIdx=${et.genIdx})`);
    if (et.genIdx === 0) {
      gen3Count++;
      assert.equal(e.st.aim120, 0, `Gen 3 enemy ${e.code} must not carry Fox-3`);
    }
  }
  assert.ok(gen3Count >= 3, `expected balanced Gen 3 presence against KF-5E, got ${gen3Count}/8`);

  // Aces/Bosses are exempt from generation capping
  assert.equal(ctx.resolveEnemyCodeForWorld(W3, 'j20', { isAce: true }), 'j20');
  const WSp4 = ctx.newWorld({ mission: 10, aircraft: 'kf5e', air: true });
  const werewolves = WSp4.escorts.filter((e: any) => !!e.werewolfId);
  assert.equal(werewolves.length, 2);
  for (const ww of werewolves) {
    assert.equal(ww.ace, 'su35', 'SP4 Werewolf aces must stay Su-35S regardless of player generation');
  }

  // 2) Unlock ROK up to KF-21 Block III (Gen 5, idx 3): matching follows FLOWN aircraft, NOT nation max!
  ctx.awardNationKillPoints('kf5e', 600);
  for (const k of ['fa50', 'kf16u', 'f15k', 'kf21', 'kf21_b2', 'kf21_b3']) {
    assert.equal(ctx.unlockTreeAircraft(k).ok, true);
  }
  const winStillKf5e = ctx.getNationGenerationWindow('kf5e');
  assert.equal(winStillKf5e.playerGenIdx, 0, 'Flown KF-5E must still match Gen 3 even after KF-21 B3 is unlocked');
  assert.equal(winStillKf5e.maxEnemyIdx, 1);

  const win5 = ctx.getNationGenerationWindow('kf21_b3');
  assert.equal(win5.playerGenIdx, 3);
  assert.equal(win5.minEnemyIdx, 1);
  assert.equal(win5.maxEnemyIdx, 3);
  assert.equal(win5.bomberTier, 2);

  const W5 = ctx.newWorld({ mission: 5, aircraft: 'kf21_b3', air: true });
  let gen5StealthCount = 0;
  for (const e of W5.escorts) {
    const et = ENEMY_TYPES[e.code];
    assert.ok(et.genIdx >= 1 && et.genIdx <= 3, `expected genIdx in [1,3] for Gen 5 flown aircraft, got ${e.code} (${et.genIdx})`);
    if (et.genIdx === 3 && e.stealthLock > 0) gen5StealthCount++;
  }
  assert.ok(gen5StealthCount <= 2, `5th-gen stealth fighters must be capped at <=2 per wave for 5G player, got ${gen5StealthCount}`);
});

test('Mission 1 enemy bombers split cleanly into 2 generation tiers (Tier 1 vs Tier 2)', () => {
  const { ctx, ev } = createGameSandbox(false);
  ctx.loadTechTree();

  // Tier 1 (Gen 3~4 nation: ROK KF-5E)
  const W1 = ctx.newWorld({ mission: 1, aircraft: 'kf5e', air: true });
  assert.equal(W1.bomberTier, 1);
  assert.ok(W1.bombers.length > 0);
  const bStd1 = W1.bombers[0];
  assert.equal(bStd1.bomberTier, 1);
  assert.equal(bStd1.hp, 135);
  assert.equal(bStd1.cm, 0);
  assert.equal(bStd1.shortName, 'Tu-16');

  const bFast1 = ctx.mkBomber([0, 6000, 10000], [0, 0, -1], { fast: true }, W1);
  bFast1.t = 999;
  const maxSpd1 = ctx.fastBomberSpeed(bFast1);
  const mach1Peak = maxSpd1 / ctx.soundSpd(6000);
  assert.ok(Math.abs(mach1Peak - 1.45) < 0.02, `Tier 1 fast bomber max Mach should be ~1.45, got ${mach1Peak}`);

  // Tier 2 (Gen 4.5~5 nation: unlock KF-16U in ROK)
  ctx.awardNationKillPoints('kf5e', 100);
  ctx.unlockTreeAircraft('fa50');
  ctx.unlockTreeAircraft('kf16u');
  const W2 = ctx.newWorld({ mission: 1, aircraft: 'kf16u', air: true });
  assert.equal(W2.bomberTier, 2);
  const bStd2 = W2.bombers[0];
  assert.equal(bStd2.bomberTier, 2);
  assert.equal(bStd2.hp, 195);
  assert.equal(bStd2.cm, 8);
  assert.equal(bStd2.shortName, 'Tu-160');

  const bFast2 = ctx.mkBomber([0, 6000, 10000], [0, 0, -1], { fast: true }, W2);
  assert.equal(bFast2.cm, 12);
  assert.equal(bFast2.stealthLock, 38000);
  bFast2.t = 999;
  const maxSpd2 = ctx.fastBomberSpeed(bFast2);
  const mach2Peak = maxSpd2 / ctx.soundSpd(6000);
  assert.ok(Math.abs(mach2Peak - 2.05) < 0.02, `Tier 2 fast bomber max Mach should be ~2.05, got ${mach2Peak}`);

  // Tier 2 bomber automatically pops flares when an incoming player IR missile approaches within 2.4km
  const WPN = ev('WPN');
  W2.missiles.push({
    alive: true, owner: { side: 0 }, tgt: bStd2, w: WPN.aim9,
    pos: [bStd2.pos[0], bStd2.pos[1], bStd2.pos[2] - 1200],
  });
  const decoysBefore = W2.decoys.length;
  ctx.aiBomber(W2, bStd2, 0.1);
  assert.equal(W2.decoys.length, decoysBefore + 1, 'Tier 2 bomber should deploy flare against approaching IR missile');
  assert.equal(bStd2.cm, 7);
});

test('Simulation acMasteryKill awards Nation KP even for aircraft not in legacy AC_MASTERY_KILLS', () => {
  const { ctx, ev } = createGameSandbox(false);
  ctx.loadTechTree();
  const AIRCRAFT = ev('AIRCRAFT');

  const W: any = {
    player: { ac: AIRCRAFT.kf5e, alive: true },
    msgs: [],
  };
  // KF-5E (3.0G) shooting down a generic 4.0G fighter: base 2 KP + uptier ceil(4.0 - 3.0) = +1 => 3 KP
  const enemy = { cred: { by: 'player' }, pDmg: { gun: 100 }, hpMax: 100, kind: 'fighter' };
  const r1 = ctx.acMasteryKill(W, enemy);
  assert.equal(r1.kp, 3);
  assert.equal(ev('TECH_TREE_STATE.kp.rok'), 3);
  assert.equal(W.treeKpGained.rok, 3);

  // Ace kill (base 6 KP + uptier ceil(4.0 - 3.0) = +1 => 7 KP)
  const aceEnemy = { cred: { by: 'player' }, pDmg: { gun: 100 }, hpMax: 100, kind: 'fighter', ace: true };
  const r2 = ctx.acMasteryKill(W, aceEnemy);
  assert.equal(r2.kp, 7);
  assert.equal(ev('TECH_TREE_STATE.kp.rok'), 10);
  assert.equal(W.treeKpGained.rok, 10);
});

test('Legacy mastery and clears migrate into initial Nation KP once and remain idempotent', () => {
  const preseed = {
    fs_ac_mastery: JSON.stringify({ f16: 35, su27: 20, rafale: 10 }),
    fs_mastery: JSON.stringify({ aim120: 25, aim7: 15 }),
    fs_mission_clears: JSON.stringify({ m1: true, m2: true, m5: true, m6: true }),
    fs_unlocks: JSON.stringify({ f22: true }),
  };
  const { ctx, store, ev } = createGameSandbox(false, preseed);
  ctx.loadMastery();
  ctx.loadUnlocks();
  ctx.loadAcMastery();
  ctx.loadMissionClears();
  ctx.loadTechTree();

  assert.equal(ev('TECH_TREE_STATE.migrated'), true);
  assert.ok(ev('TECH_TREE_STATE.kp.usa') > 50, 'USA should receive migrated KP');
  assert.ok(ev('TECH_TREE_STATE.kp.rus') > 20, 'Russia should receive migrated KP');
  assert.ok(ev('TECH_TREE_STATE.kp.eur') >= 10, 'Europe should receive migrated KP');
  assert.ok(ev('TECH_TREE_STATE.kp.rok') >= 25, 'ROK should receive M5 clear bonus KP');
  assert.ok(ev('TECH_TREE_STATE.kp.chn') >= 20, 'China should receive M6 clear bonus KP');

  const snapshot = { ...ev<Record<string, number>>('TECH_TREE_STATE.kp') };
  // Reloading from persisted localStorage must NOT double-grant KP
  const saved = store.get('fs_tech_tree_v1');
  assert.ok(saved, 'fs_tech_tree_v1 must be saved');
  ctx.loadTechTree();
  assert.deepEqual({ ...ev<Record<string, number>>('TECH_TREE_STATE.kp') }, snapshot);
});

test('All 106 aircraft define a valid real-world datalink standard and honor interoperability matrix', () => {
  const { ev } = createGameSandbox(true);
  const allKeys = ev<string[]>('Object.keys(AIRCRAFT)');
  assert.equal(allKeys.length, 106, 'Should have 106 playable aircraft');
  const validStds = new Set(['NONE', 'LINK16', 'TKS2', 'JIDS', 'OMNI']);

  for (const k of allKeys) {
    const dl = ev<{ id: string }>(`getAircraftDatalink(${JSON.stringify(k)})`);
    assert.ok(validStds.has(dl.id), `Aircraft ${k} must have a valid DL standard, got ${dl.id}`);
  }

  // DL-incapable legacy/non-DL aircraft
  for (const k of ['f4e', 'ac130', 'mig21', 'su25sm3', 'su24', 'tu22', 'kf5e', 'mirage3', 'j7e']) {
    assert.equal(ev(`getAircraftDatalink('${k}').id`), 'NONE', `${k} must be DL NONE`);
    assert.equal(ev(`playerCanUseDatalink('${k}')`), false, `${k} must not use datalink`);
    assert.equal(ev(`canTransmitDatalink('${k}')`), false, `${k} must not transmit datalink`);
  }

  // Link-16 interoperability across USA + ROK + Europe
  assert.equal(ev(`areDatalinksCompatible('f16', 'kf21')`), true);
  assert.equal(ev(`areDatalinksCompatible('f16', 'rafale')`), true);
  assert.equal(ev(`areDatalinksCompatible('kf21_b3', 'f35a_eur')`), true);

  // Cross-bloc separation (Link-16 vs TKS-2 vs JIDS)
  assert.equal(ev(`areDatalinksCompatible('f16', 'su35')`), false);
  assert.equal(ev(`areDatalinksCompatible('f16', 'j20')`), false);
  assert.equal(ev(`areDatalinksCompatible('su35', 'j20')`), false);
  assert.equal(ev(`getDatalinkCompatStatus('su35', 'f15').code`), 'MISMATCH');

  // Same-nation TKS-2 & JIDS interoperability
  assert.equal(ev(`areDatalinksCompatible('su27', 'su35')`), true);
  assert.equal(ev(`areDatalinksCompatible('su35', 'su75')`), true);
  assert.equal(ev(`areDatalinksCompatible('j10c', 'j20')`), true);
  assert.equal(ev(`areDatalinksCompatible('j16', 'j20')`), true);

  // Fictional Boss Superplanes (OMNI-DL) work with all DL aircraft, but NOT with NONE
  for (const sp of ['x40', 'cfa44', 'pwmk1', 'adfx02']) {
    assert.equal(ev(`getAircraftDatalink('${sp}').id`), 'OMNI');
    assert.equal(ev(`areDatalinksCompatible('${sp}', 'f16')`), true);
    assert.equal(ev(`areDatalinksCompatible('${sp}', 'su35')`), true);
    assert.equal(ev(`areDatalinksCompatible('${sp}', 'j20')`), true);
    assert.equal(ev(`areDatalinksCompatible('su35', '${sp}')`), true);
    assert.equal(ev(`areDatalinksCompatible('${sp}', 'f4e')`), false);
    assert.equal(ev(`getDatalinkCompatStatus('${sp}', 'f4e').code`), 'NO_WING_DL');
  }

  // A-10C has Link-16 receive-only (noRadar: true)
  assert.equal(ev(`playerCanUseDatalink('a10')`), true);
  assert.equal(ev(`canTransmitDatalink('a10')`), false);
  assert.equal(ev(`getDatalinkCompatStatus('f16', 'a10').ok`), false);
  assert.equal(ev(`getDatalinkCompatStatus('f16', 'a10').code`), 'WING_NO_RADAR');
});

test('stepLink, linkFresh, linkOnly, and radar-OFF ARH launch enforce real-world datalink rules', () => {
  const { ev } = createGameSandbox(false);

  // Helper to run stepLink with a chosen player aircraft and wingman aircraft
  function probeLink(playerAcKey: string, wingAcKey: string) {
    return ev<{
      linked: number;
      mismatch: number;
      playerCanDl: boolean;
      hasTrack: boolean;
      isFresh: boolean;
      linkOnlyCount: number;
      radarOffShotCount: number;
    }>(`(() => {
      resetWingmanSlots();
      const W = newWorld({ mission: 1, aircraft: '${playerAcKey}', air: true });
      W.bombers = [];
      W.escorts = [mkAc('escort', [0, 5000, 12000], [0, 0, -200], { side: 1, hp: 100, hpMax: 100, radius: 6 })];
      W.player.pos = [0, 5000, 0];
      W.player.f = [0, 0, 1];
      W.player.vel = [0, 0, 260];
      W.player.radar.sensor = 'OFF';
      W.player.radar.tracks = {};
      W.player.radar.tgt = W.escorts[0].id;
      const wm = mkWingman(0, [200, 5000, 1000], [0, 0, 260], '${wingAcKey}');
      wm.f = [0, 0, 1];
      wm.gs = null;
      W.wingmen = [wm];
      W.link = {};
      W.linkT = 0;
      stepLink(W, 0.1);
      const e = W.escorts[0];
      const beforeMsl = W.missiles.length;
      if (W.player.st && (W.player.st.aim120 || 0) > 0) {
        W.player.wpn = 'aim120';
        fire(W);
      }
      return {
        linked: W.dlStats.linked,
        mismatch: W.dlStats.mismatch,
        playerCanDl: W.dlStats.playerCanDl,
        hasTrack: !!W.link[e.id],
        isFresh: linkFresh(W, e),
        linkOnlyCount: linkOnly(W).length,
        radarOffShotCount: W.missiles.length - beforeMsl,
      };
    })()`);
  }

  // 1) F-4E (NONE) cannot receive DL even from Link-16 F-15E
  const rNone = probeLink('f4e', 'f15');
  assert.equal(rNone.playerCanDl, false);
  assert.equal(rNone.linked, 0);
  assert.equal(rNone.hasTrack, false);
  assert.equal(rNone.isFresh, false);
  assert.equal(rNone.linkOnlyCount, 0);

  // 2) Su-35S (TKS-2) cannot receive DL from F-15E (Link-16)
  const rMismatch = probeLink('su35', 'f15');
  assert.equal(rMismatch.playerCanDl, true);
  assert.equal(rMismatch.linked, 0);
  assert.equal(rMismatch.mismatch, 1);
  assert.equal(rMismatch.hasTrack, false);
  assert.equal(rMismatch.isFresh, false);
  assert.equal(rMismatch.radarOffShotCount, 0);

  // 3) Su-35S (TKS-2) + Su-27 (TKS-2) receives DL & fires ARH with radar OFF
  const rTks = probeLink('su35', 'su27');
  assert.equal(rTks.linked, 1);
  assert.equal(rTks.hasTrack, true);
  assert.equal(rTks.isFresh, true);
  assert.equal(rTks.linkOnlyCount, 1);
  assert.equal(rTks.radarOffShotCount, 1);

  // 4) F-16C (Link-16) + KF-21 (Link-16) NATO/ROK cross-nation Link-16 works!
  const rLink16 = probeLink('f16', 'kf21');
  assert.equal(rLink16.linked, 1);
  assert.equal(rLink16.hasTrack, true);
  assert.equal(rLink16.isFresh, true);
  assert.equal(rLink16.radarOffShotCount, 1);

  // 5) Su-35S (TKS-2) + X-40 (OMNI-DL) works!
  const rOmni = probeLink('su35', 'x40');
  assert.equal(rOmni.linked, 1);
  assert.equal(rOmni.hasTrack, true);
  assert.equal(rOmni.isFresh, true);
});

test('Individual 3-slot cross-nation wingman selector persists, enforces unlocks, autofits, and spawns authentic aircraft', () => {
  const { ctx, store, ev } = createGameSandbox(true);
  ctx.loadTechTree();

  // Initially only 5 starters are unlocked; locked aircraft must be rejected
  assert.equal(ev(`setWingmanSlot(0, 'su35').ok`), false, 'Locked Su-35S must be rejected');
  assert.equal(ev(`setWingmanSlot(0, 'kf5e').ok`), true, 'Unlocked starter KF-5E must be accepted');
  assert.equal(ev(`setWingmanSlot(1, 'mig21').ok`), true, 'Cross-nation starter MiG-21bis must be accepted');
  assert.equal(ev(`setWingmanSlot(2, 'j7e').ok`), true, 'Cross-nation starter J-7E must be accepted');

  // Verify persistence in localStorage
  assert.ok(store.get('fs_wingman_slots_v1'), 'Wingman slots should persist in localStorage');
  ev('WINGMAN_SLOTS[0] = null; WINGMAN_SLOTS[1] = null; WINGMAN_SLOTS[2] = null;');
  ctx.loadWingmanSlots();
  assert.deepEqual([...ev('WINGMAN_SLOTS.slice()')], ['kf5e', 'mig21', 'j7e']);

  // Unlock all aircraft and configure 3 distinct nations in W1/W2/W3
  ctx.techTreeUnlockAll(false);
  assert.equal(ev(`setWingmanSlot(0, 'su35').ok`), true);
  assert.equal(ev(`setWingmanSlot(1, 'kf21').ok`), true);
  assert.equal(ev(`setWingmanSlot(2, 'j20').ok`), true);

  // Spawn wingmen and verify individual aircraft + authentic weapon types + DL stats for Su-35S player
  const spawned = ev<Array<{ code: string; model: string; slot1: string; slot2: string; customSlot: boolean; dlOk: boolean }>>(`(() => {
    const W = newWorld({ mission: 1, aircraft: 'su35', air: true });
    stepLink(W, 0.1);
    return W.wingmen.map((w) => ({
      code: w.code,
      model: w.model,
      slot1: w.slot1,
      slot2: w.slot2,
      customSlot: !!w.customSlot,
      dlOk: !!(w.dlCompat && w.dlCompat.ok),
    }));
  })()`);

  assert.equal(spawned.length, 3);
  assert.equal(spawned[0].model, 'su35');
  assert.equal(spawned[0].customSlot, true);
  assert.equal(spawned[0].dlOk, true, 'W1 Su-35S shares TKS-2 with Su-35S player');
  assert.equal(spawned[1].model, 'kf21');
  assert.equal(spawned[1].dlOk, false, 'W2 KF-21 (Link-16) is incompatible with Su-35S (TKS-2)');
  assert.equal(spawned[2].model, 'j20');
  assert.equal(spawned[2].dlOk, false, 'W3 J-20 (JIDS) is incompatible with Su-35S (TKS-2)');

  // Mission 3 CAS configureCasWingman preserves custom wingman aircraft/model
  const m3Custom = [...ev<string[]>(`(() => {
    const W = newWorld({ mission: 3, aircraft: 'f16', air: true });
    return W.wingmen.map((w) => w.model);
  })()`)];
  assert.deepEqual(m3Custom, ['su35', 'kf21']);

  // Auto-fit for J-20 fills all 3 slots with JIDS/OMNI compatible jets; F-4E returns ok: false
  const fitJ20 = ev<{ ok: boolean; slots: string[] }>(`autoFitWingmanSlotsForPlayer('j20')`);
  assert.equal(fitJ20.ok, true);
  assert.equal(fitJ20.slots.length, 3);
  for (const sKey of fitJ20.slots) {
    assert.equal(ev(`areDatalinksCompatible('j20', '${sKey}')`), true);
  }
  assert.deepEqual([...ev('WINGMAN_SLOTS.slice()')], [...fitJ20.slots]);

  const fitF4e = ev<{ ok: boolean }>(`autoFitWingmanSlotsForPlayer('f4e')`);
  assert.equal(fitF4e.ok, false, 'DL-incapable F-4E cannot auto-fit DL wingmen');

  // Reset returns all slots to null (AUTO)
  ctx.resetWingmanSlots();
  assert.deepEqual([...ev('WINGMAN_SLOTS.slice()')], [null, null, null]);
});

test('Real-world missile additions and 49-aircraft spec/loadout/radar/MAWS audit', () => {
  const { ev } = createGameSandbox(false);
  const WPN = ev('WPN');
  const WPN_FLAVOR = ev('WPN_FLAVOR');
  const AIRCRAFT = ev('AIRCRAFT');
  const RADAR_PROFILE = ev('RADAR_PROFILE');

  // 6 new historic missiles exist with real-world properties
  for (const k of ['r60m', 'magic2', 'pl5e', 'r3r', 'r530', 'super530d']) {
    assert.ok(WPN[k], `WPN.${k} missing`);
    assert.ok(WPN_FLAVOR[k], `WPN_FLAVOR.${k} missing`);
  }
  // 3rd-gen IR missiles are non-IIR (flare-susceptible)
  for (const k of ['r60m', 'magic2', 'pl5e']) {
    assert.equal(WPN[k].noIir, true, `${k} must have noIir: true`);
    assert.equal(WPN[k].seek, 'IR');
  }
  // New SARH missiles
  for (const k of ['r3r', 'r530', 'super530d']) {
    assert.equal(WPN[k].seek, 'SARH');
  }

  // Real-world aircraft spec & loadout corrections
  assert.equal(RADAR_PROFILE.f15.radar, 'AN/APG-63(V)1', 'F-15C Eagle uses AN/APG-63(V)1 radar');
  assert.equal(!!AIRCRAFT.rafale.maws, true, 'Rafale must have SPECTRA MAWS');

  // Su-27S Flanker-B: no R-77/ARH; slot 2 only carries long-range IR R-27ET (alongside R-27ER + R-73)
  for (const L of AIRCRAFT.su27.loadouts) {
    assert.notEqual(L.aim120Type, 'r77', 'Su-27S must not carry R-77');
    assert.notEqual(L.aim120Type, 'r77m', 'Su-27S must not carry R-77M');
    if ((L.aim120 || 0) > 0) assert.equal(L.aim120Type, 'r27et', 'Su-27S slot 2 must be R-27ET IR');
  }
  // Su-24M carries R-60M self-defense IR
  assert.equal(AIRCRAFT.su24.loadouts[0].aim9Type, 'r60m');
  // Su-25SM3 carries 2x R-73 max on outer pylons
  assert.equal(AIRCRAFT.su25sm3.loadouts[0].aim9, 2);
  assert.equal(AIRCRAFT.su25sm3.loadouts[0].aim9Type, 'r73');
  // FA-50 carries AIM-9M (not AIM-9X)
  assert.equal(AIRCRAFT.fa50.loadouts[0].aim9Type, 'aim9m');
  // F-15K UPG carries AIM-9X + AIM-120D
  assert.equal(AIRCRAFT.f15k_upg.loadouts[0].aim9Type, 'aim9');
  assert.equal(AIRCRAFT.f15k_upg.loadouts[0].aim120Type, 'aim120d');
  // Europe F-35A primary A2A uses AIM-9X + AIM-120 (AIM-120D), secondary supports Meteor
  assert.equal(AIRCRAFT.f35a_eur.loadouts[0].aim9Type, 'aim9');
  assert.ok(['aim120', 'aim120d'].includes(AIRCRAFT.f35a_eur.loadouts[0].aim120Type));
  assert.ok(AIRCRAFT.f35a_eur.loadouts.some((L: any) => L.aim120Type === 'meteor'));
  // 3rd-gen starters carry historic missiles
  assert.equal(AIRCRAFT.mig21.loadouts[0].aim9Type, 'r60m');
  assert.equal(AIRCRAFT.mig21.loadouts[1].aim7Type, 'r3r');
  assert.equal(AIRCRAFT.mirage3.loadouts[0].aim9Type, 'magic2');
  assert.equal(AIRCRAFT.mirage3.loadouts[0].aim7Type, 'r530');
  assert.equal(AIRCRAFT.j7e.loadouts[0].aim9Type, 'pl5e');
});

test('3-tier real-world RWR covers all 49 aircraft and 4-tier enemy AI evasion calibrates accurately', () => {
  const { ev } = createGameSandbox(true);
  const AIRCRAFT = ev('AIRCRAFT');
  const AIRCRAFT_RWR = ev('AIRCRAFT_RWR');

  // Every aircraft has a real-world RWR entry
  for (const k of Object.keys(AIRCRAFT)) {
    const r = AIRCRAFT_RWR[k];
    assert.ok(r, `AIRCRAFT_RWR missing for ${k}`);
    assert.ok(['SPO15', 'WEST_ANALOG', 'DIGITAL'].includes(r.type), `Invalid RWR type ${r.type} for ${k}`);
    assert.ok(r.evasionTier >= 1 && r.evasionTier <= 4, `Invalid evasionTier for ${k}`);
  }

  // Permanent SPO-10/KJ-8602 analog RWR (cannot upgrade to L-150)
  for (const k of ['mig21', 'j7e']) {
    assert.equal(AIRCRAFT_RWR[k].type, 'SPO15');
    assert.equal(AIRCRAFT_RWR[k].permanentAnalog, true);
    assert.equal(ev(`isSpo15Active('${k}')`), true);
  }

  // Western analog CRT RWR (F-4E, KF-5E, Mirage IIIE): generic threat codes, 15° quantization, no MAWS
  for (const k of ['f4e', 'kf5e', 'mirage3']) {
    assert.equal(AIRCRAFT_RWR[k].type, 'WEST_ANALOG');
    assert.equal(AIRCRAFT_RWR[k].noThreatId, true);
    assert.equal(AIRCRAFT_RWR[k].coarseAzDeg, 15);
    assert.equal(ev(`isWestAnalogRwr('${k}')`), true);
  }

  // Verify stepRwr on F-4E outputs generic 'A' code (not '15'/'27'/'35') and suppresses MAWS IR launch warnings
  const rwrProbe = ev<{ codes: string[]; mawsCount: number }>(`(() => {
    const W = newWorld({ mission: 1, aircraft: 'f4e', air: true });
    W.bombers = [];
    const e = mkAc('escort', [0, 5000, 15000], [0, 0, -200], { side: 1, hp: 100, hpMax: 100, radius: 6, code: '35' });
    e.rad = { state: 'STT' };
    W.escorts = [e];
    W.player.pos = [0, 5000, 0];
    W.player.f = [0, 0, 1];
    W.player.u = [0, 1, 0];
    W.player.vel = [0, 0, 260];
    W.missiles.push({
      alive: true, owner: e, tgt: W.player, w: WPN.r73, t: 0.5, radiating: false,
      pos: [0, 5000, 1800], vel: [0, 0, -500], f: [0, 0, -1],
    });
    W.rwrT = 0;
    stepRwr(W, W.player, 0.1);
    const items = W.rwr || [];
    const maws = items.filter((it) => it.maws);
    return { codes: items.filter((it) => !it.missile).map((it) => it.code), mawsCount: maws.length };
  })()`);
  assert.ok(rwrProbe.codes.length > 0, 'F-4E analog RWR should detect locking fighter');
  assert.ok(rwrProbe.codes.every((c) => c === 'A'), `F-4E analog RWR must emit generic 'A' code, got ${rwrProbe.codes}`);
  assert.equal(rwrProbe.mawsCount, 0, 'Western analog RWR must not emit digital MAWS warnings');

  // 4-tier Enemy AI RWR evasion monotonic ordering
  const p1 = ev(`getEnemyRwrEvasionProfile({ side: 1, code: '21' })`);
  const p2 = ev(`getEnemyRwrEvasionProfile({ side: 1, code: '27' })`);
  const p3 = ev(`getEnemyRwrEvasionProfile({ side: 1, code: '16' })`);
  const p4 = ev(`getEnemyRwrEvasionProfile({ side: 1, code: '35' })`);
  const pAce = ev(`getEnemyRwrEvasionProfile({ side: 1, code: '21', ace: true })`);

  assert.equal(p1.tier, 1);
  assert.equal(p2.tier, 2);
  assert.equal(p3.tier, 3);
  assert.equal(p4.tier, 4);
  assert.equal(pAce.tier, 4, 'Named aces/bosses must stay Tier 4 regardless of airframe');

  assert.ok(p1.reactAddSec > p2.reactAddSec && p2.reactAddSec > p3.reactAddSec && p3.reactAddSec > p4.reactAddSec);
  assert.ok(p1.beamErrMul > p2.beamErrMul && p2.beamErrMul > p3.beamErrMul && p3.beamErrMul > p4.beamErrMul);
  assert.ok(p1.detectDistMul < p2.detectDistMul && p2.detectDistMul < p3.detectDistMul && p3.detectDistMul < p4.detectDistMul);
});

test('Cross-nation sharedKey weapon unlocks synchronize automatically at 0 extra KP across nations', () => {
  const { ctx, ev } = createGameSandbox(false);
  ctx.loadTechTree();
  const AIRCRAFT = ev('AIRCRAFT');
  const loadoutsOf = ev('loadoutsOf');

  // Award KP ONLY to USA and unlock AIM-120D (30 KP)
  ctx.awardNationKillPoints('f4e', 30);
  const res120d = ctx.unlockTreeWeapon('us_aim120d');
  assert.equal(res120d.ok, true);
  assert.ok(Array.isArray(res120d.syncedNations));
  assert.ok(res120d.syncedNations.includes('rok'), 'AIM-120D should sync to ROK');
  assert.ok(res120d.syncedNations.includes('eur'), 'AIM-120D should sync to Europe');

  // ROK and Europe KP untouched (0), yet AIM-120D and AIM-120C are unlocked in all 3 nations
  assert.equal(ev('TECH_TREE_STATE.kp.rok'), 0);
  assert.equal(ev('TECH_TREE_STATE.kp.eur'), 0);
  for (const wid of ['us_aim120d', 'kr_aim120d', 'eu_aim120d', 'us_aim120c', 'kr_aim120c', 'eu_aim120c']) {
    assert.equal(ctx.isTreeWeaponUnlocked(wid), true, `${wid} must be auto-unlocked via sharedKey`);
  }

  // ROK F-15K UPG and Europe F-35A immediately receive AIM-120D in loadouts and custom pylons
  const f15kUpgLo = loadoutsOf(AIRCRAFT.f15k_upg, 1)[0];
  assert.equal(f15kUpgLo.aim120Type, 'aim120d');
  const f35EurLo = loadoutsOf(AIRCRAFT.f35a_eur, 1)[0];
  assert.equal(f35EurLo.aim120Type, 'aim120d');

  // Unlocking Meteor (35 KP) in Europe auto-unlocks ROK Meteor
  ctx.awardNationKillPoints('mirage3', 35);
  const resMet = ctx.unlockTreeWeapon('eu_meteor');
  assert.equal(resMet.ok, true);
  assert.equal(ctx.isTreeWeaponUnlocked('kr_meteor'), true);

  // Unlocking JDAM in USA auto-unlocks ROK JDAM and Europe AASM/GBU-32
  ctx.awardNationKillPoints('f4e', 20);
  assert.equal(ctx.unlockTreeWeapon('us_jdam').ok, true);
  assert.equal(ctx.isTreeWeaponUnlocked('kr_jdam'), true);
  assert.equal(ctx.isTreeWeaponUnlocked('eu_aasm'), true);
});

test('All 49 aircraft have dedicated custom pylon schemas, Tech Tree gating, and F-4E M3/gun summary regression fix', () => {
  const { ctx, ev } = createGameSandbox(true);
  ctx.loadTechTree();
  const AIRCRAFT = ev('AIRCRAFT');

  // Verify dedicated station counts for all 14 newly added aircraft (no generic 4-slot fallback)
  const expectedCounts: Record<string, number> = {
    f4e: 11, mig21: 5, su75: 7, mirage3: 5, m2000: 9, f35a_eur: 10, j7e: 5,
    kf5e: 7, fa50: 7, kf16u: 9, f15k: 11, f15k_upg: 11, j10c: 9, j16: 11,
  };
  for (const [k, cnt] of Object.entries(expectedCounts)) {
    const schema = ctx.getPylonSchema(AIRCRAFT[k], 1);
    assert.equal(schema.stations.length, cnt, `${k} custom pylon schema should have ${cnt} stations, got ${schema.stations.length}`);
  }

  // Every single one of the 49 aircraft returns a valid schema (either stations >= 2 or lockedAll fixed-ordnance special variant)
  for (const k of Object.keys(AIRCRAFT)) {
    const schema = ctx.getPylonSchema(AIRCRAFT[k], 1);
    assert.ok(schema && Array.isArray(schema.stations) && (schema.stations.length >= 2 || schema.lockedAll), `${k} must have valid pylon schema`);
  }

  // Screenshot regression test: F-4E in Mission 3 (starter Tech Tree unlocks)
  const f4eM3Schema = ctx.getPylonSchema(AIRCRAFT.f4e, 3);
  const allOptIds = new Set<string>();
  for (const st of f4eM3Schema.stations) {
    for (const o of (st.options || [])) allOptIds.add(o.wpnId);
  }
  assert.equal(allOptIds.has('aim9'), false, 'Locked AIM-9X must NOT appear on F-4E custom pylons');
  assert.equal(allOptIds.has('aim120'), false, 'Locked AIM-120C must NOT appear on F-4E custom pylons');
  assert.equal(allOptIds.has('aim9m'), true, 'Unlocked AIM-9M must appear on F-4E custom pylons');
  assert.equal(allOptIds.has('aim7'), true, 'Unlocked AIM-7M must appear on F-4E custom pylons');
  assert.equal(allOptIds.has('mk83'), true, 'Air-to-ground Mk-83 must appear on F-4E M3 custom pylons');
  assert.equal(allOptIds.has('mk84'), true, 'Air-to-ground Mk-84 must appear on F-4E M3 custom pylons');
  assert.equal(allOptIds.has('hydra70'), true, 'Air-to-ground Hydra-70 must appear on F-4E M3 custom pylons');

  // Preset conversion & compilation for F-4E M3 produces bombs and NO bogus gunPod/hasIepws flags
  const loadoutsOf = ev('loadoutsOf');
  const f4eM3Preset = loadoutsOf(AIRCRAFT.f4e, 3)[0];
  const f4eM3Cfg = ctx.presetToPylonConfig(AIRCRAFT.f4e, f4eM3Preset, 3);
  const compiled = ctx.compilePylonLoadout(AIRCRAFT.f4e, f4eM3Cfg, 3);
  assert.ok(((compiled.bombs || 0) + (compiled.agm || 0) + (compiled.rockets || 0)) > 0, 'F-4E M3 default pylon preset must carry A2G ordnance');
  assert.equal(compiled.gunPod, undefined, 'Built-in gun aircraft (F-4E) must not set gunPod=false');
  assert.equal(compiled.hasIepws, undefined, 'Non-ADFX-02 aircraft must not set hasIepws=false');

  // F-35C (gun-pod aircraft) DOES still initialize gunPod boolean explicitly
  const f35cCompiled = ctx.compilePylonLoadout(AIRCRAFT.f35c, {}, 1);
  assert.equal(f35cCompiled.gunPod, false);
});

test('2-tier era scaling adjusts SAM, AAG, and Naval Fleet profiles by unlocked generation and preserves legacy/training modes', () => {
  const { ctx, ev } = createGameSandbox(false);
  ctx.loadTechTree();

  // 1) Tier 1 (3~4G nation: ROK KF-5E)
  const W1m2 = ctx.newWorld({ mission: 2, aircraft: 'kf5e', air: true });
  assert.equal(W1m2.eraTier, 1);
  const sam1 = ctx.resolveSamProfileForWorld(W1m2);
  const aag1 = ctx.resolveAagProfileForWorld(W1m2);
  const ship1 = ctx.resolveShipProfileForWorld(W1m2);
  assert.equal(sam1.tier, 1);
  assert.equal(aag1.tier, 1);
  assert.equal(ship1.tier, 1);
  assert.ok(sam1.mslSpec.name.includes('SA-6'));
  assert.ok(ship1.shipSamWpn.name.includes('SM-1'));

  const W1m4 = ctx.newWorld({ mission: 4, aircraft: 'kf5e', air: true });
  const m2Sam1 = W1m2.ground.find((g: any) => g.kind === 'sam' && !g.altSam);
  const m4Ship1 = W1m4.ground.find((g: any) => g.kind === 'ship');
  assert.ok(m2Sam1 && m4Ship1);

  // Cached object identity for ship SAM weapon specs (required for countAssignedSams)
  assert.equal(ctx.resolveShipProfileForWorld(W1m4).shipSamWpn, ship1.shipSamWpn);

  // 2) Tier 2 (4.5~5G nation: unlock KF-16U in ROK)
  ctx.awardNationKillPoints('kf5e', 100);
  ctx.unlockTreeAircraft('fa50');
  ctx.unlockTreeAircraft('kf16u');
  const W2m2 = ctx.newWorld({ mission: 2, aircraft: 'kf16u', air: true });
  assert.equal(W2m2.eraTier, 2);
  const sam2 = ctx.resolveSamProfileForWorld(W2m2);
  const aag2 = ctx.resolveAagProfileForWorld(W2m2);
  const ship2 = ctx.resolveShipProfileForWorld(W2m2);
  assert.equal(sam2.tier, 2);
  assert.equal(aag2.tier, 2);
  assert.equal(ship2.tier, 2);
  assert.ok(sam2.mslSpec.name.includes('S-300'));
  assert.ok(ship2.shipSamWpn.name.includes('SM-2ER'));

  // Tier 2 strictly outperforms Tier 1 across SAM, AAG, and Ship defenses
  assert.ok(sam2.searchRange > sam1.searchRange);
  assert.ok(sam2.lockTime < sam1.lockTime);
  assert.ok(sam2.mslSpec.vmax > sam1.mslSpec.vmax);
  assert.ok(sam2.minAGL < sam1.minAGL);
  assert.ok(aag2.range > aag1.range);
  assert.ok(aag2.sigma < aag1.sigma);
  assert.ok(ship2.sam.searchRange > ship1.sam.searchRange);
  assert.ok(ship2.sam.salvo > ship1.sam.salvo);
  assert.ok(ship2.shipSamWpn.vmax > ship1.shipSamWpn.vmax);

  // Spawned M2 SAM and M4 Ship HP reflect Tier 1 vs Tier 2 scaling
  const W2m4 = ctx.newWorld({ mission: 4, aircraft: 'kf16u', air: true });
  const m2Sam2 = W2m2.ground.find((g: any) => g.kind === 'sam' && !g.altSam);
  const m4Ship2 = W2m4.ground.find((g: any) => g.kind === 'ship');
  assert.ok(m2Sam2.hp > m2Sam1.hp, `Tier 2 SAM HP (${m2Sam2.hp}) should exceed Tier 1 (${m2Sam1.hp})`);
  assert.ok(m4Ship2.hp > m4Ship1.hp, `Tier 2 Ship HP (${m4Ship2.hp}) should exceed Tier 1 (${m4Ship1.hp})`);

  // 3) Training mode & legacy (TECH_TREE_CFG.enabled = false) bypass era scaling cleanly
  assert.equal(ctx.resolveSamProfileForWorld({ isTraining: true, eraTier: 1 }), null);
  ev('TECH_TREE_CFG.enabled = false');
  assert.equal(ctx.resolveSamProfileForWorld(W1m2), null);
  assert.equal(ctx.resolveAagProfileForWorld(W1m2), null);
  assert.equal(ctx.resolveShipProfileForWorld(W1m4), null);
});

test('All 106 aircraft define valid 6-class roles, explicit energy profiles, gun ballistics, and authentic system parity', () => {
  const { ev } = createGameSandbox(false);
  const allKeys = ev<string[]>('Object.keys(AIRCRAFT)');
  assert.equal(allKeys.length, 106, 'Should have 106 playable aircraft');

  const validRoles = new Set(['FIGHTER', 'MULTIROLE', 'STRIKE', 'ATTACK', 'BOMBER', 'SPECIAL']);
  for (const k of allKeys) {
    const clsKey = ev<string>(`AIRCRAFT_CLASS[${JSON.stringify(k)}] && AIRCRAFT_CLASS[${JSON.stringify(k)}].cat`);
    assert.ok(validRoles.has(clsKey), `Aircraft ${k} must have valid AIRCRAFT_CLASS.cat, got ${clsKey}`);
    const roleObj = ev<{ id: string; label: string }>(`getAircraftRoleClass(${JSON.stringify(k)})`);
    assert.equal(roleObj.id, clsKey);
    assert.ok(roleObj.label.length > 0);

    const hasEnergy = ev<boolean>(`Boolean(ENERGY_FIGHT_PROFILE[${JSON.stringify(k)}])`);
    assert.equal(hasEnergy, true, `Aircraft ${k} must have explicit ENERGY_FIGHT_PROFILE`);

    const gunInfo = ev<{ gun: number; gunName: string | null; hasSpec: boolean }>(`(() => {
      const a = AIRCRAFT[${JSON.stringify(k)}];
      return {
        gun: a.gun || 0,
        gunName: a.gunName || null,
        hasSpec: !!(a.gunName && GUN_BALLISTICS_SPEC[a.gunName]),
      };
    })()`);
    if (gunInfo.gun > 0 && gunInfo.gunName) {
      assert.equal(gunInfo.hasSpec, true, `Aircraft ${k} gun '${gunInfo.gunName}' must exist in GUN_BALLISTICS_SPEC`);
    }
  }

  // TFR authentic strike/penetrator list (F-15E Strike Eagle has TFR; F-15C Eagle air-superiority fighter does not)
  const expectedTfr = ['su24', 'su34', 'b1b', 'f15e', 'f15ex', 'f15k', 'f15k_upg', 'rafale', 'rafale_f5', 'tornado_ids', 'tornado_gr4', 'x40', 'cfa44', 'pwmk1', 'adfx02'];
  for (const k of expectedTfr) {
    assert.equal(ev(`hasTfrSystem('${k}')`), true, `${k} must support TFR`);
  }
  for (const k of ['f4e', 'f15', 'f16', 'mig21', 'mirage3', 'j7e', 'su25sm3', 'mig31']) {
    assert.equal(ev(`hasTfrSystem('${k}')`), false, `${k} must not have TFR`);
  }

  // Attack aircraft armor & ground effect (+su25sm3)
  for (const k of ['a10', 'ac130', 'su25sm3', 'su24', 'su34']) {
    assert.equal(ev(`isAttackAc('${k}')`), true, `${k} must have ATTACK_AC armor/ground-effect`);
  }
  assert.equal(ev(`isAttackAc('f16')`), false);

  // CCRP bombers & modern strike fighters / SVP-24 attacker (F-15E yes, F-15C no)
  for (const k of ['tu22', 'b1b', 'su24', 'su34', 'f15e', 'f15ex', 'f15k', 'f15k_upg', 'j16', 'su25sm3']) {
    assert.equal(ev(`isCcrpBomberAc('${k}')`), true, `${k} must support CCRP`);
  }
  assert.equal(ev(`isCcrpBomberAc('f15')`), false);
  assert.equal(ev(`isCcrpBomberAc('f4e')`), false);
  assert.equal(ev(`isCcrpBomberAc('mig21')`), false);

  // Authentic TGP pod coverage (F-15E Strike Eagle yes, F-15C Eagle no)
  for (const k of ['a10', 'f15e', 'f15k', 'f15ex', 'su34', 'j16', 'rafale', 'f35c', 'f35a_eur', 'f16v', 'kf16u', 'su25sm3']) {
    assert.equal(ev(`Boolean(AIRCRAFT['${k}'].hasTgp)`), true, `${k} must have TGP`);
    assert.ok(ev<string>(`AIRCRAFT['${k}'].tgpName || ''`).length > 0, `${k} must have real tgpName`);
  }
  assert.equal(ev(`Boolean(AIRCRAFT['f15'].hasTgp)`), false, 'F-15C Eagle must not have strike TGP');

  // Internal bays, zero control lag, B-1B supersonic bonus, and digital FBW RSS
  assert.equal(ev(`STORES.internalAc.includes('f35a_eur')`), true);
  assert.equal(ev(`STORES.internalAc.includes('su75')`), true);
  assert.equal(ev(`hasZeroControlLag('adfx02')`), true);
  assert.equal(ev(`calcSupersonicLaunchBonus('b1b', 375, 5000).mul`), 1.5);
  for (const k of ['f35a_eur', 'kf16u', 'fa50', 'm2000', 'su75', 'j10c', 'j16']) {
    assert.equal(ev(`Boolean(RSS_PROFILE['${k}'])`), true, `FBW jet ${k} must have RSS_PROFILE`);
  }
  for (const k of ['f4e', 'kf5e', 'mig21', 'mirage3', 'j7e', 'a10', 'b1b', 'tu22']) {
    assert.equal(ev(`Boolean(RSS_PROFILE['${k}'])`), false, `Non-RSS airframe ${k} must not have RSS_PROFILE`);
  }
});

test('3-tier Flap system separates FBW AUTO+COMBAT, 3G Manual COMBAT (F-4E/KF-5E), and Standard Flaps', () => {
  const { ev } = createGameSandbox(false);

  // 1) FBW 4~5G fighters get AUTO + COMBAT
  for (const k of ['f16', 'kf16u', 'f15k', 'kf21', 'kf21_b3', 'rafale', 'rafale_f5', 'ef2000', 'm2000', 'j10c', 'j16', 'j20', 'su75', 'f35a_eur', 'adfx02']) {
    assert.equal(ev(`hasAutoFlaps('${k}')`), true, `${k} must have AUTO flaps`);
    assert.equal(ev(`hasCombatFlaps('${k}')`), true, `${k} must have COMBAT flaps`);
  }

  // 2) F-4E & KF-5E: Manual COMBAT only (no AUTO); starts UP in air, cycles UP -> COMBAT -> TAKEOFF -> LANDING
  for (const k of ['f4e', 'kf5e']) {
    assert.equal(ev(`hasAutoFlaps('${k}')`), false, `${k} must NOT have AUTO flaps`);
    assert.equal(ev(`hasCombatFlaps('${k}')`), true, `${k} must have Manual COMBAT flaps`);

    const cycleRes = ev<{ start: string; c1: string; activeC1: string; c2: string; c3: string; c4: string }>(`(() => {
      const W = newWorld({ mission: 1, aircraft: '${k}', air: true });
      const P = W.player;
      const start = P.flapMode;
      cycleFlap(W);
      const c1 = P.flapMode;
      const activeC1 = resolveActiveFlap(W, P);
      cycleFlap(W);
      const c2 = P.flapMode;
      cycleFlap(W);
      const c3 = P.flapMode;
      cycleFlap(W);
      const c4 = P.flapMode;
      return { start, c1, activeC1, c2, c3, c4 };
    })()`);
    assert.equal(cycleRes.start, 'UP', `${k} must start in UP mode`);
    assert.equal(cycleRes.c1, 'COMBAT', `${k} first cycle must enter COMBAT`);
    assert.equal(cycleRes.activeC1, 'COMBAT', `${k} resolveActiveFlap must preserve manual COMBAT`);
    assert.equal(cycleRes.c2, 'TAKEOFF');
    assert.equal(cycleRes.c3, 'LANDING');
    assert.equal(cycleRes.c4, 'UP');
  }

  // 3) Mirage IIIE, MiG-21bis, J-7E, Attackers, Bombers, Interceptors: Standard 3-mode flaps only
  for (const k of ['mirage3', 'mig21', 'j7e', 'su25sm3', 'a10', 'b1b', 'tu22', 'mig31', 'su24']) {
    assert.equal(ev(`hasAutoFlaps('${k}')`), false, `${k} must NOT have AUTO flaps`);
    assert.equal(ev(`hasCombatFlaps('${k}')`), false, `${k} must NOT have COMBAT flaps`);
    const order = ev<string[]>(`getFlapModeOrder('${k}')`);
    assert.deepEqual([...order], ['UP', 'TAKEOFF', 'LANDING']);
  }
});

test('TFR 3D ribbon steers toward tactical map ping (P.kh29Pt) as final destination and signals arrival', () => {
  const { ev } = createGameSandbox(false);

  const res = ev<{
    hasTfr: boolean;
    rightX: number;
    leftX: number;
    destDist: number;
    destBrg: number;
    nearLen: number;
    nearLastDist: number;
    reachedOnArrival: boolean;
    clearedDist: number | null;
  }>(`(() => {
    const W = newWorld({ mission: 1, aircraft: 'rafale', air: true });
    const P = W.player;
    P.tfrOn = true;
    P.pos = [0, terrainH(0, 0) + 120, 0];
    P.f = [0, 0, 1];
    P.r = [1, 0, 0];
    P.u = [0, 1, 0];
    P.vel = [0, 0, 260];
    P.spd = 260;

    // 1) Ping to starboard-ahead (+X = right, +Z = forward)
    P.kh29Pt = [2500, 0, 4500];
    P.tfrDestReached = false;
    updateTfrRibbon(W, P);
    const ribR = P.tfrRibbon;
    const rightX = ribR[ribR.length - 1].center[0];
    const destDist = P.tfrDestDist;
    const destBrg = P.tfrDestBrg;

    // 2) Ping to port-ahead (-X = left, +Z = forward)
    P.kh29Pt = [-2500, 0, 4500];
    P.tfrDestReached = false;
    updateTfrRibbon(W, P);
    const ribL = P.tfrRibbon;
    const leftX = ribL[ribL.length - 1].center[0];

    // 3) Close ping (~900m ahead): ribbon should terminate early near destination
    P.kh29Pt = [0, 0, 900];
    P.tfrDestReached = false;
    updateTfrRibbon(W, P);
    const nearLen = P.tfrRibbon.length;
    const lastNear = P.tfrRibbon[P.tfrRibbon.length - 1].center;
    const nearLastDist = Math.hypot(lastNear[0] - 0, lastNear[2] - 900);

    // 4) Arrival within 450m marks tfrDestReached = true
    P.kh29Pt = [0, 0, 220];
    P.tfrDestReached = false;
    updateTfrRibbon(W, P);
    const reachedOnArrival = !!P.tfrDestReached;

    // 5) Clearing ping resets destination telemetry
    P.kh29Pt = null;
    updateTfrRibbon(W, P);
    const clearedDist = P.tfrDestDist;

    return { hasTfr: !!P.hasTfr, rightX, leftX, destDist, destBrg, nearLen, nearLastDist, reachedOnArrival, clearedDist };
  })()`);

  assert.equal(res.hasTfr, true, 'Rafale must have TFR enabled');
  assert.ok(res.rightX > 250, `Ribbon should curve right toward starboard ping, got endX=${res.rightX}`);
  assert.ok(res.leftX < -250, `Ribbon should curve left toward port ping, got endX=${res.leftX}`);
  assert.ok(res.destDist > 5000 && res.destDist < 5300, `Expected destDist ~5148m, got ${res.destDist}`);
  assert.ok(res.destBrg > 20 && res.destBrg < 40, `Expected starboard-ahead bearing ~29deg, got ${res.destBrg}`);
  assert.ok(res.nearLen < 12, `Close destination ribbon should terminate early, got len=${res.nearLen}`);
  assert.ok(res.nearLastDist < 300, `Final ribbon node should snap near destination, got dist=${res.nearLastDist}`);
  assert.equal(res.reachedOnArrival, true, 'Approaching within 450m must trigger tfrDestReached');
  assert.equal(res.clearedDist, null, 'Clearing ping must clear tfrDestDist');
});

test('All 49 aircraft inspectable weapons, guns, missiles, and pods have complete rule-compliant WPN_FLAVOR entries', () => {
  const { ev } = createGameSandbox(true);

  const audit = ev<{
    missing: string[];
    thin: string[];
    hasOuterParens: string[];
    inspectedCount: number;
  }>(`(() => {
    const inspectedKeys = new Set();
    for (const mode of ['legacy', 'locked', 'all_unlocked']) {
      if (mode === 'legacy') { TECH_TREE_CFG.enabled = false; }
      else if (mode === 'locked') { TECH_TREE_CFG.enabled = true; loadTechTree(); }
      else { TECH_TREE_CFG.enabled = true; techTreeUnlockAll(false); }

      for (const ac of Object.values(AIRCRAFT)) {
        const allLs = [...(ac.loadouts || [])];
        if (typeof getAircraftLoadouts === 'function') {
          for (const m of [1, 2, 3, 4, 5, 5.5, 6, 7, 8, 9, 10, 11, 12, 13]) {
            const ml = getAircraftLoadouts(ac, m);
            if (Array.isArray(ml)) allLs.push(...ml);
          }
        }
        for (const L of allLs) {
          if (!L) continue;
          const resolved = (typeof resolveLoadoutForTechTree === 'function' && TECH_TREE_CFG.enabled)
            ? resolveLoadoutForTechTree(ac, L).loadout
            : L;
          for (const it of getLoadoutWeaponsForInspect(ac, resolved)) {
            if (it && it.key) inspectedKeys.add(it.key);
          }
        }
        if (ac.gun > 0 && ac.gunName) inspectedKeys.add(ac.gunName);
        if (ac.hasTgp && ac.tgpName) inspectedKeys.add(ac.tgpName);
        if (typeof ashmName === 'function') inspectedKeys.add(ashmName(ac));
      }
    }

    const missing = [];
    for (const k of inspectedKeys) {
      if (!WPN_FLAVOR[k]) missing.push(k);
    }

    const thin = [];
    const hasOuterParens = [];
    const seenObj = new Set();
    const stripCorner = (s) => String(s || '').replace(/「[^」]*」/g, '');
    for (const [k, wf] of Object.entries(WPN_FLAVOR)) {
      if (!wf || seenObj.has(wf)) continue;
      seenObj.add(wf);
      const lines = Array.isArray(wf.lines) ? wf.lines : [];
      if (!wf.title || !wf.sub || lines.length < 5) {
        thin.push(k + ' (lines=' + lines.length + ')');
      }
      const lineParens = lines.reduce((acc, l) => {
        const m = stripCorner(l).match(/\\([^()]*\\)/g);
        return acc + (m ? m.length : 0);
      }, 0);
      if (/[()]/.test(stripCorner(wf.title)) || /[()]/.test(stripCorner(wf.sub)) || lineParens > 2) {
        hasOuterParens.push(k + ':' + lineParens);
      }
    }
    return { missing, thin, hasOuterParens, inspectedCount: inspectedKeys.size };
  })()`);

  assert.ok(audit.inspectedCount >= 75, `Should inspect at least 75 distinct weapon keys, got ${audit.inspectedCount}`);
  assert.deepEqual([...audit.missing], [], `Missing WPN_FLAVOR keys: ${audit.missing.join(', ')}`);
  assert.deepEqual([...audit.thin], [], `Thin (<5 lines) WPN_FLAVOR entries: ${audit.thin.join(', ')}`);
  assert.deepEqual([...audit.hasOuterParens], [], `WPN_FLAVOR entries exceeding parenthesis policy: ${audit.hasOuterParens.join(', ')}`);
});

test('Twin-engine independent AB, asymmetric yaw/heat, and zero-thrust fuel/TVC physics', () => {
  const { ev } = createGameSandbox(false);
  const res = ev(`(() => {
    const W = newWorld({ mission: 1, aircraft: 'f15', air: true });
    const P = W.player;
    P.onGround = false; P.gear = false;
    P.pos = [0, 3000, 0]; P.vel = [0, 0, 260];
    P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0];
    P.thr = 1.0; P.fcs = false;
    const sys = initSubsystems(P);
    // 좌측 엔진만 80% 손상, 우측 엔진은 0% 정상
    addSubsysDmg(W, P, 'engL', sys.engL.max * 0.80);
    toggleAb(W);
    const toggleAfterOneDmg = P.abToggle;
    const fuelBefore = P.fuel;
    stepPlayer(W, P, { pitch: 0, roll: 0, yaw: 0, brake: false, thr: 1.0 }, 0.05);
    const oneSideAb = {
      ab: P.ab, abL: P.abL, abR: P.abR,
      heat: P.heat, fuelBurned: fuelBefore - P.fuel,
      wyAb: P.w ? P.w[1] : 0,
    };

    // 우측 엔진까지 80% 손상되면 AB 완전 차단
    addSubsysDmg(W, P, 'engR', sys.engR.max * 0.80);
    stepPlayer(W, P, { pitch: 0, roll: 0, yaw: 0, brake: false, thr: 1.0 }, 0.05);
    const bothDmgAb = { ab: P.ab, abL: P.abL, abR: P.abR, abToggle: P.abToggle };
    toggleAb(W);
    const toggleRejected = P.abToggle;

    // 양쪽 엔진 모두 완파 시 연소 0, 열원 냉각(0.22), TVC 공짜 양력 차단 검증 (Su-35S TVC 기체)
    const W2 = newWorld({ mission: 1, aircraft: 'su35', air: true });
    const P2 = W2.player;
    P2.onGround = false; P2.gear = false;
    P2.pos = [0, 3000, 0]; P2.vel = [0, 0, 50];
    P2.f = [0, 0, 1]; P2.r = [1, 0, 0]; P2.u = [0, 1, 0];
    P2.thr = 1.0; P2.tvcToggle = true; P2.tvcOn = true;
    const sys2 = initSubsystems(P2);
    addSubsysDmg(W2, P2, 'engL', sys2.engL.max);
    addSubsysDmg(W2, P2, 'engR', sys2.engR.max);
    const f2Before = P2.fuel;
    stepPlayer(W2, P2, { pitch: 1.0, roll: 0, yaw: 0, brake: false, thr: 1.0 }, 0.05);
    const deadEng = {
      fuelBurned: f2Before - P2.fuel,
      heat: P2.heat,
      gWithDeadTvc: P2.G,
    };

    return { toggleAfterOneDmg, oneSideAb, bothDmgAb, toggleRejected, deadEng };
  })()`);

  assert.equal(res.toggleAfterOneDmg, true, 'Twin-engine aircraft with only L-ENG at 80% should allow AB toggle');
  assert.equal(res.oneSideAb.ab, true);
  assert.equal(res.oneSideAb.abL, false, 'Damaged L-ENG (>=60%) must not ignite AB');
  assert.equal(res.oneSideAb.abR, true, 'Healthy R-ENG must ignite AB independently');
  assert.ok(res.oneSideAb.heat > 1.2 && res.oneSideAb.heat < 2.0, `Asymmetric single-AB heat should be intermediate, got ${res.oneSideAb.heat}`);
  assert.ok(res.oneSideAb.fuelBurned > 0);
  assert.equal(res.bothDmgAb.ab, false);
  assert.equal(res.bothDmgAb.abToggle, false);
  assert.equal(res.toggleRejected, false, 'toggleAb should reject immediately when both engines >=60% damaged');
  assert.equal(res.deadEng.fuelBurned, 0, 'Flameout (both engines dead) must not consume fuel');
  assert.ok(res.deadEng.heat <= 0.25, `Flameout heat should cool down to <=0.25, got ${res.deadEng.heat}`);
  assert.ok(res.deadEng.gWithDeadTvc < 2.0, `Dead engines must not generate artificial 7G TVC lift at 50m/s, got ${res.deadEng.gWithDeadTvc}G`);
});

test('49-aircraft single-engine (14), lifting-body, AESA radar profile, wing store loss, failure guards & 50% repair revive', () => {
  const { ev } = createGameSandbox(false);
  const res = ev(`(() => {
    const expectedSingle = ['f16', 'f16v', 'kf16u', 'f35c', 'f35b', 'f35c_nuke', 'f35a_eur', 'fa50', 'j10c', 'mig21', 'j7e', 'su75', 'mirage3', 'm2000'];
    const singleOk = expectedSingle.every((k) => isSingleEngineAc(k));
    const twinOk = ['f15', 'f15k', 'f15k_upg', 'su35', 'kf21', 'f4e', 'rafale', 'j16'].every((k) => !isSingleEngineAc(k));
    const liftOk = ['f15k', 'f15k_upg', 'j16', 'su34', 'j20', 'kf21', 'kf21_b2', 'kf21_b3'].every((k) => isLiftingBodyAc(k));

    // AESA 판정이 RADAR_PROFILE.gen과 일치하는지 검증
    const aesaMismatch = [];
    for (const [k, ac] of Object.entries(AIRCRAFT)) {
      if (ac.noRadar) continue;
      const prof = getRadarProfile(ac);
      if (prof && prof.gen && isAesaRadarAc(ac) !== (prof.gen === 'AESA')) {
        aesaMismatch.push(k + ':' + prof.gen);
      }
    }

    // 주익 절단 시 좌측 외부 파일런만 소실, 우측·중앙선·내부 무장창 보존 검증
    const W = newWorld({ mission: 1, aircraft: 'f15', air: true });
    const P = W.player;
    P.st.aim9 = 4; P.st.aim120 = 4; P.st.bomb = 2;
    P.hasDropTank = true; P.dropTankCount = 2; P.extFuel = 4000;
    P.pylonItems = [
      { stationId: 'L1', arm: -0.7, zone: 'external', cat: 'ir', wpnId: 'aim9', qty: 2, unitLb: 190 },
      { stationId: 'R1', arm:  0.7, zone: 'external', cat: 'ir', wpnId: 'aim9', qty: 2, unitLb: 190 },
      { stationId: 'C1', arm:  0.0, zone: 'external', cat: 'bomb', wpnId: 'mk83', qty: 2, unitLb: 1000 },
      { stationId: 'I1', arm: -0.2, zone: 'internal', cat: 'arh', wpnId: 'aim120', qty: 4, unitLb: 350 },
      { stationId: 'LT', arm: -0.4, zone: 'external', cat: 'droptank', wpnId: 'droptank', qty: 1, unitLb: 2240 },
      { stationId: 'RT', arm:  0.4, zone: 'external', cat: 'droptank', wpnId: 'droptank', qty: 1, unitLb: 2240 },
    ];
    const sys = initSubsystems(P);
    addSubsysDmg(W, P, 'wingL', sys.wingL.max);
    const afterWingSever = {
      aim9: P.st.aim9, aim120: P.st.aim120, bomb: P.st.bomb,
      extFuel: P.extFuel, dropTankCount: P.dropTankCount,
    };

    // TFR/FCS 완파 가드 및 2단계 수리 50% 복구 임계치 검증
    P.tfrOn = true;
    addSubsysDmg(W, P, 'radome', sys.radome.max);
    stepPlayer(W, P, { pitch: 0, roll: 0, yaw: 0, brake: false, thr: 0.7 }, 0.05);
    const tfrAutoOffOnRadome = P.tfrOn;
    toggleTfrMode(W);
    const tfrBlockedOnRadome = P.tfrOn;

    addSubsysDmg(W, P, 'computer', sys.computer.max);
    toggleFcs(W);
    const fcsBlockedOnCompDead = P.fcs;

    // 지상 정지 2단계 수리: 0.2초 후엔 여전히 dead(비복구), 50% 미만 도달 후 dead=false
    P.onGround = true; P.pos = [0, terrainH(0, 0) + P.ac.gearH, 0]; P.vel = [0, 0, 0];
    sys.rearmDone = true;
    stepResupply(W, P, 0.2);
    const stillDeadEarly = sys.radome.dead;
    stepResupply(W, P, 1.5);
    const revivedBelowHalf = !sys.radome.dead && sys.radome.ratio < 0.5;

    return {
      singleOk, twinOk, liftOk, aesaMismatch,
      afterWingSever, tfrAutoOffOnRadome, tfrBlockedOnRadome, fcsBlockedOnCompDead,
      stillDeadEarly, revivedBelowHalf,
    };
  })()`);

  assert.equal(res.singleOk, true, 'All 14 single-engine aircraft must be recognized');
  assert.equal(res.twinOk, true, 'Twin-engine aircraft must not be marked single-engine');
  assert.equal(res.liftOk, true, 'Expanded lifting-body aircraft must be recognized');
  assert.deepEqual([...res.aesaMismatch], [], `isAesaRadarAc mismatches: ${res.aesaMismatch.join(', ')}`);
  assert.equal(res.afterWingSever.aim9, 2, 'Left external AIM-9 x2 must be lost on left wing sever');
  assert.equal(res.afterWingSever.aim120, 4, 'Internal bay AIM-120 must be preserved on wing sever');
  assert.equal(res.afterWingSever.bomb, 2, 'Centerline bombs must be preserved on wing sever');
  assert.equal(res.afterWingSever.extFuel, 2000, 'Left drop tank fuel must be lost on left wing sever');
  assert.equal(res.tfrAutoOffOnRadome, false, 'Active TFR must disengage when radome is destroyed');
  assert.equal(res.tfrBlockedOnRadome, false, 'TFR toggle must be blocked when radome is destroyed');
  assert.equal(res.fcsBlockedOnCompDead, false, 'FCS toggle must be blocked when computer is destroyed');
  assert.equal(res.stillDeadEarly, true, 'Destroyed part must remain dead after 0.2s of repair');
  assert.equal(res.revivedBelowHalf, true, 'Destroyed part should revive once repaired below 50% damage');
});

test('Close-range soft gun aim assist activates strictly within lead range & ±4.2° cone with partial pull', () => {
  const { ev } = createGameSandbox(false);
  const res = ev(`(() => {
    const W = newWorld({ mission: 1, aircraft: 'f15', air: true });
    const P = W.player;
    P.onGround = false; P.gear = false; P.wsel = 4;
    P.pos = [0, 3000, 0]; P.vel = [0, 0, 220];
    P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0];

    const tgt = {
      id: 9991, kind: 'escort', side: 1, alive: true, radius: 7,
      pos: [0, 3000, 1000], vel: [0, 0, 220], f: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0],
    };
    W.escorts = [tgt];
    P.radar.tgt = tgt.id;
    P.radar.sttSet = [tgt.id];
    P.radar.tracks[tgt.id] = { e: tgt, age: 0, pos: tgt.pos.slice(), vel: tgt.vel.slice(), tws: true };

    // 1) 기수가 리드 지점에서 ~2.0° 벗어난 근거리(1,000m): 소프트 보정 활성 (부분 편향, <= 2.4°)
    const s0 = gunLeadSolution(W, P);
    const rad2 = 2.0 * Math.PI / 180;
    P.f = V.norm(V.add(V.mul(s0.dir, Math.cos(rad2)), V.mul(P.r, Math.sin(rad2))));
    const aNear = calcPlayerGunAimAssist(W, P);
    const errBefore = V.angle(P.f, s0.dir) * 180 / Math.PI;
    const errAfter = aNear && aNear.dir ? V.angle(aNear.dir, s0.dir) * 180 / Math.PI : 99;

    // 2) 기수가 리드 지점에서 6.0° 벗어남: 포착 원뿔(4.2°) 밖이므로 보정 비활성
    const rad6 = 6.0 * Math.PI / 180;
    P.f = V.norm(V.add(V.mul(s0.dir, Math.cos(rad6)), V.mul(P.r, Math.sin(rad6))));
    const aFarAngle = calcPlayerGunAimAssist(W, P);

    // 3) 표적이 사거리(2,000m) 밖 3,500m: 보정 완전 비활성 (null)
    tgt.pos = [0, 3000, 3500];
    P.radar.tracks[tgt.id].pos = tgt.pos.slice();
    P.f = [0, 0, 1];
    const aOutOfRange = calcPlayerGunAimAssist(W, P);

    return {
      nearActive: !!(aNear && aNear.active),
      deflectDeg: aNear ? aNear.deflectDeg : 0,
      errBefore, errAfter,
      farAngleActive: !!(aFarAngle && aFarAngle.active),
      outOfRange: aOutOfRange,
    };
  })()`);

  assert.equal(res.nearActive, true, 'Gun soft aim assist should activate within 2° error at 1000m');
  assert.ok(res.deflectDeg > 0.3 && res.deflectDeg <= 2.4, `Deflection should be gentle partial pull (0.3°..2.4°), got ${res.deflectDeg.toFixed(2)}°`);
  assert.ok(res.errAfter > 0.2 && res.errAfter < res.errBefore, `Assist should partially reduce error without 100% hard lock (${res.errBefore.toFixed(2)}° -> ${res.errAfter.toFixed(2)}°)`);
  assert.equal(res.farAngleActive, false, 'Assist must not activate outside ±4.2° cone');
  assert.equal(res.outOfRange, null, 'Assist must not activate beyond gun lead range');
});

test('Part A: Flown-aircraft matching, per-wave stealth <=1 & non-stealth/KF-21 family <=2 caps, 4-tier+gen-gap KP & Mission Clear Bonus', () => {
  const { ctx, ev } = createGameSandbox(false);
  ctx.loadTechTree();
  const AIRCRAFT = ev('AIRCRAFT');
  const ENEMY_TYPES = ev('ENEMY_TYPES');

  ctx.awardNationKillPoints('kf5e', 800);
  for (const k of ['fa50', 'kf16u', 'f15k', 'kf21', 'kf21_b2', 'kf21_b3']) {
    assert.equal(ctx.unlockTreeAircraft(k).ok, true);
  }
  const winF15k = ctx.getNationGenerationWindow('f15k');
  assert.equal(winF15k.playerGenIdx, 2);
  assert.equal(winF15k.minEnemyIdx, 0);
  assert.equal(winF15k.maxEnemyIdx, 3);

  for (const acKey of ['f15k', 'kf21_b3']) {
    for (let trial = 0; trial < 15; trial++) {
      const W = ctx.newWorld({ mission: 5, aircraft: acKey, air: true });
      const counts: Record<string, number> = {};
      let stealthCnt = 0;
      let kf21FamCnt = 0;
      for (const e of W.escorts) {
        const et = ENEMY_TYPES[e.code];
        assert.ok(et, `Unknown enemy code ${e.code}`);
        counts[e.code] = (counts[e.code] || 0) + 1;
        if (et.genIdx === 3 || et.stealth || e.stealthLock > 0) stealthCnt++;
        if (/^kf21/i.test(e.code)) kf21FamCnt++;
      }
      const maxStealthAllowed = acKey === 'f15k' ? 1 : 2;
      assert.ok(stealthCnt <= maxStealthAllowed, `[${acKey} trial ${trial}] Stealth fighters in wave must be <=${maxStealthAllowed}, got ${stealthCnt}`);
      assert.ok(kf21FamCnt <= 2, `[${acKey} trial ${trial}] KF-21 family in wave must be <=2, got ${kf21FamCnt}`);
      for (const [code, cnt] of Object.entries(counts)) {
        assert.ok(cnt <= 2, `[${acKey} trial ${trial}] Identical aircraft ${code} must be <=2, got ${cnt}`);
      }
    }
  }

  // Ground & Naval targets: unaffected by gen-gap
  assert.equal(ctx.calcTargetKpReward({ kind: 'aag' }, AIRCRAFT.f4e).kp, 1);
  assert.equal(ctx.calcTargetKpReward({ kind: 'apc' }, AIRCRAFT.f22).kp, 1);
  assert.equal(ctx.calcTargetKpReward({ kind: 'tank' }, AIRCRAFT.f4e).kp, 2);
  assert.equal(ctx.calcTargetKpReward({ kind: 'sam' }, AIRCRAFT.f22).kp, 2);
  assert.equal(ctx.calcTargetKpReward({ kind: 'ship' }, AIRCRAFT.f4e).kp, 4);
  assert.equal(ctx.calcTargetKpReward({ isSubPart: true, partType: 'cannonCore' }, AIRCRAFT.f22).kp, 6);

  // Air-to-air uptier: F-4E (3.0) kills F-15K (4.5) => base 2 + ceil(4.5 - 3.0)=+2 => 4 KP
  const upRes = ctx.calcTargetKpReward({ kind: 'escort', code: 'f15k' }, AIRCRAFT.f4e);
  assert.equal(upRes.baseKp, 2);
  assert.equal(upRes.genDelta, 2);
  assert.equal(upRes.kp, 4);

  // Air-to-air downtier: F-22A (5.0) kills MiG-21 (3.0) => base 1 + ceil(3.0 - 5.0)=-2 => clamped 1 KP
  const dnRes = ctx.calcTargetKpReward({ kind: 'escort', code: '21' }, AIRCRAFT.f22);
  assert.equal(dnRes.baseKp, 1);
  assert.equal(dnRes.genDelta, -2);
  assert.equal(dnRes.kp, 1);

  // Flight lead = base 4 KP; Fictional 6G boss (X-40) vs 4.5G F-15K => base 6 + ceil(6.0 - 4.5)=+2 => 8 KP
  const leadRes = ctx.calcTargetKpReward({ kind: 'escort', code: '16', isFlightLead: true }, AIRCRAFT.f16);
  assert.equal(leadRes.baseKp, 4);
  assert.equal(leadRes.kp, 4);
  const boss6Res = ctx.calcTargetKpReward({ kind: 'escort', ace: 'x40', isX40: true }, AIRCRAFT.f15k);
  assert.equal(boss6Res.baseKp, 6);
  assert.equal(boss6Res.genDelta, 2);
  assert.equal(boss6Res.kp, 8);

  // Mission Clear Bonus KP: M1-3 = +10, M4-6 (incl. 5.5/5.6/6.5) = +14, SP1-6 = +20, Training/Arena = 0
  assert.equal(ctx.getMissionClearKpBonus({ mission: 1 }), 10);
  assert.equal(ctx.getMissionClearKpBonus({ mission: 4 }), 14);
  assert.equal(ctx.getMissionClearKpBonus({ mission: 9 }), 20);
  assert.equal(ctx.getMissionClearKpBonus({ mission: 1, isTraining: true }), 0);
  assert.equal(ctx.getMissionClearKpBonus({ mission: 1, isArena: true }), 0);
});

test('Part B: Per-aircraft radar detection/lock range, FOV, lookDown, stealthDetMul, LPI & noTws enforcement', () => {
  const { ev } = createGameSandbox(false);
  const AIRCRAFT = ev('AIRCRAFT');
  const RADAR_PROFILE = ev('RADAR_PROFILE');

  for (const k of Object.keys(AIRCRAFT)) {
    const p = RADAR_PROFILE[k];
    assert.ok(p, `RADAR_PROFILE missing for ${k}`);
    assert.equal(typeof p.detRangeM, 'number', `${k} missing detRangeM`);
    assert.equal(typeof p.lockRangeM, 'number', `${k} missing lockRangeM`);
    assert.equal(typeof p.fovDeg, 'number', `${k} missing fovDeg`);
    assert.equal(typeof p.lookDownMul, 'number', `${k} missing lookDownMul`);
    assert.equal(typeof p.stealthDetMul, 'number', `${k} missing stealthDetMul`);
    if (!AIRCRAFT[k].noRadar) {
      assert.ok(p.detRangeM >= 25000, `${k} detRangeM too small`);
      assert.ok(p.lockRangeM > 0 && p.lockRangeM <= p.detRangeM, `${k} lockRangeM must be <= detRangeM`);
    }
  }

  assert.equal(RADAR_PROFILE.j7e.noTws, true);
  assert.equal(RADAR_PROFILE.j7e.lockRangeM, 18000);
  assert.equal(RADAR_PROFILE.mig31.detRangeM, 165000);
  assert.equal(RADAR_PROFILE.pakdp.detRangeM, 195000);
  assert.equal(RADAR_PROFILE.f22.lpi, true);
  assert.equal(RADAR_PROFILE.f47.lpi, true);

  const probe = ev<{ canLock25km: boolean; canLock14km: boolean }>(`(() => {
    const W = newWorld({ mission: 1, aircraft: 'j7e', air: true });
    const P = W.player;
    P.pos = [0, 5000, 0]; P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.vel = [0, 0, 260];
    const farE = mkAc('escort', [0, 5000, 25000], [0, 0, -200], { side: 1, hp: 100, hpMax: 100, radius: 6, code: '16' });
    W.escorts = [farE]; W.bombers = [];
    stepRadar(W, P, 0.1);
    P.radar.tgt = farE.id;
    toggleStt(W);
    const canLock25km = P.radar.sttSet.includes(farE.id);

    farE.pos = [0, 5000, 14000];
    stepRadar(W, P, 0.1);
    P.radar.tgt = farE.id;
    toggleStt(W);
    const canLock14km = P.radar.sttSet.includes(farE.id);
    return { canLock25km, canLock14km };
  })()`);
  assert.equal(probe.canLock25km, false, 'J-7E must not STT-lock beyond its 18km lockRangeM');
  assert.equal(probe.canLock14km, true, 'J-7E should STT-lock within its 18km lockRangeM');
});

test('Part C: Gun RoF & role DPS audit, Magic 2 rework, F-15K exclusive SLAM-ER (MITL max 2 retargets, manual PIP) vs TAURUS', () => {
  const { ev } = createGameSandbox(false);
  const AIRCRAFT = ev('AIRCRAFT');
  const WPN = ev('WPN');
  const SLAM_ER = ev('SLAM_ER');
  const TAURUS = ev('TAURUS');

  assert.equal(AIRCRAFT.fa50.gunRate, 50);
  assert.equal(AIRCRAFT.fa50.gunDmg, 12);
  assert.equal(AIRCRAFT.m2000.gunRate, 60);
  assert.equal(AIRCRAFT.j10c.gunRate, 55);
  assert.equal(AIRCRAFT.j7e.gunRate, 15);
  assert.equal(AIRCRAFT.f4e.gunRate * AIRCRAFT.f4e.gunDmg, 700);
  assert.equal(AIRCRAFT.f35a_eur.gunRate, AIRCRAFT.f35c.gunRate);
  assert.equal(AIRCRAFT.f35a_eur.gunDmg, AIRCRAFT.f35c.gunDmg);

  assert.equal(WPN.magic2.irccm && WPN.magic2.irccm.type, 'GATEWIDTH');
  assert.equal(WPN.magic2.burn, 2.2);
  assert.equal(WPN.magic2.gmax, 50);
  assert.ok(WPN.magic2.lockRangeMul <= 0.72);

  const WEAPON_ARMOR_MATCHUP = ev('WEAPON_ARMOR_MATCHUP');
  assert.ok(SLAM_ER.radius > TAURUS.radius, 'SLAM-ER must have wider splash radius than TAURUS');
  assert.ok(WEAPON_ARMOR_MATCHUP.slamer.SOFT > WEAPON_ARMOR_MATCHUP.taurus.SOFT, 'SLAM-ER must outperform TAURUS vs soft/multi targets');
  assert.ok(WEAPON_ARMOR_MATCHUP.taurus.FORTIFIED > WEAPON_ARMOR_MATCHUP.slamer.FORTIFIED, 'TAURUS must outperform SLAM-ER vs fortified bunkers');
  assert.ok(TAURUS.life > SLAM_ER.life, 'TAURUS must outrange SLAM-ER');

  // Verify real-world TAURUS placement, KF-21 Cheonryong exclusivity, and F-15K SLAM-ER exclusivity via actual loadouts
  const hasLoadoutField = (k: string, field: string) => ev<boolean>(`(() => {
    const ac = AIRCRAFT[${JSON.stringify(k)}];
    const all = [...(ac.loadouts || []), ...(ac.loadouts2 || []), ...(ac.loadouts3 || []), ...(ac.loadouts4 || [])];
    return all.some((L) => L && L[${JSON.stringify(field)}] > 0);
  })()`);
  assert.equal(hasLoadoutField('f15k', 'taurus'), true);
  assert.equal(hasLoadoutField('f15k_upg', 'taurus'), true);
  assert.equal(hasLoadoutField('ef2000', 'taurus'), true);
  assert.equal(hasLoadoutField('gcap', 'taurus'), true);
  assert.equal(hasLoadoutField('kf21', 'taurus'), false);
  assert.equal(hasLoadoutField('kf21_b2', 'taurus'), false);
  assert.equal(hasLoadoutField('kf21_b3', 'taurus'), false);
  assert.equal(hasLoadoutField('kf21_b2', 'cheonryong') || hasLoadoutField('kf21_b3', 'cheonryong'), true);
  assert.equal(hasLoadoutField('f15k', 'slamer'), true);
  assert.equal(hasLoadoutField('f15k_upg', 'slamer'), true);
  assert.equal(hasLoadoutField('f15', 'slamer'), false);
  assert.equal(hasLoadoutField('kf21_b3', 'slamer'), false);

  const mitl = ev<{
    launched: boolean;
    isSlamEr: boolean;
    noAutoLock: boolean;
    wp1X: number;
    wp2X: number;
    wp3X: number;
    retargetUsed: number;
  }>(`(() => {
    const W = newWorld({ mission: 2, aircraft: 'f15k', air: true });
    const P = W.player;
    P.st.kh29 = 2; P.hasSlamEr = true;
    P.kh29Pt = [0, terrainH(0, 20000), 20000];
    fireKh29(W, P);
    const m = W.kh29s[0];
    if (!m) return { launched: false, isSlamEr: false, noAutoLock: false, wp1X: 0, wp2X: 0, wp3X: 0, retargetUsed: 0 };
    retargetInFlightSlamEr(W, [1500, 0, 22000]);
    const wp1X = m.waypoint[0];
    retargetInFlightSlamEr(W, [-1500, 0, 24000]);
    const wp2X = m.waypoint[0];
    retargetInFlightSlamEr(W, [3000, 0, 26000]);
    const wp3X = m.waypoint[0];
    return {
      launched: true,
      isSlamEr: !!m.isSlamEr,
      noAutoLock: !!m.noAutoLock,
      wp1X, wp2X, wp3X,
      retargetUsed: m.retargetUsed,
    };
  })()`);
  assert.equal(mitl.launched, true, 'F-15K must launch SLAM-ER into W.kh29s');
  assert.equal(mitl.isSlamEr, true);
  assert.equal(mitl.noAutoLock, true, 'SLAM-ER must require manual optical PIP lock (no auto-dive)');
  assert.equal(mitl.wp1X, 1500, '1st in-flight SLAM-ER retarget must update waypoint');
  assert.equal(mitl.wp2X, -1500, '2nd in-flight SLAM-ER retarget must update waypoint');
  assert.equal(mitl.wp3X, -1500, '3rd in-flight SLAM-ER retarget must be rejected and keep prior waypoint');
  assert.equal(mitl.retargetUsed, 2);
});

test('Part D: All fictional aircraft are 6th-gen (6.0), 9 real-world 6G aircraft exist (USA/CHN/RUS/EUR x2 + ROK x1)', () => {
  const { ctx, ev } = createGameSandbox(false);
  const AIRCRAFT = ev('AIRCRAFT');
  const TECH_TREE_AIRCRAFT = ev('TECH_TREE_AIRCRAFT');
  const WPN = ev('WPN');

  for (const k of ['x40', 'cfa44', 'pwmk1', 'adfx02']) {
    assert.equal(TECH_TREE_AIRCRAFT[k].gen, '6', `${k} must be 6th-gen`);
    assert.equal(TECH_TREE_AIRCRAFT[k].genIdx, 4, `${k} must have genIdx 4`);
    assert.equal(ctx.getAircraftGenNum(k), 6.0, `${k} must have genNum 6.0`);
  }

  const real6g: Record<string, string> = {
    f47: 'usa', faxx: 'usa',
    j50: 'chn', j36: 'chn',
    pakdp: 'rus', pakda: 'rus',
    gcap: 'eur', fcas: 'eur',
    kfxx: 'rok',
  };
  for (const [k, nat] of Object.entries(real6g)) {
    assert.ok(AIRCRAFT[k], `AIRCRAFT.${k} must exist`);
    assert.equal(TECH_TREE_AIRCRAFT[k].nation, nat);
    assert.equal(TECH_TREE_AIRCRAFT[k].gen, '6');
    assert.equal(TECH_TREE_AIRCRAFT[k].genIdx, 4);
    assert.equal(ctx.getAircraftGenNum(k), 6.0);
  }
  assert.ok(WPN.aim260, 'WPN.aim260 (AIM-260 JATM) must exist');
  assert.equal(AIRCRAFT.f47.loadouts[0].aim120Type, 'aim260');

  const rok6g = Object.values(TECH_TREE_AIRCRAFT).filter((n: any) => n.nation === 'rok' && (n.gen === '6' || n.genIdx >= 4));
  assert.equal(rok6g.length, 1, 'ROK must have exactly 1 6th-gen aircraft (KF-XX)');
  assert.equal((rok6g[0] as any).key, 'kfxx');
});

test('Su-47 Berkut: Russia 4.5G fighter chain (Su-33->Su-47->Su-75->PAK-DP), internal bay kept, NO stealth, 3D model & WPN_FLAVOR', () => {
  const { ctx, ev } = createGameSandbox(true);
  const AIRCRAFT = ev('AIRCRAFT');
  const TECH_TREE_AIRCRAFT = ev('TECH_TREE_AIRCRAFT');
  const STORES = ev('STORES');
  const MODELS = ev('MODELS');
  const SEL_COL = ev('SEL_COL');
  const RADAR_PROFILE = ev('RADAR_PROFILE');
  const WPN_FLAVOR = ev('WPN_FLAVOR');

  const su47 = AIRCRAFT.su47;
  assert.ok(su47, 'AIRCRAFT.su47 must exist');
  assert.equal(TECH_TREE_AIRCRAFT.su47.nation, 'rus');
  assert.equal(TECH_TREE_AIRCRAFT.su47.gen, '4.5');
  assert.deepEqual(Array.from(TECH_TREE_AIRCRAFT.su47.prereq), ['su27']);
  assert.ok(Array.from(TECH_TREE_AIRCRAFT.su75.prereq).includes('su47') && Array.from(TECH_TREE_AIRCRAFT.su75.prereq).includes('su30sm2'));
  assert.deepEqual(Array.from(TECH_TREE_AIRCRAFT.pakdp.prereq), ['su75']);

  // Internal weapons bay KEPT, stealth/semi-stealth REMOVED
  assert.equal(STORES.internalAc.includes('su47'), true, 'Su-47 must keep internal weapons bay');
  assert.equal(su47.stealthLock || 0, 0, 'Su-47 must NOT have stealth or semi-stealth');
  const p = ctx.makePlayer(true, 0, 'su47', 1);
  assert.equal(p.stealthLock, 0, 'Spawned Su-47 player stealthLock must be 0');

  const schema = ctx.getPylonSchema(su47);
  const stations = Array.isArray(schema) ? schema : schema.stations;
  assert.equal(stations.length, 9, 'Su-47 custom pylon schema must have 9 stations (4 internal + 5 external)');
  assert.equal(stations.filter((s: any) => s.zone === 'internal').length, 4);
  assert.ok(MODELS.su47 && MODELS.su47.parts.length >= 10, 'MODELS.su47 procedural 3D model must exist');
  assert.ok(SEL_COL.su47, 'SEL_COL.su47 must exist');
  assert.equal(RADAR_PROFILE.su47.radar, 'N011M Bars-M PESA');
  assert.equal(ctx.getWingPlanformSpec('su47').id, 'FORWARD_SWEPT');

  const fl = WPN_FLAVOR['OLS-30 내장 광학·열상 추적'];
  assert.ok(fl && fl.lines.length >= 5, 'Su-47 OLS-30 WPN_FLAVOR must have >= 5 lines');
  assert.equal(/[()]/.test(fl.title) || /[()]/.test(fl.sub), false, 'OLS-30 title/sub must have zero parentheses');
  const olsParens = fl.lines.reduce((acc: number, s: string) => acc + (s.replace(/「[^」]*」/g, '').match(/\([^()]*\)/g) || []).length, 0);
  assert.ok(olsParens <= 2, `OLS-30 WPN_FLAVOR must have <= 2 acronym parentheses, got ${olsParens}`);
  assert.ok(/「[^」]+\([^)]+\)」/.test(fl.lines[fl.lines.length - 1]), 'OLS-30 WPN_FLAVOR must end with translated nickname');
});

test('10-Planform Wing Aerodynamics covers all 106 aircraft (F-15 & F-16 as TAILED_DELTA) and swing-wing defaults to AUTO', () => {
  const { ctx, ev } = createGameSandbox(false);
  const AIRCRAFT = ev('AIRCRAFT');
  const WING_PLANFORM_TYPES = ev('WING_PLANFORM_TYPES');
  const AIRCRAFT_WING_TYPE = ev('AIRCRAFT_WING_TYPE');

  assert.equal(Object.keys(WING_PLANFORM_TYPES).length, 10, 'Must define exactly 10 wing planform types');
  const allKeys = Object.keys(AIRCRAFT);
  assert.equal(allKeys.length, 106);
  for (const k of allKeys) {
    const tid = AIRCRAFT_WING_TYPE[k];
    assert.ok(tid && WING_PLANFORM_TYPES[tid], `${k} must map to a valid wing planform`);
  }

  // Confirmed user classification: F-16 family & F-15 family are TAILED_DELTA
  for (const k of ['f16', 'f16v', 'kf16u', 'f15', 'f15e', 'f15ex', 'f15k', 'f15k_upg']) {
    assert.equal(AIRCRAFT_WING_TYPE[k], 'TAILED_DELTA', `${k} must be classified as TAILED_DELTA`);
  }

  // Distinct aerodynamic characteristics
  const fswSlow = ctx.evalWingPlanformAero('su47', 0.55, 22, null, AIRCRAFT.su47);
  const fswFast = ctx.evalWingPlanformAero('su47', 1.72, 4, null, AIRCRAFT.su47);
  assert.ok(fswSlow.stallBonusDeg >= 4.5 && fswSlow.rollMul > 1.12, 'Forward-swept must boost low-speed high-AoA stall & roll');
  assert.ok(fswFast.flutter > 0.45 && fswFast.extraCd > 0.008 && fswFast.waveDragMul > 1.15, 'Forward-swept must exhibit Mach 1.5+ flutter & drag');

  const deltaHi = ctx.evalWingPlanformAero('mirage3', 0.65, 24, null, AIRCRAFT.mirage3);
  assert.ok(deltaHi.waveDragMul < 0.88 && deltaHi.inducedDragMul > 1.25, 'Tailless delta must have low wave drag and high-AoA induced bleed');

  const strSlow = ctx.evalWingPlanformAero('a10', 0.40, 8, null, AIRCRAFT.a10);
  const strFast = ctx.evalWingPlanformAero('a10', 0.85, 2, null, AIRCRAFT.a10);
  assert.ok(strSlow.liftMul >= 1.20 && strSlow.inducedDragMul <= 0.85, 'Straight wing must excel at low-speed lift & efficiency');
  assert.ok(strFast.extraCd > 0.02 && strFast.flutter > 0.35, 'Straight wing must hit Mach 0.72+ critical drag wall');

  // Swing-wing defaults to AUTO sweep & penalizes manual unswept high-speed flight
  for (const swKey of ['b1b', 'tu22', 'su24']) {
    const pSw = ctx.makePlayer(true, 0, swKey, 1);
    assert.equal(pSw.sweepAutoMode, true, `${swKey} must initialize with sweepAutoMode = true`);
  }
  const swUnsweptFast = ctx.evalWingPlanformAero('b1b', 1.15, 2, AIRCRAFT.b1b.swing.min, AIRCRAFT.b1b);
  const swSweptFast = ctx.evalWingPlanformAero('b1b', 1.15, 2, AIRCRAFT.b1b.swing.max, AIRCRAFT.b1b);
  assert.ok(swUnsweptFast.flutter > 0.5 && swUnsweptFast.extraCd > 0.015, 'Unswept swing-wing at Mach 1.15 must suffer flutter & drag');
  assert.equal(swSweptFast.flutter, 0, 'Fully swept swing-wing at Mach 1.15 must have zero flutter');
  assert.ok(swSweptFast.waveDragMul < swUnsweptFast.waveDragMul);
});

test('All 8 6th-Generation Aircraft Unique Traits (4 real + 4 fictional): AUTO adaptation + [N] manual override & live physics', () => {
  const { ctx, ev } = createGameSandbox(false);
  const GEN6_TRAIT_SPEC = ev('GEN6_TRAIT_SPEC');
  const gen6Keys = ['f47', 'j50', 'pakdp', 'gcap', 'x40', 'cfa44', 'pwmk1', 'adfx02'];

  for (const k of gen6Keys) {
    assert.ok(GEN6_TRAIT_SPEC[k], `GEN6_TRAIT_SPEC missing for ${k}`);
    const W = ctx.newWorld({ mission: 1, aircraft: k, air: true });
    assert.equal(W.player.gen6Override, 'AUTO', `${k} must start in AUTO mode`);
    assert.equal(ctx.cycleGen6TraitMode(W), true, `[N] cycleGen6TraitMode must work for ${k}`);
    assert.equal(W.player.gen6Override, 'A');
    assert.equal(W.player.gen6Trait.modeId, GEN6_TRAIT_SPEC[k].modeA.id);
    ctx.cycleGen6TraitMode(W);
    assert.equal(W.player.gen6Override, 'B');
    assert.equal(W.player.gen6Trait.modeId, GEN6_TRAIT_SPEC[k].modeB.id);
    ctx.cycleGen6TraitMode(W);
    assert.equal(W.player.gen6Override, 'AUTO');
  }

  // F-47 NGAP Adaptive Cycle Engine: HI-BYPASS (cruise) vs LO-BYPASS (combat/supersonic)
  const f47Cruise = ctx.evalGen6Trait('f47', { override: 'AUTO', mach: 0.80, thr: 0.72, ab: false });
  const f47Combat = ctx.evalGen6Trait('f47', { override: 'AUTO', mach: 1.45, thr: 1.0, ab: true });
  assert.equal(f47Cruise.modeId, 'HI-BYPASS');
  assert.equal(f47Combat.modeId, 'LO-BYPASS');
  assert.ok(f47Cruise.mods.burnMul < 0.78 && f47Cruise.mods.heatMul < 0.80);
  assert.ok(f47Combat.mods.supThrustMul > 1.15);

  // J-50 Morphing Wingtips: DOGFIGHT vs LO-CRUISE stealth distance reduction
  const j50Dog = ctx.evalGen6Trait('j50', { override: 'AUTO', mach: 0.65, aoaDeg: 18 });
  const j50Lo  = ctx.evalGen6Trait('j50', { override: 'AUTO', mach: 1.30, aoaDeg: 3 });
  assert.equal(j50Dog.modeId, 'DOGFIGHT');
  assert.equal(j50Lo.modeId, 'LO-CRUISE');
  assert.ok(j50Dog.mods.rollMul >= 1.18 && j50Dog.mods.stallBonusDeg >= 3.5);
  assert.ok(j50Lo.mods.stealthMul < 0.88);

  // PAK-DP Turbo-Ramjet: RAMJET high-alt relief at Mach 2+ / 14km
  const pakLow = ctx.evalGen6Trait('pakdp', { override: 'AUTO', mach: 0.85, altM: 3000 });
  const pakHi  = ctx.evalGen6Trait('pakdp', { override: 'AUTO', mach: 2.40, altM: 15000 });
  assert.equal(pakLow.modeId, 'TURBOFAN');
  assert.equal(pakHi.modeId, 'RAMJET');
  assert.ok(pakHi.mods.altDecayRelief >= 0.35 && pakHi.mods.supThrustMul >= 1.22);

  // GCAP ISANKE Grid: SENSOR-EW boosts live getEffectiveRadarRanges (+15%)
  const radarCheck = ev<{ ewDet: number; cmbDet: number }>(`(() => {
    const W = newWorld({ mission: 1, aircraft: 'gcap', air: true });
    const P = W.player;
    P.gen6Override = 'A';
    P.gen6Trait = evalGen6Trait('gcap', { override: 'A', mach: 0.9, altM: 5000, tgtDistM: 40000 });
    const ewDet = getEffectiveRadarRanges(P, null).detR;
    P.gen6Override = 'B';
    P.gen6Trait = evalGen6Trait('gcap', { override: 'B', mach: 0.9, altM: 5000, tgtDistM: 8000 });
    const cmbDet = getEffectiveRadarRanges(P, null).detR;
    return { ewDet, cmbDet };
  })()`);
  assert.ok(radarCheck.ewDet > radarCheck.cmbDet * 1.13, 'GCAP SENSOR-EW must extend effective radar range by ~15%');

  // ADFX-02 Morgan SUPERSONIC actively dampens forward-swept Mach 1.75 flutter compared to Su-47
  const flutterCheck = ev<{ su47Fl: number; adfxFl: number }>(`(() => {
    const W1 = newWorld({ mission: 1, aircraft: 'su47', air: true });
    W1.player.pos = [0, 8000, 0]; W1.player.vel = [0, 0, 540];
    stepPlayer(W1, W1.player, { pitch: 0, roll: 0, yaw: 0, thr: 1 }, 0.05);
    const W2 = newWorld({ mission: 1, aircraft: 'adfx02', air: true });
    W2.player.pos = [0, 8000, 0]; W2.player.vel = [0, 0, 540];
    stepPlayer(W2, W2.player, { pitch: 0, roll: 0, yaw: 0, thr: 1 }, 0.05);
    return { su47Fl: W1.player.wingFlutter, adfxFl: W2.player.wingFlutter };
  })()`);
  assert.ok(flutterCheck.su47Fl > 0.5, `Su-47 at Mach ~1.75 must feel significant flutter, got ${flutterCheck.su47Fl}`);
  assert.ok(flutterCheck.adfxFl < flutterCheck.su47Fl * 0.25, `ADFX-02 SUPERSONIC must dampen forward-swept flutter, got ${flutterCheck.adfxFl}`);
});

test('F-35B 200kt STOVL interlock blocks high-speed nozzle deflection and auto-retracts above 205kt', () => {
  const { ev } = createGameSandbox(false);

  const res = ev<{
    viffMode: string;
    viffMaxKt: number;
    blockedTarget: number;
    lockoutT: number;
    allowedTarget: number;
    autoRetractTarget: number;
  }>(`(() => {
    const W = newWorld({ mission: 1, aircraft: 'f35b', air: true });
    const P = W.player;
    // 260 kt (> 200 kt): toggleTvc must be blocked by 200kt interlock
    P.vel = [0, 0, 260 / 1.94384];
    P.viffIdx = 0; P.viffTarget = 0; P.viffAngle = 0;
    toggleTvc(W);
    const blockedTarget = P.viffTarget;
    const lockoutT = P.viffLockoutT || 0;

    // 150 kt (<= 200 kt): toggleTvc must succeed to 45 deg
    P.vel = [0, 0, 150 / 1.94384];
    toggleTvc(W);
    const allowedTarget = P.viffTarget;

    // Accelerate past 205 kt (230 kt): stepPlayer must auto-retract nozzle target to 0 deg
    P.viffAngle = 45; P.viffTarget = 45; P.viffIdx = 1;
    P.vel = [0, 0, 230 / 1.94384];
    stepPlayer(W, P, { pitch: 0, roll: 0, yaw: 0, thr: 0.9 }, 0.05);
    const autoRetractTarget = P.viffTarget;

    return {
      viffMode: P.ac.viffMode,
      viffMaxKt: P.ac.viffMaxKt,
      blockedTarget,
      lockoutT,
      allowedTarget,
      autoRetractTarget,
    };
  })()`);

  assert.equal(res.viffMode, 'STOVL_ONLY');
  assert.equal(res.viffMaxKt, 200);
  assert.equal(res.blockedTarget, 0, 'F-35B must block STOVL nozzle deflection above 200kt');
  assert.ok(res.lockoutT > 0, 'F-35B lockout must set viffLockoutT warning timer');
  assert.equal(res.allowedTarget, 45, 'F-35B must allow STOVL deflection at <= 200kt');
  assert.equal(res.autoRetractTarget, 0, 'F-35B must auto-retract STOVL nozzles above 205kt');
});

test('Europe Attack Line Harrier trio (GR.3 -> II NA -> II Plus): low KP, OR-unlock to F-35A, full-speed 98° VIFF braking, and 3D models', () => {
  const { ev } = createGameSandbox(true);

  const check = ev<{
    gr3Node: { col: number; row: number; cost: number; prereq: string[]; starter?: boolean };
    naNode: { col: number; row: number; cost: number; prereq: string[] };
    p2Node: { col: number; row: number; cost: number; prereq: string[] };
    f35EurNode: { prereq: string[]; prereqMode?: string };
    canUnlockViaHarrierOnly: boolean;
    canUnlockViaEf2000Only: boolean;
    canUnlockWithNeither: boolean;
    viffSeq: number[];
    spdBefore98: number;
    spdAfter98: number;
    spdAfter0: number;
  }>(`(() => {
    const gr3Node = TECH_TREE_AIRCRAFT.harrier_gr3;
    const naNode = TECH_TREE_AIRCRAFT.harrier_na;
    const p2Node = TECH_TREE_AIRCRAFT.harrier2p;
    const f35EurNode = TECH_TREE_AIRCRAFT.f35a_eur;

    // Test OR prerequisite logic on f35a_eur
    TECH_TREE_STATE.unlockAll = false;
    TECH_TREE_STATE.kp.eur = 999;
    TECH_TREE_STATE.unlockedAc = { harrier_gr3: true, harrier_na: true, harrier2p: true };
    const canUnlockViaHarrierOnly = canUnlockTreeAircraft('f35a_eur').ok;

    TECH_TREE_STATE.unlockedAc = { mirage3: true, m2000: true, ef2000: true };
    const canUnlockViaEf2000Only = canUnlockTreeAircraft('f35a_eur').ok;

    TECH_TREE_STATE.unlockedAc = { mirage3: true, m2000: true, harrier_gr3: true, harrier_na: true };
    const canUnlockWithNeither = canUnlockTreeAircraft('f35a_eur').ok;

    // Test Harrier full-speed VIFF sequence (0 -> 45 -> 82 -> 98 -> 0) at 320 kt + reverse braking
    const W = newWorld({ mission: 1, aircraft: 'harrier2p', air: true });
    const P = W.player;
    P.vel = [0, 0, 320 / 1.94384];
    const viffSeq = [];
    for (let i = 0; i < 4; i++) { toggleTvc(W); viffSeq.push(P.viffTarget); }

    // Compare 98° VIFF reverse braking vs 0° cruise deceleration at identical throttle
    const W98 = newWorld({ mission: 1, aircraft: 'harrier_gr3', air: true });
    W98.player.pos = [0, 2200, 0]; W98.player.vel = [0, 0, 170];
    W98.player.viffIdx = 3; W98.player.viffTarget = 98; W98.player.viffAngle = 98;
    const spdBefore98 = V.len(W98.player.vel);
    for (let i = 0; i < 20; i++) stepPlayer(W98, W98.player, { pitch: 0, roll: 0, yaw: 0, thr: 0.9 }, 0.05);
    const spdAfter98 = V.len(W98.player.vel);

    const W0 = newWorld({ mission: 1, aircraft: 'harrier_gr3', air: true });
    W0.player.pos = [0, 2200, 0]; W0.player.vel = [0, 0, 170];
    W0.player.viffIdx = 0; W0.player.viffTarget = 0; W0.player.viffAngle = 0;
    for (let i = 0; i < 20; i++) stepPlayer(W0, W0.player, { pitch: 0, roll: 0, yaw: 0, thr: 0.9 }, 0.05);
    const spdAfter0 = V.len(W0.player.vel);

    return {
      gr3Node, naNode, p2Node, f35EurNode,
      canUnlockViaHarrierOnly, canUnlockViaEf2000Only, canUnlockWithNeither,
      viffSeq, spdBefore98, spdAfter98, spdAfter0,
    };
  })()`);

  assert.equal(check.gr3Node.col, 0); assert.equal(check.gr3Node.row, 3); assert.equal(check.gr3Node.cost, 0); assert.equal(check.gr3Node.starter, true);
  assert.equal(check.naNode.col, 1); assert.equal(check.naNode.row, 3); assert.equal(check.naNode.cost, 20);
  assert.deepEqual([...check.naNode.prereq], ['harrier_gr3']);
  assert.equal(check.p2Node.col, 2); assert.equal(check.p2Node.row, 3); assert.equal(check.p2Node.cost, 32);
  assert.deepEqual([...check.p2Node.prereq], ['harrier_na']);
  assert.equal(check.f35EurNode.prereqMode, 'ANY');
  assert.deepEqual([...check.f35EurNode.prereq], ['ef2000', 'harrier2p']);
  assert.equal(check.canUnlockViaHarrierOnly, true, 'F-35A (EUR) must unlock via Harrier II Plus without EF2000');
  assert.equal(check.canUnlockViaEf2000Only, true, 'F-35A (EUR) must also unlock via EF2000 without Harrier');
  assert.equal(check.canUnlockWithNeither, false, 'F-35A (EUR) must remain locked without EF2000 or Harrier II Plus');
  assert.deepEqual([...check.viffSeq], [45, 82, 98, 0], 'Harrier VIFF must cycle 0->45->82->98->0 even at 320kt');
  assert.ok(check.spdAfter98 < check.spdBefore98 - 12 && check.spdAfter98 < check.spdAfter0 - 25,
    `Harrier 98° VIFF must strongly decelerate (${check.spdBefore98.toFixed(1)} -> ${check.spdAfter98.toFixed(1)} vs 0° ${check.spdAfter0.toFixed(1)})`);

  // Verify 3D models & hangar colors exist in render.js
  const renderSrc = fs.readFileSync(path.resolve('public/game/render.js'), 'utf8');
  for (const hk of ['harrier_gr3', 'harrier_na', 'harrier2p']) {
    assert.ok(renderSrc.includes(`MODELS.${hk} =`), `MODELS.${hk} must exist in render.js`);
    assert.ok(renderSrc.includes(`${hk}: [`), `SEL_COL.${hk} must exist in render.js`);
  }
});

test('Tech Tree card layout prevents text wrapping/clipping (STRAIGHT / long names) and omits redundant NONE radar label', () => {
  const ttSrc = fs.readFileSync(path.resolve('public/game/techtree.js'), 'utf8');
  const nodeWMatch = ttSrc.match(/const NODE_W\s*=\s*(\d+)/);
  const nodeHMatch = ttSrc.match(/const NODE_H\s*=\s*(\d+)/);
  assert.ok(nodeWMatch && Number(nodeWMatch[1]) >= 172, `NODE_W must be >= 172 to avoid card clipping, got ${nodeWMatch?.[1]}`);
  assert.ok(nodeHMatch && Number(nodeHMatch[1]) >= 72, `NODE_H must be >= 72 to avoid row clipping, got ${nodeHMatch?.[1]}`);
  assert.ok(ttSrc.includes('.tt-node-foot') && ttSrc.includes('white-space: nowrap'), 'Tech Tree card foot must enforce white-space: nowrap');
  assert.ok(ttSrc.includes('text-overflow: ellipsis'), 'Tech Tree cards must enforce text-overflow: ellipsis');
  assert.ok(ttSrc.includes("rawRadarGen && rawRadarGen !== 'NONE'"), 'Radar-less aircraft cards must omit redundant · NONE label');
  assert.ok(ttSrc.includes("prereqMode === 'ANY'"), 'Tech Tree renderer must support OR prerequisite visualization');
});

test('8 Signature Maneuver Training Drills cover all 57 aircraft, preserve selected aircraft, and evaluate live 3-stage progression', () => {
  const { ev } = createGameSandbox(false);

  const summary = ev<{
    specCount: number;
    totalAc: number;
    unmapped: string[];
    iconicMap: Record<string, string>;
    harrierDrillOk: boolean;
    a10DrillPreserved: string;
    cobraStepTitle: string;
    cobraDescNonEmpty: boolean;
    viffStep0MetricsOk: boolean;
    viffStep0Passed: boolean;
    viffStep1Passed: boolean;
  }>(`(() => {
    const allKeys = Object.keys(AIRCRAFT);
    const unmapped = [];
    for (const k of allKeys) {
      const sp = getSignatureManeuverForAc(k);
      if (!sp || !sp.id || !sp.steps || sp.steps.length !== 3) unmapped.push(k);
    }

    const iconicMap = {
      su27: getSignatureManeuverForAc('su27').id,
      su35: getSignatureManeuverForAc('su35').id,
      su47: getSignatureManeuverForAc('su47').id,
      f22: getSignatureManeuverForAc('f22').id,
      f47: getSignatureManeuverForAc('f47').id,
      harrier_gr3: getSignatureManeuverForAc('harrier_gr3').id,
      harrier_na: getSignatureManeuverForAc('harrier_na').id,
      harrier2p: getSignatureManeuverForAc('harrier2p').id,
      f18: getSignatureManeuverForAc('f18').id,
      f35b: getSignatureManeuverForAc('f35b').id,
      rafale: getSignatureManeuverForAc('rafale').id,
      f16: getSignatureManeuverForAc('f16').id,
      mig31: getSignatureManeuverForAc('mig31').id,
      a10: getSignatureManeuverForAc('a10').id,
    };

    const Wh = buildTrainingWorld('SIG_harrier_gr3', 'harrier_gr3');
    const Wa = buildTrainingWorld('SIG_a10', 'a10');
    const Wc = buildTrainingWorld('SIG_su27', 'su27');

    // Stage 0 (1/3): 0° cruise >= 240 kt held for 1.2s -> advances to Stage 1
    Wh.player.viffAngle = 0; Wh.player.viffTarget = 0;
    Wh.player.vel = [0, 0, 290 / 1.94384];
    for (let i = 0; i < 30; i++) stepSignatureTrainingCourse(Wh, 0.05);
    const viffStep0MetricsOk = Array.isArray(Wh.bfmDrill.metrics)
      && Wh.bfmDrill.metrics.length >= 2
      && Wh.bfmDrill.metrics.every((m) => typeof m.curText === 'string' && typeof m.targetText === 'string');
    const viffStep0Passed = Wh.bfmDrill.cleared || Wh.trainingStep >= 1;

    // Stage 1 (2/3): deploy VIFF 98° and decelerate >= 80 kt -> passes Stage 1
    Wh.trainingStep = 1;
    setupSignatureDrillStep(Wh, 1);
    Wh.player.viffAngle = 98; Wh.player.viffTarget = 98;
    Wh.player.vel = [0, 0, (Wh.bfmDrill.startSpdKt - 95) / 1.94384];
    for (let i = 0; i < 15; i++) stepSignatureTrainingCourse(Wh, 0.05);
    const viffStep1Passed = Wh.bfmDrill.cleared || Wh.trainingStep >= 2;

    return {
      specCount: Object.keys(SIGNATURE_MANEUVER_SPECS).length,
      totalAc: allKeys.length,
      unmapped,
      iconicMap,
      harrierDrillOk: Boolean(Wh && Wh.trainingCourse && Wh.trainingCourse.isSignatureCourse && Wh.player.ac.key === 'harrier_gr3' && Wh.trainingCourse.steps.length === 3),
      a10DrillPreserved: Wa.player.ac.key,
      cobraStepTitle: Wc.trainingCourse.steps[0].title,
      cobraDescNonEmpty: Boolean(Wc.trainingCourse.steps[0].desc && Wc.trainingCourse.steps[0].desc.length > 5),
      viffStep0MetricsOk,
      viffStep0Passed,
      viffStep1Passed,
    };
  })()`);

  assert.equal(summary.specCount, 8, 'Must define exactly 8 signature maneuver specs');
  assert.equal(summary.totalAc, 106);
  assert.deepEqual([...summary.unmapped], [], 'Every single playable aircraft must map to a valid 3-stage signature maneuver');
  assert.equal(summary.iconicMap.su27, 'SIG_COBRA');
  assert.equal(summary.iconicMap.su35, 'SIG_COBRA');
  assert.equal(summary.iconicMap.su47, 'SIG_COBRA');
  assert.equal(summary.iconicMap.f22, 'SIG_JTURN');
  assert.equal(summary.iconicMap.f47, 'SIG_JTURN');
  assert.equal(summary.iconicMap.harrier_gr3, 'SIG_VIFF');
  assert.equal(summary.iconicMap.harrier_na, 'SIG_VIFF');
  assert.equal(summary.iconicMap.harrier2p, 'SIG_VIFF');
  assert.equal(summary.iconicMap.f18, 'SIG_PIROUETTE');
  assert.equal(summary.iconicMap.f35b, 'SIG_PIROUETTE');
  assert.equal(summary.iconicMap.rafale, 'SIG_DELTA_SNAP');
  assert.equal(summary.iconicMap.f16, 'SIG_TWO_CIRCLE');
  assert.equal(summary.iconicMap.mig31, 'SIG_ZOOM_CLIMB');
  assert.equal(summary.iconicMap.a10, 'SIG_POPUP_GROUND');
  assert.equal(summary.harrierDrillOk, true);
  assert.equal(summary.a10DrillPreserved, 'a10', 'Signature training must preserve attacker aircraft like A-10C instead of swapping to F-16C');
  assert.equal(summary.cobraDescNonEmpty, true);
  assert.equal(summary.viffStep0MetricsOk, true, 'Signature drill metrics must expose curText and targetText for HUD');
  assert.equal(summary.viffStep0Passed, true, 'Harrier VIFF Stage 0 must pass after holding 0° cruise >= 240 kt');
  assert.equal(summary.viffStep1Passed, true, 'Harrier VIFF Stage 1 must pass after deploying 98° VIFF and decelerating >= 80 kt');
});

test('18 new role-diversified aircraft, 13 free starters, swimlanes, China carrier branch, and 3D models integrity', () => {
  const { ctx, ev } = createGameSandbox(false);
  ctx.loadTechTree();
  const new18 = [
    'a7d', 'f15e', 'f8e', 'f14d', 'a4m', 'a6e',
    'su17m4', 'yak38m', 'mig29kr',
    'jaguar', 'tornado_ids', 'tornado_gr4', 'super_etendard',
    'q5e', 'jh7a', 'jh7a2', 'j15', 'j15t',
  ];

  const audit = ev<{
    totalAc: number;
    starterKeys: string[];
    collisions: string[];
    missingSwimlanes: string[];
    f18Gen: string;
    j15Prereq: string[];
    j15tPrereq: string[];
    j20Prereq: string[];
    j20Mode: string;
    rokCount: number;
    rokCarrierCount: number;
    aim54Exists: boolean;
    a6eGun: number;
    f14dSwing: boolean;
    yak38Mode: string;
    yak38MaxKt: number;
    wpnFlavorErrors: string[];
  }>(`(() => {
    const allNodes = Object.values(TECH_TREE_AIRCRAFT);
    const starterKeys = allNodes.filter((n) => n.starter).map((n) => n.key);
    const collisions = [];
    const seen = new Set();
    for (const n of allNodes) {
      if (n.bossKey) continue;
      const cell = n.nation + ':' + n.col + ',' + n.row;
      if (seen.has(cell)) collisions.push(cell + '(' + n.key + ')');
      seen.add(cell);
    }
    const missingSwimlanes = ['usa', 'rus', 'rok', 'eur', 'chn'].filter((id) => !Array.isArray(TECH_TREE_SWIMLANES[id]) || TECH_TREE_SWIMLANES[id].length === 0);
    const rokNodes = allNodes.filter((n) => n.nation === 'rok');
    const rokCarrierCount = rokNodes.filter((n) => isCarrierCapableAc(n.key)).length;
    const wpnFlavorErrors = [];
    for (const [k, v] of Object.entries(WPN_FLAVOR)) {
      if (!v || !Array.isArray(v.lines) || v.lines.length < 5) wpnFlavorErrors.push(k + ':lines<5');
      else {
        const stripC = (x) => String(x || '').replace(/「[^」]*」/g, '');
        if (/[()]/.test(stripC(v.title)) || /[()]/.test(stripC(v.sub))) wpnFlavorErrors.push(k + ':title_sub_paren');
        const lp = v.lines.reduce((acc, l) => acc + (stripC(l).match(/\\([^()]*\\)/g) || []).length, 0);
        if (lp > 2) wpnFlavorErrors.push(k + ':parens>' + lp);
      }
    }
    return {
      totalAc: Object.keys(AIRCRAFT).length,
      starterKeys,
      collisions,
      missingSwimlanes,
      f18Gen: TECH_TREE_AIRCRAFT.f18.gen,
      j15Prereq: TECH_TREE_AIRCRAFT.j15.prereq,
      j15tPrereq: TECH_TREE_AIRCRAFT.j15t.prereq,
      j20Prereq: TECH_TREE_AIRCRAFT.j20.prereq,
      j20Mode: TECH_TREE_AIRCRAFT.j20.prereqMode,
      rokCount: rokNodes.length,
      rokCarrierCount,
      aim54Exists: Boolean(WPN.aim54 && TECH_TREE_WEAPONS.usa.some((w) => w.id === 'us_aim54')),
      a6eGun: AIRCRAFT.a6e.gun,
      f14dSwing: Boolean(AIRCRAFT.f14d.swing),
      yak38Mode: AIRCRAFT.yak38m.viffMode,
      yak38MaxKt: AIRCRAFT.yak38m.viffMaxKt,
      wpnFlavorErrors,
    };
  })()`);

  assert.equal(audit.totalAc, 106);
  assert.equal(audit.starterKeys.length, 16, 'Must have exactly 16 free 3G role-line starters');
  assert.deepEqual([...audit.collisions], [], 'Tech Tree grid must have zero (col, row) collisions');
  assert.deepEqual([...audit.missingSwimlanes], [], 'All 5 nations must define TECH_TREE_SWIMLANES');
  assert.equal(audit.f18Gen, '4.5', 'F/A-18E/F Super Hornet must be classified as 4.5G');
  assert.deepEqual([...audit.j15Prereq], ['j10c'], 'China carrier J-15 must branch from 4G J-10C');
  assert.deepEqual([...audit.j15tPrereq], ['j15']);
  assert.equal(audit.j20Mode, 'ANY');
  assert.ok([...audit.j20Prereq].includes('j15t') && [...audit.j20Prereq].includes('j16'));
  assert.equal(audit.rokCount, 9, 'ROK remains Air Force-only with 9 aircraft (including 6G KF-XX)');
  assert.equal(audit.rokCarrierCount, 0, 'ROK has zero carrier aircraft');
  assert.equal(audit.aim54Exists, true, 'AIM-54C Phoenix must exist in WPN and USA weapons tree');
  assert.equal(audit.a6eGun, 0, 'A-6E Intruder must be gunless');
  assert.equal(audit.f14dSwing, true, 'F-14D Super Tomcat must have swing-wing');
  assert.equal(audit.yak38Mode, 'STOVL_ONLY');
  assert.equal(audit.yak38MaxKt, 200);
  assert.deepEqual([...audit.wpnFlavorErrors], [], 'All WPN_FLAVOR entries must have >=3 lines and zero outer parentheses');

  // Verify every new aircraft spawns cleanly and has a 3D model + SEL_COL in render.js
  const renderSrc = fs.readFileSync(path.resolve('public/game/render.js'), 'utf8');
  for (const k of new18) {
    const p = ctx.makePlayer(true, 0, k, 1);
    assert.equal(p.ac.key, k, `${k} must spawn cleanly via makePlayer`);
    assert.ok(renderSrc.includes(`MODELS.${k} =`), `MODELS.${k} must exist in render.js`);
    assert.ok(renderSrc.includes(`${k}: [`), `SEL_COL.${k} must exist in render.js`);
  }
});

test('Carrier physics traits (CARRIER_TRAIT_SPEC): reinforced gear, tailstrike margin, arresting hook braking, and low-speed high-lift', () => {
  const { ev } = createGameSandbox(false);
  const res = ev<{
    carrierSinkSurvive: boolean;
    landSinkCrash: boolean;
    carrierBankSurvive: boolean;
    landBankCrash: boolean;
    carrierTsSafe: boolean;
    landTsDamaged: boolean;
    carrierHookEngaged: boolean;
    carrierSpdAfterBrk: number;
    landSpdAfterBrk: number;
    carrierClSlow: number;
    carrierClFast: number;
    carrierApproachFlag: boolean;
    yakBlockedHighSpd: number;
    yakAllowedLowSpd: number;
  }>(`(() => {
    // 1. Reinforced landing gear sink-rate (1.32x maxSink)
    const Wc1 = newWorld({ mission: 1, aircraft: 'f14d', air: true });
    Wc1.player.pos = [0, AIRPORT.h + Wc1.player.ac.gearH, 0];
    Wc1.player.gear = true;
    Wc1.player.vel = [0, -(LAND_LIM.maxSink * 1.32), 68];
    const carrierSinkSurvive = touchdown(Wc1, Wc1.player);

    const Wl1 = newWorld({ mission: 1, aircraft: 'f16', air: true });
    Wl1.player.pos = [0, AIRPORT.h + Wl1.player.ac.gearH, 0];
    Wl1.player.gear = true;
    Wl1.player.vel = [0, -(LAND_LIM.maxSink * 1.32), 68];
    const landSinkCrash = !touchdown(Wl1, Wl1.player);

    // 2. Reinforced gear bank limit (14 deg: carrier survives <=15 deg, land crashes >12 deg)
    const rad14 = 14 * D2R;
    const Wc2 = newWorld({ mission: 1, aircraft: 'f14d', air: true });
    Wc2.player.pos = [0, AIRPORT.h + Wc2.player.ac.gearH, 0];
    Wc2.player.gear = true;
    Wc2.player.vel = [0, -3, 65];
    Wc2.player.r = [Math.cos(rad14), Math.sin(rad14), 0];
    Wc2.player.u = [-Math.sin(rad14), Math.cos(rad14), 0];
    const carrierBankSurvive = touchdown(Wc2, Wc2.player);

    const Wl2 = newWorld({ mission: 1, aircraft: 'f16', air: true });
    Wl2.player.pos = [0, AIRPORT.h + Wl2.player.ac.gearH, 0];
    Wl2.player.gear = true;
    Wl2.player.vel = [0, -3, 65];
    Wl2.player.r = [Math.cos(rad14), Math.sin(rad14), 0];
    Wl2.player.u = [-Math.sin(rad14), Math.cos(rad14), 0];
    const landBankCrash = !touchdown(Wl2, Wl2.player);

    // 3. Tailstrike pitch margin (+3 deg: 17 deg safe for carrier <=18 deg, damaged for land >15 deg)
    const Wc3 = newWorld({ mission: 1, aircraft: 'f14d', air: true });
    const carrierTsSafe = !applyTailstrikeEngineDmg(Wc3, Wc3.player, 17 * D2R);
    const Wl3 = newWorld({ mission: 1, aircraft: 'f16', air: true });
    const landTsDamaged = applyTailstrikeEngineDmg(Wl3, Wl3.player, 17 * D2R);

    // 4. Arresting hook emergency runway wheel braking (<140kt)
    const Wc4 = newWorld({ mission: 1, aircraft: 'f14d', air: false });
    Wc4.player.onGround = true; Wc4.player.vel = [0, 0, 55]; Wc4.player.thr = 0; Wc4.player.brake = true;
    stepPlayer(Wc4, Wc4.player, { pitch: 0, roll: 0, yaw: 0, thr: 0, brake: true }, 0.5);
    const carrierHookEngaged = Boolean(Wc4.player.carrierHookEngaged);
    const carrierSpdAfterBrk = V.len(Wc4.player.vel);

    const Wl4 = newWorld({ mission: 1, aircraft: 'f16', air: false });
    Wl4.player.onGround = true; Wl4.player.vel = [0, 0, 55]; Wl4.player.thr = 0; Wl4.player.brake = true;
    stepPlayer(Wl4, Wl4.player, { pitch: 0, roll: 0, yaw: 0, thr: 0, brake: true }, 0.5);
    const landSpdAfterBrk = V.len(Wl4.player.vel);

    // 5. Low-speed approach high-lift (<=220kt with gear down)
    const Wc5 = newWorld({ mission: 1, aircraft: 'f14d', air: true });
    const aero = swingAero(Wc5.player);
    Wc5.player.vel = [0, 0, 160 / 1.944];
    const carrierClSlow = clOf(10 * D2R, true, aero, Wc5.player.ac, Wc5.player);
    const carrierApproachFlag = Boolean(Wc5.player.carrierApproachActive);
    Wc5.player.vel = [0, 0, 280 / 1.944];
    const carrierClFast = clOf(10 * D2R, true, aero, Wc5.player.ac, Wc5.player);

    // 6. Yak-38M 200kt STOVL interlock
    const Wy = newWorld({ mission: 1, aircraft: 'yak38m', air: true });
    Wy.player.vel = [0, 0, 260 / 1.94384];
    toggleTvc(Wy);
    const yakBlockedHighSpd = Wy.player.viffTarget;
    Wy.player.vel = [0, 0, 150 / 1.94384];
    toggleTvc(Wy);
    const yakAllowedLowSpd = Wy.player.viffTarget;

    return {
      carrierSinkSurvive, landSinkCrash,
      carrierBankSurvive, landBankCrash,
      carrierTsSafe, landTsDamaged,
      carrierHookEngaged, carrierSpdAfterBrk, landSpdAfterBrk,
      carrierClSlow, carrierClFast, carrierApproachFlag,
      yakBlockedHighSpd, yakAllowedLowSpd,
    };
  })()`);

  assert.equal(res.carrierSinkSurvive, true, 'Carrier aircraft must survive 1.32x maxSink touchdown');
  assert.equal(res.landSinkCrash, true, 'Land aircraft must crash at 1.32x maxSink touchdown');
  assert.equal(res.carrierBankSurvive, true, 'Carrier aircraft must survive 14 deg bank touchdown (<=15 deg)');
  assert.equal(res.landBankCrash, true, 'Land aircraft must crash at 14 deg bank touchdown (>12 deg)');
  assert.equal(res.carrierTsSafe, true, 'Carrier aircraft must avoid tailstrike at 17 deg pitch (<=18 deg)');
  assert.equal(res.landTsDamaged, true, 'Land aircraft must suffer tailstrike at 17 deg pitch (>15 deg)');
  assert.equal(res.carrierHookEngaged, true, 'Carrier aircraft land braking <140kt must engage arresting hook');
  assert.ok(res.carrierSpdAfterBrk < res.landSpdAfterBrk - 1.2,
    `Carrier arresting hook braking (${res.carrierSpdAfterBrk.toFixed(2)}) must stop faster than land wheel brakes (${res.landSpdAfterBrk.toFixed(2)})`);
  assert.equal(res.carrierApproachFlag, true, 'Carrier low-speed approach lift must activate <=220kt with gear');
  assert.ok(res.carrierClSlow > res.carrierClFast * 1.15,
    `Carrier low-speed approach Cl (${res.carrierClSlow.toFixed(3)}) must exceed high-speed Cl (${res.carrierClFast.toFixed(3)})`);
  assert.equal(res.yakBlockedHighSpd, 0, 'Yak-38M STOVL must be interlocked above 200kt');
  assert.equal(res.yakAllowedLowSpd, 45, 'Yak-38M STOVL must deploy to 45 deg below 200kt');
});

test('Tiered G-LOC physiology (6G 14G / Fictional 24G+ / AoA Limiter immunity) and real flight enforcement', () => {
  const { ev } = createGameSandbox(false);
  const res = ev<{
    f16Pos: number;
    f47Pos: number;
    pwPos: number;
    x02sPos: number;
    aoaImm: boolean;
    pwNoGlocAt18G: boolean;
    pwAoaImmGloc: number;
    f47NoGlocAt12G: boolean;
    f16GlocAt12G: boolean;
  }>(`(() => {
    const p16 = getGlocProfile(AIRCRAFT.f16, false);
    const p47 = getGlocProfile(AIRCRAFT.f47, false);
    const pPw = getGlocProfile(AIRCRAFT.pwmk1, false);
    const pX02 = getGlocProfile(AIRCRAFT.x02s, false);
    const pAoa = getGlocProfile(AIRCRAFT.pwmk1, true);

    // Simulate sustained G-load in stepPlayer physiology check
    const Wpw = newWorld({ mission: 1, aircraft: 'pwmk1', air: true });
    Wpw.player.gloc = 0;
    Wpw.player.g = 18;
    // Direct test: 18G is below 24G threshold for pwmk1
    const pwNoGlocAt18G = (18 <= pPw.posOnset);

    // AoA Limiter active clears existing gLocT & recovers gStrain rapidly
    Wpw.player.gStrain = 0.75;
    Wpw.player.gLocT = 1.5;
    Wpw.player.aoaLimActive = true;
    stepPlayer(Wpw, Wpw.player, { pitch: 1, roll: 0, yaw: 0, thr: 1, brake: false }, 0.3);
    const pwAoaImmGloc = Wpw.player.gStrain;
    const pwAoaLocT = Wpw.player.gLocT;

    const f47NoGlocAt12G = (12 <= p47.posOnset);
    const f16GlocAt12G = (12 > p16.posOnset);

    return {
      f16Pos: p16.posOnset,
      f47Pos: p47.posOnset,
      pwPos: pPw.posOnset,
      x02sPos: pX02.posOnset,
      aoaImm: Boolean(pAoa.immune),
      pwNoGlocAt18G,
      pwAoaImmGloc,
      pwAoaLocT,
      f47NoGlocAt12G,
      f16GlocAt12G,
    };
  })()`);

  assert.equal(res.f16Pos, 5.5, 'Standard 3G~5G fighter G-LOC threshold must stay 5.5G');
  assert.equal(res.f47Pos, 14.0, 'Real 6G aircraft (F-47) G-LOC threshold must be 14.0G');
  assert.equal(res.pwPos, 24.0, 'Fictional superplane (PW-Mk.I) G-LOC threshold must be 24.0G');
  assert.equal(res.x02sPos, 24.0, 'X-02S Strike Wyvern G-LOC threshold must be 24.0G');
  assert.equal(res.aoaImm, true, 'AoA Limiter active must grant G-LOC immunity');
  assert.equal(res.pwNoGlocAt18G, true);
  assert.equal((res as any).pwAoaLocT, 0, 'AoA Limiter active must immediately cancel blackout timer');
  assert.ok(res.pwAoaImmGloc < 0.5, `AoA Limiter active must rapidly recover gStrain, got ${res.pwAoaImmGloc}`);
  assert.equal(res.f47NoGlocAt12G, true);
  assert.equal(res.f16GlocAt12G, true);
});

test('Rafale Air/Navy split, 7 new aircraft, 4 real weapons, X-02S armaments & Switchblade dynamic wing fold', () => {
  const { ctx, ev } = createGameSandbox(false);
  ctx.loadTechTree();
  const new7 = ['rafale_m', 'f35b_eur', 'f35a', 'yak141', 'su30sm2', 'j35', 'x02s'];

  const res = ev<{
    rafaleCarrier: boolean;
    rafaleF5Carrier: boolean;
    rafaleMCarrier: boolean;
    j35Carrier: boolean;
    f35aCarrier: boolean;
    f35bEurCarrier: boolean;
    yak141Carrier: boolean;
    wpnsOk: boolean;
    x02sEmlName: string;
    x02sBvrName: string;
    x02sAsmName: string;
    x02sModeSub: string;
    x02sModeSup: string;
    jsowSharedSync: boolean;
  }>(`(() => {
    const rafaleCarrier = isCarrierCapableAc('rafale');
    const rafaleF5Carrier = isCarrierCapableAc('rafale_f5');
    const rafaleMCarrier = isCarrierCapableAc('rafale_m');
    const j35Carrier = isCarrierCapableAc('j35');
    const f35aCarrier = isCarrierCapableAc('f35a');
    const f35bEurCarrier = isCarrierCapableAc('f35b_eur');
    const yak141Carrier = isCarrierCapableAc('yak141');

    const wpnsOk = Boolean(
      WPN.pl17 && WPN.darkfire && JSOW && SPEAR3 && ASHM_YJ12 && ASHM_STARFIRE && B61_13 &&
      TECH_TREE_WEAPONS.usa.some((w) => w.id === 'us_jsow') &&
      TECH_TREE_WEAPONS.rok.some((w) => w.id === 'kr_jsow') &&
      TECH_TREE_WEAPONS.eur.some((w) => w.id === 'eu_spear3') &&
      TECH_TREE_WEAPONS.chn.some((w) => w.id === 'cn_pl17') &&
      TECH_TREE_WEAPONS.chn.some((w) => w.id === 'cn_yj12')
    );

    const x02s = AIRCRAFT.x02s;
    const x02sEmlName = x02s.railgunSpec ? x02s.railgunSpec.name : '';
    const x02sBvrName = WPN.darkfire ? WPN.darkfire.name : '';
    const x02sAsmName = ashmName(x02s);
    const tSub = evalGen6Trait('x02s', { mach: 0.65, aoaDeg: 10, altM: 6000, override: 'AUTO' });
    const tSup = evalGen6Trait('x02s', { mach: 1.35, aoaDeg: 4, altM: 6000, override: 'AUTO' });

    // JSOW sharedKey sync (US -> ROK at 0 extra KP)
    awardNationKillPoints('f4e', 25);
    unlockTreeWeapon('us_jsow');
    const jsowSharedSync = isTreeWeaponUnlocked('kr_jsow');

    return {
      rafaleCarrier, rafaleF5Carrier, rafaleMCarrier, j35Carrier, f35aCarrier, f35bEurCarrier, yak141Carrier,
      wpnsOk, x02sEmlName, x02sBvrName, x02sAsmName,
      x02sModeSub: tSub.pick,
      x02sModeSup: tSup.pick,
      jsowSharedSync,
    };
  })()`);

  assert.equal(res.rafaleCarrier, false, 'Rafale C F4 must be Air Force (non-carrier)');
  assert.equal(res.rafaleF5Carrier, false, 'Rafale C F5 must be Air Force (non-carrier)');
  assert.equal(res.rafaleMCarrier, true, 'Rafale M F4 must be carrier-capable');
  assert.equal(res.j35Carrier, true, 'J-35 Gyrfalcon must be carrier-capable');
  assert.equal(res.f35aCarrier, false, 'USAF F-35A must be non-carrier CTOL');
  assert.equal(res.f35bEurCarrier, true, 'Europe F-35B STOVL must be carrier-capable');
  assert.equal(res.yak141Carrier, true, 'Yak-141 Freestyle must be carrier-capable');
  assert.equal(res.wpnsOk, true, 'All 4 new real weapons + X-02S weapons + B61-13 must be registered');
  assert.ok(res.x02sEmlName.includes('Arclight'), `Expected Arclight EML, got ${res.x02sEmlName}`);
  assert.ok(res.x02sBvrName.includes('Darkfire'), `Expected Darkfire BVRAAM, got ${res.x02sBvrName}`);
  assert.ok(res.x02sAsmName.includes('Starfire'), `Expected Starfire ASM, got ${res.x02sAsmName}`);
  assert.equal(res.x02sModeSub, 'A', 'X-02S subsonic/high-AoA must deploy Switchblade forward-swept wings (mode A)');
  assert.equal(res.x02sModeSup, 'B', 'X-02S supersonic must fold Switchblade wings (mode B)');
  assert.equal(res.jsowSharedSync, true, 'Unlocking US JSOW must auto-sync ROK JSOW');

  // Verify every new aircraft spawns cleanly and has MODELS + SEL_COL (plus x02s_folded)
  const renderSrc = fs.readFileSync(path.resolve('public/game/render.js'), 'utf8');
  for (const k of new7) {
    const p = ctx.makePlayer(true, 0, k, 1);
    assert.equal(p.ac.key, k, `${k} must spawn cleanly`);
    assert.ok(renderSrc.includes(`MODELS.${k} =`), `MODELS.${k} missing in render.js`);
    assert.ok(renderSrc.includes(`${k}: [`), `SEL_COL.${k} missing in render.js`);
  }
  assert.ok(renderSrc.includes('MODELS.x02s_folded ='), 'MODELS.x02s_folded must exist for X-02S supersonic fold');
});

test('3:1 cross-nation KP transfer and X-02S 5-nation combined 350 KP balanced deduction unlock', () => {
  const { ctx, ev } = createGameSandbox(false);
  ctx.loadTechTree();

  const res = ev<{
    sameNationOk: boolean;
    lowKpOk: boolean;
    xferOk: boolean;
    usaAfterXfer: number;
    rokAfterXfer: number;
    x02sBeforeOk: boolean;
    x02sUnlockOk: boolean;
    x02sUnlocked: boolean;
    totalSpent: number;
    remainingSum: number;
    deductions: Record<string, number>;
  }>(`(() => {
    TECH_TREE_STATE.kp = { usa: 30, rus: 0, rok: 0, eur: 0, chn: 0 };
    const sameNationOk = transferNationKillPoints('usa', 'usa', 1).ok;
    const lowKpOk = transferNationKillPoints('usa', 'rok', 15).ok; // needs 45 KP
    const xfer = transferNationKillPoints('usa', 'rok', 7);        // spends 21, adds 7
    const usaAfterXfer = TECH_TREE_STATE.kp.usa;
    const rokAfterXfer = TECH_TREE_STATE.kp.rok;

    // X-02S combined 350 KP unlock test
    TECH_TREE_STATE.kp = { usa: 100, rus: 80, rok: 50, eur: 70, chn: 40 }; // sum = 340 (<350)
    const x02sBeforeOk = canUnlockTreeAircraft('x02s').ok;

    TECH_TREE_STATE.kp = { usa: 150, rus: 120, rok: 40, eur: 90, chn: 50 }; // sum = 450 (>=350)
    const uRes = unlockTreeAircraft('x02s');
    const remainingSum = getTotalNationKp();
    const totalSpent = 450 - remainingSum;

    return {
      sameNationOk,
      lowKpOk,
      xferOk: xfer.ok,
      usaAfterXfer,
      rokAfterXfer,
      x02sBeforeOk,
      x02sUnlockOk: uRes.ok,
      x02sUnlocked: isTreeAircraftUnlocked('x02s'),
      totalSpent,
      remainingSum,
      deductions: uRes.deductions || {},
    };
  })()`);

  assert.equal(res.sameNationOk, false, 'Same-nation KP transfer must fail');
  assert.equal(res.lowKpOk, false, 'Insufficient KP transfer must fail');
  assert.equal(res.xferOk, true, 'Valid 3:1 KP transfer must succeed');
  assert.equal(res.usaAfterXfer, 9, '30 - 7*3 = 9 KP remaining in USA');
  assert.equal(res.rokAfterXfer, 7, '0 + 7 = 7 KP credited to ROK');
  assert.equal(res.x02sBeforeOk, false, 'X-02S must reject combined KP < 350');
  assert.equal(res.x02sUnlockOk, true, 'X-02S must unlock when combined 5-nation KP >= 350');
  assert.equal(res.x02sUnlocked, true);
  assert.equal(res.totalSpent, 350, 'X-02S must deduct exactly 350 total KP across 5 nations');
  assert.equal(res.remainingSum, 100, '450 - 350 = 100 KP remaining');
  assert.ok((res.deductions.usa || 0) >= (res.deductions.rus || 0) && (res.deductions.rus || 0) >= (res.deductions.eur || 0),
    'Largest-First Balanced Deduction should draw most from highest-balance nations');
});

test('U-key TWS re-pin clears old TWS/STT and pins current target with T-key & kill auto-follow', () => {
  const { ev } = createGameSandbox(false);

  const res = ev<{
    twsAfterU1: boolean;
    t1AfterU1: number | null;
    sttClearedOnU1: number;
    t1AfterCycleT: number | null;
    tgtAfterCycleT: number | null;
    twsAfterU2SameTgt: boolean;
    t1AfterKillAutoFollow: number | null;
  }>(`(() => {
    const W = newWorld({ mission: 1, aircraft: 'f22', air: true });
    const P = W.player;
    P.pos = [0, 5000, 0]; P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.vel = [0, 0, 280];
    const e1 = mkAc('escort', [-2000, 5000, 22000], [0, 0, -220], { side: 1, hp: 100, hpMax: 100, code: '27' });
    const e2 = mkAc('escort', [2000, 5000, 24000], [0, 0, -220], { side: 1, hp: 100, hpMax: 100, code: '27' });
    const e3 = mkAc('escort', [0, 5000, 28000], [0, 0, -220], { side: 1, hp: 100, hpMax: 100, code: '35' });
    W.escorts = [e1, e2, e3];
    W.bombers = [];
    const R = P.radar;
    R.tracks = {
      [e1.id]: { e: e1, pos: e1.pos.slice(), vel: e1.vel.slice(), age: 0, dl: false },
      [e2.id]: { e: e2, pos: e2.pos.slice(), vel: e2.vel.slice(), age: 0, dl: false },
      [e3.id]: { e: e3, pos: e3.pos.slice(), vel: e3.vel.slice(), age: 0, dl: false },
    };
    // Simulate stale STT lock on e1 and old TWS pin on e3, while current cursor target is e2
    R.mode = 'STT';
    R.sttSet = [e1.id];
    P.twsSalvo = true;
    P.twsPinnedIds = [e3.id];
    R.tgt = e2.id;

    // Press U -> clears old TWS(e3) & STT(e1), switches to TWS, pins [T1]=e2
    toggleTwsSalvo(W);
    const twsAfterU1 = Boolean(P.twsSalvo);
    const t1AfterU1 = (P.twsPinnedIds && P.twsPinnedIds[0]) || null;
    const sttClearedOnU1 = R.sttSet.length;

    // Press T (cycleTarget) -> switches R.tgt and auto-follows [T1] to new target
    cycleTarget(W);
    const tgtAfterCycleT = R.tgt;
    const t1AfterCycleT = (P.twsPinnedIds && P.twsPinnedIds[0]) || null;

    // Press U again on the already-pinned target -> toggles TWS off cleanly
    toggleTwsSalvo(W);
    const twsAfterU2SameTgt = Boolean(P.twsSalvo);

    // Re-enable TWS on current target, kill it, and run stepRadar -> auto-follows surviving track
    toggleTwsSalvo(W);
    const deadEnt = W.escorts.find((e) => e.id === R.tgt);
    if (deadEnt) deadEnt.alive = false;
    stepRadar(W, P, 0.25);
    const t1AfterKillAutoFollow = (P.twsPinnedIds && P.twsPinnedIds[0]) || null;

    return {
      twsAfterU1, t1AfterU1, sttClearedOnU1,
      t1AfterCycleT, tgtAfterCycleT,
      twsAfterU2SameTgt,
      t1AfterKillAutoFollow,
    };
  })()`);

  assert.equal(res.twsAfterU1, true, 'U-key on non-pinned target must keep/enable TWS and re-pin');
  assert.notEqual(res.t1AfterU1, null);
  assert.equal(res.sttClearedOnU1, 0, 'U-key must clear old STT locks');
  assert.equal(res.t1AfterCycleT, res.tgtAfterCycleT, 'T-key target cycle must auto-follow TWS [T1] to new target');
  assert.equal(res.twsAfterU2SameTgt, false, 'Second U-key on already-pinned target must toggle TWS off');
  assert.ok(res.t1AfterKillAutoFollow != null && res.t1AfterKillAutoFollow !== res.tgtAfterCycleT,
    'When pinned TWS target is destroyed, radar must auto-follow to a surviving target');
});

test('F-35C(Nuke) isolates Mission 5.5 EAM B61-12 from general-combat JDAM-guided B61-13 with honest 9km/14.5km blast', () => {
  const { ev } = createGameSandbox(false);

  const res = ev<{
    m55Bomb: string | null;
    m55HasB6113: boolean;
    m11HasB6113: boolean;
    m11BombType: string | null;
    m11Wsel: number;
    m11Ammo: number;
    firedCount: number;
    coreDead: boolean;
    shockDamaged: boolean;
    shockAlive: boolean;
    farUntouched: boolean;
    waveIsTactical: boolean;
  }>(`(() => {
    // 1) Mission 5.5 keeps EAM B61-12 completely isolated
    const W55 = newWorld({ mission: 5.5, aircraft: 'f35c_nuke', air: true });
    const m55Bomb = W55.player.bombType || null;
    const m55HasB6113 = Boolean(W55.player.hasB61_13);

    // 2) General combat / Free Flight equips B61-13 JDAM-guided tactical nuke
    const W11 = newWorld({ mission: 11, aircraft: 'f35c_nuke', air: true });
    const P = W11.player;
    P.pos = [0, 7500, 0]; P.f = [0, 0, 1]; P.vel = [0, 0, 290];
    const m11HasB6113 = Boolean(P.hasB61_13);
    const m11BombType = P.bombType || null;
    const m11Wsel = P.wsel;
    const m11Ammo = P.st.sdb || 0;

    // Pin a target on tactical map at 16 km ahead and fire B61-13
    const gx = 0, gz = 16000;
    const gy = terrainH(gx, gz);
    P.sdbPts = [[gx, gy, gz]];
    fireSdb(W11);
    const firedCount = W11.sdbs.length;

    // Place 3 test ground targets at 5 km (inside 9.0 km lethal), 11.5 km (shockwave ring), and 18 km (outside 14.5 km)
    const gCore = { id: 901, kind: 'sam', name: 'Core SAM', pos: [gx + 5000, terrainH(gx + 5000, gz), gz], hp: 2000, hpMax: 2000, alive: true, r: 14 };
    const gShock = { id: 902, kind: 'sam', name: 'Shock SAM', pos: [gx + 11500, terrainH(gx + 11500, gz), gz], hp: 2000, hpMax: 2000, alive: true, r: 14 };
    const gFar = { id: 903, kind: 'sam', name: 'Far SAM', pos: [gx + 18000, terrainH(gx + 18000, gz), gz], hp: 2000, hpMax: 2000, alive: true, r: 14 };
    W11.ground = [gCore, gShock, gFar];

    // Detonate the launched B61-13 at the pinned point
    const b = W11.sdbs[0];
    b.pos = [gx, gy + 10, gz];
    sdbExplode(W11, b, b.pos);

    return {
      m55Bomb, m55HasB6113,
      m11HasB6113, m11BombType, m11Wsel, m11Ammo, firedCount,
      coreDead: !gCore.alive,
      shockDamaged: gShock.hp < 2000,
      shockAlive: gShock.alive,
      farUntouched: gFar.alive && gFar.hp === 2000,
      waveIsTactical: Boolean(W11.nukeWave && W11.nukeWave.isTacticalB6113),
    };
  })()`);

  assert.equal(res.m55Bomb, 'b61', 'Mission 5.5 F-35C(Nuke) must retain EAM B61-12');
  assert.equal(res.m55HasB6113, false, 'Mission 5.5 must not swap to B61-13');
  assert.equal(res.m11HasB6113, true, 'General-mode F-35C(Nuke) must equip B61-13');
  assert.equal(res.m11BombType, null, 'General-mode F-35C(Nuke) must not equip EAM B61');
  assert.equal(res.m11Wsel, 5, 'F-35C(Nuke) must default to slot 5 (B61-13)');
  assert.equal(res.m11Ammo, 2, 'F-35C(Nuke) must carry 2x B61-13');
  assert.equal(res.firedCount, 1, 'B61-13 must launch toward tactical map ping');
  assert.equal(res.coreDead, true, 'Target within 9.0 km lethal core must be destroyed');
  assert.equal(res.shockDamaged, true, 'Target at 11.5 km (9.0~14.5 km outer shockwave) must take shock damage');
  assert.equal(res.shockAlive, true, 'High-HP target in outer shockwave ring should be damaged proportionally');
  assert.equal(res.farUntouched, true, 'Target at 18 km (beyond 14.5 km honest radius) must receive zero damage');
  assert.equal(res.waveIsTactical, true, 'B61-13 detonation must spawn tactical W.nukeWave VFX');
});

test('All 84 AC_FLAVOR encyclopedia entries obey Ace Combat prose, <=2 acronym parens, translated nickname, and zero-meta-jargon standards', () => {
  const { ev } = createGameSandbox(false);
  const audit = ev<{
    totalAc: number;
    missing: string[];
    thin: string[];
    tooManyParens: string[];
    missingNickname: string[];
    hasMeta: string[];
    wpnErrors: string[];
  }>(`(() => {
    const allKeys = Object.keys(AIRCRAFT);
    const missing = [];
    const thin = [];
    const tooManyParens = [];
    const missingNickname = [];
    const hasMeta = [];
    const stripCorner = (s) => String(s || '').replace(/「[^」]*」/g, '');
    const metaRe = /테크트리|해금|선행|KP|스윔레인|무료 시작|슬롯\\s*[1-9]/;
    const nickRe = /「[^」]+\\([^)]+\\)」/;
    for (const k of allKeys) {
      const fl = AC_FLAVOR[k];
      if (!fl) { missing.push(k); continue; }
      const lines = Array.isArray(fl) ? fl : (Array.isArray(fl.lines) ? fl.lines : []);
      if (lines.length < 5) thin.push(k + ':' + lines.length);
      let outerParenCount = 0;
      for (const s of lines) {
        const clean = stripCorner(s);
        const m = clean.match(/\\([^()]*\\)/g);
        if (m) outerParenCount += m.length;
        if (metaRe.test(clean)) hasMeta.push(k + ':' + s.slice(0, 40));
      }
      if (outerParenCount > 2) tooManyParens.push(k + ':' + outerParenCount);
      const lastLine = lines[lines.length - 1] || '';
      if (!nickRe.test(lastLine)) missingNickname.push(k + ':' + lastLine.slice(0, 40));
    }
    const wpnErrors = [];
    for (const [wk, wf] of Object.entries(WPN_FLAVOR)) {
      if (!wf || !Array.isArray(wf.lines) || wf.lines.length < 5) {
        wpnErrors.push(wk + ':missing_or_thin');
        continue;
      }
      if (/[()]/.test(stripCorner(wf.title)) || /[()]/.test(stripCorner(wf.sub))) wpnErrors.push(wk + ':title_sub_paren');
      if (/322|313|\\[마스터리/.test(wf.title)) wpnErrors.push(wk + ':legacy_typo:' + wf.title);
      let wp = 0;
      for (const s of wf.lines) {
        const c = stripCorner(s);
        const m = c.match(/\\([^()]*\\)/g);
        if (m) wp += m.length;
        if (metaRe.test(c)) wpnErrors.push(wk + ':meta:' + s.slice(0, 30));
      }
      if (wp > 2) wpnErrors.push(wk + ':parens=' + wp);
      if (!nickRe.test(wf.lines[wf.lines.length - 1] || '')) wpnErrors.push(wk + ':no_nickname');
    }
    return { totalAc: allKeys.length, missing, thin, tooManyParens, missingNickname, hasMeta, wpnErrors };
  })()`);

  assert.equal(audit.totalAc, 106);
  assert.deepEqual([...audit.missing], [], 'Every aircraft must have an AC_FLAVOR entry');
  assert.deepEqual([...audit.thin], [], 'Every AC_FLAVOR entry must have >=5 prose sentences');
  assert.deepEqual([...audit.tooManyParens], [], 'Every AC_FLAVOR entry may contain at most 2 outer acronym parentheses outside 「...」');
  assert.deepEqual([...audit.missingNickname], [], 'Every AC_FLAVOR entry must end with a translated 「애칭(번역명)」 nickname');
  assert.deepEqual([...audit.hasMeta], [], 'No AC_FLAVOR entry may contain meta tech-tree jargon');
  assert.deepEqual([...audit.wpnErrors], [], 'All 166 WPN_FLAVOR entries must obey unified naming, >=5 sentences, <=2 acronym parens, translated nickname, and zero meta/typos');
});

test('ADF-11F Raven: 7th-gen metadata, 5 core 6G auto-unlock (0 KP), 3D models & SEL_COL', () => {
  const { ctx, ev } = createGameSandbox(true);
  ctx.loadTechTree();

  const res = ev<{
    gen: string;
    genIdx: number;
    genNum: number;
    beforeLocked: boolean;
    directBuyOk: boolean;
    fourOfFiveLocked: boolean;
    fourProgOwned: number;
    fourProgTotal: number;
    fiveUnlocked: boolean;
    fiveInHangar: boolean;
    hasModel: boolean;
    hasCoreModel: boolean;
    hasSelCol: boolean;
    hasPlslGun: boolean;
  }>(`(() => {
    const node = TECH_TREE_AIRCRAFT.adf11f;
    const beforeLocked = !isTreeAircraftUnlocked('adf11f');
    TECH_TREE_STATE.kp = { usa: 9999, rus: 9999, rok: 9999, eur: 9999, chn: 9999 };
    const directBuyOk = unlockTreeAircraft('adf11f').ok;

    // Unlock 4 of the 5 core 6G aircraft (f47, pakdp, gcap, j50) -> still locked
    TECH_TREE_STATE.unlockedAc.f47 = true;
    TECH_TREE_STATE.unlockedAc.pakdp = true;
    TECH_TREE_STATE.unlockedAc.gcap = true;
    TECH_TREE_STATE.unlockedAc.j50 = true;
    checkAutoUnlockAircraft();
    const prog4 = getAutoUnlockProgress('adf11f');
    const fourOfFiveLocked = !isTreeAircraftUnlocked('adf11f');

    // Unlock the 5th core 6G aircraft (x02s) -> automatic 0 KP unlock of adf11f!
    TECH_TREE_STATE.unlockedAc.x02s = true;
    checkAutoUnlockAircraft();
    const fiveUnlocked = isTreeAircraftUnlocked('adf11f');
    const fiveInHangar = selAcOrder(1).includes('adf11f');

    return {
      gen: node.gen,
      genIdx: node.genIdx,
      genNum: getAircraftGenNum('adf11f'),
      beforeLocked,
      directBuyOk,
      fourOfFiveLocked,
      fourProgOwned: prog4.ownedCount,
      fourProgTotal: prog4.total,
      fiveUnlocked,
      fiveInHangar,
      hasModel: Boolean(MODELS.adf11f && MODELS.adf11f.parts && MODELS.adf11f.parts.length > 0),
      hasCoreModel: Boolean(MODELS.adf11_core && MODELS.adf11_core.parts && MODELS.adf11_core.parts.length > 0),
      hasSelCol: Array.isArray(SEL_COL.adf11f) && SEL_COL.adf11f.length === 3,
      hasPlslGun: Boolean(AIRCRAFT.adf11f && AIRCRAFT.adf11f.isPlslGun),
    };
  })()`);

  assert.equal(res.gen, '7');
  assert.equal(res.genIdx, 5);
  assert.equal(res.genNum, 7.0);
  assert.equal(res.beforeLocked, true, 'ADF-11F must start locked');
  assert.equal(res.directBuyOk, false, 'ADF-11F must not be directly purchasable with KP');
  assert.equal(res.fourProgOwned, 4);
  assert.equal(res.fourProgTotal, 5);
  assert.equal(res.fourOfFiveLocked, true, 'ADF-11F must stay locked with only 4/5 core 6G jets');
  assert.equal(res.fiveUnlocked, true, 'ADF-11F must auto-unlock when all 5 core 6G jets (f47, pakdp, gcap, j50, x02s) are owned');
  assert.equal(res.fiveInHangar, true, 'Auto-unlocked ADF-11F must appear in hangar selection');
  assert.equal(res.hasModel, true, 'MODELS.adf11f must be defined');
  assert.equal(res.hasCoreModel, true, 'MODELS.adf11_core must be defined for RAW-F detached core');
  assert.equal(res.hasSelCol, true, 'SEL_COL.adf11f must be defined');
  assert.equal(res.hasPlslGun, true, 'ADF-11F must use fixed PLSL gun');
});

test('ADF-11F Raven: PLSL gun ballistics (zero recoil, cloud attenuation), QAAM, PLSL Weapon UAV, and UAV<->QAAM mutual exclusion', () => {
  const { ev } = createGameSandbox(false);

  const res = ev<{
    qaamG: number;
    plslSpeed: number;
    plslNoGravity: boolean;
    plslZeroRecoil: boolean;
    plslIsLaser: boolean;
    clearDmg: number;
    cloudDmg: number;
    uavSpawned: number;
    uavArePlsl: boolean;
    uavFiredPlsl: boolean;
    mutexUavOverwritesQaam: boolean;
    mutexQaamOverwritesUav: boolean;
    uavPlusTlsOk: boolean;
    qaamPlusTlsOk: boolean;
  }>(`(() => {
    const ac = AIRCRAFT.adf11f;
    // 1) Fixed PLSL firing in clear weather vs overcast cloud band (3500m)
    const Wc = newWorld({ mission: 11, aircraft: 'adf11f', air: true });
    Wc.weather = 'clear';
    const Pc = Wc.player;
    Pc.pos = [0, 3500, 0]; Pc.f = [0, 0, 1]; Pc.vel = [0, 0, 300];
    Pc.wsel = 4;
    const preF = Pc.f.slice();
    Pc.bayOpenT = 1.0;
    stepPlayerGun(Wc, Pc, { gun: true }, 0.25);
    const bClear = Wc.bullets[Wc.bullets.length - 1];
    const plslZeroRecoil = (!Pc.gunRecoilActive && (Pc.gunRecoilN || 0) === 0 && Math.abs(Pc.f[0] - preF[0]) < 1e-6 && Math.abs(Pc.f[1] - preF[1]) < 1e-6);

    const Wo = newWorld({ mission: 11, aircraft: 'adf11f', air: true });
    Wo.weather = 'overcast';
    const Po = Wo.player;
    Po.pos = [0, 3500, 0]; Po.f = [0, 0, 1]; Po.vel = [0, 0, 300];
    Po.wsel = 4; Po.bayOpenT = 1.0;
    stepPlayerGun(Wo, Po, { gun: true }, 0.25);
    const bCloud = Wo.bullets[Wo.bullets.length - 1];

    // 2) PLSL Weapon UAV deployment & laser firing
    const Wu = newWorld({ mission: 11, aircraft: 'adf11f', air: true });
    const Pu = Wu.player;
    Pu.hasUav45 = true; Pu.uavType = 'raven_plsl'; Pu.st.uav45 = 2;
    Pu.pos = [0, 4000, 0]; Pu.f = [0, 0, 1]; Pu.vel = [0, 0, 280];
    deployUav45(Wu, Pu);
    const drones = (Wu.wingmen || []).filter((w) => w.isRavenPlslUav);
    // Place an enemy 1.1km directly ahead of drone 0 so it fires a PLSL burst
    let uavFiredPlsl = false;
    if (drones[0]) {
      const d0 = drones[0];
      const tgt = { id: 777, kind: 'escort', code: 'f15', pos: V.madd(d0.pos, d0.f, 1100), vel: [0, 0, 0], f: [0, 0, -1], r: [1, 0, 0], u: [0, 1, 0], hp: 100, hpMax: 100, alive: true };
      Wu.escorts = [tgt];
      Wu.bullets = [];
      d0.tgt = tgt;
      d0.uavGunCd = 0;
      stepUav45SuperAgility(Wu, d0, 0.05);
      uavFiredPlsl = Wu.bullets.some((b) => b.isPlsl && b.wing && b.wing.isRavenPlslUav);
    }

    // 3) Pylon UAV <-> QAAM mutual exclusion + free mixing of TLS with either
    const schema = getPylonSchema(ac, 1);
    const findOpt = (stId, wpnId) => {
      const st = schema.stations.find((s) => s.id === stId);
      return st ? st.options.findIndex((o) => o.wpnId === wpnId) : -1;
    };
    let sel1 = {};
    for (const s of schema.stations) sel1[s.id] = s.defaultIdx || 0;
    // Pick QAAM on SP-L, then pick PLSL UAV on SP-R -> QAAM must be cleared
    sel1['SP-L'] = findOpt('SP-L', 'qaam');
    sel1['SP-R'] = findOpt('SP-R', 'raven_plsl');
    sel1 = enforcePylonMutualExclusion(ac, sel1, 'SP-R', 1).selections;
    const L1 = compilePylonLoadout(ac, sel1, 1);

    // Now pick QAAM on SP-L -> PLSL UAV on SP-R must be cleared
    sel1['SP-L'] = findOpt('SP-L', 'qaam');
    sel1 = enforcePylonMutualExclusion(ac, sel1, 'SP-L', 1).selections;
    const L2 = compilePylonLoadout(ac, sel1, 1);

    // Mix PLSL UAV + ZOI-TLS simultaneously -> both present!
    let selUavTls = {};
    for (const s of schema.stations) selUavTls[s.id] = s.defaultIdx || 0;
    selUavTls['SP-L'] = findOpt('SP-L', 'raven_plsl');
    selUavTls['SP-C'] = findOpt('SP-C', 'tls_raven');
    selUavTls['SP-R'] = findOpt('SP-R', 'empty');
    selUavTls = enforcePylonMutualExclusion(ac, selUavTls, 'SP-C', 1).selections;
    const LUavTls = compilePylonLoadout(ac, selUavTls, 1);

    // Mix QAAM + ZOI-TLS simultaneously -> both present!
    let selQaamTls = {};
    for (const s of schema.stations) selQaamTls[s.id] = s.defaultIdx || 0;
    selQaamTls['SP-L'] = findOpt('SP-L', 'qaam');
    selQaamTls['SP-C'] = findOpt('SP-C', 'tls_raven');
    selQaamTls['SP-R'] = findOpt('SP-R', 'empty');
    selQaamTls = enforcePylonMutualExclusion(ac, selQaamTls, 'SP-C', 1).selections;
    const LQaamTls = compilePylonLoadout(ac, selQaamTls, 1);

    return {
      qaamG: WPN.qaam ? WPN.qaam.gmax : 0,
      plslSpeed: bClear ? Math.round(V.len(bClear.vel)) : 0,
      plslNoGravity: Boolean(bClear && bClear.noGravity),
      plslZeroRecoil,
      plslIsLaser: Boolean(bClear && bClear.isPlsl && bClear.isPulseLaser),
      clearDmg: bClear ? bClear.dmg : 0,
      cloudDmg: bCloud ? bCloud.dmg : 0,
      uavSpawned: drones.length,
      uavArePlsl: drones.length === 2 && drones.every((d) => d.isRavenPlslUav && d.code.startsWith('WPN-UAV')),
      uavFiredPlsl,
      mutexUavOverwritesQaam: (L1.uav45 > 0 && L1.aim9Type !== 'qaam'),
      mutexQaamOverwritesUav: (L2.aim9Type === 'qaam' && !L2.uav45),
      uavPlusTlsOk: Boolean(LUavTls.uav45 > 0 && LUavTls.hasTls),
      qaamPlusTlsOk: Boolean(LQaamTls.aim9Type === 'qaam' && LQaamTls.hasTls),
    };
  })()`);

  assert.equal(res.qaamG, 62, 'QAAM must have 62G TVC agility');
  assert.equal(res.plslSpeed, 2600, 'PLSL bolt muzzle velocity must be 2,600 m/s');
  assert.equal(res.plslNoGravity, true, 'PLSL bolts must ignore gravity');
  assert.equal(res.plslZeroRecoil, true, 'PLSL must have zero recoil');
  assert.equal(res.plslIsLaser, true, 'PLSL bullets must carry isPlsl & isPulseLaser flags');
  assert.ok(res.cloudDmg < res.clearDmg * 0.55, `PLSL must attenuate in overcast cloud band (clear=${res.clearDmg}, cloud=${res.cloudDmg})`);
  assert.equal(res.uavSpawned, 2, 'PLSL Weapon UAV must deploy 2 autonomous drones');
  assert.equal(res.uavArePlsl, true, 'Deployed drones must be WPN-UAV PLSL drones');
  assert.equal(res.uavFiredPlsl, true, 'PLSL Weapon UAV must fire PLSL pulse laser bursts');
  assert.equal(res.mutexUavOverwritesQaam, true, 'Equipping PLSL UAV must auto-clear QAAM');
  assert.equal(res.mutexQaamOverwritesUav, true, 'Equipping QAAM must auto-clear PLSL UAV');
  assert.equal(res.uavPlusTlsOk, true, 'PLSL UAV + ZOI-TLS must be freely combinable');
  assert.equal(res.qaamPlusTlsOk, true, 'QAAM + ZOI-TLS must be freely combinable');
});

test('ADF-11F Raven: Dual 7G gimmicks (N-key OPT:OVERDRIVE / CORE:HYPER + lethal-hit RAW-F core survival & resupply restore) + 7G G-LOC', () => {
  const { ev } = createGameSandbox(false);

  const res = ev<{
    modeA: string;
    modeB: string;
    glocPos: number;
    glocNeg: number;
    glocAoaImmune: boolean;
    survivedFirstKill: boolean;
    detachedFlag: boolean;
    coreHpPct: number;
    coreStealthLock: number;
    coreWingJettisoned: boolean;
    coreKeptPlsl: boolean;
    coreGlocImmune: boolean;
    diedSecondKill: boolean;
    restoredAfterResupply: boolean;
  }>(`(() => {
    const tA = evalGen6Trait('adf11f', { mach: 1.5, aoaDeg: 4, altM: 8000, override: 'A' });
    const tB = evalGen6Trait('adf11f', { mach: 0.7, aoaDeg: 18, altM: 5000, override: 'B' });
    const gBase = getGlocProfile(AIRCRAFT.adf11f, false);
    const gAoa = getGlocProfile(AIRCRAFT.adf11f, true);

    const W = newWorld({ mission: 11, aircraft: 'adf11f', air: true });
    const P = W.player;
    P.hasUav45 = true; P.st.uav45 = 2;
    P.hasTls = true;
    P.hasSdb = true; P.st.sdb = 4;
    P.hp = 10;

    // 1st lethal combat hit -> RAW-F wing jettison, ADF-11 core survives with 45% HP
    killAc(W, P, '적 미사일 직격');
    const survivedFirstKill = Boolean(P.alive);
    const detachedFlag = Boolean(P.ravenCoreDetached);
    const coreHpPct = P.hp / P.ac.hp;
    const coreStealthLock = P.stealthLock;
    const coreWingJettisoned = (!P.hasUav45 && P.st.uav45 === 0 && !P.hasTls && !P.hasSdb && P.st.sdb === 0);
    const coreKeptPlsl = P.st.gun > 0;
    const coreGlocImmune = Boolean(getGlocProfile(AIRCRAFT.adf11f, false, P).immune);

    // Base resupply restores intact ADF-11F
    P.pos = [0, terrainH(0, 0) + 5, 0];
    P.vel = [0, 0, 2];
    P.onGround = true;
    P.rsT = 4.5;
    stepResupply(W, P, 0.2);
    const restoredAfterResupply = (!P.ravenCoreDetached && P.hp === P.ac.hp);

    // Detach again, then 2nd lethal hit kills P permanently
    killAc(W, P, '1차 격추');
    killAc(W, P, '2차 코어 직격');
    const diedSecondKill = !P.alive;

    return {
      modeA: tA.label,
      modeB: tB.label,
      glocPos: gBase.posOnset,
      glocNeg: gBase.negOnset,
      glocAoaImmune: Boolean(gAoa.immune),
      survivedFirstKill,
      detachedFlag,
      coreHpPct,
      coreStealthLock,
      coreWingJettisoned,
      coreKeptPlsl,
      coreGlocImmune,
      diedSecondKill,
      restoredAfterResupply,
    };
  })()`);

  assert.equal(res.modeA, 'OPT:OVERDRIVE');
  assert.equal(res.modeB, 'CORE:HYPER');
  assert.equal(res.glocPos, 28.0, '7G ADF-11F G-LOC positive threshold must be 28.0G');
  assert.equal(res.glocNeg, -12.0, '7G ADF-11F G-LOC negative threshold must be -12.0G');
  assert.equal(res.glocAoaImmune, true, 'AoA limiter disengage must grant G-LOC immunity');
  assert.equal(res.survivedFirstKill, true, '1st lethal combat hit must trigger RAW-F core survival');
  assert.equal(res.detachedFlag, true, 'ravenCoreDetached must become true after 1st lethal hit');
  assert.ok(Math.abs(res.coreHpPct - 0.45) < 0.03, `Core survival HP must be ~45%, got ${(res.coreHpPct * 100).toFixed(1)}%`);
  assert.equal(res.coreStealthLock, 2200, 'Detached core must shrink stealth lock distance to 2.2 km');
  assert.equal(res.coreWingJettisoned, true, 'RAW-F jettison must drop wing weapons (UAV/TLS/SDB)');
  assert.equal(res.coreKeptPlsl, true, 'Detached ADF-11 core must retain fixed PLSL gun');
  assert.equal(res.coreGlocImmune, true, 'Detached ADF-11 core must grant G-LOC immunity');
  assert.equal(res.restoredAfterResupply, true, 'Base resupply must restore intact ADF-11F RAW-F unit');
  assert.equal(res.diedSecondKill, true, '2nd lethal hit in detached core must kill player normally');
});

test('5G / 6G / 7G enemy wave matching: progressive 5G stealth scaling + 1~2 real-world 6G enemies for 7G player', () => {
  const { ctx, ev } = createGameSandbox(false);
  ctx.loadTechTree();

  const res = ev<{
    g45Max5g: number;
    g45Max6g: number;
    g5Max5g: number;
    g5Max6g: number;
    g5Avg5g: number;
    g6Max5g: number;
    g6Max6g: number;
    g6Avg5g: number;
    g7Avg5gShare: number;
    g7Min6g: number;
    g7Max6g: number;
    g7Codes6g: string[];
  }>(`(() => {
    const sample = (acKey, trials) => {
      let max5 = 0, max6 = 0, min6 = 99, sum5 = 0, sumShare5 = 0;
      const seen6 = new Set();
      for (let i = 0; i < trials; i++) {
        const W = newWorld({ mission: 5, aircraft: acKey, air: true });
        let c5 = 0, c6 = 0;
        const tot = Math.max(1, W.escorts.length);
        for (const e of W.escorts) {
          const et = ENEMY_TYPES[e.code];
          if (et && et.genIdx === 3) c5++;
          if (et && et.genIdx === 4) { c6++; seen6.add(e.code); }
        }
        if (c5 > max5) max5 = c5;
        if (c6 > max6) max6 = c6;
        if (c6 < min6) min6 = c6;
        sum5 += c5;
        sumShare5 += c5 / tot;
      }
      return { max5, max6, min6, avg5: sum5 / trials, avgShare5: sumShare5 / trials, seen6: Array.from(seen6) };
    };
    const r45 = sample('f15k', 25);
    const r5 = sample('kf21_b3', 35);
    const r6 = sample('f47', 35);
    const r7 = sample('adf11f', 35);
    return {
      g45Max5g: r45.max5, g45Max6g: r45.max6,
      g5Max5g: r5.max5, g5Max6g: r5.max6, g5Avg5g: r5.avg5,
      g6Max5g: r6.max5, g6Max6g: r6.max6, g6Avg5g: r6.avg5,
      g7Avg5gShare: r7.avgShare5,
      g7Min6g: r7.min6, g7Max6g: r7.max6,
      g7Codes6g: r7.seen6,
    };
  })()`);

  assert.ok(res.g45Max5g <= 1, `4.5G player must face <=1 5G enemy per wave, got ${res.g45Max5g}`);
  assert.equal(res.g45Max6g, 0, '4.5G player must not face 6G enemies');
  assert.ok(res.g5Max5g <= 2, `5G player must face <=2 5G enemies per wave, got ${res.g5Max5g}`);
  assert.equal(res.g5Max6g, 0, '5G player must not face 6G enemies');
  assert.ok(res.g6Max5g <= 3, `6G player must face <=3 5G enemies per wave, got ${res.g6Max5g}`);
  assert.ok(res.g6Avg5g > res.g5Avg5g, `6G player must face more 5G enemies on average than 5G player (6G=${res.g6Avg5g.toFixed(2)}, 5G=${res.g5Avg5g.toFixed(2)})`);
  assert.equal(res.g6Max6g, 0, '6G player must not face 6G enemy pool');
  assert.ok(res.g7Avg5gShare >= 0.35, `7G player must face ~50% 5G enemies (got ${(res.g7Avg5gShare * 100).toFixed(1)}%)`);
  assert.ok(res.g7Min6g >= 1 && res.g7Max6g <= 2, `7G player must face 1~2 real-world 6G enemies per wave, got min=${res.g7Min6g}, max=${res.g7Max6g}`);
  const real6gSet = new Set(['f47', 'fx', 'gc', 'fc', 'kx', 'f3', 'j50', 'j36', 'pd', 'pda']);
  for (const c of [...res.g7Codes6g]) {
    assert.ok(real6gSet.has(c), `Unexpected 6G enemy code ${c} (must be real-world 6G pool)`);
  }
});

test('5 New 6th-Gen Carrier & Strike Aircraft (F/A-XX, J-36, FCAS NGF, PAK-DA, KF-XX): specs, 3D models, traits, pylons & unchanged ADF-11F unlock', () => {
  const { ctx, ev } = createGameSandbox(true);
  ctx.loadTechTree();

  const res = ev<{
    keysOk: boolean;
    carrierFaxx: boolean;
    carrierFcas: boolean;
    carrierJ36: boolean;
    carrierPakda: boolean;
    carrierKfxx: boolean;
    pakdaGun: number;
    pakdaStructG: number;
    j36FlameCount: number;
    modelsOk: boolean;
    selColOk: boolean;
    flavorOk: boolean;
    pylonsOk: boolean;
    traitsCycleOk: boolean;
    faxxDeckMode: string;
    faxxStrikeMode: string;
    j36CruiseMode: string;
    j36TrijetMode: string;
    fcasCloudMode: string;
    fcasCombatMode: string;
    pakdaStealthMode: string;
    pakdaEvadeMode: string;
    kfxxCruiseMode: string;
    kfxxDogMode: string;
    adfReqs: string[];
    adfLockedWithNew6gOnly: boolean;
    gloc6gOnsets: number[];
  }>(`(() => {
    const new5 = ['faxx', 'j36', 'fcas', 'pakda', 'kfxx'];
    const keysOk = new5.every((k) => Boolean(AIRCRAFT[k] && TECH_TREE_AIRCRAFT[k] && TECH_TREE_AIRCRAFT[k].gen === '6' && RADAR_PROFILE[k] && AIRCRAFT_WING_TYPE[k] === 'STEALTH_TAILLESS'));
    const modelsOk = new5.every((k) => Boolean(MODELS[k] && MODELS[k].parts && MODELS[k].parts.length >= 10));
    const selColOk = new5.every((k) => Array.isArray(SEL_COL[k]) && SEL_COL[k].length === 3);
    const flavorOk = new5.every((k) => Array.isArray(AC_FLAVOR[k]) && AC_FLAVOR[k].length >= 5);
    const pylonsOk = new5.every((k) => {
      const s = getPylonSchema(AIRCRAFT[k], 3);
      return Boolean(s && Array.isArray(s.stations) && s.stations.length >= 6);
    });

    // Verify all 5 dedicated 6G traits cycle cleanly via [N]
    let traitsCycleOk = true;
    for (const k of new5) {
      if (!GEN6_TRAIT_SPEC[k]) { traitsCycleOk = false; break; }
      const W = newWorld({ mission: 1, aircraft: k, air: true });
      if (W.player.gen6Override !== 'AUTO') traitsCycleOk = false;
      cycleGen6TraitMode(W);
      if (W.player.gen6Override !== 'A' || W.player.gen6Trait.modeId !== GEN6_TRAIT_SPEC[k].modeA.id) traitsCycleOk = false;
      cycleGen6TraitMode(W);
      if (W.player.gen6Override !== 'B' || W.player.gen6Trait.modeId !== GEN6_TRAIT_SPEC[k].modeB.id) traitsCycleOk = false;
      cycleGen6TraitMode(W);
      if (W.player.gen6Override !== 'AUTO') traitsCycleOk = false;
    }

    // Verify AUTO mode switches for all 5 dedicated traits
    const faxxDeckMode = evalGen6Trait('faxx', { override: 'AUTO', mach: 0.35, gear: true }).modeId;
    const faxxStrikeMode = evalGen6Trait('faxx', { override: 'AUTO', mach: 1.45, gear: false }).modeId;
    const j36CruiseMode = evalGen6Trait('j36', { override: 'AUTO', mach: 0.85, thr: 0.72, ab: false }).modeId;
    const j36TrijetMode = evalGen6Trait('j36', { override: 'AUTO', mach: 1.65, thr: 1.0, ab: true }).modeId;
    const fcasCloudMode = evalGen6Trait('fcas', { override: 'AUTO', mach: 0.95, tgtDistM: 28000 }).modeId;
    const fcasCombatMode = evalGen6Trait('fcas', { override: 'AUTO', mach: 0.72, tgtDistM: 6000, aoaDeg: 18 }).modeId;
    const pakdaStealthMode = evalGen6Trait('pakda', { override: 'AUTO', mach: 0.78, mslThreat: false }).modeId;
    const pakdaEvadeMode = evalGen6Trait('pakda', { override: 'AUTO', mach: 0.78, mslThreat: true }).modeId;
    const kfxxCruiseMode = evalGen6Trait('kfxx', { override: 'AUTO', mach: 1.25, aoaDeg: 3 }).modeId;
    const kfxxDogMode = evalGen6Trait('kfxx', { override: 'AUTO', mach: 0.68, aoaDeg: 19 }).modeId;

    // Critical invariant: ADF-11F Raven unlock requirements remain strictly unchanged
    TECH_TREE_STATE.unlockedAc = { faxx: true, j36: true, fcas: true, pakda: true, kfxx: true };
    checkAutoUnlockAircraft();
    const adfLockedWithNew6gOnly = !isTreeAircraftUnlocked('adf11f');

    const gloc6gOnsets = new5.map((k) => getGlocProfile(AIRCRAFT[k], false).posOnset);

    return {
      keysOk,
      carrierFaxx: isCarrierCapableAc('faxx'),
      carrierFcas: isCarrierCapableAc('fcas'),
      carrierJ36: isCarrierCapableAc('j36'),
      carrierPakda: isCarrierCapableAc('pakda'),
      carrierKfxx: isCarrierCapableAc('kfxx'),
      pakdaGun: AIRCRAFT.pakda.gun,
      pakdaStructG: AIRCRAFT.pakda.structG,
      j36FlameCount: (MODELS.j36 && MODELS.j36.flames) ? MODELS.j36.flames.length : 0,
      modelsOk,
      selColOk,
      flavorOk,
      pylonsOk,
      traitsCycleOk,
      faxxDeckMode,
      faxxStrikeMode,
      j36CruiseMode,
      j36TrijetMode,
      fcasCloudMode,
      fcasCombatMode,
      pakdaStealthMode,
      pakdaEvadeMode,
      kfxxCruiseMode,
      kfxxDogMode,
      adfReqs: Array.from(TECH_TREE_AIRCRAFT.adf11f.autoUnlockReqs),
      adfLockedWithNew6gOnly,
      gloc6gOnsets,
    };
  })()`);

  assert.equal(res.keysOk, true, 'All 5 new 6G aircraft must exist in AIRCRAFT, TECH_TREE_AIRCRAFT, RADAR_PROFILE, and STEALTH_TAILLESS wing type');
  assert.equal(res.carrierFaxx, true, 'F/A-XX must be carrier-capable');
  assert.equal(res.carrierFcas, true, 'FCAS NGF must be carrier-capable');
  assert.equal(res.carrierJ36, false, 'J-36 is land-based heavy strike');
  assert.equal(res.carrierPakda, false, 'PAK-DA is land-based strategic flying-wing bomber');
  assert.equal(res.carrierKfxx, false, 'KF-XX is land-based ROKAF fighter');
  assert.equal(res.pakdaGun, 0, 'PAK-DA stealth bomber must be gunless');
  assert.equal(res.pakdaStructG, 7.5, 'PAK-DA flying wing structural G-limit must be 7.5G');
  assert.equal(res.j36FlameCount, 3, 'J-36 trijet 3D model must define 3 engine nozzle flames');
  assert.equal(res.modelsOk, true, 'All 5 new 6G aircraft must define procedural 3D models');
  assert.equal(res.selColOk, true, 'All 5 new 6G aircraft must define SEL_COL colors');
  assert.equal(res.flavorOk, true, 'All 5 new 6G aircraft must define 5-line AC_FLAVOR entries');
  assert.equal(res.pylonsOk, true, 'All 5 new 6G aircraft must define rich custom pylon schemas');
  assert.equal(res.traitsCycleOk, true, 'All 5 new 6G aircraft must cycle dedicated traits via [N] key');
  assert.equal(res.faxxDeckMode, 'DECK-LIFT');
  assert.equal(res.faxxStrikeMode, 'STRIKE-SC');
  assert.equal(res.j36CruiseMode, 'CENTER-OFF');
  assert.equal(res.j36TrijetMode, 'TRI-SURGE');
  assert.equal(res.fcasCloudMode, 'GHOST-NET');
  assert.equal(res.fcasCombatMode, 'OMNI-BURST');
  assert.equal(res.pakdaStealthMode, 'DEEP-CLOAK');
  assert.equal(res.pakdaEvadeMode, 'EW-BARRAGE');
  assert.equal(res.kfxxCruiseMode, 'STRIKE-LO');
  assert.equal(res.kfxxDogMode, 'BORAMAE-DF');
  assert.deepEqual([...res.adfReqs], ['f47', 'pakdp', 'gcap', 'j50', 'x02s'], 'ADF-11F unlock requirements MUST remain strictly unchanged');
  assert.equal(res.adfLockedWithNew6gOnly, true, 'Owning only the 5 new 6G aircraft must NOT unlock ADF-11F');
  assert.ok(res.gloc6gOnsets.every((g) => g >= 11.0), 'All 5 new real 6G aircraft must receive 6G G-LOC profile');
});

test('17-Aircraft Global Expansion (Japan 6th Nation, China EW/Bombers, Europe Tornado ECR & Swedish Saab Line): specs, gimmicks, migration & unchanged ADF-11F', () => {
  const { ctx, ev, store } = createGameSandbox(true);

  // 1. Legacy 5-nation save migration -> jpn KP initialized to 0 & 3 new starters auto-unlocked
  store.set('fs_tech_tree_v1', JSON.stringify({
    kp: { usa: 40, rus: 15, rok: 10, eur: 20, chn: 12 },
    unlockedAc: { f4e: true },
    unlockedWpn: {},
  }));
  ctx.loadTechTree();

  const res = ev<{
    regularNations: string[];
    migJpnKp: number;
    migStartersOk: boolean;
    jpnAcCount: number;
    jpnWpnCount: number;
    wpnsOk: boolean;
    asm3Speed: number;
    all17ModelsOk: boolean;
    all17SelColOk: boolean;
    all17FlavorOk: boolean;
    all17PylonsOk: boolean;
    f35bJpCarrier: boolean;
    f35bJpStovl: boolean;
    f3SeaMode: string;
    f3DogMode: string;
    f3CycleOk: boolean;
    f3GlocOnset: number;
    j16dOk: boolean;
    tornadoEcrOk: boolean;
    h6kOk: boolean;
    h20Ok: boolean;
    viggenRevOn: boolean;
    viggenDecelFaster: boolean;
    viggenReverseVel: number;
    gripenFasterResupply: boolean;
    gripenFeedsGcap: boolean;
    transferJpnOk: boolean;
    adfReqs: string[];
    adfLockedWithF3: boolean;
  }>(`(() => {
    const new17 = [
      'f4ej_kai', 'f1_jp', 'f15j', 'f2a', 'x2_jp', 'f15jsi', 'f35a_jp', 'f35b_jp', 'f3_jp',
      'j16d', 'h6k', 'h20',
      'tornado_ecr', 'j35j', 'ja37', 'gripen_c', 'gripen_e',
    ];
    const migJpnKp = TECH_TREE_STATE.kp.jpn;
    const migStartersOk = Boolean(
      isTreeAircraftUnlocked('f4ej_kai') &&
      isTreeAircraftUnlocked('f1_jp') &&
      isTreeAircraftUnlocked('j35j')
    );

    const jpnAcCount = Object.values(TECH_TREE_AIRCRAFT).filter((n) => n.nation === 'jpn').length;
    const jpnWpnCount = (TECH_TREE_WEAPONS.jpn || []).length;

    const wpnsOk = Boolean(
      WPN.aam3 && WPN.aam5 && WPN.aam4b &&
      typeof ASHM_ASM2 === 'object' && ASHM_ASM2.name === 'ASM-2' &&
      typeof ASHM_ASM3 === 'object' && ASHM_ASM3.name === 'ASM-3' &&
      typeof ASHM_RBS15 === 'object' && ASHM_RBS15.name === 'RBS-15F'
    );
    const asm3Speed = ASHM_ASM3.speed;

    const all17ModelsOk = new17.every((k) => Boolean(MODELS[k] && MODELS[k].parts && MODELS[k].parts.length >= 8));
    const all17SelColOk = new17.every((k) => Array.isArray(SEL_COL[k]) && SEL_COL[k].length === 3);
    const all17FlavorOk = new17.every((k) => Array.isArray(AC_FLAVOR[k]) && AC_FLAVOR[k].length >= 5);
    const all17PylonsOk = new17.every((k) => {
      const s = getPylonSchema(AIRCRAFT[k], 3);
      return Boolean(s && Array.isArray(s.stations) && s.stations.length >= 4);
    });

    // F-35B JASDF carrier + STOVL
    const f35bJpCarrier = isCarrierCapableAc('f35b_jp');
    const f35bJpStovl = Boolean(
      AIRCRAFT.f35b_jp &&
      AIRCRAFT.f35b_jp.hasViff &&
      AIRCRAFT.f35b_jp.viffMode === 'STOVL_ONLY' &&
      AIRCRAFT.f35b_jp.viffMaxKt === 200
    );

    // F-3 ISANKE-JP 6G trait + 14G G-LOC
    const f3SeaMode = evalGen6Trait('f3_jp', { override: 'AUTO', mach: 1.35, altM: 400, aoaDeg: 4 }).modeId;
    const f3DogMode = evalGen6Trait('f3_jp', { override: 'AUTO', mach: 0.72, altM: 2500, aoaDeg: 18 }).modeId;
    const Wf3 = newWorld({ mission: 1, aircraft: 'f3_jp', air: true });
    let f3CycleOk = Wf3.player.gen6Override === 'AUTO';
    cycleGen6TraitMode(Wf3);
    f3CycleOk = f3CycleOk && Wf3.player.gen6Override === 'A' && Wf3.player.gen6Trait.modeId === 'SEA_INTERCEPT';
    cycleGen6TraitMode(Wf3);
    f3CycleOk = f3CycleOk && Wf3.player.gen6Override === 'B' && Wf3.player.gen6Trait.modeId === 'DOGFIGHT_TV';
    cycleGen6TraitMode(Wf3);
    f3CycleOk = f3CycleOk && Wf3.player.gen6Override === 'AUTO';
    const f3GlocOnset = getGlocProfile(AIRCRAFT.f3_jp, false).posOnset;

    // China EW & Bombers + Europe Tornado ECR
    const j16dOk = Boolean(AIRCRAFT.j16d.hasJammer && AIRCRAFT.j16d.gun === 0 && getAircraftDatalink('j16d').id === 'JIDS');
    const tornadoEcrOk = Boolean(
      AIRCRAFT.tornado_ecr.hasJammer &&
      AIRCRAFT.tornado_ecr.gun === 0 &&
      AIRCRAFT_WING_TYPE.tornado_ecr === 'SWING_WING' &&
      Array.isArray(TFR_SPEC.capableAc) && TFR_SPEC.capableAc.includes('tornado_ecr')
    );
    const h6kOk = Boolean(AIRCRAFT.h6k.gun === 0 && AIRCRAFT.h6k.structG === 6.5 && AIRCRAFT_CLASS.h6k.cat === 'BOMBER');
    const h20Ok = Boolean(AIRCRAFT.h20.gun === 0 && AIRCRAFT.h20.structG === 7.5 && AIRCRAFT_WING_TYPE.h20 === 'STEALTH_TAILLESS');

    // JA 37 Viggen Thrust Reverser: faster ground braking & reverse taxi from standstill
    const Wv = newWorld({ mission: 1, aircraft: 'ja37', air: false });
    const Wf = newWorld({ mission: 1, aircraft: 'f16', air: false });
    const fDirV = Wv.player.f.slice();
    const fDirF = Wf.player.f.slice();
    Wv.player.onGround = true; Wv.player.gear = true; Wv.player.thr = 0; Wv.player.vel = V.mul(fDirV, 65);
    Wf.player.onGround = true; Wf.player.gear = true; Wf.player.thr = 0; Wf.player.vel = V.mul(fDirF, 65);
    const brkInput = { pitch: 0, roll: 0, yaw: 0, thrUp: false, thrDn: false, ab: false, brake: true, fire: false };
    for (let i = 0; i < 60; i++) {
      stepPlayer(Wv, Wv.player, brkInput, 1 / 60);
      stepPlayer(Wf, Wf.player, brkInput, 1 / 60);
    }
    const viggenRevOn = Boolean(Wv.player.thrustRevOn);
    const viggenSpdAfter = V.dot(Wv.player.vel, Wv.player.f);
    const f16SpdAfter = V.dot(Wf.player.vel, Wf.player.f);
    const viggenDecelFaster = viggenSpdAfter < f16SpdAfter - 4;

    // Reverse taxi test from standstill
    const WvRev = newWorld({ mission: 1, aircraft: 'ja37', air: false });
    WvRev.player.onGround = true; WvRev.player.gear = true; WvRev.player.thr = 0; WvRev.player.vel = [0, 0, 0];
    for (let i = 0; i < 90; i++) stepPlayer(WvRev, WvRev.player, brkInput, 1 / 60);
    const viggenReverseVel = V.dot(WvRev.player.vel, WvRev.player.f);

    // Gripen Bas 90 fast resupply (~35% faster than F-16) & GCAP progression link
    const Wg = newWorld({ mission: 1, aircraft: 'gripen_e', air: false });
    const WfRes = newWorld({ mission: 1, aircraft: 'f16', air: false });
    for (const Wtmp of [Wg, WfRes]) {
      Wtmp.player.pos = [0, 0, 0];
      Wtmp.player.onGround = true;
      Wtmp.player.vel = [0, 0, 0];
      Wtmp.player.fuel = 10;
      Wtmp.player.rsT = 0;
    }
    // 1.9s = 114 frames: Gripen E (~1.62s) finishes rearm, F-16 (~2.5s) is still rearming
    for (let i = 0; i < 114; i++) {
      stepResupply(Wg, Wg.player, 1 / 60);
      stepResupply(WfRes, WfRes.player, 1 / 60);
    }
    const gripenFasterResupply = Boolean(
      AIRCRAFT.gripen_e.resupplyMul > 1.4 &&
      Wg.player.subsys && Wg.player.subsys.rearmDone === true &&
      (!WfRes.player.subsys || !WfRes.player.subsys.rearmDone)
    );
    const gripenFeedsGcap = Array.isArray(TECH_TREE_AIRCRAFT.gcap.prereq) && TECH_TREE_AIRCRAFT.gcap.prereq.includes('gripen_e');

    // Cross-nation 3:1 KP transfer into Japan
    const beforeUsa = TECH_TREE_STATE.kp.usa;
    const beforeJpn = TECH_TREE_STATE.kp.jpn;
    const xfer = transferNationKillPoints('usa', 'jpn', 5);
    const transferJpnOk = Boolean(xfer && xfer.ok && TECH_TREE_STATE.kp.usa === beforeUsa - 15 && TECH_TREE_STATE.kp.jpn === beforeJpn + 5);

    // Critical invariant: ADF-11F unlock requirements MUST remain strictly unchanged
    TECH_TREE_STATE.unlockedAc = { f3_jp: true, faxx: true, j36: true, fcas: true, pakda: true, kfxx: true };
    checkAutoUnlockAircraft();
    const adfLockedWithF3 = !isTreeAircraftUnlocked('adf11f');

    return {
      regularNations: Array.from(REGULAR_NATIONS),
      migJpnKp,
      migStartersOk,
      jpnAcCount,
      jpnWpnCount,
      wpnsOk,
      asm3Speed,
      all17ModelsOk,
      all17SelColOk,
      all17FlavorOk,
      all17PylonsOk,
      f35bJpCarrier,
      f35bJpStovl,
      f3SeaMode,
      f3DogMode,
      f3CycleOk,
      f3GlocOnset,
      j16dOk,
      tornadoEcrOk,
      h6kOk,
      h20Ok,
      viggenRevOn,
      viggenDecelFaster,
      viggenReverseVel,
      gripenFasterResupply,
      gripenFeedsGcap,
      transferJpnOk,
      adfReqs: Array.from(TECH_TREE_AIRCRAFT.adf11f.autoUnlockReqs),
      adfLockedWithF3,
    };
  })()`);

  assert.deepEqual([...res.regularNations], ['usa', 'rus', 'rok', 'eur', 'chn', 'jpn'], 'REGULAR_NATIONS must include Japan as the 6th regular nation');
  assert.equal(res.migJpnKp, 0, 'Legacy 5-nation save migration must initialize jpn KP to 0');
  assert.equal(res.migStartersOk, true, 'Legacy save migration must auto-unlock f4ej_kai, f1_jp, and j35j starters');
  assert.equal(res.jpnAcCount, 9, 'Japan tree must contain 9 playable aircraft');
  assert.equal(res.jpnWpnCount, 15, 'Japan weapons tree must contain 15 weapon nodes');
  assert.equal(res.wpnsOk, true, 'Japanese & Swedish domestic weapons (AAM-3/5/4B, ASM-2/3, RBS-15F) must be defined');
  assert.equal(res.asm3Speed, 1020, 'ASM-3 supersonic ramjet anti-ship missile must cruise at 1020 m/s (Mach 3)');
  assert.equal(res.all17ModelsOk, true, 'All 17 new aircraft must define procedural 3D models');
  assert.equal(res.all17SelColOk, true, 'All 17 new aircraft must define SEL_COL colors');
  assert.equal(res.all17FlavorOk, true, 'All 17 new aircraft must define 5-line AC_FLAVOR entries');
  assert.equal(res.all17PylonsOk, true, 'All 17 new aircraft must define custom pylon schemas');
  assert.equal(res.f35bJpCarrier, true, 'F-35B JASDF must be carrier-capable');
  assert.equal(res.f35bJpStovl, true, 'F-35B JASDF must have STOVL capability');
  assert.equal(res.f3SeaMode, 'SEA_INTERCEPT', 'F-3 ISANKE-JP AUTO mode must enter SEA_INTERCEPT at high speed / maritime altitude');
  assert.equal(res.f3DogMode, 'DOGFIGHT_TV', 'F-3 ISANKE-JP AUTO mode must enter DOGFIGHT_TV at high AoA dogfight');
  assert.equal(res.f3CycleOk, true, 'F-3 ISANKE-JP must cycle cleanly via [N] key');
  assert.ok(res.f3GlocOnset >= 11.0, 'F-3 must receive real 6G G-LOC profile');
  assert.equal(res.j16dOk, true, 'J-16D must be gunless EW jammer on JIDS datalink');
  assert.equal(res.tornadoEcrOk, true, 'Tornado ECR must be gunless swing-wing TFR EW jammer');
  assert.equal(res.h6kOk, true, 'H-6K must be gunless 6.5G heavy bomber');
  assert.equal(res.h20Ok, true, 'H-20 must be gunless 7.5G stealth flying-wing bomber');
  assert.equal(res.viggenRevOn, true, 'JA 37 Viggen must activate thrust reverser under ground braking');
  assert.equal(res.viggenDecelFaster, true, 'JA 37 Viggen thrust reverser must decelerate significantly faster than F-16 on ground');
  assert.ok(res.viggenReverseVel < -1.0, `JA 37 Viggen must support reverse taxi from standstill (got ${res.viggenReverseVel.toFixed(2)} m/s)`);
  assert.equal(res.gripenFasterResupply, true, 'Gripen Bas 90 turnaround must resupply significantly faster than F-16');
  assert.equal(res.gripenFeedsGcap, true, 'Gripen E must feed into GCAP prerequisites');
  assert.equal(res.transferJpnOk, true, 'Cross-nation 3:1 KP transfer into Japan must work cleanly');
  assert.deepEqual([...res.adfReqs], ['f47', 'pakdp', 'gcap', 'j50', 'x02s'], 'ADF-11F unlock requirements MUST remain strictly unchanged');
  assert.equal(res.adfLockedWithF3, true, 'Owning F-3 and other new 6G aircraft without the original 5 prerequisites must NOT unlock ADF-11F');
});

test('Subsystem FCS-off NaN collapse fix: all RSS_PROFILE entries are complete, rotateBasis self-heals, and 13 repaired jets stay controllable with FCS OFF', () => {
  const { ev } = createGameSandbox(false);

  const res = ev<{
    malformedRss: string[];
    nanRecovered: boolean;
    collinearRecovered: boolean;
    failedJets: string[];
  }>(`(() => {
    const malformedRss = [];
    for (const [k, r] of Object.entries(RSS_PROFILE)) {
      if (!r || !Number.isFinite(r.div) || r.div <= 0 || !Number.isFinite(r.pitchBoost) || r.pitchBoost <= 0 || !Number.isFinite(r.damp) || r.damp <= 0) {
        malformedRss.push(k);
      }
    }

    // 1) rotateBasis direct NaN & degenerate basis recovery
    const b1 = { f: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0] };
    rotateBasis(b1, [NaN, NaN, NaN], 1 / 60);
    const nanRecovered = (
      b1.f.every(Number.isFinite) && b1.r.every(Number.isFinite) && b1.u.every(Number.isFinite) &&
      Math.abs(V.len(b1.f) - 1) < 1e-4 && Math.abs(V.len(b1.r) - 1) < 1e-4 && Math.abs(V.len(b1.u) - 1) < 1e-4 &&
      Math.abs(V.dot(V.cross(b1.u, b1.f), b1.r) - 1) < 1e-3
    );

    const b2 = { f: [0, 0, 1], r: [0, 0, 1], u: [0, 0, 0] };
    rotateBasis(b2, [0.5, 0.2, 0.3], 1 / 60);
    const collinearRecovered = (
      b2.f.every(Number.isFinite) && b2.r.every(Number.isFinite) && b2.u.every(Number.isFinite) &&
      Math.abs(V.len(b2.u) - 1) < 1e-4 &&
      Math.abs(V.dot(V.cross(b2.u, b2.f), b2.r) - 1) < 1e-3
    );

    // 2) All 13 previously malformed RSS aircraft stay finite, orthonormal, and responsive under FCS OFF
    const targets = ['f15e', 'mig29kr', 'tornado_gr4', 'j15', 'j15t', 'rafale_m', 'f35b_eur', 'f35a', 'yak141', 'su30sm2', 'j35', 'x02s', 'adf11f'];
    const failedJets = [];
    for (const k of targets) {
      const W = newWorld({ mission: 11, aircraft: k, air: true });
      const P = W.player;
      if (k === 'adf11f') P.ravenCoreDetached = true; // test detached core directly with FCS OFF too
      const sys = initSubsystems(P);
      sys.computer.dmg = sys.computer.max;
      sys.computer.ratio = 1;
      sys.computer.sev = 1;
      sys.computer.dead = true;
      P.fcs = false;
      const f0 = P.f.slice();
      for (let i = 0; i < 60; i++) {
        stepPlayer(W, P, { pitch: 0.7, roll: 0.4, yaw: 0.1, thr: 0.8 }, 1 / 60);
      }
      const finiteOk = P.w.every(Number.isFinite) && P.f.every(Number.isFinite) && P.r.every(Number.isFinite) && P.u.every(Number.isFinite) && P.pos.every(Number.isFinite);
      const orthoOk = Math.abs(V.len(P.u) - 1) < 1e-3 && Math.abs(V.dot(V.cross(P.u, P.f), P.r) - 1) < 1e-2;
      const movedOk = V.dist(P.f, f0) > 0.05;
      if (!finiteOk || !orthoOk || !movedOk) {
        failedJets.push(k + ':' + JSON.stringify({ finiteOk, orthoOk, movedOk, w: P.w, u: P.u }));
      }
    }

    return { malformedRss, nanRecovered, collinearRecovered, failedJets };
  })()`);

  assert.deepEqual([...res.malformedRss], [], 'Every RSS_PROFILE entry must define finite positive div, pitchBoost, and damp');
  assert.equal(res.nanRecovered, true, 'rotateBasis must reject NaN angular velocity without collapsing basis');
  assert.equal(res.collinearRecovered, true, 'rotateBasis must recover from degenerate collinear r===f / u===0 basis');
  assert.deepEqual([...res.failedJets], [], 'All 13 repaired RSS aircraft must stay orthonormal and controllable with FCS OFF');
});

test('ADF-11F Raven auto-detaches RAW-F on catastrophic damage (wing/engines/FCS), clears RAW-F fires, and switches core to single-engine mode', () => {
  const { ev } = createGameSandbox(true);

  const res = ev<{
    twinBeforeDetach: boolean;
    wingDetachOk: boolean;
    wingFiresCleared: boolean;
    wingFcsRestored: boolean;
    singleAfterDetach: boolean;
    coreFlameCount: number;
    engDetachOk: boolean;
    engFaultsCleared: boolean;
    fcsDetachOk: boolean;
    secondCoreEngDeadNoReDetach: boolean;
    secondCoreEngFlameout: boolean;
  }>(`(() => {
    const makeRaven = () => {
      const W = newWorld({ mission: 11, aircraft: 'adf11f', air: true });
      const P = W.player;
      initSubsystems(P);
      return { W, P };
    };

    // Case A: Wing severed while on fire & FCS off -> immediate RAW-F detach, fires cleared, FCS restored, single-engine active
    const a = makeRaven();
    const twinBeforeDetach = isSingleEngineAc(a.P.ac, a.P) === false;
    igniteAircraftPart(a.W, a.P, 'wingL', null, true);
    igniteAircraftPart(a.W, a.P, 'engL', null, true);
    a.P.fcs = false;
    a.P.w = [NaN, 1.5, -2.0];
    addSubsysDmg(a.W, a.P, 'wingL', a.P.subsys.wingL.max * 1.2);
    const wingDetachOk = a.P.ravenCoreDetached === true && a.P.alive === true;
    const wingFiresCleared = getActiveFireParts(a.P).length === 0;
    const wingFcsRestored = a.P.fcs === true && a.P.w.every(Number.isFinite);
    const singleAfterDetach = isSingleEngineAc(a.P.ac, a.P) === true;
    const coreFlameCount = Array.isArray(MODELS.adf11_core && MODELS.adf11_core.flames) ? MODELS.adf11_core.flames.length : -1;

    // Case B: Both RAW-F engines inoperable (extinguished + dead) while HP > 0 -> immediate RAW-F detach, core engine fresh
    const b = makeRaven();
    b.P.engExtinguished = { L: true, R: false };
    b.P.subsys.engL.dead = true;
    b.P.subsys.engL.ratio = 1;
    b.P.engFuelCut = { L: true, R: true };
    addSubsysDmg(b.W, b.P, 'engR', b.P.subsys.engR.max * 1.2);
    const engDetachOk = b.P.ravenCoreDetached === true && b.P.alive === true;
    const engFaultsCleared = !b.P.engExtinguished.L && !b.P.engExtinguished.R && !b.P.engFuelCut.L && !b.P.engFuelCut.R && !b.P.subsys.engL.dead && !b.P.subsys.engR.dead;

    // Case C: FCS computer destroyed on intact RAW-F -> immediate RAW-F detach & core FCS restored
    const c = makeRaven();
    addSubsysDmg(c.W, c.P, 'computer', c.P.subsys.computer.max * 1.2);
    const fcsDetachOk = c.P.ravenCoreDetached === true && c.P.fcs === true && !c.P.subsys.computer.dead;

    // Case D: Once detached, ADF-11 core behaves as single-engine (destroying engL knocks out engR too, no 2nd detach)
    const hpBefore = a.P.hp;
    addSubsysDmg(a.W, a.P, 'engL', a.P.subsys.engL.max * 1.2);
    const secondCoreEngDeadNoReDetach = a.P.ravenCoreDetached === true && a.P.subsys.engL.dead === true && a.P.subsys.engR.dead === true && a.P.hp === hpBefore;
    stepPlayer(a.W, a.P, { pitch: 0, roll: 0, yaw: 0, thr: 0.8 }, 1 / 60);
    const secondCoreEngFlameout = a.P.heat <= 0.23 && a.P.ab === false;

    return {
      twinBeforeDetach,
      wingDetachOk,
      wingFiresCleared,
      wingFcsRestored,
      singleAfterDetach,
      coreFlameCount,
      engDetachOk,
      engFaultsCleared,
      fcsDetachOk,
      secondCoreEngDeadNoReDetach,
      secondCoreEngFlameout,
    };
  })()`);

  assert.equal(res.twinBeforeDetach, true, 'Intact ADF-11F (with RAW-F) must be twin-engine');
  assert.equal(res.wingDetachOk, true, 'Severing a RAW-F wing must auto-detach into ADF-11 core');
  assert.equal(res.wingFiresCleared, true, 'RAW-F fires must be cleared upon core detachment');
  assert.equal(res.wingFcsRestored, true, 'ADF-11 core must restore FCS ON and finite angular velocity upon detachment');
  assert.equal(res.singleAfterDetach, true, 'Detached ADF-11 core must be judged as a single-engine aircraft');
  assert.equal(res.coreFlameCount, 1, 'MODELS.adf11_core must render a single central exhaust flame');
  assert.equal(res.engDetachOk, true, 'Total RAW-F propulsion loss must auto-detach into ADF-11 core');
  assert.equal(res.engFaultsCleared, true, 'Core detachment must clear RAW-F engine cut/extinguished/dead flags');
  assert.equal(res.fcsDetachOk, true, 'Destroying RAW-F FCS computer must auto-detach into ADF-11 core with FCS restored');
  assert.equal(res.secondCoreEngDeadNoReDetach, true, 'After detach, destroying core engine must follow single-engine failure without a second detach');
  assert.equal(res.secondCoreEngFlameout, true, 'After detached core engine dies, propulsion heat must drop to flameout floor (0.22)');
});

test('Datalink integrity: X-02S and ADF-11F use OMNI-DL, J-35 uses JIDS, and every aircraft maps to a valid DATALINK_STANDARDS key', () => {
  const { ev } = createGameSandbox(false);

  const res = ev<{
    x02sId: string;
    adf11fId: string;
    j35Id: string;
    f35aId: string;
    f35bEurId: string;
    invalidKeys: string[];
  }>(`(() => {
    const invalidKeys = [];
    for (const [k, dlId] of Object.entries(AIRCRAFT_DATALINK)) {
      if (!DATALINK_STANDARDS[dlId]) invalidKeys.push(k + '->' + dlId);
    }
    return {
      x02sId: getAircraftDatalink('x02s').id,
      adf11fId: getAircraftDatalink('adf11f').id,
      j35Id: getAircraftDatalink('j35').id,
      f35aId: getAircraftDatalink('f35a').id,
      f35bEurId: getAircraftDatalink('f35b_eur').id,
      invalidKeys,
    };
  })()`);

  assert.equal(res.x02sId, 'OMNI', 'X-02S Strike Wyvern must use OMNI-DL');
  assert.equal(res.adf11fId, 'OMNI', 'ADF-11F Raven must use OMNI-DL');
  assert.equal(res.j35Id, 'JIDS', 'J-35 must use valid Chinese JIDS datalink');
  assert.equal(res.f35aId, 'LINK16', 'F-35A must resolve to valid LINK16 datalink');
  assert.equal(res.f35bEurId, 'LINK16', 'F-35B (EUR) must resolve to valid LINK16 datalink');
  assert.deepEqual([...res.invalidKeys], [], 'Every AIRCRAFT_DATALINK entry must reference a valid key in DATALINK_STANDARDS');
});

test('Hangar top header 2-row action toolbar has zero button overlaps and stays inside viewport bounds across 1024px–1920px', () => {
  const { ev } = createGameSandbox(true);

  const res = ev<{
    overlaps: string[];
    outOfBounds: string[];
    shellCollisions: string[];
    checkedViewports: number[];
  }>(`(() => {
    const stubCtx = {
      save() {}, restore() {}, beginPath() {}, closePath() {}, moveTo() {}, lineTo() {},
      arc() {}, rect() {}, clip() {}, fill() {}, stroke() {}, fillRect() {}, strokeRect() {},
      fillText() {}, strokeText() {}, setLineDash() {}, translate() {}, rotate() {}, scale() {},
      measureText(s) { return { width: String(s || '').length * 6.2 }; },
      createLinearGradient() { return { addColorStop() {} }; },
      createRadialGradient() { return { addColorStop() {} }; },
    };

    const overlaps = [];
    const outOfBounds = [];
    const shellCollisions = [];
    const viewports = [1024, 1280, 1366, 1920];
    const headerActs = new Set(['openMultiplayer', 'openWingmanConfig', 'openTechTree', 'openBgmManager', 'toggleMute', 'openReplayArchive', 'openResetModal', 'toggleSpMode']);

    for (const w of viewports) {
      VW = w;
      VH = 800;
      const sel = {
        t: 1, mission: 1, ai: 0, lo: new Array(128).fill(0), acUp: new Array(128).fill(false),
        diff: 'normal', spMode: false, hits: [], m5DropOpen: false, acScroll: 0, nationFilter: 'all',
      };
      drawSelect(stubCtx, sel);
      const padX = Math.max(24, Math.floor((VW - 1360) / 2));
      const usableW = VW - padX * 2;
      const hdrHits = sel.hits.filter((h) => h.y < 142 && (h.diff || h.ms != null || headerActs.has(h.act)));

      // Must include 6 difficulty + 7 mission tabs + at least 7 utility buttons (8 if SP unlocked)
      if (hdrHits.length < 20) {
        outOfBounds.push('VW=' + w + ':expected>=20_got_' + hdrHits.length);
      }

      for (const h of hdrHits) {
        if (h.x < padX || (h.x + h.w) > (padX + usableW) || h.w <= 0 || h.h <= 0) {
          outOfBounds.push('VW=' + w + ':' + (h.act || h.diff || h.ms) + '@x=' + h.x + ',w=' + h.w);
        }
        // Check Row 1 right edge does not collide with DesktopHudShell fullscreen button (fixed top:10..38, right:12..112)
        if (h.y < 40 && (h.x + h.w) > (VW - 115)) {
          shellCollisions.push('VW=' + w + ':' + (h.act || h.diff) + '@right=' + (h.x + h.w) + 'vs' + (VW - 115));
        }
      }

      for (let i = 0; i < hdrHits.length; i++) {
        for (let j = i + 1; j < hdrHits.length; j++) {
          const a = hdrHits[i], b = hdrHits[j];
          const xOv = a.x < b.x + b.w && b.x < a.x + a.w;
          const yOv = a.y < b.y + b.h && b.y < a.y + a.h;
          if (xOv && yOv) {
            overlaps.push('VW=' + w + ':' + (a.act || a.diff || a.ms) + '<->' + (b.act || b.diff || b.ms));
          }
        }
      }
    }
    return { overlaps, outOfBounds, shellCollisions, checkedViewports: viewports };
  })()`);

  assert.deepEqual([...res.overlaps], [], 'Hangar top header buttons must have 0 overlaps at all tested viewports');
  assert.deepEqual([...res.outOfBounds], [], 'All Hangar top header buttons must stay inside [padX, padX + usableW]');
  assert.deepEqual([...res.shellCollisions], [], 'Row 1 buttons must stay clear of top-right DesktopHudShell fullscreen button');
});

test('Pylon Airframe Cap Engine & Deduplication: 0 duplicates, 100% official presets valid, over-cap blocked & auto-clamped across all 106 aircraft', () => {
  const { ev } = createGameSandbox(false);

  const res = ev<{
    totalAc: number;
    duplicates: string[];
    presetViolations: string[];
    f47OverCapBlocked: boolean;
    f47SanitizedArh: number;
    f47CompiledAim120: number;
    harrierOverCapBlocked: boolean;
    harrierCompiledAim120: number;
  }>(`(() => {
    const keys = Object.keys(AIRCRAFT);
    const duplicates = [];
    const presetViolations = [];

    for (const k of keys) {
      const ac = AIRCRAFT[k];
      const sch = getPylonSchema(ac, 1);
      for (const st of sch.stations) {
        const seen = new Set();
        for (const o of st.options) {
          if (o.wpnId === 'empty') continue;
          const m = getPylonOptMeta(ac, o.wpnId, o.qty);
          const sig = m.name + '#' + o.qty;
          if (seen.has(sig)) duplicates.push(k + ':' + st.id + ':' + sig);
          seen.add(sig);
        }
      }
      const missionLists = [
        [1, ac.loadouts],
        [2, ac.loadouts2],
        [3, ac.loadouts3],
        [4, ac.loadouts4],
      ];
      for (const [m, arr] of missionLists) {
        if (!Array.isArray(arr)) continue;
        arr.forEach((lo, idx) => {
          const sel = presetToPylonConfig(ac, lo, m);
          const val = validatePylonSelection(ac, sel, m);
          if (!val.ok) presetViolations.push(k + ':M' + m + '#' + idx + ':' + val.reason);
        });
      }
    }

    // F-47 over-cap stress test: try stuffing every internal bay with max AIM-260 JATM
    const f47 = AIRCRAFT.f47;
    const f47Sch = getPylonSchema(f47, 1);
    const f47Stuffed = {};
    for (const st of f47Sch.stations) {
      const maxArhOpt = st.options
        .filter((o) => o.wpnId !== 'empty' && getPylonOptMeta(f47, o.wpnId, o.qty).cat === 'arh')
        .sort((a, b) => b.qty - a.qty)[0];
      if (maxArhOpt) f47Stuffed[st.id] = maxArhOpt.key;
    }
    const f47Val = validatePylonSelection(f47, f47Stuffed, 1, f47Sch);
    const f47San = sanitizePylonSelections(f47, f47Stuffed, 1, f47Sch);
    const f47SanUse = evaluatePylonUsage(f47, f47San.selections, 1, f47Sch);
    const f47Compiled = compilePylonLoadout(f47, f47Stuffed, 1);

    // Harrier II Plus over-cap stress test
    const h2 = AIRCRAFT.harrier2p;
    const h2Sch = getPylonSchema(h2, 1);
    const h2Stuffed = {};
    for (const st of h2Sch.stations) {
      const heavyOpt = st.options
        .filter((o) => o.wpnId !== 'empty')
        .sort((a, b) => getPylonOptMeta(h2, b.wpnId, b.qty).totalLb - getPylonOptMeta(h2, a.wpnId, a.qty).totalLb)[0];
      if (heavyOpt) h2Stuffed[st.id] = heavyOpt.key;
    }
    const h2Val = validatePylonSelection(h2, h2Stuffed, 1, h2Sch);
    const h2Compiled = compilePylonLoadout(h2, h2Stuffed, 1);

    return {
      totalAc: keys.length,
      duplicates,
      presetViolations,
      f47OverCapBlocked: !f47Val.ok,
      f47SanitizedArh: f47SanUse.arh,
      f47CompiledAim120: f47Compiled.aim120,
      harrierOverCapBlocked: !h2Val.ok,
      harrierCompiledAim120: h2Compiled.aim120,
    };
  })()`);

  assert.equal(res.totalAc, 106);
  assert.deepEqual([...res.duplicates], [], 'All 106 aircraft pylon schemas must have 0 duplicate weapon options');
  assert.deepEqual([...res.presetViolations], [], 'All official M1-M4 presets across 106 aircraft must pass airframe cap validation');
  assert.equal(res.f47OverCapBlocked, true, 'Stuffing all F-47 bays with JATM must fail airframe cap validation');
  assert.ok(res.f47SanitizedArh <= 10, `F-47 sanitized ARH must be <= 10, got ${res.f47SanitizedArh}`);
  assert.ok(res.f47CompiledAim120 <= 10, `F-47 compilePylonLoadout must auto-clamp aim120 <= 10, got ${res.f47CompiledAim120}`);
  assert.equal(res.harrierOverCapBlocked, true, 'Stuffing all Harrier II+ pylons with heaviest stores must exceed max payload');
  assert.ok(res.harrierCompiledAim120 <= 4, `Harrier II+ compiled AMRAAM must be <= 4, got ${res.harrierCompiledAim120}`);
});

test('Pylon Blueprint Anti-Overlap Solver produces 0 overlapping station cards across all 106 aircraft and viewports', () => {
  const { ev } = createGameSandbox(true);

  const res = ev<{ overlaps: string[]; outOfBounds: string[]; checkedCount: number }>(`(() => {
    const viewports = [
      { vw: 1280, vh: 720 },
      { vw: 1600, vh: 900 },
      { vw: 1920, vh: 1080 },
    ];
    const overlaps = [];
    const outOfBounds = [];
    let checkedCount = 0;

    for (const vp of viewports) {
      const mx = Math.max(14, Math.floor((vp.vw - 1220) / 2));
      const mw = Math.min(1220, vp.vw - mx * 2);
      const my = Math.max(12, Math.floor((vp.vh - 760) / 2));
      const mh = Math.min(760, vp.vh - my * 2);
      const hdrH = 48, footH = 74;
      const bodyY = my + hdrH + 6;
      const bodyH = mh - hdrH - footH - 12;
      const bpX = mx + 12;
      const bpW = Math.floor(mw * 0.56);

      for (const k of Object.keys(AIRCRAFT)) {
        const sch = getPylonSchema(AIRCRAFT[k], 1);
        const layout = computePylonCardLayout(sch.stations, bpX, bodyY, bpW, bodyH);
        const nw = layout.nodeW, nh = layout.nodeH;
        const rects = layout.coords.map((c, idx) => ({
          id: sch.stations[idx].id,
          rx: c.sx - nw / 2,
          ry: c.sy - nh / 2,
          w: nw,
          h: nh,
        }));
        checkedCount++;

        for (const p of rects) {
          if (p.rx < bpX + 2 || p.rx + p.w > bpX + bpW - 2 || p.ry < bodyY + 18 || p.ry + p.h > bodyY + bodyH - 18) {
            outOfBounds.push(vp.vw + 'x' + vp.vh + ':' + k + ':' + p.id);
          }
        }
        for (let i = 0; i < rects.length; i++) {
          for (let j = i + 1; j < rects.length; j++) {
            const a = rects[i], b = rects[j];
            if (a.rx < b.rx + b.w && b.rx < a.rx + a.w && a.ry < b.ry + b.h && b.ry < a.ry + a.h) {
              overlaps.push(vp.vw + 'x' + vp.vh + ':' + k + ':' + a.id + '<->' + b.id);
            }
          }
        }
      }
    }
    return { overlaps, outOfBounds, checkedCount };
  })()`);

  assert.equal(res.checkedCount, 106 * 3);
  assert.deepEqual([...res.overlaps], [], 'All 106 aircraft pylon blueprint cards must have 0 overlaps across 1280/1600/1920 viewports');
  assert.deepEqual([...res.outOfBounds], [], 'All 106 aircraft pylon blueprint cards must stay inside blueprint canvas bounds');
});

test('F-15C Eagle (f15) vs F-15E Strike Eagle (f15e) disambiguation and zero duplicate aircraft display names', () => {
  const { ev } = createGameSandbox(false);

  const res = ev<{
    f15Name: string;
    f15eName: string;
    f15Class: string;
    f15eClass: string;
    f15Radar: string;
    dupNames: string[];
  }>(`(() => {
    const seen = new Map();
    const dupNames = [];
    for (const [k, ac] of Object.entries(AIRCRAFT)) {
      const nm = String(ac.name || '').trim();
      if (seen.has(nm)) dupNames.push(seen.get(nm) + '==' + k + ' (' + nm + ')');
      seen.set(nm, k);
    }
    return {
      f15Name: AIRCRAFT.f15.name,
      f15eName: AIRCRAFT.f15e.name,
      f15Class: AIRCRAFT_CLASS.f15.cat,
      f15eClass: AIRCRAFT_CLASS.f15e.cat,
      f15Radar: RADAR_PROFILE.f15.radar,
      dupNames,
    };
  })()`);

  assert.equal(res.f15Name, 'F-15C Eagle');
  assert.equal(res.f15eName, 'F-15E Strike Eagle');
  assert.equal(res.f15Class, 'FIGHTER');
  assert.equal(res.f15eClass, 'STRIKE');
  assert.equal(res.f15Radar, 'AN/APG-63(V)1');
  assert.deepEqual([...res.dupNames], [], 'All 106 aircraft must have unique display names');

  // Verify zero-cost cloud deployment artifacts exist and are well-formed
  assert.equal(fs.existsSync(path.resolve('Dockerfile')), true, 'Dockerfile must exist');
  assert.equal(fs.existsSync(path.resolve('render.yaml')), true, 'render.yaml must exist');
  assert.equal(fs.existsSync(path.resolve('DEPLOYMENT_GUIDE.md')), true, 'DEPLOYMENT_GUIDE.md must exist');
  const serverSrc = fs.readFileSync(path.resolve('server.ts'), 'utf8');
  assert.ok(serverSrc.includes("'/healthz'"), 'server.ts must expose /healthz endpoint');
  assert.ok(serverSrc.includes("'trust proxy'"), 'server.ts must configure trust proxy for reverse-proxy cloud hosts');
});





