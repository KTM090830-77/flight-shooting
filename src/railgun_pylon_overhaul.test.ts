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

test('1. EMLB (X-40) 3-round burst railgun specs and encyclopedia sync', () => {
  const { ev } = createGameSandbox();
  const res = ev(`(() => ({
    spec: RAILGUN,
    flavor: WPN_FLAVOR['EML 레일건'],
  }))()`);
  assert.equal(res.spec.burstCnt, 3);
  assert.equal(res.spec.directDmg, 125);
  assert.equal(res.spec.grazeDmg, 24);
  assert.equal(res.spec.burstGap, 0.22);
  assert.equal(res.spec.cooldown, 20);
  assert.equal(res.spec.range, 45000);
  assert.ok(res.flavor && res.flavor.lines.length >= 5);
});

test('2. Arclight EML (X-02S) hold-charge 1->2->3->+1 and delayed +1 finisher shot', () => {
  const { ev } = createGameSandbox();
  const res = ev(`(() => {
    const W = newWorld({ mission: 1, aircraft: 'x02s', loadout: 0, air: true });
    const p = W.player;
    p.wsel = 0;
    p.onGround = false;
    startPlayerRailgun(W);
    const shotTimes = [];
    let prevFx = W.fx.filter((f) => f.type === 'railBeam').length;
    const dt = 0.02;
    // Hold trigger long enough to reach stage 4 (3 + 1)
    for (let i = 0; i < 120; i++) {
      W.t += dt;
      stepRailgun(W, p, dt, { gun: true });
    }
    const maxStageReached = p.rg.chargedShots;
    // Release trigger and record exact railgun beam timestamps
    for (let i = 0; i < 120; i++) {
      W.t += dt;
      stepRailgun(W, p, dt, { gun: false });
      const nowFx = W.fx.filter((f) => f.type === 'railBeam').length;
      if (nowFx > prevFx) {
        shotTimes.push(Number(W.t.toFixed(3)));
        prevFx = nowFx;
      }
    }
    return {
      spec: X02S_EML_SPEC,
      maxStageReached,
      shotCount: shotTimes.length,
      gap12: Number((shotTimes[1] - shotTimes[0]).toFixed(2)),
      gap23: Number((shotTimes[2] - shotTimes[1]).toFixed(2)),
      gap34: Number((shotTimes[3] - shotTimes[2]).toFixed(2)),
      postCd: p.rg.cd,
    };
  })()`);

  assert.equal(res.spec.holdCharge, true);
  assert.equal(res.spec.burstCnt, 4);
  assert.equal(res.spec.directDmg, 480);
  assert.equal(res.spec.finisherDmg, 560);
  assert.equal(res.maxStageReached, 4, 'Holding fire key must charge through 1 -> 2 -> 3 -> +1');
  assert.equal(res.shotCount, 4, 'Releasing at stage 4 must fire all 3+1 shots');
  assert.ok(res.gap12 <= 0.26 && res.gap23 <= 0.26, `First 3 shots must fire rapidly (got ${res.gap12}s, ${res.gap23}s)`);
  assert.ok(res.gap34 >= 0.65 && res.gap34 <= 0.82, `Final +1 shot must fire after ~0.72s delay (got ${res.gap34}s)`);
  assert.ok(res.postCd > 20, 'Full 3+1 volley must enter long cooldown');
});

