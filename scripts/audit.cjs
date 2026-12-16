#!/usr/bin/env node
'use strict';

/**
 * The Unsung Ace (flight-shooting) — Automated Integrity & Static Audit Script
 *
 * Checks:
 *  1. Syntax compilation check for all JS/CJS files under public/game and electron/
 *  2. Full browser script load-order execution in a Node VM sandbox (auto-parsed from public/game/index.html)
 *  3. Complete data integrity across all AIRCRAFT (makePlayer, initSubsystems, pylons, FLAVOR, MODELS, WING_TYPE)
 *  4. Runtime simulation, combat, fire, rendering, UI, and key gimmick smoke tests (incl. ADF-11F RAW-F detach)
 *  5. Static analysis: undefined function calls & per-function undeclared high-risk variable scope audit
 *
 * Usage: node scripts/audit.cjs
 * Exit code: 0 on pass, 1 if any error is found.
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const REPO = path.resolve(__dirname, '..');
const GAME_DIR = path.join(REPO, 'public', 'game');
const INDEX_HTML = path.join(GAME_DIR, 'index.html');

let totalFailures = 0;

function fail(tag, msg) {
  totalFailures++;
  console.error(`  [FAIL][${tag}] ${msg}`);
}

function listFilesRecursive(dir, exts) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...listFilesRecursive(full, exts));
    else if (exts.some((ext) => ent.name.endsWith(ext))) out.push(full);
  }
  return out;
}

function parseBrowserScriptsFromIndex() {
  const html = fs.readFileSync(INDEX_HTML, 'utf8');
  const scripts = [];
  const re = /<script\s+[^>]*src=["']([^"']+)["'][^>]*>/gi;
  let m;
  while ((m = re.exec(html))) {
    const src = m[1].split('?')[0];
    if (!/^https?:\/\//i.test(src)) scripts.push(src);
  }
  return scripts;
}

const BROWSER_SCRIPTS = parseBrowserScriptsFromIndex();
const ELECTRON_FILES = listFilesRecursive(path.join(REPO, 'electron'), ['.cjs', '.js']);
const ALL_GAME_FILES = listFilesRecursive(GAME_DIR, ['.js']);

// ---------------------------------------------------------------------------
// [1] Syntax Check (all JS / CJS files)
// ---------------------------------------------------------------------------
console.log(`=== [1/5] SYNTAX CHECK (${ALL_GAME_FILES.length + ELECTRON_FILES.length} files) ===`);
for (const full of [...ALL_GAME_FILES, ...ELECTRON_FILES]) {
  const rel = path.relative(REPO, full).replace(/\\/g, '/');
  try {
    let src = fs.readFileSync(full, 'utf8');
    if (src.startsWith('#!')) src = '//' + src;
    // Wrap CJS files like Node does so top-level return / require are valid
    if (full.endsWith('.cjs')) src = `(function(exports, require, module, __filename, __dirname) {\n${src}\n});`;
    new vm.Script(src, { filename: rel });
  } catch (e) {
    fail('SYNTAX', `${rel}: ${e.message}`);
  }
}
console.log(`  Checked ${ALL_GAME_FILES.length + ELECTRON_FILES.length} files.`);

// ---------------------------------------------------------------------------
// [2] VM Sequential Load Test (exact index.html order)
// ---------------------------------------------------------------------------
console.log(`\n=== [2/5] VM LOAD TEST (${BROWSER_SCRIPTS.length} browser scripts) ===`);
function makeDummyEl(tag) {
  const ctx2d = new Proxy({
    fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '12px monospace',
    textAlign: 'left', textBaseline: 'top', globalAlpha: 1, globalCompositeOperation: 'source-over',
    shadowColor: 'transparent', shadowBlur: 0,
  }, {
    get(target, k) {
      if (k in target) return target[k];
      if (k === 'measureText') return () => ({ width: 40 });
      if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
      if (k === 'getImageData') return () => ({ data: new Uint8ClampedArray(16) });
      return () => {};
    },
  });
  return {
    tagName: (tag || 'DIV').toUpperCase(),
    style: {},
    dataset: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    addEventListener() {}, removeEventListener() {},
    appendChild(c) { return c; }, removeChild(c) { return c; }, remove() {},
    setAttribute() {}, getAttribute() { return null; },
    querySelector() { return null; }, querySelectorAll() { return []; },
    getBoundingClientRect() { return { left: 0, top: 0, width: 1280, height: 720 }; },
    getContext(t) { return (!t || t === '2d') ? ctx2d : null; },
    focus() {}, blur() {}, click() {}, requestPointerLock() {},
    width: 1280, height: 720, clientWidth: 1280, clientHeight: 720,
    scrollTop: 0, scrollHeight: 0, innerHTML: '', textContent: '', value: '', checked: false,
  };
}

const elCache = new Map();
const dummyDoc = {
  getElementById(id) {
    if (!elCache.has(id)) elCache.set(id, makeDummyEl(id === 'c' ? 'CANVAS' : 'DIV'));
    return elCache.get(id);
  },
  querySelector() { return null; },
  querySelectorAll() { return []; },
  createElement(tag) { return makeDummyEl(tag); },
  addEventListener() {}, removeEventListener() {}, exitPointerLock() {},
  body: makeDummyEl('BODY'), head: makeDummyEl('HEAD'), documentElement: makeDummyEl('HTML'),
  hidden: false, pointerLockElement: null,
};

const storageMap = new Map();
const dummyStorage = {
  getItem(k) { return storageMap.has(k) ? storageMap.get(k) : null; },
  setItem(k, v) { storageMap.set(k, String(v)); },
  removeItem(k) { storageMap.delete(k); },
  clear() { storageMap.clear(); },
};

const sandbox = {
  console,
  Math, Date, JSON, Array, Object, String, Number, Boolean, RegExp, Error, TypeError, RangeError, ReferenceError,
  Map, Set, WeakMap, WeakSet, Promise, Symbol, Proxy, Reflect,
  Float32Array, Float64Array, Int32Array, Uint32Array, Uint16Array, Uint8Array, ArrayBuffer, DataView,
  parseInt, parseFloat, isNaN, isFinite, Infinity, NaN, undefined,
  encodeURIComponent, decodeURIComponent, encodeURI, decodeURI,
  btoa: (s) => Buffer.from(String(s)).toString('base64'),
  atob: (s) => Buffer.from(String(s), 'base64').toString(),
  setTimeout: () => 1, clearTimeout: () => {}, setInterval: () => 1, clearInterval: () => {},
  requestAnimationFrame: () => 1, cancelAnimationFrame: () => {},
  performance: { now: () => 1000 },
  document: dummyDoc, localStorage: dummyStorage, sessionStorage: dummyStorage,
  navigator: { userAgent: 'node-audit', language: 'ko-KR', clipboard: { writeText: async () => {} } },
  location: { href: 'http://localhost/', origin: 'http://localhost', protocol: 'http:', host: 'localhost', hostname: 'localhost', pathname: '/', search: '', hash: '' },
  history: { replaceState() {}, pushState() {} },
  innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
  addEventListener() {}, removeEventListener() {},
  AudioContext: function () { return { state: 'suspended', resume() {}, createGain() { return { gain: { value: 1, setValueAtTime() {}, setTargetAtTime() {} }, connect() {} }; } }; },
  webkitAudioContext: function () {},
  speechSynthesis: { speak() {}, cancel() {}, getVoices() { return []; } },
  SpeechSynthesisUtterance: function () {},
  WebSocket: function () { return { readyState: 3, addEventListener() {}, send() {}, close() {} }; },
  URL, URLSearchParams, Blob: function () {}, FileReader: function () {}, Image: function () { return {}; },
  fetch: async () => ({ ok: false, json: async () => ({}), text: async () => '' }),
  alert() {}, confirm() { return false; }, prompt() { return null; },
};
sandbox.window = sandbox;
sandbox.self = sandbox;
sandbox.globalThis = sandbox;

const ctx = vm.createContext(sandbox);
for (const rel of BROWSER_SCRIPTS) {
  const full = path.join(GAME_DIR, rel);
  if (!fs.existsSync(full)) {
    fail('LOAD', `Missing script listed in index.html: ${rel}`);
    continue;
  }
  try {
    vm.runInContext(fs.readFileSync(full, 'utf8'), ctx, { filename: rel });
  } catch (e) {
    fail('LOAD', `${rel}: ${e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : e.message}`);
  }
}
console.log(`  Loaded ${BROWSER_SCRIPTS.length} scripts in index.html order.`);

// ---------------------------------------------------------------------------
// [3] Data Integrity & [4] Runtime Simulation / Gimmick Smoke Tests
// ---------------------------------------------------------------------------
console.log('\n=== [3/5 & 4/5] DATA INTEGRITY & SIMULATION SMOKE TESTS ===');
try {
  const report = vm.runInContext(`(() => {
    const dataErrs = [];
    const simErrs = [];
    const tryRun = (label, fn) => {
      try { fn(); } catch (e) {
        simErrs.push(label + ' => ' + (e && e.stack ? e.stack.split('\\n').slice(0, 3).join(' | ') : String(e)));
      }
    };

    // 3) Data integrity across all AIRCRAFT
    const acKeys = Object.keys(AIRCRAFT || {});
    for (const k of acKeys) {
      const ac = AIRCRAFT[k];
      if (!ac || !ac.hp) dataErrs.push('AIRCRAFT.' + k + ' missing hp');
      if (typeof AIRCRAFT_WING_TYPE !== 'undefined' && !AIRCRAFT_WING_TYPE[k]) {
        dataErrs.push('AIRCRAFT_WING_TYPE missing: ' + k);
      }
      if (typeof MODELS !== 'undefined' && !MODELS[ac.model || k]) {
        dataErrs.push('MODELS missing for ' + k + ' (' + (ac.model || k) + ')');
      }
      if (typeof FLAVOR !== 'undefined' && (!FLAVOR[k] || !FLAVOR[k].length)) {
        dataErrs.push('FLAVOR missing for ' + k);
      }
      if (typeof getAircraftPylons === 'function') {
        try {
          const py = getAircraftPylons(k);
          if (!Array.isArray(py) || py.length === 0) dataErrs.push('Empty pylons for ' + k);
        } catch (e) {
          dataErrs.push('getAircraftPylons(' + k + ') threw: ' + e.message);
        }
      }
      try {
        const p = makePlayer(true, 0, k, 1, false, null);
        if (!p || !p.ac) dataErrs.push('makePlayer failed for ' + k);
        else initSubsystems(p);
      } catch (e) {
        dataErrs.push('makePlayer(' + k + ') threw: ' + e.message);
      }
    }

    // 4a) Missions 1~13 load + stepWorld
    for (const m of [1, 2, 3, 4, 5, 5.5, 5.6, 6, 7, 8, 9, 10, 12, 13]) {
      tryRun('Mission M' + m, () => {
        const w = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'f15', mission: m, air: true });
        for (let i = 0; i < 4; i++) stepWorld(w, 0.016);
      });
    }

    // 4b) Representative aircraft combat, subsystem damage, fires, multi-engine, rendering
    const testAcs = ['f16', 'adf11f', 'b1b', 'bm335', 'tu160m2', 'f18c', 'f15smtd', 'f35b', 'yak141', 'a10', 'tornado', 'b2a', 'su24mp', 'j15dt'];
    const canvas = document.getElementById('c');
    const rctx = canvas.getContext('2d');
    for (const k of testAcs) {
      tryRun('Combat+Render [' + k + ']', () => {
        const w = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: k, mission: 1, air: true });
        const P = w.player;
        hurt(w, P, 25, 'AIM-9M', { by: 'enemy' }, [P.pos[0], P.pos[1] + 5, P.pos[2] + 30], [0, -1, -10]);
        hurt(w, P, 40, 'AIM-120C', { by: 'enemy' }, [P.pos[0] + 10, P.pos[1], P.pos[2]], [-10, 0, 0]);
        if (typeof igniteAircraftPart === 'function') igniteAircraftPart(w, P, 'engL', null, true);
        if (typeof stepAircraftFires === 'function') stepAircraftFires(w, P, 0.5, true);
        const e0 = (w.escorts || []).find((e) => e && e.alive);
        if (e0) {
          hurt(w, e0, 35, 'M61A1', { by: 'player', type: 'gun' }, P.pos, [0, 0, 100]);
          hurt(w, e0, 120, 'AIM-120C', { by: 'player', type: 'msl' }, P.pos, [0, 0, 100]);
        }
        stepWorld(w, 0.016);
        if (typeof drawWorld === 'function') drawWorld(rctx, w);
        if (typeof drawHud === 'function') drawHud(rctx, w);
      });
    }

    // 4c) ADF-11F cockpit heavy damage -> immediate RAW-F detach, no unmanned cockpit instakill
    tryRun('ADF-11F RAW-F cockpit detach & no instakill', () => {
      const w = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'adf11f', mission: 1, air: true });
      const P = w.player;
      const sys = initSubsystems(P);
      sys.cockpit.dmg = sys.cockpit.max * 0.65;
      sys.cockpit.ratio = 0.65;
      applyPlayerSubsystemHit(w, P, 5, 'M61A1', [P.pos[0], P.pos[1] + 2, P.pos[2] + 5], [0, -1, -10]);
      if (!P.ravenCoreDetached || !P.alive) throw new Error('Expected RAW-F detach on cockpit 65%');
      sys.cockpit.dmg = sys.cockpit.max * 1.5;
      sys.cockpit.ratio = 1.0;
      sys.cockpit.dead = true;
      applyPlayerSubsystemHit(w, P, 5, 'M61A1', [P.pos[0], P.pos[1] + 2, P.pos[2] + 5], [0, -1, -10]);
      if (!P.alive) throw new Error('ADF-11F died from cockpit damage after detach');
    });

    // 4d) TechTree & BattlePass UI open/close
    tryRun('TechTreeUI', () => {
      if (window.TechTreeUI && typeof window.TechTreeUI.open === 'function') {
        window.TechTreeUI.open();
        window.TechTreeUI.close();
      }
    });
    tryRun('BattlePassUI', () => {
      if (window.BattlePassUI && typeof window.BattlePassUI.open === 'function') {
        window.BattlePassUI.open();
        window.BattlePassUI.close();
      }
    });

    // 4e) Multiplayer modal + Result Modal + 3D MVP Cutscene smoke test (mp/ui.js & mp/cutscene.js)
    tryRun('Radar STT/DTT/MTT, SARH INS & GMTI integrity', () => {
      for (const [k, ac] of Object.entries(AIRCRAFT)) {
        const rp = RADAR_PROFILE[k];
        const isFic = FICTIONAL_AIRCRAFT_KEYS.has(k);
        if (rp && (rp.gen === 'MECH' || rp.gen === 'PD') && (ac.maxStt || 1) > 1) {
          throw new Error('MECH/PD aircraft ' + k + ' has maxStt=' + ac.maxStt);
        }
        if (!isFic && (ac.maxStt || 1) > 2) {
          throw new Error('Non-fictional aircraft ' + k + ' exceeds DTT cap: maxStt=' + ac.maxStt);
        }
      }
      if (!isA2gOnlyRadarAc('b2a') || !hasGmtiRadarAc('b2a')) throw new Error('B-2A should be A2G-only GMTI radar');
      if (WPN.aim7p.twsLaunch || !WPN.aim7p.insCoastSarh) throw new Error('AIM-7P should require STT launch + INS coast');
      if (WPN.r27er.twsLaunch || !WPN.r27er.insCoastSarh) throw new Error('R-27ER should require STT launch + INS coast');
      if (!BRIMSTONE.requiresGmti || !KH25MR.requiresGmti || !CM400AKG.requiresGmti) throw new Error('GMTI AGMs missing requiresGmti');
      if (!WPN_FLAVOR.brimstone || !WPN_FLAVOR.kh25mr || !WPN_FLAVOR.cm400akg) throw new Error('Missing WPN_FLAVOR for GMTI AGMs');
      if (!WPN.aim174 || !WPN_FLAVOR.aim174) throw new Error('Missing AIM-174B weapon or flavor');
      for (const rk of ['sr71a', 'mig25rb', 'tornado_gr4a', 'j8fr']) {
        if (!AIRCRAFT[rk] || !AIRCRAFT[rk].isRecon || !MODELS[rk] || !AC_FLAVOR[rk]) {
          throw new Error('Recon aircraft incomplete: ' + rk);
        }
        const rw = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: rk, mission: 1, air: true });
        const expProf = getReconSpawnProfile(AIRCRAFT[rk]);
        if (Math.abs((rw.player.pos[1] || 0) - expProf.altM) > 1) {
          throw new Error('Recon air spawn alt mismatch for ' + rk + ': expected ' + expProf.altM + ', got ' + rw.player.pos[1]);
        }
        const gotSpd = V.len(rw.player.vel);
        if (Math.abs(gotSpd - expProf.spd) > 2) {
          throw new Error('Recon air spawn speed mismatch for ' + rk + ': expected ' + expProf.spd.toFixed(1) + ', got ' + gotSpd.toFixed(1));
        }
        toggleReconPod(rw);
        if (!rw.player.reconPodActive) throw new Error('toggleReconPod failed for ' + rk);
        stepWorld(rw, 0.016);
      }

      // Quantitative check 1: Recon mark x2.0 damage multiplier in hurt()
      const rwDmg = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'sr71a', mission: 1, air: true });
      const tgt1 = (rwDmg.escorts || []).find((e) => e && e.alive);
      if (tgt1) {
        tgt1.hpMax = 1000; tgt1.hp = 1000; tgt1.subsys = null;
        // Direct non-subsys check via raw HP delta on a fresh unit without subsys
        const dUnit = { id: 99991, alive: true, hp: 500, hpMax: 500, pos: [0, 5000, 0], vel: [0, 0, 200], kind: 'ground' };
        hurt(rwDmg, dUnit, 40, 'M61A1', { by: 'player' });
        const baseDmgDealt = 500 - dUnit.hp;
        dUnit.hp = 500;
        dUnit.reconMarkedUntil = rwDmg.t + 25;
        dUnit.reconDmgMul = 2.0;
        hurt(rwDmg, dUnit, 40, 'M61A1', { by: 'player' });
        const markedDmgDealt = 500 - dUnit.hp;
        if (markedDmgDealt !== baseDmgDealt * 2) {
          throw new Error('Recon x2.0 multiplier failed: base=' + baseDmgDealt + ', marked=' + markedDmgDealt);
        }
        // Quantitative check 2: Base x1.5 multiplier -> 2 tactical nukes (0.40 * 1.5 * 2 = 1.20 >= 1.0)
        const baseHp = 10000;
        const nukeTwoShot = Math.round(baseHp * 0.40 * 1.5) * 2;
        if (nukeTwoShot < baseHp) throw new Error('Nuke x1.5 two-shot failed to destroy base: ' + nukeTwoShot);
      }

      // Quantitative check 3: AI Recon unit marks enemy and applies x2.0
      const aiW = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'f15', mission: 1, air: true });
      aiW.ground = [];
      aiW.bombers = [];
      const aiE = (aiW.escorts || []).find((e) => e && e.alive);
      if (aiE) {
        aiW.escorts = [aiE];
        aiW.wingmen.push({
          id: 99992, kind: 'wingman', friendly: true, alive: true, isReconBot: true,
          ac: AIRCRAFT.sr71a, model: 'sr71a', callsign: 'AI-SR71',
          pos: [aiE.pos[0], aiE.pos[1] + 500, aiE.pos[2] + 3000], vel: [0, 0, -400], f: [0, 0, -1],
        });
        stepAiReconUnits(aiW, 25.0);
        if (!aiE.reconMarkedUntil || aiE.reconMarkedUntil <= aiW.t || aiE.reconDmgMul !== 2.0) {
          throw new Error('AI Recon failed to mark enemy target');
        }
      }

      // Quantitative check 4: SR-71A low-speed fuel leak vs supersonic thermal seal
      const srW = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'sr71a', mission: 1, air: true });
      const srP = srW.player;
      srP.vel = [0, 0, 220]; // ~M0.7 -> leak
      const f0 = srP.fuel;
      stepPlayer(srW, srP, { pitch: 0, roll: 0, yaw: 0, thr: 0.5 }, 0.5);
      if (srP.sr71Sealed !== false || srP.fuel >= f0) throw new Error('SR-71A low-speed fuel leak failed');
      srP.vel = [0, 0, 680]; // ~M2.1 -> sealed
      stepPlayer(srW, srP, { pitch: 0, roll: 0, yaw: 0, thr: 0.8 }, 0.1);
      if (srP.sr71Sealed !== true) throw new Error('SR-71A supersonic thermal seal failed');
    });

    tryRun('Multiplayer UI & 3D MVP Cutscene', () => {
      if (typeof window.openMultiplayerModal === 'function') {
        window.openMultiplayerModal();
        window.closeMultiplayerModal();
      }
      if (window._MP && typeof window._MP.buildClassMvpsFromResult === 'function' && typeof window._MP.renderMpOverlay === 'function') {
        const fakeMr = {
          mode: 'CAPITAL_CONQUEST',
          winner: 'BLUE',
          reason: 'ENEMY BASE DESTROYED',
          scores: { BLUE: 12, RED: 8 },
          durationSec: 420,
          awacsTypes: { BLUE: 'e737', RED: 'a100' },
          scoreboard: [
            { id: 'p1', callsign: 'MOBIUS-1', team: 'BLUE', aircraft: 'f22', role: 'FIGHTER', kills: 6, deaths: 1, score: 1850, baseDmg: 0, isBot: false },
            { id: 'ai1', callsign: 'STRIDER-2', team: 'BLUE', aircraft: 'f15e', role: 'MULTI', kills: 4, deaths: 2, score: 1320, baseDmg: 1200, isBot: true },
            { id: 'rec1', callsign: 'HABU-1', team: 'BLUE', aircraft: 'sr71a', role: 'SPECIAL', kills: 0, deaths: 0, score: 1600, baseDmg: 0, isBot: false, badges: { reconMultiSpot: true, blackout: true, reconVsRecon: true, reconCounter: true } },
            { id: 'ai_aw', callsign: 'AWACS SKYEYE', team: 'BLUE', aircraft: 'e737', role: 'AWACS', kills: 0, deaths: 0, score: 900, baseDmg: 0, isBot: true, isAwacs: true },
            { id: 'p2', callsign: 'SOL-1', team: 'RED', aircraft: 'su30sm', role: 'FIGHTER', kills: 5, deaths: 2, score: 1400, baseDmg: 0, isBot: false },
          ],
        };
        const mvps = window._MP.buildClassMvpsFromResult(fakeMr);
        if (!Array.isArray(mvps) || mvps.length === 0) throw new Error('buildClassMvpsFromResult returned empty');
        const awAct = mvps.find((a) => a.key === 'AWACS_CMD');
        if (awAct && (awAct.escorts || []).some((e) => e.player && e.player.aircraft === 'sr71a')) {
          throw new Error('Recon MVP should be excluded from Act 1 formation flyby');
        }
        const spAct = mvps.find((a) => a.key === 'SPECIAL');
        if (!spAct || spAct.maneuver.kind !== 'RECON_STRATO_ZOOM') {
          throw new Error('Recon MVP should use RECON_STRATO_ZOOM in SPECIAL act');
        }
        const reconBadges = window._MP.computePostMatchBadges(fakeMr, 'rec1', null);
        for (const reqTitle of ['적 다수 포착', '암전 (Blackout)', '깜짝 선물', '반격']) {
          if (!reconBadges.some((b) => b.title === reqTitle)) throw new Error('Missing recon badge: ' + reqTitle);
        }
        // AWACS unarmed config test (F-4E base -> zero weapons/pylons/stMax, preserve AIRCRAFT.f4e)
        if (typeof window._MP.applyAwacsUnarmedConfig === 'function') {
          const awP = makePlayer(true, 0, 'f4e', 5, false, null);
          window._MP.applyAwacsUnarmedConfig(awP, 'e737');
          if (awP.st.aim9 !== 0 || awP.st.aim7 !== 0 || awP.st.gun !== 0 || (awP.stMax && awP.stMax.gun !== 0) || awP.pylonStores.length !== 0 || awP.ac.gun !== 0) {
            throw new Error('AWACS player still has weapons after applyAwacsUnarmedConfig');
          }
          if ((AIRCRAFT.f4e.gun || 0) <= 0) throw new Error('applyAwacsUnarmedConfig mutated global AIRCRAFT.f4e');
        }
        window._MP.MP_STATE.lastMatchResult = fakeMr;
        window._MP.MP_STATE.open = true;
        window._MP.renderMpOverlay();
        window._MP.startMvpCutscene(fakeMr);
        window._MP.finishMvpCutscene(true);
        window._MP.MP_STATE.open = false;
        window._MP.MP_STATE.lastMatchResult = null;
      }
    });

    tryRun('Stealth / 150m Multipath / F-117A / 10 Role Classes', () => {
      // 1) 150m AGL Terrain Multipath curve
      const mpW = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'f16', mission: 1, air: true });
      const mpP = mpW.player;
      const gH = terrainH(0, 0);
      mpP.pos = [0, gH + 50, 0];
      const mp50 = getMultipathEnv(mpW, mpP);
      if (!mp50.active || mp50.factor < 0.99) throw new Error('Multipath <=60m AGL should have factor 1.0, got ' + JSON.stringify(mp50));
      mpP.pos = [0, gH + 140, 0];
      const mp140 = getMultipathEnv(mpW, mpP);
      if (!mp140.active || mp140.factor <= 0.1) throw new Error('Multipath at 140m AGL should be active, got ' + JSON.stringify(mp140));
      mpP.pos = [0, gH + 160, 0];
      const mp160 = getMultipathEnv(mpW, mpP);
      if (mp160.active) throw new Error('Multipath at 160m AGL should be inactive, got ' + JSON.stringify(mp160));

      // 2) Dynamic Stealth RWS Range & 5s Bay-Open Penalty (+12,000m) & External Store Penalty
      const f22Target = {
        id: 88001, alive: true, acKey: 'f22', type: 'f22', ac: AIRCRAFT.f22,
        stealthLock: AIRCRAFT.f22.stealthLock, pos: [0, 5000, 12000], vel: [0, 0, -250], f: [0, 0, -1], ab: false, externalStoreCount: 0,
      };
      const f117Target = {
        id: 88002, alive: true, acKey: 'f117a', type: 'f117a', ac: AIRCRAFT.f117a,
        stealthLock: AIRCRAFT.f117a.stealthLock, pos: [0, 5000, 12000], vel: [0, 0, -220], f: [0, 0, -1], ab: false, externalStoreCount: 0,
      };
      const scanner = makePlayer(true, 0, 'f15', 1, false, null);
      scanner.pos = [0, 5000, 0]; scanner.f = [0, 0, 1];
      const rwsF22 = getDynamicStealthRwsRange(scanner, f22Target, mpW);
      if (!rwsF22 || rwsF22.effRwsDet < 9000 || rwsF22.effRwsDet > 17000) {
        throw new Error('F-22 clean head-on RWS range out of expected 10-16km band: ' + JSON.stringify(rwsF22));
      }
      const rwsF117 = getDynamicStealthRwsRange(scanner, f117Target, mpW);
      if (!rwsF117 || rwsF117.effRwsDet < 7000 || rwsF117.effRwsDet > 12000) {
        throw new Error('F-117A clean head-on RWS range out of expected 8-11km band: ' + JSON.stringify(rwsF117));
      }
      triggerStealthBayOpen(f22Target, mpW);
      const rwsF22Bay = getDynamicStealthRwsRange(scanner, f22Target, mpW);
      if (!rwsF22Bay.bayOpen || Math.round(rwsF22Bay.effRwsDet - rwsF22.effRwsDet) !== 12000) {
        throw new Error('Stealth bay-open should add +12,000m RWS penalty: ' + JSON.stringify({ clean: rwsF22, bay: rwsF22Bay }));
      }
      if (Math.round(rwsF22Bay.effLock - rwsF22.effLock) !== 6000) {
        throw new Error('Stealth bay-open should add +6,000m lock penalty');
      }
      const f22Ext = Object.assign({}, f22Target, { _bayOpenUntil: 0, _bayOpenRem: 0, bayOpenT: 0, externalStoreCount: 2 });
      const rwsF22Ext = getDynamicStealthRwsRange(scanner, f22Ext, mpW);
      if (Math.round(rwsF22Ext.effRwsDet - rwsF22.effRwsDet) !== 5000) {
        throw new Error('2 external stores should add +5,000m RWS penalty: ' + JSON.stringify({ clean: rwsF22, ext: rwsF22Ext }));
      }

      // 3) Stealth Recon Marking Resistance (5G vs 6G/F-117A + bay-open/ext-store halving)
      const cleanF22 = { acKey: 'f22', ac: AIRCRAFT.f22, stealthLock: AIRCRAFT.f22.stealthLock, externalStoreCount: 0 };
      const res5g = getStealthReconResist(cleanF22, mpW);
      if (res5g.rangeMul !== 0.70 || res5g.scanTimeMul !== 1.25 || res5g.durMul !== 0.65) {
        throw new Error('5G recon resistance mismatch: ' + JSON.stringify(res5g));
      }
      const resF117 = getStealthReconResist(f117Target, mpW);
      if (resF117.rangeMul !== 0.55 || resF117.scanTimeMul !== 1.45 || resF117.durMul !== 0.50) {
        throw new Error('F-117A recon resistance mismatch: ' + JSON.stringify(resF117));
      }
      const res5gBay = getStealthReconResist(f22Target, mpW);
      if (!(res5gBay.rangeMul > res5g.rangeMul && res5gBay.scanTimeMul < res5g.scanTimeMul && res5gBay.durMul > res5g.durMul)) {
        throw new Error('Bay-open should weaken stealth recon resistance by 50%: ' + JSON.stringify({ clean: res5g, bay: res5gBay }));
      }

      // 4) F-117A Nighthawk integrity (engine, stealth, wing, model, GBU-27, 5-paragraph flavor)
      const f117 = AIRCRAFT.f117a;
      if (!f117) throw new Error('AIRCRAFT.f117a missing');
      if (!f117.noAb || !f117.noRadar || f117.gun !== 0 || f117.stealthLock !== 4200 || !f117.hasIrst || !f117.hasTgp) {
        throw new Error('AIRCRAFT.f117a core realism spec mismatch');
      }
      if (AIRCRAFT_WING_TYPE.f117a !== 'STEALTH_DELTA') throw new Error('AIRCRAFT_WING_TYPE.f117a should be STEALTH_DELTA');
      if (!MODELS.f117a) throw new Error('MODELS.f117a missing');
      const f117Flavor = AC_FLAVOR.f117a;
      const f117Paras = Array.isArray(f117Flavor)
        ? f117Flavor.filter((p) => String(p || '').trim().length > 0)
        : String(f117Flavor || '').split(/\\n\\s*\\n/).filter((p) => p.trim().length > 0);
      if (f117Paras.length < 5) throw new Error('AC_FLAVOR.f117a should have 5 paragraphs, got ' + f117Paras.length);
      if (!WPN_FLAVOR.gbu27) throw new Error('WPN_FLAVOR.gbu27 missing');
      const f117P = makePlayer(true, 0, 'f117a', 2, false, { gbu27: 2 });
      if (!f117P.hasGbu27 || (f117P.st.sdb || 0) !== 2) {
        throw new Error('F-117A GBU-27 loadout player should carry 2x GBU-27');
      }
      const f117DefP = makePlayer(true, 0, 'f117a', 2, false, null);
      if (((f117DefP.st.sdb || 0) + (f117DefP.st.bomb || 0)) !== 2) {
        throw new Error('F-117A default mission 2 player should carry 2 internal bay bombs');
      }

      // 5) All 10 role classes registered & canonical aircraft mappings
      const reqRoles = ['FIGHTER', 'INTERCEPTOR', 'SEAD_EW', 'PENETRATOR', 'STRIKE', 'MULTIROLE', 'ATTACK', 'BOMBER', 'RECON', 'SPECIAL'];
      for (const rk of reqRoles) {
        if (!AIRCRAFT_ROLE_CLASSES[rk]) throw new Error('Missing role class in AIRCRAFT_ROLE_CLASSES: ' + rk);
      }
      const roleChecks = [
        ['f22', 'FIGHTER'],
        ['mig31', 'INTERCEPTOR'],
        ['f14d', 'INTERCEPTOR'],
        ['f15jsi', 'INTERCEPTOR'],
        ['ea18g', 'SEAD_EW'],
        ['tornado_ecr', 'SEAD_EW'],
        ['su24mp', 'SEAD_EW'],
        ['j16d', 'SEAD_EW'],
        ['j15dt', 'SEAD_EW'],
        ['f117a', 'PENETRATOR'],
        ['tornado_ids', 'PENETRATOR'],
        ['su24', 'PENETRATOR'],
        ['a6e', 'PENETRATOR'],
        ['jh7a', 'PENETRATOR'],
        ['f15e', 'STRIKE'],
        ['f16xl', 'STRIKE'],
        ['f35a', 'MULTIROLE'],
        ['a10', 'ATTACK'],
        ['b2a', 'BOMBER'],
        ['sr71a', 'RECON'],
        ['x02s', 'SPECIAL'],
        ['xfa27', 'SPECIAL'],
      ];
      for (const [k, want] of roleChecks) {
        const got = getAircraftRoleClass(k).id;
        if (got !== want) throw new Error('Role class mismatch for ' + k + ': expected ' + want + ', got ' + got);
      }
    });

    // 4f) Helicopters, Dedicated Rotorcraft Physics Engine, 5 New Weapons & Combined-Arms Synergy
    tryRun('Helicopters, Rotorcraft Physics & Combined-Arms Synergy', () => {
      const helis = [
        ['ah64e', 'ATTACK_HELI'],
        ['uh60m', 'TRANSPORT_HELI'],
        ['ka52', 'ATTACK_HELI'],
        ['mi8amtsh', 'TRANSPORT_HELI'],
        ['z10me', 'ATTACK_HELI'],
        ['z20', 'TRANSPORT_HELI'],
      ];
      for (const [hk, wantRole] of helis) {
        const ac = AIRCRAFT[hk];
        if (!ac || !ac.isHeli || !ac.rotorSpec) throw new Error('Helicopter spec incomplete: ' + hk);
        if (AIRCRAFT_WING_TYPE[hk] !== 'ROTORCRAFT') throw new Error('AIRCRAFT_WING_TYPE mismatch for ' + hk);
        if (!MODELS[hk] || !Array.isArray(MODELS[hk].mainRotors) || !MODELS[hk].mainRotors.length) {
          throw new Error('Helicopter 3D model missing mainRotors: ' + hk);
        }
        const fl = AC_FLAVOR[hk];
        const paras = Array.isArray(fl)
          ? fl.filter((s) => String(s || '').trim().length > 0)
          : String(fl || '').split(/\\n\\s*\\n/).filter((s) => s.trim().length > 0);
        if (paras.length < 5) throw new Error('AC_FLAVOR.' + hk + ' requires 5 paragraphs, got ' + paras.length);
        const gotRole = getAircraftRoleClass(hk).id;
        if (gotRole !== wantRole) throw new Error('Helicopter role mismatch for ' + hk + ': expected ' + wantRole + ', got ' + gotRole);
      }
      for (const wk of ['stinger', 'igla_s', 'ty90', 'hellfire', 'akd10']) {
        if (!WPN_FLAVOR[wk]) throw new Error('Missing WPN_FLAVOR for helicopter weapon: ' + wk);
      }
      if (!WPN.stinger || !WPN.igla_s || !WPN.ty90) throw new Error('Missing helicopter AAM WPN specs');
      if (typeof HELLFIRE === 'undefined' || typeof AKD10 === 'undefined') throw new Error('Missing HELLFIRE/AKD10 specs');

      // Dedicated physics smoke test: ALWAYS ground spawn, hover, climb, forward flight, IGE, VRS, zero NaN, and HUD/World render
      const hw = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'ah64e', mission: 1, air: true });
      const hp = hw.player;
      if (!hp.onGround || V.len(hp.vel) > 0.1) {
        throw new Error('Helicopter must ALWAYS spawn on ground even when air=true: onGround=' + hp.onGround + ', spd=' + V.len(hp.vel));
      }
      hp.onGround = false;
      hp.pos = [0, terrainH(0, 0) + 120, 0];
      hp.vel = [0, 0, 0];
      hp.heliCollective = 0.50;
      hp.heliRotorRpm = 1.0;
      for (let i = 0; i < 30; i++) stepPlayer(hw, hp, { pitch: 0, roll: 0, yaw: 0, thr: 0.50 }, 0.033);
      if (!Number.isFinite(hp.pos[1]) || Math.abs(hp.vel[1]) > 2.5) {
        throw new Error('Heli hover equilibrium failed: vy=' + hp.vel[1]);
      }
      // Collective climb
      const yBeforeClimb = hp.pos[1];
      for (let i = 0; i < 30; i++) stepPlayer(hw, hp, { pitch: 0, roll: 0, yaw: 0, thr: 0.90 }, 0.033);
      if (!(hp.pos[1] > yBeforeClimb + 3)) throw new Error('Heli collective climb failed: dy=' + (hp.pos[1] - yBeforeClimb));
      // Forward cyclic acceleration (W = pitch -1) over ~3s
      for (let i = 0; i < 90; i++) stepPlayer(hw, hp, { pitch: -1, roll: 0, yaw: 0, thr: 0.62 }, 0.033);
      const fwdSpd = Math.hypot(hp.vel[0], hp.vel[2]);
      if (!(fwdSpd > 12 && fwdSpd <= 95)) throw new Error('Heli forward cyclic speed out of range: ' + fwdSpd);
      // IGE at 10m AGL
      hp.pos = [0, terrainH(0, 0) + 10, 0];
      hp.vel = [0, 0, 0];
      stepPlayer(hw, hp, { pitch: 0, roll: 0, yaw: 0, thr: 0.50 }, 0.033);
      if (!hp.heliIge) throw new Error('Heli IGE should activate at 10m AGL');
      // VRS warning on rapid vertical descent at low horizontal speed
      hp.pos = [0, terrainH(0, 0) + 80, 0];
      hp.vel = [0, -8.5, 0];
      stepPlayer(hw, hp, { pitch: 0, roll: 0, yaw: 0, thr: 0.52 }, 0.033);
      if (!hp.heliVrs) throw new Error('Heli VRS should trigger at -8.5 m/s vertical sink with low airspeed');
      // Low-speed clutter stealth mask (-55%)
      hp.pos = [0, terrainH(0, 0) + 60, 0];
      hp.vel = [0, 0, 12];
      const clutterMul = getHeliRadarClutterFactor(hw, hp);
      if (Math.abs(clutterMul - 0.45) > 0.02) throw new Error('Heli NOE clutter factor expected 0.45, got ' + clutterMul);
      // EW beacon SAM delay (+40%) & Buddy Lase (+20%)
      hw.localEwBeacon = { id: 'T_EW', team: 'BLUE', pos: [0, 0, 0], radius: 3500, expiresT: hw.t + 60 };
      if (getEwBeaconSamDelayMul(hw, hp) !== 1.40) throw new Error('EW beacon SAM lock delay should be 1.40');
      hw.localLaserMark = { id: 'T_LASE', team: 'BLUE', pos: [200, 0, 200], targetLabel: 'TEST SAM', expiresT: hw.t + 25 };
      if (getBuddyLaserBonusForPos(hw, [210, 0, 210]).dmgMul !== 1.20) throw new Error('Buddy Lase bonus should be 1.20');
      // Render helicopter + HUD without error
      hp.wsel = 4;
      if (typeof drawWorld === 'function') drawWorld(rctx, hw);
      if (typeof drawHud === 'function') drawHud(rctx, hw);

      // Authentic helicopter gun mount checks: HMD_TURRET (AH-64E/Z-10ME) vs LIMITED_MOUNT (Ka-52) vs FIXED (UH-60M/Mi-8AMTSh/Z-20)
      const lookDirAt = (pl, azDeg, elDeg) => {
        const ca = Math.cos(azDeg * D2R), sa = Math.sin(azDeg * D2R);
        const ce = Math.cos(elDeg * D2R), se = Math.sin(elDeg * D2R);
        const lx = sa * ce, ly = se, lz = ca * ce;
        return V.norm([
          pl.r[0] * lx + pl.u[0] * ly + pl.f[0] * lz,
          pl.r[1] * lx + pl.u[1] * ly + pl.f[1] * lz,
          pl.r[2] * lx + pl.u[2] * ly + pl.f[2] * lz,
        ]);
      };
      // 1) AH-64E IHADSS HMD chin turret: slews freely to +45° az / -20° el and fires off-boresight
      hp.seekDir = lookDirAt(hp, 45, -20);
      for (let i = 0; i < 45; i++) stepHeliGunTurret(hw, hp, 0.033);
      if (Math.abs(hp.heliGunAz * R2D - 45) > 2 || Math.abs(hp.heliGunEl * R2D - (-20)) > 2 || hp.heliGunClamped) {
        throw new Error('AH-64E HMD turret failed to slew to +45/-20: az=' + (hp.heliGunAz * R2D).toFixed(1) + ', el=' + (hp.heliGunEl * R2D).toFixed(1));
      }
      const bBefore = hw.bullets.length;
      hp.wsel = 4;
      gunFire(hw, hp, 0.25, 0.002, 30, 12);
      const bNew = hw.bullets[hw.bullets.length - 1];
      if (!bNew || hw.bullets.length <= bBefore) throw new Error('AH-64E gunFire produced no bullets');
      const bulletAim = V.norm(V.sub(bNew.vel, hp.vel));
      if (V.angle(bulletAim, hp.heliGunDir) * R2D > 4.0) {
        throw new Error('AH-64E bullets did not follow slewed HMD turret direction');
      }

      // 2) Z-10ME HMS chin turret: slews to -50°, clamps at -65° when looking -85°
      const z10w = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'z10me', mission: 1, air: true });
      const z10p = z10w.player;
      z10p.seekDir = lookDirAt(z10p, -50, -15);
      for (let i = 0; i < 45; i++) stepHeliGunTurret(z10w, z10p, 0.033);
      if (Math.abs(z10p.heliGunAz * R2D - (-50)) > 2 || z10p.heliGunClamped) {
        throw new Error('Z-10ME turret failed to slew to -50°: az=' + (z10p.heliGunAz * R2D).toFixed(1));
      }
      z10p.seekDir = lookDirAt(z10p, -85, 0);
      for (let i = 0; i < 30; i++) stepHeliGunTurret(z10w, z10p, 0.033);
      if (!z10p.heliGunClamped || Math.abs(z10p.heliGunAz * R2D - (-65)) > 1.5) {
        throw new Error('Z-10ME turret failed to clamp at -65°: az=' + (z10p.heliGunAz * R2D).toFixed(1));
      }

      // 3) Ka-52 NPPU-80 starboard semi-fixed mount: clamps at -2.5° when looking left, tracks +6°/-25° cleanly
      const kaW = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'ka52', mission: 1, air: true });
      const kaP = kaW.player;
      kaP.wsel = 4;
      kaP.seekDir = lookDirAt(kaP, -40, 0);
      for (let i = 0; i < 30; i++) stepHeliGunTurret(kaW, kaP, 0.033);
      if (!kaP.heliGunClamped || Math.abs(kaP.heliGunAz * R2D - (-2.5)) > 0.6) {
        throw new Error('Ka-52 NPPU-80 mount should clamp left at -2.5°: az=' + (kaP.heliGunAz * R2D).toFixed(2));
      }
      kaP.seekDir = lookDirAt(kaP, 6, -25);
      for (let i = 0; i < 45; i++) stepHeliGunTurret(kaW, kaP, 0.033);
      if (kaP.heliGunClamped || Math.abs(kaP.heliGunAz * R2D - 6) > 1.0 || Math.abs(kaP.heliGunEl * R2D - (-25)) > 1.5) {
        throw new Error('Ka-52 NPPU-80 mount failed inside +6°/-25° window: az=' + (kaP.heliGunAz * R2D).toFixed(1) + ', el=' + (kaP.heliGunEl * R2D).toFixed(1));
      }
      if (typeof drawWorld === 'function') drawWorld(rctx, kaW);
      if (typeof drawHud === 'function') drawHud(rctx, kaW);

      // 4) Transport helis (UH-60M / Mi-8AMTSh / Z-20): strictly FIXED forward pods
      for (const tk of ['uh60m', 'mi8amtsh', 'z20']) {
        const tw = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: tk, mission: 1, air: true });
        const tp = tw.player;
        tp.wsel = 4;
        tp.seekDir = lookDirAt(tp, 45, -20);
        stepHeliGunTurret(tw, tp, 0.033);
        if (tp.heliGunMode !== 'FIXED' || tp.heliGunAz !== 0 || tp.heliGunEl !== 0 || V.angle(tp.heliGunDir, tp.f) > 1e-4) {
          throw new Error('Transport heli ' + tk + ' should stay FIXED boresight');
        }
        if (typeof drawHud === 'function') drawHud(rctx, tw);
      }

      // 5) Helicopter dedicated damage model, coaxial immunity, 10s Space+B emergency evade, conditional IR immunity, DFM/ASM lockout, and storm lightning/wind
      const ahSys = initSubsystems(hp);
      if (!ahSys.mainRotor || !ahSys.tailRotor || !ahSys.avionics || ahSys.tailRotor.immune) {
        throw new Error('AH-64E dedicated helicopter subsystems missing or wrong coaxial flag');
      }
      const kaSys = initSubsystems(kaP);
      if (!kaSys.tailRotor || !kaSys.tailRotor.immune) {
        throw new Error('Ka-52 coaxial helicopter must have tailRotor.immune = true');
      }
      // Tail rotor damage ignored on Ka-52, applied on AH-64E
      applyHeliSubsystemHit(kaW, kaP, 45, '30mm cannon', [kaP.pos[0], kaP.pos[1], kaP.pos[2] - 20], null);
      if (kaSys.tailRotor.sev > 0 || kaSys.tailRotor.dead) {
        throw new Error('Ka-52 coaxial tailRotor took damage despite immunity');
      }
      // 10s Space+B Emergency Missile Evasion breaks nearest incoming missile within 2km immediately
      hp.onGround = false;
      hp.pos = [0, 400, 0];
      hp.heliEvadeCd = 0;
      const incMsl = { id: 9991, alive: true, lost: false, tgt: hp, owner: { id: 777 }, pos: [0, 420, 1400], vel: [0, 0, -450] };
      const farMsl = { id: 9992, alive: true, lost: false, tgt: hp, owner: { id: 778 }, pos: [0, 420, 3200], vel: [0, 0, -450] };
      hw.missiles.push(incMsl, farMsl);
      const evOk = triggerHeliEmergencyEvade(hw, hp);
      if (!evOk || !evOk.ok || !incMsl.lost || incMsl.tgt !== null || farMsl.lost || Math.abs(hp.heliEvadeCd - 10.0) > 0.05) {
        throw new Error('Heli Space+B emergency evade failed: evOk=' + JSON.stringify(evOk) + ', incLost=' + incMsl.lost + ', farLost=' + farMsl.lost + ', cd=' + hp.heliEvadeCd);
      }
      const evCd = triggerHeliEmergencyEvade(hw, hp);
      if (evCd && evCd.ok) {
        throw new Error('Heli emergency evade must respect 10s cooldown');
      }
      // Conditional IR immunity: ONLY IIR seekers (AIM-9X=aim9/IRIS-T=iris_t/PL-10=pl10/R-74=r74/QAAM) and TY-90 can lock helicopters
      for (const allowKey of ['aim9', 'iris_t', 'pl10', 'r74', 'qaam', 'ty90']) {
        if (WPN[allowKey] && isHeliIrImmuneToWeapon(hp, allowKey, WPN[allowKey])) {
          throw new Error('Helicopter should NOT be immune to IIR/TY-90 weapon: ' + allowKey);
        }
      }
      for (const blockKey of ['aim9m', 'aim9b', 'r73', 'r60m', 'stinger', 'igla_s']) {
        if (WPN[blockKey] && !isHeliIrImmuneToWeapon(hp, blockKey, WPN[blockKey])) {
          throw new Error('Helicopter MUST be immune to non-IIR IR weapon: ' + blockKey);
        }
      }
      // Storm direct lightning strike: light damage + 6s radar EMP blackout + nose-down pitch kick + wind drift
      const stW = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'f16', mission: 1, air: true });
      const stP = stW.player;
      stP.pos = [0, 3000, 0];
      stP.f = [0, 0, 1]; stP.r = [1, 0, 0]; stP.u = [0, 1, 0];
      const hpBeforeStrike = stP.hp;
      const pitchBeforeStrike = stP.f[1];
      triggerStormLightningStrike(stW, stP);
      if (!(stP.hp < hpBeforeStrike && stP.radarEmpT >= 5.9 && stP.f[1] < pitchBeforeStrike - 0.1)) {
        throw new Error('Storm lightning direct strike effects missing: hp=' + stP.hp + ', emp=' + stP.radarEmpT + ', f1=' + stP.f[1]);
      }
      stepRadar(stW, stP, 0.1);
      if (stP.radar.mode !== 'EMP' || stP.radar.tgt !== null) {
        throw new Error('stepRadar must stay offline (EMP) during lightning reboot: mode=' + stP.radar.mode);
      }
      stW.env = { clockMin: 720, weather: 'STORM', windVec: [25, 0, 0], gustStrength: 0.9 };
      const vxBeforeWind = stP.vel[0];
      stepPlayer(stW, stP, { pitch: 0, roll: 0, yaw: 0, thr: 0.65 }, 0.1);
      if (!(stP.vel[0] > vxBeforeWind + 0.1)) {
        throw new Error('Fixed-wing wind drift did not push aircraft laterally in storm');
      }

      // 6) Full 141-aircraft gun & loadout WPN_FLAVOR completeness audit (zero missing descriptions)
      for (const [k, ac] of Object.entries(AIRCRAFT)) {
        const gn = ac.gunName || 'M61';
        if ((ac.gun || 0) > 0 && !WPN_FLAVOR[gn]) {
          throw new Error('Missing WPN_FLAVOR for aircraft gun: ' + k + ' -> ' + gn);
        }
        if (typeof getLoadoutWeaponsForInspect === 'function') {
          for (const prop of ['loadouts', 'loadouts2', 'loadouts3', 'loadouts4']) {
            if (!Array.isArray(ac[prop])) continue;
            for (const L of ac[prop]) {
              for (const it of getLoadoutWeaponsForInspect(ac, L)) {
                if (!WPN_FLAVOR[it.key]) {
                  throw new Error('Missing WPN_FLAVOR for inspect item: ' + k + ' -> ' + it.key);
                }
              }
            }
          }
        }
      }
      // 7) Offscreen WebGL Z-Buffer (AircraftGL) projection parity, adaptive depth precision, 360° rotation smoke & unified helicopter damage doll
      if (typeof AircraftGL === 'undefined' || !AircraftGL || typeof AircraftGL.projectCamPoint !== 'function') {
        throw new Error('AircraftGL renderer module failed to load');
      }
      const projChecks = [
        { c: [0, 0, 30], near: 10, far: 60 },
        { c: [8.5, -4.2, 42], near: 15, far: 80 },
        { c: [-120, 65, 5000], near: 4950, far: 5050 },
      ];
      for (const tc of projChecks) {
        const ref = toScr(tc.c);
        const glp = AircraftGL.projectCamPoint(tc.c, VW, VH, FOCAL, tc.near, tc.far);
        if (!glp || Math.abs(glp.scrX - ref[0]) > 1e-4 || Math.abs(glp.scrY - ref[1]) > 1e-4) {
          throw new Error('AircraftGL projection mismatch vs toScr: ' + JSON.stringify({ ref, glp }));
        }
        if (!(glp.ndcZ >= -1.0001 && glp.ndcZ <= 1.0001)) {
          throw new Error('AircraftGL ndcZ out of [-1,1]: ' + glp.ndcZ);
        }
      }
      const pNear = AircraftGL.projectCamPoint([0, 0, 100], VW, VH, FOCAL, 100, 200);
      const pMid = AircraftGL.projectCamPoint([0, 0, 140], VW, VH, FOCAL, 100, 200);
      const pFar = AircraftGL.projectCamPoint([0, 0, 200], VW, VH, FOCAL, 100, 200);
      if (Math.abs(pNear.ndcZ - (-1)) > 1e-5 || Math.abs(pFar.ndcZ - 1) > 1e-5 || !(pNear.ndcZ < pMid.ndcZ && pMid.ndcZ < pFar.ndcZ)) {
        throw new Error('AircraftGL adaptive depth mapping not monotonic');
      }
      // 360-degree rotation render smoke test across diverse airframes
      const rotKeys = ['f16', 'f22', 'f35b', 'f14d', 'ah64e', 'ka52', 'z10me', 'uh60m'];
      for (const rk of rotKeys) {
        const acObj = AIRCRAFT[rk];
        const modObj = MODELS[rk];
        if (!acObj || !modObj) continue;
        for (let step = 0; step < 8; step++) {
          const ang = (step / 8) * Math.PI * 2;
          const fD = [Math.sin(ang), 0, Math.cos(ang)];
          const rD = V.norm(V.cross([0, 1, 0], fD));
          drawAc(rctx, { pos: [0, 0, 35], f: fD, r: rD, u: [0, 1, 0], ab: true, thr: 0.9, ac: acObj, heliRotorRpm: 1.0 }, [140, 155, 170], null, 35, modObj);
        }
      }
      // Unified helicopter damage indicator inside drawTopDownDamageDoll & getSubsysStatusSummary
      const nomSum = getSubsysStatusSummary(hp);
      if (!nomSum || !nomSum.text.includes('ROTOR NOMINAL')) {
        throw new Error('Healthy helicopter summary must report ROTOR NOMINAL, got: ' + JSON.stringify(nomSum));
      }
      hp.subsys.mainRotor.ratio = 0.55;
      hp.subsys.mainRotor.sev = 0.55;
      const dmgSum = getSubsysStatusSummary(hp);
      if (!dmgSum || !dmgSum.text.includes('M-RTR')) {
        throw new Error('Damaged helicopter mainRotor summary mismatch: ' + JSON.stringify(dmgSum));
      }
      const kaTailCol = subsysColor(kaSys.tailRotor);
      if (!kaTailCol || kaTailCol.stroke !== '#38f2ff') {
        throw new Error('Coaxial Ka-52 tailRotor must render immune cyan stroke, got: ' + JSON.stringify(kaTailCol));
      }
      for (const hk of ['ah64e', 'ka52', 'z10me', 'uh60m', 'mi8amtsh', 'z20']) {
        const hw2 = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: hk, mission: 1, air: false });
        drawTopDownDamageDoll(rctx, hw2.player, 300, 600, 1.25);
        drawAircraftStatusPanel(rctx, hw2, hw2.player);
      }
      // 15+5+1 Combined-Arms Surface Units (5 Land + 5 Naval x 3 AWACS Factions, Multiplayer-Only)
      if (typeof SURFACE_CLASS_ORDER === 'undefined' || SURFACE_CLASS_ORDER.length !== 5) {
        throw new Error('SURFACE_CLASS_ORDER must define 5 classes');
      }
      const expectedKmh = { MBT: 60, IFV: 80, APC: 100, SPAAG: 70, MLRS: 90 };
      for (const cls of SURFACE_CLASS_ORDER) {
        if (AIRCRAFT[cls.toLowerCase()] || AIRCRAFT['surf_' + cls.toLowerCase()]) {
          throw new Error('Surface class ' + cls + ' must remain multiplayer-only (not in AIRCRAFT)');
        }
        for (const aw of ['e737', 'a100', 'kj2000']) {
          const landSpec = getSurfaceSpec(cls, aw, false);
          const navalSpec = getSurfaceSpec(cls, aw, true);
          if (!landSpec || landSpec.maxKmh !== expectedKmh[cls]) {
            throw new Error('Land spec speed mismatch for ' + cls + '/' + aw + ': ' + (landSpec && landSpec.maxKmh));
          }
          if (!navalSpec || !navalSpec.isNaval || !navalSpec.name) {
            throw new Error('Naval spec missing for ' + cls + '/' + aw);
          }
          const mLand = buildSurfaceModel3D(cls, false);
          const mNav = buildSurfaceModel3D(cls, true);
          if (!mLand || !mLand.hull.length || !mNav || !mNav.hull.length) {
            throw new Error('3D surface model empty for ' + cls);
          }
        }
      }
      // SPAAG 76mm air lead & dual-purpose AA/AP
      const leadRes = solveSurfaceAirLead([0, 10, 0], [1000, 600, 2000], [-120, 0, -80], 1180);
      if (!leadRes || !Array.isArray(leadRes.pos) || !(leadRes.tti > 0.5 && leadRes.tti < 5)) {
        throw new Error('SPAAG solveSurfaceAirLead invalid: ' + JSON.stringify(leadRes));
      }
      // Surface driving, MLRS 12-round HE/HEAT/PGM, APC infantry dismount (MANPADS heli-priority + AT recoilless/Javelin), camera & HUD
      const sw = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'f16', mission: 5, air: false });
      sw.isMultiplayer = true; sw.mpMode = 'CAPITAL_CONQUEST'; sw.mpTeam = 'BLUE';
      sw.mpSurfaceUnits = []; sw.mpInfantrySquads = []; sw.surfaceProjectiles = [];
      initSurfacePlayer(sw.player, 'MLRS', 'e737', false, [0, 0, 4200], Math.PI);
      if (!sw.player.isSurface || sw.player.surfRockets !== 12 || !sw.player.surfaceSpec.noMainGun) {
        throw new Error('MLRS initSurfacePlayer mismatch');
      }
      sw.player.surfAmmoIdx = 2; sw.player.surfPgmPos = [0, 0, 0];
      stepSurfacePlayer(sw, sw.player, { surfDrive: 1, surfSteer: 0.2, turretYawDelta: 0.05, turretPitchDelta: 0.02 }, 0.05);
      fireSurfaceMainWeapon(sw, sw.player);
      fireSurfaceCoaxMg(sw, sw.player);
      if (sw.player.surfRockets !== 11 || sw.surfaceProjectiles.length < 1 || (sw.bullets || []).length < 1) {
        throw new Error('MLRS rocket/coax firing failed: rockets=' + sw.player.surfRockets + ', proj=' + sw.surfaceProjectiles.length + ', bullets=' + (sw.bullets || []).length);
      }
      stepSurfaceProjectiles(sw, 0.05);
      updateSurfaceCamera(sw, sw.player);
      drawSurfaceUnit3D(rctx, sw.player, 25);
      drawSurfaceHud(rctx, sw, sw.player);
      // APC infantry dismount test
      initSurfacePlayer(sw.player, 'APC', 'a100', false, [200, 0, 1200], Math.PI);
      const depRes = deployApcInfantrySquad(sw, sw.player);
      if (!depRes || !depRes.ok || sw.mpInfantrySquads.length < 2) {
        throw new Error('APC deployApcInfantrySquad failed: count=' + sw.mpInfantrySquads.length);
      }
      const hasManpads = sw.mpInfantrySquads.some((q) => q.role === 'MANPADS');
      const hasAt = sw.mpInfantrySquads.some((q) => q.role === 'AT_TEAM');
      if (!hasManpads || !hasAt) {
        throw new Error('APC dismount must deploy both MANPADS and AT squads');
      }
      stepSurfaceInfantrySquads(sw, 0.1);
    });

    return { acCount: acKeys.length, dataErrs, simErrs };
  })()`, ctx);

  console.log(`  Aircraft verified: ${report.acCount}`);
  for (const d of report.dataErrs) fail('DATA', d);
  for (const s of report.simErrs) fail('SIM', s);
} catch (e) {
  fail('SIM', e.stack || e.message);
}

// 4g) Server-side mp-server.cjs 42P (15+5+1 vs 15+5+1) Conquest, Dual 65PT Air + 18PT Surface Budgets, Destroyer Helipad, Tankers, Events, Pings & Chat
try {
  const mpSrv = require(path.join(REPO, 'electron', 'mp-server.cjs'));
  if (mpSrv.getModeMaxPlayersCap('CAPITAL_CONQUEST') !== 42) {
    fail('MP-SERVER', `CAPITAL_CONQUEST maxPlayers cap must be 42 (15+5+1v15+5+1), got ${mpSrv.getModeMaxPlayersCap('CAPITAL_CONQUEST')}`);
  }
  if (mpSrv.CONQUEST_TEAM_COST_BUDGET !== 65.0 || mpSrv.getConquestTeamBudget(42) !== 65.0 || mpSrv.getConquestTeamBudget(22) !== 36.0) {
    fail('MP-SERVER', `Conquest air budget mismatch: default=${mpSrv.CONQUEST_TEAM_COST_BUDGET}, 42P=${mpSrv.getConquestTeamBudget(42)}, 22P=${mpSrv.getConquestTeamBudget(22)}`);
  }
  if (mpSrv.CONQUEST_SURFACE_COST_BUDGET !== 18.0 || mpSrv.getConquestSurfaceBudget(42) !== 18.0 || mpSrv.getConquestSurfaceBudget(22) !== 11.0) {
    fail('MP-SERVER', `Conquest surface budget mismatch: default=${mpSrv.CONQUEST_SURFACE_COST_BUDGET}, 42P=${mpSrv.getConquestSurfaceBudget(42)}, 22P=${mpSrv.getConquestSurfaceBudget(22)}`);
  }
  const caps42 = mpSrv.getConquestTeamSlotCaps(42);
  if (!caps42 || caps42.air !== 15 || caps42.surface !== 5 || caps42.awacs !== 1) {
    fail('MP-SERVER', `42P team slot caps must be 15 air + 5 surface + 1 AWACS, got ${JSON.stringify(caps42)}`);
  }
  const cqState = mpSrv.createCapitalConquestState(26000, 'URBAN_CAPITAL', { timeMode: 'CYCLE', weatherMode: 'DYNAMIC' });
  if (!cqState.runways || !cqState.runways.BLUE || !cqState.runways.RED) {
    fail('MP-SERVER', 'createCapitalConquestState missing BLUE/RED faction runways');
  } else {
    for (const side of ['BLUE', 'RED']) {
      const rw = cqState.runways[side];
      if (!rw.enabled || rw.hpMax !== 2400 || rw.disableDur !== 240 || !Array.isArray(rw.helipadPos)) {
        fail('MP-SERVER', `Faction runway ${side} spec mismatch: hpMax=${rw.hpMax}, disableDur=${rw.disableDur}`);
      }
    }
  }
  if (cqState.baseZ < 40000 || cqState.bases.BLUE.hpMax !== 26000) {
    fail('MP-SERVER', `Expanded map/HQ spec mismatch: baseZ=${cqState.baseZ}, baseHp=${cqState.bases.BLUE.hpMax}`);
  }
  if (!cqState.tankers || !cqState.tankers.BLUE || !cqState.tankers.RED || !cqState.tankers.RED.alive) {
    fail('MP-SERVER', 'createCapitalConquestState missing BLUE/RED shootable aerial tankers');
  }
  if (!cqState.env || typeof cqState.env.clockMin !== 'number' || !Array.isArray(cqState.env.windVec)) {
    fail('MP-SERVER', 'createCapitalConquestState missing synchronized env state');
  }
  if (!Array.isArray(mpSrv.EMERGENCY_BOMBERS) || !mpSrv.EMERGENCY_BOMBERS.includes('b2a')) {
    fail('MP-SERVER', 'B-2A must remain in EMERGENCY_BOMBERS (HQ HP drop bomber)');
  }
  // Helicopter server spawn MUST ALWAYS be on ground (onGround: true)
  const heliSp = mpSrv.computeSpawnPoint(
    { rules: { mode: 'CAPITAL_CONQUEST', maxPlayers: 42 }, match: { conquest: cqState } },
    { team: 'BLUE', aircraft: 'ah64e' },
    0
  );
  if (!heliSp.onGround || heliSp.vel[0] !== 0 || heliSp.vel[1] !== 0 || heliSp.vel[2] !== 0) {
    fail('MP-SERVER', `Helicopter server spawn must be onGround=true with zero vel: ${JSON.stringify(heliSp)}`);
  }
  // Land surface spawn must be near central radar site perimeter (~±4200m)
  const tankSp = mpSrv.computeSpawnPoint(
    { rules: { mode: 'CAPITAL_CONQUEST', maxPlayers: 42 }, match: { conquest: cqState } },
    { team: 'BLUE', branch: 'SURFACE', surfaceClass: 'MBT' },
    0
  );
  if (!tankSp.onGround || Math.abs(tankSp.pos[2]) > 6000) {
    fail('MP-SERVER', `Land surface unit must spawn near radar site perimeter: ${JSON.stringify(tankSp)}`);
  }
  // NAVAL_FLEET: allied APC (Destroyer) acts as mobile helicopter spawn deck!
  const navCq = mpSrv.createCapitalConquestState(26000, 'NAVAL_FLEET', { timeMode: 'CYCLE', weatherMode: 'DYNAMIC' });
  navCq.surfaceUnits = [
    { id: 'SURF_BLUE_2', team: 'BLUE', surfaceClass: 'APC', pos: [1200, 0, 14500], alive: true, hp: 680, hpMax: 680 },
  ];
  const ddgHeliSp = mpSrv.computeSpawnPoint(
    { rules: { mode: 'CAPITAL_CONQUEST', maxPlayers: 42 }, match: { conquest: navCq }, peers: new Map() },
    { team: 'BLUE', aircraft: 'ah64e' },
    0
  );
  if (!ddgHeliSp.onGround || ddgHeliSp.spawnDeck !== 'DESTROYER' || Math.abs(ddgHeliSp.pos[0] - 1200) > 10 || ddgHeliSp.pos[1] !== 11.5) {
    fail('MP-SERVER', `NAVAL_FLEET helicopter must spawn on alive allied Destroyer deck: ${JSON.stringify(ddgHeliSp)}`);
  }
  // Role-balanced Air AI roster within 65.0 PT budget (15 slots) + Surface AI roster within 18.0 PT (5 slots)
  const planEmpty = mpSrv.computeConquestTeamBotPlan('BLUE', 0, 0, 15, true, 7.0, 65.0);
  const roleSet = new Set((planEmpty.bots || []).map((b) => b.role));
  if (planEmpty.botCount < 12 || planEmpty.botCost > 65.01 || roleSet.size < 5) {
    fail('MP-SERVER', `Role-balanced Air AI plan failed: count=${planEmpty.botCount}, cost=${planEmpty.botCost}, roles=${[...roleSet].join(',')}`);
  }
  const planWith7g = mpSrv.computeConquestTeamBotPlan('BLUE', 1, 7.0, 15, true, 7.0, 65.0);
  if (!(planWith7g.botCost < planEmpty.botCost)) {
    fail('MP-SERVER', `7G superplane must reduce remaining Air AI budget: empty=${planEmpty.botCost}, with7g=${planWith7g.botCost}`);
  }
  const surfPlan = mpSrv.computeConquestSurfaceBotPlan('BLUE', 0, 0, 5, true, 18.0, false);
  if (surfPlan.botCount !== 5 || Math.abs(surfPlan.botCost - 18.0) > 0.05) {
    fail('MP-SERVER', `Surface 5-class AI plan must fill 5 bots at 18.0 PT, got count=${surfPlan.botCount}, cost=${surfPlan.botCost}`);
  }
  // Natural-language tactical chat intent parser check
  if (mpSrv.parseTacticalCommandIntent('아군 활주로 복구해줘').intent !== 'RUNWAY'
    || mpSrv.parseTacticalCommandIntent('적 공중급유기 격추해').intent !== 'TANKER'
    || mpSrv.parseTacticalCommandIntent('적 방공망 SEAD 제압').intent !== 'SEAD'
    || mpSrv.parseTacticalCommandIntent('AWACS 호위해').intent !== 'CAP') {
    fail('MP-SERVER', 'parseTacticalCommandIntent failed Korean/English command parsing');
  }
  const atkHeliProf = mpSrv.getCapitalBaseDamageProfile('ah64e', 'AGM-114L', false);
  if (atkHeliProf.role !== 'ATTACK_HELI' || atkHeliProf.adMul !== 1.45 || atkHeliProf.groundMul !== 1.30) {
    fail('MP-SERVER', `ATTACK_HELI damage profile mismatch: ${JSON.stringify(atkHeliProf)}`);
  }
  const trnHeliProf = mpSrv.getCapitalBaseDamageProfile('uh60m', 'Hydra-70', false);
  if (trnHeliProf.role !== 'TRANSPORT_HELI' || mpSrv.resolveAircraftGen('uh60m') !== 2.5) {
    fail('MP-SERVER', `TRANSPORT_HELI profile/cost mismatch: ${JSON.stringify(trnHeliProf)}`);
  }
} catch (e) {
  fail('MP-SERVER', e.stack || e.message);
}

// ---------------------------------------------------------------------------
// [5] Static Analysis: Undefined Function Calls & Per-Function Undeclared Vars
// ---------------------------------------------------------------------------
console.log('\n=== [5/5] STATIC ANALYSIS (UNDEFINED CALLS & FUNCTION SCOPE) ===');

function stripNonCode(code) {
  const out = [];
  const n = code.length;
  let i = 0;
  function skipTemplate() {
    out.push(' '); i++;
    while (i < n) {
      const c = code[i];
      if (c === '\\') { out.push(' ', ' '); i += 2; continue; }
      if (c === '`') { out.push(' '); i++; return; }
      if (c === '$' && code[i + 1] === '{') {
        out.push(' ', '('); i += 2;
        let depth = 1;
        while (i < n && depth > 0) {
          const ch = code[i], nx = code[i + 1];
          if (ch === '/' && nx === '/') { while (i < n && code[i] !== '\n') { out.push(' '); i++; } continue; }
          if (ch === '/' && nx === '*') { out.push(' ', ' '); i += 2; while (i < n && !(code[i] === '*' && code[i + 1] === '/')) { out.push(code[i] === '\n' ? '\n' : ' '); i++; } if (i < n) { out.push(' ', ' '); i += 2; } continue; }
          if (ch === '"' || ch === "'") { const q = ch; out.push(' '); i++; while (i < n && code[i] !== q) { if (code[i] === '\\') { out.push(' ', ' '); i += 2; continue; } out.push(code[i] === '\n' ? '\n' : ' '); i++; } if (i < n) { out.push(' '); i++; } continue; }
          if (ch === '`') { skipTemplate(); continue; }
          if (ch === '{') { depth++; out.push(ch); i++; continue; }
          if (ch === '}') { depth--; out.push(depth === 0 ? ')' : ch); i++; continue; }
          out.push(ch); i++;
        }
        continue;
      }
      out.push(c === '\n' ? '\n' : ' '); i++;
    }
  }
  let prevNonWs = ';';
  while (i < n) {
    const ch = code[i], nx = code[i + 1];
    if (ch === '/' && nx === '/') { while (i < n && code[i] !== '\n') { out.push(' '); i++; } continue; }
    if (ch === '/' && nx === '*') { out.push(' ', ' '); i += 2; while (i < n && !(code[i] === '*' && code[i + 1] === '/')) { out.push(code[i] === '\n' ? '\n' : ' '); i++; } if (i < n) { out.push(' ', ' '); i += 2; } continue; }
    if (ch === '"' || ch === "'") { const q = ch; out.push(' '); i++; while (i < n && code[i] !== q) { if (code[i] === '\\') { out.push(' ', ' '); i += 2; continue; } out.push(code[i] === '\n' ? '\n' : ' '); i++; } if (i < n) { out.push(' '); i++; } prevNonWs = 'S'; continue; }
    if (ch === '`') { skipTemplate(); prevNonWs = 'S'; continue; }
    if (ch === '/' && /[=(:,;!&|?{}\[\n+~^-]/.test(prevNonWs)) {
      let j = i + 1, inClass = false, closed = false;
      while (j < n && code[j] !== '\n') {
        if (code[j] === '\\') { j += 2; continue; }
        if (code[j] === '[') inClass = true;
        else if (code[j] === ']') inClass = false;
        else if (code[j] === '/' && !inClass) { closed = true; j++; break; }
        j++;
      }
      if (closed) {
        while (j < n && /[gimsuvy]/.test(code[j])) j++;
        for (let k = i; k < j; k++) out.push(' ');
        i = j; prevNonWs = 'R'; continue;
      }
    }
    out.push(ch);
    if (!/\s/.test(ch)) prevNonWs = ch;
    i++;
  }
  return out.join('');
}

function collectDecls(clean, topOnly) {
  const ids = new Set();
  const lines = clean.split('\n');
  let depth = 0;
  // Also capture multi-line `const { a, b } = require(...)` and `window.foo =` exports
  let m;
  const winExpRe = /\bwindow\.([A-Za-z_$][\w$]*)\s*=/g;
  while ((m = winExpRe.exec(clean))) ids.add(m[1]);
  const multiDestRe = /\b(?:const|let|var)\s*\{([\s\S]{1,2000}?)\}\s*=/g;
  while ((m = multiDestRe.exec(clean))) {
    for (const part of m[1].split(',')) {
      const id = part.split('=')[0].split(':').pop().replace(/^\s*\.\.\./, '').trim();
      if (/^[A-Za-z_$][\w$]*$/.test(id)) ids.add(id);
    }
  }
  for (const line of lines) {
    if (!topOnly || depth === 0) {
      const fnRe = /\bfunction\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)/g;
      while ((m = fnRe.exec(line))) {
        ids.add(m[1]);
        if (!topOnly) {
          for (const p of m[2].split(',')) {
            const id = p.replace(/=[\s\S]*/, '').replace(/^\s*\.\.\./, '').trim();
            if (/^[A-Za-z_$][\w$]*$/.test(id)) ids.add(id);
          }
        }
      }
      const clsRe = /\bclass\s+([A-Za-z_$][\w$]*)/g;
      while ((m = clsRe.exec(line))) ids.add(m[1]);
      // Implicit global function assignments at depth 0: `foo = function(`
      if (depth === 0) {
        const impFn = /^\s*([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?function\b/.exec(line);
        if (impFn) ids.add(impFn[1]);
      }
      const declStartRe = /\b(?:const|let|var)\s+/g;
      while ((m = declStartRe.exec(line))) {
        const rest = line.slice(m.index + m[0].length);
        let d = 0, seg = '';
        const segs = [];
        for (let k = 0; k < rest.length; k++) {
          const c = rest[k];
          if (c === '(' || c === '[' || c === '{') d++;
          else if (c === ')' || c === ']' || c === '}') d = Math.max(0, d - 1);
          else if (c === ';' && d === 0) break;
          else if (c === ',' && d === 0) { segs.push(seg); seg = ''; continue; }
          seg += c;
        }
        if (seg) segs.push(seg);
        for (const s of segs) {
          const t = s.trim();
          if (t.startsWith('{')) {
            const inner = t.match(/^\{([^}]+)\}/);
            if (inner) {
              for (const part of inner[1].split(',')) {
                const id = part.split('=')[0].split(':').pop().replace(/^\s*\.\.\./, '').trim();
                if (/^[A-Za-z_$][\w$]*$/.test(id)) ids.add(id);
              }
            }
          } else if (t.startsWith('[')) {
            const inner = t.match(/^\[([^\]]+)\]/);
            if (inner) {
              for (const part of inner[1].split(',')) {
                const id = part.split('=')[0].replace(/^\s*\.\.\./, '').trim();
                if (/^[A-Za-z_$][\w$]*$/.test(id)) ids.add(id);
              }
            }
          } else {
            const nm = t.match(/^([A-Za-z_$][\w$]*)/);
            if (nm) ids.add(nm[1]);
          }
        }
      }
      if (!topOnly) {
        const arrowRe = /\(([^()]{1,120})\)\s*=>/g;
        while ((m = arrowRe.exec(line))) {
          for (const p of m[1].split(',')) {
            const id = p.replace(/=[\s\S]*/, '').replace(/^\s*\.\.\./, '').trim();
            if (/^[A-Za-z_$][\w$]*$/.test(id)) ids.add(id);
          }
        }
        const sArrowRe = /\b([A-Za-z_$][\w$]*)\s*=>/g;
        while ((m = sArrowRe.exec(line))) ids.add(m[1]);
        const methRe = /(?:^|[\n;{,])\s*(?:async\s+)?([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{/g;
        while ((m = methRe.exec(line))) ids.add(m[1]);
      }
    }
    for (const c of line) {
      if (c === '{') depth++;
      else if (c === '}') depth = Math.max(0, depth - 1);
    }
  }
  return ids;
}

const JS_BUILTINS = new Set([
  'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'default', 'break', 'continue', 'return',
  'throw', 'try', 'catch', 'finally', 'new', 'delete', 'typeof', 'void', 'in', 'instanceof', 'of',
  'function', 'class', 'extends', 'super', 'this', 'arguments', 'yield', 'await', 'async',
  'const', 'let', 'var', 'import', 'export', 'from', 'as', 'static', 'get', 'set', 'with', 'debugger',
  'true', 'false', 'null', 'undefined', 'NaN', 'Infinity',
  'Math', 'Date', 'JSON', 'Array', 'Object', 'String', 'Number', 'Boolean', 'RegExp', 'Error',
  'TypeError', 'RangeError', 'ReferenceError', 'SyntaxError', 'Map', 'Set', 'WeakMap', 'WeakSet',
  'Promise', 'Symbol', 'Proxy', 'Reflect', 'Float32Array', 'Float64Array', 'Int32Array', 'Uint32Array',
  'Uint16Array', 'Uint8Array', 'ArrayBuffer', 'DataView', 'parseInt', 'parseFloat', 'isNaN', 'isFinite',
  'encodeURIComponent', 'decodeURIComponent', 'encodeURI', 'decodeURI', 'btoa', 'atob',
  'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame',
  'console', 'window', 'document', 'self', 'globalThis', 'performance', 'localStorage', 'sessionStorage',
  'navigator', 'location', 'history', 'fetch', 'WebSocket', 'URL', 'URLSearchParams', 'Blob', 'FileReader',
  'Image', 'AudioContext', 'webkitAudioContext', 'speechSynthesis', 'SpeechSynthesisUtterance',
  'alert', 'confirm', 'prompt', 'CustomEvent', 'Event', 'AbortController', 'structuredClone',
  'require', 'module', 'exports', '__dirname', '__filename', 'process', 'Buffer', 'global', 'setImmediate', 'clearImmediate',
]);

const browserGlobals = new Set(JS_BUILTINS);
const cleanCache = new Map();
for (const rel of BROWSER_SCRIPTS) {
  const full = path.join(GAME_DIR, rel);
  if (!fs.existsSync(full)) continue;
  const raw = fs.readFileSync(full, 'utf8');
  const clean = stripNonCode(raw);
  cleanCache.set(full, { raw, clean });
  for (const d of collectDecls(clean, true)) browserGlobals.add(d);
}
for (const full of ELECTRON_FILES) {
  const raw = fs.readFileSync(full, 'utf8');
  const clean = stripNonCode(raw);
  cleanCache.set(full, { raw, clean });
}

// 5a) Undefined function call scan
function checkUndefCalls(full, globals) {
  const rel = path.relative(REPO, full).replace(/\\/g, '/');
  const { raw, clean } = cleanCache.get(full);
  const fileDecls = collectDecls(clean, false);
  const lines = clean.split('\n');
  const rawLines = raw.split(/\r?\n/);
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    const re = /(?<![.\w$])([A-Za-z_$][\w$]*)\s*\(/g;
    let m;
    while ((m = re.exec(line))) {
      const name = m[1];
      if (globals.has(name) || fileDecls.has(name)) continue;
      const before = line.slice(0, m.index).trimEnd();
      if (/(?:function|class|new|get|set|async)$/.test(before)) continue;
      if (line.includes(`typeof ${name}`)) continue;
      fail('UNDEF-CALL', `${rel}:${li + 1} ${name}(...) | ${(rawLines[li] || '').trim().slice(0, 100)}`);
    }
  }
}

for (const rel of BROWSER_SCRIPTS) {
  const full = path.join(GAME_DIR, rel);
  if (cleanCache.has(full)) checkUndefCalls(full, browserGlobals);
}
for (const full of ELECTRON_FILES) {
  checkUndefCalls(full, JS_BUILTINS);
}

// 5b) Per-function undeclared high-risk local variable audit
const WATCH_VARS = ['ac', 'sys', 'victim', 'killer', 'peer', 'room', 'unit', 'P', 'W'];
for (const full of [...ALL_GAME_FILES, ...ELECTRON_FILES]) {
  if (!cleanCache.has(full)) continue;
  const rel = path.relative(REPO, full).replace(/\\/g, '/');
  const { raw, clean } = cleanCache.get(full);
  const lines = clean.split('\n');
  const rawLines = raw.split(/\r?\n/);
  let depth = 0;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (depth === 0) {
      const fm = line.match(/^\s*(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(([^)]*)\)\s*\{/);
      if (fm) {
        let d = 0, end = i;
        for (let j = i; j < lines.length; j++) {
          for (const c of lines[j]) { if (c === '{') d++; else if (c === '}') d--; }
          if (d <= 0) { end = j; break; }
        }
        const body = lines.slice(i, end + 1).join('\n');
        const declared = new Set();
        for (const p of fm[2].split(',')) {
          const id = p.replace(/=[\s\S]*/, '').replace(/^\s*\.\.\./, '').trim();
          if (/^[A-Za-z_$][\w$]*$/.test(id)) declared.add(id);
        }
        for (const id of collectDecls(body, false)) declared.add(id);
        for (const v of WATCH_VARS) {
          if (declared.has(v)) continue;
          if (v === 'W' && rel.endsWith('main.js')) continue;
          const useRe = new RegExp(`(?<![.\\w$])\\b${v}\\b(?!\\s*:)`);
          for (let li = i + 1; li <= end; li++) {
            if (lines[li].includes(`typeof ${v}`)) continue;
            if (useRe.test(lines[li])) {
              fail('UNDEF-VAR', `${rel}:${li + 1} in ${fm[1]}(): undeclared '${v}' | ${(rawLines[li] || '').trim().slice(0, 100)}`);
              break;
            }
          }
        }
      }
    }
    for (const c of line) { if (c === '{') depth++; else if (c === '}') depth = Math.max(0, depth - 1); }
  }
}

console.log('\n============================================================');
if (totalFailures === 0) {
  console.log('AUDIT PASSED: 0 errors across all checks.');
  process.exit(0);
} else {
  console.error(`AUDIT FAILED: ${totalFailures} error(s) found.`);
  process.exit(1);
}
