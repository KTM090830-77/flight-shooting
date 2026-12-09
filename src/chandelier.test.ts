import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

function createChandelierSandbox(includeRender = false) {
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
  const files = includeRender
    ? ['math.js', 'data.js', 'sim.js', 'ai.js', 'render.js']
    : ['math.js', 'data.js', 'sim.js', 'ai.js'];
  for (const f of files) {
    const full = path.resolve(process.cwd(), 'public/game', f);
    const code = fs.readFileSync(full, 'utf8');
    vm.runInContext(code, ctx, { filename: f });
  }
  return { ctx, sandbox, store };
}

function createMockCanvasCtx() {
  const grad = { addColorStop: () => {} };
  return new Proxy({
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt',
    lineJoin: 'miter',
    globalAlpha: 1,
    font: '12px monospace',
    textAlign: 'left',
    textBaseline: 'alphabetic',
    shadowColor: '',
    shadowBlur: 0,
    save() {},
    restore() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    arc() {},
    ellipse() {},
    rect() {},
    fill() {},
    stroke() {},
    fillRect() {},
    strokeRect() {},
    clearRect() {},
    fillText() {},
    strokeText() {},
    measureText: (t: string) => ({ width: (t || '').length * 7 }),
    setLineDash() {},
    createLinearGradient: () => grad,
    createRadialGradient: () => grad,
    translate() {},
    rotate() {},
    scale() {},
    clip() {},
  }, {
    get(target: any, prop) {
      if (prop in target) return target[prop];
      return () => {};
    },
  });
}

test('MISSION9 oversized Chandelier configuration & 24 AA guns layout', () => {
  const { ctx } = createChandelierSandbox();
  const stats = vm.runInContext(`
    const W = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 10, difficulty: 'NORMAL' });
    const ch = W.chandelier;
    const byType = {};
    for (const p of ch.parts) byType[p.partType] = (byType[p.partType] || 0) + 1;
    const b = getChandBarrelBasis(ch);
    const muzzle = chandBarrelToWorld(ch, 0, 0, b.len);
    const corePart = ch.parts.find((p) => p.partType === 'barrelCore');
    const barrelSpineAas = ch.parts.filter((p) => p.partType === 'chandAag' && typeof p.barrelS === 'number');
    ({
      length: MISSION9.barrel.length,
      pitchDeg: MISSION9.barrel.pitchDeg,
      introCutsceneDelay: MISSION9.introCutsceneDelay,
      byType,
      strutPairs: getChandStrutPairs(ch).length,
      crossbeams: CHAND_CROSSBEAM_Z.length,
      muzzleY: Math.round(muzzle[1]),
      muzzleZ: Math.round(muzzle[2]),
      corePos: corePart.pos,
      barrelSpineAaCount: barrelSpineAas.length,
      maxSpineAaY: Math.max(...barrelSpineAas.map((p) => p.pos[1])),
    });
  `, ctx);

  assert.equal(stats.length, 3800);
  assert.equal(stats.pitchDeg, 13.0);
  assert.equal(stats.introCutsceneDelay, 30.0);
  assert.equal(stats.byType.coolingUnit, 10);
  assert.equal(stats.byType.coolingCover, 6);
  assert.equal(stats.byType.chandAag, 24);
  assert.equal(stats.byType.backupCooling, 1);
  assert.equal(stats.byType.barrelCore, 1);
  assert.equal(stats.strutPairs, 12);
  assert.equal(stats.crossbeams, 10);
  assert.ok(stats.muzzleY > 980 && stats.muzzleY < 1060, `Expected elevated muzzleY ~1020m, got ${stats.muzzleY}`);
  assert.ok(stats.muzzleZ < 19700, `Expected extended south muzzleZ < 19700, got ${stats.muzzleZ}`);
  assert.equal(stats.barrelSpineAaCount, 4);
  assert.ok(stats.maxSpineAaY > 750, `Expected barrel spine AA guns to ride sloped barrel (>750m), got ${stats.maxSpineAaY}`);
});

