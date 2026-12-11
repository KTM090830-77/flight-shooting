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
    ev: (expr: string) => JSON.parse(JSON.stringify(vm.runInContext(expr, ctx))),
  };
}

test('1. All playable aircraft return valid gun muzzle layouts & match real-world multi/asymmetric barrel positions', () => {
  const { ev } = createGameSandbox();
  const res = ev(`(() => {
    const keys = Object.keys(AIRCRAFT);
    const invalid = [];
    for (const k of keys) {
      const ac = AIRCRAFT[k];
      const lay = getGunMuzzleLayout(ac, false);
      if (!lay || !Array.isArray(lay.barrels) || lay.barrels.length < 1 || !lay.vis) {
        invalid.push(k);
      }
    }
    return {
      totalAc: keys.length,
      invalid,
      f8e: getGunMuzzleLayout(AIRCRAFT.f8e, false),
      a4m: getGunMuzzleLayout(AIRCRAFT.a4m, false),
      su17m4: getGunMuzzleLayout(AIRCRAFT.su17m4, false),
      q5e: getGunMuzzleLayout(AIRCRAFT.q5e, false),
      kf5e: getGunMuzzleLayout(AIRCRAFT.kf5e, false),
      mirage3: getGunMuzzleLayout(AIRCRAFT.mirage3, false),
      m2000: getGunMuzzleLayout(AIRCRAFT.m2000, false),
      super_etendard: getGunMuzzleLayout(AIRCRAFT.super_etendard, false),
      harrier_gr3: getGunMuzzleLayout(AIRCRAFT.harrier_gr3, false),
      jaguar: getGunMuzzleLayout(AIRCRAFT.jaguar, false),
      tornado_ids: getGunMuzzleLayout(AIRCRAFT.tornado_ids, false),
      pwmk1: getGunMuzzleLayout(AIRCRAFT.pwmk1, false),
      adf11f: getGunMuzzleLayout(AIRCRAFT.adf11f, false),
      mig21: getGunMuzzleLayout(AIRCRAFT.mig21, false),
      su25sm3: getGunMuzzleLayout(AIRCRAFT.su25sm3, false),
      j10c: getGunMuzzleLayout(AIRCRAFT.j10c, false),
      // Asymmetric single-barrel checks (LEFT < 0, RIGHT > 0)
      leftX: {
        mig29smt: getGunMuzzleLayout(AIRCRAFT.mig29smt, false).barrels[0][0],
        mig29kr: getGunMuzzleLayout(AIRCRAFT.mig29kr, false).barrels[0][0],
        f16: getGunMuzzleLayout(AIRCRAFT.f16, false).barrels[0][0],
        f16v: getGunMuzzleLayout(AIRCRAFT.f16v, false).barrels[0][0],
        kf16u: getGunMuzzleLayout(AIRCRAFT.kf16u, false).barrels[0][0],
        a7d: getGunMuzzleLayout(AIRCRAFT.a7d, false).barrels[0][0],
        yak141: getGunMuzzleLayout(AIRCRAFT.yak141, false).barrels[0][0],
        su47: getGunMuzzleLayout(AIRCRAFT.su47, false).barrels[0][0],
        f14d: getGunMuzzleLayout(AIRCRAFT.f14d, false).barrels[0][0],
        f35a: getGunMuzzleLayout(AIRCRAFT.f35a, false).barrels[0][0],
        harrier_na: getGunMuzzleLayout(AIRCRAFT.harrier_na, false).barrels[0][0],
        harrier2p: getGunMuzzleLayout(AIRCRAFT.harrier2p, false).barrels[0][0],
      },
      rightX: {
        f15: getGunMuzzleLayout(AIRCRAFT.f15, false).barrels[0][0],
        f22: getGunMuzzleLayout(AIRCRAFT.f22, false).barrels[0][0],
        tornado_gr4: getGunMuzzleLayout(AIRCRAFT.tornado_gr4, false).barrels[0][0],
        su27: getGunMuzzleLayout(AIRCRAFT.su27, false).barrels[0][0],
        su35: getGunMuzzleLayout(AIRCRAFT.su35, false).barrels[0][0],
        su57: getGunMuzzleLayout(AIRCRAFT.su57, false).barrels[0][0],
        rafale: getGunMuzzleLayout(AIRCRAFT.rafale, false).barrels[0][0],
        ef2000: getGunMuzzleLayout(AIRCRAFT.ef2000, false).barrels[0][0],
      },
      f35cPod: getGunMuzzleLayout(AIRCRAFT.f35c, true),
    };
  })()`);

  assert.ok(res.totalAc >= 84, `Expected >=84 aircraft, got ${res.totalAc}`);
  assert.deepEqual(res.invalid, []);

  // F-8E: 4 distinct barrels (2 left, 2 right, upper/lower pairs)
  assert.equal(res.f8e.barrels.length, 4);
  assert.equal(res.f8e.isMultiBarrel, true);
  assert.ok(res.f8e.barrels.filter((b: number[]) => b[0] < 0).length === 2);
  assert.ok(res.f8e.barrels.filter((b: number[]) => b[0] > 0).length === 2);
  assert.notEqual(res.f8e.barrels[0][1], res.f8e.barrels[1][1]);

  // Twin-barrel aircraft
  for (const k of [
    'a4m', 'su17m4', 'q5e', 'kf5e', 'mirage3', 'm2000', 'super_etendard',
    'harrier_gr3', 'jaguar', 'tornado_ids', 'pwmk1', 'adf11f', 'mig21', 'su25sm3', 'j10c',
  ]) {
    assert.equal(res[k].barrels.length, 2, `${k} should have 2 barrels`);
    assert.equal(res[k].isMultiBarrel, true, `${k} should be multi-barrel`);
  }

  // Asymmetric single-barrel LEFT vs RIGHT
  for (const [k, x] of Object.entries(res.leftX as Record<string, number>)) {
    assert.ok(x < 0, `${k} gun should be on LEFT (x < 0), got ${x}`);
  }
  for (const [k, x] of Object.entries(res.rightX as Record<string, number>)) {
    assert.ok(x > 0, `${k} gun should be on RIGHT (x > 0), got ${x}`);
  }

  // F-35C belly gun pod
  assert.deepEqual(res.f35cPod.barrels, [[0, -0.78, 3.2]]);
  assert.equal(res.f35cPod.vis.caliberMm, 25);
});

