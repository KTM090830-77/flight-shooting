#!/usr/bin/env node
// 2차대전 모드 병렬 모의전 도구 (개발용, 게임 코드는 읽기만 한다).
//   node scripts/ww2_sim.cjs balance [--confirm] [--mission bob0818,bob0710] [--players hold,user] [--wing N] [--cores P|E]
//   node scripts/ww2_sim.cjs snapshot <dir> [--force]
//   node scripts/ww2_sim.cjs identity --base <dir> [--cores P|E]
//   node scripts/ww2_sim.cjs bench [--cores P|E] [--rounds 2] [--mission bob0818] [--players user] [--seeds 32-49]
//   node scripts/ww2_sim.cjs midway [--players auto,careful,rough,naive] [--confirm]   (미드웨이 2부 급강하 명중률)
//   node scripts/ww2_sim.cjs midway1 [--players straight,none,flee,climb,circle] [--confirm]   (미드웨이 1부 생존 시간 · 게이지 · 전멸 보장)
//   node scripts/ww2_sim.cjs balance --no-pin   (환경변수 WW2_SIM_NOPIN=1 도 같다)
//   PowerShell 에서 P코어에 고정하고 실행: (Get-Process -Id $PID).ProcessorAffinity=[IntPtr]255; node scripts/ww2_sim.cjs balance --no-pin
// --no-pin: child_process 를 전혀 부르지 않는다 (샌드박스에서 자식 프로세스 출력 대기로 멈추는 문제 회피).
//   부모 셸이 설정한 친화성을 그대로 상속받고, 워커 수는 os.availableParallelism(). bench 는 이 옵션과 함께 쓸 수 없다.
// balance: 조정(tune) 49시드, --confirm 98시드. identity: 07-10 시드 1~5 x 공중·지상 x 사격·무입력, 다르면 종료 코드 1.
// 여러 차례 공습 임무(--mission bob0915)는 모의 플레이어가 파가 끝날 때 바로 다음 파로 넘어간다 (게임의 playerOut 'sim' 규칙).
// 난수는 시드별 world.rand 만 쓰므로 병렬 수와 코어에 따라 결과가 달라지지 않는다 (bench 가 결과 해시로 확인한다).
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { execFileSync, spawnSync } = require('child_process');
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');

const GAME = path.join(__dirname, '..', 'public', 'game');
// ww2_check.cjs 의 FILES 와 같은 목록·순서. 그쪽에 파일이 늘면 여기도 늘린다.
const FILES = ['math.js', 'ww2/data.js', 'ww2/fm.js', 'ww2/guns.js', 'ww2/ai.js', 'ww2/mission.js', 'ww2/midway.js', 'ww2/deck.js', 'ww2/campaign.js', 'ww2/models.js'];
// 나중에 늘어난 파일: 이보다 먼저 만든 기준 사본(identity --base)에는 없어도 된다 (없으면 빼고 싣는다)
const ADDED_LATER = ['ww2/midway.js', 'ww2/deck.js'];
// midway 의 조준 오차 흉내 [옆 σ, 앞뒤 σ (배 좌표 m), 흔들림 m, 투하 고도 σ m, 투하 고도 고정 변화 m(기본 550m 에서)]. low500 · low450 은 회복 여유 측정용. auto 는 오차 없음, naive 는 기수를 지금 보이는 갑판 중앙에 얹는 조준
const MIDWAY_AIMS = { auto: [0, 0, 0, 0], careful: [12, 30, 3, 60], rough: [30, 70, 6, 120], naive: [0, 0, 3, 0], low500: [0, 0, 0, 0, -50], low450: [0, 0, 0, 0, -100] };
const SEEDS_TUNE = 49, SEEDS_CONFIRM = 98, SEEDS_IDENTITY = 5;
const DEFAULT_CORES = 'P';
const GRADES = ['대승', '승리', '패배'];

