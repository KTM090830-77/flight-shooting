import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

function createGameSandbox() {
  const storage = new Map<string, string>();
  const sandbox: Record<string, unknown> = {
    Math,
    Date,
    JSON,
    Object,
    Array,
    Number,
    String,
    Boolean,
    RegExp,
    Error,
    Map,
    Set,
    WeakMap,
    WeakSet,
    Promise,
    parseInt,
    parseFloat,
    isNaN,
    isFinite,
    Infinity,
    NaN,
    undefined,
    console,
    setTimeout: () => 0,
    clearTimeout: () => {},
    performance: { now: () => 0 },
    localStorage: {
      getItem: (k: string) => (storage.has(k) ? storage.get(k)! : null),
      setItem: (k: string, v: string) => { storage.set(k, String(v)); },
      removeItem: (k: string) => { storage.delete(k); },
      clear: () => { storage.clear(); },
    },
    addEventListener: () => {},
    removeEventListener: () => {},
    window: {},
    document: { getElementById: () => null },
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);
  for (const rel of ['public/game/math.js', 'public/game/data.js', 'public/game/sim.js', 'public/game/ai.js']) {
    const code = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    vm.runInContext(code, ctx, { filename: rel });
  }
  return {
    ctx: ctx as Record<string, any>,
    ev: (expr: string) => vm.runInContext(expr, ctx),
  };
}

test('Overhaul 1: Campaign story continuity (M5 Flask, M6 link to M5.6, M3 3G wording, SP era tags)', () => {
  const { ev } = createGameSandbox();
  const SCENARIO = ev('SCENARIO');
  const SP_MISSION_META = ev('SP_MISSION_META');

  // M5 Flask dialogue must NOT claim first meeting / first combat
  const m5Text = SCENARIO[5].intro.map(([, t]: [string, string]) => t).join('\n');
  assert.ok(!m5Text.includes('처음 만나'), 'M5 intro should not claim first meeting with AWACS Flask');
  assert.ok(!m5Text.includes('첫 실전'), 'M5 intro should not claim first combat with AWACS Flask');

  // M6 intro links the 01:20 international airport bombing (M5.6) + nuclear escalation
  const m6Text = SCENARIO[6].intro.map(([, t]: [string, string]) => t).join('\n');
  assert.ok(m6Text.includes('국제공항') || m6Text.includes('잿더미'), 'M6 intro should reference ESF airport bombing');

  // M3 intro should not force assumption of AC-130J / A-10C / Su-34 unlock
  const m3Text = SCENARIO[3].intro.map(([, t]: [string, string]) => t).join('\n');
  assert.ok(!m3Text.includes('AC-130J'), 'M3 intro should not assume player already owns AC-130J');

  // SP timeline badges: SP1~SP4 = AFTER WAR, SP5~SP6 = SIDE STORY
  for (const m of [7, 8, 9, 10]) {
    assert.equal(SP_MISSION_META[m].eraTag, 'AFTER WAR', `SP mission ${m} should be AFTER WAR`);
  }
  for (const m of [12, 13]) {
    assert.equal(SP_MISSION_META[m].eraTag, 'SIDE STORY', `SP mission ${m} should be SIDE STORY`);
  }
});

test('Overhaul 2: ROK 2-branch tech tree, balanced 5G/6G KP costs, and boosted clear KP bonuses', () => {
  const { ev } = createGameSandbox();
  const TT = ev('TECH_TREE_AIRCRAFT');

  // ROK branching: KF-16U -> KF-21 (ANY prereq: kf16u or f15k) -> KF-21 B2 -> KF-21 B3 = 145 KP
  assert.deepEqual(Array.from(TT.kf21.prereq), ['kf16u', 'f15k']);
  assert.equal(TT.kf21.prereqMode, 'ANY');
  assert.equal(TT.kf21.row, 0);
  assert.equal(TT.f15k.row, 1);
  assert.equal(TT.f15k_upg.row, 1);

  const rok5gCost = TT.fa50.cost + TT.kf16u.cost + TT.kf21.cost + TT.kf21_b2.cost + TT.kf21_b3.cost;
  assert.equal(rok5gCost, 145, 'ROK shortest 5G cost should be 145 KP');

  // Verify player can unlock KF-21 directly from KF-16U without buying F-15K
  ev(`
    TECH_TREE_STATE.kp.rok = 200;
    unlockTreeAircraft('fa50');
    unlockTreeAircraft('kf16u');
  `);
  const kf21Res = ev(`unlockTreeAircraft('kf21')`);
  assert.equal(kf21Res.ok, true, 'KF-21 should unlock directly from KF-16U via ANY prereq');

  // RUS, EUR, CHN rebalanced 5G/6G costs
  const rus5g = TT.mig29smt.cost + TT.su27.cost + TT.su47.cost + TT.su75.cost;
  const rus6g = rus5g + TT.pakdp.cost;
  assert.equal(rus5g, 132);
  assert.equal(rus6g, 230);

  const eur5g = TT.m2000.cost + TT.ef2000.cost + TT.f35a_eur.cost;
  const eur6g = eur5g + TT.gcap.cost;
  assert.equal(eur5g, 127);
  assert.equal(eur6g, 229);

  const chn5g = TT.j10c.cost + TT.j16.cost + TT.j20.cost;
  const chn6g = chn5g + TT.j50.cost;
  assert.equal(chn5g, 130);
  assert.equal(chn6g, 230);

  // Clear KP bonuses: M1~3 = 10, M4~6(incl. 5.5/5.6/6.5) = 14, SP1~6 = 20
  assert.equal(ev('getMissionClearKpBonus({ mission: 1 })'), 10);
  assert.equal(ev('getMissionClearKpBonus({ mission: 3 })'), 10);
  assert.equal(ev('getMissionClearKpBonus({ mission: 4 })'), 14);
  assert.equal(ev('getMissionClearKpBonus({ mission: 5.5 })'), 14);
  assert.equal(ev('getMissionClearKpBonus({ mission: 5.6 })'), 14);
  assert.equal(ev('getMissionClearKpBonus({ mission: 6.5 })'), 14);
  assert.equal(ev('getMissionClearKpBonus({ mission: 7 })'), 20);
  assert.equal(ev('getMissionClearKpBonus({ mission: 13 })'), 20);
});

