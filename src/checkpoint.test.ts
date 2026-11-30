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
      createElement: () => ({
        getContext: () => null,
      }),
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
  const files = ['math.js', 'data.js', 'sim.js', 'ai.js'];
  for (const f of files) {
    const full = path.resolve(process.cwd(), 'public/game', f);
    const code = fs.readFileSync(full, 'utf8');
    vm.runInContext(code, ctx, { filename: f });
  }

  // Mirrors main.js resumePersistedCheckpoint()
  vm.runInContext(`
    function __restoreFromPersisted(cp) {
      const bm = cp.bootMeta;
      const effM = bm.mission === 6.5 ? 6 : bm.mission;
      const W2 = newWorld({
        air: true,
        aircraft: bm.acKey || 'f15',
        loadout: bm.loadoutIdx || 0,
        dropTank: !!bm.dropTank,
        mission: effM,
        difficulty: bm.diffKey || 'NORMAL',
      });
      W2.checkpoint = {
        saved: true,
        label: cp.label,
        resupplyMode: cp.resupplyMode || cp.snapshot.resupplyMode || 'full',
        persistent: true,
        snapshot: cp.snapshot,
      };
      const ok = loadCheckpoint(W2);
      return { ok, W2 };
    }
  `, ctx);

  return { ctx, sandbox, store };
}

function run(ctx: vm.Context, expr: string) {
  return vm.runInContext(expr, ctx);
}

test('Mission short codes & persisted checkpoint clear semantics', () => {
  const { ctx } = createGameSandbox();
  assert.equal(run(ctx, `getMissionShortCode(5.5)`), 'CLASSIFIED');
  assert.equal(run(ctx, `getMissionShortCode(6.5)`), 'M6.5');
  assert.equal(run(ctx, `getMissionShortCode(7)`), 'SP1');
  assert.equal(run(ctx, `getMissionShortCode(12)`), 'SP5');

  run(ctx, `
    savePersistedCheckpoint({
      version: 2,
      savedAt: Date.now(),
      mission: 7,
      label: 'TEST M7',
      resupplyMode: 'full',
      bootMeta: { mission: 7, acKey: 'f22', diffKey: 'NORMAL', loadoutIdx: 0 },
      snapshot: { label: 'TEST M7', resupplyMode: 'full' }
    });
  `);
  assert.equal(run(ctx, `loadPersistedCheckpoint()?.mission`), 7);
  run(ctx, `clearPersistedCheckpoint(6)`);
  assert.equal(run(ctx, `loadPersistedCheckpoint()?.mission`), 7);
  run(ctx, `clearPersistedCheckpoint(7)`);
  assert.equal(run(ctx, `loadPersistedCheckpoint()`), null);
});

test('M6 Ace Duel (Su-57): fixed ace locked at endCutscene + persistent 100% resupply checkpoint', () => {
  const { ctx } = createGameSandbox();
  const res = run(ctx, `(() => {
    const W = newWorld({ aircraft: 'f22', mission: 6, difficulty: 'NORMAL', loadout: 0, air: true });
    const fullHp = W.player.ac.hp;
    const fullAim120 = W.player.st.aim120;
    const fullAim9 = W.player.st.aim9;
    const fullCm = W.player.st.cm;
    W.player.hp = 18;
    W.player.st.aim120 = 0;
    W.player.st.aim9 = 0;
    W.player.st.gun = 15;
    W.player.st.cm = 1;
    W.cutscene = { key: 'su57', hv: [0, 0, -1], t: 10 };

    // Real cutscene finish -> locks Su-57, sets ICBM timer, saves persistent full-resupply checkpoint
    endCutscene(W);

    const saved = loadPersistedCheckpoint();
    if (!saved) return { err: 'not persisted' };

    const { ok, W2 } = __restoreFromPersisted(saved);

    return {
      ok,
      savedMission: saved.mission,
      savedResupply: saved.resupplyMode,
      aceKey: W2.aceKey,
      icbmTimer: W2.icbmTimer,
      hasLiveAce: W2.escorts.some(e => e.alive && e.ace === 'su57' && e.code === ACES.su57.code),
      labelHasModel: String(saved.label || '').includes('Su-57'),
      hpRestored: W2.player.hp === fullHp,
      aim9Restored: W2.player.st.aim9 === fullAim9,
      aim120Restored: W2.player.st.aim120 === fullAim120,
      cmRestored: W2.player.st.cm === fullCm,
      overCleared: W2.over === null,
      playerAlive: W2.player.alive === true,
    };
  })()`);

  assert.equal(res.err, undefined);
  assert.equal(res.ok, true);
  assert.equal(res.savedMission, 6);
  assert.equal(res.savedResupply, 'full');
  assert.equal(res.aceKey, 'su57');
  assert.ok(res.icbmTimer > 100);
  assert.equal(res.hasLiveAce, true);
  assert.equal(res.labelHasModel, true);
  assert.equal(res.hpRestored, true);
  assert.equal(res.aim9Restored, true);
  assert.equal(res.aim120Restored, true);
  assert.equal(res.cmRestored, true);
  assert.equal(res.overCleared, true);
  assert.equal(res.playerAlive, true);
});