// ---------- 모의전 (워커) ----------
// vm 컨텍스트는 전역 접근이 느려서, 같은 파일 목록을 함수 하나로 묶어 실행한다.
const HARNESS = `
;WW2_AI_SKILL.user = { react: 0.7, aimErr: 0.042, pull: 0.6, fireRange: 430, fireCone: 4.5 };   // 명중률 약 4% 흉내
const __DT = 1 / 60;
// 미드웨이 2부 한 판: 플레이어 자리를 급강하 자동 조종(ww2MidwayPilot)에 맡기고 조준 오차(job.aimErr)를 얹는다. 오차 난수는 world.rand 와 따로 둔다
const __midway = (job) => {
  const w = ww2NewMission({ mode: 'midway', midwayPart: 2 }, job.seed), mw = w.midway, me = w.me;   // 2부부터 (1부는 __midway1)
  let s = (Math.imul(job.seed, 2654435761) >>> 0) || 1;
  const r = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const g = () => (r() + r() + r() + r() - 2) * 1.7320508;
  const E = job.aimErr;
  const st = ww2MidwayPlayerPilot(w, { x: g() * E[0], z: g() * E[1], wob: E[2], rel: g() * E[3] + (E[4] || 0) });
  if (job.aim === 'naive') st.naive = true;
  let n = 0, minMe = 1e9, minAi = 1e9, relAlt = null;
  while (!w.over && n < 60 * 400) {
    if (me.alive && !w.playerOut) ww2MidwayPilot(w, me, st, __DT);
    ww2MissionStep(w, __DT, false); w.events.length = 0; n++;
    if (mw.playerBomb.released && relAlt == null) relAlt = mw.playerBomb.releaseAlt;
    if (relAlt != null && me.alive) minMe = Math.min(minMe, me.pos[1]);
    for (const p of mw.wing) if (p !== me && p.alive && !p.ordnance) minAi = Math.min(minAi, p.pos[1]);
  }
  const res = w.result || ww2MidwayResult(w), pb = res.playerBomb;
  const snap = JSON.stringify({ n, t: w.t, res, planes: w.planes.map((p) => [p.pos, p.vel, p.hp, p.alive]), next: w.rand() });
  return { kind: 'midway', aim: job.aim, hit: pb.hit, released: pb.released, miss: pb.missM, offset: pb.offsetM, assist: pb.assistM, alive: res.alive, imm: res.immuneOffBy,
    flak: res.flakHits, minMe, minAi, relAlt, wingHit: res.wingBombs.some((b) => b.hit), wingN: res.wingBombs.length, aiLost: mw.wing.filter((p) => p !== me && !p.alive).length, simT: w.t, seed: job.seed, deadBy: res.deadBy, snap };
};
// 미드웨이 1부 한 판: 플레이어 자리를 ww2MidwayTbdFly(job.style) 에 맡기고 1부가 끝나 2부가 시작될 때까지 돌린다. 프레임당 모의 시간(ms)도 잰다
const __midway1 = (job) => {
  const w = ww2NewMission({ mode: 'midway' }, job.seed), mw = w.midway, me = w.me, st = ww2MidwayTbdAutopilot(w, job.style);
  let n = 0, hzUp = 0, hz = mw.highZero, minZ = 1e9, ms = 0;
  while (mw.part === 1 && n < 60 * 600) {
    if (me.alive && !w.playerOut) ww2MidwayTbdFly(w, me, st, __DT);
    const a = performance.now();
    ww2MissionStep(w, __DT, false); w.events.length = 0; n++;
    ms += performance.now() - a;
    if (mw.highZero > hz + 1e-12) hzUp++;
    hz = mw.highZero;
    if (mw.part === 1) for (const z of mw.zeros) if (z.alive && !z.damaged) minZ = Math.min(minZ, z.pos[1]);
  }
  const p = mw.part1 || ww2MwPart1Summary(w);
  const snap = JSON.stringify({ n, t: w.t, p, planes: w.planes.map((q) => [q.pos, q.vel, q.hp, q.alive]), next: w.rand() });
  return { kind: 'midway1', style: job.style, seed: job.seed, ended: mw.part === 2, surv: p.playerSurvT, hz: p.highZero, dur: p.durationT, drop: p.playerDrop, zCrash: p.zeroCrash, zDown: p.zeroDown, zSp: p.zeroSpawned, forced: p.forced, aiDrops: p.aiDrops, duds: p.duds, hzUp, minZ, msPerStep: ms / n, snap };
};
return function (job) {
  if (job.kind === 'midway1') return __midway1(job);
  if (job.kind === 'midway') return __midway(job);
  const w = ww2NewMission(Object.assign({ mode: job.mission }, job.opts), job.seed);
  const me = w.me;
  // hold = AI 가 자리만 조종(탄약 0), user = AI 가 조종·사격, nofire = 무입력
  // 여러 차례 공습(bob0915)은 파가 끝나면(resolved) 게임이 바로 다음 파로 넘긴다 (playerOut 'sim').
  // 넘어갈 때 새 기체(재보급 · 다른 아군기 인수)가 되므로 모의 플레이어 설정을 다시 건다
  const seat = () => {
    if (job.player === 'nofire') return;
    w.me.skill = 'user';
    if (job.player === 'hold') w.me.ammo = w.me.ammo.map(() => 0);
  };
  if (job.player !== 'nofire') w.playerOut = 'sim';
  seat();
  const waves = !!ww2MissionCfg(job.mission).waves;
  let n = 0, wave = w.wave || 0;
  while (!w.over && n < 60 * (waves ? 3000 : 1000)) {
    ww2MissionStep(w, __DT, false); w.events.length = 0; n++;
    if (waves && w.wave !== wave) { wave = w.wave; seat(); }
    if (w.resolved && !w.over && job.player === 'nofire') break;
  }
  const r = ww2Result(w);
  const snap = JSON.stringify({ n, t: w.t, planes: w.planes.map((p) => [p.key, p.slot, p.pos, p.vel, p.hp, p.alive, p.deadBy, p.ammo, p.fuel, p.temp, p.released, p.aborted, p.myHits, p.mateHits]), ships: w.ships, obj: w.objectives, r, over: w.over, next: w.rand() });
  // 전투기의 지면 충돌: 피해 없이(clean) 박았으면 AI 조종 문제
  const crash = { aiClean: 0, aiDamaged: 0, me: 0 };
  for (const p of w.planes) {
    if (p.spec.bomber || p.alive || !/추락|착륙 실패/.test(p.deadBy)) continue;
    const hurt = Object.entries(p.hp).some(([k, v]) => v < ((p.spec.hp || WW2_FIGHTER_HP)[k] || 0));
    if (p === me) crash.me++;
    else if (hurt || p.coolantLeak || p.fire > 0) crash.aiDamaged++;
    else crash.aiClean++;
  }
  // lw: 독일군 손실 (캠페인 luftwaffe.losses 에 더해지는 값), dmg: 목표 피해, city: 도시 피해 (없으면 0)
  const dmg = r.targetDamage != null ? r.targetDamage : r.airfieldDamage != null ? r.airfieldDamage : 0;
  return { grade: r.grade, rafLost: r.rafLost, lw: r.bombersDown + r.fightersDown, stopped: r.stopped, dmg, city: r.cityDamage || 0, simT: w.t, crash, snap };
};
`;

