#!/usr/bin/env node
/**
 * The Unsung Ace — Deterministic Flight Model Benchmark (`scripts/flight_bench.cjs`)
 *
 * Reuses the exact `public/game/index.html` script order in a Node VM sandbox to measure
 * flight performance across reference aircraft at sea-level (~300 m), 3,000 m, and 10,000 m,
 * plus stepPlayer / flyAI micro-benchmarks.
 *
 * Usage:
 *   node scripts/flight_bench.cjs                 # print summary + compare against docs/flight_baseline.json
 *   node scripts/flight_bench.cjs --write-baseline # write current measurements to docs/flight_baseline.json
 *   node scripts/flight_bench.cjs --fm-v2=off      # force FM_V2 flags OFF (if FM_V2 exists)
 *   node scripts/flight_bench.cjs --fm-v2=on       # force FM_V2 flags ON  (if FM_V2 exists)
 *   node scripts/flight_bench.cjs --verify-determinism # run twice and assert exact equality
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { performance } = require('perf_hooks');

const REPO = path.resolve(__dirname, '..');
const GAME_DIR = path.join(REPO, 'public', 'game');
const BASELINE_PATH = path.join(REPO, 'docs', 'flight_baseline.json');

const REF_AIRCRAFT = ['f16', 'f15', 'su27', 'f18', 'tornado_ids', 'b1b', 'x40', 'x02s'];
const TEST_ALTS = [300, 3000, 10000];
const DT = 1 / 60;

function parseBrowserScripts() {
  const html = fs.readFileSync(path.join(GAME_DIR, 'index.html'), 'utf8');
  const scripts = [];
  const re = /<script\s+[^>]*src=["']([^"']+)["']/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const src = m[1].trim();
    if (!src || src.startsWith('http://') || src.startsWith('https://') || src.startsWith('//')) continue;
    scripts.push(src);
  }
  return scripts;
}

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

function createGameVm(fmV2Mode) {
  const elCache = new Map();
  const dummyDoc = {
    getElementById(id) {
      if (!elCache.has(id)) elCache.set(id, makeDummyEl(id === 'c' ? 'canvas' : 'div'));
      return elCache.get(id);
    },
    createElement(tag) { return makeDummyEl(tag); },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    addEventListener() {}, removeEventListener() {},
    body: makeDummyEl('body'),
    head: makeDummyEl('head'),
    documentElement: makeDummyEl('html'),
    hidden: false,
    pointerLockElement: null,
  };
  const storage = new Map();
  const dummyStorage = {
    getItem(k) { return storage.has(k) ? storage.get(k) : null; },
    setItem(k, v) { storage.set(k, String(v)); },
    removeItem(k) { storage.delete(k); },
    clear() { storage.clear(); },
  };
  let prngState = 0x12345678;
  const detRandom = () => {
    prngState = (Math.imul(prngState, 1664525) + 1013904223) >>> 0;
    return prngState / 4294967296;
  };
  const sandbox = {
    console,
    Math: Object.assign(Object.create(Math), { random: detRandom }),
    Date, JSON, Number, String, Boolean, Array, Object, Set, Map, RegExp, Error, TypeError, RangeError,
    Float32Array, Float64Array, Int32Array, Uint8Array, Uint16Array, Uint32Array,
    parseInt, parseFloat, isNaN, isFinite, Infinity, NaN, undefined,
    encodeURIComponent, decodeURIComponent,
    setTimeout: () => 0, clearTimeout: () => {},
    setInterval: () => 0, clearInterval: () => {},
    requestAnimationFrame: () => 0, cancelAnimationFrame: () => {},
    performance: { now: () => 0 },
    document: dummyDoc,
    localStorage: dummyStorage,
    sessionStorage: dummyStorage,
    navigator: { userAgent: 'flight-bench', clipboard: { writeText: async () => {} } },
    location: { protocol: 'http:', host: 'localhost:3000', hostname: 'localhost', href: 'http://localhost:3000/game/' },
    innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
    addEventListener() {}, removeEventListener() {},
    AudioContext: function () { return { state: 'suspended', resume() {}, createGain() { return { gain: { value: 1 }, connect() {} }; }, destination: {} }; },
    Image: function () { return {}; },
    URLSearchParams,
    fetch: async () => ({ ok: false, json: async () => ({}), text: async () => '' }),
    USER_SETTINGS: { glocEnabled: false },
  };
  sandbox.window = sandbox;
  sandbox.self = sandbox;
  sandbox.globalThis = sandbox;
  const ctx = vm.createContext(sandbox);
  for (const rel of parseBrowserScripts()) {
    const full = path.join(GAME_DIR, rel);
    const code = fs.readFileSync(full, 'utf8');
    new vm.Script(code, { filename: rel }).runInContext(ctx);
  }
  if (fmV2Mode === 'off' || fmV2Mode === 'on') {
    const on = fmV2Mode === 'on';
    vm.runInContext(`
      if (typeof FM_V2 !== 'undefined') {
        FM_V2.envelopeLimit = ${on};
        FM_V2.easControl = ${on};
        FM_V2.secondOrder = ${on};
        FM_V2.aiEnvelope = ${on};
      }
    `, ctx);
  }
  return ctx;
}

function r(v, digits = 4) {
  if (!Number.isFinite(v)) return null;
  const p = Math.pow(10, digits);
  return Math.round(v * p) / p;
}

function runBench(fmV2Mode) {
  const ctx = createGameVm(fmV2Mode);
  const code = `
  (function() {
    const DT = ${DT};
    const ALTS = ${JSON.stringify(TEST_ALTS)};
    const KEYS = ${JSON.stringify(REF_AIRCRAFT)};

    function makeCleanWorld(acKey, altM, spdMs, abOn) {
      const W = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: acKey, mission: 1, air: true, god: true });
      W.god = true;
      W.env = { weather: 'CLEAR', windVec: [0, 0, 0], gustStrength: 0, dragMul: 1, turnMul: 1, fuelMul: 1 };
      const p = W.player;
      p.onGround = false;
      p.gear = false;
      p.brake = false;
      p.sb = 0;
      p.fcs = true;
      p.tvcToggle = false;
      p.tvcOn = false;
      p.aoaLimActive = false;
      p.pos = [0, altM, 0];
      p.vel = [0, 0, spdMs];
      p.f = [0, 0, 1];
      p.r = [1, 0, 0];
      p.u = [0, 1, 0];
      p.w = [0, 0, 0];
      if (Array.isArray(p.wd)) p.wd = [0, 0, 0];
      p.fuel = p.ac.fuelLb * 0.5;
      p.thr = 1.0;
      p.abToggle = !!abOn && !p.ac.noAb;
      p.gStrain = 0; p.negStrain = 0; p.gLocT = 0; p.gInputMul = 1;
      return W;
    }

    function baseInp(overrides) {
      return Object.assign({ pitch: 0, roll: 0, yaw: 0, thr: 1.0, brake: false, gun: false }, overrides || {});
    }

    function measureAircraftAtAlt(acKey, altM) {
      // 1) AB level max speed (45s level run with altitude-hold pitch trim)
      const wSpd = makeCleanWorld(acKey, altM, 260, true);
      const pSpd = wSpd.player;
      for (let i = 0; i < 45 * 60; i++) {
        pSpd.fuel = pSpd.ac.fuelLb * 0.5;
        pSpd.pos[1] = altM;
        const pitchTrim = clamp(-pSpd.vel[1] * 0.015, -0.3, 0.3);
        stepPlayer(wSpd, pSpd, baseInp({ pitch: pitchTrim }), DT);
        pSpd.pos[1] = altM;
        pSpd.vel[1] *= 0.85;
      }
      const maxSpdMs = V.len(pSpd.vel);
      const maxMach = maxSpdMs / soundSpd(altM);

      // 2) Instantaneous max G (5s full pitch pull from M0.85)
      const startSpd = Math.min(maxSpdMs * 0.92, Math.max(210, 0.85 * soundSpd(altM)));
      const wG = makeCleanWorld(acKey, altM, startSpd, true);
      const pG = wG.player;
      let peakG = 1.0;
      let peakRateDegS = 0;
      let fcsGExceeded = false;
      for (let i = 0; i < 5 * 60; i++) {
        pG.fuel = pG.ac.fuelLb * 0.5;
        stepPlayer(wG, pG, baseInp({ pitch: 1.0 }), DT);
        if (pG.G > peakG) peakG = pG.G;
        if (Math.abs(pG.w[0]) * R2D > peakRateDegS) peakRateDegS = Math.abs(pG.w[0]) * R2D;
        if (pG.G > pG.ac.fcsG + 0.65) fcsGExceeded = true;
      }

      // 3) Sustained turn rate & G (hold M0.80 speed via bank+pull for 10s, measure steady last 2s)
      const turnSpd = Math.min(maxSpdMs * 0.85, Math.max(190, 0.78 * soundSpd(altM)));
      const wSust = makeCleanWorld(acKey, altM, turnSpd, true);
      const pSust = wSust.player;
      // Roll into 75 deg bank, then modulate pitch to hold speed steady
      let pitchCmd = 0.65;
      let sustGAcc = 0, sustRateAcc = 0, sustCnt = 0;
      for (let i = 0; i < 12 * 60; i++) {
        pSust.fuel = pSust.ac.fuelLb * 0.5;
        const curSpd = V.len(pSust.vel);
        if (i > 45) {
          // Feedback controller on pitch to hold turnSpd
          pitchCmd = clamp(pitchCmd + (curSpd - turnSpd) * 0.008, 0.1, 1.0);
        }
        const rollCmd = i < 30 ? 0.85 : clamp((0.92 - Math.abs(pSust.r[1])) * 1.2, -0.3, 0.3);
        stepPlayer(wSust, pSust, baseInp({ pitch: i < 20 ? 0.15 : pitchCmd, roll: rollCmd }), DT);
        pSust.pos[1] = altM;
        if (i >= 10 * 60) {
          sustGAcc += pSust.G;
          sustRateAcc += Math.abs(pSust.w[0]) * R2D;
          sustCnt++;
        }
      }
      const sustG = sustCnt ? sustGAcc / sustCnt : 1;
      const sustRateDegS = sustCnt ? sustRateAcc / sustCnt : 0;

      // 4) 360-degree roll time at 300 kt (154.33 m/s)
      const wRoll = makeCleanWorld(acKey, altM, 154.33, false);
      const pRoll = wRoll.player;
      let rollAccum = 0;
      let roll360Sec = 10.0;
      for (let i = 0; i < 10 * 60; i++) {
        pRoll.fuel = pRoll.ac.fuelLb * 0.5;
        pRoll.pos[1] = altM;
        stepPlayer(wRoll, pRoll, baseInp({ roll: 1.0 }), DT);
        rollAccum += Math.abs(pRoll.w[2]) * DT;
        if (rollAccum >= Math.PI * 2) {
          roll360Sec = (i + 1) * DT;
          break;
        }
      }

      // 5) Pitch 50% target angular rate rise time (from level flight at 220 m/s)
      const wRise = makeCleanWorld(acKey, altM, 220, false);
      const pRise = wRise.player;
      const wHist = [];
      for (let i = 0; i < 90; i++) {
        pRise.fuel = pRise.ac.fuelLb * 0.5;
        pRise.pos[1] = altM;
        stepPlayer(wRise, pRise, baseInp({ pitch: 0.5 }), DT);
        wHist.push(pRise.w[0]);
      }
      const steadyW = Math.max(...wHist.slice(0, 40));
      let rise50Sec = 0;
      for (let i = 0; i < wHist.length; i++) {
        if (steadyW > 1e-4 && wHist[i] >= steadyW * 0.5) {
          rise50Sec = (i + 1) * DT;
          break;
        }
      }
      const initialW1 = wHist[0] || 0;

      // 6) Stall entry AoA (idle deceleration with steady pitch pull, FCS off)
      const wStall = makeCleanWorld(acKey, altM, 140, false);
      const pStall = wStall.player;
      pStall.fcs = false;
      pStall.thr = 0.0;
      let stallAoaDeg = pStall.ac.aStall * R2D;
      const sw0 = swingAero(pStall);
      for (let i = 0; i < 6 * 60; i++) {
        stepPlayer(wStall, pStall, baseInp({ pitch: 0.65, thr: 0.0 }), DT);
        if (pStall.aoa >= sw0.aStall) {
          stallAoaDeg = pStall.aoa * R2D;
          break;
        }
      }

      // Envelope table probe (if available)
      let envNInst = null, envNSust = null;
      if (typeof sampleEnvelope === 'function') {
        const wt = massKg(pG) * G0;
        const s1 = sampleEnvelope(pG.ac, altM, startSpd / soundSpd(altM), wt);
        const s2 = sampleEnvelope(pSust.ac, altM, turnSpd / soundSpd(altM), massKg(pSust) * G0);
        envNInst = s1 ? s1.nInst : null;
        envNSust = s2 ? s2.nSust : null;
      }

      return {
        maxSpdMs, maxMach, peakG, peakRateDegS, fcsGExceeded,
        sustG, sustRateDegS, roll360Sec, rise50Sec, initialW1, steadyW, stallAoaDeg,
        envNInst, envNSust,
      };
    }

    const aircraft = {};
    for (const k of KEYS) {
      aircraft[k] = {};
      for (const alt of ALTS) {
        aircraft[k][String(alt)] = measureAircraftAtAlt(k, alt);
      }
    }

    // Determinism / Regression probe: 60s fixed input F-16 trajectory
    const wDet = makeCleanWorld('f16', 3000, 260, true);
    const pDet = wDet.player;
    for (let i = 0; i < 60 * 60; i++) {
      const pitch = i < 120 ? 0.45 : (i < 240 ? -0.15 : 0.25);
      const roll = i < 180 ? 0.35 : -0.25;
      stepPlayer(wDet, pDet, baseInp({ pitch, roll }), DT);
    }
    const detProbe = {
      pos: pDet.pos.slice(),
      vel: pDet.vel.slice(),
      G: pDet.G,
    };

    // AI 9G sustained bleed test (20s)
    const wAi = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'f16', mission: 1, air: true });
    const aiUnit = {
      id: 77701, kind: 'escort', code: 'f16', alive: true, t: 0,
      pos: [0, 3000, 0], vel: [0, 0, 300], f: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0], acc: [0, 0, 0],
    };
    const aiSpd0 = V.len(aiUnit.vel);
    let aiMaxSpdDuring9G = aiSpd0;
    for (let i = 0; i < 20 * 60; i++) {
      aiUnit.t += DT;
      // Continuously command 90 deg right perpendicular turn at 9G
      const dd = V.norm([aiUnit.r[0], 0, aiUnit.r[2]]);
      flyAI(aiUnit, dd, 330, 9.0, DT);
      const s = V.len(aiUnit.vel);
      if (s > aiMaxSpdDuring9G) aiMaxSpdDuring9G = s;
    }
    const aiSpdEnd = V.len(aiUnit.vel);

    return {
      fmV2: typeof FM_V2 !== 'undefined' ? Object.assign({}, FM_V2) : null,
      aircraft,
      detProbe,
      ai9gTest: { spdStart: aiSpd0, spdEnd: aiSpdEnd, spdPeak: aiMaxSpdDuring9G },
    };
  })();
  `;

  const result = vm.runInContext(code, ctx);

  // Micro-benchmarks (wall-clock outside deterministic payload)
  const microCode = (nTicks, nEscorts) => `
  (function() {
    const DT = ${DT};
    const W = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'f16', mission: 1, air: true, god: true });
    W.god = true;
    const p = W.player;
    p.onGround = false; p.pos = [0, 3000, 0]; p.vel = [0, 0, 260];
    const inp = { pitch: 0.4, roll: 0.3, yaw: 0, thr: 1.0, brake: false, gun: false };
    const esc = [];
    for (let i = 0; i < ${nEscorts}; i++) {
      esc.push({
        id: 80000 + i, kind: 'escort', code: i % 2 ? 'su27' : 'f16', alive: true, t: 0,
        pos: [i * 200, 3000 + (i % 5) * 400, i * 150], vel: [0, 0, 270], f: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0], acc: [0, 0, 0],
      });
    }
    return { W, p, inp, esc };
  })();
  `;
  const mObj = vm.runInContext(microCode(10000, 50), ctx);
  ctx.__benchObj = mObj;

  // Warmup
  vm.runInContext(`for (let i = 0; i < 300; i++) stepPlayer(__benchObj.W, __benchObj.p, __benchObj.inp, ${DT});`, ctx);
  const t0 = performance.now();
  vm.runInContext(`for (let i = 0; i < 5000; i++) { __benchObj.p.fuel = 5000; stepPlayer(__benchObj.W, __benchObj.p, __benchObj.inp, ${DT}); }`, ctx);
  const stepPlayerMs = (performance.now() - t0) / 5000;

  const benchAi = (count) => {
    const tA = performance.now();
    vm.runInContext(`
      for (let step = 0; step < 200; step++) {
        for (let i = 0; i < ${count}; i++) {
          const e = __benchObj.esc[i];
          flyAI(e, [e.r[0], 0, e.r[2]], 300, 8.0, ${DT});
        }
      }
    `, ctx);
    return (performance.now() - tA) / 200;
  };
  const ai26Ms = benchAi(26);
  const ai50Ms = benchAi(50);

  // Envelope build cost per aircraft (if available)
  let envBuildMaxMs = 0;
  if (vm.runInContext(`typeof getAircraftEnvelope === 'function'`, ctx)) {
    vm.runInContext(`for (const k of Object.keys(AIRCRAFT)) delete AIRCRAFT[k]._env;`, ctx);
    const tE = performance.now();
    const acCount = vm.runInContext(`
      let c = 0;
      for (const k of Object.keys(AIRCRAFT)) {
        if (AIRCRAFT[k] && !AIRCRAFT[k].isHeli) { getAircraftEnvelope(AIRCRAFT[k]); c++; }
      }
      c;
    `, ctx);
    envBuildMaxMs = (performance.now() - tE) / Math.max(1, acCount);
  }

  result.perf = {
    stepPlayerAvgMs: r(stepPlayerMs, 5),
    ai26TickMs: r(ai26Ms, 4),
    ai50TickMs: r(ai50Ms, 4),
    envBuildAvgMsPerAc: r(envBuildMaxMs, 4),
  };

  // Round numeric fields for clean JSON diffs
  for (const k of Object.keys(result.aircraft)) {
    for (const alt of Object.keys(result.aircraft[k])) {
      const m = result.aircraft[k][alt];
      for (const f of Object.keys(m)) {
        if (typeof m[f] === 'number') m[f] = r(m[f], 4);
      }
    }
  }
  result.detProbe.pos = result.detProbe.pos.map((v) => r(v, 5));
  result.detProbe.vel = result.detProbe.vel.map((v) => r(v, 5));
  result.detProbe.G = r(result.detProbe.G, 5);
  result.ai9gTest.spdStart = r(result.ai9gTest.spdStart, 3);
  result.ai9gTest.spdEnd = r(result.ai9gTest.spdEnd, 3);
  result.ai9gTest.spdPeak = r(result.ai9gTest.spdPeak, 3);

  return result;
}

const args = process.argv.slice(2);
const writeBaseline = args.includes('--write-baseline');
const verifyDet = args.includes('--verify-determinism');
const fmArg = args.find((a) => a.startsWith('--fm-v2='));
const fmV2Mode = fmArg ? fmArg.split('=')[1] : 'default';

const run1 = runBench(fmV2Mode);
if (verifyDet) {
  const run2 = runBench(fmV2Mode);
  const a1 = Object.assign({}, run1, { perf: null });
  const a2 = Object.assign({}, run2, { perf: null });
  if (JSON.stringify(a1) !== JSON.stringify(a2)) {
    console.error('[FAIL] Non-deterministic flight_bench output!');
    process.exit(1);
  }
  console.log('[OK] Determinism verified (2 identical runs).');
}

if (writeBaseline) {
  fs.mkdirSync(path.dirname(BASELINE_PATH), { recursive: true });
  fs.writeFileSync(BASELINE_PATH, JSON.stringify(run1, null, 2) + '\n', 'utf8');
  console.log(`Baseline written to ${path.relative(REPO, BASELINE_PATH)}`);
}

console.log(`\n=== FLIGHT BENCHMARK (FM_V2=${fmV2Mode}: ${JSON.stringify(run1.fmV2)}) ===`);
for (const k of REF_AIRCRAFT) {
  const s300 = run1.aircraft[k]['300'];
  const s3k = run1.aircraft[k]['3000'];
  const s10k = run1.aircraft[k]['10000'];
  console.log(
    `  ${k.padEnd(11)} | SL(300m): M${s300.maxMach.toFixed(2)} Gmax=${s300.peakG.toFixed(2)} roll=${s300.roll360Sec.toFixed(2)}s rise50=${s300.rise50Sec.toFixed(3)}s` +
    ` | 3km: M${s3k.maxMach.toFixed(2)} Gmax=${s3k.peakG.toFixed(2)} Gsust=${s3k.sustG.toFixed(2)}` +
    ` | 10km: M${s10k.maxMach.toFixed(2)} Gmax=${s10k.peakG.toFixed(2)} roll=${s10k.roll360Sec.toFixed(2)}s`
  );
}
console.log(`  AI 9G bleed (20s): start=${run1.ai9gTest.spdStart} m/s -> peak=${run1.ai9gTest.spdPeak} -> end=${run1.ai9gTest.spdEnd} m/s`);
console.log(`  Perf: stepPlayer=${run1.perf.stepPlayerAvgMs} ms/tick | ai26=${run1.perf.ai26TickMs} ms | ai50=${run1.perf.ai50TickMs} ms | envBuild=${run1.perf.envBuildAvgMsPerAc} ms/ac`);

if (!writeBaseline && fs.existsSync(BASELINE_PATH)) {
  const base = JSON.parse(fs.readFileSync(BASELINE_PATH, 'utf8'));
  console.log('\n=== DELTA VS BASELINE (SL 300m / 10km) ===');
  for (const k of REF_AIRCRAFT) {
    const b0 = base.aircraft[k]['300'], c0 = run1.aircraft[k]['300'];
    const b10 = base.aircraft[k]['10000'], c10 = run1.aircraft[k]['10000'];
    const pct = (c, b) => (b ? (((c - b) / b) * 100).toFixed(1) + '%' : 'n/a');
    console.log(
      `  ${k.padEnd(11)} | SL spd=${pct(c0.maxSpdMs, b0.maxSpdMs)} Gmax=${pct(c0.peakG, b0.peakG)} roll=${pct(c0.roll360Sec, b0.roll360Sec)} rise50=${pct(c0.rise50Sec, b0.rise50Sec)}` +
      ` | 10km Gmax=${pct(c10.peakG, b10.peakG)} roll=${pct(c10.roll360Sec, b10.roll360Sec)}`
    );
  }
}
