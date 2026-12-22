// [sfx.js] The Unsung Ace — 하이브리드 프로시저럴 전투기 사운드 엔진 (Web Audio API + 샘플 자동 폴백)
(function initSfxModule() {
  const SAMPLE_CACHE = new Map(); // name -> AudioBuffer | 'MISS' | 'LOADING'
  let ctx = null;
  let masterComp = null;
  let masterGain = null;
  let busEngine = null;
  let busWeapon = null;
  let busRwr = null;
  let noiseBuf = null;
  let unlocked = false;

  // 지속 비행 사운드 노드 (엔진 터빈 + 애프터버너 로어 + 공력 버핏 + IR 시커 그로울)
  let loopsInit = false;
  let engFilter = null;
  let engTurbOsc = null;
  let engTurbGain = null;
  let engAbNoise = null;
  let engAbFilter = null;
  let engAbGain = null;
  let buffetNoise = null;
  let buffetFilter = null;
  let buffetGain = null;
  let irOsc = null;
  let irModOsc = null;
  let irModGain = null;
  let irGain = null;

  let lastGunMs = 0;
  let rwrPulseAcc = 0;
  let emergAcc = 0;

  function clampV(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function getVolSettings() {
    const us = (typeof window !== 'undefined' && window.USER_SETTINGS) || {};
    const muted = !!us.sfxMuted;
    const master = muted ? 0 : (us.sfxVol != null ? clampV(Number(us.sfxVol), 0, 1) : 0.72);
    return {
      master,
      engine: us.sfxEngineVol != null ? clampV(Number(us.sfxEngineVol), 0, 1) : 0.65,
      weapon: us.sfxWeaponVol != null ? clampV(Number(us.sfxWeaponVol), 0, 1) : 0.85,
      rwr: us.sfxRwrVol != null ? clampV(Number(us.sfxRwrVol), 0, 1) : 0.75,
    };
  }

  function ensureContext() {
    if (ctx) {
      if (ctx.state === 'suspended') {
        try { ctx.resume(); } catch (_) {}
      }
      return ctx;
    }
    const AC = (typeof window !== 'undefined') && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    try {
      ctx = new AC();
      masterComp = ctx.createDynamicsCompressor();
      masterComp.threshold.value = -14;
      masterComp.knee.value = 18;
      masterComp.ratio.value = 6;
      masterComp.attack.value = 0.004;
      masterComp.release.value = 0.16;

      masterGain = ctx.createGain();
      busEngine = ctx.createGain();
      busWeapon = ctx.createGain();
      busRwr = ctx.createGain();

      busEngine.connect(masterComp);
      busWeapon.connect(masterComp);
      busRwr.connect(masterComp);
      masterComp.connect(masterGain);
      masterGain.connect(ctx.destination);

      // 2초 길이 화이트/핑크 노이즈 공용 버퍼 생성
      const len = ctx.sampleRate * 2;
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + w * 0.029;
        b1 = 0.985 * b1 + w * 0.032;
        b2 = 0.950 * b2 + w * 0.048;
        data[i] = clampV((b0 + b1 + b2 + w * 0.18) * 1.6, -1, 1);
      }
      applyBusVolumes();
      return ctx;
    } catch (_) {
      return null;
    }
  }

  function applyBusVolumes() {
    if (!ctx || !masterGain) return;
    const v = getVolSettings();
    const now = ctx.currentTime;
    masterGain.gain.setTargetAtTime(v.master, now, 0.03);
    busEngine.gain.setTargetAtTime(v.engine, now, 0.04);
    busWeapon.gain.setTargetAtTime(v.weapon, now, 0.03);
    busRwr.gain.setTargetAtTime(v.rwr, now, 0.03);
  }

  function initLoops() {
    if (loopsInit || !ensureContext() || !noiseBuf) return;
    loopsInit = true;
    try {
      // 콕핏/외부 시점 공용 엔진 로우패스 필터
      engFilter = ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 2800;
      engFilter.connect(busEngine);

      // 1) 제트 터빈 하울링
      engTurbOsc = ctx.createOscillator();
      engTurbOsc.type = 'sawtooth';
      engTurbOsc.frequency.value = 140;
      const turbBp = ctx.createBiquadFilter();
      turbBp.type = 'bandpass';
      turbBp.frequency.value = 420;
      turbBp.Q.value = 2.2;
      engTurbGain = ctx.createGain();
      engTurbGain.gain.value = 0;
      engTurbOsc.connect(turbBp);
      turbBp.connect(engTurbGain);
      engTurbGain.connect(engFilter);
      engTurbOsc.start();

      // 2) 제트 배기/애프터버너 로어
      engAbNoise = ctx.createBufferSource();
      engAbNoise.buffer = noiseBuf;
      engAbNoise.loop = true;
      engAbFilter = ctx.createBiquadFilter();
      engAbFilter.type = 'lowpass';
      engAbFilter.frequency.value = 320;
      engAbGain = ctx.createGain();
      engAbGain.gain.value = 0;
      engAbNoise.connect(engAbFilter);
      engAbFilter.connect(engAbGain);
      engAbGain.connect(engFilter);
      engAbNoise.start();

      // 3) 고G / PSM / 에어브레이크 공력 버핏
      buffetNoise = ctx.createBufferSource();
      buffetNoise.buffer = noiseBuf;
      buffetNoise.loop = true;
      buffetFilter = ctx.createBiquadFilter();
      buffetFilter.type = 'bandpass';
      buffetFilter.frequency.value = 180;
      buffetFilter.Q.value = 1.1;
      buffetGain = ctx.createGain();
      buffetGain.gain.value = 0;
      buffetNoise.connect(buffetFilter);
      buffetFilter.connect(buffetGain);
      buffetGain.connect(busEngine);
      buffetNoise.start();

      // 4) AIM-9 / R-73 IR 시커 그로울 (탐색: 낮은 그로울 / 락온: 높은 락온 톤)
      irOsc = ctx.createOscillator();
      irOsc.type = 'sawtooth';
      irOsc.frequency.value = 320;
      irModOsc = ctx.createOscillator();
      irModOsc.type = 'sine';
      irModOsc.frequency.value = 24;
      irModGain = ctx.createGain();
      irModGain.gain.value = 28;
      irModOsc.connect(irModGain);
      irModGain.connect(irOsc.frequency);
      const irBp = ctx.createBiquadFilter();
      irBp.type = 'bandpass';
      irBp.frequency.value = 880;
      irBp.Q.value = 1.8;
      irGain = ctx.createGain();
      irGain.gain.value = 0;
      irOsc.connect(irBp);
      irBp.connect(irGain);
      irGain.connect(busRwr);
      irOsc.start();
      irModOsc.start();
    } catch (_) {
      loopsInit = false;
    }
  }

  function silenceLoops() {
    if (!ctx || !loopsInit) return;
    const now = ctx.currentTime;
    try {
      if (engTurbGain) engTurbGain.gain.setTargetAtTime(0, now, 0.06);
      if (engAbGain) engAbGain.gain.setTargetAtTime(0, now, 0.06);
      if (buffetGain) buffetGain.gain.setTargetAtTime(0, now, 0.06);
      if (irGain) irGain.gain.setTargetAtTime(0, now, 0.04);
    } catch (_) {}
  }

  function playTone(freq, dur, vol, type, bus, freqEnd) {
    if (!unlocked || !ensureContext()) return;
    const now = ctx.currentTime;
    try {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(Math.max(20, freq), now);
      if (freqEnd != null) {
        o.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + dur);
      }
      g.gain.setValueAtTime(Math.max(0.0001, vol), now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      o.connect(g);
      g.connect(bus || busWeapon);
      o.start(now);
      o.stop(now + dur + 0.02);
    } catch (_) {}
  }

  function playNoiseBurst(dur, vol, filterType, freqStart, freqEnd, Q, bus) {
    if (!unlocked || !ensureContext() || !noiseBuf) return;
    const now = ctx.currentTime;
    try {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const flt = ctx.createBiquadFilter();
      flt.type = filterType || 'bandpass';
      flt.frequency.setValueAtTime(Math.max(30, freqStart), now);
      if (freqEnd != null) {
        flt.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), now + dur);
      }
      if (Q != null) flt.Q.value = Q;
      const g = ctx.createGain();
      g.gain.setValueAtTime(Math.max(0.0001, vol), now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(flt);
      flt.connect(g);
      g.connect(bus || busWeapon);
      src.start(now, Math.random() * 0.8, dur + 0.04);
    } catch (_) {}
  }

  // 하이브리드 샘플 우선 재생 (public/assets/sfx/<name>.ogg 존재 시 우선 재생, 없으면 즉시 프로시저럴 폴백)
  function tryPlaySample(name, vol, bus) {
    if (!unlocked || !ensureContext()) return false;
    const cached = SAMPLE_CACHE.get(name);
    if (cached === 'MISS' || cached === 'LOADING') return false;
    if (cached) {
      try {
        const src = ctx.createBufferSource();
        src.buffer = cached;
        const g = ctx.createGain();
        g.gain.value = vol != null ? vol : 0.7;
        src.connect(g);
        g.connect(bus || busWeapon);
        src.start();
        return true;
      } catch (_) { return false; }
    }
    SAMPLE_CACHE.set(name, 'LOADING');
    if (typeof fetch === 'function') {
      fetch(`assets/sfx/${name}.ogg`)
        .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject()))
        .then((ab) => ctx.decodeAudioData(ab))
        .then((buf) => SAMPLE_CACHE.set(name, buf))
        .catch(() => SAMPLE_CACHE.set(name, 'MISS'));
    } else {
      SAMPLE_CACHE.set(name, 'MISS');
    }
    return false;
  }

  const SFX = {
    unlock() {
      unlocked = true;
      ensureContext();
      initLoops();
    },

    silenceLoops,

    updateFlight(W, P, viewMode, dt) {
      if (!unlocked || !W || !P || !P.alive) {
        silenceLoops();
        return;
      }
      if (!ensureContext()) return;
      if (!loopsInit) initLoops();
      if (!loopsInit) return;
      applyBusVolumes();

      const now = ctx.currentTime;
      const isCockpit = viewMode === 'cockpit';
      const spd = (P.vel && typeof V !== 'undefined') ? V.len(P.vel) : 200;
      const sSpd = (typeof soundSpd === 'function' && P.pos) ? soundSpd(P.pos[1]) : 330;
      const mach = spd / Math.max(250, sSpd);
      const thr = clampV(P.thr != null ? P.thr : 0.5, 0, 1);
      const ab = thr > 0.84 ? (thr - 0.84) / 0.16 : 0;

      // 콕핏 내부는 먹먹하고 묵직한 로우패스 필터, 외부는 선명한 제트 배기음
      engFilter.frequency.setTargetAtTime(isCockpit ? 980 : 4100, now, 0.08);
      engTurbOsc.frequency.setTargetAtTime(115 + thr * 195 + mach * 65, now, 0.06);
      engTurbGain.gain.setTargetAtTime(0.025 + thr * 0.055, now, 0.06);

      engAbFilter.frequency.setTargetAtTime(240 + thr * 420 + ab * 680, now, 0.06);
      engAbGain.gain.setTargetAtTime(0.04 + thr * 0.08 + ab * 0.16, now, 0.06);

      // 고G 선회 / PSM / VIFF / 에어브레이크 공력 버핏
      const gLoad = Math.abs(P.gLoad || 1);
      const inCounter = !!(W.mpDfmThreat && W.mpDfmThreat.exec && W.mpDfmThreat.exec.t > 0);
      const highAoA = !!(P.cobra || P.aoaLimiterOff || (P.viffAngle && P.viffAngle > 15) || inCounter);
      const buffetInt = clampV(Math.max(0, (gLoad - 3.5) / 6.5) + (highAoA ? 0.65 : 0) + (P.airbrake ? 0.35 : 0), 0, 1);
      buffetFilter.frequency.setTargetAtTime(140 + buffetInt * 320 + mach * 90, now, 0.06);
      buffetGain.gain.setTargetAtTime(buffetInt * (isCockpit ? 0.16 : 0.11), now, 0.05);

      // IR 시커 그로울 (슬롯 1 IR 미사일 선택 시)
      const isIrSelected = P.wsel === 1 && ((P.st && (P.st.aim9 || 0) > 0));
      if (isIrSelected) {
        const locked = !!(P.irLock || P.seekLock || (P.irLockT && P.irLockT > 0.35));
        irOsc.frequency.setTargetAtTime(locked ? 960 : 325, now, 0.03);
        irModOsc.frequency.setTargetAtTime(locked ? 55 : 22, now, 0.03);
        irModGain.gain.setTargetAtTime(locked ? 16 : 36, now, 0.03);
        irGain.gain.setTargetAtTime(locked ? 0.048 : 0.022, now, 0.04);
      } else {
        irGain.gain.setTargetAtTime(0, now, 0.04);
      }

      // RWR / HOJ 위협 경보 펄스 (서방 vs 동방 SPO-15 음색 차별화)
      const isEast = !!(P.ac && (P.ac.rwrType === 'spo15' || P.ac.bloc === 'east' || /^(su|mig|j\d|jh|q5|yak|tu|h6|h20|pak)/i.test(P.ac.key || '')));
      rwrPulseAcc -= dt;
      if (W.playerHojThreat) {
        if (rwrPulseAcc <= 0) {
          rwrPulseAcc = 0.22;
          playTone(1380, 0.07, 0.065, 'square', busRwr, 920);
        }
      } else {
        // 적 미사일 위협 / STT 락온 탐색
        let minMslTti = Infinity;
        for (const m of (W.missiles || [])) {
          if (!m.alive || m.lost || m.hpmAttached || m.tgt !== P) continue;
          const dm = (typeof V !== 'undefined') ? V.dist(m.pos, P.pos) : 5000;
          const ms = (typeof V !== 'undefined') ? Math.max(150, V.len(m.vel || [0, 0, 300])) : 400;
          minMslTti = Math.min(minMslTti, dm / ms);
        }
        if (minMslTti < 25) {
          if (rwrPulseAcc <= 0) {
            rwrPulseAcc = clampV(0.11 + (minMslTti / 25) * 0.32, 0.11, 0.42);
            if (isEast) playTone(840, 0.065, 0.055, 'sawtooth', busRwr);
            else playTone(1680, 0.055, 0.05, 'triangle', busRwr, 1420);
          }
        }
      }

      // 기체 비상 경보 (저고도 PULL UP / 화재 / 실속)
      emergAcc -= dt;
      if (emergAcc <= 0) {
        const agl = P.pos ? (P.pos[1] - (typeof terrainH === 'function' ? terrainH(P.pos[0], P.pos[2]) : 0)) : 999;
        const hasFire = !!(P.subsys && P.subsys.fires && Object.keys(P.subsys.fires).length > 0);
        const pullUp = !P.onGround && agl < 160 && P.vel && P.vel[1] < -26;
        if (pullUp) {
          emergAcc = 0.42;
          playTone(720, 0.12, 0.07, 'sawtooth', busRwr, 1180);
        } else if (hasFire) {
          emergAcc = 0.85;
          playTone(540, 0.14, 0.06, 'square', busRwr, 420);
        }
      }
    },

    playSonicBoom(isCockpit) {
      if (tryPlaySample('sonic_boom', 0.85, busWeapon)) return;
      // 이중 쿵(Double-Thump) 음속 폭음: 초저역 압력파 + 고주파 충격파 크랙
      playTone(78, 0.42, isCockpit ? 0.24 : 0.34, 'sine', busWeapon, 22);
      playNoiseBurst(0.32, isCockpit ? 0.22 : 0.36, 'lowpass', 950, 110, 0.8, busWeapon);
      setTimeout(() => {
        playTone(62, 0.30, isCockpit ? 0.16 : 0.24, 'sine', busWeapon, 20);
      }, 65);
    },

    playGun(caliberMm, isPlsl) {
      const nowMs = performance.now();
      const minGap = isPlsl ? 75 : (caliberMm >= 27 ? 62 : 42);
      if (nowMs - lastGunMs < minGap) return;
      lastGunMs = nowMs;
      if (isPlsl) {
        playTone(1420, 0.07, 0.08, 'sawtooth', busWeapon, 340);
        return;
      }
      if (caliberMm >= 27) {
        // 30mm GAU-8 / GSh-30: 묵직한 저역 연사 펀치
        playTone(125, 0.055, 0.14, 'triangle', busWeapon, 48);
        playNoiseBurst(0.055, 0.14, 'bandpass', 620, 220, 1.0, busWeapon);
      } else {
        // 20mm M61 발칸: 고속 전기톱 브르르르 음색
        playTone(195, 0.036, 0.09, 'sawtooth', busWeapon, 95);
        playNoiseBurst(0.036, 0.10, 'bandpass', 1150, 480, 1.3, busWeapon);
      }
    },

    playMissileLaunch(isBig) {
      if (tryPlaySample('missile_launch', 0.75, busWeapon)) return;
      playTone(isBig ? 120 : 185, 0.12, 0.14, 'triangle', busWeapon, 45);
      playNoiseBurst(isBig ? 0.55 : 0.38, isBig ? 0.22 : 0.16, 'bandpass', 520, 2100, 1.2, busWeapon);
    },

    playExplosion(distM, big) {
      if (tryPlaySample('explosion', clampV(1 - (distM || 0) / 14000, 0.1, 0.85), busWeapon)) return;
      const atten = clampV(1 - (distM || 0) / (big ? 22000 : 12000), 0.06, 1.0);
      const dur = (big ? 0.95 : 0.52) * (0.7 + 0.3 * atten);
      playTone(big ? 75 : 105, dur, (big ? 0.30 : 0.18) * atten, 'sine', busWeapon, 20);
      playNoiseBurst(dur, (big ? 0.32 : 0.20) * atten, 'lowpass', big ? 680 : 950, 85, 0.7, busWeapon);
    },

    playHitConfirm(isKill) {
      if (isKill) {
        playTone(1180, 0.08, 0.09, 'triangle', busRwr, 1580);
        setTimeout(() => playTone(1640, 0.12, 0.09, 'triangle', busRwr, 1980), 65);
      } else {
        playTone(1520, 0.032, 0.055, 'triangle', busRwr, 1280);
      }
    },

    playPsmCounter(isPsm) {
      playTone(isPsm ? 95 : 145, 0.24, isPsm ? 0.24 : 0.15, 'sine', busWeapon, 28);
      playNoiseBurst(isPsm ? 0.42 : 0.26, isPsm ? 0.24 : 0.14, 'bandpass', 900, 240, 0.9, busWeapon);
      setTimeout(() => playTone(1040, 0.11, 0.08, 'triangle', busRwr, 1480), 110);
    },

    playAsmGate(gateNum) {
      const f = 560 + (gateNum || 1) * 115;
      playTone(f, 0.10, 0.08, 'triangle', busRwr, f * 1.18);
      playNoiseBurst(0.22, 0.10, 'bandpass', 420, 1400, 1.4, busWeapon);
    },

    playRedLock() {
      playTone(1180, 0.07, 0.085, 'square', busRwr);
      setTimeout(() => playTone(1560, 0.12, 0.09, 'triangle', busRwr), 55);
    },
  };

  if (typeof window !== 'undefined') {
    window.SFX = SFX;
    const onFirstGesture = () => {
      SFX.unlock();
      window.removeEventListener('pointerdown', onFirstGesture, true);
      window.removeEventListener('keydown', onFirstGesture, true);
    };
    window.addEventListener('pointerdown', onFirstGesture, true);
    window.addEventListener('keydown', onFirstGesture, true);
  }
})();