test('2. Multi-barrel gun firing cycles all 4 F-8E barrels, converges at ~700m, spawns flashes, and preserves ammo/DPS parity', () => {
  const { ev } = createGameSandbox();
  const res = ev(`(() => {
    const W = newWorld({ mission: 1, aircraft: 'f8e', loadout: 0, air: true });
    const P = W.player;
    P.pos = [0, 3000, 0];
    P.f = [0, 0, -1];
    P.r = [1, 0, 0];
    P.u = [0, 1, 0];
    P.vel = [0, 0, -250];
    P.st.gun = 500;
    P.gunAcc = 0;
    P.gunShotCnt = 0;
    W.bullets = [];
    W.muzzleFlashes = [];

    const ammoStart = P.st.gun;
    for (let i = 0; i < 8; i++) {
      // Exact 1-round dt step at 30 rps (1/30 s) with zero spread for exact convergence check
      gunFire(W, P, 1 / 30, 0.0, 10, 30);
    }
    const ammoUsed = ammoStart - P.st.gun;

    // Check convergence ray distance to [0, 3000, -700]
    // Subtract aircraft velocity to get pure barrel muzzle ray direction!
    const convPt = [0, 3000, -700];
    const missDists = W.bullets.map((b) => {
      const mv = [b.vel[0] - P.vel[0], b.vel[1] - P.vel[1], b.vel[2] - P.vel[2]];
      const spd = Math.hypot(mv[0], mv[1], mv[2]);
      const dir = [mv[0] / spd, mv[1] / spd, mv[2] / spd];
      const toC = [convPt[0] - b.pos[0], convPt[1] - b.pos[1], convPt[2] - b.pos[2]];
      const proj = toC[0] * dir[0] + toC[1] * dir[1] + toC[2] * dir[2];
      const closest = [b.pos[0] + dir[0] * proj, b.pos[1] + dir[1] * proj, b.pos[2] + dir[2] * proj];
      return Math.hypot(closest[0] - convPt[0], closest[1] - convPt[1], closest[2] - convPt[2]);
    });

    return {
      bulletCount: W.bullets.length,
      ammoUsed,
      barrelIndices: W.bullets.map((b) => b.barrelIdx),
      xs: W.bullets.slice(0, 4).map((b) => Number(b.pos[0].toFixed(2))),
      ys: W.bullets.slice(0, 4).map((b) => Number((b.pos[1] - 3000).toFixed(2))),
      flashCount: W.muzzleFlashes.length,
      maxMissDist: Math.max(...missDists),
    };
  })()`);

  assert.equal(res.bulletCount, 8);
  assert.equal(res.ammoUsed, 8, 'Ammo consumption must be 1 round per shot (no 4x inflation)');
  assert.deepEqual(res.barrelIndices, [0, 1, 2, 3, 0, 1, 2, 3]);
  assert.deepEqual(res.xs, [-0.78, -0.68, 0.78, 0.68]);
  assert.deepEqual(res.ys, [-0.08, -0.34, -0.08, -0.34]);
  assert.equal(res.flashCount, 8);
  assert.ok(res.maxMissDist < 1.0, `Expected tight barrel convergence at 700m, got ${res.maxMissDist}`);
});

