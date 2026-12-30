// [ww2/main.js] 화면 진행: 상태, 입력, 시점, 월드 그리기. 임무 규칙은 mission.js, 격납고와 HUD 는 ui.js 가 맡는다.
(function () {
  'use strict';
  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d');
  const help = document.getElementById('help');
  const keys = {};
  const look = { yaw: 0, pitch: 0 };
  let mouseDown = false, zoomHeld = false, view = 'chase', padlock = false, paused = false;
  let world = null, me = null, stick = null, msgs = [], smoke = [];
  let bailArm = 0, outT = 0, overSeen = false;
  // ui.js 가 읽는 상태. tgt 는 표시와 추적 시점이 따라가는 적기
  const S = { t: 0, hits: [], tgt: null, fast: false, bailArm: false, pilots: loadPilots(), opts: { mode: 'bob0710', skill: 'regular', rudder: true, radiator: true, smooth: true, marks: true, ground: false } };
  // 전대 조종사 수는 출격 사이에 남는다. 저장소를 못 쓰는 환경에서는 이번 실행 동안만 기억한다
  function loadPilots() {
    try {
      const v = parseInt(window.localStorage.getItem('ww2Pilots'), 10);
      return v >= 0 && v <= WW2_PILOTS ? v : WW2_PILOTS;
    } catch (e) { return WW2_PILOTS; }
  }
  function savePilots(n) {
    S.pilots = n;
    try { window.localStorage.setItem('ww2Pilots', String(n)); } catch (e) { /* 저장 불가 */ }
  }
  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    VW = window.innerWidth; VH = window.innerHeight;
    cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    applyZoom();
  }
  // 우클릭을 누르는 동안 본편처럼 2.5배 확대한다
  function applyZoom() { FOCAL = VW / 2 / Math.tan(40 * D2R) * (zoomHeld && world && !paused ? 2.5 : 1); }
  window.addEventListener('resize', resize);
  // ---------- 시작 ----------
  function radio(text, dur) {
    msgs.push({ speaker: 'SECTOR CONTROL', role: '지상 관제', col: '#7dff8a', text, ttl: dur || 5 });
    if (msgs.length > 6) msgs.shift();
  }
  function drainEvents() {
    for (const e of world.events) radio(e.text, e.dur);
    world.events.length = 0;
  }
  function start() {
    world = ww2NewMission(S.opts, (Date.now() % 100000) | 1);
    me = world.me;
    stick = { pitch: 0, roll: 0, yaw: 0 };
    msgs = []; smoke = [];
    view = 'chase'; padlock = false; paused = false; look.yaw = 0; look.pitch = 0;
    bailArm = 0; outT = 0; overSeen = false;
    Object.assign(S, { world, me, msgs, tgt: null, fast: false, bailArm: false });
    if (world.mode === 'bob0710' && S.pilots <= 0) {   // 조종사가 없으면 이번 임무는 자동 패배, 다음부터 충원
      ww2Forfeit(world);
      savePilots(WW2_PILOTS);
      overSeen = true;
      msgs.length = 0;
      radio(world.over, 30);
    }
    drainEvents();
    pickTarget(false);
  }
  function toHangar() { world = null; paused = false; S.hits = []; cv.style.transform = ''; lockCursor(false); }
  function act(a) {
    const [name, arg] = a.split(':');
    if (name === 'launch' || name === 'restart') start();
    else if (name === 'hangar') toHangar();
    else if (name === 'main') window.location.href = '../index.html';
    else if (name === 'help') help.classList.toggle('hide');
    else if (name === 'resume') paused = false;
    else if (name === 'end') { paused = false; if (world) ww2RequestEnd(world); }
    else if (name === 'mode') S.opts.mode = arg;
    else if (name === 'skill') S.opts.skill = arg;
    else if (name === 'opt') S.opts[arg] = !S.opts[arg];
  }
  // ---------- 표적 ----------
  const enemies = () => world.planes.filter((p) => p.side === 'lw' && p.alive && !p.gone)
    .sort((a, b) => V.dist(a.pos, me.pos) - V.dist(b.pos, me.pos));
  // next: 다음으로 가까운 적. 아니면 지금 표적이 없어졌을 때만 가장 가까운 적을 잡는다
  function pickTarget(next) {
    const cur = S.tgt;
    if (!next && cur && cur.alive && !cur.gone) return;
    const list = enemies();
    S.tgt = list.length ? list[next ? (list.indexOf(cur) + 1) % list.length : 0] : null;
  }
  // ---------- 탈출 ----------
  function bailKey() {
    if (world.playerOut) return;
    if (me.onGround) { radio('지상에서는 탈출할 수 없다. 일시정지(P) 메뉴를 써라.', 3); return; }
    if (bailArm <= 0) { bailArm = 2.5; radio('한 번 더 누르면 탈출한다.', 2.5); return; }
    bailArm = 0;
    if (ww2Bail(world)) msgs.length = 0;   // 탈출 결과를 바로 보여준다
    drainEvents();
  }
  // ---------- 입력 ----------
  // 자유 시점(Alt)에서는 본편처럼 커서를 잠가 없앤다. 커서가 화면 끝에 걸리지 않아 뒤까지 돌아볼 수 있다
  const lookHeld = () => !!(keys.AltLeft || keys.AltRight);
  function lockCursor(on) {
    try {
      if (on) { const r = cv.requestPointerLock && cv.requestPointerLock(); if (r && r.catch) r.catch(() => {}); }
      else if (document.pointerLockElement && document.exitPointerLock) document.exitPointerLock();
    } catch (e) { /* 포인터 잠금을 지원하지 않는 환경 */ }
  }
  const FLIGHT_KEYS = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'CapsLock', 'Tab', 'Backspace', 'End'];
  const resultShown = () => !!(world && world.over && world.overT > 1.5 && world.mode !== 'free');
  window.addEventListener('keydown', (e) => {
    if (FLIGHT_KEYS.includes(e.code) || (world && e.ctrlKey)) e.preventDefault();
    keys[e.code] = true;
    if (e.repeat) return;
    if (e.code === 'KeyH') { act('help'); return; }
    if (!world) {
      const skills = Object.keys(WW2_SKILL_UI), modes = Object.keys(WW2_MODE_UI);
      if (e.code === 'Enter') start();
      else if (e.code === 'KeyF') S.opts.skill = skills[(skills.indexOf(S.opts.skill) + 1) % skills.length];
      else if (e.code === 'KeyM') S.opts.mode = modes[(modes.indexOf(S.opts.mode) + 1) % modes.length];
      else if (e.code === 'Backspace') act('main');
      return;
    }
    if (e.code === 'AltLeft' || e.code === 'AltRight') { if (!paused && !world.over) lockCursor(true); }
    else if (e.code === 'KeyP' || e.code === 'Escape') { paused = !paused; if (paused) lockCursor(false); }
    else if (e.code === 'Enter') start();
    else if (e.code === 'Backspace' || e.code === 'End') {
      // 비행 중에는 탈출, 일시정지나 종료 뒤에는 격납고
      if (paused || world.over) toHangar();
      else bailKey();
    } else if (paused) return;
    else if (e.code === 'Tab') msgs.shift();
    else if (e.code === 'KeyC') {
      if (e.shiftKey) { pickTarget(false); if (S.tgt) padlock = !padlock; }
      else view = view === 'cockpit' ? 'chase' : 'cockpit';
    } else if (e.code === 'KeyT') pickTarget(true);
    else if (e.code === 'KeyG') {
      if (!me.onGround && me.alive) { me.gear = !me.gear; radio(me.gear ? '착륙장치 내림' : '착륙장치 올림', 2); }
    } else if (e.code === 'KeyK' || e.code === 'BracketRight' || e.code === 'BracketLeft') {
      me.flaps = e.code === 'BracketRight' ? true : e.code === 'BracketLeft' ? false : !me.flaps;
      radio(me.flaps ? '플랩 내림' : '플랩 올림', 2);
    } else if (e.code === 'KeyZ' || e.code === 'CapsLock') {
      me.wep = !me.wep;
      radio(!me.wep ? '비상 출력 OFF' : me.wepLeft > 0 ? '비상 출력 ON' : '비상 출력 ON — 제한 시간 초과, 엔진 손상 위험', 2);
    } else if (e.code === 'KeyR' && !me.assist.radiator) {
      me.rad = me.rad >= 0.95 ? 0.15 : Math.min(1, me.rad + 0.425);
    }
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
    if (e.code === 'AltLeft' || e.code === 'AltRight') {
      e.preventDefault();   // 창 메뉴로 초점이 넘어가지 않게 한다
      if (!lookHeld()) lockCursor(false);
    }
  });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouseDown = false; zoomHeld = false; lockCursor(false); });
  cv.addEventListener('mousedown', (e) => {
    if (e.button === 2) { zoomHeld = true; return; }
    if (e.button !== 0) return;
    if (!world || paused || resultShown()) {
      const h = S.hits.find((r) => e.offsetX >= r.x && e.offsetX <= r.x + r.w && e.offsetY >= r.y && e.offsetY <= r.y + r.h);
      if (h) act(h.act);
      return;
    }
    mouseDown = true;
  });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) mouseDown = false; else if (e.button === 2) zoomHeld = false; });
  window.addEventListener('mousemove', (e) => {
    if (!lookHeld()) return;
    look.yaw = clamp(look.yaw + e.movementX * 0.005, -2.8, 2.8);
    look.pitch = clamp(look.pitch - e.movementY * 0.004, -0.8, 1.45);
  });
  cv.addEventListener('contextmenu', (e) => e.preventDefault());
  function readInput(dt) {
    const ax = (neg, pos) => (keys[pos] ? 1 : 0) - (keys[neg] ? 1 : 0);
    const want = {
      pitch: clamp(ax('KeyW', 'KeyS') + ax('ArrowUp', 'ArrowDown'), -1, 1),
      roll: clamp(ax('KeyA', 'KeyD') + ax('ArrowLeft', 'ArrowRight'), -1, 1),
      yaw: ax('KeyQ', 'KeyE'),
    };
    for (const k of ['pitch', 'roll', 'yaw']) {
      // 조작 완화: 키를 눌러도 조종간이 서서히 움직인다
      // 확대(조준) 중에는 조종간이 1/3 속도로 움직여 미세하게 겨눌 수 있다. 계속 누르면 끝까지 간다
      const fine = zoomHeld && k !== 'roll';
      const rate = want[k] === 0 ? 9 : (k === 'pitch' ? 2.2 : 4.5) / (fine ? 3 : 1);
      stick[k] = S.opts.smooth || fine ? stick[k] + (want[k] - stick[k]) * Math.min(1, rate * dt) : want[k];
      me.ctrl[k] = stick[k];
    }
    const up = keys.Space ? 1 : 0, dn = (keys.ShiftLeft || keys.ControlLeft || keys.ControlRight) ? 1 : 0;
    me.throttle = clamp(me.throttle + (up - dn) * 0.5 * dt, 0, 1);
    me.brake = !!keys.KeyB;
  }
  // ---------- 진행 ----------
  function simTick(dt) {
    const hpSum = (p) => Object.values(p.hp).reduce((s, x) => s + x, 0);
    if (!world.playerOut && me.alive) readInput(dt);
    const myHp = hpSum(me), before = me, boostLeft = me.wepLeft, boostHits = me.wepHits;
    ww2MissionStep(world, dt, mouseDown);
    if (world.me !== before) {   // 다른 아군기를 넘겨받았다
      me = S.me = world.me;
      stick = { pitch: me.ctrl.pitch, roll: me.ctrl.roll, yaw: me.ctrl.yaw };
      padlock = false; look.yaw = 0; look.pitch = 0;
    } else if (me.wepHits > boostHits) {
      radio('비상 출력 과부하: 엔진이 상했다!', 2);
    } else if (hpSum(me) < myHp - 0.5 && me.lastHit && !msgs.some((m) => m.text.startsWith('피격'))) {
      radio('피격: ' + WW2_PART_NAMES[me.lastHit], 2);
    }
    if (me === before && boostLeft > 0 && me.wepLeft <= 0 && me.wep) radio('비상 출력 제한 시간 초과! 계속 쓰면 엔진이 상한다.', 4);
    // 연기
    for (const p of world.planes) {
      if (p.gone) continue;
      const weak = p.hp.engine < 15 || p.hp.engineL < 15 || p.hp.engineR < 15;
      const hurt = p.fire > 0 ? 'fire' : (p.coolantLeak && p.coolant > 0) || (p.leakFixed + p.leakSeal > 0.03 && p.fuel > 0) ? 'cool' : (!p.alive && p.pos[1] > 2) || weak ? 'oil' : null;
      if (hurt && world.rand() < 0.7) smoke.push({ pos: p.pos.slice(), t: 0, kind: hurt });
    }
    for (const s of smoke) s.t += dt;
    smoke = smoke.filter((s) => s.t < 3.5);
    if (world.playerOut) outT += dt;
    else outT = 0;
  }
  function step(dt) {
    // 옮겨 탈 아군기가 없으면 남은 전투를 빨리 감는다
    S.fast = !!(world.playerOut && world.playerOut !== 'bailed' && !world.over && outT > 4);
    for (let i = S.fast ? 8 : 1; i > 0 && !(S.fast && world.over); i--) simTick(dt);
    drainEvents();
    pickTarget(false);
    if (padlock && !S.tgt) padlock = false;
    bailArm = Math.max(0, bailArm - dt);
    S.bailArm = bailArm > 0;
    // 무전은 한 번에 하나씩 흘려보낸다
    if (msgs.length) { msgs[0].ttl -= dt; if (msgs[0].ttl <= 0) msgs.shift(); }
    if (world.over && !overSeen) {
      overSeen = true; msgs.length = 0; radio(world.over, 30);
      lockCursor(false);   // 결과 화면의 버튼을 누를 수 있게 한다
      // 연습(1대1 · 자유비행)은 전대 조종사 수에 넣지 않는다
      if (world.mode === 'bob0710') savePilots(Math.max(0, S.pilots - world.result.casualties));
    }
  }
  // ---------- 시점 ----------
  function updateCamera() {
    // 탈출한 뒤에는 낙하산을 잠깐 보고, 남은 아군기를 따라간다
    if (world.playerOut) {
      const mate = outT > 4 ? world.planes.find((p) => p.side === 'raf' && p.alive && !p.gone && p !== me) : null;
      const target = mate || me;
      const at = mate ? mate.pos : (world.chute ? world.chute.pos : me.pos);
      const f = V.norm(mate ? [target.B.f[0], 0, target.B.f[2]] : [0, -0.15, 1]);
      const r = V.norm(V.cross([0, 1, 0], f));
      CAM.f = f; CAM.r = r; CAM.u = V.cross(f, r);
      CAM.pos = V.add(at, V.add(V.mul(f, -28), [0, 7, 0]));
      return;
    }
    const B = me.B, spec = me.spec;
    let yaw = look.yaw, pitch = look.pitch;
    if (!lookHeld() && !padlock) { look.yaw *= 0.85; look.pitch *= 0.85; }
    const eye = V.add(me.pos, V.add(V.mul(B.u, spec.cockpit[1]), V.mul(B.f, spec.cockpit[2])));
    const tgt = S.tgt;
    if (padlock && tgt && tgt.alive && V.dist(tgt.pos, me.pos) < 4000) {
      // 고개로 적을 따라간다 (동체 아래쪽은 가려서 볼 수 없다)
      const d = V.norm(V.sub(tgt.pos, eye));
      yaw = clamp(Math.atan2(V.dot(d, B.r), V.dot(d, B.f)), -2.6, 2.6);
      pitch = clamp(Math.asin(clamp(V.dot(d, B.u), -1, 1)), -0.35, 1.45);
      look.yaw = yaw; look.pitch = pitch;
    }
    let f = B.f, u = B.u, r = B.r;
    if (yaw) { f = rotV(f, B.u, yaw); r = rotV(r, B.u, yaw); }
    if (pitch) { f = rotV(f, r, -pitch); u = rotV(u, r, -pitch); }
    CAM.f = f; CAM.u = u; CAM.r = r;
    CAM.pos = view === 'chase' ? V.add(me.pos, V.add(V.mul(f, -20), V.mul(u, 4.2))) : eye;
    if (CAM.pos[1] < 1) CAM.pos[1] = 1;
  }
  // ---------- 배경 ----------
  const fillPoly = (pts, col) => ww2FillPoly(ctx, pts, col);
  const rect = (x0, x1, z0, z1, y, col) => fillPoly([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]], col);
  function drawBackground() {
    const hash = ww2Hash;
    const g = ctx.createLinearGradient(0, 0, 0, VH);
    g.addColorStop(0, '#5d8fc4'); g.addColorStop(1, '#c4d8ea');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    const cx = CAM.pos[0], cz = CAM.pos[2];
    const ring = (rad) => Array.from({ length: 48 }, (_, k) => [cx + Math.cos(k / 48 * Math.PI * 2) * rad, 0, cz + Math.sin(k / 48 * Math.PI * 2) * rad]);
    fillPoly(ring(60000), '#8fa9bb');
    fillPoly(ring(18000), '#587a90');
    fillPoly(ring(6000), '#466b83');
    // 북쪽의 영국 해안: 흰 절벽과 들판
    const coast = [];
    for (let i = -16; i <= 16; i++) coast.push([i * WW2_COAST_STEP, 0, ww2CoastPoint(i)]);
    for (let i = 0; i + 1 < coast.length; i++) {
      const a = coast[i], b = coast[i + 1];
      fillPoly([a, b, [b[0], 0, 45000], [a[0], 0, 45000]], '#728759');
      fillPoly([a, b, [b[0], 90, b[2] + 120], [a[0], 90, a[2] + 120]], '#dcdccf');
    }
    // 들판 조각
    const F = 1500;
    for (let i = Math.floor(cx / F) - 7; i <= Math.floor(cx / F) + 7; i++) for (let j = 7; j <= 18; j++) {
      if (hash(i, j + 31) < 0.55) continue;
      const x = (i + 0.6 * hash(i, j)) * F, z = (j + 0.6 * hash(j, i)) * F, w = 250 + 500 * hash(i + 9, j), h = 200 + 450 * hash(i, j + 9);
      rect(x, x + w, z, z + h, 1, hash(j, i + 3) < 0.5 ? '#8d9560' : '#5f7a4a');
    }
    if (world.field) drawField(world.field);
    // 물결
    ctx.fillStyle = 'rgba(230,240,248,0.5)';
    const STEP = 260, i0 = Math.floor(cx / STEP), j0 = Math.floor(cz / STEP), n = 14;
    for (let i = i0 - n; i <= i0 + n; i++) for (let j = j0 - n; j <= j0 + n; j++) {
      const x = (i + hash(i, j)) * STEP, z = (j + hash(j, i)) * STEP;
      if (z > 8500) continue;
      const s = proj([x, 0, z]);
      if (s) ctx.fillRect(s[0], s[1], 2, 1);
    }
    // 구름
    const C = 3200, ci = Math.floor(cx / C), cj = Math.floor(cz / C);
    for (let i = ci - 4; i <= ci + 4; i++) for (let j = cj - 4; j <= cj + 4; j++) {
      if (hash(i + 17, j + 5) < 0.55) continue;
      for (let k = 0; k < 4; k++) {
        const p = [(i + hash(i, j + k)) * C + k * 180, 1700 + 250 * hash(i + k, j), (j + hash(j, i + k)) * C];
        const c = toCam(p);
        if (c[2] < 250) continue;
        const s = toScr(c), rad = (260 + 160 * hash(k, i)) / c[2] * FOCAL;
        ctx.fillStyle = 'rgba(246,249,252,0.34)';
        ctx.beginPath(); ctx.ellipse(s[0], s[1], rad, rad * 0.45, 0, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  // 전진 비행장: 잔디밭, 남북 활주로, 격납고
  function drawField(F) {
    rect(F.x - F.halfW, F.x + F.halfW, F.z - F.halfL, F.z + F.halfL, 1.2, '#7f9a58');
    rect(F.x - 30, F.x + 30, F.z - F.halfL + 40, F.z + F.halfL - 40, 1.4, '#b7b09a');
    for (let z = F.z - F.halfL + 80; z < F.z + F.halfL - 80; z += 90) rect(F.x - 1.5, F.x + 1.5, z, z + 40, 1.6, '#efeadb');
    for (let k = 0; k < 3; k++) {
      const x = F.x + 120, z = F.z - 200 + k * 110;
      fillPoly([[x, 0, z], [x, 9, z], [x, 9, z + 70], [x, 0, z + 70]], '#6e6a5c');
      fillPoly([[x, 9, z], [x + 20, 14, z], [x + 20, 14, z + 70], [x, 9, z + 70]], '#565248');
      fillPoly([[x, 0, z], [x, 9, z], [x + 20, 14, z], [x + 40, 9, z], [x + 40, 0, z]], '#7d786a');
    }
  }
  // ---------- 선단 · 폭탄 · 낙하산 ----------
  function drawShips() {
    for (const s of world.ships) {
      if (s.sunk && s.sinkT > 30) continue;
      if (toCam(s.pos)[2] < -60 || V.dist(s.pos, CAM.pos) > 14000) continue;
      const f = [1, 0, 0], k = s.sunk ? Math.min(1, s.sinkT / 30) : 0;
      const u = rotV([0, 1, 0], f, k * 0.9), r = V.cross(u, f);
      ww2DrawModel(ctx, 'ship', [s.pos[0], -k * 16, s.pos[2]], { r, u, f });
      if (s.hp < 100 && (!s.sunk || s.sinkT < 20)) {
        const c = toCam([s.pos[0], 24, s.pos[2]]);
        if (c[2] > 5) {
          const p = toScr(c);
          ctx.fillStyle = 'rgba(30,30,32,0.55)';
          ctx.beginPath(); ctx.arc(p[0], p[1], Math.max(2, 12 / c[2] * FOCAL), 0, Math.PI * 2); ctx.fill();
        }
      }
    }
  }
  function drawBombs() {
    ctx.strokeStyle = '#1c1e20'; ctx.lineWidth = 2;
    for (const b of world.bombs) {
      const a = proj(b.pos), c = proj(V.madd(b.pos, b.vel, -0.03));
      if (!a || !c) continue;
      ctx.beginPath(); ctx.moveTo(c[0], c[1]); ctx.lineTo(a[0], a[1] + 1); ctx.stroke();
    }
    for (const sp of world.splashes) {
      const k = sp.t / 3, h = 45 * Math.sin(Math.min(1, k * 1.6) * Math.PI / 2) * (1 - k * 0.5), w = 7 + 10 * k;
      const c = toCam(sp.pos);
      if (c[2] < 5) continue;
      fillPoly([[sp.pos[0] - w, 0, sp.pos[2]], [sp.pos[0] - w * 0.3, h, sp.pos[2]], [sp.pos[0] + w * 0.3, h, sp.pos[2]], [sp.pos[0] + w, 0, sp.pos[2]]], `rgba(236,244,248,${0.85 * (1 - k)})`);
    }
  }
  function drawChute(chute) {
    const c = toCam(chute.pos);
    if (c[2] < 3) return;
    const p = toScr(c), r = Math.max(3, 4 / c[2] * FOCAL);
    ctx.fillStyle = '#e8e6da';
    ctx.beginPath(); ctx.arc(p[0], p[1] - r * 1.6, r, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(40,40,40,0.8)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(p[0] - r, p[1] - r * 1.6); ctx.lineTo(p[0], p[1]); ctx.lineTo(p[0] + r, p[1] - r * 1.6); ctx.stroke();
    ctx.fillStyle = '#3a3426'; ctx.fillRect(p[0] - 1.5, p[1], 3, Math.max(3, r * 0.6));
  }
  // ---------- 기체 ----------
  function drawPlane(p, own) {
    const depth = toCam(p.pos)[2];
    if (p !== me && depth > 1) {
      // 먼 적기는 점으로라도 보이게 한다
      const px = p.spec.span / depth * FOCAL;
      if (depth > 12000) return;
      if (px < 3) { const s = proj(p.pos); if (s) { ctx.fillStyle = 'rgba(28,32,36,0.85)'; ctx.fillRect(s[0] - 1, s[1] - 1, 2, 2); } return; }
    }
    if (depth < -30) return;
    ww2DrawModel(ctx, p.key, p.pos, p.B, { own, stopped: !p.alive || p.onGround && p.throttle < 0.02 });
  }
  function drawEffects() {
    for (const s of smoke) {
      const c = toCam(s.pos);
      if (c[2] < (world.playerOut ? 60 : 12)) continue;   // 카메라 바로 앞의 연기는 화면을 가리므로 그리지 않는다
      const p = toScr(c), rad = Math.max(1.5, (0.8 + s.t * 2.2) / c[2] * FOCAL), a = 0.45 * (1 - s.t / 3.5);
      ctx.fillStyle = s.kind === 'cool' ? `rgba(240,244,248,${a})` : s.kind === 'fire' && s.t < 0.35 ? 'rgba(255,150,40,0.85)' : `rgba(40,40,42,${a})`;
      ctx.beginPath(); ctx.arc(p[0], p[1], rad, 0, Math.PI * 2); ctx.fill();
    }
    ctx.lineWidth = 1.5;
    for (const b of world.bullets) {
      if (!b.tracer && !b.g.shell) continue;
      const a = proj(V.madd(b.pos, V.sub(b.vel, b.owner.vel), -0.02)), c = proj(b.pos);
      if (!a || !c) continue;
      ctx.strokeStyle = b.g.shell ? '#ffb040' : (b.owner.side === 'raf' ? '#ffe9a0' : '#ff7a5a');
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke();
    }
    for (const fx of world.hitFx) {
      const s = proj(fx.pos);
      if (!s) continue;
      ctx.fillStyle = `rgba(255,220,120,${1 - fx.t * 4})`;
      ctx.beginPath(); ctx.arc(s[0], s[1], fx.shell ? 10 : 6, 0, Math.PI * 2); ctx.fill();
    }
  }
  // ---------- 조종석 ----------
  function drawCockpitFrame() {
    if (Math.abs(look.yaw) > 0.5 || look.pitch > 0.5) return;
    const ox = -look.yaw * FOCAL * 0.6, oy = look.pitch * FOCAL * 0.6;
    ctx.strokeStyle = '#20231f'; ctx.lineWidth = 16; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(VW * 0.10 + ox, VH + oy); ctx.lineTo(VW * 0.24 + ox, VH * 0.16 + oy);
    ctx.quadraticCurveTo(VW * 0.5 + ox, VH * 0.02 + oy, VW * 0.76 + ox, VH * 0.16 + oy);
    ctx.lineTo(VW * 0.90 + ox, VH + oy);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
  function render() {
    if (!world) { ww2DrawHangar(ctx, S); return; }
    S.msgs = msgs;
    applyZoom();
    updateCamera();
    drawBackground();
    drawShips();
    drawBombs();
    const own = view === 'cockpit' && !world.playerOut;
    world.planes.filter((p) => !p.gone)
      .map((p) => [p, toCam(p.pos)[2]])
      .sort((a, b) => b[1] - a[1])
      .forEach(([p]) => drawPlane(p, own && p === me));
    world.chutes.forEach(drawChute);
    drawEffects();
    if (own) drawCockpitFrame();
    const flying = !world.playerOut;
    if (flying && me.buffet > 0.2 && !paused) cv.style.transform = `translate(${(Math.random() - 0.5) * me.buffet * 5}px, ${(Math.random() - 0.5) * me.buffet * 5}px)`;
    else cv.style.transform = '';
    // G: 피가 쏠리면 시야가 어두워지고, 음의 G 는 붉어진다
    if (flying && me.blackout > 0.25) {
      const k = clamp((me.blackout - 0.25) / 0.75, 0, 1);
      const g = ctx.createRadialGradient(VW / 2, VH / 2, VH * (0.55 - 0.5 * k), VW / 2, VH / 2, VH * (1.0 - 0.6 * k));
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${0.55 + 0.45 * k})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    }
    if (flying && me.G < -1.5) { ctx.fillStyle = `rgba(150,0,0,${clamp((-1.5 - me.G) * 0.12, 0, 0.4)})`; ctx.fillRect(0, 0, VW, VH); }
    ww2DrawHud(ctx, S);
    if (paused) ww2DrawPause(ctx, S);
    else if (resultShown()) ww2DrawResult(ctx, S);
    else if (world.over && world.overT > 1.5) txt(ctx, `${world.over}  ·  Enter: 재출격 · Backspace: 격납고`, VW / 2, VH * 0.42, '#fff', 'center', 18);
  }
  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    S.t += dt;
    if (world && !paused) step(dt);
    render();
  }
  resize();
  requestAnimationFrame(frame);
  // 화면 점검용: ?auto=duel 로 바로 출격
  const auto = new URLSearchParams(location.search).get('auto');
  if (auto) { S.opts.mode = auto; start(); }
  window.WW2 = { get world() { return world; }, get paused() { return paused; }, get focal() { return FOCAL; }, get stick() { return stick; }, S, start, step, render, act };
})();
