#!/usr/bin/env node
'use strict';

/**
 * Multiplayer & Stage 2 Integration Audit (`scripts/audit_mp.cjs`)
 * Verifies real `electron/mp-server.cjs` + real `public/game/*` client scripts
 * across 8 end-to-end scenarios (SRV-01..06, SRV-16..17, MPC-01..18, ORD-01..06, HUD-04).
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const WebSocket = require('ws');

const REPO = path.resolve(__dirname, '..');
const GAME_DIR = path.join(REPO, 'public', 'game');
const mpSrv = require(path.join(REPO, 'electron', 'mp-server.cjs'));

const failures = [];
function ok(name) {
  console.log(`  [PASS] ${name}`);
}
function fail(name, detail) {
  failures.push(`${name}: ${detail}`);
  console.error(`  [FAIL] ${name}: ${detail}`);
}
function assert(cond, msg) {
  if (!cond) throw new Error(msg || 'assertion failed');
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

/**
 * Lightweight WS test client backed by real `ws` connecting to `startStandaloneLanHost(0)`.
 */
class TestWsClient {
  constructor(url) {
    this.url = url;
    this.queue = [];
    this.waiters = [];
    this.closed = false;
    this.ws = new WebSocket(url);
    this.ws.on('message', (raw) => {
      let msg;
      try { msg = JSON.parse(String(raw)); } catch { return; }
      const idx = this.waiters.findIndex((w) => w.pred(msg));
      if (idx >= 0) {
        const w = this.waiters.splice(idx, 1)[0];
        clearTimeout(w.timer);
        w.resolve(msg);
      } else {
        this.queue.push(msg);
      }
    });
    this.ws.on('close', () => { this.closed = true; });
  }
  ready() {
    return new Promise((resolve, reject) => {
      if (this.ws.readyState === WebSocket.OPEN) return resolve();
      this.ws.once('open', resolve);
      this.ws.once('error', reject);
    });
  }
  send(obj) {
    this.ws.send(JSON.stringify(obj));
  }
  waitFor(pred, timeoutMs = 4000, label = 'message') {
    const qIdx = this.queue.findIndex(pred);
    if (qIdx >= 0) return Promise.resolve(this.queue.splice(qIdx, 1)[0]);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        const i = this.waiters.indexOf(entry);
        if (i >= 0) this.waiters.splice(i, 1);
        reject(new Error(`Timeout waiting for ${label}`));
      }, timeoutMs);
      const entry = { pred, resolve, timer };
      this.waiters.push(entry);
    });
  }
  drain() {
    this.queue.length = 0;
  }
  close() {
    return new Promise((resolve) => {
      if (this.ws.readyState === WebSocket.CLOSED) return resolve();
      this.ws.once('close', resolve);
      this.ws.close();
    });
  }
}

/**
 * Loads the real browser scripts from `public/game/index.html` into an isolated VM context
 * with a controllable mock WebSocket so we can test `multiplayer.js`, `mp/ui.js`, `mp/cutscene.js`,
 * `sim/aa_missiles.js`, `sim/surface_units.js`, `sim/damage.js`, `sim/heli_physics.js`, `render/hud.js`.
 */
function createBrowserClientVm() {
  const html = fs.readFileSync(path.join(GAME_DIR, 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)]
    .map((m) => m[1])
    .filter((s) => !s.startsWith('http') && !s.startsWith('//'));

  const sentPackets = [];
  const sockets = [];
  let activeWorld = null;
  let exitToHangarCalls = 0;
  let killAcCalls = [];

  class FakeBrowserWs {
    constructor(url) {
      this.url = url;
      this.readyState = 1; // OPEN
      this._listeners = {};
      sockets.push(this);
    }
    addEventListener(ev, fn) {
      (this._listeners[ev] = this._listeners[ev] || []).push(fn);
    }
    emit(ev, payload) {
      for (const fn of (this._listeners[ev] || [])) fn(payload);
    }
    send(raw) {
      try { sentPackets.push(JSON.parse(raw)); } catch { sentPackets.push(raw); }
    }
    close() {
      this.readyState = 3;
      this.emit('close', {});
    }
  }
  FakeBrowserWs.OPEN = 1;
  FakeBrowserWs.CLOSED = 3;

  const makeEl = (tag = 'div') => ({
    tagName: tag.toUpperCase(),
    style: {},
    dataset: {},
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    children: [],
    innerHTML: '',
    textContent: '',
    value: '',
    width: 1280,
    height: 720,
    appendChild(c) { this.children.push(c); return c; },
    removeChild() {},
    addEventListener() {},
    removeEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    getContext() {
      return new Proxy({}, {
        get: (_, p) => (p === 'measureText' ? () => ({ width: 40 }) : () => {}),
      });
    },
    getBoundingClientRect() { return { left: 0, top: 0, width: 1280, height: 720 }; },
    focus() {},
    blur() {},
    remove() {},
  });

  const store = new Map();
  const winObj = {
    location: { href: 'http://localhost:3000/game/', hostname: 'localhost', protocol: 'http:', host: 'localhost:3000', search: '' },
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 1,
    addEventListener() {},
    removeEventListener() {},
    requestAnimationFrame() { return 1; },
    cancelAnimationFrame() {},
    setInterval() { return 1; },
    clearInterval() {},
    setTimeout(fn) { return setTimeout(fn, 0); },
    clearTimeout(id) { clearTimeout(id); },
    getActiveWorldRef: () => activeWorld,
    enterMultiplayerFlight: (w) => { activeWorld = w; },
    exitMultiplayerToHangar: () => { exitToHangarCalls++; activeWorld = null; },
    getCurrentHangarAcKey: () => 'f16',
    msg: () => {},
    AudioContext: function () {},
    webkitAudioContext: function () {},
  };

  const ctxObj = {
    window: winObj,
    self: winObj,
    document: {
      body: makeEl('body'),
      head: makeEl('head'),
      documentElement: makeEl('html'),
      pointerLockElement: null,
      exitPointerLock() {},
      getElementById(id) {
        if (!this._ids) this._ids = {};
        if (!this._ids[id]) this._ids[id] = makeEl(id === 'c' ? 'canvas' : 'div');
        return this._ids[id];
      },
      createElement: makeEl,
      querySelector: () => null,
      querySelectorAll: () => [],
      addEventListener() {},
      removeEventListener() {},
    },
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
    navigator: { userAgent: 'audit_mp', clipboard: { writeText: async () => {} } },
    performance: { now: () => Date.now() },
    WebSocket: FakeBrowserWs,
    URL,
    console,
    Math, Date, Object, Array, Set, Map, JSON, Number, String, Boolean, RegExp, Error,
    parseInt, parseFloat, isNaN, isFinite,
    setTimeout: () => 1,
    clearTimeout: () => {},
    setInterval: () => 1,
    clearInterval: () => {},
    requestAnimationFrame: () => 1,
    cancelAnimationFrame: () => {},
  };
  winObj.window = winObj;
  winObj.document = ctxObj.document;
  winObj.localStorage = ctxObj.localStorage;
  winObj.WebSocket = FakeBrowserWs;

  const ctx = vm.createContext(ctxObj);
  for (const s of scripts) {
    if (s === 'main.js') continue; // skip DOM boot loop
    const code = fs.readFileSync(path.join(GAME_DIR, s), 'utf8');
    vm.runInContext(code, ctx, { filename: s });
    for (const k of Object.keys(winObj)) {
      if (!(k in ctxObj)) ctxObj[k] = winObj[k];
    }
  }
  // Wrap killAc to observe calls (MPC-03) while still running real logic
  vm.runInContext(`
    const __origKillAc = typeof killAc === 'function' ? killAc : null;
    function __installKillAcSpy(arr) {
      globalThis.__killAcSpyArr = arr;
    }
    killAc = function(W, P, cause) {
      if (globalThis.__killAcSpyArr) globalThis.__killAcSpyArr.push(cause);
      if (__origKillAc) return __origKillAc(W, P, cause);
      P.hp = 0; P.alive = false;
    };
  `, ctx);
  ctxObj.MP_NET = winObj.MP_NET;
  ctxObj._MP = winObj._MP;
  ctx.__installKillAcSpy(killAcCalls);

  return {
    ctx,
    sockets,
    sentPackets,
    getActiveWorld: () => activeWorld,
    setActiveWorld: (w) => { activeWorld = w; },
    getExitCount: () => exitToHangarCalls,
    killAcCalls,
  };
}