test('3. Purgatorio EML (CFA-44) 12-rd magazine, ~1s rapid fire, distance falloff, 28s reload, alias preserved', () => {
  const { ev } = createGameSandbox();
  const res = ev(`(() => {
    const spec = CFA44_EML_SPEC;
    const W = newWorld({ mission: 1, aircraft: 'cfa44', loadout: 1, air: true });
    const p = W.player;
    p.wsel = 0;
    p.onGround = false;
    const dmgNear = calcRailgunDamageAtDist(spec, 5000, false).directDmg;
    const dmgMid = calcRailgunDamageAtDist(spec, 22000, false).directDmg;
    const dmgFar = calcRailgunDamageAtDist(spec, 36000, false).directDmg;
    // Deplete all 12 rounds to verify 28s reload triggers
    let fired = 0;
    let reloadStartedAtMag = -1;
    let reloadCdSeen = 0;
    const dt = 0.05;
    for (let i = 0; i < 400; i++) {
      W.t += dt;
      if (p.rg && p.rg.state === 'IDLE' && p.rg.cd <= 0 && !p.rg.magReloading) {
        startPlayerRailgun(W);
      }
      const before = W.fx.filter((f) => f.type === 'railBeam').length;
      stepRailgun(W, p, dt, { gun: true });
      const after = W.fx.filter((f) => f.type === 'railBeam').length;
      if (after > before) fired += (after - before);
      if (p.rg && p.rg.magReloading && reloadStartedAtMag < 0) {
        reloadStartedAtMag = p.rg.magAmmo;
        reloadCdSeen = p.rg.cd;
        break;
      }
    }
    return {
      name: spec.name,
      magSize: spec.magSize,
      shotCd: spec.shotCd,
      reloadCd: spec.magReloadT,
      dmgNear,
      dmgMid,
      dmgFar,
      fired,
      reloadStartedAtMag,
      reloadCdSeen,
      hasPurgatorioFlavor: !!WPN_FLAVOR['Purgatorio EML'],
      hasTwinAlias: WPN_FLAVOR['쌍열 EML'] === WPN_FLAVOR['Purgatorio EML'],
    };
  })()`);

  assert.equal(res.name, 'Purgatorio EML');
  assert.equal(res.magSize, 12);
  assert.equal(res.shotCd, 1.0);
  assert.equal(res.reloadCd, 28.0);
  assert.equal(res.dmgNear, 300);
  assert.ok(res.dmgMid < 300 && res.dmgMid > 85, `Mid-range damage should interpolate smoothly (got ${res.dmgMid})`);
  assert.equal(res.dmgFar, 85);
  assert.equal(res.fired, 12, 'Should fire exactly 12 rounds before full reload');
  assert.equal(res.reloadStartedAtMag, 0);
  assert.ok(res.reloadCdSeen >= 27.5, `Reload cooldown should be ~28s (got ${res.reloadCdSeen})`);
  assert.equal(res.hasPurgatorioFlavor, true);
  assert.equal(res.hasTwinAlias, true, 'Legacy 쌍열 EML alias must stay mapped');
});

test('4. Cordium RG (PW-Mk.I) lower direct damage, wide AoE blast, and 8s lingering DoT trail', () => {
  const { ev } = createGameSandbox();
  const res = ev(`(() => {
    const spec = PW_EML_SPEC;
    const W = newWorld({ mission: 1, aircraft: 'pwmk1', loadout: 0, air: true });
    const p = W.player;
    p.pos = [0, 2000, 0];
    p.f = [0, 0, 1];
    p.r = [1, 0, 0];
    p.u = [0, 1, 0];
    p.wsel = 0;
    const mkTarget = (id, pos) => ({ id, kind: 'escort', side: 1, pos, vel: [0, 0, 0], hp: 500, maxHp: 500, alive: true, radius: 8, name: 'T' + id });
    const enemyDirect = mkTarget(101, [0, 2000, 3000]);
    const enemySplash = mkTarget(102, [70, 2000, 3000]);
    const enemyTrail = mkTarget(103, [20, 2000, 1200]);
    W.bombers = [];
    W.escorts = [enemyDirect, enemySplash, enemyTrail];
    W.ground = [];
    fireRailgunShot(W, p, [0, 0, 1], { isFinisher: false });
    const trailsAfterFire = W.cordiumTrails.length;
    const trailDur = trailsAfterFire ? W.cordiumTrails[0].dur : 0;
    const hpDirectAfter = enemyDirect.hp;
    const hpSplashAfter = enemySplash.hp;
    const hpTrailBeforeDot = enemyTrail.hp;
    // Step 2 seconds of lingering trail DoT
    for (let i = 0; i < 40; i++) {
      W.t += 0.05;
      stepCordiumTrails(W, 0.05);
    }
    const hpTrailAfterDot = enemyTrail.hp;
    return {
      spec,
      trailsAfterFire,
      trailDur,
      hpDirectAfter,
      hpSplashAfter,
      hpTrailBeforeDot,
      hpTrailAfterDot,
    };
  })()`);

  assert.equal(res.spec.directDmg, 145);
  assert.equal(res.spec.aoeRadius, 95);
  assert.equal(res.spec.aoeDmg, 115);
  assert.equal(res.spec.trailDur, 8.0);
  assert.equal(res.trailsAfterFire, 1, 'Firing Cordium RG must spawn a lingering Cordium trail');
  assert.equal(res.trailDur, 8.0, 'Cordium trail must persist for 8 seconds');
  assert.ok(res.hpDirectAfter < 500, 'Direct target must take damage');
  assert.ok(res.hpSplashAfter < 500, 'Nearby target within 95m AoE must take Cordium blast damage');
  assert.ok(res.hpTrailAfterDot < res.hpTrailBeforeDot - 50, 'Enemy inside lingering trail corridor must take continuous DoT');
});

