import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

function createSandbox(includeRender = true) {
  const store = new Map<string, string>();
  const localStorageMock = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => { store.clear(); },
  };
  const sandbox: Record<string, any> = {
    console,
    Math, Date, JSON, Number, String, Boolean, Array, Object, Map, Set, RegExp, Error,
    Float32Array, Int32Array, Uint8Array, isFinite, isNaN, parseInt, parseFloat,
    setTimeout: () => 0, clearTimeout: () => {},
    performance: { now: () => 0 },
    localStorage: localStorageMock,
    navigator: { userAgent: 'node-test' },
    document: { createElement: () => ({ getContext: () => null }) },
    Audio: class { play() { return Promise.resolve(); } pause() {} load() {} },
    SND: new Proxy({}, { get: () => () => {} }),
    addEventListener: () => {}, removeEventListener: () => {}, requestAnimationFrame: () => 0,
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

test('Mission 5 LANDING phase branches cleanly: safe touchdown -> PTO_NUKE, bad touchdown or fuel exhaustion -> BRANCH_ESF', () => {
  const { ev } = createSandbox(false);

  // 1) Safe touchdown in Mission 5 LANDING phase
  const safeRes = ev<{ phase: string; branch: string | null; over: string | null }>(`(() => {
    const W = newWorld({ mission: 5, aircraft: 'f16', air: true });
    W.phase = 'LANDING';
    const P = W.player;
    P.pos = [0, 1.5, 0];
    P.vel = [0, -1.5, 70];
    P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0];
    P.gear = true; P.onGround = false; P.fuel = 0.25;
    touchdown(W, P, 0);
    return { phase: W.phase, branch: W.m5Branch || null, over: W.over || null };
  })()`);
  assert.equal(safeRes.phase, 'CLEAR');
  assert.equal(safeRes.branch, 'PTO_NUKE');

  // 2) Bad landing (excessive bank / hard touchdown) in Mission 5 LANDING phase -> BRANCH_ESF
  const badRes = ev<{ over: string | null; branch: string | null; cause: string }>(`(() => {
    const W = newWorld({ mission: 5, aircraft: 'f16', air: true });
    W.phase = 'LANDING';
    const P = W.player;
    P.pos = [0, 1.5, 0];
    P.vel = [0, -25, 110];
    P.f = [0, 0, 1]; P.r = [0.5, 0.866, 0]; P.u = [-0.866, 0.5, 0]; // 60 deg bank!
    P.gear = false; P.onGround = false; P.fuel = 0.15;
    touchdown(W, P, 0);
    return { over: W.over || null, branch: W.m5Branch || null, cause: W.deathCause || '' };
  })()`);
  assert.equal(badRes.over, 'BRANCH_ESF');
  assert.equal(badRes.branch, 'ESF_BOMBING');
  assert.ok(badRes.cause.length > 0);

  // 3) Mid-air fuel exhaustion in Mission 5 LANDING phase -> BRANCH_ESF
  const fuelRes = ev<{ over: string | null; branch: string | null; cause: string }>(`(() => {
    const W = newWorld({ mission: 5, aircraft: 'f16', air: true });
    W.phase = 'LANDING';
    const P = W.player;
    P.pos = [0, 800, -5000];
    P.vel = [0, 0, 140];
    P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0];
    P.onGround = false; P.fuel = 0;
    const inp = { pitch: 0, roll: 0, yaw: 0, thr: 0, brake: false, gun: false, bombHold: false };
    for (let i = 0; i < 270; i++) {
      if (W.over) break;
      stepWorld(W, inp);
    }
    return { over: W.over || null, branch: W.m5Branch || null, cause: W.deathCause || '' };
  })()`);
  assert.equal(fuelRes.over, 'BRANCH_ESF');
  assert.equal(fuelRes.branch, 'ESF_BOMBING');
  assert.ok(fuelRes.cause.includes('연료'));
});

test('Mission 5.6 spawns BM-335 (50x Mk 84), 10 armada bombers, dual-use airport, and triggers 5 civilian airliners simultaneous GO AROUND', () => {
  const { ev } = createSandbox(true);

  const res = ev<{
    acKey: string;
    bombCount: number;
    armadaCount: number;
    escortCount: number;
    airlinerCount: number;
    gndCount: number;
    aagCount: number;
    milCount: number;
    civCount: number;
    initStates: string[];
    afterStates: string[];
    climbedCount: number;
    goAroundTriggered: boolean;
    hasModels: boolean;
  }>(`(() => {
    const W = newWorld({ mission: 5.6, aircraft: 'bm335', air: true });
    const m56 = W.m56;
    const initStates = m56.airliners.map((a) => a.state);
    const initAlts = m56.airliners.map((a) => a.pos[1]);

    // Move player closer to trigger ATC go-around alert (z >= 10500)
    W.player.pos = [0, 4000, 11200];
    const inp = { pitch: 0, roll: 0, yaw: 0, thr: 0.72, brake: false, gun: false, bombHold: false };
    for (let i = 0; i < 120; i++) stepWorld(W, inp);

    const afterStates = m56.airliners.map((a) => a.state);
    const climbedCount = m56.airliners.filter((a, idx) => a.pos[1] > initAlts[idx] + 30).length;
    return {
      acKey: W.player.ac.key,
      bombCount: W.player.st.bomb,
      armadaCount: m56.armada.length,
      escortCount: W.wingmen.length,
      airlinerCount: m56.airliners.length,
      gndCount: W.ground.length,
      aagCount: W.ground.filter((g) => g.kind === 'aag').length,
      milCount: W.ground.filter((g) => g.m56Zone === 'MIL').length,
      civCount: W.ground.filter((g) => g.m56Zone === 'CIV').length,
      initStates,
      afterStates,
      climbedCount,
      goAroundTriggered: !!m56.goAroundTriggered,
      hasModels: Boolean(MODELS.bm335 && MODELS.airliner && SEL_COL.bm335),
    };
  })()`);

  assert.equal(res.acKey, 'bm335');
  assert.equal(res.bombCount, 50, 'BM-335 must carry exactly 50 Mk 84 bombs');
  assert.equal(res.armadaCount, 10, 'Must spawn 10 accompanying BM-335 armada bombers');
  assert.equal(res.escortCount, 4, 'Must spawn 4 ESF escort fighters');
  assert.equal(res.airlinerCount, 5, 'Must spawn 5 civilian airliners on approach');
  assert.ok(res.aagCount >= 7, 'Must spawn at least 7 AAA batteries');
  assert.ok(res.milCount >= 8 && res.civCount >= 8, 'Dual-use airport must have both military and civilian structures');
  assert.ok(res.initStates.every((s) => s === 'APPROACH'), 'All 5 airliners start on APPROACH');
  assert.equal(res.goAroundTriggered, true, 'ATC go-around alert must trigger as bombers approach');
  assert.ok(res.afterStates.every((s) => s === 'GO_AROUND'), 'All 5 civilian airliners must execute GO AROUND simultaneously');
  assert.equal(res.climbedCount, 5, 'All 5 civilian airliners must climb away after GO AROUND');
  assert.equal(res.hasModels, true, 'MODELS.bm335, MODELS.airliner, and SEL_COL.bm335 must exist');
});

test('BM-335 hold-to-drop Mk 84 fires ~5.5 bombs/sec, 5 directional turrets engage all sectors, and Mission 5.6 clear auto-unlocks BM-335 outside tech tree', () => {
  const { ev } = createSandbox(false);

  const res = ev<{
    droppedIn1Sec: number;
    turretIds: string[];
    firedTurrets: string[];
    scrambleCodes: string[];
    clearOver: string | null;
    unlockedKey: string | null;
    unlockFlag: boolean;
    inTechTree: boolean;
    inSelBefore: boolean;
    inSelAfter: boolean;
    clearSaved: boolean;
  }>(`(() => {
    UNLOCKS.bm335 = false;
    const inSelBefore = selAcOrder(1).includes('bm335');
    const inTechTree = Object.prototype.hasOwnProperty.call(TECH_TREE_AIRCRAFT, 'bm335');

    const W = newWorld({ mission: 5.6, aircraft: 'bm335', air: true });
    const P = W.player;
    P.wsel = 5;
    P.pos = [0, 4000, 19200];
    P.vel = [0, 0, 215];
    P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0];

    // 1) Hold-to-drop for 1.0 second (60 steps of DT=1/60)
    const beforeBombs = P.st.bomb;
    const holdInp = { pitch: 0, roll: 0, yaw: 0, thr: 0.72, brake: false, gun: true, bombHold: true };
    for (let i = 0; i < 60; i++) stepWorld(W, holdInp);
    const droppedIn1Sec = beforeBombs - P.st.bomb;

    // 2) Verify all 5 turrets fire at hostile aircraft placed in their respective directional cones:
    //    rear_upper & rear_tail (behind), ventral (below), port (left -X), starboard (right +X)
    const turretIds = BM335_MULTI_TURRET_SPEC.map((t) => t.id);
    const firedSet = new Set();
    const mkHostile = (id, dx, dy, dz) => ({
      id, kind: 'escort', code: 'f4e', alive: true, hp: 500, hpMax: 500,
      pos: [P.pos[0] + dx, P.pos[1] + dy, P.pos[2] + dz],
      vel: [0, 0, 215], f: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0],
    });
    W.escorts = [
      mkHostile(9001, 0, 140, -600),   // rear_upper + rear_tail
      mkHostile(9002, 0, -620, -40),   // ventral (downward)
      mkHostile(9003, -600, 0, -20),   // port (left)
      mkHostile(9004, 600, 0, -20),    // starboard (right)
    ];
    for (let i = 0; i < 12; i++) {
      stepBm335MultiTurrets(W, P, 0.08);
      for (const t of P.multiTurrets) if (t.firing) firedSet.add(t.id);
    }

    // 3) Verify 3rd-gen PTO scramble wave spawns f4e / kf5e / f8e
    W.escorts = [];
    spawnM56PtoScramble(W, 1);
    const scrambleCodes = W.escorts.map((e) => e.code);

    // 4) Carpet-bombing completion clears Mission 5.6 and auto-unlocks BM-335
    for (const g of W.ground) g.alive = false;
    P.pos = [0, 4000, 25500];
    const idleInp = { pitch: 0, roll: 0, yaw: 0, thr: 0.72, brake: false, gun: false, bombHold: false };
    for (let i = 0; i < 120; i++) {
      if (W.over) break;
      stepWorld(W, idleInp);
    }
    const inSelAfter = selAcOrder(1).includes('bm335');
    return {
      droppedIn1Sec,
      turretIds,
      firedTurrets: Array.from(firedSet),
      scrambleCodes,
      clearOver: W.over || null,
      unlockedKey: W.unlocked || null,
      unlockFlag: !!UNLOCKS.bm335,
      inTechTree,
      inSelBefore,
      inSelAfter,
      clearSaved: !!MISSION_CLEARS.m56,
    };
  })()`);

  assert.ok(res.droppedIn1Sec >= 5 && res.droppedIn1Sec <= 7, `Expected 5-6 bombs/sec hold-drop, got ${res.droppedIn1Sec}`);
  assert.deepEqual([...res.turretIds], ['rear_upper', 'rear_tail', 'ventral', 'port', 'starboard']);
  assert.equal(res.firedTurrets.length, 5, `All 5 directional turrets must fire; fired: ${res.firedTurrets.join(',')}`);
  assert.ok(res.scrambleCodes.length >= 4 && res.scrambleCodes.every((c) => ['f4e', 'kf5e', 'f8e'].includes(c)), `3rd-gen PTO scramble must use F-4E/F-5E/F-8E, got ${res.scrambleCodes}`);
  assert.equal(res.clearOver, 'CLEAR');
  assert.equal(res.unlockedKey, 'bm335');
  assert.equal(res.unlockFlag, true);
  assert.equal(res.clearSaved, true);
  assert.equal(res.inTechTree, false, 'BM-335 must NOT be in TECH_TREE_AIRCRAFT');
  assert.equal(res.inSelBefore, false, 'BM-335 should be hidden from selAcOrder before Mission 5.6 clear');
  assert.equal(res.inSelAfter, true, 'BM-335 must auto-appear in selAcOrder after Mission 5.6 clear');
});

test('Mission 5.6 FAB-5000 super-heavy bombs, stealth-guided armada Mk 84s, and ESF escort fighter ground cleanup guarantee single-pass obliteration without circling', () => {
  const { ev } = createSandbox(false);

  const res = ev<{
    bombType: string;
    fabRadius: number;
    fabMass: number;
    hasFlavor: boolean;
    dropZoneZ0: number;
    armadaGuidedCount: number;
    armadaAllMk84Visual: boolean;
    retargeted: boolean;
    escortGndAssigned: number;
    escortCleanupFlags: boolean[];
    destructPctNoPlayerDrop: number;
    clearedWithoutCircling: boolean;
  }>(`(() => {
    const W = newWorld({ mission: 5.6, aircraft: 'bm335', air: true });
    const P = W.player;
    const bombType = P.bombType;
    const fabRadius = BOMB.fab5000 ? BOMB.fab5000.radius : 0;
    const fabMass = BOMB.fab5000 ? BOMB.fab5000.massKg : 0;
    const hasFlavor = Boolean(WPN_FLAVOR.fab5000 && WPN_FLAVOR.fab5000.lines && WPN_FLAVOR.fab5000.lines.length >= 5);
    const escortCleanupFlags = W.wingmen.map((w) => !!(w.m56Cleanup && (w.st.agm || 0) >= 6 && (w.st.bomb || 0) >= 6));

    // Place player & armada at start of calibrated lead drop zone (z = 14400) and fly straight WITHOUT player dropping any bombs
    P.pos = [0, 4000, 14400];
    P.vel = [0, 0, 215];
    P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0];
    for (const bm of W.m56.armada) {
      bm.pos = [P.pos[0] + bm.offset[0], Math.max(1400, P.pos[1] + bm.offset[1]), P.pos[2] + bm.offset[2]];
    }
    for (const w of W.wingmen) {
      w.pos = [P.pos[0] + (w.idx % 2 === 0 ? -700 : 700), 2600, 16200];
    }

    const idleInp = { pitch: 0, roll: 0, yaw: 0, thr: 0.72, brake: false, gun: false, bombHold: false };
    let armadaGuidedCount = 0;
    let armadaAllMk84Visual = true;
    let retargeted = false;
    let escortGndAssigned = 0;
    let retargetTested = false;

    // Simulate straight single pass (~55 seconds at 60Hz) with ZERO player drops
    for (let i = 0; i < 3300; i++) {
      if (W.over) break;
      // Keep level cruise so test strictly evaluates straight-line single pass without circling
      P.pos[1] = 4000;
      P.vel = [0, 0, 215];
      P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0];
      stepWorld(W, idleInp);

      for (const b of W.bombs) {
        if (b.fromWing && b.stealthGuided && b.alive) {
          armadaGuidedCount++;
          if (b.type !== 'mk84' && b.type !== 'kab500') armadaAllMk84Visual = false;
          // Test dynamic retargeting once: kill assigned target mid-flight and verify bomb switches to another live target
          if (!retargetTested && b.type === 'mk84' && b.targetEntity && b.targetEntity.alive) {
            const oldT = b.targetEntity;
            oldT.alive = false;
            stepBomb(W, b, 1 / 60);
            if (b.targetEntity && b.targetEntity !== oldT && b.targetEntity.alive) retargeted = true;
            retargetTested = true;
          }
        }
      }
      const gndTgtCnt = W.wingmen.filter((w) => w.alive && w.tgt && (w.tgt.kind === 'silo' || w.tgt.kind === 'aag')).length;
      if (gndTgtCnt > escortGndAssigned) escortGndAssigned = gndTgtCnt;
    }

    return {
      bombType,
      fabRadius,
      fabMass,
      hasFlavor,
      dropZoneZ0: MISSION56.dropZoneZ0,
      armadaGuidedCount,
      armadaAllMk84Visual,
      retargeted,
      escortGndAssigned,
      escortCleanupFlags,
      destructPctNoPlayerDrop: W.m56.destructPct,
      clearedWithoutCircling: W.over === 'CLEAR',
    };
  })()`);

  assert.equal(res.bombType, 'fab5000', 'BM-335 must equip FAB-5000 super-heavy bombs');
  assert.ok(res.fabRadius >= 250, `FAB-5000 blast radius must be >= 250m, got ${res.fabRadius}`);
  assert.equal(res.fabMass, 5000, 'FAB-5000 mass must be 5000kg');
  assert.equal(res.hasFlavor, true, 'FAB-5000 must have a complete WPN_FLAVOR encyclopedia entry');
  assert.ok(res.dropZoneZ0 <= 15000, `Drop zone must account for 4,000m ballistic lead (~5.8km), got ${res.dropZoneZ0}`);
  assert.ok(res.armadaGuidedCount > 0 && res.armadaAllMk84Visual, 'Armada must drop visually standard Mk 84s with hidden precision guidance');
  assert.equal(res.retargeted, true, 'Stealth-guided armada Mk 84 must dynamically retarget a live structure if its target dies mid-flight');
  assert.ok(res.escortCleanupFlags.every(Boolean), 'All 4 ESF escort fighters must be armed for Mission 5.6 ground cleanup');
  assert.ok(res.escortGndAssigned >= 2, `ESF escort fighters must actively target surviving airport structures, got ${res.escortGndAssigned}`);
  assert.ok(res.destructPctNoPlayerDrop >= 80, `Armada + escorts must guarantee >=80% obliteration even with 0 player drops, got ${res.destructPctNoPlayerDrop}%`);
  assert.equal(res.clearedWithoutCircling, true, 'Mission 5.6 must clear in a single straight pass without circling');
});