test('Overhaul 3: All 13 3rd-gen starters retain historical Cold War weapons at 0 KP & fire properly', () => {
  const { ev } = createGameSandbox();
  const AIRCRAFT = ev('AIRCRAFT');
  const WPN_FLAVOR = ev('WPN_FLAVOR');

  const starters = ['f4e', 'a7d', 'f8e', 'a4m', 'kf5e', 'mig21', 'su17m4', 'yak38m', 'mirage3', 'jaguar', 'harrier_gr3', 'j7e', 'q5e'];
  for (const key of starters) {
    const m3 = ev(`loadoutsOf(AIRCRAFT['${key}'], 3)`);
    const m4 = ev(`loadoutsOf(AIRCRAFT['${key}'], 4)`);
    assert.ok(m3.length >= 2, `${key} should have >=2 M3 loadouts`);
    assert.ok(m4.length >= 2, `${key} should have >=2 M4 loadouts`);
  }

  // Spot check historical weapons preserved through resolveTreeLoadout with 0 KP
  const f4m3 = ev(`loadoutsOf(AIRCRAFT.f4e, 3)`);
  assert.equal(f4m3[0].agmKind, 'agm12');
  assert.equal(f4m3[0].armKind, 'agm45');
  assert.equal(f4m3[1].agmKind, 'walleye');
  assert.equal(f4m3[1].rocketKind, 'zuni');

  const su17m3 = ev(`loadoutsOf(AIRCRAFT.su17m4, 3)`);
  assert.equal(su17m3[0].armKind, 'kh25mp');
  assert.equal(su17m3[0].agmKind, 'kh23');
  assert.equal(su17m3[0].rocketKind, 's24b');

  const jagm3 = ev(`loadoutsOf(AIRCRAFT.jaguar, 3)`);
  assert.equal(jagm3[0].agmKind, 'as30');
  assert.equal(jagm3[0].bomb, 'bl755');
  assert.equal(jagm3[0].rocketKind, 'sneb68');
  assert.equal(jagm3[1].armKind, 'martel');

  const q5m4 = ev(`loadoutsOf(AIRCRAFT.q5e, 4)`);
  assert.equal(q5m4[0].ashm, 2);
  assert.equal(ev(`ashmSpec(AIRCRAFT.q5e).key`), 'yj8');
  assert.equal(q5m4[0].rocketKind, 'type90');

  // Verify firing AGM-12B, Walleye glide bomb, and Zuni rocket in sim.js
  ev(`
    const W1 = newWorld({ mission: 3, aircraft: 'f4e', loadout: 0, air: true });
    W1.player.agmPt = [0, 0, 2000];
    W1.player.agmDist = 4000;
    fireAgm(W1);
    globalThis.__agm12Count = W1.agms.length;
    globalThis.__agm12SpecName = W1.agms[0] && W1.agms[0].spec && W1.agms[0].spec.name;
    globalThis.__arm45Name = armSpec(W1.player).name;

    const W2 = newWorld({ mission: 3, aircraft: 'f4e', loadout: 1, air: true });
    W2.player.agmPt = [0, 0, 2000];
    W2.player.agmDist = 5000;
    fireAgm(W2);
    globalThis.__walleyeType = W2.bombs[0] && W2.bombs[0].type;
    globalThis.__zuniName = rocketSpec(W2.player).name;
  `);
  assert.equal(ev('globalThis.__agm12Count'), 1);
  assert.equal(ev('globalThis.__agm12SpecName'), 'AGM-12B Bullpup');
  assert.equal(ev('globalThis.__arm45Name'), 'AGM-45 Shrike');
  assert.equal(ev('globalThis.__walleyeType'), 'walleye');
  assert.equal(ev('globalThis.__zuniName'), 'LAU-10 Zuni');

  // Verify all 13 new WPN_FLAVOR entries have 5 sentences and translated nickname 「...」
  const g3FlavorKeys = ['agm12', 'agm45', 'walleye', 'kh23', 'kh25mp', 'as30', 'martel', 'bl755', 'yj8', 'zuni', 's24b', 'sneb68', 'type90'];
  for (const fk of g3FlavorKeys) {
    const entry = WPN_FLAVOR[fk];
    assert.ok(entry, `WPN_FLAVOR missing key ${fk}`);
    assert.equal(entry.lines.length, 5, `WPN_FLAVOR.${fk} should have 5 lines`);
    assert.ok(entry.lines[4].includes('「') && entry.lines[4].includes('」'), `WPN_FLAVOR.${fk} final line should contain translated nickname`);
  }
});