test('Sloped 13-deg barrel collision, open tunnel flight, shutter gate, splayed struts & lower trench clearance', () => {
  const { ctx } = createChandelierSandbox();
  const res = vm.runInContext(`
    const W = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 10, difficulty: 'NORMAL' });
    const ch = W.chandelier;
    const b = getChandBarrelBasis(ch);

    // 1) Lower trench centerline must be completely flyable end-to-end
    let trenchBlocked = false;
    for (let z = MISSION9.trench.zStart; z <= MISSION9.trench.zEnd; z += 120) {
      if (hitChandelierStructure(W, [ch.pos[0], ch.pos[1] + 50, z], 8)) {
        trenchBlocked = true;
        break;
      }
    }

    // 2) Closed muzzle shutter blocks entry when barrelOpenFrac === 0
    ch.barrelOpenFrac = 0;
    const shutterClosedHit = hitChandelierStructure(W, chandBarrelToWorld(ch, 0, 0, b.len - 20), 6);

    // 3) Open sloped barrel tunnel is 100% flyable along centerline from s=120 to s=3780
    ch.barrelOpenFrac = 1;
    let barrelBlocked = false;
    for (let s = 120; s <= b.len - 20; s += 140) {
      const pt = chandBarrelToWorld(ch, 0, 0, s);
      if (hitChandelierStructure(W, pt, 8)) {
        barrelBlocked = true;
        break;
      }
    }

    // 4) Sloped barrel side wall, roof, and rear breech endcap register solid collisions
    const wallHit = hitChandelierStructure(W, chandBarrelToWorld(ch, b.halfW + 10, 0, 1800), 4);
    const roofHit = hitChandelierStructure(W, chandBarrelToWorld(ch, 0, b.halfH + 10, 1800), 4);
    const breechHit = hitChandelierStructure(W, chandBarrelToWorld(ch, 0, 0, -5), 4);

    // 5) Splayed diagonal strut midpoint registers collision
    const pr = getChandStrutPairs(ch)[5];
    const midStrut = [
      (pr.topL[0] + pr.botL[0]) * 0.5,
      (pr.topL[1] + pr.botL[1]) * 0.5,
      (pr.topL[2] + pr.botL[2]) * 0.5,
    ];
    const strutHit = hitChandelierStructure(W, midStrut, 4);

    // 6) CHAND_BARREL weapon direction rule allows inside sloped barrel & rejects outside
    const corePart = ch.parts.find((p) => p.partType === 'barrelCore');
    corePart.alive = true;
    W.player.pos = [ch.pos[0] + 1500, 1600, ch.pos[2]];
    const outsideRule = checkAasWeaponDir(W, corePart, W.player.pos, [0, 0, 1]);
    W.player.pos = chandBarrelToWorld(ch, 0, 0, 2600);
    const insideRule = checkAasWeaponDir(W, corePart, W.player.pos, V.mul(b.axis, -1));

    ({
      trenchBlocked,
      shutterClosedHit: shutterClosedHit ? shutterClosedHit.label : null,
      barrelBlocked,
      wallHit: wallHit ? wallHit.label : null,
      roofHit: roofHit ? roofHit.label : null,
      breechHit: breechHit ? breechHit.label : null,
      strutHit: strutHit ? strutHit.label : null,
      outsideOk: outsideRule.ok,
      insideOk: insideRule.ok,
    });
  `, ctx);

  assert.equal(res.trenchBlocked, false);
  assert.ok(res.shutterClosedHit, 'Closed muzzle shutter must collide');
  assert.equal(res.barrelBlocked, false);
  assert.ok(res.wallHit, 'Sloped barrel wall must collide');
  assert.ok(res.roofHit, 'Sloped barrel roof must collide');
  assert.ok(res.breechHit, 'Sloped barrel breech endcap must collide');
  assert.ok(res.strutHit, 'Splayed diagonal chandelier strut must collide');
  assert.equal(res.outsideOk, false);
  assert.equal(res.insideOk, true);
});