function sourcePath(dir, file) {
  if (!dir) return path.join(GAME, file);
  const p = path.join(dir, file);
  // 이전 형식의 기준 사본에는 ww2\ 만 있다
  if (file === 'math.js' && !fs.existsSync(p)) return path.join(GAME, file);
  return p;
}

function loadSim(dir) {
  const src = FILES.filter((f) => !dir || !ADDED_LATER.includes(f) || fs.existsSync(sourcePath(dir, f))).map((f) => fs.readFileSync(sourcePath(dir, f), 'utf8')).join('\n;\n');
  return new Function(src + HARNESS)();
}

if (!isMainThread) {
  const sims = new Map();
  const sim = (dir) => sims.get(dir) || sims.set(dir, loadSim(dir)).get(dir);
  parentPort.on('message', (job) => {
    const out = sim(job.dir || '')(job);
    out.hash = crypto.createHash('sha1').update(out.snap).digest('hex');
    delete out.snap;
    parentPort.postMessage(out);
  });
}

// ---------- 코어 감지·고정 ----------
function powershell(script) {
  const enc = Buffer.from("$ProgressPreference='SilentlyContinue'; $ErrorActionPreference='Stop'; " + script, 'utf16le').toString('base64');
  return execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', enc], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60000 }).trim();
}