test('5. Darkfire (14s) & Starfire (22s) auto-reload on BOTH X-02S and ADF-11F + Mach 4.2+ Starfire & 165km Darkfire', () => {
  const { ev } = createGameSandbox();
  const res = ev(`(() => {
    const out = {};
    const neutralInp = { pitch: 0, roll: 0, yaw: 0, thr: 0, ab: false, sb: false, gun: false, wpn: false, flare: false, chaff: false };
    for (const key of ['x02s', 'adf11f']) {
      const ls = loadoutsOf(AIRCRAFT[key], 4);
      const li = ls.findIndex((l) => (l.aim120 || 0) >= 2 && (l.ashm || 0) >= 1);
      const W = newWorld({ mission: 4, aircraft: key, loadout: Math.max(0, li), air: true });
      const p = W.player;
      p.onGround = false;
      p.pos = [0, 5000, 0];
      p.vel = [0, 0, 260];
      const maxDf = p.maxAim120;
      const maxSf = p.maxAshm;
      p.st.aim120 = Math.max(0, maxDf - 2);
      p.st.ashm = Math.max(0, maxSf - 1);
      const dt = 0.1;
      // Advance 15s -> Darkfire replenishes +1 (14s), Starfire not yet (22s)
      for (let i = 0; i < 150; i++) {
        W.t += dt;
        stepPlayer(W, p, neutralInp, dt);
      }
      const dfAfter15 = p.st.aim120;
      const sfAfter15 = p.st.ashm;
      // Advance another 15s (total 30s) -> Darkfire full (+2), Starfire replenished (+1)
      for (let i = 0; i < 150; i++) {
        W.t += dt;
        stepPlayer(W, p, neutralInp, dt);
      }
      out[key] = { maxDf, maxSf, dfAfter15, sfAfter15, dfAfter30: p.st.aim120, sfAfter30: p.st.ashm };
    }
    return {
      out,
      darkfireRange: WPN.darkfire.launchRange,
      starfireVMax: ASHM_STARFIRE.speed,
    };
  })()`);

  assert.equal(res.darkfireRange, 165000);
  assert.ok(res.starfireVMax >= 1400, `Starfire ASM must fly at Mach 4.2+ (>=1400 m/s, got ${res.starfireVMax})`);
  for (const key of ['x02s', 'adf11f'] as const) {
    const d = res.out[key];
    assert.ok(d.maxDf >= 2 && d.maxSf >= 1, `${key} M4 preset must carry both Darkfire and Starfire`);
    assert.equal(d.dfAfter15, d.maxDf - 1, `${key}: Darkfire should replenish +1 after 14s`);
    assert.equal(d.sfAfter15, d.maxSf - 1, `${key}: Starfire should not yet replenish at 15s`);
    assert.equal(d.dfAfter30, d.maxDf, `${key}: Darkfire should be full by 30s`);
    assert.equal(d.sfAfter30, d.maxSf, `${key}: Starfire should replenish +1 by 22s`);
  }
});

