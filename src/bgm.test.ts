import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

function createBgmSandbox() {
  const store = new Map<string, string>();
  const localStorageMock = {
    getItem: (k: string) => (store.has(k) ? store.get(k)! : null),
    setItem: (k: string, v: string) => { store.set(k, String(v)); },
    removeItem: (k: string) => { store.delete(k); },
    clear: () => { store.clear(); },
  };

  const audioInstances: any[] = [];
  class MockAudio {
    src = '';
    loop = false;
    preload = 'auto';
    volume = 1;
    currentTime = 0;
    duration = 240;
    readyState = 4;
    paused = true;
    private listeners: Record<string, Function[]> = {};
    constructor(src?: string) {
      if (src) this.src = src;
      audioInstances.push(this);
    }
    addEventListener(ev: string, fn: Function) {
      this.listeners[ev] = this.listeners[ev] || [];
      this.listeners[ev].push(fn);
    }
    removeEventListener(ev: string, fn: Function) {
      if (!this.listeners[ev]) return;
      this.listeners[ev] = this.listeners[ev].filter((f) => f !== fn);
    }
    removeAttribute(attr: string) {
      if (attr === 'src') this.src = '';
    }
    load() {}
    play() {
      this.paused = false;
      return Promise.resolve();
    }
    pause() {
      this.paused = true;
    }
  }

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
    Audio: MockAudio,
    SND: new Proxy({}, { get: () => () => {} }),
    USER_SETTINGS: { masterVolume: 0.85, bgmVolume: 0.8, muted: false, bgmMuted: false },
    addEventListener: () => {},
    removeEventListener: () => {},
    requestAnimationFrame: () => 0,
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;

  const ctx = vm.createContext(sandbox);
  for (const f of ['math.js', 'data.js', 'bgm.js', 'sim.js', 'ai.js']) {
    const full = path.resolve(process.cwd(), 'public/game', f);
    vm.runInContext(fs.readFileSync(full, 'utf8'), ctx, { filename: f });
  }
  return { ctx, sandbox, audioInstances };
}

function run(ctx: vm.Context, expr: string) {
  return vm.runInContext(expr, ctx);
}

test('All 11 tracks registered and filename auto-matcher maps realistic OST filenames', () => {
  const { ctx } = createBgmSandbox();
  assert.equal(run(ctx, `BGM.TRACKS.length`), 11);

  const samples: Array<[string, string]> = [
    ['01. Lux Lunae (Ace Combat 8).mp3', 'lux_lunae'],
    ['Ace Combat 7 - Werewolf.mp3', 'werewolf'],
    ['AC8_Everflow_OST.ogg', 'everflow'],
    ['Hortus Regis Alti.mp3', 'hortus_regis_alti'],
    ['19 - Daredevil.mp3', 'daredevil'],
    ['Hero of the Comberth Harbor (Alicorn).mp3', 'hero_of_comberth_harbor'],
    ['The 1st Land Battleship.mp3', 'first_land_battleship'],
    ['Ace Combat 6 - Chandelier.mp3', 'chandelier'],
    ['Stonehenge Defensive.mp3', 'stonehenge_defensive'],
    ['Song of Wings -Rise above-.mp3', 'song_of_wings_rise_above'],
    ['Ace Combat Zero - Zero.mp3', 'zero'],
  ];

  for (const [fname, expectedId] of samples) {
    assert.equal(run(ctx, `BGM.matchTrackByFilename(${JSON.stringify(fname)})`), expectedId, `Failed to match ${fname}`);
  }
});

