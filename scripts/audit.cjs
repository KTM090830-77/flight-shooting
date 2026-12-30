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

    // 3b) 구현 명세서(IMPLEMENTATION_SPEC.md) 불변식: newWorld의 normalizeAircraftSpecs가 누락 필드를 조용히 채우기 전의 '원본' 데이터로 검사한다.
    //     고칠 수 없는 기존 위반은 '감소만 가능한' 부채 목록(ratchet)에 고정한다. 새 위반이 생기면 실패하고, 고쳐서 사라진 항목은 목록에서 지우도록 실패한다.
    tryRun('Implementation-spec invariants (raw aircraft / model / sensor data)', () => {
      const specErr = (m) => dataErrs.push('[SPEC] ' + m);
      // ramRecovery(램 압축 추력 회복)는 공개 최고 속도보다 느린 기체에만 허용한다 (IMPLEMENTATION_SPEC 4.4). 새 기체는 공개 수치 출처와 함께 여기에 추가.
      const AIRCRAFT_RAM_RECOVERY_ALLOWED = ['sr71a', 'f4e', 'f4ej_kai', 'yf12a', 'xb70a'];
      const ratchet = (label, current, allow) => {
        const al = new Set(allow), cu = new Set(current);
        const added = current.filter((k) => !al.has(k));
        const gone = allow.filter((k) => !cu.has(k));
        if (added.length) specErr(label + ': new violations (not in the known-debt list): ' + added.join(','));
        if (gone.length) specErr(label + ': fixed, remove from the known-debt list in audit.cjs: ' + gone.join(','));
      };
      const keys = Object.keys(AIRCRAFT);
      const fw = keys.filter((k) => !AIRCRAFT[k].isHeli);
      // (1) 필수 필드·단위: 각도는 rad, 강도 관계, 애프터버너 표기
      const req = ['emptyLb', 'fuelLb', 'wetN', 'dryN', 'burnDry', 'abMul', 'S', 'cd0', 'k', 'clA', 'aStall', 'clMax', 'maxAoA', 'fcsAoA', 'pr', 'rr', 'yr', 'fcsG', 'structG', 'hp', 'gearH'];
      for (const k of fw) {
        const a = AIRCRAFT[k];
        for (const f of req) if (!Number.isFinite(a[f])) specErr(k + '.' + f + ' must be a finite number');
        if (!(a.aStall < 1.25 && a.maxAoA < 1.60 && a.fcsAoA <= a.maxAoA + 1e-9)) specErr(k + ': aStall<1.25, maxAoA<1.60 and fcsAoA<=maxAoA are required (radians, write deg * D2R)');
        if (!(a.structG >= a.fcsG)) specErr(k + ': structG must be >= fcsG');
        if (!(a.wetN >= a.dryN)) specErr(k + ': wetN must be >= dryN');
        if (a.noAb && a.wetN !== a.dryN) specErr(k + ': noAb aircraft must have wetN === dryN');
        if (!hasAfterburnerAc(a) && a.abMul !== 1) specErr(k + ': aircraft without an afterburner must use abMul: 1');
      }
      // (2) 센서·등록 표: 누락하면 조용히 기본값(DIGITAL 3등급·LINK16·F-16 레이더·NaN 방위)이 된다
      for (const k of keys) {
        const a = AIRCRAFT[k];
        if (!Number.isFinite(a.rwrDeg)) specErr(k + ': rwrDeg must be a finite number (missing => RWR bearing NaN)');
        if (a.ramRecovery) {
          const rr = a.ramRecovery;
          if (!(Number.isFinite(rr.startMach) && Number.isFinite(rr.fullMach) && rr.startMach >= 0.8 && rr.fullMach > rr.startMach)) specErr(k + ': ramRecovery needs finite startMach >= 0.8 and fullMach > startMach');
          if (!(Number.isFinite(rr.relief) && rr.relief > 0 && rr.relief <= 0.65)) specErr(k + ': ramRecovery.relief must be in (0, 0.65]');
          if (rr.endMach != null && !(Number.isFinite(rr.endMach) && rr.endMach > rr.fullMach)) specErr(k + ': ramRecovery.endMach must be finite and greater than fullMach');
          if (!(AIRCRAFT_RAM_RECOVERY_ALLOWED.indexOf(k) >= 0)) specErr(k + ': ramRecovery is only for aircraft slower than their public top speed; register it with a source in IMPLEMENTATION_SPEC and AIRCRAFT_RAM_RECOVERY_ALLOWED');
        }
        if (!AIRCRAFT_RWR[k]) specErr(k + ': missing AIRCRAFT_RWR entry (silently falls back to DIGITAL tier 3)');
        if (['NONE', 'LINK16', 'TKS2', 'JIDS', 'OMNI'].indexOf(AIRCRAFT_DATALINK[k]) < 0) specErr(k + ': AIRCRAFT_DATALINK must be a registered string code, got ' + AIRCRAFT_DATALINK[k]);
        if (!a.noRadar && !RADAR_PROFILE[k]) specErr(k + ': missing RADAR_PROFILE (silently falls back to the F-16 radar)');
        const nd = TECH_TREE_AIRCRAFT[k];
        if (nd && nd.genIdx <= 0 && !a.isHeli && !NO_HMD_AIRCRAFT.has(k)) specErr(k + ': 3rd generation and older aircraft must be listed in NO_HMD_AIRCRAFT');
      }
      ratchet('AIRCRAFT_RCS_M2 missing (NCTR size label falls back to 5.0 m2; new aircraft must register)', keys.filter((k) => !(k in AIRCRAFT_RCS_M2)),
        ['f18c', 'pwmk1', 'adfx02', 'tu160m2', 'kf21_b2', 'kf16u', 'f15k', 'f15k_upg', 'f35a_jp', 'f35b_jp', 'j16d', 'j15t', 'f35b_eur', 'su24mp', 'f35a_rok', 'j15dt', 'f86f', 'f84f', 'f9f', 'fj4b', 'mig17f', 'mig19s', 'f86f_rok', 'hunter_f6', 'mystere4', 'sea_hawk', 'j29f', 'j5', 'j6', 'f86f_jp', 'sr71a', 'mig25rb', 'tornado_gr4a', 'j8fr', 'ah64e', 'uh60m', 'ka52', 'mi8amtsh', 'z10me', 'z20', 'xfa27', 'f16xl', 'adf01', 'xfa27rail', 'adf01helios']);
      // 공개 최고 마하 표: 값 범위, 존재하지 않는 키 금지, 표에 없는 기체는 감소만 가능한 부채 목록(아음속 noAb·클래식 1세대·MiG-25 전용 리미터·bm335)
      for (const k of Object.keys(AIRCRAFT_TOP_MACH)) {
        if (!AIRCRAFT[k]) specErr('AIRCRAFT_TOP_MACH has an unknown aircraft key: ' + k);
        else if (!(Number.isFinite(AIRCRAFT_TOP_MACH[k]) && AIRCRAFT_TOP_MACH[k] >= 0.5 && AIRCRAFT_TOP_MACH[k] <= 5)) specErr('AIRCRAFT_TOP_MACH.' + k + ' must be a finite Mach number in [0.5, 5]');
        else if (AIRCRAFT[k].noAb || AIRCRAFT[k].mig25MachLimit) specErr('AIRCRAFT_TOP_MACH.' + k + ': noAb aircraft (qMax) and MiG-25 style limiter aircraft must not be in the table');
      }
      ratchet('AIRCRAFT_TOP_MACH missing (no public top-speed governor: add the public max Mach with its source type)', fw.filter((k) => !(k in AIRCRAFT_TOP_MACH)),
        ['a10', 'ac130', 'su25sm3', 'h6k', 'h20', 'harrier_gr3', 'harrier_na', 'harrier2p', 'a7d', 'a4m', 'a6e', 'yak38m', 'super_etendard', 'b2a', 'bm335', 'f86f', 'f84f', 'f9f', 'fj4b', 'mig17f', 'f86f_rok', 'hunter_f6', 'mystere4', 'sea_hawk', 'j29f', 'j5', 'f86f_jp', 'mig25rb', 'f117a', 'ya9a']);
      ratchet('TECH_TREE_AIRCRAFT node missing (generation silently becomes 4.0)', keys.filter((k) => !TECH_TREE_AIRCRAFT[k]), ['bm335']);
      // (3) 가변익: 원본 필드 12개·단위·방향, 평면형 등록, 모델 리그, 객체 공유 금지
      for (const k of keys) {
        const a = AIRCRAFT[k];
        const isSwingType = AIRCRAFT_WING_TYPE[k] === 'SWING_WING';
        if (!!a.swing !== isSwingType) specErr(k + ': swing data and AIRCRAFT_WING_TYPE SWING_WING must agree');
        if (!a.swing) continue;
        const sw = a.swing;
        for (const f of ['min', 'max', 'rate', 'cd0Max', 'clAMax', 'aStallMax', 'clMaxMax', 'maxAoAMax', 'rollMul', 'autoMachMin', 'autoMachMax']) {
          if (!Number.isFinite(sw[f])) specErr(k + ': swing.' + f + ' must be written explicitly (normalizeSwing would silently fill it)');
        }
        if (!Array.isArray(sw.presets) || sw.presets.length < 2 || !sw.presets.every(Number.isFinite)) { specErr(k + ': swing.presets must be an ascending array of >= 2 numbers'); continue; }
        if (!(sw.min < sw.max) || !(sw.rate > 0) || !(sw.autoMachMin < sw.autoMachMax)) specErr(k + ': swing min<max, rate>0 and autoMachMin<autoMachMax are required');
        if (sw.presets.some((v, i) => v < sw.min || v > sw.max || (i > 0 && v <= sw.presets[i - 1]))) specErr(k + ': swing.presets must be ascending and inside [min,max]');
        if (!(sw.clAMax > 1 && sw.clAMax < 9)) specErr(k + ': swing.clAMax must be 1/rad (write value * R2D): ' + sw.clAMax);
        if (!(sw.aStallMax <= 1.25 && sw.maxAoAMax <= 1.60)) specErr(k + ': swing.aStallMax / maxAoAMax must be radians (write deg * D2R)');
        if (!(sw.cd0Max < a.cd0 && sw.clAMax < a.clA && sw.aStallMax < a.aStall && sw.clMaxMax < a.clMax && sw.maxAoAMax < a.maxAoA)) specErr(k + ': swing XMax values must be lower than the unswept base values');
        const m = MODELS[k];
        const rw = m && m.rig && m.rig.swingWing;
        if (!rw) specErr(k + ': swing aircraft needs MODELS.' + k + '.rig.swingWing (otherwise the wing is drawn fixed)');
        else if (rw.minDeg !== sw.min || rw.maxDeg !== sw.max) specErr(k + ': rig.swingWing minDeg/maxDeg must equal swing.min/max');
        if (keys.some((o) => o !== k && AIRCRAFT[o].swing === sw)) specErr(k + ': swing object shared with another aircraft (copy it)');
      }
      for (const k of keys) {
        if (AIRCRAFT[k].tvc && keys.some((o) => o !== k && AIRCRAFT[o].tvc === AIRCRAFT[k].tvc)) specErr(k + ': tvc object shared with another aircraft (copy it)');
      }
      // (4) 3D 모델: 별칭 금지, 알 수 없는 옵션 문자열 금지, 엔진 수 = 노즐/프로펠러 수
      const seenModel = new Map();
      for (const mk of Object.keys(MODELS)) {
        const m = MODELS[mk];
        if (!m || typeof m !== 'object') continue;
        if (seenModel.has(m)) specErr('MODELS.' + mk + ' is an alias of MODELS.' + seenModel.get(m) + ' (build a separate object)');
        else seenModel.set(m, mk);
        const b = m.buildSpec;
        if (b) {
          const ok = window.AIRFRAME_OPTION_VALUES;
          for (const f of ['intake', 'tailType', 'canopy', 'nozzleStyle']) if (ok[f].indexOf(b[f]) < 0) specErr('MODELS.' + mk + ': unknown ' + f + " '" + b[f] + "' (it is silently ignored)");
        }
      }
      ratchet('engine count vs model flames/props (SUBSYS_SPEC engine count must equal the drawn nozzles/propellers)', fw.filter((k) => {
        const m = MODELS[AIRCRAFT[k].model || k] || MODELS[k];
        if (!m || m.noNozzle && !(m.props && m.props.length) || (m.rig && m.rig.vtol)) return false;
        const n = (m.props && m.props.length) ? m.props.length : (m.flames ? m.flames.length : 0);
        return n !== getEngineCountAc(AIRCRAFT[k]);
      }), ['sea_hawk']);
      // (5) 조파항력 프로파일: AB 보유 초음속기가 아음속 공격기 프로파일(peak 0.088)을 받으면 초음속 비행이 막힌다
      for (const k of fw) {
        const a = AIRCRAFT[k];
        const cat = (AIRCRAFT_CLASS[k] || {}).cat;
        if (getWaveDragProfile(a).peak === 0.088 && !a.isClassicJet && !a.noAb && cat !== 'BOMBER' && a.wetN > a.dryN * 1.15) specErr(k + ': afterburning supersonic aircraft got the subsonic-attacker wave drag profile (register it in getWaveDragProfile)');
      }
      // (6) 도감: 전 기체 필수. 5문단·애칭 마무리는 신규 기체 필수(기존 위반은 부채 목록), 게임 메타 용어 금지
      const meta = ['0.5 PT', '배틀패스', '기수 정렬 보조', '저공 ASM', '교리 보너스'];
      for (const k of keys) {
        const f = AC_FLAVOR[k];
        if (!Array.isArray(f) || !f.length) { specErr(k + ': missing AC_FLAVOR'); continue; }
        if (f.some((p) => meta.some((w) => p.indexOf(w) >= 0))) specErr(k + ': AC_FLAVOR must not contain game-system meta terms');
        if (!f[0].endsWith('.')) specErr(k + ': first AC_FLAVOR paragraph must be a noun-ending sentence ending with a period');
      }
      ratchet('AC_FLAVOR must have exactly 5 paragraphs', keys.filter((k) => !(Array.isArray(AC_FLAVOR[k]) && AC_FLAVOR[k].length === 5)), ['a10', 'bm335']);
      ratchet('AC_FLAVOR last paragraph must be the nickname paragraph', keys.filter((k) => Array.isArray(AC_FLAVOR[k]) && AC_FLAVOR[k].length > 0 && AC_FLAVOR[k][AC_FLAVOR[k].length - 1].indexOf('애칭') < 0),
        ['su24', 'su34', 'su35', 'su57', 'mig31', 'mig31k', 'rafale_f5', 'f35c_nuke', 'su27', 'su33', 'tu22', 'pwmk1', 'mig29smt', 'su25sm3', 'tu160m2', 'kf21_b3', 'kf16u', 'f15k_upg', 'mig21', 'm2000', 'j7e', 'f47', 'j50', 'pakdp', 'faxx', 'j36', 'fcas', 'kfxx', 'f1_jp', 'f15jsi', 'f35a_jp', 'f3_jp', 'h20', 'tornado_ecr', 'j35j', 'gripen_c', 'gripen_e', 'harrier2p', 'a4m', 'su17m4', 'yak38m', 'mig29kr', 'q5e', 'jh7a2', 'rafale_m', 'su24mp', 'j15dt', 'yak141', 'su30sm2', 'mig17f', 'mig19s', 'f86f_rok', 'mystere4', 'j5', 'j6', 'f16xl', 'adf01']);
    });
    // 4a) Missions 1~13 load + stepWorld
    for (const m of [1, 2, 3, 4, 5, 5.5, 5.6, 6, 7, 8, 9, 10, 12, 13]) {
      tryRun('Mission M' + m, () => {
        const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f15', mission: m, air: true });
        for (let i = 0; i < 4; i++) stepWorld(w, 0.016);
      });
    }

    // 4b) Representative aircraft combat, subsystem damage, fires, multi-engine, rendering
    const testAcs = ['f16', 'adf11f', 'b1b', 'bm335', 'tu160m2', 'f18c', 'f15smtd', 'f35b', 'yak141', 'a10', 'tornado', 'b2a', 'su24mp', 'j15dt'];
    const canvas = document.getElementById('c');
    const rctx = canvas.getContext('2d');
    for (const k of testAcs) {
      tryRun('Combat+Render [' + k + ']', () => {
        const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: k, mission: 1, air: true });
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

    // 4b-2) QAAM: sustained thrust + 25 km path limit self-destruct + unlimited re-attack + flare lure forced re-look + F-15S/MTD carries no QAAM
    tryRun('QAAM sustained thrust / path limit / unlimited re-attack / flare re-look', () => {
      const q = WPN.qaam;
      if (!q || !q.sustain || q.sustain.maxPathM !== 25000) throw new Error('QAAM sustain.maxPathM must be 25000');
      if (!q.irccm || q.irccm.type !== 'GATEWIDTH' || !q.noIir || !q.heliLock || !q.loalCapable) throw new Error('QAAM seeker flags wrong (GATEWIDTH / noIir / heliLock / loalCapable)');
      if (!(q.reattackMax >= 99)) throw new Error('QAAM re-attack must be effectively unlimited');
      if (isHeliIrImmuneToWeapon({ isHeli: true }, 'qaam', q)) throw new Error('QAAM must lock helicopters');
      const mtd = AIRCRAFT.f15smtd;
      if (mtd) {
        for (const key of ['loadouts', 'loadouts2', 'loadouts3', 'loadouts4']) {
          for (const lo of (mtd[key] || [])) if (lo && lo.aim9Type === 'qaam') throw new Error('F-15S/MTD (real airframe) must not carry QAAM: ' + key);
        }
      }
      const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'adf11f', mission: 1, air: true });
      const P = w.player;
      for (let i = 0; i < 120; i++) stepWorld(w, { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false }, 1 / 60);
      const e = w.escorts.find((x) => x && x.alive);
      if (!e) return;
      e.alive = true;
      for (const x of w.escorts) if (x !== e) x.alive = false;   // 직선 비행 중 다른 항공기와 충돌하지 않도록 제거
      for (const b of (w.bombers || [])) b.alive = false;
      // (1) 지속추진: 부스트 이후에도 속도를 유지하고(질량 고정), 25 km를 넘으면 자폭
      // 지형·무작위 시커 잡음으로 드물게 지면에 먼저 닿는다 → 9 km 고도에서 수평으로 달아나는 표적을 두고 최대 4회까지 시도한다 (경로 한계 자폭은 지면 충돌과 구분)
      P.pos[1] = 9000;
      let m = null, speedMid = 0;
      for (let attempt = 0; attempt < 4; attempt++) {
        m = launch(w, P, 'qaam', e);
        const y0 = P.pos[1];
        const park = () => { const d = V.norm([m.vel[0], 0, m.vel[2]]); e.pos = [m.pos[0] + d[0] * 60000, y0, m.pos[2] + d[2] * 60000]; e.vel = V.mul(d, 150); };
        speedMid = 0;
        let guard = 0;
        while (m.alive && guard++ < 60 * 100) {
          park();
          stepMissile(w, m, DT);
          if (m.t > 9 && m.t < 9.1) speedMid = V.len(m.vel);
        }
        if (!m.alive && m.pathM > 24900) break;
      }
      if (m.alive) throw new Error('QAAM must self-destruct beyond its path limit');
      if (!(m.pathM > 24900 && m.pathM < 26500)) throw new Error('QAAM path at self-destruct out of range: ' + m.pathM);
      if (!(speedMid > 450)) throw new Error('QAAM lost speed after boost (sustained thrust broken): ' + speedMid);
      // (2) 무제한 재추적: 이미 3번 재선회한 상태에서도 빗나간 뒤 다시 돌아선다
      const m2 = launch(w, P, 'qaam', e);
      e.pos = V.madd(P.pos, P.f, 4000); e.vel = [0, 0, 0];
      m2.t = 5; m2.pathM = 3000; m2.reattacks = 5; m2.pos = V.madd(e.pos, [0, 0, 1], 3000); m2.vel = [0, 0, 600];
      for (let i = 0; i < 10; i++) stepMissile(w, m2, DT);
      if (!m2.reattacking) throw new Error('QAAM must keep re-attacking after 5 prior re-attacks');
      // (3) 플레어에 낚이면 relookT 뒤 진짜 표적으로 강제 재지정
      const m3 = launch(w, P, 'qaam', e);
      m3.t = 5; m3.pos = V.madd(e.pos, [0, 0, 1], 3000); m3.vel = [0, 0, -600];
      const fl = { type: 'flare', pos: V.madd(m3.pos, [0, 0, -1], 2000), vel: [0, 0, 0], t: 0, life: 5, alive: true, heat: 0, ownerId: e.id };   // heat 0: 재낚임 확률 0 (강제 재지정만 검증)
      w.decoys.push(fl);
      m3.tgt = fl;
      for (let i = 0; i < 60 * 2; i++) { fl.t = 0; fl.pos = V.madd(m3.pos, V.norm(m3.vel), 2000); stepMissile(w, m3, DT); if (!m3.alive) break; }
      if (m3.alive && m3.tgt !== e && !m3.lost) throw new Error('QAAM must re-look at the real target after relookT');
    });

    // 4b-3) 공방전 JTAC ASM 루트 지정 (docs/MP_ASM_JTAC_SPEC.md): 공용 루트표(10종 · IP 5) · 배율식/상한 · 게이트 순차 판정 ·
    //       해상 중앙 해역 점령 · JTAC 구역 · 클라이언트 stepWorld 연동(플랜 → 게이트 런 → 소비 상태) · HUD/지도/JTAC 패널 렌더
    tryRun('MP ASM JTAC route table / gate run / caps / naval zone / client integration', () => {
      const L = ASM_ROUTES_LIB;
      if (!L || L.ROUTES.length !== 10 || L.IP_BEARINGS_DEG.join(',') !== '-40,-20,0,20,40' || L.IP_RADIUS_M !== 15000) throw new Error('ASM_ROUTES_LIB table mismatch');
      if (L.ROUTES.map((r) => r.id).join(',') !== '1,2,3,4,5,6,7,8,9,10') throw new Error('route ids must be 1..10');
      if (L.ROUTES[0].key !== 'STRAIGHT' || L.ROUTES[9].key !== 'SPIRAL' || L.ROUTES[9].gates.length !== 9) throw new Error('STRAIGHT ~ SPIRAL order');
      for (const rt of L.ROUTES) {
        if (rt.gates[0][0] !== 15000 || rt.gates[0][1] !== 0) throw new Error(rt.name + ' gate 0 must be the IP (15000, 0)');
        const lo = L.routeMul(rt.id, 1, false), hi = L.routeMul(rt.id, rt.gates.length, false);
        if (Math.abs(lo - (1 + rt.b0)) > 1e-3 || hi > L.MUL_CAP + 1e-9 || hi < lo) throw new Error(rt.name + ' multiplier ' + lo + ' ~ ' + hi);
      }
      if (L.routeMul(1, 3, false) >= L.routeMul(10, 9, false)) throw new Error('STRAIGHT must pay less than SPIRAL');
      if (Math.abs(L.routeMul(10, 9, false) - 2.2) > 1e-6 || Math.abs(L.routeMul(10, 9, true) - 2.64) > 1e-6) throw new Error('ASM cap 2.2 / slow x1.2 broken');
      if (Math.abs(L.combineWithRecon(2.64, 1.5) - 3.0) > 1e-9 || Math.abs(L.combineWithRecon(1.0, 1.5) - 1.5) > 1e-9) throw new Error('ASM x recon total cap 3.0 broken');
      if (L.routeMul(3, 5, false) !== 1.55 || L.routeMul(3, 1, false) !== 1.15) throw new Error('ALPHA must keep legacy 1.15 ~ 1.55');
      if (!L.isSlowRole('BOMBER') || !L.isSlowRole('LINDWURM') || !L.isSlowRole('PENETRATOR') || L.isSlowRole('ATTACK') || L.isSlowRole('STRIKE')) throw new Error('slow role set (minAsmSpd <= 225)');
      // 방위 0° 월드 변환 = 기존 dz/xOff x dirFromBase 모델
      const wg = L.buildWorldGates(3, 2, 'BLUE', [0, 0, -40000]);
      if (wg[1].pos[0] !== 1050 || wg[1].pos[2] !== -40000 + 11400) throw new Error('BLUE world transform ' + JSON.stringify(wg[1].pos));
      const wgR = L.buildWorldGates(3, 2, 'RED', [0, 0, 40000]);
      if (wgR[1].pos[0] !== -1050 || wgR[1].pos[2] !== 40000 - 11400) throw new Error('RED world transform ' + JSON.stringify(wgR[1].pos));
      for (let i = 0; i < 5; i++) {
        const ip = L.ipWorldPos(i, 'BLUE', [0, 0, -40000]);
        if (Math.abs(Math.hypot(ip[0], ip[2] + 40000) - 15000) > 1) throw new Error('IP must sit on the 15 km arc');
      }
      // 모든 루트 x IP x 팀: 게이트를 순서대로 지나면 START > GATE... > COMPLETE > END(PASSED_BASE), 소비 판정
      const fly = (routeId, ipIdx, team, basePos, skipIdx) => {
        const gates = L.buildWorldGates(routeId, ipIdx, team, basePos);
        const g0 = gates[0].pos;
        const ox = g0[0] - basePos[0], oz = g0[2] - basePos[2], ol = Math.hypot(ox, oz);
        const pts = [[g0[0] + ox / ol * 2500, 400, g0[2] + oz / ol * 2500]];
        gates.forEach((g, i) => { if (i !== skipIdx) pts.push([g.pos[0], 400, g.pos[2]]); });
        const last = gates[gates.length - 1].pos;
        pts.push([basePos[0], 400, basePos[2]]);
        pts.push([basePos[0] + (basePos[0] - last[0]) * 0.6, 400, basePos[2] + (basePos[2] - last[2]) * 0.6]);
        const run = L.newRun();
        const evs = [];
        let prev = null;
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i - 1], b = pts[i];
          const d = Math.hypot(b[0] - a[0], b[2] - a[2]);
          const n = Math.max(1, Math.ceil(d / 30));
          const f = [(b[0] - a[0]) / d, 0, (b[2] - a[2]) / d];
          for (let k = 1; k <= n; k++) {
            const p = [a[0] + (b[0] - a[0]) * k / n, 400, a[2] + (b[2] - a[2]) * k / n];
            const ev = L.stepRun(run, { pos: p, prevPos: prev, fwd: f, spd: 300, dt: 0.1 }, gates, { basePos, strict: false, minSpd: 270, canStart: true });
            if (ev) evs.push(ev);
            prev = p;
          }
        }
        return { evs, run, n: gates.length };
      };
      for (const rt of L.ROUTES) {
        for (let ip = 0; ip < 5; ip++) {
          for (const tm of ['BLUE', 'RED']) {
            const r = fly(rt.id, ip, tm, tm === 'BLUE' ? [0, 0, -40000] : [0, 0, 40000], -1);
            const nGate = r.evs.filter((e) => e === 'GATE').length;
            if (r.evs[0] !== 'START' || nGate !== r.n - 2 || r.evs.indexOf('COMPLETE') < 0 || r.evs[r.evs.length - 1] !== 'END' || r.run.endReason !== 'PASSED_BASE' || !L.isRunConsumed(r.run)) {
              throw new Error(rt.name + ' IP' + (ip + 1) + ' ' + tm + ' run events ' + r.evs.join('>') + ' end=' + r.run.endReason);
            }
          }
        }
      }
      const skip = fly(3, 2, 'BLUE', [0, 0, -40000], 2);
      if (skip.run.completed || skip.evs.indexOf('COMPLETE') >= 0 || L.isRunConsumed(skip.run)) throw new Error('skipping a gate must not complete / consume: ' + skip.evs.join('>'));
      const gS = L.buildWorldGates(1, 2, 'BLUE', [0, 0, -40000]);
      const r0 = L.newRun();
      const pIn = gS[0].pos;
      L.stepRun(r0, { pos: [pIn[0], 400, pIn[2] - 10], prevPos: [pIn[0], 400, pIn[2] + 200], fwd: [0, 0, -1], spd: 150, dt: 0.1 }, gS, { basePos: [0, 0, -40000], minSpd: 270, canStart: true });
      L.stepRun(r0, { pos: [pIn[0], 3000, pIn[2] - 10], prevPos: [pIn[0], 3000, pIn[2] + 200], fwd: [0, 0, -1], spd: 320, dt: 0.1 }, gS, { basePos: [0, 0, -40000], minSpd: 270, canStart: true });
      L.stepRun(r0, { pos: [pIn[0], 400, pIn[2] - 10], prevPos: [pIn[0], 400, pIn[2] + 200], fwd: [0, 0, 1], spd: 320, dt: 0.1 }, gS, { basePos: [0, 0, -40000], minSpd: 270, canStart: true });
      L.stepRun(r0, { pos: [pIn[0], 400, pIn[2] - 10], prevPos: [pIn[0], 400, pIn[2] + 200], fwd: [0, 0, -1], spd: 320, dt: 0.1 }, gS, { basePos: [0, 0, -40000], minSpd: 270, canStart: false });
      if (r0.active) throw new Error('slow / high / wrong-heading / closed entries must be refused');
      // 해상 중앙 해역 (N2): 구축함 x2 + 항공기 x1 = 3 → 속도 x0.5 기준 약 14초에 점령, 개방 = 적 호위함 전멸 + 해역 소유
      const nz = L.createNavalZone();
      let zev = null, zt = 0;
      while (!zev && zt < 200) { zev = L.stepCaptureZone(nz, 3, 0, 0.25, L.NAVAL_ZONE.rateMul).event; zt += 0.25; }
      if (!zev || zev.type !== 'CAPTURED' || zev.team !== 'BLUE' || Math.abs(zt - 14) > 0.5) throw new Error('naval zone capture ' + JSON.stringify(zev) + ' t=' + zt);
      const cqN = { isNaval: true, aliveEscorts: { BLUE: 3, RED: 0 }, navalZone: nz };
      if (!L.isAsmOpen(cqN, 'BLUE') || L.isAsmOpen(cqN, 'RED')) throw new Error('naval isAsmOpen must need zone ownership');
      cqN.aliveEscorts.RED = 1;
      if (L.isAsmOpen(cqN, 'BLUE')) throw new Error('naval ASM must need all enemy escorts sunk');
      zev = null; zt = 0;
      while (!zev && zt < 200) { zev = L.stepCaptureZone(nz, 0, 1, 0.25, L.NAVAL_ZONE.rateMul).event; zt += 0.25; }
      if (!zev || zev.type !== 'NEUTRALIZED' || nz.owner !== 'NEUTRAL') throw new Error('naval zone neutralize ' + JSON.stringify(zev));
      if (!L.jtacZoneCheck(false, [0, 0, -21000], [0, 0, -40000]).ok || L.jtacZoneCheck(false, [0, 0, -19000], [0, 0, -40000]).ok) throw new Error('land JTAC zone must be 20 km from enemy base');
      if (!L.jtacZoneCheck(true, [6000, 0, 7000], null).ok || L.jtacZoneCheck(true, [8000, 0, 7000], null).ok) throw new Error('naval JTAC zone must be 10 km from map center');
      const pk = L.pickRandomPlan((n) => n - 1);
      if (pk.ipIdx !== 4 || pk.routeId !== 10) throw new Error('pickRandomPlan range ' + JSON.stringify(pk));
      // 클라이언트 stepWorld 연동: 아군 JTAC 플랜 + 개방 상태에서 IP 링 통과 → 런 시작, 플랜 없으면 ASM 불가
      const mw = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 1, air: true });
      const MP = mw.player;
      const team = MP.f[2] < 0 ? 'BLUE' : 'RED';
      const foeT = team === 'BLUE' ? 'RED' : 'BLUE';
      const dirIn = team === 'BLUE' ? -1 : 1;
      const bz = MP.pos[2] + dirIn * 15300;
      mw.isMultiplayer = true; mw.mpMode = 'CAPITAL_CONQUEST'; mw.mpTeam = team;
      const bases = {}; bases[team] = { team, pos: [0, 0, -bz] }; bases[foeT] = { team: foeT, pos: [0, 0, bz] };
      const ce = {}; ce[team] = 1; ce[foeT] = 0;
      mw.mpMatch = { conquest: { isNaval: false, bases, radarSite: { owner: team }, captureEpoch: ce, aliveEscorts: { BLUE: 0, RED: 0 }, asmPlans: { BLUE: null, RED: null } } };
      const g0 = L.buildWorldGates(1, 2, team, [0, 0, bz])[0].pos;
      const inp = { pitch: 0, roll: 0, yaw: 0, thr: 1.0, brake: false, gun: false };
      const flyIp = (frames) => {
        for (let i = 0; i < frames; i++) {
          const z = g0[2] - dirIn * 300 + dirIn * i * 6;
          MP.pos = [g0[0], terrainH(g0[0], z) + 350, z];
          MP.vel = [0, 0, dirIn * 330];
          stepWorld(mw, inp);
        }
      };
      mw.mpAsmPlan = null;
      flyIp(20);
      if (mw.mpAsmState.active) throw new Error('ASM must be impossible without a JTAC plan');
      mw.mpAsmPlan = { id: team + '-1', team, routeId: 1, ipIdx: 2, state: 'ACTIVE', byCallsign: 'JTAC' };
      flyIp(20);
      if (!mw.mpAsmState.active || mw.mpAsmState.gatesPassed !== 1 || mw.mpAsmState.gateCount !== 3 || mw.mpAsmState.routeName !== 'STRAIGHT' || Math.abs(mw.mpAsmState.dmgMul - 1.05) > 1e-6) {
        throw new Error('client ASM run must start at the IP ring: ' + JSON.stringify({ a: mw.mpAsmState.active, g: mw.mpAsmState.gatesPassed, n: mw.mpAsmState.gateCount, mul: mw.mpAsmState.dmgMul }));
      }
      drawMap(rctx, mw, {});
      if (typeof drawWorld === 'function') drawWorld(rctx, mw);
      if (typeof drawHud === 'function') drawHud(rctx, mw);
      mw.mpAsmRun = L.newRun();
      mw.mpAsmSpent = true;
      flyIp(5);
      if (mw.mpAsmState.active || mw.mpAsmState.eligible || !mw.mpAsmState.spent) throw new Error('spent aircraft must not start a new ASM run until rearm');
      mw.mpAsmSpent = false;
      mw.mpAsmLockedOutEpoch = 1;
      flyIp(5);
      if (mw.mpAsmState.active || !mw.mpAsmState.lockedOut) throw new Error('DFM lockout must hold for the same capture epoch');
      if (typeof drawHud === 'function') drawHud(rctx, mw);
      // JTAC(IFV) 패널 렌더
      const jw = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 5, air: false });
      jw.isMultiplayer = true; jw.mpMode = 'CAPITAL_CONQUEST'; jw.mpTeam = 'BLUE';
      jw.mpSurfaceUnits = []; jw.mpInfantrySquads = []; jw.surfaceProjectiles = [];
      initSurfacePlayer(jw.player, 'IFV', 'e737', false, [0, 0, -21000], Math.PI);
      jw.mpMatch = { conquest: { isNaval: false, bases: { BLUE: { pos: [0, 0, 40000] }, RED: { pos: [0, 0, -40000] } }, radarSite: { owner: 'BLUE' }, asmPlans: { BLUE: null, RED: { ipIdx: 1, state: 'ACTIVE' } } } };
      jw.mpJtacUi = { open: true, ipIdx: 2, routeId: 10, pending: false, lastResult: { ok: false, text: 'test', t: 0 } };
      jw.mpAsmPlan = { id: 'BLUE-1', team: 'BLUE', routeId: 3, routeName: 'ALPHA S-SLALOM', ipIdx: 2, state: 'ACTIVE', byCallsign: 'T', insideCount: 1 };
      drawSurfaceHud(rctx, jw, jw.player);
      drawMap(rctx, jw, {});
    });

    // 4b-4) 육상 MLRS 전술탄도탄(ATACMS): 4번째 탄종 · 12발 중 6발분 소모 · 락온/맵 좌표 필수 · 로프트 비행 · 본진 HP 피해 불가 · 해상 고속함 미적용
    tryRun('MLRS ATACMS (6-round pod cost, loft, no base damage)', () => {
      for (const fac of ['e737', 'a100', 'kj2000']) {
        const at = getSurfaceSpec('MLRS', fac, false).rocketLauncher.ammoTypes;
        if (at.length !== 4 || at[3].id !== 'ATACMS' || at[3].podCost !== 6 || !at[3].noBaseDmg || !at[3].guided || !at[3].loft) throw new Error(fac + ' MLRS 4th ammo must be ATACMS (podCost 6)');
      }
      if (getSurfaceSpec('MLRS', 'e737', false).rocketLauncher.ammoTypes[3].label.indexOf('MGM-140') < 0) throw new Error('M142 HIMARS ATACMS label must name MGM-140');
      if (getSurfaceSpec('MLRS', 'e737', true).rocketLauncher.ammoTypes.some((a) => a.id === 'ATACMS')) throw new Error('naval missile boat must not get ATACMS');
      if (__AUDIT_MP_SERVER_SRC && __AUDIT_MP_SERVER_SRC.indexOf('clamp(Math.floor(msg.ammoIdx), 0, 3)') < 0) throw new Error('server ammoIdx clamp must allow 4 ammo modes (0..3)');
      const aw = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 5, air: false });
      aw.isMultiplayer = true; aw.mpMode = 'CAPITAL_CONQUEST'; aw.mpTeam = 'BLUE';
      aw.mpSurfaceUnits = []; aw.mpInfantrySquads = []; aw.surfaceProjectiles = [];
      initSurfacePlayer(aw.player, 'MLRS', 'e737', false, [0, 0, 4200], Math.PI);
      const SP = aw.player;
      SP.surfAmmoIdx = 3; SP.surfLockTgt = null; SP.surfPgmPos = null; SP.surfGunCd = 0; SP.surfRocketReloadT = 0;
      if (fireSurfaceMainWeapon(aw, SP) || SP.surfRockets !== 12) throw new Error('ATACMS without lock / map point must be refused');
      const tz = 4200 - 18000;
      const gy = terrainH(0, tz);
      const foe = { id: 'FOE1', isSurface: true, surfaceSpec: getSurfaceSpec('MBT', 'a100', false), hp: 1000, hpMax: 1000, alive: true, side: 1, team: 'RED', pos: [35, gy + 1, tz] };
      aw.mpSurfaceUnits.push(foe);
      const fakeBase = { alive: true, pos: [0, gy + 5, tz + 25], hp: 5000, hpMax: 5000, mpBaseTeam: 'RED', side: 1 };
      aw.ground.push(fakeBase);
      SP.surfPgmPos = [0, gy, tz];
      if (!fireSurfaceMainWeapon(aw, SP) || SP.surfRockets !== 6) throw new Error('ATACMS must consume 6 of 12 rockets, left=' + SP.surfRockets);
      const pr = aw.surfaceProjectiles[aw.surfaceProjectiles.length - 1];
      if (!pr || pr.ammoId !== 'ATACMS' || !pr.loft || !pr.noBaseDmg) throw new Error('ATACMS projectile flags');
      let maxY = 0, steps = 0, last = pr.pos.slice();
      while (pr.alive && steps < 5000) { stepSurfaceProjectiles(aw, 0.02); maxY = Math.max(maxY, pr.pos[1]); last = pr.pos.slice(); steps++; }
      const miss = Math.hypot(last[0], last[2] - tz);
      if (pr.alive || maxY < 1500 || miss > 120) throw new Error('ATACMS 18 km loft flight: alive=' + pr.alive + ' apex=' + maxY.toFixed(0) + ' miss=' + miss.toFixed(1));
      if (fakeBase.hp !== 5000) throw new Error('ATACMS must not damage enemy HQ/carrier HP');
      if (!(foe.hp < 1000)) throw new Error('ATACMS splash must damage nearby enemy unit');
      SP.surfGunCd = 0; SP.surfLockTgt = foe; foe.alive = true;
      if (!fireSurfaceMainWeapon(aw, SP) || SP.surfRockets !== 0 || !(SP.surfRocketReloadT > 0)) throw new Error('second ATACMS must empty the launcher and start reload');
      SP.surfRockets = 3; SP.surfRocketReloadT = 0; SP.surfGunCd = 0;
      if (fireSurfaceMainWeapon(aw, SP) || SP.surfRockets !== 3) throw new Error('ATACMS must be refused with fewer than 6 rockets');
      drawSurfaceHud(rctx, aw, SP);
    });

    // 4b-5) 항공기 무장 → AI 지상 유닛 (명세 단계 1): 소구경 기총 장갑 감쇠 · 폭발물 광역 · 합산 전송 · 탄환 판정
    tryRun('MP aircraft weapons reach AI surface units (gun armor / splash / batched surface:hit)', () => {
      const sentHits = [];
      const prevNet = window.MP_NET;
      window.MP_NET = {
        isActive: () => true,
        sendSurfaceHit: (id, d, wpn) => { sentHits.push({ id, d, wpn }); },
        sendHitClaim() {}, sendBaseHit() {}, sendCrash() {}, sendAiDamage() {}, sendDeviceHit() {},
      };
      try {
        const mkW = () => {
          const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 5, air: false });
          w.isMultiplayer = true; w.mpMode = 'CAPITAL_CONQUEST'; w.mpTeam = 'BLUE';
          w.mpSurfaceUnits = []; w.mpInfantrySquads = []; w.surfaceProjectiles = []; w.t = 10;
          return w;
        };
        const mkUnit = (cls, side, pos) => {
          const sp = getSurfaceSpec(cls, 'a100', false);
          return { id: 'AUD_' + cls + '_' + side, isSurface: true, isSurfaceUnit: true, surfaceClass: cls, surfaceSpec: sp, side, team: side === 1 ? 'RED' : 'BLUE', pos, vel: [0, 0, 0], heading: 0, hp: sp.hp, hpMax: sp.hp, alive: true, radius: 7.5, name: 'AUD ' + cls };
        };
        // (1) 소구경(<30mm) 기총은 smallCalMul로 감쇠: MBT 0.25 / MLRS 1.0, 30mm 이상은 감쇠 없음, 아군은 무피해
        const w = mkW();
        const tank = mkUnit('MBT', 1, [0, 5, 0]);
        const mlrs = mkUnit('MLRS', 1, [200, 5, 0]);
        const ally = mkUnit('MBT', 0, [400, 5, 0]);
        w.mpSurfaceUnits.push(tank, mlrs, ally);
        hurt(w, tank, 40, 'M61A1', { by: 'player', type: 'gun', caliberMm: 20 });
        hurt(w, mlrs, 40, 'M61A1', { by: 'player', type: 'gun', caliberMm: 20 });
        hurt(w, ally, 40, 'M61A1', { by: 'player', type: 'gun', caliberMm: 20 });
        if (Math.abs((tank.hpMax - tank.hp) - 10) > 1e-6) throw new Error('20mm vs MBT must be x0.25: lost ' + (tank.hpMax - tank.hp));
        if (Math.abs((mlrs.hpMax - mlrs.hp) - 40) > 1e-6) throw new Error('20mm vs MLRS must be x1.0: lost ' + (mlrs.hpMax - mlrs.hp));
        if (ally.hp !== ally.hpMax) throw new Error('friendly surface unit must not take player damage');
        hurt(w, tank, 40, 'GAU-8', { by: 'player', type: 'gun', caliberMm: 30 });
        if (Math.abs((tank.hpMax - tank.hp) - 50) > 1e-6) throw new Error('30mm must not be armor-reduced');
        // (2) 탄당 메시지를 보내지 않고 합산 전송 (서버 속도 제한 보호)
        if (sentHits.length !== 0) throw new Error('surface:hit must be batched, not sent per bullet');
        flushMpSurfaceHits(w, true);
        const sTank = sentHits.filter((h) => h.id === tank.id);
        if (sTank.length !== 1 || Math.abs(sTank[0].d - 50) > 1e-6) throw new Error('batched surface:hit total wrong: ' + JSON.stringify(sentHits));
        // (3) 탄환 판정: 기총탄이 AI 유닛 위치를 통과하면 명중 (stepBullet 표적 풀)
        const w2 = mkW();
        const tgt = mkUnit('MLRS', 1, [0, 5, 0]);
        w2.mpSurfaceUnits.push(tgt);
        const bl = { pos: [0, 5, 3], vel: [0, 0, -400], side: 0, t: 0, dmg: 20, alive: true, life: 2, caliberMm: 20, src: 'M61A1', owner: w2.player, airMul: 1, armorMul: 1, softGndMul: 1 };
        stepBullet(w2, bl, 0.02);
        if (bl.alive || !(tgt.hp < tgt.hpMax)) throw new Error('aircraft bullet must hit an enemy AI surface unit');
        // (4) 폭탄·로켓 광역: 반경 안 적 유닛만 피해, 반경 밖·아군 무피해
        const w3 = mkW();
        const near = mkUnit('MBT', 1, [0, 5, 0]);
        const far = mkUnit('MBT', 1, [900, 5, 0]);
        const friend = mkUnit('MBT', 0, [5, 5, 0]);
        w3.mpSurfaceUnits.push(near, far, friend);
        const bk = Object.keys(BOMB)[0];
        bombExplode(w3, { type: bk, alive: true, pos: [0, 5, 0] }, [0, 5, 0]);
        if (!(near.hp < near.hpMax)) throw new Error('bomb splash must hurt an enemy AI surface unit in radius');
        if (far.hp !== far.hpMax || friend.hp !== friend.hpMax) throw new Error('bomb splash must spare far / friendly units');
        const w4 = mkW();
        const rt = mkUnit('MLRS', 1, [0, 5, 0]);
        w4.mpSurfaceUnits.push(rt);
        rocketExplode(w4, { spec: ROCKET_HYDRA, alive: true }, [0, 5, 0]);
        if (!(rt.hp < rt.hpMax)) throw new Error('rocket splash must hurt an enemy AI surface unit');
        // 유닛이 파괴되면 alive=false 처리
        const w5 = mkW();
        const weak = mkUnit('MLRS', 1, [0, 5, 0]); weak.hp = 5;
        w5.mpSurfaceUnits.push(weak);
        hurt(w5, weak, 400, 'GBU', { by: 'player', type: 'ordnance', splash: true });
        if (weak.alive) throw new Error('lethal ordnance must destroy the AI surface unit');
      } finally {
        window.MP_NET = prevNet;
      }
    });

    // 4b-6) 육상 지상 속도 ×2.75 (최고속·가속·감속·HUD 표기 모두 배율 반영, 해상은 그대로)
    tryRun('Land ground speed x2.75 (spec / acceleration / naval unchanged)', () => {
      if (LAND_SPEED_SCALE !== 2.75) throw new Error('LAND_SPEED_SCALE must be 2.75: ' + LAND_SPEED_SCALE);
      for (const cls of SURFACE_CLASS_ORDER) {
        const base = SURFACE_CLASSES[cls].land;
        const sp = getSurfaceSpec(cls, 'e737', false);
        if (Math.abs(sp.maxSpdMs - base.maxKmh / 3.6 * 2.75) > 1e-6) throw new Error(cls + ' land maxSpdMs not scaled: ' + sp.maxSpdMs);
        if (sp.maxKmh !== Math.round(base.maxKmh * 2.75)) throw new Error(cls + ' land maxKmh display not scaled: ' + sp.maxKmh);
        if (Math.abs(sp.accel - Math.round(base.accel * 2.75 * 100) / 100) > 1e-6) throw new Error(cls + ' land accel not scaled');
        if (sp.turnRateDegS !== base.turnRateDegS) throw new Error(cls + ' turn rate must stay unchanged');
        const nv = getSurfaceSpec(cls, 'e737', true);
        if (cls !== 'SABOTEUR' && Math.abs(nv.maxSpdMs - SURFACE_CLASSES[cls].naval.maxKt * 0.514444) > 1e-6) throw new Error(cls + ' naval speed must not be scaled');
      }
      const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 5, air: false });
      w.isMultiplayer = true; w.mpMode = 'CAPITAL_CONQUEST'; w.mpTeam = 'BLUE'; w.mpSurfaceUnits = []; w.surfaceProjectiles = [];
      initSurfacePlayer(w.player, 'APC', 'e737', false, [0, 0, 0], 0);
      const apc = w.player;
      for (let i = 0; i < 60 * 8; i++) stepSurfacePlayer(w, apc, { surfDrive: 1, surfSteer: 0 }, 1 / 60);
      if (!(apc.surfSpd > apc.surfaceSpec.maxSpdMs * 0.9)) throw new Error('APC must reach ~max speed in 8 s: ' + apc.surfSpd.toFixed(1) + ' / ' + apc.surfaceSpec.maxSpdMs.toFixed(1));
      if (!(apc.surfaceSpec.maxSpdMs > 70 && apc.surfaceSpec.maxSpdMs < 90)) throw new Error('APC top speed out of expected 70~90 m/s: ' + apc.surfaceSpec.maxSpdMs);
    });

    // 4b-7) 경장갑 폭파조(SABOTEUR): 클래스 등록 · 충돌/지형 피해 · 은신 거리 · 핵 장치 수치 · HUD/지도/3D 렌더
    tryRun('SABOTEUR class / impact damage / stealth range / device constants / render', () => {
      const L = SABOTEUR_LIB;
      if (SURFACE_CLASS_ORDER.indexOf('SABOTEUR') !== 5 || SURFACE_CLASSES.SABOTEUR.cost !== 3.0) throw new Error('SABOTEUR must be the 6th class costing 3.0 PT');
      const land = SURFACE_CLASSES.SABOTEUR.land;
      if (land.hp !== 80 || land.smallCalMul !== 1.5 || land.maxKmh !== L.MAX_KMH || !land.collisionDamage || !land.isSaboteur) throw new Error('SABOTEUR land spec mismatch');
      if (!(land.smallCalMul > SURFACE_CLASSES.MLRS.land.smallCalMul)) throw new Error('SABOTEUR must be weaker to small calibers than MLRS');
      for (const aw of ['e737', 'a100', 'kj2000']) {
        const lsp = getSurfaceSpec('SABOTEUR', aw, false);
        const nsp = getSurfaceSpec('SABOTEUR', aw, true);
        if (!lsp.name || !nsp.name || !nsp.isNaval || !nsp.rocketLauncher) throw new Error('SABOTEUR naval substitute (missile boat) missing for ' + aw);
        const m = buildSurfaceModel3D('SABOTEUR', false);
        if (!m.hull.length || !m.turretPivot || !Array.isArray(m.turret) || !Array.isArray(m.barrel)) throw new Error('SABOTEUR 3D model incomplete');
      }
      // 공용 수치 (명세 §13): 핵 장치 설치 20초 / 신관 30초 / 본진 1.2km / 최대 HP 정확히 절반 / 해체 10초
      const D = L.DEVICE;
      if (D.plantSec !== 20 || D.fuseSec !== 30 || D.plantRangeM !== 1200 || D.baseFrac !== 0.5 || D.defuseSec !== 10 || D.defuseRangeM !== 60) throw new Error('device constants changed: ' + JSON.stringify(D));
      if (L.deviceBaseDamage(26000) !== 13000 || L.deviceBaseDamage(12001) !== 6000.5) throw new Error('device damage must be exactly half of max base HP');
      // 은신: 고속일수록 더 가까운 거리에서만 발견 (10km → 5km), 본진 6km 상시 노출, 정찰기 20km / 15초 공유
      const vmax = L.MAX_KMH / 3.6 * L.LAND_SPEED_SCALE;
      if (L.detectionRangeM(0, vmax) !== 10000 || L.detectionRangeM(vmax, vmax) !== 5000) throw new Error('detection range 10 km (still) → 5 km (fast)');
      if (!(L.detectionRangeM(vmax * 0.5, vmax) < L.detectionRangeM(vmax * 0.3, vmax))) throw new Error('detection range must shrink with speed');
      const ST = L.STEALTH;
      if (ST.baseExposeM !== 6000 || ST.reconRangeM !== 20000 || ST.reconTeamShareSec !== 15 || ST.confirmSec !== 2 || ST.holdSec !== 5) throw new Error('stealth constants changed');
      // 충돌 피해: 건물 25m/s 초과분 x1.2, 급경사(>=10도 & >=70km/h), 강하 3m/s 이상 (모두 속도 비례)
      if (L.buildingImpactDamage(20) !== 0 || Math.abs(L.buildingImpactDamage(50) - 30) > 0.11 || !(L.buildingImpactDamage(70) > L.buildingImpactDamage(50))) throw new Error('building impact damage curve');
      const rad10 = 10 * Math.PI / 180;
      if (L.slopeImpactDamage(30, rad10 + 0.01) <= 0 || L.slopeImpactDamage(15, rad10 + 0.01) !== 0 || L.slopeImpactDamage(30, rad10 - 0.02) !== 0) throw new Error('slope impact thresholds (10 deg / 70 km/h)');
      if (!(L.slopeImpactDamage(70, rad10 + 0.01) > L.slopeImpactDamage(30, rad10 + 0.01))) throw new Error('slope impact must scale with speed');
      if (L.descentImpactDamage(40, 2.9) !== 0 || L.descentImpactDamage(40, 3.5) <= 0 || !(L.descentImpactDamage(70, 5) > L.descentImpactDamage(30, 5))) throw new Error('descent impact thresholds / speed scaling');
      // 실제 주행: 건물에 돌진하면 막히고 속도에 비례한 피해를 서버에 보고, 저속 접촉은 피해 없음
      const sentDmg = [];
      const prevNet = window.MP_NET;
      window.MP_NET = { isActive: () => true, sendAiDamage: (d, wpn, why) => { sentDmg.push({ d, wpn, why }); }, sendSurfaceHit() {}, sendHitClaim() {} };
      try {
        const mkW = () => {
          const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 5, air: false });
          w.isMultiplayer = true; w.mpMode = 'CAPITAL_CONQUEST'; w.mpTeam = 'BLUE'; w.mpSurfaceUnits = []; w.surfaceProjectiles = []; w.t = 5;
          w.mpCityBuildings = [{ x: 0, y: 0, z: 0, hw: 40, hd: 40, h: 300 }];
          return w;
        };
        const drive = (startSpd) => {
          const w = mkW();
          initSurfacePlayer(w.player, 'SABOTEUR', 'e737', false, [0, 0, -400], 0);
          const P = w.player;
          P.surfSpd = startSpd;
          let minZ = -1e9, maxPen = 0;
          for (let i = 0; i < 60 * 12; i++) {
            P.surfSpd = Math.max(P.surfSpd, Math.min(startSpd, P.surfaceSpec.maxSpdMs));
            stepSurfacePlayer(w, P, { surfDrive: 1, surfSteer: 0 }, 1 / 60);
            if (sentDmg.length) break;
          }
          return { w, P };
        };
        const fast = drive(60);
        if (!sentDmg.length || sentDmg[0].wpn !== 'COLLISION' || !(sentDmg[0].d >= 20)) throw new Error('fast building crash must report COLLISION damage: ' + JSON.stringify(sentDmg));
        if (!(fast.P.hp < fast.P.hpMax)) throw new Error('local HP must drop on building crash');
        const inside = Math.abs(fast.P.pos[0]) < 43 && Math.abs(fast.P.pos[2]) < 43;
        if (inside) throw new Error('saboteur must be pushed out of the building footprint');
        sentDmg.length = 0;
        const slow = (() => {
          const w = mkW();
          initSurfacePlayer(w.player, 'SABOTEUR', 'e737', false, [0, 0, -52], 0);
          const P = w.player;
          for (let i = 0; i < 90; i++) { P.surfSpd = 8; stepSurfacePlayer(w, P, { surfDrive: 0, surfSteer: 0 }, 1 / 60); }
          return P;
        })();
        if (sentDmg.length) throw new Error('low-speed building contact must not hurt: ' + JSON.stringify(sentDmg));
        // 기존 건물 즉사(999) 판정은 폭파조에는 적용되지 않음 (다른 지상 유닛은 그대로)
        const wk = mkW();
        initSurfacePlayer(wk.player, 'SABOTEUR', 'e737', false, [0, 0, 0], 0);
        wk.player.pos = [0, 3, 0];
        stepWorld(wk, { surfDrive: 0, surfSteer: 0 });
        if (!wk.player.alive) throw new Error('building instant-kill must not apply to SABOTEUR');
      } finally {
        window.MP_NET = prevNet;
      }
      // 렌더: 폭파조 HUD 패널, 지도(장치 표식), 3D 핵 장치
      const rw = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 5, air: false });
      rw.isMultiplayer = true; rw.mpMode = 'CAPITAL_CONQUEST'; rw.mpTeam = 'BLUE'; rw.mpSurfaceUnits = []; rw.surfaceProjectiles = [];
      initSurfacePlayer(rw.player, 'SABOTEUR', 'e737', false, [0, 0, -39000], 0);
      rw.player.sabInfo = { devLoaded: true, cdSec: 0, planting: true, plantKind: 'PLANT', plantProg: 0.4 };
      const devEnt = mkGround('device', 10, -39800, { side: 1, friendly: false, hp: 300, hpMax: 300, radius: 12, mpDeviceId: 'DEV_T', isNukeDevice: true, name: '핵 장치' });
      devEnt.fuseLeftSec = 12;
      rw.ground.push(devEnt);
      rw.mpMatch = { conquest: { isNaval: false, baseZ: 40000, bases: { BLUE: { team: 'BLUE', pos: [0, 0, 40000], hp: 20000, hpMax: 26000 }, RED: { team: 'RED', pos: [0, 0, -40000], hp: 20000, hpMax: 26000 } }, radarSite: { owner: 'NEUTRAL' },
        nukeDevices: { BLUE: null, RED: { id: 'DEV_T', team: 'RED', targetTeam: 'BLUE', pos: [10, 0, -39800], hp: 300, hpMax: 300, alive: true, fuseLeftSec: 12 } },
        nukePlants: [{ team: 'BLUE', kind: 'PLANT', pos: [0, 0, -39500], progress: 0.4, byCallsign: 'T' }], asmPlans: { BLUE: null, RED: null } } };
      drawSurfaceHud(rctx, rw, rw.player);
      drawMap(rctx, rw, {});
      if (typeof drawWorld === 'function') drawWorld(rctx, rw);
      if (typeof drawHud === 'function') drawHud(rctx, rw);
    });

    // 4b-8) 가변 전진익(morph) X-02S: 순수 자동 제어 · 5세대 하향 · 평면형 전개율 보간 · 9단계 연속 형상 · 스텔스 연동 · 저장 · 렌더
    tryRun('Variable forward-swept wing (morph): X-02S auto-only / 5th gen / continuous', () => {
      const ac = AIRCRAFT.x02s;
      // (1) 스키마: morph는 누락 필드를 조용히 채우지 않는다. 후퇴익(swing)과 섞지 않고, 9단계 모델이 모두 있어야 한다.
      for (const k of Object.keys(AIRCRAFT)) {
        if (!AIRCRAFT[k].morph) continue;
        if (!getMorphSpec(AIRCRAFT[k])) throw new Error('morph spec has a missing or non-finite field: ' + k);
        if (AIRCRAFT[k].swing) throw new Error('morph and swing must not be combined: ' + k);
        if (!MODELS[k] || !MODELS[k + '_folded']) throw new Error('morph aircraft needs extended and folded models: ' + k);
        for (let i = 1; i <= 7; i++) {
          const mm = MODELS[k + '_m' + i];
          if (!mm) throw new Error('missing morph model level: ' + k + '_m' + i);
          if (mm.modelKey !== k + '_m' + i) throw new Error('morph model did not receive rig defaults (load order): ' + k + '_m' + i);
        }
        const wt = AIRCRAFT_WING_TYPE[k];
        if (!wt || !WING_PLANFORM_TYPES[wt]) throw new Error('morph aircraft planform type missing: ' + k);
      }
      if (!getMorphSpec(ac)) throw new Error('x02s must have a valid morph spec');
      if (ac.swing) throw new Error('x02s must not use the aft-swing system');
      if (AIRCRAFT_WING_TYPE.x02s !== 'SWITCHBLADE') throw new Error('x02s planform must be SWITCHBLADE: ' + AIRCRAFT_WING_TYPE.x02s);
      if (typeof GEN6_TRAIT_SPEC !== 'undefined' && GEN6_TRAIT_SPEC.x02s) throw new Error('x02s gen6 trait (special ability) must be removed');
      // (2) 분류는 5세대(에이스 컴뱃 설정)지만 센서·제원·세대 처리는 6세대급이다: 표기 gen만 5, genIdx·레이더·스텔스 티어·서버 세대는 6세대급 유지
      const node = TECH_TREE_AIRCRAFT.x02s;
      if (node.gen !== '5') throw new Error('x02s must be classified as 5th generation (display): ' + node.gen);
      if (node.genIdx !== 4 || !(getAircraftGenNum('x02s') > getAircraftGenNum('f22'))) throw new Error('x02s must keep 6th-gen-class internal generation handling: ' + JSON.stringify([node.genIdx, getAircraftGenNum('x02s')]));
      const rpX = RADAR_PROFILE.x02s, rpRef = RADAR_PROFILE.x40;
      if (rpX.detRangeM < rpRef.detRangeM || rpX.lockRangeM < rpRef.lockRangeM || rpX.fovDeg < rpRef.fovDeg) throw new Error('x02s radar must stay at 6th-gen class (not below X-40)');
      if (!(ac.maxStt >= 4)) throw new Error('x02s must keep multi-target tracking (maxStt >= 4): ' + ac.maxStt);
      if (getStealthTier({ ac: ac }) !== 'gen6') throw new Error('x02s stealth tier must stay gen6: ' + getStealthTier({ ac: ac }));
      if (!hasFlirSystem(ac)) throw new Error('x02s must have FLIR');
      // PT 비용만 분류 세대(5.0): 노드 mpCost, 클라이언트 로비 비용, 서버 AIRCRAFT_GEN_MAP이 모두 같아야 한다 (센서·세대 계산은 genIdx 4 그대로)
      if (node.mpCost !== 5.0) throw new Error('x02s multiplayer PT cost (mpCost) must be 5.0: ' + node.mpCost);
      if (!(window._MP && window._MP.getAircraftGenSafe) || window._MP.getAircraftGenSafe('x02s') !== 5.0) throw new Error('client lobby cost for x02s must be 5.0');
      const gmStart = __AUDIT_MP_SERVER_SRC.indexOf('const AIRCRAFT_GEN_MAP = {');
      const gmText = __AUDIT_MP_SERVER_SRC.slice(gmStart, __AUDIT_MP_SERVER_SRC.indexOf('};', gmStart));
      for (const k of Object.keys(TECH_TREE_AIRCRAFT)) {
        const nd = TECH_TREE_AIRCRAFT[k];
        if (nd && Number.isFinite(nd.mpCost) && gmText.indexOf(k + ': ' + nd.mpCost.toFixed(1)) < 0) throw new Error('server AIRCRAFT_GEN_MAP must match client mpCost: ' + k);
      }
      // (3) 자동 전개율 일정: 저속 전개 / 초음속 수납 / 중간은 연속 / 고받음각이면 전개 유지 / 마하에 대해 단조 감소
      const T = (m, a) => morphAutoTarget(ac, m, a);
      if (T(0.3, 0) !== 1 || T(0.7, 0) < 0.99) throw new Error('x02s must stay extended at low speed');
      if (T(1.3, 0) > 0.001) throw new Error('x02s must fold at supersonic speed');
      if (!(T(0.92, 0) > 0.1 && T(0.92, 0) < 0.9)) throw new Error('x02s must be partially deployed in the transition band: ' + T(0.92, 0));
      if (T(1.3, 16) < 0.99) throw new Error('x02s must stay extended during high-AoA maneuvering');
      let prevT = 2;
      for (let mm = 0.4; mm <= 1.4; mm += 0.05) {
        const v = T(mm, 0);
        if (v > prevT + 1e-9) throw new Error('morph target must not increase with Mach: ' + mm);
        prevT = v;
      }
      // (4) 액추에이터: 속도 변화에 따라 morph.rate(/s) 이하로만 움직이고, 수동 조작은 없다
      const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'x02s', mission: 1, air: true, god: true });
      const P = w.player;
      const inp = { pitch: 0, roll: 0, yaw: 0, thr: 1.0, brake: false, gun: false };
      if (P.morph !== 1 || P.gen6Trait) throw new Error('x02s must spawn extended and without a gen6 trait');
      if (cycleGen6TraitMode(w) !== false) throw new Error('x02s has no manual wing/trait control (N key must do nothing)');
      const ms = getMorphSpec(ac);
      let prevM = P.morph, maxStep = 0;
      for (let i = 0; i < 300; i++) {
        P.vel = V.mul(P.f, 1.4 * soundSpd(P.pos[1]));
        stepWorld(w, inp, 1 / 60);
        if (!Number.isFinite(P.morph) || P.morph < 0 || P.morph > 1) throw new Error('morph out of range: ' + P.morph);
        maxStep = Math.max(maxStep, Math.abs(P.morph - prevM));
        prevM = P.morph;
      }
      if (!(P.morph < 0.05)) throw new Error('x02s must be folded after 5 s at Mach 1.4: ' + P.morph);
      if (maxStep > ms.rate / 60 + 1e-6) throw new Error('morph moved faster than its actuator rate: ' + maxStep);
      for (let i = 0; i < 300; i++) {
        P.vel = V.mul(P.f, 0.5 * soundSpd(P.pos[1]));
        stepWorld(w, inp, 1 / 60);
      }
      if (!(P.morph > 0.95)) throw new Error('x02s must re-extend at low speed: ' + P.morph);
      // (5) 평면형 공력: 전개율에 따라 연속 보간 (전개 > 중간 > 수납), 기본값은 전개, 수납하면 플러터 소멸
      const ev = (M, sh) => evalWingPlanformAero('x02s', M, 10, null, ac, sh);
      const e1 = ev(0.4, 1), e0 = ev(0.4, 0), eh = ev(0.4, 0.5), eu = ev(0.4);
      if (!(e1.pitchMul > eh.pitchMul && eh.pitchMul > e0.pitchMul)) throw new Error('pitch authority must interpolate with the deploy fraction');
      if (!(e1.rollMul > eh.rollMul && eh.rollMul > e0.rollMul)) throw new Error('roll authority must interpolate with the deploy fraction');
      if (Math.abs(e1.stallBonusDeg - 12) > 1e-9 || Math.abs(e0.stallBonusDeg - 5) > 1e-9) throw new Error('stall bonus endpoints changed');
      if (eu.pitchMul !== e1.pitchMul) throw new Error('missing shape must mean fully extended');
      const s1 = ev(1.8, 1), s0 = ev(1.8, 0);
      if (!(s1.waveDragMul > s0.waveDragMul)) throw new Error('folding must reduce wave drag');
      if (!(s1.flutter > 0) || s0.flutter !== 0) throw new Error('folding must remove flutter');
      // (6) 스텔스: 수납하면 탐지거리 배율이 stealthFoldMul로 줄고, morph가 없는 기체는 영향 없음
      const q0 = morphStealthMul({ ac: ac, morph: 0 }), q1 = morphStealthMul({ ac: ac, morph: 1 }), qh = morphStealthMul({ ac: ac, morph: 0.5 });
      if (Math.abs(q0 - ms.stealthFoldMul) > 1e-9 || q1 !== 1 || !(qh > q0 && qh < q1)) throw new Error('morph stealth multiplier wrong');
      if (morphStealthMul({ ac: AIRCRAFT.f22, morph: 0 }) !== 1 || morphStealthMul({ ac: ac }) !== 1) throw new Error('non-morph or unset entities must not change');
      // (7) 연속 형상 모델: 9단계가 서로 다른 객체이고 전개 모델이 외익 패널을 더 가진다
      const lv = [MODELS.x02s_folded, MODELS.x02s_m1, MODELS.x02s_m2, MODELS.x02s_m3, MODELS.x02s_m4, MODELS.x02s_m5, MODELS.x02s_m6, MODELS.x02s_m7, MODELS.x02s];
      if (new Set(lv).size !== 9) throw new Error('morph models must be distinct objects (no aliasing)');
      if (!(MODELS.x02s.parts.length > MODELS.x02s_folded.parts.length)) throw new Error('extended model must include the outer wing panels');
      for (let i = 1; i < lv.length; i++) if (lv[i].parts.length < lv[i - 1].parts.length) throw new Error('part count must not shrink as the wing deploys');
      // (8) 체크포인트: 전개율 저장·복원
      const cw = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'x02s', mission: 1, air: true, god: true });
      cw.player.morph = 0.37; cw.player.morphTarget = 0.2;
      saveCheckpoint(cw, 'MORPH_TEST', { resupplyMode: 'none', persistent: false });
      cw.player.morph = 1; cw.player.morphTarget = 1;
      loadCheckpoint(cw);
      if (Math.abs(cw.player.morph - 0.37) > 1e-9) throw new Error('checkpoint must restore morph: ' + cw.player.morph);
      // (9) 렌더·HUD 스모크: 전개율 전 구간(모델 9단계 선택)과 HUD 전개율 필
      const fD = [0, 0, 1], rD = [1, 0, 0];
      for (const f of [0, 0.1, 0.25, 0.4, 0.5, 0.65, 0.8, 0.95, 1]) {
        drawAc(rctx, { pos: [0, 0, 35], f: fD, r: rD, u: [0, 1, 0], ab: true, thr: 0.9, ac: ac, morph: f }, [140, 155, 170], null, 35, MODELS.x02s);
      }
      P.morph = 0.5;
      drawHud(rctx, w);
    });

    // 4b-9) 구현 명세서 정리 항목 동작 시험: 애프터버너 장비 판정 · 조파항력 군 · 모델 별개 객체 · 가변익 리그 · 서버 연동 값
    tryRun('Spec cleanup behavior: afterburner equipment / wave drag family / swing rig / models', () => {
      if (!hasAfterburnerAc(AIRCRAFT.f16) || hasAfterburnerAc(AIRCRAFT.f86f) || hasAfterburnerAc(AIRCRAFT.a10)) throw new Error('hasAfterburnerAc must be true only for aircraft with an afterburner');
      const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f86f', mission: 1, air: true, god: true });
      w.player.thr = 1.0; w.player.fuel = 1000;
      toggleAb(w);
      if (w.player.abToggle) throw new Error('an aircraft without an afterburner must refuse the AB toggle (wetN === dryN)');
      const w2 = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 1, air: true, god: true });
      w2.player.thr = 1.0;
      toggleAb(w2);
      if (!w2.player.abToggle) throw new Error('F-16 must be able to ignite the afterburner');
      // 조파항력: 변형기는 원형기 군, AB 보유 초음속기는 아음속 공격기 프로파일을 받지 않는다
      const wd = (k) => getWaveDragProfile(AIRCRAFT[k]).peak;
      if (wd('f15e') !== wd('f15') || wd('su30sm2') !== wd('su27') || wd('rafale_m') !== wd('rafale') || wd('f35a') !== wd('f35c')) throw new Error('variants must share their base airframe wave drag group');
      if (wd('a10') !== 0.088 || wd('ac130') !== 0.088 || wd('f86f') !== 0.088) throw new Error('subsonic attackers and classic jets keep the subsonic profile');
      if (wd('sr71a') > 0.03 || wd('mig25rb') > 0.03) throw new Error('high speed recon aircraft must use the low-drag group');
      // 모델: 원형과 같은 형상이어도 별개 객체, 가변익 모델은 swingWing 보유
      if (MODELS.xfa27rail === MODELS.xfa27 || MODELS.adf01helios === MODELS.adf01) throw new Error('derived aircraft models must not alias the base model');
      if (MODELS.xfa27rail.modelKey !== 'xfa27rail' || MODELS.adf01helios.modelKey !== 'adf01helios') throw new Error('derived models must receive their own rig defaults');
      for (const k of ['su24mp', 'tornado_gr4a']) {
        if (!MODELS[k].rig || !MODELS[k].rig.swingWing) throw new Error('swing aircraft model needs rig.swingWing: ' + k);
      }
      if (AIRCRAFT.su24mp.swing === AIRCRAFT.su24.swing || AIRCRAFT.xfa27rail.swing === AIRCRAFT.xfa27.swing || AIRCRAFT.xfa27rail.tvc === AIRCRAFT.xfa27.tvc) throw new Error('derived aircraft must not share swing/tvc objects');
      // 센서: RWR 방위가 유한하다 (rwrDeg 누락 기체들)
      for (const k of ['sr71a', 'mig25rb', 'tornado_gr4a', 'j8fr', 'f117a', 'ah64e', 'z20']) {
        if (!Number.isFinite(AIRCRAFT[k].rwrDeg) || !AIRCRAFT_RWR[k]) throw new Error('rwrDeg / AIRCRAFT_RWR missing: ' + k);
      }
      if (AIRCRAFT_DATALINK.tu160m2 !== 'TKS2') throw new Error('tu160m2 datalink must be TKS2');
    });

    // 4b-10) ramRecovery(램 압축 추력 회복): 고마하·고고도에서만 추력 감쇠를 줄이고, 아음속·저고도·미등록 기체는 영향이 없어야 한다
    tryRun('ramRecovery thrust: only slower-than-public aircraft, only at high Mach', () => {
      const noRam = (k) => Object.assign({}, AIRCRAFT[k], { ramRecovery: null });
      const wet = (ac, h, M) => thrustAt(ac, 1, true, h, M).wetT;
      for (const k of ['sr71a', 'f4e', 'f4ej_kai']) {
        if (!AIRCRAFT[k].ramRecovery) throw new Error('ramRecovery missing: ' + k);
        const lowM = AIRCRAFT[k].ramRecovery.startMach - 0.05;
        if (Math.abs(wet(AIRCRAFT[k], 15000, lowM) - wet(noRam(k), 15000, lowM)) > 1e-6) throw new Error('ramRecovery must not change thrust at or below startMach: ' + k);
        if (Math.abs(wet(AIRCRAFT[k], 0, 0.5) - wet(noRam(k), 0, 0.5)) > 1e-6) throw new Error('ramRecovery must not change subsonic sea level thrust: ' + k);
        const hiM = AIRCRAFT[k].ramRecovery.fullMach + 0.05;
        if (!(wet(AIRCRAFT[k], 15000, hiM) > wet(noRam(k), 15000, hiM) * 1.05)) throw new Error('ramRecovery must raise thrust at high Mach and altitude: ' + k);
      }
      const sr = AIRCRAFT.sr71a;
      if (!(wet(sr, 24000, 3.2) > wet(noRam('sr71a'), 24000, 3.2) * 1.5)) throw new Error('SR-71A needs strong thrust recovery at Mach 3.2 / 24 km');
      const f4 = AIRCRAFT.f4e;
      if (Math.abs(wet(f4, 12000, f4.ramRecovery.endMach + 0.05) - wet(noRam('f4e'), 12000, f4.ramRecovery.endMach + 0.05)) > 1e-6) throw new Error('endMach must fade the ramRecovery out above the public top speed');
      // 이미 공개 속도에 도달하는 기체는 건드리지 않는다 (허용 목록은 3b 항목에서 검사)
      if (AIRCRAFT.f16.ramRecovery || AIRCRAFT.f15.ramRecovery || AIRCRAFT.f22.ramRecovery || AIRCRAFT.mig31.ramRecovery || AIRCRAFT.mig25rb.ramRecovery) throw new Error('F-15/F-16/F-22/MiG-25RB/MiG-31 already reach their public speed and must not use ramRecovery');
      // 비행 시험: SR-71A가 마하 2.8로 24 km 순항을 시작하면 공개 순항(마하 ~3.2)을 유지한다
      const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'sr71a', mission: 1, air: true, god: true });
      const p = w.player; const alt = 24000; const DT = 1 / 60;
      const fuel0 = p.fuel * 0.5;
      p.pos[1] = alt; p.onGround = false; p.vel = [0, 0, 2.8 * soundSpd(alt)]; p.abToggle = true; p.thr = 1;
      for (let i = 0; i < 60 * 150; i++) {
        p.fuel = fuel0; p.abToggle = true;
        stepPlayer(w, p, { pitch: clamp((alt - p.pos[1]) * 0.0015 - p.vel[1] * 0.04, -0.6, 0.6), roll: 0, yaw: 0, thr: 1, brake: false, gun: false }, DT);
      }
      const m = Math.hypot(p.vel[0], p.vel[1], p.vel[2]) / soundSpd(p.pos[1]);
      if (!(m > 3.0 && m < 3.6)) throw new Error('SR-71A should cruise near public Mach 3.2 at 24 km, got ' + m.toFixed(2));
    });

    // 4b-11) 공개 최고 마하 거버너 · FCS 1G 트림 · MiG-21 항력군 · F-16V 엔진 등급
    tryRun('Top-Mach governor / FCS neutral-stick trim / MiG-21 drag group / F-16V engine', () => {
      const wet = (k, h, M) => thrustAt(AIRCRAFT[k], 1, true, h, M).wetT;
      // 거버너: 공개 최고 마하 -0.15에서는 영향 없음, +0.15에서는 5%로 감소. 표에 없는 기체와 MiG-25(전용 리미터)는 영향 없음
      for (const k of ['f16', 'f35c', 'f22', 'mig21', 'f15', 'b1b']) {
        const tm = AIRCRAFT_TOP_MACH[k];
        const lo = wet(k, 11000, tm - 0.15), loRef = thrustAt(Object.assign({}, AIRCRAFT[k], { key: 'zz_ungoverned' }), 1, true, 11000, tm - 0.15).wetT;
        if (Math.abs(lo - loRef) > 1e-6) throw new Error('governor must not change thrust below top Mach - 0.10: ' + k);
        const hi = wet(k, 11000, tm + 0.15), hiRef = thrustAt(Object.assign({}, AIRCRAFT[k], { key: 'zz_ungoverned' }), 1, true, 11000, tm + 0.15).wetT;
        if (!(hi < hiRef * 0.07)) throw new Error('governor must cut thrust to ~5% above top Mach + 0.10: ' + k);
      }
      if (Math.abs(wet('mig25rb', 14000, 3.2) - thrustAt(Object.assign({}, AIRCRAFT.mig25rb, { key: 'zz_ungoverned' }), 1, true, 14000, 3.2).wetT) > 1e-6) throw new Error('MiG-25RB keeps its own limiter and must not use the table governor');
      // 비행 시험: 고도 유지 최고속도가 공개 값 부근(±0.12)에 머문다 (연료는 절반 질량으로 고정)
      const topAt = (k, km) => {
        const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: k, mission: 1, air: true, god: true });
        const p = w.player; const alt = km * 1000; const f0 = p.fuel * 0.5;
        p.pos[1] = alt; p.onGround = false; p.vel = [0, 0, 1.3 * soundSpd(alt)]; p.abToggle = true; p.thr = 1;
        for (let i = 0; i < 60 * 200; i++) {
          p.fuel = f0; p.abToggle = true;
          stepPlayer(w, p, { pitch: clamp((alt - p.pos[1]) * 0.0015 - p.vel[1] * 0.04, -0.6, 0.6), roll: 0, yaw: 0, thr: 1, brake: false, gun: false }, 1 / 60);
        }
        return Math.hypot(p.vel[0], p.vel[1], p.vel[2]) / soundSpd(p.pos[1]);
      };
      for (const [k, km, pub] of [['f35c', 15, 1.6], ['f16', 15, 2.05], ['f22', 15, 2.25], ['mig21', 15, 2.05]]) {
        const mm = topAt(k, km);
        if (!(mm > pub - 0.2 && mm < pub + 0.12)) throw new Error(k + ' level top speed at ' + km + ' km should be near public Mach ' + pub + ', got ' + mm.toFixed(2));
      }
      // MiG-21 항력: 파생 폴백(F-35C급 0.056)이 아니라 F-16 군(0.044)
      if (getWaveDragProfile(AIRCRAFT.mig21).peak !== getWaveDragProfile(AIRCRAFT.f16).peak) throw new Error('MiG-21 must use the F-16 wave drag group (thin delta wing)');
      // F-16V: F-16C와 같은 엔진 등급 (실기 F100-PW-229 / F110-GE-129)
      if (AIRCRAFT.f16v.wetN !== AIRCRAFT.f16.wetN || AIRCRAFT.f16v.dryN !== AIRCRAFT.f16.dryN) throw new Error('F-16V must use the same F100-PW-229 / F110-GE-129 class thrust as the F-16C');
      // FCS 1G 트림: 스틱을 놓은 수평비행에서 비행경로각이 계속 커지지 않는다 (a1g가 liftMul·고도 양력·cos(gamma)를 반영)
      for (const k of ['f16', 'f22', 'f35c', 'mig21', 'a10', 'su25sm3', 'b1b']) {
        const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: k, mission: 1, air: true, god: true });
        const p = w.player; let g10 = 0;
        const gam = () => Math.asin(p.vel[1] / Math.hypot(p.vel[0], p.vel[1], p.vel[2])) * 180 / Math.PI;
        for (let i = 1; i <= 60 * 40; i++) {
          stepPlayer(w, p, { pitch: 0, roll: 0, yaw: 0, thr: p.thr, brake: false, gun: false }, 1 / 60);
          if (i === 60 * 10) g10 = gam();
        }
        const g40 = gam();
        if (!(Math.abs(g40) < 1.0 && g40 - g10 < 0.4)) throw new Error('neutral stick level flight must not climb: ' + k + ' gamma10=' + g10.toFixed(2) + ' gamma40=' + g40.toFixed(2));
      }
    });

    // 4b-12) 바람(Wind Drift)이 속도 벡터를 가속해 기수/경로를 우측으로 돌리지 않는다 (스틱 중립 30초, 폭풍 포함)
    tryRun('Wind drift must not yaw the aircraft with neutral stick', () => {
      for (const k of ['pakda', 'xfa27rail', 'f16', 'b1b']) {
        for (const wx of ['CLEAR', 'STORM']) {
          const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: k, mission: 1, air: true, god: true });
          const p = w.player;
          if (w.env) w.env.weather = wx;
          const hdg = () => Math.atan2(p.f[0], p.f[2]) * 57.2958;
          const h0 = hdg();
          for (let i = 0; i < 60 * 30; i++) stepWorld(w, { pitch: 0, roll: 0, yaw: 0, thr: p.thr, brake: false, gun: false }, 1 / 60);
          let dh = hdg() - h0;
          while (dh > 180) dh -= 360;
          while (dh < -180) dh += 360;
          if (Math.abs(dh) > 0.5) throw new Error('neutral-stick heading drift ' + dh.toFixed(2) + ' deg/30s: ' + k + ' ' + wx);
        }
      }
    });

    // 4b-13) Wave 3·4 T15 현실 시험기: XF10F Jaguar (S5) / YF-12A (S7) / XFV-12A (S8) — 고증 필드·센서·파일런·모델·도감·최고속도·VTOL
    tryRun('Wave3/4 T15 prototypes (XF10F / YF-12A / XFV-12A)', () => {
      const xf = AIRCRAFT.xf10f, yf = AIRCRAFT.yf12a, xv = AIRCRAFT.xfv12a;
      if (!xf || !yf || !xv) throw new Error('xf10f / yf12a / xfv12a missing');
      // XF10F: 계획 엔진 XJ40-WE-8 7,400/10,900lbf 단발 · 공허 20,425lb · S 43.4 · 가변익 13.5~42.5 · 1세대 클래식 · 레이더·DL·RWR 없음 · 함재기
      if (Math.abs(xf.dryN - 7400 * LBF) > 1 || Math.abs(xf.wetN - 10900 * LBF) > 1 || xf.emptyLb !== 20425 || Math.abs(xf.S - 43.4) > 0.01) throw new Error('XF10F spec mismatch');
      if (!xf.swing || xf.swing.min !== 13.5 || xf.swing.max !== 42.5 || AIRCRAFT_WING_TYPE.xf10f !== 'SWING_WING') throw new Error('XF10F swing wing mismatch');
      const swr = MODELS.xf10f && MODELS.xf10f.rig && MODELS.xf10f.rig.swingWing;
      if (!swr || swr.minDeg !== 13.5 || swr.maxDeg !== 42.5) throw new Error('XF10F model swing rig mismatch');
      if (!(buildArticulatedAircraftRig({ sweep: 30 }, MODELS.xf10f, 100).parts.length > 0)) throw new Error('XF10F swing wing rig draws nothing');
      if (!xf.isClassicJet || !xf.noRadar || xf.supercruise || getAircraftDatalink(xf).id !== 'NONE' || !AIRCRAFT_RWR.xf10f.noRwr) throw new Error('XF10F era flags wrong');
      if (!isSingleEngineAc('xf10f') || !isCarrierCapableAc('xf10f') || AC_GUN_MUZZLES.xf10f.barrels.length !== 4) throw new Error('XF10F engine / carrier / 4-gun layout wrong');
      // YF-12A: J58 x2 41,000/63,000lbf · 공허 60,730lb · S 167 · M3.2 · AN/ASG-18 기계식 단일 STT · 기총 없음 · 요격기 · SR-71A 항력군 · 별도 모델
      if (Math.abs(yf.dryN - 41000 * LBF) > 1 || Math.abs(yf.wetN - 63000 * LBF) > 1 || yf.emptyLb !== 60730 || Math.abs(yf.S - 167) > 0.01) throw new Error('YF-12A spec mismatch');
      if (yf.gun !== 0 || yf.noRadar || RADAR_PROFILE.yf12a.gen !== 'MECH' || (yf.maxStt || 1) !== 1 || AIRCRAFT_TOP_MACH.yf12a !== 3.2) throw new Error('YF-12A sensor / gun / top Mach wrong');
      if (AIRCRAFT_CLASS.yf12a.cat !== 'INTERCEPTOR' || !isInterceptorAc('yf12a') || getAircraftDatalink(yf).id !== 'NONE' || getEngineCountAc(yf) !== 2) throw new Error('YF-12A role / datalink / engine count wrong');
      if (getWaveDragProfile(yf).peak !== getWaveDragProfile(AIRCRAFT.sr71a).peak) throw new Error('YF-12A must use the SR-71A wave drag group');
      if (MODELS.yf12a === MODELS.sr71a || !MODELS.yf12a.buildSpec) throw new Error('YF-12A must have its own model');
      // XFV-12A: F401 16,489/28,089lbf · 공허 13,800lb · S 40.8 · 50.5/170/26 · fcsG 8.25 · TVC·슈퍼크루즈 없음 · Link-16 수신 전용 · F-4E 레이더 · 증강익 VTOL 리그
      if (Math.abs(xv.dryN - 16489 * LBF) > 1 || Math.abs(xv.wetN - 28089 * LBF) > 1 || xv.emptyLb !== 13800 || Math.abs(xv.S - 40.8) > 0.01) throw new Error('XFV-12A spec mismatch');
      if (Math.abs(xv.pr - 50.5 * D2R) > 1e-6 || Math.abs(xv.rr - 170 * D2R) > 1e-6 || Math.abs(xv.yr - 26 * D2R) > 1e-6 || xv.fcsG !== 8.25) throw new Error('XFV-12A agility must be 50.5/170/26 with fcsG 8.25');
      if (xv.tvc || xv.supercruise || !xv.hasViff || xv.viffMode !== 'STOVL_ONLY') throw new Error('XFV-12A TVC / supercruise / STOVL flags wrong');
      const dlv = getAircraftDatalink(xv);
      if (dlv.id !== 'LINK16' || !dlv.rxOnly || canTransmitDatalink(xv)) throw new Error('XFV-12A must be Link-16 receive-only');
      if (RADAR_PROFILE.xfv12a.gen !== 'MECH' || RADAR_PROFILE.xfv12a.detRangeM !== RADAR_PROFILE.f4e.detRangeM || (xv.maxStt || 1) !== 1) throw new Error('XFV-12A radar must be the F-4E mechanical single-STT radar');
      if (!isSingleEngineAc('xfv12a') || !isCarrierCapableAc('xfv12a') || !(MODELS.xfv12a.rig && MODELS.xfv12a.rig.vtol && MODELS.xfv12a.rig.vtol.type === 'augmentor')) throw new Error('XFV-12A engine / carrier / VTOL rig wrong');
      const r90 = buildArticulatedAircraftRig({ viffAngle: 90, thr: 1, ab: false }, MODELS.xfv12a, 100);
      const r0 = buildArticulatedAircraftRig({ viffAngle: 0, thr: 1, ab: true }, MODELS.xfv12a, 100);
      if (!r90.skipDefaultFlames || r90.plumes.length || !r0.plumes.some((p) => p.kind === 'ab')) throw new Error('XFV-12A augmentor rig plumes wrong (90 deg: cold ejector air has no flame / 0 deg + AB: rear AB plume)');
      // 수직 추력(stovlMaxN, 전환 중 AB로 대체 안 됨): 만재 중량에서는 호버링 불가, 연료·무장을 거의 비우면 가능
      const lbm = 0.45359237;
      if (!xv.stovlThrustCap || !(xv.stovlMaxN < (xv.emptyLb + xv.fuelLb) * lbm * G0)) throw new Error('XFV-12A must not hover at normal weight');
      if (!(xv.stovlMaxN > (xv.emptyLb + 0.03 * xv.fuelLb + 200) * lbm * G0)) throw new Error('XFV-12A must be able to hover near empty fuel');
      const hovTw = (frac, clear) => {
        const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'xfv12a', mission: 1, air: true, god: true });
        const P = w.player;
        P.pos[1] = terrainH(P.pos[0], P.pos[2]) + 300; P.onGround = false; P.vel = [0, 0, 20]; P.fuel *= frac;
        if (clear) { P.st.aim7 = 0; P.st.aim9 = 0; P.st.gun = 0; }
        let tw = 0;
        for (let i = 0; i < 90; i++) {
          P.viffIdx = 2; P.viffTarget = 90; P.viffAngle = 90; P.abToggle = true;
          stepPlayer(w, P, { pitch: 0, roll: 0, yaw: 0, thr: 1, brake: false, gun: false }, 1 / 60);
          tw = Math.max(tw, P.viffTwRatio || 0);
        }
        return { tw: tw, alt: Math.pow(dens(P.pos[1]) / 1.225, 0.7) };
      };
      const hFull = hovTw(1, false), hEmpty = hovTw(0.03, true);
      if (!(hFull.tw < 0.8)) throw new Error('XFV-12A vertical T/W at full fuel must stay near 0.75 (AB must not substitute): ' + hFull.tw.toFixed(3));
      if (!(hEmpty.tw / hEmpty.alt > 1.0)) throw new Error('XFV-12A sea-level vertical T/W near empty must exceed 1: ' + (hEmpty.tw / hEmpty.alt).toFixed(3));
      // 공통: HMD 없음 · 도감 5문단 · 기총 포구/설명 · 전용 파일런 · T15 노드 · RCS·최고 마하 표 · 시즌 진행 없이는 잠금 · 비행 스모크
      const seasonOf = { xf10f: 's5_azure_trident', yf12a: 's7_deception_intercept', xfv12a: 's8_rising_halo' };
      for (const k of ['xf10f', 'yf12a', 'xfv12a']) {
        const ac = AIRCRAFT[k];
        if (!MODELS[k] || !MODELS[k].parts || !MODELS[k].parts.length) throw new Error(k + ' model missing');
        if (hasHmdAc(ac) || hasHmdAc(k)) throw new Error(k + ' must have no HMD');
        const fl = AC_FLAVOR[k];
        if (!Array.isArray(fl) || fl.length !== 5 || !fl[0].endsWith('.') || fl[4].indexOf('애칭') < 0) throw new Error('AC_FLAVOR.' + k + ' must have 5 paragraphs with the nickname paragraph last');
        if (ac.gun > 0 && (!AC_GUN_MUZZLES[k] || !AC_GUN_MUZZLES[k].barrels.length || !WPN_FLAVOR[ac.gunName])) throw new Error(k + ' gun muzzle / WPN_FLAVOR missing');
        const sch = getPylonSchema(ac, 1);
        if (!sch || !Array.isArray(sch.stations) || !sch.stations.length) throw new Error(k + ' pylon schema empty');
        const tn = TECH_TREE_AIRCRAFT[k];
        if (!tn || tn.bpTierReq !== 15 || tn.bpSeasonId !== seasonOf[k] || tn.nation !== 'bp') throw new Error(k + ' tech tree T15 node wrong');
        if (!(k in AIRCRAFT_RCS_M2) || !(k in AIRCRAFT_TOP_MACH)) throw new Error(k + ' missing RCS / top Mach entry');
        if (bpIsAircraftUnlocked(k)) throw new Error(k + ' must be locked without season progress');
        const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: k, mission: 1, air: true });
        for (let i = 0; i < 240; i++) stepWorld(w, { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false }, 1 / 60);
        const P = w.player;
        if (!P.alive || !Number.isFinite(P.pos[0]) || !Number.isFinite(V.len(P.vel))) throw new Error(k + ' flight smoke failed');
        drawWorld(rctx, w); drawHud(rctx, w);
      }
      // 기본 무장: XF10F AIM-9B 4 + 20mm 600 / YF-12A 내부창 AIM-54 3, 기총 없음 / XFV-12A AIM-7 2 + AIM-9M 2 + M61 639
      const st = (k) => newWorld({ difficulty: 'normal', loadout: 0, aircraft: k, mission: 1, air: true }).player.st;
      const s1 = st('xf10f'), s2 = st('yf12a'), s3 = st('xfv12a');
      if (s1.aim9 !== 4 || s1.gun !== 600) throw new Error('XF10F default stores wrong: ' + JSON.stringify(s1));
      if (s2.aim120 !== 3 || s2.gun !== 0) throw new Error('YF-12A default stores wrong: ' + JSON.stringify(s2));
      if (s3.aim7 !== 2 || s3.aim9 !== 2 || s3.gun !== 639) throw new Error('XFV-12A default stores wrong: ' + JSON.stringify(s3));
      // 고도 유지 최고속도 (연료 50% 고정): YF-12A 22km 측정 M3.17 ±0.15 / XFV-12A 11km 측정 M1.97 ±0.15 (항력으로 맞춤, 하드 리미터 없음)
      const topAt = (k, km, m0, secs) => {
        const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: k, mission: 1, air: true, god: true });
        const p = w.player; const alt = km * 1000; const f0 = p.fuel * 0.5;
        p.pos[1] = alt; p.onGround = false; p.vel = [0, 0, m0 * soundSpd(alt)]; p.abToggle = true; p.thr = 1;
        for (let i = 0; i < 60 * secs; i++) {
          p.fuel = f0; p.abToggle = true;
          stepPlayer(w, p, { pitch: clamp((alt - p.pos[1]) * 0.0015 - p.vel[1] * 0.04, -0.6, 0.6), roll: 0, yaw: 0, thr: 1, brake: false, gun: false }, 1 / 60);
        }
        return Math.hypot(p.vel[0], p.vel[1], p.vel[2]) / soundSpd(p.pos[1]);
      };
      const myf = topAt('yf12a', 22, 2.8, 300), mxv = topAt('xfv12a', 11, 1.3, 200);
      if (!(myf > 3.02 && myf < 3.32)) throw new Error('YF-12A level top speed at 22 km should be ~M3.17, got ' + myf.toFixed(3));
      if (!(mxv > 1.82 && mxv < 2.12)) throw new Error('XFV-12A level top speed at 11 km should be ~M1.97, got ' + mxv.toFixed(3));
    });

    // 4b-14) Wave 3 S6 T15 XB-70A Valkyrie: 고증 필드·6발·서버 HP·최고속도·가동 날개 끝(wingtipFold)·GAM-87 Skybolt-C·T-12 Cloudmaker
    tryRun('Wave3 S6 T15 XB-70A (wingtipFold / Skybolt-C / T-12)', () => {
      const xb = AIRCRAFT.xb70a;
      if (!xb) throw new Error('xb70a missing');
      // 실기: YJ93 x6 건식 119,400 / AB 168,000lbf · 공허 253,600lb · S 585m² · M3.1 · 20/46/9 · fcsG 3.0 / structG 4.8
      if (Math.abs(xb.dryN - 119400 * LBF) > 1 || Math.abs(xb.wetN - 168000 * LBF) > 1 || xb.emptyLb !== 253600 || xb.fuelLb !== 280000 || Math.abs(xb.S - 585) > 0.01) throw new Error('XB-70A spec mismatch');
      if (Math.abs(xb.pr - 20 * D2R) > 1e-6 || Math.abs(xb.rr - 46 * D2R) > 1e-6 || Math.abs(xb.yr - 9 * D2R) > 1e-6 || xb.fcsG !== 3.0 || xb.structG !== 4.8) throw new Error('XB-70A agility must be 20/46/9 with fcsG 3.0 / structG 4.8');
      if (AIRCRAFT_TOP_MACH.xb70a !== 3.1 || !(AIRCRAFT_RCS_M2.xb70a > 20) || xb.supercruise || xb.tvc || xb.gun !== 0) throw new Error('XB-70A top Mach / RCS / supercruise / TVC / gun wrong');
      if (getEngineCountAc(xb) !== 6 || MODELS.xb70a.flames.length !== 6) throw new Error('XB-70A must have 6 engines and 6 model nozzles');
      if (AIRCRAFT_CLASS.xb70a.cat !== 'BOMBER' || getAircraftDatalink(xb).id !== 'NONE' || hasHmdAc(xb) || !AIRCRAFT_RWR.xb70a || AIRCRAFT_RWR.xb70a.type !== 'WEST_ANALOG') throw new Error('XB-70A role / datalink / HMD / RWR wrong');
      if (!isA2gOnlyRadarAc('xb70a') || !RADAR_PROFILE.xb70a || RADAR_PROFILE.xb70a.gen !== 'MECH' || hasGmtiRadarAc('xb70a')) throw new Error('XB-70A radar must be an air-to-ground only mechanical bomb-nav radar without GMTI');
      if (getWaveDragProfile(xb).peak !== getWaveDragProfile(AIRCRAFT.sr71a).peak) throw new Error('XB-70A must use the SR-71A (Mach 3) wave drag group');
      if (MODELS.xb70a === MODELS.b1b || MODELS.xb70a === MODELS.sr71a || !MODELS.xb70a.buildSpec || MODELS.xb70a.buildSpec.tailType !== 'twin') throw new Error('XB-70A must have its own twin-tail model');
      const fl = AC_FLAVOR.xb70a;
      if (!Array.isArray(fl) || fl.length !== 5 || !fl[0].endsWith('.') || fl[4].indexOf('발키리') < 0 || fl[4].indexOf('애칭') < 0 || fl[2].indexOf('계획 단계의 후보 무장') < 0) throw new Error('AC_FLAVOR.xb70a must have 5 paragraphs (planned armament note, Valkyrie nickname last)');
      const tn = TECH_TREE_AIRCRAFT.xb70a;
      if (!tn || tn.bpTierReq !== 15 || tn.bpSeasonId !== 's6_explosive_hammer' || tn.nation !== 'bp' || tn.genIdx !== 0) throw new Error('xb70a tech tree T15 node wrong');
      if (bpIsAircraftUnlocked('xb70a')) throw new Error('xb70a must be locked without season progress');
      // 서버: GEN 3.0 · BOMBER · HP 상한 380 = 클라이언트 hp (멀티에서 잘리지 않음)
      const srv = __AUDIT_MP_SERVER_SRC;
      if (srv) {
        if (srv.indexOf('yf12a: 3.0, xb70a: 3.0') < 0 || srv.indexOf("xb70a: 'BOMBER'") < 0 || srv.indexOf("k === 'pakda' || k === 'xb70a') return 380") < 0) throw new Error('server GEN / ROLE / HP entries for xb70a missing');
        if (xb.hp > 380) throw new Error('XB-70A client hp must not exceed the server bomber cap 380');
        if (srv.indexOf("if (/skybolt/.test(w)) return 1800;") < 0 || srv.indexOf('|t12|t-12|cloudmaker/.test(w)') < 0) throw new Error('server base-hit caps for Skybolt-C (1800) / T-12 (1600) missing');
      }
      // wingtipFold: 데이터 검증 · swing/morph와 동시 사용 금지 · 모델 리그 필수 (전 기체)
      for (const k of Object.keys(AIRCRAFT)) {
        const a = AIRCRAFT[k];
        if (!a.wingtipFold) continue;
        if (!getWingtipFoldSpec(a)) throw new Error(k + ': wingtipFold data invalid');
        if (a.swing || a.morph) throw new Error(k + ': wingtipFold must not be combined with swing / morph');
        if (!(MODELS[k] && MODELS[k].rig && MODELS[k].rig.wingtipFold)) throw new Error(k + ': wingtipFold aircraft needs MODELS.' + k + '.rig.wingtipFold');
      }
      // 접힘각 스케줄: 아음속 0 · M1.5 약 25 · M2.8 최대(65) · 단조 증가
      const sch = [0.6, 0.9, 1.2, 1.5, 2.0, 2.5, 2.8].map((m) => wingtipFoldTargetDeg(xb, m));
      if (sch[0] !== 0 || sch[1] !== 0 || Math.abs(sch[3] - 25) > 1 || sch[6] < 64 || sch.some((v, i) => i > 0 && v < sch[i - 1])) throw new Error('XB-70A wingtip fold schedule wrong: ' + sch.join(','));
      // 공력 보정은 wingtipFold 기체에만: 접힘 시 조파항력 x0.94 · 롤 x0.90 / 아음속·다른 기체는 그대로
      const ev = (k, m, d) => evalWingPlanformAero(k, m, 3, null, AIRCRAFT[k], undefined, d);
      const base = evalWingPlanformAeroBase('xb70a', 2.8, 3, null, xb);
      const fold = ev('xb70a', 2.8, 65), flat = ev('xb70a', 2.8, 0);
      if (Math.abs(fold.waveDragMul - base.waveDragMul * 0.94) > 1e-9 || Math.abs(fold.rollMul - base.rollMul * 0.90) > 1e-9) throw new Error('XB-70A folded tip multipliers wrong');
      if (Math.abs(flat.waveDragMul - base.waveDragMul) > 1e-9 || Math.abs(ev('xb70a', 0.7).rollMul - evalWingPlanformAeroBase('xb70a', 0.7, 3, null, xb).rollMul) > 1e-9) throw new Error('XB-70A unfolded tip must not change aero');
      for (const k of ['sr71a', 'f16', 'b1b', 'x02s', 'f14d']) {
        const a1 = ev(k, 2.0, 65), a0 = evalWingPlanformAeroBase(k, 2.0, 3, null, AIRCRAFT[k]);
        if (a1.waveDragMul !== a0.waveDragMul || a1.rollMul !== a0.rollMul) throw new Error(k + ': wingtip fold correction must only apply to wingtipFold aircraft');
      }
      // 리그: 접히면 외익 끝이 힌지 아래로 내려간다 / 원격·AI(상태 없음)는 마하에서 유도
      const minY = (r) => Math.min.apply(null, r.parts.map((pp) => Math.min.apply(null, pp[0].map((q) => q[1]))));
      const rF = buildArticulatedAircraftRig({ tipFold: 65 }, MODELS.xb70a, 100), r0 = buildArticulatedAircraftRig({ tipFold: 0 }, MODELS.xb70a, 100);
      const rAi = buildArticulatedAircraftRig({ vel: [0, 0, 2.8 * soundSpd(20000)], pos: [0, 20000, 0] }, MODELS.xb70a, 100);
      if (!(minY(rF) < minY(r0) - 3) || !(Math.abs(minY(rAi) - minY(rF)) < 0.05)) throw new Error('XB-70A wingtip fold rig must rotate the outer panels down (state or Mach-derived)');
      // 비행 스모크 + 액추에이터: 아음속 0, 고마하에서 최대로 수렴
      const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'xb70a', mission: 1, air: true, god: true });
      const P = w.player;
      const inp = { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false };
      for (let i = 0; i < 400; i++) stepWorld(w, inp, 1 / 60);
      if (!P.alive || !Number.isFinite(P.pos[0]) || !(P.tipFold === 0)) throw new Error('XB-70A subsonic flight / tip fold state wrong: ' + P.tipFold);
      drawWorld(rctx, w); drawHud(rctx, w);
      // 기본 무장: Skybolt-C 2 + T-12 1 · 기총·AAM 없음 · 채프/플레어 96
      if (P.st.kh47 !== 2 || P.bombType !== 't12' || P.st.bomb !== 1 || P.st.gun !== 0 || P.st.aim9 || P.st.aim120 || P.st.aim7 || P.st.cm !== 96) throw new Error('XB-70A default stores wrong: ' + JSON.stringify(P.st));
      if (kh47Spec(P) !== SKYBOLT || kh47Spec({ ac: AIRCRAFT.tu22 }) !== KH47) throw new Error('kh47Spec must pick Skybolt-C only for the XB-70A');
      // 라벨: 서버 핵 판정 정규식에 걸리지 않는다
      for (const s of [SKYBOLT.name, BOMB.t12.name]) if (/b61|nuke|핵/i.test(s)) throw new Error('label matches the nuke regex: ' + s);
      if (!WPN_FLAVOR.skybolt || !WPN_FLAVOR[SKYBOLT.name] || !WPN_FLAVOR.t12 || !WPN_FLAVOR[BOMB.t12.name]) throw new Error('WPN_FLAVOR for Skybolt-C / T-12 missing');
      if (WPN_FLAVOR.skybolt.lines.length !== 5 || WPN_FLAVOR.skybolt.lines.join('').indexOf('W59') < 0) throw new Error('Skybolt-C flavor must mention the W59 warhead plan');
      // 파일런: 외부 Skybolt 2 + 내부 폭탄창(T-12 기본) · 테크트리 노드 등록
      const ps = getPylonSchema(xb, 1);
      const sbSt = ps.stations.filter((s) => s.options.some((o) => o.wpnId === 'skybolt'));
      const bay = ps.stations.find((s) => s.options.some((o) => o.wpnId === 't12'));
      if (sbSt.length !== 2 || sbSt.some((s) => s.zone !== 'external') || !bay || bay.zone !== 'internal' || bay.options[bay.defaultIdx].wpnId !== 't12') throw new Error('XB-70A pylon schema wrong');
      if (getPylonOptMeta(xb, 'skybolt', 1).cat !== 'kh47' || getPylonOptMeta(xb, 'skybolt', 1).slot !== '8' || getPylonOptMeta(xb, 't12', 1).cat !== 'bomb') throw new Error('Skybolt-C / T-12 pylon option meta wrong');
      const usW = TECH_TREE_WEAPONS.usa.map((n) => n.id);
      if (usW.indexOf('us_skybolt') < 0 || usW.indexOf('us_t12') < 0) throw new Error('US tech tree nodes for Skybolt-C / T-12 missing');
      // Skybolt-C 발사 → 탄도 비행 → 지상 표적 폭발 피해 (FORTIFIED 매치업 x1.25)
      const pz = P.pos[2] + 40000;
      const tg = { kind: 'bunker', name: 'AUDIT BUNKER', pos: [0, terrainH(0, pz), pz], hp: 99999, hpMax: 99999, alive: true, radius: 12, friendly: false };
      w.ground.push(tg);
      P.kh29Pt = tg.pos.slice();
      selectWeapon(w, 8);
      if (P.wsel !== 8) throw new Error('slot 8 must select Skybolt-C on the XB-70A');
      fireKh47(w);
      const m = w.kh47s[w.kh47s.length - 1];
      if (!m || m.name !== SKYBOLT.name || P.st.kh47 !== 1) throw new Error('Skybolt-C launch failed');
      for (let i = 0; i < 60 * 120 && m.alive; i++) stepKh47Missile(w, m, 1 / 60);
      const dealt = 99999 - tg.hp;
      if (m.alive || !(Math.abs(dealt - SKYBOLT.dmg * getWeaponMatchupMul('skybolt', tg)) < 1)) throw new Error('Skybolt-C explosion damage wrong: ' + dealt);
      // T-12: 고도 20km · M3 투하 시 CCIP가 유한한 탄착점을 내고, 투하하면 반경 120 / 피해 3500 폭탄이 생성
      P.pos[1] = 20000; P.vel = [0, 0, 3.0 * soundSpd(20000)]; P.f = [0, 0, 1]; P.u = [0, 1, 0]; P.r = [1, 0, 0];
      selectWeapon(w, 5);
      const cc = ccipPoint(P);
      if (!cc || !Number.isFinite(cc.pos[0]) || !Number.isFinite(cc.pos[2]) || !(cc.t > 40 && cc.t < 80)) throw new Error('T-12 CCIP at 20 km / M3 must give a finite impact point');
      const nb = w.bombs.length;
      if (!dropBomb(w) || w.bombs.length !== nb + 1) throw new Error('T-12 drop failed');
      const bb = w.bombs[w.bombs.length - 1];
      if (bb.type !== 't12' || BOMB.t12.radius !== 120 || BOMB.t12.dmg !== 3500 || P.st.bomb !== 0) throw new Error('T-12 bomb wrong');
      // 고도 유지 최고속도 (연료 50% 고정, 시작 M2.8, 300초): 20km 측정 M2.98 ±0.15 / Skybolt-C 2발 + T-12 외부 항력(HARD) 240초 > M2.6
      const topAt = (diff, clean, secs) => {
        const w2 = newWorld({ difficulty: diff, loadout: 0, aircraft: 'xb70a', mission: 1, air: true, god: true });
        const p = w2.player; const alt = 20000; const f0 = p.fuel * 0.5;
        if (clean) { p.st.kh47 = 0; p.st.bomb = 0; }
        p.pos[1] = alt; p.onGround = false; p.vel = [0, 0, 2.8 * soundSpd(alt)]; p.abToggle = true; p.thr = 1;
        for (let i = 0; i < 60 * secs; i++) {
          p.fuel = f0; p.abToggle = true;
          stepPlayer(w2, p, { pitch: clamp((alt - p.pos[1]) * 0.0015 - p.vel[1] * 0.04, -0.6, 0.6), roll: 0, yaw: 0, thr: 1, brake: false, gun: false }, 1 / 60);
        }
        return { M: Math.hypot(p.vel[0], p.vel[1], p.vel[2]) / soundSpd(p.pos[1]), tip: p.tipFold };
      };
      const tc = topAt('normal', true, 300), tl = topAt('hard', false, 240);
      if (!(tc.M > 2.83 && tc.M < 3.13)) throw new Error('XB-70A clean level top speed at 20 km should be ~M2.98, got ' + tc.M.toFixed(3));
      if (!(tc.tip > 64)) throw new Error('XB-70A tips must be fully folded at Mach 3: ' + tc.tip);
      if (!(tl.M > 2.6)) throw new Error('XB-70A with 2 Skybolt-C + T-12 (hard drag) must stay above M2.6 at 20 km, got ' + tl.M.toFixed(3));
    });

    // 4b-15) Wave 3 S5 T30 FA-36 Game: 승인 제원(§9.4) · 등록 표 · 전용 모델 · 도감 · 함재기 · 3D TVC · 가동 날개 끝 스케줄 · 최고속도 범위
    tryRun('Wave3 S5 T30 FA-36 Game (spec / tables / model / wingtipFold / top speed)', () => {
      const fa = AIRCRAFT.fa36;
      if (!fa) throw new Error('fa36 missing');
      if (fa.emptyLb !== 36000 || fa.fuelLb !== 17000 || Math.abs(fa.wetN - 80000 * LBF) > 1 || Math.abs(fa.dryN - 52000 * LBF) > 1 || fa.abMul !== 3.0 || fa.S !== 68) throw new Error('FA-36 weight / thrust / area mismatch');
      if (fa.cd0 !== 0.0125 || fa.k !== 0.095 || Math.abs(fa.clA - 0.082 * R2D) > 1e-9 || fa.clMax !== 1.80 || Math.abs(fa.aStall - 26 * D2R) > 1e-9 || Math.abs(fa.maxAoA - 38 * D2R) > 1e-9 || Math.abs(fa.fcsAoA - 34 * D2R) > 1e-9) throw new Error('FA-36 aero mismatch');
      if (Math.abs(fa.pr - 64 * D2R) > 1e-9 || Math.abs(fa.rr - 172 * D2R) > 1e-9 || Math.abs(fa.yr - 36 * D2R) > 1e-9 || fa.fcsG !== 11 || fa.structG !== 14.5 || fa.hp !== 150 || fa.gearH !== 2.0) throw new Error('FA-36 agility / hp mismatch');
      if (!fa.tvc || fa.tvc.g !== 9.0 || fa.tvc.gNeg !== 5.0 || !(fa.tvc.gYaw > 0) || fa.tvc.drag !== 0.05 || !fa.supercruise) throw new Error('FA-36 must have 3D TVC (gYaw > 0) and supercruise');
      if (AIRCRAFT_TOP_MACH.fa36 !== 3.0 || Math.abs(AIRCRAFT_RCS_M2.fa36 - 0.02) > 1e-9 || !STEALTH_TIER_6G_KEYS.has('fa36') || !FICTIONAL_AIRCRAFT_KEYS.has('fa36')) throw new Error('FA-36 top Mach / RCS / stealth tier / fictional list wrong');
      if (AIRCRAFT_CLASS.fa36.cat !== 'MULTIROLE' || AIRCRAFT_WING_TYPE.fa36 !== 'STEALTH_TAILLESS' || getAircraftDatalink(fa).id !== 'OMNI' || !hasHmdAc(fa) || !isCarrierCapableAc('fa36')) throw new Error('FA-36 class / wing / datalink / HMD / carrier wrong');
      if (!RADAR_PROFILE.fa36 || RADAR_PROFILE.fa36.gen !== 'AESA' || !hasGmtiRadarAc('fa36') || isA2gOnlyRadarAc('fa36') || !fa.hasIrst || !fa.hasTgp) throw new Error('FA-36 radar must be a GMTI-capable AESA with IRST + EOTS');
      if (getEngineCountAc(fa) !== 2 || MODELS.fa36.flames.length !== 2 || !STORES.internalAc.includes('fa36') || !(fa.maws && fa.maws.range > 0)) throw new Error('FA-36 engines / internal bays / MAWS wrong');
      if (fa.gun !== 400 || !WPN_FLAVOR[fa.gunName] || !AC_GUN_MUZZLES.fa36 || AC_GUN_MUZZLES.fa36.barrels.length !== 1 || !(AC_GUN_MUZZLES.fa36.barrels[0][0] < 0)) throw new Error('FA-36 gun (25mm 400 rds, left intake blister) wrong');
      const M = MODELS.fa36;
      if (!M.buildSpec || M.buildSpec.tailType !== 'tailless' || M.buildSpec.intake !== 'dsi' || !(M.anchors && M.anchors.canard) || !(M.rig && M.rig.wingtipFold)) throw new Error('FA-36 model must be tailless + canard + DSI + wingtip fold rig');
      for (const o of ['adf01', 'x02s', 'cfa44', 'xfa27', 'xb70a', 'x40']) if (MODELS[o] === M) throw new Error('FA-36 model must not reuse ' + o);
      const fl = AC_FLAVOR.fa36;
      if (!Array.isArray(fl) || fl.length !== 5 || !fl[0].endsWith('전투공격기.') || fl[4].indexOf('「게임(투계)」라는 애칭으로 불린다.') < 0) throw new Error('AC_FLAVOR.fa36 must have 5 paragraphs (noun ending, Game nickname last)');
      for (const p of fl) if (/배틀패스|PT|티어/.test(p)) throw new Error('AC_FLAVOR.fa36 must not contain meta terms');
      for (const kf of ['HPAA', 'hpaa', 'SOD', 'sod_sub', BOMB.sod_sub.name]) if (!WPN_FLAVOR[kf] || WPN_FLAVOR[kf].lines.length !== 5) throw new Error('WPN_FLAVOR missing for ' + kf);
      const tn = TECH_TREE_AIRCRAFT.fa36;
      if (!tn || tn.bpTierReq !== 30 || tn.bpSeasonId !== 's5_azure_trident' || tn.nation !== 'bp' || tn.genIdx !== 4) throw new Error('fa36 tech tree T30 node wrong');
      if (bpIsAircraftUnlocked('fa36')) throw new Error('fa36 must be locked without season progress');
      const srv = __AUDIT_MP_SERVER_SRC;
      if (srv && (srv.indexOf('adf01helios: 6.0, fa36: 6.0') < 0 || srv.indexOf("fa36: 'MULTIROLE'") < 0)) throw new Error('server GEN / ROLE entries for fa36 missing');
      // 파일런: 측면창 2(열추적 전용) + 복부 대형창(AIM-120 6 / SDB 8 / AIM-174 2) + 특수 SP(HPAA+SOD 고정) · 테크트리 필터 우회 · 한도
      const ps = getPylonSchema(fa, 1);
      const sp = ps.stations.find((s) => s.id === 'SP-FA36');
      const sides = ps.stations.filter((s) => s.id === 'IB-SL' || s.id === 'IB-SR');
      const belly = ps.stations.find((s) => s.id === 'IB-C');
      if (!sp || !sp.locked || sp.options.length !== 1 || sp.options[0].wpnId !== 'fa36_sp' || getPylonOptMeta(fa, 'fa36_sp', 1).slot !== '0') throw new Error('FA-36 special station must be a locked HPAA+SOD station');
      if (sides.length !== 2 || sides.some((s) => s.options.some((o) => o.wpnId !== 'empty' && getPylonOptMeta(fa, o.wpnId, 1).cat !== 'ir'))) throw new Error('FA-36 side bays must hold heat-seekers only');
      const bk = belly ? belly.options.map((o) => o.key) : [];
      if (bk.indexOf('aim120:6') < 0 || bk.indexOf('sdb:8') < 0 || bk.indexOf('aim174:2') < 0) throw new Error('FA-36 belly bay options wrong: ' + bk.join('/'));
      const cap = PYLON_AIRFRAME_CAP_OVERRIDES.fa36;
      if (!cap || cap.maxPayloadLb !== 17000 || cap.maxArh !== 8 || cap.maxIr !== 4 || cap.maxAamTotal !== 12) throw new Error('FA-36 pylon caps wrong');
      if (filterPylonSchemaForTechTree.toString().indexOf("ac.key === 'fa36'") < 0) throw new Error('fa36 must bypass the tech-tree pylon filter');
      if (!Array.isArray(UNIFIED_M3_LOADOUTS.fa36) || !fa.loadouts.length || !fa.loadouts2.length || !fa.loadouts3.length || !fa.loadouts4.length) throw new Error('FA-36 loadout presets missing');
      // 가동 날개 끝: 아음속 0 · M0.95~1.2 smoothstep으로 40° 하향 · 초음속 조파항력 x0.92 · 아음속 공력 변화 없음
      const sch = [0.6, 0.9, 0.95, 1.05, 1.2, 2.0].map((m) => wingtipFoldTargetDeg(fa, m));
      if (sch[0] !== 0 || sch[1] !== 0 || sch[2] !== 0 || !(sch[3] > 0 && sch[3] < 40) || sch[4] !== 40 || sch[5] !== 40) throw new Error('FA-36 wingtip fold schedule wrong: ' + sch.join(','));
      const b2 = evalWingPlanformAeroBase('fa36', 2.0, 3, null, fa), f2 = evalWingPlanformAero('fa36', 2.0, 3, null, fa, undefined, 40);
      const b7 = evalWingPlanformAeroBase('fa36', 0.7, 3, null, fa), f7 = evalWingPlanformAero('fa36', 0.7, 3, null, fa);
      if (Math.abs(f2.waveDragMul - b2.waveDragMul * 0.92) > 1e-9 || Math.abs(f7.waveDragMul - b7.waveDragMul) > 1e-12 || Math.abs(f7.rollMul - b7.rollMul) > 1e-12) throw new Error('FA-36 wingtip aero correction wrong');
      const minY = (r) => Math.min.apply(null, r.parts.map((pp) => Math.min.apply(null, pp[0].map((q) => q[1]))));
      if (!(minY(buildArticulatedAircraftRig({ tipFold: 40 }, M, 100)) < minY(buildArticulatedAircraftRig({ tipFold: 0 }, M, 100)) - 0.5)) throw new Error('FA-36 wingtip rig must fold the tips down');
      // 고도 11km 최고속도 (연료 50% 고정, 시작 M1.6, 300초): M2.0 ~ M3.15 범위
      const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'fa36', mission: 1, air: true, god: true });
      const p = w.player; const alt = 11000; const f0 = p.fuel * 0.5;
      p.pos[1] = alt; p.onGround = false; p.vel = [0, 0, 1.6 * soundSpd(alt)]; p.abToggle = true; p.thr = 1;
      for (let i = 0; i < 60 * 300; i++) {
        p.fuel = f0; p.abToggle = true;
        stepPlayer(w, p, { pitch: clamp((alt - p.pos[1]) * 0.0015 - p.vel[1] * 0.04, -0.6, 0.6), roll: 0, yaw: 0, thr: 1, brake: false, gun: false }, 1 / 60);
      }
      const mTop = Math.hypot(p.vel[0], p.vel[1], p.vel[2]) / soundSpd(p.pos[1]);
      if (!(mTop >= 2.0 && mTop <= 3.15)) throw new Error('FA-36 level top speed at 11 km out of range: M' + mTop.toFixed(3));
      if (p.tipFold !== 40) throw new Error('FA-36 tips must be fully folded at supersonic cruise: ' + p.tipFold);
    });

    // 4b-16) FA-36 HPAA: 0번 슬롯 · 지속추진 플래그 · IR 락 흐름(activeIrWpnKey) · 1회 조작 1발 · 2발 소진 후 20초 재장전 · 피해 x2(HPAA만) · TVC는 부스트 구간만 · 빗나가면 재추적
    tryRun('FA-36 HPAA (sustain / single shot / reload / dmgMul / boost-only TVC / re-attack)', () => {
      const H = WPN.hpaa;
      if (!H || !H.sustain || H.sustain.cruiseMach !== 2.0 || H.sustain.tau !== 1.5 || H.sustain.maxPathM !== 18000 || H.sustain.relookT !== 1.2) throw new Error('HPAA sustain flags wrong');
      if (H.seek !== 'IR' || !H.tvc || H.boostT !== 3.0 || H.gmax !== 35 || H.aeroGmax !== 28 || H.aeroTurn !== 36 || !(H.turn <= WPN.aim9m.turn) || !(H.aeroTurn <= WPN.aim9m.aeroTurn) || H.fov !== 42) throw new Error('HPAA seeker / turn limits wrong');
      if (H.dmgMul !== 2.0 || H.massKg !== 150 || H.lb !== 330 || !H.irccm || H.irccm.type !== 'NONE') throw new Error('HPAA damage multiplier / mass / IRCCM wrong');
      for (const k of Object.keys(WPN)) if (k !== 'hpaa' && WPN[k] && WPN[k].dmgMul != null) throw new Error('dmgMul must be used by HPAA only: ' + k);
      const T = { kind: 'escort', hp: 100, hpMax: 100, pos: [0, 0, 0], vel: [0, 0, 0], alive: true };
      setSeed(77); const d9 = missileHitDmgVsAir({ type: 'aim9m', w: WPN.aim9m }, T);
      setSeed(77); const dh = missileHitDmgVsAir({ type: 'hpaa', w: WPN.hpaa }, T);
      setSeed(77); const da = missileHitDmgVsAir({ type: 'aim120', w: WPN.aim120 }, T);
      setSeed(77); const db = missileDmgVsAir({ type: 'aim120', w: WPN.aim120 }, T);
      if (!(d9 > 0) || Math.abs(dh - 2 * d9) > 1e-9 || Math.abs(da - db) > 1e-12) throw new Error('HPAA must deal exactly 2x (other missiles unchanged): ' + d9 + ' / ' + dh + ' / ' + da + ' / ' + db);
      const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'fa36', mission: 1, air: true, god: true });
      const P = w.player;
      const inp = { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false };
      for (let i = 0; i < 400; i++) stepWorld(w, inp, 1 / 60);
      const ents = getSlotWeaponEntries(P, 0).map((it) => it.id).join(',');
      if (ents !== 'HPAA,SOD') throw new Error('FA-36 slot 0 entries must be HPAA,SOD: ' + ents);
      selectWeapon(w, 0);
      if (P.wsel !== 0 || getActiveSlotWeapon(P, 0) !== 'HPAA' || activeIrWpnKey(P) !== 'hpaa') throw new Error('HPAA must drive the IR seeker key on slot 0');
      const st0 = Object.assign({}, P.st);
      const e = w.escorts.find((x) => x.alive) || w.bombers.find((x) => x.alive);
      for (const x of [...w.escorts, ...w.bombers]) if (x !== e) x.alive = false;
      e.alive = true; e.hp = e.hpMax || 100;
      e.pos = V.madd(P.pos, P.f, 2500); e.vel = V.mul(P.f, 200); e.f = P.f.slice();
      P.irTgt = null;
      if (fireHpaa(w)) throw new Error('HPAA must refuse without an IR lock');
      P.irTgt = e;
      if (!fireHpaa(w)) throw new Error('HPAA did not fire');
      for (let i = 0; i < 30; i++) { e.pos = V.madd(P.pos, P.f, 2500); stepFa36Specials(w, P, 1 / 60); }
      const hs = P.fa36Sp.hpaa;
      let ms = w.missiles.filter((m) => m.owner === P && m.type === 'hpaa');
      // 1회 조작에 1발만: 두 번째 탄이 따라 나가지 않고 재장전도 시작하지 않는다
      if (ms.length !== 1 || ms[0].tgt !== e || hs.ammo !== 1 || hs.reloadT !== 0) throw new Error('HPAA must fire exactly one missile per press: ' + ms.length + ' / ' + hs.ammo + ' / ' + hs.reloadT);
      P.irTgt = e;
      if (!fireHpaa(w)) throw new Error('HPAA second round did not fire');
      for (let i = 0; i < 30; i++) { e.pos = V.madd(P.pos, P.f, 2500); stepFa36Specials(w, P, 1 / 60); }
      ms = w.missiles.filter((m) => m.owner === P && m.type === 'hpaa');
      if (ms.length !== 2 || ms.some((m) => m.tgt !== e) || hs.ammo !== 0 || !(hs.reloadT > 19 && hs.reloadT <= 20)) throw new Error('HPAA must reload 20 s only after both rounds are used: ' + ms.length + ' / ' + hs.ammo + ' / ' + hs.reloadT);
      if (P.st.aim9 !== st0.aim9 || P.st.aim120 !== st0.aim120) throw new Error('HPAA must not consume the regular AAM stores');
      if (fireHpaa(w)) throw new Error('HPAA must not fire while reloading');
      for (let i = 0; i < 60 * 19; i++) stepFa36Specials(w, P, 1 / 60);
      if (hs.ammo !== 0) throw new Error('HPAA reloaded too early');
      for (let i = 0; i < 60 * 1.2; i++) stepFa36Specials(w, P, 1 / 60);
      if (hs.ammo !== 2 || hs.reloadT !== 0) throw new Error('HPAA must regenerate both rounds after 20 s');
      // TVC는 부스트(3초)에만: 0.5초 TVC 35G / 4초 공력 28G
      const m = ms[0];
      let early = null, late = null;
      for (let i = 0; i < 300 && m.alive; i++) {
        e.pos = V.madd(P.pos, P.f, 12000);
        stepMissile(w, m, 1 / 60);
        if (i === 30) early = { tvc: m.tvcActive, g: m.curGmax };
        if (i === 240) late = { tvc: m.tvcActive, g: m.curGmax };
      }
      if (!early || !late || !early.tvc || early.g !== 35 || late.tvc || !(late.g <= 28)) throw new Error('HPAA TVC must be boost-only: ' + JSON.stringify([early, late]));
      // 재추적: 빗나가 표적이 시커 밖으로 벗어나도 유도 상실로 끝나지 않고 재선회해 다시 쫓는다 (QAAM과 같은 지속추진 규칙)
      if (!(WPN.hpaa.reattackMax >= 99) || !(WPN.hpaa.reattackMinSpeed > 0)) throw new Error('HPAA must be able to re-attack (reattackMax)');
      e.alive = true; e.hp = e.hpMax || 100; e.vel = [0, 0, 0];
      const m2 = launch(w, P, 'hpaa', e);
      let reat = false;
      for (let i = 0; i < 60 * 8 && m2.alive; i++) {
        e.pos = V.madd(P.pos, P.f, 8000);
        if (i === 120) { const sp = V.len(m2.vel); m2.vel = V.mul(V.norm(V.sub(m2.pos, e.pos)), sp); }
        stepMissile(w, m2, 1 / 60);
        if (m2.reattacking) reat = true;
      }
      if (!reat || m2.lost) throw new Error('HPAA must re-attack after an overshoot instead of losing guidance: reattacks=' + (m2.reattacks || 0) + ' lost=' + m2.lost);
      drawWorld(rctx, w); drawHud(rctx, w);
    });

    // 4b-17) FA-36 SOD: 먼 거리에서 쏘는 순항형 살포 미사일 — GMTI 락 없으면 거부 · 사거리 4~70km · 발사하면 W.kh69s의 미사일이 지형을 따라 표적 상공까지 비행 · 자탄 10발을 40m 간격으로 표적을 앞뒤로 가로질러 살포 · 요격되면 중단 · 발사 시점부터 30초 재장전 · HUD
    tryRun('FA-36 SOD (standoff cruise dispenser: lock / range / flight / dispense / intercept / reload / HUD)', () => {
      const S = FA36_SOD_SPEC, B = BOMB.sod_sub;
      if (!B || B.dmg !== 420 || B.radius !== 26 || B.massKg !== 110 || S.count !== 10 || S.spacingM !== 40 || S.reloadT !== 30) throw new Error('SOD spec wrong');
      if (!(S.minRangeM >= 4000 && S.maxRangeM >= 50000 && S.speed >= 250 && S.speed <= 340)) throw new Error('SOD must be a standoff (long range) subsonic cruise weapon');
      if (/b61|nuke|핵/i.test(B.name) || /gun|cannon|vulcan|m61|gsh|gau|mg|20mm|23mm|25mm|27mm|30mm/i.test(B.name)) throw new Error('SOD bomblet label must avoid the server nuke / gun regex');
      const mk = (distM) => {
        const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'fa36', mission: 1, air: true, god: true });
        const P = w.player;
        for (let i = 0; i < 400; i++) stepWorld(w, { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false }, 1 / 60);
        selectWeapon(w, 0); selectWeapon(w, 0);
        if (getActiveSlotWeapon(P, 0) !== 'SOD') throw new Error('slot 0 re-press must cycle to SOD');
        P.pos[0] = 0; P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.vel = [0, 0, 230];
        const tz = P.pos[2] + distM;
        const g = { kind: 'tank', name: 'AUDIT TGT', pos: [0, terrainH(0, tz), tz], vel: [0, 0, 0], hp: 99999, hpMax: 99999, alive: true, radius: 6, friendly: false };
        w.ground.push(g);
        return { w, P, g };
      };
      const pin = (P) => { P.pos[1] = terrainH(P.pos[0], P.pos[2]) + 2500; P.vel = [0, 0, 230]; P.f = [0, 0, 1]; P.u = [0, 1, 0]; P.r = [1, 0, 0]; P.onGround = false; };
      const inp = { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false };
      const sodMsls = (w) => (w.kh69s || []).filter((m) => m.sod);
      // 1) GMTI 락 없음 → 거부 / 사거리 밖(너무 가깝거나 너무 멈) → 거부
      const A = mk(12000);
      A.P.gmtiLock = null;
      if (fireSod(A.w) || sodMsls(A.w).length) throw new Error('SOD must refuse without a GMTI lock');
      A.P.gmtiLock = A.g;
      A.g.pos[2] = A.P.pos[2] + 2500; A.g.pos[1] = terrainH(0, A.g.pos[2]);
      if (fireSod(A.w) || sodMsls(A.w).length) throw new Error('SOD must refuse a target closer than the minimum range');
      A.g.pos[2] = A.P.pos[2] + 90000; A.g.pos[1] = terrainH(0, A.g.pos[2]);
      if (fireSod(A.w) || sodMsls(A.w).length) throw new Error('SOD must refuse a target beyond the maximum range');
      drawWorld(rctx, A.w); drawHud(rctx, A.w);
      // 2) 12km 표적: 발사 → 미사일 비행(스탠드오프) → 표적 상공 통과 중 자탄 10발 살포
      A.g.pos[2] = A.P.pos[2] + 12000; A.g.pos[1] = terrainH(0, A.g.pos[2]);
      if (!fireSod(A.w)) throw new Error('SOD did not launch with a GMTI lock in range');
      const D = A.P.fa36Sp.sod;
      const msl = sodMsls(A.w)[0];
      if (!msl || D.ammo !== 0 || !(D.reloadT > 29 && D.reloadT <= 30) || D.msl !== msl) throw new Error('SOD launch must create one missile and start the 30 s reload');
      if (fireSod(A.w)) throw new Error('SOD must not launch again while reloading');
      drawWorld(rctx, A.w); drawHud(rctx, A.w);
      const last = new Map(), seen = new Set(), imps = [], relAgl = [];
      let minAgl = 1e9, firstRelT = null, maxSpd = 0, finished = false;
      for (let i = 0; i < 60 * 90; i++) {
        pin(A.P);
        stepWorld(A.w, inp, 1 / 60);
        if (msl.alive) { minAgl = Math.min(minAgl, msl.pos[1] - terrainH(msl.pos[0], msl.pos[2])); maxSpd = Math.max(maxSpd, V.len(msl.vel)); }
        const alive = new Set();
        for (const b of A.w.bombs) if (b.type === 'sod_sub' && b.alive) {
          alive.add(b.id); last.set(b.id, b.pos.slice());
          if (!seen.has(b.id)) { seen.add(b.id); relAgl.push(b.pos[1] - terrainH(b.pos[0], b.pos[2])); if (firstRelT == null) firstRelT = msl.t; }
        }
        for (const [id, p] of last) if (!alive.has(id)) { imps.push(p[2] - A.g.pos[2]); last.delete(id); }
        if (!msl.alive && !last.size && D.lastRun) { finished = true; break; }
      }
      if (!finished || imps.length !== 10 || !D.lastRun || D.lastRun.released !== 10 || !D.lastRun.completed || !D.lastRun.runId) throw new Error('SOD must dispense exactly 10 bomblets: ' + imps.length + ' ' + JSON.stringify(D.lastRun));
      if (!(firstRelT > 25)) throw new Error('SOD missile must fly a long standoff path before dispensing (first release at t=' + firstRelT + ')');
      if (!(maxSpd <= S.speed + 1 && maxSpd > S.speed * 0.8)) throw new Error('SOD missile speed out of range: ' + maxSpd);
      if (!(minAgl >= 5)) throw new Error('SOD missile must follow terrain (min AGL ' + minAgl + ')');
      if (!(Math.max.apply(null, relAgl) < 250 && Math.min.apply(null, relAgl) < 100)) throw new Error('SOD must dispense from a low altitude (descending to about 60 m over the target): ' + relAgl.map((x) => Math.round(x)).join(','));
      imps.sort((a, b) => a - b);
      const mid = (imps[4] + imps[5]) / 2;
      if (!(imps[0] < -120 && imps[9] > 120 && Math.abs(mid) < 60)) throw new Error('SOD impacts must straddle the target along track: ' + imps.map((x) => Math.round(x)).join(','));
      if (!(A.g.hp < 99999)) throw new Error('SOD bomblets must damage the target');
      if (D.msl) throw new Error('SOD state must clear the missile reference after the flight');
      // 3) 재장전: 발사 시점부터 30초 → 비행이 30초를 넘으면 이미 재장전, 아니면 남은 시간 후 1발
      for (let i = 0; i < 60 * 31; i++) stepFa36Specials(A.w, A.P, 1 / 60);
      if (D.ammo !== 1 || D.reloadT !== 0) throw new Error('SOD must reload one missile 30 s after launch');
      // 4) 요격: 비행 중 격추되면 살포하지 못한다 (자탄 0발, 결과는 요격)
      const Bw = mk(12000);
      Bw.P.gmtiLock = Bw.g;
      if (!fireSod(Bw.w)) throw new Error('SOD did not launch (intercept case)');
      const m2 = sodMsls(Bw.w)[0];
      for (let i = 0; i < 60 * 6; i++) { pin(Bw.P); stepWorld(Bw.w, inp, 1 / 60); }
      m2.alive = false;
      for (let i = 0; i < 5; i++) { pin(Bw.P); stepWorld(Bw.w, inp, 1 / 60); }
      const D2 = Bw.P.fa36Sp.sod;
      if (D2.msl || !D2.lastRun || D2.lastRun.completed || D2.lastRun.released !== 0 || D2.lastRun.why !== '요격' || Bw.w.bombs.some((b) => b.type === 'sod_sub')) throw new Error('A shot-down SOD must report an interception and drop nothing: ' + JSON.stringify(D2.lastRun));
      // 5) HUD: SOD 선택 중 지상 마커 · 무장 목록 · 전술 지도가 예외 없이 그려진다 (비행 중 포함)
      const Cw = mk(12000);
      Cw.P.gmtiLock = Cw.g;
      drawWorld(rctx, Cw.w); drawHud(rctx, Cw.w);
      if (!fireSod(Cw.w)) throw new Error('SOD did not launch (HUD case)');
      for (let i = 0; i < 60 * 3; i++) { pin(Cw.P); stepWorld(Cw.w, inp, 1 / 60); }
      drawWorld(rctx, Cw.w); drawHud(rctx, Cw.w);
    });

  // VTOL 배기: 엔진 노즐에만 화염, 색은 하나 (F-35B 는 노즐 1개, 해리어는 4개 동일)
  tryRun('VTOL exhaust plumes (engine nozzles only, one colour)', () => {
    const at = (key, deg, ab) => buildArticulatedAircraftRig({ viffAngle: deg, thr: 1, ab }, MODELS[key], 100).plumes;
    const f35 = at('f35b', 90, false), harrier = at('harrier_na', 90, false);
    if (f35.length !== 1 || f35[0].kind !== 'jetHot' || at('f35b', 90, true)[0].kind !== 'jetHot') throw new Error('F-35B hover must show one engine exhaust: ' + f35.map((p) => p.kind).join(','));
    if (harrier.length !== 4 || harrier.some((p) => p.kind !== 'jetHot' || Math.abs(p.len - harrier[0].len) > 1e-9)) throw new Error('Harrier nozzles must look alike: ' + harrier.map((p) => p.kind + ':' + p.len.toFixed(2)).join(','));
  });
  // VTOL 호버: 수평 자동 유지, 헬기식 조작. 추력이 중량보다 작으면 적용하지 않는다
  tryRun('VTOL hover (auto level, helicopter-style controls)', () => {
    const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f35b', mission: 1, air: true, god: true });
    const p = w.player;
    for (const k of Object.keys(p.st)) if (k !== 'cm' && k !== 'flare' && k !== 'chaff') p.st[k] = 0;
    p.fuel = AIRCRAFT.f35b.fuelLb * 0.3;
    const ground = terrainH(0, -6000);
    p.pos = [0, ground + 300, -6000]; p.vel = [0, -3, 20]; p.f = [0, 0.3, 0.954]; p.u = [0, 0.954, -0.3]; p.r = [1, 0, 0]; p.onGround = false; p.gear = false;
    p.viffIdx = 2; p.viffTarget = 90; p.viffAngle = 90;
    const step = (sec, inp) => { for (let i = 0; i < sec * 60; i++) stepPlayer(w, p, Object.assign({ pitch: 0, roll: 0, yaw: 0, thr: p.thr, brake: false, gun: false, collUp: false, collDn: false }, inp), 1 / 60); };
    step(8, {});
    if (!p.vtolHover || !p.alive) throw new Error('hover mode did not engage');
    if (Math.abs(p.f[1]) > 0.03 || Math.abs(p.r[1]) > 0.03) throw new Error('hover must auto level: ' + p.f[1].toFixed(3) + ' ' + p.r[1].toFixed(3));
    if (Math.abs(p.vel[1]) > 0.5 || Math.hypot(p.vel[0], p.vel[2]) > 2) throw new Error('hands off must hold a hover: ' + p.vel.map((v) => v.toFixed(1)));
    const y0 = p.pos[1];
    step(4, { collUp: true });
    if (!(p.pos[1] > y0 + 8)) throw new Error('Space must climb: ' + (p.pos[1] - y0).toFixed(1));
    step(4, { pitch: -1 });
    if (!(p.vel[2] > 4) || !(p.f[1] < -0.15 && p.f[1] > -0.25)) throw new Error('W must tilt forward and move: ' + p.vel[2].toFixed(1) + ' ' + p.f[1].toFixed(2));
    step(4, { roll: 1 });
    if (!(p.r[1] < -0.15) || !(p.vel[0] > 4)) throw new Error('D must slide right: ' + p.vel[0].toFixed(1));
    step(8, {});
    if (Math.hypot(p.vel[0], p.vel[2]) > 3) throw new Error('releasing the stick must stop: ' + Math.hypot(p.vel[0], p.vel[2]).toFixed(1));
    p.pos = [0, terrainH(0, 0) + 120, 0]; p.vel = [0, 0, 0]; p.gear = true;   // 비행장 위에서 기어를 내리고 착륙
    step(60, { collDn: true });
    if (!p.alive || !p.onGround) throw new Error('Ctrl must set it down gently: alive ' + p.alive + ' ground ' + p.onGround);
    // 착지해 있으면 자동 재보급으로 다시 무거워지므로 비우고 이륙한다
    for (const k of Object.keys(p.st)) if (k !== 'cm' && k !== 'flare' && k !== 'chaff') p.st[k] = 0;
    p.fuel = AIRCRAFT.f35b.fuelLb * 0.3;
    step(3, { collUp: true });
    if (p.onGround || !p.alive) throw new Error('vertical takeoff failed');
    for (const k of ['fuel']) p[k] = AIRCRAFT.f35b.fuelLb;
    p.st.bomb = 0; p.viffAngle = 90; p.ac = Object.assign({}, p.ac, { stovlMaxN: 100000 });
    step(0.2, {});
    if (p.vtolHover) throw new Error('no hover mode when vertical thrust cannot carry the weight');
  });
  // TFR: 지도에 그은 직선을 롤까지 자동으로 따라가고, 산은 1.5km 안에서 돌아간다
  tryRun('TFR route following (auto roll, terrain avoidance, manual override)', () => {
    const realTerrain = terrainH;
    try {
      const fly = (hill) => {
        terrainH = (x, z) => (hill ? 900 * Math.exp(-((x - 1500) ** 2 + (z - 6000) ** 2) / (700 * 700)) : 0);
        const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f15e', mission: 1, air: true, god: true });
        const p = w.player;
        p.pos = [0, 300, -6000]; p.vel = [0, 0, 220]; p.f = [0, 0, 1]; p.u = [0, 1, 0]; p.r = [1, 0, 0]; p.onGround = false; p.gear = false;
        p.tfrRoute = makeTfrRoute([[1500, 0, -4000], [1500, 0, 30000]]);
        toggleTfrMode(w);
        let maxOff = 0, minAgl = 1e9;
        for (let i = 0; i < 110 * 60; i++) {
          stepPlayer(w, p, { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false }, 1 / 60);
          if (p.pos[2] > 1000) maxOff = Math.max(maxOff, Math.abs(p.pos[0] - 1500));
          minAgl = Math.min(minAgl, p.pos[1] - terrainH(p.pos[0], p.pos[2]));
        }
        return { w, p, maxOff, minAgl };
      };
      const flat = fly(false);
      if (!flat.p.alive || Math.abs(flat.p.pos[0] - 1500) > 120 || Math.abs(flat.p.pos[1] - 100) > 45) throw new Error('TFR must hold the route at 100 m: x ' + flat.p.pos[0].toFixed(0) + ' y ' + flat.p.pos[1].toFixed(0));
      const hill = fly(true);
      if (!hill.p.alive || !(hill.maxOff > 300 && hill.maxOff < 1700) || !(hill.minAgl > 30) || Math.abs(hill.p.pos[0] - 1500) > 250) {
        throw new Error('TFR must go round the hill and return: off ' + hill.maxOff.toFixed(0) + ' agl ' + hill.minAgl.toFixed(0) + ' end x ' + hill.p.pos[0].toFixed(0));
      }
      // 커서로 그은 굽은 경로: 꺾이는 곳까지 따라가 끝에 도달한다
      terrainH = () => 0;
      const drawn = [];
      for (let i = 0; i <= 60; i++) drawn.push([5000 * Math.sin(i / 60 * Math.PI * 1.5) + (i % 2 ? 25 : -25), 0, -5000 + i * 300]);
      const route = makeTfrRoute(drawn);
      if (!route || !(route.len > 18000) || makeTfrRoute([[0, 0, 0], [100, 0, 100]]) !== null) throw new Error('drawn route: length / too-short rejection');
      const c = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f15e', mission: 1, air: true, god: true });
      const cp = c.player;
      cp.pos = [0, 100, -6000]; cp.vel = [0, 0, 220]; cp.f = [0, 0, 1]; cp.u = [0, 1, 0]; cp.r = [1, 0, 0]; cp.onGround = false; cp.gear = false;
      cp.tfrRoute = route;
      toggleTfrMode(c);
      let worst = 0;
      for (let i = 0; i < 100 * 60 && !cp.tfrDestReached; i++) {
        stepPlayer(c, cp, { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false }, 1 / 60);
        if (i % 30 === 0 && i > 600) worst = Math.max(worst, tfrProject(route, cp.pos[0], cp.pos[2], 0, route.len).d);
      }
      if (!cp.alive || !cp.tfrDestReached || !(worst < 400)) throw new Error('TFR must follow the drawn curve to its end: reached ' + cp.tfrDestReached + ' worst ' + worst.toFixed(0));
      // 90도 모퉁이(평지)와 언덕: 깊게 롤하고 당겨서 돌며, 블랙아웃 없이 고도를 지킨다
      for (const hills of [false, true]) {
        terrainH = hills ? (x, z) => Math.max(0, 260 * Math.sin(x / 900) * Math.sin(z / 1100)) : () => 0;
        const k = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f15e', mission: 1, air: true });
        const kp = k.player;
        kp.pos = [0, 100, -4000]; kp.vel = [0, 0, 250]; kp.f = [0, 0, 1]; kp.u = [0, 1, 0]; kp.r = [1, 0, 0]; kp.onGround = false; kp.gear = false;
        kp.tfrRoute = makeTfrRoute([[0, 0, -4000], [0, 0, 4000], [-20000, 0, 4000]]);
        toggleTfrMode(k);
        let off = 0, lo = 1e9, hi = 0, deep = 0, strain = 0, agl = 1e9, g = 0, gLo = 9;
        for (let i = 0; i < 70 * 60; i++) {
          stepPlayer(k, kp, { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false }, 1 / 60);
          if (i < 300) continue;
          if (i % 30 === 0) off = Math.max(off, tfrProject(kp.tfrRoute, kp.pos[0], kp.pos[2], 0, kp.tfrRoute.len).d);
          lo = Math.min(lo, kp.pos[1]); hi = Math.max(hi, kp.pos[1]); strain = Math.max(strain, kp.gStrain || 0); g = Math.max(g, kp.G); gLo = Math.min(gLo, kp.G);
          agl = Math.min(agl, kp.pos[1] - terrainH(kp.pos[0], kp.pos[2]));
          deep = Math.max(deep, -Math.atan2(-kp.r[1], kp.u[1]) * R2D);
        }
        const info = (hills ? 'hills ' : 'flat ') + 'off ' + off.toFixed(0) + ' bank ' + deep.toFixed(0) + ' alt ' + lo.toFixed(0) + '~' + hi.toFixed(0) + ' agl ' + agl.toFixed(0) + ' G ' + g.toFixed(1) + ' strain ' + strain.toFixed(2) + ' gMin ' + gLo.toFixed(1);
        if (!kp.alive || !(agl > 50) || !(strain < 0.6) || !(gLo > 0)) throw new Error('TFR must stay safe in turns: ' + info);
        if (!hills && !(off < 900 && deep > 70 && lo > 80 && hi < 140)) throw new Error('TFR must take a 90 degree corner tightly: ' + info);
      }
      // 가라앉을 때는 롤 반대쪽(위쪽) 러더를 찬다
      const acF15 = AIRCRAFT.f15e;
      for (const side of [-1, 1]) {
        const c2 = Math.cos(60 * D2R), s2 = Math.sin(60 * D2R);
        const q = { ac: acF15, pos: [0, 100, 0], vel: [0, 0, 250], f: [0, 0, 1], u: [side * s2, c2, 0], r: [c2, -side * s2, 0], G: 2 };
        const cmd = tfrTurnCommand(q, { target: [side * 500, 100, 1200] }, 0.05, 100, 0, 1 / 60);
        if (!(cmd.yaw * side < -0.1)) throw new Error('top rudder against the roll: bank side ' + side + ' yaw ' + cmd.yaw.toFixed(2));
      }
      terrainH = () => 0;
      const m = fly(false);
      // 지도의 경로(설정됨 · 긋는 중)와 HUD 가 예외 없이 그려진다
      drawMap(rctx, m.w, { mapZoom: 1 }); drawMap(rctx, m.w, { mapZoom: 10, routeDrag: { pts: [[0, 0, 0], [800, 0, 3000], [2000, 0, 9000]] } }); drawWorld(rctx, m.w); drawHud(rctx, m.w);
      for (let i = 0; i < 60; i++) stepPlayer(m.w, m.p, { pitch: 0, roll: 1, yaw: 0, thr: 0.8, brake: false, gun: false }, 1 / 60);
      if (!(m.p.r[1] < -0.5)) throw new Error('player roll input must override TFR: ' + m.p.r[1].toFixed(2));
      if (tfrCanyonRescue(m.p, 1 / 60) !== null) throw new Error('no canyon roll assist in clear air');
    } finally {
      terrainH = realTerrain;
    }
  });
    // 4b-18) Wave 3 S6 T30 XFA-33B Fenrir: 승인 제원(§9.3) · 등록 표 · 전용 모델 + 'fenrir' VTOL 리그 · 요 전용 TVC(피치 없음) · 호버링 한계 · 최고속도 · 파일런(§9.13)
    tryRun('Wave3 S6 T30 XFA-33B Fenrir (spec / tables / model / VTOL rig / yaw-only TVC / hover / top speed)', () => {
      const ac = AIRCRAFT.xfa33b;
      if (!ac) throw new Error('xfa33b missing');
      if (ac.emptyLb !== 100000 || ac.fuelLb !== 60000 || Math.abs(ac.wetN - 94000 * LBF) > 1 || Math.abs(ac.dryN - 62000 * LBF) > 1 || ac.abMul !== 3.0 || ac.S !== 180) throw new Error('XFA-33B weight / thrust / area mismatch');
      if (ac.cd0 !== 0.0150 || ac.k !== 0.060 || Math.abs(ac.clA - 0.092 * R2D) > 1e-9 || ac.clMax !== 1.55 || Math.abs(ac.aStall - 20 * D2R) > 1e-9 || Math.abs(ac.maxAoA - 25 * D2R) > 1e-9 || Math.abs(ac.fcsAoA - 21 * D2R) > 1e-9) throw new Error('XFA-33B aero mismatch');
      if (Math.abs(ac.pr - 30 * D2R) > 1e-9 || Math.abs(ac.rr - 72 * D2R) > 1e-9 || Math.abs(ac.yr - 18 * D2R) > 1e-9 || ac.fcsG !== 4.5 || ac.structG !== 6.5 || ac.hp !== 330 || ac.gearH !== 3.0) throw new Error('XFA-33B agility / hp mismatch');
      if (!ac.tvc || ac.tvc.g !== 0 || ac.tvc.gNeg !== 0 || ac.tvc.gYaw !== 3.0 || ac.tvc.drag !== 0.03 || !ac.tvcAlwaysOn || ac.supercruise) throw new Error('XFA-33B must have yaw-only TVC (g 0 / gNeg 0 / gYaw 3) always on and no supercruise');
      if (!ac.hasViff || ac.viffMode !== 'STOVL_ONLY' || ac.stovlMaxN !== 510000 || !ac.stovlThrustCap || !ac.opticalCamo || !ac.xfa33Lswm) throw new Error('XFA-33B VTOL / camo / LSWM flags wrong');
      if (AIRCRAFT_TOP_MACH.xfa33b !== 2.2 || Math.abs(AIRCRAFT_RCS_M2.xfa33b - 4.0) > 1e-9 || !FICTIONAL_AIRCRAFT_KEYS.has('xfa33b') || STEALTH_TIER_6G_KEYS.has('xfa33b') || STEALTH_TIER_5G_KEYS.has('xfa33b')) throw new Error('XFA-33B top Mach / RCS / fictional / stealth tier wrong');
      if (AIRCRAFT_CLASS.xfa33b.cat !== 'BOMBER' || AIRCRAFT_CLASS.xfa33b.sub !== 'VTOL 전투폭격' || AIRCRAFT_WING_TYPE.xfa33b !== 'CROPPED_DELTA' || getAircraftDatalink(ac).id !== 'OMNI' || !hasHmdAc(ac)) throw new Error('XFA-33B class / wing / datalink / HMD wrong');
      if (!RADAR_PROFILE.xfa33b || RADAR_PROFILE.xfa33b.gen !== 'AESA' || isA2gOnlyRadarAc('xfa33b') || ac.noRadar) throw new Error('XFA-33B radar must be a normal (air-capable) AESA');
      if (getWaveDragProfile(ac).peak !== getWaveDragProfile(AIRCRAFT.b1b).peak || getWaveDragProfile(ac).peak === 0.088) throw new Error('XFA-33B must use the heavy supersonic wave drag group');
      if (ac.gun !== 300 || !WPN_FLAVOR[ac.gunName] || !AC_GUN_MUZZLES.xfa33b || AC_GUN_MUZZLES.xfa33b.barrels.length !== 1 || !STORES.internalAc.includes('xfa33b')) throw new Error('XFA-33B gun / muzzle / internal bay wrong');
      // 모델: 전용 V미익 + 코핀 조종석 + 측면 이중 흡입구 + 'fenrir' VTOL 리그 (rig.vtol이 있으므로 엔진 수 ratchet 예외 · 주엔진 노즐 2)
      const M = MODELS.xfa33b;
      if (!M || !M.buildSpec || M.buildSpec.tailType !== 'vtail' || M.buildSpec.canopy !== 'coffin' || M.buildSpec.intake !== 'sideBox' || !(M.anchors && M.anchors.canard)) throw new Error('XFA-33B model must be V-tail + coffin cockpit + side intakes + canards');
      if (!M.rig || !M.rig.vtol || M.rig.vtol.type !== 'fenrir' || M.flames.length !== 2 || getEngineCountAc(ac) !== 2) throw new Error('XFA-33B model must use the fenrir VTOL rig with 2 main nozzles');
      for (const o of ['b1b', 'h20', 'fa36', 'xb70a', 'f35b', 'x02s', 'xfv12a']) if (MODELS[o] === M) throw new Error('XFA-33B model must not reuse ' + o);
      const rV = buildArticulatedAircraftRig({ viffAngle: 90, thr: 1, ab: false }, M, 100);
      const r0 = buildArticulatedAircraftRig({ viffAngle: 0, thr: 1, ab: true, visTvcYaw: 1 }, M, 100);
      const liftDown = rV.plumes.filter((pl) => pl.kind === 'jetHot' && pl.dir[1] < -0.9).length;
      const abMain = r0.plumes.filter((pl) => pl.kind === 'ab').length;
      if (!rV.skipDefaultFlames || liftDown !== 1 || r0.plumes.some((pl) => pl.dir[1] < -0.5) || abMain !== 2 || !r0.plumes.every((pl) => pl.kind !== 'ab' || pl.dir[0] > 0.1)) throw new Error('fenrir rig: lift engine must swivel down at 90 deg and main AB plumes must yaw: ' + liftDown + ' / ' + abMain);
      // 도감 5문단 · 무장/장비 도감
      const fl = AC_FLAVOR.xfa33b;
      if (!Array.isArray(fl) || fl.length !== 5 || !fl[0].endsWith('전투폭격기.') || !fl[4].endsWith('「펜리어」라는 애칭으로 불린다.')) throw new Error('AC_FLAVOR.xfa33b must have 5 paragraphs (noun ending, Fenrir nickname last)');
      for (const p of fl) if (/배틀패스|PT|티어/.test(p)) throw new Error('AC_FLAVOR.xfa33b must not contain meta terms');
      if (fl.join('').indexOf('레서스') < 0 || fl.join('').indexOf('글레이푸닐') < 0 || fl.join('').indexOf('코핀') < 0) throw new Error('AC_FLAVOR.xfa33b must use the glossary names (레서스 / 글레이푸닐 / 코핀)');
      for (const kf of ['LSWM', 'lswm', LSWM_SPEC.name, 'optical_camo', OPTICAL_CAMO_SPEC.name]) if (!WPN_FLAVOR[kf] || WPN_FLAVOR[kf].lines.length !== 5) throw new Error('WPN_FLAVOR missing for ' + kf);
      // 테크트리 T30 노드 · 서버 PT 비용
      const tn = TECH_TREE_AIRCRAFT.xfa33b;
      if (!tn || tn.bpTierReq !== 30 || tn.bpSeasonId !== 's6_explosive_hammer' || tn.nation !== 'bp' || tn.mpCost !== 5.0) throw new Error('xfa33b tech tree T30 node wrong');
      if (bpIsAircraftUnlocked('xfa33b')) throw new Error('xfa33b must be locked without season progress');
      if (!(window._MP && window._MP.getAircraftGenSafe) || window._MP.getAircraftGenSafe('xfa33b') !== 5.0) throw new Error('client lobby cost for xfa33b must be 5.0');
      // 파일런: 내부 폭탄창 2(GBU-31 6 / Mk 84 6 / FAB-1500 4 / JASSM 4) + 측면 AAM 베이(좌우 AIM-120 2 + AIM-9 1) + 특수 SP(LSWM 고정) · 한도 · 테크트리 필터 우회
      const ps = getPylonSchema(ac, 1);
      const sp = ps.stations.find((s) => s.id === 'SP-XFA33');
      if (!sp || !sp.locked || sp.options.length !== 1 || sp.options[0].wpnId !== 'lswm_sp' || getPylonOptMeta(ac, 'lswm_sp', 1).slot !== '0') throw new Error('XFA-33B special station must be a locked LSWM station');
      for (const bid of ['IB-1', 'IB-2']) {
        const bb = ps.stations.find((s) => s.id === bid);
        const ks = bb ? bb.options.map((o) => o.key) : [];
        if (!bb || bb.zone !== 'internal' || ks.indexOf('gbu31:6') < 0 || ks.indexOf('mk84:6') < 0 || ks.indexOf('fab1500:4') < 0 || ks.indexOf('jassm:4') < 0) throw new Error('XFA-33B bomb bay ' + bid + ' options wrong: ' + ks.join('/'));
      }
      const arhB = ps.stations.filter((s) => s.id === 'AB-L1' || s.id === 'AB-R1'), irB = ps.stations.filter((s) => s.id === 'AB-L2' || s.id === 'AB-R2');
      if (arhB.length !== 2 || irB.length !== 2 || arhB.some((s) => !s.options.some((o) => o.key === 'aim120:2') || s.options.some((o) => o.wpnId !== 'empty' && getPylonOptMeta(ac, o.wpnId, 1).cat === 'ir')) || irB.some((s) => !s.options.some((o) => o.key === 'aim9:1') || s.options.some((o) => o.wpnId !== 'empty' && getPylonOptMeta(ac, o.wpnId, 1).cat !== 'ir'))) throw new Error('XFA-33B side AAM bays wrong');
      const cap = PYLON_AIRFRAME_CAP_OVERRIDES.xfa33b;
      if (!cap || cap.maxPayloadLb !== 36000 || cap.maxArh !== 4 || cap.maxIr !== 2 || cap.maxAamTotal !== 6 || cap.maxCruise !== 8 || cap.maxAshm !== 0) throw new Error('XFA-33B pylon caps wrong');
      if (filterPylonSchemaForTechTree.toString().indexOf("ac.key === 'xfa33b'") < 0) throw new Error('xfa33b must bypass the tech-tree pylon filter (FAB-1500 kept)');
      if (!Array.isArray(UNIFIED_M3_LOADOUTS.xfa33b) || !ac.loadouts.length || !ac.loadouts2.length || !ac.loadouts3.length || !ac.loadouts4.length) throw new Error('XFA-33B loadout presets missing');
      // 비행 스모크 + 요 전용 TVC: 공중에서 tvcOn(상시) · tvcPitchOn 없음 · 60m/s 저속에서 요 입력 응답은 TVC 쪽이 크고 피치 응답은 TVC 유무와 같다
      const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'xfa33b', mission: 1, air: true, god: true });
      const P = w.player;
      for (let i = 0; i < 400; i++) stepWorld(w, { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false }, 1 / 60);
      if (!P.alive || !P.tvcOn || P.tvcPitchOn || !P.tvcYawOnly) throw new Error('XFA-33B airborne TVC must be yaw-only and always on: ' + P.tvcOn + '/' + P.tvcPitchOn);
      drawWorld(rctx, w); drawHud(rctx, w);
      const tv = (tvcOn, pitch, yaw) => {
        const w2 = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'xfa33b', mission: 1, air: true, god: true });
        const p = w2.player;
        if (!tvcOn) p.ac = Object.assign({}, p.ac, { tvcAlwaysOn: false });
        p.pos = [0, 3000, -6000]; p.vel = [0, 0, 60]; p.f = [0, 0, 1]; p.u = [0, 1, 0]; p.r = [1, 0, 0]; p.onGround = false;
        for (let i = 0; i < 60; i++) stepPlayer(w2, p, { pitch, roll: 0, yaw, thr: 1, brake: false, gun: false }, 1 / 60);
        return { hdg: Math.atan2(p.f[0], p.f[2]) * R2D, vhdg: Math.atan2(p.vel[0], p.vel[2]) * R2D, pit: Math.asin(clamp(p.f[1], -1, 1)) * R2D };
      };
      const yOn = tv(true, 0, 1), yOff = tv(false, 0, 1), pOn = tv(true, 1, 0), pOff = tv(false, 1, 0);
      if (!(yOn.hdg > yOff.hdg + 3) || !(yOn.vhdg > yOff.vhdg + 5)) throw new Error('XFA-33B yaw TVC must yaw harder than without TVC: ' + yOn.hdg.toFixed(2) + ' vs ' + yOff.hdg.toFixed(2));
      if (Math.abs(pOn.pit - pOff.pit) > 0.05) throw new Error('XFA-33B TVC must not add pitch authority: ' + pOn.pit.toFixed(3) + ' vs ' + pOff.pit.toFixed(3));
      // 호버링: 절반 연료(약 59t)는 불가 · 약 52t 이하(연료 6%, 무장 없음 약 47t)는 가능
      const hov = (fuelFrac) => {
        const w3 = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'xfa33b', mission: 1, air: true, god: true });
        const p = w3.player;
        for (const kk of Object.keys(p.st)) if (kk !== 'cm' && kk !== 'flare' && kk !== 'chaff') p.st[kk] = 0;
        p.fuel = AIRCRAFT.xfa33b.fuelLb * fuelFrac;
        p.pos = [0, 600, -6000]; p.vel = [0, 0, 1]; p.f = [0, 0, 1]; p.u = [0, 1, 0]; p.r = [1, 0, 0]; p.onGround = false; p.gear = false;
        p.viffAngle = 90; p.viffTarget = 90; p.viffIdx = 2;
        const m = massKg(p);
        for (let i = 0; i < 120; i++) { p.viffAngle = 90; stepPlayer(w3, p, { pitch: 0, roll: 0, yaw: 0, thr: 1, brake: false, gun: false }, 1 / 60); }
        return { m, vy: p.vel[1] };
      };
      const h50 = hov(0.5), hL = hov(0.06);
      if (!(h50.m > 52000) || !(h50.vy < -1)) throw new Error('XFA-33B must not hover at 50% fuel: ' + Math.round(h50.m) + 'kg vy ' + h50.vy.toFixed(2));
      if (!(hL.m < 52000) || !(hL.vy > 0.3)) throw new Error('XFA-33B must hover below ~52 t: ' + Math.round(hL.m) + 'kg vy ' + hL.vy.toFixed(2));
      // 고도 11km 최고속도 (연료 50% 고정, 시작 M1.6, 300초): 측정 M2.13 ±0.15
      const w4 = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'xfa33b', mission: 1, air: true, god: true });
      const p4 = w4.player; const alt = 11000; const f0 = p4.fuel * 0.5;
      p4.pos[1] = alt; p4.onGround = false; p4.vel = [0, 0, 1.6 * soundSpd(alt)]; p4.abToggle = true; p4.thr = 1;
      for (let i = 0; i < 60 * 300; i++) {
        p4.fuel = f0; p4.abToggle = true;
        stepPlayer(w4, p4, { pitch: clamp((alt - p4.pos[1]) * 0.0015 - p4.vel[1] * 0.04, -0.6, 0.6), roll: 0, yaw: 0, thr: 1, brake: false, gun: false }, 1 / 60);
      }
      const mTop = Math.hypot(p4.vel[0], p4.vel[1], p4.vel[2]) / soundSpd(p4.pos[1]);
      if (!(mTop >= 1.98 && mTop <= 2.28)) throw new Error('XFA-33B level top speed at 11 km should be ~M2.13, got M' + mTop.toFixed(3));
    });

    // 4b-19) 광학 위장(XFA-33 공통): 송신기 규칙(§9.9) · 훈련/아레나 불가 · 미션 1 기지 40km · AWACS 기준점 · SP2 이동 송신기 ·
    //        마하 1.5 상한 · 발사 3초 / 피탄 15초 해제 + 피해 x1.5 · 거리 구간(9/7/5km) · AI 레이더·IR·SAM 탐지
    tryRun('XFA-33 optical camo (transmitters / Mach cap / fire & hit break / cloak tiers / AI sensors)', () => {
      const S = OPTICAL_CAMO_SPEC;
      if (!S || S.rangeM !== 40000 || S.machCap !== 1.5 || S.fireBreakT !== 3 || S.hitBreakT !== 15 || S.hitDmgMul !== 1.5 || S.hideAllM !== 8000 || S.eyeOnlyM !== 6000 || S.awacsBackM !== 20000 || S.awacsAltM !== 12000) throw new Error('OPTICAL_CAMO_SPEC values wrong');
      const mk = (mission) => newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'xfa33b', mission, air: true, god: true });
      const inp = { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false };
      // 거리 구간: 9km 둘 다 안 보임 / 7km 육안만 / 5km 둘 다 · 은신 아님 = 항상 보임
      const tt = { cloaked: true, pos: [0, 0, 0] };
      const v9 = cloakVisibility([9000, 0, 0], tt), v7 = cloakVisibility([7000, 0, 0], tt), v5 = cloakVisibility([5000, 0, 0], tt), vu = cloakVisibility([50000, 0, 0], { cloaked: false, pos: [0, 0, 0] });
      if (v9.eye || v9.radar || !v7.eye || v7.radar || !v5.eye || !v5.radar || !vu.eye || !vu.radar) throw new Error('cloakVisibility tiers wrong');
      // 훈련·아레나 불가 / 위장 미탑재 기체 토글 거부
      const w1 = mk(1); const P1 = w1.player;
      for (let i = 0; i < 400; i++) stepWorld(w1, inp, 1 / 60);
      if (getCamoTransmitterStatus({ isTraining: true }, P1).ok || getCamoTransmitterStatus({ isArena: true, mission: 11 }, P1).ok || getCamoTransmitterStatus({ mission: 11 }, P1).ok) throw new Error('training / arena must have no transmitter');
      if (getCamoTransmitterStatus({ isMultiplayer: true, mpMode: 'TDM' }, P1).ok) throw new Error('non-conquest MP must have no transmitter');
      const cqW = { isMultiplayer: true, mpMode: 'CAPITAL_CONQUEST', mpTeam: 'BLUE', mpMatch: { conquest: { radarSite: { enabled: true, owner: 'BLUE', groundPos: [0, 0, 0] } } } };
      const pNear = { pos: [20000, 3000, 0] }, pFar = { pos: [45000, 3000, 0] };
      if (!getCamoTransmitterStatus(cqW, pNear).ok || getCamoTransmitterStatus(cqW, pNear).kind !== 'RADAR_SITE' || getCamoTransmitterStatus(cqW, pFar).ok) throw new Error('conquest: own captured radar site within 40 km must be the transmitter');
      cqW.mpMatch.conquest.radarSite.owner = 'RED';
      if (getCamoTransmitterStatus(cqW, pNear).ok) throw new Error('conquest: enemy-held radar site must not be a transmitter');
      // 미션 1: 기지 근처 사용 가능 → 45km 밖이면 즉시 종료
      const tx1 = getCamoTransmitterStatus(w1, P1);
      if (!tx1.ok || tx1.kind !== 'BASE') throw new Error('mission 1 near base must allow camo: ' + JSON.stringify(tx1));
      if (!toggleOpticalCamo(w1)) throw new Error('camo toggle refused near base');
      stepWorld(w1, inp, 1 / 60);
      if (!P1.cloaked) throw new Error('camo must be active after toggle');
      drawWorld(rctx, w1); drawHud(rctx, w1);
      P1.pos = [0, 4000, 45000];
      stepWorld(w1, inp, 1 / 60);
      if (P1.cloaked || P1.camo.on || P1.camo.tx.ok) throw new Error('camo must end 45 km from the base');
      if (toggleOpticalCamo(w1)) throw new Error('camo toggle must be refused 45 km from the base');
      // 미션 5 (그 밖의 싱글): AWACS 가상 기준점 = 수평 진행 반대 20km · 고도 12km → 어디서나 사용 가능
      const w5 = mk(5); const P5 = w5.player;
      for (let i = 0; i < 200; i++) stepWorld(w5, inp, 1 / 60);
      for (const off of [0, 150000]) {
        P5.pos[0] += off;
        const tx5 = getCamoTransmitterStatus(w5, P5);
        const an = w5.awacsAnchor;
        const hv = V.norm([P5.vel[0], 0, P5.vel[2]]);
        const back = Math.hypot(an.pos[0] - (P5.pos[0] - hv[0] * 20000), an.pos[2] - (P5.pos[2] - hv[2] * 20000));
        if (!tx5.ok || tx5.kind !== 'AWACS' || an.pos[1] !== 12000 || back > 1) throw new Error('mission 5 AWACS anchor must follow the player (20 km behind, 12 km alt)');
      }
      // SP2(W.mission 8): 지상 기지(함재기가 아니면) · 초계기 · 항모(침몰 시 소멸)
      const w8 = mk(8); const P8 = w8.player;
      for (let i = 0; i < 30; i++) stepWorld(w8, inp, 1 / 60);
      const ab = MISSION7.airbasePos;
      w8.patrols = [];
      P8.pos = [ab[0] + 10000, 3000, ab[2]];
      const t8a = getCamoTransmitterStatus(w8, P8);
      if (w8.carrier || !t8a.ok || t8a.kind !== 'AIRBASE') throw new Error('SP2 land aircraft must use the airbase as transmitter: ' + JSON.stringify(t8a));
      P8.pos = [ab[0] + 50000, 3000, ab[2]];
      if (getCamoTransmitterStatus(w8, P8).ok) throw new Error('SP2: 50 km from the airbase without patrols must be out of range');
      w8.patrols = [{ alive: true, pos: [P8.pos[0] + 5000, 800, P8.pos[2]] }, { alive: false, pos: [P8.pos[0], 800, P8.pos[2]] }];
      const t8p = getCamoTransmitterStatus(w8, P8);
      if (!t8p.ok || t8p.kind !== 'PATROL') throw new Error('SP2: an airborne patrol aircraft must be a moving transmitter');
      w8.patrols = [];
      w8.carrier = { alive: true, pos: [P8.pos[0] + 12000, 0, P8.pos[2]] };
      const t8c = getCamoTransmitterStatus(w8, P8);
      if (!t8c.ok || t8c.kind !== 'CARRIER') throw new Error('SP2: the carrier must be the transmitter for carrier sorties');
      w8.carrier.alive = false;
      if (getCamoTransmitterStatus(w8, P8).ok) throw new Error('SP2: a sunk carrier must remove the transmitter');
      // 마하 1.5 상한: 9km AB 수평 120초 → M1.55 이하로 수렴 (강하 과속도 M1.55 근처로 묶임)
      const wm = mk(5); const pm = wm.player;
      for (let i = 0; i < 60; i++) stepWorld(wm, inp, 1 / 60);
      const alt = 9000, f0 = pm.fuel * 0.5;
      pm.pos[1] = alt; pm.onGround = false; pm.vel = [0, 0, 1.3 * soundSpd(alt)]; pm.f = [0, 0, 1]; pm.u = [0, 1, 0]; pm.r = [1, 0, 0];
      if (!toggleOpticalCamo(wm)) throw new Error('camo toggle refused in mission 5');
      let mMax = 0;
      for (let i = 0; i < 60 * 120; i++) {
        pm.fuel = f0; pm.abToggle = true;
        stepOpticalCamo(wm, pm, 1 / 60);
        stepPlayer(wm, pm, { pitch: clamp((alt - pm.pos[1]) * 0.0015 - pm.vel[1] * 0.04, -0.6, 0.6), roll: 0, yaw: 0, thr: 1, brake: false, gun: false }, 1 / 60);
        if (i > 60 * 60) mMax = Math.max(mMax, V.len(pm.vel) / soundSpd(pm.pos[1]));
      }
      if (!pm.cloaked || !(mMax <= 1.55) || !(mMax > 1.35)) throw new Error('camo Mach cap must hold level AB flight at ~M1.5: M' + mMax.toFixed(3));
      // 발사 3초 해제 → 자동 재가동 / 탄약 감소 감지(기총) / 피탄 15초 해제 + 다음 피탄 x1.5
      P1.pos = [0, 3000, -6000]; P1.vel = [0, 0, 200]; P1.f = [0, 0, 1]; P1.u = [0, 1, 0]; P1.r = [1, 0, 0];
      stepOpticalCamo(w1, P1, 1 / 60);
      if (!toggleOpticalCamo(w1)) throw new Error('camo toggle refused back near base');
      stepOpticalCamo(w1, P1, 1 / 60);
      const e = w1.escorts.find((x) => x.alive) || w1.escorts[0];
      e.alive = true; e.hp = e.hpMax || 100; e.pos = V.madd(P1.pos, P1.f, 3000); e.vel = V.mul(P1.f, 200); e.f = P1.f.slice();
      launch(w1, P1, 'aim120', e);
      if (P1.cloaked || Math.abs(P1.camo.offT - 3) > 1e-6 || P1.camo.breakKind !== 'FIRE') throw new Error('firing a missile must break the camo for 3 s');
      if (toggleOpticalCamo(w1) || !P1.camo.on) throw new Error('the key must only show the remaining time during a break');
      for (let i = 0; i < 60 * 3.2; i++) stepOpticalCamo(w1, P1, 1 / 60);
      if (!P1.cloaked) throw new Error('camo must re-engage after the 3 s fire break');
      P1.st.gun -= 5; stepOpticalCamo(w1, P1, 1 / 60);
      if (P1.cloaked || !(P1.camo.offT > 2.9)) throw new Error('gun rounds fired must break the camo (ammo signature)');
      for (let i = 0; i < 60 * 3.2; i++) stepOpticalCamo(w1, P1, 1 / 60);
      const got = [];
      const _ap = applyPlayerSubsystemHit;
      w1.god = false;
      applyPlayerSubsystemHit = (W_, a_, amt_) => { got.push(amt_); };
      try {
        hurt(w1, P1, 20, 'AUDIT AIM-120', null, null, null);
        if (P1.cloaked || Math.abs(P1.camo.offT - 15) > 1e-6 || Math.abs(P1.camo.hitWindowT - 15) > 1e-6) throw new Error('a hit must break the camo for 15 s');
        hurt(w1, P1, 20, 'AUDIT AIM-120', null, null, null);
      } finally { applyPlayerSubsystemHit = _ap; w1.god = true; }
      if (got.length !== 2 || Math.abs(got[0] - 20) > 1e-6 || Math.abs(got[1] - 30) > 1e-6) throw new Error('hit-break window must apply +50% to the next hit: ' + got.join(','));
      for (let i = 0; i < 60 * 14; i++) stepOpticalCamo(w1, P1, 1 / 60);
      if (P1.cloaked) throw new Error('camo must stay off during the 15 s hit break');
      for (let i = 0; i < 60 * 1.2; i++) stepOpticalCamo(w1, P1, 1 / 60);
      if (!P1.cloaked) throw new Error('camo must re-engage after the 15 s hit break');
      drawWorld(rctx, w1); drawHud(rctx, w1);
      // AI 레이더: 9km 탐지 불가 / 5km 탐지 · AI IR(후방, AB): 9km 락 불가(은신 아님이면 가능) / 7km 가능 · SAM: 7km 락 불가 / 5km 가능
      const radAt = (d) => {
        e.pos = [P1.pos[0], P1.pos[1], P1.pos[2] + d]; e.f = [0, 0, -1]; e.vel = [0, 0, -200];
        e.rad = { state: 'NONE', t: 0, lost: 0, blockT: 0 }; e.radomeDead = false;
        for (let i = 0; i < 5; i++) aiRadar(w1, e, P1);
        return e.rad.state;
      };
      if (radAt(9000) !== 'NONE' || radAt(5000) === 'NONE') throw new Error('aiRadar must not detect a cloaked player at 9 km but must at 5 km');
      P1.ab = true; P1.thr = 1;
      const irAt = (d) => { e.pos = [P1.pos[0], P1.pos[1], P1.pos[2] - d]; e.f = [0, 0, 1]; return irLockOK(e, P1, [0, 0, 1], 30, w1, 'aim9'); };
      const ir9 = irAt(9000), ir7 = irAt(7000);
      P1.cloaked = false; const ir9u = irAt(9000); P1.cloaked = true;
      if (ir9 || !ir7 || !ir9u) throw new Error('irLockOK must follow the eye rule (9 km false / 7 km true, uncloaked 9 km true): ' + ir9 + '/' + ir7 + '/' + ir9u);
      P1.pos[1] = terrainH(P1.pos[0], P1.pos[2]) + 2500;
      const samAt = (d) => {
        const gz = P1.pos[2] + d;
        const g = { kind: 'sam', id: 990001 + d, alive: true, pos: [P1.pos[0], terrainH(P1.pos[0], gz), gz], state: 'IDLE', stock: 4, reloadT: 0, rtick: 0, lockT: 0, lost: 0, blockT: 0, callsign: 'AUDIT SAM' };
        for (let i = 0; i < 40; i++) aiSam(w1, g, 0.1);
        return g.state === 'LOCK' && g.samTgt === P1;
      };
      const _tc = isTestCeasefire;
      isTestCeasefire = () => false;
      let s7 = true, s5 = false, em = null;
      try {
        s7 = samAt(6500); s5 = samAt(3500);
        // 비행 중 IR 미사일: 위장 표적이 8km 밖이면 유도 상실
        em = launch(w1, e, 'aim9', P1);
        em.pos = [P1.pos[0], P1.pos[1], P1.pos[2] - 9500];
        stepMissile(w1, em, 1 / 60);
      } finally { isTestCeasefire = _tc; }
      if (s7 || !s5) throw new Error('SAM site must not lock a cloaked player at ~7 km but must at ~4.3 km: ' + s7 + '/' + s5);
      if (!em || !em.lost || !em.camoLost) throw new Error('an IR missile must lose a cloaked target beyond 8 km');
      const hi = getOpticalCamoHudInfo(w1, P1);
      if (!hi.show || !hi.text) throw new Error('camo HUD info missing');
    });

    // 4b-20) XFA-33B LSWM: 0번 슬롯 · 2발 · 900m/s 속도 유지 · 반경 520 광역 피해 · 75초 재장전 · 라벨 swbm · MPBM 기본 동작 불변
    tryRun('XFA-33B LSWM (slot 0 / launch / blast / reload / labels)', () => {
      const L = LSWM_SPEC;
      if (!L || L.stock !== 2 || L.reloadT !== 75 || L.range !== 62000 || L.maxPathM !== 62000 || L.blastRadius !== 520 || L.directDmgPlayer !== 780 || L.splashDpsPlayer !== 160 || L.blastDur !== 4.4 || L.proxFuzeR !== 130 || L.speed !== 900 || L.turn !== 20 || L.life !== 48 || L.lb !== 1350 || !L.holdSpeed) throw new Error('LSWM_SPEC values wrong');
      for (const s of [L.name, L.hitLabel, L.blastLabel]) {
        const lo = s.toLowerCase();
        if (lo.indexOf('swbm') < 0 || /b61|nuke|핵/.test(lo) || /gun|cannon|vulcan|m61|gsh|gau|mg|20mm|23mm|25mm|27mm|30mm/.test(lo)) throw new Error('LSWM label must contain swbm and avoid nuke / gun tokens: ' + s);
      }
      if (MPBM_SPEC.stock !== 4 || MPBM_SPEC.speed !== 820 || MPBM_SPEC.blastRadius !== 340 || MPBM_SPEC.holdSpeed || MPBM_SPEC.maxPathM) throw new Error('MPBM_SPEC must stay unchanged');
      const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'xfa33b', mission: 1, air: true, god: true });
      const P = w.player;
      for (let i = 0; i < 400; i++) stepWorld(w, { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false }, 1 / 60);
      if (getSlotWeaponEntries(P, 0).map((x) => x.id).join(',') !== 'LSWM') throw new Error('XFA-33B slot 0 must hold LSWM');
      selectWeapon(w, 0);
      if (P.wsel !== 0 || getActiveSlotWeapon(P, 0) !== 'LSWM') throw new Error('slot 0 must select LSWM');
      drawHud(rctx, w);
      for (const x of [...w.escorts, ...w.bombers]) x.alive = false;
      P.pos = [0, 4000, -6000]; P.vel = [0, 0, 220]; P.f = [0, 0, 1]; P.u = [0, 1, 0]; P.r = [1, 0, 0];
      P.radar.tgt = null; P.kh29Pt = null;
      const tz = P.pos[2] + 30000;
      const tg = { kind: 'bunker', name: 'AUDIT LSWM TGT', pos: [0, terrainH(0, tz) + 2, tz], vel: [0, 0, 0], hp: 99999, hpMax: 99999, alive: true, radius: 10, friendly: false };
      w.ground.push(tg);
      const st0 = Object.assign({}, P.st);
      if (!fireLswm(w)) throw new Error('LSWM launch failed');
      const m = w.mpbms[w.mpbms.length - 1];
      if (!m || m.spec !== L || m.tgt !== tg || P.lswmSp.ammo !== 1 || P.st.mpbm !== st0.mpbm) throw new Error('LSWM launch state wrong');
      let v5 = 0;
      for (let i = 0; i < 60 * 90 && m.alive; i++) { stepMpbmMissile(w, m, 1 / 60); if (i === 300) v5 = V.len(m.vel); }
      if (Math.abs(v5 - 900) > 1 || m.alive || !(tg.hp < 99999)) throw new Error('LSWM must hold 900 m/s and detonate on the target: ' + v5.toFixed(1) + ' / ' + (99999 - tg.hp));
      // 광역 피해: 폭심 400m 피해 = 780 x (1 - 0.55 x 400/520), 600m 밖 무피해 · 잔류 충격파 구름 라벨
      const det = [0, terrainH(0, -6000) + 300, -6000];
      const near = { kind: 'tank', name: 'N', pos: [det[0] + 400, det[1], det[2]], vel: [0, 0, 0], hp: 5000, hpMax: 5000, alive: true, radius: 4 };
      const far = { kind: 'tank', name: 'F', pos: [det[0] + 600, det[1], det[2]], vel: [0, 0, 0], hp: 5000, hpMax: 5000, alive: true, radius: 4 };
      w.ground.push(near, far);
      if (!fireLswm(w)) throw new Error('second LSWM launch failed');
      const m2 = w.mpbms[w.mpbms.length - 1];
      triggerMpbmExplosion(w, m2, det);
      const expNear = L.directDmgPlayer * (1 - 0.55 * 400 / L.blastRadius);
      const bl = w.mpbmBlasts[w.mpbmBlasts.length - 1];
      if (Math.abs((5000 - near.hp) - expNear) > 1 || far.hp !== 5000 || !bl || bl.maxR !== 520 || bl.dur !== 4.4 || bl.label !== L.blastLabel) throw new Error('LSWM blast radius / damage wrong: ' + (5000 - near.hp) + ' / ' + (5000 - far.hp));
      // 재장전: 2발 소진 → 거부 → 75초 뒤 2발
      if (P.lswmSp.ammo !== 0 || P.lswmSp.reloadT !== 75 || fireLswm(w)) throw new Error('LSWM must start a 75 s reload after both rounds');
      for (let i = 0; i < 60 * 74; i++) stepXfa33Specials(w, P, 1 / 60);
      if (P.lswmSp.ammo !== 0) throw new Error('LSWM reloaded too early');
      for (let i = 0; i < 60 * 1.2; i++) stepXfa33Specials(w, P, 1 / 60);
      if (P.lswmSp.ammo !== 2) throw new Error('LSWM must reload both rounds after 75 s');
      // 사거리 한도: 표적 없이 쏘면 비행거리 62km에서 기폭 (시간 한도 48초가 사거리를 자르지 않음)
      P.pos = [0, 9000, -6000];
      const m3 = launchMpbm(w, P, null, V.madd(P.pos, [0, 0.02, 1], 200000), false, L);
      for (let i = 0; i < 60 * 120 && m3.alive; i++) stepMpbmMissile(w, m3, 1 / 60);
      if (m3.alive || !(m3.path >= 61900 && m3.path <= 62950)) throw new Error('LSWM must detonate at its 62 km path: ' + Math.round(m3.path));
      // MPBM 기본값: 제원 인자 없이 발사하면 기존 MPBM 그대로
      const mp = launchMpbm(w, P, null, V.madd(P.pos, P.f, 9000), false);
      if (mp.spec || mp.name !== MPBM_SPEC.name) throw new Error('launchMpbm without a spec must stay MPBM');
      // 보급 시 LSWM 만재로 재생성 / 도감
      if (!WPN_FLAVOR.LSWM || WPN_FLAVOR.LSWM.lines.join('').indexOf('장거리 충격미사일') < 0) throw new Error('LSWM flavor must use the glossary name');
    });

    // 4b-21) Wave 4 T30 파생형 EA-36 Barricader(FA-36) / XFA-33A Fenrir(XFA-33B): §2.2 [확정] 비행 제원·스펙시트 동일 · 중첩 객체 비공유 ·
    //        원형이 복사하지 않는 표(RCS·스텔스·모델·함재기·최고 마하·조파항력·테크트리·도감·서버) 등록 · 전용 모델 · 파일런(§9.13)
    tryRun('Wave4 T30 derivatives EA-36 / XFA-33A (flight spec identity / no shared objects / tables / models / pylons / flavor / server)', () => {
      const FLIGHT = ['emptyLb', 'fuelLb', 'wetN', 'dryN', 'burnDry', 'abMul', 'S', 'cd0', 'k', 'clA', 'aStall', 'clMax', 'maxAoA', 'fcsAoA', 'pr', 'rr', 'yr', 'fcsG', 'structG', 'gearH', 'hp', 'rwrDeg', 'supercruise', 'noAb'];
      const srv = __AUDIT_MP_SERVER_SRC;
      const pairs = [['fa36', 'ea36', 's7_deception_intercept'], ['xfa33b', 'xfa33a', 's8_rising_halo']];
      for (const pr0 of pairs) {
        const sk = pr0[0], dk = pr0[1], sid = pr0[2];
        const s = AIRCRAFT[sk], d = AIRCRAFT[dk];
        if (!s || !d) throw new Error(dk + ' missing');
        for (const f of FLIGHT) if (s[f] !== d[f]) throw new Error(dk + '.' + f + ' must equal ' + sk + ' (' + d[f] + ' vs ' + s[f] + ')');
        if (!d.tvc || JSON.stringify(d.tvc) !== JSON.stringify(s.tvc)) throw new Error(dk + '.tvc values must equal ' + sk);
        for (const kk of Object.keys(d)) {
          const v = d[kk];
          if (v && typeof v === 'object' && v === s[kk]) throw new Error(dk + '.' + kk + ' shares an object with ' + sk + ' (deep copy it)');
        }
        if (AIRCRAFT_TOP_MACH[dk] !== AIRCRAFT_TOP_MACH[sk] || AIRCRAFT_RCS_M2[dk] !== AIRCRAFT_RCS_M2[sk]) throw new Error(dk + ' top Mach / RCS must equal ' + sk);
        if (STEALTH_TIER_6G_KEYS.has(dk) !== STEALTH_TIER_6G_KEYS.has(sk) || STEALTH_TIER_5G_KEYS.has(dk) !== STEALTH_TIER_5G_KEYS.has(sk) || !FICTIONAL_AIRCRAFT_KEYS.has(dk)) throw new Error(dk + ' stealth tier / fictional list must follow ' + sk);
        if (getWaveDragProfile(d).peak !== getWaveDragProfile(s).peak || getWaveDragProfile(d).supFloor !== getWaveDragProfile(s).supFloor) throw new Error(dk + ' must use the wave drag group of ' + sk);
        if (AIRCRAFT_WING_TYPE[dk] !== AIRCRAFT_WING_TYPE[sk] || getAircraftDatalink(d).id !== getAircraftDatalink(s).id || hasHmdAc(d) !== hasHmdAc(s) || getEngineCountAc(d) !== getEngineCountAc(s) || isCarrierCapableAc(dk) !== isCarrierCapableAc(sk)) throw new Error(dk + ' wing / datalink / HMD / engines / carrier must equal ' + sk);
        if (!AIRCRAFT_CLASS[dk] || AIRCRAFT_CLASS[dk] === AIRCRAFT_CLASS[sk]) throw new Error(dk + ' must have its own class object');
        if (!RADAR_PROFILE[dk] || RADAR_PROFILE[dk] === RADAR_PROFILE[sk] || RADAR_PROFILE[dk].detRangeM !== RADAR_PROFILE[sk].detRangeM) throw new Error(dk + ' radar profile must be a copy of ' + sk);
        if (!STORES.internalAc.includes(dk) || !AC_GUN_MUZZLES[dk] || !WPN_FLAVOR[d.gunName]) throw new Error(dk + ' internal bays / gun muzzle / gun flavor missing');
        // 전용 모델: 별개 객체 · 원형 형상 유지(꼬리·흡입구·노즐 수) + 외형 차이 부품 추가
        const M = MODELS[dk], MS = MODELS[sk];
        if (!M || M === MS || M.rig === MS.rig || M.parts === MS.parts || M.flames.length !== MS.flames.length || M.buildSpec.tailType !== MS.buildSpec.tailType || M.buildSpec.intake !== MS.buildSpec.intake || !(M.parts.length > MS.parts.length)) throw new Error(dk + ' needs its own model derived from ' + sk);
        if (M.modelKey && M.modelKey !== dk) throw new Error(dk + ' model modelKey wrong: ' + M.modelKey);
        // 테크트리 T30 노드 · 시즌 등록 · 진행 없이는 잠금
        const tn = TECH_TREE_AIRCRAFT[dk], ts = TECH_TREE_AIRCRAFT[sk];
        if (!tn || tn.bpTierReq !== 30 || tn.bpSeasonId !== sid || tn.nation !== 'bp' || tn.genIdx !== ts.genIdx || (ts.mpCost || null) !== (tn.mpCost || null)) throw new Error(dk + ' tech tree T30 node wrong');
        if (!BP_SEASONS[sid] || bpIsAircraftUnlocked(dk)) throw new Error(dk + ' season must be registered and the aircraft locked without progress');
        if (filterPylonSchemaForTechTree.toString().indexOf("ac.key === '" + dk + "'") < 0) throw new Error(dk + ' must bypass the tech-tree pylon filter');
        if (!(window._MP && window._MP.getAircraftGenSafe) || window._MP.getAircraftGenSafe(dk) !== window._MP.getAircraftGenSafe(sk)) throw new Error(dk + ' client lobby cost must equal ' + sk);
        if (!Array.isArray(UNIFIED_M3_LOADOUTS[dk]) || !d.loadouts.length || !d.loadouts2.length || !d.loadouts3.length || !d.loadouts4.length) throw new Error(dk + ' loadout presets missing');
        // 도감 5문단 · 메타 용어 금지
        const fl = AC_FLAVOR[dk];
        if (!Array.isArray(fl) || fl.length !== 5 || !fl[0].endsWith('.') || fl[4].indexOf('라는 애칭으로 불린다.') < 0) throw new Error('AC_FLAVOR.' + dk + ' must have 5 paragraphs with the nickname paragraph last');
        for (const p of fl) if (/배틀패스|PT|티어/.test(p)) throw new Error('AC_FLAVOR.' + dk + ' must not contain meta terms');
        // 비행 스모크 + 렌더
        const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: dk, mission: 1, air: true, god: true });
        for (let i = 0; i < 240; i++) stepWorld(w, { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false }, 1 / 60);
        if (!w.player.alive || !Number.isFinite(V.len(w.player.vel))) throw new Error(dk + ' flight smoke failed');
        drawWorld(rctx, w); drawHud(rctx, w);
      }
      // EA-36 고유: 가동 날개 끝 값 동일(객체 별개) · 기총 70% · 특수 장비 플래그 · 한도 · 파일런 · 날개 끝 ECM 포드 리그 · 흑색 기수 · 서버 재머 집합
      const fa = AIRCRAFT.fa36, ea = AIRCRAFT.ea36;
      if (!ea.wingtipFold || ea.wingtipFold === fa.wingtipFold || JSON.stringify(ea.wingtipFold) !== JSON.stringify(fa.wingtipFold)) throw new Error('EA-36 wingtipFold must equal FA-36 values in its own object');
      if (ea.gun !== Math.round(fa.gun * 0.7) || ea.gunName !== fa.gunName || ea.fa36Specials || !ea.ea36Specials || !ea.iews || !ea.hasJammer) throw new Error('EA-36 gun (70%) / special flags wrong');
      if (AIRCRAFT_CLASS.ea36.cat !== 'SEAD_EW' || !isCarrierCapableAc('ea36')) throw new Error('EA-36 must be SEAD_EW and carrier capable');
      const capE = PYLON_AIRFRAME_CAP_OVERRIDES.ea36;
      if (!capE || capE === PYLON_AIRFRAME_CAP_OVERRIDES.fa36 || capE.maxPayloadLb !== 9000 || capE.maxArh !== 4 || capE.maxIr !== 2 || capE.maxAamTotal !== 6) throw new Error('EA-36 pylon caps wrong');
      const psE = getPylonSchema(ea, 1);
      const spE = psE.stations.find((st) => st.id === 'SP-EA36'), bellyE = psE.stations.find((st) => st.id === 'IB-C');
      const sideE = psE.stations.filter((st) => st.id === 'IB-SL' || st.id === 'IB-SR');
      if (!spE || !spE.locked || spE.options.length !== 1 || spE.options[0].wpnId !== 'ea36_iews' || getPylonOptMeta(ea, 'ea36_iews', 1).slot !== '0') throw new Error('EA-36 special station must be a locked IEWS station');
      if (!bellyE || !bellyE.locked || bellyE.options.length !== 1 || bellyE.options[0].wpnId !== 'ea36_4aam' || getPylonOptMeta(ea, 'ea36_4aam', 1).slot !== '0') throw new Error('EA-36 belly bay must be 4AAM only');
      if (sideE.length !== 2 || sideE.some((st) => st.options.some((o) => o.wpnId !== 'empty' && (getPylonOptMeta(ea, o.wpnId, 1).cat !== 'ir' || o.qty > 1)))) throw new Error('EA-36 side bays must hold one heat-seeker each');
      if (psE.stations.some((st) => st.options.some((o) => o.wpnId === 'fa36_sp' || o.wpnId === 'sdb'))) throw new Error('EA-36 must not carry HPAA / SOD / SDB');
      const ME = MODELS.ea36;
      if (!ME.rig || !ME.rig.wingtipFold || !ME.rig.wingtipFold.tipPod || MODELS.fa36.rig.wingtipFold.tipPod) throw new Error('EA-36 model needs wingtip ECM pods (FA-36 must not)');
      if (!ME.radomeCol || ME.radomeCol[0] + ME.radomeCol[1] + ME.radomeCol[2] > 90) throw new Error('EA-36 nose cone must be black');
      const minY = (r) => Math.min.apply(null, r.parts.map((pp) => Math.min.apply(null, pp[0].map((q) => q[1]))));
      const r0 = buildArticulatedAircraftRig({ tipFold: 0 }, ME, 100), r40 = buildArticulatedAircraftRig({ tipFold: 40 }, ME, 100);
      const rf0 = buildArticulatedAircraftRig({ tipFold: 0 }, MODELS.fa36, 100);
      if (!(r0.parts.length > rf0.parts.length) || !(minY(r40) < minY(r0) - 0.5)) throw new Error('EA-36 wingtip pods must be rig parts that fold with the tips');
      if (srv && (srv.indexOf('fa36: 6.0, ea36: 6.0') < 0 || srv.indexOf("ea36: 'SEAD_EW'") < 0)) throw new Error('server GEN / ROLE entries for ea36 missing');
      if (srv) {
        const a0 = srv.indexOf('const EW_JAM_AIRCRAFT = new Set([');
        if (a0 < 0 || srv.slice(a0, srv.indexOf('])', a0)).indexOf("'ea36'") < 0) throw new Error('server EW_JAM_AIRCRAFT must contain ea36');
      }
      if (!AC_FLAVOR.ea36[0].endsWith('전자전 요격기.') || !AC_FLAVOR.ea36[4].endsWith('「바리케이더(막아내는 자)」라는 애칭으로 불린다.')) throw new Error('AC_FLAVOR.ea36 noun ending / Barricader nickname wrong');
      for (const kf of ['IEWS', 'iews', IEWS_SPEC.name, '4AAM', '4aam']) if (!WPN_FLAVOR[kf] || WPN_FLAVOR[kf].lines.length !== 5) throw new Error('WPN_FLAVOR missing for ' + kf);
      // XFA-33A 고유: VTOL·STOVL 필드 동일 · 광학 위장 O · LSWM X · HPM O · BOMBER 유지 · 한도 · 파일런 · fenrir 리그 · 서버
      const xb = AIRCRAFT.xfa33b, xa = AIRCRAFT.xfa33a;
      for (const f of ['stovlMaxN', 'stovlThrustCap', 'hasViff', 'viffMode', 'viffMaxKt', 'viffAutoRetractKt', 'viffRate', 'tvcAlwaysOn', 'internalBombBay', 'gun', 'gunName']) if (xa[f] !== xb[f]) throw new Error('XFA-33A.' + f + ' must equal XFA-33B');
      if (xa.viffAngles === xb.viffAngles || JSON.stringify(xa.viffAngles) !== JSON.stringify(xb.viffAngles)) throw new Error('XFA-33A viffAngles must equal XFA-33B values in its own array');
      if (!xa.opticalCamo || xa.xfa33Lswm || !xa.xfa33Hpm) throw new Error('XFA-33A must keep optical camo, drop LSWM and carry HPM');
      if (AIRCRAFT_CLASS.xfa33a.cat !== 'FIGHTER' || AIRCRAFT_CLASS.xfa33a.sub !== 'VTOL 공중우세') throw new Error('XFA-33A class must be FIGHTER (sub VTOL 공중우세)');
      const capX = PYLON_AIRFRAME_CAP_OVERRIDES.xfa33a;
      if (!capX || capX === PYLON_AIRFRAME_CAP_OVERRIDES.xfa33b || capX.maxPayloadLb !== 12000 || capX.maxArh !== 12 || capX.maxIr !== 2 || capX.maxAamTotal !== 14 || capX.maxCruise !== 0 || capX.maxAshm !== 0) throw new Error('XFA-33A pylon caps wrong');
      const psX = getPylonSchema(xa, 1);
      const spX = psX.stations.find((st) => st.id === 'SP-XFA33A');
      if (!spX || !spX.locked || spX.options.length !== 1 || spX.options[0].wpnId !== 'hpm_sp' || getPylonOptMeta(xa, 'hpm_sp', 1).slot !== '0') throw new Error('XFA-33A special station must be a locked HPM station');
      for (const bid of ['IB-1', 'IB-2']) {
        const bb = psX.stations.find((st) => st.id === bid);
        const ks = bb ? bb.options.map((o) => o.key) : [];
        if (!bb || ks.indexOf('aim120:4') < 0 || ks.indexOf('aim174:2') < 0 || ks.indexOf('gbu31:2') < 0 || ks.some((x) => /mk84|fab1500|jassm|gbu31:[3-9]/.test(x))) throw new Error('XFA-33A bay ' + bid + ' options wrong: ' + ks.join('/'));
      }
      if (psX.stations.some((st) => st.options.some((o) => o.wpnId === 'lswm_sp'))) throw new Error('XFA-33A must not carry LSWM');
      if (!MODELS.xfa33a.rig || !MODELS.xfa33a.rig.vtol || MODELS.xfa33a.rig.vtol.type !== 'fenrir' || MODELS.xfa33a.rig.vtol === MODELS.xfa33b.rig.vtol) throw new Error('XFA-33A model must keep its own fenrir VTOL rig');
      if (srv && (srv.indexOf('xfa33b: 5.0, xfa33a: 5.0') < 0 || srv.indexOf("xfa33a: 'FIGHTER'") < 0 || srv.indexOf("new Set(['xfa33b', 'xfa33a'])") < 0)) throw new Error('server GEN / ROLE / camo entries for xfa33a missing');
      if (!AC_FLAVOR.xfa33a[0].endsWith('공중우세기.') || !AC_FLAVOR.xfa33a[4].endsWith('「알렉토(쉬지 않는 자)」라는 애칭으로 불린다.') || AC_FLAVOR.xfa33a.join('').indexOf('레서스') < 0 || AC_FLAVOR.xfa33a.join('').indexOf('코핀') < 0) throw new Error('AC_FLAVOR.xfa33a noun ending / nickname / glossary names wrong');
      for (const kf of ['HPM', 'hpm', HPM_SPEC.name]) if (!WPN_FLAVOR[kf] || WPN_FLAVOR[kf].lines.length !== 5) throw new Error('WPN_FLAVOR missing for ' + kf);
      const xs = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'xfa33a', mission: 1, air: true }).player.st;
      if (xs.aim120 !== 12 || xs.aim9 !== 2 || xs.gun !== 300 || xs.bomb) throw new Error('XFA-33A default stores must be AIM-120 x12 + AIM-9 x2 + gun 300: ' + JSON.stringify({ a: xs.aim120, i: xs.aim9, g: xs.gun }));
      const es = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'ea36', mission: 1, air: true }).player.st;
      if (es.aim9 !== 2 || es.aim120 !== 0 || es.aim7 !== 0 || es.gun !== 280) throw new Error('EA-36 default stores must be AIM-9 x2 + gun 280 (4AAM separate): ' + JSON.stringify({ a: es.aim120, i: es.aim9, g: es.gun }));
    });

    // 4b-22) EA-36 IEWS: 90초 · 50km · 3회 · 회당 60초(가동 종료 후) · 0번 발사/J키 동일 · 적 레이더 미사일 유도 저하(jamEff) · 아군 ESM(TWS 완화) · 종료 시 ESM 복귀
    tryRun('EA-36 IEWS (90 s / 50 km / 3 charges / 60 s cooldown / enemy jamming / ally ESM / J key)', () => {
      const S = IEWS_SPEC;
      if (S.duration !== 90 || S.range !== 50000 || S.charges !== 3 || S.cooldown !== 60 || S.duration !== JAM.duration * 2 || S.range !== JAM.range || S.charges !== JAM.charges || S.cooldown !== JAM.cooldown) throw new Error('IEWS_SPEC values wrong');
      if (!EW_MODES.IEWS || EW_MODES.IEWS.range !== S.range) throw new Error('EW_MODES.IEWS must mirror IEWS_SPEC');
      const inp = { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false };
      const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'ea36', mission: 1, air: true, god: true });
      const P = w.player;
      for (let i = 0; i < 400; i++) stepWorld(w, inp, 1 / 60);
      if (getSlotWeaponEntries(P, 0).map((x) => x.id).join(',') !== 'IEWS,4AAM') throw new Error('EA-36 slot 0 must cycle IEWS,4AAM');
      selectWeapon(w, 0);
      if (P.wsel !== 0 || getActiveSlotWeapon(P, 0) !== 'IEWS') throw new Error('slot 0 must select IEWS first');
      drawHud(rctx, w);
      const e = w.escorts.find((x) => x.alive) || w.escorts[0];
      const park = (dist) => { for (const x of [...w.escorts, ...w.bombers]) if (x !== e) x.alive = false; e.alive = true; e.hp = e.hpMax || 100; e.pos = V.madd(P.pos, P.f, dist); e.f = V.mul(P.f, -1); e.vel = V.mul(P.f, -200); };
      park(30000);
      const js0 = findActiveJammerSource(w, e.pos, P);
      updatePlayerEwRadarEffects(w);
      if ((js0 && js0.mode === 'IEWS') || P._ewTwsPenMul !== 1 || isIewsActive(P)) throw new Error('IEWS must be inactive before use (no ESM bonus by default)');
      // 0번 발사 = IEWS (스텔스 무장창 지연 0.1초 뒤 자동 실행)
      fire(w);
      for (let i = 0; i < 12; i++) stepWorld(w, inp, 1 / 60);
      park(30000);
      if (!isIewsActive(P) || P.ewMode !== 'IEWS' || !(P.jamT > 89) || !(P.ea36Sp.iews.t > 89 && P.ea36Sp.iews.t <= 90)) throw new Error('slot-0 fire must start a 90 s IEWS: ' + JSON.stringify({ t: P.ea36Sp && P.ea36Sp.iews.t, m: P.ewMode }));
      const js = findActiveJammerSource(w, e.pos, P);
      if (!js || js.mode !== 'IEWS' || js.ent !== P || js.range !== 50000 || !(js.jamEff > 0)) throw new Error('IEWS must make the player a 50 km jammer for enemies inside the range');
      updatePlayerEwRadarEffects(w);
      if (P._ewTwsPenMul !== 0.5 || !inJamRange(w, P.pos)) throw new Error('IEWS must give the ESM bonus and the ally missile guidance bonus');
      const _tc = isTestCeasefire;
      isTestCeasefire = () => false;
      let m = null;
      try { m = launch(w, e, 'aim120', P); } finally { isTestCeasefire = _tc; }
      const jm = m ? findActiveJammerSource(w, m.pos, m.orig) : null;
      if (!m || !jm || jm.mode !== 'IEWS' || !(jm.jamEff > 0)) throw new Error('an enemy radar missile inside 50 km must see the IEWS jammer (jamEff > 0)');
      if (m) m.alive = false;
      park(56000);
      const jf = findActiveJammerSource(w, e.pos, P);
      if (jf && jf.mode === 'IEWS') throw new Error('IEWS must not reach beyond 50 km');
      // J키: 가동 중 재입력은 무시 (범용 ESM/BARRAGE/SPOT 순환 없음)
      toggleJam(w);
      if (P.ewMode !== 'IEWS' || P.ea36Sp.iews.uses !== 1 || getIewsReadyCount(w, P) !== 2) throw new Error('J during IEWS must not cycle EW modes or spend a charge');
      drawWorld(rctx, w); drawHud(rctx, w);
      // 90초 뒤 종료 → ESM 복귀 · 사용 충전은 종료 60초 후 복귀
      for (let i = 0; i < 60 * 90 + 5; i++) { stepEa36Specials(w, P, 1 / 60); w.t += 1 / 60; }
      updatePlayerEwRadarEffects(w);
      if (isIewsActive(P) || P.ewMode !== 'ESM' || P.jamT !== 0 || P._ewTwsPenMul !== 1) throw new Error('IEWS must end after 90 s and drop the ESM bonus');
      if (getIewsReadyCount(w, P) !== 2) throw new Error('the used charge must still be cooling right after the IEWS ends');
      w.t += 59;
      if (getIewsReadyCount(w, P) !== 2) throw new Error('IEWS charge came back too early');
      w.t += 1.5;
      if (getIewsReadyCount(w, P) !== 3) throw new Error('IEWS charge must return 60 s after the activation ends');
      // 3회 소진 → 4회째 거부 / J키도 IEWS 가동
      for (let n = 0; n < 3; n++) {
        if (!(n === 0 ? (toggleJam(w), isIewsActive(P)) : startIews(w))) throw new Error('IEWS charge ' + (n + 1) + ' must start');
        P.ea36Sp.iews.t = 1 / 120; stepEa36Specials(w, P, 1 / 60);
      }
      if (startIews(w) || getIewsReadyCount(w, P) !== 0) throw new Error('a 4th IEWS without cooldown must be refused');
    });

    // 4b-23) EA-36 4AAM: 추적 6기 → 서로 다른 4기에 1발씩 4발 / 추적 2기 → 2발 발사·2발 보존 / 표적 없음 거부 / 19초/발 순차 재충전 / 항상 AIM-120D · 일반 재고 미소모
    tryRun('EA-36 4AAM (4 distinct targets / fewer targets keep rounds / 19 s regen / aim120d)', () => {
      const S = EA36_AAM4_SPEC;
      if (S.key !== 'aim120d' || S.mag !== 4 || S.maxTargets !== 4 || S.regenT !== 19 || Math.abs(S.regenT - (WPN.darkfire.regenT + 5)) > 1e-9) throw new Error('EA36_AAM4_SPEC values wrong');
      const inp = { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false };
      const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'ea36', mission: 1, air: true, god: true });
      const P = w.player;
      for (let i = 0; i < 400; i++) stepWorld(w, inp, 1 / 60);
      selectWeapon(w, 0); selectWeapon(w, 0);
      if (getActiveSlotWeapon(P, 0) !== '4AAM') throw new Error('slot 0 re-press must cycle to 4AAM');
      for (const x of [...w.escorts, ...w.bombers]) x.alive = false;
      P.pos = [0, 4000, -6000]; P.vel = [0, 0, 230]; P.f = [0, 0, 1]; P.u = [0, 1, 0]; P.r = [1, 0, 0];
      const foes = [];
      for (let i = 0; i < 6; i++) {
        const f = mkEscort('16', [(i - 2.5) * 1800, 4200, P.pos[2] + 20000 + i * 500], 1, [0, 0, -1]);
        f.alive = true; f.hp = f.hpMax = 9999;
        w.escorts.push(f); foes.push(f);
      }
      const track = (list) => {
        P.radar.sensor = 'RADAR'; P.radar.tracks = {}; P.radar.sttSet = [];
        for (const f of list) P.radar.tracks[f.id] = { e: f, pos: f.pos.slice(), vel: (f.vel || [0, 0, 0]).slice(), age: 0.2, tws: true };
        P.radar.tgt = list.length ? list[0].id : null;
      };
      const st0 = Object.assign({}, P.st);
      track([]);
      if (fire4aam(w) || w.missiles.some((m) => m.owner === P)) throw new Error('4AAM must refuse with NO TARGET');
      track(foes);
      const pre = getAam4Targets(w, P, 4);
      if (pre.length !== 4 || new Set(pre).size !== 4) throw new Error('4AAM target picker must return 4 distinct tracks');
      drawWorld(rctx, w); drawHud(rctx, w);
      if (!fire4aam(w)) throw new Error('4AAM salvo did not fire');
      for (let i = 0; i < 60; i++) stepEa36Specials(w, P, 1 / 60);
      const ms = w.missiles.filter((m) => m.owner === P && m.aam4);
      const A = P.ea36Sp.aam4;
      if (ms.length !== 4 || new Set(ms.map((m) => m.tgt)).size !== 4 || ms.some((m) => m.type !== 'aim120d') || A.ammo !== 0 || A.queue.length) throw new Error('4AAM must fire exactly 4 AIM-120D at 4 distinct targets: ' + ms.length + ' / ' + A.ammo);
      if (P.st.aim120 !== st0.aim120 || P.st.aim9 !== st0.aim9) throw new Error('4AAM must not consume the regular AAM stores');
      if (fire4aam(w)) throw new Error('4AAM must refuse while the bay is empty');
      // 19초/발 순차 재충전
      const rLeft = A.regenT;
      if (!(rLeft > 17.9 && rLeft <= 19)) throw new Error('4AAM regen timer must start at 19 s: ' + rLeft);
      for (let i = 0; i < Math.floor((rLeft - 0.05) * 60); i++) stepEa36Specials(w, P, 1 / 60);
      if (A.ammo !== 0) throw new Error('4AAM regenerated too early');
      for (let i = 0; i < 6; i++) stepEa36Specials(w, P, 1 / 60);
      if (A.ammo !== 1 || !(A.regenT > 18.9)) throw new Error('4AAM must regenerate one round after 19 s: ' + A.ammo + ' / ' + A.regenT);
      for (let i = 0; i < 60 * 19 + 3; i++) stepEa36Specials(w, P, 1 / 60);
      if (A.ammo !== 2) throw new Error('4AAM must regenerate one round per 19 s: ' + A.ammo);
      // 추적 2기: 2발만 발사, 2발 보존 (중복 락 없음)
      for (const m of w.missiles) if (m.owner === P) m.alive = false;
      w.missiles = w.missiles.filter((m) => m.alive);
      P.ea36Sp = null;
      getEa36SpState(P);
      track(foes.slice(0, 2));
      if (!fire4aam(w)) throw new Error('4AAM 2-target salvo did not fire');
      for (let i = 0; i < 60; i++) stepEa36Specials(w, P, 1 / 60);
      const ms2 = w.missiles.filter((m) => m.owner === P && m.aam4 && m.alive);
      if (ms2.length !== 2 || new Set(ms2.map((m) => m.tgt)).size !== 2 || P.ea36Sp.aam4.ammo !== 2) throw new Error('4AAM with 2 tracks must fire 2 and keep 2: ' + ms2.length + ' / ' + P.ea36Sp.aam4.ammo);
      drawWorld(rctx, w); drawHud(rctx, w);
    });

    // 4b-24) XFA-33A HPM 마이크로파탄 (설계 C 개정 · 발사 후 망각 + 부착형): 0번 슬롯 ARH 유도탄(WPN.hpm, 지속추진 마하 2 · 25km · pit 30km · gimbal 70°) · 탄창 2발 · 1회 조작 1발 · 소진 후 40초 재장전 ·
    //        송신기 40km(미션 1 기지 밖 거부 · 미션 5 AWACS 사용) · 레이더 항공기 표적 필수 · 발사 후 락/레이더/기수와 무관하게 표적 150m 이내 도달 시 폭발 없이 부착(12초) →
    //        엔진 정지 유지 + 초당 화상 + 발화 판정 · 아군·윙맨·미사일·지상·발사기 제외 · 기총 격추 · 8G 2초 떨쳐내기 · 채프 무효 · 피격자 경고 없음 · 원격 플레이어는 직접 피해만(약 1초 단위)
    const hpmWorld = (mission) => {
      const w0 = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'xfa33a', mission: mission, air: true, god: true, seed: 20240611 });
      for (let i = 0; i < 400; i++) stepWorld(w0, { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false }, 1 / 60);
      for (const x of [...w0.escorts, ...w0.bombers]) x.alive = false;
      return w0;
    };
    let hpmFakeId = 990000;
    // 부착 테스트용 가짜 HPM 미사일(실제 비행 없이 hpmAttach / hpmStepAttached만 구동). owner가 플레이어면 side 0
    const hpmFake = (w, owner, t, extra) => Object.assign({ id: ++hpmFakeId, owner: owner, side: owner && owner.kind === 'player' ? 0 : 1, pos: V.madd(t.pos, [120, 0, 0], 1), vel: [0, 0, 0], alive: true, type: 'hpm', w: WPN.hpm, t: 0, tgt: t, orig: t, trail: [], lost: false }, extra || {});
    const hpmTarget = (w, kind, i, pos) => {
      const codes = ['35', '22s', 'j20', '57s', 'f47', '75', '15x', '16'];
      let t;
      if (kind === 'bomber') { t = mkBomber(pos.slice(), [0, 0, 1], {}, w); w.bombers.push(t); }
      else { t = mkEscort(codes[i % codes.length], pos.slice(), 1, [0, 0, 1]); w.escorts.push(t); }
      t.alive = true; t.cred = null; t.hpMax = t.hpMax || t.hp;
      return t;
    };
    // 실제 발사 비행 시험: 표적 호위기가 마주 오는 상황에서 fireHpm으로 발사. opt.breakShooter면 발사 20프레임 뒤 발사기가 락 해제 · 레이더 OFF · 기수 120° 이탈
    const hpmTrial = (opt) => {
      const w = hpmWorld(5);
      const P = w.player;
      setSeed(opt.seed || 2024);
      const inp = { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false };
      const dir0 = P.f.slice();
      const t = mkEscort('15x', V.madd(P.pos, dir0, opt.dist || 14000), 1, V.mul(dir0, -1));
      t.alive = true; t.hpMax = t.hpMax || t.hp;
      w.escorts.push(t);
      const tv = V.mul(dir0, -250);
      let tp = t.pos.slice();
      const inject = () => { P.radar.sttSet = [t.id]; P.radar.mode = 'STT'; P.radar.tgt = t.id; P.radar.tracks[t.id] = { e: t, age: 0, tws: true, pos: t.pos.slice(), vel: t.vel.slice() }; };
      const R = { w, P, t, m: null, tv, dir0, hurtCalls: [], texts: [], pitAtLaunch: null, attachFrame: -1, goneFrame: -1, lostEver: false, flagEver: false, offHeadingDeg: 0, sensorAtAttach: null, tracksAtAttach: -1, booms: 0, offs: [], vEq: true, hpAtAttach: 0, maxAttachT: 0 };
      const _h = hurt, _call = call, _msg = msg;
      hurt = (W_, a_, amt_, src_, cred_, p_, v_) => { if (a_ === t) R.hurtCalls.push(String(src_)); return _h(W_, a_, amt_, src_, cred_, p_, v_); };
      call = (W_, s_) => { R.texts.push(String(s_)); };
      msg = (W_, s_) => { R.texts.push(String(s_)); };
      try {
        t.pos = tp.slice(); t.vel = tv.slice();
        inject();
        selectWeapon(w, 0);
        if (!fireHpm(w)) throw new Error('HPM launch refused in the flight trial: ' + R.texts.join(' | '));
        const m = w.missiles.find((x) => x.type === 'hpm');
        R.m = m;
        R.pitAtLaunch = m.pit;
        for (let i = 0; i < 60 * 60; i++) {
          if (!m.hpmAttached) { tp = V.madd(tp, tv, 1 / 60); t.pos = tp.slice(); t.vel = tv.slice(); }   // 부착 전에는 표적을 정속 직선으로 고정, 부착 뒤에는 AI가 스스로 난다
          if (opt.breakShooter && i >= 20) {
            if (i === 20) {
              const f0 = P.f, c = Math.cos(120 * Math.PI / 180), s = Math.sin(120 * Math.PI / 180);
              const nf = V.norm([f0[0] * c - f0[2] * s, 0, f0[0] * s + f0[2] * c]);
              P.f = nf; P.r = V.norm(V.cross([0, 1, 0], nf)); P.u = V.cross(nf, P.r); P.vel = V.mul(nf, Math.max(200, V.len(P.vel)));
              P.radar.sensor = 'OFF';
            }
            P.radar.sttSet = []; P.radar.tgt = null; P.radar.tracks = {}; P.radar.mode = 'RWS'; w.link = {};   // 락 해제 + 레이더 OFF + 데이터링크 정보도 끊김
          } else inject();
          stepWorld(w, inp, 1 / 60);
          if (m.lost) R.lostEver = true;
          if (!m.hpmAttached && (m.cutNow || m.hold || m.reacq || m.blind > 0)) R.flagEver = true;
          if (m.hpmAttached) {
            R.maxAttachT = Math.max(R.maxAttachT, m.hpmAttached.t);
            if (R.attachFrame < 0) {
              R.attachFrame = i;
              R.offHeadingDeg = V.angle(P.f, dir0) * 180 / Math.PI;
              R.sensorAtAttach = P.radar.sensor; R.tracksAtAttach = Object.keys(P.radar.tracks).length;
              R.hpAtAttach = t.hp;
              R.attachDist = V.dist(m.pos, t.pos);
            }
            if (m.hpmAttached.t > 1.0) R.offs.push(V.dist(m.pos, hpmFormationPos(t)));
            if (V.dist(m.vel, t.vel) > 20) R.vEq = false;   // 같은 프레임 안에서 AI가 속도를 한 번 더 바꿀 수 있어 한 프레임 분량(~2 m/s)의 여유
          }
          if (!m.alive) { R.goneFrame = i; break; }
        }
        R.booms = w.fx.filter((f) => f.type === 'boom').length;
        R.finalHp = t.hp;
      } finally { hurt = _h; call = _call; msg = _msg; }
      return R;
    };
    tryRun('XFA-33A HPM missile (spec numbers / label vs server regex / slot 0 magazine 2 + 40 s reload / transmitter + radar-target + seeker-view refusal / one press = one missile / flavor)', () => {
      const S = HPM_SPEC, H = WPN.hpm;
      if (S.mag !== 2 || S.reloadT !== 40 || S.range !== 25000 || S.launchConeDeg !== 65 || S.attachR !== 150 || S.attachT !== 12 || S.attachLerpT !== 0.2 || S.attachOff.r !== 35 || S.attachOff.u !== 12 || S.attachOff.f !== -45 || S.flameoutHoldT !== 3 || S.spoolT !== 3.5 || S.burnFracPerSec !== 0.010 || S.igniteRoll.engine !== 0.06 || S.igniteRoll.fuselage !== 0.04 || S.igniteRoll.wing !== 0.03 || S.igniteRollT !== 1 || S.engThrustMul !== 0.85 || !S.engAbLock || S.missileHp !== 70 || S.bulletHitR !== 3 || S.shakeG !== 8 || S.shakeT !== 2) throw new Error('HPM_SPEC values wrong');
      if (S.burstR != null || S.fuzeR != null || S.flameoutT != null || S.burnMaxFrac != null || S.burnMinFrac != null || S.ignite != null || S.igniteEdgeMul != null) throw new Error('HPM_SPEC must not keep the sphere-burst fields');
      if (S.spoolT !== AIR_FIRE_SPEC.extinguisherSpoolRestartSec) throw new Error('HPM spool-up must share AIR_FIRE_SPEC.extinguisherSpoolRestartSec');
      if (!H || H.seek !== 'ARH' || !H.sustain || H.sustain.cruiseMach !== 2.0 || H.sustain.tau !== 1.5 || H.sustain.maxPathM !== 25000 || H.sustain.relookT !== 1.2 || !H.tvc || H.boostT !== 3.0 || !H.slot0Special || H.dmgMul != null || H.reattackMax != null) throw new Error('WPN.hpm flags wrong');
      if (H.pit !== 30000 || !(H.pit >= S.range) || H.gimbal !== 70 || H.fov !== 70 || H.aeroGmax !== 40 || H.gmax !== 45 || H.aeroTurn !== 50 || H.chaffMul !== 0.35 || H.hpmAttachR !== 150) throw new Error('WPN.hpm FnF / agility numbers wrong: ' + JSON.stringify({ pit: H.pit, gim: H.gimbal, fov: H.fov, ag: H.aeroGmax, g: H.gmax, at: H.aeroTurn, ch: H.chaffMul, ar: H.hpmAttachR }));
      if (!(H.aeroGmax < H.gmax) || !(H.aeroTurn < H.turn) || H.massKg !== 130 || H.lb !== 320) throw new Error('WPN.hpm boost-only TVC limits / mass wrong');
      if (H.hpmBurst != null || H.proxFuzeR != null) throw new Error('WPN.hpm must not keep the burst fuze fields');
      if (Object.keys(WPN).filter((k) => WPN[k] && (WPN[k].hpmBurst || WPN[k].proxFuzeR != null || WPN[k].hpmAttachR != null)).join(',') !== 'hpm') throw new Error('only WPN.hpm may carry hpmAttachR');
      if (typeof hpmBurst !== 'undefined' || typeof hpmBurnLocalAi !== 'undefined' || typeof hpmHitPlayer !== 'undefined' || typeof hpmTargetPool !== 'undefined') throw new Error('sphere-burst functions must be removed');
      const lo = S.hitLabel.toLowerCase();
      if (S.hitLabel !== 'HPM 마이크로파 화상' || /gun|cannon|vulcan|m61|gsh|gau|mg|20mm|23mm|25mm|27mm|30mm/.test(lo) || /b61|nuke|핵/.test(lo) || /aag|ciws|sam/.test(lo)) throw new Error('HPM label must avoid the server gun / nuke regex and the hurt() air-defense filter');
      if (__AUDIT_MP_SERVER_SRC) {
        const gunTok = 'gun|cannon|vulcan|m61|gsh|gau|mg|20mm|23mm|25mm|27mm|30mm';
        const bucketTok = 'eml|rail|tls|laser|mpbm|plsl|swbm|faeb|nuke|aim|r73|r77|r27|r37|r33|pl1|pl15|pl10|mica|meteor|iris|asraam|qaam|darkfire|aam|sam|manpads|stinger|igla|vikhr|hellfire|missile|hpaa';
        if (__AUDIT_MP_SERVER_SRC.indexOf(gunTok) < 0 || __AUDIT_MP_SERVER_SRC.indexOf('qaam|darkfire|aam|sam|manpads') < 0) throw new Error('server resolveMaxWeaponDamage regex changed: re-check the HPM label');
        for (const tk of (gunTok + '|' + bucketTok).split('|')) if (lo.indexOf(tk) >= 0) throw new Error('HPM label hits server regex token: ' + tk);
      }
      if (!isHpmLabel(S.hitLabel) || isHpmLabel('AIM-120C (ARH)')) throw new Error('isHpmLabel wrong');
      if (typeof startPlayerHpm !== 'undefined' || typeof applyHpmIrradiation !== 'undefined' || typeof getHpmEmitterPos !== 'undefined' || typeof getHpmTargetHeatMax !== 'undefined' || typeof stepHpmHeatDecay !== 'undefined') throw new Error('old HPM beam functions must be removed');
      const inp = { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false };
      const w1 = hpmWorld(1);
      const P1 = w1.player;
      const ents = getSlotWeaponEntries(P1, 0);
      if (ents.map((x) => x.id).join(',') !== 'HPM' || ents[0].ammo !== 2 || !ents[0].regen) throw new Error('XFA-33A slot 0 must hold HPM x2 only: ' + JSON.stringify(ents));
      selectWeapon(w1, 0);
      if (P1.wsel !== 0 || getActiveSlotWeapon(P1, 0) !== 'HPM') throw new Error('slot 0 must select HPM');
      if (P1.hpmSp.ammo !== 2 || P1.hpmSp.reloadT !== 0) throw new Error('HPM magazine must start at 2 rounds');
      const t1 = mkEscort('15x', [0, 5000, 0], 1, [0, 0, 1]);
      t1.alive = true; t1.hpMax = t1.hpMax || t1.hp;
      w1.escorts.push(t1);
      const aim120Before = P1.st.aim120;
      const place1 = (pos, tgt) => { P1.pos = pos; t1.pos = V.madd(P1.pos, P1.f, tgt); t1.vel = V.mul(P1.f, -250); };   // 정면 접근(빔 노치 아님): 발사 직후 능동 시커가 노치 판정으로 풀리지 않게
      const inj1 = () => { P1.radar.sttSet = [t1.id]; P1.radar.mode = 'STT'; P1.radar.tgt = t1.id; P1.radar.tracks[t1.id] = { e: t1, age: 0, tws: true, pos: t1.pos.slice(), vel: t1.vel.slice() }; };
      const clr1 = () => { P1.radar.sttSet = []; P1.radar.tgt = null; P1.radar.tracks = {}; };
      const texts = [];
      const _call = call, _msg = msg;
      call = (W_, s_) => { texts.push(String(s_)); };
      msg = (W_, s_) => { texts.push(String(s_)); };
      const hpmCount = () => w1.missiles.filter((m) => m.type === 'hpm').length;
      try {
        // 1) 미션 1: 기지(원점) 45km 밖 → 송신기 거부
        place1([0, 4000, 45000], 10000); inj1();
        if (fireHpm(w1) || hpmCount() !== 0 || P1.hpmSp.ammo !== 2) throw new Error('HPM must be refused 45 km from the base (mission 1)');
        if (!texts.some((s) => s.indexOf('HPM 사용 불가') >= 0)) throw new Error('refusal outside the transmitter must tell the player why: ' + texts.join(' | '));
        drawHud(rctx, w1);
        // 2) 기지 근처 · 레이더 표적 없음 / 지상 표적만 → 거부
        place1([0, 3000, -6000], 10000); clr1();
        if (fireHpm(w1) || hpmCount() !== 0 || findPlayerHpmTarget(w1, P1)) throw new Error('HPM must be refused without a radar target');
        const gnd = { id: 880100, kind: 'sam', side: 1, alive: true, pos: V.madd(P1.pos, P1.f, 8000), vel: [0, 0, 0], hp: 100, hpMax: 100 };
        P1.radar.sttSet = []; P1.radar.mode = 'TWS'; P1.radar.tgt = gnd.id; P1.radar.tracks[gnd.id] = { e: gnd, age: 0, tws: true, pos: gnd.pos.slice(), vel: gnd.vel.slice() };
        if (fireHpm(w1) || findPlayerHpmTarget(w1, P1)) throw new Error('HPM must not accept a ground target');
        clr1();
        if (!(isHpmAirTarget(t1, w1)) || isHpmAirTarget({ kind: 'wingman', side: 0, alive: true, pos: [0, 0, 0] }, w1) || isHpmAirTarget({ kind: 'tank', side: 1, alive: true, pos: [0, 0, 0] }, w1) || isHpmAirTarget({ kind: 'escort', side: 1, alive: true, pos: [0, 0, 0], isSurface: true }, w1) || isHpmAirTarget({ kind: 'escort', side: 1, friendly: true, alive: true, pos: [0, 0, 0] }, w1)) throw new Error('HPM must target enemy aircraft only');
        // 3) 사거리 25km 초과 → 거부
        place1([0, 3000, -6000], 26000); inj1();
        if (fireHpm(w1) || hpmCount() !== 0) throw new Error('HPM must be refused beyond 25 km');
        // 3-b) 표적이 시커 시야(속도 방향 65°) 밖(뒤쪽) → 거부 · 탄 소모 없음
        place1([0, 3000, -6000], -10000); inj1();
        texts.length = 0;
        if (fireHpm(w1) || hpmCount() !== 0 || P1.hpmSp.ammo !== 2) throw new Error('HPM must be refused when the target is outside the seeker view');
        if (!texts.some((s) => s.indexOf('시커 시야') >= 0)) throw new Error('seeker-view refusal must tell the player why: ' + texts.join(' | '));
        // 4) 정상 발사: 1회 조작 = 1발 (fire() 디스패치 · 스텔스 무장창 지연 0.1초 포함), 일반 ARH 재고 미소모 · 발사 즉시 능동 시커(pit)
        place1([0, 3000, -6000], 12000); inj1();
        fire(w1);
        for (let i = 0; i < 14; i++) { inj1(); stepWorld(w1, inp, 1 / 60); }
        if (hpmCount() !== 1 || P1.hpmSp.ammo !== 1 || P1.st.aim120 !== aim120Before) throw new Error('one press must launch exactly one HPM and keep the AIM-120 stock: ' + hpmCount() + ' / ' + P1.hpmSp.ammo);
        const m1 = w1.missiles.find((m) => m.type === 'hpm');
        if (m1.owner !== P1 || m1.w !== WPN.hpm || !isHpmAirTarget(m1.orig, w1) || !(m1.orig.id in P1.radar.tracks || m1.orig === t1)) throw new Error('HPM missile must be an ARH WPN.hpm round aimed at a radar-tracked enemy aircraft: ' + (m1.owner === P1) + ' / ' + (m1.w === WPN.hpm) + ' / ' + isHpmAirTarget(m1.orig, w1) + ' / alive ' + (m1.orig && m1.orig.alive) + ' / kind ' + (m1.orig && m1.orig.kind) + ' / side ' + (m1.orig && m1.orig.side) + ' / t1 ' + (m1.orig === t1));
        if (m1.pit !== true || m1.fnf !== true || m1.tgt !== t1 || m1.orig !== t1) throw new Error('HPM must launch with the active seeker on (pit) and the target locked into the seeker');
        place1([0, 3000, -6000], 12000); inj1();
        fire(w1);
        for (let i = 0; i < 14; i++) { inj1(); stepWorld(w1, inp, 1 / 60); }
        if (hpmCount() !== 2 || P1.hpmSp.ammo !== 0 || !(P1.hpmSp.reloadT > 39.4 && P1.hpmSp.reloadT <= 40)) throw new Error('second press must empty the magazine and start the 40 s reload: ' + hpmCount() + ' / ' + P1.hpmSp.ammo + ' / ' + P1.hpmSp.reloadT);
        if (getSlotWeaponEntries(P1, 0)[0].ammo !== 0) throw new Error('slot 0 entry must show 0 rounds while reloading');
        place1([0, 3000, -6000], 12000); inj1();
        fire(w1);
        for (let i = 0; i < 14; i++) { inj1(); stepWorld(w1, inp, 1 / 60); }
        if (hpmCount() !== 2) throw new Error('HPM must not launch while reloading');
        drawHud(rctx, w1);
        // 5) 40초 재장전 후 2발 복구
        const nRl = Math.ceil(P1.hpmSp.reloadT * 60) + 2;
        for (let i = 0; i < nRl - 90; i++) stepPlayerHpm(w1, P1, 1 / 60);
        if (P1.hpmSp.ammo !== 0 || !(P1.hpmSp.reloadT > 0)) throw new Error('HPM reload must take the full 40 s');
        for (let i = 0; i < 90; i++) stepPlayerHpm(w1, P1, 1 / 60);
        if (P1.hpmSp.ammo !== 2 || P1.hpmSp.reloadT !== 0) throw new Error('HPM reload must restore both rounds: ' + P1.hpmSp.ammo + ' / ' + P1.hpmSp.reloadT);
      } finally { call = _call; msg = _msg; }
      // 6) 미션 5 (AWACS 가상 기준점): 송신기 사용 가능
      const w5 = hpmWorld(5);
      const P5 = w5.player;
      const tx5 = getCamoTransmitterStatus(w5, P5);
      if (!tx5.ok || tx5.kind !== 'AWACS') throw new Error('mission 5 must offer the virtual AWACS transmitter');
      // 7) 도감 · 모델
      const acf = AC_FLAVOR.xfa33a.join('');
      if (!AC_FLAVOR.xfa33a || AC_FLAVOR.xfa33a.length !== 5 || acf.indexOf('마이크로파탄') < 0 || acf.indexOf('12초') < 0 || acf.indexOf('800') >= 0 || /발진 패널|평판|조사/.test(acf) || acf.length < 330 || acf.length > 420 || !AC_FLAVOR.xfa33a[0].endsWith('.')) throw new Error('AC_FLAVOR.xfa33a must describe the attaching microwave missile in 5 short paragraphs (~330-420 chars): ' + acf.length);
      for (const kf of ['HPM', 'hpm', HPM_SPEC.name]) {
        const fl = WPN_FLAVOR[kf];
        const ft = fl ? fl.lines.join('') : '';
        if (!fl || fl.lines.length !== 5 || fl.title !== 'HPM' || /조사|빔/.test(ft) || ft.indexOf('800') >= 0 || ft.length < 340 || ft.length > 480) throw new Error('WPN_FLAVOR.' + kf + ' must be a 5-line missile description of ~350-450 chars: ' + ft.length);
        for (const word of ['발사 후 망각', '달라붙', '12초', '기총', '급기동', '송신기', '채프']) if (ft.indexOf(word) < 0) throw new Error('WPN_FLAVOR.' + kf + ' must mention: ' + word);
      }
      if (MODELS.xfa33a === MODELS.xfa33b) throw new Error('xfa33a model must stay a separate object');
      drawWorld(rctx, w5); drawHud(rctx, w5);
    });

    tryRun('XFA-33A HPM fire-and-forget (shooter drops the lock / radar OFF / turns 120 deg away right after launch, the missile still reaches and attaches to the target)', () => {
      const r = hpmTrial({ breakShooter: true, dist: 23000 });
      if (r.pitAtLaunch !== true) throw new Error('HPM seeker must be active from the launch frame (m.pit)');
      if (r.attachFrame < 0 || !r.m.hpmAttached && r.goneFrame < 0) throw new Error('HPM must attach to the target even though the shooter broke the track: attach frame ' + r.attachFrame + ' / texts ' + r.texts.join(' | '));
      if (r.lostEver || r.flagEver) throw new Error('HPM must never go lost / cut-off / re-acquiring because the shooter lost the radar track: lost ' + r.lostEver + ' flags ' + r.flagEver);
      if (r.sensorAtAttach !== 'OFF' || r.tracksAtAttach !== 0) throw new Error('the shooter radar must really be OFF with no tracks at the attach moment: ' + r.sensorAtAttach + ' / ' + r.tracksAtAttach);
      if (!(r.offHeadingDeg > 100)) throw new Error('the shooter nose must be turned away (>100 deg) at the attach moment: ' + r.offHeadingDeg.toFixed(0));
      if (r.maxAttachT < 11.9) throw new Error('the missile must have stayed attached for the full 12 s: ' + r.maxAttachT);
      if (!(r.attachDist <= 150 + 15)) throw new Error('attach must happen within ~150 m: ' + r.attachDist.toFixed(0));
      // 대조: 같은 상황에서 발사기가 기체를 돌리지 않은 일반 비행도 동일하게 부착 (회귀 기준)
      const c = hpmTrial({ breakShooter: false, dist: 23000 });
      if (c.attachFrame < 0) throw new Error('control flight must attach as well');
      if (Math.abs(c.attachFrame - r.attachFrame) > 90) throw new Error('breaking the track must not change the intercept timing much: ' + c.attachFrame + ' vs ' + r.attachFrame);
    });

    tryRun('XFA-33A HPM attach (within 150 m, no explosion / no normal missile damage / ~55 m formation offset glued to the target / 12 s then disappears with the ring fx / call-out + HUD text + ATT row)', () => {
      const r = hpmTrial({ breakShooter: false, seed: 2025 });
      const S = HPM_SPEC;
      if (r.attachFrame < 0) throw new Error('HPM must attach: texts ' + r.texts.join(' | '));
      if (r.hurtCalls.length !== 0) throw new Error('attach must replace normal missile damage (no hurt() on the target): ' + r.hurtCalls.join(','));
      if (r.booms !== 0) throw new Error('attach must not explode (no boom fx): ' + r.booms);
      if (!(r.attachDist <= S.attachR + 15)) throw new Error('attach distance wrong: ' + r.attachDist.toFixed(0));
      if (!r.texts.some((s) => s.indexOf('HPM ATTACHED') >= 0)) throw new Error('the shooter must get the HPM ATTACHED call-out: ' + r.texts.join(' | '));
      if (r.texts.some((s) => s.indexOf('HPM BURST') >= 0)) throw new Error('the burst call-out must be gone');
      const offSorted = r.offs.slice().sort((x, y) => x - y);
      if (!(r.offs.length > 60) || offSorted[Math.floor(offSorted.length / 2)] > 12 || offSorted[offSorted.length - 1] > 110) throw new Error('attached missile must stay glued to the formation position (median < 12 m, never > 110 m even in hard rolls): ' + offSorted[Math.floor(offSorted.length / 2)].toFixed(1) + ' / ' + offSorted[offSorted.length - 1].toFixed(1));
      if (!r.vEq) throw new Error('attached missile velocity must equal the target velocity');
      if (r.goneFrame < 0 || r.m.alive || r.w.missiles.indexOf(r.m) >= 0) throw new Error('missile must disappear after the attach time');
      if (!(r.maxAttachT >= 11.95 && r.maxAttachT <= 12.05)) throw new Error('attach must last 12 s: ' + r.maxAttachT.toFixed(3));
      if (r.w.fx.filter((f) => f.type === 'sigSnap' && f.col).length < 2) throw new Error('attach / detach must push the purple / white ring fx');
      if (!r.t.alive || !(r.finalHp < r.hpAtAttach) || r.finalHp < r.t.hpMax * 0.4) throw new Error('burn must hurt but never one-shot: ' + r.finalHp + ' / ' + r.t.hpMax);
      // 편대 오프셋 크기: 오른쪽 35 · 위 12 · 뒤 45 → 약 58m (기준축은 표적 f/r/u)
      const tt = hpmWorld(5);
      const tg = hpmTarget(tt, 'escort', 6, [tt.player.pos[0], 7000, tt.player.pos[2] + 20000]);
      tg.vel = [0, 0, 220];
      const fm = hpmFake(tt, tt.player, tg);
      const _call = call, _msg = msg; call = () => {}; msg = () => {};
      try {
        hpmAttach(tt, fm, tg);
        for (let i = 0; i < 90; i++) { tg.pos = V.madd(tg.pos, tg.vel, 1 / 60); hpmStepAttached(tt, fm, 1 / 60); }
        const off = V.sub(fm.pos, tg.pos);
        const b = hpmFormationBasis(tg);
        const loc = [V.dot(off, b.r), V.dot(off, b.u), V.dot(off, b.f)];
        if (Math.abs(loc[0] - 35) > 1.5 || Math.abs(loc[1] - 12) > 1.5 || Math.abs(loc[2] + 45) > 1.5) throw new Error('formation offset must be right 35 / up 12 / back 45: ' + loc.map((x) => x.toFixed(1)).join(','));
        const L = V.len(off);
        if (!(L > 52 && L < 64)) throw new Error('formation offset must be about 55-60 m: ' + L.toFixed(1));
        // 부드러운 수렴: 부착 직후(150 m)에서 0.2초 시간상수로 접근
        const fm2 = hpmFake(tt, tt.player, tg);
        hpmAttach(tt, fm2, tg);
        const d0 = V.dist(fm2.pos, hpmFormationPos(tg));
        for (let i = 0; i < 12; i++) { tg.pos = V.madd(tg.pos, tg.vel, 1 / 60); hpmStepAttached(tt, fm2, 1 / 60); }
        const d1 = V.dist(fm2.pos, hpmFormationPos(tg));
        if (!(d0 > 80 && d1 < d0 * 0.45 && d1 > d0 * 0.2)) throw new Error('formation convergence must follow ~0.2 s time constant: ' + d0.toFixed(0) + ' -> ' + d1.toFixed(0));
        fm.alive = false; fm2.alive = false; tg.alive = false;
      } finally { call = _call; msg = _msg; }
      // HUD: HPM 선택 중 · 부착 중 문구 + 무장 목록 ATT 상태
      const hw = hpmWorld(5);
      const HP = hw.player;
      const ht = hpmTarget(hw, 'escort', 6, [HP.pos[0], 7000, HP.pos[2] + 20000]);
      const hm = hpmFake(hw, HP, ht);
      const caps = [];
      const _txt = txt, _txtFit = txtFit;
      txt = (c_, s_) => { caps.push(String(s_)); };
      txtFit = (c_, s_) => { caps.push(String(s_)); };
      const _c2 = call, _m2 = msg; call = () => {}; msg = () => {};
      try {
        selectWeapon(hw, 0);
        drawHud(rctx, hw);
        if (caps.some((s) => s.indexOf('HPM 부착') >= 0 || s.indexOf('[ATT]') >= 0)) throw new Error('no attached-HPM HUD text before any attach');
        if (caps.some((s) => s.indexOf('반경 800') >= 0)) throw new Error('old sphere text must be gone from the HPM sight');
        hpmAttach(hw, hm, ht);
        hw.missiles.push(hm);
        for (let i = 0; i < 90; i++) hpmStepAttached(hw, hm, 1 / 60);
        caps.length = 0;
        drawHud(rctx, hw);
        if (!caps.some((s) => s.indexOf('HPM 부착 10.') >= 0 || s.indexOf('HPM 부착 11.') >= 0)) throw new Error('HUD must show the remaining attach time: ' + caps.filter((s) => s.indexOf('HPM') >= 0).join(' | '));
        if (!caps.some((s) => s.indexOf('HPM 마이크로파탄 [ATT]') >= 0)) throw new Error('weapon list must show the ATT state: ' + caps.filter((s) => s.indexOf('HPM') >= 0).join(' | '));
        selectWeapon(hw, 1);
        caps.length = 0;
        drawHud(rctx, hw);
        if (!caps.some((s) => s.indexOf('HPM 부착') >= 0)) throw new Error('the attach HUD text must show regardless of the selected weapon');
        hm.alive = false; ht.alive = false;
        caps.length = 0;
        drawHud(rctx, hw);
        if (caps.some((s) => s.indexOf('HPM 부착') >= 0 || s.indexOf('[ATT]') >= 0)) throw new Error('attach HUD text must disappear with the missile');
      } finally { txt = _txt; txtFit = _txtFit; call = _c2; msg = _m2; }
      drawWorld(rctx, r.w);
    });

    tryRun('XFA-33A HPM flameout held during the attach (AI escort speed decay + AB lock + recovery after detach / bomber / player engine cut + auto restart / remote HPM no warning no direct damage)', () => {
      const dt = 1 / 60;
      const S = HPM_SPEC;
      const mkA = () => { const a = mkEscort('16', [0, 5000, 0], 1, [0, 0, 1]); a.vel = [0, 0, 250]; a.alive = true; return a; };
      const a1 = mkA(), a2 = mkA();
      for (let i = 0; i < 600; i++) { flyAI(a1, [0, 0, 1], 250, 7, dt); flyAI(a2, [0, 0, 1], 250, 7, dt); }
      const v0 = V.len(a2.vel);
      const fw = hpmWorld(5);
      a2.hpMax = a2.hpMax || a2.hp;
      const fm = hpmFake(fw, fw.player, a2, { pos: V.madd(a2.pos, [60, 0, 0], 1) });
      const _call = call, _msg = msg; call = () => {}; msg = () => {};
      const trace = []; let vEndG = 0;
      let v5 = 0, v11 = 0, v1_11 = 0, abCut = false, abSpool = false, heatCut = null, tRec = null, spoolSeen = false, heldMin = 99, gone = -1, spoolDuringAttach = false;
      try {
        hpmAttach(fw, fm, a2);
        if (!(a2.hpmFlameoutT >= S.flameoutHoldT - 1e-6) || !a2.engThermalDmg || !a2.engThermalDmg.L || a2.engThermalDmg.L.thrustMul !== 0.85 || !a2.engThermalDmg.L.abLocked) throw new Error('attach must start the flameout and the engine thermal damage');
        const td0 = a2.engThermalDmg.L;
        for (let i = 1; i <= 60 * 45; i++) {
          flyAI(a1, [0, 0, 1], 250, 7, dt); flyAI(a2, [0, 0, 1], 250, 7, dt);
          if (fm.alive) { hpmStepAttached(fw, fm, dt); if (fm.alive) heldMin = Math.min(heldMin, a2.hpmFlameoutT); else gone = i; if (a2.hpmSpoolT > 0) spoolDuringAttach = true; }
          const tt = i * dt;
          if (tt < 11.9 && a2.ab) abCut = true;
          if (tt > 12.2 && tt < 15.5 && a2.ab) abSpool = true;
          if (a2.hpmSpoolT > 0) spoolSeen = true;
          if (i === 300) { v5 = V.len(a2.vel); heatCut = a2.heat; }
          if (i === 700) { v11 = V.len(a2.vel); v1_11 = V.len(a1.vel); }
          if (tt > 12) trace.push([tt, V.len(a2.vel)]);
        }
        const vEnd = V.len(a2.vel);
        for (const pr of trace) if (pr[1] >= 0.97 * vEnd) { tRec = pr[0]; break; }
        vEndG = vEnd;
        if (a2.engThermalDmg.L !== td0) throw new Error('engine thermal damage must be applied only once at the attach start');
      } finally { call = _call; msg = _msg; }
      if (heldMin < S.flameoutHoldT - 0.1 || spoolDuringAttach) throw new Error('the flameout must stay refreshed (>= ~3 s) for the whole attach: ' + heldMin.toFixed(2));
      if (!(v5 < v0 - 5) || !(v11 < v5) || !(v11 < 0.75 * v1_11)) throw new Error('flameout must bleed speed toward glide speed: ' + v0.toFixed(0) + ' / ' + v5.toFixed(0) + ' / ' + v11.toFixed(0) + ' vs ' + v1_11.toFixed(0));
      if (abCut || abSpool || heatCut !== 0.35) throw new Error('no afterburner during flameout and spool-up, low heat while out: ' + abCut + ' / ' + abSpool + ' / ' + heatCut);
      if (gone < 700 || gone > 725) throw new Error('missile must disappear at the 12 s mark: ' + gone);
      if (a2.hpmFlameoutT !== 0 || a2.hpmSpoolT !== 0 || !spoolSeen) throw new Error('flameout must run down after the detach and end with the 3.5 s spool-up');
      if (tRec == null || tRec > 45) throw new Error('AI must recover its speed after the detach + spool-up: ' + tRec);
      // 해제 뒤 속도는 글라이드(150 m/s)보다 크게 회복하지만, 엔진 열손상(추력 x0.85)과 화상 부위 때문에 대조군보다는 낮게 정착한다
      if (!(vEndG > v11 + 25) || !(vEndG > 0.72 * V.len(a1.vel)) || !(vEndG < V.len(a1.vel) - 5)) throw new Error('recovered AI speed must be above the glide speed and below the undamaged control: ' + vEndG.toFixed(0) + ' vs ' + V.len(a1.vel).toFixed(0));
      // 폭격기: 정속 비행이므로 속도 배율이 최저 0.5까지 줄었다가 해제 뒤 스풀업 중 복귀
      const bw = hpmWorld(5);
      if (!bw.fwd) bw.fwd = [0, 0, 1];
      const b = mkBomber([bw.player.pos[0], 6000, bw.player.pos[2] + 60000], [0, 0, 1], {}, bw); b.alive = true; bw.bombers.push(b);
      const hs = (u) => Math.hypot(u.vel[0], u.vel[2]);
      for (let i = 0; i < 120; i++) aiBomber(bw, b, dt);
      const sp0 = hs(b);
      const bm = hpmFake(bw, bw.player, b, { pos: V.madd(b.pos, [60, 0, 0], 1) });
      const _c3 = call, _m3 = msg; call = () => {}; msg = () => {};
      let sp12 = 0;
      try {
        hpmAttach(bw, bm, b);
        for (let i = 1; i <= 60 * 12; i++) { aiBomber(bw, b, dt); if (bm.alive) hpmStepAttached(bw, bm, dt); if (i === 700) sp12 = hs(b); }
      } finally { call = _c3; msg = _m3; }
      if (!(sp12 < 0.56 * sp0 && sp12 > 0.44 * sp0)) throw new Error('bomber must slow to ~50% while the HPM is attached: ' + sp0.toFixed(0) + ' / ' + sp12.toFixed(0));
      // 해제 뒤에는 회복하지만 열손상(추력 x0.85)과 화상 부위가 남아 원래 속도보다 느리다 (호위기와 같은 규칙)
      for (let i = 0; i < 60 * 30; i++) aiBomber(bw, b, dt);
      if (!(hs(b) > sp12 + 25 && hs(b) < sp0 - 5) || b.hpmSpoolT !== 0) throw new Error('bomber must recover after the detach but stay slower than before: ' + sp12.toFixed(0) + ' / ' + hs(b).toFixed(0) + ' / ' + sp0.toFixed(0));
      b.alive = false;
      // 플레이어(적 HPM이 복제되어 부착): 직접 피해 없이 엔진 정지 → 12초 부착 동안 유지 → 해제 뒤 자동 재시동(스풀업 3.5초) · AB 해제 · 열손상 · 경고 없음
      const pw = hpmWorld(1);
      const PP = pw.player;
      PP.pos = [0, 3000, -6000];
      PP.abToggle = true; PP.thr = 1.0;
      const rOwner = { id: 880301, kind: 'escort', side: 1, alive: true, isRemotePlayer: true, pos: [0, 3000, 8000], vel: [0, 0, -250], hp: 100, hpMax: 100 };
      const rm = hpmFake(pw, rOwner, PP, { _fromRemote: true, pos: V.madd(PP.pos, [0, 1, 0], 120) });
      pw.missiles.push(rm);
      const hpP = PP.hp;
      const _h = hurt; let hurtN = 0;
      hurt = () => { hurtN++; };
      const ptexts = [];
      const _c4 = call, _m4 = msg;
      call = (W_, s_) => { ptexts.push(String(s_)); };
      msg = (W_, s_) => { ptexts.push(String(s_)); };
      try {
        hpmAttach(pw, rm, PP);
        if (hurtN !== 0 || PP.hp !== hpP) throw new Error('remote HPM must not apply damage on the victim client (the shooter claims it)');
        if (!PP.engFuelCut.L || !PP.engFuelCut.R || !(PP.hpmFlameoutT >= S.flameoutHoldT - 1e-6) || !PP.engThermalDmg.L || PP.engThermalDmg.L.thrustMul !== 0.85) throw new Error('player engines must be cut with thermal damage');
        const inp2 = { pitch: 0, roll: 0, yaw: 0, thr: 1.0, brake: false, gun: false };
        let cutAlways = true, abOff = true, tGone = -1;
        for (let i = 1; i <= 60 * 12 + 30; i++) {
          PP.pos[1] = Math.max(PP.pos[1], 2500);
          stepWorld(pw, inp2, dt);
          if (rm.alive) { if (!PP.engFuelCut.L || !PP.engFuelCut.R) cutAlways = false; if (PP.abToggle) abOff = false; }
          else if (tGone < 0) tGone = i;
        }
        if (!cutAlways || !abOff) throw new Error('player engines must stay cut and the afterburner must drop for the whole attach: ' + cutAlways + ' / ' + abOff);
        if (tGone < 700 || tGone > 730) throw new Error('remote missile must detach at 12 s: ' + tGone);
        if (hurtN !== 0) throw new Error('the victim client must not call hurt() for the HPM: ' + hurtN);
        if (ptexts.some((s) => /HPM|HIT BY|INCOMING|MISSILE|ATTACH/.test(s))) throw new Error('no HPM warning for the victim: ' + ptexts.join(' | '));
        let restartSeen = false;
        for (let i = 1; i <= 60 * 5; i++) { PP.pos[1] = Math.max(PP.pos[1], 2500); stepWorld(pw, inp2, dt); if (!PP.engFuelCut.L && !PP.engFuelCut.R && PP.engSpoolT.L > 0) restartSeen = true; }
        if (!restartSeen) throw new Error('player engines must restart (with a spool-up) after the detach');
        for (let i = 1; i <= 60 * 5; i++) { PP.pos[1] = Math.max(PP.pos[1], 2500); stepWorld(pw, inp2, dt); }
        if (PP.engSpoolT.L !== 0 || PP.engSpoolT.R !== 0 || PP.hpmCutSlots.length !== 0 || PP.hpmFlameoutT !== 0) throw new Error('spool-up must finish');
        // 매복 시험: 실제 적 호위기가 쏜 HPM이 발사 후 망각으로 플레이어에게 날아와 부착 (원격 미사일 경로: hpmArmFireAndForget → stepMissile → hpmTryAttach)
        const ew = hpmWorld(1);
        const EP = ew.player;
        EP.pos = [0, 3000, -6000];
        const en = mkEscort('15x', V.madd(EP.pos, [0, 0, 1], 7000), 1, [0, 0, -1]);
        en.alive = true; en.vel = [0, 0, -200]; en.isRemotePlayer = true;   // 멀티 원격 슈터 취급 (테스트 휴전 규칙 우회)
        ew.escorts.push(en);
        const em = launch(ew, en, 'hpm', EP);
        if (!em || !em.alive) throw new Error('enemy HPM launch must produce a live missile');
        em._fromRemote = true;
        hpmArmFireAndForget(em, EP);
        let att2 = -1;
        for (let i = 1; i <= 60 * 30 && em.alive; i++) {
          EP.pos[1] = Math.max(EP.pos[1], 2500);
          en.pos = V.madd(EP.pos, [0, 0, 1], 7000); en.vel = [0, 0, -200];
          stepWorld(ew, inp2, dt);
          if (em.hpmAttached && att2 < 0) att2 = i;
          if (att2 >= 0 && i > att2 + 60) break;
        }
        if (att2 < 0 || em.hpmAttached.tgt !== EP || !EP.engFuelCut.L) throw new Error('an enemy HPM must attach to the player and cut the engines: ' + att2);
        em.alive = false;
      } finally { hurt = _h; call = _c4; msg = _m4; }
      drawWorld(rctx, pw); drawHud(rctx, pw);
    });

    tryRun('XFA-33A HPM burn over time (never one-shot / ~1.0 %/s per part scaled by real dt / cockpit + computer untouched / ignition rolls 6-4-3 % per second / 12 s total ~25-30 % of hp)', () => {
      const w = hpmWorld(5);
      const P = w.player;
      const S = HPM_SPEC;
      const C0 = [P.pos[0], 7000, P.pos[2] + 30000];
      const _call = call, _msg = msg, _h = hurt;
      let hurtN = 0;
      call = () => {}; msg = () => {}; hurt = () => { hurtN++; };
      try {
        // 1) 부위별 화상률: 0.9초 뒤(첫 발화 판정 전) 엔진 · 동체 · 주익 ~0.75% (0.25초 틱 3회) · 조종석 · 컴퓨터 0 · 열손상 1회
        for (const kind of ['escort', 'bomber']) {
          for (const dtX of [1 / 60, 1 / 30]) {
            const t = hpmTarget(w, kind, 6, C0);
            t.vel = [0, 0, 0];
            const m = hpmFake(w, P, t);
            hpmAttach(w, m, t);
            const nF = Math.round(0.9 / dtX);
            for (let f = 0; f < nF; f++) hpmStepAttached(w, m, dtX);
            for (const k of ['engL', 'engR', 'fuselage', 'wingL', 'wingR', 'radome']) {
              if (k === 'radome' && t.subsys[k].dead && t.subsys[k].ratio >= 0.999) continue;   // 일부 폭격기 기체는 레이돔이 처음부터 dead인 사양으로 무작위 생성된다
              const rr = t.subsys[k].ratio;
              if (!(rr > 0.006 && rr < 0.0095)) throw new Error(kind + ' part ' + k + ' burn after 0.9 s must be ~0.75-0.8% at dt ' + dtX.toFixed(3) + ': ' + rr.toFixed(4));
            }
            if (t.subsys.cockpit.ratio !== 0 || t.subsys.computer.ratio !== 0) throw new Error('the attach must not damage the cockpit / computer directly');
            if (!t.alive || t.hp < t.hpMax * 0.97) throw new Error('0.9 s of attach must not hurt much: ' + t.hp + ' / ' + t.hpMax);
            if (!t.cred || t.cred.by !== 'player' || t.cred.type !== 'hpm') throw new Error('victims must credit the player (hpm)');
            m.alive = false; t.alive = false;
          }
        }
        if (hurtN !== 0) throw new Error('local AI targets take per-part burn damage (no hurt() route): ' + hurtN);
        // 2) 발화 판정: 1초에 한 번 · 엔진 6% / 동체 4% / 주익 3% (이미 불타는 부위는 건너뜀)
        setSeed(8128);
        const N = 600;
        const cnt = { eng: 0, fus: 0, wing: 0, other: 0 };
        for (let i = 0; i < N; i++) {
          const t = hpmTarget(w, 'escort', 6, C0);
          t.vel = [0, 0, 0];
          const m = hpmFake(w, P, t);
          hpmAttach(w, m, t);
          for (let f = 0; f < 63; f++) hpmStepAttached(w, m, 1 / 60);
          const fi = t.subsys.fires || {};
          const on = (k) => !!(fi[k] && fi[k].active);
          cnt.eng += (on('engL') ? 1 : 0) + (on('engR') ? 1 : 0);
          cnt.fus += on('fuselage') ? 1 : 0;
          cnt.wing += (on('wingL') ? 1 : 0) + (on('wingR') ? 1 : 0);
          cnt.other += (on('radome') ? 1 : 0) + (on('cockpit') ? 1 : 0) + (on('computer') ? 1 : 0);
          if (!t.alive) throw new Error('one second of attach must not kill');
          m.alive = false; t.alive = false;
        }
        const re = cnt.eng / (2 * N), rf = cnt.fus / N, rw = cnt.wing / (2 * N);
        if (Math.abs(re - S.igniteRoll.engine) > 0.03 || Math.abs(rf - S.igniteRoll.fuselage) > 0.025 || Math.abs(rw - S.igniteRoll.wing) > 0.025 || cnt.other !== 0) throw new Error('first-second ignition rates must be ~6/4/3%: ' + re.toFixed(3) + ' / ' + rf.toFixed(3) + ' / ' + rw.toFixed(3) + ' other ' + cnt.other);
        // 3) 총 손실: 12초(자연 소화 포함, 화재는 부착 중 판정만 · 부착 종료 시점의 손실) — 평균 25~30% 안팎 · 즉사 없음 · 4초 / 8초 중간값
        setSeed(4401);
        const rep = {};
        for (const kind of ['escort', 'bomber']) {
          const loss = { 4: [], 8: [], 12: [] };
          const NN = 200;
          let killed = 0;
          for (let n = 0; n < NN; n++) {
            const t = hpmTarget(w, kind, n, C0);
            t.vel = [0, 0, 0];
            const m = hpmFake(w, P, t);
            hpmAttach(w, m, t);
            for (let f = 1; f <= 720 && t.alive && m.alive; f++) {
              hpmStepAttached(w, m, 1 / 60);
              stepAircraftFires(w, t, 1 / 60, false);
              if (f === 240) loss[4].push(1 - t.hp / t.hpMax);
              if (f === 480) loss[8].push(1 - t.hp / t.hpMax);
              if (f === 720) loss[12].push(1 - t.hp / t.hpMax);
            }
            if (!t.alive) { killed++; for (const kk of [4, 8, 12]) if (loss[kk].length < n + 1) loss[kk].push(1); }
            m.alive = false; t.alive = false;
          }
          const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
          const p90 = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length * 0.9)];
          const m4 = mean(loss[4]), m8 = mean(loss[8]), m12 = mean(loss[12]);
          rep[kind] = { m4, m8, m12, p90: p90(loss[12]), killed };
          if (killed > 0) throw new Error(kind + ': a fresh aircraft must never be killed by one 12 s attach: ' + killed);
          if (!(m4 > 0.035 && m4 < 0.09) || !(m8 > 0.11 && m8 < 0.20) || !(m12 > 0.22 && m12 < 0.31)) throw new Error(kind + ' mean hp loss at 4/8/12 s must be ~5/15/27%: ' + m4.toFixed(3) + ' / ' + m8.toFixed(3) + ' / ' + m12.toFixed(3));
          if (p90(loss[12]) > 0.55) throw new Error(kind + ' p90 loss at 12 s must stay below 55%: ' + p90(loss[12]).toFixed(3));
        }
      } finally { call = _call; msg = _msg; hurt = _h; }
    });

    tryRun('XFA-33A HPM exclusions (friendly / wingman / missile / ground / shooter / lost seeker / chaff-seduced / dead target never attach and take no damage; contact without attach never deals normal missile damage)', () => {
      const w = hpmWorld(5);
      const P = w.player;
      const C0 = [P.pos[0], 7000, P.pos[2] + 30000];
      const at = (dx, dy, dz) => [C0[0] + dx, C0[1] + dy, C0[2] + dz];
      const mkE = (extra) => { const e = mkEscort('15x', at(0, 0, 0), 1, [0, 0, 1]); e.alive = true; e.hpMax = e.hpMax || e.hp; Object.assign(e, extra || {}); w.escorts.push(e); return e; };
      const En = mkE(), Fr = mkE({ friendly: true });
      const Wg = { id: 880201, kind: 'wingman', side: 0, alive: true, pos: at(60, 0, 0), vel: [0, 0, 200], hp: 100, hpMax: 100 };
      const Gd = { id: 880202, kind: 'tank', side: 1, alive: true, pos: at(0, -30, 100), vel: [0, 0, 0], hp: 100, hpMax: 100 };
      const Ms = { id: 880203, kind: 'missile', side: 1, alive: true, pos: at(30, 0, 0), vel: [0, 0, 300], hp: 50, hpMax: 50 };
      const Ch = { id: 880204, type: 'chaff', alive: true, pos: at(20, 0, 0), vel: [0, 0, 0], t: 0, life: 6 };
      const hurtCalls = [];
      const _call = call, _msg = msg, _h = hurt;
      call = () => {}; msg = () => {}; hurt = (W_, a_) => { hurtCalls.push(a_.id); };
      try {
        const tryOne = (tgt, pool, mExtra) => { const m = hpmFake(w, P, En, Object.assign({ pos: V.madd(tgt.pos, [10, 0, 0], 1), tgt: tgt, orig: tgt }, mExtra || {})); return { m, ok: hpmTryAttach(w, m, pool) }; };
        if (!tryOne(En, [En]).ok) throw new Error('control: an enemy aircraft inside 150 m in the pool must attach');
        w.hpmAtt.forEach((x) => { x.alive = false; });
        const cases = [
          ['friendly escort', tryOne(Fr, [Fr])], ['wingman', tryOne(Wg, [Wg])], ['missile', tryOne(Ms, [Ms])], ['ground', tryOne(Gd, [Gd])],
          ['shooter', tryOne(P, [P])], ['chaff', tryOne(Ch, [Ch, En])], ['not in the enemy pool', tryOne(En, [Fr])], ['lost seeker', tryOne(En, [En], { lost: true })],
        ];
        for (const [nm, c] of cases) if (c.ok || c.m.hpmAttached) throw new Error('HPM must not attach to: ' + nm);
        En.alive = false;
        const dead = tryOne(En, [En]);
        if (dead.ok) throw new Error('HPM must not attach to a dead target');
        En.alive = true;
        // 150m 밖: 부착 안 함
        const far = hpmFake(w, P, En, { pos: V.madd(En.pos, [0, 0, 400], 1) });
        if (hpmTryAttach(w, far, [En]) || far.hpmAttached) throw new Error('HPM must not attach beyond 150 m');
        for (const u of [Fr, Wg, Gd, Ms]) if (u.hpmFlameoutT || u.engThermalDmg || u.hp !== u.hpMax) throw new Error('excluded units must stay untouched: ' + u.kind);
        if (Fr.subsys && Fr.subsys.fuselage.ratio !== 0) throw new Error('friendly escort must not be burned');
        if (P.hpmFlameoutT || (P.engFuelCut && (P.engFuelCut.L || P.engFuelCut.R))) throw new Error('the shooter must be unaffected');
        if (hurtCalls.length) throw new Error('no hurt() for excluded targets');
        // 실제 stepMissile: 채프에 속은 HPM이 적 기체를 통과(접촉)해도 부착 · 일반 미사일 피해 없이 그냥 사라진다
        const En2 = mkE();
        En2.pos = at(0, 500, 0); En2.vel = [0, 0, 0];
        const real = launch(w, P, 'hpm', En2);
        hpmArmFireAndForget(real, En2);
        real.tgt = Ch;
        real.pos = V.madd(En2.pos, [0, 0, -9], 1); real.vel = [0, 0, 600];
        Ch.pos = V.madd(En2.pos, [0, 0, 300], 1);
        const hpB = En2.hp;
        stepMissile(w, real, 1 / 60);
        if (real.alive || real.hpmAttached || En2.hp !== hpB || hurtCalls.length) throw new Error('an HPM touching an aircraft without attaching must vanish without normal missile damage');
        // 부착 중인 미사일은 채프 · 플레어에 영향받지 않는다
        const En3 = mkE();
        En3.pos = at(0, 800, 0); En3.vel = [0, 0, 0];
        const am = hpmFake(w, P, En3);
        hpmAttach(w, am, En3);
        w.missiles.push(am);
        for (let i = 0; i < 300; i++) {
          if (i % 30 === 0) { w.decoys.push({ type: 'chaff', alive: true, pos: V.madd(am.pos, [0, 0, 3], 1), vel: [0, 0, 0], t: 0, life: 6, heat: 0 }); w.decoys.push({ type: 'flare', alive: true, pos: V.madd(am.pos, [0, 0, -3], 1), vel: [0, 0, 0], t: 0, life: 6, heat: 3 }); }
          stepMissile(w, am, 1 / 60);
        }
        if (!am.alive || !am.hpmAttached || am.tgt !== En3 || am.lost || !(En3.hpmFlameoutT > 2.9)) throw new Error('chaff / flares must do nothing once the HPM is attached');
        // 표적이 죽으면 미사일도 사라진다 (피해 호출 없음)
        En3.alive = false;
        stepMissile(w, am, 1 / 60);
        if (am.alive) throw new Error('the attached missile must disappear when the target dies');
        // 노치 · 채프 뒤 자체 시커 재탐색: HPM은 가까운 윙맨 · 아군 표시 기체를 건너뛰고 적 기체만 포착, 일반 ARH(AIM-120 스텁)는 기존대로 가장 가까운 기체를 포착
        {
          const sk = mkE(); sk.pos = at(0, 900, 4000); sk.vel = [0, 0, -200];
          const wm2 = { id: 880205, kind: 'wingman', side: 0, alive: true, pos: at(0, 900, 1500), vel: [0, 0, 200], hp: 100, hpMax: 100 };
          const fr2 = mkE({ friendly: true }); fr2.pos = at(0, 900, 2500); fr2.vel = [0, 0, 200];
          w.wingmen.push(wm2);
          const cone = 70 * Math.PI / 180;
          const mh = { owner: P, side: 0, w: WPN.hpm, pos: at(0, 900, 0), vel: [0, 0, 600] };
          const ma = { owner: P, side: 0, w: WPN.aim120, pos: at(0, 900, 0), vel: [0, 0, 600] };
          const fh = findNearestRadarSeekerTarget(w, mh, [0, 0, 1], 30000, cone), fa = findNearestRadarSeekerTarget(w, ma, [0, 0, 1], 30000, cone);
          if (fh !== sk) throw new Error('HPM re-acquisition must skip wingmen / friendly aircraft and take the enemy: ' + (fh && (fh.kind + '/' + fh.id)));
          if (fa !== wm2) throw new Error('a normal ARH keeps taking the nearest aircraft of either side: ' + (fa && (fa.kind + '/' + fa.id)));
          w.wingmen.splice(w.wingmen.indexOf(wm2), 1); sk.alive = false; fr2.alive = false;
        }
        for (const e of [En, Fr, En2, En3]) e.alive = false;
      } finally { call = _call; msg = _msg; hurt = _h; }
    });

    tryRun('XFA-33A HPM counterplay (gun bullets of either side shoot the attached missile down / 8 G for a cumulative 2 s shakes it off / softer or shorter maneuvers do not)', () => {
      const w = hpmWorld(5);
      const P = w.player;
      const S = HPM_SPEC;
      const dt = 1 / 60;
      const C0 = [P.pos[0], 7000, P.pos[2] + 30000];
      const texts = [];
      const _call = call, _msg = msg;
      call = (W_, s_) => { texts.push(String(s_)); };
      msg = (W_, s_) => { texts.push(String(s_)); };
      try {
        // 1) 기총: 아군(side 0) · 적(side 1) 탄 모두 맞으면 HP 감소, 빗나가면 그대로. b.dmg 6 → 피해 21 → 4발 격추
        for (const side of [0, 1]) {
          const t = hpmTarget(w, 'escort', 6, C0);
          t.vel = [0, 0, 0];
          const m = hpmFake(w, P, t);
          hpmAttach(w, m, t);
          w.missiles.push(m);
          for (let i = 0; i < 120; i++) hpmStepAttached(w, m, dt);
          const shoot = (off) => {
            const b = { pos: V.madd(m.pos, [off, 0, -7], 1), vel: [0, 0, 900], t: 0, side, dmg: 6, alive: true };
            w.bullets.push(b);
            stepBullet(w, b, dt);
            return b;
          };
          const miss = shoot(12);
          if (!miss.alive || m.hp !== S.missileHp) throw new Error('a bullet 12 m off must miss the attached missile');
          const h1 = shoot(0);
          if (h1.alive || !(m.hp < S.missileHp) || !m.alive) throw new Error('a bullet through the attached missile must hit it (side ' + side + '): hp ' + m.hp);
          let shots = 1;
          while (m.alive && shots < 12) { shoot(0); shots++; }
          if (m.alive || shots !== 4) throw new Error('4 bullets of dmg 6 (x3.5 = 21 each) must shoot the 70 hp missile down: ' + shots);
          if (w.fx.filter((f) => f.type === 'boom').length < 1) throw new Error('shot-down missile must show a boom');
          t.alive = false;
        }
        if (!texts.some((s) => s.indexOf('HPM 격추됨') >= 0)) throw new Error('the shooter must be told that the attached HPM was shot down');
        // 2) 떨쳐내기: AI 표적이 수평 선회 G(비력 부하)로 기동. 8.5G 선회 → 약 2초 뒤 이탈, 7G는 12초 내내 유지, 1.5초 8.5G는 유지, 1.5 + 1.0초 누적은 이탈
        const shakeRun = (gc, pattern, secs, owner) => {
          const t = hpmTarget(w, 'escort', 6, C0);
          t.vel = [0, 0, 250];
          const m = hpmFake(w, owner || P, t);
          hpmAttach(w, m, t);
          let th = 0, tGone = -1;
          for (let f = 0; f < secs * 60 && m.alive; f++) {
            const hard = pattern(f * dt);
            th += (hard ? (gc * G0) / 250 : 0) * dt;
            t.vel = [Math.sin(th) * 250, 0, Math.cos(th) * 250];
            t.pos = V.madd(t.pos, t.vel, dt);
            t.f = V.norm(t.vel); t.r = V.norm(V.cross([0, 1, 0], t.f)); t.u = V.cross(t.f, t.r);
            hpmStepAttached(w, m, dt);
            if (!m.alive && tGone < 0) tGone = f * dt;
          }
          const res = { alive: m.alive, tGone, gSm: m.hpmAttached ? m.hpmAttached.gSm : null, shakeT: m.hpmAttached ? m.hpmAttached.shakeT : null };
          m.alive = false; t.alive = false;
          return res;
        };
        const hardAlways = shakeRun(8.5, () => true, 12);
        if (hardAlways.alive || !(hardAlways.tGone > 1.9 && hardAlways.tGone < 2.5)) throw new Error('a sustained 8+ G maneuver must shake the missile off after ~2 s: ' + JSON.stringify(hardAlways));
        if (!texts.some((s) => s.indexOf('HPM 이탈') >= 0)) throw new Error('the shooter must be told that the missile was shaken off');
        const soft = shakeRun(6.9, () => true, 12);
        if (!soft.alive && soft.tGone < 11.9) throw new Error('a 7 G maneuver must not shake the missile off: ' + JSON.stringify(soft));
        const shortHard = shakeRun(8.5, (tt) => tt < 1.5, 12);
        if (shortHard.shakeT > 1.7 || (!shortHard.alive && shortHard.tGone < 11.9)) throw new Error('1.5 s of 8.5 G must not shake it off: ' + JSON.stringify(shortHard));
        const cumul = shakeRun(8.5, (tt) => tt < 1.5 || (tt >= 3 && tt < 4.5), 12);
        if (cumul.alive || !(cumul.tGone > 3.3 && cumul.tGone < 4.5)) throw new Error('the 2 s must be cumulative, not consecutive: ' + JSON.stringify(cumul));
        // 3) 플레이어 표적(원격 HPM): P.G가 8 이상이면 같은 규칙으로 떨어진다
        const pw = hpmWorld(1);
        const PP = pw.player;
        PP.pos = [0, 3000, -6000];
        const rOwner = { id: 880601, kind: 'escort', side: 1, alive: true, isRemotePlayer: true, pos: [0, 3000, 8000], vel: [0, 0, -250], hp: 100, hpMax: 100 };
        const rm = hpmFake(pw, rOwner, PP, { _fromRemote: true });
        hpmAttach(pw, rm, PP);
        let tGoneP = -1;
        for (let f = 1; f <= 60 * 4 && rm.alive; f++) { PP.G = 9; hpmStepAttached(pw, rm, dt); if (!rm.alive) tGoneP = f * dt; }
        if (rm.alive || !(tGoneP > 1.9 && tGoneP < 2.5)) throw new Error('the player victim must shake it off with P.G >= 8 for 2 s: ' + tGoneP);
        if (texts.some((s) => /HIT BY|경고|WARNING/.test(s))) throw new Error('no victim warning text: ' + texts.join(' | '));
      } finally { call = _call; msg = _msg; }
    });

    tryRun('XFA-33A HPM multiplayer targets (remote player / server escort / special unit: direct hit claim about once per second, no local heat or flameout / same-team excluded)', () => {
      const w = hpmWorld(5);
      const P = w.player;
      const S = HPM_SPEC;
      const C0 = [P.pos[0], 7000, P.pos[2] + 30000];
      const at = (dx, dy, dz) => [C0[0] + dx, C0[1] + dy, C0[2] + dz];
      w.mpTeam = 'BLUE';
      const rp = { id: 880401, kind: 'escort', side: 1, alive: true, isRemotePlayer: true, peerId: 'X', pos: at(100, 0, 0), vel: [0, 0, 200], hp: 100, hpMax: 100 };
      const se = { id: 880402, kind: 'escort', side: 1, alive: true, mpEscortId: 'E1', mpEscortTeam: 'RED', pos: at(0, 0, 300), vel: [0, 0, 200], hp: 195, hpMax: 195 };
      const sm = { id: 880403, kind: 'escort', side: 1, alive: true, mpEscortId: 'E2', mpEscortTeam: 'BLUE', pos: at(0, 0, -100), vel: [0, 0, 200], hp: 195, hpMax: 195 };
      const sp = { id: 880404, kind: 'escort', side: 1, alive: true, isAdfx02: true, pos: at(0, 300, 0), vel: [0, 0, 200], hp: 400, hpMax: 400 };
      w.escorts.push(rp, se, sm, sp);
      const calls = [];
      const _h = hurt;
      hurt = (W_, a_, amt_, src_, cred_) => { calls.push({ id: a_.id, amt: amt_, src: src_, by: cred_ && cred_.by }); };
      const _call = call, _msg = msg;
      call = () => {}; msg = () => {};
      try {
        const pool = [rp, se, sm, sp];
        const fakes = {};
        for (const u of [rp, se, sm, sp]) { const m = hpmFake(w, P, u); fakes[u.id] = m; if (hpmTryAttach(w, m, pool)) { /* attached */ } }
        if (fakes[880403].hpmAttached) throw new Error('same-team server escorts must be excluded');
        for (const id of [880401, 880402, 880404]) if (!fakes[id].hpmAttached) throw new Error('remote players / server escorts / special units must accept the attach: ' + id);
        // 3.5초 동안 부착 → 각 표적이 약 1초마다 hurt() 한 번 (프레임마다 호출 금지)
        for (let i = 0; i < 210; i++) for (const id of [880401, 880402, 880404]) hpmStepAttached(w, fakes[id], 1 / 60);
        for (const id of [880401, 880402, 880404]) hpmDetach(w, fakes[id], 'time');
        for (const id of [880401, 880402, 880404]) {
          const cs = calls.filter((c) => c.id === id);
          const mx = id === 880401 ? 100 : id === 880402 ? 195 : 400;
          const frac = id === 880404 ? 0.5 : 1;
          const exp = mx * S.burnFracPerSec * 3.5 * frac;
          const tot = cs.reduce((a, c) => a + c.amt, 0);
          if (cs.length < 3 || cs.length > 5) throw new Error('direct damage must be aggregated to ~1 hurt() per second: ' + id + ' x' + cs.length);
          if (cs.some((c) => c.src !== S.hitLabel || c.by !== 'player' || !(c.amt > 0 && c.amt < 220))) throw new Error('every claim must carry the HPM label / player credit / small amount: ' + JSON.stringify(cs));
          if (Math.abs(tot - exp) > Math.max(0.6, exp * 0.12)) throw new Error('total direct damage must be hpMax x 1 %/s x seconds (special units half): ' + id + ' ' + tot.toFixed(2) + ' vs ' + exp.toFixed(2));
        }
        if (calls.some((c) => c.id === 880403)) throw new Error('same-team server escorts must be excluded');
        for (const u of [rp, se, sm, sp]) if (u.hpmFlameoutT || u.engThermalDmg || u.subsys) throw new Error('remote / server-managed / special units must not receive local heat or flameout');
      } finally { hurt = _h; call = _call; msg = _msg; }
      rp.alive = false; se.alive = false; sm.alive = false; sp.alive = false; w.mpTeam = null;
    });

    // 4b-IR) IR 시커 모드 (MAN / HOLD 락 유지 / SCAN 전방 탐색): O 키 순환 · 케이지드 거부 · 락 유지 · 각속도 한계 · 해제 조건 · dwell · SCAN 획득 · HPAA/R-27ET · HUD · AI 불변
    tryRun('IR seeker modes: cycle / caged refusal / HOLD latch + release rules / rate limit / dwell / SCAN / HPAA / R-27ET / HUD / AI untouched', () => {
      const fails = [];
      const ok = (n, c, extra) => { if (!c) fails.push(n + (extra ? ' [' + extra + ']' : '')); };
      const _callIr = call, _msgIr = msg;
      call = () => {}; msg = () => {};
      try {
        ok('constants', IR_TRACK_RATE_DEG === 70 && IR_TRACK_RATE_HYST_T === 0.15 && IR_SCAN.coneDeg === 20 && IR_SCAN.sweepDegPerSec === 60 && IR_SCAN.fovDeg === IR_CONE_DEG && IR_CONE_DEG === 1.5 && AI_IR_CONE_DEG === 15);
        const mk = (acKey, wsel, slotSetup) => {
          const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: acKey || 'f16', mission: 1, air: true });
          const P = w.player;
          if (slotSetup) slotSetup(P, w);
          selectWeapon(w, wsel == null ? 1 : wsel);
          for (const x of w.escorts.concat(w.bombers)) x.alive = false;
          w.decoys = [];
          P.pos = [0, 6000, 0]; P.vel = [0, 0, 230]; P.f = [0, 0, 1]; P.u = [0, 1, 0]; P.r = [1, 0, 0]; P.seekDir = null; P.irTgt = null;
          const e = w.escorts[0]; e.alive = true; e.f = [0, 0, 1]; e.heat = 1.5;
          return { w, P, e };
        };
        const mkIris = () => mk('f16', 1, (P) => { P.slot1 = 'iris_t'; });
        const place = (S, e, offDeg, dist, vel) => {
          const a = offDeg * Math.PI / 180;
          e.pos = [S.P.pos[0] + Math.sin(a) * dist, S.P.pos[1], S.P.pos[2] + Math.cos(a) * dist];
          e.vel = vel || S.P.vel.slice();
        };
        const step = (S, n) => { for (let i = 0; i < n; i++) { S.w.t += DT; updateSeeker(S.w, S.P); } };

        // A) 모드 순환 MAN -> HOLD -> SCAN -> MAN (기본 MAN)
        { const S = mk(); const P = S.P;
          ok('A0 default MAN', P.irMode === 'MAN');
          cycleIrSeekerMode(S.w); const m1 = P.irMode;
          cycleIrSeekerMode(S.w); const m2 = P.irMode;
          cycleIrSeekerMode(S.w); const m3 = P.irMode;
          ok('A1 cycle MAN>HOLD>SCAN>MAN', m1 === 'HOLD' && m2 === 'SCAN' && m3 === 'MAN', m1 + m2 + m3);
          ok('A2 key handler cycles with IR weapon', handleIrModeKey(S.w) === 'IR' && P.irMode === 'HOLD');
          // IR 무장이 아니면(총기 선택) O 키는 레이더 센서 토글로 폴백
          selectWeapon(S.w, 3);
          const sensor0 = P.radar.sensor;
          ok('A3 non-IR weapon falls back to radar toggle', activeIrWpnKey(P) === null && handleIrModeKey(S.w) === 'RADAR' && P.irMode === 'HOLD' && P.radar.sensor !== sensor0, String(sensor0) + '>' + String(P.radar.sensor));
          // 신규 월드는 항상 MAN
          ok('A4 new world resets to MAN', mk().P.irMode === 'MAN');
        }
        // B) 영구 케이지드 시커(AIM-9B / R-3S)는 두 모드 모두 거부
        for (const key of ['aim9b', 'r3s']) {
          const S = mk('f16', 1, (P) => { P.slot1 = key; });
          const k = activeIrWpnKey(S.P);
          const rv = cycleIrSeekerMode(S.w);
          ok('B ' + key + ' refused', k === key && rv === null && S.P.irMode === 'MAN', k + ' ' + rv + ' ' + S.P.irMode);
          const hk = handleIrModeKey(S.w);
          ok('B ' + key + ' key falls back', hk === 'REFUSED' || hk === 'RADAR', String(hk));
          S.P.irMode = 'HOLD'; place(S, S.e, 0, 3000); step(S, 5);
          ok('B ' + key + ' mode forced back to MAN', S.P.irMode === 'MAN' && S.P.irLatch === null);
        }
        // C) HOLD: 1.5도 밖(10/30/60도)에서도 락 유지, MAN은 잃는다 (IRIS-T 짐벌 90도)
        for (const off of [10, 30, 60]) {
          const S = mkIris(); const P = S.P, e = S.e;
          P.irMode = 'HOLD';
          place(S, e, 0, 3000); step(S, 10);
          ok('C acquire boresight ' + off, P.irTgt === e);
          place(S, e, off, 3000); step(S, 3);
          ok('C HOLD persists ' + off, P.irTgt === e && S.w.irLock === true, 'tgt=' + (P.irTgt ? 'x' : 'null'));
          const S2 = mkIris(); S2.P.irMode = 'MAN'; place(S2, S2.e, 0, 3000); step(S2, 10); place(S2, S2.e, off, 3000); step(S2, 2);
          ok('C MAN loses ' + off, S2.P.irTgt === null);
        }
        // D) 짐벌 한계 초과 해제 (AIM-9M 짐벌 45도)
        { const S = mk(); const P = S.P, e = S.e; P.irMode = 'HOLD';
          const gl = (WPN[activeIrWpnKey(P)].hmdConeDeg || WPN[activeIrWpnKey(P)].gimbal || 80);
          place(S, e, 0, 3000); step(S, 5); place(S, e, gl - 3, 3000); step(S, 3);
          const held = P.irTgt === e;
          place(S, e, gl + 5, 3000); step(S, 3);
          ok('D gimbal exceed releases', held && P.irTgt === null && P.irLatch === null, 'gl=' + gl + ' held=' + held);
        }
        // E) 시선 각속도 한계 70deg/s (0.15초 히스테리시스)
        { const S = mk(); const P = S.P, e = S.e; P.irMode = 'HOLD';
          place(S, e, 0, 3000); step(S, 5);
          const a = 30 * Math.PI / 180;
          place(S, e, 30, 300, [P.vel[0] + Math.cos(a) * 400, 0, P.vel[2] - Math.sin(a) * 400]);
          let rel = -1;
          step(S, 1); const omega1 = P.irRateDeg;
          for (let i = 0; i < 30; i++) { step(S, 1); if (P.irTgt === null) { rel = i; break; } }
          ok('E rate release after hysteresis', rel >= 6 && rel <= 12 && omega1 > IR_TRACK_RATE_DEG, 'rel=' + rel + ' omega=' + omega1);
          ok('E lockT reset and latch cleared', P.irLockT === 0 && P.irLatch === null);
          const S3 = mk(); S3.P.irMode = 'HOLD'; place(S3, S3.e, 0, 3000); step(S3, 5); place(S3, S3.e, 30, 3000); step(S3, 3);
          S3.e.vel = [S3.P.vel[0] + 20000, 0, S3.P.vel[2]]; step(S3, 1); S3.e.vel = S3.P.vel.slice(); step(S3, 3);
          ok('E one-frame spike keeps lock', S3.P.irTgt === S3.e);
        }
        // F) 표적 사망 / 프리플레어 / 모드 해제 / 무장 전환
        { const S = mk(); const P = S.P, e = S.e; P.irMode = 'HOLD'; place(S, e, 0, 3000); step(S, 5); place(S, e, 20, 3000); step(S, 3);
          e.alive = false; step(S, 2); ok('F death releases', P.irTgt === null && P.irLatch === null && P.irLockT === 0); }
        { const S = mk(); const P = S.P, e = S.e; P.irMode = 'HOLD'; place(S, e, 0, 3000); step(S, 5); place(S, e, 20, 3000); step(S, 3);
          S.w.decoys.push({ alive: true, type: 'flare', pos: [e.pos[0] + 5, e.pos[1], e.pos[2]], vel: [0, 0, 0], heat: 8, t: 0, life: 5 });
          step(S, 2); ok('F preflare releases', P.irTgt === null && P.irLatch === null); }
        { const S = mk(); const P = S.P, e = S.e; P.irMode = 'HOLD'; place(S, e, 0, 3000); step(S, 5); place(S, e, 20, 3000); step(S, 3);
          P.irMode = 'MAN'; step(S, 2); ok('F MAN toggle off releases', P.irTgt === null && P.irLatch === null); }
        { const S = mk(); const P = S.P, e = S.e; P.irMode = 'HOLD'; place(S, e, 0, 3000); step(S, 5); place(S, e, 20, 3000); step(S, 3);
          const held = P.irTgt === e;
          selectWeapon(S.w, 3); step(S, 2);
          ok('F weapon switch releases', held && P.irTgt === null && P.irLatch === null && P.irLockT === 0);
          ok('F mode retained after switch', P.irMode === 'HOLD'); }
        // G) dwell: HOLD는 1.5도 밖에서도 irLockT가 계속 쌓여 3.2초 이상, MAN은 0, 해제하면 0으로 복귀 + 발사 시 락 시간 전달
        { const S = mkIris(); const P = S.P, e = S.e; P.irMode = 'HOLD'; place(S, e, 0, 3000); step(S, 30); place(S, e, 40, 3000); step(S, 210);
          const t1 = P.irLockT;
          const S2 = mkIris(); S2.P.irMode = 'MAN'; place(S2, S2.e, 0, 3000); step(S2, 30); place(S2, S2.e, 40, 3000); step(S2, 210);
          ok('G HOLD irLockT >= 3.2 while MAN resets', t1 >= 3.2 && S2.P.irLockT === 0, t1 + ' / ' + S2.P.irLockT);
          S.w.t = 60; const n0 = S.w.missiles.length; fire(S.w); const ml = S.w.missiles[S.w.missiles.length - 1];
          ok('G fire with latched target 40 deg off nose', S.w.missiles.length === n0 + 1 && ml.tgt === e && ml.lockT >= 2.8 && P.irLockT === 0, 'lockT=' + (ml && ml.lockT));
          const S4 = mkIris(); S4.P.irMode = 'HOLD'; place(S4, S4.e, 0, 3000); step(S4, 60); place(S4, S4.e, 95, 3000); step(S4, 2);
          ok('G release resets irLockT', S4.P.irLockT === 0 && S4.P.irTgt === null); }
        // H) SCAN: 15도 0.5초 이내 획득, 25도 미획득, 두 표적 중 오프셋이 작은 쪽, 자동 래치
        { const S = mk(); const P = S.P, e = S.e; P.irMode = 'SCAN'; place(S, e, 15, 3000);
          let n = 0; while (P.irTgt === null && n < 80) { step(S, 1); n++; }
          ok('H SCAN 15deg acquires within 0.5 s', P.irTgt === e && n <= 30 && n >= 14, 'n=' + n);
          place(S, e, 35, 3000); step(S, 3); ok('H SCAN auto-latches', P.irTgt === e && P.irLatch === e); }
        { const S = mk(); const P = S.P, e = S.e; P.irMode = 'SCAN'; place(S, e, 25, 3000); step(S, 90);
          ok('H SCAN 25deg does not acquire', P.irTgt === null && P.irScanOn === true); }
        { const S = mk(); const P = S.P, e = S.e; const e2 = S.w.bombers[0]; e2.alive = true; e2.f = [0, 0, 1]; e2.heat = 1.5; P.irMode = 'SCAN';
          place(S, e, 12, 3000); place(S, e2, 6, 4000); let n = 0; while (P.irTgt === null && n < 80) { step(S, 1); n++; }
          ok('H SCAN picks smaller offset', P.irTgt === e2, 'n=' + n); }
        { const w2 = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f35a', mission: 1, air: true });
          const P2 = w2.player; selectWeapon(w2, 1);
          for (const x of w2.escorts.concat(w2.bombers)) x.alive = false;
          P2.pos = [0, 6000, 0]; P2.vel = [0, 0, 230]; P2.f = [0, 0, 1]; P2.irMode = 'SCAN'; P2.irTgt = null;
          const e2 = w2.escorts[0]; e2.alive = true; e2.f = [0, 0, 1]; e2.heat = 1.5; e2.vel = [0, 0, 230];
          const a30 = 30 * Math.PI / 180;
          P2.seekDir = [Math.sin(a30), 0, Math.cos(a30)];
          const pl = (off) => { const q = off * Math.PI / 180; e2.pos = [Math.sin(q) * 3000, 6000, Math.cos(q) * 3000]; };
          pl(0); for (let i = 0; i < 60; i++) { w2.t += DT; updateSeeker(w2, P2); }
          ok('H HMD SCAN ignores nose when look dir is 30 deg away', hasHmdAc(P2.ac) && P2.irTgt === null && P2.irScanOn === true);
          pl(40); for (let i = 0; i < 40; i++) { w2.t += DT; updateSeeker(w2, P2); }
          ok('H HMD SCAN searches around look direction', P2.irTgt === e2); }
        // I) FA-36 0번 HPAA / 2번 R-27ET 슬롯
        { const S = mk('fa36', 0); const P = S.P, e = S.e; const k = activeIrWpnKey(P);
          place(S, e, 0, 3000); step(S, 5); ok('I HPAA slot-0 still locks', k === 'hpaa' && P.irTgt === e, String(k));
          P.irMode = 'HOLD'; place(S, e, 0, 3000); step(S, 3); place(S, e, 25, 3000); step(S, 3); ok('I HPAA hold', P.irTgt === e); }
        { const S = mk('su33', 1, (P) => { P.slot2 = 'r27et'; }); const P = S.P, e = S.e; P.wsel = 2; const k = activeIrWpnKey(P);
          ok('I su33 slot2 r27et active', k === 'r27et', String(k) + ' ' + P.slot2);
          if (k === 'r27et') { P.irMode = 'HOLD'; place(S, e, 0, 8000); step(S, 5); const l0 = P.irTgt === e; place(S, e, 20, 8000); step(S, 3); ok('I r27et boresight lock then hold', l0 && P.irTgt === e, 'l0=' + l0); } }
        // K) 래치 우선순위: 래치된 표적은 SEAM(레이더 STT) / HMD 시선 / 보어사이트보다 우선. MAN에서는 SEAM이 그대로 따라간다
        { const mkTwo = (md) => {
            const S = mkIris(); const P = S.P, e = S.e; const e2 = S.w.bombers[0]; e2.alive = true; e2.f = [0, 0, 1]; e2.heat = 1.5;
            P.irMode = md; place(S, e, 0, 3000); place(S, e2, 35, 4000); step(S, 10);
            return { S, P, e, e2 };
          };
          const sttOn = (P, t) => { P.radar.sensor = 'RADAR'; P.radar.sttSet = [t.id]; P.radar.mode = 'STT'; P.radar.tgt = t.id; P.radar.tracks[t.id] = { e: t, age: 0, tws: true, pos: t.pos.slice(), vel: t.vel.slice() }; };
          const K1 = mkTwo('HOLD');
          ok('K1 HOLD latches boresight target first', K1.P.irTgt === K1.e && K1.P.irLatch === K1.e);
          sttOn(K1.P, K1.e2); step(K1.S, 30);
          ok('K1 HOLD ignores SEAM slave to another target', K1.P.seekSlaved === true && K1.P.irTgt === K1.e && K1.P.irLatch === K1.e, 'tgt=' + (K1.P.irTgt === K1.e2 ? 'e2' : K1.P.irTgt === K1.e ? 'e' : 'null'));
          const K2 = mkTwo('MAN');
          sttOn(K2.P, K2.e2); step(K2.S, 30);
          ok('K2 MAN follows SEAM slave', K2.P.irTgt === K2.e2 && K2.P.irLatch === null);
          const K3 = mkTwo('HOLD');
          K3.P.seekDir = V.norm(V.sub(K3.e2.pos, K3.P.pos)); step(K3.S, 30);
          ok('K3 HOLD ignores HMD look at another target', K3.P.irTgt === K3.e && K3.P.irLatch === K3.e, 'tgt=' + (K3.P.irTgt === K3.e2 ? 'e2' : K3.P.irTgt === K3.e ? 'e' : 'null'));
          const K4 = mkTwo('HOLD'); sttOn(K4.P, K4.e2); step(K4.S, 5);
          cycleIrSeekerMode(K4.S.w); step(K4.S, 40);   // HOLD -> SCAN: 래치 해제 후 SEAM 슬레이브 표적으로 새로 락
          ok('K4 mode change releases latch and SEAM takes over', K4.P.irMode === 'SCAN' && K4.P.irTgt === K4.e2 && K4.P.irLatch === K4.e2);
        }
        // J) HUD / stepWorld: 모드별 예외 없음
        { const rctx = document.getElementById('c').getContext('2d');
          for (const md of ['MAN', 'HOLD', 'SCAN']) {
            const S = mk(); const P = S.P, e = S.e; P.irMode = md; place(S, e, 0, 3000); step(S, 10); place(S, e, 25, 3000); step(S, 5);
            let err = null; try { drawHud(rctx, S.w); } catch (x) { err = x.message; }
            ok('J hud ' + md + ' locked or tracking', err === null, err);
            const S3 = mk(); S3.P.irMode = md; place(S3, S3.e, 10, 3000); step(S3, 5);
            err = null; try { drawHud(rctx, S3.w); stepWorld(S3.w, 0.016); stepWorld(S3.w, 0.016); } catch (x) { err = x.message; } ok('J hud + stepWorld ' + md, err === null, err);
          } }
      } finally { call = _callIr; msg = _msgIr; }
      if (fails.length) throw new Error('IR seeker modes: ' + fails.join(' | '));
    });

    // 4b-BAL1) 밸런스 계획 1단계: F-15S/MTD 레이더 90/70km · PL-17 외부창 전용(J-35·J-20)·J-16 허용 · Gripen 인하분 GCAP 이전
    tryRun('Balance stage 1: S/MTD radar, PL-17 external only, Gripen/GCAP KP', () => {
      const rp = RADAR_PROFILE.f15smtd;
      if (rp.detRangeM !== 90000 || rp.lockRangeM !== 70000 || !(rp.detRangeM < RADAR_PROFILE.f15.detRangeM)) throw new Error('f15smtd radar must be 90/70 km and below F-15C');
      const savedAll = TECH_TREE_STATE.unlockAll; TECH_TREE_STATE.unlockAll = true;   // 미해금이면 필터가 PL-17을 PL-15로 바꾼다
      try {
      for (const k of ['j35', 'j20', 'j16']) {
        let ext = 0;
        for (const st of getPylonSchema(k, 1).stations) {
          const has = (st.options || []).some((o) => o.wpnId === 'pl17');
          if (!has) continue;
          if (st.zone !== 'external') throw new Error(k + ' PL-17 must not be offered in ' + st.zone + ' station ' + st.id);
          ext += 1;
        }
        if (ext !== 2) throw new Error(k + ' must offer PL-17 on exactly 2 external stations, got ' + ext);
      }
      } finally { TECH_TREE_STATE.unlockAll = savedAll; }
      const T = TECH_TREE_AIRCRAFT;
      if (T.gripen_c.cost !== 24 || T.gripen_e.cost !== 30 || T.gcap.cost !== 134) throw new Error('Gripen / GCAP costs wrong');
      if (T.ja37.cost + T.gripen_c.cost + T.gripen_e.cost + T.gcap.cost !== 208) throw new Error('Gripen route to GCAP must stay 208 KP');
    });

    // 4b-BAL2) PL-11: 중국 무료 기본 중거리탄. PL-12/15 미해금 기체는 PL-11로 출격, 해금하면 ARH로 복귀
    tryRun('Balance stage 2: PL-11 starter SARH fallback for China', () => {
      const node = TECH_TREE_WEAPONS.chn.find((x) => x.id === 'cn_pl11');
      if (!node || node.cost !== 0 || !node.starter) throw new Error('cn_pl11 must be a free starter');
      if (!WPN.pl11 || WPN.pl11.seek !== 'SARH' || WPN.pl11.name !== 'PL-11' || !WPN_FLAVOR.pl11) throw new Error('WPN.pl11 / flavor missing');
      const savedAll = TECH_TREE_STATE.unlockAll, savedOn = TECH_TREE_CFG.enabled, had12 = TECH_TREE_STATE.unlockedWpn.cn_pl12, had15 = TECH_TREE_STATE.unlockedWpn.cn_pl15;
      TECH_TREE_CFG.enabled = true; TECH_TREE_STATE.unlockAll = false;
      delete TECH_TREE_STATE.unlockedWpn.cn_pl12; delete TECH_TREE_STATE.unlockedWpn.cn_pl15;
      try {
        for (const k of ['j20', 'j10c', 'j16', 'j36']) {
          const st = newWorld({ difficulty: 'normal', loadout: 0, aircraft: k, mission: 1, air: true }).player.st;
          if (!(st.aim7 > 0) || st.aim120 > 0) throw new Error(k + ' without PL-12 must sortie with PL-11: aim7=' + st.aim7 + ' aim120=' + st.aim120);
        }
        TECH_TREE_STATE.unlockedWpn.cn_pl12 = true;
        const st2 = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'j20', mission: 1, air: true }).player.st;
        if (!(st2.aim120 > 0) || st2.aim7 > 0) throw new Error('j20 with PL-12 must carry ARH again');
      } finally {
        TECH_TREE_STATE.unlockAll = savedAll; TECH_TREE_CFG.enabled = savedOn;
        if (had12) TECH_TREE_STATE.unlockedWpn.cn_pl12 = had12; else delete TECH_TREE_STATE.unlockedWpn.cn_pl12;
        if (had15) TECH_TREE_STATE.unlockedWpn.cn_pl15 = had15; else delete TECH_TREE_STATE.unlockedWpn.cn_pl15;
      }
    });

    // 4b-BAL3) J-10A 신설 + J-10C 4.5세대 상향
    tryRun('Balance stage 3: J-10A added, J-10C moved to gen 4.5', () => {
      const T = TECH_TREE_AIRCRAFT;
      if (T.j10a.gen !== '4' || T.j10a.cost !== 16 || T.j10c.gen !== '4.5' || T.j10c.genIdx !== 2 || T.j10c.cost !== 30) throw new Error('J-10 tree nodes wrong');
      if (T.j10c.prereq[0] !== 'j10a' || T.j16.prereq[0] !== 'j10a' || T.j15.prereq[0] !== 'j10a') throw new Error('J-10C / J-16 / J-15 must branch from J-10A');
      const a = AIRCRAFT.j10a, c = AIRCRAFT.j10c;
      if (getNctrTier(a) !== 'SIZE' || getNctrTier(c) !== 'FAMILY') throw new Error('NCTR tiers wrong');
      if (hasHmdAc(a) || !hasHmdAc(c) || a.hasIrst || a.maxStt !== 1) throw new Error('J-10A must have no HMD / IRST and single STT');
      if (RADAR_PROFILE.j10a.gen !== 'MECH' || RADAR_PROFILE.j10a.detRangeM !== 95000) throw new Error('J-10A radar wrong');
      if (!(a.wetN < c.wetN) || !MODELS.j10a || !AC_FLAVOR.j10a || !AC_GUN_MUZZLES.j10a || ENEMY_TYPES.j10a.model !== 'j10a') throw new Error('J-10A assets missing');
      for (const st of getPylonSchema('j10a', 1).stations) for (const o of st.options) if (o.wpnId === 'pl15' || o.wpnId === 'pl17' || o.wpnId === 'pl10') throw new Error('J-10A must not offer ' + o.wpnId);
      const seen = {};
      for (const k in T) if (T[k].nation === 'chn') { const key = T[k].col + ',' + T[k].row; if (seen[key]) throw new Error('China tree overlap ' + seen[key] + ' / ' + k); seen[key] = k; }
      const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'j10a', mission: 1, air: true });
      for (let i = 0; i < 60; i++) stepWorld(w, { pitch: 0, roll: 0, yaw: 0, thr: 1 });
      drawHud(document.getElementById('c').getContext('2d'), w);
    });

    // 4b-BAL4) 레이더 조사각(좌우·상하 창) + 가동 안테나(Su-35 · Typhoon · Gripen E)
    tryRun('Balance stage 4: radar az/el windows, movable antenna (O sweep, free look, STT follow)', () => {
      const _msg = msg; msg = () => {};
      try {
        const mk = (ac) => {
          const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: ac, mission: 1, air: true });
          const P = w.player;
          for (const x of w.escorts.concat(w.bombers)) x.alive = false;
          w.decoys = [];
          P.pos = [0, 6000, 0]; P.vel = [0, 0, 230]; P.f = [0, 0, 1]; P.u = [0, 1, 0]; P.r = [1, 0, 0]; P.seekDir = null;
          const e = w.escorts[0]; e.alive = true; e.f = [0, 0, -1];
          e.ac = AIRCRAFT.su27; e.acKey = 'su27'; e.model = 'su27'; e.code = '27'; e.ace = null; e.stealthLock = 0;   // 임의 편성이 스텔스기면 탐지거리가 줄어 결과가 흔들린다
          return { w, P, e };
        };
        const place = (S, az, el) => {
          const a = az * D2R, b = el * D2R, d = 20000;
          S.e.pos = [Math.sin(a) * Math.cos(b) * d, 6000 + Math.sin(b) * d, Math.cos(a) * Math.cos(b) * d];
          S.e.vel = V.mul(V.norm(V.sub(S.e.pos, S.P.pos)), -230);   // 정면 접근 (도플러 노치 회피)
        };
        const step = (S, sec) => { for (let i = 0; i < Math.round(sec / DT); i++) stepRadar(S.w, S.P, DT); };
        const seen = (S) => { const t = S.P.radar.tracks[S.e.id]; return !!t && t.age < 1; };
        const see = (ac, az, el, ant) => { const S = mk(ac); if (ant) S.P.radar.antAz = ant; place(S, az, el); step(S, 3); return seen(S); };
        if (!see('su35', 40, 0) || see('su35', 80, 0) || !see('su35', 80, 0, 40) || see('su35', 125, 0, 60)) throw new Error('su35 movable window wrong');
        if (!see('f16', 40, 40) || see('f16', 0, 66) || see('f16', 66, 0)) throw new Error('fixed radar az/el box wrong');
        if (radarScopeAzDeg(AIRCRAFT.su35) !== 120 || radarScopeAzDeg(AIRCRAFT.gripen_e) !== 100 || radarScopeAzDeg(AIRCRAFT.ef2000) !== 100) throw new Error('scope az limits wrong');
        const S = mk('su35'); selectWeapon(S.w, 3);
        if (handleIrModeKey(S.w) !== 'SWEEP' || !S.P.radar.sweep) throw new Error('O must start the sweep');
        step(S, 0.5); const a1 = S.P.radar.antAz;
        handleIrModeKey(S.w); step(S, 1);
        if (!(Math.abs(a1 - 30) < 2) || S.P.radar.sweep || Math.abs(S.P.radar.antAz - a1) > 1e-6) throw new Error('O must stop the antenna where it is: ' + a1 + ' / ' + S.P.radar.antAz);
        S.P.seekDir = [Math.sin(45 * D2R), 0, Math.cos(45 * D2R)]; step(S, 2); S.P.seekDir = null; step(S, 1);
        if (Math.abs(S.P.radar.antAz - 45) > 1) throw new Error('antenna must follow free look and stay: ' + S.P.radar.antAz);
        const T = mk('su35'); place(T, 30, 0); step(T, 3);
        setStt(T.P.radar, [T.e.id]); T.P.radar.mode = 'STT'; T.P.radar.tgt = T.e.id;
        for (let az = 30; az <= 105; az += 3) { place(T, az, 0); step(T, 0.1); }
        T.P.seekDir = [0, 0, 1]; step(T, 2);
        if (!T.P.radar.sttSet.includes(T.e.id) || !(T.P.radar.antAz > 55)) throw new Error('STT follow must win over free look: ' + T.P.radar.antAz);
        const F = mk('f16'); selectWeapon(F.w, 3);
        if (handleIrModeKey(F.w) !== 'RADAR') throw new Error('non-movable radar: O must keep toggling the sensor');
        for (const k of ['su35', 'gripen_e', 'f16']) { const H = mk(k); place(H, 20, 0); step(H, 3); drawHud(document.getElementById('c').getContext('2d'), H.w); }
      } finally { msg = _msg; }
    });

    // 4b-BAL5) 출처 확인 조사각 표 (docs/RADAR_SCAN_ANGLES.md)
    tryRun('Balance stage 5: sourced radar scan angles', () => {
      const lim = (k) => { const L = getRadarScanLimits(AIRCRAFT[k]); return L.az + '/' + L.el + '/' + L.mech; };
      const want = { mig29smt: '85/50/0', mig29kr: '85/50/0', su27: '60/55/0', mig21: '30/18/0', mig25rb: '55/45/0', f18c: '70/60/0', harrier2p: '70/60/0',
        f4e: '60/60/0', xfv12a: '60/60/0', rafale: '70/60/0', rafale_m: '70/60/0', j10c: '60/60/0', jh7a: '60/60/0', su35: '60/60/60', su30sm2: '60/60/60', f22: '72/60/0' };
      for (const k in want) if (lim(k) !== want[k]) throw new Error(k + ' scan limits ' + lim(k) + ' != ' + want[k]);
      for (const k in RADAR_SCAN_DEG) if (!AIRCRAFT[k] || AIRCRAFT[k].noRadar) throw new Error('RADAR_SCAN_DEG has a key without radar: ' + k);
    });

    // 4b-PSV) 수동 위치탐지(F-22 큐잉 · F-35/Rafale 추정 · AI HARD+) + Su-57 측면 배열 · L밴드
    tryRun('Passive geolocation (cue / ESM / AI HARD+) and Su-57 side + L-band arrays', () => {
      const _msg = msg, _call = call, _gate = canSquadFireMissile, _cease = isTestCeasefire, savedAll = TECH_TREE_STATE.unlockAll, savedDiff = DIFF.key;
      msg = () => {}; call = () => {}; canSquadFireMissile = () => true; isTestCeasefire = () => false; TECH_TREE_STATE.unlockAll = true;
      try {
        const mk = (ac, diff) => {
          const w = newWorld({ difficulty: diff || 'normal', loadout: 0, aircraft: ac, mission: 1, air: true, god: true });
          for (let i = 0; i < 420; i++) stepWorld(w, { pitch: 0, roll: 0, yaw: 0, thr: 0.8 });
          const P = w.player;
          for (const x of w.escorts.concat(w.bombers)) x.alive = false;
          w.decoys = []; w.missiles = []; w.testNoEnemyFire = false;
          P.pos = [0, 6000, 0]; P.vel = [0, 0, 250]; P.f = [0, 0, 1]; P.u = [0, 1, 0]; P.r = [1, 0, 0]; P.seekDir = null; P.radarEmpT = 0;
          P.psv = {}; P.radar.tracks = {}; P.radar.tgt = null; P.radar.sttSet = []; P.radar.sensor = 'RADAR';
          const e = w.escorts[0];
          Object.assign(e, { alive: true, f: [0, 0, -1], ac: AIRCRAFT.su27, acKey: 'su27', model: 'su27', code: '27', ace: null, stealthLock: 0, friendly: false, cloaked: false, _psv: null, _psvSilentT: 0, _psvCd: 0 });
          e.rad = { state: 'RWS', t: 0, lost: 0 };
          return { w, P, e };
        };
        const place = (S, az, dist) => {
          const a = az * D2R;
          S.e.pos = [S.P.pos[0] + Math.sin(a) * dist, 6000, S.P.pos[2] + Math.cos(a) * dist];
          S.e.vel = V.mul(V.norm(V.sub(S.e.pos, S.P.pos)), -200);
        };
        const step = (S, sec) => { for (let i = 0; i < Math.round(sec / DT); i++) { S.w.t += DT; stepRadar(S.w, S.P, DT); stepPassiveGeo(S.w, S.P, DT); } };
        const until = (S, max) => { for (let i = 0; i < Math.round(max / DT); i++) { step(S, DT); if (passiveSolution(S.P, S.e.id)) return (i + 1) * DT; } return -1; };
        const fireNow = (S) => { const n = S.w.missiles.length; S.P.wsel = 2; S.P._bayReadyFire = true; fire(S.w); return S.w.missiles.length === n + 1 ? S.w.missiles[n] : null; };
        { const S = mk('f22'); S.P.radar.sensor = 'OFF'; place(S, 20, 40000);
          const t = until(S, 5); if (!(t > 0.9 && t < 1.2)) throw new Error('F-22 cue time ' + t);
          S.e.rad.state = 'NONE'; step(S, 3); if (!passiveSolution(S.P, S.e.id) || V.len(S.P.psv[S.e.id].errVec) !== 0) throw new Error('F-22 cue track must persist with zero error');
          cycleTarget(S.w); if (S.P.radar.tgt !== S.e.id) throw new Error('T must select the passive track');
          place(S, 0, 35000); step(S, 0.2);
          const m = fireNow(S); if (!m || !m.psv || m.dlMode !== 'PSV') throw new Error('F-22 passive ARH launch failed');
          const vel = S.e.vel.slice(); let radiatedEarly = false;
          for (let i = 0; i < 90 / DT && m.alive; i++) { S.w.t += DT; S.e.pos = V.madd(S.e.pos, vel, DT); S.e.alive = true; stepRadar(S.w, S.P, DT); stepPassiveGeo(S.w, S.P, DT); stepMissile(S.w, m, DT); if (!m.pit && m.radiating) radiatedEarly = true; }
          if (radiatedEarly || !m.pit || m.lost) throw new Error('passive missile must stay silent until pitbull and reach the target: ' + radiatedEarly + ' ' + m.pit + ' ' + m.lost); }
        { const S = mk('f22'); S.e.rad.state = 'NONE'; place(S, 0, 30000); step(S, 3); if (S.P.psv[S.e.id]) throw new Error('F-22 cue needs an emitter');
          const S2 = mk('f22'); place(S2, 100, 30000); step(S2, 3); if (passiveSolution(S2.P, S2.e.id)) throw new Error('F-22 cue must respect the radar scan'); }
        for (const k of ['f35a', 'rafale']) {
          const S = mk(k); S.P.radar.sensor = 'OFF'; place(S, 0, 50000);
          const t = until(S, 20); if (!(t > 10.5 && t < 12.5)) throw new Error(k + ' head-on ranging time ' + t);
          const e0 = V.len(S.P.psv[S.e.id].errVec) / 50000; step(S, 11); const e1 = V.len(S.P.psv[S.e.id].errVec) / 50000;
          if (!(e0 <= 0.0301 && e1 <= 0.0101)) throw new Error(k + ' range error ' + e0 + ' / ' + e1);
          const S2 = mk(k); S2.P.radar.sensor = 'OFF'; place(S2, 90, 50000); const t2 = until(S2, 20); if (!(t2 > 4.5 && t2 < 5.6)) throw new Error(k + ' beam ranging time ' + t2);
          S2.e.rad.state = 'NONE'; step(S2, 7); if (S2.P.psv[S2.e.id]) throw new Error(k + ' must drop a silent emitter');
        }
        { const S = mk('f16'); place(S, 0, 30000); step(S, 15); if (Object.keys(S.P.psv).length) throw new Error('F-16 must not have passive geolocation'); }
        const ai = (diff, radarOn) => {
          const S = mk('f16', diff); const P = S.P, e = S.e; P.radar.sensor = radarOn ? 'RADAR' : 'OFF';
          Object.assign(e, { code: '22s', model: 'f22', ac: AIRCRAFT.f22, acKey: 'f22', crippledSpin: false, fcsStall: false, mslT: 0, pos: [0, 6000, 40000], vel: [0, 0, -250], rad: { state: 'NONE', t: 0, lost: 0 } });
          e.st = e.st || {}; e.st.aim120 = 4;
          for (let i = 0; i < 20 / DT && !S.w.missiles.length; i++) stepAiPassive(S.w, DT);
          return S;
        };
        { const S = ai('hard', true); const m = S.w.missiles[0];
          if (!m || !m.psv || !(S.e._psvSilentT > 0)) throw new Error('AI F-22 must fire passively on HARD');
          S.e.rad.state = 'RWS'; S.w.rwrT = 0; stepRwr(S.w, S.P, DT); if (S.w.rwr.some((r) => !r.missile && Math.abs(r.d - V.dist(S.e.pos, S.P.pos)) < 1)) throw new Error('silent AI shooter must be hidden from RWR'); }
        if (ai('normal', true).w.missiles.length) throw new Error('AI must not use passive geolocation on NORMAL');
        if (ai('hard', false).w.missiles.length) throw new Error('AI needs the player radar to emit');
        setDifficulty('normal');
        const see = (az, dist) => { const S = mk('su57'); place(S, az, dist); step(S, 3); const t = S.P.radar.tracks[S.e.id]; return !!t && t.age < 1; };
        if (!see(0, 100000) || !see(100, 50000) || see(100, 70000) || see(130, 30000)) throw new Error('Su-57 side array coverage wrong');
        if (radarScopeAzDeg(AIRCRAFT.su57) !== 120) throw new Error('Su-57 scope must be 120');
        { const S = mk('su57'); Object.assign(S.e, { ac: AIRCRAFT.f22, acKey: 'f22', model: 'f22', code: '22s' }); place(S, 30, 20000); step(S, 2);
          if (S.P.lband.length !== 1 || Math.abs(S.P.lband[0].az - 30) > 3.1) throw new Error('L-band bearing missing: ' + JSON.stringify(S.P.lband));
          place(S, 30, 40000); step(S, 2); if (S.P.lband.length) throw new Error('L-band must be range limited');
          const S2 = mk('su57'); place(S2, 30, 20000); step(S2, 2); if (S2.P.lband.length) throw new Error('L-band must ignore non-stealth targets'); }
        for (const k of ['f22', 'f35a', 'su57']) { const S = mk(k); place(S, 10, 30000); step(S, 13); drawHud(document.getElementById('c').getContext('2d'), S.w); }
        const srv = __AUDIT_MP_SERVER_SRC;
        if (srv && (srv.indexOf('passive: !!msg.passive') < 0 || srv.indexOf('peer.radarOn = msg.radarOn !== false') < 0 || srv.indexOf('radarOn: p.radarOn !== false') < 0)) throw new Error('server must relay passive / radarOn');
      } finally { msg = _msg; call = _call; canSquadFireMissile = _gate; isTestCeasefire = _cease; TECH_TREE_STATE.unlockAll = savedAll; setDifficulty(savedDiff); }
    });

    // 4b-TUT) 센서 · 전자전 기능 첫 조우 튜토리얼
    tryRun('Feature tutorials: IR seeker / movable antenna / passive geolocation / L-band', () => {
      const saved = Object.assign({}, TUTORIALS_SEEN), _msg = msg, _call = call;
      msg = () => {}; call = () => {};
      try {
        const mk = (ac, key) => {
          for (const k in TUTORIAL_DEFS) TUTORIALS_SEEN[k] = true;
          delete TUTORIALS_SEEN[key];
          const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: ac, mission: 1, air: true, god: true });
          const P = w.player; w.rwr = []; w.tutorial = null;
          for (const x of w.escorts.concat(w.bombers)) x.alive = false;
          P.pos = [0, 6000, 0]; P.f = [0, 0, 1]; P.u = [0, 1, 0]; P.r = [1, 0, 0];
          const e = w.escorts[0]; Object.assign(e, { alive: true, friendly: false, pos: [0, 6000, 5000], vel: [0, 0, -200] });
          return { w, P, e };
        };
        const must = (S, key) => {
          if (!S.w.tutorial || S.w.tutorial.key !== key) throw new Error('tutorial not shown: ' + key);
          const def = TUTORIAL_DEFS[key]; if (def.steps.length !== 3) throw new Error(key + ' must have 3 steps');
          for (let i = 0; i < 3; i++) { S.w.tutorial.stepIdx = i; S.w.tutorial.totalT = 1; drawSituationalTutorial(document.getElementById('c').getContext('2d'), S.w); }
        };
        { const S = mk('f16', 'ir_seeker_mode'); selectWeapon(S.w, 1); S.P.irMode = 'MAN';
          S.P.irTgt = S.e; checkFeatureTutorials(S.w, S.P); S.w.t += 0.8; checkFeatureTutorials(S.w, S.P); if (S.w.tutorial) throw new Error('IR guide must wait for a lost lock');
          S.P.irTgt = null; S.w.t += 0.05; checkFeatureTutorials(S.w, S.P); must(S, 'ir_seeker_mode'); }
        { const S = mk('su35', 'radar_antenna'); selectWeapon(S.w, 3); S.P.radar.sensor = 'RADAR'; S.P.radar.tracks = {};
          S.e.pos = [20000, 6000, 3000]; checkFeatureTutorials(S.w, S.P); must(S, 'radar_antenna'); }
        { const S = mk('f22', 'passive_geo'); S.P.psv = { [S.e.id]: { e: S.e, ready: true, src: 'CUE', errVec: [0, 0, 0] } };
          S.w.rwr = [{ missile: true }]; checkFeatureTutorials(S.w, S.P); if (S.w.tutorial) throw new Error('missile warning must take priority');
          S.w.rwr = []; checkFeatureTutorials(S.w, S.P); must(S, 'passive_geo'); }
        { const S = mk('su57', 'lband_warning'); S.P.lband = [{ id: S.e.id, az: 30 }]; S.P.psv = {}; checkFeatureTutorials(S.w, S.P); must(S, 'lband_warning'); }
      } finally {
        msg = _msg; call = _call;
        for (const k in TUTORIALS_SEEN) delete TUTORIALS_SEEN[k];
        Object.assign(TUTORIALS_SEEN, saved);
      }
    });

    // 4b-COOP) 협동 삼각측량 + 윙맨 전파 통제(Numpad 6)
    tryRun('Cooperative triangulation and wingman EMCON', () => {
      const _msg = msg, _call = call, _gate = canSquadFireMissile, _cease = isTestCeasefire, savedAll = TECH_TREE_STATE.unlockAll, savedDiff = DIFF.key;
      msg = () => {}; call = () => {}; canSquadFireMissile = () => true; isTestCeasefire = () => false; TECH_TREE_STATE.unlockAll = true;
      try {
        const mk = (ac, diff) => {
          const w = newWorld({ difficulty: diff || 'normal', loadout: 0, aircraft: ac, mission: 1, air: true, god: true });
          const P = w.player;
          for (const x of w.escorts.concat(w.bombers)) x.alive = false;
          w.decoys = []; w.missiles = []; w.testNoEnemyFire = false;
          P.pos = [0, 6000, 0]; P.vel = [0, 0, 250]; P.f = [0, 0, 1]; P.u = [0, 1, 0]; P.r = [1, 0, 0]; P.psv = {}; P.radar.tracks = {}; P.radar.tgt = null; P.radar.sensor = 'OFF'; P.radarEmpT = 0;
          const e = w.escorts[0];
          Object.assign(e, { alive: true, f: [0, 0, -1], ac: AIRCRAFT.su27, acKey: 'su27', model: 'su27', code: '27', ace: null, stealthLock: 0, friendly: false, cloaked: false, _psv: null, _psvSilentT: 0, _psvCd: 0 });
          e.rad = { state: 'RWS', t: 0, lost: 0 }; e.pos = [0, 6000, 50000]; e.vel = [0, 0, -200];
          const mate = (key, x, i) => { const m = mkWingman(i || 0, [x, 6000, 0], [0, 0, 250], key); m.alive = true; return m; };
          w.wingmen = [];
          return { w, P, e, mate };
        };
        const until = (S, max) => { for (let i = 0; i < Math.round(max / DT); i++) { S.w.t += DT; stepPassiveGeo(S.w, S.P, DT); if (passiveSolution(S.P, S.e.id)) return (i + 1) * DT; } return -1; };
        { const S = mk('f35a'); S.w.wingmen = [S.mate('f35a', 12000)];
          const t = until(S, 20); if (!(t > 0.9 && t < 1.2) || !S.P.psv[S.e.id].coop || Math.abs(S.P.psv[S.e.id].errFrac - 0.01) > 1e-9) throw new Error('coop triangulation must be immediate: ' + t);
          const near = mk('f35a'); near.w.wingmen = [near.mate('f35a', 200)]; const t2 = until(near, 20); if (!(t2 > 10) || near.P.psv[near.e.id].coop) throw new Error('close formation must not count: ' + t2);
          const other = mk('f35a'); other.w.wingmen = [other.mate('f16', 12000)]; if (!(until(other, 20) > 10)) throw new Error('non-passive wingman must not count'); }
        { const S = mk('f35a'); const a = S.mate('f16', 500, 0), b = S.mate('f16', -500, 1); S.w.wingmen = [a, b]; S.w.wingSel = 0; S.w.wingEmcon = 'NORMAL';
          if (cycleWingmanEmcon(S.w) !== 'SILENT' || !a.silent || !b.silent) throw new Error('all silent');
          if (cycleWingmanEmcon(S.w) !== 'ILLUM' || a.silent || !b.silent) throw new Error('one illuminator');
          if (cycleWingmanEmcon(S.w) !== 'NORMAL' || a.silent || b.silent) throw new Error('back to normal');
          S.w.wingSel = 2; if (cycleWingmanEmcon(S.w) !== 'SILENT' || a.silent || !b.silent) throw new Error('selected wingman only');
          b.rad = { state: 'NONE', t: 0, lost: 0 };
          if (wingRadarOk(S.w, b, S.e)) throw new Error('silent wingman without any track must hold fire');
          a.tgt = S.e; a.rad = { state: 'TWS', t: 0, lost: 0 };
          if (!wingRadarOk(S.w, b, S.e)) throw new Error('silent wingman must use the illuminator track');
          b.st.aim120 = 4; const m = launch(S.w, b, 'aim120', S.e); if (!m.psv || !passiveTrackFor(S.w, b, S.e, m)) throw new Error('silent wingman missile guidance'); }
        { const run = (silent) => { const S = mk('f16', 'hard'); const P = S.P, e = S.e; const w1 = S.mate('f16', 2000, 0); S.w.wingmen = [w1]; w1.silent = silent; w1.rad = { state: silent ? 'NONE' : 'TWS', t: 0, lost: 0 };
            Object.assign(e, { code: '22s', model: 'f22', ac: AIRCRAFT.f22, acKey: 'f22', crippledSpin: false, fcsStall: false, mslT: 0, pos: [0, 6000, 40000], rad: { state: 'NONE', t: 0, lost: 0 } });
            e.st = e.st || {}; e.st.aim120 = 4;
            for (let i = 0; i < 20 / DT && !S.w.missiles.length; i++) stepAiPassive(S.w, DT);
            return { m: S.w.missiles[0], w1 }; };
          const on = run(false); if (!on.m || on.m.tgt !== on.w1) throw new Error('AI passive shooter must engage a radiating wingman');
          if (run(true).m) throw new Error('silent wingman must not be found passively'); }
        if (!TUTORIAL_DEFS.coop_geo || TUTORIAL_DEFS.coop_geo.steps.length !== 3 || !TUTORIAL_DEFS.wing_emcon || TUTORIAL_DEFS.wing_emcon.steps.length !== 3) throw new Error('coop / wingman tutorials missing');
      } finally { msg = _msg; call = _call; canSquadFireMissile = _gate; isTestCeasefire = _cease; TECH_TREE_STATE.unlockAll = savedAll; setDifficulty(savedDiff); }
    });

    // 4b-VIS) 비행운 · 배기 연기
    tryRun('Contrails and engine smoke', () => {
      const mkA = (key, y, ab) => ({ alive: true, pos: [0, y, 20000], vel: [0, 0, 250], ac: AIRCRAFT[key], ab: !!ab, id: 990001 });
      if (visualSignature(mkA('f22', 9000)) !== 'CONTRAIL' || visualSignature(mkA('f22', 6000)) !== null || visualSignature(mkA('f22', 13000)) !== null) throw new Error('contrail altitude band wrong');
      if (visualSignature(mkA('f4e', 3000)) !== 'SMOKE' || visualSignature(mkA('mig29smt', 3000)) !== 'SMOKE' || visualSignature(mkA('f4e', 3000, true)) !== null || visualSignature(mkA('f16', 3000)) !== null) throw new Error('engine smoke rule wrong');
      if (!visualSeen([0, 9000, 0], mkA('f22', 9000)) || visualSeen([0, 9000, -10000], mkA('f22', 9000)) || visualSeen([0, 3000, 0], mkA('f4e', 3000)) || !visualSeen([0, 3000, 5000], mkA('f4e', 3000))) throw new Error('visual range wrong');
      const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f4e', mission: 1, air: true, god: true });
      const P = w.player; P.pos = [0, 9000, 0]; P.vel = [0, 0, 250]; P.f = [0, 0, 1];
      // 육안 신호는 레이더 거리에 영향을 주지 않는다 (같은 고도의 같은 표적: 비행운이 있든 없든 동일)
      const withTrail = mkA('f22', 9000), noTrail = mkA('f22', 9000); noTrail.vel = [0, 0, 10];
      if (visualSignature(withTrail) !== 'CONTRAIL' || visualSignature(noTrail) !== null) throw new Error('control target setup wrong');
      const r1 = getDynamicStealthRwsRange(P, withTrail, w), r0 = getDynamicStealthRwsRange(P, noTrail, w);
      if (r1.effRwsDet !== r0.effRwsDet || r1.effLock !== r0.effLock) throw new Error('visual signature must not change radar ranges: ' + r1.effLock + ' / ' + r0.effLock);
      for (let i = 0; i < 90; i++) stepVisualSig(w, 0.3);
      if (!P.vsTrail || P.vsTrail.length !== VISUAL_SIG.contrailPts) throw new Error('contrail points must be capped');
      P.pos = [0, 3000, 0]; P.ab = true; for (let i = 0; i < 90; i++) stepVisualSig(w, 0.3);
      if (P.vsTrail.length) throw new Error('trail must fade when the signature stops');
      drawHud(document.getElementById('c').getContext('2d'), w);
      for (const k of ['contrail', 'engine_smoke']) if (!TUTORIAL_DEFS[k] || TUTORIAL_DEFS[k].steps.length !== 3) throw new Error('tutorial missing: ' + k);
    });

    // 4b-LRF) 레이저 거리측정 · 레이저 경보 · EOTS 탐지
    tryRun('Laser rangefinder, laser warning and EOTS signature detection', () => {
      const _msg = msg, _call = call, _cease = isTestCeasefire, savedAll = TECH_TREE_STATE.unlockAll, savedDiff = DIFF.key, saved = Object.assign({}, TUTORIALS_SEEN);
      msg = () => {}; call = () => {}; isTestCeasefire = () => false; TECH_TREE_STATE.unlockAll = true;
      try {
        const ok = (c, t) => { if (!c) throw new Error(t); };
        ok(lrfRangeM(AIRCRAFT.su35) === 20000 && lrfRangeM(AIRCRAFT.su30sm2) === 3500 && lrfRangeM(AIRCRAFT.f35a) === 20000, 'rangefinder ranges');
        ok(!lrfRangeM(AIRCRAFT.ef2000) && !lrfRangeM(AIRCRAFT.f22) && !lrfRangeM(AIRCRAFT.f16), 'no rangefinder');
        for (const k of ['ef2000', 'rafale', 'rafale_m', 'ka52', 'ah64e']) ok(lwrEquipped({ ac: AIRCRAFT[k] }), 'LWR missing: ' + k);
        for (const k of ['su35', 'su57', 'f35a', 'f22', 'j20']) ok(!lwrEquipped({ ac: AIRCRAFT[k] }), 'unsourced LWR: ' + k);
        ok(lwrEquipped({ code: 'ef' }) && lwrEquipped({ code: 'rf' }) && !lwrEquipped({ code: '27' }), 'enemy code LWR');
        const mk = (ac, dist) => {
          for (const k in TUTORIAL_DEFS) TUTORIALS_SEEN[k] = true;
          const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: ac, mission: 1, air: true, god: true });
          const P = w.player; w.tutorial = null; w.rwr = []; w.missiles.length = 0;
          for (const x of w.escorts.concat(w.bombers)) x.alive = false;
          P.pos = [0, 6000, 0]; P.vel = [0, 0, 250]; P.f = [0, 0, 1]; P.u = [0, 1, 0]; P.r = [1, 0, 0]; P._bayReadyFire = true;
          const e = w.escorts[0];
          Object.assign(e, { alive: true, friendly: false, side: 1, code: '27', model: 'su27', ac: AIRCRAFT.su27, acKey: 'su27', stealthLock: 0, cloaked: false, pos: [0, 6000, dist], vel: [0, 0, -250], f: [0, 0, -1], ab: false });
          const scan = () => { P.radar.timer = 0; stepRadar(w, P, 0.1); };
          P.radar.sensor = 'IRST'; scan(); P.radar.tgt = e.id;
          return { w, P, e, scan, tr: () => P.radar.tracks[e.id] };
        };
        // EOTS: 비행운 표적 1.5배, IRST 기체는 그대로
        { const S = mk('f35a', 10000), T = mk('su35', 10000);
          const trail = { pos: [0, 9000, 30000], f: [0, 0, -1], vel: [0, 0, -250], ab: false, ac: AIRCRAFT.su27 }, clean = Object.assign({}, trail, { vel: [0, 0, -10] });
          const r = (P, t) => irstDetectRange(P, t);
          ok(Math.abs(r(S.P, trail) / r(S.P, clean) - 1.5) < 1e-6, 'EOTS contrail multiplier');
          ok(Math.abs(r(T.P, trail) - r(T.P, clean)) < 1e-6, 'IRST must not get the multiplier'); }
        // 켜기 전에는 거리 미상, 켜면 거리와 정밀 중간유도
        { const S = mk('su35', 15000); S.P.wsel = 2; S.P.st.aim120 = 4;
          ok(S.tr() && !S.tr().lrf && calcAamDlz(S.w, S.P).noRange, 'laser off: no range');
          ok(toggleLaserRanger(S.w) && S.P.lrfOn, 'toggle on'); S.scan();
          ok(S.tr().lrf && lrfRanging(S.P, S.e) && !calcAamDlz(S.w, S.P).noRange, 'laser on: range');
          ok(!(S.e._lwrT > 0), 'target without LWR must not be alerted');
          drawHud(document.getElementById('c').getContext('2d'), S.w);
          S.tr().tws = true; fire(S.w); const m = S.w.missiles[0];
          ok(m && m.dlMode === 'LRF' && m.impreciseDl === false, 'ranged IRST shot must be precise: ' + (m && m.dlMode));
          ok(toggleLaserRanger(S.w) && !S.P.lrfOn && !S.tr().lrf && calcAamDlz(S.w, S.P).noRange, 'toggle off'); }
        { const S = mk('su35', 25000); S.P.lrfOn = true; S.scan(); ok(S.tr() && !S.tr().lrf, 'beyond laser range'); }
        { const S = mk('f16', 5000); ok(!toggleLaserRanger(S.w) && !S.P.lrfOn, 'no rangefinder, no toggle'); }
        // 경보장치를 가진 적 AI
        { const S = mk('su35', 9000); Object.assign(S.e, { code: 'ef', model: 'ef2000', ac: AIRCRAFT.ef2000, acKey: 'ef2000' }); S.e.st = S.e.st || {}; S.e.st.cm = 10; S.e.cmLast = -99;
          S.scan(); ok(!(S.e._lwrT > 0), 'no alert while laser is off');
          S.P.lrfOn = true; S.scan(); ok(S.e._lwrT > 0, 'LWR target must be alerted');
          const other = { alive: true };
          ok(stepAiLaserWarning(S.w, S.e, other, 0.1) === S.P, 'alerted AI must turn on the lasing player');
          ok(S.e._lwrFlareCd > 0, 'alerted AI within 12km drops flares');
          for (let i = 0; i < 70; i++) stepAiLaserWarning(S.w, S.e, other, 0.1);
          ok(stepAiLaserWarning(S.w, S.e, other, 0.1) === other, 'alert must expire'); }
        // 멀티플레이: 보내는 쪽과 받는 쪽
        { const S = mk('su35', 9000); S.e.isRemotePlayer = true; S.e.peerId = 'peer-x'; S.scan(); ok(lasingPeerId(S.P) === null, 'no lasing while off');
          S.P.lrfOn = true; S.scan(); ok(lasingPeerId(S.P) === 'peer-x' && !(S.e._lwrT > 0), 'lasing peer id');
          ok(!receiveLaserWarning(S.w, [5000, 6000, 0]), 'no warning without LWR');
          const T = mk('ef2000', 9000); ok(receiveLaserWarning(T.w, [5000, 6000, 0]) && T.P.lwr.side === 'R90°', 'warning with LWR: ' + (T.P.lwr && T.P.lwr.side));
          drawLaserWarningHud(document.getElementById('c').getContext('2d'), T.w);
          if (__AUDIT_MP_SERVER_SRC) ok(__AUDIT_MP_SERVER_SRC.split('lasingTargetId').length >= 6, 'server must relay lasingTargetId'); }
        // X-40: 레이저를 꺼도 기존 EOTS 개략 거리 유지
        { const S = mk('x40', 9000); S.P.wsel = 2; S.P.st.aim120 = 4; const d = calcAamDlz(S.w, S.P); ok(d && !d.noRange, 'X-40 passive EOTS range kept'); }
        // 튜토리얼
        { const S = mk('su35', 9000); delete TUTORIALS_SEEN.laser_rf; checkFeatureTutorials(S.w, S.P);
          ok(S.w.tutorial && S.w.tutorial.key === 'laser_rf' && TUTORIAL_DEFS.laser_rf.steps.length === 3, 'laser tutorial');
          for (let i = 0; i < 3; i++) { S.w.tutorial.stepIdx = i; S.w.tutorial.totalT = 1; drawSituationalTutorial(document.getElementById('c').getContext('2d'), S.w); } }
      } finally {
        msg = _msg; call = _call; isTestCeasefire = _cease; TECH_TREE_STATE.unlockAll = savedAll; setDifficulty(savedDiff);
        for (const k in TUTORIALS_SEEN) delete TUTORIALS_SEEN[k];
        Object.assign(TUTORIALS_SEEN, saved);
      }
    });
    // 4b-GTVC) 지상 TVC 단거리 이륙
    tryRun('Ground TVC: early rotation, shorter takeoff, no post-liftoff G spike', () => {
      const _msg = msg, _call = call, savedAll = TECH_TREE_STATE.unlockAll;
      msg = () => {}; call = () => {}; TECH_TREE_STATE.unlockAll = true;
      try {
        const run = (key, tvc, thr) => {
          const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: key, mission: 1, air: false, god: true });
          const P = w.player; if (w.env) w.env.windVec = [0, 0, 0];
          const x0 = P.pos.slice(); P.thr = thr; P.abToggle = thr >= 1; P.tvcToggle = tvc;
          const inp = { pitch: 1, roll: 0, yaw: 0, thrUp: thr >= 1, thrDn: false };
          const r = { rotV: null, lofV: null, dist: null, maxG: 0, P, w, inp };
          let t = 0, lofT = null;
          while (t < (thr >= 1 ? 30 : 2) && P.alive) {
            stepPlayer(w, P, inp, 1 / 60); t += 1 / 60;
            if (r.rotV == null && P.f[1] > 0.02) r.rotV = V.len(P.vel);
            if (!P.onGround && lofT == null) { lofT = t; r.lofV = V.len(P.vel); r.dist = Math.hypot(P.pos[0] - x0[0], P.pos[2] - x0[2]); }
            if (lofT != null) { r.maxG = Math.max(r.maxG, P.G); if (t > lofT + 4) break; }
          }
          return r;
        };
        for (const key of ['su35', 'f22', 'x40', 'f15smtd']) {
          const off = run(key, false, 1), on = run(key, true, 1);
          if (!(off.rotV >= 60 && on.rotV < 20)) throw new Error(key + ' rotation speed off/on ' + off.rotV + ' / ' + on.rotV);
          if (!(on.lofV < off.lofV && on.dist < off.dist * 0.92)) throw new Error(key + ' takeoff not shorter: ' + on.dist + ' vs ' + off.dist);
          if (!on.P.alive || on.maxG > 4) throw new Error(key + ' must not get the airborne TVC G spike after liftoff: ' + on.maxG);
          if (!on.P.tvcTakeoff || on.P.tvcPitchOn) throw new Error(key + ' takeoff configuration must hold until gear up');
          on.P.gear = false; stepPlayer(on.w, on.P, on.inp, 1 / 60);
          if (on.P.tvcTakeoff || !on.P.tvcPitchOn) throw new Error(key + ' full TVC must return after gear up');
        }
        const idle = run('su35', true, 0.05);
        if (idle.rotV != null) throw new Error('no thrust, no nozzle rotation');
      } finally { msg = _msg; call = _call; TECH_TREE_STATE.unlockAll = savedAll; }
    });
    // 4b-REFILL) 재장전 · 재보급 뒤에도 탄종별 재고가 남아 발사된다
    tryRun('Custom pylon ammo refills with reload and resupply', () => {
      const _msg = msg, _call = call, _cease = isTestCeasefire, savedAll = TECH_TREE_STATE.unlockAll;
      let said = '';
      msg = (W, t) => { said = t; }; call = () => {}; isTestCeasefire = () => false; TECH_TREE_STATE.unlockAll = true;
      try {
        const sel = { 'IB-L': 'r74:2', 'IB-R': 'r74:2', 'IB-FL': 'r37:2', 'IB-AL': 'r37:2', 'IB-FR': 'r77m:2', 'IB-AR': 'r77m:2' };
        const mk = (mission) => {
          const cl = compilePylonLoadout(AIRCRAFT.pakdp, sel, mission);
          const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'pakdp', mission, air: true, god: true, customLoadout: cl });
          const P = w.player; P._bayReadyFire = true;
          const e = w.escorts[0] || mkEscort('27', [0, 0, 0], 0, [0, 0, -1]); if (!w.escorts.length) w.escorts.push(e);
          Object.assign(e, { alive: true, friendly: false, side: 1, pos: [P.pos[0], P.pos[1], P.pos[2] + 3000] });
          const fireIr = () => { const n = w.missiles.length; P.wsel = 1; P.irTgt = e; said = ''; fire(w); return w.missiles.length - n; };
          const empty = () => { for (let i = 0; i < 12 && P.st.aim9 > 0; i++) fireIr(); if (P.st.aim9 !== 0 || P.variantAmmo.ir.r74 !== 0) throw new Error('setup: IR must be empty'); w.missiles.length = 0; };
          return { w, P, fireIr, empty };
        };
        const full = (S, tag) => {
          if (S.P.st.aim9 !== 4 || S.P.variantAmmo.ir.r74 !== 4) throw new Error(tag + ': IR stock not restored ' + S.P.st.aim9 + '/' + (S.P.variantAmmo && S.P.variantAmmo.ir.r74));
          if (S.fireIr() !== 1) throw new Error(tag + ': restored IR missile does not fire: ' + said);
        };
        { const S = mk(2); S.empty(); for (let i = 0; i < 47 * 60; i++) stepPlayer(S.w, S.P, { pitch: 0, roll: 0, yaw: 0 }, 1 / 60); full(S, 'auto reload'); }
        { const S = mk(2); S.empty(); applyCheckpointResupply(S.w, S.P, 'full'); full(S, 'checkpoint resupply'); }
        { const S = mk(10); S.empty(); S.w.airResupplyCd = 0; S.P.pos = [0, 3000, MISSION10_GROUND.resupplyLineZ - 100]; stepMission10(S.w, 1 / 60); full(S, 'mission air resupply'); }
        { const S = mk(2); S.P.st.aim120 = 0; S.P.variantAmmo.arh.r77m = 0; applyCheckpointResupply(S.w, S.P, 'full'); if (S.P.variantAmmo.arh.r77m !== 4 || S.P.st.aim120 !== 4) throw new Error('ARH stock after resupply'); }
      } finally { msg = _msg; call = _call; isTestCeasefire = _cease; TECH_TREE_STATE.unlockAll = savedAll; }
    });
    // 4b-FIX) 공방전 활주로 · 기지 수리 · 전파 침묵 · 정찰 DL · 반스텔스 · 단거리 SARH
    tryRun('Runway landing, base repair, radio silence, recon datalink, semi-stealth, short SARH', () => {
      const _msg = msg, _call = call, savedAll = TECH_TREE_STATE.unlockAll;
      msg = () => {}; call = () => {}; TECH_TREE_STATE.unlockAll = true;
      try {
        const ok = (c, t) => { if (!c) throw new Error(t); };
        const mk = (ac, mission) => newWorld({ difficulty: 'normal', loadout: 0, aircraft: ac, mission: mission || 3, air: true, god: true });
        { const w = mk('f16'); ok(!mpRunwayAt(w, [-1250, 0, 9000]), 'single player has no conquest runway');
          w.isMultiplayer = true; w.mpMatch = { conquest: { radarSite: { pos: [0, 0, 0] }, runways: { BLUE: { enabled: true, pos: [-1250, 0, 9000], halfL: 1100, halfW: 45, helipadPos: [-1440, 0, 8740] } } } };
          for (const at of [[-1250, 9000], [550, 0], [-1440, 8740]]) {
            const P = w.player; P.alive = true; P.gear = true; P.pos = [at[0], 3, at[1]]; P.vel = [0, -2, 70]; P.f = [0, 0, 1]; P.u = [0, 1, 0]; P.r = [1, 0, 0];
            ok(touchdown(w, P) && P.alive, 'landing on conquest runway must survive at ' + at);
          }
          ok(!mpRunwayAt(w, [3000, 0, 3000]), 'open ground is not a runway'); }
        const park = (w) => { const P = w.player; P.pos = [0, terrainH(0, 0) + (P.ac.gearH || 2), 0]; P.vel = [0, 0, 0]; P.onGround = true; return P; };
        for (const [ac, setup] of [
          ['f15', (P, s) => { P.engExtinguished = { L: true, R: false }; P.engFuelCut = { L: true, R: false }; P.engThermalDmg = { L: null, R: { fireSec: 9, thrustMul: 0.6, fuelMul: 1.4, vibAmp: 0.01, abLocked: true, severity: 0.5 } }; s.fires = { wingL: { active: true, t: 0 } }; }],
          ['b1b', (P, s) => { s.eng3.dmg = s.eng3.max; s.eng3.ratio = 1; s.eng3.sev = 1; s.eng3.dead = true; }],
          ['ah64e', (P, s) => { for (const k of ['mainRotor', 'tailRotor', 'avionics']) { s[k].dmg = s[k].max; s[k].ratio = 1; s[k].sev = 1; s[k].dead = true; } }],
        ]) {
          const w = mk(ac), P = park(w), s = initSubsystems(P); setup(P, s);
          for (let i = 0; i < 40 * 60; i++) stepResupply(w, P, 1 / 60);
          ok(calcTotalRepairTime(P) <= 0.02, ac + ' repair did not finish: ' + calcTotalRepairTime(P));
          ok(!hasEngineStateDamage(P) && !Object.values(s.fires || {}).some((f) => f && f.active), ac + ' engine state or fire remains');
          ok(!(P.engFuelCut && P.engFuelCut.L), ac + ' extinguished engine must be fed again');
          for (const k of BASE_REPAIR_KEYS) ok(!s[k] || (!s[k].dead && s[k].ratio < 0.02), ac + ' part not repaired: ' + k);
        }
        { const w = mk('f16'), P = w.player; P.pos = [0, 6000, 0]; P.f = [0, 0, 1];
          for (const x of w.escorts.concat(w.bombers)) x.alive = false;
          const e = w.escorts[0] || mkEscort('27', [0, 0, 0], 0, [0, 0, -1]); if (!w.escorts.length) w.escorts.push(e);
          Object.assign(e, { alive: true, friendly: false, pos: [0, 6000, 60000], vel: [0, 0, -200], stealthLock: 0, ac: AIRCRAFT.su27 });
          const wm = mkWingman(1, [0, 6000, 30000], [0, 0, 200], 'f16'); wm.f = [0, 0, 1]; wm.alive = true; w.wingmen = [wm];
          const link = (silent) => { wm.silent = silent; w.link = {}; w.linkT = 0; stepLink(w, 0.6); return !!w.link[e.id]; };
          ok(link(false), 'radiating wingman must share the track'); ok(!link(true), 'silent wingman must not share a radar track'); }
        { const w = mk('sr71a'), P = w.player; P.pos = [0, 15000, 0]; w.link = {};
          const e = w.escorts[0] || mkEscort('27', [0, 0, 0], 0, [0, 0, -1]); if (!w.escorts.length) w.escorts.push(e);
          Object.assign(e, { alive: true, friendly: false, pos: [0, 15000, 40000], vel: [0, 0, -200], stealthLock: 0, ac: AIRCRAFT.su27 });
          P._reconDlT = 3; stepReconPodAndDl(w, P, 0.1); ok(w.link[e.id] && w.link[e.id].by === 'RECON', 'recon passive datalink contact');
          const st = Object.assign({}, e, { id: 990555, ac: AIRCRAFT.f22, acKey: 'f22', stealthLock: AIRCRAFT.f22.stealthLock });
          putReconContact(w, P, st, 'RECON'); ok(!w.link[990555], 'stealth must not appear on the recon datalink'); }
        { for (const k of ['b1b', 'sr71a']) {
            const t = { pos: [0, 5000, 10000], f: [0, 0, -1], ac: AIRCRAFT[k], acKey: k, stealthLock: AIRCRAFT[k].stealthLock };
            const sam = { kind: 'sam', pos: [0, 0, 0] };
            ok(getStealthTier(t) === 'semi', k + ' must be semi-stealth');
            ok(!isStealthBlocked(sam, t), k + ' must be lockable by SAM inside its reduced range');
            ok(isStealthBlocked(sam, Object.assign({}, t, { pos: [0, 5000, 40000] })), k + ' keeps a reduced SAM lock range'); }
          ok(isStealthBlocked({ kind: 'sam', pos: [0, 0, 0] }, { pos: [0, 5000, 2000], ac: AIRCRAFT.f22, acKey: 'f22', stealthLock: 3000, f: [0, 0, -1] }), 'clean F-22 stays SAM-immune'); }
        { ok(maxLaunchRange('r3r', 10000) === 8000 && maxLaunchRange('r530', 10000) === 20000 && maxLaunchRange('aim7', 10000) === 65000, 'short SARH ranges'); }
      } finally { msg = _msg; call = _call; TECH_TREE_STATE.unlockAll = savedAll; }
    });
    // 4b-FIX2) 3발 이상기 엔진 화재 · CIWS 활공폭탄 요격
    tryRun('Multi-engine fire and CIWS glide bomb interception', () => {
      const _msg = msg, _call = call, savedAll = TECH_TREE_STATE.unlockAll;
      msg = () => {}; call = () => {}; TECH_TREE_STATE.unlockAll = true;
      try {
        const ok = (c, t) => { if (!c) throw new Error(t); };
        const mk = (ac) => newWorld({ difficulty: 'normal', loadout: 0, aircraft: ac, mission: 3, air: true, god: true });
        for (const ac of ['pwmk1', 'b1b', 'bm335']) {
          const w = mk(ac), P = w.player, n = getPlayerEngineCount(P), s = initSubsystems(P);
          ok(n >= 3, ac + ' engine count');
          ok(igniteAircraftPart(w, P, 'eng2', null, true) && s.fires.eng2.active, ac + ' numbered engine must catch fire');
          for (let i = 0; i < 90; i++) stepAircraftFires(w, P, 1 / 60, true);
          ok(s.eng2.ratio > 0 && P.engFireSec['2'] > 1, ac + ' fire must damage the engine');
          togglePlayerEngineFuelCut(w, P, 2); ok(isEngineFuelCut(P, 'eng2'), ac + ' fuel cut');
          ok(/ENG 2 CUT/.test(getSubsysStatusSummary(P).text || ''), ac + ' HUD fuel cut tag: ' + getSubsysStatusSummary(P).text);
          ok(triggerPlayerEngineExtinguisher(w, P) && !s.fires.eng2 && P.engExtinguished['2'], ac + ' extinguisher');
          ok(/ENG 2 EXT/.test(getSubsysStatusSummary(P).text || ''), ac + ' HUD extinguished tag: ' + getSubsysStatusSummary(P).text);
          ok(igniteAircraftPart(w, P, 'engR', null, true) && !s.fires.engR, ac + ' side ignition must move to a numbered engine');
          const k = Object.keys(s.fires).find((x) => s.fires[x].active);
          ok(/^eng[1-6]$/.test(k) && Number(k.slice(3)) > Math.floor(n / 2), ac + ' side ignition picked ' + k);
          triggerPlayerEngineExtinguisher(w, P); ok(!Object.keys(s.fires).some((x) => s.fires[x].active), ac + ' side fire must be extinguishable');
          const before = s.eng1.ratio; s.fires.fuselage = { active: true, t: 0, tickT: 99 };
          for (let i = 0; i < 90; i++) stepAircraftFires(w, P, 1 / 60, true);
          ok(s.eng1.ratio > before, ac + ' fuselage fire must spread into numbered engines');
        }
        { const w = mk('f15'), P = w.player, s = initSubsystems(P);
          ok(igniteAircraftPart(w, P, 'engL', null, true) && s.fires.engL.active, 'twin engine fire unchanged');
          togglePlayerEngineFuelCut(w, P, 1); ok(/ENG L CUT/.test(getSubsysStatusSummary(P).text || ''), 'twin HUD tag'); }
        { const w = mk('f16'), bomb = { id: 990700, type: 'sdb', name: 'SDB', spec: SDB, owner: w.player, hp: SDB.hp, hitRadius: SDB.hitRadius, pos: [0, 2000, 500], vel: [0, 0, 0], alive: true };
          w.sdbs = [bomb];
          const shoot = (isCiws, ciwsKey) => { for (let i = 0; i < CIWS_GLIDE.killHits && bomb.alive; i++) stepBullet(w, { pos: [0, 2000, 480], vel: [0, 0, 1200], t: 0, life: 1, side: 1, dmg: CIWS.dmg, isCiws, ciwsKey, alive: true, noGravity: true }, 1 / 60); };
          shoot(false, 'aag'); ok(bomb.alive && bomb.hp === SDB.hp, 'AAG must not intercept glide bombs');
          for (let k = 0; k < 80 && bomb.alive; k++) { shoot(true, 'mount' + k); ok(!bomb.alive || bomb.hp === SDB.hp, 'a mount that failed its roll must not damage the bomb'); }
          ok(!bomb.alive, 'CIWS must shoot down a glide bomb');
          const iron = { id: 990701, type: 'mk82', alive: true, hp: 10, pos: [0, 2000, 500], vel: [0, 0, 0] }; w.sdbs = []; w.bombs = [iron];
          stepBullet(w, { pos: [0, 2000, 480], vel: [0, 0, 1200], t: 0, life: 1, side: 1, dmg: CIWS.dmg, isCiws: true, alive: true, noGravity: true }, 1 / 60);
          ok(iron.alive && iron.hp === 10, 'free-fall bombs stay immune'); }
      } finally { msg = _msg; call = _call; TECH_TREE_STATE.unlockAll = savedAll; }
    });
    // 4b-FIX3) 가상기 역할군 · 전투 플랩 · AI 폭격기 부위 손상
    tryRun('Fictional aircraft roles, combat flaps, bomber part damage', () => {
      const _msg = msg, _call = call, savedAll = TECH_TREE_STATE.unlockAll;
      msg = () => {}; call = () => {}; TECH_TREE_STATE.unlockAll = true;
      try {
        const ok = (c, t) => { if (!c) throw new Error(t); };
        const roles = { x40: 'MULTIROLE', cfa44: 'FIGHTER', pwmk1: 'FIGHTER', adfx02: 'MULTIROLE', adf01: 'MULTIROLE', adf01helios: 'MULTIROLE', adf11f: 'MULTIROLE', x02s: 'MULTIROLE', xfa27: 'MULTIROLE', xfa27rail: 'MULTIROLE', fa36: 'MULTIROLE', ea36: 'SEAD_EW', xfa33a: 'FIGHTER', xfa33b: 'BOMBER' };
        for (const [k, want] of Object.entries(roles)) ok(getAircraftRoleClass(k).id === want, k + ' role ' + getAircraftRoleClass(k).id);
        ok(!Object.keys(AIRCRAFT).some((k) => getAircraftRoleClass(k).id === 'SPECIAL'), 'no aircraft left in SPECIAL');
        for (const k of Object.keys(roles).filter((x) => x !== 'xfa33b').concat(['f18c', 'rafale_m', 'f35a', 'f35a_rok', 'f35b_eur', 'f15e', 'su34', 'su30sm2', 'j15', 'j35', 'mig29kr', 'f14d'])) ok(AIRCRAFT[k] && hasAutoFlaps(k), k + ' must have auto combat flaps');
        for (const k of ['xfa27', 'xfa27rail', 'adf01', 'adf01helios']) ok(ENERGY_FIGHT_PROFILE[k] && THROTTLE_AIRBRAKE_PROFILE[k], k + ' flight profiles');
        ok(isCarrierCapableAc('xfa27') && isCarrierCapableAc('xfa27rail'), 'XFA-27 carrier capable');
        // 6세대 이상 기체를 추가하고 G-LOC 등급을 빠뜨리면 일반 기체(5.5G)로 떨어진다
        for (const k of Object.keys(AIRCRAFT)) if (getAircraftGenNum(k) >= 6) ok(getGlocProfile(AIRCRAFT[k], false, {}).posOnset >= 14, k + ' needs a 6th-gen G-LOC tier');
        for (const k of ['xfa27', 'xfa27rail', 'adf01', 'adf01helios', 'fa36', 'ea36']) ok(getGlocProfile(AIRCRAFT[k], false, {}).tier === 'FICTIONAL_6G', k + ' G-LOC tier');
        const mk = () => { const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 1, air: true, god: true }); w.escorts.length = 0; w.player.pos = [40000, 6000, -40000]; return w; };
        const bomber = (w, tier) => { w.bomberTier = tier; const b = mkBomber([0, 6000, 40000], [0, 0, -1], null, w); w.bombers = [b]; initAirSubsystems(b); return b; };
        const fly = (w, b, sec) => { for (let i = 0; i < sec * 30 && b.alive; i++) aiBomber(w, b, 1 / 30); };
        const kill = (s) => { s.dmg = s.max; s.ratio = 1; s.sev = 1; s.dead = true; };
        for (const tier of [1, 2, 3]) {
          const w = mk(), b = bomber(w, tier);
          ok(!isLiftingBodyAc(resolveAirAcSpec(b)), 'bomber must not be treated as a lifting body, tier ' + tier);
          fly(w, b, 5); const v0 = V.len(b.vel);
          ok(Math.abs(b.pos[1] - 6000) < 1, 'undamaged bomber keeps altitude');
          kill(b.subsys.engL); updateAirSubsysState(b); fly(w, b, 20);
          ok(V.len(b.vel) < v0 * 0.85 && Math.abs(b.pos[1] - 6000) < 5, 'one engine out slows the bomber: ' + V.len(b.vel) + ' from ' + v0);
          kill(b.subsys.engR); updateAirSubsysState(b); fly(w, b, 30);
          ok(b.flameout && b.pos[1] < 5000 && V.len(b.vel) < 140, 'all engines out: the bomber glides down, y=' + b.pos[1]);
        }
        { const w = mk(), b = bomber(w, 1); kill(b.subsys.wingL); updateAirSubsysState(b); fly(w, b, 20);
          ok(b.crippledSpin && b.pos[1] < 4500, 'severed wing: the bomber spins down, y=' + b.pos[1]);
          w.bullets = []; w.player.pos = V.add(b.pos, [0, 0, 300]); b.gunT = 0; aiBomber(w, b, 1 / 30);
          ok(!w.bullets.length, 'a spinning bomber must not fire its tail gun'); }
      } finally { msg = _msg; call = _call; TECH_TREE_STATE.unlockAll = savedAll; }
    });
    // 4b-FIX4) AWACS 전술 관제 콜 · 표적 추적 시점
    tryRun('AWACS tactical calls and padlock view', () => {
      const _msg = msg, _call = call, savedAll = TECH_TREE_STATE.unlockAll;
      msg = () => {}; call = () => {}; TECH_TREE_STATE.unlockAll = true;
      try {
        const ok = (c, t) => { if (!c) throw new Error(t); };
        const mk = () => {
          const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 1, air: true, god: true });
          w.bombers = []; w.escorts = []; w.radioCur = null; w.radioQueue = [];
          const P = w.player; P.alive = true; P.onGround = false; P.pos = [0, 6000, 0]; P.f = [0, 0, 1]; P.u = [0, 1, 0]; P.r = [1, 0, 0]; P.vel = [0, 0, 250]; P.radar.tgt = null; P.gmtiLock = null;
          return w;
        };
        const foe = (w, pos, vel, acKey) => { const e = mkEscort('27', pos.slice(), 0, V.norm(vel)); e.pos = pos.slice(); e.vel = vel.slice(); e.alive = true; e.friendly = false; e.ac = AIRCRAFT[acKey || 'su27']; e.stealthLock = e.ac.stealthLock || 0; w.escorts.push(e); return e; };
        const run = (w, sec) => { const out = []; for (let i = 0; i < sec * 10; i++) { stepAwacsCalls(w, 0.1); if (w.radioCur) { out.push(w.radioCur); w.radioCur = null; } } return out; };
        { const w = mk(); foe(w, [30000, 8000, 0], [-250, 0, 0]); foe(w, [31000, 8000, 500], [-250, 0, 0]);
          const c = run(w, 8); ok(c.length === 1 && c[0].isAwacsCall, 'one new-contact call, got ' + c.length);
          ok(c[0].text === '신규 접촉! 적기 2기, 방위 090, 거리 30킬로, 고도 8000미터, 접근 중.', 'BRAA text: ' + c[0].text);
          ok(run(w, 30).length === 0, 'no repeat before the picture interval');
          const p = run(w, 20); ok(p.length === 1 && /^현재 가장 가까운 적기 2기/.test(p[0].text), 'picture call after silence'); }
        { const w = mk(); foe(w, [0, 5000, -4000], [0, 0, 280]);
          const c = run(w, 1); ok(c.length === 1 && c[0].text === '경고! 6시 방향 아래, 4킬로에 적기! 후방 경계!', 'threat call: ' + (c[0] && c[0].text));
          ok(run(w, 4).length === 0, 'threat call cooldown'); }
        { const w = mk(); foe(w, [40000, 8000, 0], [-250, 0, 0], 'f22'); ok(!run(w, 10).length, 'distant stealth must not be called'); }
        { const w = mk(); foe(w, [30000, 8000, 0], [-250, 0, 0]); w.radioCur = { text: 'story', dur: 3 };
          for (let i = 0; i < 100; i++) stepAwacsCalls(w, 0.1); ok(w.radioCur.text === 'story', 'story radio must not be replaced');
          w.radioCur = { text: 'call', dur: 3, isAwacsCall: true }; w.radioQueue = [{ text: 'next story', dur: 3 }]; stepRadio(w, 0.1);
          ok(w.radioCur && w.radioCur.text !== 'call', 'AWACS call must yield to queued story radio'); }
        { const w = mk(), P = w.player, e = foe(w, [3000, 6500, -2000], [0, 0, 200]);
          for (const mode of ['cockpit', 'chase']) {
            for (let i = 0; i < 120; i++) updateCamera(w, mode, 1 / 60, { padlock: true });
            ok(w.padlockTgt === e && V.dot(CAM.f, V.norm(V.sub(e.pos, CAM.pos))) > 0.99, mode + ' padlock must look at the target');
            ok(Math.abs(V.len(CAM.r) - 1) < 1e-6 && Math.abs(V.dot(CAM.r, CAM.f)) < 1e-6 && Math.abs(V.len(CAM.u) - 1) < 1e-6, mode + ' padlock basis'); }
          e.pos = [0, 9000, 0]; for (let i = 0; i < 120; i++) updateCamera(w, 'cockpit', 1 / 60, { padlock: true });
          ok(CAM.f.concat(CAM.r, CAM.u).every(Number.isFinite) && CAM.f[1] > 0.99, 'target straight overhead');
          updateCamera(w, 'cockpit', 1 / 60, { padlock: false }); ok(!w.padlockTgt && V.dot(CAM.f, P.f) > 0.99, 'padlock off returns to the nose');
          e.pos = [0, 6000, 30000]; updateCamera(w, 'cockpit', 1 / 60, { padlock: true }); ok(!w.padlockTgt, 'far unselected aircraft is not followed'); }
      } finally { msg = _msg; call = _call; TECH_TREE_STATE.unlockAll = savedAll; }
    });
    // 4b-FIX5) 비상 탈출 · 조종사 구조 · 헬기 엔진 상실
    tryRun('Ejection, pilot rescue and helicopter engine failure', () => {
      const _msg = msg, _call = call, savedAll = TECH_TREE_STATE.unlockAll, savedCease = isTestCeasefire;
      msg = () => {}; call = () => {}; TECH_TREE_STATE.unlockAll = true; isTestCeasefire = () => true;
      try {
        const ok = (c, t) => { if (!c) throw new Error(t); };
        const inp = { pitch: 0, roll: 0, yaw: 0, thr: 0.5, gun: false, bombHold: false };
        const dt = 1 / 60;
        const mk = (mission, ac) => newWorld({ difficulty: 'normal', loadout: 0, aircraft: ac || 'f16', mission: mission || 1, air: true, god: true });
        const gh = terrainH(0, 0);
        // 사출: 생존 조건
        const seat = (pos, vel, up) => {
          const w = mk(), P = w.player; P.pos = pos; P.vel = vel; P.f = [0, 0, 1]; P.u = up; P.r = V.norm(V.cross(P.u, P.f)); P.onGround = false;
          ok(!requestEject(w), 'first press only arms the seat'); ok(requestEject(w), 'second press ejects');
          for (let i = 0; i < 3600 && w.eject && !w.eject.landed && !w.over; i++) stepSeat(w, dt);
          return w.over === 'DEAD' ? 'DIED' : w.eject && w.eject.landed ? 'SURVIVED' : '?';
        };
        ok(seat([0, gh + 2, 0], [0, 0, 0], [0, 1, 0]) === 'SURVIVED', 'zero-zero ejection');
        ok(seat([0, gh + 30, 0], [0, 0, 77], [0, -1, 0]) === 'DIED', 'inverted at 30m must fail');
        ok(seat([0, gh + 100, 0], [0, 0, 77], [0, -1, 0]) === 'SURVIVED', 'inverted at 100m survives');
        ok(seat([0, gh + 100, 0], [0, -190, 60], V.norm([0, 0.3, 0.95])) === 'DIED', 'steep dive at 100m must fail');
        { const w = mk(1, 'uh60m'); ok(ejectBlockReason(w), 'no ejection seat in the Black Hawk'); ok(!ejectBlockReason(mk(1, 'ka52')), 'Ka-52 has ejection seats'); ok(ejectBlockReason(mk(3, 'adf11f')), 'unmanned core has no seat'); }
        // 구조 작전 전체
        const ejectAt = (w) => {
          w.cutscene = null; const P = w.player; P.alive = true; P.onGround = false; P.pos = [8000, terrainH(8000, 12000) + 2000, 12000]; P.vel = [0, 0, 220]; P.f = [0, 0, 1]; P.u = [0, 1, 0]; P.r = [1, 0, 0];
          requestEject(w); requestEject(w);
          for (let i = 0; i < 60 * 60 && !w.rescue && !w.over && !(w.eject && w.eject.choosing); i++) { w.cutscene = null; stepWorld(w, inp); }
          if (w.eject && w.eject.choosing) chooseRescueHeli(w, w._auditHeli || 0);
        };
        const land = (w, at) => { const H = w.player; H.pos = [at[0], getHeliDeckHeight(w, { pos: at }) + H.ac.gearH, at[2]]; H.vel = [0, 0, 0]; H.onGround = true; H.heliCollective = 0.1; H._syncThr = null; };
        const hold = (w, at, until) => { land(w, at); for (let i = 0; i < 60 * 8 && !until(); i++) stepWorld(w, Object.assign({}, inp, { thr: 0.1 })); };
        for (const [mission, ac, pick, heliKey] of [[1, 'f16', 0, 'uh60m'], [8, 'f18', 1, 'ch53k']]) {
          const w = mk(mission, ac); w._auditHeli = pick; stepWorld(w, inp);
          const n0 = [w.escorts.length, w.bombers.length, w.wingmen.length].join();
          ejectAt(w);
          ok(w.rescue && w.player.ac.key === heliKey && w.player.onGround && !w.over, 'rescue must start in the chosen helicopter ' + heliKey);
          ok(w.escorts.length <= 1 && !w.wingmen.length, 'main battle must be held');
          hold(w, w.rescue.pilot, () => w.rescue.phase === 'RETURN'); ok(w.rescue.phase === 'RETURN', 'pilot pickup');
          hold(w, w.rescue.base, () => !w.rescue);
          const p = w.player;
          ok(!w.rescue && p.ac.key === ac && p.alive && p.onGround && w.reserveUsed, 'reserve aircraft after return');
          ok([w.escorts.length, w.bombers.length, w.wingmen.length].join() === n0, 'battle must be restored');
          for (let i = 0; i < 120; i++) stepWorld(w, Object.assign({}, inp, { thr: 0 }));
          ok(p.alive && !w.over, 'reserve aircraft must sit safely on the ground: ' + w.deathCause);
          ejectAt(w); ok(w.over === 'FAIL' && /예비기/.test(w.deathCause), 'only one reserve aircraft per mission');
        }
        { const w = mk(1); stepWorld(w, inp); w.cutscene = null; saveCheckpoint(w, 'audit'); const n0 = w.escorts.length;
          ejectAt(w); ok(w.rescue, 'rescue before restore'); saveCheckpoint(w, 'during rescue');
          ok(w.checkpoint.label === 'audit', 'no checkpoint during the rescue');
          ok(loadCheckpoint(w) && !w.rescue && !w.eject && !w.reserveUsed && w.player.ac.key === 'f16' && w.player.alive && w.escorts.length === n0, 'checkpoint restores the original aircraft'); }
        // 헬기: 한쪽 엔진 · 오토로테이션 · 로터 상실
        const heli = (h) => { const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'uh60m', mission: 1, air: true, god: false }); w.env.windVec = [0, 0, 0]; w.env.gustStrength = 0; const P = w.player; P.pos = [0, gh + h, 0]; P.vel = [0, 0, 0]; P.onGround = false; P.f = [0, 0, 1]; P.u = [0, 1, 0]; P.r = [1, 0, 0]; initHeliState(P, true); return [w, P]; };
        const kill = (P, k) => { const s = initSubsystems(P)[k]; s.dmg = s.max; s.ratio = 1; s.sev = 1; s.dead = true; };
        const climb = (oeiT) => { const [w, P] = heli(800); kill(P, 'engL'); if (oeiT) { P.heliOei = true; P.heliOeiT = oeiT; } const y0 = P.pos[1]; for (let i = 0; i < 1200; i++) stepHelicopterPlayer(w, P, { collUp: true }, dt); return P.pos[1] - y0; };
        // OEI 단계: 콜렉티브를 올리면 높은 정격부터 시간이 줄고, 낮추면 멈춘다. 정격이 소진되면 상승력이 줄어든다
        { const [w, P] = heli(800); kill(P, 'engL'); for (let i = 0; i < 600; i++) stepHelicopterPlayer(w, P, { collUp: true }, dt);
          ok(P.heliStage === 'OEI' && P.heliStageUsed.OEI > 5, 'full collective draws the contingency rating: ' + P.heliStage);
          const used = P.heliStageUsed.OEI; for (let i = 0; i < 600; i++) stepHelicopterPlayer(w, P, { collDn: true }, dt);
          ok(P.heliStage === 'CONT' && P.heliStageUsed.OEI - used < 3, 'low collective must not burn the rating clock: ' + P.heliStage);
          const cap0 = P.heliLiftCap; P.heliStageUsed = { OEI: 150 }; stepHelicopterPlayer(w, P, { collUp: true }, dt); const cap1 = P.heliLiftCap;
          P.heliStageUsed = { OEI: 150, MAX: 600, INT: 1800 }; stepHelicopterPlayer(w, P, { collUp: true }, dt); const cap2 = P.heliLiftCap;
          ok(cap0 > cap1 && cap1 > cap2, 'each exhausted stage lowers the available lift: ' + [cap0, cap1, cap2].map((v) => v.toFixed(2))); }
        // CH-53K: 3발 · 2발이 살아 있으면 떠 있고, 1발만으로는 제자리 비행 불가
        { const big = (dead, hover) => { const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'ch53k', mission: 1, air: true, god: false }); w.env.windVec = [0, 0, 0]; w.env.gustStrength = 0; const P = w.player; P.pos = [0, gh + 800, 0]; P.vel = [0, 0, 0]; P.onGround = false; P.f = [0, 0, 1]; P.u = [0, 1, 0]; P.r = [1, 0, 0]; initHeliState(P, true); initSubsystems(P); ok(getPlayerEngineCount(P) === 3, 'CH-53K has three engines'); for (const k of dead) kill(P, k); syncMultiEngineAggregates(P); const y0 = P.pos[1]; for (let i = 0; i < 1200; i++) stepHelicopterPlayer(w, P, { collUp: true }, dt); return P.pos[1] - y0; };
          const a1 = big(['eng1']), a2 = big(['eng1', 'eng3']);
          ok(a1 > 30 && a2 < 0, 'CH-53K one engine out climbs, two out sinks in a hover: ' + a1.toFixed(0) + ' / ' + a2.toFixed(0)); }
        { const u = AIRCRAFT.uh60m.rotorSpec, c = AIRCRAFT.ch53k.rotorSpec;
          ok(c.maxSpeedMs > u.maxSpeedMs && (c.respMul || 1) < (u.respMul || 1) && c.maxRollDeg < u.maxRollDeg, 'CH-53K is faster, UH-60M is more agile'); }
        const fall = (rotor) => { const [w, P] = heli(600); kill(P, 'engL'); kill(P, 'engR'); if (rotor) kill(P, 'mainRotor');
          for (let i = 0; i < 7200 && P.alive && !P.onGround; i++) { const want = P.pos[1] - terrainH(P.pos[0], P.pos[2]) - P.ac.gearH < 12 ? 0.8 : 0.12; stepHelicopterPlayer(w, P, { collUp: P.heliCollective < want - 0.01, collDn: P.heliCollective > want + 0.01 }, dt); }
          return P.alive && P.hp === P.ac.hp; };
        ok(fall(false), 'autorotation with a flare must land undamaged');
        ok(!fall(true), 'no rotor, no autorotation');
        // 화면: 사출 · 구조 상태에서 그리기 오류가 없어야 한다
        { const grad = { addColorStop() {} };
          const ctx = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (k === 'measureText' ? () => ({ width: 10 }) : /Gradient/.test(String(k)) ? () => grad : () => {})), set: (t, k, v) => { t[k] = v; return true; } });
          const w = mk(1), view = { w: 1280, h: 720, mode: 'chase', map: false, zoom: 1 };
          const draw = () => { for (const m of ['chase', 'cockpit']) { view.mode = m; renderFrame(ctx, w, view, dt); } ok(CAM.pos.concat(CAM.f).every(Number.isFinite), 'camera'); };
          stepWorld(w, inp); w.cutscene = null; w.player.pos = [6000, 3000, 9000]; w.player.onGround = false;
          requestEject(w); requestEject(w); for (let i = 0; i < 90; i++) stepWorld(w, inp); draw();
          for (let i = 0; i < 3600 && !(w.eject && w.eject.choosing); i++) stepWorld(w, inp); draw(); ok(chooseRescueHeli(w, 1), 'choose CH-53K'); stepWorld(w, inp); draw(); }
      } finally { msg = _msg; call = _call; TECH_TREE_STATE.unlockAll = savedAll; isTestCeasefire = savedCease; }
    });
    // 4b-FIX6) 양측 주익 상실 후 사출 기회 · J 한 번에 한 단계
    tryRun('Both wings lost: fall and eject; J toggles once', () => {
      const _msg = msg, _call = call, savedAll = TECH_TREE_STATE.unlockAll, savedCease = isTestCeasefire;
      msg = () => {}; call = () => {}; TECH_TREE_STATE.unlockAll = true; isTestCeasefire = () => true;
      try {
        const ok = (c, t) => { if (!c) throw new Error(t); };
        const inp = { pitch: 0, roll: 0, yaw: 0, thr: 0.8, gun: false, bombHold: false };
        const breakWings = (ac, alt) => {
          const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: ac, mission: 1, air: true });
          const P = w.player; w.cutscene = null;
          P.pos = [0, terrainH(0, 0) + alt, 0]; P.vel = [0, 0, 300]; P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.onGround = false;
          const sys = initSubsystems(P);
          for (const k of ['wingL', 'wingR']) sys[k].dmg = sys[k].max - 0.01;
          hurt(w, P, 8, '과G 구조 손상 (audit)');
          return [w, P, sys];
        };
        { const [w, P, sys] = breakWings('f22', 3000);
          ok(sys.wingL.dead && sys.wingR.dead, 'both wings must be gone');
          ok(P.alive && !w.over && isWinglessFalling(P) && !ejectBlockReason(w), 'pilot must get a chance to eject');
          const y0 = P.pos[1];
          for (let i = 0; i < 180; i++) stepWorld(w, inp);
          ok(P.alive && P.pos[1] < y0 - 20 && [...P.pos, ...P.vel, ...P.u].every(Number.isFinite), 'wingless aircraft must fall');
          requestEject(w); ok(requestEject(w) && w.eject, 'eject while falling'); }
        { const [w, P] = breakWings('f16', 250);
          for (let i = 0; i < 1800 && !w.over; i++) stepWorld(w, inp);
          ok(w.over === 'DEAD' && !P.alive && /양측 주익/.test(w.deathCause), 'no ejection means death on impact: ' + w.over + ' ' + w.deathCause); }
        { const [w, P] = breakWings('ac130', 3000); ok(!P.alive && w.over === 'DEAD', 'aircraft without seats still die at once'); }
        // J 를 짧게 한 번: 투하할 것이 없어 누를 때 전환된 뒤, 뗄 때 다시 전환되지 않는다
        { const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'ea18g', mission: 1, air: true });
          const P = w.player; P.hasDropTank = false; for (const k of Object.keys(P.st)) if (['bomb', 'sdb', 'agm', 'kh59', 'kh69', 'kh29', 'kh47', 'ashm', 'kh31p', 'torpedo', 'asroc'].includes(k)) P.st[k] = 0;
          toggleJam(w); const once = P.ewMode;
          for (let i = 0; i < 6; i++) stepJettisonHold(w, P, true, 1 / 60);
          stepJettisonHold(w, P, false, 1 / 60);
          ok(P.ewMode === once, 'J tap must advance the EW mode once: ' + once + ' -> ' + P.ewMode); }
      } finally { msg = _msg; call = _call; TECH_TREE_STATE.unlockAll = savedAll; isTestCeasefire = savedCease; }
    });
    // 4b-FIX7) CCIP 예측과 실제 착탄 일치 (비유도 집속탄은 자탄 살포 패턴의 중심)
    tryRun('CCIP matches where unguided and cluster bombs land', () => {
      const _msg = msg, _call = call, savedAll = TECH_TREE_STATE.unlockAll;
      msg = () => {}; call = () => {}; TECH_TREE_STATE.unlockAll = true;
      try {
        for (const type of ['mk83', 'cbu87', 'bl755', 'rbk500', 'cbu58', 'rbk500ao']) {
          for (const [agl, dive] of [[400, 0], [1500, 30]]) {
            const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 2, air: true });
            const P = w.player; w.ground = []; w.allies = []; w.bombs = [];
            let top = -1e9; for (let z = -500; z < 5000; z += 250) top = Math.max(top, terrainH(0, z));
            const f = [0, -Math.sin(dive * D2R), Math.cos(dive * D2R)];
            P.pos = [0, top + agl, 0]; P.f = f; P.r = [1, 0, 0]; P.u = V.cross(f, [1, 0, 0]); if (P.u[1] < 0) P.u = V.mul(P.u, -1);
            P.vel = V.mul(f, 230); P.onGround = false; P.wsel = 5; P.bombType = type; P.st.bomb = 2; P.bombArms = [0.5, 0.5]; P.bombSide = 1;
            const held = JSON.stringify((P.pylonItems || []).map((it) => it.qty));
            const c = ccipPoint(P);
            if (JSON.stringify((P.pylonItems || []).map((it) => it.qty)) !== held || P.st.bomb !== 2) throw new Error('CCIP must not consume stores');
            dropBomb(w);
            const hits = [];
            for (let i = 0; i < 5400 && w.bombs.some((b) => b.alive); i++) for (const b of w.bombs.slice()) {
              if (!b.alive) continue;
              stepBomb(w, b, 1 / 60);
              if (!b.alive && (b.isSub || !BOMB[type].cluster)) hits.push(b.pos);
            }
            const cx = hits.reduce((s2, p) => s2 + p[0], 0) / hits.length, cz = hits.reduce((s2, p) => s2 + p[2], 0) / hits.length;
            const err = Math.hypot(cx - c.pos[0], cz - c.pos[2]);
            if (!(err < 30)) throw new Error(type + ' ' + agl + 'm dive ' + dive + ': CCIP off by ' + err.toFixed(0) + ' m');
          }
        }
      } finally { msg = _msg; call = _call; TECH_TREE_STATE.unlockAll = savedAll; }
    });
    // 4b-FIX9) 탑재 무장 고증: 금지 무장 · 신규 무장 · 임무 8 자위 무장 · 저장 이전
    tryRun('Loadout fidelity across pylons, presets, mission 8 and tech tree', () => {
      const _msg = msg, _call = call; msg = () => {}; call = () => {};
      try {
        const fails = (function () {
          const fails = [];
          const bad = (m) => { if (fails.length < 80) fails.push(m); };
          const CN = ['j7e', 'j10a', 'j10c', 'j16', 'j16d', 'j20', 'h6k', 'h20', 'jh7a', 'jh7a2', 'j15', 'j15t', 'j15dt', 'j35', 'q5e', 'j50', 'j36'];
          const BAN = {
            f14d: ['aim120', 'aim9'], ea18g: ['aim7', 'agm', 'mk84'], tornado_gr4: ['aim9', 'iris_t', 'taurus', 'mw1', 'sdb', 'ashm', 'cbu58', 'magic2'],
            tornado_ecr: ['magic2'], gripen_c: ['magic2', 'super530d'], gripen_e: ['magic2', 'super530d'], ja37: ['magic2', 'super530d'], j35j: ['magic2'],
            f35a_jp: ['aam3', 'aam4b', 'aam5', 'aim7', 'ashm'], f35b_jp: ['aam3', 'aam4b', 'aam5', 'aim7', 'ashm'], f35a_rok: ['kggb', 'cbu105', 'cbu58', 'agm'],
            tu22: ['kh25mr', 'ashm'], tu160m2: ['kh25mr', 'ashm'], su17m4: ['kh31p'], yak38m: ['kab500', 'fab1500'], ef2000: ['ashm'], fa50: ['ashm'],
            mirage3: ['magic2'], f8e: ['aim9m'], su27: ['kh31p', 'kab500', 'ashm', 'fab1500'], su33: ['kh31p', 'kab500', 'ashm', 'fab1500'],
            su25sm3: ['ashm', 'fab1500'], su24: ['mk83', 'mk84'], mig29smt: ['mk83', 'mk84'], mig21: ['mk83', 'mk84', 'fab1500'], mig25rb: ['r27er'],
            mig17f: ['s8kom', 'fab1500'], j5: ['s8kom', 'fab1500'], mig19s: ['s8kom', 'fab1500'], j6: ['s8kom', 'fab1500'], mi8amtsh: ['vikhr'],
          };
          for (const k of CN) BAN[k] = (BAN[k] || []).concat(['mk83', 'mk84']);
          BAN.h6k.push('kh59'); BAN.h20.push('kh59', 'kh69'); BAN.jh7a2.push('agm'); BAN.q5e.push('hydra70');
          const banned = (key, id) => id === 'cm400akg' || (id === 'brimstone' && key !== 'tornado_gr4' && key !== 'ef2000') || (BAN[key] || []).includes(id);
          const used = (ac, L) => {
            const ids = [];
            if (L.bombs > 0 && L.bomb) ids.push(L.bomb);
            if (L.rockets > 0) ids.push(L.rocketKind || 'hydra70');
            if (L.agm > 0) ids.push(L.agmKind || 'agm');
            for (const f of ['vikhr', 'kggb', 'sdb', 'taurus', 'ashm', 'kh59', 'kh69']) if (L[f] > 0) ids.push(f);
            if (L.kh31p > 0) ids.push(L.armKind || 'kh31p');
            if (L.aim9 > 0) ids.push(L.aim9Type || resolveIrWpnKey({ ac }));
            if (L.aim120 > 0) ids.push(L.aim120Type === 'aim54' ? 'aim54' : (L.aim120Type || 'aim120'));
            if (L.aim7 > 0) ids.push(L.aim7Type || 'aim7');
            return ids;
          };
          const cats = (ac) => {
            const o = { ir: 0, arh: 0, bvr: 0 };
            for (const st of getPylonSchema(ac, 1).stations) for (const op of st.options) {
              if (op.wpnId === 'empty') continue;
              const c = getPylonOptMeta(ac, op.wpnId, op.qty || 1).cat;
              if (c in o) o[c]++;
            }
            return o;
          };
          const keys = Object.keys(AIRCRAFT);
          const savedEnabled = TECH_TREE_CFG.enabled, savedState = TECH_TREE_STATE;
          for (const mode of ['off', 'locked', 'all']) {
            TECH_TREE_CFG.enabled = mode !== 'off';
            TECH_TREE_STATE = _makeInitialTechTreeState();
            if (mode === 'all') for (const n in TECH_TREE_WEAPONS) for (const w of TECH_TREE_WEAPONS[n]) TECH_TREE_STATE.unlockedWpn[w.id] = true;
            for (const key of keys) {
              const ac = AIRCRAFT[key];
              for (const m of [1, 3]) for (const st of getPylonSchema(ac, m).stations) for (const op of st.options) {
                if (op.wpnId !== 'empty' && banned(key, op.wpnId)) bad(mode + ' pylon ' + key + ' ' + op.wpnId);
              }
              const lists = [];
              for (let m = 1; m <= 13; m++) lists.push([m, loadoutsOf(ac, m) || []]);
              lists.push(['8s', getMission7Loadouts(ac, true) || []]);
              for (const [m, list] of lists) for (const L0 of list) {
                const L = resolveTreeLoadout(ac, L0);
                for (const id of used(ac, L)) if (banned(key, id)) bad(mode + ' preset ' + key + ' m' + m + ' ' + id);
              }
              const c = cats(ac);
              for (const list of [loadoutsOf(ac, 8), getMission7Loadouts(ac, true)]) for (const L of list || []) {
                for (const [f, cat] of [['aim9', 'ir'], ['aim120', 'arh'], ['aim7', 'bvr']]) if (L[f] > 0 && !c[cat]) bad(mode + ' m8 ' + key + ' ' + f);
              }
            }
          }
          TECH_TREE_CFG.enabled = false; TECH_TREE_STATE = savedState;
          // 교정 대상 기체: 프리셋이 싣는 대지 무장은 파일런에서도 고를 수 있어야 한다
          for (const key of Object.keys(LOADOUT_FIX)) {
            const ac = AIRCRAFT[key];
            const offered = new Set();
            for (const st of getPylonSchema(ac, 1).stations) for (const op of st.options) offered.add(op.wpnId);
            for (let m = 1; m <= 13; m++) {
              if (m === 8) continue;
              for (const L of loadoutsOf(ac, m) || []) {
                const ids = used(ac, L).filter((id) => !/^(aim|r[0-9]|magic|pl|mica|meteor|iris|aam|stinger|igla|r27|super)/.test(id));
                for (const id of ids) if (!offered.has(id)) bad('offer ' + key + ' m' + m + ' ' + id);
              }
            }
          }
          const has = (key, id) => getPylonSchema(AIRCRAFT[key], 1).stations.some((s) => s.options.some((o) => o.wpnId === id));
          const WANT = {
            su27: ['s13', 's25ofm', 'fab500', 'fab250'], su33: ['s13', 's25ofm', 'fab500'], su25sm3: ['vikhr', 's13', 's25ofm', 'kab500', 'kh29', 'fab500'],
            su17m4: ['s13', 's25ofm'], su24: ['s13', 's25ofm', 'fab500'], su34: ['s13', 's25ofm'], su35: ['s13', 's25ofm'], su30sm2: ['s13', 's25ofm'], mig29smt: ['s13', 's25ofm'], mig29kr: ['s13', 's25ofm'],
            mig17f: ['s5', 'fab250'], j5: ['s5', 'fab250'], mig19s: ['s5', 'fab250'], j6: ['s5', 'fab250'], mi8amtsh: ['ataka'],
            f8e: ['aim9d', 'aim9c'], mirage3: ['magic1'], ea18g: ['aargm'], mig25rb: ['fab500'],
            f16: ['apkws'], f16v: ['apkws'], f18: ['apkws'], f18c: ['apkws'], f15e: ['apkws'], a10: ['apkws'], harrier2p: ['apkws'], harrier_na: ['apkws'],
            rafale: ['aasm'], gripen_c: ['bk90', 'agm'], gripen_e: ['bk90', 'agm'], ja37: ['agm'], tornado_gr4: ['brimstone'], ef2000: ['brimstone'],
            j10c: ['kd88', 'type500'], j16: ['kd88'], j16d: ['kd88'], jh7a: ['kd88'], jh7a2: ['kd88'], j15: ['kd88'], j15t: ['kd88'], j15dt: ['kd88'], h6k: ['kd88'],
          };
          for (const key in WANT) for (const id of WANT[key]) if (!has(key, id)) bad('missing ' + key + ' ' + id);
          for (const key of ['j10c', 'jh7a', 'j15', 'j15dt']) if (ashmName(AIRCRAFT[key]) !== 'YJ-83K') bad('ashm ' + key + ' ' + ashmName(AIRCRAFT[key]));
          if (ashmName(AIRCRAFT.m2000) !== 'AM39 Exocet') bad('m2000 ashm');
          if (armSpec({ ac: AIRCRAFT.j16 }).name !== 'YJ-91') bad('j16 arm ' + armSpec({ ac: AIRCRAFT.j16 }).name);
          if (armSpec({ ac: AIRCRAFT.su34 }).name !== 'Kh-31P') bad('su34 arm');
          if (kh29Spec({ hasSlamEr: true, hasKd88: true }).name !== 'KD-88' || kh29Spec({ hasSlamEr: true }).name !== 'AGM-84H SLAM-ER') bad('kh29Spec');
          // 로켓은 한 종류만
          {
            const ac = AIRCRAFT.su27, sch = getPylonSchema(ac, 1), sel = {};
            for (const s of sch.stations) sel[s.id] = 'empty';
            sel.S2 = 's8kom:20'; sel.S9 = 's8kom:20'; sel.S3 = 's25ofm:1';
            const L = compilePylonLoadout(ac, sel, 1);
            if (L.rockets !== 40 && L.rockets !== 1) bad('rocket mix ' + L.rockets + ' ' + L.rocketKind);
          }
          // 저장 이전: Brimstone 환급 1회 · CM-400AKG → KD-88
          {
            const st = _makeInitialTechTreeState();
            Object.assign(st.unlockedWpn, { us_brimstone: true, kr_brimstone: true, eu_brimstone: true, cn_cm400akg: true });
            const first = retireRemovedWeapons(st), again = retireRemovedWeapons(st);
            if (!first || again || st.kp.usa !== 24 || !st.unlockedWpn.cn_kd88 || !st.unlockedWpn.eu_brimstone) bad('retire ' + first + ' ' + again + ' ' + st.kp.usa);
          }
          // 신규 무장 실사격: KD-88 · AIM-9C · S-25OFM · Magic 1
          {
            const make = (key, ids) => {
              const ac = AIRCRAFT[key], sch = getPylonSchema(ac, 1), sel = {};
              for (const s of sch.stations) sel[s.id] = 'empty';
              for (const id of ids) {
                const s = sch.stations.find((x) => sel[x.id] === 'empty' && x.options.some((o) => o.wpnId === id));
                if (!s) throw new Error('no station ' + key + ' ' + id);
                sel[s.id] = s.options.find((o) => o.wpnId === id).key;
              }
              return compilePylonLoadout(ac, sel, 1);
            };
            const kd = make('j16', ['kd88']);
            if (!(kd.slamer === 1 && kd.hasKd88)) bad('kd88 compile ' + kd.slamer);
            const c9 = make('f8e', ['aim9c', 'aim9d']);
            if (!(c9.aim7 > 0 && c9.aim7Type === 'aim9c' && c9.aim9 > 0)) bad('aim9c compile ' + c9.aim7 + ' ' + c9.aim7Type + ' ' + c9.aim9);
            const s25 = make('su25sm3', ['s25ofm']);
            if (!(s25.rockets === 1 && s25.rocketKind === 's25ofm' && rocketSpec({ rocketKind: 's25ofm' }).name === 'S-25OFM')) bad('s25 compile');
            for (const [key, id, want] of [['j16', 'kd88', 'KD-88'], ['f15k', 'slamer', 'AGM-84H SLAM-ER']]) {
              const W = newWorld({ difficulty: 'normal', loadout: 0, aircraft: key, mission: 3, air: true, god: true, customLoadout: make(key, [id]) });
              W.player.kh29Pt = [W.player.pos[0] + 20000, 0, W.player.pos[2]];
              fireKh29(W);
              const m = W.kh29s[0];
              if (!m || m.name !== want) bad('fire ' + key + ' ' + (m ? m.name : 'none'));
            }
            if (!(maxLaunchRange('aim9c', 5000) === 16000)) bad('aim9c range ' + maxLaunchRange('aim9c', 5000));
          }
          TECH_TREE_CFG.enabled = savedEnabled;
          return fails;
        })();
        if (fails.length) throw new Error(fails.slice(0, 8).join('; '));
      } finally { msg = _msg; call = _call; }
    });
    // 4b-FIX8) 헬기 SAS 조종 · 조종사 평지 배치 · 유도 확산탄 도달 판정
    tryRun('Helicopter SAS handling, pilot placement and smart cluster reach', () => {
      const _msg = msg, _call = call, savedAll = TECH_TREE_STATE.unlockAll, savedCease = isTestCeasefire;
      msg = () => {}; call = () => {}; TECH_TREE_STATE.unlockAll = true; isTestCeasefire = () => true;
      try {
        const ok = (c, t) => { if (!c) throw new Error(t); };
        const dt = 1 / 60, gh = terrainH(0, 0);
        const K = (o) => Object.assign({ pitch: 0, roll: 0, yaw: 0, collUp: false, collDn: false, brake: false }, o || {});
        const heli = (wind) => {
          const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'uh60m', mission: 1, air: true, god: false });
          w.env.windVec = [wind, 0, 0]; w.env.gustStrength = 0;
          const P = w.player; P.pos = [0, gh + 300, 0]; P.vel = [0, 0, 0]; P.onGround = false; P.f = [0, 0, 1]; P.u = [0, 1, 0]; P.r = [1, 0, 0]; initHeliState(P, true);
          return [w, P];
        };
        const run = (w, P, sec, inp) => { for (let i = 0; i < sec * 60; i++) stepHelicopterPlayer(w, P, K(inp), dt); };
        const slipDeg = (P) => Math.abs(Math.atan2(P.vel[0] * Math.cos(P.heliYaw) - P.vel[2] * Math.sin(P.heliYaw), P.vel[0] * Math.sin(P.heliYaw) + P.vel[2] * Math.cos(P.heliYaw))) / D2R;
        { const [w, P] = heli(15); run(w, P, 20); ok(Math.hypot(P.pos[0], P.pos[2]) < 3, 'SAS hover must hold position in wind');
          run(w, P, 15, { pitch: -0.5 }); ok(slipDeg(P) < 3, 'no crosswind sideslip in forward flight: ' + slipDeg(P).toFixed(0));
          run(w, P, 3, { pitch: -0.5, roll: 0.6 }); ok(slipDeg(P) < 8, 'banked turn keeps the nose on the flight path: ' + slipDeg(P).toFixed(0));
          run(w, P, 3, { pitch: -0.5 }); ok(slipDeg(P) < 3, 'sideslip settles after the turn'); }
        { const [w, P] = heli(0); P.pos[1] = gh + 60; let worst = 0;
          for (let i = 0; i < 60 * 60 && !P.onGround; i++) { stepHelicopterPlayer(w, P, K({ collDn: true }), dt); worst = Math.min(worst, P.vel[1]); }
          ok(P.onGround && P.alive && P.hp === P.ac.hp && worst > -5.5 && !P.heliVrs, 'holding Ctrl lands softly: worst ' + worst.toFixed(1));
          run(w, P, 3); ok(P.onGround && P.heliCollective < 0.2, 'stays down after touchdown');
          run(w, P, 3, { collUp: true }); ok(!P.onGround, 'Space lifts off again'); const y = P.pos[1]; run(w, P, 6); ok(Math.abs(P.vel[1]) < 0.5 && P.pos[1] >= y, 'releasing holds altitude'); }
        { const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 1, air: true, god: true });
          w.cutscene = null; const P = w.player; P.pos = [60000, terrainH(60000, 40000) + 1500, 40000]; P.vel = [0, 0, 200];
          requestEject(w); requestEject(w);
          for (let i = 0; i < 3600 && !(w.eject && w.eject.choosing) && !w.over; i++) stepEjection(w, dt);
          ok(chooseRescueHeli(w, 0), 'rescue must start');
          const R = w.rescue, moved = Math.hypot(R.pilot[0] - 60000, R.pilot[2] - 40000);
          ok(moved <= RESCUE_SPEC.spotMaxDist && isFlatSpot(w, R.pilot[0], R.pilot[2]), 'pilot waits on flat ground within 10 km of the touchdown: ' + moved.toFixed(0));
          ok(Math.hypot(w.player.pos[0] - R.base[0], w.player.pos[2] - R.base[2]) < 1, 'rescue helicopter starts at the base'); }
        for (const [agl, dive, want] of [[400, 0, false], [3000, 0, true], [800, 30, true]]) {
          const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 2, air: true });
          const P = w.player; w.ground = []; w.allies = []; w.bombs = [];
          let top = -1e9; for (let z = -500; z < 9000; z += 250) top = Math.max(top, terrainH(0, z));
          const f = [0, -Math.sin(dive * D2R), Math.cos(dive * D2R)];
          P.pos = [0, top + agl, 0]; P.f = f; P.r = [1, 0, 0]; P.u = V.cross(f, [1, 0, 0]); if (P.u[1] < 0) P.u = V.mul(P.u, -1);
          P.vel = V.mul(f, 230); P.onGround = false; P.wsel = 5; P.bombType = 'cbu105'; P.st.bomb = 2; P.bombArms = [0.5, 0.5]; P.bombSide = 1;
          const c = ccipPoint(P), tgt = mkGround('tank', c.pos[0], c.pos[2], { hp: 1e9, hpMax: 1e9, radius: 4 }); w.ground.push(tgt); P.kh29Pt = tgt.pos.slice();
          const rs = bombLaunchState(P);
          ok(smartClusterReach('cbu105', rs.pos, rs.vel, wcmdPickTarget(w, P, BOMB.cbu105)) === want, 'CBU-105 reach at ' + agl + 'm dive ' + dive);
          const cv = document.getElementById('c').getContext('2d'); updateCamera(w, 'cockpit', dt, {}); drawCcip(cv, w);
        }
      } finally { msg = _msg; call = _call; TECH_TREE_STATE.unlockAll = savedAll; isTestCeasefire = savedCease; }
    });
    // 4c) ADF-11F cockpit heavy damage -> immediate RAW-F detach, no unmanned cockpit instakill
    tryRun('ADF-11F RAW-F cockpit detach & no instakill', () => {
      const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'adf11f', mission: 1, air: true });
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
    tryRun('BattlePass Wave2~4 (S3~S8) data integrity', () => {
      if (typeof BP_SEASONS_PENDING === 'undefined') throw new Error('BP_SEASONS_PENDING missing');
      // S5~S8: 이름 형식·웨이브·T15/T30 키(§9.1·§9.10)와 시즌별 칭호 4·도장 4·화염 3 (T2/12/22/30 · T3/10/18/29 · T6/14/26)
      const W34 = [
        ['s5_azure_trident', 'SEASON 05 · AZURE TRIDENT', 'S5 · AZURE TRIDENT', 3, 'xf10f', 'fa36'],
        ['s6_explosive_hammer', 'SEASON 06 · EXPLOSIVE HAMMER', 'S6 · EXPLOSIVE HAMMER', 3, 'xb70a', 'xfa33b'],
        ['s7_deception_intercept', 'SEASON 07 · DECEPTION INTERCEPT', 'S7 · DECEPTION INTERCEPT', 4, 'yf12a', 'ea36'],
        ['s8_rising_halo', 'SEASON 08 · RISING HALO', 'S8 · RISING HALO', 4, 'xfv12a', 'xfa33a'],
      ];
      for (const [sid, nm, sn, wave, t15, t30] of W34) {
        const sd = BP_SEASONS_PENDING[sid];
        if (!sd) throw new Error('pending season def missing: ' + sid);
        if (sd.id !== sid || sd.name !== nm || sd.shortName !== sn || sd.wave !== wave || sd.t15Key !== t15 || sd.t30Key !== t30 || sd.maxTier !== 30 || sd.xpPerTier !== 1000) throw new Error(sid + ' season header mismatch');
        const tiersOf = (tbl) => Object.values(tbl).filter((o) => o.seasonId === sid).map((o) => o.tier).sort((a, b) => a - b).join(',');
        if (tiersOf(BP_TITLES) !== '2,12,22,30') throw new Error(sid + ' titles must be T2/12/22/30: ' + tiersOf(BP_TITLES));
        if (tiersOf(BP_SKINS) !== '3,10,18,29') throw new Error(sid + ' skins must be T3/10/18/29: ' + tiersOf(BP_SKINS));
        if (tiersOf(BP_FLAMES) !== '6,14,26') throw new Error(sid + ' flames must be T6/14/26: ' + tiersOf(BP_FLAMES));
        for (const o of Object.values(BP_SKINS).filter((x) => x.seasonId === sid)) {
          if (!Array.isArray(o.body) || !Array.isArray(o.bodyDark) || !Array.isArray(o.accent) || !Array.isArray(o.preview) || !o.desc) throw new Error(sid + ' skin incomplete: ' + o.id);
        }
        // 대기 중인 시즌: 티어 0으로 계산되어 보상·전용 기체가 다른 시즌 진행도로 해금되지 않는다
        if (!BP_SEASONS[sid]) {
          if (bpGetSeasonTier(sid) !== 0) throw new Error(sid + ' pending season must report tier 0');
          if (AIRCRAFT[t15] && bpIsAircraftUnlocked(t15)) throw new Error(t15 + ' must stay locked while ' + sid + ' is pending');
          if (bpGetSeasonList().some((s) => s.id === sid)) throw new Error(sid + ' pending season must not be listed in the UI');
          if (bpSetActiveSeason(sid) || bpUnlockSeasonWithTicket(sid).ok) throw new Error(sid + ' pending season must not be unlockable');
        }
      }
      const st0 = _makeInitialBpState();
      if (BP_SEASON_ORDER.length !== 8 || BP_SEASON_ORDER.some((sid) => !st0.seasons[sid] || st0.seasons[sid].unlocked)) throw new Error('initial BP state must hold every season in BP_SEASON_ORDER (locked)');
      for (const sid of ['s3_phantom_meridian', 's4_iron_tempest', 's5_azure_trident', 's6_explosive_hammer', 's7_deception_intercept', 's8_rising_halo']) {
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
      // S5~S8 전용 기체가 모두 완성 → 8개 시즌 전부 등록되어 UI에 노출 (S7: YF-12A + EA-36 / S8: XFV-12A + XFA-33A)
      const reg = { s5_azure_trident: ['xf10f', 'fa36'], s6_explosive_hammer: ['xb70a', 'xfa33b'], s7_deception_intercept: ['yf12a', 'ea36'], s8_rising_halo: ['xfv12a', 'xfa33a'] };
      for (const sid of Object.keys(reg)) {
        if (!reg[sid].every((k) => !!AIRCRAFT[k])) throw new Error(sid + ' exclusive aircraft missing: ' + reg[sid].join('/'));
        if (!BP_SEASONS[sid] || !bpGetSeasonList().some((s) => s.id === sid)) throw new Error(sid + ' must be registered and listed once ' + reg[sid].join(' + ') + ' exist');
      }
      if (Object.keys(BP_SEASONS).length !== 8 || bpGetSeasonList().length !== 8 || BP_SEASON_ORDER.some((sid) => !BP_SEASONS[sid])) throw new Error('all 8 seasons must be registered: ' + Object.keys(BP_SEASONS).join(','));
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
          e.hp = e.hpMax = 1e9; e.subsys = null;   // 조준 오차만 보는 검사: 표적이 도중에 격추되면 리드 해가 사라진다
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
      const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'adf01helios', mission: 1, air: true });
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
        const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: k, mission: 1, air: true });
        for (let i = 0; i < 240; i++) stepWorld(w, { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false }, 1 / 60);
        const P = w.player;
        if (!P.alive || !Number.isFinite(P.pos[0]) || !Number.isFinite(V.len(P.vel))) throw new Error(k + ' flight smoke failed');
        drawWorld(rctx, w); drawHud(rctx, w);
      }
      // YF-23A: 내부 무장창 AIM-120 4발 + AIM-9 2발 / YA-9A: 폭탄 · AGM-65 · AIM-9M
      const wy = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'yf23a', mission: 1, air: true });
      if (wy.player.st.aim120 !== 4 || wy.player.st.aim9 !== 2) throw new Error('YF-23A default stores wrong: ' + JSON.stringify(wy.player.st));
      const wa = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'ya9a', mission: 1, air: true });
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
        const rw = newWorld({ difficulty: 'normal', loadout: 0, aircraft: rk, mission: 1, air: true });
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
      const rwDmg = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'sr71a', mission: 1, air: true });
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
        // Quantitative check 2: 전술핵 1발 28% × (루트 가산 절반) × 정찰 ×1.5 — 2발로 본진 만피를 무너뜨리려면 정찰 + ALPHA급 루트 4게이트 이상 (asm_routes.js NUKE)
        const NK = ASM_ROUTES_LIB.NUKE;
        const nukeTwo = (routeId, gates, recon) => 2 * NK.hpFrac * ASM_ROUTES_LIB.combineWithRecon(ASM_ROUTES_LIB.nukeRouteMul(gates > 0 ? ASM_ROUTES_LIB.routeMul(routeId, gates, false) : 1), recon);
        if (NK.hpFrac !== 0.28 || NK.routeWeight !== 0.5) throw new Error('NUKE constants changed: ' + JSON.stringify(NK));
        if (nukeTwo(0, 0, 1.5) >= 1 || nukeTwo(0, 0, 1) >= 1) throw new Error('Nuke with recon only (or nothing) must not kill a full-HP base');
        if (nukeTwo(10, 9, 1) >= 1) throw new Error('Nuke with the hardest route but no recon must not kill a full-HP base: ' + nukeTwo(10, 9, 1));
        if (nukeTwo(1, 3, 1.5) >= 1 || nukeTwo(2, 3, 1.5) >= 1) throw new Error('Nuke + recon on STRAIGHT / SHALLOW-S must not kill');
        if (nukeTwo(3, 3, 1.5) >= 1) throw new Error('ALPHA with only 3/5 gates must not kill');
        if (nukeTwo(3, 4, 1.5) < 1 || nukeTwo(3, 5, 1.5) < 1 || nukeTwo(10, 9, 1.5) < 1) throw new Error('Nuke + recon + ALPHA 4+ gates must kill a full-HP base');
      }

      // Quantitative check 3: AI Recon unit marks enemy and applies x2.0
      const aiW = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f15', mission: 1, air: true });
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
      const srW = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'sr71a', mission: 1, air: true });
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
      const mpW = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 1, air: true });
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
        ['x02s', 'MULTIROLE'],
        ['xfa27', 'MULTIROLE'],
        ['fa36', 'MULTIROLE'],
        ['xfa33a', 'FIGHTER'],
        ['ea36', 'SEAD_EW'],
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
        ['ch53k', 'TRANSPORT_HELI'],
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
      const hw = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'ah64e', mission: 1, air: true });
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
      const z10w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'z10me', mission: 1, air: true });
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
      const kaW = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'ka52', mission: 1, air: true });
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
      for (const tk of ['uh60m', 'mi8amtsh', 'z20']) {   // CH-53K는 도어 총좌라 고정 포드 검사에서 제외
        const tw = newWorld({ difficulty: 'normal', loadout: 0, aircraft: tk, mission: 1, air: true });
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
      const stW = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 1, air: true });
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
      // 바람은 속도 벡터(대기속도)를 가속하지 않고 지상 위치만 밀어낸다 (기수 자동 요잉 방지)
      const pxBeforeWind = stP.pos[0];
      const vxBeforeWind = stP.vel[0];
      stepPlayer(stW, stP, { pitch: 0, roll: 0, yaw: 0, thr: 0.65 }, 0.1);
      if (!(stP.pos[0] - pxBeforeWind - stP.vel[0] * 0.1 > 0.3)) {
        throw new Error('Fixed-wing wind drift did not push aircraft ground position laterally in storm');
      }
      if (Math.abs(stP.vel[0] - vxBeforeWind) > 0.5) {
        throw new Error('Wind must not accelerate the airspeed vector (vx ' + vxBeforeWind.toFixed(2) + ' -> ' + stP.vel[0].toFixed(2) + ')');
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
      for (const hk of ['ah64e', 'ka52', 'z10me', 'uh60m', 'mi8amtsh', 'z20', 'ch53k']) {
        const hw2 = newWorld({ difficulty: 'normal', loadout: 0, aircraft: hk, mission: 1, air: false });
        drawTopDownDamageDoll(rctx, hw2.player, 300, 600, 1.25);
        drawAircraftStatusPanel(rctx, hw2, hw2.player);
      }
      // 15+5+1 Combined-Arms Surface Units (5 Land + 5 Naval x 3 AWACS Factions, Multiplayer-Only)
      if (typeof SURFACE_CLASS_ORDER === 'undefined' || SURFACE_CLASS_ORDER.length !== 6) {
        throw new Error('SURFACE_CLASS_ORDER must define 6 classes');
      }
      const expectedKmh = { MBT: 60, IFV: 80, APC: 100, SPAAG: 70, MLRS: 90, SABOTEUR: 105 }; // 기준 속도(km/h), 육상은 LAND_SPEED_SCALE 배율 적용
      for (const cls of SURFACE_CLASS_ORDER) {
        if (AIRCRAFT[cls.toLowerCase()] || AIRCRAFT['surf_' + cls.toLowerCase()]) {
          throw new Error('Surface class ' + cls + ' must remain multiplayer-only (not in AIRCRAFT)');
        }
        for (const aw of ['e737', 'a100', 'kj2000']) {
          const landSpec = getSurfaceSpec(cls, aw, false);
          const navalSpec = getSurfaceSpec(cls, aw, true);
          if (!landSpec || landSpec.maxKmh !== Math.round(expectedKmh[cls] * LAND_SPEED_SCALE)) {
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
      const sw = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 5, air: false });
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
      const bw = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 1, air: true });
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
      const sw2 = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 5, air: false });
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
    const VALID_ROCKET_KINDS = new Set(['hydra70', 's8kom', 'zuni', 'sneb68', 's24b', 'type90', 's5', 's13', 's25ofm']);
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
      if (typeof buildArticulatedAircraftRig === 'function') {
        for (const k of acKeys) {
          const ac = AIRCRAFT[k];
          const mk = (ac && ac.model) || k;
          const M = MODELS[mk] || MODELS[k];
          if (!M) continue;
          const fakeA = { ac, pos: [0, 3000, 0], vel: [0, 0, 220], f: [0, 0, 1], r: [1, 0, 0], u: [0, 1, 0], ab: true, visTvcPitch: 0.5, visTvcYaw: 0.3, visTvcRoll: 0.2, visReverser: 0.5, gear: true, flap: 1, sb: 0.5, sweep: ac.swing ? ac.swing.max : undefined, morph: ac.morph ? 0.5 : undefined };
          if (ac.swing) {
            const outMin = buildArticulatedAircraftRig(Object.assign({}, fakeA, { sweep: ac.swing.min }), M, 500);
            for (const part of (outMin.parts || [])) for (const v of part[0]) if (!v.every(Number.isFinite)) { dataErrs.push('rig(' + k + ') non-finite vertex at min sweep'); break; }
          }
          const out = buildArticulatedAircraftRig(fakeA, M, 500);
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
        const fw = newWorld({ difficulty: 'normal', loadout: 0, aircraft: k, mission: 1, air: true });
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
      const gW = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 1, air: true, god: true });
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
        const rw = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 1, air: true, god: true });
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
      const sW = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 1, air: true, god: true });
      sW.god = true;
      const sP = sW.player;
      sP.pos = [0, 3000, 0]; sP.vel = [0, 0, 220]; sP.f = [0, 0, 1]; sP.r = [1, 0, 0]; sP.u = [0, 1, 0]; sP.w = [0, 0, 0]; sP.wd = [0, 0, 0];
      stepPlayer(sW, sP, { pitch: 0.5, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false }, 1 / 60);
      if (!(sP.wd[0] > 0 && Number.isFinite(sP.wd[0]))) throw new Error('2nd-order angular acceleration p.wd[0] did not engage');
      const zW = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'x40', mission: 1, air: true, god: true });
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
      const hw = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 1, air: true });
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
      const aw = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f15', mission: 1, air: true });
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
      const mw = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'rafale', mission: 1, air: true });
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
      const tW = newWorld({ difficulty: 'apex', loadout: 0, aircraft: 'tu22m3', mission: 1, air: true });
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
      const samW = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 2, air: true });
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
      const m12W = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 12, air: true, god: true });
      m12W.cutscene = null;
      const shT0 = m12W.stonehenge ? m12W.stonehenge.t : 0;
      for (let i = 0; i < 60; i++) stepWorld(m12W, { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false }, 1 / 60);
      const shDt = (m12W.stonehenge ? m12W.stonehenge.t : 0) - shT0;
      if (Math.abs(shDt - 1.0) > 0.08) {
        throw new Error('MIS-02 failed: M12 stonehenge.t advanced by ' + shDt.toFixed(3) + 's in 60 ticks');
      }
      const m13W = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 13, air: true, god: true });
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
      const capW = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 1, air: true });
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
      const cmW = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 1, air: true });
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
      const lW = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 1, air: true });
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
      const cw = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f86f', mission: 1, air: true });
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
      const nrw = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f86f', mission: 1, air: true });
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
      const dmgW = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f15', mission: 1, air: true });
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
  if (!/case 'Backspace':[^\n]*\n\s*case 'End':/.test(mainSrc)) {
    fail('MAIN-LOOP', 'main.js must route Backspace to the ejection handler next to End');
  }
  if (!/MAX_SIM_STEPS\s*=\s*3/.test(mainSrc)) {
    fail('MAIN-LOOP', 'main.js frame() must enforce MAX_SIM_STEPS = 3 tick cap');
  }
}

// 4f-6) 항공기 형상 히트박스 (sim/hit_shape.js)
try {
  const errs = vm.runInContext(`(() => {
    const errs = [];
    const mk = (kind, extra) => mkAc(kind, [0, 3000, 0], [0, 0, 250], Object.assign({ side: 1, radius: 6, hp: 1e6, hpMax: 1e6 }, extra));
    const dt = 1 / 60;
    // from: 탄이 오는 방향, off: 통과 지점
    const shoot = (T, from, off) => {
      const vel = V.add(T.vel, V.mul(from, -900));
      for (let k = 0; k < 40; k++) {
        const p0 = V.add(V.madd(T.pos, T.vel, -dt), V.add(off, V.mul(from, 300 - k * 15)));
        const z = hitShapeTest(T, p0, vel, dt, 0);
        if (z) return z.part;
      }
      return 'miss';
    };
    const expect = (label, got, want) => { if (got !== want) errs.push(label + ': ' + got + ' (expected ' + want + ')'); };
    const f16 = mk('escort', { model: 'f16' });
    expect('rear center', shoot(f16, [0, 0, -1], [0, 0, 0]), 'eng');
    expect('rear right wing', shoot(f16, [0, 0, -1], [4.5, 0, 0]), 'wingR');
    expect('head-on center', shoot(f16, [0, 0, 1], [0, 0, 0]), 'radome');
    expect('beam center', shoot(f16, [1, 0, 0], [0, 0, 0]), 'fuselage');
    expect('top cockpit', shoot(f16, [0, 1, 0], [0, 0, 5]), 'cockpit');
    expect('6.5 m above (inside old sphere)', shoot(f16, [1, 0, 0], [0, 6.5, 0]), 'miss');
    const big = mk('bomber', { scale: [3.0, 2.0, 3.2], radius: 14 });
    if (shoot(big, [0, 1, 0], [14, 0, -10]) === 'miss') errs.push('drawn-size bomber wing outside the old radius must be hit');
    const ch53 = mk('escort', { model: 'ch53k' });
    expect('heli tail boom', shoot(ch53, [1, 0, 0], [0, 0.2, -6]), 'tailRotor');
    if (hitShapeTest(mk('tank', { model: null }), [0, 3000, 0], [0, 0, 900], dt, 0) !== null) errs.push('non-aircraft must keep the sphere test');
    const cut = mk('escort', { model: 'f16' });
    initAirSubsystems(cut).wingR.dead = true;
    expect('severed wing', shoot(cut, [0, 1, 0], [5, 0, -2]), 'miss');
    let pads = 0;
    for (const k of Object.keys(AIRCRAFT)) {
      const m = hitMeshOf({ kind: 'player', ac: AIRCRAFT[k] });
      if (!m || !m.tris.length || !(m.pad >= HIT_SHAPE.pad && m.pad <= HIT_SHAPE.padSmall)) { errs.push('no hit mesh: ' + k); continue; }
      const T = mk('player', { ac: AIRCRAFT[k] });
      for (const from of [[0, 0, -1], [1, 0, 0], [0, 1, 0]]) if (shoot(T, from, [0, 0, 0]) === 'miss') errs.push(k + ': center shot missed from ' + from);
      pads++;
    }
    if (pads !== Object.keys(AIRCRAFT).length) errs.push('hit mesh count ' + pads);
    // stepBullet 연동: 후방에서 우측 날개를 쏘면 우측 주익이 손상되고 착탄 부위 전달값은 남지 않는다
    const w = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 1, air: true });
    const tgt = mk('escort', { model: 'f16', code: 'B' });
    initAirSubsystems(tgt);
    w.escorts = [tgt]; w.bombers = []; w.ground = []; w.allies = [];
    const bl = { pos: V.add(tgt.pos, [4.5, 0, -30]), vel: [0, 0, 1150], side: 0, t: 0, dmg: 5, alive: true, life: 2, noGravity: true };
    for (let i = 0; i < 10 && bl.alive; i++) { tgt.pos = V.madd(tgt.pos, tgt.vel, dt); stepBullet(w, bl, dt); }
    if (bl.alive || !(tgt.subsys.wingR.dmg > 0) || tgt.subsys.engR.dmg > 0 || tgt.subsys.engL.dmg > 0) errs.push('stepBullet rear wing shot: alive=' + bl.alive + ' wingR=' + tgt.subsys.wingR.dmg + ' eng=' + tgt.subsys.engR.dmg);
    if (w._hitZone) errs.push('_hitZone left set after stepBullet');
    // stepMissile 연동: 기체에 닿아야 명중. 예전 구 판정 안(중심에서 8 m 위)을 지나가면 빗나간다
    const msl = (offY) => {
      const mw = newWorld({ difficulty: 'normal', loadout: 0, aircraft: 'f16', mission: 1, air: true });
      const t = mk('escort', { model: 'f16', code: 'B' });
      initAirSubsystems(t);
      mw.escorts = [t]; mw.bombers = []; mw.ground = []; mw.allies = []; mw.wingmen = []; mw.missiles = []; mw.decoys = [];
      const P = mw.player;
      P.pos = V.add(t.pos, [-900, offY, 0]); P.f = [1, 0, 0]; P.r = [0, 0, -1]; P.u = [0, 1, 0]; P.vel = [250, 0, 0];
      const m = launch(mw, P, 'aim120', t);
      m.lost = true; m.pos = V.add(t.pos, [-60, offY, 0]); m.vel = [900, 0, 250];   // 유도 없이 옆에서 통과
      for (let i = 0; i < 12 && m.alive; i++) { m.vel = [900, 0, 250]; t.pos = V.madd(t.pos, t.vel, dt); m.pos[1] = t.pos[1] + offY; stepMissile(mw, m, dt); }
      return { hit: !m.alive, dmg: Object.values(t.subsys).reduce((s2, p) => s2 + ((p && p.dmg) || 0), 0) + (t.alive ? 0 : 1), zone: mw._hitZone };
    };
    const through = msl(0), above = msl(8);
    if (!through.hit || !(through.dmg > 0)) errs.push('AAM through the airframe must hit: ' + JSON.stringify(through));
    if (above.hit || above.dmg > 0) errs.push('AAM passing 8 m above must miss: ' + JSON.stringify(above));
    if (through.zone) errs.push('_hitZone left set after stepMissile');
    return errs;
  })()`, ctx);
  for (const e of errs) fail('HITSHAPE', e);
} catch (e) {
  fail('HITSHAPE', e.stack || e.message);
}
// 4f-7) 교범 본문(docs/manual-series)이 게임 데이터를 따라오는지: 새 적 기종 · 기체 키 누락 검사
try {
  const dir = path.join(REPO, 'docs', 'manual-series');
  const game = JSON.parse(vm.runInContext('JSON.stringify({ enemies: Object.keys(ENEMY_TYPES), aircraft: Object.keys(AIRCRAFT) })', ctx));
  for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.cjs'))) {
    const def = require(path.join(dir, f));
    for (const k of def.aircraft || []) if (!game.aircraft.includes(k)) fail('MANUAL', f + ': unknown aircraft ' + k);
    if (def.id === 'threat-guide') for (const code of game.enemies) if (!def.notes[code]) fail('MANUAL', f + ': no engagement note for enemy ' + code);
  }
} catch (e) {
  fail('MANUAL', e.stack || e.message);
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

// 4g-2) 서버 JTAC ASM 권위 판정 (ws 모듈 없이도 검증되도록 이 블록에서만 ws를 스텁으로 대체해 mp-server.cjs를 로드)
//       서버 게이트 진행 → 소비(asmSpent) · 본진 명중 배율 · JTAC 사망 시 취소/DRAINING · 봇 JTAC 무작위 지정(사람 JTAC 우선) ·
//       해상 중앙 해역 점령/호위함 증원 정지·재개 · DFM 봉쇄 회차 · 스트라이크 윈도우 자동 만료 제거
try {
  const Module = require('module');
  const origLoad = Module._load;
  const srvPath = path.join(REPO, 'electron', 'mp-server.cjs');
  let srv;
  Module._load = function (req, ...rest) {
    if (req === 'ws') return { WebSocketServer: class {}, WebSocket: { OPEN: 1 } };
    return origLoad.call(this, req, ...rest);
  };
  try {
    delete require.cache[require.resolve(srvPath)];
    srv = require(srvPath);
  } finally {
    Module._load = origLoad;
    delete require.cache[require.resolve(srvPath)];
  }
  const L = srv.ASM_LIB;
  if (!L || !Array.isArray(L.ROUTES) || L.ROUTES.length !== 10) throw new Error('server must load public/game/data/asm_routes.js (ASM_LIB)');
  const src = fs.readFileSync(srvPath, 'utf8');
  if (src.indexOf('c.strikeWindowT = c.strikeWindowMax') >= 0 || src.indexOf('150초 스트라이크 윈도우') >= 0) {
    fail('MP-ASM', 'radar capture must persist until neutralized (strike window auto-expiry must stay removed)');
  }
  const mkLand = () => {
    const c = srv.createCapitalConquestState(26000, 'URBAN_CAPITAL', undefined, 42);
    c.radarSite.owner = 'BLUE';
    c.captureEpoch.BLUE = 1;
    return c;
  };
  const flyServer = (c, peer, plan, skipLastLeg) => {
    const base = c.bases[plan.targetTeam].pos;
    const g0 = plan.gates[0].pos;
    const ox = g0[0] - base[0], oz = g0[2] - base[2], ol = Math.hypot(ox, oz);
    const pts = [[g0[0] + ox / ol * 2000, 400, g0[2] + oz / ol * 2000]];
    for (const g of plan.gates) pts.push([g.pos[0], 400, g.pos[2]]);
    if (!skipLastLeg) {
      const last = plan.gates[plan.gates.length - 1].pos;
      pts.push([base[0], 400, base[2]]);
      pts.push([base[0] + (base[0] - last[0]) * 0.5, 400, base[2] + (base[2] - last[2]) * 0.5]);
    }
    const evs = [];
    let prev = null;
    let t = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const d = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const n = Math.max(1, Math.ceil(d / 30));
      const f = [(b[0] - a[0]) / d, 0, (b[2] - a[2]) / d];
      for (let k = 1; k <= n; k++) {
        const p = [a[0] + (b[0] - a[0]) * k / n, 400, a[2] + (b[2] - a[2]) * k / n];
        peer.pos = p; peer.fwd = f; t += 100;
        const ev = srv.stepPeerAsmRun(c, peer, prev, 0.1, t);
        if (ev) evs.push(ev.type);
        prev = p;
      }
    }
    return evs;
  };
  // (1) 사람 JTAC 플랜 → 타격기 완주 → 소비 · 배율(나선 상한 2.2) · 저속기 ×1.2
  {
    const c = mkLand();
    const players = new Map();
    const J = { id: 'J', team: 'BLUE', branch: 'SURFACE', surfaceClass: 'IFV', alive: true, connected: true, pos: [0, 0, c.bases.RED.pos[2] + 18500], hp: 300 };
    players.set('J', J);
    if (!srv.jtacZoneOkFor(c, 'BLUE', J.pos).ok) fail('MP-ASM', 'JTAC 18.5 km from enemy base must be inside the 20 km zone');
    const plan = srv.createAsmPlan(c, 'BLUE', { routeId: 10, ipIdx: 4, byPeerId: 'J', byCallsign: 'J' }, 0);
    if (!plan || plan.gates.length !== 9 || plan.targetTeam !== 'RED') fail('MP-ASM', 'createAsmPlan SPIRAL must build 9 world gates toward RED');
    const A = { id: 'A', team: 'BLUE', aircraft: 'f15e', alive: true, connected: true, branch: 'AIR', fwd: [0, 0, -1], spd: 300 };
    players.set('A', A);
    let bonus = null;
    let lastGateT = 0;
    const evs = [];
    {
      const base = c.bases.RED.pos;
      const g0 = plan.gates[0].pos;
      const ox = g0[0] - base[0], oz = g0[2] - base[2], ol = Math.hypot(ox, oz);
      const pts = [[g0[0] + ox / ol * 2000, 400, g0[2] + oz / ol * 2000]];
      for (const g of plan.gates) pts.push([g.pos[0], 400, g.pos[2]]);
      const last = plan.gates[plan.gates.length - 1].pos;
      pts.push([base[0], 400, base[2]]);
      pts.push([base[0] + (base[0] - last[0]) * 0.5, 400, base[2] + (base[2] - last[2]) * 0.5]);
      let prev = null, t = 0;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        const d = Math.hypot(b[0] - a[0], b[2] - a[2]);
        const n = Math.max(1, Math.ceil(d / 30));
        const f = [(b[0] - a[0]) / d, 0, (b[2] - a[2]) / d];
        for (let k = 1; k <= n; k++) {
          const p = [a[0] + (b[0] - a[0]) * k / n, 400, a[2] + (b[2] - a[2]) * k / n];
          A.pos = p; A.fwd = f; t += 100;
          const ev = srv.stepPeerAsmRun(c, A, prev, 0.1, t);
          if (ev) evs.push(ev.type);
          if (ev && (ev.type === 'START' || ev.type === 'GATE' || ev.type === 'COMPLETE')) lastGateT = t;
          if (!bonus && A.asmRun && A.asmRun.active && A.asmRun.completed) bonus = srv.computeAsmBaseHitBonus(c, A, { role: 'STRIKE', canAsm: true, isNukeStrike: false }, t);
          prev = p;
        }
      }
    }
    if (evs[0] !== 'START' || evs.filter((e) => e === 'GATE').length !== 7 || evs.indexOf('COMPLETE') < 0 || evs[evs.length - 1] !== 'END') fail('MP-ASM', 'server SPIRAL run events: ' + evs.join('>'));
    if (!bonus || !bonus.asmBonus || bonus.gates !== 9 || Math.abs(bonus.asmMul - 2.2) > 1e-6) fail('MP-ASM', 'server base-hit ASM bonus must be route mul (SPIRAL full = 2.2): ' + JSON.stringify(bonus));
    if (!A.asmSpent) fail('MP-ASM', 'completed ASM run must mark the aircraft spent until rearm');
    // 런 종료 후 투하 무장 가산 창: 마지막 게이트 통과 40초 이내 AND 적 본진 12km 이내
    if (L.POST_RUN.windowSec !== 40 || L.POST_RUN.radiusM !== 12000) fail('MP-ASM', 'POST_RUN constants changed: ' + JSON.stringify(L.POST_RUN));
    const lr0 = A.asmLastRun;
    if (!lr0 || lr0.gates !== 9) fail('MP-ASM', 'finished run must leave a post-run window record');
    else {
      const baseRed = c.bases.RED.pos;
      const nearPos = [baseRed[0] + 4000, 400, baseRed[2] + 4000];
      const farPos = [baseRed[0] + 12500, 400, baseRed[2]];
      const prof = { role: 'STRIKE', canAsm: true, isNukeStrike: false };
      if (lr0.untilMs !== lastGateT + 40000) fail('MP-ASM', 'post-run window must be anchored at the last gate pass: until=' + lr0.untilMs + ' lastGate=' + lastGateT);
      const at = (dtSec, pos) => { A.asmLastRun = Object.assign({}, lr0); return srv.computeAsmBaseHitBonus(c, A, prof, lastGateT + dtSec * 1000, pos, baseRed).asmBonus; };
      if (!at(5, nearPos) || !at(39.5, nearPos)) fail('MP-ASM', 'hit inside 12 km within 40 s of the last gate must keep the ASM bonus');
      if (at(40.5, nearPos)) fail('MP-ASM', 'hit later than 40 s after the last gate must lose the ASM bonus');
      if (at(10, farPos)) fail('MP-ASM', 'hit while the shooter is farther than 12 km from the enemy base must lose the ASM bonus');
      A.asmLastRun = null;
    }
    const slowBonus = (() => { A.asmLastRun = { routeId: 10, gates: 9, untilMs: 1e15, consumed: false }; return srv.computeAsmBaseHitBonus(c, A, { role: 'BOMBER', canAsm: true, isNukeStrike: false }, 0); })();
    if (Math.abs(slowBonus.asmMul - 2.64) > 1e-6) fail('MP-ASM', 'slow aircraft (BOMBER) must get x1.2 after the 2.2 cap: ' + slowBonus.asmMul);
    // 전술핵: 같은 런 기록에서 가산을 받되 base_hit에서 증가분의 절반만 반영(nukeRouteMul), 1발 28%
    A.asmLastRun = { routeId: 3, gates: 5, untilMs: 1e15, consumed: false };
    const nuke = srv.computeAsmBaseHitBonus(c, A, { role: 'MULTIROLE', canAsm: true, isNukeStrike: true }, 0);
    if (!nuke.asmBonus || Math.abs(nuke.asmMul - 1.55) > 1e-6 || Math.abs(L.nukeRouteMul(nuke.asmMul) - 1.275) > 1e-6) fail('MP-ASM', 'nuclear strike ASM route bonus (half weight): ' + JSON.stringify(nuke));
    if (srv.getCapitalBaseDamageProfile('f35c_nuke', 'B61-12', true).nukeHpFrac !== 0.28) fail('MP-ASM', 'server nuke profile must use 28% per bomb');
    A.asmLastRun = null;
    // 소비된 항공기는 같은 플랜에 다시 진입 불가
    A.asmRun = null; A.asmLastRun = null;
    const evs2 = flyServer(c, A, plan, true);
    if (evs2.indexOf('START') >= 0) fail('MP-ASM', 'spent aircraft must not start another ASM run before rearm');
    // (2) JTAC 사망: 첫 게이트 통과기가 없으면 즉시 취소
    J.alive = false;
    const ev1 = srv.evaluateAsmPlans(c, players);
    if (!ev1.length || ev1[0].type !== 'CANCELLED' || c.asmPlans.BLUE) fail('MP-ASM', 'JTAC death without inside aircraft must cancel the plan: ' + JSON.stringify(ev1.map((x) => x.type)));
    // (3) 첫 게이트 통과기가 있으면 DRAINING → 통과기 종료 후 ENDED, 첫 게이트만 통과는 소비 아님
    J.alive = true;
    const plan2 = srv.createAsmPlan(c, 'BLUE', { routeId: 3, ipIdx: 2, byPeerId: 'J', byCallsign: 'J' }, 0);
    const B = { id: 'B', team: 'BLUE', aircraft: 'f15e', alive: true, connected: true, branch: 'AIR', fwd: [0, 0, -1], spd: 320 };
    players.set('B', B);
    let prevB = null;
    for (let z = 0; z <= 2500; z += 30) { const p = [plan2.gates[0].pos[0], 400, plan2.gates[0].pos[2] + 2000 - z]; B.pos = p; srv.stepPeerAsmRun(c, B, prevB, 0.1, z); prevB = p; }
    if (!B.asmRun || !B.asmRun.active || plan2.insidePeerIds.indexOf('B') < 0) fail('MP-ASM', 'aircraft passing the IP ring must be tracked inside the plan');
    if (srv.canDesignateAsmPlan(c, 'BLUE').ok) fail('MP-ASM', 're-designation must be refused while an aircraft is inside the route');
    J.alive = false;
    const ev2 = srv.evaluateAsmPlans(c, players);
    if (!ev2.length || ev2[0].type !== 'DRAINING' || !c.asmPlans.BLUE || c.asmPlans.BLUE.state !== 'DRAINING') fail('MP-ASM', 'JTAC death with inside aircraft must switch to DRAINING');
    srv.finishPeerAsmRun(c, B, 'TEST', 0);
    const ev3 = srv.evaluateAsmPlans(c, players);
    if (!ev3.length || ev3[0].type !== 'ENDED' || c.asmPlans.BLUE) fail('MP-ASM', 'DRAINING plan must end when no aircraft remain inside');
    if (B.asmSpent) fail('MP-ASM', 'passing only the first gate must not consume the ASM');
  }
  // (4) DFM 봉쇄 회차: 같은 captureEpoch에서는 진입 불가
  {
    const c = mkLand();
    const plan = srv.createAsmPlan(c, 'BLUE', { routeId: 1, ipIdx: 2, byPeerId: 'J' }, 0);
    const D = { id: 'D', team: 'BLUE', aircraft: 'f15e', alive: true, connected: true, branch: 'AIR', fwd: [0, 0, -1], spd: 320, asmLockedOutEpoch: 1 };
    const evs = flyServer(c, D, plan, true);
    if (evs.indexOf('START') >= 0) fail('MP-ASM', 'DFM lockout must block ASM for the same capture epoch');
    c.captureEpoch.BLUE = 2;
    D.asmRun = null;
    const evs2 = flyServer(c, D, plan, true);
    if (evs2.indexOf('START') < 0) fail('MP-ASM', 'DFM lockout must clear on the next capture epoch');
    // 헬기·지상 유닛은 ASM 불가
    const H = { id: 'H', team: 'BLUE', aircraft: 'ah64e', alive: true, connected: true, branch: 'AIR', fwd: [0, 0, -1], spd: 320 };
    if (flyServer(c, H, plan, true).indexOf('START') >= 0) fail('MP-ASM', 'helicopters must not run ASM');
    // 개방 상실(레이더 중립화) 시 새 진입 불가
    c.radarSite.owner = 'NEUTRAL';
    const E = { id: 'E', team: 'BLUE', aircraft: 'f15e', alive: true, connected: true, branch: 'AIR', fwd: [0, 0, -1], spd: 320 };
    if (flyServer(c, E, plan, true).indexOf('START') >= 0) fail('MP-ASM', 'new ASM entries must be blocked while the radar site is not held');
  }
  // (5) 봇 JTAC: 사람 JTAC가 구역에 없을 때만, 정차 8초 후 무작위 IP·루트
  {
    const c = mkLand();
    c.surfaceUnits = [{ id: 'U1', team: 'RED', surfaceClass: 'IFV', pos: [500, 0, c.bases.BLUE.pos[2] - 18000], alive: true, hp: 300 }];
    const a1 = srv.stepAiJtacDesignation(c, new Map(), 1000, (n) => n - 1);
    const a2 = srv.stepAiJtacDesignation(c, new Map(), 9500, (n) => n - 1);
    if (a1.length || a2.length !== 1 || !c.asmPlans.RED || c.asmPlans.RED.routeId !== 10 || c.asmPlans.RED.ipIdx !== 4 || !c.asmPlans.RED.byAiUnitId) fail('MP-ASM', 'bot JTAC must designate a random plan after holding 8 s');
    const c2 = mkLand();
    c2.surfaceUnits = [{ id: 'U1', team: 'RED', surfaceClass: 'IFV', pos: [500, 0, c2.bases.BLUE.pos[2] - 18000], alive: true, hp: 300 }];
    const human = new Map([['HJ', { id: 'HJ', team: 'RED', branch: 'SURFACE', surfaceClass: 'IFV', alive: true, connected: true, pos: [0, 0, c2.bases.BLUE.pos[2] - 19000] }]]);
    srv.stepAiJtacDesignation(c2, human, 1000, () => 0);
    srv.stepAiJtacDesignation(c2, human, 9500, () => 0);
    if (c2.asmPlans.RED) fail('MP-ASM', 'bot JTAC must not designate while a human JTAC is in the zone');
    c.surfaceUnits[0].alive = false;
    const ev = srv.evaluateAsmPlans(c, new Map());
    if (!ev.length || ev[0].type !== 'CANCELLED') fail('MP-ASM', 'bot JTAC death must cancel its plan');
  }
  // (6) 해상 N2: 중앙 해역 점령 중 상대 호위함 증원 정지, 중립화 후 남은 시간부터 재개
  {
    const c = srv.createCapitalConquestState(26000, 'NAVAL_FLEET', undefined, 42);
    if (!c.navalZone || c.navalZone.radius !== 10000 || c.radarSite.enabled) fail('MP-ASM', 'naval map must have the 10 km central sea zone and no radar site');
    for (const e of c.escorts.RED) { e.alive = false; e.reinforceT = 60; }
    const blue = new Map([
      ['S1', { id: 'S1', team: 'BLUE', branch: 'SURFACE', surfaceClass: 'APC', alive: true, connected: true, pos: [0, 0, 3000] }],
      ['F1', { id: 'F1', team: 'BLUE', branch: 'AIR', alive: true, connected: true, pos: [0, 3000, 0] }],
      ['F2', { id: 'F2', team: 'BLUE', branch: 'AIR', alive: true, connected: true, pos: [0, 9000, 0] }],
    ]);
    let ev = null, t = 0;
    while (!ev && t < 100) { const r = srv.stepNavalZoneCapture(c, blue, 0.25); t += 0.25; if (r && r.event) ev = r.event; }
    if (!ev || ev.type !== 'CAPTURED' || ev.team !== 'BLUE' || Math.abs(t - 14) > 0.5 || c.captureEpoch.BLUE !== 1) fail('MP-ASM', 'central sea capture (destroyer x2 + aircraft x1 in 200~8000 m, rate x0.5): ' + JSON.stringify(ev) + ' t=' + t);
    if (!L.isAsmOpen(c, 'BLUE')) fail('MP-ASM', 'naval ASM must open with escorts sunk + zone held');
    srv.tickNavalEscortReinforcements(c, 10);
    if (c.escorts.RED.some((e) => e.reinforceT !== 60 || !e.reinforcePaused)) fail('MP-ASM', 'enemy escort reinforcement must pause while BLUE holds the central sea');
    const red = new Map([['R1', { id: 'R1', team: 'RED', branch: 'SURFACE', surfaceClass: 'MBT', alive: true, connected: true, pos: [0, 0, -3000] }]]);
    ev = null; t = 0;
    while (!ev && t < 100) { const r = srv.stepNavalZoneCapture(c, red, 0.25); t += 0.25; if (r && r.event) ev = r.event; }
    srv.tickNavalEscortReinforcements(c, 10);
    if (!ev || ev.type !== 'NEUTRALIZED' || c.escorts.RED.some((e) => e.reinforceT !== 50 || e.reinforcePaused)) fail('MP-ASM', 'reinforcement must resume from the remaining time after neutralization');
    const back = srv.tickNavalEscortReinforcements(c, 60);
    if (back.length !== 3 || c.escorts.RED.some((e) => !e.alive)) fail('MP-ASM', 'escorts must respawn when the resumed timer ends');
  }
  // (7) JTAC 정차 추적: 이동·피격 시 리셋
  {
    const tr = {};
    srv.updateJtacStillTrack(tr, [0, 0, 0], 0, 300, 0);
    if (srv.updateJtacStillTrack(tr, [5, 0, 0], 1, 300, 8000) < 7.9) fail('MP-ASM', 'stationary JTAC hold must accumulate');
    if (srv.updateJtacStillTrack(tr, [5, 0, 0], 0, 250, 9000) !== 0) fail('MP-ASM', 'JTAC hold must reset when hit');
    if (srv.updateJtacStillTrack(tr, [80, 0, 0], 0, 250, 12000) !== 0) fail('MP-ASM', 'JTAC hold must reset when moving');
  }
  // (8) 경장갑 폭파조(SABOTEUR): 가시성(은신) · 핵 장치 설치/신관/기폭/해체/취소 · 팀당 1대 · 수치 일치
  {
    const SL = srv.SAB_LIB;
    if (!SL || !SL.DEVICE || SL.DEVICE.fuseSec !== 30) fail('MP-SAB', 'server must load public/game/data/saboteur.js (SAB_LIB)');
    const clsSrc = fs.readFileSync(path.join(REPO, 'public', 'game', 'sim', 'surface_units.js'), 'utf8');
    if (src.indexOf('SABOTEUR_TAKEN') < 0) fail('MP-SAB', 'server must enforce one SABOTEUR per team (SABOTEUR_TAKEN)');
    if (src.indexOf("'COLLISION'") < 0) fail('MP-SAB', 'server must handle self-inflicted COLLISION damage');
    if (clsSrc.indexOf('SABOTEUR') < 0 || srv.SURFACE_SMALLCAL_MUL.SABOTEUR !== 1.5 || srv.SURFACE_SMALLCAL_MUL.MLRS !== 1.0) fail('MP-SAB', 'server small-caliber multipliers must match the client table');
    const realNow = Date.now;
    let clock = 1700000000000;
    Date.now = () => clock;
    const engine = srv.createMultiplayerEngine();
    try {
      const sent = [];
      const mkWs = () => ({ readyState: 1, send(m) { sent.push(JSON.parse(m)); }, close() {} });
      const c = srv.createCapitalConquestState(26000, 'URBAN_CAPITAL', undefined, 42);
      const baseR = c.bases.RED.pos;
      const mkPeer = (id, team, over) => Object.assign({
        id, callsign: id, team, branch: 'SURFACE', surfaceClass: 'SABOTEUR', alive: true, connected: true, ws: mkWs(),
        pos: [0, 0, 0], vel: [0, 0, 0], spd: 0, hp: 80, hpMax: 80, score: 0, capPts: 0, baseDmg: 0, kills: 0, deaths: 0,
      }, over || {});
      const sabB = mkPeer('SB', 'BLUE', { pos: [baseR[0] + 800, 0, baseR[2]] });
      const sabR = mkPeer('SR', 'RED', { pos: [baseR[0] + 20000, 0, baseR[2] + 30000] });
      const jet = mkPeer('JR', 'RED', { branch: 'AIR', surfaceClass: null, aircraft: 'f16', pos: [baseR[0] + 800 + 9000, 300, baseR[2]] });
      const players = new Map([['SB', sabB], ['SR', sabR], ['JR', jet]]);
      const room = { id: 'R1', name: 'audit', status: 'PLAYING', hostId: 'JR', players, rules: Object.assign({}, srv.DEFAULT_RULES, { mode: 'CAPITAL_CONQUEST', maxPlayers: 42, timeLimitSec: 900 }), match: { elapsedSec: 0, scores: { BLUE: 0, RED: 0 }, tickets: { BLUE: 0, RED: 0 }, zones: [], conquest: c, winner: null } };
      // 8-1) 가시성: 본진 6km 이내 상시 노출 (정차 포함)
      let vm = srv.computeSaboteurVisibility(room, clock);
      if (vm.get('SB').vis.JR !== 'FULL') fail('MP-SAB', 'saboteur within 6 km of the enemy base must always be exposed');
      // 본진에서 멀리 떨어진 곳(30 km 밖)에서는 적 항공기가 10 km 안에서 2초 연속 지켜봐야 발견
      sabB.pos = [baseR[0] + 20000, 0, baseR[2] + 15000]; sabB.vel = [0, 0, 0];
      jet.pos = [sabB.pos[0] + 9000, 300, sabB.pos[2]];
      clock += 1000; vm = srv.computeSaboteurVisibility(room, clock);
      if (vm.get('SB').vis.JR !== 'HIDDEN') fail('MP-SAB', 'saboteur must stay hidden before the 2 s confirmation');
      clock += 2100; vm = srv.computeSaboteurVisibility(room, clock);
      if (vm.get('SB').vis.JR !== 'FULL') fail('MP-SAB', 'saboteur standing within 10 km must be revealed after 2 s');
      // 발견 후 5초 유지, 그 뒤 거리를 벌리면 다시 은신
      jet.pos = [sabB.pos[0] + 14000, 300, sabB.pos[2]];
      clock += 1000; vm = srv.computeSaboteurVisibility(room, clock);
      if (vm.get('SB').vis.JR !== 'FULL') fail('MP-SAB', 'revealed saboteur must stay exposed for the 5 s hold');
      clock += 6000; vm = srv.computeSaboteurVisibility(room, clock);
      if (vm.get('SB').vis.JR !== 'HIDDEN') fail('MP-SAB', 'saboteur must hide again after the hold when the enemy is beyond range');
      // 고속 주행: 5km 이내에서만 발견 (7km는 정차 시 발견되지만 최고속에서는 은신)
      jet.pos = [sabB.pos[0] + 7000, 300, sabB.pos[2]];
      const vmaxMs = SL.MAX_KMH / 3.6 * SL.LAND_SPEED_SCALE;
      sabB.vel = [vmaxMs, 0, 0];
      for (let i = 0; i < 6; i++) { clock += 1000; vm = srv.computeSaboteurVisibility(room, clock); }
      if (vm.get('SB').vis.JR !== 'HIDDEN') fail('MP-SAB', 'full-speed saboteur must only be detected inside 5 km (7 km must stay hidden)');
      sabB.vel = [0, 0, 0];
      for (let i = 0; i < 4; i++) { clock += 1000; vm = srv.computeSaboteurVisibility(room, clock); }
      if (vm.get('SB').vis.JR !== 'FULL') fail('MP-SAB', 'standing saboteur at 7 km must be detected (10 km range)');
      // 적 정찰기: 20km에서 즉시 노출, 같은 팀에는 STALE 위치 공유
      const rec = mkPeer('RC', 'RED', { branch: 'AIR', surfaceClass: null, aircraft: 'sr71a', pos: [sabB.pos[0] + 16000, 5000, sabB.pos[2]] });
      players.set('RC', rec);
      jet.pos = [sabB.pos[0] + 60000, 300, sabB.pos[2]];
      clock += 7000; vm = srv.computeSaboteurVisibility(room, clock);
      if (vm.get('SB').vis.RC !== 'FULL') fail('MP-SAB', 'recon aircraft within 20 km must see the saboteur immediately');
      if (vm.get('SB').vis.JR !== 'STALE' || !vm.get('SB').stalePos) fail('MP-SAB', 'recon sighting must share a delayed STALE position with the enemy team: ' + vm.get('SB').vis.JR);
      // 수신자별 목록: 숨김 항목은 좌표가 없고 sabInfo는 본인에게만
      const peersSnap = [
        { id: 'SB', team: 'BLUE', pos: [1, 2, 3], vel: [1, 0, 0], hpMax: 80, hp: 50, sabInfo: { devLoaded: true } },
        { id: 'JR', team: 'RED', pos: [9, 9, 9] },
      ];
      const fakeVis = new Map([['SB', { vis: { JR: 'HIDDEN' }, stalePos: null }]]);
      const forJr = srv.applySaboteurVisibility(peersSnap, fakeVis, { id: 'JR', team: 'RED' });
      if (forJr[0].pos || !forJr[0].hidden || forJr[0].hp !== 80 || forJr[0].sabInfo) fail('MP-SAB', 'hidden saboteur entry must not leak position / HP / sabInfo: ' + JSON.stringify(forJr[0]));
      const forSelf = srv.applySaboteurVisibility(peersSnap, fakeVis, { id: 'SB', team: 'BLUE' });
      if (!forSelf[0].pos || !forSelf[0].sabInfo) fail('MP-SAB', 'own entry must stay intact (pos + sabInfo)');
      players.delete('RC'); players.delete('JR');

      // 8-2) 설치: 거리/정차/팀당 1대/20초 채널/30초 신관/정확히 절반 피해
      const T = engine._test;
      const fresh = () => { clock += 1000; sent.length = 0; };
      sabB.pos = [baseR[0] + 3000, 0, baseR[2]]; sabB.spd = 0;
      T.handleSaboteurPlant(room, sabB, sabB.ws, 'TOGGLE');
      if (sabB._plant || c.nukeDevices.BLUE) fail('MP-SAB', 'planting farther than 1.2 km from the enemy base must be refused');
      sabB.pos = [baseR[0] + 800, 0, baseR[2]]; sabB.spd = 10; clock += 1000;
      T.handleSaboteurPlant(room, sabB, sabB.ws, 'TOGGLE');
      if (sabB._plant) fail('MP-SAB', 'planting while moving must be refused');
      sabB.spd = 0; clock += 1000;
      T.handleSaboteurPlant(room, sabB, sabB.ws, 'TOGGLE');
      if (!sabB._plant || sabB._plant.kind !== 'PLANT') fail('MP-SAB', 'stationary saboteur inside 1.2 km must start planting');
      clock += 10000; T.stepNukeDevices(room, c, 0.5);
      if (c.nukeDevices.BLUE) fail('MP-SAB', 'device must not arm before the 20 s channel ends');
      // 이동하면 설치 취소
      sabB.pos = [sabB.pos[0] + 40, 0, sabB.pos[2]]; T.stepNukeDevices(room, c, 0.5);
      if (sabB._plant || c.nukeDevices.BLUE) fail('MP-SAB', 'moving during the channel must cancel planting');
      // 다시 설치 → 20초 후 장착, 한 번 쓰면 재적재 전까지 불가
      clock += 1000; sabB.pos = [baseR[0] + 800, 0, baseR[2]];
      T.handleSaboteurPlant(room, sabB, sabB.ws, 'TOGGLE');
      clock += 20100; T.stepNukeDevices(room, c, 0.5);
      const dev = c.nukeDevices.BLUE;
      if (!dev || !dev.alive || dev.hpMax !== 300 || Math.abs((dev.fuseEndMs - clock) - 30000) > 200) fail('MP-SAB', 'device must arm after 20 s with HP 300 and a 30 s fuse');
      if (!c._devCdUntil.BLUE || c._devCdUntil.BLUE - clock < 350000) fail('MP-SAB', 'team cooldown (360 s) must start when the device is armed');
      clock += 1000;
      T.handleSaboteurPlant(room, sabB, sabB.ws, 'TOGGLE');
      if (sabB._plant && sabB._plant.kind === 'PLANT') fail('MP-SAB', 'one device per life / per team: second plant must be refused');
      const ser = T.serializeConquestState(room);
      if (!ser || !ser.nukeDevices || !ser.nukeDevices.BLUE || ser.nukeDevices.BLUE.fuseLeftSec > 30) fail('MP-SAB', 'conquest state must publish the armed device with its fuse');
      // 신관 30초 → 기폭 = 적 본진 최대 HP의 정확히 절반
      const hp0 = c.bases.RED.hp, max0 = c.bases.RED.hpMax;
      clock += 20000; T.stepNukeDevices(room, c, 0.5);
      if (c.bases.RED.hp !== hp0) fail('MP-SAB', 'device must not detonate before the fuse ends');
      clock += 10100; T.stepNukeDevices(room, c, 0.5);
      if (Math.abs((hp0 - c.bases.RED.hp) - max0 * 0.5) > 1e-6 || c.nukeDevices.BLUE) fail('MP-SAB', 'detonation must remove exactly 50% of max base HP: ' + (hp0 - c.bases.RED.hp) + ' of ' + max0);
      if (!sent.some((m) => m.type === 'conquest:base_damaged' && m.isDeviceStrike && m.dmg === Math.round(max0 * 0.5))) fail('MP-SAB', 'detonation must broadcast conquest:base_damaged (isDeviceStrike)');

      // 8-3) 해체: 적 폭파조가 장치 60m 안에서 10초 정차하면 제거(+300PT), 이동하면 취소
      c.bases.RED.hp = c.bases.RED.hpMax; sabB.devUsed = false; c._devCdUntil.BLUE = 0; clock += 1000;
      T.handleSaboteurPlant(room, sabB, sabB.ws, 'TOGGLE');
      clock += 20100; T.stepNukeDevices(room, c, 0.5);
      const dev2 = c.nukeDevices.BLUE;
      if (!dev2) fail('MP-SAB', 'second device should arm after reload');
      sabR.pos = [dev2.pos[0] + 30, 0, dev2.pos[2]]; sabR.spd = 0; sabR.vel = [0, 0, 0]; clock += 1000;
      T.handleSaboteurPlant(room, sabR, sabR.ws, 'TOGGLE');
      if (!sabR._plant || sabR._plant.kind !== 'DEFUSE') fail('MP-SAB', 'enemy saboteur within 60 m must start a defuse (not plant)');
      sabR.pos = [sabR.pos[0] + 40, 0, sabR.pos[2]]; T.stepNukeDevices(room, c, 0.5);
      if (sabR._plant || !c.nukeDevices.BLUE) fail('MP-SAB', 'moving must cancel the defuse');
      sabR.pos = [dev2.pos[0] + 30, 0, dev2.pos[2]]; clock += 1000;
      T.handleSaboteurPlant(room, sabR, sabR.ws, 'TOGGLE');
      clock += 5000; T.stepNukeDevices(room, c, 0.5);
      if (!c.nukeDevices.BLUE) fail('MP-SAB', 'defuse must not finish before 10 s');
      clock += 5200; const sc0 = sabR.score; T.stepNukeDevices(room, c, 0.5);
      if (c.nukeDevices.BLUE || c.bases.RED.hp !== c.bases.RED.hpMax || sabR.score - sc0 !== 300) fail('MP-SAB', 'defused device must disappear without base damage and award 300 PT');
    } finally {
      Date.now = realNow;
      engine.shutdown();
    }
  }
} catch (e) {
  fail('MP-ASM', e.stack || e.message);
}

// 4g-2b) FA-36 서버 상한: SOD 자탄 런당 기지 피해 합계 1,000 (런 ID별 · 런 ID 없으면 피어별 12초 창) · HPAA 공중 피해 상한 420 · 라벨이 기총/핵 정규식에 걸리지 않음
try {
  const Module = require('module');
  const origLoad = Module._load;
  const srvPath = path.join(REPO, 'electron', 'mp-server.cjs');
  let srv;
  Module._load = function (req, ...rest) {
    if (req === 'ws') return { WebSocketServer: class {}, WebSocket: { OPEN: 1 } };
    return origLoad.call(this, req, ...rest);
  };
  try {
    delete require.cache[require.resolve(srvPath)];
    srv = require(srvPath);
  } finally {
    Module._load = origLoad;
    delete require.cache[require.resolve(srvPath)];
  }
  if (srv.SOD_RUN_BASE_CAP !== 1000 || typeof srv.applySodRunBaseCap !== 'function' || typeof srv.isSodBombletLabel !== 'function') throw new Error('SOD run cap helpers must be exported');
  if (!srv.isSodBombletLabel('SOD 자탄') || srv.isSodBombletLabel('MK 83') || srv.isSodBombletLabel('EPISODE') || srv.isSodBombletLabel('HPAA (IR)')) throw new Error('isSodBombletLabel classification wrong');
  const peer = {};
  const t0 = 1000000;
  const run1 = [0, 1, 2, 3].map((i) => srv.applySodRunBaseCap(peer, 'sod_1', 420, t0 + i * 200));
  const run2 = srv.applySodRunBaseCap(peer, 'sod_2', 420, t0 + 5000);
  if (run1.join(',') !== '420,420,160,0' || run2 !== 420) throw new Error('SOD per-run cap wrong: ' + run1.join(',') + ' / ' + run2);
  const peer2 = {};
  const w1 = [0, 1, 2].map((i) => srv.applySodRunBaseCap(peer2, null, 420, t0 + i * 300));
  const w2 = srv.applySodRunBaseCap(peer2, null, 420, t0 + 13000);
  if (w1.join(',') !== '420,420,160' || w2 !== 420) throw new Error('SOD window fallback cap wrong: ' + w1.join(',') + ' / ' + w2);
  if (srv.resolveMaxWeaponDamage('SOD 자탄', true) !== 950 || srv.resolveMaxWeaponDamage('SOD 자탄', false) !== 220) throw new Error('SOD bomblet label must use the default caps (950 base / no gun cap)');
  if (srv.resolveMaxWeaponDamage('HPAA (IR)', false) !== 420 || srv.resolveMaxWeaponDamage('AIM-9M (IR)', false) !== 210) throw new Error('HPAA air cap must be 420 while other missiles stay 210');
  if (srv.AIRCRAFT_GEN_MAP.fa36 !== 6.0 || srv.AIRCRAFT_ROLE_MAP.fa36 !== 'MULTIROLE') throw new Error('server GEN / ROLE for fa36 wrong');
  const srcS = fs.readFileSync(srvPath, 'utf8');
  if (srcS.indexOf('if (isSodBombletLabel(weapon)) effectiveDmg = applySodRunBaseCap(peer, msg.sodRunId, effectiveDmg, Date.now());') < 0) throw new Error('conquest:base_hit must apply the SOD run cap');
  const mpSrc = fs.readFileSync(path.join(REPO, 'public', 'game', 'multiplayer.js'), 'utf8');
  if (mpSrc.indexOf('payload.sodRunId = String(sodRunId).slice(0, 40)') < 0) throw new Error('client sendBaseHit must forward sodRunId');
} catch (e) {
  fail('MP-SOD', e.stack || e.message);
}

// 4g-2c) XFA-33B 서버: GEN 5.0 · BOMBER · HP 330(상한 380 이내) · LSWM 라벨 공중 상한 280(swbm) / 기지 950 ·
//        광학 위장 camo 플래그 서버 검증(기체 · CAPITAL_CONQUEST · 아군 점령 레이더 사이트 40km) · 6km 밖 위장 표적 락 무효 · snapshot 미러
try {
  const Module = require('module');
  const origLoad = Module._load;
  const srvPath = path.join(REPO, 'electron', 'mp-server.cjs');
  let srv;
  Module._load = function (req, ...rest) {
    if (req === 'ws') return { WebSocketServer: class {}, WebSocket: { OPEN: 1 } };
    return origLoad.call(this, req, ...rest);
  };
  try {
    delete require.cache[require.resolve(srvPath)];
    srv = require(srvPath);
  } finally {
    Module._load = origLoad;
    delete require.cache[require.resolve(srvPath)];
  }
  if (srv.AIRCRAFT_GEN_MAP.xfa33b !== 5.0 || srv.AIRCRAFT_ROLE_MAP.xfa33b !== 'BOMBER') throw new Error('server GEN / ROLE for xfa33b wrong');
  if (srv.resolveServerHpMax('xfa33b', 'AIR', null, false, 330) !== 330) throw new Error('xfa33b hp 330 must pass the server bomber cap unchanged');
  for (const lbl of ['LSWM (SWBM 축소형) 광역 충격파', 'LSWM (SWBM 축소형) 잔류 충격파 구름']) {
    if (srv.resolveMaxWeaponDamage(lbl, false) !== 280) throw new Error('LSWM air cap must stay 280 (swbm): ' + lbl);
    if (srv.resolveMaxWeaponDamage(lbl, true) !== 950) throw new Error('LSWM base-hit cap must be the default 950: ' + lbl);
  }
  if (!srv.OPTICAL_CAMO_AIRCRAFT || !srv.OPTICAL_CAMO_AIRCRAFT.has('xfa33b')) throw new Error('OPTICAL_CAMO_AIRCRAFT must list xfa33b');
  const cq = { radarSite: { enabled: true, owner: 'BLUE', groundPos: [0, 0, 0], pos: [0, 2200, 0] } };
  if (!srv.camoTransmitterOk(cq, 'BLUE', [30000, 3000, 0]) || srv.camoTransmitterOk(cq, 'BLUE', [45000, 3000, 0]) || srv.camoTransmitterOk(cq, 'RED', [1000, 3000, 0])) throw new Error('camoTransmitterOk must require an own captured radar site within 40 km');
  const room = { rules: { mode: 'CAPITAL_CONQUEST' }, match: { conquest: cq } };
  const pk = (ac, pos, team) => ({ alive: true, branch: 'AIR', aircraft: ac, team: team || 'BLUE', pos });
  if (!srv.isPeerCamoAllowed(room, pk('xfa33b', [5000, 3000, 0])) || srv.isPeerCamoAllowed(room, pk('f16', [5000, 3000, 0])) || srv.isPeerCamoAllowed({ rules: { mode: 'TDM' }, match: {} }, pk('xfa33b', [0, 3000, 0]))) throw new Error('isPeerCamoAllowed must check aircraft and mode');
  if (!srv.camoRadarHidden([0, 0, 0], { camo: true, pos: [7000, 0, 0] }) || srv.camoRadarHidden([0, 0, 0], { camo: true, pos: [5000, 0, 0] }) || srv.camoRadarHidden([0, 0, 0], { camo: false, pos: [9000, 0, 0] })) throw new Error('camoRadarHidden must hide cloaked targets beyond 6 km only');
  const srcS = fs.readFileSync(srvPath, 'utf8');
  if (srcS.indexOf('peer.camo = !!msg.camo && isPeerCamoAllowed(room, peer);') < 0 || srcS.indexOf('camo: !!(p.camo && p.alive),') < 0 || srcS.indexOf('if (lockTgt && camoRadarHidden(peer.pos, lockTgt)) peer.lockTargetId = null;') < 0) throw new Error('state:update camo validation / snapshot mirror / lock validation missing');
  const mpSrc = fs.readFileSync(path.join(REPO, 'public', 'game', 'multiplayer.js'), 'utf8');
  if (mpSrc.indexOf('camo: !P.isSurface && !!P.cloaked,') < 0 || mpSrc.indexOf('rec.ent.cloaked = !!p.camo && !!p.alive;') < 0) throw new Error('client camo send / receive mirror missing');
  const html = fs.readFileSync(INDEX_HTML, 'utf8');
  if (html.indexOf('<script src="sim/optical_camo.js"></script>') < 0) throw new Error('index.html must load sim/optical_camo.js');
  const mainSrc = fs.readFileSync(path.join(GAME_DIR, 'main.js'), 'utf8');
  if (mainSrc.indexOf("case 'Home': case 'Numpad9':") < 0 || html.indexOf('Home / Num 9') < 0) throw new Error('Home / Numpad9 optical camo key binding or help line missing');
} catch (e) {
  fail('MP-XFA33', e.stack || e.message);
}

// 4g-2d) IR 시커 모드(O 키): 비행 keydown 바인딩(I는 항상 레이더 토글, O는 IR 무장이면 모드 순환 / 아니면 레이더 토글) + 도움말 · README · 기술 교범 · 구현 명세서 동기화
try {
  const mainSrcIr = fs.readFileSync(path.join(GAME_DIR, 'main.js'), 'utf8');
  const htmlIr = fs.readFileSync(INDEX_HTML, 'utf8');
  const readmeIr = fs.readFileSync(path.join(REPO, 'README.md'), 'utf8');
  const manualIr = fs.readFileSync(path.join(REPO, 'docs', 'TUA-Technical-Manual.html'), 'utf8');
  const specIr = fs.readFileSync(path.join(REPO, 'IMPLEMENTATION_SPEC.md'), 'utf8');
  const sensIr = fs.readFileSync(path.join(GAME_DIR, 'sim', 'sensors.js'), 'utf8');
  const hudIr = fs.readFileSync(path.join(GAME_DIR, 'render', 'hud.js'), 'utf8');
  const cnt = (s, sub) => s.split(sub).length - 1;
  if (cnt(mainSrcIr, "case 'KeyO':") !== 1 || cnt(mainSrcIr, "'KeyO'") !== 2 || mainSrcIr.indexOf("e.code === 'KeyO' && typeof toggleLaserRanger") < 0 || mainSrcIr.indexOf("case 'KeyI': toggleRadarSensor(W); break;") < 0 || mainSrcIr.indexOf("case 'KeyO':") < 0 || mainSrcIr.indexOf('handleIrModeKey(W)') < 0) throw new Error("main.js: 'KeyI' must always toggle the radar sensor and 'KeyO' (single binding) must call handleIrModeKey");
  if (mainSrcIr.indexOf("case 'KeyI': case 'KeyO'") >= 0) throw new Error("main.js: 'KeyI'/'KeyO' must no longer be a shared alias");
  if (sensIr.indexOf('function handleIrModeKey(W)') < 0 || sensIr.indexOf('function cycleIrSeekerMode(W)') < 0 || sensIr.indexOf('IR 락 해제: 추적 각속도 초과') < 0 || hudIr.indexOf('IR 락 해제: 추적 각속도 초과') < 0 || hudIr.indexOf('TRACK HOLD') < 0) throw new Error('IR seeker mode functions / HUD strings missing');
  if (htmlIr.indexOf('<b>O</b>: IR 무장') < 0) throw new Error('index.html help: O key IR seeker mode line missing');
  if (readmeIr.indexOf('| `O` | IR 시커 모드 순환') < 0) throw new Error('README.md: O key row missing');
  if (manualIr.indexOf('시커 모드</h') < 0 || manualIr.indexOf('락 유지 (HOLD)') < 0) throw new Error('manual: IR seeker mode section missing');
  if (manualIr.indexOf('<kbd') >= 0) throw new Error('manual is an in-universe document: key caps belong in docs/CONTROLS.md');
  if (fs.readFileSync(path.join(REPO, 'docs', 'CONTROLS.md'), 'utf8').indexOf('| `O` | IR 무장') < 0) throw new Error('docs/CONTROLS.md: O key row missing');
  if (specIr.indexOf('### 14.4 IR 시커 모드') < 0 || specIr.indexOf('IR_TRACK_RATE_DEG') < 0) throw new Error('IMPLEMENTATION_SPEC.md: section 14.4 missing');
} catch (e) {
  fail('IR-SEEKER', e.stack || e.message);
}

// 4g-3) 가변 전진익(morph) 리플레이 연동: 전개율(mf)을 기록하고 보간해야 한다 (체크포인트는 VM 시험이 왕복 검증)
try {
  const repSrc = fs.readFileSync(path.join(REPO, 'public', 'game', 'replay.js'), 'utf8');
  if (repSrc.indexOf('mf: P.morph') < 0 || repSrc.indexOf('morph: (p0.mf') < 0) fail('MORPH', 'replay must record (mf) and interpolate (morph) the wing deploy fraction');
} catch (e) {
  fail('MORPH', e.stack || e.message);
}

// 4h) 구현 명세서(IMPLEMENTATION_SPEC.md) 불변식: 서버 미러 표 ↔ 클라이언트, 저장 키, 스크립트 옵션.
//     고칠 수 없는 기존 위반은 '감소만 가능한' 부채 목록(ratchet)에 고정한다.
try {
  const Module3 = require('module');
  const origLoad3 = Module3._load;
  const srvPath3 = path.join(REPO, 'electron', 'mp-server.cjs');
  let srv3;
  Module3._load = function (req, ...rest) {
    if (req === 'ws') return { WebSocketServer: class {}, WebSocket: { OPEN: 1 } };
    return origLoad3.call(this, req, ...rest);
  };
  try {
    delete require.cache[require.resolve(srvPath3)];
    srv3 = require(srvPath3);
  } finally {
    Module3._load = origLoad3;
    delete require.cache[require.resolve(srvPath3)];
  }
  const src3 = fs.readFileSync(srvPath3, 'utf8');
  const ratchet3 = (label, current, allow) => {
    const added = current.filter((k) => allow.indexOf(k) < 0);
    const gone = allow.filter((k) => current.indexOf(k) < 0);
    if (added.length) fail('SPEC', label + ': new violations (not in the known-debt list): ' + added.join(','));
    if (gone.length) fail('SPEC', label + ': fixed, remove from the known-debt list in audit.cjs: ' + gone.join(','));
  };
  const setOf = (name) => {
    const a = src3.indexOf('const ' + name + ' = new Set([');
    if (a < 0) return null;
    const b = src3.indexOf('])', a);
    return src3.slice(src3.indexOf('[', a) + 1, b).split(',').map((x) => x.replace(/['\s]/g, '')).filter(Boolean);
  };
  const cl = JSON.parse(vm.runInContext('JSON.stringify(Object.keys(AIRCRAFT).map(function (k) { var a = AIRCRAFT[k]; return { k: k, hp: a.hp, heli: !!a.isHeli, jam: !!a.hasJammer, recon: !!a.isRecon, role: getAircraftRoleClass(a).id }; }))', ctx));
  // (1) 서버 AIRCRAFT_GEN_MAP이 전 기체를 덮는다 (미등록이면 조용히 4.0) / 역할 분류가 클라이언트와 같다 / 헬기·정찰기·재머 집합이 같다
  const genMiss = cl.filter((a) => !Object.prototype.hasOwnProperty.call(srv3.AIRCRAFT_GEN_MAP, a.k)).map((a) => a.k);
  if (genMiss.length) fail('SPEC', 'server AIRCRAFT_GEN_MAP missing aircraft (silently 4.0): ' + genMiss.join(','));
  const roleMis = cl.filter((a) => srv3.resolveAircraftRole(a.k) !== a.role).map((a) => a.k + ' client=' + a.role + ' server=' + srv3.resolveAircraftRole(a.k));
  if (roleMis.length) fail('SPEC', 'server AIRCRAFT_ROLE_MAP differs from the client role class: ' + roleMis.join(' | '));
  const heliCl = cl.filter((a) => a.heli).map((a) => a.k);
  const heliSrv = Array.from(srv3.HELI_AIRCRAFT);
  if (heliCl.some((k) => heliSrv.indexOf(k) < 0) || heliSrv.some((k) => heliCl.indexOf(k) < 0)) fail('SPEC', 'server HELI_AIRCRAFT must equal the client helicopter list');
  const ewSrv = setOf('EW_JAM_AIRCRAFT') || [];
  const reconSrv = setOf('RECON_AIRCRAFT') || [];
  const jamMiss = cl.filter((a) => a.jam && ewSrv.indexOf(a.k) < 0).map((a) => a.k);
  if (jamMiss.length) fail('SPEC', 'server EW_JAM_AIRCRAFT missing client hasJammer aircraft: ' + jamMiss.join(','));
  const reconDiff = cl.filter((a) => a.recon !== (reconSrv.indexOf(a.k) >= 0)).map((a) => a.k);
  if (reconDiff.length) fail('SPEC', 'server RECON_AIRCRAFT must equal the client isRecon list: ' + reconDiff.join(','));
  // (2) 서버 HP 상한: 역할명이 상한 표에 있어야 하고, 클라이언트 HP가 서버에서 잘리는 기체는 부채 목록으로 고정
  const capStart = src3.indexOf('const SERVER_ROLE_HP_CAP = {');
  const capBlock = src3.slice(capStart, src3.indexOf('};', capStart));
  const capKeys = Array.from(capBlock.matchAll(/([A-Z_]+):\s*\d+/g)).map((m) => m[1]);
  const roleVals = Array.from(new Set(Object.values(srv3.AIRCRAFT_ROLE_MAP)));
  const roleNoCap = roleVals.filter((r) => capKeys.indexOf(r) < 0);
  if (roleNoCap.length) fail('SPEC', 'SERVER_ROLE_HP_CAP is missing role names used by AIRCRAFT_ROLE_MAP (they silently get cap 195): ' + roleNoCap.join(','));
  ratchet3('server HP cap clamps the client hp', cl.filter((a) => srv3.resolveServerHpMax(a.k, 'AIR', null, false, a.hp) < a.hp - 0.5).map((a) => a.k),
    ['ac130', 'b1b', 'tu160m2', 'f47', 'pakdp', 'gcap', 'faxx', 'j36', 'fcas', 'kfxx', 'f3_jp', 'bm335', 'ah64e', 'uh60m', 'ka52', 'mi8amtsh', 'z10me', 'z20']);
  // (2-b) XB-70A 각색 무장 서버 기지 피격 상한: Skybolt-C 1800 (Kh-47M2 1600보다 약간 높게) / T-12 1600 / 핵 판정(28%)에 걸리지 않음
  {
    const capSb = srv3.resolveMaxWeaponDamage('GAM-87 Skybolt-C', true), capT12 = srv3.resolveMaxWeaponDamage('T-12 Cloudmaker', true), capKh = srv3.resolveMaxWeaponDamage('kh47', true);
    if (capSb !== 1800 || capT12 !== 1600 || capKh !== 1600) fail('SPEC', 'server base-hit caps: Skybolt-C must be 1800, T-12 1600, kh47 1600 (got ' + capSb + '/' + capT12 + '/' + capKh + ')');
    if (srv3.resolveMaxWeaponDamage('GAM-87 Skybolt-C', false) === 85 || srv3.resolveMaxWeaponDamage('T-12 Cloudmaker', false) === 38) fail('SPEC', 'Skybolt-C / T-12 labels must not match the server gun regex');
    // 클라이언트가 실제로 보내는 하이픈 라벨(KH47.name 'Kh-47M2' 등)도 1600 상한으로 판정돼야 한다 (이전에는 'kh47'에 안 걸려 950이었음)
    for (const lbl of ['Kh-47M2', 'Kh-59ME', 'Kh-69', 'ASM-3', 'Mk-84', 'GBU-31', 'JASSM-ER']) {
      const c = srv3.resolveMaxWeaponDamage(lbl, true);
      if (c !== 1600) fail('SPEC', 'server base-hit cap for hyphenated label "' + lbl + '" must be 1600 (got ' + c + ')');
    }
    if (srv3.resolveMaxWeaponDamage('Kh-47M2', false) !== 220) fail('SPEC', 'Kh-47M2 air-hit cap must stay 220 (default bucket)');
    if (srv3.resolveMaxWeaponDamage('SOD 자탄', true) !== 950 || srv3.resolveMaxWeaponDamage('HPM 마이크로파 화상', true) !== 950) fail('SPEC', 'separator-stripped matching must not raise SOD / HPM base caps');
  }
  // (2-c) XFA-33A HPM 라벨(HPM_SPEC.hitLabel, VM 테스트가 같은 문자열을 확인): 공중 기본 상한 220(기총 38 · 레이저 280 아님) · 기지 기본 950 ·
  //       피격자 클라이언트는 HPM 라벨의 'HIT BY' 알림을 띄우지 않는다 [확정: 경고 없음] · EA-36 IEWS ewMode는 IEWS 탑재기만 미러
  {
    const hpmLbl = 'HPM 마이크로파 화상';
    const capAir = srv3.resolveMaxWeaponDamage(hpmLbl, false), capBase = srv3.resolveMaxWeaponDamage(hpmLbl, true);
    if (capAir !== 220 || capBase !== 950) fail('SPEC', 'server caps for the HPM label must be air 220 / base 950 (got ' + capAir + '/' + capBase + ')');
    const mpSrc = fs.readFileSync(path.join(REPO, 'public', 'game', 'multiplayer.js'), 'utf8');
    if (mpSrc.indexOf('const silentHpm = typeof isHpmLabel') < 0 || mpSrc.indexOf('!msg.ravenDetached && !silentHpm') < 0) fail('SPEC', 'multiplayer hit:confirmed must suppress the HIT BY call for HPM hits');
    if (src3.indexOf("msg.ewMode === 'IEWS' && IEWS_AIRCRAFT.has(") < 0 || (setOf('IEWS_AIRCRAFT') || []).join(',') !== 'ea36') fail('SPEC', 'server must mirror ewMode IEWS only for IEWS aircraft (ea36)');
  }
  // (3) 저장 키: resetAllSaveData가 지우는 키는 어딘가에서 실제로 쓰이는 키여야 한다 (죽은 키 금지)
  const gameDir = path.join(REPO, 'public', 'game');
  const jsFiles = [];
  (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.endsWith('.js')) jsFiles.push(p); } })(gameDir);
  const allSrc = jsFiles.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
  // (3-b) XFA-33A HPM: 구형 구 기폭(근접신관 300m → 반경 800m) 흔적이 코드 · 문서에 남아 있지 않아야 한다 (발사 후 망각 + 부착형으로 교체)
  {
    const stale = /hpmBurst|hpmBurnLocalAi|hpmHitPlayer|hpmTargetPool|HPM_SPEC\.(burstR|fuzeR|flameoutT|burnMaxFrac|burnMinFrac)/.exec(allSrc);
    if (stale) fail('SPEC', 'stale HPM sphere-burst remnant in public/game: ' + stale[0]);
    for (const dn of ['docs/BATTLEPASS_S5_S8_IMPLEMENTATION.md', 'PLAN_BATTLEPASS_S5_S8.md', 'LORE_GLOSSARY.md']) {
      const dp = path.join(REPO, dn);
      if (!fs.existsSync(dp)) continue;
      for (const ln of fs.readFileSync(dp, 'utf8').split('\n')) {
        if (ln.indexOf('HPM') >= 0 && /반경 800|기폭 반경|burstR|hpmBurst|근접신관|10초 동안 멈|10초 정지/.test(ln)) fail('SPEC', dn + ' still describes the old HPM burst: ' + ln.trim().slice(0, 80));
      }
    }
  }
  const profSrc = fs.readFileSync(path.join(gameDir, 'data', 'profiles.js'), 'utf8');
  const rs = profSrc.indexOf('function resetAllSaveData()');
  const resetBlock = profSrc.slice(rs, profSrc.indexOf('\n}\n', rs));
  const removeKeys = Array.from(resetBlock.matchAll(/removeItem\('([^']+)'\)/g)).map((m) => m[1]);
  const deadKeys = removeKeys.filter((k) => allSrc.split("'" + k + "'").length - 1 <= resetBlock.split("'" + k + "'").length - 1);
  if (deadKeys.length) fail('SPEC', 'resetAllSaveData removes storage keys that are never used elsewhere (dead key, the real key is not reset): ' + deadKeys.join(','));
  // (4) 스크립트: newWorld의 프리셋 옵션은 loadout이다 (loadoutIdx는 조용히 무시된다)
  const badOpt = new RegExp('newWorld\\(\\{[^}]*loadout' + 'Idx');
  for (const sf of ['audit.cjs', 'flight_bench.cjs', 'audit_mp.cjs']) {
    const p = path.join(REPO, 'scripts', sf);
    if (fs.existsSync(p) && badOpt.test(fs.readFileSync(p, 'utf8'))) fail('SPEC', 'scripts/' + sf + ' passes the ignored newWorld option loadout' + 'Idx (use loadout)');
  }
} catch (e) {
  fail('SPEC', e.stack || e.message);
}

// ---------------------------------------------------------------------------
// [5] Static Analysis: Undefined Function Calls & Per-Function Undeclared Vars
// ---------------------------------------------------------------------------
// 2차대전 모드 (public/game/ww2): 별도 VM 에서 비행 모델·기총·AI·임무를 검사한다
console.log('\n=== [WW2] PROPELLER FLIGHT MODEL, GUNS & AI ===');
try {
  for (const f of ['mission.js', 'main.js', 'models.js', 'ui.js']) new vm.Script(fs.readFileSync(path.join(__dirname, '..', 'public', 'game', 'ww2', f), 'utf8'), { filename: 'ww2/' + f });
  for (const m of require('./ww2_check.cjs').runWw2Check().fails) fail('WW2', m);
} catch (e) {
  fail('WW2', e.stack || e.message);
}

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
