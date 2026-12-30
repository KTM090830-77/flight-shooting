// [ww2/main.js] 0단계 화면 진행: 상태, 입력, 시점, 월드 그리기. 격납고와 HUD 는 ui.js 가 그린다.
(function () {
  'use strict';
  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d');
  const help = document.getElementById('help');
  const keys = {};
  const look = { yaw: 0, pitch: 0 };
  let mouseDown = false, zoomHeld = false, view = 'chase', padlock = false, paused = false;
  let world = null, me = null, foe = null, stick = null, msgs = [], smoke = [];
  // ui.js 가 읽는 상태
  const S = { t: 0, hits: [], opts: { mode: 'duel', skill: 'regular', rudder: true, radiator: true, smooth: true, marks: true } };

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
    if (msgs.length > 4) msgs.shift();
  }

  function start() {
    const o = S.opts;
    world = ww2NewWorld((Date.now() % 100000) | 1);
    me = ww2NewPlane('spit1', [0, 3000, 0], 0, 110, { isPlayer: true, assist: { rudder: o.rudder, radiator: o.radiator } });
    world.planes.push(me);
    foe = null;
    if (o.mode === 'duel') {
      foe = ww2NewPlane('bf109e', [600, 3250, 3200], Math.PI, 115, { assist: { rudder: true, radiator: true } });
      foe.skill = o.skill;
      world.planes.push(foe);
    }
    stick = { pitch: 0, roll: 0, yaw: 0 };
    msgs = []; smoke = [];
    view = 'chase'; padlock = false; paused = false; look.yaw = 0; look.pitch = 0;
    Object.assign(S, { world, me, foe, msgs });
    if (foe) radio('적 전투기 1기, 정면 약 3km, 고도 3,200m. 교전하라.', 8);
    else radio('자유 비행. 실속과 스핀을 익혀라.', 8);
    radio('H 키로 조작 안내를 볼 수 있다.', 5);
  }

  function toHangar() { world = null; paused = false; S.hits = []; cv.style.transform = ''; }

  function act(a) {
    const [name, arg] = a.split(':');
    if (name === 'launch' || name === 'restart') start();
    else if (name === 'hangar') toHangar();
    else if (name === 'main') window.location.href = '../index.html';
    else if (name === 'help') help.classList.toggle('hide');
    else if (name === 'resume') paused = false;
    else if (name === 'mode') S.opts.mode = arg;
    else if (name === 'skill') S.opts.skill = arg;
    else if (name === 'opt') S.opts[arg] = !S.opts[arg];
  }

  // ---------- 입력 ----------
  const FLIGHT_KEYS = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'CapsLock', 'Tab', 'Backspace'];
  const resultShown = () => !!(world && world.over && world.overT > 1.5 && foe);
  window.addEventListener('keydown', (e) => {
    if (FLIGHT_KEYS.includes(e.code) || (world && e.ctrlKey)) e.preventDefault();
    keys[e.code] = true;
    if (e.repeat) return;
    if (e.code === 'KeyH') { act('help'); return; }
    if (!world) {
      const skills = Object.keys(WW2_SKILL_UI);
      if (e.code === 'Enter') start();
      else if (e.code === 'KeyF') S.opts.skill = skills[(skills.indexOf(S.opts.skill) + 1) % skills.length];
      else if (e.code === 'KeyM') S.opts.mode = S.opts.mode === 'duel' ? 'free' : 'duel';
      else if (e.code === 'Backspace') act('main');
      return;
    }
    if (e.code === 'KeyP' || e.code === 'Escape') paused = !paused;
    else if (e.code === 'Backspace') toHangar();
    else if (e.code === 'Enter') start();
    else if (e.code === 'Tab') msgs.shift();
    else if (e.code === 'KeyC') {
      if (e.shiftKey) { if (foe) padlock = !padlock; }
      else view = view === 'cockpit' ? 'chase' : 'cockpit';
    } else if (e.code === 'KeyZ' || e.code === 'CapsLock') {
      me.wep = !me.wep && me.wepLeft > 0;
      radio(me.wep ? '비상 출력 ON' : '비상 출력 OFF', 2);
    } else if (e.code === 'KeyR' && !me.assist.radiator) {
      me.rad = me.rad >= 0.95 ? 0.15 : Math.min(1, me.rad + 0.425);
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouseDown = false; zoomHeld = false; });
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
    if (!keys.AltLeft) return;
    look.yaw = clamp(look.yaw + e.movementX * 0.005, -2.6, 2.6);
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
  }

  // ---------- 진행 ----------
  function step(dt) {
    world.t += dt;
    readInput(dt);
    const before = me.damaged ? me.lastHit : null;
    const hpSum = (p) => Object.values(p.hp).reduce((s, x) => s + x, 0);
    const myHp = hpSum(me);
    let foeFire = false;
    if (foe) foeFire = ww2AiStep(world, foe, me, dt);
    for (const p of world.planes) ww2StepPlane(p, dt);
    ww2FireGuns(world, me, mouseDown, dt);
    if (foe) ww2FireGuns(world, foe, foeFire, dt);
    ww2StepBullets(world, dt);
    if (hpSum(me) < myHp - 0.5 && me.lastHit && (before !== me.lastHit || !msgs.length)) {
      radio('피격: ' + WW2_PART_NAMES[me.lastHit], 2);
    }
    // 연기
    for (const p of world.planes) {
      const hurt = p.fire > 0 ? 'fire' : p.coolantLeak ? 'cool' : (!p.alive && p.pos[1] > 2) || p.hp.engine < 15 ? 'oil' : null;
      if (hurt && world.rand() < 0.7) smoke.push({ pos: p.pos.slice(), t: 0, kind: hurt });
    }
    for (const s of smoke) s.t += dt;
    smoke = smoke.filter((s) => s.t < 3.5);
    // 무전은 한 번에 하나씩 흘려보낸다
    if (msgs.length) { msgs[0].ttl -= dt; if (msgs[0].ttl <= 0) msgs.shift(); }

    if (!world.over) {
      if (!me.alive) world.over = '패배 — ' + me.deadBy;
      else if (foe && !foe.alive) world.over = '승리 — 적기 ' + foe.deadBy;
      if (world.over) { msgs.length = 0; radio(world.over, 30); }
    }
    if (world.over) world.overT += dt;
  }

  // ---------- 시점 ----------
  function updateCamera() {
    const B = me.B, spec = me.spec;
    let yaw = look.yaw, pitch = look.pitch;
    if (!keys.AltLeft && !padlock) { look.yaw *= 0.85; look.pitch *= 0.85; }
    const eye = V.add(me.pos, V.add(V.mul(B.u, spec.cockpit[1]), V.mul(B.f, spec.cockpit[2])));
    if (padlock && foe && foe.alive && V.dist(foe.pos, me.pos) < 3000) {
      // 고개로 적을 따라간다 (동체 아래쪽은 가려서 볼 수 없다)
      const d = V.norm(V.sub(foe.pos, eye));
      yaw = clamp(Math.atan2(V.dot(d, B.r), V.dot(d, B.f)), -2.6, 2.6);
      pitch = clamp(Math.asin(clamp(V.dot(d, B.u), -1, 1)), -0.35, 1.45);
      look.yaw = yaw; look.pitch = pitch;
    }
    let f = B.f, u = B.u, r = B.r;
    if (yaw) { f = rotV(f, B.u, yaw); r = rotV(r, B.u, yaw); }
    if (pitch) { f = rotV(f, r, -pitch); u = rotV(u, r, -pitch); }
    CAM.f = f; CAM.u = u; CAM.r = r;
    CAM.pos = view === 'chase' ? V.add(me.pos, V.add(V.mul(f, -20), V.mul(u, 4.2))) : eye;
  }

  // ---------- 배경 ----------
  const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  const fillPoly = (pts, col) => ww2FillPoly(ctx, pts, col);
  function drawBackground() {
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
    for (let x = -40000; x <= 40000; x += 2500) coast.push([x, 0, 9000 + 900 * Math.sin(x * 0.0004) + 500 * hash(x, 3)]);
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
      fillPoly([[x, 1, z], [x + w, 1, z], [x + w, 1, z + h], [x, 1, z + h]], hash(j, i + 3) < 0.5 ? '#8d9560' : '#5f7a4a');
    }
    // 물결
    ctx.fillStyle = 'rgba(230,240,248,0.5)';
    const S = 260, i0 = Math.floor(cx / S), j0 = Math.floor(cz / S), n = 14;
    for (let i = i0 - n; i <= i0 + n; i++) for (let j = j0 - n; j <= j0 + n; j++) {
      const x = (i + hash(i, j)) * S, z = (j + hash(j, i)) * S;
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

  // ---------- 기체 ----------
  function drawPlane(p, own) {
    const depth = toCam(p.pos)[2];
    if (p !== me && depth > 1) {
      // 먼 적기는 점으로라도 보이게 한다
      const px = p.spec.span / depth * FOCAL;
      if (depth > 9000) return;
      if (px < 3) { const s = proj(p.pos); if (s) { ctx.fillStyle = 'rgba(28,32,36,0.85)'; ctx.fillRect(s[0] - 1, s[1] - 1, 2, 2); } return; }
    }
    ww2DrawModel(ctx, p.key, p.pos, p.B, { own, stopped: !p.alive });
  }

  function drawEffects() {
    for (const s of smoke) {
      const c = toCam(s.pos);
      if (c[2] < 3) continue;
      const p = toScr(c), rad = Math.max(1.5, (0.8 + s.t * 2.2) / c[2] * FOCAL), a = 0.45 * (1 - s.t / 3.5);
      ctx.fillStyle = s.kind === 'cool' ? `rgba(240,244,248,${a})` : s.kind === 'fire' && s.t < 0.35 ? 'rgba(255,150,40,0.85)' : `rgba(40,40,42,${a})`;
      ctx.beginPath(); ctx.arc(p[0], p[1], rad, 0, Math.PI * 2); ctx.fill();
    }
    ctx.lineWidth = 1.5;
    for (const b of world.bullets) {
      if (!b.tracer && !b.g.shell) continue;
      const a = proj(V.madd(b.pos, V.sub(b.vel, b.owner.vel), -0.02)), c = proj(b.pos);
      if (!a || !c) continue;
      ctx.strokeStyle = b.g.shell ? '#ffb040' : (b.owner === me ? '#ffe9a0' : '#ff7a5a');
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
    for (const p of world.planes) if (p !== me) drawPlane(p, false);
    drawPlane(me, view === 'cockpit');
    drawEffects();
    if (view === 'cockpit') drawCockpitFrame();
    if (me.buffet > 0.2 && !paused) cv.style.transform = `translate(${(Math.random() - 0.5) * me.buffet * 5}px, ${(Math.random() - 0.5) * me.buffet * 5}px)`;
    else cv.style.transform = '';
    // G: 피가 쏠리면 시야가 어두워지고, 음의 G 는 붉어진다
    if (me.blackout > 0.25) {
      const k = clamp((me.blackout - 0.25) / 0.75, 0, 1);
      const g = ctx.createRadialGradient(VW / 2, VH / 2, VH * (0.55 - 0.5 * k), VW / 2, VH / 2, VH * (1.0 - 0.6 * k));
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, `rgba(0,0,0,${0.55 + 0.45 * k})`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    }
    if (me.G < -1.5) { ctx.fillStyle = `rgba(150,0,0,${clamp((-1.5 - me.G) * 0.12, 0, 0.4)})`; ctx.fillRect(0, 0, VW, VH); }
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