// GetSystemCpuSetInformation 의 EfficiencyClass 가 가장 높은 논리 프로세서 = P, 가장 낮은 = E (프로세서 그룹 0 만)
function detectCores() {
  const out = powershell(`Add-Type -TypeDefinition @'
using System;
using System.Text;
using System.Runtime.InteropServices;
public static class TuaCpu {
  [DllImport("kernel32.dll", SetLastError = true)]
  static extern bool GetSystemCpuSetInformation(IntPtr info, uint length, out uint returned, IntPtr process, uint flags);
  public static string List() {
    uint len;
    GetSystemCpuSetInformation(IntPtr.Zero, 0, out len, IntPtr.Zero, 0);
    IntPtr buf = Marshal.AllocHGlobal((int)len);
    try {
      if (!GetSystemCpuSetInformation(buf, len, out len, IntPtr.Zero, 0)) throw new Exception("GetSystemCpuSetInformation failed");
      var sb = new StringBuilder();
      int size;
      for (int off = 0; off < len; off += size) {
        size = Marshal.ReadInt32(buf, off);
        if (size <= 0) break;
        if (Marshal.ReadInt32(buf, off + 4) != 0 || Marshal.ReadInt16(buf, off + 12) != 0) continue;
        sb.Append(Marshal.ReadByte(buf, off + 14)).Append(':').Append(Marshal.ReadByte(buf, off + 18)).Append(';');
      }
      return sb.ToString();
    } finally { Marshal.FreeHGlobal(buf); }
  }
}
'@; [TuaCpu]::List()`);
  const cpus = out.split(';').filter(Boolean).map((s) => s.split(':').map(Number));
  const classes = [...new Set(cpus.map((c) => c[1]))].sort((a, b) => a - b);
  if (classes.length < 2) throw new Error('EfficiencyClass 가 한 종류뿐 (P/E 구분 없음)');
  const pick = (cls) => cpus.filter((c) => c[1] === cls).map((c) => c[0]).sort((a, b) => a - b);
  return { P: pick(classes[classes.length - 1]), E: pick(classes[0]) };
}

const cpuCount = () => (os.availableParallelism ? os.availableParallelism() : os.cpus().length);
const noPin = (o) => !!o['no-pin'] || process.env.WW2_SIM_NOPIN === '1';

// 워커를 만들기 전에 자기 프로세스를 고정한다. 실패하면 고정 없이 진행한다.
// --no-pin 이면 powershell 을 부르지 않고 부모가 정한 친화성을 그대로 쓴다.
function pin(kind, o) {
  if (noPin(o)) return { jobs: cpuCount(), label: '고정 생략(상속)', pinned: false };
  const all = cpuCount();
  const free = (why) => { console.warn(`경고: ${kind}코어 고정 없이 실행 (${why})`); return { jobs: all, label: '고정 없음', pinned: false }; };
  if (process.platform !== 'win32') return free('Windows 아님');
  try {
    const cpus = detectCores()[kind];
    const mask = cpus.reduce((m, i) => m | (1n << BigInt(i)), 0n);
    const got = powershell(`$p = Get-Process -Id ${process.pid}; $p.ProcessorAffinity = [IntPtr][long]${mask}; [long](Get-Process -Id ${process.pid}).ProcessorAffinity`);
    if (BigInt(got) !== mask) return free(`설정 ${mask}, 확인 ${got}`);
    return { jobs: cpus.length, label: `${kind} 논리 ${cpus.join(',')} (affinity ${got} 확인)`, pinned: true };
  } catch (e) { return free(String(e.stderr || e.message).split('\n')[0]); }
}

// ---------- 병렬 실행 ----------
function runJobs(jobs, count) {
  return new Promise((resolve, reject) => {
    const results = new Array(jobs.length), workers = [];
    let next = 0, done = 0, failed = false;
    const stop = () => workers.forEach((w) => w.terminate());
    const fail = (e) => { if (failed) return; failed = true; stop(); reject(e); };
    if (!jobs.length) return resolve(results);
    for (let i = 0; i < Math.max(1, Math.min(count, jobs.length)); i++) {
      const w = new Worker(__filename, { workerData: null });
      let cur = -1;
      const feed = () => { if (next < jobs.length) { cur = next++; w.postMessage(jobs[cur]); } };
      w.on('message', (r) => {
        results[cur] = r;
        if (++done === jobs.length) { stop(); resolve(results); } else feed();
      });
      w.on('error', (e) => { e.message += ` [job ${JSON.stringify(jobs[cur])}]`; fail(e); });
      w.on('exit', (code) => { if (code && done < jobs.length) fail(new Error('worker exit ' + code)); });
      workers.push(w);
      feed();
    }
  });
}

