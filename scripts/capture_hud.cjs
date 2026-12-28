#!/usr/bin/env node
'use strict';
/**
 * 교범 삽화용 HUD 화면 캡처. 설치된 Chrome/Edge 를 헤드리스로 띄우고 DevTools 프로토콜로 게임 상황을 만든다(외부 패키지 없음).
 *   node scripts/capture_hud.cjs <기체키> [출력 폴더=docs/manual-series/img]
 */
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');
const { pathToFileURL } = require('url');

const ROOT = path.resolve(__dirname, '..');
const acKey = process.argv[2] || 'f15';
const outDir = path.resolve(ROOT, process.argv[3] || 'docs/manual-series/img');
const BROWSERS = [
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// 페이지 안에서 실행: 상황 구성. 표적은 플레이어 기수 기준으로 배치하고 매 프레임 유지한다.
const PAGE_SETUP = `(acKey, shot) => {
  TECH_TREE_CFG.enabled = false;               // 모든 무장 해금 상태의 기본 무장
  const mission = shot === 'ccip' ? 2 : 1;
  W = newWorld({ difficulty: 'normal', loadout: 0, aircraft: acKey, mission, air: true, god: true });
  window.W = W; W.god = true; W.tutorial = null; W.testNoEnemyFire = true;
  briefing = false; story.active = false; view.mode = 'cockpit';
  const P = W.player;
  P.pos = [0, 5000, 0]; P.vel = [0, 0, 250]; P.f = [0, 0, 1]; P.r = [1, 0, 0]; P.u = [0, 1, 0]; P.thr = 0.8;
  const foes = [...W.escorts];
  for (const e of W.bombers) e.pos = [e.pos[0] + 200000, e.pos[1], e.pos[2]];
  const T = foes[0];
  for (const e of foes.slice(1)) e.pos = [e.pos[0] + 200000, e.pos[1], e.pos[2]];
  const place = (dist, off, vz) => { T.pos = V.add(P.pos, [off[0], off[1], dist]); T.vel = [0, 0, vz]; T.f = [0, 0, Math.sign(vz)]; T.r = [Math.sign(vz), 0, 0]; T.u = [0, 1, 0]; };
  const lock = () => { P.radar.mode = 'STT'; P.radar.tgt = T.id; P.radar.sttSet = [T.id]; P.radar.tracks[T.id] = { e: T, pos: T.pos.slice(), vel: T.vel.slice(), age: 0, tws: false }; };
  let hold = null;
  if (shot === 'mrm') { P.wsel = 2; hold = () => { place(24000, [1200, 600], -250); lock(); }; }
  else if (shot === 'srm') { P.wsel = 1; hold = () => { place(1800, [60, 40], 240); lock(); P.irTgt = T; P.irLatch = T; }; }
  else if (shot === 'gun') { P.wsel = 4; hold = () => { place(550, [35, 18], 225); lock(); }; }
  else if (shot === 'rws') { P.wsel = 2; hold = () => { place(42000, [-6000, 900], -240); }; }
  else if (shot === 'ccip') {
    W = newWorld({ difficulty: 'normal', loadout: 1, aircraft: acKey, mission: 2, air: true, god: true });
    window.W = W; W.god = true; W.testNoEnemyFire = true; W.tutorial = null;
    const Q = W.player, g = W.ground.find((x) => x.alive && !x.friendly);
    Q.wsel = 5;
    hold = () => {
      const f = V.norm([0, -0.42, 0.91]);
      Q.f = f; Q.r = [1, 0, 0]; Q.u = V.cross(f, [1, 0, 0]); if (Q.u[1] < 0) Q.u = V.mul(Q.u, -1);
      Q.pos = [g.pos[0], g.pos[1] + 1400, g.pos[2] - 3000]; Q.vel = V.mul(f, 230);
    };
  } else if (shot === 'rwr') {
    P.wsel = 2;
    let fired = false;
    hold = () => {
      place(14000, [-9000, 300], -240);
      T.rad = { state: 'STT', t: 9, lost: 0 };
      if (!fired) { fired = true; isTestCeasefire = () => false; W.testNoEnemyFire = false; T.st = T.st || {}; const m = launch(W, T, 'aim120', P); if (m) { m.pos = V.add(P.pos, [-3500, 200, 3000]); m.vel = V.mul(V.norm(V.sub(P.pos, m.pos)), 700); m.radiating = true; m.pit = true; } }
    };
  }
  const tick = () => {
    hold();
    if (shot !== 'ccip') W.player.pos[1] = 5000;
    W.msgs.length = 0; W.radioQueue = []; W.radioCur = null; W.tutorial = null;   // 안내문 · 무전 · 튜토리얼 창은 가린다
  };
  tick();
  window.__shotTimer = setInterval(tick, 16);
  return true;
}`;

async function main() {
  const exe = BROWSERS.find((p) => fs.existsSync(p));
  if (!exe) throw new Error('Chrome/Edge 를 찾을 수 없습니다.');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'tua-shot-'));
  const proc = spawn(exe, ['--headless=new', '--no-first-run', '--no-default-browser-check', '--mute-audio', '--hide-scrollbars',
    '--window-size=1600,900', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
  try {
    const portFile = path.join(profile, 'DevToolsActivePort');
    for (let i = 0; i < 100 && !fs.existsSync(portFile); i++) await sleep(100);
    const port = fs.readFileSync(portFile, 'utf8').split('\n')[0].trim();
    let page = null;
    for (let i = 0; i < 50 && !page; i++) {
      page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page');
      if (!page) await sleep(100);
    }
    const ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
    let seq = 0; const waiting = new Map(); const pageErrors = [];
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id); }
      else if (msg.method === 'Runtime.exceptionThrown') pageErrors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
    };
    const send = (method, params = {}) => new Promise((res) => { const id = ++seq; waiting.set(id, res); ws.send(JSON.stringify({ id, method, params })); });
    await send('Page.enable'); await send('Runtime.enable');
    await send('Emulation.setDeviceMetricsOverride', { width: 1600, height: 900, deviceScaleFactor: 1, mobile: false });
    fs.mkdirSync(outDir, { recursive: true });
    const url = pathToFileURL(path.join(ROOT, 'public', 'game', 'index.html')).href;
    for (const shot of ['rws', 'mrm', 'srm', 'gun', 'ccip', 'rwr']) {
      await send('Page.navigate', { url });
      await sleep(2500);
      const r = await send('Runtime.evaluate', { expression: `(${PAGE_SETUP})(${JSON.stringify(acKey)}, ${JSON.stringify(shot)})`, returnByValue: true });
      if (r.result?.exceptionDetails) throw new Error(shot + ': ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text));
      await sleep(2200);
      const img = await send('Page.captureScreenshot', { format: 'jpeg', quality: 80 });
      const file = path.join(outDir, `${acKey}-${shot}.jpg`);
      fs.writeFileSync(file, Buffer.from(img.result.data, 'base64'));
      console.log('captured', path.relative(ROOT, file));
    }
    if (pageErrors.length) console.log('page errors:\n' + [...new Set(pageErrors)].slice(0, 5).join('\n'));
    ws.close();
  } finally {
    proc.kill();
    await sleep(500);
    try { fs.rmSync(profile, { recursive: true, force: true }); } catch {}
  }
}
main().catch((e) => { console.error('[CAPTURE] ' + e.message); process.exit(1); });