test('M6 Ace Kill -> Immediate Ace Unlock + M6.5 X-40 Approach & Boss Checkpoints', () => {
  const { ctx } = createGameSandbox();
  const res = run(ctx, `(() => {
    UNLOCKS.su35 = false;
    const W = newWorld({ aircraft: 'f15', mission: 6, difficulty: 'NORMAL', loadout: 0, air: true });
    W.cutscene = { key: 'su35', hv: [0, 0, -1], t: 10 };
    endCutscene(W);

    // Kill the Ace
    const ace = W.escorts.find(e => e.ace === 'su35');
    ace.alive = false;
    ace.hp = 0;

    // Step Mission 6 -> unlocks Su-35S immediately & transitions to M6.5 Approach + saves checkpoint
    stepMission4(W, 0.05);

    const unlockedImmediately = !!UNLOCKS.su35;
    const approachSaved = loadPersistedCheckpoint();
    const afterApproachMission = W.mission;
    const afterApproachPhase = W.phase;

    // Advance to X-40 boss spawn -> saves M6.5 Boss checkpoint
    applyMission55ResupplyAndSpawn(W);
    const bossSaved = loadPersistedCheckpoint();
    const bossHpMax = W.player.ac.hp;
    const bossAim120Max = W.player.st.aim120;

    // Player gets damaged and dies during X-40 fight
    W.player.hp = 0;
    W.player.alive = false;
    W.player.st.aim120 = 0;
    W.over = 'FAIL';

    // Resume from persisted X-40 checkpoint on fresh world
    const { ok, W2 } = __restoreFromPersisted(bossSaved);

    return {
      unlockedImmediately,
      afterApproachMission,
      afterApproachPhase,
      approachSavedMission: approachSaved?.mission,
      approachSavedResupply: approachSaved?.resupplyMode,
      bossSavedMission: bossSaved?.mission,
      bossSavedLabel: bossSaved?.label,
      ok,
      restoredMission: W2.mission,
      restoredPhase: W2.phase,
      hasLiveX40: W2.escorts.some(e => e.alive && e.isX40),
      hpFull: W2.player.hp === bossHpMax,
      ammoFull: W2.player.st.aim120 === bossAim120Max,
      unlockStillTrue: !!UNLOCKS.su35,
    };
  })()`);

  assert.equal(res.unlockedImmediately, true);
  assert.equal(res.afterApproachMission, 6.5);
  assert.equal(res.afterApproachPhase, 'M55_APPROACH');
  assert.equal(res.approachSavedMission, 6.5);
  assert.equal(res.approachSavedResupply, 'full');
  assert.equal(res.bossSavedMission, 6.5);
  assert.ok(String(res.bossSavedLabel).includes('X-40'));
  assert.equal(res.ok, true);
  assert.equal(res.restoredMission, 6.5);
  assert.equal(res.restoredPhase, 'M55_BOSS');
  assert.equal(res.hasLiveX40, true);
  assert.equal(res.hpFull, true);
  assert.equal(res.ammoFull, true);
  assert.equal(res.unlockStillTrue, true);
});

