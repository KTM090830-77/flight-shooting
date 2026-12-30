#!/usr/bin/env node
// 2차대전 모드 검사: 비행 모델 성능이 기준값 근처인지, 스핀·음의 G·토크·기총·AI 가 동작하는지 DOM 없이 확인한다.
// 단독 실행: node scripts/ww2_check.cjs  (-v 로 측정값 출력). scripts/audit.cjs 도 불러 쓴다.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const GAME = path.join(__dirname, '..', 'public', 'game');
const FILES = ['math.js', 'ww2/data.js', 'ww2/fm.js', 'ww2/guns.js', 'ww2/ai.js'];

function loadWw2() {
  const ctx = vm.createContext({ console, Math, JSON });
  for (const f of FILES) new vm.Script(fs.readFileSync(path.join(GAME, f), 'utf8'), { filename: f }).runInContext(ctx);
  return ctx;
}

const BODY = `
(function () {
  const res = {}, fails = [];
  const ok = (c, m) => { if (!c) fails.push(m); };
  const DT = 1 / 60;
  const level = (p, alt) => {   // 고도 유지 · 날개 수평 자동 조종
    const bank = Math.atan2(-p.B.r[1], p.B.u[1]);
    p.ctrl.roll = clamp(-bank * 2 - p.w.p * 0.4, -1, 1);
    const climbCmd = clamp((alt - p.pos[1]) * 0.05, -8, 8);
    p.ctrl.pitch = clamp((climbCmd - p.vel[1]) * 0.02 + p.w.q * -0.2, -0.4, 0.4);
  };
  for (const key of Object.keys(WW2_AIRCRAFT)) {
    const out = res[key] = {};
    for (const [name, alt] of [['sl', 100], ['high', 5000]]) {
      const p = ww2NewPlane(key, [0, alt, 0], 0, 120, { assist: { rudder: true } });
      p.throttle = 1; p.wep = key === 'bf109e'; p.wepLeft = 1e9;   // 기준값: Spitfire 정격, Bf 109 비상 출력
      for (let i = 0; i < 60 * 200; i++) { level(p, alt); ww2StepPlane(p, DT); }
      out[name] = V.len(p.vel) * 3.6;
      out[name + 'Temp'] = p.temp;
      ok(p.alive && Math.abs(p.pos[1] - alt) < 120, key + ' level flight lost ' + name + ' ' + p.pos[1].toFixed(0));
    }
    {   // 상승률: 상승 속도를 지키며 30초
      const p = ww2NewPlane(key, [0, 1000, 0], 0, 75, { assist: { rudder: true } });
      p.throttle = 1; p.wep = key === 'bf109e'; p.wepLeft = 1e9;
      let y0 = 0;
      for (let i = 0; i < 60 * 45; i++) {
        p.ctrl.roll = clamp(-Math.atan2(-p.B.r[1], p.B.u[1]) * 2 - p.w.p * 0.4, -1, 1);
        p.ctrl.pitch = clamp((V.len(p.vel) - 75) * 0.02 + (0.25 - Math.asin(p.B.f[1])) * 0.3, -0.4, 0.5);
        ww2StepPlane(p, DT);
        if (i === 60 * 15) y0 = p.pos[1];
      }
      out.climb = (p.pos[1] - y0) / 30;
    }
    {   // 실속 속도: 추력을 끄고 감속하며 고도를 유지할 수 있는 최저 속도
      const p = ww2NewPlane(key, [0, 2000, 0], 0, 90, { assist: { rudder: true } });
      p.throttle = 0;
      let minIas = 999;
      for (let i = 0; i < 60 * 120 && !p.stalled; i++) { level(p, 2000); p.ctrl.pitch = clamp(p.ctrl.pitch * 3, -0.6, 1); ww2StepPlane(p, DT); minIas = Math.min(minIas, p.ias * 3.6); }
      out.stall = minIas;
    }
    {   // 지속 선회: 고도 1000m 에서 가장 빠른 360도
      let best = 999;
      for (const bankDeg of [60, 65, 70, 74, 77]) {
        const p = ww2NewPlane(key, [0, 1000, 0], 0, 100, { assist: { rudder: true } });
        p.throttle = 1; p.wep = true; p.wepLeft = 1e9;
        let turned = 0, t = 0, prev = 0, lap = 999;
        for (let i = 0; i < 60 * 90; i++) {
          const bank = Math.atan2(-p.B.r[1], p.B.u[1]);
          p.ctrl.roll = clamp((bankDeg * D2R - bank) * 2.5 - p.w.p * 0.4, -1, 1);
          const climbCmd = clamp((1000 - p.pos[1]) * 0.2, -15, 15);
          p.ctrl.pitch = clamp(p.ctrl.pitch + (climbCmd - p.vel[1]) * 0.0015, -0.2, 1);
          if (p.alpha > p.spec.stallDeg * D2R * 0.93) p.ctrl.pitch -= 0.02;
          ww2StepPlane(p, DT);
          const hd = Math.atan2(p.vel[0], p.vel[2]);
          if (i > 60 * 25) {
            let d = hd - prev; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
            turned += Math.abs(d); t += DT;
            if (turned >= 2 * Math.PI) { if (Math.abs(p.pos[1] - 1000) < 120) lap = t; break; }
          }
          prev = hd;
        }
        best = Math.min(best, lap);
      }
      out.turn = best;
    }
    {   // 음의 G
      const p = ww2NewPlane(key, [0, 3000, 0], 0, 130, { assist: { rudder: true } });
      for (let i = 0; i < 90; i++) { p.ctrl.pitch = -1; ww2StepPlane(p, DT); }
      out.negG = p.G; out.cut = p.cut;
      ok(p.G < 0, key + ' push-over must give negative G: ' + p.G.toFixed(2));
      ok(p.cut === !!p.spec.engine.negGCut, key + ' negative G cut mismatch ' + p.cut);
      for (let i = 0; i < 240; i++) { p.ctrl.pitch = 0.2; ww2StepPlane(p, DT); }
      ok(!p.cut, key + ' engine must recover after positive G');
    }
    {   // 토크: 보조를 끄면 저속 고출력에서 옆미끄럼이 생긴다
      const run = (rudder) => {
        const p = ww2NewPlane(key, [0, 2000, 0], 0, 62, { assist: { rudder } });
        p.throttle = 1;
        for (let i = 0; i < 240; i++) { level(p, 2000); ww2StepPlane(p, DT); }
        return Math.abs(p.beta) * R2D;
      };
      out.betaManual = run(false); out.betaAssist = run(true);
      ok(out.betaManual > 1.5 && out.betaAssist < 1.0, key + ' torque slip manual ' + out.betaManual.toFixed(1) + ' assist ' + out.betaAssist.toFixed(1));
    }
    {   // 스핀 진입과 회복
      const p = ww2NewPlane(key, [0, 4000, 0], 0, 60, { assist: { rudder: false } });
      p.throttle = 0.2;
      for (let i = 0; i < 60 * 8 && !p.spin; i++) { p.ctrl.pitch = 1; p.ctrl.yaw = 1; ww2StepPlane(p, DT); }
      ok(p.spin === 1, key + ' full aft stick with right rudder must spin right: ' + p.spin);
      for (let i = 0; i < 180; i++) { p.ctrl.pitch = 1; p.ctrl.yaw = 0; ww2StepPlane(p, DT); }
      ok(p.spin === 1, key + ' spin must persist without recovery input');
      let t = 0;
      for (; t < 6 && p.spin; t += DT) { p.ctrl.pitch = -0.3; p.ctrl.yaw = -1; ww2StepPlane(p, DT); }
      ok(!p.spin, key + ' spin must recover with opposite rudder');
      for (let i = 0; i < 60 * 6; i++) { p.ctrl.yaw = 0; p.ctrl.pitch = p.ias > 80 ? 0.3 : -0.1; ww2StepPlane(p, DT); }
      ok(p.alive && !p.spin, key + ' must fly out of the spin');
    }
  }
  // 기총: 수렴 거리의 표적에 맞고, 탄약이 줄고, 격추된다
  for (const key of Object.keys(WW2_AIRCRAFT)) {
    const foeKey = key === 'spit1' ? 'bf109e' : 'spit1';
    const w = ww2NewWorld(7);
    const a = ww2NewPlane(key, [0, 3000, 0], 0, 110), b = ww2NewPlane(foeKey, [0, 3000, WW2_AIRCRAFT[key].converge], 0, 110);
    w.planes.push(a, b);
    let t = 0;
    for (; t < 12 && b.alive; t += DT) {
      b.pos = [a.pos[0], a.pos[1] + WW2_AIRCRAFT[key].cockpit[1], a.pos[2] + WW2_AIRCRAFT[key].converge]; b.vel = a.vel.slice();
      ww2FireGuns(w, a, true, DT); ww2StepBullets(w, DT);
      a.pos = V.madd(a.pos, a.vel, DT);
    }
    res[key].killTime = t; res[key].hitRate = a.hits / Math.max(1, a.fired);
    ok(a.hits > 5 && !b.alive, key + ' guns must hit and kill at convergence: hits ' + a.hits + ' ' + b.alive);
    ok(a.ammo.reduce((s, x) => s + x, 0) < WW2_AIRCRAFT[key].guns.reduce((s, g) => s + g.ammo * g.pos.length, 0), key + ' ammo must drop');
  }
  // 조준기 원: 100mph 로 가로지르는 적을 원 위에서 쏘면 맞고, 서 있는 적을 같은 자리에 두면 맞지 않는다
  for (const moving of [true, false]) {
    const sight = WW2_AIRCRAFT.spit1.sight, w = ww2NewWorld(11);
    const a = ww2NewPlane('spit1', [0, 3000, 0], 0, 110), b = ww2NewPlane('bf109e', [0, 3000, sight.range], 0, 110);
    w.planes.push(a, b);
    const x0 = -Math.tan(sight.ringDeg * D2R) * sight.range, v = moving ? 44.7 : 0;
    for (let t = 0; t < 0.8; t += DT) {
      b.pos = [x0 + v * (t - 0.05), a.pos[1] + 0.78, a.pos[2] + sight.range]; b.vel = V.add(a.vel, [v, 0, 0]);
      ww2FireGuns(w, a, t < 0.1, DT); ww2StepBullets(w, DT);
      a.pos = V.madd(a.pos, a.vel, DT);
    }
    ok(moving ? a.hits > 0 : a.hits === 0, 'sight ring deflection ' + (moving ? 'crossing' : 'stationary') + ' hits ' + a.hits);
  }
  // AI 대 AI: 3분 동안 NaN 없이, 스스로 땅에 박지 않고, 교전이 일어난다
  let shotsTotal = 0, hitsTotal = 0, kills = 0, lawn = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const w = ww2NewWorld(seed * 977);
    const a = ww2NewPlane('spit1', [0, 3000, 0], 0, 110), b = ww2NewPlane('bf109e', [300, 3200, 2500], Math.PI, 110);
    a.skill = seed % 2 ? 'regular' : 'ace'; b.skill = 'regular';
    a.assist.rudder = b.assist.rudder = true;
    w.planes.push(a, b);
    for (let i = 0; i < 60 * 180 && a.alive && b.alive; i++) {
      const fa = ww2AiStep(w, a, b, DT), fb = ww2AiStep(w, b, a, DT);
      ww2StepPlane(a, DT); ww2StepPlane(b, DT);
      ww2FireGuns(w, a, fa, DT); ww2FireGuns(w, b, fb, DT);
      ww2StepBullets(w, DT);
    }
    for (const p of [a, b]) {
      ok(p.pos.every(Number.isFinite) && p.vel.every(Number.isFinite), 'AI state must stay finite');
      if (!p.alive) { kills++; if (p.deadBy === '추락' && !p.damaged) lawn++; }
      shotsTotal += p.fired; hitsTotal += p.hits;
    }
  }
  res.ai = { shots: shotsTotal, hits: hitsTotal, kills, lawn };
  ok(shotsTotal > 200 && hitsTotal > 0, 'AI must engage: shots ' + shotsTotal + ' hits ' + hitsTotal);
  ok(lawn === 0, 'undamaged AI must not fly into the ground: ' + lawn);

  // 기준 성능 (data.js 머리말의 값)
  const near = (v, ref, tol, m) => ok(Math.abs(v - ref) <= ref * tol, m + ' ' + v.toFixed(1) + ' vs ' + ref);
  near(res.spit1.sl, 455, 0.05, 'Spitfire sea level km/h');
  near(res.spit1.high, 570, 0.05, 'Spitfire 5000m km/h');
  near(res.bf109e.sl, 477, 0.05, 'Bf109 sea level km/h');
  near(res.bf109e.high, 564, 0.05, 'Bf109 5000m km/h');
  near(res.spit1.climb, 13, 0.2, 'Spitfire climb m/s');
  near(res.bf109e.climb, 14.5, 0.2, 'Bf109 climb m/s');
  near(res.spit1.stall, 125, 0.12, 'Spitfire stall km/h');
  near(res.bf109e.stall, 148, 0.12, 'Bf109 stall km/h');
  near(res.spit1.turn, 17.5, 0.15, 'Spitfire sustained turn s');
  near(res.bf109e.turn, 21, 0.15, 'Bf109 sustained turn s');
  ok(res.spit1.turn < res.bf109e.turn - 1.5, 'Spitfire must out-turn the Bf 109');
  return { res, fails };
})()
`;