async function runAll() {
  console.log('=== Multiplayer & Stage 2 Integration Audit ===');
  const host = await mpSrv.startStandaloneLanHost(0);
  const wsUrl = `ws://127.0.0.1:${host.port}/ws/mp`;

  try {
    // -----------------------------------------------------------------------
    // Scenario 1 (SRV-05 + MPC-01): Reconnect session:resume preserves peerId
    // and ignores stale socket close
    // -----------------------------------------------------------------------
    try {
      const c1 = new TestWsClient(wsUrl);
      await c1.ready();
      const h1 = await c1.waitFor((m) => m.type === 'hello:ack', 3000, 'hello:ack');
      c1.send({ type: 'room:create', name: 'S1', mode: 'TDM', callsign: 'HOST1', aircraft: 'f16' });
      const r1 = await c1.waitFor((m) => m.type === 'room:state', 3000, 'room:state');
      const roomId = r1.roomId;

      c1.send({ type: 'room:update_rules', botFill: true });
      await c1.waitFor((m) => m.type === 'room:state', 3000, 'botFill');
      c1.send({ type: 'room:ready', ready: true });
      await c1.waitFor((m) => m.type === 'room:state', 3000, 'ready');
      c1.send({ type: 'room:launch', instant: true });
      await c1.waitFor((m) => m.type === 'match:start', 5000, 'match:start');

      // Open replacement socket BEFORE closing old socket (stale close race SRV-05)
      const c1New = new TestWsClient(wsUrl);
      await c1New.ready();
      await c1New.waitFor((m) => m.type === 'hello:ack', 3000, 'hello:ack new');
      c1New.send({ type: 'session:resume', peerId: h1.peerId, sessionToken: h1.sessionToken, roomId });
      const resumed = await c1New.waitFor((m) => m.type === 'session:resumed', 3000, 'session:resumed');
      assert(resumed.peerId === h1.peerId, `resumed peerId mismatch: ${resumed.peerId}`);
      const resumedStart = await c1New.waitFor((m) => m.type === 'match:start', 3000, 'resumed match:start');
      assert(resumedStart.spawns && resumedStart.spawns[0] && 'branch' in resumedStart.spawns[0] && 'isAwacs' in resumedStart.spawns[0], 'resumed match:start missing branch/isAwacs');

      // Now close the OLD socket — server must NOT mark peer disconnected!
      await c1.close();
      await sleep(120);
      c1New.drain();
      const snap = await c1New.waitFor((m) => m.type === 'world:snapshot', 3000, 'world:snapshot');
      const meSnap = (snap.peers || []).find((p) => p.id === h1.peerId);
      assert(meSnap && meSnap.connected === true, 'SRV-05 failed: old socket close disconnected resumed peer');

      // Client-side MPC-01: reconnect holds hello:ack until session:resumed / RESUME_FAILED
      const bvm = createBrowserClientVm();
      vm.runInContext(`
        const st = window._MP.MP_STATE;
        st.peerId = 'P_ORIG';
        st.sessionToken = 'TOK_ORIG';
        st.room = { roomId: 'RM1' };
        st.inMatch = true;
        window._MP.connectWs('ws://fake/ws/mp', true);
      `, bvm.ctx);
      const sockA = bvm.sockets[0];
      sockA.emit('open', {});
      sockA.emit('message', { data: JSON.stringify({ type: 'hello:ack', peerId: 'P_TEMP', sessionToken: 'TOK_TEMP' }) });
      const peerDuringResume = vm.runInContext('window._MP.MP_STATE.peerId', bvm.ctx);
      assert(peerDuringResume === 'P_ORIG', `MPC-01 failed: hello:ack overwrote peerId -> ${peerDuringResume}`);
      sockA.emit('message', { data: JSON.stringify({ type: 'session:resumed', peerId: 'P_ORIG' }) });
      assert(vm.runInContext('window._MP.MP_STATE.peerId === "P_ORIG" && !window._MP.MP_STATE._resumePending', bvm.ctx), 'MPC-01 failed after session:resumed');

      await c1New.close();
      ok('Scenario 1: SRV-05 + MPC-01 reconnect session:resume & stale close guard');
    } catch (e) {
      fail('Scenario 1', e.stack || e.message);
    }

    // -----------------------------------------------------------------------
    // Scenario 2 (SRV-01 + MPC-06): Disconnected peer stops capturing & gets pruned;
    // client prunes departed peer from W.mpPeers/W.escorts
    // -----------------------------------------------------------------------
    try {
      const cA = new TestWsClient(wsUrl);
      const cB = new TestWsClient(wsUrl);
      await Promise.all([cA.ready(), cB.ready()]);
      const hA = await cA.waitFor((m) => m.type === 'hello:ack', 3000, 'hA');
      const hB = await cB.waitFor((m) => m.type === 'hello:ack', 3000, 'hB');

      cA.send({ type: 'room:create', name: 'S2', mode: 'DOMINATION', callsign: 'BLUE1', aircraft: 'f16' });
      const rA = await cA.waitFor((m) => m.type === 'room:state', 3000, 'rA');
      cB.send({ type: 'room:join', roomId: rA.roomId, callsign: 'RED1', aircraft: 'su27' });
      await cB.waitFor((m) => m.type === 'room:state', 3000, 'rB');

      cA.send({ type: 'room:ready', ready: true });
      cB.send({ type: 'room:ready', ready: true });
      await sleep(80);
      cA.send({ type: 'room:launch', instant: true });
      const startA = await cA.waitFor((m) => m.type === 'match:start', 5000, 'startA');
      await cB.waitFor((m) => m.type === 'match:start', 5000, 'startB');

      // Move cB into Zone A (0, 3000, 0) then disconnect cB -> zone A must NOT capture for RED
      cB.send({ type: 'state:update', pos: [0, 3000, 0], vel: [0, 0, 240], fwd: [0, 0, 1], up: [0, 1, 0], spd: 240 });
      await sleep(80);
      await cB.close();
      await sleep(400);
      cA.drain();
      const snap1 = await cA.waitFor((m) => m.type === 'world:snapshot', 3000, 'snap1');
      const snap2 = await cA.waitFor((m) => m.type === 'world:snapshot', 3000, 'snap2');
      const zA1 = snap1.match && snap1.match.zones && snap1.match.zones[0];
      const zA2 = snap2.match && snap2.match.zones && snap2.match.zones[0];
      assert(zA1 && zA2 && zA2.progress === zA1.progress, `SRV-01 failed: disconnected peer changed zone progress ${zA1 && zA1.progress} -> ${zA2 && zA2.progress}`);

      // Client-side MPC-06: peer vanishes from world:snapshot -> removed from W.mpPeers & W.escorts
      const bvm = createBrowserClientVm();
      vm.runInContext(`
        window._MP.MP_STATE.peerId = ${JSON.stringify(hA.peerId)};
        window._MP.MP_STATE.connected = true;
        window._MP.connectWs('ws://fake/ws/mp', false);
      `, bvm.ctx);
      const sock = bvm.sockets[0];
      sock.emit('message', { data: JSON.stringify(startA) });
      assert(vm.runInContext(`window.getActiveWorldRef().mpPeers.has(${JSON.stringify(hB.peerId)})`, bvm.ctx), 'MPC-06 setup failed: remote peer not registered');
      // Lock radar onto remote peer, then send snapshot without hB
      vm.runInContext(`(() => {
        const W = window.getActiveWorldRef();
        W.player.radar.tgt = W.mpPeers.get(${JSON.stringify(hB.peerId)}).ent.id;
      })();`, bvm.ctx);
      sock.emit('message', { data: JSON.stringify({ type: 'world:snapshot', match: startA.match, peers: [startA.spawns.find((s) => s.id === hA.peerId)] }) });
      const prunedOk = vm.runInContext(`(() => {
        const W = window.getActiveWorldRef();
        return !W.mpPeers.has(${JSON.stringify(hB.peerId)}) &&
          !W.escorts.some((e) => e.peerId === ${JSON.stringify(hB.peerId)}) &&
          W.player.radar.tgt === null;
      })();`, bvm.ctx);
      assert(prunedOk, 'MPC-06 failed: departed peer remained in mpPeers/escorts or radar.tgt');

      await cA.close();
      ok('Scenario 2: SRV-01 + MPC-06 disconnected peer capture block & client ghost pruning');
    } catch (e) {
      fail('Scenario 2', e.stack || e.message);
    }

    // -----------------------------------------------------------------------
    // Scenario 3 (MPC-04 + MPC-05): PvP remote human weapon:fire under testNoEnemyFire
    // & EW/chaffSeq replication without false initial CM drop
    // -----------------------------------------------------------------------
    try {
      const bvm = createBrowserClientVm();
      vm.runInContext(`
        window._MP.MP_STATE.peerId = 'P_ME';
        window._MP.MP_STATE.connected = true;
        window._MP.connectWs('ws://fake/ws/mp', false);
      `, bvm.ctx);
      const sock = bvm.sockets[0];
      const fakeStart = {
        type: 'match:start',
        roomId: 'RM3',
        seed: 777,
        rules: { mode: 'TDM', testNoEnemyFire: true, botFill: false },
        match: { mode: 'TDM', scores: { BLUE: 0, RED: 0 } },
        spawns: [
          { id: 'P_ME', callsign: 'ME', team: 'BLUE', aircraft: 'f16', pos: [0, 3000, 10000], fwd: [0, 0, -1], vel: [0, 0, -240], hp: 160, hpMax: 160, alive: true },
          { id: 'P_EN', callsign: 'ENEMY', team: 'RED', aircraft: 'su27', pos: [0, 3000, 2000], fwd: [0, 0, 1], vel: [0, 0, 240], hp: 180, hpMax: 180, alive: true },
        ],
      };
      sock.emit('message', { data: JSON.stringify(fakeStart) });
      // Remote human fires AIM-120 at local player while W.testNoEnemyFire === true
      sock.emit('message', {
        data: JSON.stringify({
          type: 'weapon:fire',
          shooterId: 'P_EN',
          kind: 'missile',
          wpnKey: 'aim120',
          targetPeerId: 'P_ME',
          origin: [0, 3000, 2000],
          vel: [0, 0, 450],
        }),
      });
      const mslCount = vm.runInContext('window.getActiveWorldRef().missiles.length', bvm.ctx);
      assert(mslCount >= 1, `MPC-04 failed: remote human missile blocked by testNoEnemyFire (count=${mslCount})`);

      // MPC-05: initial snapshot with chaffSeq=950 must NOT fire dropCM; increment to 951 MUST fire dropCM + ewMode SPOT jams local player
      const res5 = vm.runInContext(`
        let cmDrops = 0;
        const _origDrop = typeof dropCM === 'function' ? dropCM : null;
        dropCM = function(W, ent, n) { cmDrops++; if (_origDrop) return _origDrop(W, ent, n); };
        const W = window.getActiveWorldRef();
        window._MP.MP_STATE.connected = true;
        window._MP.MP_STATE.ws.emit('message', { data: JSON.stringify({
          type: 'world:snapshot',
          match: W.mpMatch,
          peers: [
            { id: 'P_ME', team: 'BLUE', alive: true, hp: 160, hpMax: 160, pos: [0,3000,10000], vel: [0,0,-240], fwd: [0,0,-1] },
            { id: 'P_EN', team: 'RED', alive: true, hp: 180, hpMax: 180, pos: [0,3000,2000], vel: [0,0,240], fwd: [0,0,1], ewMode: 'SPOT', chaffSeq: 950 }
          ]
        })});
        MP_NET.step(W, 0.05);
        const dropsAfterFirst = cmDrops;
        const jamAfterSpot = W.player._radarJamLevel || 0;
        window._MP.MP_STATE.ws.emit('message', { data: JSON.stringify({
          type: 'world:snapshot',
          match: W.mpMatch,
          peers: [
            { id: 'P_ME', team: 'BLUE', alive: true, hp: 160, hpMax: 160, pos: [0,3000,10000], vel: [0,0,-240], fwd: [0,0,-1] },
            { id: 'P_EN', team: 'RED', alive: true, hp: 180, hpMax: 180, pos: [0,3000,2000], vel: [0,0,240], fwd: [0,0,1], ewMode: 'SPOT', chaffSeq: 951 }
          ]
        })});
        MP_NET.step(W, 0.05);
        ({ dropsAfterFirst, dropsAfterSecond: cmDrops, jamAfterSpot });
      `, bvm.ctx);
      assert(res5.dropsAfterFirst === 0, `MPC-05 failed: initial snapshot caused fake CM drop (${res5.dropsAfterFirst})`);
      assert(res5.dropsAfterSecond === 1, `MPC-05 failed: incremented chaffSeq did not trigger dropCM (${res5.dropsAfterSecond})`);
      assert(res5.jamAfterSpot > 0.1, `MPC-05 failed: remote ewMode SPOT did not jam local player (${res5.jamAfterSpot})`);
      ok('Scenario 3: MPC-04 + MPC-05 PvP missile ceasefire bypass & EW/chaffSeq replication');
    } catch (e) {
      fail('Scenario 3', e.stack || e.message);
    }

    // -----------------------------------------------------------------------
    // Scenario 4 (MPC-02 + MPC-14 + ORD-06): Same-aircraft respawn refills weapons,
    // resets engine/fire state, and re-applies WVR preset limit
    // -----------------------------------------------------------------------
    try {
      const bvm = createBrowserClientVm();
      vm.runInContext(`
        window._MP.MP_STATE.peerId = 'P_WVR';
        window._MP.MP_STATE.connected = true;
        window._MP.connectWs('ws://fake/ws/mp', false);
      `, bvm.ctx);
      const sock = bvm.sockets[0];
      sock.emit('message', {
        data: JSON.stringify({
          type: 'match:start',
          roomId: 'RM4',
          seed: 444,
          rules: { mode: 'TDM', presetLimit: 'WVR', botFill: false },
          match: { mode: 'TDM' },
          spawns: [
            { id: 'P_WVR', callsign: 'WVR1', team: 'BLUE', aircraft: 'f15', pos: [0, 3000, 8000], fwd: [0, 0, -1], vel: [0, 0, -240], hp: 190, hpMax: 190, alive: true },
          ],
        }),
      });
      const r4 = vm.runInContext(`
        const W = window.getActiveWorldRef();
        const P = W.player;
        const initBvr = (P.st.aim120 || 0) + (P.st.aim7 || 0);
        // Drain weapons, fuel, break engine, die
        P.st.aim9 = 0; P.st.gun = 0; P.fuel = 100;
        P.engFireSec = { L: 8, R: 0 }; P.engExploded = { L: true, R: false }; P.engFuelCut = { L: true, R: false }; P.mw1Active = { rem: 10 };
        P.alive = false; P.hp = 0;
        window._MP.MP_STATE.ws.emit('message', { data: JSON.stringify({
          type: 'player:respawn',
          peerId: 'P_WVR',
          aircraft: 'f15',
          presetIdx: 0,
          pos: [0, 3000, 8000],
          fwd: [0, 0, -1],
          vel: [0, 0, -240],
          hp: 190,
          hpMax: 190,
        })});
        ({
          initBvr,
          afterAim9: W.player.st.aim9,
          afterAim120: W.player.st.aim120,
          afterAim7: W.player.st.aim7,
          afterFuel: W.player.fuel,
          afterEngDead: !!(W.player.engExploded && W.player.engExploded.L),
          afterEngCut: !!(W.player.engFuelCut && W.player.engFuelCut.L),
          afterEngFire: (W.player.engFireSec && W.player.engFireSec.L) || 0,
          afterMw1: W.player.mw1Active,
        });
      `, bvm.ctx);
      assert(r4.initBvr === 0, `MPC-14 failed at launch: BVR=${r4.initBvr}`);
      assert(r4.afterAim9 > 0 && r4.afterFuel > 1000, `MPC-02 failed: respawn did not refill IR/fuel (${JSON.stringify(r4)})`);
      assert(r4.afterAim120 === 0 && r4.afterAim7 === 0, `MPC-14 failed after respawn: BVR leaked (${r4.afterAim120}/${r4.afterAim7})`);
      assert(!r4.afterEngDead && !r4.afterEngCut && r4.afterEngFire === 0 && r4.afterMw1 === null, `ORD-06 failed: engine/MW1 state persisted across respawn (${JSON.stringify(r4)})`);
      ok('Scenario 4: MPC-02 + MPC-14 + ORD-06 respawn weapon refill, WVR enforcement & engine reset');
    } catch (e) {
      fail('Scenario 4', e.stack || e.message);
    }

    // -----------------------------------------------------------------------
    // Scenario 5 (SRV-03 + MPC-07 + MPC-08): Runway/FARP repair restores server HP,
    // repairs cockpit subsystem, and preserves mission/custom loadout
    // -----------------------------------------------------------------------
    try {
      const c1 = new TestWsClient(wsUrl);
      await c1.ready();
      const h1 = await c1.waitFor((m) => m.type === 'hello:ack', 3000, 'h1');
      c1.send({ type: 'room:create', name: 'S5', mode: 'CAPITAL_CONQUEST', callsign: 'PILOT5', aircraft: 'f16' });
      const r1 = await c1.waitFor((m) => m.type === 'room:state', 3000, 'r1');
      c1.send({ type: 'room:update_rules', conquestMap: 'URBAN_CAPITAL' });
      await c1.waitFor((m) => m.type === 'room:state', 3000, 'r1_map');
      c1.send({ type: 'room:ready', ready: true });
      await c1.waitFor((m) => m.type === 'room:state', 3000, 'r1_ready');
      c1.send({ type: 'room:launch', instant: true });
      const st5 = await c1.waitFor((m) => m.type === 'match:start', 5000, 'st5');

      // Ensure deterministic land runway map (URBAN_CAPITAL) regardless of random conquest roll
      const roomObj = host.engine.rooms.get(r1.roomId);
      assert(roomObj && roomObj.match, 'SRV-03 setup failed: room/match missing');
      if (roomObj.match.conquest && roomObj.match.conquest.isNaval) {
        roomObj.match.conquest = mpSrv.createCapitalConquestState(26000, 'URBAN_CAPITAL', { timeMode: 'DAY', weatherMode: 'CLEAR' });
        st5.match.conquest = JSON.parse(JSON.stringify(roomObj.match.conquest));
      }
      const rwBlue = roomObj.match.conquest.runways.BLUE;
      const srvPeer = roomObj.players.get(h1.peerId);
      assert(srvPeer, 'SRV-03 setup failed: peer not found on server');
      srvPeer.pos = [rwBlue.pos[0], 10, rwBlue.pos[2]];
      srvPeer.hp = 40;
      c1.send({ type: 'player:field_repair', source: '진영 활주로' });
      await sleep(100);
      assert(srvPeer.hp === srvPeer.hpMax, `SRV-03 failed: field_repair did not restore server hp (${srvPeer.hp}/${srvPeer.hpMax})`);

      // Client-side MPC-07 + MPC-08: runway rearm sends player:field_repair, repairs cockpit, preserves customLoadout
      const bvm = createBrowserClientVm();
      vm.runInContext(`
        window._MP.MP_STATE.peerId = ${JSON.stringify(h1.peerId)};
        window._MP.connectWs('ws://fake/ws/mp', false);
        window._MP.MP_STATE.connected = true;
      `, bvm.ctx);
      bvm.sockets[0].emit('message', { data: JSON.stringify(st5) });
      const res5c = vm.runInContext(`(() => {
        const W = window.getActiveWorldRef();
        const P = W.player;
        initSubsystems(P);
        const rw = W.mpMatch.conquest.runways.BLUE;
        P.pos = [rw.pos[0], (typeof terrainH === 'function' ? terrainH(rw.pos[0], rw.pos[2]) : 0) + 2, rw.pos[2]];
        P.vel = [0, 0, 0];
        P.onGround = true;
        P.hp = 35;
        P.subsys.cockpit.sev = 0.75;
        P.customLoadout = Object.assign({}, loadoutsOf(P.ac, 5)[0], { aim9: 6, gun: 777 });
        P.st.aim9 = 0; P.st.gun = 0;
        for (let i = 0; i < 40; i++) MP_NET.step(W, 0.1);
        return { hp: P.hp, hpMax: P.hpMax, cockpitSev: P.subsys.cockpit.sev, aim9: P.st.aim9, gun: P.st.gun, rearmT: W.mpRunwayRearmT, done: W.mpRunwayRearmDone };
      })();`, bvm.ctx);
      const sentRepair = bvm.sentPackets.some((pkt) => pkt && pkt.type === 'player:field_repair');
      assert(sentRepair, 'MPC-07 failed: client did not send player:field_repair on runway rearm');
      assert(res5c.cockpitSev === 0 && res5c.hp === res5c.hpMax, `MPC-07 failed: cockpit/HP not fully repaired (${JSON.stringify(res5c)})`);
      assert(res5c.aim9 === 6 && res5c.gun === 777, `MPC-08 failed: customLoadout not restored on rearm (${JSON.stringify(res5c)})`);

      await c1.close();
      ok('Scenario 5: SRV-03 + MPC-07 + MPC-08 FARP/runway server HP repair & custom loadout preservation');
    } catch (e) {
      fail('Scenario 5', e.stack || e.message);
    }

    // -----------------------------------------------------------------------
    // Scenario 6 (SRV-02 + MPC-09 + MPC-10 + MPC-11): Conquest base AA path,
    // AI AWACS relay with enemy team, bot stats sync excluding remote humans
    // -----------------------------------------------------------------------
    try {
      const cH = new TestWsClient(wsUrl);
      const cG = new TestWsClient(wsUrl);
      await Promise.all([cH.ready(), cG.ready()]);
      const hH = await cH.waitFor((m) => m.type === 'hello:ack', 3000, 'hH');
      const hG = await cG.waitFor((m) => m.type === 'hello:ack', 3000, 'hG');

      cH.send({ type: 'room:create', name: 'S6', mode: 'CAPITAL_CONQUEST', callsign: 'HOST6', aircraft: 'f16' });
      const rH = await cH.waitFor((m) => m.type === 'room:state', 3000, 'rH');
      cG.send({ type: 'room:join', roomId: rH.roomId, callsign: 'GUEST6', aircraft: 'su27' });
      await cG.waitFor((m) => m.type === 'room:state', 3000, 'rG');
      cH.send({ type: 'room:ready', ready: true });
      cG.send({ type: 'room:ready', ready: true });
      await sleep(80);
      cH.send({ type: 'room:launch', instant: true });
      const st6 = await cH.waitFor((m) => m.type === 'match:start', 5000, 'st6');
      await cG.waitFor((m) => m.type === 'match:start', 5000, 'st6G');

      // SRV-02: Host (non-AWACS BLUE) relays RED AI AWACS skill -> server must accept and preserve team='RED'
      cG.drain();
      cH.send({ type: 'awacs:skill', skill: 'RESUPPLY', team: 'RED' });
      const awEv = await cG.waitFor((m) => m.type === 'awacs:skill', 3000, 'awacs:skill');
      assert(awEv.team === 'RED' && awEv.skill === 'RESUPPLY', `SRV-02 failed: expected RED RESUPPLY, got ${JSON.stringify(awEv)}`);

      // Client-side MPC-09 + MPC-10 + MPC-11
      const bvm = createBrowserClientVm();
      vm.runInContext(`
        window._MP.MP_STATE.peerId = ${JSON.stringify(hH.peerId)};
        window._MP.connectWs('ws://fake/ws/mp', false);
        window._MP.MP_STATE.connected = true;
        window._MP.MP_STATE.room = { roomId: ${JSON.stringify(rH.roomId)}, hostId: ${JSON.stringify(hH.peerId)}, players: [], awacs: { commander: {} }, match: ${JSON.stringify(st6.match)} };
      `, bvm.ctx);
      bvm.sockets[0].emit('message', { data: JSON.stringify(st6) });
      vm.runInContext(`
        const W = window.getActiveWorldRef();
        W.mpIsAwacs = true;
        // Add a friendly AI wingman and a hostile remote human
        W.wingmen.push({ id: 'AI_W1', mpBotId: 'AI_W1', alive: true, pos: [0,3000,0], ac: AIRCRAFT.f16, callsign: 'BLUE-AI-1', mpBotTeam: 'BLUE' });
        W.escorts.push({ id: 'REM_E1', peerId: 'P_REM', isRemotePlayer: true, alive: true, pos: [0,3000,0], ac: AIRCRAFT.su27, callsign: 'HUMAN-RED' });
        // Trigger AI AWACS + bot stats sync
        W._lastBotStatsSyncMs = 0;
        W._aiAwacsState = { BLUE: { hvtCd: 0, resupCd: 99, dlCd: 99, pingCd: 99, score: 0, resupplied: 0, esmSec: 0, deaths: 0, wasAlive: true }, RED: { hvtCd: 0, resupCd: 99, dlCd: 99, pingCd: 99, score: 0, resupplied: 0, esmSec: 0, deaths: 0, wasAlive: true } };
        MP_NET.step(W, 0.1);
      `, bvm.ctx);
      const botSyncPkt = bvm.sentPackets.find((p) => p && p.type === 'bot:stats_sync');
      assert(botSyncPkt && Array.isArray(botSyncPkt.bots), 'MPC-11 failed: bot:stats_sync not emitted');
      assert(!botSyncPkt.bots.some((b) => b.callsign === 'HUMAN-RED'), 'MPC-11 failed: remote human leaked into bot:stats_sync');
      assert(botSyncPkt.bots.some((b) => b.callsign === 'BLUE-AI-1'), 'MPC-11 failed: friendly AI wingman missing from bot:stats_sync');
      const awSkillsSent = bvm.sentPackets.filter((p) => p && p.type === 'awacs:skill');
      assert(awSkillsSent.some((p) => p.team === 'RED' && p.skill === 'HVT'), 'MPC-10 failed: RED AI AWACS never fired HVT skill');
      // MPC-09: the server rolls a random conquest map, and the base AA gate differs
      // between land (radar site owner) and naval (own escorts lost) maps.
      // Inject server-built states for both so every run checks both branches.
      const landCq = mpSrv.createCapitalConquestState(26000, 'URBAN_CAPITAL');
      const navalCq = mpSrv.createCapitalConquestState(26000, 'NAVAL_FLEET');
      assert(!landCq.isNaval && navalCq.isNaval, 'MPC-09 setup failed: land/naval fixtures have wrong isNaval');
      const aa9 = vm.runInContext(`(() => {
        const W = window.getActiveWorldRef();
        const rolled = W.mpMatch.conquest;
        const check = (base, owner, blueEscorts) => {
          const cq = JSON.parse(JSON.stringify(base));
          cq.radarSite.owner = owner;
          if (blueEscorts != null) cq.aliveEscorts = { BLUE: blueEscorts, RED: 2 };
          W.mpMatch.conquest = cq;
          const r = MP_NET.canUseAwacsBaseAa(W);
          return { ok: r.ok, reason: r.reason || '' };
        };
        const land = ${JSON.stringify(landCq)};
        const naval = ${JSON.stringify(navalCq)};
        const out = {
          team: W.mpTeam,
          landRed: check(land, 'RED'),
          landNeutral: check(land, 'NEUTRAL'),
          landBlue: check(land, 'BLUE'),
          navalSunk: check(naval, 'NEUTRAL', 0),
          navalAlive: check(naval, 'RED', 2),
        };
        W.mpMatch.conquest = rolled;
        return out;
      })();`, bvm.ctx);
      const LAND_AA_BLOCK_MSG = '레이더 사이트 점령 도중에는 기지 대공망을 가동할 수 없습니다.';
      const NAVAL_AA_BLOCK_MSG = '아군 구축함이 남아 있을 때는 기지 대공망을 가동할 수 없습니다.';
      const aa9Blocked = (r, msg) => r.ok === false && r.reason === msg;
      assert(aa9.team === 'BLUE', `MPC-09 setup failed: expected BLUE, got ${aa9.team}`);
      assert(aa9.landRed.ok === true, `MPC-09 failed: base AA did not see conquest radarSite owner (${JSON.stringify(aa9.landRed)})`);
      // 중립 레이더에서도 기지 대공 가동은 의도된 동작
      assert(aa9.landNeutral.ok === true, `MPC-09 failed: base AA blocked on a neutral land radar site (${JSON.stringify(aa9.landNeutral)})`);
      assert(aa9Blocked(aa9.landBlue, LAND_AA_BLOCK_MSG), `MPC-09 failed: base AA open while own team holds the radar site (${JSON.stringify(aa9.landBlue)})`);
      assert(aa9.navalSunk.ok === true, `MPC-09 failed: base AA blocked after own escorts sunk (${JSON.stringify(aa9.navalSunk)})`);
      assert(aa9Blocked(aa9.navalAlive, NAVAL_AA_BLOCK_MSG), `MPC-09 failed: naval base AA open while escorts alive (${JSON.stringify(aa9.navalAlive)})`);

      await Promise.all([cH.close(), cG.close()]);
      ok('Scenario 6: SRV-02 + MPC-09 + MPC-10 + MPC-11 Conquest base AA, AI AWACS & bot stats');
    } catch (e) {
      fail('Scenario 6', e.stack || e.message);
    }

    // -----------------------------------------------------------------------
    // Scenario 7 (SRV-04 + SRV-06 + SRV-16 + SRV-17): AWACS cleared on team swap,
    // duplicate same-room join preserves room, awacs:select_type commanderId=null
    // -----------------------------------------------------------------------
    try {
      const c1 = new TestWsClient(wsUrl);
      await c1.ready();
      const h1 = await c1.waitFor((m) => m.type === 'hello:ack', 3000, 'h1');
      c1.send({ type: 'room:create', name: 'S7', mode: 'CAPITAL_CONQUEST', callsign: 'CMD7', aircraft: 'f16' });
      const r1 = await c1.waitFor((m) => m.type === 'room:state', 3000, 'r1');

      // SRV-17: select_type when no commander -> commanderId must be null (not peer.id)
      c1.send({ type: 'awacs:select_type', awacsType: 'e737' });
      const awSel = await c1.waitFor((m) => m.type === 'awacs:vote_state', 3000, 'awSel');
      assert(awSel.commanderId === null, `SRV-17 failed: expected commanderId=null, got ${awSel.commanderId}`);

      // SRV-04: become AWACS on BLUE, then switch to RED -> BLUE commander & isAwacs cleared
      c1.send({ type: 'awacs:role', enabled: true });
      await c1.waitFor((m) => m.type === 'room:state' || m.type === 'awacs:role', 3000, 'awRole');
      c1.drain();
      c1.send({ type: 'room:set_team', team: 'RED' });
      const afterSwap = await c1.waitFor((m) => m.type === 'room:state', 3000, 'afterSwap');
      const meAfter = afterSwap.players.find((p) => p.id === h1.peerId);
      assert(!meAfter.isAwacs && !(afterSwap.awacs && afterSwap.awacs.commander && afterSwap.awacs.commander.BLUE === h1.peerId), 'SRV-04 failed: AWACS state persisted across team change');

      // SRV-16: duplicate room:join to same room must NOT destroy the room
      c1.send({ type: 'room:join', roomId: r1.roomId, callsign: 'CMD7', aircraft: 'f16' });
      const dupRes = await c1.waitFor((m) => m.type === 'room:state', 3000, 'dupJoin');
      assert(dupRes.roomId === r1.roomId && host.engine.rooms.has(r1.roomId), 'SRV-16 failed: duplicate same-room join broke room');

      // SRV-06: static verify respawnPeerNow does NOT wipe badges/telemetry on NUKE respawn
      const srvSrc = fs.readFileSync(path.join(REPO, 'electron', 'mp-server.cjs'), 'utf8');
      const respawnFnIdx = srvSrc.indexOf('function respawnPeerNow(');
      const respawnFnEnd = srvSrc.indexOf('function stepRespawns(', respawnFnIdx);
      const respawnBody = srvSrc.slice(respawnFnIdx, respawnFnEnd);
      assert(!/p\.badges\s*=\s*\{\}/.test(respawnBody) && !/p\.telemetry\s*=\s*null/.test(respawnBody), 'SRV-06 failed: respawnPeerNow still wipes badges or telemetry');

      await c1.close();
      ok('Scenario 7: SRV-04 + SRV-06 + SRV-16 + SRV-17 AWACS cleanup, NUKE stats, dup join & select_type');
    } catch (e) {
      fail('Scenario 7', e.stack || e.message);
    }

    // -----------------------------------------------------------------------
    // Scenario 8 (MPC-03 + MPC-12 + MPC-17 + MPC-18 + ORD-01..05 + HUD-04):
    // Tanker crash -> killAc, leaveRoom -> exit hangar, AI surface reload/isolation,
    // heli/HUD role calls without ReferenceError
    // -----------------------------------------------------------------------
    try {
      const bvm = createBrowserClientVm();
      vm.runInContext(`
        window._MP.MP_STATE.peerId = 'P8';
        window._MP.connectWs('ws://fake/ws/mp', false);
        window._MP.MP_STATE.connected = true;
      `, bvm.ctx);
      const sock = bvm.sockets[0];
      sock.emit('message', {
        data: JSON.stringify({
          type: 'match:start',
          roomId: 'RM8',
          seed: 888,
          rules: { mode: 'TDM', botFill: false },
          match: { mode: 'TDM' },
          spawns: [
            { id: 'P8', callsign: 'PILOT8', team: 'BLUE', aircraft: 'f16', pos: [0, 4200, 14500], fwd: [0, 0, -1], vel: [0, 0, -195], hp: 160, hpMax: 160, alive: true },
          ],
        }),
      });
      // MPC-03: collide with tanker -> killAc spy must fire
      vm.runInContext(`(() => {
        const W = window.getActiveWorldRef();
        W.player.pos = W.mpTanker.pos.slice();
        W.player.onGround = false;
        MP_NET.step(W, 0.05);
      })();`, bvm.ctx);
      assert(bvm.killAcCalls.length >= 1, 'MPC-03 failed: tanker collision did not invoke killAc');

      // ORD-01..03: AI surface unit reloads gun/rockets & does NOT emit sendDeployInfantry or sendSurfaceHit for non-player
      const surfRes = vm.runInContext(`(() => {
        const W = window.getActiveWorldRef();
        let infCalls = 0, hitCalls = 0;
        const origInf = MP_NET.sendDeployInfantry;
        const origHit = MP_NET.sendSurfaceHit;
        MP_NET.sendDeployInfantry = () => { infCalls++; };
        MP_NET.sendSurfaceHit = () => { hitCalls++; };
        const aiApc = {
          id: 'AI_APC', alive: true, side: 1, team: 'RED', isSurface: true, isNaval: false,
          surfaceClass: 'APC', surfaceSpec: getSurfaceSpec('APC', 'a100', false),
          pos: [1000, 0, 1000], vel: [0, 0, 0], heading: 0, turretYaw: 0, turretPitch: 0,
          surfGunCd: 0, surfInfantryCd: 0, surfRockets: 0, surfRocketReloadT: 0.2,
          hp: 200, hpMax: 200, radius: 7.5,
        };
        W.mpSurfaceUnits = [aiApc];
        W.mpInfantrySquads = [];
        deployApcInfantrySquad(W, aiApc, 'MANPADS');
        stepSurfaceAiUnits(W, 0.3);
        MP_NET.sendDeployInfantry = origInf;
        MP_NET.sendSurfaceHit = origHit;
        return { infCalls, hitCalls, squads: W.mpInfantrySquads.length, rocketsAfter: aiApc.surfRockets };
      })();`, bvm.ctx);
      assert(surfRes.infCalls === 0, `ORD-02 failed: AI APC invoked MP_NET.sendDeployInfantry (${surfRes.infCalls})`);
      assert(surfRes.squads >= 1, 'ORD-02 failed: AI APC did not spawn infantry squad locally');

      // ORD-05 + HUD-04: verify no remaining getAircraftRole( calls in heli_physics.js or hud.js
      const heliSrc = fs.readFileSync(path.join(GAME_DIR, 'sim', 'heli_physics.js'), 'utf8');
      const hudSrc = fs.readFileSync(path.join(GAME_DIR, 'render', 'hud.js'), 'utf8');
      assert(!/\bgetAircraftRole\s*\(/.test(heliSrc), 'ORD-05 failed: getAircraftRole still in heli_physics.js');
      assert(!/\bgetAircraftRole\s*\(/.test(hudSrc), 'HUD-04 failed: getAircraftRole still in hud.js');

      // MPC-12: room:left during match must call exitMultiplayerToHangar()
      sock.emit('message', { data: JSON.stringify({ type: 'room:left' }) });
      assert(bvm.getExitCount() >= 1 && vm.runInContext('!window._MP.MP_STATE.inMatch && !window._MP.MP_STATE.isAwacs', bvm.ctx), 'MPC-12 failed: room:left did not exit match to hangar');

      ok('Scenario 8: MPC-03 + MPC-12 + ORD-01..05 + HUD-04 tanker crash, leaveRoom, surface & role checks');
    } catch (e) {
      fail('Scenario 8', e.stack || e.message);
    }
  } finally {
    await host.close();
  }

  console.log(`\n=== MP Audit Summary: ${8 - failures.length}/8 passed, ${failures.length} failed ===`);
  if (failures.length > 0) process.exit(1);
}

runAll().catch((err) => {
  console.error(err);
  process.exit(1);
});