test('M7 Arsenal Bird (AAS): half props & core exposed checkpoints preserve shared part references', () => {
  const { ctx } = createGameSandbox();
  const res = run(ctx, `(() => {
    const W = newWorld({ aircraft: 'f22', mission: 7, difficulty: 'NORMAL', loadout: 0, air: true });
    const props = W.aas.parts.filter(p => p.partType === 'mainProp' || p.partType === 'subProp');
    // Permanently destroy 4 propellers
    for (let i = 0; i < 4; i++) {
      props[i].alive = false;
      props[i].hp = 0;
      props[i].regenLeft = 0;
      props[i].regenTimer = 0;
    }
    stepAas(W, 0.05);
    const cpHalf = loadPersistedCheckpoint();

    // Permanently destroy remaining propellers -> core exposure
    for (let i = 4; i < props.length; i++) {
      props[i].alive = false;
      props[i].hp = 0;
      props[i].regenLeft = 0;
      props[i].regenTimer = 0;
    }
    W.player.hp = 15;
    W.player.st.aim120 = 0;
    stepAas(W, 0.05);
    const cpCore = loadPersistedCheckpoint();

    const { ok, W2 } = __restoreFromPersisted(cpCore);

    const corePart = W2.aas.parts.find(p => p.partType === 'bellyCore');
    const sharedIdentity = W2.aas.parts.every(p => W2.bombers.includes(p));
    const deadProps = W2.aas.parts.filter(p => (p.partType === 'mainProp' || p.partType === 'subProp') && !p.alive && !(p.regenLeft > 0)).length;

    return {
      totalProps: props.length,
      halfSaved: !!cpHalf && cpHalf.mission === 7,
      coreSaved: !!cpCore && cpCore.mission === 7 && cpCore.label !== cpHalf.label,
      ok,
      overdrive: !!W2.aas.overdrive,
      coreUnlocked: !!corePart && corePart.locked === false,
      sharedIdentity,
      deadProps,
      hpFull: W2.player.hp === W2.player.ac.hp,
      ammoFull: W2.player.st.aim120 > 0,
    };
  })()`);

  assert.equal(res.totalProps, 8);
  assert.equal(res.halfSaved, true);
  assert.equal(res.coreSaved, true);
  assert.equal(res.ok, true);
  assert.equal(res.overdrive, true);
  assert.equal(res.coreUnlocked, true);
  assert.equal(res.sharedIdentity, true);
  assert.equal(res.deadProps, 8);
  assert.equal(res.hpFull, true);
  assert.equal(res.ammoFull, true);
});

test('M8 Alicorn Submarine: Phase 2 surface & Phase 3 railgun checkpoints preserve sub/carrier/patrols', () => {
  const { ctx } = createGameSandbox();
  const res = run(ctx, `(() => {
    const W = newWorld({ aircraft: 'f18', mission: 8, difficulty: 'NORMAL', loadout: 0, air: true });
    triggerSubForcedSurface(W);
    const cp2 = loadPersistedCheckpoint();

    // Trigger Phase 3 railgun cutscene finish
    W.cutscene = { kind: 'SUB_CANNON', t: 99, dur: 6.5 };
    W.player.hp = 12;
    W.player.st.aim9 = 0;
    stepSubCannonCutscene(W, 0.1);
    const cp3 = loadPersistedCheckpoint();

    const { ok, W2 } = __restoreFromPersisted(cp3);

    return {
      cp2Saved: !!cp2 && cp2.mission === 8,
      cp3Saved: !!cp3 && cp3.mission === 8 && cp3.label !== cp2.label,
      ok,
      phase: W2.sub.phase,
      partsLinked: W2.sub.parts.length > 0 && W2.sub.parts.every(p => W2.bombers.includes(p)),
      carrierLinked: !W2.carrier || W2.allies.includes(W2.carrier),
      hpFull: W2.player.hp === W2.player.ac.hp,
      ammoFull: W2.player.st.aim9 > 0,
    };
  })()`);

  assert.equal(res.cp2Saved, true);
  assert.equal(res.cp3Saved, true);
  assert.equal(res.ok, true);
  assert.equal(res.phase, 3);
  assert.equal(res.partsLinked, true);
  assert.equal(res.carrierLinked, true);
  assert.equal(res.hpFull, true);
  assert.equal(res.ammoFull, true);
});