test('Cutscene 1 (T+30s Stauros first launch) triggers once, fires Stauros, and supports Space/ESC skip', () => {
  const { ctx } = createChandelierSandbox();
  const res = vm.runInContext(`
    const W = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 10, difficulty: 'NORMAL' });
    const ch = W.chandelier;
    // Advance clock right up to 29.8s -> no cutscene yet
    ch.t = 29.8;
    stepChandelier(W, 0.1);
    const before30 = !!W.cutscene;

    // Cross 30.0s -> triggers m9_stauros_intro
    stepChandelier(W, 0.2);
    const startedMode = W.cutscene ? W.cutscene.mode : null;
    const skippable = W.cutscene ? W.cutscene.skippable : false;
    const dur = W.cutscene ? W.cutscene.dur : 0;

    // Step through launch at t=3.2s
    for (let i = 0; i < 32; i++) stepCutscene(W, 0.1);
    const firedAt32 = !!(W.cutscene && W.cutscene.fired);
    const staurosSpawned = !!(W.cutscene && W.cutscene.stauros && W.cutscene.actors.length === 1 && W.cutscene.actors[0].isStauros);
    const shockCount = W.cutscene ? W.cutscene.shockRings.length : 0;

    // Skip via skipActiveCutscene
    const skipped = skipActiveCutscene(W);
    const afterSkipCs = W.cutscene;
    const afterSkipPhase = W.phase;
    const introPlayed = ch.introCutscenePlayed;

    // Advancing further past 30s must NOT retrigger cutscene
    stepChandelier(W, 1.0);
    const retriggered = !!W.cutscene;

    ({ before30, startedMode, skippable, dur, firedAt32, staurosSpawned, shockCount, skipped, afterSkipCs, afterSkipPhase, introPlayed, retriggered });
  `, ctx);

  assert.equal(res.before30, false);
  assert.equal(res.startedMode, 'm9_stauros_intro');
  assert.equal(res.skippable, true);
  assert.equal(res.dur, 11.0);
  assert.equal(res.firedAt32, true);
  assert.equal(res.staurosSpawned, true);
  assert.equal(res.shockCount, 3);
  assert.equal(res.skipped, true);
  assert.equal(res.afterSkipCs, null);
  assert.equal(res.afterSkipPhase, 'CHAND_COOLING');
  assert.equal(res.introPlayed, true);
  assert.equal(res.retriggered, false);
});