// ---------- 명령 ----------
function parseArgs(argv) {
  const o = { _: [] };
  const flags = ['confirm', 'force', 'json', 'no-pin'];
  const values = ['mission', 'players', 'wing', 'cores', 'base', 'rounds', 'seeds'];
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) { o._.push(argv[i]); continue; }
    const k = argv[i].slice(2);
    if (flags.includes(k)) o[k] = true;
    else if (values.includes(k)) {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) throw new Error(`--${k} 에 값이 없다`);
      o[k] = v;
    } else throw new Error('모르는 옵션: ' + argv[i]);
  }
  if (o.cores !== undefined) {
    o.cores = o.cores.toUpperCase();
    if (o.cores !== 'P' && o.cores !== 'E') throw new Error('--cores 는 P 또는 E');
  }
  return o;
}

function list(value, fallback, allowed, name) {
  const out = (value || fallback).split(',').filter(Boolean);
  for (const x of out) if (allowed && !allowed.includes(x)) throw new Error(`${name}: ${x} (가능: ${allowed.join(', ')})`);
  if (!out.length) throw new Error(name + ' 이 비었다');
  return out;
}

const missionList = (o, fallback) => {
  // 모르는 임무 이름은 ww2NewMission 이 조용히 빈 결투로 만들므로 여기서 막는다
  const known = new Function(FILES.map((f) => fs.readFileSync(path.join(GAME, f), 'utf8')).join('\n;\n') + '\n;return (m) => !!ww2MissionCfg(m);')();
  const out = list(o.mission, fallback, null, '--mission');
  for (const m of out) if (!known(m)) throw new Error('모르는 임무: ' + m);
  return out;
};

function balanceJobs(missions, players, seeds, wing) {
  const jobs = [];
  for (const mission of missions) for (const player of players) for (const seed of seeds) {
    jobs.push({ mission, player, seed, opts: wing === undefined ? {} : { campaign: { wingmen: wing } } });
  }
  return jobs;
}

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const secs = (t0) => (Number(process.hrtime.bigint() - t0) / 1e9).toFixed(1);