test('3. Caliber visuals, 3-belt system (AIR/UNI/GND), persistence, and armor vs air damage affinity', () => {
  const { ev } = createGameSandbox();
  const res = ev(`(() => {
    const v20 = getGunCaliberVisual(AIRCRAFT.f16, false);
    const v30Gau = getGunCaliberVisual(AIRCRAFT.a10, false);
    const v30East = getGunCaliberVisual(AIRCRAFT.su27, false);
    const v30Euro = getGunCaliberVisual(AIRCRAFT.rafale, false);

    // Belt specs & real-world mixes
    const a10Gnd = getGunBeltSpec(AIRCRAFT.a10, 'GND', false);
    const su27Air = getGunBeltSpec(AIRCRAFT.su27, 'AIR', false);
    const f16Uni = getGunBeltSpec(AIRCRAFT.f16, 'UNI', false);
    const f35cNoPod = getGunBeltFamily(AIRCRAFT.f35c, false);
    const f35cWithPod = getGunBeltFamily(AIRCRAFT.f35c, true);
    const plslFam = getGunBeltFamily(AIRCRAFT.adf11f, false);

    // Persistence check
    setSavedGunBeltKey('f16', 'GND');
    const savedF16 = getSavedGunBeltKey('f16');

    // Damage test: A-10C GND belt vs AIR belt against armored tank vs airborne fighter
    const W = newWorld({ mission: 1, aircraft: 'a10', loadout: 0, air: true });
    const P = W.player;
    const makeHit = (beltKey, targetType) => {
      P.gunBelt = beltKey;
      P.gunShotCnt = 0;
      P.gunAcc = 0;
      P.st.gun = 500;
      P.pos = [0, 1000, 0];
      P.f = [0, 0, -1];
      P.r = [1, 0, 0];
      P.u = [0, 1, 0];
      P.vel = [0, 0, -180];
      W.bullets = [];
      W.bombers = [];
      W.escorts = [];
      W.ground = [];
      W.allies = [];

      let target;
      if (targetType === 'tank') {
        target = {
          id: 'tank1', alive: true, kind: 'tank', type: 'tank', name: 'T-72B3',
          pos: [0, 1000, -120], vel: [0, 0, 0], hp: 500, maxHp: 500, radius: 12,
        };
        W.ground.push(target);
      } else {
        target = {
          id: 'air1', alive: true, kind: 'escort', name: 'Su-27',
          pos: [0, 1000, -120], vel: [0, 0, -180], f: [0, 0, -1], r: [1, 0, 0], u: [0, 1, 0],
          hp: 500, maxHp: 500, radius: 12, ac: AIRCRAFT.su27,
        };
        initAirSubsystems(target);
        W.escorts.push(target);
      }

      // Fire 5 rounds (full belt cycle) directly into target
      for (let i = 0; i < 5; i++) {
        gunFire(W, P, 1 / 30, 0, 10, 30);
      }
      for (const b of W.bullets) {
        b.pos = [target.pos[0], target.pos[1], target.pos[2] + 10];
        b.vel = [0, 0, -1000];
        stepBullet(W, b, 0.04);
      }
      return (target.pDmg && target.pDmg.gun) || 0;
    };

    const tankDmgGnd = makeHit('GND', 'tank');
    const tankDmgAir = makeHit('AIR', 'tank');
    const airDmgAir = makeHit('AIR', 'air');
    const airDmgGnd = makeHit('GND', 'air');

    return {
      v20, v30Gau, v30East, v30Euro,
      a10GndCodes: a10Gnd.rounds.map((r) => r.code),
      su27AirCodes: su27Air.rounds.map((r) => r.code),
      f16UniTracerRatio: f16Uni.tracerRatio,
      f35cNoPod, f35cWithPod, plslFam,
      savedF16,
      tankDmgGnd, tankDmgAir, airDmgAir, airDmgGnd,
    };
  })()`);

  assert.ok(res.v30Gau.widthPx > res.v20.widthPx, '30mm GAU-8 width must exceed 20mm');
  assert.ok(res.v30East.widthPx > res.v20.widthPx, '30mm East width must exceed 20mm');
  assert.ok(res.v30Euro.widthPx > res.v20.widthPx, '30mm Euro width must exceed 20mm');
  assert.notEqual(res.v30East.tracerCol, res.v20.tracerCol, 'East tracer color should differ from West');
  assert.ok(res.v20.nonTracerAlpha < 0.35, 'Non-tracer rounds should render dimly');

  // Realistic mixes
  assert.deepEqual(res.a10GndCodes, ['API-DU', 'API-DU', 'API-DU', 'API-DU', 'HEI-T']);
  assert.deepEqual(res.su27AirCodes, ['HEF-I-T', 'HEF-I', 'HEF-I', 'API-T']);
  assert.ok(res.f16UniTracerRatio > 0 && res.f16UniTracerRatio < 0.5);

  // Gun pod & PLSL handling
  assert.equal(res.f35cNoPod, null);
  assert.equal(res.f35cWithPod, 'west25');
  assert.equal(res.plslFam, null);
  assert.equal(res.savedF16, 'GND');

  // Target armor vs air affinity
  assert.ok(res.tankDmgGnd > res.tankDmgAir * 1.5, `Expected GND (${res.tankDmgGnd}) >> AIR (${res.tankDmgAir}) vs tank`);
  assert.ok(res.airDmgAir > res.airDmgGnd * 1.15, `Expected AIR (${res.airDmgAir}) > GND (${res.airDmgGnd}) vs fighter`);
});

