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

test('1. Analog RWR (SPO-15LM) 1.2km probabilistic late notching applies only to SPO-15LM standard enemies', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    setDifficulty('normal');
    const su27 = { kind: 'escort', side: 1, model: 'su27', acKey: 'su27' };
    const su33 = { kind: 'escort', side: 1, model: 'su33', acKey: 'su33' };
    const su24 = { kind: 'escort', side: 1, model: 'su24', acKey: 'su24' };
    const tu22 = { kind: 'bomber', side: 1, model: 'tu22', acKey: 'tu22' };
    const mig31 = { kind: 'escort', side: 1, model: 'mig31', acKey: 'mig31' };
    const su35 = { kind: 'escort', side: 1, model: 'su35', acKey: 'su35' };
    const su57 = { kind: 'escort', side: 1, model: 'su57', acKey: 'su57' };
    const su27Ace = { kind: 'escort', side: 1, model: 'su27', acKey: 'su27', ace: 'su27' };
    const uav = { kind: 'escort', side: 1, model: 'su27', acKey: 'su27', isUav: true };

    const flags = {
      su27: isAnalogRwrEnemy(su27),
      su33: isAnalogRwrEnemy(su33),
      su24: isAnalogRwrEnemy(su24),
      tu22: isAnalogRwrEnemy(tu22),
      mig31: isAnalogRwrEnemy(mig31),
      su35: isAnalogRwrEnemy(su35),
      su57: isAnalogRwrEnemy(su57),
      su27Ace: isAnalogRwrEnemy(su27Ace),
      uav: isAnalogRwrEnemy(uav),
    };

    // Statistical check across 300 distinct radar missiles at 5000m on Normal (expected ~80% late = ~20% detected at 5km)
    let su27DetectedAt5km = 0;
    let su27DetectedAt1100m = 0;
    let mig31DetectedAt5km = 0;
    const stickyResults = [];
    for (let i = 1; i <= 300; i++) {
      const m = { id: i, w: { seek: 'ARH' } };
      const det5 = isEnemyRadarMissileDetected(su27, m, 5000, 12000);
      const det5Repeat = isEnemyRadarMissileDetected(su27, m, 5000, 12000);
      stickyResults.push(det5 === det5Repeat);
      if (det5) su27DetectedAt5km++;
      if (isEnemyRadarMissileDetected(su27, m, 1100, 12000)) su27DetectedAt1100m++;
      if (isEnemyRadarMissileDetected(mig31, m, 5000, 12000)) mig31DetectedAt5km++;
    }

    return {
      flags,
      su27DetectedAt5km,
      su27DetectedAt1100m,
      mig31DetectedAt5km,
      allSticky: stickyResults.every(Boolean),
    };
  `);

  assert.equal(res.flags.su27, true);
  assert.equal(res.flags.su33, true);
  assert.equal(res.flags.su24, true);
  assert.equal(res.flags.tu22, true);
  assert.equal(res.flags.mig31, false);
  assert.equal(res.flags.su35, false);
  assert.equal(res.flags.su57, false);
  assert.equal(res.flags.su27Ace, false);
  assert.equal(res.flags.uav, false);

  assert.equal(res.allSticky, true, 'Per-missile late-notch roll must stay sticky for the same missile');
  assert.equal(res.mig31DetectedAt5km, 300, 'Digital L-150 MiG-31 must always detect radar missiles at 5km');
  assert.equal(res.su27DetectedAt1100m, 300, 'SPO-15LM Su-27 must always detect inside 1.2km');
  assert.ok(
    res.su27DetectedAt5km >= 20 && res.su27DetectedAt5km <= 120,
    `Expected Su-27 detections at 5km to be around 20% (~60/300), got ${res.su27DetectedAt5km}`
  );
});

test('2. Rear/side subsystem damage propagation scales inversely with difficulty and never applies to player', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    function trialPropagation(diffKey, trials) {
      setDifficulty(diffKey);
      const W = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 1 });
      let propagated = 0;
      for (let i = 0; i < trials; i++) {
        const e = mkAc('escort', [0, 4000, 10000], [0, 0, -260], { side: 1, code: 'E1', model: 'f15', hp: 500, hpMax: 500 });
        e._lastPropagatedTo = null;
        const wingPos = V.add(e.pos, V.mul(e.r, 4.0));
        applyAirSubsystemHit(W, e, 20, '기총', { by: 'player', type: 'gun' }, wingPos, V.mul(e.r, -400));
        if (e._lastPropagatedTo) propagated++;
      }
      return propagated;
    }

    const easyHits = trialPropagation('easy', 300);
    const hardHits = trialPropagation('hard', 300);
    const omegaHits = trialPropagation('omega', 300);

    // Verify player wingR gun hit does NOT propagate to cockpit or engR (only wingR + fuselage splash + impulse shock if >=6%)
    setDifficulty('easy');
    let playerPropToCockpitOrEng = 0;
    for (let i = 0; i < 60; i++) {
      const W = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 1 });
      const P = W.player;
      P.subsys = null;
      initSubsystems(P);
      // Small gun hit (< 6% of hp so impulse shock doesn't fire, still >= 6 dmg)
      const wingPos = V.add(P.pos, V.mul(P.r, 4.0));
      applyPlayerSubsystemHit(W, P, 8, '기총', wingPos, V.mul(P.r, -400));
      if (P.subsys.cockpit.dmg > 0 || P.subsys.engR.dmg > 0 || P.subsys.engL.dmg > 0) {
        playerPropToCockpitOrEng++;
      }
    }

    return { easyHits, hardHits, omegaHits, playerPropToCockpitOrEng };
  `);

  assert.ok(
    res.easyHits > res.hardHits && res.hardHits > res.omegaHits,
    `Expected easy (${res.easyHits}) > hard (${res.hardHits}) > omega (${res.omegaHits})`
  );
  assert.ok(res.easyHits >= 80, `Expected ~42% propagation on easy (~126/300), got ${res.easyHits}`);
  assert.equal(res.playerPropToCockpitOrEng, 0, 'Player aircraft must NEVER suffer AI subsystem damage propagation');
});