function report(jobs, results) {
  const rows = new Map();
  jobs.forEach((job, i) => {
    const key = job.mission + ' ' + job.player, r = results[i];
    const a = rows.get(key) || rows.set(key, { n: 0, g: {}, lost: 0, aiClean: 0, aiDamaged: 0, me: 0, lw: [], stopped: 0, dmg: 0, city: 0, simT: 0 }).get(key);
    a.n++; a.g[r.grade] = (a.g[r.grade] || 0) + 1; a.lost += r.rafLost;
    a.lw.push(r.lw); a.stopped += r.stopped; a.dmg += r.dmg; a.city += r.city; a.simT += r.simT;
    for (const k of ['aiClean', 'aiDamaged', 'me']) a[k] += r.crash[k];
  });
  console.log('| 임무 | 플레이어 | 시드 | 대승 | 승리 | 패배 | 승리 이상 | RAF 평균 손실 | AI 지면 충돌 (무피해/피해) | 플레이어 충돌 |');
  console.log('|---|---|---|---|---|---|---|---|---|---|');
  for (const [key, a] of rows) {
    const [mission, player] = key.split(' ');
    const [great, win, loss] = GRADES.map((g) => a.g[g] || 0);
    console.log(`| ${mission} | ${player} | ${a.n} | ${great} | ${win} | ${loss} | ${great + win} (${Math.round((great + win) / a.n * 100)}%) | ${(a.lost / a.n).toFixed(2)} | ${a.aiClean}/${a.aiDamaged} | ${a.me} |`);
  }
  // 캠페인 손실 감산 문턱과 판정 기준을 정할 때 보는 분포
  console.log('');
  console.log('| 임무 | 플레이어 | 독일 손실 평균 | 손실 p25/p50/p75/p90 | 저지 평균 | 목표 피해 평균 | 도시 피해 평균 | 모의 시간 평균 s |');
  console.log('|---|---|---|---|---|---|---|---|');
  const pct = (xs, q) => { const s = xs.slice().sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
  for (const [key, a] of rows) {
    const [mission, player] = key.split(' ');
    console.log(`| ${mission} | ${player} | ${(a.lw.reduce((s, x) => s + x, 0) / a.n).toFixed(2)} | ${[0.25, 0.5, 0.75, 0.9].map((q) => pct(a.lw, q)).join('/')} | ${(a.stopped / a.n).toFixed(2)} | ${Math.round(a.dmg / a.n * 100)}% | ${Math.round(a.city / a.n * 100)}% | ${(a.simT / a.n).toFixed(0)} |`);
  }
  console.log('독일 손실 원자료 ' + JSON.stringify(Object.fromEntries([...rows].map(([k, a]) => [k, a.lw]))));
}

async function balance(o) {
  const t0 = process.hrtime.bigint();
  const missions = missionList(o, 'bob0818,bob0710');
  const players = list(o.players, 'hold,user', ['hold', 'user', 'nofire'], '--players');
  let wing;
  if (o.wing !== undefined) {
    wing = Number(o.wing);
    if (!Number.isInteger(wing) || wing < 0) throw new Error('--wing 은 0 이상의 정수');
  }
  let seeds = range(1, o.confirm ? SEEDS_CONFIRM : SEEDS_TUNE);
  if (o.seeds !== undefined) {   // bench 전용
    if (!o.json) throw new Error('--seeds 는 bench 에서만 쓴다 (balance 는 49 / --confirm 98 고정)');
    const m = /^(\d+)-(\d+)$/.exec(o.seeds);
    if (!m || +m[1] < 1 || +m[2] < +m[1]) throw new Error('--seeds 는 a-b');
    seeds = range(+m[1], +m[2]);
  }
  const core = pin(o.cores || DEFAULT_CORES, o);
  const jobs = balanceJobs(missions, players, seeds, wing);
  const t1 = process.hrtime.bigint();
  const results = await runJobs(jobs, core.jobs);
  const sim = secs(t1);
  if (o.json) {
    const hash = crypto.createHash('sha1').update(results.map((r) => r.hash).join()).digest('hex').slice(0, 12);
    console.log('@@' + JSON.stringify({ sim: +sim, hash, games: jobs.length, workers: Math.min(core.jobs, jobs.length), label: core.label, pinned: core.pinned }));
    return;
  }
  console.log(`${o.confirm ? '확정' : '조정'} 실행: 시드 1~${seeds.length}, ${jobs.length}판, 워커 ${Math.min(core.jobs, jobs.length)}, ${core.label}` + (wing === undefined ? '' : `, 아군기 ${wing}`));
  report(jobs, results);
  console.log(`소요: 모의전 ${sim}s, 전체 ${secs(t0)}s`);
}

function snapshot(o) {
  if (!o._[1]) throw new Error('사용법: snapshot <dir>');
  const dir = path.resolve(o._[1]);
  const rel = path.relative(path.join(GAME, '..'), dir);
  if (!rel.startsWith('..') && !path.isAbsolute(rel)) throw new Error('public/ 안에는 사본을 만들지 않는다');
  if (!o.force && FILES.some((f) => fs.existsSync(path.join(dir, f)))) throw new Error('이미 사본이 있다 (덮어쓰려면 --force): ' + dir);
  for (const f of FILES) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.copyFileSync(path.join(GAME, f), path.join(dir, f));
  }
  console.log(`사본 저장: ${dir} (${FILES.length}개 파일)`);
}

async function identity(o) {
  const t0 = process.hrtime.bigint();
  if (!o.base) throw new Error('사용법: identity --base <dir>');
  const base = path.resolve(o.base);
  const missing = FILES.filter((f) => !fs.existsSync(sourcePath(base, f)));
  const later = missing.filter((f) => ADDED_LATER.includes(f));
  if (missing.length > later.length) throw new Error('기준 사본에 없는 파일: ' + missing.filter((f) => !later.includes(f)).join(', '));
  if (later.length) console.log('기준 사본에 없는 나중 파일은 빼고 싣는다: ' + later.join(', '));
  if (!fs.existsSync(path.join(base, 'math.js'))) console.log('기준 사본에 math.js 가 없어 현재 math.js 를 쓴다.');
  const cases = [];
  for (const seed of range(1, SEEDS_IDENTITY)) for (const ground of [false, true]) for (const player of ['user', 'nofire']) {
    cases.push({ mission: 'bob0710', seed, player, opts: ground ? { ground: true, skill: 'ace' } : {} });
  }
  const core = pin(o.cores || DEFAULT_CORES, o);
  const jobs = cases.flatMap((c) => [Object.assign({ dir: base }, c), Object.assign({ dir: '' }, c)]);
  const res = await runJobs(jobs, core.jobs);
  const diff = cases.map((c, i) => ({ c, a: res[2 * i], b: res[2 * i + 1] })).filter((x) => x.a.hash !== x.b.hash);
  console.log(`07-10 동일성: ${cases.length - diff.length}/${cases.length} 일치, ${core.label}, ${secs(t0)}s`);
  for (const { c, a, b } of diff.slice(0, 10)) console.log(`  다름: 시드 ${c.seed} ${c.opts.ground ? '지상' : '공중'} ${c.player === 'user' ? '사격' : '무입력'} (${a.grade} -> ${b.grade})`);
  if (diff.length) process.exitCode = 1;
}