test('Cutscene 2 (30s Mission Update) plays all 5 cuts & skip atomically transitions to Phase 2 + checkpoint', () => {
  const { ctx } = createChandelierSandbox();

  // Part A: Full 30s playback verification
  const fullRun = vm.runInContext(`
    const W = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 10, difficulty: 'NORMAL' });
    const ch = W.chandelier;
    ch.introCutscenePlayed = true;
    for (const p of ch.parts) {
      if (p.partType === 'coolingUnit') { p.alive = false; p.destroyed = true; }
    }
    stepChandelier(W, 0.1);
    const mode = W.cutscene ? W.cutscene.mode : null;
    const dur = W.cutscene ? W.cutscene.dur : 0;

    // Advance to t = 24.2s (after backup reveal, W2 hit, ejection & crash)
    for (let i = 0; i < 242; i++) stepCutscene(W, 0.1);
    const snap24 = {
      backupRevealed: !!(W.cutscene && W.cutscene.backupRevealed),
      shotDown: !!(W.cutscene && W.cutscene.shotDown),
      ejected: !!(W.cutscene && W.cutscene.ejected),
      crashed: !!(W.cutscene && W.cutscene.crashed),
    };

    // Finish remaining 6s
    for (let i = 0; i < 65 && W.cutscene; i++) stepCutscene(W, 0.1);
    const backupPart = ch.parts.find((p) => p.partType === 'backupCooling');
    const aliveWingCount = (W.wingmen || []).filter((w) => w.alive).length;

    ({ mode, dur, snap24, endCs: W.cutscene, phase: ch.phase, wPhase: W.phase, backupAlive: backupPart.alive, aliveWingCount });
  `, ctx);

  assert.equal(fullRun.mode, 'm9_w2_trench');
  assert.equal(fullRun.dur, 30.0);
  assert.equal(fullRun.snap24.backupRevealed, true);
  assert.equal(fullRun.snap24.shotDown, true);
  assert.equal(fullRun.snap24.ejected, true);
  assert.equal(fullRun.snap24.crashed, true);
  assert.equal(fullRun.endCs, null);
  assert.equal(fullRun.phase, 2);
  assert.equal(fullRun.wPhase, 'CHAND_TRENCH');
  assert.equal(fullRun.backupAlive, true);
  assert.equal(fullRun.aliveWingCount, 2);

  // Part B: Instant skip at t=1.0s atomically downs scout wingman, enables BACKUP_COOL, enters Phase 2 & saves checkpoint
  const skipRun = vm.runInContext(`
    clearPersistedCheckpoint();
    const W2 = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 10, difficulty: 'NORMAL' });
    const ch2 = W2.chandelier;
    ch2.introCutscenePlayed = true;
    for (const p of ch2.parts) {
      if (p.partType === 'coolingUnit') { p.alive = false; p.destroyed = true; }
    }
    stepChandelier(W2, 0.1);
    for (let i = 0; i < 10; i++) stepCutscene(W2, 0.1);
    const skipped = skipActiveCutscene(W2);
    const backupPart2 = ch2.parts.find((p) => p.partType === 'backupCooling');
    const aliveWingCount2 = (W2.wingmen || []).filter((w) => w.alive).length;
    const savedCp = loadPersistedCheckpoint();
    ({
      skipped,
      cs: W2.cutscene,
      phase: ch2.phase,
      wPhase: W2.phase,
      backupAlive: backupPart2.alive,
      aliveWingCount2,
      cpMission: savedCp ? savedCp.mission : null,
      cpPhase: savedCp && savedCp.snapshot && savedCp.snapshot.chandelier ? savedCp.snapshot.chandelier.phase : null,
    });
  `, ctx);

  assert.equal(skipRun.skipped, true);
  assert.equal(skipRun.cs, null);
  assert.equal(skipRun.phase, 2);
  assert.equal(skipRun.wPhase, 'CHAND_TRENCH');
  assert.equal(skipRun.backupAlive, true);
  assert.equal(skipRun.aliveWingCount2, 2);
  assert.equal(skipRun.cpMission, 10);
  assert.equal(skipRun.cpPhase, 2);
});