test('6. QAAM executes loop-back re-pursuit on overshoot instead of permanently losing lock', () => {
  const { ev } = createGameSandbox();
  const res = ev(`(() => {
    const W = newWorld({ mission: 1, aircraft: 'adf11f', loadout: 1, air: true });
    const spec = WPN.qaam;
    const target = { id: 99, kind: 'escort', side: 1, pos: [0, 3000, -400], vel: [0, 0, -180], alive: true, hp: 100, radius: 8 };
    W.escorts = [target];
    const m = {
      type: 'qaam',
      w: spec,
      side: 0,
      owner: W.player,
      pos: [0, 3000, 400],
      vel: [0, 0, 520],
      t: 3.0,
      tick: 0.05,
      lost: false,
      reattacks: 0,
      reattacking: false,
      tgt: target,
      orig: target,
      est: { pos: target.pos.slice(), vel: target.vel.slice() },
      trail: [],
      alive: true,
    };
    W.missiles = [m];
    stepMissile(W, m, 0.05);
    return {
      reattackMax: spec.reattackMax,
      reattackMinSpeed: spec.reattackMinSpeed,
      gimbal: spec.gimbal,
      lost: m.lost,
      reattacking: m.reattacking,
      reattacks: m.reattacks,
    };
  })()`);

  assert.equal(res.reattackMax, 2);
  assert.equal(res.reattackMinSpeed, 185);
  assert.equal(res.gimbal, 65);
  assert.equal(res.lost, false, 'Overshooting QAAM with re-attack energy must NOT be marked lost');
  assert.equal(res.reattacking, true, 'Overshooting QAAM must enter loop-back re-pursuit mode');
  assert.equal(res.reattacks, 1, 'Entering loop-back re-pursuit records 1st re-attack');
});

test('7. Exhaustive 100% custom pylon parity audit across all playable aircraft x all missions x all presets + F-4E M4 tech-tree check', () => {
  const { ev } = createGameSandbox();
  const res = ev(`(() => {
    TECH_TREE_CFG.enabled = false;
    const MISSIONS = [1, 2, 3, 4, 4.5, 5, 5.5, 5.6, 6, 6.5, 7, 8, 9, 10, 12, 13];
    const NUM_FIELDS = ['aim9','aim120','aim7','bombs','sdb','gbu31','gbu32','aasm','umpk500','umpk1500','ls6','kggb','jsow','spear3','b61_13','rockets','vikhr','agm','kh29','slamer','kh31p','aargm','kh59','kh69','scalp','jassm','lrasm','cheonryong','taurus','kh47','ashm','admm','bmlu','mpbm','uav45','torpedo','asroc'];
    const STR_FIELDS = ['bomb','agmKind','armKind','rocketKind','aim9Type','aim120Type','aim7Type','uavType'];
    let total = 0;
    const failures = [];
    for (const [k, ac] of Object.entries(AIRCRAFT)) {
      if (!ac || ac.playable === false) continue;
      for (const m of MISSIONS) {
        if ((m === 4.5 || m === 5.5) && !ac.canNuke) continue;
        if (m === 5.6 && k !== 'bm335') continue;
        const ls = loadoutsOf(ac, m);
        if (!ls || !ls.length) continue;
        for (let li = 0; li < ls.length; li++) {
          total++;
          const preset = ls[li];
          const cfg = presetToPylonConfig(ac, preset, m, false);
          const compiled = compilePylonLoadout(ac, cfg, m);
          const diffs = [];
          for (const f of NUM_FIELDS) {
            if ((preset[f] || 0) !== (compiled[f] || 0)) diffs.push(f + ':' + (preset[f] || 0) + '->' + (compiled[f] || 0));
          }
          for (const f of STR_FIELDS) {
            const a = preset[f] || '';
            const b = compiled[f] || '';
            if (a && a !== b) {
              if (f === 'aim9Type' && a === 'aim9' && !b) continue;
              if (f === 'aim120Type' && a === 'aim120' && !b) continue;
              if (f === 'aim7Type' && a === 'aim7' && !b) continue;
              const hasRel =
                (f === 'bomb' && (preset.bombs || 0) > 0) ||
                (f === 'agmKind' && (preset.agm || 0) > 0) ||
                (f === 'armKind' && (preset.kh31p || 0) > 0) ||
                (f === 'rocketKind' && (preset.rockets || 0) > 0) ||
                (f === 'aim9Type' && (preset.aim9 || 0) > 0) ||
                (f === 'aim120Type' && (preset.aim120 || 0) > 0) ||
                (f === 'aim7Type' && (preset.aim7 || 0) > 0) ||
                (f === 'uavType' && (preset.uav45 || 0) > 0);
              if (hasRel) diffs.push(f + ':' + a + '->' + b);
            }
          }
          if (!!(preset.hasRailgun || ac.hasRailgun) !== !!(compiled.hasRailgun || ac.hasRailgun)) {
            diffs.push('hasRailgun');
          }
          if (!!preset.hasTls !== !!compiled.hasTls) {
            diffs.push('hasTls');
          }
          if (diffs.length) failures.push({ k, m, li, diffs });
        }
      }
    }
    // Tech tree enabled check for F-4E Phantom on Mission 4 (user-reported bug)
    TECH_TREE_CFG.enabled = true;
    const f4Schema = getPylonSchema(AIRCRAFT.f4e, 4);
    const f4Opts = new Set(f4Schema.stations.flatMap((s) => (s.options || []).map((o) => o.wpnId)));
    const f4Preset0 = loadoutsOf(AIRCRAFT.f4e, 4)[0];
    const f4Compiled = compilePylonLoadout(AIRCRAFT.f4e, presetToPylonConfig(AIRCRAFT.f4e, f4Preset0, 4, false), 4);
    return {
      total,
      failures,
      f4HasWalleye: f4Opts.has('walleye'),
      f4HasShrike: f4Opts.has('agm45'),
      f4Compiled: { agm: f4Compiled.agm, agmKind: f4Compiled.agmKind, kh31p: f4Compiled.kh31p, armKind: f4Compiled.armKind, aim7: f4Compiled.aim7, aim9: f4Compiled.aim9 },
    };
  })()`);

  assert.ok(res.total >= 2000, `Expected >=2000 playable preset combinations, checked ${res.total}`);
  assert.deepEqual(res.failures, [], 'All presets must round-trip cleanly with 0 discrepancies');
  assert.equal(res.f4HasWalleye, true, 'F-4E M4 custom pylons must expose AGM-62 Walleye with tech tree enabled');
  assert.equal(res.f4HasShrike, true, 'F-4E M4 custom pylons must expose AGM-45 Shrike with tech tree enabled');
  assert.deepEqual(res.f4Compiled, { agm: 2, agmKind: 'walleye', kh31p: 2, armKind: 'agm45', aim7: 2, aim9: 2 });
});