test('M9 Xanxus & M10 Chandelier: Phase 2/3 checkpoints restore boss state & linked parts with 100% resupply', () => {
  const { ctx } = createGameSandbox();
  const res = run(ctx, `(() => {
    const W9 = newWorld({ aircraft: 'f22', mission: 9, difficulty: 'NORMAL', loadout: 0, air: true });
    W9.xanxus.phase = 2;
    W9.xanxus.coreExposed = true;
    const p0 = W9.xanxus.parts[0];
    if (p0) { p0.alive = false; p0.hp = 0; }
    W9.player.hp = 20;
    saveCheckpoint(W9, 'XANXUS P2', { resupplyOnLoad: true, persistent: true });
    const cp9 = loadPersistedCheckpoint();
    const { ok: ok9, W2: W9r } = __restoreFromPersisted(cp9);

    const W10 = newWorld({ aircraft: 'f22', mission: 10, difficulty: 'NORMAL', loadout: 0, air: true });
    W10.chandelier.phase = 3;
    W10.chandelier.barrelOpen = true;
    const c0 = W10.chandelier.parts[0];
    if (c0) { c0.alive = false; c0.hp = 0; }
    W10.player.hp = 20;
    saveCheckpoint(W10, 'CHANDELIER P3', { resupplyOnLoad: true, persistent: true });
    const cp10 = loadPersistedCheckpoint();
    const { ok: ok10, W2: W10r } = __restoreFromPersisted(cp10);

    return {
      ok9,
      xPhase: W9r.xanxus.phase,
      xCore: !!W9r.xanxus.coreExposed,
      xLinked: W9r.xanxus.parts.every(p => W9r.bombers.includes(p)),
      xDead0: W9r.xanxus.parts[0]?.alive === false,
      xHpFull: W9r.player.hp === W9r.player.ac.hp,
      ok10,
      cPhase: W10r.chandelier.phase,
      cBarrel: !!W10r.chandelier.barrelOpen,
      cLinked: W10r.chandelier.parts.every(p => W10r.bombers.includes(p)),
      cDead0: W10r.chandelier.parts[0]?.alive === false,
      cHpFull: W10r.player.hp === W10r.player.ac.hp,
    };
  })()`);

  assert.equal(res.ok9, true);
  assert.equal(res.xPhase, 2);
  assert.equal(res.xCore, true);
  assert.equal(res.xLinked, true);
  assert.equal(res.xDead0, true);
  assert.equal(res.xHpFull, true);
  assert.equal(res.ok10, true);
  assert.equal(res.cPhase, 3);
  assert.equal(res.cBarrel, true);
  assert.equal(res.cLinked, true);
  assert.equal(res.cDead0, true);
  assert.equal(res.cHpFull, true);
});

test('M12 Stonehenge: 4 destroyed turrets trigger persistent full-resupply checkpoint', () => {
  const { ctx } = createGameSandbox();
  const res = run(ctx, `(() => {
    const W = newWorld({ aircraft: 'f15e', mission: 12, difficulty: 'NORMAL', loadout: 0, air: true });
    const fullAgm = W.player.st.agm || W.player.st.bomb || W.player.st.aim120;
    let killed = 0;
    for (const t of W.stonehenge.turrets) {
      if (t.operational && killed < 4) {
        t.destroyed = true;
        t.alive = false;
        t.hp = 0;
        const part = W.stonehenge.parts.find(p => p.turretIdx === t.idx);
        if (part) { part.alive = false; part.hp = 0; }
        killed++;
      }
    }
    W.player.hp = 15;
    W.player.st.agm = 0;
    W.player.st.bomb = 0;
    W.player.st.aim120 = 0;
    stepStonehenge(W, 0.05);
    const cp = loadPersistedCheckpoint();
    const { ok, W2 } = __restoreFromPersisted(cp);
    const restoredAmmo = W2.player.st.agm || W2.player.st.bomb || W2.player.st.aim120;

    return {
      saved: !!cp && cp.mission === 12,
      resupplyMode: cp?.resupplyMode,
      ok,
      destroyedCount: W2.stonehenge.destroyedCount,
      turretsDead: W2.stonehenge.turrets.filter(t => t.operational && t.destroyed).length,
      hpFull: W2.player.hp === W2.player.ac.hp,
      ammoRestored: fullAgm > 0 && restoredAmmo === fullAgm,
    };
  })()`);

  assert.equal(res.saved, true);
  assert.equal(res.resupplyMode, 'full');
  assert.equal(res.ok, true);
  assert.equal(res.destroyedCount, 4);
  assert.equal(res.turretsDead, 4);
  assert.equal(res.hpFull, true);
  assert.equal(res.ammoRestored, true);
});

