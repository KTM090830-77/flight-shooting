// [ww2/main.js] 0단계 화면: 메뉴, 입력, 시점, 그리기, 계기, 무전. math.js · data · fm · guns · ai · models 뒤에 로드한다.
(function () {
  'use strict';
  const cv = document.getElementById('c');
  const ctx = cv.getContext('2d');
  const menu = document.getElementById('menu'), help = document.getElementById('help');
  let VW = 1280, VH = 720, FOCAL = 900;
  const CAM = { pos: [0, 0, 0], r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1] };
  const keys = {};
  const look = { yaw: 0, pitch: 0 };
  let mouseDown = false, view = 'cockpit', padlock = false, paused = false;
  let world = null, me = null, foe = null, cfg = null, stick = null, msgs = [], smoke = [];

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    VW = window.innerWidth; VH = window.innerHeight;
    cv.width = Math.round(VW * dpr); cv.height = Math.round(VH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    FOCAL = VW / 2 / Math.tan(40 * D2R);
  }
  window.addEventListener('resize', resize);

  // ---------- 시작 ----------
  function radio(text, dur) { msgs.push({ text, t: dur || 5 }); if (msgs.length > 4) msgs.shift(); }

  function readMenu() {
    const val = (name) => document.querySelector(`input[name="${name}"]:checked`).value;
    return {
      mode: val('mode'), skill: val('skill'),
      assist: { rudder: document.getElementById('aRudder').checked, radiator: document.getElementById('aRad').checked },
      smooth: document.getElementById('aSmooth').checked,
    };
  }

  function start(c) {
    cfg = c;
    world = ww2NewWorld((Date.now() % 100000) | 1);
    me = ww2NewPlane('spit1', [0, 3000, 0], 0, 110, { isPlayer: true, assist: c.assist });
    world.planes.push(me);
    foe = null;
    if (c.mode === 'duel') {
      foe = ww2NewPlane('bf109e', [600, 3250, 3200], Math.PI, 115, { assist: { rudder: true, radiator: true } });
      foe.skill = c.skill;
      world.planes.push(foe);
    }
    stick = { pitch: 0, roll: 0, yaw: 0 };
    msgs = []; smoke = [];
    view = 'cockpit'; padlock = false; paused = false; look.yaw = 0; look.pitch = 0;
    menu.classList.add('hide');
    if (foe) radio('관제: 적 전투기 1기, 정면 약 3km, 고도 3,200m. 교전하라.', 8);
    else radio('관제: 자유 비행. 실속과 스핀을 익혀라.', 8);
    radio('H: 조작 안내', 6);
  }

  function toMenu() { world = null; menu.classList.remove('hide'); }

  // ---------- 입력 ----------
  const FLIGHT_KEYS = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'CapsLock', 'Tab'];
  window.addEventListener('keydown', (e) => {
    if (!world) return;
    if (FLIGHT_KEYS.includes(e.code) || e.ctrlKey) e.preventDefault();
    keys[e.code] = true;
    if (e.repeat) return;
    if (e.code === 'KeyH') help.classList.toggle('hide');
    else if (e.code === 'KeyP' || e.code === 'Escape') paused = !paused;
    else if (e.code === 'Backspace') { e.preventDefault(); toMenu(); }
    else if (e.code === 'Enter') start(cfg);
    else if (e.code === 'KeyC') {
      if (e.shiftKey) { if (foe) padlock = !padlock; }
      else view = view === 'cockpit' ? 'chase' : 'cockpit';
    } else if (e.code === 'KeyZ' || e.code === 'CapsLock') {
      me.wep = !me.wep && me.wepLeft > 0;
      radio(me.wep ? '비상 출력 ON' : '비상 출력 OFF', 2);
    } else if (e.code === 'KeyR' && !me.assist.radiator) {
      me.rad = me.rad >= 0.95 ? 0.15 : Math.min(1, me.rad + 0.425);
      radio(`냉각기 ${Math.round(me.rad * 100)}%`, 2);
    }
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouseDown = false; });
  cv.addEventListener('mousedown', (e) => { if (e.button === 0) mouseDown = true; });
  window.addEventListener('mouseup', (e) => { if (e.button === 0) mouseDown = false; });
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
      const rate = want[k] === 0 ? 9 : (k === 'pitch' ? 2.2 : 4.5);
      stick[k] = cfg.smooth ? stick[k] + (want[k] - stick[k]) * Math.min(1, rate * dt) : want[k];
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
      const NAMES = { pilot: '조종석', fuel: '연료탱크', engine: '엔진', wingL: '왼쪽 날개', wingR: '오른쪽 날개', tail: '꼬리', fuselage: '동체' };
      radio('피격: ' + NAMES[me.lastHit], 2);
    }
    // 연기
    for (const p of world.planes) {
      const hurt = p.fire > 0 ? 'fire' : p.coolantLeak ? 'cool' : (!p.alive && p.pos[1] > 2) || p.hp.engine < 15 ? 'oil' : null;
      if (hurt && world.rand() < 0.7) smoke.push({ pos: p.pos.slice(), t: 0, kind: hurt });
    }
    for (const s of smoke) s.t += dt;
    smoke = smoke.filter((s) => s.t < 3.5);
    for (const m of msgs) m.t -= dt;
    msgs = msgs.filter((m) => m.t > 0);

    if (!world.over) {
      if (!me.alive) world.over = '패배 — ' + me.deadBy;
      else if (foe && !foe.alive) world.over = '승리 — 적기 ' + foe.deadBy;
      if (world.over) radio(world.over, 30);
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
    CAM.pos = view === 'chase' ? V.add(me.pos, V.add(V.mul(f, -22), V.mul(u, 3.2))) : eye;
  }

  const toCam = (p) => { const d = V.sub(p, CAM.pos); return [V.dot(d, CAM.r), V.dot(d, CAM.u), V.dot(d, CAM.f)]; };
  const toScr = (c) => [VW / 2 + (c[0] / c[2]) * FOCAL, VH / 2 - (c[1] / c[2]) * FOCAL];
  const proj = (p) => { const c = toCam(p); return c[2] < 1 ? null : toScr(c); };
  function clipNear(cp) {
    const out = [];
    for (let i = 0; i < cp.length; i++) {
      const a = cp[i], b = cp[(i + 1) % cp.length], ina = a[2] >= 1, inb = b[2] >= 1;
      if (ina) out.push(a);
      if (ina !== inb) { const t = (1 - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 1]); }
    }
    return out;
  }
  function fillPoly(pts, col) {
    const cp = clipNear(pts.map(toCam));
    if (cp.length < 3) return;
    ctx.beginPath();
    cp.forEach((c, i) => { const s = toScr(c); if (i) ctx.lineTo(s[0], s[1]); else ctx.moveTo(s[0], s[1]); });
    ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  }

  // ---------- 배경 ----------
  const hash = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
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
  const LIGHT = V.norm([0.3, 1, -0.25]);
  function drawPlane(p, own) {
    const world3 = (q) => V.add(p.pos, V.add(V.add(V.mul(p.B.r, q[0]), V.mul(p.B.u, q[1])), V.mul(p.B.f, q[2])));
    const depth = toCam(p.pos)[2];
    if (!own && depth > 1) {
      // 먼 적기는 점으로라도 보이게 한다 (표식이 아니라 실제 위치의 작은 점)
      const px = p.spec.span / depth * FOCAL;
      if (px < 3 && depth < 9000) { const s = proj(p.pos); if (s) { ctx.fillStyle = 'rgba(28,32,36,0.85)'; ctx.fillRect(s[0] - 1, s[1] - 1, 2, 2); } return; }
      if (depth > 9000) return;
    }
    const queue = [];
    for (const face of WW2_MODELS[p.key]) {
      // 조종석 시점에서는 내 조종석 주변을 그리지 않는다
      if (own && (face.part === 'canopy' || face.part === 'prop' || face.part === 'fuselage' && face.pts[0][2] < 1.0)) continue;
      const w = face.pts.map(world3);
      const n = V.norm(V.cross(V.sub(w[1], w[0]), V.sub(w[2], w[0])));
      const k = 0.72 + 0.34 * Math.abs(V.dot(n, LIGHT));
      const alpha = face.part === 'prop' ? (p.alive ? 0.16 : 0) : 1;
      if (!alpha) continue;
      const fill = `rgba(${Math.min(255, face.col[0] * k) | 0},${Math.min(255, face.col[1] * k) | 0},${Math.min(255, face.col[2] * k) | 0},${alpha})`;
      queue.push({ w, fill, stroke: null, layer: face.layer });
    }
    const GL = window.AircraftGL;
    if (GL && GL.isAvailable() && GL.renderQueue(ctx, queue, CAM, VW, VH, FOCAL)) return;
    const rank = { opaque: 0, accent: 0, translucent: 1 };
    queue.sort((a, b) => (rank[a.layer] - rank[b.layer]) || (b.w.reduce((s, q) => s + toCam(q)[2], 0) / b.w.length - a.w.reduce((s, q) => s + toCam(q)[2], 0) / a.w.length));
    for (const it of queue) fillPoly(it.w, it.fill);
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
      ctx.beginPath(); ctx.arc(s[0], s[1], fx.shell ? 6 : 3, 0, Math.PI * 2); ctx.fill();
    }
  }

  // ---------- 조종석 · 계기 ----------
  function text(s, x, y, col, size, align) {
    ctx.fillStyle = col || '#e8e2c8'; ctx.textAlign = align || 'center';
    ctx.font = `${size || 13}px 'Malgun Gothic', sans-serif`;
    ctx.fillText(s, x, y);
  }

  function drawSight() {
    // 반사식 조준기: 기체에 고정되어 고개를 돌리면 함께 벗어난다
    const c = toCam(V.add(CAM.pos, V.mul(me.B.f, me.spec.converge)));
    if (c[2] < 1) return;
    const s = toScr(c), rad = Math.tan(2.9 * D2R) * FOCAL;
    ctx.strokeStyle = 'rgba(255,170,60,0.85)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(s[0], s[1], rad, 0, Math.PI * 2);
    ctx.moveTo(s[0] - rad - 14, s[1]); ctx.lineTo(s[0] - 12, s[1]);
    ctx.moveTo(s[0] + 12, s[1]); ctx.lineTo(s[0] + rad + 14, s[1]);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,190,80,0.95)'; ctx.fillRect(s[0] - 1.5, s[1] - 1.5, 3, 3);
  }

  function drawCockpitFrame() {
    if (Math.abs(look.yaw) > 0.5 || look.pitch > 0.5) return;
    const ox = -look.yaw * FOCAL * 0.6, oy = look.pitch * FOCAL * 0.6;
    ctx.strokeStyle = '#20231f'; ctx.lineWidth = 16; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(VW * 0.14 + ox, VH + oy); ctx.lineTo(VW * 0.27 + ox, VH * 0.13 + oy);
    ctx.quadraticCurveTo(VW * 0.5 + ox, -VH * 0.04 + oy, VW * 0.73 + ox, VH * 0.13 + oy);
    ctx.lineTo(VW * 0.86 + ox, VH + oy);
    ctx.stroke();
  }

  function dial(x, y, r, label, value, frac, warn) {
    ctx.fillStyle = 'rgba(14,16,14,0.86)'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#9b9580'; ctx.lineWidth = 1.5; ctx.stroke();
    const a = Math.PI * (0.75 + 1.5 * clamp(frac, 0, 1));
    ctx.strokeStyle = warn ? '#ff6a4a' : '#f2ecd0'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.68); ctx.lineTo(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95); ctx.stroke();
    text(value, x, y + r * 0.55, warn ? '#ff8a6a' : '#f2ecd0', 13);
    text(label, x, y - r * 0.32, '#b9b29a', 10);
  }

  function drawPanel() {
    const h = 132, y = VH - h / 2;
    ctx.fillStyle = 'rgba(30,34,28,0.92)';
    ctx.fillRect(VW / 2 - 400, VH - h, 800, h);
    const x = (i) => VW / 2 - 345 + i * 98;
    const stallNear = me.buffet > 0.3;
    dial(x(0), y, 44, 'km/h (IAS)', String(Math.round(me.ias * 3.6)), me.ias * 3.6 / 800, stallNear);
    dial(x(1), y, 44, '고도 m', String(Math.round(me.pos[1])), (me.pos[1] % 3000) / 3000);
    dial(x(2), y, 44, '상승 m/s', me.vel[1].toFixed(0), 0.5 + me.vel[1] / 60);
    dial(x(3), y, 44, 'G', me.G.toFixed(1), (me.G + 3) / 12, me.cut || me.G > 6);
    dial(x(4), y, 44, '출력 %', String(Math.round(me.throttle * 100)), me.throttle, me.cut || me.hp.engine < 15);
    dial(x(5), y, 44, '냉각수 °C', String(Math.round(me.temp)), (me.temp - 40) / 100, me.temp > 112);
    // 선회·미끄럼계: 공이 한쪽으로 가면 그쪽 러더를 밟는다
    const bx = x(6) + 20;
    ctx.strokeStyle = '#9b9580'; ctx.lineWidth = 1.5; ctx.strokeRect(bx - 46, y - 8, 92, 16);
    ctx.beginPath(); ctx.moveTo(bx - 9, y - 8); ctx.lineTo(bx - 9, y + 8); ctx.moveTo(bx + 9, y - 8); ctx.lineTo(bx + 9, y + 8); ctx.stroke();
    ctx.fillStyle = '#f2ecd0'; ctx.beginPath(); ctx.arc(bx + clamp(me.beta * R2D * 6, -38, 38), y, 7, 0, Math.PI * 2); ctx.fill();
    text('미끄럼', bx, y - 16, '#b9b29a', 10);
    const hdg = (Math.atan2(me.B.f[0], me.B.f[2]) * R2D + 360) % 360;
    text(`방위 ${Math.round(hdg)}°`, bx, y + 30, '#f2ecd0', 12);
    text(`탄약 ${me.ammo.reduce((s, a) => s + a, 0)}`, x(0), VH - h - 8, '#f2ecd0', 13);
    const wep = me.wep ? `비상 출력 ${Math.ceil(me.wepLeft)}s` : `비상 출력 대기 ${Math.ceil(me.wepLeft)}s`;
    text(wep, x(2), VH - h - 8, me.wep ? '#ffb040' : '#b9b29a', 12);
    text(`냉각기 ${Math.round(me.rad * 100)}%${me.assist.radiator ? ' (자동)' : ' (R)'}`, x(4), VH - h - 8, '#b9b29a', 12);
  }

  function drawStatus() {
    const warn = [];
    if (me.spin) warn.push('스핀! 반대쪽 러더(Q/E) + 조종간 살짝 앞으로');
    else if (me.stalled) warn.push('실속');
    else if (me.buffet > 0.3) warn.push('기체 진동 — 실속 직전');
    if (me.cut) warn.push('연료 공급 끊김 (음의 G)');
    if (me.coolantLeak) warn.push('냉각수 누출');
    if (me.fire > 0) warn.push('화재');
    if (me.hp.pilot < 6) warn.push('조종사 부상');
    warn.forEach((w, i) => text(w, VW / 2, VH * 0.2 + i * 22, '#ffd060', 16));
    msgs.forEach((m, i) => text(m.text, VW / 2, 30 + i * 20, '#fff6d8', 14));
    if (world.over && world.overT > 1) {
      text(world.over, VW / 2, VH * 0.42, '#ffffff', 30);
      text('Enter: 다시 시작 · Backspace: 메뉴', VW / 2, VH * 0.42 + 32, '#e8e2c8', 15);
    }
    if (paused) text('일시정지 (P / Esc)', VW / 2, VH / 2, '#ffffff', 26);
  }

  function render() {
    updateCamera();
    drawBackground();
    for (const p of world.planes) if (p !== me) drawPlane(p, false);
    if (view === 'chase') drawPlane(me, false); else drawPlane(me, true);
    drawEffects();
    if (view === 'cockpit') { drawSight(); drawCockpitFrame(); }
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
    drawPanel();
    drawStatus();
  }

  let last = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    if (!world) return;
    if (!paused) step(dt);
    render();
  }

  document.getElementById('start').addEventListener('click', () => { document.getElementById('start').blur(); start(readMenu()); });
  resize();
  requestAnimationFrame(frame);
  // 화면 점검용: ?auto=duel 로 바로 시작
  const auto = new URLSearchParams(location.search).get('auto');
  if (auto) start({ mode: auto, skill: 'regular', assist: { rudder: true, radiator: true }, smooth: true });
  window.WW2 = { get world() { return world; }, start, step, render };
})();