test('3. RSS aircraft enter permanent unrecoverable fcsStall on FCS failure, while statically stable aircraft (Su-24, F-15, MiG-31) do not', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    setDifficulty('normal');
    const rssKeys = ['su27', 'su33', 'su35', 'su57', 'f16', 'f18', 'f22', 'f35', 'rafale', 'ef2000', 'j20', 'kf21'];
    const stableKeys = ['su24', 'su25sm3', 'f15', 'mig31', 'mig29smt', 'a10', 'tu22', 'b1b'];

    const rssFlags = Object.fromEntries(rssKeys.map((k) => [k, isRssAc({ model: k, acKey: k })]));
    const stableFlags = Object.fromEntries(stableKeys.map((k) => [k, isRssAc({ model: k, acKey: k })]));

    const W = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 1 });
    const rssEnemy = mkAc('escort', [0, 3500, 8000], [0, 0, 260], { side: 1, code: 'E1', model: 'su27', hp: 200, hpMax: 200 });
    rssEnemy.psm = { active: true, kind: 'cobra', t: 0.2, dur: 1.0 };
    addAirSubsysDmg(W, rssEnemy, 'computer', rssEnemy.subsys.computer.max * 2);
    updateAirSubsysState(rssEnemy);

    const fcsStallTriggered = !!rssEnemy.fcsStall;
    const psmCancelled = !(rssEnemy.psm && rssEnemy.psm.active);
    const deprioritized = isAirTargetCrippled(rssEnemy);

    // Simulate 3 seconds of flyAI and verify it stays stalling and plunges rapidly even when commanded to climb
    const yBefore = rssEnemy.pos[1];
    for (let i = 0; i < 30; i++) {
      flyAI(rssEnemy, [0, 0.8, 1], 320, 8, 0.1);
    }
    const yAfter = rssEnemy.pos[1];
    const isStalling = !!rssEnemy.stalling;

    // Statically stable Su-24 with FCS destroyed must NOT enter fcsStall
    const su24 = mkAc('escort', [500, 3500, 8000], [0, 0, 260], { side: 1, code: 'E2', model: 'su24', hp: 200, hpMax: 200 });
    addAirSubsysDmg(W, su24, 'computer', su24.subsys.computer.max * 2);
    updateAirSubsysState(su24);

    return {
      rssFlags,
      stableFlags,
      fcsStallTriggered,
      psmCancelled,
      deprioritized,
      yBefore,
      yAfter,
      isStalling,
      su24FcsStall: !!su24.fcsStall,
    };
  `);

  for (const [k, v] of Object.entries(res.rssFlags)) {
    assert.equal(v, true, `Expected ${k} to be classified as RSS`);
  }
  for (const [k, v] of Object.entries(res.stableFlags)) {
    assert.equal(v, false, `Expected ${k} to be classified as statically stable (non-RSS)`);
  }
  assert.equal(res.fcsStallTriggered, true, 'RSS aircraft must enter fcsStall when computer/FCS is destroyed');
  assert.equal(res.psmCancelled, true, 'fcsStall must cancel active PSM');
  assert.equal(res.deprioritized, true, 'fcsStall aircraft must be marked crippled for target deprioritization');
  assert.equal(res.isStalling, true, 'flyAI must keep stalling=true permanently during fcsStall');
  assert.ok(res.yAfter < res.yBefore - 120, `Expected fcsStall aircraft to plunge rapidly (y: ${res.yBefore} -> ${res.yAfter})`);
  assert.equal(res.su24FcsStall, false, 'Statically stable Su-24 must NOT enter permanent fcsStall when FCS is destroyed');
});

test('4. Precautionary early ejection: standard enemies credit kills, Aces/UAVs exempt, wingmen safe (mission-only out-of-action)', () => {
  const { ctx } = createGameSandbox();
  const res = evalJson(ctx, `
    setDifficulty('normal');
    // Force rnd() to return very low value (0.001) to deterministically trigger early ejection
    const origRnd = rnd;
    rnd = () => 0.001;
    try {
      const W = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 1 });
      const killsBefore = W.kills;
      const e = mkAc('escort', [0, 4000, 9000], [0, 0, -250], { side: 1, code: 'E1', model: 'f15', hp: 120, hpMax: 120 });
      W.escorts = [e];
      W.fx = [];
      // Non-fatal fuselage hit (~18 dmg out of 120 -> hpFrac ~ 0.85, inside [0.30, 0.96])
      hurt(W, e, 18, '기총', { by: 'player', type: 'gun' }, V.add(e.pos, [0, 0, 0.5]), [0, 0, 500]);
      const enemyResult = {
        alive: e.alive,
        ejected: !!e.ejected,
        killsDelta: W.kills - killsBefore,
        hasChuteFx: W.fx.some((f) => f.type === 'ejectChute' && !f.ally),
        hasBoomFx: W.fx.some((f) => f.type === 'boom'),
      };

      // Named Ace must NOT early-eject
      const ace = mkAc('escort', [500, 4000, 9000], [0, 0, -250], { side: 1, code: 'ACE', model: 'su57', ace: 'su57', hp: 150, hpMax: 150 });
      hurt(W, ace, 18, '기총', { by: 'player', type: 'gun' }, V.add(ace.pos, [0, 0, 0.5]), [0, 0, 500]);
      const aceEjected = !!ace.ejected;

      // UAV must NOT early-eject
      const uav = mkAc('escort', [-500, 4000, 9000], [0, 0, -250], { side: 1, code: 'UAV', model: 'su27', isUav: true, hp: 120, hpMax: 120 });
      hurt(W, uav, 18, '기총', { by: 'player', type: 'gun' }, V.add(uav.pos, [0, 0, 0.5]), [0, 0, 500]);
      const uavEjected = !!uav.ejected;

      // Allied wingman early-ejects: alive=false, ejected=true, pilotKilled=false (mission-only out, NOT permanent KIA)
      const wm = mkAc('wingman', [200, 4000, 1000], [0, 0, 250], { side: 0, code: 'VIPER 2', model: 'f16', hp: 120, hpMax: 120 });
      W.wingmen = [wm];
      W.fx = [];
      hurt(W, wm, 18, 'R-77', null, V.add(wm.pos, [0, 0, 0.5]), [0, 0, -500]);
      const wmResult = {
        alive: wm.alive,
        ejected: !!wm.ejected,
        pilotKilled: !!wm.pilotKilled,
        hasAllyChuteFx: W.fx.some((f) => f.type === 'ejectChute' && f.ally),
        callText: W.callout ? W.callout.text : '',
      };

      return { enemyResult, aceEjected, uavEjected, wmResult };
    } finally {
      rnd = origRnd;
    }
  `);

  assert.equal(res.enemyResult.alive, false);
  assert.equal(res.enemyResult.ejected, true);
  assert.equal(res.enemyResult.killsDelta, 1, 'Enemy early ejection must credit player kill');
  assert.equal(res.enemyResult.hasChuteFx, true, 'Enemy early ejection must spawn parachute FX');
  assert.equal(res.enemyResult.hasBoomFx, false, 'Early ejection must not spawn a fatal explosion fireball');
  assert.equal(res.aceEjected, false, 'Named Ace must never early-eject');
  assert.equal(res.uavEjected, false, 'UAV must never early-eject');
  assert.equal(res.wmResult.alive, false);
  assert.equal(res.wmResult.ejected, true);
  assert.equal(res.wmResult.pilotKilled, false, 'Ejected wingman must have pilotKilled=false (mission-only out, not KIA)');
  assert.equal(res.wmResult.hasAllyChuteFx, true, 'Ejected wingman must spawn allied parachute FX');
  assert.ok(res.wmResult.callText.includes('PILOT SAFE'), `Expected PILOT SAFE callout, got "${res.wmResult.callText}"`);
});

test('5. Bomber 5-way directional debris (never flying back at shooter) + falling fighter mid-air ramming', () => {
  const { ctx } = createGameSandbox(true);
  const res = evalJson(ctx, `
    setDifficulty('normal');
    const W = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 1 });
    const b = mkAc('bomber', [0, 3000, 5000], [0, 0, -180], { side: 1, code: 'TU22', model: 'tu22', hp: 200, hpMax: 200 });
    W.bombers = [b];
    W.debris = [];
    // Player shoots from +Z toward -Z: atkVel = [0, 0, -500] => hitFromDir = [0, 0, +1]; hit fuselage center directly for lethal kill
    hurt(W, b, 500, 'AIM-120', { by: 'player', type: 'aim120' }, V.add(b.pos, [0.4, 0, 0]), [0, 0, -500]);

    const hitFromDir = [0, 0, 1];
    const minAngleDeg = Math.min(...W.debris.map((d) => {
      const dir = V.norm(d.vel);
      const dot = clamp(V.dot(dir, hitFromDir), -1, 1);
      return Math.acos(dot) * 180 / Math.PI;
    }));
    const debrisCount = W.debris.length;

    // Place an enemy fighter directly in front of debris[0] -> chain kill credits player
    const eTarget = mkAc('escort', [0, 3000, 6000], [0, 0, -250], { side: 1, code: 'E1', model: 'f16', hp: 120, hpMax: 120 });
    W.escorts = [eTarget];
    const d0 = W.debris[0];
    d0.t = 0.3; // past armDelay (0.18s)
    eTarget.pos = V.add(d0.pos, V.mul(V.norm(d0.vel), 8));
    const killsBeforeDebris = W.kills;
    stepDebris(W, 0.05);
    const debrisKilledEnemy = !eTarget.alive;
    const debrisCreditedPlayer = (W.kills - killsBeforeDebris) === 1;

    // Place player directly in front of debris[1] -> kills player
    const d1 = W.debris[1];
    d1.t = 0.3;
    W.player.alive = true; W.over = null; W.god = false;
    W.player.pos = V.add(d1.pos, V.mul(V.norm(d1.vel), 8));
    stepDebris(W, 0.05);
    const debrisKilledPlayer = (!W.player.alive && W.over === 'DEAD');

    // Verify killing a standard fighter spawns 0 bomber debris
    const W2 = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 1 });
    W2.debris = [];
    const ftr = mkAc('escort', [0, 3000, 5000], [0, 0, -260], { side: 1, code: 'E2', model: 'su27', hp: 20, hpMax: 120 });
    W2.escorts = [ftr];
    hurt(W2, ftr, 250, 'AIM-120', { by: 'player', type: 'aim120' }, ftr.pos.slice(), [0, 0, -500]);
    const fighterDebrisCount = W2.debris.length;

    // Falling stalling fighter rams another enemy -> both destroyed & player credited
    const W3 = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 1 });
    const faller = mkAc('escort', [500, 2500, 500], [0, -80, 120], { side: 1, code: 'E3', model: 'su27', hp: 100, hpMax: 120 });
    const victim = mkAc('escort', [510, 2500, 500], [0, 0, -240], { side: 1, code: 'E4', model: 'f16', hp: 120, hpMax: 120 });
    faller.fcsStall = 1;
    faller.cred = { by: 'player', type: 'gun' };
    W3.escorts = [faller, victim];
    const killsBeforeRam = W3.kills;
    stepFallingMidAirCollisions(W3, 0.05);
    const ramKilledBoth = (!faller.alive && !victim.alive);
    const ramKillsDelta = W3.kills - killsBeforeRam;

    // Healthy non-falling fighter close to another fighter does NOT trigger falling-ramming
    const W4 = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 1 });
    const healthyA = mkAc('escort', [100, 2500, 100], [0, 0, 250], { side: 1, code: 'E5', model: 'f16', hp: 120, hpMax: 120 });
    const healthyB = mkAc('escort', [110, 2500, 100], [0, 0, 250], { side: 1, code: 'E6', model: 'f16', hp: 120, hpMax: 120 });
    W4.escorts = [healthyA, healthyB];
    stepFallingMidAirCollisions(W4, 0.05);
    const healthyUnscathed = (healthyA.alive && healthyB.alive);

    // Falling allied wingman rams player -> kills player
    const W5 = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 1 });
    const wm = mkAc('wingman', [0, 2000, 0], [0, -80, 120], { side: 0, code: 'VIPER 2', model: 'f16', hp: 100, hpMax: 120 });
    wm.crippledSpin = 1;
    W5.wingmen = [wm];
    W5.player.alive = true; W5.god = false; W5.over = null;
    W5.player.pos = [10, 2000, 0];
    stepFallingMidAirCollisions(W5, 0.05);
    const fallingAllyKilledPlayer = (!W5.player.alive && W5.over === 'DEAD');

    // Verify checkpoint restore clears W.debris
    W2.debris = [d0];
    saveCheckpoint(W2, 'test', 'safe', false);
    W2.debris = [d0, d1];
    loadCheckpoint(W2);
    const debrisClearedOnCheckpoint = W2.debris.length === 0;

    return {
      debrisCount,
      minAngleDeg,
      debrisKilledEnemy,
      debrisCreditedPlayer,
      debrisKilledPlayer,
      fighterDebrisCount,
      ramKilledBoth,
      ramKillsDelta,
      healthyUnscathed,
      fallingAllyKilledPlayer,
      debrisClearedOnCheckpoint,
    };
  `);

  assert.equal(res.debrisCount, 5, 'Downed bomber must spawn exactly 5 debris chunks');
  assert.ok(
    res.minAngleDeg >= 54.5,
    `Every bomber debris chunk must stay outside the ±55° shooter hit cone (min angle was ${res.minAngleDeg.toFixed(1)}°)`
  );
  assert.equal(res.debrisKilledEnemy, true, 'Bomber debris hitting an enemy must destroy it');
  assert.equal(res.debrisCreditedPlayer, true, 'Player-downed bomber debris killing an enemy must credit a chain kill');
  assert.equal(res.debrisKilledPlayer, true, 'Bomber debris hitting the player must destroy the player');
  assert.equal(res.fighterDebrisCount, 0, 'Standard fighters must NEVER spawn 5-way bomber debris');
  assert.equal(res.ramKilledBoth, true, 'Falling stalling fighter ramming another fighter must destroy both');
  assert.ok(res.ramKillsDelta >= 1, 'Player-crippled falling fighter ramming another enemy must credit kill');
  assert.equal(res.healthyUnscathed, true, 'Healthy non-falling fighters must not trigger falling-ramming collisions');
  assert.equal(res.fallingAllyKilledPlayer, true, 'Falling allied wingman ramming the player must destroy the player');
  assert.equal(res.debrisClearedOnCheckpoint, true, 'loadCheckpoint must clear W.debris');
});
