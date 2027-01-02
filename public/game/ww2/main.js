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
  let bailArm = 0, outT = 0, overSeen = false, settled = false;
  // ui.js 가 읽는 상태. tgt 는 표시와 추적 시점이 따라가는 적기
  // opts.plane: 내 기체 (ww2PlayerPlane 이 RAF 단발 전투기만 받는다. 'spit1' | 'hurricane1')
  const S = { t: 0, hits: [], tgt: null, fast: false, bailArm: false, pilots: loadPilots(), opts: { mode: 'bob0710', skill: 'regular', rudder: true, radiator: true, smooth: true, marks: true, ground: false, belt: loadBelt(), plane: 'spit1' } };
  // 가용 조종사 수는 출격 사이에 남는다. 저장소를 못 쓰는 환경에서는 이번 실행 동안만 기억한다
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
  // 탄띠 선택도 출격 사이에 남는다. 모르는 값은 표준으로 되돌린다
  function isBelt(k) { return Object.prototype.hasOwnProperty.call(WW2_BELTS, k); }
  function loadBelt() {
    try {
      const v = window.localStorage.getItem('ww2Belt');
      return isBelt(v) ? v : 'std';
    } catch (e) { return 'std'; }
  }
  function saveBelt(k) {
    S.opts.belt = k;
    try { window.localStorage.setItem('ww2Belt', k); } catch (e) { /* 저장 불가 */ }
  }
  // 전황도 같은 방식으로 남긴다. v2 전황은 가용 인원과 복귀 대기를 함께 적으므로 그 값이 정본이고 ww2Pilots 는 사본이다.
  // 전황이 없거나 깨졌거나 v2 전의 저장이면 ww2Pilots 를 따른다
  function loadCamp() {
    let raw = null;
    try { raw = JSON.parse(window.localStorage.getItem('ww2Campaign')); }
    catch (e) { /* 새 전황 */ }
    let camp = ww2CampSanitize(raw);
    if (!(raw && raw.v === 2 && raw.raf && Number.isFinite(raw.raf.pilots))) {
      camp.raf.pilots = S.pilots;
      camp = ww2CampSanitize(camp);   // 대기 인원과의 합이 총원을 넘지 않게
    }
    S.pilots = camp.raf.pilots;
    return camp;
  }
  function saveCamp() {
    try { window.localStorage.setItem('ww2Campaign', JSON.stringify(S.camp)); } catch (e) { /* 저장 불가 */ }
  }
  S.camp = loadCamp();
  // ---------- 캠페인 차례 ----------
  // 캠페인 임무라도 지금 차례가 아니면 연습이다: 전황과 조종사 수에 넣지 않는다. 캠페인을 다 마쳤으면 차례가 없어 모두 센다
  const campMission = () => ww2CampBriefing(S.camp).missionId;
  const isPractice = (mode) => !!ww2MissionCfg(mode) && !!campMission() && campMission() !== mode;
  let practice = false;   // 이번 출격이 연습인가 (출격할 때 정한다)
  // 화면용. 비행 중에는 이번 출격, 격납고에서는 고른 임무가 연습인가
  Object.defineProperty(S, 'practice', { enumerable: true, get: () => (world ? practice : isPractice(S.opts.mode)) });
  // 격납고의 임무 선택을 지금 캠페인 차례에 맞춘다. 1대1 · 자유비행을 골랐으면 그대로 둔다
  function pointAtCampaign() {
    const id = campMission();
    if (id && ww2MissionCfg(S.opts.mode)) S.opts.mode = id;
  }
  pointAtCampaign();
  // 캠페인 임무의 결과(판정 · 포기)를 조종사 수와 전황에 반영한다. 임무당 한 번만
  // 태평양 전황(미드웨이 결과)은 ww2Pacific 에만 남긴다. 영국 본토 항공전 전황(ww2Campaign · ww2Pilots)과 섞지 않는다
  function loadPacific() {
    try {
      const v = JSON.parse(window.localStorage.getItem('ww2Pacific'));
      return v && v.v === 1 && (v.akagi === 'sunk' || v.akagi === 'survived') ? { v: 1, akagi: v.akagi } : null;
    } catch (e) { return null; }
  }
  function savePacific(r) {
    S.pacific = { v: 1, akagi: r.akagi === 'sunk' ? 'sunk' : 'survived' };
    try { window.localStorage.setItem('ww2Pacific', JSON.stringify(S.pacific)); } catch (e) { /* 저장 불가 */ }
  }
  S.pacific = loadPacific();
  function settleResult() {
    if (world.mode === 'midway') {   // 캠페인(ww2CampApplyResult)에 넘기지 않는다
      if (!settled && world.result) { settled = true; savePacific(world.result); }
      return;
    }
    if (settled || practice || !ww2MissionCfg(world.mode)) return;   // 연습(1대1 · 자유비행 · 차례 아닌 임무)은 넣지 않는다
    settled = true;
    const r = world.result;
    S.camp.raf.pilots = S.pilots;
    S.camp = ww2CampApplyResult(S.camp, r);
    saveCamp();
    savePilots(S.camp.raf.pilots);
  }
  // 전황과 조종사 로스터를 처음으로 되돌린다
  function ww2CampReset() {
    S.camp = ww2CampNew();
    saveCamp();
    savePilots(WW2_PILOTS);
    pointAtCampaign();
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
    // 태평양 임무는 지상 관제가 없다: 1부는 VT-3, 2부는 VB-6 편대 무전
    const mw = world && world.midway;
    const [speaker, role] = world && world.deck ? ['LSO', 'USS ENTERPRISE 착함 신호장교'] : !mw ? ['SECTOR CONTROL', '지상 관제'] : mw.part === 1 ? ['TORPEDO THREE', 'VT-3 편대 무전'] : ['BOMBING SIX', 'VB-6 · ENTERPRISE'];
    msgs.push({ speaker, role, col: '#7dff8a', text, ttl: dur || 5 });
    if (msgs.length > 6) msgs.shift();
  }
  function drainEvents() {
    for (const e of world.events) radio(e.text, e.dur);
    world.events.length = 0;
  }
  function start() {
    practice = isPractice(S.opts.mode);
    // 연습은 전황 조건 없이 띄운다. missionId 가 null 인 빈 브리핑을 넘긴다
    S.opts.campaign = !ww2MissionCfg(S.opts.mode) ? undefined : practice ? { missionId: null, practice: true } : ww2CampBriefing(S.camp);
    world = ww2NewMission(S.opts, (Date.now() % 100000) | 1);
    me = world.me;
    me.belt = S.opts.belt;   // 탄띠를 쓰지 않는 기총에는 영향이 없다
    stick = { pitch: 0, roll: 0, yaw: 0 };
    msgs = []; smoke = [];
    view = 'chase'; padlock = false; paused = false; look.yaw = 0; look.pitch = 0;
    bailArm = 0; outT = 0; overSeen = false; settled = false;
    ww2CinemaAttach(world);   // 미드웨이 연출 (cinema.js)
    Object.assign(S, { world, me, msgs, tgt: null, fast: false, bailArm: false });
    if (ww2MissionCfg(world.mode) && !practice && S.pilots <= 0) {   // 조종사가 없으면 이번 임무는 자동 패배, 다음부터 충원
      ww2Forfeit(world);
      settleResult();
      overSeen = true;
      msgs.length = 0;
      radio(world.over, 30);
    }
    drainEvents();
    pickTarget(false);
  }
  // 연출 구간: 조종 · 사격 · 투하 · 재출격 · 표적 · 시점 입력을 받지 않는다 (일시정지는 된다)
  const inCinema = () => !!world && ww2CinemaActive(world);
  function toHangar() { ww2CinemaReset(); world = null; paused = false; S.hits = []; cv.style.transform = ''; lockCursor(false); pointAtCampaign(); }
  function act(a) {
    const [name, arg] = a.split(':');
    if (name === 'launch' || name === 'restart') {
      // 미드웨이: 2부(급강하) 중이나 그 결과에서 다시 하면 2부부터, 1부 중에 다시 하거나 격납고에서 새로 뜨면 1부(VT-3)부터
      if (name === 'restart' && S.opts.mode === 'midway' && world && world.midway && world.midway.part === 2) S.opts.midwayPart = 2;
      else delete S.opts.midwayPart;
      start();
    }
    else if (name === 'restart1') { delete S.opts.midwayPart; start(); }   // 결과 화면: 미드웨이를 1부(VT-3)부터
    else if (name === 'hangar') toHangar();
    else if (name === 'main') window.location.href = '../index.html';
    else if (name === 'help') help.classList.toggle('hide');
    else if (name === 'resume') paused = false;
    else if (name === 'end') { paused = false; if (world) ww2RequestEnd(world); }
    else if (name === 'nextwave') { paused = false; if (world && ww2NextWave(world)) seatChanged(); }   // 여러 차례 공습: 시간을 건너뛰어 다음 파
    else if (name === 'plane') { if (ww2PlayerPlane(arg) === arg) S.opts.plane = arg; }
    else if (name === 'mode') S.opts.mode = arg;
    else if (name === 'skill') S.opts.skill = arg;
    else if (name === 'belt') { if (isBelt(arg)) saveBelt(arg); }
    else if (name === 'opt') S.opts[arg] = !S.opts[arg];
    else if (name === 'sound') { if (window.WW2Sound) window.WW2Sound.setEnabled(!window.WW2Sound.enabled); }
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
    if (world.deck) { radio('착함 연습에서는 탈출하지 않는다. P 로 멈춘 뒤 Backspace 로 격납고에 간다.', 4); return; }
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
  const FLIGHT_KEYS = ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'CapsLock', 'Tab', 'Backspace', 'End', 'KeyJ', 'KeyL'];
  const resultShown = () => !!(world && world.over && world.overT > 1.5 && world.mode !== 'free');
  window.addEventListener('keydown', (e) => {
    if (FLIGHT_KEYS.includes(e.code) || (world && e.ctrlKey)) e.preventDefault();
    keys[e.code] = true;
    if (e.repeat) return;
    if (e.code === 'KeyH') { act('help'); return; }
    if (!world) {
      const skills = Object.keys(WW2_SKILL_UI), modes = Object.keys(WW2_MODE_UI);
      if (e.code === 'Enter') act('launch');
      else if (e.code === 'KeyF') S.opts.skill = skills[(skills.indexOf(S.opts.skill) + 1) % skills.length];
      else if (e.code === 'KeyM') S.opts.mode = modes[(modes.indexOf(S.opts.mode) + 1) % modes.length];
      else if (e.code === 'Backspace') act('main');
      return;
    }
    if (inCinema()) {
      if (e.code === 'KeyP' || e.code === 'Escape') { paused = !paused; if (paused) lockCursor(false); }
      else if (paused && (e.code === 'Backspace' || e.code === 'End')) toHangar();
      return;
    }
    if (e.code === 'AltLeft' || e.code === 'AltRight') { if (!paused && !world.over) lockCursor(true); }
    else if (e.code === 'KeyP' || e.code === 'Escape') { paused = !paused; if (paused) lockCursor(false); }
    else if (e.code === 'Enter') act('restart');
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
    } else if (e.code === 'KeyJ') {   // 다이브 브레이크 (spec.diveBrake 가 있는 기체만)
      if (me.spec.diveBrake && me.alive && !world.playerOut) { me.diveBrake = !me.diveBrake; radio(me.diveBrake ? '다이브 브레이크 펴기' : '다이브 브레이크 접기', 2); }
    } else if (e.code === 'KeyY') {   // 자동 착함 · 이함 (착함 연습에서 두 번 실패한 뒤)
      if (world.deck && ww2DeckToggleAuto(world)) drainEvents();
    } else if (e.code === 'KeyL') {   // 폭탄 투하 (미드웨이)
      if (world.mode === 'midway' && me.alive && !world.playerOut) {
        if (me.ordnance && ww2MidwayRelease(world, me)) drainEvents();
        else if (!me.ordnance) radio(me.spec.ordnance && me.spec.ordnance.type === 'torpedo' ? '투하할 어뢰가 없다.' : '투하할 폭탄이 없다.', 2);
      }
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
    if (inCinema() && !paused) return;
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
    if (!lookHeld() || inCinema()) return;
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
    if (!world.playerOut && me.alive && !inCinema()) readInput(dt);
    const myHp = hpSum(me), before = me, boostLeft = me.wepLeft, boostHits = me.wepHits;
    ww2MissionStep(world, dt, mouseDown && !inCinema());
    if (world.me !== before) {   // 다른 아군기를 넘겨받았거나 다음 파의 새 기체를 받았다
      seatChanged();
    } else if (me.wepHits > boostHits) {
      radio('비상 출력 과부하: 엔진이 상했다!', 2);
    } else if (hpSum(me) < myHp - 0.5 && me.lastHit && !msgs.some((m) => m.text.startsWith('피격'))) {
      radio('피격: ' + WW2_PART_NAMES[me.lastHit], 2);
    }
    if (me === before && boostLeft > 0 && me.wepLeft <= 0 && me.wep) radio('비상 출력 제한 시간 초과! 계속 쓰면 엔진이 상한다.', 4);
    // 연기
    for (const p of world.planes) {
      if (p.gone || (world.cine && p.mwImpactT != null)) continue;   // 바다에 닿은 TBD 는 불이 꺼진다
      const weak = p.hp.engine < 15 || p.hp.engineL < 15 || p.hp.engineR < 15;
      const hurt = p.fire > 0 ? 'fire' : (p.coolantLeak && p.coolant > 0) || (p.leakFixed + p.leakSeal > 0.03 && p.fuel > 0) ? 'cool' : (!p.alive && p.pos[1] > 2) || weak ? 'oil' : null;
      if (hurt && world.rand() < 0.7) smoke.push({ pos: p.pos.slice(), t: 0, kind: hurt });
    }
    for (const s of smoke) s.t += dt;
    smoke = smoke.filter((s) => s.t < 3.5);
    if (world.playerOut) outT += dt;
    else outT = 0;
  }
  // world.me 가 바뀌었을 때 (기체 인수 · 다음 파): 조종간을 새 기체에 맞추고 시점 고정을 푼다
  function seatChanged() {
    me = S.me = world.me;
    stick = { pitch: me.ctrl.pitch, roll: me.ctrl.roll, yaw: me.ctrl.yaw };
    padlock = false; look.yaw = 0; look.pitch = 0;
    // 미드웨이에서 자리가 바뀌는 것은 1부 → 2부뿐이다: 밀린 1부 무전이 2부 안내를 늦추지 않게, 1부의 연기가 남지 않게 비운다
    if (world.midway) { msgs.length = 0; smoke = []; view = 'chase'; paused = false; }
    if (!world.playerOut) { outT = 0; bailArm = 0; }
    pickTarget(false);   // 이전 파의 표적은 gone 이라 새로 잡는다
  }
  function step(dt) {
    // 옮겨 탈 아군기가 없으면 남은 전투를 빨리 감는다
    // 미드웨이 1부는 빨리 감기를 cinema.js 가 맡는다 (여기서는 감지 않는다)
    S.fast = !!(world.playerOut && world.playerOut !== 'bailed' && !world.over && outT > 4 && !(world.midway && world.midway.part === 1));
    if (world.cine) {
      // 미드웨이 연출 배속: 실시간 dt x 배속만큼 dt 이하의 걸음으로 돌린다. phase 가 바뀌면 남은 몫은 버린다(한 프레임에 한 단계)
      const phase = world.midway.phase;
      let budget = dt * (S.fast ? 8 : ww2CinemaSpeed(world));
      while (budget > 1e-9 && !(S.fast && world.over)) {
        const h = Math.min(dt, budget);
        simTick(h); budget -= h;
        if (world.midway.phase !== phase) break;
      }
      ww2CinemaStep(world, dt);
      if (inCinema()) {
        mouseDown = false; zoomHeld = false; padlock = false; look.yaw = 0; look.pitch = 0; bailArm = 0; lockCursor(false);
        // 앞선 안내 · 밀린 격추 무전을 비운다 (격추 순간과 마지막 장면)
        if (world.midway.phase !== phase && (world.midway.phase === 'tbd_dead' || world.midway.phase === 'tbd_last')) msgs.length = 0;
      }
    } else for (let i = S.fast ? 8 : 1; i > 0 && !(S.fast && world.over); i--) simTick(dt);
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
      settleResult();
    }
  }
  // ---------- 시점 ----------
  function updateCamera() {
    if (world.midway && ww2CinemaCamera(world)) return;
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
    // 바다 위 저공(미드웨이 1부 30m 이하)에서 카메라가 물결 아래로 들어가지 않게 수면 위 2.5m 를 지킨다
    let camFloor = world.midway || world.deck ? 2.5 : 1;
    if (world.deck) {   // 갑판 위(와 가장자리 3m)에서는 카메라가 갑판 아래로 들어가지 않는다
      const s = world.deck.ship, [x, z] = ww2MidwayLocal(s, CAM.pos);
      if (Math.abs(x) <= s.halfW + 3 && Math.abs(z) <= s.halfL + 3) camFloor = s.deckY + 1.2;
    }
    if (CAM.pos[1] < camFloor) CAM.pos[1] = camFloor;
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
    // 런던 임무: 시가지 바닥과 템스강을 먼저 깔고, 비행장과 시가지 입체물은 먼 쪽부터 그린다
    const london = ww2MissionCfg(world.mode);
    const city = london && london.city ? london : null;
    if (city) drawLondonGround(city);
    const cityFirst = !!(city && world.field && toCam([city.city.x, 0, city.city.z])[2] > toCam([world.field.x, 0, world.field.z])[2]);
    if (cityFirst) drawLondonSolids(city);
    if (world.field) drawField(world.field);
    if (city && !cityFirst) drawLondonSolids(city);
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
    const ground = world.objectives.filter((o) => o.kind === 'ground');
    if (ground.some((o) => o.sub === 'runway')) { drawGroundField(F, ground); return; }   // 비행장이 목표인 임무는 목표 상태를 따라 그린다
    if (ground.length) { drawBigginHill(F); return; }   // 지상 목표가 따로 있는 임무(런던)의 재보급 비행장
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
  // ---- 지상 목표가 있는 비행장 (좌표와 크기는 world.objectives 의 pos · halfW · halfL) ----
  const GROUND_CRATER_MAX = 48;   // 구덩이가 아무리 많아도 최근 이만큼만 그린다
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    return `rgb(${Math.round((n >> 16 & 255) * k)},${Math.round((n >> 8 & 255) * k)},${Math.round((n & 255) * k)})`;
  }
  const hurtK = (o) => o.destroyed ? 0.5 : 0.5 + 0.5 * clamp(o.hp / (o.maxHp || 1), 0, 1);   // 손상될수록 어둡다
  // 볼록한 입체: 면마다 바깥쪽 법선을 구해 카메라를 향한 면만 그린다. faces = [[점들, 색], ...], mid = 입체 안쪽의 한 점
  function drawSolid(faces, mid) {
    for (const [pts, col] of faces) {
      const a = pts[0], b = pts[1], c = pts[2];
      const u = V.sub(b, a), w = V.sub(c, a);
      let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      if (V.dot(n, V.sub(mid, a)) > 0) n = [-n[0], -n[1], -n[2]];
      if (V.dot(n, V.sub(CAM.pos, a)) > 0) fillPoly(pts, col);
    }
  }
  function boxFaces(x0, x1, y0, y1, z0, z1, side, top, k) {
    return [
      [[[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], shade(side, 0.92 * k)],
      [[[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], shade(side, 0.78 * k)],
      [[[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], shade(side, k)],
      [[[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], shade(side, 0.85 * k)],
      [[[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], shade(top, k)],
    ];
  }
  function drawHangar(o) {
    const x0 = o.pos[0] - 20, x1 = o.pos[0] + 20, z0 = o.pos[2] - 35, z1 = o.pos[2] + 35, xm = o.pos[0], k = hurtK(o);
    if (o.destroyed) { drawRubble(o, 20, 35, 5.5, '#4a463d'); return; }
    const wall = shade('#6e6a5c', k), gab = shade('#7d786a', k), roofW = shade('#565248', k), roofE = shade('#625e53', k), door = shade('#3a382f', k);
    const faces = [
      [[[x0, 0, z0], [x0, 9, z0], [x0, 9, z1], [x0, 0, z1]], wall],
      [[[x1, 0, z0], [x1, 9, z0], [x1, 9, z1], [x1, 0, z1]], shade('#6e6a5c', k * 0.82)],
      [[[x0, 9, z0], [xm, 14, z0], [xm, 14, z1], [x0, 9, z1]], roofW],
      [[[x1, 9, z0], [xm, 14, z0], [xm, 14, z1], [x1, 9, z1]], roofE],
      [[[x0, 0, z0], [x0, 9, z0], [xm, 14, z0], [x1, 9, z0], [x1, 0, z0]], gab],
      [[[x0, 0, z1], [x0, 9, z1], [xm, 14, z1], [x1, 9, z1], [x1, 0, z1]], shade('#7d786a', k * 0.88)],
      [[[x0 + 6, 0, z0 - 0.2], [x0 + 6, 7, z0 - 0.2], [x1 - 6, 7, z0 - 0.2], [x1 - 6, 0, z0 - 0.2]], door],
      [[[x0 + 6, 0, z1 + 0.2], [x0 + 6, 7, z1 + 0.2], [x1 - 6, 7, z1 + 0.2], [x1 - 6, 0, z1 + 0.2]], door],
    ];
    drawSolid(faces, [xm, 4, o.pos[2]]);
  }
  function drawTower(o) {
    const x = o.pos[0], z = o.pos[2], k = hurtK(o);
    if (o.destroyed) { drawRubble(o, 6, 6, 3, '#55503f'); return; }
    // 콘크리트 기둥 위에 유리 관제실, 옥상에 안테나
    drawSolid(boxFaces(x - 5, x + 5, 0, 13, z - 5, z + 5, '#8a8574', '#6f6b5e', k), [x, 6, z]);
    drawSolid(boxFaces(x - 8, x + 8, 13, 18, z - 8, z + 8, '#4f6672', '#5d5a50', k), [x, 15.5, z]);
    const s0 = proj([x, 18, z]), s1 = proj([x, 25, z]);
    if (s0 && s1) { ctx.strokeStyle = shade('#33312c', k); ctx.lineWidth = Math.max(1, 0.5 / Math.max(1, toCam([x, 18, z])[2]) * FOCAL); ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke(); }
  }
  // 무너진 건물: 그을린 바닥, 기울어 떨어진 지붕판, 남은 벽 조각 (무작위처럼 보이지만 위치로 정한 고정 모양)
  function drawRubble(o, hx, hz, hMax, floorCol) {
    const x = o.pos[0], z = o.pos[2], H = ww2Hash;
    rect(x - hx, x + hx, z - hz, z + hz, 1.5, floorCol);
    rect(x - hx * 0.7, x + hx * 0.6, z - hz * 0.8, z + hz * 0.7, 1.6, '#2a2723');
    const n = hx > 10 ? 9 : 5;
    for (let i = 0; i < n; i++) {
      const cx = x + (H(x + i, z) * 2 - 1) * (hx - 3), cz = z + (H(z + i, x) * 2 - 1) * (hz - 4);
      const w = 2 + H(i, x) * hx * 0.45, l = 2 + H(z, i) * hz * 0.25, h = 0.8 + H(i + 5, z) * hMax;
      const col = i % 3 === 0 ? '#3b3832' : i % 3 === 1 ? '#6a6355' : '#524d43';
      // 한쪽 모서리만 들린 판: 지붕이 내려앉은 모습
      fillPoly([[cx - w, 1.7, cz - l], [cx + w, 1.7, cz - l], [cx + w, 1.7 + h, cz + l], [cx - w, 1.7 + h, cz + l]], col);
      fillPoly([[cx - w, 1.7, cz + l], [cx + w, 1.7, cz + l], [cx + w, 1.7 + h, cz + l], [cx - w, 1.7 + h, cz + l]], shade(col, 0.7));
    }
    // 서쪽 벽의 남은 토막
    fillPoly([[x - hx, 0, z - hz], [x - hx, hMax * 0.8, z - hz], [x - hx, hMax * 0.5, z - hz * 0.2], [x - hx, 0, z - hz * 0.2]], '#4a463c');
    // 꺼져가는 연기 기둥
    const t = world.t || 0;
    for (let i = 0; i < 5; i++) {
      const age = (t * 0.25 + i / 5) % 1, h = 3 + age * 70;
      const c = toCam([x + Math.sin(t * 0.3 + i) * 3 + age * 12, h, z]);
      if (c[2] < 20) continue;
      const s = toScr(c);
      ctx.fillStyle = `rgba(36,34,32,${0.5 * (1 - age)})`;
      ctx.beginPath(); ctx.arc(s[0], s[1], (4 + age * 14) / c[2] * FOCAL, 0, Math.PI * 2); ctx.fill();
    }
  }
  // 폭탄 구덩이: 가장자리의 흙 + 어두운 바닥 (최근 GROUND_CRATER_MAX 개만)
  function drawCraters(cr) {
    for (let i = Math.max(0, cr.length - GROUND_CRATER_MAX); i < cr.length; i++) {
      const c = cr[i].pos;
      if (V.dist(c, CAM.pos) > 9000) continue;
      const r = 5 + ww2Hash(c[0], c[2]) * 3;
      const ring = (rad, y) => Array.from({ length: 10 }, (_, q) => [c[0] + Math.cos(q / 10 * Math.PI * 2) * rad, y, c[2] + Math.sin(q / 10 * Math.PI * 2) * rad]);
      fillPoly(ring(r * 1.45, 1.7), '#6b5f48');
      fillPoly(ring(r, 1.8), '#24211c');
    }
  }
  function drawGroundField(F, ground) {
    rect(F.x - F.halfW, F.x + F.halfW, F.z - F.halfL, F.z + F.halfL, 1.2, '#7f9a58');
    const run = ground.find((o) => o.sub === 'runway');
    if (run) {
      const x0 = run.pos[0] - run.halfW, x1 = run.pos[0] + run.halfW, z0 = run.pos[2] - run.halfL, z1 = run.pos[2] + run.halfL, k = hurtK(run);
      rect(x0, x1, z0, z1, 1.4, shade('#b7b09a', k));
      for (let z = z0 + 40; z < z1 - 40; z += 90) rect(run.pos[0] - 1.5, run.pos[0] + 1.5, z, z + 40, 1.6, shade('#efeadb', k));
      drawCraters(run.craters || []);
    }
    // 멀리 있는 건물부터 그린다
    const bld = ground.filter((o) => o.sub === 'hangar' || o.sub === 'tower').map((o) => [o, toCam(o.pos)[2]]).sort((a, b) => b[1] - a[1]);
    for (const [o] of bld) { if (o.sub === 'hangar') drawHangar(o); else drawTower(o); }
  }
  // ---------- 런던 (9월 15일): 템스강 · 시가지 · 지상 목표 4종 · Biggin Hill ----------
  // 같은 색의 겹치지 않는 다각형들을 한 번의 fill 로 채운다 (침목 · 레일 · 강). 모두 같은 방향으로 감긴 것만 넘긴다
  function fillBatch(polys, col) {
    ctx.beginPath();
    let any = false;
    for (const pts of polys) {
      const cp = ww2ClipNear(pts.map(toCam));
      if (cp.length < 3) continue;
      for (let i = 0; i < cp.length; i++) { const s = toScr(cp[i]); if (i) ctx.lineTo(s[0], s[1]); else ctx.moveTo(s[0], s[1]); }
      ctx.closePath(); any = true;
    }
    if (any) { ctx.fillStyle = col; ctx.fill(); }
  }
  // 중심 (cx, cz), 방위 a (x 축에서 z 쪽으로), 반길이 hx · 반폭 hz 의 납작한 사각형
  function orect(cx, cz, a, hx, hz, y) {
    const c = Math.cos(a), s = Math.sin(a), P = (u, v) => [cx + u * c - v * s, y, cz + u * s + v * c];
    return [P(-hx, -hz), P(hx, -hz), P(hx, hz), P(-hx, hz)];
  }
  const RIVER_HALF = 120, RIVER_BANK = 24;   // 템스강 반폭 · 둑 너비 (m)
  const CITY_CELL = 240;                     // 시가지 격자 한 칸 (한 블록 + 골목)
  const CITY_EXT = { rail: 62, viaduct: 56, dock: 66, warehouse: 44 };   // 목표 4종 형상의 반경 (블록을 비우는 기준)
  const CITY_NEAR_R = 2300, CITY_NEAR_MAX = 110, CITY_SUB_R = 1100, CITY_MID_R = 9500, CITY_MID_MAX = 600, CITY_TARGET_R = 14000;
  const CITY_PAL = [['#8a6b58', '#5e5a55'], ['#9a8a72', '#6a625a'], ['#7d7268', '#54514d'], ['#a08c78', '#736a5f'], ['#6f6a66', '#4c5358']]
    .map(([wall, roof]) => ({ wx0: shade(wall, 0.9), wx1: shade(wall, 0.74), wz0: shade(wall, 0.98), wz1: shade(wall, 0.82), roof }));
  let londonCache = null;
  const segDist = (px, pz, ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az, t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    return Math.hypot(px - ax - t * dx, pz - az - t * dz);
  };
  // 임무 설정에서 한 번만 계산하는 정적 기하: 강(둑 · 물) 사각형들과 시가지 블록 목록
  function londonGeom(cfg) {
    if (londonCache && londonCache.cfg === cfg) return londonCache;
    // 강: cfg.river 꺾은선을 Catmull-Rom 으로 부드럽게 하고, 양 끝은 직선으로 멀리 뻗는다
    const R = cfg.river, pts = [];
    for (let i = 0; i + 1 < R.length; i++) {
      const p0 = R[Math.max(0, i - 1)], p1 = R[i], p2 = R[i + 1], p3 = R[Math.min(R.length - 1, i + 2)];
      for (let s = 0; s < 6; s++) {
        const t = s / 6, t2 = t * t, t3 = t2 * t;
        const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
        pts.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
      }
    }
    const last = R[R.length - 1];
    pts.push(last.slice());
    pts.unshift([R[0][0] - 45000, R[0][1]]); pts.push([last[0] + 45000, last[1]]);
    const nor = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1;
      return [-dz / l, dx / l];
    });
    const strip = (h, y) => {
      const q = [];
      for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i], b = pts[i + 1], na = nor[i], nb = nor[i + 1];
        q.push([[a[0] + na[0] * h, y, a[1] + na[1] * h], [a[0] - na[0] * h, y, a[1] - na[1] * h], [b[0] - nb[0] * h, y, b[1] - nb[1] * h], [b[0] + nb[0] * h, y, b[1] + nb[1] * h]]);
      }
      return q;
    };
    const riverDist = (x, z) => { let m = 1e9; for (let i = 0; i + 1 < pts.length; i++) m = Math.min(m, segDist(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])); return m; };
    // 시가지: 격자 칸마다 블록 하나. 공터(약 1할) · 강과 둑 · 목표 4종 형상과 겹치는 칸은 비운다. 배치는 ww2Hash 로만 정한다
    const C = cfg.city, nx = Math.floor(C.halfW * 2 / CITY_CELL), nz = Math.floor(C.halfL * 2 / CITY_CELL), cells = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      if (ww2Hash(i + 7, j + 13) < 0.1) continue;
      const cx = C.x - C.halfW + (i + 0.5) * CITY_CELL, cz = C.z - C.halfL + (j + 0.5) * CITY_CELL;
      const hw = CITY_CELL / 2 - (20 + 16 * ww2Hash(i, j + 5)), hd = CITY_CELL / 2 - (20 + 16 * ww2Hash(j, i + 5));
      let bad = false;
      for (let sx = -1; sx <= 1 && !bad; sx++) for (let sz = -1; sz <= 1; sz++) {
        if (riverDist(cx + sx * hw, cz + sz * hd) < RIVER_HALF + RIVER_BANK + 10) { bad = true; break; }
      }
      for (const t of cfg.targets) {
        if (bad) break;
        const ex = Math.max(0, Math.abs(t.x - cx) - hw), ez = Math.max(0, Math.abs(t.z - cz) - hd);
        if (Math.hypot(ex, ez) < CITY_EXT[t.sub] + 22) bad = true;
      }
      if (bad) continue;
      const dc = Math.hypot((cx - C.x) / C.halfW, (cz - C.z) / C.halfL);
      let h = 8 + 12 * ww2Hash(i + 3, j + 29) + Math.max(0, 1 - dc) * 22 * ww2Hash(i + 11, j + 2);
      if (ww2Hash(i + 19, j + 41) > 0.985) h += 26;
      cells.push({ i, j, x: cx, z: cz, hw, hd, h, ci: Math.floor(ww2Hash(i + 5, j + 17) * CITY_PAL.length) % CITY_PAL.length });
    }
    londonCache = { cfg, bank: strip(RIVER_HALF + RIVER_BANK, 1.0), water: strip(RIVER_HALF, 1.1), cells };
    return londonCache;
  }
  // 시가지 바닥(골목)과 템스강
  function drawLondonGround(cfg) {
    const G = londonGeom(cfg), C = cfg.city;
    rect(C.x - C.halfW, C.x + C.halfW, C.z - C.halfL, C.z + C.halfL, 1.05, '#666659');
    fillBatch(G.bank, '#6d7a55');
    fillBatch(G.water, '#56788b');
  }
  // 축 정렬 상자: 카메라를 향한 면만 그린다. 8 꼭짓점을 한 번만 투영하고, 화면 밖이거나 1픽셀도 안 되면 건너뛴다
  const CB_IDX = { x0: [0, 2, 6, 4], x1: [1, 3, 7, 5], z0: [0, 1, 5, 4], z1: [2, 3, 7, 6], top: [4, 5, 7, 6] };
  const _cbW = new Array(8), _cbS = new Array(8);
  function cbFace(idx, col, ok) {
    if (!ok) { fillPoly(idx.map((n) => _cbW[n]), col); return; }
    ctx.beginPath();
    for (let q = 0; q < 4; q++) { const s = _cbS[idx[q]]; if (q) ctx.lineTo(s[0], s[1]); else ctx.moveTo(s[0], s[1]); }
    ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  }
  function cityBox(x0, x1, z0, z1, h, P) {
    let ok = true, minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (let n = 0; n < 8; n++) {
      const w = [n & 1 ? x1 : x0, n & 4 ? h : 1.1, n & 2 ? z1 : z0], c = toCam(w);
      _cbW[n] = w;
      if (c[2] < 2) { ok = false; continue; }
      const s = toScr(c);
      _cbS[n] = s;
      if (s[0] < minX) minX = s[0]; if (s[0] > maxX) maxX = s[0];
      if (s[1] < minY) minY = s[1]; if (s[1] > maxY) maxY = s[1];
    }
    if (ok && (maxX < 0 || minX > VW || maxY < 0 || minY > VH || (maxX - minX < 0.8 && maxY - minY < 0.8))) return;
    const cp = CAM.pos;
    if (cp[0] < x0) cbFace(CB_IDX.x0, P.wx0, ok); else if (cp[0] > x1) cbFace(CB_IDX.x1, P.wx1, ok);
    if (cp[2] < z0) cbFace(CB_IDX.z0, P.wz0, ok); else if (cp[2] > z1) cbFace(CB_IDX.z1, P.wz1, ok);
    if (cp[1] > h) cbFace(CB_IDX.top, P.roof, ok);
  }
  // 블록 하나. 가까우면 2x2 건물로 쪼개 높이를 달리한다
  function drawCityBlock(b, detail) {
    const P = CITY_PAL[b.ci];
    if (!detail) { cityBox(b.x - b.hw, b.x + b.hw, b.z - b.hd, b.z + b.hd, b.h, P); return; }
    const cp = CAM.pos, sxs = cp[0] < b.x ? [1, 0] : [0, 1], szs = cp[2] < b.z ? [1, 0] : [0, 1];   // 먼 건물부터
    for (const sx of sxs) for (const sz of szs) {
      const h = b.h * (0.55 + 0.9 * ww2Hash(b.i * 2 + sx, b.j * 2 + sz + 91));
      cityBox(sx ? b.x + 3 : b.x - b.hw, sx ? b.x + b.hw : b.x - 3, sz ? b.z + 3 : b.z - b.hd, sz ? b.z + b.hd : b.z - 3, h, P);
    }
  }
  // ---- 목표 4종 ----
  const railAngles = (o) => { const a = -0.1 + 0.25 * ww2Hash(o.pos[0], o.pos[2]); return [a, a + 0.8]; };
  // 바닥에 붙은 부분: 철도(노반 · 침목 · 레일), 부두(안벽 · 물). 구덩이도 여기서 그린다
  function cityTargetFlat(o) {
    const x = o.pos[0], z = o.pos[2], k = hurtK(o), near = V.dist(o.pos, CAM.pos) < 5000;
    if (o.sub === 'rail') {
      const A = railAngles(o);
      for (const a of A) fillPoly(orect(x, z, a, 62, 11, 1.3), shade('#938c7a', k));
      if (near) for (const a of A) {
        const c = Math.cos(a), s = Math.sin(a), sleepers = [], rails = [];
        for (let u = -60; u <= 60; u += 4.5) sleepers.push(orect(x + u * c, z + u * s, a, 0.45, 9.5, 1.4));
        fillBatch(sleepers, shade('#2f2a22', k));
        for (const v of [-6.9, -5.1, -0.9, 0.9, 5.1, 6.9]) {
          const px = x - v * s, pz = z + v * c;
          if (o.destroyed) { rails.push(orect(px - 42 * c, pz - 42 * s, a, 20, 0.6, 1.5), orect(px + 34 * c, pz + 34 * s, a, 14, 0.6, 1.5)); }   // 끊어진 레일
          else rails.push(orect(px, pz, a, 62, 0.6, 1.5));
        }
        fillBatch(rails, shade('#cfcabd', k));
      }
    } else if (o.sub === 'dock') {
      fillPoly(orect(x, z, 0, 66, 36, 1.2), shade('#8d897b', k));
      fillPoly(orect(x, z, 0, 54, 22, 1.25), shade('#5d5a50', k));
      fillPoly(orect(x, z, 0, 52, 20, 1.3), shade(o.destroyed ? '#3a4f5c' : '#3f6275', k));
    }
    drawCraters(o.craters || []);
  }
  function drawViaduct(o) {
    const x = o.pos[0], z = o.pos[2], k = hurtK(o), L = 50, W = 6, H = 13;
    if (o.destroyed) {
      drawRubble(o, 40, 9, 6, '#4a463d');
      drawSolid(boxFaces(x - L, x - L + 12, 0, 9, z - W, z + W, '#8b6a55', '#6f675d', k), [x - L + 6, 4.5, z]);   // 남은 교각 토막
      drawSolid(boxFaces(x + L - 12, x + L, 0, 7, z - W, z + W, '#8b6a55', '#6f675d', k), [x + L - 6, 3.5, z]);
      return;
    }
    drawSolid(boxFaces(x - L, x + L, 0, H, z - W, z + W, '#8b6a55', '#6f675d', k), [x, H / 2, z]);
    const side = CAM.pos[2] < z ? -1 : 1, zf = z + side * (W + 0.15), n = 5, span = 2 * L / n;
    for (let q = 0; q < n; q++) {   // 보이는 긴 면에 어두운 아치 개구부
      const xa = x - L + q * span + 2.2, xb = x - L + (q + 1) * span - 2.2, xc = (xa + xb) / 2, r = (xb - xa) / 2, ys = 3.5;
      const pts = [[xa, 0.5, zf], [xa, ys, zf]];
      for (let s = 1; s < 6; s++) { const an = Math.PI * s / 6; pts.push([xc - Math.cos(an) * r, ys + Math.sin(an) * r * 0.85, zf]); }
      pts.push([xb, ys, zf], [xb, 0.5, zf]);
      fillPoly(pts, shade('#2f2a26', k));
    }
    fillBatch([orect(x, z - 2.2, 0, L, 0.35, H + 0.15), orect(x, z + 2.2, 0, L, 0.35, H + 0.15)], shade('#b0aba0', k));
  }
  function drawDock(o) {
    const x = o.pos[0], z = o.pos[2], k = hurtK(o);
    if (o.destroyed) { drawRubble({ pos: [x + 26, 0, z + 27] }, 26, 8, 5, '#4a463d'); return; }
    drawSolid(boxFaces(x + 30, x + 62, 0, 7, z + 23, z + 33, '#8a8070', '#5e5a55', k), [x + 46, 3.5, z + 28]);   // 상옥
    for (const cx of [x - 34, x + 6]) {   // 안벽 크레인: 탑 + 물 위로 뻗은 붐
      drawSolid(boxFaces(cx - 2, cx + 2, 0, 26, z + 24, z + 28, '#8a4f36', '#8a4f36', k), [cx, 13, z + 26]);
      drawSolid(boxFaces(cx - 1.4, cx + 1.4, 24, 27.4, z - 16, z + 28, '#8a4f36', '#6a3d2b', k), [cx, 25.7, z + 6]);
    }
  }
  function drawWarehouse(o) {
    const x = o.pos[0], z = o.pos[2], k = hurtK(o);
    if (o.destroyed) { drawRubble(o, 32, 20, 5, '#4a463d'); return; }
    const parts = [[0, -8, 34, 10, 7, 12, '#8a7560'], [-6, 17, 22, 7, 5.5, 9.5, '#7d7268']].map((p) => [p, toCam([x + p[0], 0, z + p[1]])[2]]).sort((a, b) => b[1] - a[1]);
    for (const [[dx, dz, hx, hz, wh, rh, wall]] of parts) {   // 긴 박공 지붕 (용마루는 동서)
      const x0 = x + dx - hx, x1 = x + dx + hx, z0 = z + dz - hz, z1 = z + dz + hz, zm = z + dz;
      drawSolid([
        [[[x0, 0, z0], [x0, wh, z0], [x0, rh, zm], [x0, wh, z1], [x0, 0, z1]], shade(wall, 0.9 * k)],
        [[[x1, 0, z0], [x1, wh, z0], [x1, rh, zm], [x1, wh, z1], [x1, 0, z1]], shade(wall, 0.75 * k)],
        [[[x0, 0, z0], [x1, 0, z0], [x1, wh, z0], [x0, wh, z0]], shade(wall, k)],
        [[[x0, 0, z1], [x1, 0, z1], [x1, wh, z1], [x0, wh, z1]], shade(wall, 0.85 * k)],
        [[[x0, wh, z0], [x1, wh, z0], [x1, rh, zm], [x0, rh, zm]], shade('#5a5650', k)],
        [[[x0, wh, z1], [x1, wh, z1], [x1, rh, zm], [x0, rh, zm]], shade('#4e4b46', k)],
      ], [x + dx, wh / 2, zm]);
    }
  }
  function cityTargetSolid(o) {
    if (o.sub === 'viaduct') drawViaduct(o);
    else if (o.sub === 'dock') drawDock(o);
    else if (o.sub === 'warehouse') drawWarehouse(o);
    else if (o.sub === 'rail') {
      if (o.destroyed) { drawRubble(o, 32, 20, 2.5, '#3e3a32'); return; }
      const x = o.pos[0], z = o.pos[2];
      drawSolid(boxFaces(x + 30, x + 38, 0, 5, z - 20, z - 14, '#8a6b58', '#5e5a55', hurtK(o)), [x + 34, 2.5, z - 17]);   // 신호소
    }
  }
  // 시가지 블록 · 목표를 먼 것부터 그린다. 블록은 가까운 NEAR_MAX 개만 상세, 그 밖은 MID_MAX 개까지 단순 상자
  function drawLondonSolids(cfg) {
    const G = londonGeom(cfg), cam = CAM.pos, tanH = VW / 2 / FOCAL * 1.15 + 0.1, vis = [];
    const targets = world.objectives.filter((o) => o.kind === 'ground' && o.wave != null && V.dist(o.pos, cam) < CITY_TARGET_R);
    for (const o of targets) cityTargetFlat(o);
    for (const b of G.cells) {
      const c = toCam([b.x, b.h * 0.5, b.z]);
      if (c[2] < -160 || Math.abs(c[0]) > (c[2] + 160) * tanH + 100) continue;
      const dist = Math.hypot(b.x - cam[0], b.z - cam[2]);
      if (dist < CITY_MID_R) vis.push({ b, d: c[2], dist });
    }
    vis.sort((a, b) => a.dist - b.dist);
    const list = [];
    let near = 0;
    for (let n = 0; n < vis.length && n < CITY_NEAR_MAX + CITY_MID_MAX; n++) {
      const v = vis[n], isNear = v.dist < CITY_NEAR_R && near < CITY_NEAR_MAX;
      if (isNear) near++;
      list.push({ d: v.d, b: v.b, detail: isNear && v.dist < CITY_SUB_R });
    }
    for (const o of targets) list.push({ d: toCam(o.pos)[2], o });
    list.sort((a, b) => b.d - a.d);
    for (const it of list) { if (it.o) cityTargetSolid(it.o); else drawCityBlock(it.b, it.detail); }
  }
  // Biggin Hill (런던 임무의 재보급 비행장): 잔디밭 · 남북 활주로 · 유도로 · 격납고 3 · 관제탑. 건물은 부서지지 않아 항상 멀쩡하다
  function drawBigginHill(F) {
    rect(F.x - F.halfW, F.x + F.halfW, F.z - F.halfL, F.z + F.halfL, 1.2, '#7f9a58');
    rect(F.x - 30, F.x + 30, F.z - F.halfL + 40, F.z + F.halfL - 40, 1.4, '#b7b09a');
    for (let z = F.z - F.halfL + 80; z < F.z + F.halfL - 80; z += 90) rect(F.x - 1.5, F.x + 1.5, z, z + 40, 1.6, '#efeadb');
    rect(F.x + 70, F.x + 82, F.z - 260, F.z + 260, 1.45, '#a39d88');
    for (const s of [-1, 1]) rect(F.x + 30, F.x + 76, F.z + s * 260 - 6, F.z + s * 260 + 6, 1.45, '#a39d88');
    const bld = [];
    for (let k = 0; k < 3; k++) {
      const hz = F.z - 165 + k * 110;
      rect(F.x + 82, F.x + 120, hz - 7, hz + 7, 1.45, '#a39d88');
      bld.push({ pos: [F.x + 140, 0, hz], hp: 1, maxHp: 1, destroyed: false, tower: false });
    }
    bld.push({ pos: [F.x - 120, 0, F.z], hp: 1, maxHp: 1, destroyed: false, tower: true });
    bld.map((o) => [o, toCam(o.pos)[2]]).sort((a, b) => b[1] - a[1]).forEach(([o]) => { if (o.tower) drawTower(o); else drawHangar(o); });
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
  const BLAST_DRAW_MAX = 24;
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
    // 지상 폭발: 처음 0.4초의 섬광, 1.3초까지의 불덩이, 3초까지 솟는 연기 (가까운 것부터 최대 BLAST_DRAW_MAX 개)
    const blasts = (world.blasts || []).filter((b) => V.dist(b.pos, CAM.pos) < 12000).slice(-BLAST_DRAW_MAX);
    for (const b of blasts) {
      const k = clamp(b.t / 3, 0, 1), R = b.r || 20, H = ww2Hash;
      const disc = (p, rad, col) => {
        const c = toCam(p);
        if (c[2] < 5) return;
        const s = toScr(c);
        ctx.fillStyle = col;
        ctx.beginPath(); ctx.arc(s[0], s[1], Math.max(1, rad / c[2] * FOCAL), 0, Math.PI * 2); ctx.fill();
      };
      for (let i = 0; i < 7; i++) {   // 연기와 흙먼지
        const a = H(b.pos[0] + i, b.pos[2]) * Math.PI * 2, d = R * (0.2 + 0.6 * H(i, b.pos[0])) * Math.min(1, b.t * 1.2 + 0.3);
        const h = (3 + b.t * 11) * (0.5 + H(i + 3, b.pos[2]));
        disc([b.pos[0] + Math.cos(a) * d, h, b.pos[2] + Math.sin(a) * d], R * 0.3 * (1 + k * 1.3), `rgba(${i % 2 ? '58,52,46' : '96,84,66'},${0.6 * (1 - k)})`);
      }
      if (b.t < 1.3) disc([b.pos[0], R * 0.3, b.pos[2]], R * (0.5 + b.t * 0.5), `rgba(255,${Math.round(150 - b.t * 70)},40,${0.9 * (1 - b.t / 1.3)})`);
      if (b.t < 0.4) disc([b.pos[0], R * 0.35, b.pos[2]], R * (0.7 + b.t * 2.5), `rgba(255,248,215,${1 - b.t / 0.4})`);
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
      if (px < 3) { const s = proj(p.pos); if (s) { ww2BatchFlush(); ctx.fillStyle = 'rgba(28,32,36,0.85)'; ctx.fillRect(s[0] - 1, s[1] - 1, 2, 2); } return; }
    }
    if (depth < -30) return;
    // 투하한 폭탄(part 'ordnance')은 숨기고, 급강하 브레이크(part 'diveflap')는 펴진 만큼 벌린다
    ww2DrawModel(ctx, p.key, p.pos, p.B, { own, stopped: !p.alive || p.onGround && p.throttle < 0.02, noOrdnance: !!p.spec.ordnance && !p.ordnance, flap: p.diveBrakeExt || 0, gear: !!p.gear, hook: !!p.hook });
  }
  // ---------- 미드웨이 (midway_scene.js 로 그린다) ----------
  // 바다 · 함선(먼 배부터) · 떨어지는 폭탄
  function drawMidwayBack(mw) {
    // 2부 조종(sbd) 중에는 카메라와 아카기 사이 시선 원뿔의 구름을 걷는다. 2.5초에 걸쳐 들어가고, 폭격 결과(aftermath)에서 같은 속도로 되돌린다
    let seaOpt;
    const clearK = mw.phase === 'sbd' ? Math.min(1, mw.t / 2.5) : mw.phase === 'aftermath' ? Math.max(0, 1 - mw.t / 2.5) : 0;
    const akagi = clearK > 0 ? mw.ships.find((s) => s.name === 'akagi') : null;
    if (akagi) seaOpt = { clear: { pos: [akagi.pos[0], akagi.deckY || 0, akagi.pos[2]], k: clearK } };
    ww2DrawSea(ctx, world.t, seaOpt);
    mw.ships.map((s) => [s, V.dist(s.pos, CAM.pos)]).sort((a, b) => b[1] - a[1]).forEach(([s]) => ww2DrawCarrier(ctx, s, world.t));
    if (mw.torpedoes && mw.torpedoes.length) ww2DrawTorpedoes(ctx, mw.torpedoes);   // 1부 어뢰 (낙하 · 항적)
    for (const b of mw.bombs) {
      if (b.done) continue;
      const c = toCam(b.pos);
      if (c[2] < 2) continue;
      // 1,000lb 폭탄: 길이 약 2.2m, 지름 0.38m. 속도 방향으로 눕힌 몸통과 뒤의 꼬리 날개. 멀면 점
      const d = V.norm(b.vel), a = proj(V.madd(b.pos, d, 0.6)), t = proj(V.madd(b.pos, d, -1.6)), k = FOCAL / c[2];
      if (!a || !t) continue;
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#2a2c28'; ctx.lineWidth = Math.max(1.6, 0.38 * k);
      ctx.beginPath(); ctx.moveTo(t[0], t[1]); ctx.lineTo(a[0], a[1]); ctx.stroke();
      if (0.38 * k > 3) { ctx.strokeStyle = '#46483f'; ctx.lineWidth = Math.max(1, 0.7 * k); const f = proj(V.madd(b.pos, d, -1.5)); if (f) { ctx.beginPath(); ctx.moveTo(t[0], t[1]); ctx.lineTo(f[0], f[1]); ctx.stroke(); } }
      ctx.lineCap = 'butt';
    }
  }
  // 대공포 폭연 · 예광, 폭발 (배에 붙은 폭발은 배를 따라 움직인다)
  function drawMidwayFront(mw) {
    ww2DrawFlak(ctx, mw.flak, world.t);
    for (const b of mw.blasts) ww2DrawBlast(ctx, ww2MidwayBlastPos(b), world.t - b.t0, b.scale, { water: !!b.water });
  }
  // SBD 의 망원 조준경(Mk III): 조종석에서 우클릭(확대) 중. 기수 방향에 고정된 십자선과 원뿐이고 투하점 계산은 없다
  function drawTelescope() {
    const B = me.B, eye = V.add(me.pos, V.add(V.mul(B.u, me.spec.cockpit[1]), V.mul(B.f, me.spec.cockpit[2])));
    const c = toCam(V.madd(eye, B.f, 1000));
    if (c[2] < 1) return;
    const s = toScr(c), R = Math.min(VW, VH) * 0.42;
    ctx.save();
    ctx.fillStyle = 'rgba(6,8,8,0.94)';
    ctx.beginPath(); ctx.rect(0, 0, VW, VH); ctx.arc(s[0], s[1], R, 0, Math.PI * 2, true); ctx.fill();
    ctx.strokeStyle = 'rgba(20,24,22,0.9)'; ctx.lineWidth = 10; ctx.beginPath(); ctx.arc(s[0], s[1], R + 4, 0, Math.PI * 2); ctx.stroke();
    const ring = Math.tan(me.spec.sight.ringDeg * D2R) * FOCAL;
    ctx.strokeStyle = 'rgba(20,20,18,0.85)'; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(s[0] - R, s[1]); ctx.lineTo(s[0] - 6, s[1]); ctx.moveTo(s[0] + 6, s[1]); ctx.lineTo(s[0] + R, s[1]);
    ctx.moveTo(s[0], s[1] - R); ctx.lineTo(s[0], s[1] - 6); ctx.moveTo(s[0], s[1] + 6); ctx.lineTo(s[0], s[1] + R);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(s[0], s[1], ring, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
  function drawEffects() {
    const smokeK = world.midway ? ww2CinemaSmokeScale(world) : 1;
    for (const s of smoke) {
      const c = toCam(s.pos);
      if (c[2] < (world.playerOut && !inCinema() ? 60 : 12)) continue;   // 카메라 바로 앞의 연기는 화면을 가리므로 그리지 않는다
      const p = toScr(c), rad = Math.max(1.5, (0.8 + s.t * 2.2) * smokeK / c[2] * FOCAL), a = 0.45 * (1 - s.t / 3.5) * (smokeK < 1 ? 0.6 : 1);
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
      if (fx.flash && fx.t < 0.1) {   // De Wilde 명중 섬광: 더 밝고 크게, 0.1초만
        ctx.fillStyle = `rgba(255,250,225,${1 - fx.t * 10})`;
        ctx.beginPath(); ctx.arc(s[0], s[1], (fx.shell ? 10 : 6) * 1.6, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  // ---------- 착함 연습 (deck.js) ----------
  function drawDeckBack(d) {
    ww2DrawSea(ctx, world.t);
    ww2DrawCarrier(ctx, d.ship, world.t, { wind: [d.ship.wind[0], d.ship.wind[2]] });
  }
  // 짧은 암전 (접근 · 이함 위치로 옮길 때)
  function drawDeckFade(d) {
    if (!d.fade) return;
    const k = clamp(1 - Math.abs(d.fade.t / WW2_DECK.fadeT - 0.5) * 2, 0, 1);
    ctx.fillStyle = `rgba(0,0,0,${Math.min(1, k * 1.25)})`;
    ctx.fillRect(0, 0, VW, VH);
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
  // 소리(sound.js)는 월드를 읽기만 한다. 일시정지 · 결과 · 격납고에서는 조용하다. 파일을 못 읽었으면 아무것도 하지 않는다
  function updateSound() {
    if (!window.WW2Sound) return;
    window.WW2Sound.update(world ? { world, me, msgs, active: !paused && !(world.over && world.overT > 1.5), cam: CAM.pos, camR: CAM.r, cinema: ww2CinemaAudio(), inCinema: inCinema() } : null);
  }
  function render() {
    if (!world) { ww2DrawHangar(ctx, S); updateSound(); return; }
    S.msgs = msgs;
    applyZoom();
    updateCamera();
    const mw = world.midway;   // 미드웨이는 영국 해협 배경 대신 태평양 장면을 그린다
    if (mw) drawMidwayBack(mw);
    else if (world.deck) drawDeckBack(world.deck);
    else { drawBackground(); drawShips(); drawBombs(); }
    if (mw) ww2CinemaDrawWorld(ctx, world);   // 진입 장면의 본대
    const own = view === 'cockpit' && !world.playerOut && !inCinema();
    // 기체는 먼 것부터. 먼 기체는 ui.js 가 거리대별로 묶어 GL 호출을 줄인다 (기체 사이에 다른 그림이 끼지 않는다)
    ww2BatchBegin();
    try {
      world.planes.filter((p) => !p.gone)
        .map((p) => [p, toCam(p.pos)[2]])
        .sort((a, b) => b[1] - a[1])
        .forEach(([p]) => drawPlane(p, own && p === me));
    } finally { ww2BatchEnd(); }
    world.chutes.forEach(drawChute);
    if (mw) drawMidwayFront(mw);
    drawEffects();
    const scope = own && mw && zoomHeld && !paused && !!me.spec.diveBrake && me.alive;
    S.scope = !!scope;   // 망원 조준경 중에는 ui.js 가 기총 조준 원을 그리지 않는다
    if (scope) drawTelescope();
    else if (own) drawCockpitFrame();
    const flying = !world.playerOut && !inCinema();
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
    if (!(mw && ww2CinemaHidesHud(world))) ww2DrawHud(ctx, S);
    if (mw) ww2DrawCinema(ctx, S);
    if (paused) ww2DrawPause(ctx, S);
    else if (resultShown()) ww2DrawResult(ctx, S);
    else if (world.over && world.overT > 1.5) txt(ctx, `${world.over}  ·  Enter: 재출격 · Backspace: 격납고`, VW / 2, VH * 0.42, '#fff', 'center', 18);
    updateSound();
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
  window.WW2 = { get world() { return world; }, get paused() { return paused; }, get focal() { return FOCAL; }, get stick() { return stick; }, S, start, step, render, act, campReset: ww2CampReset };
})();