test('4. Part-based aircraft fire: ignition priority, adjacent spread, accelerated fuel burn, strict engine fire controls & AI kill credit', () => {
  const { ev } = createGameSandbox();
  const res = ev(`(() => {
    const W = newWorld({ mission: 1, aircraft: 'f15', loadout: 0, air: true });
    const P = W.player;
    initSubsystems(P);
    P.fuel = P.ac.fuelLb;
    P.throttle = 0.85;
    P.speed = 210; // ~408kt (<450kt dive threshold)
    W.weather = 'clear';

    // 4A. Ignition multipliers
    const mulEng = AIR_FIRE_SPEC.partIgnitionMul.engL;
    const mulFus = AIR_FIRE_SPEC.partIgnitionMul.fuselage;
    const mulWing = AIR_FIRE_SPEC.partIgnitionMul.wingL;
    const mulRad = AIR_FIRE_SPEC.partIgnitionMul.radome;

    // 4B. Fuselage fire: continuous DoT, adjacent spread, flame FX, rapid fuel burn (> normal leak)
    const fusDmgStart = P.subsys.fuselage.dmg;
    const engLDmgStart = P.subsys.engL.dmg;
    const fuelStart = P.fuel;
    igniteAircraftPart(W, P, 'fuselage', null, true);
    W.fx = [];
    for (let i = 0; i < 15; i++) {
      stepAircraftFires(W, P, 0.1, true);
    }
    const fusDmg = P.subsys.fuselage.dmg - fusDmgStart;
    const adjEngLDmg = P.subsys.engL.dmg - engLDmgStart;
    const fuelBurned15s = fuelStart - P.fuel;
    const flameFxCount = W.fx.filter((f) => f.type === 'fireFlame').length;
    const fireFuelRate = P.fireFuelBurnLbPerSec;

    // 4C. Engine fire with fuel flowing: MUST NEVER auto-extinguish across 30 ticks (60 seconds!)
    repairAllSubsystemsFull(P);
    P.fuel = P.ac.fuelLb;
    igniteAircraftPart(W, P, 'engL', null, true);
    // Keep dmg cleared so aircraft doesn't die during 60s endurance check
    let extinguishedWhileFueled = false;
    for (let i = 0; i < 300; i++) {
      P.subsys.engL.dmg = 0; P.subsys.engL.dead = false;
      P.subsys.fuselage.dmg = 0; P.subsys.fuselage.dead = false;
      P.subsys.wingL.dmg = 0; P.subsys.wingL.dead = false;
      P.hp = P.maxHp;
      P.fuel = P.ac.fuelLb;
      stepAircraftFires(W, P, 0.2, true);
      if (!P.subsys.fires.engL) { extinguishedWhileFueled = true; break; }
    }

    // 4D. Shift+F Halon Engine Fire Extinguisher: instant extinguish, kills engL, blocks restart
    const extOk = triggerPlayerEngineExtinguisher(W, P);
    const engLFireAfterExt = !!P.subsys.fires.engL;
    const engLDeadAfterExt = !!P.subsys.engL.dead;
    const engLExtinguishedFlag = !!P.engExtinguished.L;
    const restartBlocked = !togglePlayerEngineFuelCut(W, P, 'L');

    // 4E. Shift+2 Engine Fuel Cutoff on burning engR: reduces fuel burn, unlocks low-chance auto-extinguish, allows restart with 3.5s spool
    igniteAircraftPart(W, P, 'engR', null, true);
    stepAircraftFires(W, P, 0.1, true);
    const rateBeforeCut = P.fireFuelBurnLbPerSec;
    const cutOk = togglePlayerEngineFuelCut(W, P, 'R');
    stepAircraftFires(W, P, 0.1, true);
    const rateAfterCut = P.fireFuelBurnLbPerSec;

    let extinguishedAfterCut = false;
    for (let i = 0; i < 400; i++) {
      P.subsys.engR.dmg = 0; P.subsys.engR.dead = false;
      P.subsys.fuselage.dmg = 0; P.subsys.fuselage.dead = false;
      P.subsys.wingR.dmg = 0; P.subsys.wingR.dead = false;
      P.hp = P.maxHp;
      P.fuel = P.ac.fuelLb;
      stepAircraftFires(W, P, 0.2, true);
      if (!P.subsys.fires.engR) { extinguishedAfterCut = true; break; }
    }
    // Restore fuel to engR (deterministic survive roll) -> should trigger 3.5s restart spool-up
    const restoreOk = togglePlayerEngineFuelCut(W, P, 'R', { roll: 0.99 });
    const spoolAfterRestore = P.engSpoolT.R;

    // 4F. Landing repair clears fires, fuel cuts, and extinguished state
    repairAllSubsystemsExceptCockpit(P);
    const postRepairClean = !P.engExtinguished.L && !P.engFuelCut.R && Object.keys(P.subsys.fires).length === 0;

    // 4G. AI fire DoT kills AI and credits player
    const ai = {
      id: 'ai_fire_1', alive: true, kind: 'escort', side: 1, name: 'MiG-29',
      pos: [0, 3000, -1000], vel: [0, 0, -200], f: [0, 0, -1], r: [1, 0, 0], u: [0, 1, 0],
      hp: 15, hpMax: 100, ac: AIRCRAFT.mig29smt,
    };
    initAirSubsystems(ai);
    ai.subsys.fuselage.dmg = ai.subsys.fuselage.max * 0.90;
    W.escorts = [ai];
    const killsBefore = W.kills || 0;
    igniteAircraftPart(W, ai, 'fuselage', P, false);
    const origRand4g = Math.random;
    Math.random = () => 0.99;
    try {
      for (let i = 0; i < 40 && ai.alive; i++) {
        stepAircraftFires(W, ai, 0.2, false);
      }
    } finally {
      Math.random = origRand4g;
    }
    const aiKilledByFire = !ai.alive;
    const killsAfter = W.kills || 0;

    return {
      mulEng, mulFus, mulWing, mulRad,
      fusDmg, adjEngLDmg, fuelBurned15s, flameFxCount, fireFuelRate,
      extinguishedWhileFueled,
      extOk, engLFireAfterExt, engLDeadAfterExt, engLExtinguishedFlag, restartBlocked,
      rateBeforeCut, cutOk, rateAfterCut, extinguishedAfterCut, restoreOk, spoolAfterRestore,
      postRepairClean,
      aiKilledByFire, killsDelta: killsAfter - killsBefore,
    };
  })()`);

  // Priority ordering
  assert.ok(res.mulEng > res.mulFus && res.mulFus > res.mulWing && res.mulWing > res.mulRad);

  // Fuselage fire effects
  assert.ok(res.fusDmg > 0, 'Burning fuselage should take DoT');
  assert.ok(res.adjEngLDmg > 0, 'Adjacent engine should take spread damage');
  assert.ok(res.flameFxCount > 0, 'Should emit 3D fireFlame particles');
  assert.ok(res.fireFuelRate > 150, `Expected rapid fire fuel burn (>> 18 lb/s normal leak), got ${res.fireFuelRate}`);
  assert.ok(res.fuelBurned15s > 200);

  // Engine fire strict rule: 0% auto-extinguish while fueled
  assert.equal(res.extinguishedWhileFueled, false, 'Fueled engine fire must NEVER auto-extinguish');

  // Halon extinguisher (Shift+F)
  assert.equal(res.extOk, true);
  assert.equal(res.engLFireAfterExt, false);
  assert.equal(res.engLDeadAfterExt, true);
  assert.equal(res.engLExtinguishedFlag, true);
  assert.equal(res.restartBlocked, true, 'Extinguished engine cannot be restarted mid-air');

  // Fuel cutoff (Shift+1/2)
  assert.equal(res.cutOk, true);
  assert.ok(res.rateAfterCut < res.rateBeforeCut * 0.25, 'Fuel cutoff must sharply drop engine fire fuel burn');
  assert.equal(res.extinguishedAfterCut, true, 'Engine fire should eventually auto-extinguish after fuel cutoff');
  assert.equal(res.restoreOk, true);
  assert.ok(res.spoolAfterRestore >= 3.4, `Expected ~3.5s restart spool-up, got ${res.spoolAfterRestore}`);

  // Landing repair
  assert.equal(res.postRepairClean, true);

  // AI fire kill credit
  assert.equal(res.aiKilledByFire, true, 'AI aircraft should be killable by fire DoT');
  assert.ok(res.killsDelta >= 1, 'Player should receive kill credit for AI fire kill');
});