// 화면 코드(main.js)를 가짜 DOM 위에서 돌려 입력 · 시점 · 그리기 · 결과 처리에 예외가 없는지 본다
function runScreenCheck() {
  const fails = [];
  const listeners = {};
  const listen = (type, fn) => { (listeners[type] = listeners[type] || []).push(fn); };
  const g2d = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (k === 'createLinearGradient' || k === 'createRadialGradient') ? () => ({ addColorStop() {} }) : k === 'measureText' ? (s) => ({ width: String(s).length * 7 }) : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
  const els = {};
  const el = (id) => els[id] || (els[id] = { id, style: {}, classList: { toggle() {} }, getContext: () => g2d, addEventListener: listen });
  const sandbox = {
    console, Math, JSON, Date, URLSearchParams,
    document: { getElementById: el }, location: { search: '', href: '' }, innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
    requestAnimationFrame: () => 0, addEventListener: listen,
  };
  sandbox.window = sandbox;
  const ctx = vm.createContext(sandbox);
  // index.html 의 로드 순서 그대로 (WebGL 렌더러는 제외: Canvas 2D 폴백을 쓴다)
  const html = fs.readFileSync(path.join(GAME, 'ww2', 'index.html'), 'utf8');
  for (const m of html.matchAll(/<script src="([^"]+)"/g)) {
    if (m[1].endsWith('aircraft_gl.js')) continue;
    const f = path.join(GAME, 'ww2', m[1]);
    new vm.Script(fs.readFileSync(f, 'utf8'), { filename: m[1] }).runInContext(ctx);
  }
  const fire = (type, ev) => { for (const fn of listeners[type] || []) fn(Object.assign({ preventDefault() {}, repeat: false, button: 0, movementX: 4, movementY: -3, offsetX: 0, offsetY: 0, shiftKey: false, ctrlKey: false }, ev)); };
  const key = (code, extra) => { fire('keydown', Object.assign({ code }, extra)); fire('keyup', { code }); };
  const G = sandbox.WW2;
  const click = (act) => {
    G.render();
    const h = G.S.hits.find((r) => r.act === act);
    if (!h) { fails.push('button missing: ' + act); return; }
    if (h.x < 0 || h.y < 0 || h.x + h.w > 1280 || h.y + h.h > 720) fails.push('button off screen: ' + act);
    fire('mousedown', { offsetX: h.x + h.w / 2, offsetY: h.y + h.h / 2 });
    fire('mouseup', {});
  };
  let seed = 5;
  const rnd01 = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const CODES = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE', 'Space', 'ShiftLeft', 'AltLeft'];
  for (const mode of ['duel', 'free']) {
    click('mode:' + mode); click('skill:ace'); click('opt:rudder');
    if (G.S.opts.mode !== mode || G.S.opts.skill !== 'ace') fails.push('hangar selection not applied');
    click('launch');
    if (!G.world) { fails.push('launch did not start'); continue; }
    fire('mousedown', {});
    for (let i = 0; i < 60 * 60; i++) {
      if (i % 45 === 0) fire(rnd01() < 0.5 ? 'keydown' : 'keyup', { code: CODES[Math.floor(rnd01() * CODES.length)] });
      if (i % 600 === 100) key('KeyC');
      if (i % 900 === 200) key('KeyC', { shiftKey: true });
      if (i % 700 === 300) { key('KeyZ'); key('KeyR'); key('Tab'); }
      fire('mousemove', {});
      G.step(1 / 60);
      if (i % 20 === 0) G.render();
    }
    fire('mouseup', {});
    for (const p of G.world.planes) if (!p.pos.every(Number.isFinite) || !p.B.f.every(Number.isFinite)) fails.push(mode + ' plane state not finite');
    if (mode === 'duel') {   // 결과 화면
      G.world.planes[1].alive = false;
      for (let i = 0; i < 150; i++) G.step(1 / 60);
      click('hangar');
      if (G.world !== null) fails.push('result screen must return to the hangar');
      click('launch');
    }
    key('KeyP');
    if (!G.paused) fails.push('P must pause');
    click('opt:marks'); click('resume');
    if (G.paused) fails.push('resume button must unpause');
    key('Backspace');
    if (G.world !== null) fails.push('Backspace must return to the hangar');
  }
  // 우클릭 확대: 2.5배, 조종간은 느리게. 가까운 적은 거리를 표시한다
  click('mode:duel'); click('launch');
  G.render();
  const f0 = G.focal;
  const pitchAfter = () => { G.stick.pitch = 0; fire('keydown', { code: 'KeyS' }); for (let i = 0; i < 6; i++) G.step(1 / 60); fire('keyup', { code: 'KeyS' }); return G.stick.pitch; };
  const coarse = pitchAfter();
  fire('mousedown', { button: 2 }); G.render();
  if (Math.abs(G.focal / f0 - 2.5) > 0.01) fails.push('right button must zoom 2.5x: ' + (G.focal / f0));
  const fine = pitchAfter();
  if (!(coarse > 0 && fine > 0 && fine < coarse * 0.5)) fails.push('zoomed stick must move slower: ' + coarse + ' ' + fine);
  fire('mouseup', { button: 2 }); G.render();
  if (Math.abs(G.focal - f0) > 0.01) fails.push('releasing the right button must restore the view');
  const seen = [];
  g2d.fillText = (s) => seen.push(String(s));
  const [me2, foe2] = G.world.planes;
  foe2.pos = [me2.pos[0] + me2.B.f[0] * 240, me2.pos[1] + me2.B.f[1] * 240, me2.pos[2] + me2.B.f[2] * 240];
  G.render();
  if (!seen.some((s) => /^RNG 240m · 사거리 안$/.test(s))) fails.push('range readout missing: ' + seen.filter((s) => s.startsWith('RNG')).join(','));
  delete g2d.fillText;
  return fails;
}

function runWw2Check() {
  const ctx = loadWw2();
  const out = new vm.Script(BODY, { filename: 'ww2_check' }).runInContext(ctx);
  out.fails.push(...runScreenCheck());
  return out;
}

module.exports = { runWw2Check };

if (require.main === module) {
  const { res, fails } = runWw2Check();
  if (process.argv.includes('-v')) console.log(JSON.stringify(res, (k, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v), 1));
  for (const f of fails) console.log('[FAIL] ' + f);
  console.log(fails.length ? `WW2 CHECK FAILED: ${fails.length}` : 'WW2 CHECK OK');
  process.exit(fails.length ? 1 : 0);
}