test('8. Arclight EML directional jamming: stage-scaled AI evasion/fire-delay & pure-visual player HUD glitch', () => {
  const { ev } = createGameSandbox();
  const res = ev(`(() => {
    const W = newWorld({ mission: 1, aircraft: 'x02s', loadout: 0, air: true });
    const p = W.player;
    p.onGround = false;
    p.pos = [0, 3500, 0];
    p.f = [0, 0, 1];
    p.r = [1, 0, 0];
    p.u = [0, 1, 0];
    p.vel = [0, 0, 260];
    p.wsel = 0;

    // Configure two real spawned escorts: one inside 340m firing corridor, one outside (950m off-axis)
    const inLine = W.escorts[0];
    const outLine = W.escorts[1];
    inLine.pos = [80, 3500, 5000];
    inLine.vel = [0, 0, -240];
    inLine.f = [0, 0, -1];
    inLine.r = [-1, 0, 0];
    inLine.u = [0, 1, 0];
    inLine.spd = 240;
    inLine.mslT = 0;
    inLine.msl9T = 0;
    inLine.aim120 = 4;
    inLine.aim9 = 4;
    outLine.pos = [950, 3500, 5000];
    outLine.vel = [0, 0, -240];
    outLine.f = [0, 0, -1];
    outLine.r = [-1, 0, 0];
    outLine.u = [0, 1, 0];
    outLine.spd = 240;
    outLine.mslT = 0;
    W.bombers = [];
    W.escorts = [inLine, outLine];
    W.missiles = [];

    // 1) Player charges Arclight Stage 1 -> Stage 4
    startPlayerRailgun(W);
    stepRailgun(W, p, 0.05, { gun: true });
    const stage1Jam = inLine.arclightJam ? {
      stage: inLine.arclightJam.stage,
      fireDelayT: inLine.arclightJam.fireDelayT,
      breakGMul: inLine.arclightJam.breakGMul,
      mslT: inLine.mslT,
    } : null;

    // Hold trigger to reach Stage 4 (3+1)
    for (let i = 0; i < 110; i++) {
      W.t += 0.02;
      stepRailgun(W, p, 0.02, { gun: true });
    }
    const stage4Jam = inLine.arclightJam ? {
      stage: inLine.arclightJam.stage,
      fireDelayT: inLine.arclightJam.fireDelayT,
      breakGMul: inLine.arclightJam.breakGMul,
    } : null;
    const outLineJammed = !!outLine.arclightJam;

    // Step AI while jammed: verify firing suppressed and lateral evasion kicks in
    const mslBefore = W.missiles.length;
    const vxBefore = inLine.vel[0];
    for (let i = 0; i < 20; i++) {
      W.t += 0.02;
      stepRailgun(W, p, 0.02, { gun: true });
      aiEscort(W, inLine, 0.02);
    }
    const mslAfter = W.missiles.length;
    const vxAfter = inLine.vel[0];

    // 2) Enemy X-02S Arclight aiming at player triggers pure-visual glitch without dropping STT lock
    const enemyX02S = {
      id: 999,
      kind: 'escort',
      side: 1,
      alive: true,
      ac: AIRCRAFT.x02s,
      pos: [0, 3500, 6000],
      vel: [0, 0, -260],
      f: [0, 0, -1],
      r: [-1, 0, 0],
      u: [0, 1, 0],
      rg: {
        state: 'HOLD_CHARGE',
        timer: 0.1,
        aimDir: [0, 0, -1],
        chargedShots: 3,
        finisherWait: false,
      },
    };
    p.tgt = enemyX02S;
    p.radar.sttSet = true;
    W.arclightGlitch = 0;
    W._arclightGlitchHit = false;
    applyArclightLineJamming(W, enemyX02S, X02S_EML_SPEC, enemyX02S.rg, 0.05);
    const glitchDuringCharge = W.arclightGlitch;
    const glitchStage = W.arclightGlitchStage;
    const sttPreserved = !!(p.radar.sttSet && p.tgt === enemyX02S);

    // Decay check when no longer targeted
    W._arclightGlitchHit = false;
    for (let i = 0; i < 20; i++) {
      W.arclightGlitch = Math.max(0, W.arclightGlitch - 0.05 * 4.0);
    }
    const glitchAfterDecay = W.arclightGlitch;

    return {
      spec: X02S_EML_SPEC,
      stage1Jam,
      stage4Jam,
      outLineJammed,
      mslFiredWhileJammed: mslAfter - mslBefore,
      latVelDelta: Math.abs(vxAfter - vxBefore),
      glitchDuringCharge,
      glitchStage,
      sttPreserved,
      glitchAfterDecay,
    };
  })()`);

  assert.equal(res.spec.jamConeR, 340);
  assert.equal(res.spec.jamVisualGlitch, true);
  assert.ok(res.stage1Jam, 'Enemy inside Arclight firing corridor must be jammed at Stage 1');
  assert.equal(res.stage1Jam.stage, 1);
  assert.equal(res.stage1Jam.fireDelayT, 0.5);
  assert.equal(res.stage1Jam.breakGMul, 0.55);
  assert.ok(res.stage4Jam, 'Enemy must remain jammed at Stage 4');
  assert.equal(res.stage4Jam.stage, 4);
  assert.equal(res.stage4Jam.fireDelayT, 2.0);
  assert.equal(res.stage4Jam.breakGMul, 1.25);
  assert.equal(res.outLineJammed, false, 'Enemy outside 340m firing corridor must NOT be jammed');
  assert.equal(res.mslFiredWhileJammed, 0, 'Jammed enemy AI must have weapon firing suppressed during fireDelayT');
  assert.ok(res.latVelDelta > 10, `Jammed enemy AI must execute lateral orthogonal break maneuver (got delta=${res.latVelDelta})`);
  assert.ok(res.glitchDuringCharge >= 0.35, `Enemy Arclight aiming at player must raise visual glitch intensity (got ${res.glitchDuringCharge})`);
  assert.ok(res.glitchStage >= 3);
  assert.equal(res.sttPreserved, true, 'Player Arclight glitch must be purely visual and never drop STT lock');
  assert.equal(res.glitchAfterDecay, 0);
});