test('AM3 (Mission 9 Xanxus) full dialogue script and Molido/thruster/outro triggers', () => {
  const { ctx } = createChandelierSandbox();
  const res = vm.runInContext(`
    const S9 = SCENARIO[9];
    const W = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 9, difficulty: 'NORMAL' });
    const xb = W.xanxus;

    // 1) Break first skirt -> triggers skirtBroken & spawns Spider 1 Molido
    const skirt0 = xb.parts.find((p) => p.partType === 'sideSkirt');
    hurt(W, skirt0, skirt0.hp + 100, 'TEST');
    stepXanxus(W, 0.1);
    const molido = W.escorts.find((e) => e.isMolido);
    const skirtDone = !!W.radioDone.skirtBroken;

    // 2) Kill Molido -> triggers molidoKilled
    killAc(W, molido, 'TEST');
    const molidoDone = !!W.radioDone.molidoKilled;

    // 3) Advance to Phase 3 (thrusters active), hit first thruster -> thrusterFirstHit, destroy 1 thruster -> thrusterHalfDestroyed
    xb.phase = 3;
    const thrusters = xb.parts.filter((p) => p.partType === 'thruster');
    for (const th of thrusters) { th.alive = true; th.destroyed = false; }
    hurt(W, thrusters[0], 10, 'TEST');
    const firstHitDone = !!W.radioDone.thrusterFirstHit;
    hurt(W, thrusters[0], thrusters[0].hp + 100, 'TEST');
    const halfDone = !!W.radioDone.thrusterHalfDestroyed;

    ({
      title: S9.title,
      subtitle: S9.subtitle,
      introCount: S9.intro.length,
      startCount: S9.ingame.start.length,
      skirtBrokenCount: S9.ingame.skirtBroken.length,
      outroCount: S9.outro.length,
      outroLast: S9.outro[S9.outro.length - 1][1],
      molidoFound: !!molido,
      skirtDone,
      molidoDone,
      firstHitDone,
      halfDone,
    });
  `, ctx);

  assert.equal(res.title, '애프터 미션 3. 육상전함 절대 저지선');
  assert.equal(res.subtitle, '시각: [][][][]. 구 중국 내몽골 자치구 지역');
  assert.equal(res.introCount, 25);
  assert.equal(res.startCount, 15);
  assert.equal(res.skirtBrokenCount, 14);
  assert.equal(res.outroCount, 29);
  assert.equal(res.outroLast, '모두 퇴출! 얼마나 크게 터지는지 보는거다!');
  assert.equal(res.molidoFound, true);
  assert.equal(res.skirtDone, true);
  assert.equal(res.molidoDone, true);
  assert.equal(res.firstHitDone, true);
  assert.equal(res.halfDone, true);
});

test('AM4 (Mission 10 Chandelier) full dialogue script, Bakery Squadron, Werewolf aces & barrel entry triggers', () => {
  const { ctx } = createChandelierSandbox();
  const res = vm.runInContext(`
    const S10 = SCENARIO[10];
    const W = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 10, difficulty: 'NORMAL' });
    const ch = W.chandelier;
    const oleg = W.escorts.find((e) => e.werewolfId === 'oleg');
    const sugar = W.escorts.find((e) => e.werewolfId === 'sugar');

    // 1) After Stauros cutscene finishes, werewolfSpawn triggers
    ch.introCutscenePlayed = true;
    ch.t = 32.0;
    stepChandelier(W, 0.1);
    const wolfSpawnDone = !!W.radioDone.werewolfSpawn;

    // 2) Kill Oleg then Sugar -> olegKilled, sugarKilled, werewolfCleared
    killAc(W, oleg, 'TEST');
    const olegDone = !!W.radioDone.olegKilled;
    const clearedAfterOne = !!W.radioDone.werewolfCleared;
    killAc(W, sugar, 'TEST');
    const sugarDone = !!W.radioDone.sugarKilled;
    const clearedAfterBoth = !!W.radioDone.werewolfCleared;

    // 3) Phase 3 barrel entry triggers barrelEntered
    ch.phase = 3;
    ch.barrelOpen = true;
    ch.barrelOpenFrac = 1;
    W.player.pos = chandBarrelToWorld(ch, 0, 0, 2600);
    stepChandelier(W, 0.1);
    const barrelEnteredDone = !!W.radioDone.barrelEntered;

    ({
      title: S10.title,
      subtitle: S10.subtitle,
      awacs: W.m55Awacs,
      wingCodes: W.wingmen.map((w) => w.code),
      introCount: S10.intro.length,
      startCount: S10.ingame.start.length,
      backupDestroyedCount: S10.ingame.backupDestroyed.length,
      barrelEnteredCount: S10.ingame.barrelEntered.length,
      outroCount: S10.outro.length,
      outroLast: S10.outro[S10.outro.length - 1][1],
      hasOleg: !!oleg,
      hasSugar: !!sugar,
      wolfSpawnDone,
      olegDone,
      clearedAfterOne,
      sugarDone,
      clearedAfterBoth,
      barrelEnteredDone,
    });
  `, ctx);

  assert.equal(res.title, '애프터 미션 4. 겨울의 궁전');
  assert.equal(res.subtitle, '시각: [][][][]. 북극 일루리사트');
  assert.equal(res.awacs, '아테나');
  assert.deepEqual(Array.from(res.wingCodes), ['BK-2', 'BK-3', 'BK-4']);
  assert.equal(res.introCount, 16);
  assert.equal(res.startCount, 5);
  assert.equal(res.backupDestroyedCount, 20);
  assert.equal(res.barrelEnteredCount, 9);
  assert.equal(res.outroCount, 17);
  assert.equal(res.outroLast, '베이커리 편대, 이제 귀환하자.');
  assert.equal(res.hasOleg, true);
  assert.equal(res.hasSugar, true);
  assert.equal(res.wolfSpawnDone, true);
  assert.equal(res.olegDone, true);
  assert.equal(res.clearedAfterOne, false);
  assert.equal(res.sugarDone, true);
  assert.equal(res.clearedAfterBoth, true);
  assert.equal(res.barrelEnteredDone, true);
});