test('Difficulty tiering: EASY~HARD -> Tier 1, ACE~OMEGA -> Tier 2, and configurable via BGM_DIFF_CONFIG', () => {
  const { ctx } = createBgmSandbox();
  const res = run(ctx, `(() => {
    const w65 = { mission: 6.5, phase: 'M55_BOSS', isTraining: false, over: null };
    const w65Approach = { mission: 6.5, phase: 'M55_APPROACH', isTraining: false, over: null };
    const w13 = { mission: 13, phase: 'COMBAT', isTraining: false, over: null };
    return {
      m65Approach: resolveMissionBgm(w65Approach, 'omega'),
      m65Easy: resolveMissionBgm(w65, 'easy'),
      m65Normal: resolveMissionBgm(w65, 'normal'),
      m65Hard: resolveMissionBgm(w65, 'hard'),
      m65Ace: resolveMissionBgm(w65, 'ace'),
      m65Apex: resolveMissionBgm(w65, 'apex'),
      m65Omega: resolveMissionBgm(w65, 'omega'),
      m13Hard: resolveMissionBgm(w13, 'hard'),
      m13Ace: resolveMissionBgm(w13, 'ace'),
      m13Omega: resolveMissionBgm(w13, 'omega'),
    };
  })()`);

  assert.equal(res.m65Approach, null);
  assert.equal(res.m65Easy, 'everflow');
  assert.equal(res.m65Normal, 'everflow');
  assert.equal(res.m65Hard, 'everflow');
  assert.equal(res.m65Ace, 'hortus_regis_alti');
  assert.equal(res.m65Apex, 'hortus_regis_alti');
  assert.equal(res.m65Omega, 'hortus_regis_alti');
  assert.equal(res.m13Hard, 'song_of_wings_rise_above');
  assert.equal(res.m13Ace, 'zero');
  assert.equal(res.m13Omega, 'zero');

  // Verify easy threshold reconfiguration in BGM_DIFF_CONFIG
  const reconf = run(ctx, `(() => {
    BGM_DIFF_CONFIG.tier1 = ['easy', 'normal', 'hard', 'ace'];
    BGM_DIFF_CONFIG.tier2 = ['apex', 'omega'];
    const w13 = { mission: 13, phase: 'COMBAT', isTraining: false, over: null };
    return { ace: resolveMissionBgm(w13, 'ace'), apex: resolveMissionBgm(w13, 'apex') };
  })()`);
  assert.equal(reconf.ace, 'song_of_wings_rise_above');
  assert.equal(reconf.apex, 'zero');
});

test('M4 Lux Lunae: starts after first radio block, stops on Khan kill or mission end', () => {
  const { ctx } = createBgmSandbox();
  const res = run(ctx, `(() => {
    const W = newWorld({ aircraft: 'f15', mission: 4, difficulty: 'NORMAL', loadout: 0, air: true });
    // Before start dialogue finishes -> silent
    const beforeTrack = resolveMissionBgm(W, 'normal');

    // Finish start dialogue -> stepRadio should trigger lux_lunae
    W.t = 5.0;
    W.radioDone.start = true;
    W.radioCur = null;
    W.radioQueue = [];
    stepRadio(W, 0.05);
    const afterStartId = BGM.getState().currentId;
    const resolvedActive = resolveMissionBgm(W, 'normal');

    // Kill Tengri 1 'Khan' -> should immediately begin stopping lux_lunae
    const khan = W.escorts.find(e => e.isKhan);
    killAc(W, khan, 'AIM-120');
    const afterKhanStopping = BGM.getState().stopping;
    const afterKhanResolved = resolveMissionBgm(W, 'normal');

    // Step fade-out to completion
    for (let i = 0; i < 80; i++) BGM.syncWorld(W, { dt: 0.02, diffKey: 'normal' });
    const afterFadeId = BGM.getState().currentId;

    // Also test mission end (over = 'FAIL') stops M4 BGM even if Khan alive
    const W2 = newWorld({ aircraft: 'f15', mission: 4, difficulty: 'NORMAL', loadout: 0, air: true });
    W2.tengriMusicStarted = true;
    for (let i = 0; i < 30; i++) BGM.syncWorld(W2, { dt: 0.02, diffKey: 'normal' });
    const activeW2 = BGM.getState().currentId;
    W2.over = 'FAIL';
    BGM.syncWorld(W2, { dt: 0.02, diffKey: 'normal' });
    const stoppingOnFail = BGM.getState().stopping;
    for (let i = 0; i < 60; i++) BGM.syncWorld(W2, { dt: 0.02, diffKey: 'normal' });
    const afterFailId = BGM.getState().currentId;

    return {
      beforeTrack,
      afterStartId,
      resolvedActive,
      afterKhanStopping,
      afterKhanResolved,
      afterFadeId,
      activeW2,
      stoppingOnFail,
      afterFailId,
    };
  })()`);

  assert.equal(res.beforeTrack, null);
  assert.equal(res.afterStartId, 'lux_lunae');
  assert.equal(res.resolvedActive, 'lux_lunae');
  assert.equal(res.afterKhanStopping, true);
  assert.equal(res.afterKhanResolved, null);
  assert.equal(res.afterFadeId, null);
  assert.equal(res.activeW2, 'lux_lunae');
  assert.equal(res.stoppingOnFail, true);
  assert.equal(res.afterFailId, null);
});