// 미드웨이 2부 명중률: 조준 오차 흉내(--aims auto,careful,rough,naive)마다 시드 1~49 (--confirm 98)
async function midway(o) {
  const t0 = process.hrtime.bigint();
  const aims = list(o.players, 'auto,careful,rough,naive', Object.keys(MIDWAY_AIMS), '--players');
  const seeds = range(1, o.confirm ? SEEDS_CONFIRM : SEEDS_TUNE);
  const core = pin(o.cores || DEFAULT_CORES, o);
  const jobs = [];
  for (const aim of aims) for (const seed of seeds) jobs.push({ kind: 'midway', aim, aimErr: MIDWAY_AIMS[aim], seed });
  const res = await runJobs(jobs, core.jobs);
  console.log(`미드웨이 2부: 시드 1~${seeds.length}, ${jobs.length}판, 워커 ${Math.min(core.jobs, jobs.length)}, ${core.label}`);
  console.log('| 조준 | 오차 σ 옆/앞뒤 m | 판 | 명중 | 명중률 | 빗나감 평균 m | 보정 평균 m | 보정 최대 m | 생환 | 투하 고도 평균 m | 회복 최저 고도 (평균/최저) m | AI 최저 m | AI 명중 · 손실 |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const aim of aims) {
    const rs = res.filter((x, i) => jobs[i].aim === aim), n = rs.length, hits = rs.filter((x) => x.hit).length;
    const avg = (f, xs) => { const v = (xs || rs).map(f).filter(Number.isFinite); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : NaN; };
    const misses = rs.filter((x) => x.released && !x.hit);
    const mins = rs.map((x) => x.minMe).filter((v) => v < 1e8);
    console.log(`| ${aim} | ${MIDWAY_AIMS[aim][0]}/${MIDWAY_AIMS[aim][1]} | ${n} | ${hits} | ${Math.round(hits / n * 100)}% | ${misses.length ? avg((x) => x.miss, misses).toFixed(1) : '-'} | ${avg((x) => x.assist).toFixed(2)} | ${Math.max(...rs.map((x) => x.assist || 0)).toFixed(2)} | ${rs.filter((x) => x.alive).length} | ${avg((x) => x.relAlt).toFixed(0)} | ${avg((x) => x.minMe, rs.filter((x) => x.minMe < 1e8)).toFixed(0)}/${mins.length ? Math.min(...mins).toFixed(0) : '-'} | ${Math.min(...rs.map((x) => x.minAi)).toFixed(0)} | ${rs.filter((x) => x.wingHit).length} · ${rs.reduce((a, x) => a + x.aiLost, 0)} |`);
  }
  const lost = res.filter((x) => !x.alive);
  if (lost.length) console.log('기체 손실: ' + lost.map((x) => `${x.aim} 시드 ${x.seed} (${x.deadBy}, 투하 ${Math.round(x.relAlt)}m)`).join(', '));
  console.log(`소요 ${secs(t0)}s`);
}

