// [ww2/sound.js] 2차대전 모드의 소리. 본편 sfx.js 의 구조(컴프레서 · 마스터 · 버스 · 노이즈 버퍼 · 합성 함수)를 가져와 고친 독립 모듈이다.
// 샘플 파일 없이 전부 합성한다. 월드 상태를 읽기만 하고(쓰지 않는다), 직전 프레임과 견줘 소리 낼 일을 알아낸다. world.rand · Math.random 을 쓰지 않는다.
// AudioContext 가 없거나 만들다 실패하면 아무 일도 하지 않는다. 어떤 예외도 게임 쪽으로 내보내지 않는다.
//
//   WW2Sound.unlock()            첫 키 · 클릭에서 (자동재생 정책). 이 파일이 직접 건다
//   WW2Sound.update(frame)       main.js 가 그릴 때마다: { world, me, active, cam, camR, cinema: { muffle, gain }, inCinema, msgs }
//   WW2Sound.setEnabled(on)      격납고 '소리' 옵션. localStorage 'ww2Sound' ('1' | '0', 기본 켬)
//   WW2Sound.attach(ctx) · play(kind, opt) · stats()   검사와 파형 측정용
(function initWw2Sound() {
  'use strict';
  const MASTER = 0.6, MAX_VOICES = 24, NORMAL_VOICES = 18;
  const VOL = { engine: 0.62, weapon: 0.85, ui: 0.7 };
  let ctx = null, comp = null, muffleF = null, master = null, limiter = null;
  let noiseBuf = null, loops = null, unlocked = false, failed = false;
  let enabled = loadEnabled();
  let voices = [], lastAt = {}, played = {}, peakVoices = 0, masterTarget = 0, muffleTarget = 20000;
  let track = null;
  let seed = 20260604;   // 노이즈와 음색 흔들림 전용 난수 (게임 난수와 섞지 않는다)
  const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
  const cl = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  function loadEnabled() {
    try { return window.localStorage.getItem('ww2Sound') !== '0'; } catch (e) { return true; }
  }

  // ---------- 그래프 ----------
  function build(c) {
    ctx = c;
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 18; comp.ratio.value = 6; comp.attack.value = 0.004; comp.release.value = 0.16;
    muffleF = ctx.createBiquadFilter();
    muffleF.type = 'lowpass'; muffleF.frequency.value = 20000; muffleF.Q.value = 0.5;
    master = ctx.createGain(); master.gain.value = 0;
    // 마지막 안전장치: 0.7 까지는 그대로, 그 위는 눌러서 0.98 을 넘지 않는다
    limiter = ctx.createWaveShaper();
    const curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) {
      const x = i / 1024 - 1, a = Math.abs(x);
      curve[i] = Math.sign(x) * (a <= 0.7 ? a : 0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28));
    }
    limiter.curve = curve;
    comp.connect(muffleF); muffleF.connect(master); master.connect(limiter); limiter.connect(ctx.destination);
    const bus = (v) => { const g = ctx.createGain(); g.gain.value = v; g.connect(comp); return g; };
    const buses = { engine: bus(VOL.engine), weapon: bus(VOL.weapon), ui: bus(VOL.ui) };
    // 2초 화이트+핑크 노이즈 (본편과 같은 방식)
    const len = Math.floor(ctx.sampleRate * 2);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = rnd() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.950 * b2 + w * 0.048;
      data[i] = cl((b0 + b1 + b2 + w * 0.18) * 1.6, -1, 1);
    }
    loops = { buses, own: engineVoice(buses.engine), other: engineVoice(buses.engine), wind: windVoice(buses.engine) };
    voices = []; lastAt = {}; played = {}; peakVoices = 0; masterTarget = 0; muffleTarget = 20000; track = null;
  }

  function gainNode(v, dest) { const g = ctx.createGain(); g.gain.value = v; if (dest) g.connect(dest); return g; }
  function filter(type, freq, Q, dest) {
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; if (Q != null) f.Q.value = Q;
    if (dest) f.connect(dest);
    return f;
  }
  function osc(type, freq, dest) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = freq; o.connect(dest); o.start(); return o; }
  function noiseLoop(dest) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.connect(dest); s.start(0, rnd() * 1.5); return s; }
  function panner(dest) {
    if (!ctx.createStereoPanner) return { input: dest, pan: null };
    const p = ctx.createStereoPanner(); p.connect(dest);
    return { input: p, pan: p.pan };
  }

  // 프로펠러 엔진 한 대: 폭발음(톱니파 2) + 배기 저음 + 프로펠러가 끊어 치는 노이즈
  function engineVoice(dest) {
    const pan = panner(dest);
    const out = gainNode(0, pan.input);
    const tone = filter('lowpass', 900, 0.8, out);
    const aG = gainNode(0.42, tone), bG = gainNode(0.2, tone), subG = gainNode(0.3, tone);
    const a = osc('sawtooth', 110, aG), b = osc('sawtooth', 111, bG), sub = osc('triangle', 55, subG);
    const chop = gainNode(0.5, out);                       // 노이즈 음량을 프로펠러 날개 주기로 흔든다
    const nf = filter('bandpass', 260, 0.9, chop), ng = gainNode(0.5, nf);
    noiseLoop(ng);
    const depth = gainNode(0.3, chop.gain);
    const lfo = osc('sine', 36, depth);
    return { out, tone, a, b, bG, sub, subG, nf, depth, lfo, pan: pan.pan, level: 0, freq: 0 };
  }
  // 풍절음 + 다이브 브레이크의 거친 떨림
  function windVoice(dest) {
    const out = gainNode(0, dest), f = filter('bandpass', 500, 0.6, out);
    noiseLoop(f);
    const brake = gainNode(0, dest), am = gainNode(0.6, brake), bf = filter('bandpass', 230, 1.4, am);
    noiseLoop(bf);
    const depth = gainNode(0.4, am.gain);
    const lfo = osc('square', 19, depth);
    return { out, f, brake, bf, lfo, level: 0, brakeLevel: 0 };
  }

  const ramp = (param, v, tau) => param.setTargetAtTime(v, ctx.currentTime, tau || 0.08);

  function ensure() {
    if (ctx || failed) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { build(new AC()); } catch (e) { failed = true; ctx = null; loops = null; }
    return ctx;
  }
  function resume() {
    if (ctx && ctx.state === 'suspended' && ctx.resume) { const r = ctx.resume(); if (r && r.catch) r.catch(() => {}); }
  }
  function unlock() {
    unlocked = true;
    if (!enabled) return;
    try { if (ensure()) resume(); } catch (e) { /* 소리 없이 계속한다 */ }
  }

  // ---------- 한 번짜리 소리 ----------
  function liveVoices() {
    const now = ctx.currentTime;
    voices = voices.filter((end) => end > now);
    return voices.length;
  }
  // kind 별 최소 간격과 동시 발음 상한. important 는 상한을 24 까지, 나머지는 18 까지
  function admit(kind, gap, n, important) {
    const now = ctx.currentTime;
    if (lastAt[kind] != null && now - lastAt[kind] < gap) return false;
    if (liveVoices() + n > (important ? MAX_VOICES : NORMAL_VOICES)) return false;
    lastAt[kind] = now;
    peakVoices = Math.max(peakVoices, voices.length + n);
    played[kind] = (played[kind] || 0) + 1;
    return true;
  }
  function voiceOut(bus, pan) {
    const dest = loops.buses[bus || 'weapon'];
    if (!pan || !ctx.createStereoPanner) return dest;
    const p = ctx.createStereoPanner(); p.pan.value = cl(pan, -1, 1); p.connect(dest);
    return p;
  }
  function envelope(g, t, dur, vol, attack) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t + (attack || 0.003));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  function tone(o) {
    const t = ctx.currentTime + (o.delay || 0), s = ctx.createOscillator(), g = ctx.createGain();
    s.type = o.type || 'sine';
    s.frequency.setValueAtTime(Math.max(20, o.f), t);
    if (o.to != null) s.frequency.exponentialRampToValueAtTime(Math.max(20, o.to), t + o.dur);
    envelope(g, t, o.dur, o.vol, o.attack);
    s.connect(g); g.connect(voiceOut(o.bus, o.pan));
    s.start(t); s.stop(t + o.dur + 0.02);
    voices.push(t + o.dur);
  }
  function burst(o) {
    const t = ctx.currentTime + (o.delay || 0), s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = noiseBuf; s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = o.type || 'bandpass';
    f.frequency.setValueAtTime(Math.max(30, o.f), t);
    if (o.to != null) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.to), t + o.dur);
    if (o.Q != null) f.Q.value = o.Q;
    envelope(g, t, o.dur, o.vol, o.attack);
    s.connect(f); f.connect(g); g.connect(voiceOut(o.bus, o.pan));
    s.start(t, rnd() * 1.5); s.stop(t + o.dur + 0.02);
    voices.push(t + o.dur);
  }
  // 거리 감쇠: ref m 안은 1, 그 밖은 ref/d 에 가깝게, max 에서 0
  const atten = (d, ref, max) => (d >= max ? 0 : Math.min(1, ref / Math.max(1, d)) * (1 - d / max));

  const KINDS = {
    mg303(o) { if (!admit('mg303', 0.055, 2)) return; const j = 0.9 + 0.2 * rnd(); burst({ dur: 0.06, vol: 0.34, f: 2100 * j, to: 700, Q: 0.9 }); tone({ dur: 0.045, vol: 0.18, f: 240 * j, to: 90, type: 'triangle' }); },
    mg50(o) { if (!admit('mg50', 0.08, 2)) return; const j = 0.92 + 0.16 * rnd(); burst({ dur: 0.09, vol: 0.44, f: 1100 * j, to: 300, Q: 0.8 }); tone({ dur: 0.08, vol: 0.3, f: 150 * j, to: 55, type: 'triangle' }); },
    cannon(o) { if (!admit('cannon', 0.1, 2)) return; burst({ dur: 0.14, vol: 0.46, type: 'lowpass', f: 900, to: 180 }); tone({ dur: 0.14, vol: 0.36, f: 105, to: 38, type: 'triangle' }); },
    rear(o) { if (!admit('rear', 0.085, 1)) return; burst({ dur: 0.05, vol: 0.55, f: 1600 + 300 * rnd(), to: 600, Q: 1.2, pan: (rnd() - 0.5) * 0.4 }); },
    enemyGun(o) {
      const a = atten(o.dist || 0, 70, 800);
      if (a <= 0.01 || !admit('enemyGun', 0.07, 1)) return;
      burst({ dur: 0.07, vol: 0.9 * a, f: 1300, to: 420, Q: 1.1, pan: o.pan });
    },
    hit() {
      if (!admit('hit', 0.08, 2, true)) return;
      burst({ dur: 0.09, vol: 0.5, f: 2600 + 900 * rnd(), to: 900, Q: 3 });
      tone({ dur: 0.07, vol: 0.28, f: 360 + 120 * rnd(), to: 110, type: 'square' });
    },
    flyby(o) {
      const a = atten(o.dist || 0, 30, 200);
      if (a <= 0.01 || !admit('flyby', 0.25, 3)) return;
      burst({ dur: 0.35, attack: 0.18, vol: 0.6 * a, f: 500, to: 1500, Q: 0.8, pan: o.pan });
      burst({ dur: 0.6, attack: 0.05, delay: 0.25, vol: 0.5 * a, f: 1200, to: 220, Q: 0.8, pan: -(o.pan || 0) });
      tone({ dur: 0.8, attack: 0.25, vol: 0.32 * a, f: 230, to: 105, type: 'sawtooth', pan: o.pan });
    },
    explosion(o) {
      const d = o.dist || 0, a = Math.max(0.05, atten(d, 180, 12000)) * cl(o.scale || 1, 0.4, 2);
      if (!admit('explosion', 0.12, 2, d < 900)) return;
      tone({ dur: 1.1, vol: Math.min(0.6, 0.5 * a), f: 85, to: 24, pan: o.pan });
      burst({ dur: 1.5, vol: Math.min(0.65, 0.55 * a), type: 'lowpass', f: d < 900 ? 1400 : 420, to: 70, Q: 0.7, pan: o.pan });
    },
    splash(o) {
      const a = Math.max(0.04, atten(o.dist || 0, 150, 9000)) * cl(o.scale || 1, 0.3, 2);
      if (!admit('splash', 0.15, 2, (o.dist || 0) < 600)) return;
      burst({ dur: 1.2, attack: 0.05, vol: Math.min(0.5, 0.36 * a), f: 1600, to: 350, Q: 0.5, pan: o.pan });
      burst({ dur: 0.5, vol: Math.min(0.5, 0.4 * a), type: 'lowpass', f: 320, to: 80, pan: o.pan });
    },
    flakHeavy(o) {
      const a = atten(o.dist || 0, 90, 3000);
      if (a <= 0.005 || !admit('flakHeavy', 0.14, 2)) return;
      tone({ dur: 0.35, vol: 0.4 * a, f: 130, to: 40, pan: o.pan });
      burst({ dur: 0.55, vol: 0.5 * a, type: 'lowpass', f: 900, to: 110, pan: o.pan });
    },
    flakLight(o) {
      const a = atten(o.dist || 0, 120, 3500);
      if (a <= 0.01 || !admit('flakLight', 0.13, 1)) return;
      burst({ dur: 0.06, vol: 0.65 * a, f: 800 + 200 * rnd(), to: 300, Q: 1.4, pan: o.pan });
    },
    bomb() {
      if (!admit('bomb', 0.3, 3, true)) return;
      tone({ dur: 0.16, vol: 0.45, f: 190, to: 60, type: 'square' });
      burst({ dur: 0.12, vol: 0.36, type: 'lowpass', f: 900, to: 150 });
      burst({ dur: 0.7, attack: 0.08, delay: 0.08, vol: 0.14, f: 900, to: 350, Q: 1.5 });
    },
    torpedo() {
      if (!admit('torpedo', 0.3, 3, true)) return;
      tone({ dur: 0.24, vol: 0.5, f: 130, to: 42, type: 'square' });
      burst({ dur: 0.18, vol: 0.4, type: 'lowpass', f: 650, to: 110 });
      burst({ dur: 0.4, delay: 0.16, vol: 0.18, f: 420, to: 170, Q: 1.2 });
    },
    radio() {
      if (!admit('radio', 0.4, 3)) return;
      burst({ dur: 0.07, vol: 0.2, f: 2400, Q: 2, bus: 'ui' });
      tone({ dur: 0.06, delay: 0.05, vol: 0.18, f: 1250, type: 'square', bus: 'ui' });
      tone({ dur: 0.07, delay: 0.13, vol: 0.16, f: 940, type: 'square', bus: 'ui' });
    },
  };
  function play(kind, opt) {
    if (!ctx || !enabled || !KINDS[kind]) return;
    try { KINDS[kind](opt || {}); } catch (e) { /* 소리 하나를 건너뛴다 */ }
  }

  // ---------- 월드 읽기 ----------
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  function panOf(pos, f) {
    if (!f.camR) return 0;
    const dx = pos[0] - f.cam[0], dy = pos[1] - f.cam[1], dz = pos[2] - f.cam[2], d = Math.hypot(dx, dy, dz) || 1;
    return cl((dx * f.camR[0] + dy * f.camR[1] + dz * f.camR[2]) / d, -1, 1) * 0.8;
  }
  const sum = (a) => (a ? a.reduce((s, x) => s + x, 0) : 0);
  const blastPos = (b) => (b.ship && typeof ww2MidwayBlastPos === 'function' ? ww2MidwayBlastPos(b) : b.pos);
  const down = (p) => !p.alive && p.pos[1] <= 1.5;
  function watchMe(me) {
    track.me = me; track.ammo = me.ammo ? me.ammo.slice() : []; track.turret = sum(me.turretAmmo);
    track.hitT = me.hitT; track.ordnance = !!me.ordnance;
  }
  // 새 월드: 이미 있는 것들은 소리 없이 '본 것'으로 친다
  function prime(world, me) {
    const seen = new WeakSet(), mw = world.midway;
    const mark = (list) => { for (const x of list || []) seen.add(x); };
    mark(world.bullets); mark(world.blasts); mark(world.splashes);
    if (mw) { mark(mw.blasts); mark(mw.flak); for (const t of mw.torpedoes || []) if (t.running) seen.add(t); }
    for (const p of world.planes) if (down(p)) seen.add(p);
    track = { world, seen, near: new WeakMap(), msg: null, shake: 0 };
    watchMe(me);
  }
  function fresh(list, fn) {
    for (const x of list || []) if (!track.seen.has(x)) { track.seen.add(x); fn(x); }
  }
  function gunKind(g) {
    return g.shell ? 'cannon' : g.dmg >= 4 ? 'mg50' : 'mg303';
  }

  function events(f, audible) {
    const { world, me } = f, mw = world.midway;
    const out = audible ? play : () => {};
    const at = (pos, extra) => Object.assign({ dist: dist(pos, f.cam), pan: panOf(pos, f) }, extra);
    if (track.me !== me) watchMe(me);
    // 내 기총 · 후방 총좌: 남은 탄이 줄었으면 쐈다
    if (me.ammo) me.ammo.forEach((n, i) => { if (n < track.ammo[i]) out(gunKind(me.spec.guns[i])); track.ammo[i] = n; });
    const turret = sum(me.turretAmmo);
    if (turret < track.turret) out('rear');
    track.turret = turret;
    if (me.hitT != null && me.hitT !== track.hitT) out('hit');
    track.hitT = me.hitT;
    if (track.ordnance && !me.ordnance && me.alive) out(me.spec.ordnance && me.spec.ordnance.type === 'torpedo' ? 'torpedo' : 'bomb');
    track.ordnance = !!me.ordnance;
    // 남의 총: 가장 가까운 것 하나만
    let shot = null, sd = Infinity;
    fresh(world.bullets, (b) => {
      if (b.owner === me) return;
      const d = dist(b.pos, f.cam);
      if (d < sd) { sd = d; shot = b; }
    });
    if (shot) out('enemyGun', at(shot.pos));
    fresh(world.blasts, (b) => out('explosion', at(b.pos, { scale: 0.8 })));
    fresh(world.splashes, (s) => out('splash', at(s.pos)));
    if (mw) {
      fresh(mw.blasts, (b) => { const p = blastPos(b); out(b.water ? 'splash' : 'explosion', at(p, { scale: b.scale })); });
      fresh(mw.flak, (k) => out(k.kind === 'heavy' ? 'flakHeavy' : 'flakLight', at(k.kind === 'heavy' || !k.from ? k.pos : k.from)));
      for (const t of mw.torpedoes || []) if (t.running && !track.seen.has(t)) { track.seen.add(t); out('splash', at(t.pos, { scale: 0.5 })); }
    }
    // 바다나 땅에 닿은 기체 (TBD 의 수면 충돌은 위의 midway 폭발이 이미 낸다)
    for (const p of world.planes) {
      if (!down(p) || track.seen.has(p)) continue;
      track.seen.add(p);
      if (p.mwImpactT != null) continue;
      const land = !mw && typeof ww2Ground === 'function' && ww2Ground(p.pos[0], p.pos[2]) === 'land';
      out(land ? 'explosion' : 'splash', at(p.pos, { scale: 0.9 }));
    }
    // 스쳐 지나가기: 가까워지다가 멀어지는 순간
    for (const p of world.planes) {
      if (p === me || !p.alive || p.gone) continue;
      const d = dist(p.pos, f.cam), s = track.near.get(p);
      if (!s) { track.near.set(p, { d, closing: false }); continue; }
      if (d < s.d - 0.01) s.closing = true;
      else if (d > s.d + 0.01) {
        if (s.closing && s.d < 140 && !f.inCinema && dist(p.vel, me.vel) > 45) out('flyby', at(p.pos, { dist: s.d }));
        s.closing = false;
      }
      s.d = d;
    }
    const msg = f.msgs && f.msgs[0];
    if (msg && msg !== track.msg) out('radio');
    track.msg = msg || null;
  }

  const radial = (p) => p.spec.engine.liquidCooled === false || p.key === 'do17z';
  const twin = (p) => p.hp.engineL != null;
  // v: engineVoice, p: 기체, level: 거리까지 반영한 음량(0~1), bend: 도플러 배율
  function driveEngine(v, p, level, bend, pan) {
    let health = 0;
    if (p && p.alive && p.fuel > 0) health = cl(typeof ww2EngineFactor === 'function' ? ww2EngineFactor(p) : 1, 0, 1);
    if (health <= 0) { v.level = 0; ramp(v.out.gain, 0, 0.25); return; }
    const thr = cl(p.throttle, 0, 1), rad = radial(p), two = twin(p), ias = p.ias || 0;
    // 상한 엔진은 회전이 처지고 불규칙하게 털털거린다
    track.shake = health < 0.95 ? rnd() * (1 - health) : 0;
    const f = ((rad ? 58 : 82) + thr * (rad ? 68 : 104) + Math.min(ias, 220) * 0.12) * bend * (1 - 0.25 * (1 - health)) * (1 - 0.2 * track.shake);
    v.freq = f;
    v.level = level * (0.2 + 0.2 * thr) * (1 - 0.6 * track.shake);
    ramp(v.a.frequency, f, 0.07);
    ramp(v.b.frequency, two ? f * 1.035 : f * (rad ? 1.007 : 2.01), 0.07);   // 쌍발은 두 엔진의 맥놀이
    ramp(v.sub.frequency, f * 0.5, 0.07);
    ramp(v.bG.gain, two ? 0.4 : rad ? 0.25 : 0.14, 0.1);
    ramp(v.subG.gain, rad ? 0.5 : 0.2, 0.1);
    ramp(v.tone.frequency, (rad ? 520 : 950) + thr * (rad ? 500 : 900), 0.1);
    ramp(v.nf.frequency, (rad ? 190 : 330) + thr * 160, 0.1);
    ramp(v.depth.gain, rad ? 0.48 : 0.22, 0.1);
    ramp(v.lfo.frequency, f * (rad ? 0.22 : 0.34), 0.07);
    ramp(v.out.gain, v.level, health < 0.95 ? 0.02 : 0.08);
    if (v.pan) ramp(v.pan, pan || 0, 0.08);
  }

  function drive(f) {
    const { world, me } = f, flying = me.alive && !world.playerOut && !f.inCinema;
    driveEngine(loops.own, me.alive && !world.playerOut ? me : null, 1, 1, 0);
    let near = null, nd = 900;
    for (const p of world.planes) {
      if ((p === me && !world.playerOut) || !p.alive || p.gone) continue;
      const d = dist(p.pos, f.cam);
      if (d < nd) { nd = d; near = p; }
    }
    if (near) {
      let closing = 0;
      if (flying && nd > 1) for (let i = 0; i < 3; i++) closing += (near.vel[i] - me.vel[i]) * (f.cam[i] - near.pos[i]) / nd;
      driveEngine(loops.other, near, (1 - nd / 900) ** 2 * 0.9, cl(1 + closing / 340, 0.75, 1.3), panOf(near.pos, f));
    } else driveEngine(loops.other, null, 0, 1, 0);
    const W = loops.wind, ias = flying && !me.onGround ? me.ias || 0 : 0, brake = cl(me.diveBrakeExt || 0, 0, 1);
    W.level = 0.4 * cl(ias / 160, 0, 1.2) ** 2;
    W.brakeLevel = 0.5 * brake * cl(ias / 120, 0, 1.2);
    ramp(W.f.frequency, 260 + ias * 6, 0.12);
    ramp(W.out.gain, W.level, 0.12);
    ramp(W.brake.gain, W.brakeLevel, 0.1);
    ramp(W.lfo.frequency, 13 + ias * 0.08, 0.2);
  }

  function setMaster(v, muffle) {
    const freq = 20000 * Math.pow(320 / 20000, cl(muffle, 0, 1));
    masterTarget = v; muffleTarget = freq;
    ramp(master.gain, v, v === 0 ? 0.015 : 0.06);
    ramp(muffleF.frequency, freq, 0.08);
  }
  function silence() {
    if (!ctx) return;
    try { setMaster(0, 0); } catch (e) { /* 닫힌 컨텍스트 */ }
  }

  function update(f) {
    if (!ctx) return;
    try {
      const world = f && f.world;
      if (!world || !f.me) { track = null; silence(); return; }
      if (!track || track.world !== world) prime(world, f.me);
      const cine = f.cinema || { muffle: 0, gain: 1 };
      const on = enabled && !!f.active && !(typeof document !== 'undefined' && document.hidden);
      setMaster(on ? MASTER * cl(cine.gain, 0, 1) : 0, cine.muffle);
      events(f, on && cine.gain > 0.01);
      if (on) drive(f);
    } catch (e) { silence(); }
  }

  function setEnabled(v) {
    enabled = !!v;
    try { window.localStorage.setItem('ww2Sound', enabled ? '1' : '0'); } catch (e) { /* 저장 불가 */ }
    if (!enabled) silence();
    else if (unlocked) unlock();
  }

  window.WW2Sound = {
    unlock, update, silence, setEnabled, play,
    get enabled() { return enabled; },
    attach(c) { failed = false; unlocked = true; build(c); },
    stats() {
      return {
        context: !!ctx, master: masterTarget, muffleHz: muffleTarget, voices: ctx ? liveVoices() : 0, peakVoices, played: Object.assign({}, played),
        own: loops ? loops.own.level : 0, ownFreq: loops ? loops.own.freq : 0, other: loops ? loops.other.level : 0, otherFreq: loops ? loops.other.freq : 0,
        wind: loops ? loops.wind.level : 0, brake: loops ? loops.wind.brakeLevel : 0,
      };
    },
  };

  if (window.addEventListener) {
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('mousedown', unlock, true);
    window.addEventListener('keydown', unlock, true);
  }
  // 탭을 숨기면 rAF 가 멈추므로 여기서 직접 멈춘다
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => {
      if (!ctx) return;
      try {
        if (document.hidden) { silence(); if (ctx.suspend) { const r = ctx.suspend(); if (r && r.catch) r.catch(() => {}); } }
        else if (enabled) resume();
      } catch (e) { /* 무시 */ }
    });
  }
})();