test('SP2 Alicorn: silent in Phase 1 & 2, starts 0:00 on railgun rise, jumps to chorusOffsetSec on translated lyrics line', () => {
  const { ctx, audioInstances } = createBgmSandbox();
  const res = run(ctx, `(() => {
    const W = newWorld({ aircraft: 'f18', mission: 8, difficulty: 'NORMAL', loadout: 0, air: true });
    const phase1Track = resolveMissionBgm(W, 'normal');

    triggerSubForcedSurface(W);
    const phase2Track = resolveMissionBgm(W, 'normal');

    // Set custom fine-tuned chorus offset
    BGM.setChorusOffset('hero_of_comberth_harbor', 74.5);

    // Start Phase 3 railgun rising cutscene -> should start at 0:00
    startSubCannonCutscene(W);
    const atCutsceneId = BGM.getState().currentId;
    const atCutsceneSynced = BGM.getState().alicornChorusSynced;

    // Simulate Tab-skipping dialogue until the translated lyrics line appears
    let foundLyrics = false;
    for (let i = 0; i < 60; i++) {
      W.radioCur = null;
      stepRadio(W, 0.05);
      if (W.radioCur && String(W.radioCur.text).includes('공포의 구원, 그것이 구제이고')) {
        foundLyrics = true;
        break;
      }
    }

    // Step gain during chorus lyrics -> gentle ducking (~0.75) rather than heavy 0.42
    for (let i = 0; i < 100; i++) BGM.syncWorld(W, { dt: 0.02, diffKey: 'normal' });
    const chorusDuck = BGM.getState().duckGain;
    const syncedFlag = BGM.getState().alicornChorusSynced;

    // Switch to normal non-chorus radio line -> heavier 0.42 ducking
    W._alicornChorusActive = false;
    W.radioCur = { text: '일반 전술 무전 테스트', dur: 5 };
    for (let i = 0; i < 100; i++) BGM.syncWorld(W, { dt: 0.02, diffKey: 'normal' });
    const normalDuck = BGM.getState().duckGain;

    return {
      phase1Track,
      phase2Track,
      atCutsceneId,
      atCutsceneSynced,
      foundLyrics,
      syncedFlag,
      chorusDuck,
      normalDuck,
    };
  })()`);

  assert.equal(res.phase1Track, null);
  assert.equal(res.phase2Track, null);
  assert.equal(res.atCutsceneId, 'hero_of_comberth_harbor');
  assert.equal(res.atCutsceneSynced, false);
  assert.equal(res.foundLyrics, true);
  assert.equal(res.syncedFlag, true);
  assert.ok(res.chorusDuck > 0.7 && res.chorusDuck < 0.8, `Expected gentle chorus duck ~0.75, got ${res.chorusDuck}`);
  assert.ok(res.normalDuck > 0.38 && res.normalDuck < 0.46, `Expected normal radio duck ~0.42, got ${res.normalDuck}`);

  const lastAudio = audioInstances[audioInstances.length - 1];
  assert.equal(lastAudio.currentTime, 74.5);
});

test('M6, SP1, SP3, SP4, SP5 resolve correct boss/mission tracks and pause/hangar stops cleanly', () => {
  const { ctx } = createBgmSandbox();
  const res = run(ctx, `(() => {
    const map = {};
    for (const m of [6, 7, 9, 10, 12]) {
      map[m] = resolveMissionBgm({ mission: m, phase: 'COMBAT', isTraining: false, over: null }, 'normal');
    }
    const trainingRes = resolveMissionBgm({ mission: 7, phase: 'COMBAT', isTraining: true, over: null }, 'normal');
    const arenaRes = resolveMissionBgm({ mission: 11, phase: 'COMBAT', isTraining: false, over: null }, 'normal');

    // Pause / Resume / Briefing stop check
    const W7 = newWorld({ aircraft: 'f22', mission: 7, difficulty: 'NORMAL', loadout: 0, air: true });
    BGM.syncWorld(W7, { dt: 0.02, paused: false, briefing: false, diffKey: 'normal' });
    const playingId = BGM.getState().currentId;
    BGM.syncWorld(W7, { dt: 0.02, paused: true, briefing: false, diffKey: 'normal' });
    const pausedFlag = BGM.getState().pausedByGame;
    BGM.syncWorld(W7, { dt: 0.02, paused: false, briefing: false, diffKey: 'normal' });
    const unpausedFlag = BGM.getState().pausedByGame;
    BGM.syncWorld(W7, { dt: 0.02, paused: false, briefing: true, diffKey: 'normal' });
    const stoppingInHangar = BGM.getState().stopping;

    return { map, trainingRes, arenaRes, playingId, pausedFlag, unpausedFlag, stoppingInHangar };
  })()`);

  assert.equal(res.map[6], 'werewolf');
  assert.equal(res.map[7], 'daredevil');
  assert.equal(res.map[9], 'first_land_battleship');
  assert.equal(res.map[10], 'chandelier');
  assert.equal(res.map[12], 'stonehenge_defensive');
  assert.equal(res.trainingRes, null);
  assert.equal(res.arenaRes, null);
  assert.equal(res.playingId, 'daredevil');
  assert.equal(res.pausedFlag, true);
  assert.equal(res.unpausedFlag, false);
  assert.equal(res.stoppingInHangar, true);
});