test('Chandelier 3D renderer and both cutscene overlays render cleanly without errors', () => {
  const { ctx, sandbox } = createChandelierSandbox(true);
  sandbox.__mockCtx = createMockCanvasCtx();

  const ok = vm.runInContext(`
    VW = 1280; VH = 720;
    const W = newWorld({ air: true, aircraft: 'f15', loadout: 0, mission: 10, difficulty: 'NORMAL' });
    CAM.pos = [450, 520, 18200];
    CAM.f = V.norm(V.sub(W.chandelier.pos, CAM.pos));
    CAM.r = V.norm(V.cross([0, 1, 0], CAM.f));
    CAM.u = V.cross(CAM.f, CAM.r);
    CAM.fov = 72 * D2R;

    // 1) Normal exterior + interior barrel view
    drawChandelierObj(__mockCtx, W, W.chandelier);
    W.chandelier.phase = 3;
    W.chandelier.barrelOpenFrac = 1;
    CAM.pos = chandBarrelToWorld(W.chandelier, 0, 0, 2400);
    drawChandelierObj(__mockCtx, W, W.chandelier);

    // 2) Stauros intro cutscene (during launch with Stauros + shockRings)
    W.chandelier.phase = 1;
    W.chandelier.introCutscenePlayed = false;
    startM9StaurosCutscene(W);
    for (let i = 0; i < 34; i++) stepCutscene(W, 0.1);
    CAM.pos = W.cutscene.cam.pos; CAM.f = W.cutscene.cam.f; CAM.r = W.cutscene.cam.r; CAM.u = W.cutscene.cam.u;
    drawChandelierObj(__mockCtx, W, W.chandelier);
    drawCutsceneStauros(__mockCtx, W.cutscene.actors[0]);
    for (const r of W.cutscene.shockRings) drawCutsceneShockRing(__mockCtx, r);
    drawCutsceneOverlay(__mockCtx, W);

    // 3) Mission Update 30s cutscene across Cut 1, Cut 4 (backup reveal), and Cut 5 (Mission Update banner)
    W.cutscene = null;
    startM9W2TrenchCutscene(W);
    for (const targetT of [2.0, 19.5, 26.0]) {
      while (W.cutscene && W.cutscene.t < targetT) stepCutscene(W, 0.2);
      CAM.pos = W.cutscene.cam.pos; CAM.f = W.cutscene.cam.f; CAM.r = W.cutscene.cam.r; CAM.u = W.cutscene.cam.u;
      drawChandelierObj(__mockCtx, W, W.chandelier);
      drawCutsceneOverlay(__mockCtx, W);
    }
    true;
  `, ctx);

  assert.equal(ok, true);
});