test('M5.5 Classified Nuke: safe resupply preserves B61 state without duplicating dropped B61', () => {
  const { ctx } = createGameSandbox();
  const res = run(ctx, `(() => {
    const W = newWorld({ aircraft: 'f35c_nuke', mission: 5.5, difficulty: 'NORMAL', loadout: 0, air: true });
    W.player.st.b61 = 0;
    W.b61Dropped = true;
    W.b61Detonated = true;
    W.m45.stage = 'RTB';
    W.m45.detonated = true;
    W.player.hp = 30;
    W.player.fuel = 1000;
    saveCheckpoint(W, '핵폭풍 돌파 · 항모 귀환 (RTB)', { resupplyMode: 'safe', persistent: true });

    const cp = loadPersistedCheckpoint();
    const { ok, W2 } = __restoreFromPersisted(cp);

    return {
      saved: !!cp && cp.mission === 5.5,
      resupplyMode: cp?.resupplyMode,
      ok,
      hpFull: W2.player.hp === W2.player.ac.hp,
      fuelSafe: W2.player.fuel >= Math.round(W2.player.ac.fuelLb * 0.75),
      b61StillZero: W2.player.st.b61 === 0,
      b61Detonated: W2.b61Detonated === true,
      stage: W2.m45.stage,
    };
  })()`);

  assert.equal(res.saved, true);
  assert.equal(res.resupplyMode, 'safe');
  assert.equal(res.ok, true);
  assert.equal(res.hpFull, true);
  assert.equal(res.fuelSafe, true);
  assert.equal(res.b61StillZero, true);
  assert.equal(res.b61Detonated, true);
  assert.equal(res.stage, 'RTB');
});

test('Non-boss M1 checkpoint keeps no-resupply rule & Training blocks checkpoints', () => {
  const { ctx } = createGameSandbox();
  const res = run(ctx, `(() => {
    clearPersistedCheckpoint();
    const W1 = newWorld({ aircraft: 'f15', mission: 1, difficulty: 'NORMAL', loadout: 0, air: true });
    W1.player.hp = 60;
    W1.player.st.aim120 = 1;
    saveCheckpoint(W1, 'M1 WAVE 2');

    W1.player.hp = 10;
    W1.player.st.aim120 = 0;
    loadCheckpoint(W1);

    const m1Hp = W1.player.hp;
    const m1Aim120 = W1.player.st.aim120;
    const m1Persisted = loadPersistedCheckpoint();

    const Wt = newWorld({ aircraft: 'f15', mission: 1, difficulty: 'NORMAL', loadout: 0, air: true });
    Wt.isTraining = true;
    saveCheckpoint(Wt, 'SHOULD NOT SAVE', { resupplyOnLoad: true, persistent: true });

    return {
      m1Hp,
      m1Aim120,
      m1Persisted,
      trainingHasCp: !!Wt.checkpoint?.saved,
      trainingPersisted: loadPersistedCheckpoint(),
    };
  })()`);

  assert.equal(res.m1Hp, 60);
  assert.equal(res.m1Aim120, 1);
  assert.equal(res.m1Persisted, null);
  assert.equal(res.trainingHasCp, false);
  assert.equal(res.trainingPersisted, null);
});