test('Overhaul 4: M5 dual epilogue triggers automatically in either clear order (M5.5->M5.6 and M5.6->M5.5) and selAcOrder supports 5.5/5.6', () => {
  // Order A: M5.5 first, then M5.6
  {
    const { ev } = createGameSandbox();
    ev(`markMissionClearKey('m55')`);
    assert.equal(ev('hasM5DualCleared()'), false);
    const outro1 = ev(`getMissionOutroLines({ mission: 5.5, over: 'CLEAR' })`);
    assert.ok(!outro1.some((l: any) => l.text.includes('통합 기록 열람: 01:20')), 'Should not append dual epilogue after only M5.5');

    ev(`markMissionClearKey('m56')`);
    assert.equal(ev('hasM5DualCleared()'), true);
    const outro2 = ev(`getMissionOutroLines({ mission: 5.6, over: 'CLEAR' })`);
    assert.ok(outro2.some((l: any) => l.text.includes('통합 기록 열람: 01:20')), 'Should auto-append unified epilogue on completing M5.6 after M5.5');
    // Second call should NOT duplicate auto-append (already marked seen), while replay helper still returns it
    const outro3 = ev(`getMissionOutroLines({ mission: 5.6, over: 'CLEAR' })`);
    assert.ok(!outro3.some((l: any) => l.text.includes('통합 기록 열람: 01:20')), 'Auto-append should happen once');
    const replay = ev(`getM5DualEpilogueLines()`);
    assert.ok(replay.length >= 4, 'Manual replay helper should always return unified epilogue lines');
  }

  // Order B: M5.6 first, then M5.5
  {
    const { ev } = createGameSandbox();
    ev(`markMissionClearKey('m56')`);
    ev(`markMissionClearKey('m55')`);
    const outro = ev(`getMissionOutroLines({ mission: 5.5, over: 'CLEAR' })`);
    assert.ok(outro.some((l: any) => l.text.includes('통합 기록 열람: 01:20')), 'Should auto-append unified epilogue on completing M5.5 after M5.6');
    assert.deepEqual(Array.from(ev(`selAcOrder(5.5)`)), ['f35c_nuke']);
    assert.deepEqual(Array.from(ev(`selAcOrder(5.6)`)), ['bm335']);
  }
});

test('Overhaul 5: M6 -> M6.5 transition performs emergency aerial resupply (100% fuel/ammo/CM, >=75% HP)', () => {
  const { ev } = createGameSandbox();
  ev(`
    const W = newWorld({ mission: 6, aircraft: 'f22', loadout: 0, air: true });
    W.player.hp = 10;
    W.player.fuel = 100;
    W.player.st.aim120 = 0;
    W.player.st.cm = 0;
    W.player.st.chaff = 0;
    W.player.st.flare = 0;
    beginMission55Transition(W, 'su57');
    globalThis.__m65Res = {
      hp: W.player.hp,
      hpMin: Math.ceil(W.player.ac.hp * 0.75),
      fuel: W.player.fuel,
      fuelMax: W.player.ac.fuelLb,
      aim120: W.player.st.aim120,
      cm: W.player.st.cm,
    };
  `);
  const res = ev('globalThis.__m65Res');
  assert.ok(res.hp >= res.hpMin, `HP should restore to >=75% (${res.hp} >= ${res.hpMin})`);
  assert.equal(res.fuel, res.fuelMax, 'Fuel should restore to 100%');
  assert.ok(res.aim120 > 0, 'Missiles should be replenished');
  assert.ok(res.cm > 0, 'Countermeasures should be replenished');
});