// 조건마다 새 프로세스를 띄워 P·E 를 번갈아 잰다
function bench(o) {
  if (noPin(o)) throw new Error('bench 는 샌드박스에서 지원하지 않음 (자식 프로세스를 띄워야 한다). --no-pin 을 빼고 실행하라.');
  const rounds = o.rounds === undefined ? 2 : Number(o.rounds);
  if (!Number.isInteger(rounds) || rounds < 1) throw new Error('--rounds 는 1 이상의 정수');
  const args = ['balance', '--json', '--mission', o.mission || 'bob0818', '--players', o.players || 'user', '--seeds', o.seeds || '32-49'];
  const kinds = o.cores ? [o.cores] : ['P', 'E'];
  const times = {}, hashes = new Set();
  console.log('| 회차 | 코어 | 워커 | 판 | 모의전 s | 결과 해시 | 고정 |');
  console.log('|---|---|---|---|---|---|---|');
  for (let round = 1; round <= rounds; round++) for (const kind of kinds) {
    const r = spawnSync(process.execPath, [__filename, ...args, '--cores', kind], { encoding: 'utf8' });
    const line = (r.stdout || '').split('\n').find((l) => l.startsWith('@@'));
    if (r.status !== 0 || !line) throw new Error('bench 실행 실패: ' + (r.stderr || r.stdout));
    if (r.stderr) process.stderr.write(r.stderr);
    const x = JSON.parse(line.slice(2));
    (times[kind] = times[kind] || []).push(x.sim);
    hashes.add(x.hash);
    console.log(`| ${round} | ${kind} | ${x.workers} | ${x.games} | ${x.sim.toFixed(1)} | ${x.hash} | ${x.label} |`);
  }
  const avg = Object.fromEntries(Object.entries(times).map(([k, v]) => [k, v.reduce((a, b) => a + b, 0) / v.length]));
  console.log('평균: ' + Object.entries(avg).map(([k, v]) => `${k} ${v.toFixed(1)}s`).join(', ') + (avg.P && avg.E ? ` (E/P ${(avg.E / avg.P).toFixed(2)})` : ''));
  console.log(hashes.size === 1 ? '결과 해시 일치' : '결과 해시 불일치: 결정론이 깨졌다');
  if (hashes.size !== 1) process.exitCode = 1;
}

// 미드웨이 1부: 조종(--players straight,none,flee,climb,circle)마다 시드 1~49 (--confirm 98). 플레이어 생존 · 게이지 · Zero 해면 충돌 · 끝난 시각
async function midway1(o) {
  const t0 = process.hrtime.bigint();
  const styles = list(o.players, 'straight,none,flee,climb,circle', ['straight', 'none', 'flee', 'climb', 'circle'], '--players');
  const seeds = range(1, o.confirm ? SEEDS_CONFIRM : SEEDS_TUNE);
  const core = pin(o.cores || DEFAULT_CORES, o);
  const jobs = [];
  for (const style of styles) for (const seed of seeds) jobs.push({ kind: 'midway1', style, seed });
  const res = await runJobs(jobs, core.jobs);
  const pct = (xs, q) => { const v = xs.slice().sort((a, b) => a - b); return v[Math.min(v.length - 1, Math.floor(q * v.length))]; };
  const avg = (xs) => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
  console.log(`미드웨이 1부: 시드 1~${seeds.length}, ${jobs.length}판, 워커 ${Math.min(core.jobs, jobs.length)}, ${core.label}`);
  console.log('| 조종 | 판 | 끝남 | 생존 평균 s | 생존 p10/p50/p90 | 남은 고공 Zero 평균 (최소~최대) | 정상 투하 · 투하 지점 | 1부 길이 평균 / 최대 s | 안전장치 격추 평균 | Zero 무피해 해면 충돌 | 게이지 증가 | 프레임당 ms |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const style of styles) {
    const rs = res.filter((x) => x.style === style), sv = rs.map((x) => x.surv).filter(Number.isFinite), hz = rs.map((x) => x.hz);
    console.log(`| ${style} | ${rs.length} | ${rs.filter((x) => x.ended).length} | ${avg(sv).toFixed(1)} | ${[0.1, 0.5, 0.9].map((q) => pct(sv, q).toFixed(0)).join('/')} | ${avg(hz).toFixed(1)} (${Math.min(...hz)}~${Math.max(...hz)}) | ${rs.filter((x) => x.drop && x.drop.ok).length} · ${rs.filter((x) => x.drop && x.drop.inZone).length} | ${avg(rs.map((x) => x.dur)).toFixed(0)} / ${Math.max(...rs.map((x) => x.dur)).toFixed(0)} | ${avg(rs.map((x) => x.forced)).toFixed(1)} | ${rs.reduce((a, x) => a + x.zCrash, 0)} | ${rs.reduce((a, x) => a + x.hzUp, 0)} | ${avg(rs.map((x) => x.msPerStep)).toFixed(3)} |`);
  }
  console.log(`소요 ${secs(t0)}s`);
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  const cmd = { balance, snapshot, identity, bench, midway, midway1 }[o._[0]];
  if (!cmd) throw new Error('사용법: node scripts/ww2_sim.cjs balance | snapshot <dir> | identity --base <dir> | bench | midway | midway1');
  await cmd(o);
}

if (isMainThread) main().catch((e) => { console.error(e.message); process.exit(2); });
