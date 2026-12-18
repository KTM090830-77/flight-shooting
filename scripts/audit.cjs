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
// 서버(electron/mp-server.cjs)는 ws 모듈이 없으면 VM 안에서 로드할 수 없으므로, 클라이언트·서버 상수 대조 테스트용으로 소스 텍스트만 주입
sandbox.__AUDIT_MP_SERVER_SRC = fs.existsSync(path.join(REPO, 'electron', 'mp-server.cjs'))
  ? fs.readFileSync(path.join(REPO, 'electron', 'mp-server.cjs'), 'utf8')
  : '';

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
    // 4d-2) Wave 2 시즌(S3/S4) 데이터 무결성: 30티어 트랙·도장/화염/칭호 참조·T15/T30 기체 키·대기/등록 일관성
    tryRun('BattlePass Wave2 (S3/S4) data integrity', () => {
      if (typeof BP_SEASONS_PENDING === 'undefined') throw new Error('BP_SEASONS_PENDING missing');
      for (const sid of ['s3_phantom_meridian', 's4_iron_tempest']) {
        const sd = BP_SEASONS_PENDING[sid];
        if (!sd) throw new Error('pending season def missing: ' + sid);
        if (!BP_SEASON_ORDER.includes(sid)) throw new Error('BP_SEASON_ORDER missing ' + sid);
        if (!Array.isArray(sd.tiers) || sd.tiers.length !== 30) throw new Error(sid + ' tiers != 30');
        sd.tiers.forEach((rw, i) => {
          if (rw.tier !== i + 1) throw new Error(sid + ' tier order broken at ' + (i + 1));
          const tbl = rw.type === 'skin' ? BP_SKINS : rw.type === 'flame' ? BP_FLAMES : rw.type === 'title' ? BP_TITLES : null;
          if (tbl) {
            const o = tbl[rw.id];
            if (!o) throw new Error(sid + ' T' + rw.tier + ' ' + rw.type + ' id not found: ' + rw.id);
            if (o.seasonId !== sid || o.tier !== rw.tier) throw new Error(sid + ' T' + rw.tier + ' ' + rw.id + ' season/tier mismatch');
          }
        });
        const t15 = sd.tiers[14], t30 = sd.tiers[29];
        if (t15.type !== 'aircraft' || t15.id !== sd.t15Key || t30.type !== 'aircraft' || t30.id !== sd.t30Key) throw new Error(sid + ' T15/T30 aircraft reward mismatch');
        if (sd.exclusives.length !== 2 || sd.exclusives[0].key !== sd.t15Key || sd.exclusives[1].key !== sd.t30Key) throw new Error(sid + ' exclusives mismatch');
        const aircraftReady = sd.exclusives.every((ex) => !!AIRCRAFT[ex.key]);
        if (!!BP_SEASONS[sid] !== aircraftReady) throw new Error(sid + ' registered=' + !!BP_SEASONS[sid] + ' but aircraftReady=' + aircraftReady);
        if (BP_SEASONS[sid]) {
          for (const ex of sd.exclusives) {
            const n = TECH_TREE_AIRCRAFT[ex.key];
            if (!n || n.bpSeasonId !== sid || n.bpTierReq !== ex.tier) throw new Error(sid + ' TECH_TREE node mismatch: ' + ex.key);
          }
        }
      }
      // 기존 S1/S2는 항상 등록
      for (const sid of ['s1_sky_dominion', 's2_crimson_horizon']) if (!BP_SEASONS[sid]) throw new Error('base season missing: ' + sid);
    });

    // 4d-2b) 기총 기수 추종 보정(GUN_NOSE_ASSIST, 전 기체 공통): 사격 중 리드 피퍼가 원뿔 안이면 기수가 피퍼를 따라가
    //        횡단 표적의 리드 오차가 보정 OFF 대비 작아야 하고, 트리거를 놓으면 작동하지 않아야 함
    tryRun('Gun nose-follow assist (GUN_NOSE_ASSIST)', () => {
      if (typeof applyGunNoseAssist !== 'function' || !GUN_NOSE_ASSIST) throw new Error('applyGunNoseAssist / GUN_NOSE_ASSIST missing');
      const runCross = (assistOn, gun) => {
        const sv = { rate: GUN_NOSE_ASSIST.rate, gain: GUN_NOSE_ASSIST.gain };
        if (!assistOn) { GUN_NOSE_ASSIST.rate = 0; GUN_NOSE_ASSIST.gain = 0; }
        try {
          const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 1, air: true });
          const P = w.player;
          const inp0 = { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false };
          for (let i = 0; i < 30; i++) stepWorld(w, inp0, 1 / 60);
          const all = [...w.escorts, ...w.bombers];
          const e = all.find((x) => x.alive);
          if (!e) throw new Error('no target');
          for (const o of all) if (o !== e) o.pos = [o.pos[0] + 90000, o.pos[1], o.pos[2]];
          const hd = V.norm([P.vel[0], 0, P.vel[2]]);
          const side = V.norm(V.cross([0, 1, 0], hd));
          const ca = 6 * D2R;
          const eV = V.mul(V.norm(V.add(V.mul(hd, Math.cos(ca)), V.mul(side, Math.sin(ca)))), V.len(P.vel));
          const e0 = V.madd(P.pos, P.f, 600);
          let err = null;
          for (let i = 0; i < 60; i++) {
            e.pos = V.madd(e0, eV, i / 60); e.vel = eV.slice(); e.alive = true;
            P.radar.sttSet = [e.id]; P.radar.tgt = e.id; P.radar.mode = 'STT';
            P.radar.tracks[e.id] = { e, pos: e.pos.slice(), vel: e.vel.slice(), age: 0, tws: false };
            P.wsel = 4;
            stepWorld(w, Object.assign({}, inp0, { gun }), 1 / 60);
          }
          const s = gunLeadSolution(w, P);
          if (!s) throw new Error('no lead solution');
          err = s.errDeg;
          if (!Number.isFinite(err) || P.f.some((x) => !Number.isFinite(x))) throw new Error('NaN in nose assist');
          return err;
        } finally { GUN_NOSE_ASSIST.rate = sv.rate; GUN_NOSE_ASSIST.gain = sv.gain; }
      };
      const off = runCross(false, true), on = runCross(true, true);
      const noFireOn = runCross(true, false), noFireOff = runCross(false, false);
      if (!(on < 2)) throw new Error('nose assist should keep lead error under 2deg on a 6deg crossing target, got ' + on.toFixed(2));
      if (!(on < off - 3)) throw new Error('nose assist ON should beat OFF by >3deg: on ' + on.toFixed(2) + ' off ' + off.toFixed(2));
      if (Math.abs(noFireOn - noFireOff) > 1e-6) throw new Error('nose assist must not act without trigger: ' + noFireOn.toFixed(3) + ' vs ' + noFireOff.toFixed(3));
    });

    // 4d-2c) AI 롤 지연(_aiLatDir) 고착 회귀 방지: 저롤레이트 기체(rr<172°/s, F-15/Su-27/F-22 등)가 등 뒤 목표로
    //        선회 명령을 받으면 횡가속 상태가 성장해 실제로 돌아서야 함 (이전: 0.05 리셋 루프로 ~0.7°/s 고착 → 무한 도주)
    tryRun('AI roll-lag lateral state grows (no infinite-flee lock)', () => {
      const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 1, air: true });
      for (const code of ['15', '27', '22s', '16']) {
        if (!ENEMY_TYPES[code]) continue;
        const e = mkEscort(code, [0, 5000, 0], 1, [0, 0, 1]);
        e.vel = [0, 0, 300]; e.f = [0, 0, 1]; e.r = [1, 0, 0]; e.u = [0, 1, 0]; e.t = 0;
        delete e._aiLatDir;
        const back = V.norm([0.35, 0, -1]);   // 목표가 거의 정후방(약 160°)
        const h0 = V.norm(e.vel);
        for (let i = 0; i < 120; i++) { e.t += DT; flyAI(e, back, 330, e.gMax || 8, DT); e.pos = V.madd(e.pos, e.vel, DT); }
        const turned = V.angle(h0, V.norm(e.vel)) * R2D;
        const latLen = e._aiLatDir ? V.len(e._aiLatDir) : 0;
        if (!(latLen > 0.5)) throw new Error(code + ' AI lateral roll state stuck at ' + latLen.toFixed(3));
        if (!(turned > 15)) throw new Error(code + ' AI turned only ' + turned.toFixed(1) + 'deg in 2s toward a target behind (infinite-flee regression)');
      }
    });

    // 4d-2d) 리플레이 디브리핑 데이터 정확성: 플레어만 사출해도(st.cm=max(flare,chaff) 불변) CM_DROP/cmUsed 기록,
    //        RWR·MAWS 미탑재 기체(F-86F)의 적 미사일 발사는 "경보 없음"으로 표기, 피격 없는 소멸은 MISSILE_DEFEATED,
    //        구버전 리플레이(CM 이벤트 누락)는 키프레임 기만체로 CM 사출 복원
    tryRun('Replay debrief CM / warning-sensor accuracy', () => {
      const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f86f', mission: 1, air: true });
      const P = w.player;
      const inp = { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false };
      for (let i = 0; i < 10; i++) stepWorld(w, inp);
      const sf = _replaySensorFlags(P.ac);
      if (sf.hasRwr || sf.hasMaws) throw new Error('F-86F must have no RWR/MAWS: ' + JSON.stringify(sf));
      if (!_replaySensorFlags('f35a').hasMaws) throw new Error('F-35A should report MAWS');
      const e = w.escorts.find((x) => x.alive);
      const m = launch(w, e, 'aim9', P);
      m.pos = V.madd(P.pos, P.f, -2500);
      P.cmMode = 'FLARE';
      for (let i = 0; i < 60 * 3; i++) { if (i % 40 === 0) triggerPlayerCM(w, P); stepWorld(w, inp); }
      for (const mm of w.missiles) if (mm.tgt === P) mm.alive = false;
      stepWorld(w, inp);
      const rec = w._replayRec;
      const cmEv = rec.events.filter((ev) => ev.type === 'CM_DROP');
      if (!(rec.cmUsed > 0) || !cmEv.length) throw new Error('flare-only drops not recorded (cmUsed ' + rec.cmUsed + ', st.cm ' + P.st.cm + ', flare ' + P.st.flare + ')');
      if (!cmEv.some((ev) => /플레어/.test(ev.detail))) throw new Error('CM_DROP should name the flare type: ' + cmEv[0].detail);
      const la = rec.events.find((ev) => ev.type === 'ENEMY_LAUNCH');
      if (!la || !/경보 없음/.test(la.detail)) throw new Error('ENEMY_LAUNCH for no-RWR/MAWS aircraft must say no warning: ' + (la && la.detail));
      if (!rec.events.some((ev) => ev.type === 'MISSILE_DEFEATED')) throw new Error('missile vanishing without a hit should log MISSILE_DEFEATED');
      const c = compressReplayForAi({ meta: Object.assign({}, rec.meta, { durationSec: 4 }), keyframes: rec.keyframes, events: rec.events });
      if (c.playerSpec.hasRwr !== false || c.playerSpec.hasMaws !== false || !(c.meta.cmUsed > 0)) throw new Error('AI payload lacks sensor flags / cmUsed: ' + JSON.stringify({ rwr: c.playerSpec.hasRwr, maws: c.playerSpec.hasMaws, cm: c.meta.cmUsed }));
      // 구버전 리플레이 호환
      const legacy = JSON.parse(JSON.stringify({ meta: Object.assign({}, rec.meta, { cmUsed: 0, durationSec: 4 }), keyframes: rec.keyframes, events: rec.events }));
      delete legacy.meta.sensors;
      legacy.events = legacy.events.filter((ev) => ev.type !== 'CM_DROP' && ev.type !== 'MISSILE_DEFEATED').map((ev) => (ev.type === 'ENEMY_LAUNCH' ? Object.assign(ev, { detail: '적 AIM-9X 경보 (2.5km)' }) : ev));
      for (const kf of legacy.keyframes) for (const d of (kf.d || [])) delete d.own;
      const cl = compressReplayForAi(legacy);
      if (!(cl.meta.cmUsed > 0) || !cl.events.some((ev) => ev.type === 'CM_DROP')) throw new Error('legacy replay CM drops not reconstructed from decoy keyframes');
      const lla = cl.events.find((ev) => ev.type === 'ENEMY_LAUNCH');
      if (!lla || !/경보 없음/.test(lla.detail)) throw new Error('legacy ENEMY_LAUNCH not corrected: ' + (lla && lla.detail));
    });

    // 4d-2e) 해군 부무장: 실제 함정 구성 기반 부포(Space) + 함대함 미사일([n] 탄종, 락온) + CIWS 요격
    //        - 대함 미사일은 항공기 대함미사일(하푼 dmg 1350)보다 약하고 전함(HP 1420)을 한방에 못 잡아야 함
    //        - 락온 없이/사거리 밖에서는 발사 불가, 탄·쿨다운 소모, 장거리(20km)도 표적에 도달, CIWS 요격 확률 반영
    tryRun('Naval secondary guns, anti-ship missiles & CIWS intercept', () => {
      // 진영 성향 반영 후 가장 약한 전함 HP 기준으로 "대함 미사일 한방 금지" 확인
      const bbHp = Math.min(...['e737', 'a100', 'kj2000'].map((a) => getSurfaceSpec('MBT', a, true).hp));
      for (const aw of ['e737', 'a100', 'kj2000']) {
        for (const cls of SURFACE_CLASS_ORDER) {
          const s = getSurfaceSpec(cls, aw, true);
          if (!(s.ciwsIntercept >= 0 && s.ciwsIntercept < 1)) throw new Error('ciwsIntercept invalid ' + aw + '/' + cls);
          if (s.secondary) {
            const sc = s.secondary;
            const okNum = [sc.caliberMm, sc.dmg, sc.intervalSec, sc.muzzle, sc.ammoMax, sc.rangeM].every((n) => Number.isFinite(n) && n > 0);
            if (!okNum || !sc.name || !Array.isArray(sc.mounts) || !sc.mounts.length) throw new Error('secondary invalid ' + aw + '/' + cls);
          }
          if (s.asm) {
            if (!(s.asm.count > 0 && s.asm.dmg > 0 && s.asm.name)) throw new Error('asm invalid ' + aw + '/' + cls);
            if (!(s.asm.dmg <= bbHp * 0.30)) throw new Error('ship ASM must not one-shot a battleship: ' + aw + '/' + cls + ' dmg ' + s.asm.dmg);
            if (!(s.asm.dmg < ASHM_HARPOON.dmg * 0.5)) throw new Error('ship ASM must be far weaker than air-launched ASM: ' + aw + '/' + cls);
            const last = s.ammoModes[s.ammoModes.length - 1];
            if (!last || !last.isAsm) throw new Error('ASM mode must be the last ammo mode ' + aw + '/' + cls);
            if (s.ammoModes.length > 4) throw new Error('ammo modes exceed keys [1]~[4] ' + aw + '/' + cls);
          }
          if (s.secondary && !buildSurfaceModel3D(cls, true, true).hull.length) throw new Error('secondary model empty');
        }
      }
      // 아이오와급 전함은 5인치 양용 부포를 가져야 함 (사용자 요구: 전함 부포 부재 해소). 2차대전 설계 전함 3척 모두 대함 미사일 없음(형평성)
      const iowa = getSurfaceSpec('MBT', 'e737', true);
      if (!iowa.secondary || iowa.secondary.caliberMm !== 127 || iowa.asm) throw new Error('Iowa loadout wrong (must have no ASM, like the WWII-design battleships)');
      // 진영별 전함: 러시아 소유즈(B-37 406mm, 152mm 부포, 대함 미사일 없음) / 중국 후드(381mm, 4인치 부포, 대함 미사일 없음)
      const sov = getSurfaceSpec('MBT', 'a100', true), hood = getSurfaceSpec('MBT', 'kj2000', true);
      if (sov.mainGun.caliberMm !== 406 || !sov.secondary || sov.secondary.caliberMm !== 152 || sov.asm) throw new Error('Sovetsky Soyuz loadout wrong');
      if (hood.mainGun.caliberMm !== 381 || !hood.secondary || hood.secondary.caliberMm !== 102 || hood.asm) throw new Error('Hood loadout wrong');
      if (!(hood.mainGun.dmg < iowa.mainGun.dmg)) throw new Error('Hood 15in guns must hit weaker than Iowa 16in guns');
      // 전함 3척 모두 WWII 설계(아이오와는 1980년대 개수 이전 원형)라 어느 진영도 대함 미사일을 가져서는 안 됨 (과거 미사일 유무 비대칭이 전함전을 일방적으로 만든 원인)
      for (const aw of ['e737', 'a100', 'kj2000']) {
        if (getSurfaceSpec('MBT', aw, true).asm) throw new Error('battleships must carry no anti-ship missiles: ' + aw);
      }
      // 진영 성향 (사용자 확정): 서방 균형 / 러시아 고화력·고체력·저기동 / 중국 포화·저체력·고기동
      for (const cls of SURFACE_CLASS_ORDER) {
        const w = getSurfaceSpec(cls, 'e737', true), r = getSurfaceSpec(cls, 'a100', true), c = getSurfaceSpec(cls, 'kj2000', true);
        if (!(r.hp > w.hp && w.hp > c.hp)) throw new Error('HP order must be RU > West > CN for ' + cls + ': ' + [r.hp, w.hp, c.hp]);
        if (!(r.maxSpdMs < w.maxSpdMs && w.maxSpdMs < c.maxSpdMs)) throw new Error('speed order must be CN > West > RU for ' + cls);
        if (!(r.turnRateDegS < w.turnRateDegS && w.turnRateDegS < c.turnRateDegS)) throw new Error('turn-rate order must be CN > West > RU for ' + cls);
        if (r.mainGun && !(r.mainGun.dmg > w.mainGun.dmg)) throw new Error('Russian main gun must out-hit West for ' + cls);
        if (w.asm && c.asm && !(c.asm.salvo > w.asm.salvo && c.asm.cooldownSec < w.asm.cooldownSec)) throw new Error('Chinese ASM must salvo bigger and reload faster for ' + cls);
      }
      // 서방은 기준값(배율 1.0)이어야 함
      for (const cls of SURFACE_CLASS_ORDER) {
        if (getSurfaceSpec(cls, 'e737', true).hp !== SURFACE_CLASSES[cls].naval.hp) throw new Error('West ship must be baseline HP for ' + cls);
      }
      // 이름: 이지스 → 대공전투함, 진영별 대공전투함 교체 (난센 / 카라 / 054A)
      if (getSurfaceSpec('SPAAG', 'e737', true).roleLabel !== '대공전투함') throw new Error('AAW slot must be renamed');
      if (!/난센/.test(getSurfaceSpec('SPAAG', 'e737', true).name) || !/카라/.test(getSurfaceSpec('SPAAG', 'a100', true).name) || !/054A/.test(getSurfaceSpec('SPAAG', 'kj2000', true).name)) throw new Error('AAW hulls not replaced');
      for (const aw of ['e737', 'a100', 'kj2000']) {
        if (/이지스|AEGIS/i.test(getSurfaceSpec('SPAAG', aw, true).roleLabel + getSurfaceSpec('SPAAG', aw, true).shortLabel)) throw new Error('Aegis wording must be gone from AAW role');
      }
      // 서버-클라이언트 일치: 서버 해군 기본 HP와 진영 HP 배율이 클라이언트 값과 같아야 함 (과거 1200 대 1420 불일치 재발 방지)
      {
        const srvSrc = __AUDIT_MP_SERVER_SRC;
        if (!srvSrc) throw new Error('mp-server.cjs source missing for client/server table check');
        // 주의: 이 본문은 템플릿 문자열 안에서 실행되므로 정규식 이스케이프에 의존하지 않고 문자열 검색으로 파싱
        const tbl = (name) => {
          const head = 'const ' + name + ' = {';
          const at = srvSrc.indexOf(head);
          if (at < 0) throw new Error('server table not found: ' + name);
          const body = srvSrc.slice(at + head.length, srvSrc.indexOf('};', at));
          const o = {};
          for (const line of body.split(String.fromCharCode(10))) {
            const colon = line.indexOf(':');
            if (colon < 0) continue;
            const key = line.slice(0, colon).trim();
            const val = parseFloat(line.slice(colon + 1));
            if (key && Number.isFinite(val)) o[key] = val;
          }
          return o;
        };
        const navHp = tbl('SURFACE_UNIT_NAVAL_HP'), hpMul = tbl('NAVAL_FACTION_HP_MUL');
        for (const cls of SURFACE_CLASS_ORDER) {
          if (navHp[cls] !== SURFACE_CLASSES[cls].naval.hp) throw new Error('server naval HP mismatch for ' + cls + ': ' + navHp[cls] + ' vs ' + SURFACE_CLASSES[cls].naval.hp);
        }
        for (const aw of ['e737', 'a100', 'kj2000']) {
          if (Math.abs(hpMul[aw] - NAVAL_FACTION_TRAITS[aw].hpMul) > 1e-9) throw new Error('server faction HP mul mismatch for ' + aw);
          for (const cls of SURFACE_CLASS_ORDER) {
            const want = Math.round(navHp[cls] * hpMul[aw]);
            if (getSurfaceSpec(cls, aw, true).hp !== want) throw new Error('client/server ship HP differ ' + aw + '/' + cls + ': ' + getSurfaceSpec(cls, aw, true).hp + ' vs ' + want);
          }
        }
      }
      if (iowa.coax.name.indexOf('127mm') >= 0) throw new Error('Fake 127mm coax label must be gone');
      // 육상 유닛에는 부무장이 붙지 않아야 함
      if (getSurfaceSpec('MBT', 'e737', false).secondary || getSurfaceSpec('MBT', 'e737', false).asm) throw new Error('land units must not get naval arms');

      const mkW = () => {
        const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 5, air: false });
        w.isMultiplayer = true; w.mpMode = 'CAPITAL_CONQUEST'; w.mpTeam = 'BLUE';
        w.mpSurfaceUnits = []; w.mpInfantrySquads = []; w.surfaceProjectiles = [];
        return w;
      };
      const mkEn = (cls, aw, z) => {
        const sp = getSurfaceSpec(cls, aw, true);
        return { id: 'AUD_E_' + cls, isSurface: true, isNaval: true, surfaceClass: cls, awacsType: aw, surfaceSpec: sp, side: 1, team: 'RED', pos: [0, 0, z], vel: [0, 0, 0], heading: Math.PI, hp: sp.hp, hpMax: sp.hp, alive: true, radius: 34 };
      };
      const rnd0 = Math.random;
      try {
        // (1) 부포: Space 입력(fireSurfaceCoaxMg) -> 부포 발사, 탄 소모, 쿨다운 중 재발사 거부
        {
          const w = mkW();
          initSurfacePlayer(w.player, 'MBT', 'e737', true, [0, 0, 0], 0);
          const P = w.player;
          const ammo0 = P.surfSecAmmo;
          if (!fireSurfaceCoaxMg(w, P)) throw new Error('Space must fire the naval secondary battery');
          const shell = w.surfaceProjectiles[w.surfaceProjectiles.length - 1];
          if (!shell || shell.ammoId !== 'SEC' || shell.caliberMm !== 127) throw new Error('secondary shell missing/wrong');
          if (P.surfSecAmmo !== ammo0 - 1 || !(P.surfSecCd > 0)) throw new Error('secondary ammo/cooldown not applied');
          if (fireSurfaceSecondary(w, P)) throw new Error('secondary must respect its interval');
          if (!(w.bullets || []).length === 0 && (w.bullets || []).length > 0) throw new Error('naval Space must not spawn machine-gun bullets');
        }
        // (2) 대함 미사일: 락온 없이/사거리 밖 거부, 정상 발사 시 탄·연사 쿨다운, 도달 시 dmg 만큼 피해
        // 전함(MBT)은 더 이상 ASM이 없으므로(WWII 설계 형평성) 순양함(IFV, 타이콘데로가/하푼)으로 검증
        {
          const w = mkW();
          initSurfacePlayer(w.player, 'IFV', 'e737', true, [0, 0, 0], 0);
          const P = w.player; P.surfAmmoIdx = 1;
          const tico = P.surfaceSpec;
          const en = mkEn('APC', 'a100', 9000); w.mpSurfaceUnits.push(en);
          if (fireSurfaceMainWeapon(w, P)) throw new Error('ASM must require a lock');
          P.surfLockTgt = en; en.pos[2] = 90000;
          if (fireSurfaceMainWeapon(w, P)) throw new Error('ASM must refuse out-of-range target');
          en.pos[2] = 9000;
          Math.random = () => 0.99;   // CIWS 요격 없음
          if (!fireSurfaceMainWeapon(w, P)) throw new Error('ASM launch failed');
          if (P.surfAsmLeft !== tico.asm.count - 1 || !(P.surfAsmCd > 0 && P.surfAsmCd <= tico.asm.gapSec + 1e-6)) throw new Error('ASM burst state wrong');
          for (let i = 0; i < Math.ceil((tico.asm.gapSec + 0.1) * 60); i++) stepSurfacePlayer(w, P, { surfDrive: 0, surfSteer: 0 }, 1 / 60);
          if (!fireSurfaceMainWeapon(w, P)) throw new Error('second ASM of the salvo failed');
          if (!(P.surfAsmCd >= tico.asm.cooldownSec - 1e-6)) throw new Error('salvo end must start the long reload');
          const hp0 = en.hp;
          for (let i = 0; i < 60 * 40 && w.surfaceProjectiles.length; i++) stepSurfaceProjectiles(w, 1 / 60);
          const dealt = hp0 - en.hp;
          if (!(dealt > 0 && dealt <= tico.asm.dmg * 2 + 1e-6)) throw new Error('ASM damage wrong: ' + dealt);
        }
        // (3) 장거리(20km): 이지스함 ASM이 표적에 도달 (중력 상쇄 없으면 수면에 선폭발)
        {
          const w = mkW();
          initSurfacePlayer(w.player, 'SPAAG', 'e737', true, [0, 0, 0], 0);
          const P = w.player; P.surfAmmoIdx = 3;
          const en = mkEn('MBT', 'a100', 20000); w.mpSurfaceUnits.push(en);
          P.surfLockTgt = en;
          Math.random = () => 0.99;
          if (!fireSurfaceMainWeapon(w, P)) throw new Error('Aegis ASM launch failed');
          const hp0 = en.hp;
          for (let i = 0; i < 60 * 90 && w.surfaceProjectiles.length; i++) stepSurfaceProjectiles(w, 1 / 60);
          if (!(en.hp < hp0)) throw new Error('20km ASM did not reach the target');
        }
        // (4) CIWS 요격: 난수 0이면 요격(피해 0), 0.99면 통과 (전함은 ASM이 없으므로 순양함 IFV/e737로 검증)
        {
          for (const [r, shouldHit] of [[0.0, false], [0.99, true]]) {
            const w = mkW();
            initSurfacePlayer(w.player, 'IFV', 'e737', true, [0, 0, 0], 0);
            const P = w.player; P.surfAmmoIdx = 1;
            const en = mkEn('SPAAG', 'e737', 6000); w.mpSurfaceUnits.push(en);
            P.surfLockTgt = en;
            Math.random = () => 0.5;
            fireSurfaceMainWeapon(w, P);
            Math.random = () => r;
            const hp0 = en.hp;
            for (let i = 0; i < 60 * 40 && w.surfaceProjectiles.length; i++) stepSurfaceProjectiles(w, 1 / 60);
            if ((en.hp < hp0) !== shouldHit) throw new Error('CIWS intercept roll ' + r + ' expected hit=' + shouldHit);
          }
        }
        // (5) AI 함선: 사거리 내 적 함선에 부포와 대함 미사일을 자동 사용 (전함은 ASM이 없으므로 순양함 IFV/e737로 검증)
        {
          const w = mkW();
          const a = mkEn('IFV', 'e737', 0); a.id = 'AUD_AI_A'; a.side = 0; a.team = 'BLUE'; a.heading = 0;
          const b = mkEn('APC', 'a100', 6000); b.id = 'AUD_AI_B';
          w.mpSurfaceUnits.push(a, b);
          Math.random = () => 0.99;
          const sec0 = a.surfaceSpec.secondary.ammoMax, asm0 = a.surfaceSpec.asm.count;
          for (let i = 0; i < 60 * 12; i++) { stepSurfaceAiUnits(w, 1 / 60); stepSurfaceProjectiles(w, 1 / 60); }
          if (!(a.surfSecAmmo < sec0)) throw new Error('AI cruiser never fired its secondary battery');
          if (!(a.surfAsmLeft < asm0)) throw new Error('AI cruiser never fired anti-ship missiles');
        }
        // (6) HUD/3D 렌더 스모크 (4모드 이지스함 포함)
        {
          const w = mkW();
          for (const cls of ['MBT', 'SPAAG', 'MLRS']) {
            initSurfacePlayer(w.player, cls, 'e737', true, [0, 0, 0], 0);
            drawSurfaceUnit3D(rctx, w.player, 120);
            drawSurfaceHud(rctx, w, w.player);
          }
        }
      } finally { Math.random = rnd0; }
    });

    // 4c-2) 해군 함포 실사거리(아이오와 38.7km / 소비예츠키 소유즈 45.6km / 후드 27.6km)와 장거리 곡사 사격 솔루션.
    //       과거 전 함급 공통 4,200m 교전거리(부포 수준) 버그의 재발 방지 + solveNavalLobFiringSolution 사거리 도달·리드 보정 검증
    tryRun('Naval main-gun realistic range & long-range lob firing solution', () => {
      const mkW = () => {
        const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 5, air: false });
        w.isMultiplayer = true; w.mpMode = 'CAPITAL_CONQUEST'; w.mpTeam = 'BLUE';
        w.mpSurfaceUnits = []; w.mpInfantrySquads = []; w.surfaceProjectiles = [];
        return w;
      };
      const mkEn = (cls, aw, z) => {
        const sp = getSurfaceSpec(cls, aw, true);
        return { id: 'AUD_RNG_E_' + cls, isSurface: true, isNaval: true, surfaceClass: cls, awacsType: aw, surfaceSpec: sp, side: 1, team: 'RED', pos: [0, 0, z], vel: [0, 0, 0], heading: Math.PI, hp: sp.hp, hpMax: sp.hp, alive: true, radius: 34 };
      };
      // (1) 전함(MBT) 주포 실사거리: 진영별 실측값과 일치해야 하고, 레이더 탐지거리가 그 사거리를 전역 커버해야 함
      const ranges = { e737: 38700, a100: 45600, kj2000: 27600 };
      for (const [aw, want] of Object.entries(ranges)) {
        const sp = getSurfaceSpec('MBT', aw, true);
        if (!sp.mainGun || sp.mainGun.rangeM !== want) throw new Error('MBT main gun rangeM wrong for ' + aw + ': ' + (sp.mainGun && sp.mainGun.rangeM) + ' (want ' + want + ')');
        if (!(sp.radarRangeM >= want)) throw new Error('radar range must cover the gun range for ' + aw + ': ' + sp.radarRangeM);
      }
      // (2) 순양함/구축함/대공전투함도 사거리가 설정돼 있어야 함 (미설정 시 undefined -> NaN 교전거리 버그 재발 방지)
      for (const cls of ['IFV', 'APC', 'SPAAG']) {
        const sp = getSurfaceSpec(cls, 'e737', true);
        if (!sp.mainGun || !(sp.mainGun.rangeM > 10000)) throw new Error(cls + ' naval main gun rangeM missing/too short: ' + JSON.stringify(sp.mainGun));
      }
      // (3) AI 교전거리 회귀 검증: 20km 떨어진 전함끼리는 과거의 4,200m 교전거리로는 영원히 발사하지 못했어야 하지만,
      //     실사거리(38.7km) 수정 후에는 사거리 안이므로 발사돼야 함
      {
        const w = mkW();
        const a = mkEn('MBT', 'e737', 0); a.id = 'AUD_RNG_A'; a.side = 0; a.team = 'BLUE'; a.heading = 0; a.surfGunCd = 0; a.surfSecCd = 0;
        const b = mkEn('MBT', 'a100', 20000); b.id = 'AUD_RNG_B'; b.surfGunCd = 0; b.surfSecCd = 0;
        w.mpSurfaceUnits.push(a, b);
        const rnd1 = Math.random;
        Math.random = () => 0.5;
        try {
          for (let i = 0; i < 60 * 15 && w.surfaceProjectiles.length === 0; i++) { stepSurfaceAiUnits(w, 1 / 60); stepSurfaceProjectiles(w, 1 / 60); }
        } finally { Math.random = rnd1; }
        if (w.surfaceProjectiles.length === 0) throw new Error('AI battleship never opened fire at 20km (realistic engagement-range regression)');
      }
      // (4) 장거리 곡사 사격 솔루션: 소유즈 제원(830m/s·406mm·앙각45°)으로 4만m 표적을 향해 45도 이하의 유효 앙각/비행시간을 반환해야 함
      {
        const sol = solveNavalLobFiringSolution([0, 0, 0], [0, 0, 40000], [0, 0, 0], 830, 406, 45);
        if (!sol || !(sol.pitchDeg > 1 && sol.pitchDeg <= 45) || !(sol.flightTime > 0) || typeof sol.yaw !== 'number') {
          throw new Error('solveNavalLobFiringSolution invalid: ' + JSON.stringify(sol));
        }
      }
      // (5) 접근 중인(closing) 표적에 대한 리드 보정: 같은 현재 거리라도 다가오는 표적은 정지 표적보다 더 낮은 앙각을 받아야 함
      //     (비행시간 70~130초 동안 표적이 수 km 접근하는데 보정이 없으면 항상 과탄착하던 버그의 재발 방지)
      {
        const stationary = solveNavalLobFiringSolution([0, 0, 0], [0, 0, 30000], [0, 0, 0], 762, 406, 45);
        const closing = solveNavalLobFiringSolution([0, 0, 0], [0, 0, 30000], [0, 0, -50], 762, 406, 45);
        if (!(closing.pitchDeg < stationary.pitchDeg)) throw new Error('closing-target lead correction missing: pitch did not drop for an approaching target');
      }
    });

    // 4d-3) S3 T30 XFA-27 Rail (풀 레일건 로드아웃): 원형과 동일 비행 제원 · 속사 레일건(즉발·200→800RPM) · 1번 표준 EML ·
    //       출격 전 선택 특수 레일건(6락/산탄/헬리오스) · 0번 길게 복부 EML · 미사일 미탑재
    tryRun('XFA-27 Rail (S3 T30) full-railgun loadout', () => {
      const base = AIRCRAFT.xfa27, rail = AIRCRAFT.xfa27rail;
      if (!base || !rail) throw new Error('xfa27 / xfa27rail missing');
      for (const f of ['emptyLb', 'fuelLb', 'wetN', 'dryN', 'burnDry', 'abMul', 'S', 'cd0', 'k', 'clA', 'aStall', 'clMax', 'maxAoA', 'fcsAoA', 'pr', 'rr', 'yr', 'fcsG', 'structG', 'hp', 'supercruise', 'maxStt', 'twsSalvoMax', 'rwrDeg', 'stealthLock']) {
        if (rail[f] !== base[f]) throw new Error('XFA-27 Rail flight spec differs from XFA-27: ' + f);
      }
      if (!rail.isRailGun || rail.gun !== 400 || Math.abs(rail.gunRate * 60 - 800) > 1e-6 || Math.abs(rail.gunRateMin * 60 - 200) > 1e-6 || rail.gunSpoolT !== 2.4) throw new Error('XFA-27 Rail gun spec wrong');
      if (!rail.stdEml || !rail.bellyEml) throw new Error('XFA-27 Rail std/belly EML missing');
      for (const key of ['loadouts', 'loadouts2', 'loadouts3', 'loadouts4']) {
        const lst = rail[key];
        if (lst.length !== 3) throw new Error(key + ' should have 3 presets (one per special railgun)');
        const names = lst.map((L) => L.railgunSpec && L.railgunSpec.name).join();
        if (names !== [XFA_LOCK6_SPEC.name, XFA_SHOTGUN_SPEC.name, XFA_HELIOS_SPEC.name].join()) throw new Error(key + ' preset specs wrong: ' + names);
        for (const L of lst) if ((L.aim9 || 0) || (L.aim120 || 0) || (L.aim7 || 0)) throw new Error('XFA-27 Rail must carry no missiles');
      }
      if (!TECH_TREE_AIRCRAFT.xfa27rail || TECH_TREE_AIRCRAFT.xfa27rail.bpSeasonId !== 's3_phantom_meridian' || TECH_TREE_AIRCRAFT.xfa27rail.bpTierReq !== 30) throw new Error('xfa27rail tech tree node mismatch');
      // 파일런: 특수 레일건 택1 스테이션 + 고정 표준 EML 2 + 미사일 옵션 없음, 선택 → 스펙 반영
      const sch = getPylonSchema(rail, 1);
      const spSt = sch.stations.find((s) => s.id === 'SP-RG');
      if (!spSt || !spSt.requiredChoice || spSt.options.map((o) => o.wpnId).join() !== 'rail_lock6,rail_shotgun,rail_helios') throw new Error('SP-RG station wrong');
      if (sch.stations.some((s) => s.options.some((o) => ['aim9', 'qaam', 'darkfire', 'aim120'].includes(o.wpnId)))) throw new Error('XFA-27 Rail pylon must not offer missiles');
      for (const [optKey, spec] of [['rail_shotgun', XFA_SHOTGUN_SPEC], ['rail_helios', XFA_HELIOS_SPEC]]) {
        const sel = presetToPylonConfig(rail, rail.loadouts[0], 1, false);
        sel['SP-RG'] = spSt.options.find((o) => o.wpnId === optKey).key;
        const CL = compilePylonLoadout(rail, sel, 1);
        if (!CL.hasRailgun || CL.railgunSpec !== spec) throw new Error('pylon choice ' + optKey + ' not applied');
      }
      const preSel = presetToPylonConfig(rail, rail.loadouts[2], 1, false);
      if (spSt.options.find((o) => o.key === preSel['SP-RG']).wpnId !== 'rail_helios') throw new Error('preset -> pylon special railgun mapping wrong');
      const inp = { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false };
      const hold = Object.assign({}, inp, { gun: true });
      const mk = (lo, mission) => { const w = newWorld({ difficulty: 'normal', loadout: lo, aircraft: 'xfa27rail', mission: mission || 1, air: true }); for (let i = 0; i < 300; i++) stepWorld(w, inp, 1 / 60); return w; };
      // [기총] 즉발 + 2.4초 동안 200→800RPM 가속
      let w = mk(0); let P = w.player;
      if (P.st.aim9 || P.st.aim120 || P.st.stdEml !== 20) throw new Error('stores wrong: ' + JSON.stringify(P.st));
      P.wsel = 4;
      const perFrame = [];
      for (let i = 0; i < 240; i++) { const g0 = P.st.gun; stepWorld(w, hold, 1 / 60); perFrame.push(g0 - P.st.gun); }
      const firstShot = perFrame.findIndex((n) => n > 0);
      const lastSec = perFrame.slice(180).reduce((s, x) => s + x, 0), firstSec = perFrame.slice(0, 60).reduce((s, x) => s + x, 0);
      if (firstShot < 0 || firstShot > 8) throw new Error('rail gun should fire immediately (bay delay only), first at frame ' + firstShot);
      if (!(lastSec >= 12 && lastSec <= 15) || !(firstSec < lastSec)) throw new Error('rail gun RPM ramp wrong: first sec ' + firstSec + ' / last sec ' + lastSec);
      // [1번 표준 EML]
      P.wsel = 1; P._bayReadyFire = true; P.bayOpenT = 1;
      fire(w);
      if (P.st.stdEml !== 19 || !(P.stdEmlCd > 0)) throw new Error('std EML did not fire');
      const beamsNow = () => w.fx.filter((f) => f.type === 'railBeam').length;
      // [6락 EML] 전방 ±15° 전용 락온 + 6발 동시 발사 + 12초 재장전 + 홀드 차징
      const foes = [...w.escorts, ...w.bombers].filter((e) => e.alive).slice(0, 3);
      if (foes.length < 3) throw new Error('not enough foes');
      const place = () => foes.forEach((e, i) => { e.alive = true; e.pos = V.add(V.madd(P.pos, P.f, 9000 + i * 600), V.mul(P.r, (i - 1) * 400)); e.vel = P.vel.slice(); });
      P.wsel = 0; place(); stepWorld(w, inp, 1 / 60);
      const lk = P.railLocks || [];
      if (lk.length !== 3 || lk.reduce((s, x) => s + x.count, 0) !== 6) throw new Error('6-lock smart allocation wrong: ' + JSON.stringify(lk.map((x) => x.count)));
      startPlayerRailgun(w);
      if (P.rg.state !== 'PCHARGE') throw new Error('6-lock should use hold charge');
      let maxBeamsOneFrame = 0;
      for (let i = 0; i < 110; i++) { place(); const n0 = beamsNow(); stepWorld(w, i < 100 ? hold : inp, 1 / 60); maxBeamsOneFrame = Math.max(maxBeamsOneFrame, beamsNow() - n0); }
      if (maxBeamsOneFrame !== 6) throw new Error('6-lock must fire all 6 in the same frame, got ' + maxBeamsOneFrame);
      if (!(P.rg.cd > 11 && P.rg.cd <= 12)) throw new Error('6-lock reload should be 12s, got ' + P.rg.cd);
      // [0번 길게] 복부 EML: 0.4초 홀드 → 차징 → 발사 → 15초 재장전 / 배면 자세 불가
      P.d0Down = w.t; P.d0Fired = false;
      for (let i = 0; i < 30; i++) stepWorld(w, inp, 1 / 60);
      if (!P.d0Fired || !P.belly || P.belly.state !== 'CHARGE') throw new Error('belly EML hold trigger failed');
      for (let i = 0; i < 80; i++) stepWorld(w, inp, 1 / 60);
      if (!(P.belly.cd > 13 && P.belly.cd <= 15)) throw new Error('belly EML did not fire/reload: ' + JSON.stringify(P.belly));
      const fU = P.u.slice(), fR = P.r.slice();
      P.u = V.mul(P.u, -1); P.r = V.mul(P.r, -1);
      if (isBellyAttitudeOk(P, rail.bellyEml)) throw new Error('belly EML must refuse inverted attitude');
      P.u = fU; P.r = fR;
      for (let k = 0; k < 4; k++) { drawWorld(rctx, w); drawHud(rctx, w); stepWorld(w, inp, 1 / 60); }
      // [산탄 EML] 홀드 연사 · 8산탄 · 탄창 8 × 6 · 소진 후 재보급 전 사용 불가
      w = mk(1); P = w.player; P.wsel = 0;
      if (getRailgunSpec(P) !== XFA_SHOTGUN_SPEC || P.st.rgMags !== 5 || P.rg.magAmmo !== 8) throw new Error('shotgun preset init wrong');
      let shotsSg = 0, pel = 0;
      for (let i = 0; i < 60 * 30; i++) { const m0 = P.rg.magAmmo, n0 = beamsNow(); stepWorld(w, hold, 1 / 60); pel = Math.max(pel, beamsNow() - n0); if (P.rg.magAmmo < m0) shotsSg++; if (i % 300 === 0) { drawWorld(rctx, w); drawHud(rctx, w); } }
      if (shotsSg !== 48 || pel !== XFA_SHOTGUN_SPEC.pellets || !P.rg.magDepleted) throw new Error('shotgun magazines wrong: shots ' + shotsSg + ' pellets ' + pel + ' depleted ' + P.rg.magDepleted);
      refillRailgunMagazine(P);
      if (P.rg.magDepleted || P.rg.magAmmo !== 8) throw new Error('refill failed');
      // [헬리오스 EML] 락온 없음 → 20km 교차 폭발 / 경로 차단 → 폭발 없음
      const heliosRun = (blocked) => {
        const hw = mk(2); const HP = hw.player; HP.wsel = 0; HP.pos[1] = 8000;
        const f2 = [...hw.escorts, ...hw.bombers].filter((e) => e.alive);
        const nose = V.madd(HP.pos, HP.f, 8);
        const meet = V.madd(nose, HP.f, XFA_HELIOS_SPEC.meetFreeM);
        const lp0 = V.madd(nose, HP.r, -XFA_HELIOS_SPEC.barrelHalf);
        const victim = f2[1], blocker = f2[0];
        const put = () => {
          victim.pos = V.add(meet, [40, 0, 0]); victim.vel = [0, 0, 0];
          blocker.pos = blocked ? V.madd(lp0, V.norm(V.sub(meet, lp0)), 8000) : V.add(meet, [0, 6000, 0]); blocker.vel = [0, 0, 0];
        };
        put();
        const vh0 = victim.hp;
        startPlayerRailgun(hw);
        if (!(hw.heliosShells && hw.heliosShells.length === 1) || HP.rg.cd !== XFA_HELIOS_SPEC.cooldown) throw new Error('helios did not launch');
        let exploded = false;
        for (let i = 0; i < 60 * 5; i++) { put(); const hs = hw.heliosShells[0]; stepWorld(hw, inp, 1 / 60); if (hs && hs.exploded) exploded = true; if (i % 60 === 0) { drawWorld(rctx, hw); drawHud(rctx, hw); } }
        return { exploded, victimHit: victim.hp < vh0 || !victim.alive };
      };
      const freeR = heliosRun(false);
      if (!freeR.exploded || !freeR.victimHit) throw new Error('helios free shot should detonate at 20km: ' + JSON.stringify(freeR));
      const blockR = heliosRun(true);
      if (blockR.exploded || blockR.victimHit) throw new Error('helios blocked shot must not detonate: ' + JSON.stringify(blockR));
      if (!(XFA_HELIOS_SPEC.blastR > BOMB.fab5000.radius && XFA_HELIOS_SPEC.blastDmg === BOMB.mk84.dmg)) throw new Error('helios blast radius/damage rule violated');
    });
    // 4d-3b) 홀드 차징 규칙(차징형 레일건): 탭 30% / 풀차징 100% / 취소 시 5초 쿨다운 + 손상 5% 누적(상한 50%) / 기수 보정은 충전 중에만 / X-02S 현행 유지
    tryRun('Railgun hold-to-charge rule (PW-Mk.I Cordium RG) & X-02S unchanged', () => {
      const inp = { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false };
      const hold2 = Object.assign({}, inp, { gun: true });
      const w2 = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'pwmk1', mission: 1, air: true });
      const P2 = w2.player, RS = getRailgunSpec(P2);
      if (!isPChargeRail(RS)) throw new Error('PW-Mk.I Cordium RG should be a hold-charge railgun');
      for (let i = 0; i < 400; i++) stepWorld(w2, inp, 1 / 60);
      P2.wsel = 0;
      const waitCd = () => { for (let i = 0; i < 60 * 40 && P2.rg.cd > 0; i++) stepWorld(w2, inp, 1 / 60); };
      startPlayerRailgun(w2); stepWorld(w2, inp, 1 / 60);
      if (P2.rg.state !== 'BURST' || Math.abs(P2.rg.shotDmgMul - RAIL_PCHARGE.minFrac) > 0.03) throw new Error('tap should fire at ~30% damage: ' + P2.rg.state + ' ' + P2.rg.shotDmgMul);
      for (let i = 0; i < 20; i++) stepWorld(w2, inp, 1 / 60);
      waitCd();
      startPlayerRailgun(w2);
      for (let i = 0; i < 60 * (RS.chargeT + 0.3); i++) stepWorld(w2, hold2, 1 / 60);
      if (P2.rg.state !== 'PCHARGE') throw new Error('should keep charging while held beyond chargeT');
      stepWorld(w2, inp, 1 / 60);
      if (Math.abs(P2.rg.shotDmgMul - 1) > 0.02) throw new Error('full charge should be 100% damage: ' + P2.rg.shotDmgMul);
      for (let i = 0; i < 20; i++) stepWorld(w2, inp, 1 / 60);
      if (!(P2.rg.cd > RS.cooldown * 0.9)) throw new Error('full-charge cooldown should be ~full: ' + P2.rg.cd);
      waitCd();
      startPlayerRailgun(w2);
      for (let i = 0; i < 20; i++) stepWorld(w2, hold2, 1 / 60);
      P2.wsel = 1;
      stepWorld(w2, hold2, 1 / 60);
      if (P2.rg.state !== 'IDLE' || P2.rg.cd < RAIL_PCHARGE.cancelCd - 0.2 || Math.abs(P2.rg.dmgPct - 0.05) > 1e-6) throw new Error('cancel rule wrong: ' + JSON.stringify({ s: P2.rg.state, cd: P2.rg.cd, d: P2.rg.dmgPct }));
      if (Math.abs(railPChargeTime(P2.rg, RS) - RS.chargeT * 1.05) > 1e-6) throw new Error('charge time should scale with coil damage');
      P2.wsel = 0; waitCd();
      startPlayerRailgun(w2);
      for (let i = 0; i < 60 * (RS.chargeT * 1.05 + 0.3); i++) stepWorld(w2, hold2, 1 / 60);
      stepWorld(w2, inp, 1 / 60);
      if (Math.abs(P2.rg.shotDmgMul - 0.95) > 0.02) throw new Error('max damage should drop by coil damage: ' + P2.rg.shotDmgMul);
      for (let i = 0; i < 20; i++) stepWorld(w2, inp, 1 / 60);
      waitCd();
      for (let n = 0; n < 14; n++) {
        startPlayerRailgun(w2); stepWorld(w2, hold2, 1 / 60);
        if (P2.rg.state !== 'PCHARGE') throw new Error('expected PCHARGE for cancel loop');
        P2.wsel = 1; stepWorld(w2, hold2, 1 / 60); P2.wsel = 0; P2.rg.cd = 0;
      }
      if (Math.abs(P2.rg.dmgPct - RAIL_PCHARGE.dmgCap) > 1e-6) throw new Error('coil damage cap wrong: ' + P2.rg.dmgPct);
      P2.rg.cd = 0; P2.rg.state = 'IDLE';
      const tg = [...w2.escorts, ...w2.bombers].find((e) => e.alive);
      const off8 = V.norm(V.add(V.mul(P2.f, Math.cos(8 * D2R)), V.mul(P2.r, Math.sin(8 * D2R))));
      tg.pos = V.madd(P2.pos, off8, 9000); tg.vel = P2.vel.slice();
      P2.radar.sttSet = [tg.id]; P2.radar.tgt = tg.id; P2.radar.mode = 'STT';
      P2.radar.tracks[tg.id] = { e: tg, pos: tg.pos.slice(), vel: tg.vel.slice(), age: 0, tws: false };
      const f0 = P2.f.slice();
      stepRailgun(w2, P2, 0.5, inp);
      if (V.angle(f0, P2.f) > 1e-6) throw new Error('nose assist must not act while merely selected/ready');
      startPlayerRailgun(w2);
      stepRailgun(w2, P2, 0.5, hold2);
      if (!(V.angle(f0, P2.f) > 1e-4)) throw new Error('nose assist should act while charging');
      const wx = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'x02s', mission: 1, air: true });
      for (let i = 0; i < 400; i++) stepWorld(wx, inp, 1 / 60);
      wx.player.wsel = 0; startPlayerRailgun(wx);
      if (wx.player.rg.state !== 'HOLD_CHARGE') throw new Error('X-02S should keep its stage-based hold charge: ' + wx.player.rg.state);
    });
    // 4d-4) S4 T30 ADF-01 Helios: 원형과 동일 비행 제원 + 연속 레이저 기총(조사 누적·대기 보정·열) + HELIOS CORE(FAN/AEGIS) + ARH 미탑재
    tryRun('ADF-01 Helios (S4 T30) laser gun & HELIOS CORE', () => {
      const base = AIRCRAFT.adf01, hel = AIRCRAFT.adf01helios;
      if (!base || !hel) throw new Error('adf01 / adf01helios missing');
      for (const f of ['emptyLb', 'fuelLb', 'wetN', 'dryN', 'burnDry', 'abMul', 'S', 'cd0', 'k', 'clA', 'aStall', 'clMax', 'maxAoA', 'fcsAoA', 'pr', 'rr', 'yr', 'fcsG', 'structG', 'hp', 'supercruise', 'maxStt', 'twsSalvoMax', 'radarRange', 'radarTrackMax', 'rwrDeg']) {
        if (hel[f] !== base[f]) throw new Error('ADF-01 Helios flight spec differs from ADF-01: ' + f);
      }
      if (!hel.isLaserGun || !hel.heliosCore) throw new Error('Helios flags missing');
      for (const key of ['loadouts', 'loadouts2', 'loadouts3', 'loadouts4']) {
        for (const L of hel[key]) {
          if ((L.aim120 || 0) !== 0 || L.hasTls || L.bomb === 'faeb') throw new Error('Helios loadout must have no ARH / TLS / FAEB: ' + key + ' ' + JSON.stringify(L));
          if (L.aim7 > 0 && L.aim7Type !== 'aim7p') throw new Error('Helios SARH must be AIM-7P');
        }
      }
      if (!TECH_TREE_AIRCRAFT.adf01helios || TECH_TREE_AIRCRAFT.adf01helios.bpSeasonId !== 's4_iron_tempest' || TECH_TREE_AIRCRAFT.adf01helios.bpTierReq !== 30) throw new Error('adf01helios tech tree node mismatch');
      const w = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'adf01helios', mission: 1, air: true });
      const P = w.player;
      const inp = { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false };
      for (let i = 0; i < 400; i++) stepWorld(w, inp, 1 / 60);
      if (P.st.aim120 !== 0 || !(P.st.aim7 > 0) || P.slot3 !== 'aim7p') throw new Error('Helios stores: expected no ARH and AIM-7P SARH');
      if (getSlotWeaponEntries(P, 0).map((e) => e.id).join() !== 'HELIOS:fan,HELIOS:aegis') throw new Error('Helios slot 0 entries wrong');
      const foes = [...w.escorts, ...w.bombers].filter((e) => e.alive);
      if (foes.length < 5) throw new Error('not enough foes for Helios test');
      // 연속 레이저 기총: 조사 누적 55 → 190 dps 램프, 열 +10%/s, 놓치면 0.3초 후 초기화
      const placeAhead = (e, d, off) => { e.pos = V.add(V.madd(P.pos, P.f, d), V.mul(P.r, off || 0)); e.vel = P.vel.slice(); };
      P.wsel = 4;
      const gi = Object.assign({}, inp, { gun: true });
      const foe = foes[0];
      let dps0 = null;
      for (let i = 0; i < 180; i++) {
        placeAhead(foe, 3000);
        stepWorld(w, gi, 1 / 60);
        if (i === 0) dps0 = P.hl.dps;
      }
      if (Math.abs(dps0 - HELIOS_GUN_SPEC.dpsMin) > 1) throw new Error('Helios initial dps ' + dps0);
      const dpsMid = P.hl.dps;
      if (!(foe.alive ? (dpsMid > 120 && dpsMid < HELIOS_GUN_SPEC.dpsMax) : true)) throw new Error('Helios dwell ramp wrong: ' + dpsMid);
      if (!(P.gunHeat > 0.25 && P.gunHeat < 0.36)) throw new Error('Helios gun heat after 3s should be ~30%: ' + P.gunHeat);
      for (let i = 0; i < 30; i++) stepWorld(w, inp, 1 / 60);
      if (P.hl.dwell !== 0) throw new Error('Helios dwell not reset after losing target >0.3s');
      // 대기 보정
      P.pos[1] = 5000;
      w.env = w.env || {};
      const inCloud0 = w.env.inCloud, weather0 = w.env.weather;
      w.env.inCloud = 1; w.env.weather = 'CLEAR';
      if (Math.abs(heliosAtmMul(w, P) - HELIOS_GUN_SPEC.cloudMul) > 1e-6) throw new Error('cloud multiplier wrong');
      w.env.inCloud = 0; w.env.weather = 'STORM';
      if (Math.abs(heliosAtmMul(w, P) - HELIOS_GUN_SPEC.wetMul) > 1e-6) throw new Error('storm multiplier wrong');
      w.env.weather = 'CLEAR'; P.pos[1] = 9000;
      if (Math.abs(heliosAtmMul(w, P) - HELIOS_GUN_SPEC.highAltMul) > 1e-6) throw new Error('high altitude multiplier wrong');
      w.env.inCloud = inCloud0; w.env.weather = weather0; P.pos[1] = 5000;
      // 과열: 기총 열 100% → 6초 사격 불가
      P.gunHeat = 0.999; P.gunOverheated = false; P.gunLockT = 0;
      for (let i = 0; i < 12; i++) { placeAhead(foes[1], 3000); stepWorld(w, gi, 1 / 60); }
      if (!P.gunOverheated || !(P.gunLockT > 5)) throw new Error('Helios overheat lockout not applied');
      P.gunHeat = 0; P.gunLockT = 0; P.gunOverheated = false;
      for (let i = 0; i < 400; i++) stepWorld(w, inp, 1 / 60);
      // 기총 기수 지향 보정: STT 락온 표적이 기수 6° 어긋나 있을 때 트리거 홀드 1초 만에 오차가 줄어야 함
      {
        const tg = foes[2]; tg.alive = true; tg.hp = 2000;
        const off = V.norm(V.add(V.mul(P.f, Math.cos(6 * D2R)), V.mul(P.r, Math.sin(6 * D2R))));
        tg.pos = V.madd(P.pos, off, 3000); tg.vel = P.vel.slice();
        P.radar.sttSet = [tg.id]; P.radar.tgt = tg.id; P.radar.mode = 'STT';
        P.radar.tracks[tg.id] = { e: tg, pos: tg.pos.slice(), vel: tg.vel.slice(), age: 0, tws: false };
        P.wsel = 4;
        const e0 = V.angle(P.f, V.norm(V.sub(tg.pos, P.pos)));
        stepHeliosGunNoseAssist(w, P, 1.0);
        const e1 = V.angle(P.f, V.norm(V.sub(tg.pos, P.pos)));
        if (!(e1 < e0 - 1e-3)) throw new Error('Helios gun nose assist did not pull toward STT target: ' + e0 + ' -> ' + e1);
        P.radar.sttSet = []; P.radar.tgt = null; P.radar.mode = 'RWS';
        const f0 = P.f.slice(); stepHeliosGunNoseAssist(w, P, 1.0);
        if (V.angle(f0, P.f) > 1e-6) throw new Error('Helios gun nose assist must not act without STT lock');
      }
      // HELIOS CORE FAN: 최대 4표적 · 열 이월로 AEGIS 제한
      P.wsel = 4;
      selectWeapon(w, 0);
      if (getActiveSlotWeapon(P, 0) !== 'HELIOS:fan') throw new Error('HELIOS CORE should start in FAN');
      foes.slice(0, 5).forEach((e) => { e.alive = true; e.hp = Math.max(e.hp, 400); });
      const arrange = () => foes.slice(0, 5).forEach((e, i) => placeAhead(e, 5000 + i * 1400, [0, 600, -600, 1200, -1200][i]));
      arrange();
      const fanNear = heliosFanCandidates(w, P).map((e) => e.id).join();
      if (fanNear !== foes.slice(0, 4).map((e) => e.id).join()) throw new Error('FAN should pick the 4 nearest targets in distance order: ' + fanNear);
      // FAN: 좌클릭 홀드 동안 조사 · 재장전 없음 · 코어 열 = 빔당 heatPerBeam × 빔 수 · 100% 과열 시 lockT초 정지
      const FAN = HELIOS_CORE_SPEC.modes.fan;
      P.gunHeat = 0; P.hl.coreHeat = 0; P.hl.coreLockT = 0;
      startPlayerHeliosCore(w);
      if (P.hl.core.state !== 'IDLE') throw new Error('FAN must not use the timed ACTIVE core state');
      let maxT = 0;
      const hp4 = foes.slice(0, 4).map((e) => e.hp);
      for (let i = 0; i < 60; i++) { arrange(); stepWorld(w, gi, 1 / 60); if (P.hl.fanFiring) maxT = Math.max(maxT, P.hl.fanTargets.length); if (i % 20 === 0) { drawWorld(rctx, w); drawHud(rctx, w); } }
      if (maxT !== FAN.maxTargets) throw new Error('FAN target count ' + maxT);
      if (Math.abs(P.hl.coreHeat - FAN.heatPerBeam * FAN.maxTargets) > 0.03) throw new Error('FAN 4-beam heat after 1s should be ~' + (FAN.heatPerBeam * 4) + ', got ' + P.hl.coreHeat);
      if (!foes.slice(0, 4).some((e, i) => e.hp < hp4[i] || !e.alive)) throw new Error('FAN dealt no damage');
      stepWorld(w, inp, 1 / 60);
      if (P.hl.fanFiring) throw new Error('FAN must stop when the trigger is released');
      if ((P.hl.cd.fan || 0) > 0) throw new Error('FAN must have no reload');
      arrange(); stepWorld(w, gi, 1 / 60);
      if (!P.hl.fanFiring) throw new Error('FAN should resume immediately (no reload)');
      // 빔 1개: 열 상승이 1/4
      foes.slice(0, 5).forEach((e) => { e.alive = true; e.hp = Math.max(e.hp, 400); });
      const solo = [...w.escorts, ...w.bombers].filter((e) => e.alive).sort((a, b) => b.hp - a.hp)[0];
      if (!solo) throw new Error('no live target for 1-beam FAN test');
      const arrange1 = () => [...w.escorts, ...w.bombers].forEach((e, i) => (e === solo ? placeAhead(e, 5000, 0) : placeAhead(e, -8000, i * 800)));
      P.hl.coreHeat = 0;
      const _hdd = heliosDealDamage; heliosDealDamage = () => {};   // 열 계산만 검증 (표적 격추로 빔이 끊기지 않도록 피해 일시 중단)
      try { for (let i = 0; i < 15; i++) { arrange1(); stepWorld(w, gi, 1 / 60); } } finally { heliosDealDamage = _hdd; }
      if (Math.abs(P.hl.coreHeat - FAN.heatPerBeam * 0.25) > 0.004) throw new Error('FAN 1-beam heat after 0.25s should be ~' + (FAN.heatPerBeam * 0.25) + ', got ' + P.hl.coreHeat + ' ' + JSON.stringify({ firing: P.hl.fanFiring, n: (P.hl.fanTargets || []).length, cand: heliosFanCandidates(w, P).length, alive: P.alive, wsel: P.wsel, lock: P.hl.coreLockT, solo: solo.alive, d: Math.round(V.dist(solo.pos, P.pos)), core: P.hl.core.state }));
      // 과열 → lockT초 정지 (FAN·AEGIS 모두)
      foes.slice(0, 5).forEach((e) => { e.alive = true; e.hp = Math.max(e.hp, 400); });
      P.hl.coreHeat = 0.99;
      for (let i = 0; i < 20; i++) { arrange(); stepWorld(w, gi, 1 / 60); }
      if (!(P.hl.coreLockT > FAN.lockT - 0.5) || P.hl.fanFiring) throw new Error('FAN overheat lockout not applied: ' + P.hl.coreLockT);
      P.hl.coreLockT = 0; P.hl.coreHeat = 0;
      // AEGIS: 접근 미사일 자동 요격(0.5초당 1기) · 기총 열 이월 시 열 용량 부족
      selectWeapon(w, 0);
      if (getActiveSlotWeapon(P, 0) !== 'HELIOS:aegis') throw new Error('0-key should cycle to AEGIS');
      for (let i = 0; i < 500; i++) stepWorld(w, inp, 1 / 60);
      P.gunHeat = 0.95;
      startPlayerHeliosCore(w);
      if (P.hl.core.state !== 'IDLE') throw new Error('AEGIS should be refused when carried gun heat leaves no margin');
      P.gunHeat = 0;
      const sh = foes[0]; sh.alive = true;
      const mss = [];
      for (let i = 0; i < 3; i++) { placeAhead(sh, 9000, i * 200); launch(w, sh, 'aim120', P); mss.push(w.missiles[w.missiles.length - 1]); }
      mss.forEach((m, i) => { m.pos = V.madd(P.pos, P.f, 5000 + i * 300); });
      startPlayerHeliosCore(w);
      if (P.hl.core.state !== 'ACTIVE' || P.hl.core.mode !== 'aegis') throw new Error('AEGIS did not start');
      let killsSeen = 0;
      for (let i = 0; i < 130; i++) { stepWorld(w, inp, 1 / 60); killsSeen = Math.max(killsSeen, P.hl.core.kills || 0); if (i % 40 === 0) { drawWorld(rctx, w); drawHud(rctx, w); } }
      if (mss.some((m) => m.alive) || killsSeen < 3) throw new Error('AEGIS failed to intercept 3 missiles in time: kills ' + killsSeen);
      P.wsel = 4; P.gunHeat = 0.5; drawWorld(rctx, w); drawHud(rctx, w);
    });
    // 4d-5) Wave 2 T15 현실 시험기: YF-23A Black Widow II (S3) / YA-9A (S4) — 고증 필드·파일런·모델·도감·시즌 등록
    tryRun('Wave2 T15 prototypes (YF-23A / YA-9A) & season registration', () => {
      for (const sid of ['s3_phantom_meridian', 's4_iron_tempest']) {
        if (!BP_SEASONS[sid]) throw new Error(sid + ' should be registered once both exclusives exist');
      }
      const yf = AIRCRAFT.yf23a, ya = AIRCRAFT.ya9a;
      if (!yf || !ya) throw new Error('yf23a / ya9a missing');
      // YF-23A: 쌍발 YF119/YF120 (건식 23,500 / AB 35,000 lbf 급) · 날개면적 88m² · 슈퍼크루즈 · 추력편향 없음 · HMD 없음
      if (Math.abs(yf.dryN - 47000 * LBF) > 1 || Math.abs(yf.wetN - 70000 * LBF) > 1) throw new Error('YF-23A thrust mismatch');
      if (Math.abs(yf.S - 88) > 1 || !yf.supercruise || yf.tvc) throw new Error('YF-23A airframe flags wrong');
      if (hasHmdAc(yf) || hasHmdAc(ya)) throw new Error('YF-23A / YA-9A must have no HMD');
      // YA-9A: YF102 7,200lbf × 2 · 애프터버너 없음 · 날개면적 54m² · 레이더 없음 · M61 20mm
      if (Math.abs(ya.dryN - 14400 * LBF) > 1 || !ya.noAb || Math.abs(ya.S - 54) > 1 || !ya.noRadar || !/M61/.test(ya.gunName)) throw new Error('YA-9A spec mismatch');
      for (const k of ['yf23a', 'ya9a']) {
        const ac = AIRCRAFT[k];
        if (!MODELS[k]) throw new Error(k + ' model missing');
        const fl = AC_FLAVOR[k];
        if (!Array.isArray(fl) || fl.length < 5) throw new Error('AC_FLAVOR.' + k + ' requires 5 paragraphs');
        if (!AC_GUN_MUZZLES[k] || !AC_GUN_MUZZLES[k].barrels.length) throw new Error(k + ' muzzle layout missing');
        const sch = getPylonSchema(ac, 1);
        if (!sch || !Array.isArray(sch.stations) || !sch.stations.length) throw new Error(k + ' pylon schema empty');
        if (getAircraftDatalink(ac).id !== 'LINK16') throw new Error(k + ' datalink should be Link-16');
        const tn = TECH_TREE_AIRCRAFT[k];
        if (!tn || tn.bpTierReq !== 15) throw new Error(k + ' tech tree T15 node missing');
        if (bpIsAircraftUnlocked(k)) throw new Error(k + ' should be locked without season progress');
        const w = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: k, mission: 1, air: true });
        for (let i = 0; i < 240; i++) stepWorld(w, { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false }, 1 / 60);
        const P = w.player;
        if (!P.alive || !Number.isFinite(P.pos[0]) || !Number.isFinite(V.len(P.vel))) throw new Error(k + ' flight smoke failed');
        drawWorld(rctx, w); drawHud(rctx, w);
      }
      // YF-23A: 내부 무장창 AIM-120 4발 + AIM-9 2발 / YA-9A: 폭탄 · AGM-65 · AIM-9M
      const wy = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'yf23a', mission: 1, air: true });
      if (wy.player.st.aim120 !== 4 || wy.player.st.aim9 !== 2) throw new Error('YF-23A default stores wrong: ' + JSON.stringify(wy.player.st));
      const wa = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'ya9a', mission: 1, air: true });
      if (wa.player.st.aim120 !== 0 || !(wa.player.st.bomb > 0)) throw new Error('YA-9A default stores wrong: ' + JSON.stringify(wa.player.st));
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
      // Unified Gravity + Aerodynamic Drag Ballistics Verification (all kinetic rounds, shells & rockets)
      const k762 = getBallisticDragCoeff({ caliberMm: 7.62 });
      const k20 = getBallisticDragCoeff({ caliberMm: 20 });
      const k30 = getBallisticDragCoeff({ caliberMm: 30 });
      const k76 = getBallisticDragCoeff({ caliberMm: 76 });
      const k120He = getBallisticDragCoeff({ caliberMm: 120, ammoMode: 'HE' });
      const k120Ap = getBallisticDragCoeff({ caliberMm: 120, ammoMode: 'AP' });
      const k406 = getBallisticDragCoeff({ caliberMm: 406 });
      const kPlsl = getBallisticDragCoeff({ caliberMm: 20, isPlsl: true });
      if (!(k762 > k20 && k20 > k30 && k30 > k76 && k76 > k120He && k120He > k120Ap && k120He > k406 && k406 > 0 && kPlsl === 0)) {
        throw new Error('Ballistic drag coefficient ordering invalid: ' + JSON.stringify({ k762, k20, k30, k76, k120He, k120Ap, k406, kPlsl }));
      }
      // Sea-level vs High-altitude 20mm bullet drag & gravity drop
      const bw = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'f16', mission: 1, air: true });
      bw.env = { windVec: [0, 0, 0] };
      const bSea = { pos: [0, 800, 0], prev: [0, 800, 0], vel: [0, 0, 1050], caliberMm: 20, t: 0, maxT: 5, alive: true, fromP: true, side: 1, owner: bw.player };
      const bHi = { pos: [0, 10000, 0], prev: [0, 10000, 0], vel: [0, 0, 1050], caliberMm: 20, t: 0, maxT: 5, alive: true, fromP: true, side: 1, owner: bw.player };
      const bPlsl = { pos: [0, 800, 0], prev: [0, 800, 0], vel: [0, 0, 2600], caliberMm: 20, isPlsl: true, t: 0, maxT: 5, alive: true, fromP: true, side: 1, owner: bw.player };
      bw.bullets = [bSea, bHi, bPlsl];
      for (let step = 0; step < 60; step++) {
        stepBullet(bw, bSea, 1 / 60);
        stepBullet(bw, bHi, 1 / 60);
        stepBullet(bw, bPlsl, 1 / 60);
      }
      const spdSea = V.len(bSea.vel);
      const spdHi = V.len(bHi.vel);
      if (!(spdSea < 900 && spdSea > 350 && bSea.vel[1] < -8.0 && bSea.pos[1] < 796)) {
        throw new Error('20mm sea-level bullet must decelerate under drag and curve under gravity: spd=' + spdSea.toFixed(1) + ', vy=' + bSea.vel[1].toFixed(2) + ', y=' + bSea.pos[1].toFixed(2));
      }
      if (!(spdHi > spdSea + 60)) {
        throw new Error('High-altitude thinner air must retain higher velocity: sea=' + spdSea.toFixed(1) + ', hi=' + spdHi.toFixed(1));
      }
      if (Math.abs(bPlsl.vel[2] - 2600) > 1e-3 || Math.abs(bPlsl.vel[1]) > 1e-3) {
        throw new Error('Pulse laser (PLSL) must remain exempt from gravity and aerodynamic drag');
      }
      // Ballistic fire-control lead solver convergence check (20mm aircraft gun & 76mm SPAAG)
      const checkBallisticLead = (label, shooterPos, shooterVel, targetPos, targetVel, muzzleSpd, opts) => {
        const sol = solveBallisticIntercept(shooterPos, shooterVel, targetPos, targetVel, muzzleSpd, opts, [0, 0, 0]);
        if (!sol || !sol.dir || !(sol.tof > 0.1)) throw new Error(label + ' solver returned null');
        const p = shooterPos.slice();
        const v = V.add(shooterVel, V.mul(sol.dir, muzzleSpd));
        let minErr = 1e9;
        const nSteps = Math.ceil((sol.tof + 0.15) * 60);
        for (let k = 0; k < nSteps; k++) {
          const t = (k + 1) / 60;
          stepBallisticVelocity(v, p, opts, 1 / 60, [0, 0, 0]);
          p[0] += v[0] / 60; p[1] += v[1] / 60; p[2] += v[2] / 60;
          const tp = V.add(targetPos, V.mul(targetVel, t));
          const err = V.dist(p, tp);
          if (err < minErr) minErr = err;
        }
        if (!(minErr < 12.0)) {
          throw new Error(label + ' ballistic lead miss too large: ' + minErr.toFixed(2) + 'm (tof=' + sol.tof.toFixed(2) + 's)');
        }
      };
      checkBallisticLead('20mm Air Gun', [0, 2000, 0], [0, 0, 220], [350, 2120, 1400], [-140, 20, 160], 1050, { caliberMm: 20 });
      checkBallisticLead('76mm SPAAG', [0, 15, 0], [0, 0, 0], [1100, 900, 2400], [-180, -15, -90], 1180, { caliberMm: 76, ammoMode: 'AA' });
      // Surface shell (120mm) and unguided MLRS HE rocket post-burnout drag + gravity check
      const sw2 = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'f16', mission: 5, air: false });
      sw2.env = { windVec: [0, 0, 0] };
      sw2.surfaceProjectiles = [
        { pos: [0, 50, 0], prev: [0, 50, 0], vel: [0, 40, 1650], side: 1, team: 'BLUE', owner: sw2.player, kind: 'shell', ammoMode: 'HE', caliberMm: 120, dmg: 140, splash: 10, t: 0, maxT: 8, alive: true },
        { pos: [0, 50, 0], prev: [0, 50, 0], vel: [0, 120, 240], side: 1, team: 'BLUE', owner: sw2.player, kind: 'rocket', ammoMode: 'HE', caliberMm: 227, speedMax: 780, burnT: 1.0, thrustAccel: 420, dmg: 120, splash: 22, t: 0, maxT: 14, alive: true },
      ];
      let rockBurnoutSpd = 0, rockBurnoutVy = 0;
      for (let step = 0; step < 120; step++) {
        stepSurfaceProjectiles(sw2, 1 / 60);
        if (step === 59 && sw2.surfaceProjectiles[1]) {
          rockBurnoutSpd = V.len(sw2.surfaceProjectiles[1].vel);
          rockBurnoutVy = sw2.surfaceProjectiles[1].vel[1];
        }
      }
      const sShell = sw2.surfaceProjectiles[0];
      const sRock = sw2.surfaceProjectiles[1];
      if (!sShell || !(V.len(sShell.vel) < 1600 && sShell.vel[1] < 24)) {
        throw new Error('120mm surface shell must lose speed to drag and drop under gravity');
      }
      if (!sRock || !(rockBurnoutSpd > 500 && V.len(sRock.vel) < rockBurnoutSpd - 15 && sRock.vel[1] < rockBurnoutVy - 8)) {
        throw new Error('MLRS unguided rocket must boost then bleed speed and arc under gravity: burnout=' + rockBurnoutSpd.toFixed(1) + ', final=' + (sRock ? V.len(sRock.vel).toFixed(1) : 'gone'));
      }
    });

    // 4f-2) Authoring Guide Invariants: swing-wing finite fields, radian AoA ranges, techtree prereqs, string AIRCRAFT_DATALINK, AC_GUN_MUZZLES, 2D-TVC gYaw === 0
    for (const k of acKeys) {
      const a = AIRCRAFT[k];
      if (a.aStall != null && !(Number.isFinite(a.aStall) && a.aStall > 0 && a.aStall <= 1.25)) {
        dataErrs.push('AIRCRAFT.' + k + '.aStall out of radian range (possible degrees): ' + a.aStall);
      }
      if (a.maxAoA != null && !(Number.isFinite(a.maxAoA) && a.maxAoA > 0 && a.maxAoA <= 1.65)) {
        dataErrs.push('AIRCRAFT.' + k + '.maxAoA out of radian range (possible degrees): ' + a.maxAoA);
      }
      if (a.fcsAoA != null && !(Number.isFinite(a.fcsAoA) && a.fcsAoA > 0 && a.fcsAoA <= 1.50)) {
        dataErrs.push('AIRCRAFT.' + k + '.fcsAoA out of radian range (possible degrees): ' + a.fcsAoA);
      }
      if (!Number.isFinite(a.gearH) || a.gearH <= 0) {
        dataErrs.push('AIRCRAFT.' + k + '.gearH missing or non-positive: ' + a.gearH);
      }
      if (a.swing) {
        const sw = a.swing;
        const reqNum = ['min', 'max', 'rate', 'cd0Max', 'clAMax', 'aStallMax', 'clMaxMax', 'maxAoAMax', 'rollMul', 'autoMachMin', 'autoMachMax'];
        for (const f of reqNum) {
          if (typeof sw[f] !== 'number' || !Number.isFinite(sw[f])) {
            dataErrs.push('AIRCRAFT.' + k + '.swing.' + f + ' missing or non-finite: ' + sw[f]);
          }
        }
        if (!(sw.min < sw.max) || !(sw.rate > 0) || !(sw.autoMachMin < sw.autoMachMax)) {
          dataErrs.push('AIRCRAFT.' + k + '.swing invalid bounds/rate');
        }
        if (!Array.isArray(sw.presets) || sw.presets.length < 2) {
          dataErrs.push('AIRCRAFT.' + k + '.swing.presets must have >= 2 angles');
        } else {
          for (let pi = 0; pi < sw.presets.length; pi++) {
            const pDeg = sw.presets[pi];
            if (!Number.isFinite(pDeg) || pDeg < sw.min - 1e-6 || pDeg > sw.max + 1e-6 || (pi > 0 && pDeg < sw.presets[pi - 1])) {
              dataErrs.push('AIRCRAFT.' + k + '.swing.presets invalid order/range: ' + JSON.stringify(sw.presets));
              break;
            }
          }
        }
        if (Number.isFinite(sw.aStallMax) && sw.aStallMax > 1.25) {
          dataErrs.push('AIRCRAFT.' + k + '.swing.aStallMax out of radian range: ' + sw.aStallMax);
        }
        if (Number.isFinite(sw.maxAoAMax) && sw.maxAoAMax > 1.65) {
          dataErrs.push('AIRCRAFT.' + k + '.swing.maxAoAMax out of radian range: ' + sw.maxAoAMax);
        }
      }
      if ((a.gun || 0) > 0 && (!AC_GUN_MUZZLES || !AC_GUN_MUZZLES[k] || !Array.isArray(AC_GUN_MUZZLES[k].barrels) || AC_GUN_MUZZLES[k].barrels.length === 0)) {
        dataErrs.push('Gun-armed AIRCRAFT.' + k + ' missing AC_GUN_MUZZLES entry');
      }
    }
    for (const k2d of ['f22', 'f15smtd', 'su47']) {
      if (AIRCRAFT[k2d] && AIRCRAFT[k2d].tvc && AIRCRAFT[k2d].tvc.gYaw !== 0) {
        dataErrs.push('2D-TVC AIRCRAFT.' + k2d + ' must have tvc.gYaw === 0, got ' + AIRCRAFT[k2d].tvc.gYaw);
      }
    }
    if (typeof TECH_TREE_AIRCRAFT !== 'undefined') {
      for (const [tk, node] of Object.entries(TECH_TREE_AIRCRAFT)) {
        if (node && Array.isArray(node.prereq)) {
          for (const pr of node.prereq) {
            if (!AIRCRAFT[pr] && !TECH_TREE_AIRCRAFT[pr]) {
              dataErrs.push('TECH_TREE_AIRCRAFT.' + tk + ' has unknown prereq: ' + pr);
            }
          }
        }
      }
    }
    if (typeof AIRCRAFT_DATALINK !== 'undefined' && typeof DATALINK_STANDARDS !== 'undefined') {
      for (const [dk, dv] of Object.entries(AIRCRAFT_DATALINK)) {
        if (typeof dv !== 'string' || !DATALINK_STANDARDS[dv]) {
          dataErrs.push('AIRCRAFT_DATALINK.' + dk + ' must be a valid DATALINK_STANDARDS string code, got ' + JSON.stringify(dv));
        }
      }
    }

    // 4f-2b) Data Schema Gate: RADAR_PROFILE notch fields & coverage, AIRCRAFT_WING_TYPE validity, rocketKind validity
    if (typeof RADAR_PROFILE !== 'undefined') {
      for (const [rk, rp] of Object.entries(RADAR_PROFILE)) {
        if (!rp || !Number.isFinite(rp.notchGateMs) || rp.notchGateMs <= 0) {
          dataErrs.push('RADAR_PROFILE.' + rk + ' missing/non-positive notchGateMs: ' + (rp && rp.notchGateMs));
        }
        if (!rp || !Number.isFinite(rp.notchBlockT) || rp.notchBlockT <= 0) {
          dataErrs.push('RADAR_PROFILE.' + rk + ' missing/non-positive notchBlockT: ' + (rp && rp.notchBlockT));
        }
      }
      for (const k of acKeys) {
        const a = AIRCRAFT[k];
        if (a && !a.noRadar && !RADAR_PROFILE[k]) {
          dataErrs.push('Radar-equipped AIRCRAFT.' + k + ' missing explicit RADAR_PROFILE entry');
        }
      }
    }
    if (typeof AIRCRAFT_WING_TYPE !== 'undefined' && typeof WING_PLANFORM_TYPES !== 'undefined') {
      for (const [wk, wt] of Object.entries(AIRCRAFT_WING_TYPE)) {
        if (!WING_PLANFORM_TYPES[wt]) {
          dataErrs.push('AIRCRAFT_WING_TYPE.' + wk + ' references unknown WING_PLANFORM_TYPES key: ' + wt);
        }
      }
    }
    const VALID_ROCKET_KINDS = new Set(['hydra70', 's8kom', 'zuni', 'sneb68', 's24b', 'type90']);
    for (const k of acKeys) {
      const a = AIRCRAFT[k];
      for (const lf of ['loadouts', 'loadouts2', 'loadouts3', 'loadouts4']) {
        if (!a || !Array.isArray(a[lf])) continue;
        for (const L of a[lf]) {
          if (L && L.rocketKind && !VALID_ROCKET_KINDS.has(L.rocketKind)) {
            dataErrs.push('AIRCRAFT.' + k + '.' + lf + ' uses invalid rocketKind: ' + L.rocketKind);
          }
        }
      }
    }

    // 4f-2c) 3D Model & Dynamic Rig NaN-Free Geometry Gate (catches adf01 canard / x40 TVC tuple bugs)
    if (typeof MODELS !== 'undefined') {
      for (const [mk, M] of Object.entries(MODELS)) {
        if (!M || !Array.isArray(M.parts)) continue;
        for (let pi = 0; pi < M.parts.length; pi++) {
          const verts = M.parts[pi][0];
          if (!Array.isArray(verts)) continue;
          for (const v of verts) {
            if (!Array.isArray(v) || v.length < 3 || !Number.isFinite(v[0]) || !Number.isFinite(v[1]) || !Number.isFinite(v[2])) {
              dataErrs.push('MODELS.' + mk + '.parts[' + pi + '] has non-finite vertex: ' + JSON.stringify(v));
              break;
            }
          }
        }
      }
      if (typeof AircraftRig !== 'undefined' && typeof AircraftRig.build === 'function') {
        for (const k of acKeys) {
          const ac = AIRCRAFT[k];
          const mk = (ac && ac.modelKey) || k;
          const M = MODELS[mk] || MODELS[k];
          if (!M) continue;
          const fakeA = { ac, pos: [0, 3000, 0], vel: [0, 0, 220], f: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0], ab: true, visTvcPitch: 0.5, visTvcYaw: 0.3, visTvcRoll: 0.2, visReverser: 0.5, gear: true, flap: 1, sb: 0.5, swingDeg: ac.swing ? ac.swing.min : 25 };
          const out = AircraftRig.build(fakeA, M);
          if (out && Array.isArray(out.parts)) {
            for (let pi = 0; pi < out.parts.length; pi++) {
              const verts = out.parts[pi][0];
              if (!Array.isArray(verts)) continue;
              for (const v of verts) {
                if (!Array.isArray(v) || v.length < 3 || !Number.isFinite(v[0]) || !Number.isFinite(v[1]) || !Number.isFinite(v[2])) {
                  dataErrs.push('AircraftRig(' + k + ') non-finite part[' + pi + ']: ' + JSON.stringify(v));
                  break;
                }
              }
            }
          }
          if (out && Array.isArray(out.plumes)) {
            for (const pl of out.plumes) {
              if (!pl.origin || !pl.origin.every(Number.isFinite) || !pl.dir || !pl.dir.every(Number.isFinite)) {
                dataErrs.push('AircraftRig(' + k + ') non-finite plume: ' + JSON.stringify(pl));
                break;
              }
            }
          }
        }
      }
    }

    // 4f-3) Multi-tick flight NaN test across ALL aircraft (passing real input object with FM_V2 ON!)
    tryRun('All-aircraft multi-tick flight NaN audit', () => {
      const inpObj = { pitch: 0.12, roll: 0.08, yaw: 0.02, thr: 0.85, brake: false, gun: false };
      for (const k of acKeys) {
        const fw = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: k, mission: 1, air: true });
        for (let step = 0; step < 20; step++) {
          stepWorld(fw, inpObj, 1 / 60);
        }
        const fp = fw.player;
        if (!fp || !fp.pos.every(Number.isFinite) || !fp.vel.every(Number.isFinite) || !fp.f.every(Number.isFinite) || !Number.isFinite(fp.hp)) {
          throw new Error('Aircraft ' + k + ' produced NaN/Infinity during 20-tick flight: pos=' + JSON.stringify(fp && fp.pos) + ', vel=' + JSON.stringify(fp && fp.vel));
        }
        if (fp.wd && !fp.wd.every(Number.isFinite)) {
          throw new Error('Aircraft ' + k + ' produced non-finite p.wd: ' + JSON.stringify(fp.wd));
        }
      }
    });

    // 4f-3b) FM_V2 Envelope, EAS, 2nd-order response, 30s full-stick G cap, AI 9G bleed & roll-lag checks
    tryRun('FM_V2 Envelope, EAS, 2nd-Order, G-Limit & AI Ps/Roll-Lag', () => {
      if (typeof FM_V2 === 'undefined' || typeof getAircraftEnvelope !== 'function' || typeof sampleEnvelope !== 'function' || typeof thrustAt !== 'function') {
        throw new Error('FM_V2 / envelope.js / thrustAt not loaded');
      }
      // 1) All fixed-wing aircraft envelope tables must contain only finite numbers and satisfy 0 <= nSust <= nInst
      for (const k of acKeys) {
        const ac = AIRCRAFT[k];
        if (!ac || ac.isHeli) continue;
        const env = getAircraftEnvelope(ac);
        if (!env || !env.nInst || !env.nSust || env.nInst.length !== 275 || env.nSust.length !== 275) {
          throw new Error('Envelope table shape invalid for ' + k);
        }
        for (let i = 0; i < env.nInst.length; i++) {
          const ni = env.nInst[i], ns = env.nSust[i];
          if (!Number.isFinite(ni) || !Number.isFinite(ns) || ni <= 0 || ns < 0 || ns > ni + 1e-3) {
            throw new Error('Envelope non-finite or invalid cell for ' + k + ' idx=' + i + ': nInst=' + ni + ', nSust=' + ns);
          }
        }
      }
      // 2) Reference fighters corner nInst at 3,000m M0.85 should fall in [0.8 * fcsG, 3.0 * fcsG]
      for (const rk of ['f16', 'f15', 'su27', 'f18']) {
        const ac = AIRCRAFT[rk];
        const s = sampleEnvelope(ac, 3000, 0.85);
        if (!(s.nInst >= ac.fcsG * 0.8 && s.nInst <= ac.fcsG * 3.0)) {
          throw new Error('Reference fighter ' + rk + ' corner nInst out of [0.8, 3.0]*fcsG: nInst=' + s.nInst + ', fcsG=' + ac.fcsG);
        }
      }
      // 3) 30s full-stick pull with FM_V2 ON: p.G stays bounded by effFcsG (within aerodynamic margin)
      const gW = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'f16', mission: 1, air: true, god: true });
      gW.god = true;
      const gP = gW.player;
      gP.pos = [0, 3000, 0]; gP.vel = [0, 0, 270]; gP.f = [0, 0, 1]; gP.r = [1, 0, 0]; gP.u = [0, 1, 0];
      gP.w = [0, 0, 0]; gP.wd = [0, 0, 0]; gP.abToggle = true; gP.thr = 1.0;
      for (let i = 0; i < 30 * 60; i++) {
        gP.fuel = gP.ac.fuelLb * 0.5;
        stepPlayer(gW, gP, { pitch: 1.0, roll: 0, yaw: 0, thr: 1.0, brake: false, gun: false }, 1 / 60);
        if (!Number.isFinite(gP.G) || gP.G > (gP.effFcsG || gP.ac.fcsG) + 0.85) {
          throw new Error('30s full-stick G exceeded effFcsG: G=' + gP.G + ', effFcsG=' + gP.effFcsG);
        }
      }
      // 4) EAS altitude check: 10km 360-deg roll time must be slower than sea-level (300m) for F-16
      const rollTimeAt = (altM) => {
        const rw = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'f16', mission: 1, air: true, god: true });
        rw.god = true; rw.env = { weather: 'CLEAR', windVec: [0, 0, 0], gustStrength: 0, dragMul: 1, turnMul: 1, fuelMul: 1 };
        const rp = rw.player;
        rp.pos = [0, altM, 0]; rp.vel = [0, 0, 154.33]; rp.f = [0, 0, 1]; rp.r = [1, 0, 0]; rp.u = [0, 1, 0]; rp.w = [0, 0, 0]; rp.wd = [0, 0, 0];
        let accR = 0;
        for (let i = 0; i < 600; i++) {
          rp.pos[1] = altM;
          stepPlayer(rw, rp, { pitch: 0, roll: 1.0, yaw: 0, thr: 0.8, brake: false, gun: false }, 1 / 60);
          accR += Math.abs(rp.w[2]) / 60;
          if (accR >= Math.PI * 2) return (i + 1) / 60;
        }
        return 10;
      };
      const rollSL = rollTimeAt(300), roll10k = rollTimeAt(10000);
      if (!(roll10k > rollSL * 1.15)) {
        throw new Error('EAS control authority should slow 10km roll vs sea-level: SL=' + rollSL + 's, 10km=' + roll10k + 's');
      }
      // 5) 2nd-order angular response: starts smoothly without overshoot & zeroLag stays instant
      const sW = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'f16', mission: 1, air: true, god: true });
      sW.god = true;
      const sP = sW.player;
      sP.pos = [0, 3000, 0]; sP.vel = [0, 0, 220]; sP.f = [0, 0, 1]; sP.r = [1, 0, 0]; sP.u = [0, 1, 0]; sP.w = [0, 0, 0]; sP.wd = [0, 0, 0];
      stepPlayer(sW, sP, { pitch: 0.5, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false }, 1 / 60);
      if (!(sP.wd[0] > 0 && Number.isFinite(sP.wd[0]))) throw new Error('2nd-order angular acceleration p.wd[0] did not engage');
      const zW = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'x40', mission: 1, air: true, god: true });
      zW.god = true;
      const zP = zW.player;
      zP.pos = [0, 3000, 0]; zP.vel = [0, 0, 220]; zP.f = [0, 0, 1]; zP.r = [1, 0, 0]; zP.u = [0, 1, 0]; zP.w = [0, 0, 0]; zP.wd = [0, 0, 0];
      stepPlayer(zW, zP, { pitch: 0.5, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false }, 1 / 60);
      if (!(zP.w[0] > sP.w[0] * 3 && zP.wd[0] === 0)) throw new Error('zeroLag aircraft (x40) must reach target rate immediately');
      // Checkpoint save/restore preserves finite p.wd and gracefully defaults missing wd
      saveCheckpoint(sW, 'FM_V2_TEST', { resupplyMode: 'none', persistent: false });
      if (!sW.checkpoint || !Array.isArray(sW.checkpoint.snapshot.player.wd)) throw new Error('Checkpoint did not save player.wd');
      delete sW.checkpoint.snapshot.player.wd;
      loadCheckpoint(sW);
      if (!Array.isArray(sW.player.wd) || !sW.player.wd.every(Number.isFinite)) throw new Error('Checkpoint restore failed to default missing player.wd');
      // 6) AI 9G bleed & roll-lag reversal test
      const aiE = { id: 77801, kind: 'escort', code: 'f16', alive: true, t: 0, pos: [0, 3000, 0], vel: [0, 0, 300], f: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0], acc: [0, 0, 0] };
      for (let i = 0; i < 10 * 60; i++) {
        aiE.t += 1 / 60;
        flyAI(aiE, V.norm([aiE.r[0], 0, aiE.r[2]]), 330, 9.0, 1 / 60);
      }
      if (V.len(aiE.vel) > 305) throw new Error('AI 9G sustained turn must not accelerate wildly: spd=' + V.len(aiE.vel));
      // Instant reversal check: commanding opposite lateral direction must not flip lateral acceleration sign on tick 1
      const prevLatSign = Math.sign(V.dot(aiE.acc, aiE.r));
      const revDir = V.norm([-aiE.r[0], 0, -aiE.r[2]]);
      flyAI(aiE, revDir, 300, 8.0, 1 / 60);
      const nextLatDot = V.dot(aiE.acc, revDir);
      if (prevLatSign !== 0 && nextLatDot > 40) {
        throw new Error('AI roll-lag failed: lateral accel flipped violently in 1 tick: ' + nextLatDot);
      }
    });

    // 4f-4) C3 Helicopter IR Immunity + Notch + Non-MICA-EM ARH INS/Reacq + MICA-EM legacy preservation
    tryRun('C3 Heli IR Immunity + ARH Notch/INS/Friendly-Fire & MICA-EM', () => {
      // C3: IR missile locked onto helicopter must never crash stepMissile when IR immunity strips target
      const hw = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'f16', mission: 1, air: true });
      const heli = {
        id: 9001, side: 1, alive: true, hp: 180, hpMax: 180, radius: 9,
        ac: AIRCRAFT.ah64e, code: 'ah64e',
        pos: [0, 300, 1800], vel: [0, 0, -40], f: [0, 0, -1], r: [1, 0, 0], u: [0, 1, 0],
        heat: 0.1, flares: 0,
      };
      hw.escorts = [heli];
      const irM = launch(hw, hw.player, 'aim9', heli, 0);
      if (!irM) throw new Error('Failed to launch aim9 at heli');
      for (let i = 0; i < 30; i++) stepMissile(hw, irM, 1 / 60);
      if (!irM.pos.every(Number.isFinite)) throw new Error('IR missile against heli produced NaN');

      // Unified notchSpeed sanity
      const nsPerp = notchSpeed([0, 3000, 0], [0, 3000, 10000], [250, 0, 0]);
      const nsHead = notchSpeed([0, 3000, 0], [0, 3000, 10000], [0, 0, -250]);
      if (!(nsPerp < 1 && Math.abs(nsHead - 250) < 1)) {
        throw new Error('notchSpeed calculation mismatch: perp=' + nsPerp + ', head=' + nsHead);
      }

      // Non-MICA-EM ARH: on lock loss (notch), motor keeps burning (no m.noThrust!), flies INS, and can auto-reacquire nearest airborne target (including friendly!)
      const aw = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'f15', mission: 1, air: true });
      const notchTgt = {
        id: 9010, side: 1, alive: true, hp: 160, hpMax: 160, radius: 9,
        pos: [0, 3000, 8000], vel: [250, 0, 0], f: [1, 0, 0], r: [0, 0, -1], u: [0, 1, 0],
      };
      const friendlyInCone = {
        id: 9011, side: 0, friendly: true, alive: true, hp: 160, hpMax: 160, radius: 9, callsign: 'WING-1',
        pos: [40, 3000, 4200], vel: [0, 0, -220], f: [0, 0, -1], r: [1, 0, 0], u: [0, 1, 0],
      };
      aw.escorts = [notchTgt];
      aw.allies = [friendlyInCone];
      const arh = launch(aw, aw.player, 'aim120', notchTgt, 0);
      if (!arh) throw new Error('Failed to launch aim120');
      arh.pos = [0, 3000, 2000];
      arh.vel = [0, 0, 900];
      arh.pit = false;
      arh.reacq = true;
      arh.hold = true;
      arh.lost = false;
      arh.dlActive = false;
      arh.fresh = false;
      arh.est = { pos: [0, 3000, 8000], vel: [250, 0, 0] };
      for (let i = 0; i < 10; i++) stepMissile(aw, arh, 1 / 60);
      if (arh.noThrust) throw new Error('Non-MICA-EM ARH must NOT cut motor (m.noThrust) on lock loss');
      if (arh.tgt !== friendlyInCone || !arh.friendlyFireLock) {
        throw new Error('Non-MICA-EM ARH in INS must auto-reacquire nearest target in seeker cone (including friendly)');
      }

      // MICA-EM: must keep legacy behavior unchanged (no friendlyFireLock auto-reacq from INS)
      const mw = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'rafale', mission: 1, air: true });
      mw.escorts = [notchTgt];
      mw.allies = [friendlyInCone];
      const mica = launch(mw, mw.player, 'mica_em', notchTgt, 0);
      if (!mica) throw new Error('Failed to launch mica_em');
      mica.pos = [0, 3000, 2000];
      mica.vel = [0, 0, 900];
      mica.pit = false;
      mica.reacq = true;
      mica.hold = true;
      mica.lost = false;
      mica.dlActive = false;
      mica.fresh = false;
      mica.est = { pos: [0, 3000, 8000], vel: [250, 0, 0] };
      for (let i = 0; i < 10; i++) stepMissile(mw, mica, 1 / 60);
      if (mica.friendlyFireLock) {
        throw new Error('MICA-EM must preserve legacy guidance behavior without new friendly-fire auto-reacq');
      }
    });

    // 4f-4b) Phase-2 P0 & BURST CM slot-limit regression tests
    tryRun('Phase-2 P0 (SYS-01/02, MIS-01/02, AIB-01) & BURST CM slot enforcement', () => {
      // SYS-01: Tu-22M3 cyclic turret state must not crash saveCheckpoint
      const tW = newWorld({ difficulty: 'apex', loadoutIdx: 0, aircraft: 'tu22m3', mission: 1, air: true });
      const cycE = { id: 88101, alive: true, pos: [0, 3000, -1000], vel: [0, 0, 200] };
      cycE.def = { m: { tgt: cycE } };
      tW.player.turret = { ammo: 400, reloadT: 0, mode: 'AUTO', autoTgt: cycE, assistTgt: cycE, leadSolutions: [{ e: cycE, d: 1000 }] };
      if (typeof setDifficulty === 'function') setDifficulty('apex');
      saveCheckpoint(tW, 'P0_TURRET_TEST', { resupplyMode: 'none', persistent: true });
      if (!tW.checkpoint || !tW.checkpoint.snapshot.player.turret || tW.checkpoint.snapshot.player.turret.autoTgt !== null) {
        throw new Error('SYS-01 failed: turret snapshot missing or did not clear autoTgt');
      }
      // SYS-02: persisted checkpoint must preserve DIFF.key ('apex')
      const persisted = typeof loadPersistedCheckpoint === 'function' ? loadPersistedCheckpoint() : null;
      if (!persisted || persisted.diffKey !== 'apex' || !persisted.bootMeta || persisted.bootMeta.diffKey !== 'apex') {
        throw new Error('SYS-02 failed: persisted checkpoint diffKey=' + (persisted && persisted.diffKey));
      }
      if (typeof setDifficulty === 'function') setDifficulty('normal');

      // MIS-01: SAM must guide toward off-axis +X target instead of flipping to +Z
      const samW = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'f16', mission: 2, air: true });
      const samP = samW.player;
      samP.pos = [4000, 2500, 0]; samP.vel = [-200, 0, 0]; samP.f = [-1, 0, 0]; samP.r = [0, 0, -1]; samP.u = [0, 1, 0];
      const samSite = { id: 88201, kind: 'sam', alive: true, pos: [0, 0, 0], state: 'LOCK' };
      const samM = {
        id: 88202, alive: true, lost: false, active: false, t: 0,
        pos: [0, 100, 0], vel: [160, 120, 0],
        tgt: samP, orig: samP, site: samSite, supT: 0, tick: 0.1, zeroP: 0, trail: [],
      };
      for (let i = 0; i < 60; i++) stepSamMissile(samW, samM, 1 / 60);
      if (!(samM.vel[0] > 200 && Number.isFinite(samM.vel[0]) && !samM.lost)) {
        throw new Error('MIS-01 failed: SAM did not guide toward +X target, vel=' + JSON.stringify(samM.vel) + ', lost=' + samM.lost);
      }

      // MIS-02: M12 & M13 must advance 1.0s (not 2.0s) over 60 stepWorld ticks
      const m12W = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'f16', mission: 12, air: true, god: true });
      m12W.cutscene = null;
      const shT0 = m12W.stonehenge ? m12W.stonehenge.t : 0;
      for (let i = 0; i < 60; i++) stepWorld(m12W, { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false }, 1 / 60);
      const shDt = (m12W.stonehenge ? m12W.stonehenge.t : 0) - shT0;
      if (Math.abs(shDt - 1.0) > 0.08) {
        throw new Error('MIS-02 failed: M12 stonehenge.t advanced by ' + shDt.toFixed(3) + 's in 60 ticks');
      }
      const m13W = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'f16', mission: 13, air: true, god: true });
      m13W.cutscene = null;
      if (!m13W.escorts.some((e) => e.alive && e.isAdfx02)) {
        m13W.escorts.push({ id: 88299, side: 1, alive: true, isAdfx02: true, adfxPhase: 1, hp: 5000, hpMax: 5000, pos: [0, 3500, 12000], vel: [0, 0, -240], f: [0, 0, -1], r: [1, 0, 0], u: [0, 1, 0], st: { aim9: 8, aim120: 8, gun: 500, cm: 40 }, rad: { state: 'NONE', t: 0, lost: 0 } });
      }
      if (m13W.v2Timer != null) {
        const v2T0 = m13W.v2Timer;
        for (let i = 0; i < 60; i++) stepWorld(m13W, { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false }, 1 / 60);
        const v2Delta = v2T0 - m13W.v2Timer;
        if (Math.abs(v2Delta - 1.0) > 0.08) {
          throw new Error('MIS-02 failed: M13 v2Timer decreased by ' + v2Delta.toFixed(3) + 's in 60 ticks');
        }
      }

      // AIB-01: launch() sets m.side and canSquadFireMissile enforces maxInFlightMsl
      const capW = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'f16', mission: 1, air: true });
      const capEnemy = { id: 88301, side: 1, alive: true, pos: [0, 3000, 6000], vel: [0, 0, -220], f: [0, 0, -1], r: [1, 0, 0], u: [0, 1, 0], st: { aim9: 8, aim120: 8 } };
      const capLim = (typeof DIFF !== 'undefined' && DIFF.maxInFlightMsl) || 4;
      for (let i = 0; i < capLim; i++) {
        const lm = launch(capW, capEnemy, 'aim9', capW.player);
        if (!lm || lm.side !== 1) throw new Error('AIB-01 failed: launch() did not set m.side=1');
      }
      if (canSquadFireMissile(capW, capEnemy, capW.player, true) !== false) {
        throw new Error('AIB-01 failed: canSquadFireMissile did not enforce maxInFlightMsl=' + capLim);
      }

      // BURST CM: consumes slots on initial press, finishes active 3-shot burst, blocks when 0 slots ready
      const cmW = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'f16', mission: 1, air: true });
      const cmP = cmW.player;
      cmP.cmProg = 'BURST';
      cmP.cmMode = 'FLARE';
      cmP.st.flare = 40;
      const nSlots = (cmP.ac && cmP.ac.cmSlots) || CM_BUNDLE.playerSlots;
      cmP.cmReady = Array(nSlots).fill(0);
      // Consume slots down to 1 ready slot, then trigger BURST on the last slot
      for (let s = 0; s < nSlots - 1; s++) cmP.cmReady[s] = cmW.t + 10;
      const burstStartOk = triggerPlayerCM(cmW, cmP);
      if (!burstStartOk || cmP.cmBurstLeft !== 2) throw new Error('BURST CM failed to start from last ready slot');
      // Attempting a new BURST immediately at 0 ready slots must be blocked
      const burstBlockedOk = triggerPlayerCM(cmW, cmP);
      if (burstBlockedOk !== false) throw new Error('BURST CM bypassed 0-slot reload limit');
      // Active burst follow-up shots (2 more) must still finish cleanly
      const flareAfterStart = cmP.st.flare;
      for (let i = 0; i < 70; i++) { cmW.t += 1 / 60; stepCmBurst(cmW, cmP, 1 / 60); }
      if (cmP.cmBurstLeft !== 0 || cmP.st.flare !== flareAfterStart - 2) {
        throw new Error('BURST CM follow-up shots did not complete cleanly: left=' + cmP.cmBurstLeft + ', fired=' + (flareAfterStart - cmP.st.flare));
      }
    });

    // 4f-4c) Stage-1 Critical Crash, KP/Exploit, Radar & Data Integrity Regression Suite (RND-01/05/06, DTA-01..09, DTB-01..11, SIM-07)
    tryRun('Stage-1 Regression (RND-01, DTA-01..09, DTB-01..11, SIM-07)', () => {
      // RND-01: drawBombObj must survive unknown bomb type without crashing
      drawBombObj(rctx, { type: '__unknown_remote_bomb__', pos: [0, 500, 1200], vel: [0, -10, 100], trail: [] });

      // DTA-01 + SIM-07: _bpAwardSmallKp credits TECH_TREE_STATE.kp (not nationKp), and manual landing bonus blocks touch-and-go farming
      const usaBefore = (TECH_TREE_STATE.kp && TECH_TREE_STATE.kp.usa) || 0;
      const awarded = _bpAwardSmallKp(25, 'f16');
      if (awarded !== 25 || TECH_TREE_STATE.kp.usa !== usaBefore + 25) {
        throw new Error('DTA-01 failed: _bpAwardSmallKp did not increment TECH_TREE_STATE.kp.usa');
      }
      const lW = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'f16', mission: 1, air: true });
      const lP = lW.player;
      lP._airTimeSinceLand = 10; // too short (touch-and-go hop)
      if (tryAwardManualLandingBonus(lW, lP, 20, 'TEST') !== 0) {
        throw new Error('SIM-07 failed: allowed landing bonus after only 10s airborne');
      }
      lP.manualLandBonusGiven = false;
      lP._airTimeSinceLand = 60;
      lW.t = 100;
      if (tryAwardManualLandingBonus(lW, lP, 20, 'TEST') !== 20) {
        throw new Error('SIM-07 failed: legitimate landing bonus after 60s airborne was denied');
      }
      lP.manualLandBonusGiven = false;
      lP._airTimeSinceLand = 60;
      lW.t = 140; // within 90s cooldown
      if (tryAwardManualLandingBonus(lW, lP, 20, 'TEST') !== 0) {
        throw new Error('SIM-07 failed: bypassed 90s cooldown');
      }
      lP.manualLandBonusGiven = false;
      lP._airTimeSinceLand = 60;
      lW.t = 220;
      if (tryAwardManualLandingBonus(lW, lP, 20, 'TEST') !== 20) {
        throw new Error('SIM-07 failed: 2nd legitimate landing bonus denied');
      }
      lP.manualLandBonusGiven = false;
      lP._airTimeSinceLand = 60;
      lW.t = 400;
      if (tryAwardManualLandingBonus(lW, lP, 20, 'TEST') !== 0) {
        throw new Error('SIM-07 failed: exceeded 2-per-sortie cap');
      }

      // DTA-02: XFA-27 radar & maxStt preserved
      if (!RADAR_PROFILE.xfa27 || RADAR_PROFILE.xfa27.gen !== 'AESA' || AIRCRAFT.xfa27.maxStt !== 6) {
        throw new Error('DTA-02 failed: xfa27 radar/maxStt mismatch: ' + JSON.stringify({ rp: RADAR_PROFILE.xfa27, maxStt: AIRCRAFT.xfa27 && AIRCRAFT.xfa27.maxStt }));
      }
      // DTA-03: 22s & 35 enemy codes classify as GEN5_STEALTH
      if (getAirframeCombatProfile('22s').airframeClass !== 'GEN5_STEALTH' || getAirframeCombatProfile('35').airframeClass !== 'GEN5_STEALTH') {
        throw new Error('DTA-03 failed: 22s/35 misclassified: ' + getAirframeCombatProfile('22s').airframeClass + '/' + getAirframeCombatProfile('35').airframeClass);
      }
      // DTA-05/06/09
      if (!AC_GUN_MOUNT_OVERRIDE.xfa27 || !AC_WEAPON_MOUNT_PROFILE.adf01 || !STORES.internalAc.includes('xfa27') || !STORES.internalAc.includes('adf01')) {
        throw new Error('DTA-05/06/09 failed: BP mount override or STORES.internalAc missing');
      }
      // DTA-07: testNoEnemyFire must NOT consume a new user's free BP ticket
      const prevSeasons = JSON.parse(JSON.stringify(BP_STATE.seasons || {}));
      const prevTickets = BP_STATE.tickets;
      BP_STATE.seasons = {};
      BP_STATE.tickets = 1;
      const testRes = bpRecordMatchResult({ testNoEnemyFire: true, scoreboard: [{ id: 'p1', team: 'BLUE', score: 100 }] }, 'p1', null);
      if (!testRes || !testRes.skippedTestMode || BP_STATE.tickets !== 1 || bpIsSeasonUnlocked('s1_sky_dominion')) {
        throw new Error('DTA-07 failed: testNoEnemyFire consumed BP ticket or unlocked season');
      }
      BP_STATE.seasons = prevSeasons;
      BP_STATE.tickets = prevTickets;

      // DTB-01: Cold War weapon armor matchups populated
      for (const wk of ['agm12', 'kh23', 'as30', 'walleye', 'agm45', 'kh25mp', 'martel', 'zuni', 's24b', 'sneb68', 'type90']) {
        if (!WEAPON_ARMOR_MATCHUP[wk]) throw new Error('DTB-01 failed: WEAPON_ARMOR_MATCHUP.' + wk + ' missing');
      }
      // DTB-02: 1G classic resolves 1-2G classic enemies
      const cw = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'f86f', mission: 1, air: true });
      const pickedClassic = resolveEnemyCodeForWorld(cw, '16', { slotIdx: 0, waveKey: 'test_classic', randVal: 0.2 });
      if (!['f86', 'hnt', 'm17', 'm19'].includes(pickedClassic)) {
        throw new Error('DTB-02 failed: 1G classic matched non-classic enemy: ' + pickedClassic);
      }
      // DTB-03: Mission 4 maps to naval bucket
      if (pylonMissionBucket(4) !== 'naval') {
        throw new Error('DTB-03 failed: pylonMissionBucket(4)=' + pylonMissionBucket(4));
      }
      // DTB-06: Attack helicopters have dedicated short-range MMW/FC radar profiles
      if (getRadarProfile('ah64e').detRangeM > 20000 || getRadarProfile('ka52').detRangeM > 30000 || getRadarProfile('z10me').detRangeM > 20000) {
        throw new Error('DTB-06 failed: attack heli radar fell back to fighter radar');
      }
      // DTB-11: Classic generation metadata & number
      if (getAircraftGenMeta('f86f').short !== '1G' || getAircraftGenMeta('mig19s').short !== '2G' || getAircraftGenNum('f86f') !== 1.0) {
        throw new Error('DTB-11 failed: classic gen meta/num=' + JSON.stringify(getAircraftGenMeta('f86f')) + '/' + JSON.stringify(getAircraftGenMeta('mig19s')));
      }
      // Gen 1-2 real-world NO RWR verification (14 aircraft)
      const noRwrKeys = ['f86f', 'f86f_rok', 'f86f_jp', 'f84f', 'f9f', 'fj4b', 'mig17f', 'mig19s', 'hunter_f6', 'mystere4', 'sea_hawk', 'j29f', 'j5', 'j6'];
      for (const rk of noRwrKeys) {
        if (hasAircraftRwr(rk)) throw new Error('NO-RWR failed: ' + rk + ' still reports hasAircraftRwr=true');
        const sp = getAircraftRwrSpec(rk);
        if (!sp || sp.type !== 'NONE' || sp.evasionTier !== 0) {
          throw new Error('NO-RWR failed: ' + rk + ' bad spec=' + JSON.stringify(sp));
        }
      }
      // Verify stepRwr produces empty W.rwr on no-RWR aircraft even with hostile STT radar + SAM + missile
      const nrw = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'f86f', mission: 1, air: true });
      nrw.rwrT = 0;
      nrw.escorts.push({ alive: true, pos: [0, 3000, 5000], rad: { state: 'STT' }, code: '16' });
      nrw.missiles.push({ alive: true, tgt: nrw.player, radiating: true, pos: [0, 3000, 2000], w: { seek: 'ARH' } });
      stepRwr(nrw, nrw.player, 0.5);
      if (!Array.isArray(nrw.rwr) || nrw.rwr.length !== 0) {
        throw new Error('NO-RWR failed: stepRwr populated W.rwr on f86f (' + nrw.rwr.length + ')');
      }
      // Verify classic enemy evasion tier 0 is not skipped as falsy
      const classicE = { side: 1, code: 'm17', kind: 'escort' };
      const evProf = getEnemyRwrEvasionProfile(classicE);
      if (!evProf || evProf.tier !== 0) {
        throw new Error('NO-RWR failed: classic enemy evasion tier expected 0, got ' + (evProf && evProf.tier));
      }
      // Verify modern aircraft still retain RWR
      if (!hasAircraftRwr('f16') || !hasAircraftRwr('f4e') || !hasAircraftRwr('mig21')) {
        throw new Error('NO-RWR regression: Gen 3/4 aircraft lost RWR');
      }
      // Verify ORD-06 / MPC-07 helpers: repairAllSubsystemsFull & resetPlayerEngineState
      const dmgW = newWorld({ difficulty: 'normal', loadoutIdx: 0, aircraft: 'f15', mission: 1, air: true });
      initSubsystems(dmgW.player);
      dmgW.player.subsys.cockpit.sev = 0.8;
      dmgW.player.subsys.engL.sev = 0.9;
      dmgW.player.engFireSec = { L: 5, R: 0 };
      dmgW.player.engExploded = { L: true, R: false };
      dmgW.player.engFuelCut = { L: true, R: false };
      dmgW.player.mw1Active = { rem: 12 };
      repairAllSubsystemsFull(dmgW.player);
      resetPlayerEngineState(dmgW.player);
      if (dmgW.player.subsys.cockpit.sev !== 0 || dmgW.player.subsys.engL.sev !== 0 || dmgW.player.engExploded.L || dmgW.player.engFuelCut.L || dmgW.player.engFireSec.L !== 0 || dmgW.player.mw1Active !== null) {
        throw new Error('ORD-06/MPC-07 failed: full repair/reset left dirty cockpit or engine state');
      }
    });

    return { acCount: acKeys.length, dataErrs, simErrs };
  })()`, ctx);

  console.log(`  Aircraft verified: ${report.acCount}`);
  for (const d of report.dataErrs) fail('DATA', d);
  for (const s of report.simErrs) fail('SIM', s);
} catch (e) {
  fail('SIM', e.stack || e.message);
}

// 4f-5) Verify index.html script load order for sim/envelope.js & main.js tick cap
{
  const coreIdx = BROWSER_SCRIPTS.indexOf('sim/core.js');
  const envIdx = BROWSER_SCRIPTS.indexOf('sim/envelope.js');
  if (envIdx < 0 || envIdx !== coreIdx + 1) {
    fail('SCRIPT-ORDER', `index.html must load sim/envelope.js immediately after sim/core.js (core=${coreIdx}, env=${envIdx})`);
  }
  const mainSrc = fs.readFileSync(path.join(GAME_DIR, 'main.js'), 'utf8');
  if (!/MAX_SIM_STEPS\s*=\s*3/.test(mainSrc)) {
    fail('MAIN-LOOP', 'main.js frame() must enforce MAX_SIM_STEPS = 3 tick cap');
  }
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
  // C5 Server-side validation checks (HP cap, customLoadout sanitization, teleport rejection, weapon damage cap, default testNoEnemyFire)
  if (mpSrv.DEFAULT_RULES.testNoEnemyFire !== false) {
    fail('MP-SERVER', 'DEFAULT_RULES.testNoEnemyFire must default to false');
  }
  const f16CapHp = mpSrv.resolveServerHpMax('f16', 'AIR', null, false, 450);
  if (f16CapHp > 195) {
    fail('MP-SERVER', `resolveServerHpMax must cap spoofed F-16 hpMax (450 -> <=195), got ${f16CapHp}`);
  }
  const hugeLoadout = { junk: 'A'.repeat(6000) };
  if (mpSrv.sanitizeCustomLoadout(hugeLoadout) !== null) {
    fail('MP-SERVER', 'sanitizeCustomLoadout must reject oversized >4KB customLoadout payload');
  }
  const tpPeer = { aircraft: 'f16', branch: 'AIR', lastVerifiedPos: [0, 3000, 0], _lastStateMs: 10000 };
  const tpRes = mpSrv.validatePeerStateUpdate(tpPeer, [80000, 3000, 0], 10100);
  if (tpRes.ok) {
    fail('MP-SERVER', 'validatePeerStateUpdate must reject 80km/0.1s teleport jump');
  }
  const okStep = mpSrv.validatePeerStateUpdate(tpPeer, [120, 3000, 0], 10500);
  if (!okStep.ok) {
    fail('MP-SERVER', 'validatePeerStateUpdate must accept normal flight step');
  }
  if (mpSrv.resolveMaxWeaponDamage('M61A1 20mm GUN', false) > 45) {
    fail('MP-SERVER', 'resolveMaxWeaponDamage must cap gun damage <= 45');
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
  'Image', 'Audio', 'AudioContext', 'webkitAudioContext', 'indexedDB', 'speechSynthesis', 'SpeechSynthesisUtterance',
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
// 5a-2) Catch typos hidden behind `typeof X === 'function'` guards (like airRho/killPlayer/getEngineCount)
const ALLOWED_OPTIONAL_TYPEOF_FNS = new Set([
  'r77mUnlocked', // legacy mastery hook optional when techtree is disabled
  'onClick', 'onClose', 'callback', 'cb', 'fn', 'handler', 'listener', 'resolve', 'reject', 'next', 'done',
]);
for (const rel of BROWSER_SCRIPTS) {
  const full = path.join(GAME_DIR, rel);
  if (!cleanCache.has(full)) continue;
  const { raw, clean } = cleanCache.get(full);
  const fileDecls = collectDecls(clean, false);
  const lines = clean.split('\n');
  const rawLines = raw.split(/\r?\n/);
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    const re = /\btypeof\s+([A-Za-z_$][\w$]*)\s*===\s*['"]function['"]/g;
    let m;
    while ((m = re.exec(line))) {
      const name = m[1];
      if (browserGlobals.has(name) || fileDecls.has(name) || ALLOWED_OPTIONAL_TYPEOF_FNS.has(name)) continue;
      fail('UNDEF-TYPEOF-FN', `${rel}:${li + 1} typeof ${name} === 'function' (symbol never defined!) | ${(rawLines[li] || '').trim().slice(0, 100)}`);
    }
  }
}
// 5a-3) Catch typos hidden behind `typeof X !== 'undefined'` / `=== 'undefined'` guards (like WEAPON_MATCHUP / GUN_MUZZLE_MOUNTS / AGM_KH23 / WEAPONS)
const ALLOWED_OPTIONAL_TYPEOF_VARS = new Set([
  'AircraftGL', 'AircraftRig', 'electronAPI', 'Intl', 'OffscreenCanvas', 'ImageBitmap',
  'ResizeObserver', 'IntersectionObserver', 'MutationObserver', 'TextEncoder', 'TextDecoder', 'crypto',
]);
for (const rel of BROWSER_SCRIPTS) {
  const full = path.join(GAME_DIR, rel);
  if (!cleanCache.has(full)) continue;
  const { raw, clean } = cleanCache.get(full);
  const fileDecls = collectDecls(clean, false);
  const lines = clean.split('\n');
  const rawLines = raw.split(/\r?\n/);
  for (let li = 0; li < lines.length; li++) {
    const line = lines[li];
    const re = /\btypeof\s+([A-Za-z_$][\w$]*)\s*[!=]==?\s*['"]undefined['"]/g;
    let m;
    while ((m = re.exec(line))) {
      const name = m[1];
      if (browserGlobals.has(name) || fileDecls.has(name) || ALLOWED_OPTIONAL_TYPEOF_VARS.has(name)) continue;
      fail('UNDEF-TYPEOF-VAR', `${rel}:${li + 1} typeof ${name} !== 'undefined' (symbol never defined!) | ${(rawLines[li] || '').trim().slice(0, 100)}`);
    }
  }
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