test('5. Station-aware non-gun weapon launch positions (wingtip, semi-conformal, stealth bay, centerline, TLS & railguns)', () => {
  const { ev } = createGameSandbox();
  const res = ev(`(() => {
    const mkOwner = (key) => ({
      ac: AIRCRAFT[key],
      pos: [0, 3000, 0],
      f: [0, 0, -1],
      r: [1, 0, 0],
      u: [0, 1, 0],
    });

    // Wingtip IR on F-16
    const f16Wingtip = resolveWeaponLaunchMount(
      mkOwner('f16'), 'ir', 'AIM-9X',
      { zone: 'external', stationId: 'W-L4', arm: -1.0 }, -1
    );

    // Semi-conformal belly missile on F-14D
    const f14Semi = resolveWeaponLaunchMount(
      mkOwner('f14d'), 'arh', 'AIM-54',
      { zone: 'external', stationId: 'F-L1', arm: -0.14 }, -1
    );

    // Stealth F-22 side bay IR vs main bay ARH
    const f22Side = resolveWeaponLaunchMount(
      mkOwner('f22'), 'ir', 'AIM-9X',
      { zone: 'internal', stationId: 'IB-SL', arm: -0.22 }, -1
    );
    const f22Main = resolveWeaponLaunchMount(
      mkOwner('f22'), 'arh', 'AIM-120D',
      { zone: 'internal', stationId: 'IB-MF', arm: 0.08 }, 1
    );

    // MiG-31K centerline Kh-47M2 Kinzhal
    const mig31kCl = resolveWeaponLaunchMount(
      mkOwner('mig31k'), 'kh47', 'Kh-47M2',
      { zone: 'external', stationId: 'CL', arm: 0.0 }, 1
    );

    // TLS emitter positions: ADF-11F ventral chin vs ADFX-02 dorsal pod
    const ravenTls = getTlsEmitterPos(mkOwner('adf11f'));
    const morganTls = getTlsEmitterPos(mkOwner('adfx02'));

    // Railgun barrel profiles
    const cfaProf = getWeaponMountProfile(AIRCRAFT.cfa44);
    const x02Prof = getWeaponMountProfile(AIRCRAFT.x02s);
    const pwProf = getWeaponMountProfile(AIRCRAFT.pwmk1);
    const x40Prof = getWeaponMountProfile(AIRCRAFT.x40);

    return {
      f16Wingtip, f14Semi, f22Side, f22Main, mig31kCl,
      ravenTlsY: ravenTls[1] - 3000,
      ravenTlsZ: -ravenTls[2],
      morganTlsY: morganTls[1] - 3000,
      morganTlsZ: -morganTls[2],
      cfaBarrels: cfaProf.railgunBarrels,
      x02Pos: x02Prof.railgunPos,
      pwPos: pwProf.railgunPos,
      x40Pos: x40Prof.railgunPos,
    };
  })()`);

  // F-16 wingtip
  assert.equal(res.f16Wingtip.mountType, 'wingtip');
  assert.ok(Math.abs(res.f16Wingtip.local[0] + 4.95) < 0.05);

  // F-14D semi-conformal
  assert.equal(res.f14Semi.mountType, 'semiconformal');
  assert.ok(res.f14Semi.local[1] < -0.9);

  // F-22 side bay vs main bay
  assert.equal(res.f22Side.mountType, 'side_bay');
  assert.ok(res.f22Side.ejectVel[0] < -2.0, 'Left side bay should eject outward to the left');
  assert.equal(res.f22Main.mountType, 'main_bay');
  assert.ok(res.f22Main.ejectVel[1] < -2.5, 'Main bay should eject downward');

  // MiG-31K centerline
  assert.equal(res.mig31kCl.mountType, 'centerline');
  assert.equal(res.mig31kCl.local[0], 0);

  // TLS emitter positions
  assert.ok(res.ravenTlsY < -0.5 && res.ravenTlsZ > 4.5, 'ADF-11F TLS must be ventral nose chin');
  assert.ok(res.morganTlsY > 1.0, 'ADFX-02 TLS must be dorsal pod');

  // Railguns
  assert.equal(res.cfaBarrels.length, 2);
  assert.ok(res.cfaBarrels[0][0] < -1.0 && res.cfaBarrels[1][0] > 1.0 && res.cfaBarrels[0][1] > 0);
  assert.ok(res.x02Pos[1] < -0.5 && res.pwPos[1] < -0.5 && res.x40Pos[2] > 6.0);
});

test('6. Fire-duration engine restart risk tiers, uncontained explosion, reignition, and permanent thermal degradation (thrust/AB/vibration/fuel)', () => {
  const { ev } = createGameSandbox();
  const res = ev(`(() => {
    // 6A. Monotonic risk tier progression by fire duration
    const r0  = getEngineRestartRiskSpec(0, false);
    const r2  = getEngineRestartRiskSpec(2, false);
    const r7  = getEngineRestartRiskSpec(7, false);
    const r14 = getEngineRestartRiskSpec(14, false);
    const r22 = getEngineRestartRiskSpec(22, false);
    const rBurn = getEngineRestartRiskSpec(1, true);

    // 6B. Fire exposure accumulates while burning (faster fueled than cut)
    const W = newWorld({ mission: 1, aircraft: 'f15', loadout: 0, air: true });
    const P = W.player;
    initSubsystems(P);
    P.fuel = P.ac.fuelLb;
    igniteAircraftPart(W, P, 'engL', null, true);
    for (let i = 0; i < 20; i++) stepAircraftFires(W, P, 0.25, true); // 5.0s fueled
    const expAfter5sFueled = P.engFireSec.L;

    // 6C. Reignition outcome: roll falls in [explodeProb, explodeProb + reigniteProb)
    delete P.subsys.fires.engL;
    P.engFuelCut.L = true;
    const riskMed = getPlayerEngineRestartRisk(P, 'L');
    const reigniteRoll = riskMed.explodeProb + 0.01;
    const expBeforeReig = P.engFireSec.L;
    togglePlayerEngineFuelCut(W, P, 'L', { roll: reigniteRoll });
    const reigniteOutcome = P.lastEngRestartOutcome.outcome;
    const engLReignited = !!(P.subsys.fires.engL && P.subsys.fires.engL.active);
    const expAfterReig = P.engFireSec.L;

    // 6D. Survived restart with high exposure (12s): thrust loss + AB locked + worsened fuel burn + continuous vibration
    repairAllSubsystemsFull(P);
    P.fuel = P.ac.fuelLb;
    P.thr = 1.0;
    P.abToggle = true;
    P.speed = 250;
    P.vel = [0, 0, -250];
    P.f = [0, 0, -1]; P.r = [1, 0, 0]; P.u = [0, 1, 0];
    P.onGround = false;
    // Baseline healthy twin fuel burn & thrust
    stepPlayer(W, P, { pitch: 0, roll: 0, yaw: 0 }, 0.05);
    const healthyBurn = P.lastFuelBurnLbPerSec;
    const healthyAbL = P.abL;

    // Simulate 12s fire on engL (single-engine test for crystal-clear thrust/AB/fuel comparison)
    const W1 = newWorld({ mission: 1, aircraft: 'f16', loadout: 0, air: true });
    const P1 = W1.player;
    initSubsystems(P1);
    P1.fuel = P1.ac.fuelLb;
    P1.thr = 0.85;
    P1.abToggle = false;
    P1.onGround = false;
    P1.pos = [0, 3000, 0];
    P1.vel = [0, 0, -240];
    P1.f = [0, 0, -1]; P1.r = [1, 0, 0]; P1.u = [0, 1, 0];
    stepPlayer(W1, P1, { pitch: 0, roll: 0, yaw: 0 }, 0.05);
    const f16CleanBurn = P1.lastFuelBurnLbPerSec;
    const f16CleanVel = V.len(P1.vel);

    // Apply 12s thermal history on F-16 and survive restart
    P1.engFireSec.L = 12.0;
    P1.engFuelCut.L = true;
    togglePlayerEngineFuelCut(W1, P1, 'L', { roll: 0.99 });
    const survivedOutcome = P1.lastEngRestartOutcome.outcome;
    const td = P1.engThermalDmg.L;
    P1.engSpoolT.L = 0; // finished spool-up
    P1.abToggle = true; // try enabling AB -> should be locked since 12s >= 8s
    P1.vel = [0, 0, -240];
    P1.w = [0, 0, 0];
    P1.t = 0.123;
    stepPlayer(W1, P1, { pitch: 0, roll: 0, yaw: 0 }, 0.05);
    const f16DegAbL = P1.abL;
    const f16DegVib = P1.engVibAmp;
    const f16DegBurnPerThrustRatio = (P1.lastFuelBurnLbPerSec / td.thrustMul) / f16CleanBurn;
    const f16DegVel = V.len(P1.vel);

    // 6E. Uncontained engine explosion on healthy F-15: survives with fixed blast damage & permanent engine lockout
    const W2 = newWorld({ mission: 1, aircraft: 'f15', loadout: 0, air: true });
    const P2 = W2.player;
    initSubsystems(P2);
    P2.engFireSec.L = 15.0;
    P2.engFuelCut.L = true;
    W2.fx = [];
    const expOk = togglePlayerEngineFuelCut(W2, P2, 'L', { roll: 0.01 });
    const expOutcome = P2.lastEngRestartOutcome.outcome;
    const healthySurvivedBlast = P2.alive;
    const blastFusRatio = P2.subsys.fuselage.ratio;
    const blastWingLRatio = P2.subsys.wingL.ratio;
    const engLExplodedDead = !!(P2.engExploded.L && P2.subsys.engL.dead);
    const engLRestartBlocked = !togglePlayerEngineFuelCut(W2, P2, 'L');
    const boomFxCount = W2.fx.filter((f) => f.type === 'boom').length;

    // 6F. Uncontained explosion on ALREADY heavily damaged fuselage (60% dmg + 48% fixed blast >= 100%) -> LETHAL!
    const W3 = newWorld({ mission: 1, aircraft: 'f15', loadout: 0, air: true });
    const P3 = W3.player;
    initSubsystems(P3);
    addSubsysDmg(W3, P3, 'fuselage', P3.subsys.fuselage.max * 0.60);
    P3.engFireSec.L = 15.0;
    P3.engFuelCut.L = true;
    togglePlayerEngineFuelCut(W3, P3, 'L', { roll: 0.01 });
    const preDamagedKilled = !P3.alive;

    // 6G. Landing repair completely resets engFireSec, engThermalDmg, engExploded, engVibAmp
    repairAllSubsystemsExceptCockpit(P1);
    const repairedClean = P1.engFireSec.L === 0 && P1.engThermalDmg.L === null && !P1.engExploded.L && P1.engVibAmp === 0;

    return {
      tiers: [r0.tier, r2.tier, r7.tier, r14.tier, r22.tier, rBurn.tier],
      failProbs: [r0.totalFailProb, r2.totalFailProb, r7.totalFailProb, r14.totalFailProb, r22.totalFailProb],
      expAfter5sFueled,
      reigniteOutcome, engLReignited, expBeforeReig, expAfterReig,
      healthyBurn, healthyAbL,
      survivedOutcome, td, f16DegAbL, f16DegVib, f16DegBurnPerThrustRatio, f16CleanVel, f16DegVel,
      expOk, expOutcome, healthySurvivedBlast, blastFusRatio, blastWingLRatio, engLExplodedDead, engLRestartBlocked, boomFxCount,
      preDamagedKilled,
      repairedClean,
    };
  })()`);

  // 6A. Tiers & monotonic failure probability
  assert.deepEqual(res.tiers, ['NONE', 'LOW', 'MED', 'HIGH', 'CRITICAL', 'CRITICAL']);
  for (let i = 1; i < res.failProbs.length; i++) {
    assert.ok(res.failProbs[i] > res.failProbs[i - 1], `Fail prob must increase monotonically: ${res.failProbs}`);
  }

  // 6B. Fire exposure accumulation
  assert.ok(res.expAfter5sFueled >= 4.9, `Expected ~5s exposure, got ${res.expAfter5sFueled}`);

  // 6C. Reignition
  assert.equal(res.reigniteOutcome, 'reignited');
  assert.equal(res.engLReignited, true);
  assert.ok(res.expAfterReig > res.expBeforeReig + 2.0, 'Reignition should add extra thermal shock exposure');

  // 6D. Survived restart thermal degradation (thrust loss + AB lock + vibration + worse fuel economy)
  assert.equal(res.survivedOutcome, 'degraded');
  assert.ok(res.td.thrustMul < 0.75, `Expected significant thrust loss at 12s, got ${res.td.thrustMul}`);
  assert.ok(res.td.fuelMul > 1.35, `Expected worsened fuel economy at 12s, got ${res.td.fuelMul}`);
  assert.equal(res.td.abLocked, true);
  assert.equal(res.f16DegAbL, false, 'AB must be blocked on thermally degraded >=8s engine');
  assert.ok(res.f16DegVib > 0.03, `Expected active rotor vibration, got ${res.f16DegVib}`);
  assert.ok(res.f16DegBurnPerThrustRatio > 1.35, `Expected specific fuel consumption to worsen, got ${res.f16DegBurnPerThrustRatio}`);
  assert.ok(res.f16DegVel < res.f16CleanVel, 'Degraded engine must accelerate slower due to thrust loss');

  // 6E. Uncontained explosion on healthy F-15
  assert.equal(res.expOk, false);
  assert.equal(res.expOutcome, 'exploded');
  assert.equal(res.healthySurvivedBlast, true, 'Healthy airframe should survive fixed uncontained blast critically damaged');
  assert.ok(res.blastFusRatio >= 0.45 && res.blastFusRatio < 0.6, `Expected ~48% fixed fuselage blast, got ${res.blastFusRatio}`);
  assert.ok(res.blastWingLRatio >= 0.35 && res.blastWingLRatio < 0.5, `Expected ~38% fixed adjacent wing blast, got ${res.blastWingLRatio}`);
  assert.equal(res.engLExplodedDead, true);
  assert.equal(res.engLRestartBlocked, true);
  assert.ok(res.boomFxCount >= 1);

  // 6F. Uncontained explosion on pre-damaged fuselage -> lethal
  assert.equal(res.preDamagedKilled, true, 'Pre-damaged airframe should be destroyed by fixed explosion blast');

  // 6G. Landing repair
  assert.equal(res.repairedClean, true);
});
