#!/usr/bin/env node
// 2차대전 모드 검사: 비행 모델 성능이 기준값 근처인지, 스핀·음의 G·토크·기총·AI 와 임무(폭격·이착륙·재보급·탈출·교체)가 동작하는지 DOM 없이 확인한다.
// 단독 실행: node scripts/ww2_check.cjs  (-v 로 측정값 출력). scripts/audit.cjs 도 불러 쓴다.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const GAME = path.join(__dirname, '..', 'public', 'game');
const FILES = ['math.js', 'ww2/data.js', 'ww2/fm.js', 'ww2/guns.js', 'ww2/ai.js', 'ww2/mission.js', 'ww2/midway.js', 'ww2/deck.js', 'ww2/campaign.js', 'ww2/models.js'];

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
  // 공격기(attacker: true, 예 SBD-3)는 전투기가 아니다: AI 공중전 · 급강하 이탈 · 선회 공방 · 비상 출력 시험의 대상에서 빼고 아래 ATTACKERS 전용 검사로 본다
  const FIGHTERS = Object.keys(WW2_AIRCRAFT).filter((k) => !WW2_AIRCRAFT[k].bomber && !WW2_AIRCRAFT[k].attacker);
  const ATTACKERS = Object.keys(WW2_AIRCRAFT).filter((k) => WW2_AIRCRAFT[k].attacker);
  // 쌍발 전투기는 hp.engine 대신 hp.engineL / engineR 을 쓴다. 엔진 상태를 보는 검사는 아래 도우미로 둘 다 다룬다
  const isTwin = (k) => !!WW2_AIRCRAFT[k].hp && WW2_AIRCRAFT[k].hp.engineL != null;
  const engParts = (k) => (isTwin(k) ? ['engineL', 'engineR'] : ['engine']);
  const engMax = (k, part) => (WW2_AIRCRAFT[k].hp || WW2_FIGHTER_HP)[part];
  const engAlive = (p) => engParts(p.key).some((part) => p.hp[part] > 0);
  const engFull = (p) => engParts(p.key).every((part) => p.hp[part] === engMax(p.key, part));
  const wepRef = (k) => k === 'bf109e' || k === 'bf110c4';   // 기준값: Spitfire 정격, Bf 109 · Bf 110 비상 출력
  for (const key of FIGHTERS) {
    const out = res[key] = {};
    for (const [name, alt] of [['sl', 100], ['high', 5000]]) {
      const p = ww2NewPlane(key, [0, alt, 0], 0, 120, { assist: { rudder: true } });
      p.throttle = 1; p.wep = wepRef(key); p.wepLeft = 1e9;
      for (let i = 0; i < 60 * 200; i++) { level(p, alt); ww2StepPlane(p, DT); }
      out[name] = V.len(p.vel) * 3.6;
      out[name + 'Temp'] = p.temp;
      ok(p.alive && Math.abs(p.pos[1] - alt) < 120, key + ' level flight lost ' + name + ' ' + p.pos[1].toFixed(0));
    }
    {   // 상승률: 상승 속도를 지키며 30초
      const p = ww2NewPlane(key, [0, 1000, 0], 0, 75, { assist: { rudder: true } });
      p.throttle = 1; p.wep = wepRef(key); p.wepLeft = 1e9;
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
  for (const key of FIGHTERS) {
    const foeKey = WW2_AIRCRAFT[key].side === 'raf' ? 'bf109e' : 'spit1';   // 같은 편은 맞지 않는다: RAF 기는 Bf 109 를, Bf 110 은 Spitfire 를 쏜다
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
  // 급강하 회복: 쫓기는 Bf 109 의 이탈 급강하(chase)와 낮은 표적을 향한 급강하(low) 에서 땅에 박지 않는다
  {
    let bad = [], dives = 0, runs = 0;
    for (const kind of ['chase', 'low']) for (const alt of [5000, 3000, 2000]) for (const spd of [125, 145, 165]) for (let seed = 1; seed <= 3; seed++) {
      const w = ww2NewWorld(seed);
      const a = ww2NewPlane('bf109e', [0, alt, 0], 0, spd, { assist: { rudder: true, radiator: true } });
      const b = ww2NewPlane('spit1', kind === 'chase' ? [0, alt, -400] : [0, 150, 600 + seed * 40], 0, kind === 'chase' ? spd : 110, { assist: { rudder: true, radiator: true } });
      a.skill = b.skill = ['rookie', 'regular', 'ace'][seed - 1];
      for (const p of [a, b]) { p.rand = w.rand; w.planes.push(p); }
      let sink = 0;
      for (let i = 0; i < 60 * 60 && a.alive; i++) {
        ww2AiStep(w, a, b, DT); ww2StepPlane(a, DT);
        if (kind === 'low') b.pos[2] += 110 * DT;   // 낮게 직진하는 표적
        else if (b.alive) { ww2AiStep(w, b, a, DT); ww2StepPlane(b, DT); }
        sink = Math.max(sink, -a.vel[1]);
      }
      runs++;
      if (sink > 100) dives++;
      if (!a.alive || (kind === 'chase' && !b.alive)) bad.push([kind, alt, spd, seed, a.deadBy || b.deadBy].join(' '));
    }
    res.dive = { runs, dives, crashed: bad.length };
    ok(bad.length === 0, 'dive recovery: nobody may hit the ground: ' + bad.slice(0, 5).join(' / '));
    ok(dives > runs / 2, 'dive recovery: the Bf 109 must still dive away hard: ' + dives + '/' + runs);
  }
  {   // 순항 중의 나선 강하(뒤집혀 낮은 지점을 향할 때)도 빠져나온다
    const p = ww2NewPlane('bf109e', [0, 1200, 0], 0, 120, { assist: { rudder: true, radiator: true } });
    let low = p.pos[1];
    for (let i = 0; i < 60 * 60 && p.alive; i++) { ww2Cruise(p, [400, 200, -600]); ww2StepPlane(p, DT); low = Math.min(low, p.pos[1]); }
    ok(p.alive && low > 50, 'cruise must not spiral into the ground: ' + p.deadBy + ' ' + low.toFixed(0));
  }

  // ---------- 임무: 7월 10일 선단 방어 ----------
  const mission = (opts, seed) => ww2NewMission(Object.assign({ mode: 'bob0710' }, opts), seed);
  const run = (w, sec, step) => { for (let i = 0; i < sec / DT && !w.over; i++) { if (step) step(); ww2MissionStep(w, DT, false); } };
  {   // 폭격기: 편대를 지켜 수평 비행하고, 가까운 적 전투기를 총좌로 쏜다
    const w = mission({}, 5);
    const bombers = w.planes.filter((p) => p.spec.bomber);
    ok(bombers.length === WW2_BOB0710.bombers && w.ships.length === WW2_BOB0710.ships, 'mission order of battle');
    for (const p of w.planes) if (p.side === 'raf') p.gone = true;
    w.playerOut = 'sim';
    run(w, 60);
    ok(bombers.every((p) => p.alive && Math.abs(p.pos[1] - p.offset[1] - WW2_BOB0710.alt) < 80 && Math.abs(V.len(p.vel) - WW2_BOB0710.speed) < 12), 'bombers must hold formation');
    const lead = bombers[0], e = ww2NewPlane('spit1', V.add(lead.pos, [0, 20, -200]), 0, 90);
    w.planes.push(e);
    const ammo = lead.turretAmmo.reduce((s, a) => s + a, 0);
    for (let i = 0; i < 120; i++) { e.pos = V.add(lead.pos, [0, 20, -200]); ww2FireTurrets(w, lead, DT); w.t += DT; ww2StepBullets(w, DT); }
    ok(lead.turretAmmo.reduce((s, a) => s + a, 0) < ammo, 'turrets must fire at a fighter behind');
  }
  {   // 요격기가 없으면 선단이 당하고 패배한다
    const w = mission({}, 7);
    for (const p of w.planes) if (p.side === 'raf') p.gone = true;
    w.playerOut = 'sim';
    run(w, 600);
    ok(w.over && w.result && w.result.grade === '패배' && w.result.stopped === 0, 'unopposed raid must be a defeat: ' + (w.result && JSON.stringify(w.result)));
    res.unopposed = w.result;
  }
  {   // 폭격 편대는 움직이는 선단을 따라가므로, 조준 오차가 없으면 모든 배에 폭탄이 닿는다
    const err = WW2_BOB0710.aimErr;
    WW2_BOB0710.aimErr = 0;
    const w = mission({}, 7);
    for (const p of w.planes) if (p.side === 'raf') p.gone = true;
    w.playerOut = 'sim';
    run(w, 600);
    WW2_BOB0710.aimErr = err;
    ok(w.result && w.result.sunk === w.ships.length, 'every bomber must reach its ship: sunk ' + (w.result && w.result.sunk));
  }
  {   // 폭격기는 명중 점수 27 이상이면 이탈한다. 내 탄 1점, 아군 탄 0.2점
    const beaten = (mine, mate) => {
      const w = mission({}, 5), b = w.planes.find((p) => p.spec.bomber), me = w.me, mateP = w.planes.find((p) => p.side === 'raf' && p !== me);
      for (let i = 0; i < mine; i++) ww2Damage(w, b, 'fuselage', 0, true, me);
      for (let i = 0; i < mate; i++) ww2Damage(w, b, 'fuselage', 0, true, mateP);
      ww2StepBob(w, DT);
      return b.aborted;
    };
    for (const [mine, mate, want] of [[26, 0, false], [27, 0, true], [40, 0, true], [0, 134, false], [0, 135, true], [26, 4, false], [26, 5, true], [20, 35, true]]) {
      ok(beaten(mine, mate) === want, 'bomber abort at my ' + mine + ' + mate ' + mate + ' hits must be ' + want);
    }
  }
  {   // 판정 경계
    for (const [sunk, stopped, want] of [[0, 0, '패배'], [0, 1, '승리'], [0, 2, '대승'], [1, 1, '승리'], [1, 3, '승리'], [1, 0, '패배'], [2, 6, '패배']]) {
      const w = mission({}, 5);
      w.ships.forEach((s, i) => { s.sunk = i < sunk; });
      w.planes.filter((p) => p.spec.bomber).forEach((b, i) => { b.aborted = i < stopped; });
      ok(ww2Result(w).grade === want, 'grade sunk ' + sunk + ' stopped ' + stopped + ' must be ' + want + ': ' + ww2Result(w).grade);
    }
  }
  {   // 엔진을 잃은 폭격기는 폭탄을 버리고 저지로 센다. 모두 저지하면 대승
    const w = mission({}, 9);
    w.planes.forEach((p) => { if (p.spec.bomber) p.hp.engineL = 0; });
    run(w, 30);
    ok(w.resolved && ww2Result(w).grade === '대승' && ww2Result(w).stopped === WW2_BOB0710.bombers && !w.over, 'all bombers aborted must resolve as 대승');
    ww2RequestEnd(w);
    ok(w.over && w.result.grade === '대승', 'mission can be ended after the raid is resolved');
  }
  {   // 지상 스크램블: 활주해서 이륙
    const w = mission({ ground: true }, 3), p = w.me;
    ok(p.onGround && ww2OnField(p), 'scramble starts on the field');
    ok(!ww2Bail(w), 'no bail out on the ground');
    run(w, 40, () => {
      p.throttle = 1;
      p.ctrl = { pitch: p.ias > 42 ? (p.ias > 65 ? 0.3 : 0.05) : 0, roll: clamp(-Math.atan2(-p.B.r[1], p.B.u[1]) * 2 - p.w.p * 0.4, -1, 1), yaw: 0 };
    });
    ok(p.alive && !p.onGround && p.pos[1] > 50, 'takeoff failed: ' + p.deadBy + ' alt ' + p.pos[1].toFixed(0));
  }
  {   // 착륙해 멈추면 재보급 · 수리
    const w = mission({}, 3), p = w.me;
    p.pos = [0, 80, WW2_FIELD.z + 1500]; p.vel = [0, -3, -48]; p.B = { r: [-1, 0, 0], u: [0, 1, 0], f: [0, 0, -1] };
    p.gear = true; p.flaps = true;
    run(w, 80, () => {
      if (p.onGround) { p.throttle = 0; p.brake = true; p.ctrl = { pitch: 0, roll: 0, yaw: 0 }; return; }
      const sink = p.pos[1] > 15 ? -3 : -1.2;
      p.throttle = clamp(p.throttle + (sink - p.vel[1]) * 0.15 * DT, 0, 1);
      p.ctrl = { pitch: p.ias < 46 ? clamp((sink - p.vel[1]) * 0.08, -0.2, 0.5) : 0, roll: clamp(-Math.atan2(-p.B.r[1], p.B.u[1]) * 2 - p.w.p * 0.4, -1, 1), yaw: 0 };
      if (p.pos[1] < 3) { p.ammo = [5]; p.hp.engine = 10; p.fuel = 40; }
    });
    ok(p.alive && p.onGround && ww2OnField(p), 'landing failed: ' + p.deadBy);
    ok(p.ammo[0] === 2400 && p.hp.engine === 30 && p.fuel > 270, 'rearm and repair: ' + p.ammo[0] + ' ' + p.hp.engine + ' ' + p.fuel.toFixed(0));
  }
  {   // 착륙장치 없이 닿으면 추락
    const w = mission({}, 3), p = w.me;
    p.pos = [0, 3, WW2_FIELD.z]; p.vel = [0, -4, -50];
    run(w, 3, () => { p.throttle = 0; });
    ok(!p.alive, 'touching down with the gear up must crash');
  }
  {   // 탈출: 성공하면 잠시 뒤 다른 아군기로 옮긴다. 무사 · 경상은 조종사를 잃지 않는다
    const w = mission({}, 4), p = w.me;
    ok(ww2Bail(w) && w.playerOut === 'bailed' && w.injury === '무사' && w.chute && !p.alive, 'healthy bail out: ' + w.injury);
    run(w, WW2_SWITCH_T - 1);
    ok(w.me === p, 'stay with the parachute for a moment');
    run(w, 2);
    ok(w.me !== p && w.me.isPlayer && w.me.alive && !w.playerOut && !w.over && ww2Result(w).casualties === 0, 'take over a wingman after bailing out: ' + w.playerOut);
    const hurt = mission({}, 4); hurt.me.hp.pilot = 1;
    const counts = (world) => { const r = ww2Result(world); return [r.casualties, r.light, r.serious, r.dead].join(); };
    ok(ww2Bail(hurt) && hurt.injury === '중상' && counts(hurt) === '1,0,1,0', 'a serious injury costs a pilot: ' + hurt.injury + ' ' + counts(hurt));
    run(hurt, 30);
    ok(counts(hurt) === '1,0,1,0', 'the same pilot is counted once: ' + counts(hurt));
    const grazed = mission({}, 4); grazed.me.hp.pilot = 4;
    grazed.rand = () => 0.5; ww2Bail(grazed);
    ok(grazed.injury === '경상' && counts(grazed) === '1,1,0,0' && grazed.events.some((e) => e.text.includes('1개 임무 결장')), 'a light injury is counted apart: ' + grazed.injury + ' ' + counts(grazed));
    const low = mission({}, 4), lowPlane = low.me; lowPlane.pos[1] = 80;
    ok(!ww2Bail(low) && lowPlane.hp.pilot === 0, 'bail out too low must fail');
    run(low, 5);
    ok(low.me !== lowPlane && counts(low) === '1,0,0,1', 'a failed bail out costs a pilot: ' + counts(low));
    const mates = mission({}, 4);
    const [a, b, c] = mates.planes.filter((x) => x.side === 'raf' && x !== mates.me);
    a.hp.pilot = 0; ww2Kill(a, '조종사 피격');
    ww2Kill(b, '날개 파손');
    c.pos[1] = 60; ww2Kill(c, '꼬리 파손');
    run(mates, 3);
    ok(a.pilotOutcome === '전사' && c.pilotOutcome === '전사' && (b.pilotOutcome === '무사' || b.pilotOutcome === '경상') && mates.chutes.length === 1, 'wingmen bail out: ' + [a.pilotOutcome, b.pilotOutcome, c.pilotOutcome]);
    const light = b.pilotOutcome === '경상' ? 1 : 0;
    ok(counts(mates) === [2 + light, light, 0, 2].join() && JSON.stringify(ww2Result(mates).matePilots) === JSON.stringify([['전사', 2], [b.pilotOutcome, 1]]), 'wingman losses count once: ' + counts(mates));
    const early = mission({}, 4);
    early.me.hp.pilot = 0; ww2Kill(early.me, '조종사 피격');
    ww2End(early, 'test');
    ok(early.result.casualties === 1 && early.result.dead === 1, 'a death just before the mission ends still counts');
  }
  {   // 조종사를 잃으면 남은 아군기를 넘겨받고, 없으면 임무가 끝까지 진행된다
    const w = mission({}, 6), first = w.me;
    first.hp.pilot = 0; ww2Kill(first, '조종사 피격');
    run(w, 5);
    ok(w.me !== first && w.me.isPlayer && w.me.alive && w.me.side === 'raf' && w.losses === 1, 'take over a wingman');
    for (const p of w.planes) if (p.side === 'raf' && p !== w.me) p.alive = false;
    w.me.hp.pilot = 0; ww2Kill(w.me, '조종사 피격');
    run(w, 600);
    ok(w.playerOut === 'none' && w.over && w.result, 'mission must still finish without pilots: ' + w.playerOut);
  }
  {   // 연료: 소모되고, 떨어지면 추력이 없다
    const p = ww2NewPlane('spit1', [0, 2000, 0], 0, 110);
    const f0 = p.fuel;
    p.throttle = 1;
    for (let i = 0; i < 600; i++) ww2StepPlane(p, DT);
    ok(p.fuel < f0 - 0.5 && p.fuel > f0 - 3, 'fuel burn in 10 s: ' + (f0 - p.fuel).toFixed(2));
    p.fuel = 0; const v0 = V.len(p.vel);
    for (let i = 0; i < 600; i++) { level(p, p.pos[1]); ww2StepPlane(p, DT); }
    ok(V.len(p.vel) < v0, 'empty tank must lose speed');
  }
  // ---------- 열 · 냉각수 · 연료 누출 · 비상 출력 ----------
  {
    let n = 7;
    const prnd = () => (n = (n * 48271) % 2147483647) / 2147483647;
    const fly = (key, sec, setup, each) => {
      const p = ww2NewPlane(key, [0, 2000, 0], 0, 120, { assist: { rudder: true } });
      p.rand = prnd;
      if (setup) setup(p);
      let t = 0, max = 0;
      for (; t < sec && p.alive && engAlive(p); t += DT) {
        level(p, 2000);
        if (each) each(p);
        ww2StepPlane(p, DT);
        max = Math.max(max, p.temp);
      }
      return { p, t, max };
    };
    for (const key of FIGHTERS) {
      const boost = fly(key, 290, (p) => { p.throttle = 1; p.wep = true; });
      ok(engFull(boost.p) && boost.max <= WW2_HEAT.capC + 0.5, key + ' boost within the limit must not overheat: ' + boost.max.toFixed(0));
      if (isTwin(key)) continue;   // 아래 냉각수 · 비상 출력 초과 시험은 단발 hp.engine 기준이다. 쌍발은 Bf 110 전용 검사에서 본다
      if (WW2_AIRCRAFT[key].engine.liquidCooled === false) {
        // 공랭 성형 단발(A6M2): 냉각수 · 과열 모형이 없다. 위의 액랭 시험(구멍 한 개로 엔진 정지, 한도 초과로 엔진 파손)은 해당하지 않고,
        // 대신 엔진 피격이 냉각수를 새게 하지 않고 한도를 넘어도 엔진이 상하지 않는 것을 본다 (sbd3 전용 검사와 같은 뜻)
        const aw = ww2NewWorld(3), ap = ww2NewPlane(key, [0, 2000, 0], 0, 110);
        aw.planes.push(ap);
        for (let i = 0; i < 20; i++) ww2Damage(aw, ap, 'engine', 1, false, null, false);
        ok(!ap.coolantLeak && ap.leakCool === 0, key + ' air-cooled: engine hits must not start a coolant leak');
        let still2 = null;
        const airOver = fly(key, 300, (p) => { p.throttle = 1; p.wep = true; p.wepLeft = 0; }, (p) => { still2 = p.wep; });
        ok(still2 === true && airOver.p.wepHits === 0 && engFull(airOver.p) && airOver.t >= 299, key + ' air-cooled: boost past the limit must not wreck the engine: ' + airOver.t.toFixed(0) + ' hits ' + airOver.p.wepHits);
        continue;
      }
      const leaking = fly(key, 600, (p) => { p.throttle = 1; ww2PunctureCoolant(p, false); });
      ok(leaking.t > 180 && leaking.t < 390 && leaking.p.coolant < 0.3, key + ' one coolant hole must stop the engine after a few minutes: ' + leaking.t.toFixed(0));
      const eased = fly(key, 600, (p) => { p.throttle = 0.3; ww2PunctureCoolant(p, false); });
      ok(eased.t > leaking.t + 60, key + ' throttling back must buy time: ' + eased.t.toFixed(0) + ' vs ' + leaking.t.toFixed(0));
      const heavy = fly(key, 600, (p) => { p.throttle = 1; for (let i = 0; i < 6; i++) ww2PunctureCoolant(p, false); });
      ok(heavy.t < 130, key + ' many coolant holes must stop the engine quickly: ' + heavy.t.toFixed(0));
      let still = null;
      const over = fly(key, 300, (p) => { p.throttle = 1; p.wep = true; p.wepLeft = 0; }, (p) => { still = p.wep; });
      ok(still === true && over.p.wepHits > 0 && over.p.hp.engine <= 0 && over.t > 20 && over.t < 180, key + ' boost past the limit stays on and wrecks the engine: ' + over.t.toFixed(0) + ' hits ' + over.p.wepHits);
    }
    // 손상으로 출력이 줄어도 최대 스로틀이면 같은 만큼 발열한다
    const heatStep = (setup) => { const p = ww2NewPlane('spit1', [0, 2000, 0], 0, 110); p.throttle = 1; p.temp = 90; p.rad = 0.5; setup(p); ww2StepEngine(p, ww2Rho(2000), 100, 1); return p.temp - 90; };
    const healthy = heatStep(() => {}), damaged = heatStep((p) => { p.hp.engine = 8; }), manual = heatStep((p) => { p.assist.radiator = false; });
    ok(Math.abs(damaged - healthy) < 1e-9, 'a damaged engine must heat like a healthy one at full throttle: ' + damaged + ' ' + healthy);
    ok(manual < healthy, 'the automatic radiator must cool a little less than a manual one: ' + healthy.toFixed(3) + ' ' + manual.toFixed(3));
    // 80도 아래에서만 비상 출력 시간이 돌아오고, 차가울수록 빠르다
    const back = (temp) => { const p = ww2NewPlane('spit1', [0, 2000, 0], 0, 110); p.throttle = 0; p.temp = temp; p.wepLeft = 100; ww2StepEngine(p, ww2Rho(2000), 100, 1); return p.wepLeft - 100; };
    ok(back(90) === 0 && back(70) > 0 && back(50) > back(70) && back(50) < 0.5, 'boost recovery: ' + [back(90), back(70), back(50)]);
    // 방루 등급: 없음 > 부분 > 방루 순으로 새고, 방루 탱크도 처음에는 샌다
    const leak = (seal, shell) => {
      const p = ww2NewPlane('spit1', [0, 2000, 0], 0, 110);
      p.spec = Object.assign({}, p.spec, { seal }); p.throttle = 0;
      for (let i = 0; i < 5; i++) ww2PunctureFuel(p, shell);
      const f0 = p.fuel;
      for (let t = 0; t < 2; t += DT) ww2StepEngine(p, 1, 100, DT);
      const early = f0 - p.fuel;
      for (let t = 0; t < 60; t += DT) ww2StepEngine(p, 1, 100, DT);
      return { early, rate: p.leakFixed + p.leakSeal };
    };
    const none = leak('none'), partial = leak('partial'), full = leak('full'), shell = leak('full', true);
    ok(full.early > 0.3 && full.rate < 0.01, 'a sealed tank leaks briefly: ' + full.early.toFixed(2) + ' ' + full.rate.toFixed(3));
    ok(partial.rate > 0.05 && partial.rate < none.rate * 0.5 && shell.rate > 0.5, 'seal grades: ' + [none.rate, partial.rate, shell.rate]);
    ok(WW2_AIRCRAFT.spit1.seal === 'partial' && WW2_AIRCRAFT.bf109e.seal === 'partial' && WW2_AIRCRAFT.bf110c4.seal === 'partial' && WW2_AIRCRAFT.do17z.seal === 'full', 'seal data');
    // 피격이 누출로 이어진다
    const w = ww2NewWorld(3), t = ww2NewPlane('spit1', [0, 2000, 0], 0, 110);
    w.planes.push(t);
    ww2Damage(w, t, 'fuel', 1, true, null, false);
    for (let i = 0; i < 20; i++) ww2Damage(w, t, 'engine', 1, false, null, false);
    ok(t.leakFixed > 0 && t.coolantLeak && t.leakCool > 0, 'hits must start leaks');
    // 재보급은 누출과 비상 출력 시간도 되돌린다
    const m = mission({}, 3), me = m.me;
    me.pos = [0, WW2_AIRCRAFT.spit1.gearH, WW2_FIELD.z]; me.vel = [0, 0, 0]; me.onGround = true; me.gear = true; me.throttle = 0;
    ww2PunctureCoolant(me, true); ww2PunctureFuel(me, true); me.wepLeft = 0;
    run(m, WW2_FIELD.rearmT + 1);
    ok(!me.coolantLeak && me.coolant === 1 && me.leakFixed + me.leakSeal === 0 && me.wepLeft === me.spec.engine.wep.limit, 'rearm must repair leaks and boost');
    // 엔진이 멈춘 아군 AI 는 탈출하고, AI 는 제한 시간을 넘기지 않는다
    const m2 = mission({}, 4), mate = m2.planes.find((p) => p.side === 'raf' && p !== m2.me);
    mate.hp.engine = 0;
    run(m2, 3);
    ok(!mate.alive && mate.deadBy === '엔진 정지' && mate.pilotOutcome && mate.pilotOutcome !== '전사', 'a wingman with a dead engine must bail out: ' + mate.deadBy + ' ' + mate.pilotOutcome);
    ok(m2.me.alive, 'the player keeps gliding with a dead engine');
    const ai = ww2NewPlane('bf109e', [0, 3000, 0], 0, 110), foe = ww2NewPlane('spit1', [0, 3000, 400], 0, 110);
    ai.wep = true; ai.wepLeft = 0;
    ww2AiStep(ww2NewWorld(2), ai, foe, DT);
    ok(!ai.wep, 'AI must not use boost past the limit');
  }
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
  // ---------- Bf 110 C-4: AI 전용 쌍발 호위전투기 ----------
  near(res.bf110c4.sl, 475, 0.05, 'Bf110 sea level km/h');
  near(res.bf110c4.high, 535, 0.05, 'Bf110 5000m km/h');
  near(res.bf110c4.climb, 11, 0.2, 'Bf110 climb m/s');
  near(res.bf110c4.stall, 155, 0.12, 'Bf110 stall km/h');
  near(res.bf110c4.turn, 25, 0.15, 'Bf110 sustained turn s');
  ok(res.bf110c4.turn > res.bf109e.turn + 2 && res.bf110c4.turn > res.spit1.turn + 6, 'Bf 110 must turn clearly slower than the Bf 109 and the Spitfire: ' + res.bf110c4.turn.toFixed(1));
  ok(res.bf110c4.sl > res.spit1.sl && res.bf110c4.high > 520, 'Bf 110 must keep fighter speed');
  {
    const K = 'bf110c4', spec = WW2_AIRCRAFT[K], f109 = WW2_AIRCRAFT.bf109e, spit = WW2_AIRCRAFT.spit1;
    const rollMax = (s) => Math.max.apply(null, s.roll.map((r) => r[1]));
    const gMax = (s) => Math.max.apply(null, s.stickG.map((r) => r[1]));
    const fp = (s) => s.guns.reduce((a, g) => a + g.rpm / 60 * g.pos.length * g.dmg, 0);   // 고정 무장의 초당 피해량
    ok(rollMax(spec) < rollMax(f109) * 0.75 && rollMax(spec) < rollMax(spit) * 0.75, 'bf110c4: roll must be clearly slower ' + rollMax(spec));
    ok(gMax(spec) < gMax(f109), 'bf110c4: stick G limit below the Bf 109');
    ok(fp(spec) > fp(f109) && fp(spec) > fp(spit), 'bf110c4: fixed firepower must beat the single-seaters ' + fp(spec).toFixed(0) + ' ' + fp(f109).toFixed(0));
    // 형식
    ok(spec.name === 'Bf 110 C-4' && spec.side === 'lw' && !spec.bomber && isTwin(K), 'bf110c4: name side bomber twin');
    ok(spec.hp.engine === undefined && Object.keys(spec.hp).sort().join() === 'engineL,engineR,fuel,pilot,tail,wingL,wingR' && Object.values(spec.hp).every((v) => Number.isFinite(v) && v > 0), 'bf110c4: twin hp keys ' + Object.keys(spec.hp));
    ok(['mass', 'S', 'span', 'e', 'cd0', 'cl0', 'clMax', 'stallDeg', 'stallSharp', 'fuel', 'sfc', 'seal', 'roll', 'stickG', 'guns', 'converge', 'cockpit', 'gearH', 'fuelTankZ', 'turrets', 'gun', 'hitBoxes', 'engine'].every((f) => spec[f] !== undefined), 'bf110c4: every field of the Bf 109 and Do 17 entries must exist');
    ok(['rated', 'wep', 'propEff', 'staticThrust', 'negGCut', 'name'].every((f) => spec.engine[f] !== undefined) && spec.engine.negGCut === false && spec.engine.wep.type === 'boost' && spec.engine.wep.limit > 0, 'bf110c4: engine fields');
    ok(spec.span === 16.25 && spec.S === 38.4 && spec.mass >= 6000 && spec.mass <= 6800 && spec.fuel >= 800 && spec.fuel <= 1000, 'bf110c4: span, area, mass, fuel');
    const perEngine = ww2CurvePower(spec.engine.rated, 0) / 2 / HP;   // 한 대의 해면 정격 (hp)
    ok(perEngine > 880 && perEngine < 1000 && Math.abs(spec.engine.rated.peak / f109.engine.rated.peak - 2) < 1e-9 && Math.abs(spec.engine.rated.sl / f109.engine.rated.sl - 2) < 1e-9, 'bf110c4: summed DB 601A power ' + perEngine.toFixed(0));
    ok(spec.engine.staticThrust > f109.engine.staticThrust * 1.6 && spec.engine.staticThrust < f109.engine.staticThrust * 2.2, 'bf110c4: static thrust');
    // 기총: MG FF 20mm 2문 (문당 180발), MG 17 4정 (정당 1000발)
    const mg17 = spec.guns.find((g) => g.name === 'MG 17 7.92mm'), ff = spec.guns.find((g) => g.name === 'MG FF 20mm');
    ok(spec.guns.length === 2 && mg17 && ff && mg17.pos.length === 4 && ff.pos.length === 2 && mg17.ammo === 1000 && ff.ammo === 180 && ff.shell === true && ff.dmg === f109.guns[1].dmg && mg17.dmg === f109.guns[0].dmg, 'bf110c4: fixed guns');
    for (const g of spec.guns) {
      ok(g.pos.reduce((s, m) => s + m[0], 0) === 0 && g.pos.every((m) => m.length === 3 && m.every(Number.isFinite) && m[2] > spec.cockpit[2] && m[2] <= 6.0), 'bf110c4: muzzles must be symmetric and in the nose: ' + g.name);
      ok(g.pos.every((m) => g.pos.some((o) => o[0] === -m[0] && o[1] === m[1] && o[2] === m[2])), 'bf110c4: every muzzle needs a mirrored one: ' + g.name);
    }
    ok(spec.converge >= 200 && spec.converge <= 400, 'bf110c4: convergence');
    // 후방 총좌: 기체 하나, MG 15
    const t0 = spec.turrets[0];
    ok(spec.turrets.length === 1 && Math.abs(V.len(t0.dir) - 1) > 0 && t0.dir[2] < 0 && t0.cone > 0 && t0.cone <= 90 && spec.gun.name === 'MG 15 7.92mm' && spec.gun.ammo > 0 && spec.gun.rpm > 0, 'bf110c4: rear turret');
    {
      const w = ww2NewWorld(6), p = ww2NewPlane(K, [0, 3000, 0], 0, 110), e = ww2NewPlane('spit1', [0, 3020, -200], 0, 110);
      w.planes.push(p, e);
      ok(p.turretAmmo.join() === String(spec.gun.ammo), 'bf110c4: turret ammo');
      for (let i = 0; i < 120; i++) { e.pos = V.add(p.pos, [0, 20, -200]); ww2FireTurrets(w, p, DT); w.t += DT; ww2StepBullets(w, DT); }
      ok(p.turretAmmo[0] < spec.gun.ammo && w.bullets.length + p.hits > 0, 'bf110c4: rear gun must fire at a fighter behind');
      const w2 = ww2NewWorld(6), p2 = ww2NewPlane(K, [0, 3000, 0], 0, 110), e2 = ww2NewPlane('spit1', [0, 3020, 200], 0, 110);
      w2.planes.push(p2, e2);
      for (let i = 0; i < 120; i++) { e2.pos = V.add(p2.pos, [0, 20, 200]); ww2FireTurrets(w2, p2, DT); w2.t += DT; ww2StepBullets(w2, DT); }
      ok(p2.turretAmmo[0] === spec.gun.ammo, 'bf110c4: rear gun must not fire at a fighter in front');
    }
    // 고정 기총 2종이 함께 나가고 탄약이 줄어든다
    {
      const w = ww2NewWorld(5), a = ww2NewPlane(K, [0, 3000, 0], 0, 110);
      ok(a.ammo.join() === '4000,360' && a.hp !== spec.hp && a.hp.engine === undefined && a.hp.engineL === spec.hp.engineL, 'bf110c4: new plane state ' + a.ammo + ' ' + JSON.stringify(a.hp));
      for (let i = 0; i < 60; i++) ww2FireGuns(w, a, true, DT);
      const used17 = 4000 - a.ammo[0], usedFF = 360 - a.ammo[1];
      // 같은 발사 속도의 Bf 109 E 와 비교한다: MG 17 은 4정 대 2정, MG FF 는 2문 대 2문
      const w9 = ww2NewWorld(5), a9 = ww2NewPlane('bf109e', [0, 3000, 0], 0, 110);
      for (let i = 0; i < 60; i++) ww2FireGuns(w9, a9, true, DT);
      const used17b = 1000 * 2 - a9.ammo[0], usedFFb = 60 * 2 - a9.ammo[1];
      ok(used17 > 40 && usedFF > 10 && used17 === used17b * 2 && usedFF === usedFFb, 'bf110c4: one second of fire spends MG 17 ' + used17 + ' (twice the Bf 109: ' + used17b + ') and MG FF ' + usedFF + ' (Bf 109: ' + usedFFb + ')');
      ok(w.bullets.some((b) => b.g.name === 'MG 17 7.92mm') && w.bullets.some((b) => b.g.name === 'MG FF 20mm') && w.bullets.filter((b) => b.g.shell).length === usedFF && a.fired === used17 + usedFF, 'bf110c4: both gun types must fire');
      for (let i = 0; i < 60 * 60 && a.ammo[1] > 0; i++) ww2FireGuns(w, a, true, DT);
      ok(a.ammo[1] === 0 && a.ammo[0] >= 0, 'bf110c4: cannons run dry without going negative');
    }
    // 한쪽 엔진이 0 이면 출력이 반 이하
    {
      const mk = () => ww2NewPlane(K, [0, 2000, 0], 0, 120, { assist: { rudder: true } });
      const p = mk();
      ok(ww2EngineFactor(p) === 1, 'bf110c4: healthy engines factor');
      p.hp.engineL = 0; ok(Math.abs(ww2EngineFactor(p) - 0.5) < 1e-9, 'bf110c4: one dead engine must halve the power: ' + ww2EngineFactor(p));
      p.hp.engineL = 30; p.hp.engineR = 0; ok(Math.abs(ww2EngineFactor(p) - 0.5) < 1e-9, 'bf110c4: right engine dead');
      p.hp.engineL = 0; ok(ww2EngineFactor(p) === 0, 'bf110c4: both engines dead');
      p.hp.engineL = 15; p.hp.engineR = 30; ok(ww2EngineFactor(p) > 0.7 && ww2EngineFactor(p) < 0.95, 'bf110c4: a damaged engine loses some power: ' + ww2EngineFactor(p));
      const pw = (l, r) => { const q = mk(); q.throttle = 1; q.hp.engineL = l; q.hp.engineR = r; return ww2StepEngine(q, ww2Rho(2000), 120, DT); };
      const both = pw(30, 30), left = pw(0, 30), right = pw(30, 0);
      ok(both > 0 && left / both > 0.49 && left / both <= 0.5 + 1e-9 && right / both > 0.49 && right / both <= 0.5 + 1e-9 && pw(0, 0) === 0, 'bf110c4: engine power ' + [both, left, right, pw(0, 0)].join(' '));
      const top = (l, r) => {   // 2,000m 수평 비행 최고 속도 (비상 출력)
        const q = mk(); q.throttle = 1; q.wep = true; q.wepLeft = 1e9; q.hp.engineL = l; q.hp.engineR = r;
        for (let i = 0; i < 60 * 150; i++) { level(q, 2000); ww2StepPlane(q, DT); }
        return V.len(q.vel) * 3.6;
      };
      const v2 = top(30, 30), v1 = top(0, 30);
      ok(v1 < v2 * 0.9 && v1 > 250, 'bf110c4: one engine out must slow level flight ' + v1.toFixed(0) + ' vs ' + v2.toFixed(0));
      res.bf110c4.oneEngineKmh = v1;
    }
    // 피격 상자: 앞에서 쏘면 왼쪽 엔진 · 오른쪽 엔진 · 조종사, 아래에서 쏘면 연료탱크, 옆과 뒤에서는 날개와 꼬리
    {
      const shoot = (from, dir) => {
        const w = ww2NewWorld(5), a = ww2NewPlane('spit1', [0, 3000, -300], 0, 100), t = ww2NewPlane(K, [0, 3000, 0], 0, 0);
        t.vel = [0, 0, 0];
        w.planes.push(a, t);
        const p0 = [from[0], 3000 + from[1], from[2]];
        w.bullets.push({ pos: p0, prev: p0, vel: V.mul(dir, 900), t: 0, g: spec.guns[1], owner: a, tracer: false });
        ww2StepBullets(w, 1 / 30);
        return t;
      };
      const front = [0, 0, -1], rear = [0, 0, 1], up = [0, 1, 0], side = [-1, 0, 0];
      const cases = [
        ['engineL', [-2.4, -0.15, 12], front], ['engineR', [2.4, -0.15, 12], front], ['pilot', [0, 0.8, 12], front],
        ['fuel', [0, -12, -0.4], up], ['wingL', [-5, -0.1, -12], rear], ['wingR', [5, -0.1, -12], rear],
        ['tail', [0, 0.5, -12], rear], ['tail', [2.45, 1.2, -12], rear], ['fuselage', [0, 0.3, 12], front], ['fuselage', [0, 1.0, 5], [0, -1, 0]],
        ['wingR', [12, -0.1, -0.5], side], ['fuel', [0.9, -12, -0.4], up],
      ];
      for (const [part, from, dir] of cases) {
        const t = shoot(from, dir);
        ok(t.lastHit === part, 'bf110c4: a shot at ' + from.join(',') + ' must hit ' + part + ' but hit ' + t.lastHit);
        if (part !== 'fuselage') ok(t.hp[part] === Math.max(0, spec.hp[part] - spec.guns[1].dmg), 'bf110c4: ' + part + ' must lose the shell damage: ' + t.hp[part]);
      }
      const l = shoot([-2.4, -0.15, 12], front), r = shoot([2.4, -0.15, 12], front);
      ok(l.hp.engineL < spec.hp.engineL && l.hp.engineR === spec.hp.engineR && r.hp.engineR < spec.hp.engineR && r.hp.engineL === spec.hp.engineL && l.hp.engine === undefined, 'bf110c4: left and right engines are separate parts');
    }
    // 히트박스와 3D 모델의 형상이 맞다
    {
      const faces = WW2_MODELS[K];
      ok(Array.isArray(faces) && faces.length > 150 && faces.every((f) => f.pts.length >= 3 && f.pts.every((q) => q.length === 3 && q.every(Number.isFinite))), 'bf110c4: model must build');
      const ext = (pred) => {
        const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
        for (const f of faces) if (pred(f)) for (const q of f.pts) for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], q[i]); mx[i] = Math.max(mx[i], q[i]); }
        return [mn, mx];
      };
      const boxes = (name) => spec.hitBoxes.filter((b) => b[0] === name);
      const bounds = (list) => {
        const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
        for (const [, a, b] of list) for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], a[i]); mx[i] = Math.max(mx[i], b[i]); }
        return [mn, mx];
      };
      const covers = (outer, inner, tol, label) => ok([0, 1, 2].every((i) => outer[0][i] <= inner[0][i] + tol && outer[1][i] >= inner[1][i] - tol), 'bf110c4: ' + label + ' box ' + JSON.stringify(outer) + ' must cover the model ' + JSON.stringify(inner.map((v) => v.map((x) => +x.toFixed(2)))));
      const near3 = (a, b, tol, label) => ok([0, 1, 2].every((i) => Math.abs(a[0][i] - b[0][i]) <= tol && Math.abs(a[1][i] - b[1][i]) <= tol), 'bf110c4: ' + label + ' box ' + JSON.stringify(a) + ' is not the same size as the model ' + JSON.stringify(b.map((v) => v.map((x) => +x.toFixed(2)))));
      // 부위 이름과 좌우 대칭
      const names = Array.from(new Set(spec.hitBoxes.map((b) => b[0]))).sort().join();
      ok(names === 'engineL,engineR,fuel,fuselage,pilot,tail,wingL,wingR', 'bf110c4: hit box names ' + names);
      ok(spec.hitBoxes.every(([, a, b]) => [0, 1, 2].every((i) => a[i] < b[i])), 'bf110c4: boxes must have min < max');
      for (const [l2, r2] of [['engineL', 'engineR'], ['wingL', 'wingR']]) {
        const a = boxes(l2)[0], b = boxes(r2)[0];
        ok(a[1][0] === -b[2][0] && a[2][0] === -b[1][0] && a[1][1] === b[1][1] && a[2][1] === b[2][1] && a[1][2] === b[1][2] && a[2][2] === b[2][2], 'bf110c4: ' + l2 + ' and ' + r2 + ' must mirror');
      }
      ok(spec.hitBoxes.every(([n, a, b]) => (n === 'tail' || n === 'fuel' || n === 'fuselage' || n === 'pilot') ? a[0] === -b[0] : true), 'bf110c4: centre boxes must be symmetric');
      // 엔진실: 모델의 왼쪽 · 오른쪽 엔진실과 상자의 x 범위가 같고, 프로펠러 축이 엔진 상자 앞에 있다
      const nacL = ext((f) => f.part === 'engine' && f.pts.every((q) => q[0] < 0)), nacR = ext((f) => f.part === 'engine' && f.pts.every((q) => q[0] > 0));
      ok(nacL[1][0] < 0 && nacR[0][0] > 0 && Math.abs(nacL[0][0] + nacR[1][0]) < 1e-9, 'bf110c4: two nacelles, mirrored');
      const eL = bounds(boxes('engineL')), eR = bounds(boxes('engineR'));
      ok(Math.abs(eL[0][0] - nacL[0][0]) < 0.15 && Math.abs(eL[1][0] - nacL[1][0]) < 0.15 && Math.abs(eR[0][0] - nacR[0][0]) < 0.15 && Math.abs(eR[1][0] - nacR[1][0]) < 0.15, 'bf110c4: engine boxes must sit on the nacelles');
      ok(eL[0][2] >= nacL[0][2] && eL[1][2] <= nacL[1][2] + 0.2 && eR[1][2] <= nacR[1][2] + 0.2, 'bf110c4: engine boxes must stay inside the nacelle length');
      const props = faces.filter((f) => f.part === 'prop');
      const pc = props.map((f) => f.pts.reduce((s, q) => [s[0] + q[0] / f.pts.length, s[1] + q[1] / f.pts.length, s[2] + q[2] / f.pts.length], [0, 0, 0]));
      ok(props.length === 2 && pc.some((c) => Math.abs(c[0] - (eL[0][0] + eL[1][0]) / 2) < 0.15) && pc.some((c) => Math.abs(c[0] - (eR[0][0] + eR[1][0]) / 2) < 0.15) && pc.every((c) => c[2] >= eL[1][2] - 0.1 && c[2] <= eL[1][2] + 0.4), 'bf110c4: each propeller sits on its engine axis in front of the engine box');
      // 날개 · 꼬리 · 동체 · 조종석
      const wing = ext((f) => f.part === 'wing' && f.layer !== 'accent'), wb = bounds(boxes('wingL').concat(boxes('wingR')).concat(boxes('fuel')));
      covers(wb, wing, 0.05, 'wing');
      ok(Math.abs(wb[1][0] - wing[1][0]) < 0.2 && Math.abs(wb[0][0] - wing[0][0]) < 0.2, 'bf110c4: wing boxes must reach the wing tips');
      const tailM = ext((f) => f.part === 'tail'), tb = bounds(boxes('tail'));
      covers(tb, tailM, 0.05, 'tail'); near3(tb, tailM, 0.7, 'tail');
      const finX = Array.from(new Set(faces.filter((f) => f.part === 'tail' && f.pts.every((q) => q[0] === f.pts[0][0])).map((f) => f.pts[0][0]))).sort();
      ok(finX.join() === '-2.45,2.45', 'bf110c4: twin fins ' + finX.join());
      const body = ext((f) => f.part === 'fuselage'), all = bounds(spec.hitBoxes);
      ok(Math.abs(all[1][2] - body[1][2]) < 0.2 && Math.abs(all[0][2] - body[0][2]) < 0.25 && Math.abs(all[0][0] - wing[0][0]) < 0.2 && Math.abs(all[1][0] - wing[1][0]) < 0.2, 'bf110c4: all boxes together must match the model length and span');
      const fus = bounds(boxes('fuselage'));
      ok(fus[1][2] === body[1][2] && fus[0][0] >= body[0][0] - 0.3 && fus[1][0] <= body[1][0] + 0.3, 'bf110c4: fuselage boxes must reach the nose and fit the body');
      const can = ext((f) => f.part === 'canopy'), pb = bounds(boxes('pilot'));
      ok(pb[0][2] >= can[0][2] && pb[1][2] <= can[1][2] && pb[1][1] <= can[1][1] && pb[0][0] >= can[0][0] - 0.3 && pb[1][0] <= can[1][0] + 0.3 && Math.abs(fus[1][1] - can[1][1]) < 0.1, 'bf110c4: pilot box must sit in the canopy');
      const inBox = (pt, b) => [0, 1, 2].every((i) => pt[i] >= b[1][i] && pt[i] <= b[2][i]);
      ok(inBox(spec.cockpit, boxes('pilot')[0]) && inBox(spec.turrets[0].pos, boxes('fuselage')[2]), 'bf110c4: cockpit and rear gun position must be inside the canopy boxes');
      ok(spec.fuelTankZ[0] === boxes('fuel')[0][1][2] && spec.fuelTankZ[1] === boxes('fuel')[0][2][2], 'bf110c4: fuelTankZ must match the fuel box');
      for (const g of spec.guns) ok(g.pos.every((m) => boxes('fuselage').some((b) => inBox(m, b))), 'bf110c4: ' + g.name + ' muzzles must be inside the nose boxes');
      // 모델 대칭 · 철십자만 · 별칭 없음
      const key = (f) => f.part + '|' + f.layer + '|' + f.pts.map((q) => q.map((v) => (Math.abs(v) < 5e-4 ? 0 : +v.toFixed(3))).join(':')).sort().join(';');
      const mirror = (f) => key({ part: f.part, layer: f.layer, pts: f.pts.map((q) => [-q[0], q[1], q[2]]) });
      const bag = new Map();
      for (const f of faces) bag.set(key(f), (bag.get(key(f)) || 0) + 1);
      const lopsided = faces.filter((f) => !bag.get(mirror(f)));
      ok(lopsided.length === 0, 'bf110c4: model must be left-right symmetric (' + lopsided.length + ' faces without a mirror)');
      const accent = faces.filter((f) => f.layer === 'accent');
      ok(accent.length === 8 && accent.every((f) => f.pts.length === 4 && (f.col[0] === 235 || f.col[0] === 20)) && accent.every((f) => { const cx = f.pts.reduce((s, q) => s + q[0], 0) / 4, cz = f.pts.reduce((s, q) => s + q[2], 0) / 4; return Math.abs(Math.abs(cx) - 4.4) < 1e-9 && Math.abs(cz + 0.75) < 1e-9; }), 'bf110c4: only the plain Balkenkreuz (white and black bars) on the wings');
      for (const part of ['fuselage', 'wing', 'tail', 'engine', 'nose', 'prop', 'canopy']) ok(faces.some((f) => f.part === part), 'bf110c4: model part ' + part);
      ok(faces.filter((f) => f.part === 'engine').length === 32 && faces.filter((f) => f.part === 'nose').length === 16, 'bf110c4: two nacelles and two spinners');
      const others = new Set(), otherPts = new Set();
      for (const k of Object.keys(WW2_MODELS)) if (k !== K && Array.isArray(WW2_MODELS[k])) for (const f of WW2_MODELS[k]) { others.add(f); otherPts.add(f.pts); }
      ok(!faces.some((f) => others.has(f) || otherPts.has(f.pts)) && faces.every((f, i) => faces.indexOf(f) === i), 'bf110c4: model must not share faces with another model');
    }
    // AI 대 AI: 상태가 유한하고 땅에 박지 않는다 (쌍발 AI 는 다음 단계에서 다룬다)
    {
      let shots = 0, lawn = 0;
      for (let seed = 1; seed <= 2; seed++) {
        const w = ww2NewWorld(seed * 331);
        const a = ww2NewPlane(K, [0, 3000, 0], 0, 110), b = ww2NewPlane('spit1', [300, 3200, 2500], Math.PI, 110);
        a.skill = 'regular'; b.skill = 'regular'; a.assist.rudder = b.assist.rudder = true;
        w.planes.push(a, b);
        for (let i = 0; i < 60 * 90 && a.alive && b.alive; i++) {
          const fa = ww2AiStep(w, a, b, DT), fb = ww2AiStep(w, b, a, DT);
          ww2StepPlane(a, DT); ww2StepPlane(b, DT);
          ww2FireGuns(w, a, fa, DT); ww2FireGuns(w, b, fb, DT);
          ww2StepBullets(w, DT);
        }
        for (const q of [a, b]) {
          ok(q.pos.every(Number.isFinite) && q.vel.every(Number.isFinite) && q.B.f.every(Number.isFinite), 'bf110c4 AI state must stay finite');
          if (!q.alive && q.deadBy === '추락' && !q.damaged) lawn++;
          shots += q.fired;
        }
      }
      ok(lawn === 0 && shots > 50, 'bf110c4 AI duel: shots ' + shots + ' lawn ' + lawn);
    }
    // 후방 총좌: 실제 임무 진행(ww2MissionStep)에서 쏜다. 연습(duel)과 폭격 임무 둘 다
    for (const mode of ['duel', 'bob0710']) {
      const w = ww2NewMission({ mode }, 4);
      const p = ww2NewPlane(K, [0, 3000, -8000], 0, 110), e = w.me;
      p.slot = w.planes.length; p.skill = 'regular'; p.station = [0, 600, 0]; p.rand = w.rand;
      w.planes.push(p);
      const bombers = w.planes.filter((q) => q.spec.bomber).length;
      for (let i = 0; i < 180; i++) { e.pos = V.add(p.pos, [0, 20, -200]); e.vel = p.vel.slice(); ww2MissionStep(w, DT, false); }
      ok(p.turretAmmo[0] < spec.gun.ammo, 'bf110c4: rear gun must fire through ww2MissionStep (' + mode + ')');
      ok(w.planes.filter((q) => q.spec.bomber).length === bombers, 'bf110c4: must not count as a bomber');
    }
    // 양쪽 엔진: 하나만 잃으면 계속 날고, 둘 다 잃으면 격추
    {
      const w = ww2NewWorld(5), a = ww2NewPlane(K, [0, 3000, 0], 0, 110);
      w.rand = () => 0.99;
      ww2Damage(w, a, 'engineL', 1000, false, null);
      ok(a.alive && a.hp.engineL === 0, 'bf110c4: one engine out must not kill');
      ww2Damage(w, a, 'engineR', 1000, false, null);
      ok(!a.alive && a.deadBy === '양쪽 엔진 정지', 'bf110c4: both engines out must kill: ' + a.deadBy);
      const after = (edit) => {   // AI 기체 포기 조건
        const m = ww2NewMission({ mode: 'bob0710' }, 4), q = m.planes.find((x) => x.side === 'lw' && !x.spec.bomber);
        const n = ww2NewPlane(K, q.pos, 0, 110);
        n.slot = q.slot; n.skill = 'regular'; n.station = q.station; n.rand = m.rand;
        m.planes[m.planes.indexOf(q)] = n;
        edit(n);
        ww2MissionStep(m, DT, false);
        return n;
      };
      ok(after((n) => { n.hp.engineL = 0; }).alive && after((n) => { n.hp.engineR = 0; }).alive, 'bf110c4: AI must keep flying on one engine');
      ok(after((n) => { n.hp.engineL = 0; n.hp.engineR = 0; }).deadBy === '엔진 정지', 'bf110c4: AI must abandon with both engines out');
      ok(after((n) => { n.fuel = 0; }).deadBy === '엔진 정지', 'bf110c4: AI must abandon without fuel');
    }
    // 액랭: 냉각수 누출 · 과열 · 비상 출력 초과. 공랭 Do 17 은 그대로이고 난수도 더 쓰지 않는다
    {
      ok(spec.engine.liquidCooled === true && !WW2_AIRCRAFT.do17z.engine.liquidCooled, 'liquidCooled data');
      for (const part of ['engineL', 'engineR']) {
        const strike = (key) => {
          const w = ww2NewWorld(5), a = ww2NewPlane(key, [0, 3000, 0], 0, 110);
          let n = 0;
          w.rand = () => { n++; return 0.01; };
          ww2Damage(w, a, part, 1, false, null);
          return { a, n };
        };
        ok(strike(K).a.coolantLeak, 'bf110c4: ' + part + ' hit must puncture the coolant');
        const d = strike('do17z');
        ok(!d.a.coolantLeak && d.n === 1, 'do17z: ' + part + ' hit must stay air cooled, one random draw: ' + d.n);
      }
      const engine = (key, edit) => {
        const a = ww2NewPlane(key, [0, 2000, 0], 0, 110);
        let n = 0;
        a.rand = () => { n++; return 0; };
        a.throttle = 1; edit(a);
        for (let i = 0; i < 60; i++) ww2StepEngine(a, ww2Rho(2000), 120, DT);
        return { a, n };
      };
      const hot = (a) => { a.temp = 150; };
      const boost = (a) => { a.wep = true; a.wepLeft = 0; };
      for (const [name, edit] of [['overheat', hot], ['boost past the limit', boost]]) {
        const b = engine(K, edit).a, d = engine('do17z', edit);
        ok(b.hp.engineL < spec.hp.engineL && b.hp.engineR < spec.hp.engineR && b.hp.engine === undefined, 'bf110c4: ' + name + ' must damage both engines ' + JSON.stringify(b.hp));
        ok(d.a.hp.engineL === WW2_AIRCRAFT.do17z.hp.engineL && d.a.hp.engineR === WW2_AIRCRAFT.do17z.hp.engineR && d.n === 0 && d.a.wepHits === 0, 'do17z: ' + name + ' must not damage the air-cooled engines');
      }
    }
    // 급강하 이탈은 Bf 109 만. Bf 110 은 선회하며 총좌에 맡긴다
    {
      const defend = (key) => {
        const w = ww2NewWorld(3), a = ww2NewPlane(key, [0, 3000, 0], 0, 130), b = ww2NewPlane('spit1', [-150, 3000, -300], 0, 140);   // 뒤 왼쪽
        a.skill = 'regular';
        w.planes.push(a, b);
        ww2AiStep(w, a, b, DT);
        return a;
      };
      const h = defend('bf109e'), z = defend(K);
      ok(h.ai.mode === 'defend' && z.ai.mode === 'defend', 'defend mode: ' + h.ai.mode + ' ' + z.ai.mode);
      ok(h.ctrl.roll === 1, 'bf109e must still roll over into the dive ' + JSON.stringify(h.ctrl));
      ok(z.ctrl.roll < 0, 'bf110c4 must turn towards the attacker, not dive ' + JSON.stringify(z.ctrl));
    }
  }  {   // 캠페인 전황 (campaign.js)
    const json = JSON.stringify;
    const full = WW2_BOB0710.wingmen;
    const valid = (s) => {
      const int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
      const away = !!s && Array.isArray(s.raf.away) && s.raf.away.every((a) => int(a.back, s.step + 1, s.step + 3) && int(a.light, 0, WW2_PILOTS) && int(a.serious, 0, WW2_PILOTS) && a.light + a.serious > 0);
      return away && s.raf.pilots + s.raf.away.reduce((n, a) => n + a.light + a.serious, 0) <= WW2_PILOTS && s.v === 2 && int(s.step, 0, WW2_CAMPAIGN_ORDER.length) && json(s.done) === json(WW2_CAMPAIGN_ORDER.slice(0, s.step))
        && Array.isArray(s.history) && s.history.every((h) => ['대승', '승리', '패배'].includes(h.grade) && int(h.rafLost, 0, 99999) && int(h.casualties, 0, 99999) && int(h.light, 0, 99999) && int(h.serious, 0, 99999) && int(h.dead, 0, 99999))
        && int(s.raf.fighters, 0, 999) && int(s.raf.pilots, 0, WW2_PILOTS) && int(s.luftwaffe.losses, 0, 99999)
        && s.airfield.damage >= 0 && s.airfield.damage <= 1
        && typeof s.city.damage === 'number' && s.city.damage >= 0 && s.city.damage <= 1 && int(s.luftwaffe.will, 0, 100);
    };
    const state = (fighters, pilots, damage, losses) => Object.assign(ww2CampNew(), { raf: { fighters, pilots, away: [] }, airfield: { damage }, luftwaffe: { losses, will: 100 } });
    const fresh = ww2CampNew();
    ok(valid(fresh) && fresh.step === 0 && !fresh.history.length && fresh.raf.fighters === full + 1 && fresh.raf.pilots === WW2_PILOTS && fresh.airfield.damage === 0 && fresh.luftwaffe.losses === 0,
      'campaign: new state values ' + json(fresh));
    fresh.raf.fighters = 0; fresh.history.push({});
    ok(ww2CampNew().raf.fighters === full + 1 && !ww2CampNew().history.length, 'campaign: new states must not share objects');
    for (const [fighters, want] of [[0, 2], [2, 2], [3, 2], [4, 3], [8, 7], [999, 7]]) {
      const got = ww2CampBriefing(state(fighters, 20, 0, 0)).wingmen;
      ok(got === want, 'campaign: wingmen for ' + fighters + ' fighters is ' + got + ', want ' + want);
    }
    const sortie = { rafLost: 2, casualties: 3, light: 1, serious: 1, dead: 1, bombersDown: 4, fightersDown: 1, sunk: 0, stopped: 2 };
    for (const [grade, fighters, damage] of [['대승', 8, 0.3], ['승리', 7, 0.45], ['패배', 6, 0.6]]) {
      const before = state(8, 20, 0.4, 5), copy = json(before);
      const s = ww2CampApplyResult(before, Object.assign({ grade }, sortie));
      ok(s.raf.fighters === fighters && s.airfield.damage === damage && s.raf.pilots === 17 && s.luftwaffe.losses === 10, 'campaign: ' + grade + ' effects ' + json(s));
      ok(json(s.raf.away) === json([{ back: 2, light: 1, serious: 0 }, { back: 3, light: 0, serious: 1 }]) && s.history[0].light === 1 && s.history[0].serious === 1 && s.history[0].dead === 1 && s.history[0].casualties === 3, 'campaign: ' + grade + ' wounded ' + json(s));
      ok(s.step === 1 && s.done[0] === 'bob0710' && s.history.length === 1 && s.history[0].grade === grade && s.history[0].rafLost === 2 && !s.history[0].forfeit, 'campaign: ' + grade + ' history');
      ok(json(before) === copy && s !== before, 'campaign: apply must not change the input (' + grade + ')');
    }
    {
      const before = state(8, 0, 0.4, 5), copy = json(before);
      const s = ww2CampApplyResult(before, { grade: '패배', forfeit: true, casualties: 0, sunk: 0, stopped: 0 });
      ok(s.raf.pilots === WW2_PILOTS && s.raf.fighters === 6 && !s.raf.away.length && s.airfield.damage === 0.6 && s.luftwaffe.losses === 5 && s.history[0].forfeit === true, 'campaign: forfeit effects ' + json(s));
      ok(json(before) === copy, 'campaign: forfeit must not change the input');
      const low = ww2CampApplyResult(state(1, 2, 0.95, 0), { grade: '패배', rafLost: 50, casualties: 9, light: 3, serious: 3, dead: 1 });
      ok(low.raf.fighters === 6 && low.raf.pilots === 0 && json(low.raf.away) === json([{ back: 3, light: 0, serious: 1 }]) && low.airfield.damage === 1, 'campaign: clamp at the limits ' + json(low));
      ok(ww2CampApplyResult(state(8, 20, 0, 0), { grade: '대승' }).airfield.damage === 0, 'campaign: airfield damage must not go below 0');
      for (const r of [null, undefined, {}, { grade: '무승부' }, { grade: 'toString' }]) {
        ok(json(ww2CampApplyResult(before, r)) === json(ww2CampSanitize(before)), 'campaign: unknown result must be ignored ' + json(r));
      }
    }
    const junk = [undefined, null, 0, NaN, '', 'save', [], {}, { raf: null, airfield: 3, luftwaffe: 'x', done: 'bob0710', history: {} },
      state(NaN, NaN, NaN, NaN), state(-5, -5, -5, -5), state('8', '20', '0.5', '3'), state(Infinity, 500, 7, 1e12), state(3.7, 4.2, 0.5, 2.9),
      { step: -1, history: [null, 1, { id: 'none', grade: '대승' }, { id: 'bob0710', grade: '?' }, { id: 'bob0710', grade: '승리', rafLost: -3, casualties: 'a' }] },
      { step: 99, done: [null, 'zzz'] }, { step: '1' }, { fighters: 3, pilots: 4 }, { v: 0, raf: { fighters: 4 } }];
    for (const j of junk) {
      const copy = json(j), s = ww2CampSanitize(j);
      ok(valid(s), 'campaign: sanitize must return a valid state for ' + copy + ' -> ' + json(s));
      ok(json(j) === copy, 'campaign: sanitize must not change the input ' + copy);
    }
    ok(json(ww2CampSanitize(state(NaN, '3', NaN, NaN))) === json(ww2CampNew()), 'campaign: non-numbers fall back to the initial values');
    ok(json(ww2CampSanitize(state(-5, -5, -5, -5))) === json(state(0, 0, 0, 0)), 'campaign: negatives clamp to 0');
    {   // 조종사 복귀 · 보충 규칙의 경계
      const play = (st, extra) => ww2CampApplyResult(st, Object.assign({ grade: '승리' }, extra));
      const roster = (st) => json([st.step, st.raf.pilots, st.raf.away]);
      // M1(index 0) 경상 · 중상 · 전사 -> M2 는 모두 빠지고, M3 앞에서 경상만 돌아온다
      const m2 = play(ww2CampNew(), { light: 2, serious: 1, dead: 1 });
      ok(roster(m2) === json([1, 16, [{ back: 2, light: 2, serious: 0 }, { back: 3, light: 0, serious: 1 }]]), 'campaign: wounded miss the second mission ' + roster(m2));
      const m3 = play(m2, { light: 1, serious: 1 });
      ok(roster(m3) === json([2, 16, [{ back: 3, light: 1, serious: 1 }, { back: 4, light: 0, serious: 1 }]]), 'campaign: light wounds return before the third mission, serious ones do not ' + roster(m3));
      ok(json(ww2CampSanitize(m3)) === json(m3) && json(ww2CampSanitize(JSON.parse(json(m3)))) === json(m3), 'campaign: a returned pilot must not return twice');
      // 전사는 돌아오지 않는다
      let dead = play(ww2CampNew(), { dead: 2 });
      dead = play(dead, {});
      ok(dead.raf.pilots === 18 && !dead.raf.away.length, 'campaign: the dead never return ' + roster(dead));
      // step 이 back 에 닿은 저장은 불러올 때 돌려보낸다 (M4 앞의 중상)
      const due = ww2CampSanitize({ v: 2, step: 2, raf: { pilots: 5, away: [{ back: 2, light: 1, serious: 2 }, { back: 3, light: 0, serious: 4 }] } });
      ok(due.raf.pilots === 8 && json(due.raf.away) === json([{ back: 3, light: 0, serious: 4 }]), 'campaign: due pilots return on load ' + roster(due));
      // 가용 + 대기는 20명을 넘지 않는다
      const full = ww2CampSanitize({ v: 2, step: 1, done: ['bob0710'], raf: { pilots: 18, away: [{ back: 3, light: 9, serious: 9 }] } });
      ok(full.raf.pilots === 18 && json(full.raf.away) === json([{ back: 3, light: 0, serious: 2 }]), 'campaign: the roster is capped at 20 ' + roster(full));
      const over = ww2CampSanitize({ v: 2, step: 2, raf: { pilots: 19, away: [{ back: 1, light: 20, serious: 20 }] } });
      ok(over.raf.pilots === 20 && !over.raf.away.length, 'campaign: returns are capped at 20 ' + roster(over));
      const bad = [null, 3, 'x', {}, { back: -1, light: 3 }, { back: '2', light: 3 }, { back: 1.5, light: 3 }, { back: NaN, light: 3 }, { back: 3, light: -4, serious: '2' },
        { back: 3, light: NaN, serious: Infinity }, { back: 1e9, light: 1.9 }, { back: 2, light: 1 }, { back: 2, serious: 1 }];
      const cleaned = ww2CampSanitize({ v: 2, step: 1, done: ['bob0710'], raf: { pilots: 10, away: bad } });
      ok(cleaned.raf.pilots === 10 && json(cleaned.raf.away) === json([{ back: 2, light: 1, serious: 1 }, { back: 4, light: 1, serious: 0 }]), 'campaign: junk away entries ' + roster(cleaned));
      for (const away of [null, 'x', 5, { back: 3, light: 1 }]) ok(!ww2CampSanitize({ v: 2, raf: { away } }).raf.away.length, 'campaign: away must be a list ' + json(away));
      ok(ww2CampAwayText(ww2CampNew()) === '' && ww2CampAwayText(m2) === '경상 2 · 중상 1 복귀 대기', 'campaign: away text ' + ww2CampAwayText(m2));
      ok(ww2CampBriefing(m2).notes.includes('경상 2 · 중상 1 복귀 대기.'), 'campaign: briefing notes the wounded');
      // 가용 0명 포기: 20명으로 채우고 대기를 비운다
      const broke = play(ww2CampApplyResult(ww2CampNew(), { grade: '패배', light: 10, serious: 10 }), { grade: '패배', forfeit: true });
      ok(broke.raf.pilots === WW2_PILOTS && !broke.raf.away.length && broke.raf.fighters === 6, 'campaign: a forfeit clears the waiting list ' + roster(broke));
      // 남은 임무가 없으면 인원만 반영하고, 다친 사람은 대기에 남는다
      const fin = play(play(m2, {}), {});   // 세 번째 임무(bob0915)까지 마친 상태
      ok(fin.step === WW2_CAMPAIGN_ORDER.length && ww2CampFinished(fin), 'campaign: three missions finish the current stage ' + roster(fin));
      const later = ww2CampApplyResult(fin, { missionId: 'bob0915', grade: '패배', light: 1, dead: 1, rafLost: 4, cityDamage: 0.9 });
      ok(later.step === 3 && later.history.length === 3 && later.raf.fighters === fin.raf.fighters && later.airfield.damage === fin.airfield.damage
        && later.city.damage === fin.city.damage && later.luftwaffe.will === fin.luftwaffe.will
        && later.raf.pilots === fin.raf.pilots - 2 && later.raf.away.some((a) => a.back === 5 && a.light === 1), 'campaign: sorties after the last mission ' + roster(later));
      // 보충: 남은 기체와 손실에 상관없이 직전 판정으로 7 · 6 · 5
      for (const [grade, mates] of [['대승', 7], ['승리', 6], ['패배', 5]]) {
        for (const [left, lost] of [[0, 0], [2, 8], [999, 3]]) {
          const first = ww2CampApplyResult(state(left, 20, 0, 0), { grade, rafLost: lost });
          const second = ww2CampApplyResult(first, { grade, rafLost: lost });
          ok(first.raf.fighters === mates + 1 && ww2CampBriefing(first).wingmen === mates && second.raf.fighters === mates + 1 && first.history[0].rafLost === lost,
            'campaign: supply after ' + grade + ' from ' + left + ': ' + first.raf.fighters + ' ' + second.raf.fighters);
        }
      }
      // v1 저장: 마지막 history 판정으로 아군기를 다시 채우고, 구분 없던 casualties 는 남긴다
      for (const [grade, forfeit, want] of [['대승', false, 8], ['승리', false, 7], ['패배', false, 6], ['패배', true, 6]]) {
        const v1 = { v: 1, step: 1, done: ['bob0710'], history: [{ id: 'bob0710', grade, forfeit, casualties: 3, rafLost: 7 }], raf: { fighters: 1, pilots: 17 }, airfield: { damage: 0.2 }, luftwaffe: { losses: 4 } };
        const m = ww2CampSanitize(v1);
        ok(m.v === 2 && m.step === 1 && m.raf.fighters === want && m.raf.pilots === 17 && !m.raf.away.length && m.airfield.damage === 0.2 && m.luftwaffe.losses === 4
          && m.history[0].casualties === 3 && m.history[0].light === 0 && m.history[0].dead === 0, 'campaign: v1 migration ' + grade + ' ' + json(m));
      }
      const v2 = ww2CampSanitize({ v: 2, step: 1, done: ['bob0710'], history: [{ id: 'bob0710', grade: '대승' }], raf: { fighters: 4 } });
      ok(v2.raf.fighters === 4, 'campaign: a v2 save must not be migrated again ' + v2.raf.fighters);
    }
    const old = ww2CampSanitize({ v: 0, raf: { fighters: 4 } });
    ok(old.raf.fighters === 4 && old.raf.pilots === WW2_PILOTS && old.airfield.damage === 0, 'campaign: an old save keeps known fields and fills the rest');
    ok(ww2CampSanitize({ done: ['bob0710'] }).step === 1, 'campaign: step must follow the done list');
    let s = ww2CampNew();
    ok(!ww2CampFinished(s) && ww2CampBriefing(s).missionId === WW2_CAMPAIGN_ORDER[0], 'campaign: a new campaign is not finished');
    for (let i = 0; i < WW2_CAMPAIGN_ORDER.length; i++) s = ww2CampApplyResult(s, { grade: '승리' });
    const end = ww2CampBriefing(s);
    ok(ww2CampFinished(s) && end.missionId === null && end.date === null && end.title === null, 'campaign: finished state after every mission');
    ok(json(ww2CampApplyResult(s, { grade: '패배', rafLost: 3 })) === json(s), 'campaign: a finished campaign must not change');
  }
  {   // 캠페인 조건이 임무에 반영된다 (mission.js)
    const mates = (w) => w.planes.filter((p) => p.side === 'raf' && p !== w.me).length;
    const make = (mode, campaign, ground) => ww2NewMission({ mode, campaign, ground }, 7);
    ok(mates(make('bob0710')) === 7 && mates(make('bob0710', {})) === 7, 'mission: 7 wingmen without a campaign');
    ok(mates(make('bob0710', { wingmen: 3 })) === 3, 'mission: campaign wingmen 3');
    for (const [damage, want] of [[undefined, 8], [0, 8], [0.5, 10], [1, 12], [5, 12], [-1, 8], [NaN, 8]]) {
      const got = make('bob0710', { airfieldDamage: damage }).rearmT;
      ok(Math.abs(got - want) < 1e-9, 'mission: rearm time at damage ' + damage + ' is ' + got + ', want ' + want);
    }
    for (const [damage, want] of [[0, 8], [1, 12]]) {   // 실제 재보급에 걸리는 시간
      const w = make('bob0710', { airfieldDamage: damage }, true);
      w.me.ammo[0] = 0;
      let n = 0;
      while (w.me.ammo[0] === 0 && n < 60 * 20) { ww2StepBob(w, DT); n++; }
      ok(Math.abs(n / 60 - want) < 0.1, 'mission: rearm took ' + (n / 60).toFixed(2) + 's, want ' + want);
    }
    for (const mode of ['duel', 'free']) {
      const a = make(mode), b = make(mode, { wingmen: 3, airfieldDamage: 1 });
      const sig = (w) => JSON.stringify([w.planes.map((p) => [p.side, p.pos]), w.rearmT === undefined ? null : w.rearmT]);
      ok(sig(a) === sig(b), 'mission: ' + mode + ' must ignore the campaign');
    }
    ok(ww2Result(make('bob0710')).missionId === 'bob0710', 'mission: result carries missionId');
  }
  {   // 탄띠: 프리셋 구성과 효과 수치
    const kinds = Object.keys(WW2_ROUNDS);
    const mix = (list) => kinds.map((k) => list.filter((x) => x === k).length).join('/');
    ok(kinds.join() === 'ball,ap,inc,dw', 'belt: round kinds ' + kinds.join());
    ok(Object.keys(WW2_BELTS).join() === 'std,trace,ap,inc', 'belt: presets ' + Object.keys(WW2_BELTS).join());
    for (const [name, b] of Object.entries(WW2_BELTS)) {
      ok(b.rounds.length === 8 && b.rounds.every((k) => Object.prototype.hasOwnProperty.call(WW2_ROUNDS, k)), 'belt: preset ' + name + ' ' + b.rounds.join());
    }
    ok(mix(WW2_BELTS.std.rounds) === '3/2/2/1', 'belt: std mix must be ball3 ap2 inc2 dw1: ' + mix(WW2_BELTS.std.rounds));
    for (const [kind, field] of [['ap', 'engine'], ['inc', 'fire'], ['dw', 'fire'], ['dw', 'score']]) {
      const v = WW2_ROUNDS[kind][field];
      ok(Number.isFinite(v) && v > 0, 'belt: ' + kind + '.' + field + ' must be positive: ' + v);
    }
    // 순환 배열: 8정이 8발씩
    const salvo = (w, p) => { const n = w.bullets.length; ww2FireGuns(w, p, true, 1); return w.bullets.slice(n); };
    for (const [name, belt] of Object.entries(WW2_BELTS)) {
      const w = ww2NewWorld(3), p = ww2NewPlane('spit1', [0, 3000, 0], 0, 110, { belt: name });
      const start = p.beltPos[0].slice();
      ok(start.length === 8 && new Set(start.map((i) => i % 8)).size === 8, 'belt: every gun must start on a different slot ' + start.join());
      const salvos = [];
      for (let i = 0; i < 8; i++) salvos.push(salvo(w, p));
      const all = salvos.flat().map((b) => b.kind);
      ok(all.length === 64, 'belt: ' + name + ' 8 salvos must be 64 rounds: ' + all.length);
      ok(mix(all) === mix(belt.rounds).split('/').map((n) => n * 8).join('/'), 'belt: ' + name + ' distribution ' + mix(all));
      if (name === 'std') ok(mix(all) === '24/16/16/8', 'belt: std distribution must be 24/16/16/8: ' + mix(all));
      ok(salvos.every((s) => mix(s.map((b) => b.kind)) === mix(belt.rounds)), 'belt: ' + name + ' one salvo must keep the preset mix');
      for (let mi = 0; mi < 8; mi++) {
        const got = salvos.map((s) => s[mi] && s[mi].kind).join(), want = salvos.map((s, i) => belt.rounds[(start[mi] + i) % 8]).join();
        ok(got === want, 'belt: ' + name + ' gun ' + mi + ' order ' + got);
      }
      ok(salvos.flat().every((b, i) => b.tracer === (!!WW2_ROUNDS[b.kind].tracer || (i + 1) % 5 === 0)), 'belt: ' + name + ' tracer rounds');
    }
    {   // 재보급해도 순환 칸과 탄띠를 유지한다
      const w = ww2NewMission({ mode: 'bob0710', ground: true }, 7), me = w.me;
      me.belt = 'ap';
      const full = me.ammo[0];
      for (let i = 0; i < 3; i++) salvo(w, me);
      const pos = JSON.stringify(me.beltPos);
      ok(me.ammo[0] === full - 24, 'belt: three salvos spend 24 rounds: ' + (full - me.ammo[0]));
      for (let i = 0; i < 60 * 20 && me.ammo[0] !== full; i++) ww2StepBob(w, DT);
      ok(me.ammo[0] === full && me.belt === 'ap' && JSON.stringify(me.beltPos) === pos, 'belt: rearm must keep belt and beltPos ' + me.ammo[0] + ' ' + me.belt + ' ' + JSON.stringify(me.beltPos));
    }
    // 피해 시험: 난수를 r 로 고정한다
    const hit = (key, part, kind, r, o) => {
      const q = o || {}, w = ww2NewWorld(5), t = ww2NewPlane(key, [0, 3000, 0], 0, 100);
      w.rand = () => r;
      ww2Damage(w, t, part, 1, !!q.rear, q.attacker || null, false, kind);
      return t;
    };
    {   // 탄띠를 쓰지 않는 기총: kind 가 없고 피해가 보통탄과 같다
      for (const key of ['bf109e', 'bf110c4', 'do17z']) {
        const w = ww2NewWorld(9), p = ww2NewPlane(key, [0, 3000, 0], 0, 100, { belt: 'ap' });
        const pos = JSON.stringify(p.beltPos);
        if (key === 'do17z') {
          w.planes.push(p, ww2NewPlane('spit1', [0, 3000, -200], 0, 100));
          ww2FireTurrets(w, p, DT);
        } else for (let i = 0; i < 8; i++) salvo(w, p);
        ok(w.bullets.length > 0 && w.bullets.every((b) => b.kind === undefined), 'belt: ' + key + ' bullets must have no kind (' + w.bullets.length + ')');
        ok(w.bullets.every((b, i) => b.tracer === ((i + 1) % (key === 'do17z' ? 4 : 5) === 0)), 'belt: ' + key + ' tracers unchanged');
        ok(JSON.stringify(p.beltPos) === pos, 'belt: ' + key + ' beltPos must not move');
      }
      for (const [key, part] of [['spit1', 'pilot'], ['spit1', 'engine'], ['spit1', 'fuel'], ['spit1', 'wingL'], ['do17z', 'engineL'], ['do17z', 'fuel'], ['bf110c4', 'engineL'], ['bf110c4', 'engineR'], ['bf110c4', 'fuel']]) {
        const sig = (t) => JSON.stringify([t.hp, t.fire, !!t.coolantLeak, t.leakFixed, t.leakSeal]);
        ok(sig(hit(key, part, undefined, 0.01, { rear: true })) === sig(hit(key, part, 'ball', 0.01, { rear: true })), 'belt: no kind must equal ball on ' + key + ' ' + part);
      }
    }
    {   // 철갑: 방탄판 무시, 엔진 1.3배
      const max = WW2_FIGHTER_HP.pilot;
      for (const kind of [undefined, 'ball', 'inc', 'dw']) ok(hit('spit1', 'pilot', kind, 0.1, { rear: true }).hp.pilot === max, 'belt: armour must stop ' + kind);
      ok(hit('spit1', 'pilot', 'ap', 0.1, { rear: true }).hp.pilot === max - 1, 'belt: ap must go through the armour');
      ok(hit('spit1', 'pilot', 'ball', 0.1).hp.pilot === max - 1, 'belt: ball from the front must hit the pilot');
      for (const [key, part] of [['spit1', 'engine'], ['do17z', 'engineL'], ['do17z', 'engineR'], ['bf110c4', 'engineL'], ['bf110c4', 'engineR']]) {
        const base = hit(key, part, undefined, 0.99).hp[part];
        const max2 = (WW2_AIRCRAFT[key].hp || WW2_FIGHTER_HP)[part];
        ok(base === max2 - 1 && Math.abs(hit(key, part, 'ap', 0.99).hp[part] - (max2 - 1.3)) < 1e-9, 'belt: ap engine damage must be 1.3x on ' + key + ' ' + part);
      }
      ok(!hit('spit1', 'engine', 'ball', 0.06).coolantLeak && hit('spit1', 'engine', 'ap', 0.06).coolantLeak, 'belt: ap must raise the coolant puncture chance');
    }
    {   // 화재 확률의 문턱값을 이분 탐색으로 잰다
      const chance = (key, part, kind) => {
        let lo = 0, hi = 1;
        for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; if (hit(key, part, kind, mid).fire > 0) lo = mid; else hi = mid; }
        return lo;
      };
      for (const [key, part] of [['spit1', 'fuel'], ['do17z', 'fuel'], ['do17z', 'engineL'], ['bf110c4', 'fuel'], ['bf110c4', 'engineL']]) {
        const ball = chance(key, part, 'ball'), ap = chance(key, part, 'ap'), inc = chance(key, part, 'inc'), dw = chance(key, part, 'dw');
        ok(ball > 0 && Math.abs(ap - ball) < 1e-9 && inc > ball && dw > inc && Math.abs(inc / ball - 1.5) < 1e-6 && Math.abs(dw / ball - 2.5) < 1e-6,
          'belt: fire chance on ' + key + ' ' + part + ' ball/ap/inc/dw ' + [ball, ap, inc, dw].join(' '));
      }
    }
    {   // Do 17 이탈 점수와 명중 섬광 (탄에 붙은 kind 가 ww2StepBullets 를 거쳐 전해진다)
      const strike = (targetKey, kind, isPlayer) => {
        const w = ww2NewWorld(5);
        const a = ww2NewPlane('spit1', [0, 3000, -300], 0, 100, { isPlayer }), t = ww2NewPlane(targetKey, [0, 3000, 0], 0, 0);
        w.planes.push(a, t);
        w.bullets.push({ pos: [0, 3000, -12], prev: [0, 3000, -12], vel: [0, 0, 900], t: 0, g: WW2_AIRCRAFT.spit1.guns[0], owner: a, tracer: false, kind });
        ww2StepBullets(w, 1 / 30);
        ok(w.hitFx.length === 1, 'belt: test bullet must hit ' + targetKey);
        return { t, flash: !!(w.hitFx[0] && w.hitFx[0].flash) };
      };
      for (const kind of [undefined, 'ball', 'ap', 'inc', 'dw']) {
        const want = kind === 'dw' ? 1.5 : 1;
        const mine = strike('do17z', kind, true), mate = strike('do17z', kind, false);
        ok(mine.t.myHits === want && !mine.t.mateHits, 'belt: player score for ' + kind + ' ' + mine.t.myHits);
        ok(mate.t.mateHits === want && !mate.t.myHits, 'belt: wingman score for ' + kind + ' ' + mate.t.mateHits);
        // 플레이어 명중 1 을 기준으로 환산한 아군 점수: dw 0.3, 그 밖 0.2
        const share = (mate.t.mateHits || 0) / WW2_BOB0710.mateShare;
        ok(Math.abs(share - want * 0.2) < 1e-9, 'belt: wingman share for ' + kind + ' ' + share);
        ok(mine.flash === (kind === 'dw') && strike('bf109e', kind, true).flash === (kind === 'dw') && strike('bf110c4', kind, true).flash === (kind === 'dw'), 'belt: hit flash for ' + kind);
      }
    }
    {   // 탈출 인계: 같은 기종의 새 기체가 탄띠를 이어 쓴다
      const w = ww2NewMission({ mode: 'bob0710' }, 7), old = w.me;
      old.belt = 'ap';
      ok(ww2TakeOver(w) && w.me !== old && w.me.belt === 'ap', 'belt: takeover must keep the chosen belt: ' + w.me.belt);
    }
  }
  {   // 8월 18일 Kenley 비행장 저고도 공습
    const json = JSON.stringify;
    const make = (seed, extra) => ww2NewMission(Object.assign({ mode: 'bob0818' }, extra), seed || 11);
    const w = make();
    const count = (world, key) => world.planes.filter((p) => p.key === key).length;
    ok(count(w, 'do17z') === 6 && count(w, 'bf109e') === 4 && count(w, 'bf110c4') === 2 && count(w, 'spit1') === 8 && w.planes.length === 20, 'bob0818: lineup ' + w.planes.map((p) => p.key).join());
    ok(!w.ships.length && w.objectives.length === 5 && ww2GroundTargets(w).length === 5, 'bob0818: no ships, five ground targets');
    ok(w.field.name === 'Kenley 비행장' && WW2_FIELD.name === 'Manston 전진 비행장' && w.field !== WW2_FIELD && w.field.z === WW2_FIELD.z, 'bob0818: field name must be a copy');
    ok(w.planes.filter((p) => p.spec.bomber).every((p) => p.aim === 0 && p.pos[1] >= 450 && p.pos[1] < 700), 'bob0818: bombers come in low without NaN aim');
    ok(w.planes.every((p) => p.pos.every(Number.isFinite)) && w.planes.filter((p) => p.side === 'lw' && !p.spec.bomber).every((p) => p.station.every(Number.isFinite)), 'bob0818: finite positions');
    const old = ww2NewMission({ mode: 'bob0710' }, 11);
    ok(count(old, 'bf109e') === 4 && count(old, 'bf110c4') === 0 && old.field.name === 'Manston 전진 비행장', 'bob0710: lineup must not change');
    const list = ww2EscortList(WW2_BOB0818);
    list[0].count = 99;
    ok(WW2_BOB0818.escorts[0].count === 4 && ww2EscortList(WW2_BOB0710)[0].count === 4, 'escort list must be a copy');
    // Bf 110 은 폭격기 수에 섞이지 않는다
    w.planes.filter((p) => p.key === 'bf110c4').forEach((p) => { p.alive = false; });
    const r = ww2Result(w);
    ok(r.missionId === 'bob0818' && r.total === 6 && r.stopped === 0 && r.bombersDown === 0 && r.fightersDown === 2, 'bob0818: Bf 110 is not a bomber ' + json(r));
    // 판정 임계값: [부순 목표(관제탑 · 격납고, 하나에 1/9), 저지한 폭격기, 판정]
    for (const [broken, stopped, want] of [[0, 3, '대승'], [1, 3, '대승'], [0, 2, '승리'], [2, 3, '승리'], [2, 1, '승리'], [3, 6, '패배'], [0, 0, '패배']]) {
      const v = make();
      ww2GroundTargets(v).filter((t) => t.sub !== 'runway').slice(0, broken).forEach((t) => { t.hp = 0; t.destroyed = true; });
      v.planes.filter((p) => p.spec.bomber).slice(0, stopped).forEach((p) => { p.aborted = true; });
      const got = ww2Result(v);
      ok(got.grade === want, 'bob0818: ' + broken + ' targets, ' + stopped + ' stopped -> ' + got.grade + ', want ' + want);
    }
    {   // 요격이 없으면 폭탄이 비행장에 떨어진다
      const v = make(3);
      v.planes = v.planes.filter((p) => p === v.me || p.spec.bomber);
      v.me.pos = [30000, 3000, 30000];
      for (let i = 0; i < 60 * 400 && !v.resolved; i++) { ww2MissionStep(v, DT, false); v.events.length = 0; }
      const got = ww2Result(v);
      ok(v.resolved && got.grade === '패배' && got.stopped === 0 && got.airfieldDamage > 0.3, 'bob0818: unopposed raid must wreck the airfield ' + json(got));
    }
    const f = make();
    ww2Forfeit(f);
    ok(f.result.missionId === 'bob0818' && f.result.forfeit, 'bob0818: forfeit carries the mission id');
    // 캠페인 2단계
    const saved = ww2CampSanitize({ v: 1, step: 1, done: ['bob0710'] });
    const brief = ww2CampBriefing(saved);
    ok(saved.step === 1 && brief.missionId === 'bob0818' && brief.date === '1940-08-18' && brief.wingmen === WW2_BOB0818.wingmen, 'campaign: a finished 07-10 save continues with 08-18 ' + json(brief));
    const fresh = ww2CampNew();
    ok(json(ww2CampApplyResult(fresh, { missionId: 'bob0818', grade: '승리' })) === json(fresh), 'campaign: a later mission result must be ignored');
    ok(json(ww2CampApplyResult(saved, { missionId: 'bob0710', grade: '승리' })) === json(saved), 'campaign: a replayed mission result must be ignored');
    const next = ww2CampApplyResult(saved, { missionId: 'bob0818', grade: '패배' });
    ok(next.step === 2 && next.done.join() === 'bob0710,bob0818' && next.airfield.damage === 0.4 && !ww2CampFinished(next) && ww2CampBriefing(next).missionId === 'bob0915', 'campaign: 08-18 leads to 09-15 ' + json(next));
    for (const grade of ['대승', '승리', '패배']) {
      ok(Math.abs(WW2_CAMPAIGN_MISSIONS.bob0818.effects[grade].airfield) > Math.abs(WW2_CAMPAIGN_MISSIONS.bob0710.effects[grade].airfield), 'campaign: 08-18 must hit the airfield harder: ' + grade);
    }
  }
  // ---------- Hurricane Mk I (RAF 단발 전투기) · He 111 H-3 (액랭 쌍발 폭격기) ----------
  // 위쪽 FIGHTERS 순회(비행 · 스핀 · 음의 G · 토크 · 기총 · 열 · 냉각)가 Hurricane 을 이미 다룬다. 여기서는 기체 고유의 값과 모델 정합을 본다
  {
    const spit = WW2_AIRCRAFT.spit1, f109 = WW2_AIRCRAFT.bf109e, do17 = WW2_AIRCRAFT.do17z;
    const rollMax = (s) => Math.max.apply(null, s.roll.map((r) => r[1]));
    const hpSum = (s) => Object.values(s.hp || WW2_FIGHTER_HP).reduce((a, b) => a + b, 0);
    // 중첩 객체 참조 공유 금지: 다른 기체의 어떤 하위 객체와도 같은 참조가 없다
    const refs = (o, set) => { if (o && typeof o === 'object') { set.add(o); for (const k of Object.keys(o)) refs(o[k], set); } return set; };
    for (const K of ['hurricane1', 'he111h']) {
      const mine = refs(WW2_AIRCRAFT[K], new Set());
      for (const k of Object.keys(WW2_AIRCRAFT)) {
        if (k === K) continue;
        let n = 0;
        refs(WW2_AIRCRAFT[k], new Set()).forEach((o) => { if (mine.has(o)) n++; });
        ok(n === 0, K + ': nested objects must not be shared with ' + k + ' (' + n + ')');
      }
    }
    // 공통 도우미: 모델 · 상자
    const inBox = (pt, b) => [0, 1, 2].every((i) => pt[i] >= b[1][i] && pt[i] <= b[2][i]);
    const modelKey = (f) => f.part + '|' + f.layer + '|' + f.pts.map((q) => q.map((v) => (Math.abs(v) < 5e-4 ? 0 : +v.toFixed(3))).join(':')).sort().join(';');
    const modelMirror = (f) => modelKey({ part: f.part, layer: f.layer, pts: f.pts.map((q) => [-q[0], q[1], q[2]]) });
    const lopsidedOf = (faces) => { const bag = new Map(); for (const f of faces) bag.set(modelKey(f), (bag.get(modelKey(f)) || 0) + 1); return faces.filter((f) => !bag.get(modelMirror(f))); };
    const extOf = (faces, pred) => {
      const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      for (const f of faces) if (pred(f)) for (const q of f.pts) for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], q[i]); mx[i] = Math.max(mx[i], q[i]); }
      return [mn, mx];
    };
    const boundsOf = (list) => {
      const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
      for (const [, a, b] of list) for (let i = 0; i < 3; i++) { mn[i] = Math.min(mn[i], a[i]); mx[i] = Math.max(mx[i], b[i]); }
      return [mn, mx];
    };
    const shared = (K, faces) => {
      const others = new Set(), otherPts = new Set();
      for (const k of Object.keys(WW2_MODELS)) if (k !== K && Array.isArray(WW2_MODELS[k])) for (const f of WW2_MODELS[k]) { others.add(f); otherPts.add(f.pts); }
      return faces.some((f) => others.has(f) || otherPts.has(f.pts)) || faces.some((f, i) => faces.indexOf(f) !== i);
    };
    // 피격 시험: 정지한 표적에 탄 하나를 쏴서 맞은 상자를 본다
    const shoot = (K, attacker, from, dir, dmg) => {
      const w = ww2NewWorld(5), a = ww2NewPlane(attacker, [0, 3000, -300], 0, 100), t = ww2NewPlane(K, [0, 3000, 0], 0, 0);
      t.vel = [0, 0, 0];
      w.planes.push(a, t);
      const p0 = [from[0], 3000 + from[1], from[2]];
      w.bullets.push({ pos: p0, prev: p0, vel: V.mul(dir, 900), t: 0, g: { name: 'test shell', dmg, drag: 0.6, shell: true }, owner: a, tracer: false });
      ww2StepBullets(w, 1 / 30);
      return t;
    };
    // 상자가 중심선(또는 날개 위 한 줄)을 끊김 없이 덮는지: 빈틈으로는 탄이 빠져나간다
    const gapsAlong = (spec, axis, fixed, from, to) => {
      const gaps = [];
      for (let v = from; v <= to + 1e-9; v += 0.05) {
        const pt = fixed.slice(); pt[axis] = v;
        if (!spec.hitBoxes.some(([, a, b]) => inBox(pt, [0, a, b]))) gaps.push(+v.toFixed(2));
      }
      return gaps;
    };

    // ===== Hurricane Mk I =====
    {
      const K = 'hurricane1', spec = WW2_AIRCRAFT[K], h = res[K];
      // 성능: 공개 시험 기록 보간(해면 410 · 5,000m 498km/h)과 Spitfire 대비 성격
      near(h.sl, 410, 0.05, 'Hurricane sea level km/h');
      near(h.high, 510, 0.05, 'Hurricane 5000m km/h');
      near(h.climb, 12.5, 0.2, 'Hurricane climb m/s');
      near(h.stall, 135, 0.12, 'Hurricane stall km/h');
      near(h.turn, 16, 0.12, 'Hurricane sustained turn s');
      ok(h.sl < res.spit1.sl - 25 && h.high < res.spit1.high - 40, 'Hurricane must be clearly slower than the Spitfire at sea level and 5000 m: ' + h.sl.toFixed(0) + '/' + h.high.toFixed(0) + ' vs ' + res.spit1.sl.toFixed(0) + '/' + res.spit1.high.toFixed(0));
      ok(h.sl < res.bf109e.sl - 35 && h.high < res.bf109e.high - 40, 'Hurricane must be slower than the Bf 109');
      ok(h.turn <= res.spit1.turn * 1.08 && h.turn >= res.spit1.turn * 0.85 && h.turn < res.bf109e.turn - 3, 'Hurricane turn must be like the Spitfire and clearly better than the Bf 109: ' + h.turn.toFixed(1));
      ok(h.climb < res.spit1.climb + 0.5, 'Hurricane must not out-climb the Spitfire');
      // 롤 · 급강하가 둔하다
      ok(rollMax(spec) < rollMax(spit) * 0.92 && rollMax(spec) > rollMax(spit) * 0.7, 'Hurricane roll must be duller than the Spitfire: ' + rollMax(spec) + ' vs ' + rollMax(spit));
      ok(ww2Table(spec.stickG, 700) < ww2Table(spit.stickG, 700) && spec.cd0 > spit.cd0 && spec.S * spec.cd0 > spit.S * spit.cd0 * 1.25, 'Hurricane: stiff elevator at speed and more drag than the Spitfire');
      const dive = (key) => {   // 고도 4,000m 에서 60도 급강하 20초 (스로틀 0)
        const p = ww2NewPlane(key, [0, 4000, 0], 0, 120, { assist: { rudder: true } });
        p.throttle = 0;
        for (let i = 0; i < 60 * 20 && p.alive; i++) {
          p.ctrl.roll = clamp(-Math.atan2(-p.B.r[1], p.B.u[1]) * 2 - p.w.p * 0.4, -1, 1);
          p.ctrl.pitch = clamp(-1.05 - Math.asin(p.B.f[1]), -0.5, 0.5);
          ww2StepPlane(p, DT);
        }
        return p.alive ? V.len(p.vel) * 3.6 : -1;
      };
      h.diveKmh = dive(K); res.spit1.diveKmh = dive('spit1'); res.bf109e.diveKmh = dive('bf109e');
      ok(h.diveKmh > 0 && h.diveKmh < res.spit1.diveKmh - 10, 'Hurricane must dive more slowly than the Spitfire: ' + h.diveKmh.toFixed(0) + ' vs ' + res.spit1.diveKmh.toFixed(0));
      // 형식
      ok(spec.name === 'Hurricane Mk I' && spec.side === 'raf' && !spec.bomber && !isTwin(K) && !spec.turrets && !spec.slats, 'hurricane1: name side single-seat');
      ok(spec.hp.engineL === undefined && Object.keys(spec.hp).sort().join() === 'engine,fuel,pilot,tail,wingL,wingR' && Object.values(spec.hp).every((v) => Number.isFinite(v) && v > 0), 'hurricane1: single-engine hp keys ' + Object.keys(spec.hp));
      ok(Object.keys(WW2_FIGHTER_HP).every((k) => spec.hp[k] >= WW2_FIGHTER_HP[k]) && hpSum(spec) > hpSum(spit) * 1.05 && hpSum(spec) < hpSum(spit) * 1.35 && spec.hp.pilot === WW2_FIGHTER_HP.pilot, 'hurricane1: a little tougher than the Spitfire ' + hpSum(spec) + ' vs ' + hpSum(spit));
      ok(['mass', 'S', 'span', 'e', 'cd0', 'cl0', 'clMax', 'stallDeg', 'stallSharp', 'fuel', 'sfc', 'seal', 'roll', 'stickG', 'guns', 'converge', 'sight', 'cockpit', 'gearH', 'fuelTankZ', 'hp', 'hitBoxes', 'engine'].every((f) => spec[f] !== undefined), 'hurricane1: every field of the Spitfire entry must exist');
      ok(['rated', 'wep', 'propEff', 'staticThrust', 'negGCut', 'name'].every((f) => spec.engine[f] !== undefined) && spec.engine.name === 'Merlin III' && spec.engine.negGCut === true && spec.engine.wep.type === 'boost' && spec.engine.wep.limit > 0 && !spec.engine.liquidCooled, 'hurricane1: engine fields');
      ok(JSON.stringify(spec.engine) === JSON.stringify(spit.engine) && spec.engine !== spit.engine && spec.engine.rated !== spit.engine.rated && spec.engine.wep !== spit.engine.wep, 'hurricane1: the same Merlin III values as an independent object');
      ok(spec.span === 12.19 && spec.S === 23.97 && spec.mass >= 2800 && spec.mass <= 3100 && spec.fuel >= 280 && spec.fuel <= 340 && spec.seal === 'partial' && spec.gearH > 1.5 && spec.gearH < 2.5, 'hurricane1: span, area, mass, fuel, seal');
      // 기총: 날개 8정 (4문씩 모여 있다), 탄띠, 수렴 250m
      const g = spec.guns[0], xs = g.pos.map((m) => Math.abs(m[0]));
      ok(spec.guns.length === 1 && g.name === '.303 Browning' && g.belt === true && g.pos.length === 8 && g.ammo === 334 && g.muzzle === spit.guns[0].muzzle && g.dmg === spit.guns[0].dmg && g.rpm >= 1100 && g.rpm <= 1250, 'hurricane1: eight .303 Browning');
      ok(g.pos.filter((m) => m[0] < 0).length === 4 && g.pos.filter((m) => m[0] > 0).length === 4 && g.pos.every((m) => m.length === 3 && m.every(Number.isFinite) && g.pos.some((o) => o[0] === -m[0] && o[1] === m[1] && o[2] === m[2])), 'hurricane1: four muzzles per wing, mirrored');
      ok(Math.min.apply(null, xs) >= 1.0 && Math.max.apply(null, xs) < 3.0 && Math.max.apply(null, xs) < Math.max.apply(null, spit.guns[0].pos.map((m) => Math.abs(m[0]))) - 0.5 && g.pos.every((m) => m[2] > 0.8 && m[2] < 1.4), 'hurricane1: the guns are bunched close to the fuselage in the wing');
      ok(spec.converge >= 200 && spec.converge <= 300, 'hurricane1: convergence');
      ok(spec.sight && spec.sight !== spit.sight && spec.sight.range === spec.converge && spec.sight.ringDeg === spit.sight.ringDeg && spec.sight.span === spit.sight.span, 'hurricane1: GM2 sight');
      {   // 조준기 원: 100mph 로 가로지르는 적은 원 위에서 맞고, 서 있는 적은 맞지 않는다
        for (const moving of [true, false]) {
          const sight = spec.sight, w = ww2NewWorld(11);
          const a = ww2NewPlane(K, [0, 3000, 0], 0, 110), b = ww2NewPlane('bf109e', [0, 3000, sight.range], 0, 110);
          w.planes.push(a, b);
          const x0 = -Math.tan(sight.ringDeg * D2R) * sight.range, v = moving ? 44.7 : 0;
          for (let t = 0; t < 0.8; t += DT) {
            b.pos = [x0 + v * (t - 0.05), a.pos[1] + spec.cockpit[1], a.pos[2] + sight.range]; b.vel = V.add(a.vel, [v, 0, 0]);
            ww2FireGuns(w, a, t < 0.1, DT); ww2StepBullets(w, DT);
            a.pos = V.madd(a.pos, a.vel, DT);
          }
          ok(moving ? a.hits > 0 : a.hits === 0, 'hurricane1: sight ring deflection ' + (moving ? 'crossing' : 'stationary') + ' hits ' + a.hits);
        }
      }
      {   // 한 번 쏘면 8정이 모두 나가고 탄띠 순환이 맞는다
        const w = ww2NewWorld(5), a = ww2NewPlane(K, [0, 3000, 0], 0, 110);
        ok(a.ammo.join() === '2672' && a.hp !== spec.hp && a.hp.engine === spec.hp.engine, 'hurricane1: new plane state ' + a.ammo + ' ' + JSON.stringify(a.hp));
        ww2FireGuns(w, a, true, DT);
        ok(w.bullets.length === 8 && w.bullets.map((b) => +b.pos[0].toFixed(2)).sort((p, q) => p - q).join() === g.pos.map((m) => m[0]).sort((p, q) => p - q).join(), 'hurricane1: one volley is eight rounds, one from every muzzle');
        const salvo = (world, p) => { const n = world.bullets.length; ww2FireGuns(world, p, true, 1); return world.bullets.slice(n); };
        const w2 = ww2NewWorld(5), b2 = ww2NewPlane(K, [0, 3000, 0], 0, 110);
        const kinds = Object.keys(WW2_ROUNDS), all = [];
        for (let i = 0; i < 8; i++) all.push(...salvo(w2, b2).map((b) => b.kind));
        ok(all.length === 64 && kinds.map((k) => all.filter((x) => x === k).length).join('/') === '24/16/16/8' && all.every((k) => kinds.includes(k)), 'hurricane1: the belt must cycle ' + all.length);
        for (let i = 0; i < 60; i++) ww2FireGuns(w, a, true, DT);
        const used = 2672 - a.ammo[0];
        ok(used > 100 && used % 8 === 0 && a.fired === used, 'hurricane1: one second of fire spends ' + used);
        for (let i = 0; i < 60 * 60 && a.ammo[0] > 0; i++) ww2FireGuns(w, a, true, DT);
        ok(a.ammo[0] === 0, 'hurricane1: guns run dry without going negative');
      }
      // 피격 상자: 앞에서 쏘면 엔진 · 조종사, 아래에서 쏘면 연료, 옆과 뒤에서는 날개와 꼬리
      {
        const front = [0, 0, -1], rear = [0, 0, 1], up = [0, 1, 0], side = [-1, 0, 0], down = [0, -1, 0];
        const cases = [
          ['engine', [0, 0.0, 12], front], ['pilot', [0, 0.95, 12], front], ['fuel', [0, -12, 1.3], up],
          ['wingL', [-3, -0.1, -12], rear], ['wingR', [3, -0.1, -12], rear], ['wingR', [12, -0.1, -0.5], side], ['wingL', [-5.5, 12, 0.2], down],
          ['tail', [0, 0.5, -12], rear], ['tail', [1.5, 0.22, -12], rear], ['fuselage', [0, 12, -2.5], down], ['fuselage', [0, -12, -2], up],
        ];
        for (const [part, from, dir] of cases) {
          const t = shoot(K, 'bf109e', from, dir, 9);
          ok(t.lastHit === part, 'hurricane1: a shot at ' + from.join(',') + ' must hit ' + part + ' but hit ' + t.lastHit);
          if (part !== 'fuselage') ok(t.hp[part] === Math.max(0, spec.hp[part] - 9), 'hurricane1: ' + part + ' must lose the shell damage: ' + t.hp[part]);
        }
      }
      // 히트박스와 3D 모델의 형상이 맞다
      {
        const faces = WW2_MODELS[K], spitFaces = WW2_MODELS.spit1;
        ok(Array.isArray(faces) && faces.length > 100 && faces.every((f) => f.pts.length >= 3 && f.pts.every((q) => q.length === 3 && q.every(Number.isFinite))), 'hurricane1: model must build');
        const boxes = (name) => spec.hitBoxes.filter((b) => b[0] === name);
        const names = Array.from(new Set(spec.hitBoxes.map((b) => b[0]))).sort().join();
        ok(names === 'engine,fuel,fuselage,pilot,tail,wingL,wingR', 'hurricane1: hit box names ' + names);
        ok(spec.hitBoxes.every(([, a, b]) => [0, 1, 2].every((i) => a[i] < b[i])), 'hurricane1: boxes must have min < max');
        const wl = boxes('wingL')[0], wr = boxes('wingR')[0];
        ok(wl[1][0] === -wr[2][0] && wl[2][0] === -wr[1][0] && wl[1][1] === wr[1][1] && wl[2][1] === wr[2][1] && wl[1][2] === wr[1][2] && wl[2][2] === wr[2][2], 'hurricane1: wingL and wingR must mirror');
        ok(spec.hitBoxes.every(([n, a, b]) => (n === 'wingL' || n === 'wingR') ? true : a[0] === -b[0]), 'hurricane1: centre boxes must be symmetric');
        const wing = extOf(faces, (f) => f.part === 'wing' && f.layer !== 'accent'), wb = boundsOf(boxes('wingL').concat(boxes('wingR')));
        ok([0, 1, 2].every((i) => wb[0][i] <= wing[0][i] + 0.05 && wb[1][i] >= wing[1][i] - 0.05) && Math.abs(wb[1][0] - wing[1][0]) < 0.2, 'hurricane1: wing boxes must cover the wing ' + JSON.stringify(wb) + ' ' + JSON.stringify(wing));
        const tailM = extOf(faces, (f) => f.part === 'tail'), tb = boundsOf(boxes('tail'));
        ok([0, 1, 2].every((i) => tb[0][i] <= tailM[0][i] + 0.05 && tb[1][i] >= tailM[1][i] - 0.05) && [0, 1, 2].every((i) => Math.abs(tb[0][i] - tailM[0][i]) < 0.7 && Math.abs(tb[1][i] - tailM[1][i]) < 0.7), 'hurricane1: tail box must fit the tail ' + JSON.stringify(tb) + ' ' + JSON.stringify(tailM));
        const body = extOf(faces, (f) => f.part === 'fuselage'), all = boundsOf(spec.hitBoxes), eng = boxes('engine')[0];
        ok(Math.abs(all[1][2] - body[1][2]) < 0.2 && Math.abs(all[0][2] - body[0][2]) < 0.25 && Math.abs(all[0][0] - wing[0][0]) < 0.2 && Math.abs(all[1][0] - wing[1][0]) < 0.2, 'hurricane1: all boxes together must match the model length and span');
        ok(eng[2][2] - body[1][2] > -0.1 && eng[2][2] - body[1][2] < 0.1 && eng[2][0] <= body[1][0] + 0.1, 'hurricane1: the engine box must sit on the nose');
        const can = extOf(faces, (f) => f.part === 'canopy'), pb = boxes('pilot')[0];
        ok(pb[1][2] >= can[0][2] && pb[2][2] <= can[1][2] && pb[2][1] <= can[1][1] + 0.05 && pb[1][0] >= can[0][0] - 0.1 && pb[2][0] <= can[1][0] + 0.1, 'hurricane1: pilot box must sit in the canopy ' + JSON.stringify(pb));
        ok(inBox(spec.cockpit, pb), 'hurricane1: cockpit inside the pilot box');
        ok(spec.fuelTankZ[0] === boxes('fuel')[0][1][2] && spec.fuelTankZ[1] === boxes('fuel')[0][2][2] && boxes('fuel')[0][2][2] <= eng[1][2] + 1e-9 && boxes('fuel')[0][1][2] >= boxes('fuselage').reduce((m, b) => Math.max(m, b[2][2]), -9) - 1e-9 - 0.01, 'hurricane1: fuelTankZ must match the fuel box, between the cockpit and the engine');
        for (const m of g.pos) ok(boxes('wingL').concat(boxes('wingR')).some((b) => inBox(m, b)), 'hurricane1: muzzle ' + m.join(',') + ' must be inside a wing box');
        ok(gapsAlong(spec, 2, [0, 0.3, 0], -5.6, 3.7).length === 0, 'hurricane1: no hole along the fuselage ' + gapsAlong(spec, 2, [0, 0.3, 0], -5.6, 3.7).join());
        ok(gapsAlong(spec, 0, [0, -0.2, 0], 0.6, 6.0).length === 0, 'hurricane1: no hole along the wing ' + gapsAlong(spec, 0, [0, -0.2, 0], 0.6, 6.0).join());
        // 모델 형상: 두꺼운 날개, 험프백, RAF 원형 표식, 좌우 대칭
        const rootThick = (fs) => { const ys = []; for (const f of fs) if (f.part === 'wing' && f.layer !== 'accent') for (const q of f.pts) if (Math.abs(q[0]) < 0.55) ys.push(q[1]); return Math.max.apply(null, ys) - Math.min.apply(null, ys); };
        ok(rootThick(faces) >= 0.45 && rootThick(spitFaces) < 0.3, 'hurricane1: thick wing root ' + rootThick(faces).toFixed(2) + ' vs Spitfire ' + rootThick(spitFaces).toFixed(2));
        const topAt = (z) => Math.max.apply(null, faces.filter((f) => f.part === 'fuselage').flatMap((f) => f.pts).filter((q) => Math.abs(q[2] - z) < 0.01).map((q) => q[1]));
        ok(topAt(-1.7) > topAt(1.2) + 0.2 && topAt(-1.7) > topAt(-4.6) + 0.4, 'hurricane1: humpback fuselage ' + topAt(-1.7) + ' ' + topAt(1.2));
        ok(lopsidedOf(faces).length === 0, 'hurricane1: model must be left-right symmetric (' + lopsidedOf(faces).length + ' faces without a mirror)');
        const accent = faces.filter((f) => f.layer === 'accent'), roundel = (c) => accent.filter((f) => f.col.join() === c);
        ok(accent.length === 6 && accent.every((f) => f.pts.length === 14) && roundel('30,52,128').length === 2 && roundel('232,232,232').length === 2 && roundel('178,40,44').length === 2, 'hurricane1: only the RAF roundel (blue, white, red) on the wings');
        ok(accent.every((f) => { const cx = f.pts.reduce((s, q) => s + q[0], 0) / 14, cz = f.pts.reduce((s, q) => s + q[2], 0) / 14; return Math.abs(Math.abs(cx) - 3.3) < 1e-9 && Math.abs(cz + 0.2) < 1e-9; }), 'hurricane1: roundel position');
        for (const part of ['fuselage', 'wing', 'tail', 'nose', 'prop', 'canopy']) ok(faces.some((f) => f.part === part), 'hurricane1: model part ' + part);
        ok(!faces.some((f) => f.part === 'engine') && faces.filter((f) => f.part === 'nose').length === 8 && faces.filter((f) => f.part === 'prop').length === 1, 'hurricane1: one spinner and one propeller, no nacelle');
        ok(!shared(K, faces), 'hurricane1: model must not share faces with another model');
      }
      // AI: 상태가 유한하고, 스스로 땅에 박지 않고, 급강하 · 나선 강하에서도 회복한다
      {
        let shots = 0, lawn = 0;
        for (let seed = 1; seed <= 4; seed++) {
          const w = ww2NewWorld(seed * 977);
          const a = ww2NewPlane(K, [0, 3000, 0], 0, 110), b = ww2NewPlane('bf109e', [300, 3200, 2500], Math.PI, 110);
          a.skill = seed % 2 ? 'regular' : 'ace'; b.skill = 'regular'; a.assist.rudder = b.assist.rudder = true;
          w.planes.push(a, b);
          for (let i = 0; i < 60 * 150 && a.alive && b.alive; i++) {
            const fa = ww2AiStep(w, a, b, DT), fb = ww2AiStep(w, b, a, DT);
            ww2StepPlane(a, DT); ww2StepPlane(b, DT);
            ww2FireGuns(w, a, fa, DT); ww2FireGuns(w, b, fb, DT);
            ww2StepBullets(w, DT);
          }
          for (const q of [a, b]) {
            ok(q.pos.every(Number.isFinite) && q.vel.every(Number.isFinite) && q.B.f.every(Number.isFinite), 'hurricane1 AI state must stay finite');
            if (!q.alive && q.deadBy === '추락' && !q.damaged) lawn++;
            shots += q.fired;
          }
        }
        ok(lawn === 0 && shots > 200, 'hurricane1 AI duel: shots ' + shots + ' lawn ' + lawn);
        const bad = []; let runs = 0;
        for (const kind of ['chase', 'low']) for (const alt of [5000, 3000, 2000]) for (const spd of [125, 145, 165]) for (let seed = 1; seed <= 3; seed++) {
          const w = ww2NewWorld(seed);
          const a = ww2NewPlane(K, [0, alt, 0], 0, spd, { assist: { rudder: true, radiator: true } });
          const b = ww2NewPlane('bf109e', kind === 'chase' ? [0, alt, -400] : [0, 150, 600 + seed * 40], 0, kind === 'chase' ? spd : 110, { assist: { rudder: true, radiator: true } });
          a.skill = b.skill = ['rookie', 'regular', 'ace'][seed - 1];
          for (const p of [a, b]) { p.rand = w.rand; w.planes.push(p); }
          for (let i = 0; i < 60 * 60 && a.alive; i++) {
            ww2AiStep(w, a, b, DT); ww2StepPlane(a, DT);
            if (kind === 'low') b.pos[2] += 110 * DT;
            else if (b.alive) { ww2AiStep(w, b, a, DT); ww2StepPlane(b, DT); }
          }
          runs++;
          if (!a.alive || (kind === 'chase' && !b.alive)) bad.push([kind, alt, spd, seed, a.deadBy || b.deadBy].join(' '));
        }
        res.hurricane1.dive = { runs, crashed: bad.length };
        ok(bad.length === 0, 'hurricane1 dive recovery: nobody may hit the ground: ' + bad.slice(0, 5).join(' / '));
        const p = ww2NewPlane(K, [0, 1200, 0], 0, 120, { assist: { rudder: true, radiator: true } });
        let low = p.pos[1];
        for (let i = 0; i < 60 * 60 && p.alive; i++) { ww2Cruise(p, [400, 200, -600]); ww2StepPlane(p, DT); low = Math.min(low, p.pos[1]); }
        ok(p.alive && low > 50, 'hurricane1: cruise must not spiral into the ground: ' + p.deadBy + ' ' + low.toFixed(0));
        // 슬랫이 없는 Hurricane 은 급강하 이탈이 아니라 선회로 맞선다
        const w = ww2NewWorld(3), a = ww2NewPlane(K, [0, 3000, 0], 0, 130), b = ww2NewPlane('bf109e', [-150, 3000, -300], 0, 140);
        a.skill = 'regular'; w.planes.push(a, b);
        ww2AiStep(w, a, b, DT);
        ok(a.ai.mode === 'defend' && a.ctrl.roll < 0, 'hurricane1 must turn towards the attacker, not dive ' + a.ai.mode + ' ' + JSON.stringify(a.ctrl));
      }
    }

    // ===== He 111 H-3 =====
    {
      const K = 'he111h', spec = WW2_AIRCRAFT[K];
      const perf = (key) => {   // FIGHTERS 순회와 같은 방법으로 잰 폭격기 성능
        const o = {};
        for (const [name, alt] of [['sl', 100], ['high', 5000]]) {
          const p = ww2NewPlane(key, [0, alt, 0], 0, 120, { assist: { rudder: true } });
          p.throttle = 1;
          for (let i = 0; i < 60 * 200; i++) { level(p, alt); ww2StepPlane(p, DT); }
          o[name] = V.len(p.vel) * 3.6; o[name + 'Temp'] = p.temp;
          ok(p.alive && Math.abs(p.pos[1] - alt) < 120, key + ' level flight lost ' + name + ' ' + p.pos[1].toFixed(0));
        }
        {
          const p = ww2NewPlane(key, [0, 1000, 0], 0, 75, { assist: { rudder: true } });
          p.throttle = 1;
          let y0 = 0;
          for (let i = 0; i < 60 * 45; i++) {
            p.ctrl.roll = clamp(-Math.atan2(-p.B.r[1], p.B.u[1]) * 2 - p.w.p * 0.4, -1, 1);
            p.ctrl.pitch = clamp((V.len(p.vel) - 75) * 0.02 + (0.25 - Math.asin(p.B.f[1])) * 0.3, -0.4, 0.5);
            ww2StepPlane(p, DT);
            if (i === 60 * 15) y0 = p.pos[1];
          }
          o.climb = (p.pos[1] - y0) / 30;
        }
        {
          const p = ww2NewPlane(key, [0, 2000, 0], 0, 90, { assist: { rudder: true } });
          p.throttle = 0;
          let minIas = 999;
          for (let i = 0; i < 60 * 120 && !p.stalled; i++) { level(p, 2000); p.ctrl.pitch = clamp(p.ctrl.pitch * 3, -0.6, 1); ww2StepPlane(p, DT); minIas = Math.min(minIas, p.ias * 3.6); }
          o.stall = minIas;
        }
        {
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
          o.turn = best;
        }
        return o;
      };
      res.do17z = perf('do17z'); res[K] = perf(K);
      const b = res[K], d = res.do17z;
      near(b.sl, 300, 0.06, 'He111 sea level km/h');
      near(b.high, 345, 0.06, 'He111 5000m km/h');
      near(b.climb, 3, 0.3, 'He111 climb m/s');
      near(b.stall, 142, 0.1, 'He111 stall km/h');
      near(b.turn, 31, 0.15, 'He111 sustained turn s');
      ok(b.sl < d.sl && b.high < d.high && b.turn > d.turn + 2 && b.climb <= d.climb, 'He 111 must be slower and heavier to turn than the Do 17: ' + b.sl.toFixed(0) + '/' + b.high.toFixed(0) + '/' + b.turn.toFixed(1) + ' vs ' + d.sl.toFixed(0) + '/' + d.high.toFixed(0) + '/' + d.turn.toFixed(1));
      ok(b.slTemp < WW2_FM.overheatC && b.highTemp < WW2_FM.overheatC, 'He 111 must not overheat at full throttle: ' + b.slTemp.toFixed(0) + ' ' + b.highTemp.toFixed(0));
      // 형식
      ok(spec.name === 'He 111 H-3' && spec.side === 'lw' && spec.bomber === true && isTwin(K), 'he111h: name side bomber twin');
      ok(spec.hp.engine === undefined && Object.keys(spec.hp).sort().join() === 'engineL,engineR,fuel,pilot,tail,wingL,wingR' && Object.values(spec.hp).every((v) => Number.isFinite(v) && v > 0), 'he111h: twin hp keys ' + Object.keys(spec.hp));
      ok(Object.keys(do17.hp).every((k) => spec.hp[k] >= do17.hp[k] * 1.05) && hpSum(spec) < hpSum(do17) * 1.6, 'he111h: tougher than the Do 17 ' + hpSum(spec) + ' vs ' + hpSum(do17));
      ok(['mass', 'S', 'span', 'e', 'cd0', 'cl0', 'clMax', 'stallDeg', 'stallSharp', 'fuel', 'sfc', 'seal', 'roll', 'stickG', 'guns', 'converge', 'cockpit', 'gearH', 'fuelTankZ', 'turrets', 'gun', 'hp', 'hitBoxes', 'engine'].every((f) => spec[f] !== undefined), 'he111h: every field of the Do 17 entry must exist');
      ok(['rated', 'wep', 'propEff', 'staticThrust', 'negGCut', 'name'].every((f) => spec.engine[f] !== undefined) && spec.engine.negGCut === false && spec.engine.wep.type === 'boost' && spec.engine.wep.limit > 0, 'he111h: engine fields');
      ok(spec.span === 22.6 && spec.S === 87.6 && spec.mass >= 11500 && spec.mass <= 12500 && spec.mass > do17.mass * 1.3 && spec.S > do17.S * 1.4 && spec.span > do17.span * 1.2 && spec.fuel >= 2000 && spec.fuel <= 2800 && spec.fuel > do17.fuel, 'he111h: span, area, mass, fuel');
      ok(spec.guns.length === 0 && spec.seal === 'full' && spec.engine.staticThrust > do17.engine.staticThrust && spec.roll.every((r, i) => r[1] <= do17.roll[Math.min(i, do17.roll.length - 1)][1]) && spec.stickG[0][1] <= do17.stickG[0][1], 'he111h: no fixed guns, full seal, duller than the Do 17');
      {   // 엔진: 두 대의 합 (Jumo 211D 약 1,100hp)
        const perEngine = ww2CurvePower(spec.engine.rated, 0) / 2 / HP;
        ok(perEngine > 1000 && perEngine < 1200 && spec.engine.name === 'Jumo 211D ×2' && spec.engine.liquidCooled === true && !do17.engine.liquidCooled, 'he111h: two Jumo 211 liquid cooled ' + perEngine.toFixed(0));
      }
      // 방어 총좌: 5정 (기수 · 후상방 · 후하방 · 좌우 창), 각자 자기 방향의 적만 쏜다
      {
        ok(spec.turrets.length === 5 && spec.gun.name === 'MG 15 7.92mm' && spec.gun.ammo >= 450 && spec.gun.rpm > 0 && spec.turrets.every((t) => t.pos.length === 3 && t.dir.length === 3 && t.cone > 0 && t.cone <= 90 && t.pos.concat(t.dir).every(Number.isFinite)), 'he111h: five MG 15 turrets');
        ok(spec.turrets[3].pos[0] === -spec.turrets[4].pos[0] && spec.turrets[3].pos[1] === spec.turrets[4].pos[1] && spec.turrets[3].pos[2] === spec.turrets[4].pos[2] && spec.turrets[3].dir[0] === -spec.turrets[4].dir[0] && spec.turrets[3].dir[1] === spec.turrets[4].dir[1] && spec.turrets[3].dir[2] === spec.turrets[4].dir[2] && spec.turrets[3].cone === spec.turrets[4].cone, 'he111h: the window guns must mirror');
        ok(spec.turrets.length > do17.turrets.length && spec.turrets.every((t) => spec.hitBoxes.some(([, a, bb]) => inBox(t.pos, [0, a, bb]))), 'he111h: every gun position must be inside a hit box');
        const fireAt = (off) => {   // 기체 기준 off 위치에 Spitfire 를 고정해 두고 2초 동안 총좌를 돌린다. 총좌별 사용 탄수
          const w = ww2NewWorld(6), p = ww2NewPlane(K, [0, 3000, 0], 0, 0), e = ww2NewPlane('spit1', V.add(p.pos, off), 0, 0);
          w.planes.push(p, e);
          for (let i = 0; i < 120; i++) { e.pos = V.add(p.pos, off); ww2FireTurrets(w, p, DT); w.t += DT; ww2StepBullets(w, DT); }
          return p.turretAmmo.map((a) => spec.gun.ammo - a);
        };
        const fired = (u) => u.map((n, i) => (n > 0 ? i : -1)).filter((i) => i >= 0).join();
        ok(fired(fireAt([0, 0.5, 150])) === '0', 'he111h: a fighter in front is shot by the nose gun only: ' + fireAt([0, 0.5, 150]));
        ok(fired(fireAt([0, 40, -150])) === '1,2', 'he111h: a fighter behind and above is shot by the dorsal and ventral guns: ' + fireAt([0, 40, -150]));
        ok(fired(fireAt([0, -40, -150])) === '1,2', 'he111h: a fighter behind and below is shot by the ventral and dorsal guns: ' + fireAt([0, -40, -150]));
        ok(fired(fireAt([-150, 0, -20])) === '3', 'he111h: a fighter on the left is shot by the left window gun only: ' + fireAt([-150, 0, -20]));
        ok(fired(fireAt([150, 0, -20])) === '4', 'he111h: a fighter on the right is shot by the right window gun only: ' + fireAt([150, 0, -20]));
        const far = fireAt([0, 0, 600]);
        ok(far.every((n) => n === 0), 'he111h: nothing is fired beyond the range: ' + far);
        const p0 = ww2NewPlane(K, [0, 3000, 0], 0, 0);
        ok(p0.turretAmmo.length === 5 && p0.turretAmmo.every((n) => n === spec.gun.ammo) && p0.turretT.length === 5, 'he111h: new plane turret state');
      }
      // 피격 상자: 앞 · 옆 · 뒤 · 아래에서 쏘면 제 부위를 맞힌다 (쌍발은 엔진이 왼쪽 · 오른쪽으로 나뉜다)
      {
        const front = [0, 0, -1], rear = [0, 0, 1], up = [0, 1, 0], down = [0, -1, 0], sideL = [1, 0, 0], sideR = [-1, 0, 0];
        const cases = [
          ['pilot', [0, 0.3, 14], front], ['pilot', [0, 1.2, 14], front], ['engineL', [-3.4, -0.3, 14], front], ['engineR', [3.4, -0.3, 14], front],
          ['fuel', [0, -12, 2.2], up], ['fuel', [0, 12, 2.2], down], ['wingL', [-6, -0.3, -14], rear], ['wingR', [6, -0.3, -14], rear], ['wingL', [-10.5, 12, 0], down], ['wingR', [10.5, -12, 0], up],
          ['wingL', [-16, -0.1, 0], sideL], ['tail', [0, 0.5, -14], rear], ['tail', [0, 2.0, -14], rear], ['tail', [3, 0.32, -14], rear], ['fuselage', [0, 12, -3], down], ['fuselage', [16, 0, -3], sideR],
        ];
        for (const [part, from, dir] of cases) {
          const t = shoot(K, 'spit1', from, dir, 9);
          ok(t.lastHit === part, 'he111h: a shot at ' + from.join(',') + ' must hit ' + part + ' but hit ' + t.lastHit);
          if (part !== 'fuselage') ok(t.hp[part] === Math.max(0, spec.hp[part] - 9), 'he111h: ' + part + ' must lose the shell damage: ' + t.hp[part]);
        }
        const l = shoot(K, 'spit1', [-3.4, -0.3, 14], front, 9), r = shoot(K, 'spit1', [3.4, -0.3, 14], front, 9);
        ok(l.hp.engineL < spec.hp.engineL && l.hp.engineR === spec.hp.engineR && r.hp.engineR < spec.hp.engineR && r.hp.engineL === spec.hp.engineL && l.hp.engine === undefined, 'he111h: left and right engines are separate parts');
      }
      // 히트박스와 3D 모델의 형상이 맞다
      {
        const faces = WW2_MODELS[K], do17Faces = WW2_MODELS.do17z;
        ok(Array.isArray(faces) && faces.length > 150 && faces.every((f) => f.pts.length >= 3 && f.pts.every((q) => q.length === 3 && q.every(Number.isFinite))), 'he111h: model must build');
        const boxes = (name) => spec.hitBoxes.filter((bx) => bx[0] === name);
        const names = Array.from(new Set(spec.hitBoxes.map((bx) => bx[0]))).sort().join();
        ok(names === 'engineL,engineR,fuel,fuselage,pilot,tail,wingL,wingR', 'he111h: hit box names ' + names);
        ok(spec.hitBoxes.every(([, a, bb]) => [0, 1, 2].every((i) => a[i] < bb[i])), 'he111h: boxes must have min < max');
        // 좌우 대칭: 왼쪽 상자마다 x 를 뒤집은 오른쪽 상자가 있다
        const mirrored = (l, r) => l[1][0] === -r[2][0] && l[2][0] === -r[1][0] && l[1][1] === r[1][1] && l[2][1] === r[2][1] && l[1][2] === r[1][2] && l[2][2] === r[2][2];
        for (const [ln, rn] of [['engineL', 'engineR'], ['wingL', 'wingR']]) {
          const L = boxes(ln), R = boxes(rn);
          ok(L.length === R.length && L.every((lb) => R.some((rb) => mirrored(lb, rb))), 'he111h: ' + ln + ' and ' + rn + ' boxes must mirror (' + L.length + '/' + R.length + ')');
        }
        ok(spec.hitBoxes.every(([n, a, bb]) => (/^(engine|wing)/.test(n)) ? true : a[0] === -bb[0]), 'he111h: centre boxes must be symmetric');
        // 엔진실: 모델의 왼쪽 · 오른쪽 엔진실과 상자의 x · y 범위가 같고, 프로펠러 축이 엔진 상자 앞에 있다
        const nacL = extOf(faces, (f) => f.part === 'engine' && f.pts.every((q) => q[0] < 0)), nacR = extOf(faces, (f) => f.part === 'engine' && f.pts.every((q) => q[0] > 0));
        ok(nacL[1][0] < 0 && nacR[0][0] > 0 && Math.abs(nacL[0][0] + nacR[1][0]) < 1e-9, 'he111h: two nacelles, mirrored');
        const eL = boundsOf(boxes('engineL')), eR = boundsOf(boxes('engineR'));
        ok([0, 1].every((i) => Math.abs(eL[0][i] - nacL[0][i]) < 0.15 && Math.abs(eL[1][i] - nacL[1][i]) < 0.15 && Math.abs(eR[0][i] - nacR[0][i]) < 0.15 && Math.abs(eR[1][i] - nacR[1][i]) < 0.15), 'he111h: engine boxes must sit on the nacelles ' + JSON.stringify(eL) + ' ' + JSON.stringify(nacL));
        ok(eL[0][2] >= nacL[0][2] && eL[1][2] <= nacL[1][2] + 0.2 && eR[1][2] <= nacR[1][2] + 0.2, 'he111h: engine boxes must stay inside the nacelle length');
        const props = faces.filter((f) => f.part === 'prop');
        const pc = props.map((f) => f.pts.reduce((s, q) => [s[0] + q[0] / f.pts.length, s[1] + q[1] / f.pts.length, s[2] + q[2] / f.pts.length], [0, 0, 0]));
        ok(props.length === 2 && pc.some((c) => Math.abs(c[0] - (eL[0][0] + eL[1][0]) / 2) < 0.15) && pc.some((c) => Math.abs(c[0] - (eR[0][0] + eR[1][0]) / 2) < 0.15) && pc.every((c) => c[2] >= eL[1][2] - 0.1 && c[2] <= eL[1][2] + 0.4), 'he111h: each propeller sits on its engine axis in front of the engine box');
        // 날개 · 꼬리 · 동체 · 조종석
        const wing = extOf(faces, (f) => f.part === 'wing' && f.layer !== 'accent'), wb = boundsOf(boxes('wingL').concat(boxes('wingR')));
        ok([0, 1, 2].every((i) => wb[0][i] <= wing[0][i] + 0.05 && wb[1][i] >= wing[1][i] - 0.05) && Math.abs(wb[1][0] - wing[1][0]) < 0.2 && Math.abs(wb[0][0] - wing[0][0]) < 0.2, 'he111h: wing boxes must cover the wing ' + JSON.stringify(wb) + ' ' + JSON.stringify(wing));
        const tailM = extOf(faces, (f) => f.part === 'tail'), tb = boundsOf(boxes('tail'));
        ok([0, 1, 2].every((i) => tb[0][i] <= tailM[0][i] + 0.05 && tb[1][i] >= tailM[1][i] - 0.05 && Math.abs(tb[0][i] - tailM[0][i]) < 0.7 && Math.abs(tb[1][i] - tailM[1][i]) < 0.7), 'he111h: tail box must fit the tail ' + JSON.stringify(tb) + ' ' + JSON.stringify(tailM));
        const body = extOf(faces, (f) => f.part === 'fuselage'), all = boundsOf(spec.hitBoxes), fus = boundsOf(boxes('fuselage').concat(boxes('pilot')).concat(boxes('fuel')));
        ok(Math.abs(all[1][2] - body[1][2]) < 0.2 && Math.abs(all[0][2] - body[0][2]) < 0.25 && Math.abs(all[0][0] - wing[0][0]) < 0.2 && Math.abs(all[1][0] - wing[1][0]) < 0.2, 'he111h: all boxes together must match the model length and span');
        ok(Math.abs(fus[1][2] - body[1][2]) < 0.2 && fus[0][0] >= body[0][0] - 0.1 && fus[1][0] <= body[1][0] + 0.1 && fus[1][1] >= body[1][1] - 0.1 && fus[0][1] <= body[0][1] + 0.1, 'he111h: fuselage boxes must reach the nose and fit the body');
        const can = extOf(faces, (f) => f.part === 'canopy'), pb = boxes('pilot')[0];
        ok(pb[1][2] >= can[0][2] && pb[2][2] <= can[1][2] + 0.15 && pb[2][1] <= can[1][1] + 0.1 && pb[1][0] >= can[0][0] - 0.3 && pb[2][0] <= can[1][0] + 0.3 && can[1][1] > body[1][1] + 0.1, 'he111h: pilot box must sit in the glazed nose ' + JSON.stringify(pb));
        ok(inBox(spec.cockpit, pb), 'he111h: cockpit inside the pilot box');
        ok(spec.fuelTankZ[0] === boxes('fuel')[0][1][2] && spec.fuelTankZ[1] === boxes('fuel')[0][2][2], 'he111h: fuelTankZ must match the fuel box');
        ok(gapsAlong(spec, 2, [0, 0.2, 0], -8.2, 8.2).length === 0, 'he111h: no hole along the fuselage ' + gapsAlong(spec, 2, [0, 0.2, 0], -8.2, 8.2).join());
        ok(gapsAlong(spec, 0, [0, -0.1, 0], 0.9, 11.2).length === 0, 'he111h: no hole along the wing ' + gapsAlong(spec, 0, [0, -0.1, 0], 0.9, 11.2).join());
        // 모델 형상: 타원 날개, 수직미익 하나, 한 단 올라간 유리 조종석, 철십자만
        const stations = [];
        for (const f of faces) if (f.part === 'wing' && f.layer !== 'accent') for (const q of f.pts) if (q[0] > 0) stations.push(q);
        const chordAt = (x) => { const zs = stations.filter((q) => Math.abs(q[0] - x) < 1e-6).map((q) => q[2]); return zs.length ? Math.max.apply(null, zs) - Math.min.apply(null, zs) : NaN; };
        const xsW = Array.from(new Set(stations.map((q) => +q[0].toFixed(3)))).sort((p, q) => p - q);
        const chords = xsW.map(chordAt);
        ok(chords.every((c, i) => i === 0 || c <= chords[i - 1] + 1e-9) && chords[0] > 4.5 && chords[chords.length - 1] < 0.5 && xsW[xsW.length - 1] === 11.3 && chords[Math.floor(chords.length / 2)] < chords[0] * 0.95, 'he111h: elliptical wing chords ' + chords.map((c) => c.toFixed(2)).join(' '));
        let area = 2 * 0.85 * chords[0];   // 동체 아래 중앙부
        for (let i = 0; i + 1 < xsW.length; i++) area += 2 * (xsW[i + 1] - xsW[i]) * (chords[i] + chords[i + 1]) / 2;
        ok(Math.abs(area - spec.S) < spec.S * 0.08, 'he111h: the model wing area must match S: ' + area.toFixed(1) + ' vs ' + spec.S);
        const rootThick = (fs) => { const ys = []; for (const f of fs) if (f.part === 'wing' && f.layer !== 'accent') for (const q of f.pts) if (Math.abs(q[0]) < 0.9) ys.push(q[1]); return Math.max.apply(null, ys) - Math.min.apply(null, ys); };
        ok(rootThick(faces) >= 0.6 && rootThick(do17Faces) < 0.3, 'he111h: wing root thickness ' + rootThick(faces).toFixed(2));
        const fins = faces.filter((f) => f.part === 'tail' && f.pts.every((q) => q[0] === f.pts[0][0] && q[0] === 0));
        ok(fins.length === 1 && !faces.some((f) => f.part === 'tail' && f.pts.every((q) => q[0] === f.pts[0][0] && q[0] !== 0)), 'he111h: exactly one fin on the centre line (the Do 17 has twin fins)');
        ok(can[1][2] > 8.1 && can[1][1] > 1.3 && faces.filter((f) => f.part === 'canopy').length === 9, 'he111h: glazed nose and raised cockpit ' + faces.filter((f) => f.part === 'canopy').length);
        ok(lopsidedOf(faces).length === 0, 'he111h: model must be left-right symmetric (' + lopsidedOf(faces).length + ' faces without a mirror)');
        const accent = faces.filter((f) => f.layer === 'accent');
        ok(accent.length === 8 && accent.every((f) => f.pts.length === 4 && (f.col[0] === 235 || f.col[0] === 20)) && accent.every((f) => { const cx = f.pts.reduce((s, q) => s + q[0], 0) / 4, cz = f.pts.reduce((s, q) => s + q[2], 0) / 4; return Math.abs(Math.abs(cx) - 6.4) < 1e-9 && Math.abs(cz + 0.2) < 1e-9; }), 'he111h: only the plain Balkenkreuz (white and black bars) on the wings');
        for (const part of ['fuselage', 'wing', 'tail', 'engine', 'nose', 'prop', 'canopy']) ok(faces.some((f) => f.part === part), 'he111h: model part ' + part);
        ok(faces.filter((f) => f.part === 'engine').length === 32 && faces.filter((f) => f.part === 'nose').length === 16, 'he111h: two nacelles and two spinners');
        ok(!shared(K, faces), 'he111h: model must not share faces with another model');
      }
      // 편대 비행: 임무 속도 · 고도에서 자리를 지키고, 과열하지 않고, 출력 여유가 있다
      for (const alt of [WW2_BOB0710.alt, 5000]) {
        const w = ww2NewWorld(3);
        w.form = { pos: [0, alt, -2000], speed: WW2_BOB0710.speed };
        const p = ww2NewPlane(K, [0, alt, -2000], 0, WW2_BOB0710.speed, { assist: { rudder: true, radiator: true } });
        p.offset = [0, 0, 0]; p.throttle = 0.6; p.home = false; p.rand = w.rand; w.planes.push(p);
        let tmax = 0, thr = 0, thrSum = 0, thrN = 0;
        for (let i = 0; i < 60 * 180; i++) { w.form.pos[2] += w.form.speed * DT; ww2BomberStep(w, p); ww2StepPlane(p, DT); tmax = Math.max(tmax, p.temp); if (i >= 60 * 150) { thrSum += p.throttle; thrN++; } }
        thr = thrSum / thrN;   // 마지막 30초 평균 (처음 몇 초는 편대 자리를 잡느라 최대 출력이 나온다)
        ok(p.alive && engFull(p) && Math.abs(p.pos[1] - alt) < 60 && Math.abs(V.len(p.vel) - WW2_BOB0710.speed) < 10 && Math.abs(p.pos[2] - w.form.pos[2]) < 100, 'he111h must hold formation at ' + alt + ' m: alt ' + p.pos[1].toFixed(0) + ' speed ' + V.len(p.vel).toFixed(1) + ' gap ' + (p.pos[2] - w.form.pos[2]).toFixed(0));
        ok(tmax < 110 && thr < 0.9, 'he111h cruise at ' + alt + ' m: temperature ' + tmax.toFixed(0) + ' throttle ' + thr.toFixed(2));
        res[K]['cruiseTemp' + alt] = tmax; res[K]['cruiseThrottle' + alt] = thr;
      }
      // 액랭: 냉각수 누출 · 과열 · 비상 출력 초과. 공랭 Do 17 은 그대로이고 난수도 더 쓰지 않는다
      {
        for (const part of ['engineL', 'engineR']) {
          const strike = (key, r) => {
            const w = ww2NewWorld(5), a = ww2NewPlane(key, [0, 3000, 0], 0, 110);
            let n = 0;
            w.rand = () => { n++; return r; };
            ww2Damage(w, a, part, 1, false, null);
            return { a, n };
          };
          ok(strike(K, 0.01).a.coolantLeak && !strike(K, 0.99).a.coolantLeak, 'he111h: ' + part + ' hit must puncture the coolant by chance');
          const dd = strike('do17z', 0.01);
          ok(!dd.a.coolantLeak && dd.n === 1, 'do17z: ' + part + ' hit must stay air cooled, one random draw: ' + dd.n);
        }
        const engine = (key, edit) => {
          const a = ww2NewPlane(key, [0, 2000, 0], 0, 110);
          let n = 0;
          a.rand = () => { n++; return 0; };
          a.throttle = 1; edit(a);
          for (let i = 0; i < 60; i++) ww2StepEngine(a, ww2Rho(2000), 120, DT);
          return { a, n };
        };
        const hot = (a) => { a.temp = 150; };
        const boost = (a) => { a.wep = true; a.wepLeft = 0; };
        for (const [name, edit] of [['overheat', hot], ['boost past the limit', boost]]) {
          const bb = engine(K, edit).a, dd = engine('do17z', edit);
          ok(bb.hp.engineL < spec.hp.engineL && bb.hp.engineR < spec.hp.engineR && bb.hp.engine === undefined, 'he111h: ' + name + ' must damage both engines ' + JSON.stringify(bb.hp));
          ok(dd.a.hp.engineL === do17.hp.engineL && dd.a.hp.engineR === do17.hp.engineR && dd.n === 0 && dd.a.wepHits === 0, 'do17z: ' + name + ' must not damage the air-cooled engines');
        }
        // 냉각수가 새면 순항 중에도 결국 엔진이 상한다 (공랭 Do 17 은 멀쩡하다)
        const leakCruise = (key) => {
          const w = ww2NewWorld(4), alt = WW2_BOB0710.alt;
          w.form = { pos: [0, alt, -2000], speed: WW2_BOB0710.speed };
          const p = ww2NewPlane(key, [0, alt, -2000], 0, WW2_BOB0710.speed, { assist: { rudder: true, radiator: true } });
          p.offset = [0, 0, 0]; p.throttle = 0.6; p.home = false; p.rand = w.rand; w.planes.push(p);
          ww2PunctureCoolant(p, false);
          let t = 0;
          for (; t < 900 && p.alive && engParts(key).every((part) => p.hp[part] > 0); t += DT) { w.form.pos[2] += w.form.speed * DT; ww2BomberStep(w, p); ww2StepPlane(p, DT); }
          return { p, t };
        };
        const lk = leakCruise(K), ld = leakCruise('do17z');
        ok(lk.p.coolant < 0.3 && engParts(K).some((part) => lk.p.hp[part] <= 0) && lk.t > 120 && lk.t < 880, 'he111h: one coolant hole must kill an engine on a long flight: ' + lk.t.toFixed(0) + ' coolant ' + lk.p.coolant.toFixed(2));
        ok(engFull(ld.p) && ld.t >= 899, 'do17z: the coolant hole must not matter to an air-cooled engine: ' + ld.t.toFixed(0));
        res[K].coolantFailS = lk.t;
      }
    }

    // ===== SBD-3 Dauntless (플레이어 조종 공격기: attacker) =====
    // 위쪽 FIGHTERS 순회(AI 공중전 · 급강하 이탈 · 선회 공방 · 비상 출력)는 공격기를 빼므로 여기서 직접 본다:
    // 분류, 수평 속도 · 상승 · 실속 · 선회, 기수 기총 · 후방 총좌, 급강하 브레이크 종단속도(제원 계산 + fm 힘 균형), 투하 무장, 피격 상자, 모델 · 표식
    {
      const K = 'sbd3', spec = WW2_AIRCRAFT[K], s = res[K] = {};
      const ordM = spec.ordnance ? spec.ordnance.massKg : 0;
      // ---- 분류: 공격기는 전투기도 폭격기도 아니다 ----
      ok(ATTACKERS.includes(K) && !FIGHTERS.includes(K) && spec.attacker === true && !spec.bomber, 'sbd3: an attacker, neither fighter nor bomber');
      ok(ATTACKERS.every((k) => !WW2_AIRCRAFT[k].bomber && (WW2_AIRCRAFT[k].nation === 'us' ? WW2_AIRCRAFT[k].side === 'raf' : WW2_AIRCRAFT[k].nation === 'ijn' && WW2_AIRCRAFT[k].side === 'lw')
        && !!WW2_AIRCRAFT[k].turrets === !!WW2_AIRCRAFT[k].gun), 'every attacker: not a bomber, team follows nation (us raf, ijn lw), turrets come with a gun');
      ok(spec.name === 'SBD-3 Dauntless' && spec.side === 'raf' && spec.nation === 'us' && !isTwin(K) && !spec.slats, 'sbd3: name team nation single-engine');
      {   // 중첩 객체 참조 공유 금지
        const mine = refs(spec, new Set());
        for (const k of Object.keys(WW2_AIRCRAFT)) {
          if (k === K) continue;
          let n = 0;
          refs(WW2_AIRCRAFT[k], new Set()).forEach((o) => { if (mine.has(o)) n++; });
          ok(n === 0, 'sbd3: nested objects must not be shared with ' + k + ' (' + n + ')');
        }
      }
      // ---- 형식 ----
      ok(spec.hp.engineL === undefined && Object.keys(spec.hp).sort().join() === 'engine,fuel,pilot,tail,wingL,wingR' && Object.values(spec.hp).every((v) => Number.isFinite(v) && v > 0), 'sbd3: single-engine hp keys ' + Object.keys(spec.hp));
      ok(Object.keys(WW2_FIGHTER_HP).every((k) => spec.hp[k] >= WW2_FIGHTER_HP[k]) && hpSum(spec) > hpSum(spit) * 1.3, 'sbd3: a sturdy dive bomber: ' + hpSum(spec) + ' vs Spitfire ' + hpSum(spit));
      ok(['mass', 'S', 'span', 'e', 'cd0', 'cl0', 'clMax', 'stallDeg', 'stallSharp', 'fuel', 'sfc', 'seal', 'roll', 'stickG', 'guns', 'converge', 'sight', 'cockpit', 'gearH', 'fuelTankZ', 'hp', 'hitBoxes', 'engine', 'turrets', 'gun', 'diveBrake', 'ordnance'].every((f) => spec[f] !== undefined), 'sbd3: every field of the fighter entries plus turrets, gun, diveBrake and ordnance must exist');
      ok(['rated', 'wep', 'propEff', 'staticThrust', 'negGCut', 'name', 'liquidCooled'].every((f) => spec.engine[f] !== undefined) && spec.engine.name === 'R-1820-52' && spec.engine.liquidCooled === false && spec.engine.negGCut === false, 'sbd3: engine fields (air-cooled radial)');
      ok(spec.engine.wep.type === 'boost' && spec.engine.wep.limit > 0 && spec.engine.wep !== spec.engine.rated && ['sl', 'peak', 'peakAlt'].every((f) => spec.engine.wep[f] === spec.engine.rated[f]), 'sbd3: no emergency power (boost curve equals the rated curve, separate object)');
      ok(spec.span === 12.66 && spec.S === 30.2 && spec.fuel >= 650 && spec.fuel <= 760 && spec.seal === 'full' && spec.gearH > 1.6 && spec.gearH < 2.6, 'sbd3: span, area, fuel 260 US gal, self-sealing tanks, gear height');
      {
        const sl = ww2CurvePower(spec.engine.rated, 0) / HP, alt5 = ww2CurvePower(spec.engine.rated, 5000) / HP;
        ok(sl > 970 && sl < 1030 && alt5 < sl && alt5 > sl * 0.75, 'sbd3: R-1820-52 1,000 hp at sea level, lower at 5,000 m: ' + sl.toFixed(0) + ' ' + alt5.toFixed(0));
        ok(spec.engine.staticThrust > 9000 && spec.engine.staticThrust < 13000 && spec.engine.propEff >= 0.78 && spec.engine.propEff <= 0.85, 'sbd3: static thrust and propeller efficiency');
      }
      // ---- 중량: mass 는 폭탄을 뺀 값, 폭탄은 따로 ----
      ok(spec.ordnance.type === 'bomb' && spec.ordnance.massKg === 454 && spec.ordnance.name === '1,000lb' && Object.keys(spec.ordnance).sort().join() === 'massKg,name,type', 'sbd3: ordnance 1,000lb bomb 454 kg');
      ok(Math.abs(spec.ordnance.massKg / 0.45359 - 1000) < 10, 'sbd3: 454 kg is 1,000 lb');
      ok(spec.mass >= 3600 && spec.mass <= 3900 && spec.mass + ordM >= 4100 && spec.mass + ordM <= 4300, 'sbd3: mass excludes the bomb, with the bomb about 4.2 t: ' + spec.mass + ' + ' + ordM);
      // ---- 성능 (폭탄 없음 · 폭탄 있음) ----
      const perf = (extra) => {
        const o = {};
        const mk = (pos, spd, opt) => { const p = ww2NewPlane(K, pos, 0, spd, opt); if (extra) p.spec = Object.assign({}, p.spec, { mass: p.spec.mass + extra }); return p; };
        for (const [name, alt] of [['sl', 100], ['high', 5000]]) {
          const p = mk([0, alt, 0], 120, { assist: { rudder: true } });
          p.throttle = 1;
          for (let i = 0; i < 60 * 200; i++) { level(p, alt); ww2StepPlane(p, DT); }
          o[name] = V.len(p.vel) * 3.6; o[name + 'Temp'] = p.temp;
          ok(p.alive && Math.abs(p.pos[1] - alt) < 120 && p.pos.every(Number.isFinite), 'sbd3 level flight lost ' + name + ' ' + p.pos[1].toFixed(0));
        }
        {
          const p = mk([0, 1000, 0], 75, { assist: { rudder: true } });
          p.throttle = 1;
          let y0 = 0;
          for (let i = 0; i < 60 * 45; i++) {
            p.ctrl.roll = clamp(-Math.atan2(-p.B.r[1], p.B.u[1]) * 2 - p.w.p * 0.4, -1, 1);
            p.ctrl.pitch = clamp((V.len(p.vel) - 75) * 0.02 + (0.25 - Math.asin(p.B.f[1])) * 0.3, -0.4, 0.5);
            ww2StepPlane(p, DT);
            if (i === 60 * 15) y0 = p.pos[1];
          }
          o.climb = (p.pos[1] - y0) / 30;
        }
        {
          const p = mk([0, 2000, 0], 90, { assist: { rudder: true } });
          p.throttle = 0;
          let minIas = 999;
          for (let i = 0; i < 60 * 120 && !p.stalled; i++) { level(p, 2000); p.ctrl.pitch = clamp(p.ctrl.pitch * 3, -0.6, 1); ww2StepPlane(p, DT); minIas = Math.min(minIas, p.ias * 3.6); }
          o.stall = minIas;
        }
        {
          let best = 999;
          for (const bankDeg of [60, 65, 70, 74, 77]) {
            const p = mk([0, 1000, 0], 100, { assist: { rudder: true } });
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
          o.turn = best;
        }
        return o;
      };
      s.clean = perf(0); s.loaded = perf(ordM);
      const c = s.clean, ld = s.loaded;
      near(c.sl, 370, 0.05, 'SBD-3 sea level km/h');
      near(c.high, 400, 0.05, 'SBD-3 5000m km/h');
      near(c.climb, 8, 0.15, 'SBD-3 climb m/s (no bomb)');
      near(c.stall, 135, 0.08, 'SBD-3 stall km/h (no bomb)');
      ok(c.turn > res.spit1.turn + 3 && c.turn < res.bf110c4.turn + 2, 'SBD-3 sustained turn must sit between the Spitfire and the Bf 110 ' + c.turn.toFixed(1));
      ok(c.slTemp <= WW2_HEAT.capC + 1 && c.highTemp <= WW2_HEAT.capC, 'SBD-3 full throttle must not overheat: ' + c.slTemp.toFixed(0) + ' ' + c.highTemp.toFixed(0));
      ok(c.sl < res.hurricane1.sl - 25 && c.high < res.hurricane1.high - 70 && c.sl < res.spit1.sl - 50 && c.climb < res.hurricane1.climb - 3, 'SBD-3 must be clearly slower and climb worse than the fighters');
      ok(c.high > c.sl + 15, 'SBD-3 must be faster at 5,000 m than at sea level');
      ok(ld.sl < c.sl && ld.high < c.high && ld.climb < c.climb * 0.92 && ld.climb > 4.5 && ld.stall > c.stall * 1.04 && ld.stall < c.stall * 1.09, 'SBD-3 with the bomb: slower, worse climb, higher stall ' + JSON.stringify(ld));
      ok(ld.turn > c.turn * 0.85 && ld.turn < c.turn * 1.2 && ld.turn > res.spit1.turn + 3, 'SBD-3 with the bomb keeps a similar sustained turn (the lap search is coarse) ' + ld.turn.toFixed(1) + ' ' + c.turn.toFixed(1));
      ok(rollMax(spec) < rollMax(spit) * 0.75 && rollMax(spec) > rollMax(spit) * 0.4 && ww2Table(spec.stickG, 650) < ww2Table(spit.stickG, 650), 'SBD-3: duller roll and stiffer elevator at speed than the Spitfire ' + rollMax(spec));
      ok(ww2Table(spec.stickG, 450) >= 5, 'SBD-3 must be able to pull out of a dive at 450 km/h with at least 5 G');
      // ---- 급강하 브레이크: 70도 평형 속도를 제원에서 계산하고, fm.js 의 힘 균형과 맞는지 본다 ----
      {
        const db = spec.diveBrake;
        ok(Object.keys(db).sort().join() === 'angleDeg,cd,deployT,retractT,termKmh' && Object.values(db).every((v) => Number.isFinite(v) && v > 0), 'sbd3: diveBrake fields ' + Object.keys(db));
        ok(db.angleDeg === 70 && db.deployT > 1 && db.deployT < db.retractT && db.retractT < 15 && db.cd > 0.05 && db.cd < 0.2, 'sbd3: diveBrake 70 degree standard dive, slow to deploy and slower to retract');
        // 경로 방향 힘의 균형: m g sin(g) = q S CD. CD = cd0 + (브레이크 cd) + 유도항력 + 닫힌 냉각기(0.0035 x 0.15) + 스로틀 0 의 정지 프로펠러 저항(fm.js: 추력 -0.12 q, 0.12 m² 상당)
        const term = (extra, brake) => {
          const m = spec.mass + extra, sn = Math.sin(db.angleDeg * D2R), cs = Math.cos(db.angleDeg * D2R), AR = spec.span * spec.span / spec.S;
          let q = 9000;
          for (let i = 0; i < 80; i++) { const cl = m * G0 * cs / (q * spec.S); q = m * G0 * sn / (spec.S * (spec.cd0 + (brake ? db.cd : 0) + cl * cl / (Math.PI * spec.e * AR) + 0.0035 * 0.15 + 0.12 / spec.S)); }
          return Math.sqrt(2 * q / 1.225) * 3.6;
        };
        const tLoaded = term(ordM, true), tClean = term(0, true), tNone = term(ordM, false);
        s.diveTermLoaded = tLoaded; s.diveTermClean = tClean; s.diveTermNoBrake = tNone;
        ok(tLoaded >= 440 && tLoaded <= 470 && Math.abs(tLoaded - db.termKmh) <= db.termKmh * 0.015, 'sbd3: 70 degree dive with the brake and the bomb must settle at 440 to 470 km/h IAS and match termKmh: ' + tLoaded.toFixed(1) + ' vs ' + db.termKmh);
        ok(tClean < tLoaded - 10 && tClean > 400, 'sbd3: after the drop the equilibrium is lower ' + tClean.toFixed(1));
        ok(tNone > tLoaded * 1.8, 'sbd3: the brake must cut the dive speed to less than half: ' + tNone.toFixed(0) + ' vs ' + tLoaded.toFixed(0));
        // fm.js 에서 그 속도 · 그 경로의 경로 방향 가속도가 0 에 가깝다 (브레이크는 cd0 에 더하고 질량에는 폭탄을 더해 본다)
        const balance = (ias, extra, brake) => {
          const sp = Object.assign({}, spec, { cd0: spec.cd0 + (brake ? db.cd : 0), mass: spec.mass + extra });
          const p = ww2NewPlane(K, [0, 3000, 0], 0, 100); p.spec = sp; p.throttle = 0; p.rad = 0.15;
          const g = db.angleDeg * D2R, rho = ww2Rho(3000), tas = ias / 3.6 / Math.sqrt(rho / 1.225), q = 0.5 * rho * tas * tas;
          const cla = (sp.clMax - sp.cl0) / (sp.stallDeg * D2R), cl = sp.mass * G0 * Math.cos(g) / (q * sp.S);
          const th = -g + (cl - sp.cl0) / cla;   // 기수 피치각 = 경로각 + 받음각
          const f = [0, Math.sin(th), Math.cos(th)], r = [1, 0, 0];
          p.B = { r, u: V.cross(f, r), f }; p.vel = [0, -Math.sin(g) * tas, Math.cos(g) * tas];
          const v0 = p.vel.slice(), vh = V.mul(v0, 1 / V.len(v0));
          ww2StepPlane(p, 1 / 600);
          return V.dot(V.sub(p.vel, v0), vh) * 600;
        };
        s.balance = balance(tLoaded, ordM, true);
        ok(Math.abs(s.balance) < 0.2 && Math.abs(balance(tClean, 0, true)) < 0.2 && Math.abs(balance(tNone, ordM, false)) < 0.2, 'sbd3: the computed dive equilibrium must balance in fm.js: ' + [s.balance, balance(tClean, 0, true), balance(tNone, ordM, false)].join(' '));
        ok(balance(tLoaded * 1.1, ordM, true) < -0.5 && balance(tLoaded * 0.9, ordM, true) > 0.5, 'sbd3: faster than the equilibrium the dive slows, slower it still accelerates');
        // 실속 속도는 폭탄을 달면 질량 비의 제곱근만큼 커진다
        const pa = ww2NewPlane(K, [0, 2000, 0], 0, 100), pb = ww2NewPlane(K, [0, 2000, 0], 0, 100);
        pb.spec = Object.assign({}, pb.spec, { mass: spec.mass + ordM });
        ok(Math.abs(ww2StallSpeed(pb) / ww2StallSpeed(pa) - Math.sqrt((spec.mass + ordM) / spec.mass)) < 1e-9, 'sbd3: the stall speed scales with the square root of the mass');
      }
      // ---- 기수 기총: 카울 위 동조 .50 2정 ----
      const g = spec.guns[0];
      ok(spec.guns.length === 1 && g.name === '.50 Browning M2' && g.pos.length === 2 && g.ammo === 360 && !g.belt && !g.shell && g.muzzle >= 860 && g.muzzle <= 900 && g.rpm >= 600 && g.rpm <= 800, 'sbd3: two .50 M2 in the nose, synchronized rate');
      ok(g.dmg > spit.guns[0].dmg && g.dmg < f109.guns[1].dmg && g.drag < spit.guns[0].drag && g.drag > f109.guns[1].drag, 'sbd3: .50 hits harder than a .303 and lighter than a 20 mm shell');
      ok(g.pos.every((m) => m.length === 3 && m.every(Number.isFinite) && g.pos.some((o) => o[0] === -m[0] && o[1] === m[1] && o[2] === m[2])) && g.pos.every((m) => Math.abs(m[0]) < 0.5 && inBox(m, spec.hitBoxes.find((b) => b[0] === 'engine'))), 'sbd3: muzzles mirrored, inside the cowl');
      ok(spec.converge >= 200 && spec.converge <= 300 && spec.sight.range === spec.converge, 'sbd3: convergence');
      {
        const w = ww2NewWorld(5), a = ww2NewPlane(K, [0, 3000, 0], 0, 110);
        ok(a.ammo.join() === '720' && a.hp !== spec.hp && a.hp.engine === spec.hp.engine && a.turretAmmo.join() === String(spec.gun.ammo), 'sbd3: new plane state ' + a.ammo + ' ' + a.turretAmmo);
        ww2FireGuns(w, a, true, DT);
        ok(w.bullets.length === 2 && w.bullets.every((b) => b.g === g && b.kind === undefined) && w.bullets.map((b) => +b.pos[0].toFixed(2)).sort((p, q) => p - q).join() === '-0.3,0.3', 'sbd3: one volley is two rounds, one from each muzzle');
        for (let i = 0; i < 60; i++) ww2FireGuns(w, a, true, DT);
        const used = 720 - a.ammo[0];
        ok(used > 2 * 0.8 * g.rpm / 60 && used <= 2 * 1.3 * g.rpm / 60 + 2 && a.fired === used, 'sbd3: one second of fire spends ' + used);
        for (let i = 0; i < 60 * 60 && a.ammo[0] > 0; i++) ww2FireGuns(w, a, true, DT);
        ok(a.ammo[0] === 0, 'sbd3: guns run dry without going negative');
      }
      {   // 수렴 거리의 표적에 맞고 격추한다
        const w = ww2NewWorld(7), a = ww2NewPlane(K, [0, 3000, 0], 0, 110), b = ww2NewPlane('bf109e', [0, 3000, spec.converge], 0, 110);
        w.planes.push(a, b);
        let t = 0;
        for (; t < 15 && b.alive; t += DT) {
          b.pos = [a.pos[0], a.pos[1] + spec.cockpit[1], a.pos[2] + spec.converge]; b.vel = a.vel.slice();
          ww2FireGuns(w, a, true, DT); ww2StepBullets(w, DT);
          a.pos = V.madd(a.pos, a.vel, DT);
        }
        s.killTime = t; s.hitRate = a.hits / Math.max(1, a.fired);
        ok(a.hits > 5 && !b.alive, 'sbd3: guns must hit and kill at convergence: hits ' + a.hits + ' ' + b.alive);
      }
      {   // 조준기: 고정 십자선 + 표시용 원 (GM2 와 같은 의미). 100mph 로 가로지르는 적은 원 위에서 맞고 서 있는 적은 맞지 않는다
        const sight = spec.sight;
        ok(sight && Object.keys(sight).sort().join() === 'range,ringDeg,span' && sight.span === 12 && sight.ringDeg > 2.5 && sight.ringDeg < 4.5, 'sbd3: sight fields');
        for (const moving of [true, false]) {
          const w = ww2NewWorld(11), a = ww2NewPlane(K, [0, 3000, 0], 0, 110), b = ww2NewPlane('bf109e', [0, 3000, sight.range], 0, 110);
          w.planes.push(a, b);
          const x0 = -Math.tan(sight.ringDeg * D2R) * sight.range, v = moving ? 44.7 : 0;
          for (let t = 0; t < 0.8; t += DT) {
            b.pos = [x0 + v * (t - 0.05), a.pos[1] + spec.cockpit[1], a.pos[2] + sight.range]; b.vel = V.add(a.vel, [v, 0, 0]);
            ww2FireGuns(w, a, t < 0.1, DT); ww2StepBullets(w, DT);
            a.pos = V.madd(a.pos, a.vel, DT);
          }
          ok(moving ? a.hits > 0 : a.hits === 0, 'sbd3: sight ring deflection ' + (moving ? 'crossing' : 'stationary') + ' hits ' + a.hits);
        }
      }
      // ---- 후방 총좌: 쌍열 .30 한 곳 ----
      {
        const t0 = spec.turrets[0];
        ok(spec.turrets.length === 1 && t0.dir[2] < 0 && t0.cone > 0 && t0.cone <= 90 && spec.gun.name === '.30 Browning M1919 x2' && spec.gun.ammo >= 1000 && spec.gun.rpm >= 1800 && spec.gun.rpm <= 2400 && spec.gun.muzzle >= 800 && spec.gun.muzzle <= 900, 'sbd3: rear turret, twin .30');
        ok(t0.pos[0] === 0 && t0.pos[2] < spec.cockpit[2] && inBox(t0.pos, spec.hitBoxes.find((b) => b[0] === 'fuselage' && b[1][2] < -2)), 'sbd3: the gunner sits behind the pilot, in the gunner section box');
        const w = ww2NewWorld(6), p = ww2NewPlane(K, [0, 3000, 0], 0, 110), e = ww2NewPlane('bf109e', [0, 3020, -200], 0, 110);
        w.planes.push(p, e);
        for (let i = 0; i < 120; i++) { e.pos = V.add(p.pos, [0, 20, -200]); ww2FireTurrets(w, p, DT); w.t += DT; ww2StepBullets(w, DT); }
        const spent = spec.gun.ammo - p.turretAmmo[0];
        ok(spent > 20 && spent < 400 && w.bullets.filter((b) => b.g === spec.gun).length + p.hits > 0, 'sbd3: rear guns must fire at a fighter behind: ' + spent);
        const w2 = ww2NewWorld(6), p2 = ww2NewPlane(K, [0, 3000, 0], 0, 110), e2 = ww2NewPlane('bf109e', [0, 3020, 200], 0, 110);
        w2.planes.push(p2, e2);
        for (let i = 0; i < 120; i++) { e2.pos = V.add(p2.pos, [0, 20, 200]); ww2FireTurrets(w2, p2, DT); w2.t += DT; ww2StepBullets(w2, DT); }
        ok(p2.turretAmmo[0] === spec.gun.ammo, 'sbd3: rear guns must not fire at a fighter in front');
        const w3 = ww2NewWorld(6), p3 = ww2NewPlane(K, [0, 3000, 0], 0, 110), e3 = ww2NewPlane('bf109e', [0, 3000, 0], 0, 110);
        w3.planes.push(p3, e3);
        for (let i = 0; i < 120; i++) { e3.pos = V.add(p3.pos, [200, 0, -35]); ww2FireTurrets(w3, p3, DT); w3.t += DT; ww2StepBullets(w3, DT); }
        ok(p3.turretAmmo[0] === spec.gun.ammo, 'sbd3: rear guns must not fire outside the cone (abeam)');
        const w4 = ww2NewWorld(6), p4 = ww2NewPlane(K, [0, 3000, 0], 0, 110), e4 = ww2NewPlane('spit1', [0, 3020, -200], 0, 110);
        w4.planes.push(p4, e4);
        for (let i = 0; i < 120; i++) { e4.pos = V.add(p4.pos, [0, 20, -200]); ww2FireTurrets(w4, p4, DT); w4.t += DT; ww2StepBullets(w4, DT); }
        ok(p4.turretAmmo[0] === spec.gun.ammo, 'sbd3: rear guns must not fire at a fighter on the same team (Spitfire)');
      }
      // ---- 피격 상자 ----
      {
        const boxes = (name) => spec.hitBoxes.filter((b) => b[0] === name);
        const names = Array.from(new Set(spec.hitBoxes.map((b) => b[0]))).sort().join();
        ok(names === 'engine,fuel,fuselage,pilot,tail,wingL,wingR', 'sbd3: hit box names ' + names);
        ok(spec.hitBoxes.every(([, a, b]) => [0, 1, 2].every((i) => a[i] < b[i])), 'sbd3: boxes must have min < max');
        const wl = boxes('wingL')[0], wr = boxes('wingR')[0];
        ok(wl[1][0] === -wr[2][0] && wl[2][0] === -wr[1][0] && wl[1][1] === wr[1][1] && wl[2][1] === wr[2][1] && wl[1][2] === wr[1][2] && wl[2][2] === wr[2][2], 'sbd3: wingL and wingR must mirror');
        ok(spec.hitBoxes.every(([n, a, b]) => (n === 'wingL' || n === 'wingR') ? true : a[0] === -b[0]), 'sbd3: centre boxes must be symmetric');
        const cases = [
          ['engine', [0, 0.0, 12], [0, 0, -1]], ['pilot', [0, 0.95, 12], [0, 0, -1]], ['fuel', [0, -12, 1.0], [0, 1, 0]],
          ['wingL', [-3, -0.3, -12], [0, 0, 1]], ['wingR', [3, -0.3, -12], [0, 0, 1]], ['wingR', [12, -0.3, -0.5], [-1, 0, 0]], ['wingL', [-5.5, 12, 0.2], [0, -1, 0]],
          ['tail', [0, 0.5, -12], [0, 0, 1]], ['tail', [1.5, 0.2, -12], [0, 0, 1]], ['tail', [0, 1.7, -12], [0, 0, 1]], ['fuselage', [0, 12, -1.5], [0, -1, 0]], ['fuselage', [0, -12, -2], [0, 1, 0]],
        ];
        for (const [part, from, dir] of cases) {
          const t = shoot(K, 'bf109e', from, dir, 9);
          ok(t.lastHit === part, 'sbd3: a shot at ' + from.join(',') + ' must hit ' + part + ' but hit ' + t.lastHit);
          if (part !== 'fuselage') ok(t.hp[part] === Math.max(0, spec.hp[part] - 9), 'sbd3: ' + part + ' must lose the shell damage: ' + t.hp[part]);
        }
      }
      // ---- 모델: 히트박스 정합, 형상, 표식 ----
      {
        // 착륙장치 · 착함 고리(part 'gear' · 'hook')는 옵션이 참일 때만 그려지는 덧붙임이다. 아래 기존 검사는 그 면을 뺀 기본 모델에 그대로 적용하고, 새 파츠는 바로 뒤에서 따로 검사한다
        const allFaces = WW2_MODELS[K], faces = Array.isArray(allFaces) ? allFaces.filter((f) => f.part !== 'gear' && f.part !== 'hook') : allFaces;
        ok(Array.isArray(faces) && faces.length > 200 && faces.every((f) => f.pts.length >= 3 && f.pts.every((q) => q.length === 3 && q.every(Number.isFinite))), 'sbd3: model must build');
        const boxes = (name) => spec.hitBoxes.filter((b) => b[0] === name);
        const wing = extOf(faces, (f) => f.part === 'wing' && f.layer !== 'accent'), wb = boundsOf(boxes('wingL').concat(boxes('wingR')));
        ok([0, 1, 2].every((i) => wb[0][i] <= wing[0][i] + 0.05 && wb[1][i] >= wing[1][i] - 0.05) && Math.abs(wb[1][0] - wing[1][0]) < 0.2, 'sbd3: wing boxes must cover the wing ' + JSON.stringify(wb) + ' ' + JSON.stringify(wing));
        ok(Math.abs(wing[1][0] - spec.span / 2) < 0.05 && Math.abs(wing[0][0] + spec.span / 2) < 0.05, 'sbd3: model span ' + wing[1][0] + ' vs ' + spec.span / 2);
        {   // 날개 넓이: 동체 아래 뿌리를 포함한 사다리꼴 합
          const st = ww2SbdWing();
          let area = 2 * st[0][0] * (st[0][2] - st[0][3]);
          for (let i = 0; i + 1 < st.length; i++) area += 2 * (st[i + 1][0] - st[i][0]) * ((st[i][2] - st[i][3]) + (st[i + 1][2] - st[i + 1][3])) / 2;
          ok(Math.abs(area / spec.S - 1) < 0.04, 'sbd3: model wing area ' + area.toFixed(1) + ' vs ' + spec.S);
        }
        const tailM = extOf(faces, (f) => f.part === 'tail'), tb = boundsOf(boxes('tail'));
        ok([0, 1, 2].every((i) => tb[0][i] <= tailM[0][i] + 0.05 && tb[1][i] >= tailM[1][i] - 0.05) && [0, 1, 2].every((i) => Math.abs(tb[0][i] - tailM[0][i]) < 0.7 && Math.abs(tb[1][i] - tailM[1][i]) < 0.7), 'sbd3: tail box must fit the tail ' + JSON.stringify(tb) + ' ' + JSON.stringify(tailM));
        const body = extOf(faces, (f) => f.part === 'fuselage'), all = boundsOf(spec.hitBoxes), eng = boxes('engine')[0];
        ok(Math.abs(all[1][2] - body[1][2]) < 0.2 && Math.abs(all[0][2] - body[0][2]) < 0.25 && Math.abs(all[0][0] - wing[0][0]) < 0.2 && Math.abs(all[1][0] - wing[1][0]) < 0.2, 'sbd3: all boxes together must match the model length and span');
        ok(eng[2][2] - body[1][2] > -0.1 && eng[2][2] - body[1][2] < 0.1 && eng[2][0] <= body[1][0] + 0.1 && eng[2][0] >= 0.65, 'sbd3: the engine box must sit in the big radial cowl');
        const can = extOf(faces, (f) => f.part === 'canopy'), pb = boxes('pilot')[0];
        ok(pb[1][2] >= can[0][2] && pb[2][2] <= can[1][2] && pb[2][1] <= can[1][1] + 0.05 && pb[1][0] >= can[0][0] - 0.1 && pb[2][0] <= can[1][0] + 0.1, 'sbd3: pilot box must sit in the canopy ' + JSON.stringify(pb));
        ok(inBox(spec.cockpit, pb), 'sbd3: cockpit inside the pilot box');
        ok(can[1][2] - can[0][2] >= 3.5, 'sbd3: one long greenhouse for pilot and gunner: ' + (can[1][2] - can[0][2]).toFixed(2));
        ok(spec.fuelTankZ[0] === boxes('fuel')[0][1][2] && spec.fuelTankZ[1] === boxes('fuel')[0][2][2] && boxes('fuel')[0][2][2] <= eng[1][2] + 1e-9, 'sbd3: fuelTankZ must match the fuel box, behind the engine');
        ok(gapsAlong(spec, 2, [0, 0.3, 0], -5.9, 3.6).length === 0, 'sbd3: no hole along the fuselage ' + gapsAlong(spec, 2, [0, 0.3, 0], -5.9, 3.6).join());
        ok(gapsAlong(spec, 0, [0, -0.3, 0], 0.6, 6.3).length === 0, 'sbd3: no hole along the wing ' + gapsAlong(spec, 0, [0, -0.3, 0], 0.6, 6.3).join());
        // 형상
        const len = body[1][2] + 0.5 - body[0][2];   // 스피너 끝까지
        ok(len > 9.8 && len < 10.3, 'sbd3: model length 9.96 to 10.09 m ' + len.toFixed(2));
        ok(body[1][0] >= 0.65 && body[1][0] <= 0.8, 'sbd3: big radial cowl ' + body[1][0]);
        ok(lopsidedOf(faces).length === 0, 'sbd3: model must be left-right symmetric (' + lopsidedOf(faces).length + ' faces without a mirror)');
        ok(Array.from(new Set(faces.map((f) => f.part))).sort().join() === 'canopy,crutch,diveflap,fuselage,nose,ordnance,prop,tail,wing', 'sbd3: model parts ' + Array.from(new Set(faces.map((f) => f.part))).sort().join());
        ok(faces.filter((f) => f.part === 'nose').length === 8 && faces.filter((f) => f.part === 'prop').length === 1 && !faces.some((f) => f.part === 'engine'), 'sbd3: one spinner and one propeller');
        ok(Math.max.apply(null, faces.filter((f) => f.part === 'tail').map((f) => f.pts.length)) >= 8 && tailM[1][1] > 1.8 && tailM[1][1] < 2.05, 'sbd3: round fin ' + tailM[1][1]);
        // 천공 급강하 플랩: 날개 위 · 아래 뒷전 판 + 구멍
        const flaps = faces.filter((f) => f.part === 'diveflap'), holes = flaps.filter((f) => f.col.join() === '22,26,32'), plates = flaps.filter((f) => f.col.join() !== '22,26,32');
        const fe = extOf(faces, (f) => f.part === 'diveflap');
        ok(plates.length === 8 && holes.length >= 40 && plates.filter((f) => f.col.join() === '138,146,152').length === 4 && fe[1][0] <= 4.0 && fe[0][0] >= -4.0 && fe[1][2] < wing[1][2] && fe[0][2] >= wing[0][2] - 0.05, 'sbd3: perforated dive flaps ' + plates.length + ' plates ' + holes.length + ' holes ' + JSON.stringify(fe));
        ok(plates.filter((f) => f.pts.every((q) => q[1] < -0.1 && q[1] > -0.7)).length >= 4 && holes.length % 8 === 0, 'sbd3: flaps above and below the wing, symmetric');
        // 1,000lb 폭탄: part 'ordnance'. 동체 아래, 길이 약 1.5m, 투하 뒤 이 이름의 면만 빼면 폭탄이 사라진다
        const ord = faces.filter((f) => f.part === 'ordnance'), oe = extOf(faces, (f) => f.part === 'ordnance'), rest = faces.filter((f) => f.part !== 'ordnance' && f.part !== 'prop');   // 프로펠러 원은 동체 아래로 1.55m 내려온다
        ok(ord.length >= 30 && oe[1][2] - oe[0][2] > 1.3 && oe[1][2] - oe[0][2] < 1.8 && oe[1][1] <= body[0][1] + 0.05 && oe[1][0] - oe[0][0] <= 0.7 && Math.abs(oe[1][0] + oe[0][0]) < 1e-9, 'sbd3: 1,000lb bomb under the fuselage ' + JSON.stringify(oe));
        ok(extOf(rest, () => true)[0][1] > -0.9 && faces.filter((f) => f.part === 'crutch').length === 2, 'sbd3: without the ordnance faces nothing hangs below the fuselage except the crutch');
        ok(!shared(K, allFaces), 'sbd3: model must not share faces with another model');
        {   // 착륙장치(part 'gear') · 착함 고리(part 'hook'): 기본 면 뒤에 덧붙인 것, 좌우 대칭, 바퀴 바닥이 data.js gearH, 고리는 갑판(바퀴 바닥)보다 위
          const gear = allFaces.filter((f) => f.part === 'gear'), hook = allFaces.filter((f) => f.part === 'hook');
          ok(gear.length > 60 && hook.length >= 14 && allFaces.length === faces.length + gear.length + hook.length && allFaces.slice(0, faces.length).every((f, i) => f === faces[i]), 'sbd3: gear and hook faces are appended after the unchanged base faces ' + gear.length + ' ' + hook.length);
          ok(Array.from(new Set(allFaces.map((f) => f.part))).sort().join() === 'canopy,crutch,diveflap,fuselage,gear,hook,nose,ordnance,prop,tail,wing', 'sbd3: parts with gear and hook ' + Array.from(new Set(allFaces.map((f) => f.part))).sort().join());
          ok(lopsidedOf(allFaces).length === 0, 'sbd3: the gear and hook must stay left-right symmetric (' + lopsidedOf(allFaces).length + ' faces without a mirror)');
          ok(gear.concat(hook).every((f) => f.layer === 'opaque' && f.pts.length >= 3 && f.pts.every((q) => q.length === 3 && q.every(Number.isFinite))), 'sbd3: gear and hook faces are opaque and finite');
          const ge = extOf(allFaces, (f) => f.part === 'gear'), he = extOf(allFaces, (f) => f.part === 'hook');
          ok(Math.abs(ge[0][1] + spec.gearH) < 1e-6, 'sbd3: the lowest point of the wheels is the ground contact at model y = -gearH: ' + ge[0][1] + ' vs ' + (-spec.gearH));
          const mains = gear.filter((f) => f.pts.some((q) => Math.abs(q[0]) > 1)), me = extOf(mains, () => true);
          ok(mains.length > 40 && Math.abs(me[1][0] + me[0][0]) < 1e-6 && me[1][0] > 1.5 && me[1][0] < 1.9 && me[0][1] < -1.9, 'sbd3: two main wheels under the wings, track about 3.1 m ' + JSON.stringify(me));
          const tail = gear.filter((f) => f.pts.every((q) => Math.abs(q[0]) < 0.2 && q[2] < -5)), te = extOf(tail, () => true);
          ok(tail.length === 20 && Math.abs(te[0][1] + spec.gearH) < 1e-6 && te[1][2] < -5.1 && te[0][2] > -5.5 && tail.length + mains.length === gear.length, 'sbd3: one tail wheel on the centre line, on the same ground line as the main wheels ' + JSON.stringify(te));
          ok(he[0][1] > -spec.gearH && he[0][1] < -1.5 && he[1][1] < 0 && he[0][2] >= -6.3 && he[1][2] <= -4.0 && Math.abs(he[1][0] + he[0][0]) < 1e-9 && he[1][0] < 0.2, 'sbd3: the hook hangs from the rear fuselage, clear of the deck, not behind the tail by more than 0.35 m ' + JSON.stringify(he));
          const rad = (fs) => Math.max.apply(null, fs.flatMap((f) => f.pts.map((q) => Math.hypot(q[0], q[1], q[2]))));
          ok(rad(allFaces) <= rad(faces) + 1e-9, 'sbd3: the gear and hook stay inside the model bounding sphere ' + rad(allFaces).toFixed(3) + ' ' + rad(faces).toFixed(3));
        }
        // 표식: 1942-06 미국 (파란 원 + 흰 별, 붉은 점 없음)
        const accent = faces.filter((f) => f.layer === 'accent'), blue = accent.filter((f) => f.col.join() === '28,48,112'), white = accent.filter((f) => f.col.join() === '236,236,236');
        ok(accent.length === 28 && blue.length === 4 && white.length === 24 && blue.every((f) => f.pts.length === 14) && accent.every((f) => blue.includes(f) || white.includes(f)), 'sbd3: only blue discs and white stars ' + accent.length);
        ok(!accent.some((f) => f.col[0] > 140 && f.col[1] < 110) && !faces.some((f) => f.col.join() === '178,40,44' || f.col.join() === '190,32,40'), 'sbd3: no red anywhere in the 1942-06 US marking');
        ok(white.filter((f) => f.part === 'wing').length === 12 && white.filter((f) => f.part === 'fuselage').length === 12, 'sbd3: stars on the upper wings and the fuselage sides');
        const wStar = white.filter((f) => f.part === 'wing' && f.pts[0][0] > 0).flatMap((f) => f.pts);
        ok(Math.abs(Math.max.apply(null, wStar.map((q) => Math.hypot(q[0] - 4.35, q[2] + 0.2))) - 0.54) < 1e-9 && wStar.some((q) => Math.abs(q[0] - 4.35) < 1e-9 && Math.abs(q[2] - 0.34) < 1e-9), 'sbd3: wing star radius 0.54 with one point forward');
        ok(blue.filter((f) => f.part === 'wing').every((f) => Math.abs(Math.abs(f.pts.reduce((a, q) => a + q[0], 0) / 14) - 4.35) < 1e-9), 'sbd3: wing marking position');
        // hinomaru: 같은 기체에 붉은 원만 (원 안팎에 다른 색이 없다)
        const jp = ww2BuildModel(Object.assign(ww2SbdModelOpts(), { markType: 'hinomaru' })), jpAcc = jp.filter((f) => f.layer === 'accent');
        ok(jpAcc.length === 4 && jpAcc.every((f) => f.col.join() === '190,32,40' && f.pts.length === 14) && jp.length === allFaces.length - 24, 'hinomaru: a single red disc, four of them (wings and fuselage sides)');
        ok(lopsidedOf(jp).length === 0 && !jp.some((f) => f.col.join() === '236,236,236' && f.layer === 'accent'), 'hinomaru: symmetric, no white, no rays');
        const bare = ww2BuildModel(Object.assign(ww2SbdModelOpts(), { markType: undefined, markBody: undefined, roundel: true }));
        ok(bare.filter((f) => f.layer === 'accent').length === 6 && bare.filter((f) => f.layer === 'accent').every((f) => f.col.join() !== '28,48,112' && f.col.join() !== '190,32,40'), 'markType absent: the old roundel path is unchanged');
        // 기존 모델에는 새 표식 색이 없고 옵션 extra 를 쓰지 않는다
        // tbd1 (미국 표식 · 어뢰) 과 a6m2 (붉은 원) 는 같은 표식 색을 쓰는 새 모델이라 이 검사에서 뺀다. 그 모델들은 아래 전용 검사가 본다
        for (const k of Object.keys(WW2_MODELS)) if (k !== K && k !== 'tbd1' && k !== 'a6m2' && Array.isArray(WW2_MODELS[k])) ok(!WW2_MODELS[k].some((f) => f.col.join() === '28,48,112' || f.col.join() === '190,32,40' || f.part === 'ordnance' || f.part === 'diveflap'), k + ': must not carry the new marking or SBD parts');
      }
      // ---- AI · 순항이 공격기에서도 유한하고 땅에 박지 않는다 ----
      {
        const w = ww2NewWorld(9), a = ww2NewPlane(K, [0, 3000, 0], 0, 110), b = ww2NewPlane('bf109e', [300, 3200, 2500], Math.PI, 110);
        a.skill = 'regular'; b.skill = 'regular'; a.assist.rudder = b.assist.rudder = true;
        w.planes.push(a, b);
        for (let i = 0; i < 60 * 60 && a.alive && b.alive; i++) {
          const fa = ww2AiStep(w, a, b, DT), fb = ww2AiStep(w, b, a, DT);
          ww2StepPlane(a, DT); ww2StepPlane(b, DT);
          ww2FireGuns(w, a, fa, DT); ww2FireGuns(w, b, fb, DT); ww2StepBullets(w, DT);
        }
        ok(a.pos.every(Number.isFinite) && a.vel.every(Number.isFinite) && a.B.f.every(Number.isFinite) && (a.alive || a.damaged), 'sbd3 AI state must stay finite and not crash undamaged');
        const p = ww2NewPlane(K, [0, 1200, 0], 0, 120, { assist: { rudder: true, radiator: true } });
        let low = p.pos[1];
        for (let i = 0; i < 60 * 60 && p.alive; i++) { ww2Cruise(p, [400, 200, -600]); ww2StepPlane(p, DT); low = Math.min(low, p.pos[1]); }
        ok(p.alive && low > 50, 'sbd3: cruise must not spiral into the ground: ' + p.deadBy + ' ' + low.toFixed(0));
      }
    }

    // ===== TBD-1 Devastator (플레이어 조종 뇌격기: attacker) =====
    // sbd3 블록과 같은 방식: 분류, 성능(어뢰 없음 · 있음), 기수 기총 · 후방 총좌, 투하 무장(어뢰 · 투하 한계), 피격 상자, 모델 · 표식
    {
      const K = 'tbd1', spec = WW2_AIRCRAFT[K], s = res[K] = {}, sbd = WW2_AIRCRAFT.sbd3, ordM = spec.ordnance ? spec.ordnance.massKg : 0;
      ok(ATTACKERS.includes(K) && !FIGHTERS.includes(K) && spec.attacker === true && !spec.bomber, 'tbd1: an attacker, neither fighter nor bomber');
      ok(spec.name === 'TBD-1 Devastator' && spec.side === 'raf' && spec.nation === 'us' && !isTwin(K) && !spec.slats && ww2PlayerPlane(K) === 'spit1', 'tbd1: name team nation single-engine, not selectable for the Battle of Britain');
      {   // 중첩 객체 참조 공유 금지
        const mine = refs(spec, new Set());
        for (const k of Object.keys(WW2_AIRCRAFT)) {
          if (k === K) continue;
          let n = 0;
          refs(WW2_AIRCRAFT[k], new Set()).forEach((o) => { if (mine.has(o)) n++; });
          ok(n === 0, 'tbd1: nested objects must not be shared with ' + k + ' (' + n + ')');
        }
      }
      // ---- 형식 ----
      ok(spec.hp.engineL === undefined && Object.keys(spec.hp).sort().join() === 'engine,fuel,pilot,tail,wingL,wingR' && Object.values(spec.hp).every((v) => Number.isFinite(v) && v > 0), 'tbd1: single-engine hp keys ' + Object.keys(spec.hp));
      ok(Object.keys(WW2_FIGHTER_HP).every((k) => spec.hp[k] >= WW2_FIGHTER_HP[k]) && hpSum(spec) > hpSum(spit) * 1.2 && hpSum(spec) < hpSum(sbd), 'tbd1: sturdier than a fighter, weaker than the SBD: ' + hpSum(spec) + ' vs ' + hpSum(spit) + ' / ' + hpSum(sbd));
      ok(['mass', 'S', 'span', 'e', 'cd0', 'cl0', 'clMax', 'stallDeg', 'stallSharp', 'fuel', 'sfc', 'seal', 'roll', 'stickG', 'guns', 'converge', 'cockpit', 'gearH', 'fuelTankZ', 'hp', 'hitBoxes', 'engine', 'turrets', 'gun', 'ordnance'].every((f) => spec[f] !== undefined), 'tbd1: every field of the attacker entries must exist');
      ok(spec.diveBrake === undefined, 'tbd1: no dive brake (that is the SBD)');
      ok(['rated', 'wep', 'propEff', 'staticThrust', 'negGCut', 'name', 'liquidCooled'].every((f) => spec.engine[f] !== undefined) && spec.engine.name === 'R-1830-64' && spec.engine.liquidCooled === false, 'tbd1: engine fields (air-cooled radial)');
      ok(spec.engine.wep.type === 'boost' && spec.engine.wep.limit > 0 && spec.engine.wep !== spec.engine.rated && ['sl', 'peak', 'peakAlt'].every((f) => spec.engine.wep[f] === spec.engine.rated[f]), 'tbd1: no emergency power (boost curve equals the rated curve, separate object)');
      ok(spec.span === 15.24 && spec.S === 39.2 && spec.fuel >= 450 && spec.fuel <= 540 && spec.seal === 'none' && spec.gearH > 1.6 && spec.gearH < 2.6, 'tbd1: span 50 ft, area 422 sq ft, fuel 180 US gal, no self-sealing tanks, gear height');
      {
        const sl = ww2CurvePower(spec.engine.rated, 0) / HP, pk = ww2CurvePower(spec.engine.rated, 2400) / HP;
        ok(sl >= 840 && sl <= 920 && pk >= 880 && pk <= 950 && spec.engine.staticThrust > 9000 && spec.engine.staticThrust < 12000 && spec.engine.propEff >= 0.78 && spec.engine.propEff <= 0.85, 'tbd1: R-1830-64 850 to 900 hp class: ' + sl.toFixed(0) + ' ' + pk.toFixed(0));
      }
      // ---- 중량: mass 는 어뢰를 뺀 값 ----
      ok(spec.ordnance.type === 'torpedo' && spec.ordnance.name === 'Mk 13' && spec.ordnance.massKg === 878 && Object.keys(spec.ordnance).sort().join() === 'drop,massKg,name,type', 'tbd1: ordnance is the Mk 13 torpedo ' + Object.keys(spec.ordnance));
      ok(Math.abs(spec.ordnance.massKg / 0.45359 - 1935) < 5, 'tbd1: 878 kg is the 1,935 lb of the 1942 Mk 13');
      ok(Math.abs(spec.mass + ordM - 4213) <= 4213 * 0.01 && spec.mass + ordM < 4624, 'tbd1: mass with the torpedo is the 9,289 lb gross weight: ' + spec.mass + ' + ' + ordM);
      {   // 투하 한계: 확인값(고도 50ft, 속도 110kt) 과 설계값(경사 · 최저 고도)
        const d = spec.ordnance.drop;
        ok(Object.keys(d).sort().join() === 'maxAltM,maxBankDeg,maxIasKmh,minAltM' && Object.values(d).every((v) => Number.isFinite(v) && v > 0), 'tbd1: drop limit fields ' + Object.keys(d));
        ok(Math.abs(d.maxAltM - 50 * 0.3048) < 0.5 && Math.abs(d.maxIasKmh - 110 * 1.852) < 1.5 && d.minAltM < d.maxAltM && d.maxBankDeg > 0 && d.maxBankDeg <= 30, 'tbd1: drop limits (50 ft, 110 kt) ' + JSON.stringify(d));
        ok(d.maxIasKmh < spec.ordnance.drop.maxIasKmh + 1 && d.maxIasKmh < 230, 'tbd1: the Mk 13 must be dropped slow');
      }
      // ---- 성능 (어뢰 없음 · 있음). 어뢰는 ww2NewPlane 의 ordnance 옵션으로 단다 ----
      const perf = (ord) => {
        const o = {};
        const mk = (pos, spd, opt) => ww2NewPlane(K, pos, 0, spd, Object.assign({ ordnance: ord }, opt || {}));
        for (const [name, alt] of [['sl', 100], ['mid', 2400], ['high', 5000]]) {
          const p = mk([0, alt, 0], 120, { assist: { rudder: true } });
          p.throttle = 1;
          for (let i = 0; i < 60 * 200; i++) { level(p, alt); ww2StepPlane(p, DT); }
          o[name] = V.len(p.vel) * 3.6; o[name + 'Temp'] = p.temp;
          ok(p.alive && Math.abs(p.pos[1] - alt) < 120 && p.pos.every(Number.isFinite), 'tbd1 level flight lost ' + name + ' ' + p.pos[1].toFixed(0));
        }
        {
          const p = mk([0, 1000, 0], 75, { assist: { rudder: true } });
          p.throttle = 1;
          let y0 = 0;
          for (let i = 0; i < 60 * 45; i++) {
            p.ctrl.roll = clamp(-Math.atan2(-p.B.r[1], p.B.u[1]) * 2 - p.w.p * 0.4, -1, 1);
            p.ctrl.pitch = clamp((V.len(p.vel) - 75) * 0.02 + (0.25 - Math.asin(p.B.f[1])) * 0.3, -0.4, 0.5);
            ww2StepPlane(p, DT);
            if (i === 60 * 15) y0 = p.pos[1];
          }
          o.climb = (p.pos[1] - y0) / 30;
        }
        {
          const p = mk([0, 2000, 0], 90, { assist: { rudder: true } });
          p.throttle = 0;
          let minIas = 999;
          for (let i = 0; i < 60 * 120 && !p.stalled; i++) { level(p, 2000); p.ctrl.pitch = clamp(p.ctrl.pitch * 3, -0.6, 1); ww2StepPlane(p, DT); minIas = Math.min(minIas, p.ias * 3.6); }
          o.stall = minIas;
        }
        {
          let best = 999;
          for (const bankDeg of [55, 60, 65, 70, 74]) {
            const p = mk([0, 1000, 0], 100, { assist: { rudder: true } });
            p.throttle = 1;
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
          o.turn = best;
        }
        return o;
      };
      s.clean = perf(false); s.loaded = perf(true);
      const c = s.clean, ld = s.loaded, sb = res.sbd3;
      near(ld.mid, 332, 0.04, 'TBD-1 2,400 m km/h with the torpedo (published 332 at 8,000 ft)');
      near(ld.climb, 3.7, 0.2, 'TBD-1 climb m/s with the torpedo (published 3.7)');
      near(c.stall, 110, 0.08, 'TBD-1 stall km/h (no torpedo)');
      ok(c.mid < 350 && c.sl < c.mid && c.high < c.mid + 5, 'tbd1: fastest around 2,400 m, as the published figure says: ' + [c.sl, c.mid, c.high].map((v) => v.toFixed(0)).join('/'));
      ok(ld.sl < c.sl && ld.mid < c.mid && ld.high < c.high && ld.climb < c.climb * 0.75 && ld.stall > c.stall * 1.09 && ld.stall < c.stall * 1.16, 'tbd1 with the torpedo: slower, worse climb, higher stall ' + JSON.stringify(ld));
      ok(c.sl < sb.clean.sl - 40 && c.high < sb.clean.high - 50 && c.climb < sb.clean.climb - 1.5 && ld.climb < sb.loaded.climb - 1, 'TBD-1 must be clearly slower and climb worse than the SBD-3');
      ok(c.climb < 6 && ld.climb < 4.6, 'tbd1: a very slow climb ' + c.climb.toFixed(1) + ' / ' + ld.climb.toFixed(1));
      ok(c.stall < res.spit1.stall - 10 && c.stall < sb.clean.stall - 15, 'tbd1: the big wing must give a low stall speed');
      ok(c.slTemp <= WW2_HEAT.capC + 1 && c.midTemp <= WW2_HEAT.capC + 1 && ld.midTemp <= WW2_HEAT.capC + 1, 'tbd1 full throttle must not overheat: ' + [c.slTemp, c.midTemp, ld.midTemp].map((v) => v.toFixed(0)).join('/'));
      ok(c.turn < 40 && ld.turn < 40 && ld.turn > c.turn, 'tbd1: the torpedo makes the sustained turn slower, and it still finishes a lap ' + c.turn.toFixed(1) + ' / ' + ld.turn.toFixed(1));
      ok(rollMax(spec) < rollMax(spit) * 0.6 && rollMax(spec) < rollMax(sbd) && ww2Table(spec.stickG, 500) <= 3 && ww2Table(spec.stickG, 650) < ww2Table(spit.stickG, 650), 'tbd1: the dullest roll and a stiff elevator ' + rollMax(spec));
      // ---- 기수 기총: 카울 오른쪽의 .30 1정 ----
      const g = spec.guns[0];
      ok(spec.guns.length === 1 && g.name === '.30 Browning M1919' && g.pos.length === 1 && !g.belt && !g.shell && g.ammo === 500 && g.muzzle >= 800 && g.muzzle <= 900 && g.rpm >= 500 && g.rpm <= 800 && g.dmg === spit.guns[0].dmg, 'tbd1: one .30 in the nose');
      ok(g.pos[0].length === 3 && g.pos[0].every(Number.isFinite) && g.pos[0][0] > 0.2 && g.pos[0][0] < 0.5 && inBox(g.pos[0], spec.hitBoxes.find((b) => b[0] === 'engine')), 'tbd1: the gun sits on the starboard side of the cowling');
      ok(spec.converge >= 200 && spec.converge <= 300 && spec.sight === undefined, 'tbd1: convergence, no sight entry');
      {
        const w = ww2NewWorld(5), a = ww2NewPlane(K, [0, 3000, 0], 0, 110);
        ok(a.ammo.join() === '500' && a.hp !== spec.hp && a.hp.engine === spec.hp.engine && a.turretAmmo.join() === String(spec.gun.ammo) && !a.ordnance, 'tbd1: new plane state ' + a.ammo + ' ' + a.turretAmmo);
        ww2FireGuns(w, a, true, DT);
        ok(w.bullets.length === 1 && w.bullets[0].g === g && w.bullets[0].kind === undefined && +w.bullets[0].pos[0].toFixed(2) === 0.34, 'tbd1: one volley is one round from the starboard muzzle');
        for (let i = 0; i < 60; i++) ww2FireGuns(w, a, true, DT);
        const used = 500 - a.ammo[0];
        ok(used > 0.8 * g.rpm / 60 && used <= 1.3 * g.rpm / 60 + 2 && a.fired === used, 'tbd1: one second of fire spends ' + used);
        for (let i = 0; i < 60 * 90 && a.ammo[0] > 0; i++) ww2FireGuns(w, a, true, DT);
        ok(a.ammo[0] === 0, 'tbd1: the gun runs dry without going negative');
      }
      {   // 수렴 거리의 표적에 맞는다 (.30 1정이라 격추까지는 오래 걸린다: 명중과 피해만 본다)
        const w = ww2NewWorld(7), a = ww2NewPlane(K, [0, 3000, 0], 0, 110), b = ww2NewPlane('bf109e', [0, 3000, spec.converge], 0, 110);
        w.planes.push(a, b);
        for (let t = 0; t < 8; t += DT) {
          b.pos = [a.pos[0], a.pos[1] + spec.cockpit[1], a.pos[2] + spec.converge]; b.vel = a.vel.slice();
          ww2FireGuns(w, a, true, DT); ww2StepBullets(w, DT);
          a.pos = V.madd(a.pos, a.vel, DT);
        }
        s.hitRate = a.hits / Math.max(1, a.fired);
        ok(a.hits > 5 && b.damaged, 'tbd1: the gun must hit and damage at convergence: hits ' + a.hits);
      }
      // ---- 후방 총좌: .30 1정 ----
      {
        const t0 = spec.turrets[0];
        ok(spec.turrets.length === 1 && t0.dir[2] < 0 && t0.cone > 0 && t0.cone <= 90 && spec.gun.name === '.30 Browning M1919' && spec.gun.ammo >= 500 && spec.gun.rpm >= 400 && spec.gun.rpm <= 700 && spec.gun.muzzle >= 800 && spec.gun.muzzle <= 900 && spec.gun.rpm < sbd.gun.rpm, 'tbd1: rear turret, one .30 (half the SBD twin rate)');
        ok(t0.pos[0] === 0 && t0.pos[2] < spec.cockpit[2] && inBox(t0.pos, spec.hitBoxes.find((b) => b[0] === 'fuselage' && b[1][2] < -3)), 'tbd1: the gunner sits behind the pilot, in the canopy box');
        const fire = (w, p, e, rel) => { for (let i = 0; i < 120; i++) { e.pos = V.add(p.pos, rel); ww2FireTurrets(w, p, DT); w.t += DT; ww2StepBullets(w, DT); } };
        const w = ww2NewWorld(6), p = ww2NewPlane(K, [0, 3000, 0], 0, 110), e = ww2NewPlane('bf109e', [0, 3020, -200], 0, 110);
        w.planes.push(p, e); fire(w, p, e, [0, 20, -200]);
        ok(spec.gun.ammo - p.turretAmmo[0] > 3 && spec.gun.ammo - p.turretAmmo[0] < 300 && w.bullets.filter((b) => b.g === spec.gun).length + p.hits > 0, 'tbd1: the rear gun must fire at a fighter behind: ' + (spec.gun.ammo - p.turretAmmo[0]));
        const w2 = ww2NewWorld(6), p2 = ww2NewPlane(K, [0, 3000, 0], 0, 110), e2 = ww2NewPlane('bf109e', [0, 3020, 200], 0, 110);
        w2.planes.push(p2, e2); fire(w2, p2, e2, [0, 20, 200]);
        ok(p2.turretAmmo[0] === spec.gun.ammo, 'tbd1: the rear gun must not fire at a fighter in front');
        const w3 = ww2NewWorld(6), p3 = ww2NewPlane(K, [0, 3000, 0], 0, 110), e3 = ww2NewPlane('bf109e', [0, 3000, 0], 0, 110);
        w3.planes.push(p3, e3); fire(w3, p3, e3, [200, 0, -35]);
        ok(p3.turretAmmo[0] === spec.gun.ammo, 'tbd1: the rear gun must not fire outside the cone (abeam)');
        const w4 = ww2NewWorld(6), p4 = ww2NewPlane(K, [0, 3000, 0], 0, 110), e4 = ww2NewPlane('spit1', [0, 3020, -200], 0, 110);
        w4.planes.push(p4, e4); fire(w4, p4, e4, [0, 20, -200]);
        ok(p4.turretAmmo[0] === spec.gun.ammo, 'tbd1: the rear gun must not fire at a fighter on the same team');
      }
      // ---- 피격 상자 ----
      {
        const boxes = (name) => spec.hitBoxes.filter((b) => b[0] === name);
        const names = Array.from(new Set(spec.hitBoxes.map((b) => b[0]))).sort().join();
        ok(names === 'engine,fuel,fuselage,pilot,tail,wingL,wingR', 'tbd1: hit box names ' + names);
        ok(spec.hitBoxes.every(([, a, b]) => [0, 1, 2].every((i) => a[i] < b[i])), 'tbd1: boxes must have min < max');
        const wl = boxes('wingL')[0], wr = boxes('wingR')[0];
        ok(wl[1][0] === -wr[2][0] && wl[2][0] === -wr[1][0] && wl[1][1] === wr[1][1] && wl[2][1] === wr[2][1] && wl[1][2] === wr[1][2] && wl[2][2] === wr[2][2], 'tbd1: wingL and wingR must mirror');
        ok(spec.hitBoxes.every(([n, a, b]) => (n === 'wingL' || n === 'wingR') ? true : a[0] === -b[0]), 'tbd1: centre boxes must be symmetric');
        const cases = [
          ['engine', [0, 0.0, 12], [0, 0, -1]], ['pilot', [0, 1.25, 12], [0, 0, -1]], ['fuel', [0, -12, 1.2], [0, 1, 0]],
          ['wingL', [-4, -0.3, -12], [0, 0, 1]], ['wingR', [4, -0.3, -12], [0, 0, 1]], ['wingR', [12, -0.3, -0.5], [-1, 0, 0]], ['wingL', [-6.5, 12, 0.2], [0, -1, 0]],
          ['tail', [0, 0.5, -12], [0, 0, 1]], ['tail', [1.5, 0.3, -12], [0, 0, 1]], ['tail', [0, 2.0, -12], [0, 0, 1]], ['fuselage', [0, 12, -2.0], [0, -1, 0]], ['fuselage', [0, -12, -2.0], [0, 1, 0]],
        ];
        for (const [part, from, dir] of cases) {
          const t = shoot(K, 'bf109e', from, dir, 9);
          ok(t.lastHit === part, 'tbd1: a shot at ' + from.join(',') + ' must hit ' + part + ' but hit ' + t.lastHit);
          if (part !== 'fuselage') ok(t.hp[part] === Math.max(0, spec.hp[part] - 9), 'tbd1: ' + part + ' must lose the shell damage: ' + t.hp[part]);
        }
      }
      // ---- 모델: 히트박스 정합, 형상, 표식 ----
      {
        const faces = WW2_MODELS[K];
        ok(Array.isArray(faces) && faces.length > 200 && faces.every((f) => f.pts.length >= 3 && f.pts.every((q) => q.length === 3 && q.every(Number.isFinite))), 'tbd1: model must build');
        const boxes = (name) => spec.hitBoxes.filter((b) => b[0] === name);
        const wing = extOf(faces, (f) => f.part === 'wing' && f.layer !== 'accent'), wb = boundsOf(boxes('wingL').concat(boxes('wingR')));
        ok([0, 1, 2].every((i) => wb[0][i] <= wing[0][i] + 0.05 && wb[1][i] >= wing[1][i] - 0.05) && Math.abs(wb[1][0] - wing[1][0]) < 0.2, 'tbd1: wing boxes must cover the wing ' + JSON.stringify(wb) + ' ' + JSON.stringify(wing));
        ok(Math.abs(wing[1][0] - spec.span / 2) < 0.05 && Math.abs(wing[0][0] + spec.span / 2) < 0.05, 'tbd1: model span ' + wing[1][0] + ' vs ' + spec.span / 2);
        {   // 날개 넓이: 동체 아래 뿌리를 포함한 사다리꼴 합
          const st = ww2Tbd1Wing();
          let area = 2 * st[0][0] * (st[0][2] - st[0][3]);
          for (let i = 0; i + 1 < st.length; i++) area += 2 * (st[i + 1][0] - st[i][0]) * ((st[i][2] - st[i][3]) + (st[i + 1][2] - st[i + 1][3])) / 2;
          ok(Math.abs(area / spec.S - 1) < 0.04, 'tbd1: model wing area ' + area.toFixed(1) + ' vs ' + spec.S);
        }
        const tailM = extOf(faces, (f) => f.part === 'tail'), tb = boundsOf(boxes('tail'));
        ok([0, 1, 2].every((i) => tb[0][i] <= tailM[0][i] + 0.05 && tb[1][i] >= tailM[1][i] - 0.05) && [0, 1, 2].every((i) => Math.abs(tb[0][i] - tailM[0][i]) < 0.7 && Math.abs(tb[1][i] - tailM[1][i]) < 0.7), 'tbd1: tail box must fit the tail ' + JSON.stringify(tb) + ' ' + JSON.stringify(tailM));
        const body = extOf(faces, (f) => f.part === 'fuselage'), all = boundsOf(spec.hitBoxes), eng = boxes('engine')[0];
        ok(Math.abs(all[1][2] - body[1][2]) < 0.2 && Math.abs(all[0][2] - body[0][2]) < 0.25 && Math.abs(all[0][0] - wing[0][0]) < 0.2 && Math.abs(all[1][0] - wing[1][0]) < 0.2, 'tbd1: all boxes together must match the model length and span');
        ok(Math.abs(eng[2][2] - body[1][2]) < 0.1 && eng[2][0] <= body[1][0] + 0.1 && eng[2][0] >= 0.6, 'tbd1: the engine box must sit in the big radial cowl');
        const can = extOf(faces, (f) => f.part === 'canopy'), pb = boxes('pilot')[0];
        ok(pb[1][2] >= can[0][2] && pb[2][2] <= can[1][2] && pb[2][1] <= can[1][1] + 0.05 && pb[1][0] >= can[0][0] - 0.1 && pb[2][0] <= can[1][0] + 0.1, 'tbd1: pilot box must sit in the canopy ' + JSON.stringify(pb));
        ok(inBox(spec.cockpit, pb), 'tbd1: cockpit inside the pilot box');
        const len = body[1][2] + 0.5 - body[0][2];
        ok(can[1][2] - can[0][2] >= 5.0 && (can[1][2] - can[0][2]) / len >= 0.45 && (can[1][2] - can[0][2]) / len <= 0.55, 'tbd1: the greenhouse is almost half the length of the aircraft: ' + (can[1][2] - can[0][2]).toFixed(2) + ' of ' + len.toFixed(2));
        ok(spec.fuelTankZ[0] === boxes('fuel')[0][1][2] && spec.fuelTankZ[1] === boxes('fuel')[0][2][2] && boxes('fuel')[0][2][2] <= eng[1][2] + 1e-9, 'tbd1: fuelTankZ must match the fuel box, behind the engine');
        ok(gapsAlong(spec, 2, [0, 0.3, 0], -5.85, 4.25).length === 0, 'tbd1: no hole along the fuselage ' + gapsAlong(spec, 2, [0, 0.3, 0], -5.85, 4.25).join());
        ok(gapsAlong(spec, 0, [0, -0.3, 0], 0.6, 7.6).length === 0, 'tbd1: no hole along the wing ' + gapsAlong(spec, 0, [0, -0.3, 0], 0.6, 7.6).join());
        ok(len > 10.5 && len < 10.85, 'tbd1: model length 35 ft (10.67 m) ' + len.toFixed(2));
        ok(body[1][0] >= 0.6 && body[1][0] <= 0.7, 'tbd1: big radial cowl ' + body[1][0]);
        ok(lopsidedOf(faces).length === 0, 'tbd1: model must be left-right symmetric (' + lopsidedOf(faces).length + ' faces without a mirror)');
        ok(Array.from(new Set(faces.map((f) => f.part))).sort().join() === 'canopy,fuselage,nose,ordnance,prop,tail,wing', 'tbd1: model parts ' + Array.from(new Set(faces.map((f) => f.part))).sort().join());
        ok(faces.filter((f) => f.part === 'nose').length === 8 && faces.filter((f) => f.part === 'prop').length === 1 && !faces.some((f) => f.part === 'diveflap' || f.part === 'crutch'), 'tbd1: one spinner and one propeller, no dive flaps');
        ok(tailM[1][1] > 2.1 && tailM[1][1] < 2.4, 'tbd1: tall fin ' + tailM[1][1]);
        // 접힘선: 날개 위 · 아래 1줄씩, 좌우 (어두운 띠 4면), 날개 안에 있다
        const fold = faces.filter((f) => f.part === 'wing' && f.col.join() === '30,34,40');
        const fe = extOf(fold, () => true);
        ok(fold.length === 4 && fe[0][0] > -3.7 && fe[1][0] < 3.7 && Math.abs(fe[1][0] - 3.63) < 1e-9 && Math.abs(fe[0][0] + 3.63) < 1e-9 && fold.filter((f) => f.pts[0][0] > 0).length === 2 && fe[1][2] <= wing[1][2] && fe[0][2] >= wing[0][2], 'tbd1: wing fold lines, above and below, both sides ' + fold.length + ' ' + JSON.stringify(fe));
        // Mk 13: part 'ordnance'. 동체 아래에 반쯤 묻혀 있고, 길이 약 4.1m, 지름 약 0.57m
        const ord = faces.filter((f) => f.part === 'ordnance'), oe = extOf(faces, (f) => f.part === 'ordnance'), rest = faces.filter((f) => f.part !== 'ordnance' && f.part !== 'prop');
        ok(ord.length >= 50 && oe[1][2] - oe[0][2] > 3.9 && oe[1][2] - oe[0][2] < 4.3 && oe[1][0] - oe[0][0] <= 0.75 && oe[1][0] - oe[0][0] >= 0.55 && Math.abs(oe[1][0] + oe[0][0]) < 1e-9, 'tbd1: the Mk 13 is about 4.1 m long ' + JSON.stringify(oe));
        ok(oe[0][1] < body[0][1] - 0.3 && oe[1][1] > body[0][1] && oe[0][1] > -1.55, 'tbd1: the torpedo is half sunk in the belly, clear of the propeller disc ' + JSON.stringify(oe));
        ok(extOf(rest, () => true)[0][1] > -0.9 && !faces.some((f) => f.part === 'crutch'), 'tbd1: without the torpedo faces nothing hangs below the fuselage');
        ok(!shared(K, faces), 'tbd1: model must not share faces with another model');
        // 표식: 1942-06 미국 (파란 원 + 흰 별, 붉은 점 없음)
        const accent = faces.filter((f) => f.layer === 'accent'), blue = accent.filter((f) => f.col.join() === '28,48,112'), white = accent.filter((f) => f.col.join() === '236,236,236');
        ok(accent.length === 28 && blue.length === 4 && white.length === 24 && blue.every((f) => f.pts.length === 14) && accent.every((f) => blue.includes(f) || white.includes(f)), 'tbd1: only blue discs and white stars ' + accent.length);
        ok(!accent.some((f) => f.col[0] > 140 && f.col[1] < 110) && !faces.some((f) => f.col.join() === '178,40,44' || f.col.join() === '190,32,40'), 'tbd1: no red anywhere in the 1942-06 US marking');
        ok(white.filter((f) => f.part === 'wing').length === 12 && white.filter((f) => f.part === 'fuselage').length === 12, 'tbd1: stars on the upper wings and the fuselage sides');
        const wStar = white.filter((f) => f.part === 'wing' && f.pts[0][0] > 0).flatMap((f) => f.pts);
        ok(Math.abs(Math.max.apply(null, wStar.map((q) => Math.hypot(q[0] - 5.2, q[2] + 0.2))) - 0.54) < 1e-9 && wStar.some((q) => Math.abs(q[0] - 5.2) < 1e-9 && Math.abs(q[2] - 0.34) < 1e-9), 'tbd1: wing star radius 0.54 with one point forward');
        ok(blue.filter((f) => f.part === 'wing').every((f) => Math.abs(Math.abs(f.pts.reduce((a, q) => a + q[0], 0) / 14) - 5.2) < 1e-9), 'tbd1: wing marking position');
        {   // 표식 원 안에 날개 표면이 있다: 날개 위 원의 y 가 그 자리의 윗면보다 위 (파묻히지 않는다)
          const st = ww2Tbd1Wing(), x = 5.2;
          const i = st.findIndex((q, k) => k + 1 < st.length && x >= q[0] && x <= st[k + 1][0]), f = (x - st[i][0]) / (st[i + 1][0] - st[i][0]);
          const top = (st[i][1] + st[i][0] * 0.05) + (st[i + 1][1] + st[i + 1][0] * 0.05 - st[i][1] - st[i][0] * 0.05) * f + 0.385 * (st[i][4] + (st[i + 1][4] - st[i][4]) * f);
          const discY = blue.filter((q) => q.part === 'wing')[0].pts[0][1];
          ok(discY > top && discY < top + 0.08, 'tbd1: the wing marking lies on the upper surface ' + discY.toFixed(3) + ' vs ' + top.toFixed(3));
        }
        // 다른 모델에는 접힘선 · 어뢰가 없다
        for (const k of Object.keys(WW2_MODELS)) if (k !== K && Array.isArray(WW2_MODELS[k])) ok(!WW2_MODELS[k].some((f) => f.col.join() === '30,34,40' && f.part === 'wing') && (k === 'sbd3' || !WW2_MODELS[k].some((f) => f.part === 'ordnance')), k + ': must not carry the TBD fold lines or torpedo');
      }
      // ---- AI · 순항이 공격기에서도 유한하고 땅에 박지 않는다 ----
      {
        const w = ww2NewWorld(9), a = ww2NewPlane(K, [0, 3000, 0], 0, 110), b = ww2NewPlane('bf109e', [300, 3200, 2500], Math.PI, 110);
        a.skill = 'regular'; b.skill = 'regular'; a.assist.rudder = b.assist.rudder = true;
        w.planes.push(a, b);
        for (let i = 0; i < 60 * 60 && a.alive && b.alive; i++) {
          const fa = ww2AiStep(w, a, b, DT), fb = ww2AiStep(w, b, a, DT);
          ww2StepPlane(a, DT); ww2StepPlane(b, DT);
          ww2FireGuns(w, a, fa, DT); ww2FireGuns(w, b, fb, DT); ww2StepBullets(w, DT);
        }
        ok(a.pos.every(Number.isFinite) && a.vel.every(Number.isFinite) && a.B.f.every(Number.isFinite) && (a.alive || a.damaged), 'tbd1 AI state must stay finite and not crash undamaged');
        const p = ww2NewPlane(K, [0, 1200, 0], 0, 110, { assist: { rudder: true, radiator: true }, ordnance: true });
        let low = p.pos[1];
        for (let i = 0; i < 60 * 60 && p.alive; i++) { ww2Cruise(p, [400, 200, -600]); ww2StepPlane(p, DT); low = Math.min(low, p.pos[1]); }
        ok(p.alive && low > 50, 'tbd1: cruise must not spiral into the ground: ' + p.deadBy + ' ' + low.toFixed(0));
      }
    }

    // ===== A6M2 Type 0 Model 21 (AI 전용 적 전투기) =====
    // 위쪽 FIGHTERS 순회(비행 · 스핀 · 음의 G · 토크 · 기총 · 열 · 냉각)가 이미 다룬다(공랭이라 냉각 시험은 그 안의 공랭 분기). 여기서는 기체 고유의 값과 모델 정합을 본다
    {
      const K = 'a6m2', spec = WW2_AIRCRAFT[K], z = res[K];
      {   // 중첩 객체 참조 공유 금지
        const mine = refs(spec, new Set());
        for (const k of Object.keys(WW2_AIRCRAFT)) {
          if (k === K) continue;
          let n = 0;
          refs(WW2_AIRCRAFT[k], new Set()).forEach((o) => { if (mine.has(o)) n++; });
          ok(n === 0, 'a6m2: nested objects must not be shared with ' + k + ' (' + n + ')');
        }
      }
      // ---- 성능: 공개값(533km/h @4,550m, 상승 15.7m/s, 실속 110 미만)과 Spitfire · Bf 109 대비 성격 ----
      const top45 = (() => {
        const p = ww2NewPlane(K, [0, 4500, 0], 0, 120, { assist: { rudder: true } });
        p.throttle = 1;
        for (let i = 0; i < 60 * 200; i++) { level(p, 4500); ww2StepPlane(p, DT); }
        return V.len(p.vel) * 3.6;
      })();
      z.top45 = top45;
      near(z.sl, 435, 0.04, 'A6M2 sea level km/h (design value)');
      near(top45, 533, 0.04, 'A6M2 4,500 m km/h (published 533 at 4,550 m)');
      near(z.climb, 15.7, 0.12, 'A6M2 climb m/s (published 15.7)');
      near(z.stall, 110, 0.12, 'A6M2 stall km/h (published: well below 110)');
      ok(z.sl < res.bf109e.sl - 20 && z.sl < res.spit1.sl - 10 && z.high < res.spit1.high - 15 && z.high < res.bf109e.high - 15, 'A6M2 must be slower than the Spitfire and the Bf 109 at sea level and 5,000 m: ' + z.sl.toFixed(0) + '/' + z.high.toFixed(0));
      ok(z.turn < res.spit1.turn - 1.5 && z.turn < res.bf109e.turn - 5 && z.turn > 10, 'A6M2 must out-turn the Spitfire clearly: ' + z.turn.toFixed(1) + ' vs ' + res.spit1.turn.toFixed(1));
      ok(z.stall < res.spit1.stall - 5 && z.stall < res.bf109e.stall - 25 && z.climb > res.spit1.climb - 1 && z.climb < res.bf109e.climb + 1.5, 'A6M2 stall and climb against the others: ' + z.stall.toFixed(0) + ' ' + z.climb.toFixed(1));
      ok(z.slTemp <= WW2_HEAT.capC + 1 && z.highTemp <= WW2_HEAT.capC, 'A6M2 full throttle must not overheat: ' + z.slTemp.toFixed(0) + ' ' + z.highTemp.toFixed(0));
      // 고속 롤 · 승강타가 나쁘다: 낮은 속도에서는 좋고 370km/h(200kt) 를 넘으면 굳는다
      ok(ww2Table(spec.roll, 250) >= ww2Table(spit.roll, 250) && ww2Table(spec.roll, 450) < ww2Table(spit.roll, 450) * 0.7 && ww2Table(spec.roll, 600) < ww2Table(spit.roll, 600) * 0.8 && ww2Table(spec.roll, 370) > ww2Table(spec.roll, 450) * 1.35 && ww2Table(spec.roll, 450) < ww2Table(f109.roll, 450), 'A6M2 roll: good below 370 km/h, dull above ' + JSON.stringify(spec.roll));
      ok(ww2Table(spec.stickG, 550) <= 5 && ww2Table(spec.stickG, 650) < ww2Table(spit.stickG, 650) * 0.6 && ww2Table(spec.stickG, 650) < ww2Table(f109.stickG, 650), 'A6M2 elevator must stiffen at speed');
      {   // 급강하에서 빠져나오는 데 필요한 고도(AI 가 쓰는 ww2RecoverAlt)는 Spitfire · Bf 109 보다 크다 (같은 강하: 60도, 진대기속도 200m/s). 느린 강하에서는 모두 같은 하한(250m + 침하 x 5)이다
        const need = (key) => {
          const p = ww2NewPlane(key, [0, 3000, 0], 0, 200), g = 60 * D2R, d = [0, -Math.sin(g), Math.cos(g)];
          p.B = { r: [1, 0, 0], u: V.cross(d, [1, 0, 0]), f: d.slice() }; p.vel = V.mul(d, 200); p.ias = 200 * Math.sqrt(ww2Rho(3000) / 1.225);
          return ww2RecoverAlt(p);
        };
        z.recoverAlt200 = need(K); res.spit1.recoverAlt200 = need('spit1'); res.bf109e.recoverAlt200 = need('bf109e');
        ok(z.recoverAlt200 > res.spit1.recoverAlt200 + 200 && z.recoverAlt200 > res.bf109e.recoverAlt200 + 100, 'A6M2 needs a much higher pull-out altitude than the Spitfire and the Bf 109: ' + z.recoverAlt200.toFixed(0) + ' vs ' + res.spit1.recoverAlt200.toFixed(0));
      }
      // ---- 형식 ----
      ok(spec.name === 'A6M2 Type 0 Model 21' && spec.side === 'lw' && spec.nation === 'ijn' && !spec.bomber && !spec.attacker && !isTwin(K) && !spec.turrets && !spec.slats, 'a6m2: name team nation single-seat fighter');
      ok(spec.hp.engineL === undefined && Object.keys(spec.hp).sort().join() === 'engine,fuel,pilot,tail,wingL,wingR' && Object.values(spec.hp).every((v) => Number.isFinite(v) && v > 0), 'a6m2: single-engine hp keys ' + Object.keys(spec.hp));
      ok(hpSum(spec) < hpSum(spit) && hpSum(spec) < hpSum(f109) && hpSum(spec) > hpSum(spit) * 0.7 && spec.hp.pilot <= WW2_FIGHTER_HP.pilot && spec.hp.wingL < WW2_FIGHTER_HP.wingL && spec.hp.fuel <= WW2_FIGHTER_HP.fuel, 'a6m2: the lightest structure of the fighters ' + hpSum(spec) + ' vs ' + hpSum(spit));
      ok(['mass', 'S', 'span', 'e', 'cd0', 'cl0', 'clMax', 'stallDeg', 'stallSharp', 'fuel', 'sfc', 'seal', 'roll', 'stickG', 'guns', 'converge', 'cockpit', 'gearH', 'fuelTankZ', 'hp', 'hitBoxes', 'engine'].every((f) => spec[f] !== undefined), 'a6m2: every field of the fighter entries must exist');
      ok(['rated', 'wep', 'propEff', 'staticThrust', 'negGCut', 'name', 'liquidCooled'].every((f) => spec.engine[f] !== undefined) && spec.engine.name === 'Sakae 12' && spec.engine.liquidCooled === false && spec.engine.negGCut === true, 'a6m2: engine fields (air-cooled radial, float carburettor: the engine cuts in negative G)');
      ok(spec.engine.wep.type === 'boost' && spec.engine.wep.limit > 0 && spec.engine.wep !== spec.engine.rated && ['sl', 'peak', 'peakAlt'].every((f) => spec.engine.wep[f] === spec.engine.rated[f]), 'a6m2: no emergency power (boost curve equals the rated curve, separate object)');
      ok(spec.span === 12 && spec.S === 22.44 && spec.mass >= 2300 && spec.mass <= 2500 && spec.fuel >= 340 && spec.fuel <= 400 && spec.gearH > 1.5 && spec.gearH < 2.0, 'a6m2: span, area, mass, fuel (518 L), gear height');
      ok(spec.seal === 'none' && spec.pilotArmor === false && spit.pilotArmor === undefined && f109.pilotArmor === undefined, 'a6m2: no self-sealing tanks, no pilot armor (the field exists only here)');
      {
        const sl = ww2CurvePower(spec.engine.rated, 0) / HP, pk = ww2CurvePower(spec.engine.rated, spec.engine.rated.peakAlt) / HP;
        ok(sl > 820 && sl < 960 && pk > 900 && pk < 1150 && spec.engine.staticThrust > 7500 && spec.engine.staticThrust < 10500 && spec.engine.propEff >= 0.78 && spec.engine.propEff <= 0.85 && spec.engine.rated.peakAlt >= 4000 && spec.engine.rated.peakAlt <= 4700, 'a6m2: Sakae 12 940 hp class single-stage supercharger (effective power) ' + sl.toFixed(0) + ' ' + pk.toFixed(0));
      }
      // 방루 없음: 같은 피격에서 Bf 109(partial) 보다 더 많이 새고, 방루 몫은 0
      {
        const pa = ww2NewPlane(K, [0, 2000, 0], 0, 110), pb = ww2NewPlane('bf109e', [0, 2000, 0], 0, 110);
        for (let i = 0; i < 3; i++) { ww2PunctureFuel(pa, true); ww2PunctureFuel(pb, true); }
        ok(pa.leakFixed > pb.leakFixed && pa.leakSeal === 0 && pb.leakSeal > 0, 'a6m2: an unsealed tank keeps leaking ' + pa.leakFixed + ' vs ' + pb.leakFixed);
        // 방탄판: 조종석 뒤에서 온 소구경탄을 막는 guns.js 의 처리는 pilotArmor === false 를 읽어야 한다. 읽는지 기록만 한다 (읽지 않으면 보고)
        const hit = (key) => { const w = ww2NewWorld(1); w.rand = () => 0; const t = ww2NewPlane(key, [0, 3000, 0], 0, 100); ww2Damage(w, t, 'pilot', 1, true, null, false); return t.hp.pilot; };
        z.armorHonored = hit(K) < spec.hp.pilot && hit('bf109e') === (WW2_AIRCRAFT.bf109e.hp || WW2_FIGHTER_HP).pilot;
        ok(z.armorHonored, 'a6m2: guns.js must let rear small-calibre hits reach the pilot (pilotArmor: false)');
        // 방탄판이 있는 기체의 난수 소비는 그대로: 뒤에서 온 소구경탄 한 발에 한 번 뽑는다. A6M2 는 뽑지 않는다
        const draws = (key) => { const w = ww2NewWorld(1); let n = 0; w.rand = () => { n++; return 0.9; }; const t = ww2NewPlane(key, [0, 3000, 0], 0, 100); ww2Damage(w, t, 'pilot', 1, true, null, false); return n; };
        ok(draws('bf109e') === 1 && draws('spit1') === 1 && draws(K) === 0, 'pilot armor roll: one draw for armoured planes, none for the A6M2 ' + [draws('bf109e'), draws('spit1'), draws(K)]);
      }
      // ---- 기총: 7.7mm 2정(정당 500발) + 20mm 2문(문당 60발) ----
      const mg = spec.guns.find((gg) => gg.name === 'Type 97 7.7mm'), cn = spec.guns.find((gg) => gg.name === 'Type 99-1 20mm');
      ok(spec.guns.length === 2 && spec.guns[0] === mg && mg.pos.length === 2 && cn.pos.length === 2 && mg.ammo === 500 && cn.ammo === 60 && cn.shell === true && !mg.shell && cn.dmg === f109.guns[1].dmg && mg.dmg === f109.guns[0].dmg && !mg.belt && !cn.belt, 'a6m2: two 7.7 mm (500 rounds each) and two 20 mm (60 rounds each)');
      ok(cn.muzzle < f109.guns[1].muzzle && cn.rpm < f109.guns[1].rpm && mg.muzzle > 700 && mg.muzzle < 800 && cn.muzzle >= 550 && cn.muzzle <= 650, 'a6m2: the slow-firing, low-velocity Type 99-1 cannon');
      for (const gg of spec.guns) ok(gg.pos.every((m) => m.length === 3 && m.every(Number.isFinite) && gg.pos.some((o) => o[0] === -m[0] && o[1] === m[1] && o[2] === m[2])), 'a6m2: every muzzle needs a mirrored one: ' + gg.name);
      ok(mg.pos.every((m) => inBox(m, spec.hitBoxes.find((b) => b[0] === 'engine'))) && cn.pos.every((m) => spec.hitBoxes.some((b) => (b[0] === 'wingL' || b[0] === 'wingR') && inBox(m, b))) && Math.min.apply(null, cn.pos.map((m) => Math.abs(m[0]))) > 1.0, 'a6m2: machine guns in the cowl, cannons in the wings');
      ok(spec.converge >= 200 && spec.converge <= 300, 'a6m2: convergence');
      {
        const w = ww2NewWorld(5), a = ww2NewPlane(K, [0, 3000, 0], 0, 110);
        ok(a.ammo.join() === '1000,120' && a.hp !== spec.hp && a.hp.engine === spec.hp.engine, 'a6m2: new plane state ' + a.ammo);
        for (let i = 0; i < 60; i++) ww2FireGuns(w, a, true, DT);
        const usedMg = 1000 - a.ammo[0], usedCn = 120 - a.ammo[1];
        ok(usedMg > 2 * 0.8 * mg.rpm / 60 && usedMg <= 2 * 1.3 * mg.rpm / 60 + 2 && usedCn > 2 * 0.8 * cn.rpm / 60 && usedCn <= 2 * 1.3 * cn.rpm / 60 + 2 && a.fired === usedMg + usedCn, 'a6m2: one second of fire spends ' + usedMg + ' 7.7mm and ' + usedCn + ' 20mm');
        ok(w.bullets.some((b) => b.g === mg) && w.bullets.some((b) => b.g === cn) && w.bullets.filter((b) => b.g.shell).length === usedCn, 'a6m2: both gun types must fire');
        for (let i = 0; i < 60 * 60 && a.ammo[1] > 0; i++) ww2FireGuns(w, a, true, DT);
        ok(a.ammo[1] === 0 && a.ammo[0] >= 0, 'a6m2: cannons run dry (about 7 s) without going negative');
      }
      {   // 20mm 는 7.7mm 보다 피해가 크고 연료 · 날개를 빨리 상하게 한다: 같은 표적을 수렴 거리에서 쏴서 걸린 시간
        const kill = (only) => {
          const w = ww2NewWorld(7), a = ww2NewPlane(K, [0, 3000, 0], 0, 110), b = ww2NewPlane('spit1', [0, 3000, spec.converge], 0, 110);
          if (only === 'mg') a.ammo[1] = 0; else a.ammo[0] = 0;
          w.planes.push(a, b);
          let t = 0;
          for (; t < 12 && b.alive; t += DT) { b.pos = [a.pos[0], a.pos[1] + spec.cockpit[1], a.pos[2] + spec.converge]; b.vel = a.vel.slice(); ww2FireGuns(w, a, true, DT); ww2StepBullets(w, DT); a.pos = V.madd(a.pos, a.vel, DT); }
          return { t, alive: b.alive, hits: a.hits };
        };
        const km = kill('mg'), kc = kill('cn');
        z.cannonOnlyHits = kc.hits; z.mgOnlyHits = km.hits;
        ok(kc.hits > 3 && !kc.alive && kc.t < km.t, 'a6m2: cannons must hurt more than the 7.7 mm alone: ' + JSON.stringify([km, kc]));
      }
      // ---- 피격 상자 ----
      {
        const boxes = (name) => spec.hitBoxes.filter((b) => b[0] === name);
        const names = Array.from(new Set(spec.hitBoxes.map((b) => b[0]))).sort().join();
        ok(names === 'engine,fuel,fuselage,pilot,tail,wingL,wingR', 'a6m2: hit box names ' + names);
        ok(spec.hitBoxes.every(([, a, b]) => [0, 1, 2].every((i) => a[i] < b[i])), 'a6m2: boxes must have min < max');
        const wl = boxes('wingL')[0], wr = boxes('wingR')[0];
        ok(wl[1][0] === -wr[2][0] && wl[2][0] === -wr[1][0] && wl[1][1] === wr[1][1] && wl[2][1] === wr[2][1] && wl[1][2] === wr[1][2] && wl[2][2] === wr[2][2], 'a6m2: wingL and wingR must mirror');
        ok(spec.hitBoxes.every(([n, a, b]) => (n === 'wingL' || n === 'wingR') ? true : a[0] === -b[0]), 'a6m2: centre boxes must be symmetric');
        const cases = [
          ['engine', [0, 0.0, 12], [0, 0, -1]], ['pilot', [0, 0.95, 12], [0, 0, -1]], ['fuel', [0, -12, 1.6], [0, 1, 0]],
          ['wingL', [-3, -0.3, -12], [0, 0, 1]], ['wingR', [3, -0.3, -12], [0, 0, 1]], ['wingR', [12, -0.3, -0.5], [-1, 0, 0]], ['wingL', [-5.5, 12, 0.2], [0, -1, 0]],
          ['tail', [0, 0.5, -12], [0, 0, 1]], ['tail', [1.5, 0.2, -12], [0, 0, 1]], ['tail', [0, 1.4, -12], [0, 0, 1]], ['fuselage', [0, 12, -1.5], [0, -1, 0]], ['fuselage', [0, -12, -2], [0, 1, 0]],
        ];
        for (const [part, from, dir] of cases) {
          const t = shoot(K, 'spit1', from, dir, 9);
          ok(t.lastHit === part, 'a6m2: a shot at ' + from.join(',') + ' must hit ' + part + ' but hit ' + t.lastHit);
          if (part !== 'fuselage') ok(t.hp[part] === Math.max(0, spec.hp[part] - 9), 'a6m2: ' + part + ' must lose the shell damage: ' + t.hp[part]);
        }
      }
      // ---- 모델: 히트박스 정합, 형상, 표식 (붉은 원 하나) ----
      {
        const faces = WW2_MODELS[K];
        ok(Array.isArray(faces) && faces.length > 100 && faces.every((f) => f.pts.length >= 3 && f.pts.every((q) => q.length === 3 && q.every(Number.isFinite))), 'a6m2: model must build');
        const boxes = (name) => spec.hitBoxes.filter((b) => b[0] === name);
        const wing = extOf(faces, (f) => f.part === 'wing' && f.layer !== 'accent'), wb = boundsOf(boxes('wingL').concat(boxes('wingR')));
        ok([0, 1, 2].every((i) => wb[0][i] <= wing[0][i] + 0.05 && wb[1][i] >= wing[1][i] - 0.05) && Math.abs(wb[1][0] - wing[1][0]) < 0.2, 'a6m2: wing boxes must cover the wing ' + JSON.stringify(wb) + ' ' + JSON.stringify(wing));
        ok(Math.abs(wing[1][0] - spec.span / 2) < 0.05 && Math.abs(wing[0][0] + spec.span / 2) < 0.05, 'a6m2: model span ' + wing[1][0] + ' vs ' + spec.span / 2);
        {
          const st = ww2A6m2Wing();
          let area = 2 * st[0][0] * (st[0][2] - st[0][3]);
          for (let i = 0; i + 1 < st.length; i++) area += 2 * (st[i + 1][0] - st[i][0]) * ((st[i][2] - st[i][3]) + (st[i + 1][2] - st[i + 1][3])) / 2;
          ok(Math.abs(area / spec.S - 1) < 0.04, 'a6m2: model wing area ' + area.toFixed(1) + ' vs ' + spec.S);
        }
        const tailM = extOf(faces, (f) => f.part === 'tail'), tb = boundsOf(boxes('tail'));
        ok([0, 1, 2].every((i) => tb[0][i] <= tailM[0][i] + 0.05 && tb[1][i] >= tailM[1][i] - 0.05) && [0, 1, 2].every((i) => Math.abs(tb[0][i] - tailM[0][i]) < 0.7 && Math.abs(tb[1][i] - tailM[1][i]) < 0.7), 'a6m2: tail box must fit the tail ' + JSON.stringify(tb) + ' ' + JSON.stringify(tailM));
        const body = extOf(faces, (f) => f.part === 'fuselage'), all = boundsOf(spec.hitBoxes), eng = boxes('engine')[0];
        ok(Math.abs(all[1][2] - body[1][2]) < 0.2 && Math.abs(all[0][2] - body[0][2]) < 0.25 && Math.abs(all[0][0] - wing[0][0]) < 0.2 && Math.abs(all[1][0] - wing[1][0]) < 0.2, 'a6m2: all boxes together must match the model length and span');
        ok(Math.abs(eng[2][2] - body[1][2]) < 0.1 && eng[2][0] <= body[1][0] + 0.1 && eng[2][0] >= 0.55, 'a6m2: the engine box must sit in the radial cowl');
        const can = extOf(faces, (f) => f.part === 'canopy'), pb = boxes('pilot')[0];
        ok(pb[1][2] >= can[0][2] && pb[2][2] <= can[1][2] && pb[2][1] <= can[1][1] + 0.05 && pb[1][0] >= can[0][0] - 0.1 && pb[2][0] <= can[1][0] + 0.1, 'a6m2: pilot box must sit in the canopy ' + JSON.stringify(pb));
        ok(inBox(spec.cockpit, pb), 'a6m2: cockpit inside the pilot box');
        ok(spec.fuelTankZ[0] === boxes('fuel')[0][1][2] && spec.fuelTankZ[1] === boxes('fuel')[0][2][2] && boxes('fuel')[0][2][2] <= eng[1][2] + 1e-9, 'a6m2: fuelTankZ must match the fuel box, behind the engine');
        ok(gapsAlong(spec, 2, [0, 0.3, 0], -4.95, 3.55).length === 0, 'a6m2: no hole along the fuselage ' + gapsAlong(spec, 2, [0, 0.3, 0], -4.95, 3.55).join());
        ok(gapsAlong(spec, 0, [0, -0.3, 0], 0.6, 5.95).length === 0, 'a6m2: no hole along the wing ' + gapsAlong(spec, 0, [0, -0.3, 0], 0.6, 5.95).join());
        const len = body[1][2] + 0.5 - body[0][2];
        ok(len > 8.95 && len < 9.2, 'a6m2: model length 9.06 m ' + len.toFixed(2));
        ok(can[1][2] - can[0][2] >= 2.4 && can[1][2] - can[0][2] <= 3.2 && body[1][0] >= 0.55 && body[1][0] <= 0.62, 'a6m2: a single-seat canopy and a slim cowl ' + (can[1][2] - can[0][2]).toFixed(2) + ' ' + body[1][0]);
        ok(lopsidedOf(faces).length === 0, 'a6m2: model must be left-right symmetric (' + lopsidedOf(faces).length + ' faces without a mirror)');
        ok(Array.from(new Set(faces.map((f) => f.part))).sort().join() === 'canopy,fuselage,nose,prop,tail,wing', 'a6m2: model parts ' + Array.from(new Set(faces.map((f) => f.part))).sort().join());
        ok(faces.filter((f) => f.part === 'nose').length === 8 && faces.filter((f) => f.part === 'prop').length === 1 && !faces.some((f) => f.part === 'engine' || f.part === 'ordnance'), 'a6m2: one spinner and one propeller');
        ok(tailM[1][1] > 1.4 && tailM[1][1] < 1.7, 'a6m2: rounded fin ' + tailM[1][1]);
        // 검은 카울 (앞 3면 고리), 회청색 윗면
        const cowl = faces.filter((f) => f.part === 'fuselage' && f.pts.every((q) => q[2] >= 2.5));
        ok(cowl.length === 24 && cowl.every((f) => Math.max.apply(null, f.col) < 40), 'a6m2: black cowling ' + cowl.length);
        ok(faces.filter((f) => f.part === 'wing' && f.layer !== 'accent').every((f) => f.col[1] >= f.col[0] && f.col[1] >= f.col[2] && f.col[1] - f.col[2] <= 30 && f.col[1] - f.col[0] <= 30 || f.col.join() === '176,184,178'), 'a6m2: gray-green upper surfaces, light gray belly');
        ok(!shared(K, faces), 'a6m2: model must not share faces with another model');
        // 표식: 붉은 원 하나 (4개: 날개 위 좌우 + 동체 옆 좌우). 광선 · 별 · 십자 · 흰 테두리가 없다
        const accent = faces.filter((f) => f.layer === 'accent');
        ok(accent.length === 4 && accent.every((f) => f.col.join() === '190,32,40' && f.pts.length === 14) && accent.filter((f) => f.part === 'wing').length === 2 && accent.filter((f) => f.part === 'fuselage').length === 2, 'a6m2: a single red disc on each wing and each side ' + accent.length);
        ok(!faces.some((f) => f.col.join() === '236,236,236' || f.col.join() === '28,48,112' || f.col.join() === '235,235,235' || f.col.join() === '20,20,20'), 'a6m2: no star, no cross, no roundel colours');
        ok(Math.abs(Math.abs(accent.filter((f) => f.part === 'wing')[0].pts.reduce((a, q) => a + q[0], 0) / 14) - 4.2) < 1e-9, 'a6m2: wing marking position');
        {   // 윗면 위에 놓인다
          const st = ww2A6m2Wing(), x = 4.2;
          const i = st.findIndex((q, k) => k + 1 < st.length && x >= q[0] && x <= st[k + 1][0]), f = (x - st[i][0]) / (st[i + 1][0] - st[i][0]);
          const top = (st[i][1] + st[i][0] * 0.06) + (st[i + 1][1] + st[i + 1][0] * 0.06 - st[i][1] - st[i][0] * 0.06) * f + 0.385 * (st[i][4] + (st[i + 1][4] - st[i][4]) * f);
          const discY = accent.filter((q) => q.part === 'wing')[0].pts[0][1];
          ok(discY > top && discY < top + 0.08, 'a6m2: the wing marking lies on the upper surface ' + discY.toFixed(3) + ' vs ' + top.toFixed(3));
        }
        // 같은 옵션으로 미국 표식을 입히면 별 모양이 된다 (표식 코드가 두 모델에서 같은 경로를 쓴다)
        const us = ww2BuildModel(Object.assign(ww2A6m2ModelOpts(), { markType: 'us' }));
        ok(us.filter((f) => f.layer === 'accent').length === 28 && lopsidedOf(us).length === 0, 'a6m2 body with the US marking: 28 accent faces, symmetric');
        for (const k of Object.keys(WW2_MODELS)) if (k !== K && k !== 'tbd1' && Array.isArray(WW2_MODELS[k])) ok(!WW2_MODELS[k].some((f) => f.col.join() === '190,32,40' && f.layer === 'accent'), k + ': must not carry the hinomaru');
      }
      // ---- AI 대전: 3분 동안 NaN 없이, 스스로 땅에 박지 않고, 교전이 일어난다 (FIGHTERS 순회의 Spitfire 대 Bf 109 와 같은 방식) ----
      {
        let shots = 0, hits = 0, kills = 0, lawn = 0, cuts = 0;
        for (let seed = 1; seed <= 6; seed++) {
          const w = ww2NewWorld(seed * 977);
          const a = ww2NewPlane(K, [0, 3000, 0], 0, 110), b = ww2NewPlane(seed % 3 ? 'spit1' : 'hurricane1', [300, 3200, 2500], Math.PI, 110);
          a.skill = seed % 2 ? 'regular' : 'ace'; b.skill = 'regular';
          a.assist.rudder = b.assist.rudder = true;
          w.planes.push(a, b);
          for (let i = 0; i < 60 * 180 && a.alive && b.alive; i++) {
            const fa = ww2AiStep(w, a, b, DT), fb = ww2AiStep(w, b, a, DT);
            ww2StepPlane(a, DT); ww2StepPlane(b, DT);
            ww2FireGuns(w, a, fa, DT); ww2FireGuns(w, b, fb, DT);
            ww2StepBullets(w, DT);
            if (a.cut) cuts++;
          }
          for (const p of [a, b]) {
            ok(p.pos.every(Number.isFinite) && p.vel.every(Number.isFinite) && p.B.f.every(Number.isFinite), 'a6m2 AI duel state must stay finite');
            if (!p.alive) { kills++; if (p.deadBy === '추락' && !p.damaged) lawn++; }
            shots += p.fired; hits += p.hits;
          }
        }
        z.ai = { shots, hits, kills, lawn, cuts };
        ok(shots > 200 && hits > 0, 'a6m2 AI must engage: shots ' + shots + ' hits ' + hits);
        ok(lawn === 0, 'an undamaged A6M2 must not fly into the ground: ' + lawn);
      }
      // ---- 급강하 회복: 쫓기는 A6M2 의 이탈 강하(chase)와 낮은 표적을 향한 강하(low) 에서 땅에 박지 않는다 (Bf 109 와 같은 격자) ----
      {
        const bad = [];
        let dives = 0, runs = 0;
        for (const kind of ['chase', 'low']) for (const alt of [5000, 3000, 2000]) for (const spd of [125, 145, 165]) for (let seed = 1; seed <= 3; seed++) {
          const w = ww2NewWorld(seed);
          const a = ww2NewPlane(K, [0, alt, 0], 0, spd, { assist: { rudder: true, radiator: true } });
          const b = ww2NewPlane('spit1', kind === 'chase' ? [0, alt, -400] : [0, 150, 600 + seed * 40], 0, kind === 'chase' ? spd : 110, { assist: { rudder: true, radiator: true } });
          a.skill = b.skill = ['rookie', 'regular', 'ace'][seed - 1];
          for (const p of [a, b]) { p.rand = w.rand; w.planes.push(p); }
          let sink = 0;
          for (let i = 0; i < 60 * 60 && a.alive; i++) {
            ww2AiStep(w, a, b, DT); ww2StepPlane(a, DT);
            if (kind === 'low') b.pos[2] += 110 * DT;
            else if (b.alive) { ww2AiStep(w, b, a, DT); ww2StepPlane(b, DT); }
            sink = Math.max(sink, -a.vel[1]);
          }
          runs++;
          if (sink > 100) dives++;
          if (!a.alive || (kind === 'chase' && !b.alive)) bad.push([kind, alt, spd, seed, a.deadBy || b.deadBy].join(' '));
        }
        z.dive = { runs, dives, crashed: bad.length };
        ok(bad.length === 0, 'a6m2 dive recovery: nobody may hit the ground: ' + bad.slice(0, 5).join(' / '));
      }
      {   // 순항 중의 나선 강하(뒤집혀 낮은 지점을 향할 때)도 빠져나온다
        const p = ww2NewPlane(K, [0, 1200, 0], 0, 120, { assist: { rudder: true, radiator: true } });
        let low = p.pos[1];
        for (let i = 0; i < 60 * 60 && p.alive; i++) { ww2Cruise(p, [400, 200, -600]); ww2StepPlane(p, DT); low = Math.min(low, p.pos[1]); }
        ok(p.alive && low > 50, 'a6m2: cruise must not spiral into the ground: ' + p.deadBy + ' ' + low.toFixed(0));
      }
    }
  }

  // ---------- 임무: 9월 15일 런던 방공 (두 차례 공습) ----------
  {
    const json = JSON.stringify, C = WW2_BOB0915;
    const make = (extra, seed) => ww2NewMission(Object.assign({ mode: 'bob0915' }, extra), seed || 21);
    const count = (w, key) => w.planes.filter((p) => p.key === key).length;
    const lw = (w) => w.planes.filter((p) => p.side === 'lw');
    const steps = (w, n, fire) => { for (let i = 0; i < n && !w.over; i++) { ww2MissionStep(w, DT, !!fire); } };
    // 지금 파의 폭격기를 모두 돌려보내 파를 끝낸다 (엔진 하나를 잃으면 폭탄을 버리고 돌아간다)
    const resolve = (w) => { for (const p of w.planes) if (p.spec.bomber) p.hp.engineL = 0; for (let i = 0; i < 120 && !w.resolved; i++) ww2MissionStep(w, DT, false); };
    // 잔존 참조: world.planes 밖의 기체를 가리키는 AI 표적 · 폭격기 순번이 없고, slot 이 자리 번호이고, 탄 · 폭탄이 없다
    const clean = (w, tag) => {
      ok(w.planes.every((p, i) => p.slot === i && !p.gone), tag + ': slots must be indexes and nobody gone ' + w.planes.map((p) => p.slot).join());
      ok(w.planes.every((p) => !p.target || w.planes.includes(p.target)), tag + ': AI targets must be in world.planes');
      ok(!w.bullets.length && !w.bombs.length && !w.chutes.length && !w.chute, tag + ': bullets, bombs and chutes must be cleared');
      ok(w.planes.filter((p) => p.isPlayer).length === (w.planes.includes(w.me) ? 1 : 0), tag + ': exactly the seated plane is the player');
    };

    // 1) 편성 · 지형 데이터
    const w0 = make();
    ok(C.waves.length === 2 && ww2HasNextWave(w0) && ww2CurWave(w0) === C.waves[0], 'bob0915: two raids');
    ok(count(w0, 'do17z') === 9 && count(w0, 'bf109e') === 8 && count(w0, 'he111h') === 0 && lw(w0).length === 17, 'bob0915: first raid 9 Do 17 + 8 Bf 109 ' + lw(w0).map((p) => p.key).join());
    ok(lw(w0).filter((p) => p.spec.bomber).every((p) => Math.abs(p.pos[1] - 4500) < 200 && p.wave === 0), 'bob0915: first raid at about 4,500 m');
    const w2cfg = C.waves[1], w2b = {};
    for (const g of w2cfg.bombers) w2b[g.key] = (w2b[g.key] || 0) + g.count;
    ok(w2b.he111h === 6 && w2b.do17z === 3 && w2cfg.escorts.reduce((s, e) => s + e.count, 0) === 8 && w2cfg.escorts.every((e) => e.key === 'bf109e'), 'bob0915: second raid 6 He 111 + 3 Do 17 + 8 Bf 109');
    ok(C.waves.every((x) => x.speed <= 83) && w2cfg.speed <= 83, 'bob0915: formation speed within the He 111 limit');
    const raf = w0.planes.filter((p) => p.side === 'raf');
    ok(raf.length === 8 && w0.me.key === 'spit1' && raf.some((p) => p.key === 'hurricane1') && raf.some((p) => p !== w0.me && p.key === 'spit1') && raf.every((p) => p.key === 'spit1' || p.key === 'hurricane1'), 'bob0915: mixed Spitfire and Hurricane wingmen ' + raf.map((p) => p.key).join());
    const T = ww2GroundTargets(w0);
    ok(T.length === 7 && ['rail', 'viaduct', 'dock', 'warehouse'].every((k) => T.some((t) => t.sub === k)) && T.filter((t) => t.wave === 0).length === 3 && T.filter((t) => t.wave === 1).length === 4, 'bob0915: rail, viaduct, dock and warehouse targets by raid');
    ok(T.every((t) => ww2InCity(C, t.pos[0], t.pos[2]) && t.hp === t.maxHp && t.maxHp > 0 && t.weight > 0 && t.radius > 0), 'bob0915: every target sits in the city');
    ok(w0.field.name === 'Biggin Hill 비행장' && T.every((t) => Math.hypot(t.pos[0] - w0.field.x, t.pos[2] - w0.field.z) > 3000) && !ww2InCity(C, w0.field.x, w0.field.z), 'bob0915: the rearm field is apart from the targets');
    ok(w0.field.halfW === WW2_FIELD.halfW && ww2Ground(w0.field.x, w0.field.z) === 'land' && ww2OnField({ onGround: true, pos: [w0.field.x, 0, w0.field.z] }, w0.field) && !ww2OnField({ onGround: true, pos: [w0.field.x, 0, w0.field.z] }), 'bob0915: field position is its own');
    const city = C.city;
    ok([city.x, city.z, city.halfW, city.halfL].every(Number.isFinite) && city.halfW > 0 && city.halfL > 0 && ww2Ground(city.x, city.z) === 'land', 'bob0915: city box data');
    ok(Array.isArray(C.river) && C.river.length >= 2 && C.river.every((q) => q.length === 2 && q.every(Number.isFinite)) && C.river.every((q, i) => !i || q[0] > C.river[i - 1][0]), 'bob0915: river polyline west to east');
    ok(json(Object.keys(ww2Result(w0)).slice(0, 18)) === json(['missionId', 'grade', 'sunk', 'stopped', 'total', 'ships', 'bombersDown', 'fightersDown', 'rafLost', 'kills', 'nextWingmen', 'injury', 'light', 'serious', 'dead', 'casualties', 'myPilots', 'matePilots']), 'bob0915: result starts with the common fields');
    const r0 = ww2Result(w0);
    ok(r0.waves.length === 1 && r0.waveCount === 2 && r0.wave === 0 && r0.total === 9 && r0.cityDamage === 0 && r0.targetDamage === 0 && Number.isInteger(r0.willDrop), 'bob0915: result fields at the start ' + json(Object.assign({}, r0, { waves: r0.waves.length })));
    // 07-10 · 08-18 결과에는 필드를 더하지 않는다
    const keys0710 = ['missionId', 'grade', 'sunk', 'stopped', 'total', 'ships', 'bombersDown', 'fightersDown', 'rafLost', 'kills', 'nextWingmen', 'injury', 'light', 'serious', 'dead', 'casualties', 'myPilots', 'matePilots'];
    ok(json(Object.keys(ww2Result(ww2NewMission({ mode: 'bob0710' }, 3)))) === json(keys0710), 'bob0710: result fields unchanged');
    ok(json(Object.keys(ww2Result(ww2NewMission({ mode: 'bob0818' }, 3)))) === json(keys0710.concat(['groundHp', 'groundDestroyed', 'groundTotal', 'airfieldDamage'])), 'bob0818: result fields unchanged');
    ok(ww2CityDamage(ww2NewMission({ mode: 'bob0818' }, 3)) === 0 && !ww2CurWave(ww2NewMission({ mode: 'bob0818' }, 3)) && !ww2HasNextWave(ww2NewMission({ mode: 'bob0710' }, 3)), 'single raid missions have no waves or city');

    // 2) 내 기체: 기본 Spitfire (07-10 · duel · free 는 opts.plane 이 없을 때와 같다), Hurricane 선택, 모르는 값은 Spitfire
    for (const mode of ['bob0710', 'bob0818', 'duel', 'free']) {
      const a = ww2NewMission({ mode }, 9), b = ww2NewMission({ mode, plane: 'spit1' }, 9);
      for (let i = 0; i < 600; i++) { ww2MissionStep(a, DT, i % 3 === 0); ww2MissionStep(b, DT, i % 3 === 0); }
      ok(a.me.key === 'spit1' && json(a.planes.map((p) => [p.key, p.pos, p.hp, p.ammo])) === json(b.planes.map((p) => [p.key, p.pos, p.hp, p.ammo])) && a.rand() === b.rand(), mode + ': plane spit1 must equal the default');
      ok(ww2NewMission({ mode, plane: 'hurricane1' }, 9).me.key === 'hurricane1', mode + ': Hurricane can be chosen');
    }
    for (const bad of ['bf109e', 'do17z', 'he111h', 'bf110c4', 'zzz', '__proto__', 'toString', 5, null]) ok(ww2NewMission({ mode: 'bob0915', plane: bad }, 9).me.key === 'spit1', 'plane ' + String(bad) + ' falls back to spit1');
    {   // Hurricane: 지상 출격 높이, 재보급 · 수리 (기체 고유 체력 · 탄약), 조종
      const w = make({ plane: 'hurricane1', ground: true });
      const me = w.me, H = WW2_AIRCRAFT.hurricane1;
      ok(me.onGround && me.pos[1] === H.gearH && ww2OnField(me, w.field), 'hurricane1: ground start on the field');
      me.ammo = me.ammo.map(() => 0); me.hp.wingL = 10; me.hp.engine = 5; me.fuel = 20;
      steps(w, 60 * (w.rearmT + 2));
      ok(me.ammo[0] === H.guns[0].ammo * 8 && json(me.hp) === json(H.hp) && me.fuel === H.fuel, 'hurricane1: rearm and repair to its own spec ' + json(me.hp) + ' ' + me.ammo);
      const f = make({ plane: 'hurricane1' });
      for (let i = 0; i < 60 * 4; i++) { f.me.ctrl.roll = 0.5; f.me.ctrl.pitch = 0.3; ww2MissionStep(f, DT, true); }
      ok(f.me.alive && f.me.fired > 0 && f.me.pos.every(Number.isFinite), 'hurricane1: the player can fly and shoot');
    }
    {   // 다른 기종을 넘겨받아도 탄띠가 이어진다 (Spitfire -> Hurricane)
      const w = make();
      w.me.belt = 'ap';
      w.planes.filter((p) => p.side === 'raf' && p !== w.me && p.key !== 'hurricane1').forEach((p) => ww2Kill(p, 'test'));
      ok(ww2Bail(w), 'takeover: bail');
      steps(w, 60 * (WW2_SWITCH_T + 0.2));
      ok(w.me.key === 'hurricane1' && w.me.alive && w.me.isPlayer && w.me.belt === 'ap' && !w.playerOut, 'takeover: a Hurricane keeps the chosen belt ' + w.me.key + ' ' + w.me.belt);
    }

    // 3) 파 전환 경계
    {
      const w = make();
      ok(!ww2NextWave(w) && w.wave === 0, 'nextwave: nothing before the raid resolves');
      // 1파 전과: 폭격기 1 · 호위기 1 격추, 아군기 1 손실, 목표 하나 절반 피해
      const bomber = w.planes.find((p) => p.spec.bomber), escort = w.planes.find((p) => p.key === 'bf109e'), mate = w.planes.find((p) => p.side === 'raf' && p !== w.me);
      ww2Kill(bomber, 'test'); ww2Kill(escort, 'test'); mate.hp.pilot = 0; ww2Kill(mate, 'test');
      const rail = ww2GroundTargets(w).find((t) => t.wave === 0); rail.hp = rail.maxHp / 2;
      w.me.hp.wingL = 20; w.me.ammo = w.me.ammo.map(() => 7); w.me.fuel = 30; w.me.coolantLeak = true; w.me.fired = 40; w.me.hits = 3;
      const mates0 = w.planes.filter((p) => p.side === 'raf' && p.alive).length;
      const old = w.planes.slice(), oldMe = w.me;
      w.bullets.push({ pos: [0, 6000, 0], prev: [0, 6000, 0], vel: [0, 0, 700], t: 0, g: WW2_AIRCRAFT.spit1.guns[0], owner: w.me, tracer: false });
      w.bombs.push({ pos: [0, 1, 0], vel: [0, 0, 0], alive: true });
      resolve(w);
      ok(w.resolved && !ww2RequestEnd(w) && !w.over, 'nextwave: ending after the first raid must do nothing');
      ok(ww2CanNextWave(w) && ww2NextWave(w) && w.wave === 1 && !w.resolved, 'nextwave: moves to the second raid');
      ok(!ww2NextWave(w) && w.wave === 1 && !ww2CanNextWave(w), 'nextwave: no double transition');
      clean(w, 'nextwave');
      ok(old.every((p) => p.gone), 'nextwave: every old plane object must be gone');
      ok(w.planes.filter((p) => p.side === 'raf').length === mates0 && w.planes.every((p) => p.side === 'lw' || p.alive), 'nextwave: lost planes do not come back ' + mates0);
      ok(count(w, 'he111h') === 6 && count(w, 'do17z') === 3 && count(w, 'bf109e') === 8 && lw(w).every((p) => p.wave === 1 && p.alive), 'nextwave: second raid lineup ' + lw(w).map((p) => p.key).join());
      const me = w.me, spec = me.spec;
      ok(me !== oldMe && me.key === oldMe.key && w.planes.includes(me) && me.isPlayer && me.alive && me.belt === oldMe.belt, 'nextwave: the player gets the same type, refitted');
      ok(json(me.hp) === json(spec.hp || WW2_FIGHTER_HP) && me.ammo.every((a, i) => a === spec.guns[i].ammo * spec.guns[i].pos.length) && me.fuel === spec.fuel && !me.coolantLeak && me.fired === 40 && me.hits === 3, 'nextwave: repaired and rearmed, gunnery totals kept');
      ok(rail.hp === rail.maxHp / 2 && ww2GroundTargets(w).includes(rail), 'nextwave: target damage carries over');
      const r = ww2Result(w);
      ok(r.waves.length === 2 && r.waves[0].bombersDown === 1 && r.waves[0].fightersDown === 1 && r.waves[0].rafLost === 1 && r.waves[0].stopped === 9 && r.waves[0].total === 9 && r.total === 18 && r.bombersDown === 1 && r.fightersDown === 1 && r.rafLost === 1 && r.targetDamage > 0,
        'nextwave: tallies add up across raids ' + json(r.waves));
      ok(r.waves[0].name === C.waves[0].name && r.waves[1].name === C.waves[1].name && r.waves[0].targetDamage > 0 && r.waves[1].targetDamage === 0, 'nextwave: per-raid summaries');
      ok(w.pilotLog.filter((x) => !x.mine).length === 1 && r.dead === 1, 'nextwave: the lost wingman is recorded once');
      // 2파의 폭격기는 2파의 목표만 겨눈다
      for (const p of w.planes) if (p.spec.bomber) p.pos[2] = 34800;   // 모든 2파 목표의 투하 거리 안, 1파 목표보다는 북쪽
      steps(w, 1);
      const tof = Math.sqrt(2 * C.waves[1].alt / G0);
      const landing = w.bombs.map((b) => [b.pos[0] + b.vel[0] * tof, b.pos[2] + b.vel[2] * tof]);
      const nearest = (q) => ww2GroundTargets(w).slice().sort((a, b) => Math.hypot(a.pos[0] - q[0], a.pos[2] - q[1]) - Math.hypot(b.pos[0] - q[0], b.pos[2] - q[1]))[0];
      ok(landing.length === 36 && landing.every((q) => nearest(q).wave === 1), 'nextwave: second raid bombs go for the docks ' + landing.length);
      // 2파가 끝나면 임무가 끝나고, 1파로 돌아가거나 또 넘어가지 않는다
      w.bombs = [];
      resolve(w);
      ok(w.resolved && !ww2CanNextWave(w) && !ww2NextWave(w) && w.wave === 1, 'nextwave: nothing after the last raid');
      w.playerOut = 'sim';
      steps(w, 2);
      ok(!!w.over && w.wave === 1 && w.result && w.result.waves.length === 2, 'nextwave: the last raid ends the mission ' + w.over);
    }
    {   // 기체를 잃은 채 탈출을 기다리는 동안은 넘어가지 않는다. 탈출 중(bailed)에는 넘어가며 살아남은 아군기에 앉는다
      const w = make();
      resolve(w);
      w.me.hp.pilot = 0; ww2Kill(w.me, 'test');
      ok(!ww2CanNextWave(w) && !ww2NextWave(w), 'nextwave: not while the player is in a lost plane');
      const v = make();
      ok(ww2Bail(v) && v.playerOut === 'bailed', 'nextwave: bail out');
      resolve(v);
      const logged = v.pilotLog.filter((x) => x.mine).length, oldMe = v.me;
      ok(ww2NextWave(v) && v.wave === 1 && !v.playerOut && v.me !== oldMe && v.me.alive && v.me.isPlayer && v.planes.includes(v.me) && !oldMe.isPlayer, 'nextwave: a bailed player takes a surviving wingman');
      ok(v.pilotLog.filter((x) => x.mine).length === logged && logged === 1 && !v.chute && v.bailT === 0, 'nextwave: the bail-out is recorded once');
      clean(v, 'nextwave bailed');
      // 남은 아군기가 없으면 'none' 으로 넘어가 2파는 증원 편대가 싸운다
      const n = make();
      n.planes.filter((p) => p.side === 'raf' && p !== n.me).forEach((p) => { p.hp.pilot = 0; ww2Kill(p, 'test'); });
      n.me.hp.pilot = 0; ww2Kill(n.me, 'test');
      steps(n, 60 * 4);
      ok(n.playerOut === 'none', 'nextwave: no wingmen left ' + n.playerOut);
      resolve(n);
      steps(n, 2);   // 조종석이 없으면 파가 끝나자마자 넘어간다
      ok(n.wave === 1 && n.playerOut === 'none' && !n.planes.some((p) => p.side === 'raf') && !n.planes.includes(n.me), 'nextwave: empty seat moves on at once');
      n.contactT = n.t - C.duxford.delay - 1;
      steps(n, 60 * 30);
      ok(n.planes.filter((p) => p.wing === 'duxford').length === C.duxford.count && n.playerOut === 'none' && n.planes.every((p) => p.pos.every(Number.isFinite)), 'nextwave: the Duxford wing fights the second raid alone');
      // 모의전(sim): 내 기체가 없으면 살아남은 아군기를 맡고 'sim' 은 그대로다
      const s = make();
      s.playerOut = 'sim'; s.me.hp.pilot = 0; ww2Kill(s.me, 'test');
      resolve(s);
      steps(s, 1);
      ok(s.wave === 1 && s.playerOut === 'sim' && s.me.alive && s.planes.includes(s.me) && s.pilotLog.filter((x) => x.mine && x.verdict === '전사').length === 1, 'nextwave: sim seat moves to a survivor ' + s.playerOut);
    }
    {   // 지상 출격: 2파도 비행장에서 시작한다. 착륙해 멈추면 넘어간다
      const w = make({ ground: true });
      resolve(w);
      w.airborne = true;   // 떠 있다가 내려온 것으로 친다
      steps(w, 2);
      ok(w.wave === 1 && w.me.onGround && w.me.gear && w.me.throttle === 0 && V.len(w.me.vel) < 0.5 && ww2OnField(w.me, w.field) && Math.abs(w.me.pos[1] - w.me.spec.gearH) < 0.3, 'nextwave: landing moves to the second raid, on the ground again');
      ok(lw(w).filter((p) => p.spec.bomber).every((p) => p.pos[2] < C.waves[1].groundStartZ + 50), 'nextwave: ground start raid comes from further away');
      const a = make();
      resolve(a);
      ww2NextWave(a);
      ok(!a.me.onGround && a.me.pos[1] === C.patrolAlt && V.len(a.me.vel) > 100, 'nextwave: air start second raid starts on patrol');
    }

    // 소프트락 방지: 1파가 끝났는데 비행장 밖 불시착으로 다시 뜰 수 없으면(엔진 정지 · 연료 없음) 지상에서는 탈출도 못 하므로 2파로 넘어간다
    {
      for (const how of ['engine', 'fuel']) {
        const w = make({ ground: true });
        resolve(w);
        const me = w.me;
        me.pos = [3000, me.spec.gearH, 22000];
        steps(w, 10);
        ok(!ww2OnField(me, w.field) && me.onGround && w.wave === 0, 'stranded: an off-field stop with a working plane stays (' + how + ')');
        if (how === 'engine') me.hp.engine = 0; else me.fuel = 0;
        steps(w, 2);
        ok(w.wave === 1 && w.me !== me && w.me.alive && w.planes.includes(w.me), 'stranded: dead ' + how + ' off the field moves to the second raid ' + w.wave);
      }
    }
    // 끝에서 끝까지: 폭격기를 손대지 않고 step 만으로 두 파가 지나 결과가 나오고 캠페인에 한 번 반영된다 (아군 전멸 · 증원만 남는 경로)
    {
      const camp = Object.assign(ww2CampNew(), { step: 2, done: ['bob0710', 'bob0818'] });
      const w = make({ campaign: ww2CampBriefing(camp) });
      for (const p of w.planes) if (p.side === 'raf') { p.hp.pilot = 0; ww2Kill(p, 'test'); }
      for (let i = 0; i < 20 * 3000 && !w.over; i++) ww2MissionStep(w, 1 / 20, false);
      ok(!!w.over && w.wave === 1 && w.result && w.result.waves.length === 2, 'end to end: two raids must finish with nobody left ' + [w.over, w.wave, w.playerOut, w.resolved]);
      if (w.result) {
        const after = ww2CampApplyResult(camp, w.result);
        ok(after.step === 3 && after.history.length === 1 && after.raf.pilots === WW2_PILOTS - Math.min(WW2_PILOTS, w.result.casualties) && ww2CampFinished(after) && ww2CampApplyResult(after, null).history.length === 1,
          'end to end: the result reaches the campaign once ' + json(after));
      }
    }

    // 4) Duxford 증원: 파마다 한 번, 우리 전대 조종사로 세지 않는다
    {
      const w = make();
      w.contactT = w.t - C.duxford.delay + 0.5;
      steps(w, 20);
      ok(!w.planes.some((p) => p.wing === 'duxford'), 'duxford: not before the delay');
      steps(w, 60);
      const dux = w.planes.filter((p) => p.wing === 'duxford');
      ok(dux.length === C.duxford.count && dux.every((p) => p.key === 'hurricane1' && p.side === 'raf' && p.alive && p.slot === w.planes.indexOf(p)) && w.duxfordIn, 'duxford: four Hurricanes arrive');
      ok(dux.every((p) => p.pos[2] > w.form.pos[2] + 3000 && p.pos[1] > w.form.pos[1]), 'duxford: they come from the north, above the bombers');
      steps(w, 60 * 5);
      ok(w.planes.filter((p) => p.wing === 'duxford').length === C.duxford.count, 'duxford: only once per raid');
      dux[0].hp.pilot = 0; ww2Kill(dux[0], 'test');
      resolve(w);
      const before = w.planes.filter((p) => p.wing === 'duxford' && p.alive).length;
      ww2NextWave(w);
      ok(w.planes.filter((p) => p.wing === 'duxford').length === before && !w.duxfordIn, 'duxford: survivors stay, the next raid gets its own wing');
      w.contactT = w.t - C.duxford.delay - 1;
      steps(w, 5);
      ok(w.planes.filter((p) => p.wing === 'duxford').length === before + C.duxford.count, 'duxford: a second wing in the second raid');
      steps(w, 60);
      ok(w.planes.filter((p) => p.wing === 'duxford').length === before + C.duxford.count, 'duxford: still once in the second raid');
      const r = ww2Result(w);
      ok(r.duxfordLost === 1 && r.dead === 0 && r.casualties === 0 && w.pilotLog.some((x) => x.wing === 'duxford'), 'duxford: their losses are not our pilots ' + json([r.duxfordLost, r.dead]));
    }

    // 5) Bf 109 연료 한계: 접촉 뒤 escortFuel 초에 돌아가고, escortGoneT 초 뒤 빠진다. 격추로 세지 않는다
    {
      const w = make();
      const esc = () => w.planes.filter((p) => p.key === 'bf109e');
      const mate = w.planes.find((p) => p.side === 'raf' && p !== w.me);
      mate.pos = V.add(esc()[0].pos, [0, 0, -C.engageR * 0.5]);
      steps(w, 40);
      ok(w.contactT != null && w.contactT <= w.t, 'escort fuel: contact starts the clock');
      w.contactT = w.t - (C.escortFuel - 1);
      steps(w, 30);
      ok(esc().every((p) => !p.homeBound) && w.events.filter((e) => /연료가 바닥/.test(e.text)).length === 1, 'escort fuel: warning first, nobody leaves yet');
      steps(w, 60);
      const home = esc().filter((p) => p.alive);
      ok(home.length > 0 && home.every((p) => p.homeBound) && w.escortHome && w.events.filter((e) => /돌아간다/.test(e.text)).length === 1, 'escort fuel: escorts turn for home ' + home.length);
      steps(w, 60 * 15);
      ok(home.filter((p) => p.alive).every((p) => p.vel[2] < 0), 'escort fuel: escorts fly south');
      ok(w.events.filter((e) => /연료가 바닥/.test(e.text)).length === 1 && w.events.filter((e) => /돌아간다/.test(e.text)).length === 1, 'escort fuel: radio calls once');
      steps(w, 60 * (C.escortGoneT - 14));
      ok(home.every((p) => p.gone || !p.alive) && ww2Result(w).fightersDown === home.filter((p) => !p.alive).length, 'escort fuel: gone escorts are not shot down');
      const x = make();
      x.form.pos[2] = C.approachZ + 1;
      steps(x, 1);
      ok(x.contactT != null, 'escort fuel: reaching London starts the clock without a fight');
    }

    // 6) 도시 피해: 시가지에 떨어지고 목표를 못 맞힌 폭탄만, 0~1
    {
      const w = make();
      const drop = (x, z) => { w.bombs.push({ pos: [x, 0.5, z], vel: [0, -50, 0], alive: true }); steps(w, 1); };
      const far = (x, z) => ww2GroundTargets(w).every((t) => Math.hypot(t.pos[0] - x, t.pos[2] - z) > t.radius + WW2_GROUND_BOMB.splash + 5);
      ok(far(0, 38500), 'city test spot is clear of targets');
      drop(0, 38500);
      ok(w.cityHits === 1 && Math.abs(ww2CityDamage(w) - C.cityPerBomb) < 1e-12, 'city: a stray bomb in the city');
      const t = ww2GroundTargets(w)[0];
      drop(t.pos[0], t.pos[2]);
      ok(w.cityHits === 1 && t.hp < t.maxHp, 'city: a bomb on a target is not city damage');
      drop(0, 20000);
      ok(w.cityHits === 1, 'city: a bomb outside the city is not city damage');
      w.cityHits = 100000;
      const r = ww2Result(w);
      ok(ww2CityDamage(w) === 1 && r.cityDamage === 1 && r.waves[0].cityDamage <= 1, 'city: damage is capped at 1');
      const o = ww2NewMission({ mode: 'bob0818' }, 3);
      o.bombs.push({ pos: [0, 0.5, 38500], vel: [0, -50, 0], alive: true });
      ww2MissionStep(o, DT, false);
      ok(!o.cityHits && ww2Result(o).cityDamage === undefined, 'city: other missions have no city');
    }

    // 7) 판정: 두 파 합산 목표 피해 + 저지 수
    {
      const v = C.verdict;
      const judge = (damage, stopped) => {
        const w = make();
        resolve(w); ww2NextWave(w);
        w.waveLog[0].stopped = Math.min(9, stopped);
        w.planes.filter((p) => p.spec.bomber).slice(0, Math.max(0, stopped - 9)).forEach((p) => { p.aborted = true; });
        for (const t of ww2GroundTargets(w)) t.hp = t.maxHp * (1 - damage);
        return ww2Result(w);
      };
      for (const [damage, stopped, want] of [[0, 18, '대승'], [v.great.damage - 1e-9, v.great.stopped, '대승'], [v.great.damage + 0.01, 18, '승리'], [0, v.great.stopped - 1, '승리'],
        [v.win.damage - 1e-9, v.win.stopped, '승리'], [v.win.damage + 0.01, 18, '패배'], [0, v.win.stopped - 1, '패배'], [1, 0, '패배']]) {
        const r = judge(damage, stopped);
        ok(r.grade === want && r.stopped === stopped, 'bob0915 verdict: damage ' + damage + ' stopped ' + stopped + ' -> ' + r.grade + ' (' + r.stopped + '), want ' + want);
      }
      ok(v.great.damage < v.win.damage && v.great.stopped > v.win.stopped, 'bob0915 verdict: great is stricter than win');
      ok(ww2WillDrop(C, '대승', 3, 2) === C.will.grade['대승'] + 3 + 1 && ww2WillDrop(C, '패배', 0, 0) === C.will.grade['패배'] && ww2WillDrop(WW2_BOB0818, '대승', 3, 2) === 0 && ww2WillDrop(C, 'x', 3, 2) === 0, 'bob0915: will drop');
      ok(C.will.grade['대승'] > C.will.grade['승리'] && C.will.grade['승리'] > C.will.grade['패배'], 'bob0915: better grades hurt German will more');
      const f = make();
      ww2Forfeit(f);
      ok(f.result.missionId === 'bob0915' && f.result.forfeit && f.result.grade === '패배', 'bob0915: forfeit result');
    }

    // 8) 캠페인: 세 번째 임무, 독일군 손실 감산과 하한, 도시 피해 · 공세 의지, 저장 보정
    {
      ok(WW2_CAMPAIGN_ORDER[2] === 'bob0915' && WW2_CAMPAIGN_ORDER.length === 3 && WW2_CAMPAIGN_MISSIONS.bob0915.date === '1940-09-15', 'campaign: bob0915 is the third mission');
      const at = (losses) => ww2CampSanitize({ v: 2, step: 2, done: ['bob0710', 'bob0818'], luftwaffe: { losses } });
      const b2 = ww2CampBriefing(at(0));
      ok(b2.missionId === 'bob0915' && b2.wingmen === 7 && b2.escortCut === 0 && b2.bomberCut === 0, 'campaign: 09-15 briefing ' + json(b2));
      const table = WW2_CAMPAIGN_MISSIONS.bob0915.lossCut;
      ok(table.every((c, i) => !i || (c.losses > table[i - 1].losses && c.escorts >= table[i - 1].escorts && c.bombers >= table[i - 1].bombers)), 'campaign: loss cut steps rise');
      for (const c of table) {
        const at1 = ww2CampBriefing(at(c.losses)), below = ww2CampBriefing(at(c.losses - 1));
        ok(at1.escortCut === c.escorts && at1.bomberCut === c.bombers && (below.escortCut < c.escorts || below.bomberCut < c.bombers), 'campaign: loss cut at ' + c.losses + ' ' + json([at1.escortCut, at1.bomberCut, below.escortCut]));
      }
      ok(ww2CampBriefing(at(99999)).escortCut === table[table.length - 1].escorts && /호위기/.test(ww2CampBriefing(at(99999)).notes.join()), 'campaign: the last step holds');
      ok(ww2CampBriefing(ww2CampSanitize({ v: 2, step: 1, done: ['bob0710'], luftwaffe: { losses: 999 } })).escortCut === 0, 'campaign: 08-18 has no loss cut');
      const esc = (w) => w.planes.filter((p) => p.key === 'bf109e').length, bom = (w) => w.planes.filter((p) => p.spec.bomber).length;
      const top = table[table.length - 1];
      const cut = make({ campaign: ww2CampBriefing(at(top.losses)) });
      ok(esc(cut) === 8 - top.escorts && bom(cut) === 9 - top.bombers, 'mission: loss cut applied ' + esc(cut) + ' ' + bom(cut));
      resolve(cut); ww2NextWave(cut);
      ok(esc(cut) === 8 - top.escorts && bom(cut) === 9 - top.bombers && count(cut, 'he111h') === 6, 'mission: loss cut applies to the second raid too (Do 17 first) ' + esc(cut) + ' ' + count(cut, 'he111h'));
      const floor = make({ campaign: { escortCut: 99, bomberCut: 99 } });
      ok(esc(floor) === C.escortMin && bom(floor) === C.bomberMin, 'mission: loss cut floor ' + esc(floor) + ' ' + bom(floor));
      for (const junk of [-3, 1.5, '2', NaN, null, Infinity]) { const j = make({ campaign: { escortCut: junk, bomberCut: junk } }); ok(esc(j) === 8 && bom(j) === 9, 'mission: junk loss cut ' + String(junk)); }
      const other = ww2NewMission({ mode: 'bob0818', campaign: { escortCut: 3, bomberCut: 2 } }, 3);
      ok(other.planes.filter((p) => p.side === 'lw').length === 12, 'mission: 08-18 ignores the loss cut');
      // 결과 반영
      const s2 = at(0);
      const great = ww2CampApplyResult(s2, { missionId: 'bob0915', grade: '대승', bombersDown: 6, fightersDown: 2, cityDamage: 0.123 });
      ok(great.step === 3 && ww2CampFinished(great) && great.city.damage === 0.12 && great.luftwaffe.will === 100 - ww2WillDrop(C, '대승', 6, 2) && great.luftwaffe.losses === 8 && great.raf.fighters === 8 && great.airfield.damage === 0, 'campaign: 09-15 result ' + json(great));
      ok(ww2CampBriefing(great).missionId === null && ww2CampBriefing(great).notes.some((n) => /모두 마쳤다/.test(n)), 'campaign: current stage ends after three missions');
      const lost = ww2CampApplyResult(Object.assign(at(0), { city: { damage: 0.9 }, luftwaffe: { losses: 0, will: 3 } }), { missionId: 'bob0915', grade: '패배', bombersDown: 2, cityDamage: 0.5 });
      ok(lost.city.damage === 1 && lost.luftwaffe.will === 0, 'campaign: city and will clamp ' + json([lost.city, lost.luftwaffe]));
      const forfeit = ww2CampApplyResult(at(0), { missionId: 'bob0915', grade: '패배', forfeit: true, cityDamage: 0 });
      ok(forfeit.city.damage === WW2_CAMPAIGN_MISSIONS.bob0915.forfeitCity && forfeit.luftwaffe.will === 100 && forfeit.step === 3, 'campaign: 09-15 forfeit ' + json(forfeit.city));
      for (const bad of [NaN, -1, 'x', Infinity, null]) ok(ww2CampApplyResult(at(0), { missionId: 'bob0915', grade: '승리', cityDamage: bad }).city.damage === 0, 'campaign: junk city damage ' + String(bad));
      const first = ww2CampApplyResult(ww2CampNew(), { missionId: 'bob0710', grade: '대승', bombersDown: 3, cityDamage: 0.7 });
      ok(first.city.damage === 0 && first.luftwaffe.will === 100, 'campaign: 07-10 leaves city and will alone');
      const second = ww2CampApplyResult(first, { missionId: 'bob0818', grade: '패배', bombersDown: 3, cityDamage: 0.7 });
      ok(second.city.damage === 0 && second.luftwaffe.will === 100 && second.raf.fighters === 6, 'campaign: 08-18 leaves city and will alone, supply by grade');
      // 저장 보정: v2 저장(새 항목 없음)은 기본값으로 채우고 v2 그대로다. 잘못된 값은 범위 안으로
      const v2old = ww2CampSanitize({ v: 2, step: 2, done: ['bob0710', 'bob0818'], raf: { fighters: 7, pilots: 15, away: [] }, airfield: { damage: 0.3 }, luftwaffe: { losses: 5 } });
      ok(v2old.v === 2 && v2old.step === 2 && v2old.city.damage === 0 && v2old.luftwaffe.will === 100 && v2old.luftwaffe.losses === 5 && v2old.raf.fighters === 7 && ww2CampBriefing(v2old).missionId === 'bob0915', 'campaign: a v2 save gains city and will ' + json(v2old));
      for (const [cityIn, willIn, cityOut, willOut] of [['x', 'y', 0, 100], [-1, -5, 0, 0], [7, 500, 1, 100], [0.456, 42.9, 0.456, 42], [NaN, NaN, 0, 100], [null, null, 0, 100]]) {
        const m = ww2CampSanitize({ v: 2, city: { damage: cityIn }, luftwaffe: { losses: 1, will: willIn } });
        ok(m.city.damage === cityOut && m.luftwaffe.will === willOut, 'campaign: sanitize city ' + cityIn + ' will ' + willIn + ' -> ' + m.city.damage + ' ' + m.luftwaffe.will);
      }
      ok(ww2CampSanitize({ v: 2, city: 3 }).city.damage === 0 && ww2CampSanitize({ v: 2, city: null }).city.damage === 0, 'campaign: broken city group');
      const v1 = ww2CampSanitize({ v: 1, step: 2, done: ['bob0710', 'bob0818'], history: [{ id: 'bob0710', grade: '승리' }, { id: 'bob0818', grade: '패배' }] });
      ok(v1.raf.fighters === 6 && v1.city.damage === 0 && v1.luftwaffe.will === 100 && ww2CampBriefing(v1).missionId === 'bob0915', 'campaign: a v1 save after 08-18 continues with 09-15');
    }
  }

  return { res, fails };
})()
`;

// 화면 코드(main.js)를 가짜 DOM 위에서 돌려 입력 · 시점 · 그리기 · 결과 처리에 예외가 없는지 본다
// 가짜 DOM 화면 하나를 띄운다. storage 를 넘겨 다시 띄우면 새로고침과 같다
function makeScreen(fails, storage) {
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
  Object.defineProperty(sandbox, 'localStorage', storage === 'blocked'
    ? { get() { throw new Error('SecurityError'); } }   // 저장소 접근 자체가 막힌 브라우저
    : { value: storage || makeStorage() });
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
  // 포인터 잠금 흉내
  const canvasEl = el('c'), doc = sandbox.document;
  canvasEl.requestPointerLock = () => { doc.pointerLockElement = canvasEl; };
  doc.exitPointerLock = () => { doc.pointerLockElement = null; };
  const click = (act) => {
    G.render();
    const h = G.S.hits.find((r) => r.act === act);
    if (!h) { fails.push('button missing: ' + act); return; }
    if (h.x < 0 || h.y < 0 || h.x + h.w > 1280 || h.y + h.h > 720) fails.push('button off screen: ' + act);
    fire('mousedown', { offsetX: h.x + h.w / 2, offsetY: h.y + h.h / 2 });
    fire('mouseup', {});
  };
  return { sandbox, G, doc, el, g2d, fire, key, click };
}

function makeStorage(data) {
  return {
    data: Object.assign({}, data), writes: {},
    getItem(k) { return k in this.data ? this.data[k] : null; },
    setItem(k, v) { this.data[k] = String(v); this.writes[k] = (this.writes[k] || 0) + 1; },
  };
}

function runScreenCheck() {
  const fails = [];
  const { sandbox, G, doc, el, g2d, fire, key, click } = makeScreen(fails);
  const canvasEl = el('c');
  let seed = 5;
  const rnd01 = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const CODES = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE', 'Space', 'ShiftLeft', 'AltLeft'];
  for (const mode of ['bob0710', 'bob0818', 'bob0915', 'duel', 'free']) {
    click('mode:' + mode); click('skill:ace'); click('opt:rudder');
    if (G.S.opts.mode !== mode || G.S.opts.skill !== 'ace') fails.push('hangar selection not applied');
    click('launch');
    if (!G.world) { fails.push('launch did not start'); continue; }
    fire('mousedown', {});
    for (let i = 0; i < 60 * 60; i++) {
      if (i % 45 === 0) fire(rnd01() < 0.5 ? 'keydown' : 'keyup', { code: CODES[Math.floor(rnd01() * CODES.length)] });
      if (i % 600 === 100) key('KeyC');
      if (i % 900 === 200) key('KeyC', { shiftKey: true });
      if (i % 700 === 300) { key('KeyZ'); key('KeyR'); key('Tab'); key('KeyT'); key('KeyG'); key('KeyK'); }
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
    key('KeyP'); key('Backspace');
    if (G.world !== null) fails.push('Backspace in the pause menu must return to the hangar');
  }
  // Alt 자유 시점: 누르는 동안 커서를 잠그고, 떼거나 일시정지하면 푼다
  click('mode:duel'); click('launch');
  fire('keydown', { code: 'AltLeft' });
  if (doc.pointerLockElement !== canvasEl) fails.push('Alt must lock the cursor');
  fire('mousemove', { movementX: 2000, movementY: 0 });
  G.step(1 / 60); G.render();
  fire('keyup', { code: 'AltLeft' });
  if (doc.pointerLockElement) fails.push('releasing Alt must free the cursor');
  fire('keydown', { code: 'AltRight' });
  key('KeyP');
  if (doc.pointerLockElement) fails.push('pausing must free the cursor');
  fire('keyup', { code: 'AltRight' });
  key('Backspace');
  // 비행 중 Backspace 두 번은 탈출. 중상이면 다른 아군기로 옮기고, 임무가 끝날 때 조종사 수가 준다
  click('mode:bob0710'); click('launch');
  G.render();
  const first = G.world.me;
  first.hp.pilot = 1;
  key('Backspace');
  if (G.world === null || G.world.playerOut) fails.push('one press must not bail out');
  key('Backspace');
  if (!G.world || G.world.playerOut !== 'bailed') fails.push('two presses must bail out');
  else {
    for (let i = 0; i < 60 * 6; i++) { G.step(1 / 60); if (i % 30 === 0) G.render(); }
    if (G.world.me === first || !G.world.me.alive) fails.push('bailing out must move the player to a wingman');
    for (const p of G.world.planes) if (p.spec.bomber) p.hp.engineL = 0;
    for (let i = 0; i < 60; i++) G.step(1 / 60);
    key('KeyP'); click('end');
    for (let i = 0; i < 150; i++) G.step(1 / 60);
    if (G.S.pilots !== 19 || sandbox.localStorage.data.ww2Pilots !== '19' || JSON.parse(sandbox.localStorage.data.ww2Campaign).raf.away[0].serious !== 1) fails.push('a seriously injured pilot must leave the roster: ' + G.S.pilots);
    click('hangar');
    if (G.world !== null) fails.push('result screen must return to the hangar');
  }
  // 조종사가 0명이면 다음 출격은 자동 패배하고, 그 다음 출격은 20명으로 시작한다
  G.S.pilots = 0;
  G.render();
  click('launch');
  G.render();
  if (!G.world.result || !G.world.result.forfeit || G.world.result.grade !== '패배') fails.push('an empty roster must forfeit the sortie');
  if (G.S.pilots !== 20 || sandbox.localStorage.data.ww2Pilots !== '20') fails.push('the roster must refill after a forfeit: ' + G.S.pilots);
  for (let i = 0; i < 30; i++) G.step(1 / 60);
  click('hangar'); click('launch');
  if (G.world.over) fails.push('the sortie after a forfeit must be flown');
  key('KeyP'); key('Backspace');
  // 폭격이 끝나면 일시정지 메뉴에서 임무를 끝낼 수 있다. 지상 출격도 그려진다
  click('mode:bob0710'); click('opt:ground'); click('launch');
  if (!G.world.me.onGround) fails.push('ground start option');
  for (let i = 0; i < 90; i++) G.step(1 / 60);
  G.render();
  for (const p of G.world.planes) if (p.spec.bomber) p.hp.engineL = 0;
  for (let i = 0; i < 60; i++) G.step(1 / 60);
  key('KeyP'); click('end');
  for (let i = 0; i < 150; i++) G.step(1 / 60);
  G.render();
  if (!G.world.result || G.world.result.grade !== '대승') fails.push('ending from the pause menu');
  click('hangar'); click('opt:ground');
  // 우클릭 확대: 2.5배, 조종간은 느리게. 가까운 적은 거리를 표시한다
  fire('blur', {});   // 앞의 무작위 입력에서 눌린 채 남은 키를 푼다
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
  key('KeyP'); key('Backspace');
  // 내 기체 선택 (act 'plane:<key>'): RAF 단발 전투기만 받고, 출격에 반영된다. 기본은 Spitfire
  if (G.S.opts.plane !== 'spit1') fails.push('the default player plane must be spit1: ' + G.S.opts.plane);
  for (const bad of ['plane:bf109e', 'plane:do17z', 'plane:he111h', 'plane:zzz', 'plane:__proto__', 'plane:toString', 'plane']) G.act(bad);
  if (G.S.opts.plane !== 'spit1') fails.push('unknown or enemy planes must be ignored: ' + G.S.opts.plane);
  G.act('plane:hurricane1');
  for (const mode of ['bob0915', 'bob0710', 'duel']) {
    click('mode:' + mode); click('launch');
    if (!G.world || G.world.me.key !== 'hurricane1') fails.push(mode + ': the chosen Hurricane must be flown: ' + (G.world && G.world.me.key));
    for (let i = 0; i < 120; i++) { G.step(1 / 60); if (i % 30 === 0) G.render(); }
    key('KeyP'); key('Backspace');
  }
  G.act('plane:spit1');
  if (G.S.opts.plane !== 'spit1') fails.push('plane:spit1 must switch back');
  return fails;
}

// 두 번째 임무(bob0818, 지상 비행장 방어)의 화면: 임무 탭 · 폭발 · 구덩이 · 파괴된 건물 · 일시정지의 임무 종료 버튼
function runBob0818ScreenCheck() {
  const fails = [];
  const ok = (c, m) => { if (!c) fails.push('bob0818 screen: ' + m); };
  const frames = (s, n) => { for (let i = 0; i < n; i++) { s.G.step(1 / 60); if (i % 30 === 0) s.G.render(); } };
  // 그리기 호출 수: 목 canvas 의 그리기 함수를 세는 함수로 바꿔 둔다
  const DRAWS = ['fill', 'stroke', 'arc', 'fillRect'];
  const counter = (s) => {
    const c = { fill: 0, stroke: 0, arc: 0, fillRect: 0 };
    for (const k of DRAWS) s.g2d[k] = () => { c[k]++; };
    return c;
  };
  const reset = (c) => { for (const k of DRAWS) c[k] = 0; };
  const total = (c) => DRAWS.reduce((n, k) => n + c[k], 0);

  // 1) 임무 탭: 화면 폭 안, 서로 겹치지 않음, 임무마다 하나, 창 크기를 바꿔도 같다
  const tabs = (s, vw, vh) => {
    s.sandbox.innerWidth = vw; s.sandbox.innerHeight = vh;
    s.fire('resize', {});
    s.G.render();
    return s.G.S.hits.filter((h) => /^mode:/.test(h.act)).sort((a, b) => a.x - b.x);
  };
  {
    const s = makeScreen(fails);
    for (const [vw, vh] of [[1280, 720], [1024, 640], [1920, 1080]]) {
      const t = tabs(s, vw, vh), tag = vw + 'x' + vh + ': ';
      ok(t.some((h) => h.act === 'mode:bob0818') && t.some((h) => h.act === 'mode:bob0710'), tag + 'both campaign mission tabs must exist: ' + t.map((h) => h.act).join());
      for (const h of t) ok(h.x >= 0 && h.y >= 0 && h.x + h.w <= vw && h.y + h.h <= vh && h.w > 20 && h.h > 10, tag + h.act + ' tab off screen or too small ' + JSON.stringify([h.x, h.y, h.w, h.h]));
      for (let i = 1; i < t.length; i++) ok(t[i].x >= t[i - 1].x + t[i - 1].w - 0.01 || t[i].y >= t[i - 1].y + t[i - 1].h, tag + t[i - 1].act + ' and ' + t[i].act + ' tabs overlap');
      ok(new Set(t.map((h) => h.act)).size === t.length, tag + 'duplicate tabs');
      // 탭은 임무 선택 하나만 바꾼다
      const m = t.find((h) => h.act === 'mode:bob0818');
      s.fire('mousedown', { offsetX: m.x + m.w / 2, offsetY: m.y + m.h / 2 }); s.fire('mouseup', {});
      ok(s.G.S.opts.mode === 'bob0818', tag + 'clicking the tab must select bob0818: ' + s.G.S.opts.mode);
      s.G.render();
      s.click('mode:bob0710');
    }
    s.sandbox.innerWidth = 1280; s.sandbox.innerHeight = 720; s.fire('resize', {});
  }

  // 2) 폭발 · 구덩이 · 파괴된 건물 · 손상된 관제탑이 그려진다
  {
    const s = makeScreen(fails);
    s.click('mode:bob0818'); s.click('opt:ground'); s.click('launch');
    const W = s.G.world;
    ok(W && W.mode === 'bob0818' && W.me.onGround, 'ground sortie must start on the field');
    if (!W || W.mode !== 'bob0818') return fails;
    const c = counter(s);
    const draw = () => { reset(c); try { s.G.render(); } catch (e) { fails.push('bob0818 screen: render threw: ' + e.message); } return total(c); };
    const targets = ww2Targets(s);
    const run = targets.find((o) => o.sub === 'runway'), tower = targets.find((o) => o.sub === 'tower'), hangars = targets.filter((o) => o.sub === 'hangar');
    ok(run && tower && hangars.length === 3 && Array.isArray(run.craters), 'ground targets must exist');
    const me = W.me, ahead = (d, side) => [me.pos[0] + me.B.f[0] * d + me.B.r[0] * (side || 0), 0, me.pos[2] + me.B.f[2] * d + me.B.r[2] * (side || 0)];
    const base = draw();
    ok(base > 0, 'the field must draw something: ' + base);

    // 폭발: 0.2 / 1.0 / 2.5초. 한 개씩 쌓일 때마다 그리기 호출이 늘어야 한다
    let prev = base;
    for (const t of [0.2, 1.0, 2.5]) {
      W.blasts.push({ pos: ahead(260 + t * 40, (t - 1) * 30), t, r: 25 });
      const n = draw();
      ok(n > prev, 'a blast at t=' + t + ' must add draw calls: ' + prev + ' -> ' + n);
      prev = n;
    }
    const withBlasts = prev;
    // 오래된 폭발은 화면에서 사라진다 (3초 안에 끝나는 임무 규칙과 같은 값으로)
    W.blasts.push({ pos: ahead(300, 0), t: 0.2, r: 25 });
    const flash = draw();
    ok(flash > withBlasts, 'a fourth, fresh blast must add more: ' + withBlasts + ' -> ' + flash);
    // 폭발이 많아도 그리기 호출은 무한히 늘지 않는다
    for (let i = 0; i < 200; i++) W.blasts.push({ pos: ahead(200 + i, (i % 9 - 4) * 10), t: (i % 30) / 10, r: 20 });
    const many = draw();
    for (let i = 0; i < 400; i++) W.blasts.push({ pos: ahead(200 + (i % 300), (i % 9 - 4) * 10), t: (i % 30) / 10, r: 20 });
    ok(draw() <= many * 1.05 + 5, 'blast drawing must be capped: ' + many + ' -> ' + draw());
    W.blasts.length = 0;
    ok(draw() <= base + 2, 'with the blasts gone the count must fall back: ' + base + ' vs ' + draw());

    // 활주로 구덩이 다수
    const before = draw();
    for (let i = 0; i < 40; i++) run.craters.push({ pos: ahead(60 + i * 12, ((i % 5) - 2) * 8) });
    const withCraters = draw();
    ok(withCraters > before, 'runway craters must add draw calls: ' + before + ' -> ' + withCraters);
    for (let i = 0; i < 400; i++) run.craters.push({ pos: ahead(60 + (i % 100) * 6, ((i % 5) - 2) * 8) });
    const cratersMany = draw();
    ok(cratersMany <= withCraters * 1.6 + 20, 'crater drawing must be capped at the newest ones: ' + withCraters + ' -> ' + cratersMany);
    run.hp = run.maxHp * 0.3;
    ok(draw() > 0, 'a damaged runway must draw');

    // 격납고 파괴 · 관제탑 손상. 부서진 건물은 잔해와 연기로 그려지므로 호출이 는다
    const faces = draw;   // 출발 위치(활주로 북쪽 끝, 남쪽을 봄)에서 격납고 · 관제탑이 정면에 보인다

    const intact = faces();
    tower.hp = tower.maxHp * 0.25;
    const hurtTower = faces();
    ok(hurtTower > 0, 'a damaged tower must draw: ' + hurtTower);
    hangars[0].hp = 0; hangars[0].destroyed = true;
    hangars[1].hp = 0; hangars[1].destroyed = true;
    const rubble = faces();
    ok(rubble > hurtTower, 'destroyed hangars must draw rubble: ' + hurtTower + ' -> ' + rubble);
    tower.hp = 0; tower.destroyed = true;
    hangars[2].hp = 0; hangars[2].destroyed = true;
    const allDown = faces();
    ok(allDown > 0 && Number.isFinite(allDown), 'a field with everything destroyed must draw: ' + allDown);
    ok(allDown >= rubble - 5, 'a destroyed tower must not draw less than the standing one: ' + rubble + ' -> ' + allDown);

    // 모든 상태를 한꺼번에: 폭발 + 구덩이 + 파괴 + 관제탑 손상 상태로 시간을 흘려도 예외가 없다
    W.blasts.push({ pos: ahead(200, 0), t: 0.2, r: 25 }, { pos: ahead(260, 20), t: 1.0, r: 25 }, { pos: ahead(320, -20), t: 2.5, r: 25 });
    tower.destroyed = false; tower.hp = tower.maxHp * 0.2;
    try { frames(s, 60 * 20); } catch (e) { fails.push('bob0818 screen: stepping the damaged field threw: ' + e.message); }
    ok(W.planes.every((p) => p.pos.every(Number.isFinite)), 'positions must stay finite on the damaged field');
    ok(W.blasts.every((b) => b.t < 3), 'old blasts must be removed');
    ok(draw() > 0, 'the damaged field must still draw after 20 s');
    s.key('KeyP');
    ok(s.G.paused, 'P must pause on the damaged field');
    ok(draw() > 0, 'the pause menu on the damaged field must draw');
    // 눈에 띄는 부작용 없음: 격납고에서 다시 07-10 을 고르면 그리기가 정상이다
    s.key('Backspace');
    ok(s.G.world === null, 'Backspace in the pause menu must return to the hangar');
    s.click('mode:bob0710');
    ok(draw() > 0, 'the hangar must draw after a bob0818 sortie');
  }

  // 3) 일시정지 메뉴: 폭격이 끝나기 전에는 임무 종료 버튼이 없고, 끝나면 클릭으로 임무를 끝낸다
  {
    const s = makeScreen(fails);
    s.click('mode:bob0818'); s.click('opt:ground'); s.click('launch');
    const W = s.G.world;
    frames(s, 60);
    s.key('KeyP');
    s.G.render();
    ok(s.G.paused && !s.G.S.hits.some((h) => h.act === 'end'), 'no end button while the raid is still on');
    ok(s.G.S.hits.some((h) => h.act === 'resume'), 'resume button must exist');
    s.G.act('end');
    ok(!W.over, 'ending the mission before the raid is over must do nothing');
    s.click('resume');
    ok(!s.G.paused, 'resume must unpause');
    // 폭격기를 모두 돌려보낸다 (임무 판정이 끝남)
    for (const p of W.planes) if (p.spec.bomber) p.aborted = true;
    for (let i = 0; i < 60 * 30 && !W.resolved; i++) s.G.step(1 / 60);
    ok(W.resolved, 'the raid must resolve once every bomber has turned back');
    s.key('KeyP');
    s.G.render();
    const end = s.G.S.hits.find((h) => h.act === 'end');
    ok(!!end, 'the end button must exist in the pause menu once resolved');
    if (end) {
      ok(end.x >= 0 && end.y >= 0 && end.x + end.w <= 1280 && end.y + end.h <= 720 && end.w > 40 && end.h > 10, 'the end button must be on screen ' + JSON.stringify([end.x, end.y, end.w, end.h]));
      const others = s.G.S.hits.filter((h) => h !== end && h.x < end.x + end.w && end.x < h.x + h.w && h.y < end.y + end.h && end.y < h.y + h.h);
      ok(!others.length, 'the end button must not overlap other buttons: ' + others.map((h) => h.act).join());
    }
    const seen = [];
    s.g2d.fillText = (t) => seen.push(String(t));
    s.G.render();
    delete s.g2d.fillText;
    ok(seen.some((t) => /임무 종료 \(판정: (대승|승리|패배)\)/.test(t)), 'the end button must show the verdict: ' + seen.filter((t) => /종료/.test(t)).join('|'));
    s.click('end');
    ok(!s.G.paused, 'the end button must close the pause menu');
    ok(!!W.over && W.result && W.result.missionId === 'bob0818', 'clicking end must finish the mission with a result: ' + W.over);
    frames(s, 200);
    s.G.render();
    ok(s.G.S.hits.some((h) => h.act === 'hangar'), 'the result screen must have a hangar button');
    s.click('hangar');
    ok(s.G.world === null, 'the hangar button must leave the result screen');
  }
  return fails;
}
function ww2Targets(s) { return s.G.world.objectives.filter((o) => o.kind === 'ground'); }

// 세 번째 임무(bob0915, 런던 방공)의 화면: 임무 탭 · 기체 선택 버튼 · 격납고/HUD/일시정지/결과 글자 · 두 차례 공습의 일시정지 버튼 · 런던 지형과 목표
function runBob0915ScreenCheck() {
  const fails = [];
  const ok = (c, m) => { if (!c) fails.push('bob0915 screen: ' + m); };
  const json = JSON.stringify;
  const frames = (s, n) => { for (let i = 0; i < n; i++) { s.G.step(1 / 60); if (i % 30 === 0) s.G.render(); } };
  const inScript = (s, code) => new vm.Script(code).runInContext(s.sandbox);
  const resize = (s, vw, vh) => { s.sandbox.innerWidth = vw; s.sandbox.innerHeight = vh; s.fire('resize', {}); };
  const press = (s, h) => { s.fire('mousedown', { offsetX: h.x + h.w / 2, offsetY: h.y + h.h / 2 }); s.fire('mouseup', {}); };
  // 그리는 동안 fillText 로 나온 글자를 모은다. 예외는 실패로 적고 계속한다
  const drawText = (s, label) => {
    const seen = [];
    s.g2d.fillText = (t) => seen.push(String(t));
    try { s.G.render(); } catch (e) { fails.push('bob0915 screen: render threw at ' + label + ': ' + e.message); }
    delete s.g2d.fillText;
    return seen;
  };
  const badText = (seen, label) => {
    const bad = seen.filter((t) => /undefined|NaN/.test(t));
    ok(!bad.length, label + ' shows a broken value: ' + bad.slice(0, 3).join(' | '));
    ok(seen.length > 0, label + ' drew no text at all');
  };
  const overlap = (a, b) => a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01;
  const onScreen = (h, vw, vh) => h.x >= 0 && h.y >= 0 && h.x + h.w <= vw && h.y + h.h <= vh && h.w > 20 && h.h > 10;
  // 격납고 버튼을 현재 창 크기 기준으로 누른다 (s.click 은 1280x720 고정이라 다른 크기는 직접)
  const clickAt = (s, act, vw, vh) => {
    s.G.render();
    const h = s.G.S.hits.find((r) => r.act === act);
    ok(!!h, vw + 'x' + vh + ': button missing: ' + act);
    if (!h) return null;
    ok(onScreen(h, vw, vh), vw + 'x' + vh + ': button off screen or too small: ' + act + ' ' + json([h.x, h.y, h.w, h.h]));
    press(s, h);
    return h;
  };
  const SIZES = [[1280, 720], [1024, 640]];
  const modes = inScript(makeScreen(fails), 'Object.keys(WW2_MODE_UI)');
  ok(modes.includes('bob0915') && modes.includes('bob0710') && modes.includes('bob0818') && modes.includes('duel') && modes.includes('free'), 'the mode table must list every mode: ' + modes.join());
  // 세 번째 임무가 차례인 저장 (07-10 · 08-18 을 마친 상태)
  const step2 = () => makeStorage({ ww2Campaign: json({ v: 2, step: 2, done: ['bob0710', 'bob0818'] }) });

  // 1) 격납고: 임무 탭과 기체 선택 버튼이 화면 안에 있고 겹치지 않는다. 글자에 undefined · NaN 이 없다. 기체 버튼이 옵션을 바꾼다
  {
    const s = makeScreen(fails, step2());
    ok(s.G.S.opts.mode === 'bob0915' && !s.G.S.practice, 'the hangar must point at bob0915 when it is next: ' + s.G.S.opts.mode);
    for (const [vw, vh] of SIZES) {
      const tag = vw + 'x' + vh + ': ';
      resize(s, vw, vh);
      for (const mode of modes.filter((m) => m !== 'midway' && m !== 'deck')) {   // 착함 연습('deck')도 SBD 고정이다 (runDeckScreenCheck)   // 미드웨이는 기체가 SBD 로 고정이라 기체 버튼이 없다 (runMidwayScreenCheck 가 본다)
        clickAt(s, 'mode:' + mode, vw, vh);
        ok(s.G.S.opts.mode === mode, tag + 'clicking the tab must select ' + mode + ': ' + s.G.S.opts.mode);
        for (const plane of ['spit1', 'hurricane1']) {
          clickAt(s, 'plane:' + plane, vw, vh);
          ok(s.G.S.opts.plane === plane, tag + mode + ': clicking plane:' + plane + ' must set opts.plane: ' + s.G.S.opts.plane);
          badText(drawText(s, tag + 'hangar ' + mode + ' ' + plane), tag + 'hangar ' + mode + ' ' + plane);
          const hits = s.G.S.hits, a = hits.find((h) => h.act === 'plane:spit1'), b = hits.find((h) => h.act === 'plane:hurricane1');
          ok(a && b && !overlap(a, b), tag + mode + ': the two plane buttons overlap ' + json([a, b]));
          for (const p of [a, b]) {
            if (!p) continue;
            ok(onScreen(p, vw, vh), tag + mode + ': ' + p.act + ' off screen ' + json([p.x, p.y, p.w, p.h]));
            const hit = hits.filter((h) => h !== p && overlap(h, p));
            ok(!hit.length, tag + mode + ': ' + p.act + ' overlaps ' + hit.map((h) => h.act).join());
          }
        }
      }
      // 임무 탭: 화면 안, 서로 겹치지 않음, 임무마다 하나
      const t = s.G.S.hits.filter((h) => /^mode:/.test(h.act)).sort((x, y) => x.x - y.x);
      ok(t.length === modes.length && new Set(t.map((h) => h.act)).size === t.length, tag + 'one tab per mode: ' + t.map((h) => h.act).join());
      for (const h of t) ok(onScreen(h, vw, vh), tag + h.act + ' tab off screen ' + json([h.x, h.y, h.w, h.h]));
      for (let i = 1; i < t.length; i++) ok(!overlap(t[i - 1], t[i]), tag + t[i - 1].act + ' and ' + t[i].act + ' tabs overlap');
      clickAt(s, 'plane:spit1', vw, vh);
    }
    resize(s, 1280, 720);
    // 알 수 없는 기체 · 적 기체는 무시한다 (bob0915 를 고른 채)
    s.click('mode:bob0915'); s.click('plane:hurricane1');
    for (const bad of ['plane:bf109e', 'plane:he111h', 'plane:zzz', 'plane']) s.G.act(bad);
    ok(s.G.S.opts.plane === 'hurricane1', 'an unknown plane must leave the choice alone: ' + s.G.S.opts.plane);
  }

  // 2) Hurricane 출격: 기체가 바뀌고, 비행 HUD · 일시정지 · 다음 공습 뒤 화면이 예외 없이 돈다. 글자에 undefined · NaN 이 없다
  for (const [vw, vh] of SIZES) {
    const tag = vw + 'x' + vh + ': ';
    const s = makeScreen(fails, step2());
    resize(s, vw, vh);
    clickAt(s, 'mode:bob0915', vw, vh); clickAt(s, 'plane:hurricane1', vw, vh); clickAt(s, 'launch', vw, vh);
    const W = s.G.world;
    ok(W && W.mode === 'bob0915' && W.me.key === 'hurricane1' && s.G.S.me === W.me, tag + 'the chosen Hurricane must fly bob0915: ' + (W && W.me.key));
    if (!W) continue;
    ok(W.planes.filter((p) => p.side === 'raf').length === 8, tag + 'eight RAF fighters fly the raid');
    frames(s, 240);
    badText(drawText(s, tag + 'flight HUD'), tag + 'flight HUD');
    s.key('KeyH'); badText(drawText(s, tag + 'help overlay'), tag + 'help overlay'); s.key('KeyH');
    s.key('KeyP');
    ok(s.G.paused, tag + 'P must pause');
    badText(drawText(s, tag + 'pause menu'), tag + 'pause menu');
    const ph = s.G.S.hits;
    ok(ph.some((h) => h.act === 'resume') && ph.every((h) => onScreen(h, vw, vh)), tag + 'pause buttons must be on screen: ' + json(ph.filter((h) => !onScreen(h, vw, vh)).map((h) => h.act)));
    for (let i = 0; i < ph.length; i++) for (let j = i + 1; j < ph.length; j++) ok(!overlap(ph[i], ph[j]), tag + 'pause buttons ' + ph[i].act + ' and ' + ph[j].act + ' overlap');
    s.key('KeyP');
    ok(!s.G.paused, tag + 'P again must resume');
    // 1파를 끝내면 일시정지에 '다음 공습'이 뜬다 (해상도마다 버튼이 화면 안)
    for (const p of W.planes) if (p.spec.bomber) p.hp.engineL = 0;
    frames(s, 60);
    ok(W.resolved && W.wave === 0, tag + 'the first raid must resolve');
    s.key('KeyP'); s.G.render();
    const nx = s.G.S.hits.find((h) => h.act === 'nextwave');
    ok(!!nx && onScreen(nx, vw, vh) && !s.G.S.hits.some((h) => h !== nx && overlap(h, nx)), tag + 'nextwave button must be on screen and clear: ' + json(nx));
    badText(drawText(s, tag + 'pause with nextwave'), tag + 'pause with nextwave');
    if (nx) press(s, nx);
    ok(W.wave === 1 && !s.G.paused && W.me.key === 'hurricane1' && s.G.S.me === W.me && W.me.alive, tag + 'the second raid must keep the chosen Hurricane seated: ' + json([W.wave, W.me.key, W.me.alive]));
    frames(s, 240);
    badText(drawText(s, tag + 'second raid HUD'), tag + 'second raid HUD');
    s.key('KeyP'); badText(drawText(s, tag + 'second raid pause'), tag + 'second raid pause'); s.key('Backspace');
    ok(s.G.world === null, tag + 'Backspace in the pause menu must return to the hangar');
    badText(drawText(s, tag + 'hangar after the sortie'), tag + 'hangar after the sortie');
  }

  // 3) 두 차례 공습: 1파 resolved 후 nextwave 만, 2파 resolved 후 end 만. 종료하면 결과 · 캠페인 반영이 한 번씩
  {
    const store = step2();
    const s = makeScreen(fails, store);
    s.click('launch');
    const W = s.G.world;
    ok(W && W.mode === 'bob0915' && W.wave === 0 && s.G.S.opts.campaign.missionId === 'bob0915', 'the campaign must fly bob0915');
    if (!W) return fails;
    const btn = (act) => s.G.S.hits.find((h) => h.act === act);
    // 폭격이 끝나기 전: 어느 쪽 버튼도 없다
    frames(s, 60);
    s.key('KeyP'); s.G.render();
    ok(s.G.paused && !btn('end') && !btn('nextwave') && !!btn('resume'), 'neither end nor nextwave while the first raid is on');
    s.G.act('nextwave'); s.G.act('end');   // act 는 어느 쪽이든 일시정지를 푼다
    ok(W.wave === 0 && !W.over && !s.G.paused, 'nextwave or end before the raid is resolved must do nothing');
    // 1파
    for (const p of W.planes) if (p.spec.bomber) p.hp.engineL = 0;
    frames(s, 60);
    ok(W.resolved && W.wave === 0 && !W.over, 'the first raid must resolve without ending the mission');
    s.key('KeyP'); s.G.render();
    ok(!!btn('nextwave') && !btn('end'), 'after the first raid the pause menu must offer nextwave and no end button');
    s.G.act('end');
    ok(!W.over && W.wave === 0 && W.resolved, 'end after the first raid must do nothing');
    s.key('KeyP'); s.G.render();
    ok(s.G.paused && !!btn('nextwave') && !btn('end'), 'the pause menu must still offer nextwave after a refused end');
    s.click('nextwave');
    ok(W.wave === 1 && !s.G.paused && !W.resolved && !W.over, 'clicking nextwave must start the second raid');
    ok(W.planes.some((p) => p.side === 'lw' && p.spec.bomber && p.wave === 1 && p.alive), 'the second raid bombers must be in the air');
    s.G.act('nextwave');
    ok(W.wave === 1, 'a second nextwave must do nothing');
    // 2파
    frames(s, 60);
    s.key('KeyP'); s.G.render();
    ok(!btn('end') && !btn('nextwave'), 'neither button while the second raid is still on');
    s.key('KeyP');
    for (const p of W.planes) if (p.spec.bomber) p.hp.engineL = 0;
    frames(s, 60);
    ok(W.resolved && W.wave === 1 && !W.over, 'the second raid must resolve');
    s.key('KeyP'); s.G.render();
    const end = btn('end');
    ok(!!end && !btn('nextwave'), 'after the second raid the pause menu must offer end and no nextwave');
    if (end) {
      ok(onScreen(end, 1280, 720) && !s.G.S.hits.some((h) => h !== end && overlap(h, end)), 'the end button must be on screen and clear ' + json([end.x, end.y, end.w, end.h]));
      const seen = drawText(s, 'pause with end');
      ok(seen.some((t) => /임무 종료 \(판정: (대승|승리|패배)\)/.test(t)), 'the end button must show the verdict: ' + seen.filter((t) => /종료/.test(t)).join('|'));
      badText(seen, 'pause with end');
    }
    s.G.act('nextwave');
    ok(W.wave === 1 && !W.over, 'nextwave after the last raid must do nothing');
    s.key('KeyP'); s.G.render();
    ok(s.G.paused && !!btn('end'), 'the end button must survive a refused nextwave');
    s.click('end');
    frames(s, 200);
    const r = W.result, c = s.G.S.camp;
    ok(W.over && r && r.missionId === 'bob0915' && r.waves.length === 2, 'clicking end must finish the mission with both raids in the result: ' + json(r && { id: r.missionId, waves: r.waves && r.waves.length }));
    ok(c.step === 3 && c.history.length >= 1 && c.history[c.history.length - 1].id === 'bob0915' && c.history.filter((h) => h.id === 'bob0915').length === 1, 'the campaign must apply bob0915 exactly once: ' + json(c));
    ok(store.writes.ww2Campaign === 1 && store.writes.ww2Pilots === 1, 'the campaign and roster must be saved once: ' + json(store.writes));
    const saved = store.data.ww2Campaign;
    const text = drawText(s, 'bob0915 result');
    badText(text, 'bob0915 result screen');
    ok(s.G.S.hits.some((h) => h.act === 'hangar'), 'the result screen must have a hangar button');
    frames(s, 600);
    ok(store.writes.ww2Campaign === 1 && store.writes.ww2Pilots === 1 && store.data.ww2Campaign === saved, 'more frames must not apply the result again: ' + json(store.writes));
    s.click('hangar');
    ok(s.G.world === null, 'the hangar button must leave the result screen');
    badText(drawText(s, 'hangar after the campaign'), 'hangar after the campaign');
  }
  // 차례가 아닌 bob0915 는 연습: 두 파를 모두 치러도 전황이 그대로
  {
    const store = makeStorage();
    const s = makeScreen(fails, store);
    s.click('mode:bob0915'); ok(s.G.S.practice === true, 'bob0915 out of turn must be practice');
    s.click('launch');
    const W = s.G.world, before = json(s.G.S.camp);
    for (const p of W.planes) if (p.spec.bomber) p.hp.engineL = 0;
    frames(s, 60); s.key('KeyP'); s.click('nextwave');
    for (const p of W.planes) if (p.spec.bomber) p.hp.engineL = 0;
    frames(s, 60); s.key('KeyP'); s.click('end'); frames(s, 200);
    ok(W.over && W.result && W.result.missionId === 'bob0915' && W.result.waves.length === 2, 'the practice raid must finish with both raids');
    ok(json(s.G.S.camp) === before && !store.writes.ww2Campaign && !store.writes.ww2Pilots, 'practice must not touch the campaign: ' + json(store.writes));
    badText(drawText(s, 'practice result'), 'practice result');
  }

  // 4) 다른 임무 · 결과 화면의 글자: 07-10, 08-18, 대결, 포기(조종사 0명) 결과와 일시정지
  {
    const s = makeScreen(fails, step2());
    for (const mode of ['bob0710', 'bob0818', 'duel', 'free']) {
      for (const [vw, vh] of SIZES) {
        const tag = vw + 'x' + vh + ' ' + mode + ': ';
        resize(s, vw, vh);
        clickAt(s, 'mode:' + mode, vw, vh); clickAt(s, 'launch', vw, vh);
        const W = s.G.world;
        if (!W) continue;
        frames(s, 120);
        badText(drawText(s, tag + 'HUD'), tag + 'HUD');
        s.key('KeyP'); badText(drawText(s, tag + 'pause'), tag + 'pause'); s.key('KeyP');
        if (mode === 'free') { s.key('Backspace'); s.key('Backspace'); frames(s, 200); s.key('Backspace'); continue; }
        if (mode === 'duel') W.planes[1].alive = false;
        else for (const p of W.planes) if (p.spec.bomber) p.aborted = true;
        for (let i = 0; i < 60 * 30 && !W.resolved && !W.over; i++) s.G.step(1 / 60);
        if (mode !== 'duel') { s.key('KeyP'); s.G.render(); const e = s.G.S.hits.find((h) => h.act === 'end'); if (e) press(s, e); else fails.push('bob0915 screen: ' + tag + 'end button missing'); }
        frames(s, 200);
        ok(W.over && (mode === 'duel' || !!W.result), tag + 'the sortie must end' + (mode === 'duel' ? '' : ' with a result'));
        badText(drawText(s, tag + 'result'), tag + 'result');
        clickAt(s, 'hangar', vw, vh);
        ok(s.G.world === null, tag + 'the hangar button must leave the result');
      }
    }
    resize(s, 1280, 720);
    // 조종사 0명: 출격은 자동 패배(포기) 결과
    for (const mode of ['bob0915', 'bob0710']) {
      s.click('mode:' + mode); s.G.S.pilots = 0; s.G.render(); badText(drawText(s, 'empty roster hangar ' + mode), 'empty roster hangar ' + mode);
      s.click('launch'); s.G.render();
      ok(s.G.world && s.G.world.result && s.G.world.result.forfeit, mode + ': an empty roster must forfeit');
      badText(drawText(s, 'forfeit result ' + mode), 'forfeit result ' + mode);
      frames(s, 30); s.click('hangar');
    }
  }

  // 5) 런던 지형 · 목표: 파괴 · 구덩이 · 폭발을 더해도 예외가 없고, 그리기 호출이 늘어도 상한 안이다
  {
    const DRAWS = ['fill', 'stroke', 'arc', 'fillRect'];
    const s = makeScreen(fails, step2());
    s.click('launch');
    const W = s.G.world;
    if (!W || W.mode !== 'bob0915') { fails.push('bob0915 screen: London render check could not start'); return fails; }
    const c = { fill: 0, stroke: 0, arc: 0, fillRect: 0 };
    for (const k of DRAWS) s.g2d[k] = () => { c[k]++; };
    const total = () => DRAWS.reduce((n, k) => n + c[k], 0);
    const draw = (label) => {
      for (const k of DRAWS) c[k] = 0;
      try { s.G.render(); } catch (e) { fails.push('bob0915 screen: London render threw at ' + label + ': ' + e.message); }
      return total();
    };
    const T = W.objectives.filter((o) => o.kind === 'ground');
    ok(T.length === 7 && ['rail', 'viaduct', 'dock', 'warehouse'].every((k) => T.some((t) => t.sub === k)), 'London must have the four target kinds: ' + T.map((t) => t.sub).join());
    const me = W.me;
    // 카메라: 목표 쪽을 수평으로 보는 자리에 놓는다 (D m 앞, 고도 H)
    const look = (o, D, H, side) => {
      const f0 = V3n([o.pos[0] - me.pos[0], 0, o.pos[2] - me.pos[2]]);
      const f = [f0[0], 0, f0[2]], u = [0, 1, 0], r = [u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]];
      me.B = { r, u, f };
      me.pos = [o.pos[0] - f[0] * D + r[0] * (side || 0), H, o.pos[2] - f[2] * D + r[2] * (side || 0)];
    };
    const V3n = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
    const view = (o, D, H, side) => { look(o, D, H, side); return draw('view ' + o.sub); };
    const bySub = (k) => T.find((t) => t.sub === k);
    // 5-1) 온전한 런던을 여러 시점에서: 높은 곳(시가지 전체) · 낮게 목표 앞 · 목표 위
    const base = {};
    for (const t of T) {
      base[t.sub + t.wave] = view(t, 900, 300, 0);
      ok(base[t.sub + t.wave] > 0, 'an intact ' + t.sub + ' must draw: ' + base[t.sub + t.wave]);
      ok(view(t, 60, 90, 0) > 0 && view(t, 2500, 1500, 400) > 0 && view(t, -300, 200, 0) > 0, t.sub + ': close, high and behind views must draw');
    }
    // 어느 시점에서도 그리기 호출의 상한: 블록 CITY_NEAR_MAX+CITY_MID_MAX 개와 목표, 물 · 구름 · 기체를 넉넉히 더한 값
    const CAP = 6000;   // 측정: 온전한 런던 최대 약 2,600 · 구덩이 다수 약 3,700 (호출 수)
    let worstIntact = 0;
    for (const t of T) for (const [D, H] of [[900, 300], [60, 90], [2500, 1500], [6000, 2500], [12000, 4000]]) worstIntact = Math.max(worstIntact, view(t, D, H, 0));
    ok(worstIntact <= CAP, 'London draw calls must stay under ' + CAP + ': worst intact view ' + worstIntact);
    // 5-2) 목표 하나씩 파괴 · 구덩이 · 손상
    for (const t of T) {
      const intact = view(t, 700, 250, 0);
      t.hp = t.maxHp * 0.3;
      ok(view(t, 700, 250, 0) > 0, 'a damaged ' + t.sub + ' must draw');
      for (let i = 0; i < 10; i++) t.craters.push({ pos: [t.pos[0] + (i % 5 - 2) * 14, 0, t.pos[2] + (Math.floor(i / 5) - 0.5) * 16] });
      const cratered = view(t, 700, 250, 0);
      ok(cratered > 0 && cratered <= CAP, t.sub + ': a cratered target must draw within the cap: ' + intact + ' -> ' + cratered);
      t.hp = 0; t.destroyed = true;
      const down = view(t, 700, 250, 0);
      ok(down > 0 && down <= CAP, t.sub + ': a destroyed target must draw within the cap: ' + intact + ' -> ' + down);
      ok(view(t, 90, 60, 0) > 0, t.sub + ': a destroyed target seen up close must draw');
    }
    // 5-3) 구덩이 수천 개 · 폭발 수천 개를 쌓아도 호출 수가 무한히 늘지 않는다 (가까운 것부터 상한 개수만 그린다)
    const tg = bySub('rail');
    const near = () => view(tg, 500, 220, 0);
    const pile = () => near();
    const before = pile();
    for (let i = 0; i < 100; i++) tg.craters.push({ pos: [tg.pos[0] + (i % 11 - 5) * 9, 0, tg.pos[2] + (i % 7 - 3) * 9] });
    const more = pile();
    for (let i = 0; i < 1500; i++) tg.craters.push({ pos: [tg.pos[0] + (i % 37 - 18) * 7, 0, tg.pos[2] + (i % 23 - 11) * 7] });
    const most = pile();
    ok(most <= more * 1.15 + 20, 'crater drawing must be capped: ' + before + ' -> ' + more + ' -> ' + most);
    for (const t of T) for (let i = 0; i < 300; i++) t.craters.push({ pos: [t.pos[0] + (i % 17 - 8) * 6, 0, t.pos[2] + (i % 13 - 6) * 6] });
    let worstCraters = 0;
    for (const t of T) worstCraters = Math.max(worstCraters, view(t, 500, 220, 0));
    ok(worstCraters <= CAP, 'every target heavily cratered must stay under ' + CAP + ': ' + worstCraters);
    const ahead = (d, side) => [me.pos[0] + me.B.f[0] * d + me.B.r[0] * (side || 0), 0, me.pos[2] + me.B.f[2] * d + me.B.r[2] * (side || 0)];
    look(tg, 500, 220, 0);
    W.blasts.length = 0;
    const noBlast = draw('no blast');
    let prev = noBlast;
    for (const t of [0.2, 1.0, 2.5]) {
      W.blasts.push({ pos: ahead(280 + t * 40, (t - 1) * 30), t, r: 25 });
      const n = draw('blast ' + t);
      ok(n > prev, 'a blast at t=' + t + ' must add draw calls: ' + prev + ' -> ' + n);
      prev = n;
    }
    for (let i = 0; i < 200; i++) W.blasts.push({ pos: ahead(200 + i, (i % 9 - 4) * 10), t: (i % 30) / 10, r: 20 });
    const manyB = draw('200 blasts');
    for (let i = 0; i < 2000; i++) W.blasts.push({ pos: ahead(200 + (i % 300), (i % 9 - 4) * 10), t: (i % 30) / 10, r: 20 });
    const mostB = draw('2200 blasts');
    ok(mostB <= manyB * 1.05 + 5 && mostB <= CAP, 'blast drawing must be capped: ' + manyB + ' -> ' + mostB);
    W.blasts.length = 0;
    // 5-4) 모든 상태를 한꺼번에 둔 채 시간을 흘려도 예외 없이 유한한 값 (구덩이 · 파괴 · 폭발 · 두 파 모두)
    W.blasts.push({ pos: ahead(200, 0), t: 0.2, r: 25 }, { pos: ahead(260, 20), t: 1.0, r: 25 });
    try { frames(s, 60 * 20); } catch (e) { fails.push('bob0915 screen: stepping the wrecked city threw: ' + e.message); }
    ok(W.planes.every((p) => p.pos.every(Number.isFinite)), 'positions must stay finite over the wrecked city');
    ok(W.blasts.every((b) => b.t < 3), 'old blasts must be removed');
    ok(draw('after 20 s') > 0, 'the wrecked city must still draw after 20 s');
    s.key('KeyP'); ok(draw('pause over city') > 0, 'the pause menu over the wrecked city must draw');
    s.key('Backspace');
    ok(s.G.world === null, 'Backspace in the pause menu must return to the hangar');
    ok(s.G.S.opts.mode === 'bob0915', 'the hangar keeps the mission after the sortie: ' + s.G.S.opts.mode);
  }
  return fails;
}

// 전황의 저장 · 반영(main.js)을 화면째 돌려 본다
function runCampaignScreenCheck() {
  const fails = [];
  const ok = (c, m) => { if (!c) fails.push('campaign screen: ' + m); };
  const json = JSON.stringify;
  const frames = (s, n) => { for (let i = 0; i < n; i++) { s.G.step(1 / 60); if (i % 30 === 0) s.G.render(); } };
  const spits = (s) => s.G.world.planes.filter((p) => p.side === 'raf').length;
  const fresh = (s) => json(s.G.S.camp) === json(new vm.Script('ww2CampNew()').runInContext(s.sandbox));
  const waiting = (s) => s.G.S.camp.raf.away.reduce((n, a) => n + a.light + a.serious, 0);
  const drawn = (s) => {
    const seen = [];
    s.g2d.fillText = (t) => seen.push(String(t));
    s.G.render();
    delete s.g2d.fillText;
    return seen.join('|');
  };
  const synced = (s, store, m) => {
    const saved = JSON.parse(store.data.ww2Campaign);
    ok(s.G.S.camp.raf.pilots === s.G.S.pilots && saved.raf.pilots === s.G.S.pilots && store.data.ww2Pilots === String(s.G.S.pilots),
      m + ' pilot counts differ: ' + [s.G.S.camp.raf.pilots, saved.raf.pilots, s.G.S.pilots, store.data.ww2Pilots].join(' '));
  };
  // 폭격기를 모두 돌려보내고 아군기 lost 대를 잃은 채 일시정지 메뉴에서 임무를 끝낸다
  const finish = (s, lost, serious, light, dead) => {
    const w = s.G.world;
    w.planes.filter((p) => p.side === 'raf' && p !== w.me).slice(0, lost).forEach((p) => { p.alive = false; });
    for (const p of w.planes) if (p.spec.bomber) p.hp.engineL = 0;
    frames(s, 60);
    for (const [verdict, n] of [['중상', serious], ['경상', light || 0], ['전사', dead || 0]]) {
      for (let i = 0; i < n; i++) w.pilotLog.push({ mine: false, verdict });
    }
    s.key('KeyP');
    s.click('end');   // 종료 버튼은 모든 폭격 임무(07-10 · 08-18)의 일시정지 화면에 있다
    frames(s, 200);
  };

  const store = makeStorage();
  const a = makeScreen(fails, store);
  ok(fresh(a), 'a first run must start a new campaign');
  for (const mode of ['duel', 'free']) {
    a.click('mode:' + mode); a.click('launch');
    if (mode === 'duel') a.G.world.planes[1].alive = false;
    else { a.key('Backspace'); a.key('Backspace'); }
    frames(a, 200);
    ok(a.G.world.over, mode + ' sortie must end');
    if (mode === 'free') a.key('Backspace');   // 자유 비행에는 결과 화면이 없다
    else a.click('hangar');
    ok(fresh(a) && !store.writes.ww2Campaign, mode + ' must not touch the campaign');
  }
  a.click('mode:bob0710'); a.click('launch');
  ok(spits(a) === 8, 'the first sortie flies 8 Spitfires: ' + spits(a));
  finish(a, 3, 2, 1, 1);
  const r = a.G.world.result;
  ok(r && r.grade === '대승' && r.rafLost === 3 && r.serious >= 2 && r.light >= 1 && r.dead >= 1 && r.casualties === r.light + r.serious + r.dead, 'the first sortie result ' + json(r));
  const camp = a.G.S.camp;
  ok(camp.step === 1 && camp.history.length === 1 && camp.raf.fighters === 8 && camp.luftwaffe.losses === r.bombersDown + r.fightersDown, 'the result must be applied once: ' + json(camp));
  ok(a.G.S.pilots === 20 - r.casualties && waiting(a) === r.light + r.serious, 'casualties must leave the roster once: ' + a.G.S.pilots + ' ' + waiting(a));
  const waitText = '경상 ' + r.light + ' · 중상 ' + r.serious;
  ok(drawn(a).includes(waitText), 'the result screen must list the waiting pilots');
  const after = json(camp);
  frames(a, 600);
  ok(json(a.G.S.camp) === after && store.writes.ww2Campaign === 1 && store.writes.ww2Pilots === 1, 'more frames must not settle again: ' + json(store.writes));
  synced(a, store, 'after a sortie');
  ok(store.data.ww2Campaign === after, 'the saved campaign must match the state');
  a.click('hangar');

  ok(a.G.S.opts.mode === 'bob0818' && !a.G.S.practice, 'the hangar must point at the next campaign mission: ' + a.G.S.opts.mode);
  ok(drawn(a).includes(waitText + ' 복귀 대기'), 'the hangar must list the waiting pilots');
  a.click('mode:duel'); a.click('launch'); a.key('KeyP'); a.key('Backspace');
  ok(a.G.S.opts.mode === 'duel', 'a chosen practice mode must survive the hangar return');
  const b = makeScreen(fails, store);   // 새로고침
  ok(json(b.G.S.camp) === after && b.G.S.pilots === a.G.S.pilots, 'a reload must keep the campaign');
  ok(b.G.S.opts.mode === 'bob0818', 'a reload must point at the next mission: ' + b.G.S.opts.mode);
  // 차례가 아닌 캠페인 임무는 연습: 전황과 조종사 수가 그대로다
  b.click('mode:bob0710');
  ok(b.G.S.practice === true, 'a replayed mission must be marked as practice');
  b.click('launch');
  ok(b.G.S.practice === true && b.G.S.opts.campaign.missionId === null && spits(b) === 8, 'practice flies without campaign limits: ' + spits(b));
  finish(b, 2, 1, 1, 1);
  ok(b.G.world.result && json(b.G.S.camp) === after && b.G.S.pilots === a.G.S.pilots && store.writes.ww2Campaign === 1 && store.writes.ww2Pilots === 1, 'practice must not touch the campaign');
  b.click('hangar');
  ok(b.G.S.opts.mode === 'bob0818' && b.G.S.practice === false, 'the hangar must return to the campaign mission');
  b.click('launch');
  ok(b.G.world.mode === 'bob0818' && spits(b) === 8, 'a great victory must refill 7 wingmen despite losses: ' + spits(b));
  const back = b.G.S.camp.raf.away.filter((x) => x.back === 2).reduce((n, x) => n + x.light + x.serious, 0), had = b.G.S.pilots;
  finish(b, 0, 1);
  const r2 = b.G.world.result;
  ok(b.G.S.pilots === had - r2.casualties + back && back >= 1, 'light wounds from the first mission return after the second: ' + [had, r2.casualties, back, b.G.S.pilots]);
  ok(b.G.S.camp.step === 2 && b.G.S.camp.history.length === 2 && b.G.S.camp.history[1].id === 'bob0818', 'the second mission must be applied: ' + json(b.G.S.camp));
  synced(b, store, 'after the second mission');
  b.click('hangar');
  // 세 번째 임무(bob0915): 두 차례 공습. 1파는 일시정지 메뉴의 '다음 공습'(act nextwave)으로 넘기고, 2파가 끝나면 임무 종료
  ok(b.G.S.opts.mode === 'bob0915' && !b.G.S.practice, 'the hangar must point at the third mission: ' + b.G.S.opts.mode);
  b.click('launch');
  ok(b.G.world.mode === 'bob0915' && b.G.world.wave === 0 && b.G.S.opts.campaign.missionId === 'bob0915', 'the third sortie must fly bob0915');
  {
    const w = b.G.world;
    for (const p of w.planes) if (p.spec.bomber) p.hp.engineL = 0;
    frames(b, 60);
    ok(w.resolved && w.wave === 0, 'the first raid must resolve');
    b.key('KeyP'); b.G.act('end');
    ok(!w.over, 'ending after the first raid must do nothing (the second raid is still to come)');
    b.key('KeyP'); b.G.act('nextwave');
    ok(!b.G.paused && w.wave === 1 && !w.resolved && b.G.S.me === w.me && w.me.alive && w.planes.includes(w.me), 'nextwave must start the second raid with the player seated');
    b.G.act('nextwave');
    ok(w.wave === 1, 'a second nextwave must do nothing');
    for (const p of w.planes) if (p.spec.bomber) p.hp.engineL = 0;
    frames(b, 60);
    w.pilotLog.push({ mine: false, verdict: '경상' });
    b.key('KeyP'); b.click('end');
    frames(b, 200);
  }
  const r3 = b.G.world.result, c3 = b.G.S.camp;
  ok(r3 && r3.missionId === 'bob0915' && r3.waves.length === 2 && r3.total === 18 && c3.step === 3 && c3.history.length === 3 && c3.history[2].id === 'bob0915'
    && c3.city.damage === Math.round(r3.cityDamage * 100) / 100 && c3.luftwaffe.will === 100 - r3.willDrop && r3.willDrop > 0, 'the third mission must be applied: ' + json(c3));
  synced(b, store, 'after the third mission');
  ok(drawn(b).length > 0, 'the bob0915 result screen must draw');
  b.click('hangar');
  const done = json(b.G.S.camp.history), fighters = b.G.S.camp.raf.fighters, pilots = b.G.S.pilots, waited = waiting(b);
  ok(b.G.S.opts.mode === 'bob0915', 'a finished campaign leaves the last mission selected: ' + b.G.S.opts.mode);
  b.click('mode:bob0710'); b.click('launch');
  finish(b, 0, 1);   // 남은 임무가 없어도 조종사 수는 줄고 전황과 맞아야 한다
  ok(json(b.G.S.camp.history) === done && b.G.S.camp.step === 3 && b.G.S.camp.raf.fighters === fighters, 'a finished campaign must not change');
  ok(b.G.S.pilots === pilots - b.G.world.result.casualties, 'casualties count after the campaign ends');
  ok(waiting(b) === waited + b.G.world.result.light + b.G.world.result.serious, 'wounded after the campaign stay waiting: ' + waiting(b));
  synced(b, store, 'after the campaign ends');
  b.click('hangar');
  // 08-18 차례에 조종사가 0명이면 그 임무를 포기한다
  const late = makeStorage({ ww2Pilots: '0', ww2Campaign: json({ v: 1, step: 1, done: ['bob0710'] }) });
  const d = makeScreen(fails, late);
  ok(d.G.S.pilots === 0 && d.G.S.camp.v === 2, 'a v1 save must keep the stored roster');
  ok(d.G.S.opts.mode === 'bob0818', 'a 07-10 save must continue with 08-18: ' + d.G.S.opts.mode);
  d.click('launch');
  frames(d, 200);
  const dh = d.G.S.camp.history;
  ok(dh.length === 1 && dh[0].id === 'bob0818' && dh[0].forfeit === true && d.G.S.camp.step === 2 && d.G.S.camp.airfield.damage === 0.4 && d.G.S.pilots === 20 && late.writes.ww2Campaign === 1, '08-18 forfeit must be applied once: ' + json(d.G.S.camp));
  // 지금 격납고 화면은 07-10 을 골랐을 때만 초기화 버튼을 그린다
  b.click('mode:bob0710');

  // 초기화 버튼은 두 번 눌러야 한다
  const before = json(b.G.S.camp);
  b.click('opt:campReset'); b.G.render();
  ok(json(b.G.S.camp) === before, 'one press must not reset the campaign');
  b.click('opt:campReset'); b.G.render();
  ok(fresh(b) && b.G.S.pilots === 20, 'two presses must reset the campaign');
  synced(b, store, 'after a reset');
  b.G.S.camp.raf.fighters = 1; b.G.S.camp.step = 1; b.G.S.pilots = 3;
  b.G.campReset();
  ok(fresh(b) && b.G.S.pilots === 20 && fresh(makeScreen(fails, store)), 'ww2CampReset must restore and save the initial state');

  // 조종사 0명: 포기 결과도 한 번만 반영한다
  const empty = makeStorage({ ww2Pilots: '0' });
  const c = makeScreen(fails, empty);
  ok(c.G.S.camp.raf.pilots === 0, 'the campaign follows the stored roster');
  c.click('mode:bob0710'); c.click('launch');
  frames(c, 200);
  const h = c.G.S.camp.history;
  ok(h.length === 1 && h[0].forfeit === true && c.G.S.camp.raf.fighters === 6 && c.G.S.camp.airfield.damage === 0.2, 'a forfeit must be applied once: ' + json(c.G.S.camp));
  ok(empty.writes.ww2Campaign === 1 && empty.writes.ww2Pilots === 1, 'a forfeit must be saved once: ' + json(empty.writes));
  ok(c.G.S.pilots === 20, 'the roster must refill to 20: ' + c.G.S.pilots);
  synced(c, empty, 'after a forfeit');

  // v1 저장 (07-10 진행, ww2Pilots 값 있음): 인원은 ww2Pilots, 아군기는 마지막 판정. 연습은 저장을 건드리지 않는다
  const v1 = json({ v: 1, step: 1, done: ['bob0710'], history: [{ id: 'bob0710', grade: '패배', casualties: 7 }], raf: { fighters: 1, pilots: 20 } });
  const legacy = makeStorage({ ww2Pilots: '13', ww2Campaign: v1 });
  const e = makeScreen(fails, legacy);
  ok(e.G.S.pilots === 13 && e.G.S.camp.raf.pilots === 13 && e.G.S.camp.raf.fighters === 6 && !e.G.S.camp.raf.away.length, 'v1 migration: ' + json(e.G.S.camp));
  e.click('mode:bob0710'); e.click('launch');
  finish(e, 0, 2, 2, 2);
  ok(e.G.S.pilots === 13 && legacy.data.ww2Campaign === v1 && !legacy.writes.ww2Campaign && !legacy.writes.ww2Pilots, 'practice must not change a v1 save');
  e.click('hangar'); e.click('launch');
  ok(spits(e) === 6, 'a migrated defeat flies 5 wingmen: ' + spits(e));
  finish(e, 0, 1);
  synced(e, legacy, 'after a migrated sortie');
  // v2 저장: 전황의 인원과 대기가 정본이다. 어긋난 사본(ww2Pilots)을 읽어 대기 인원을 잃거나 두 번 세지 않는다
  const split = makeStorage({ ww2Pilots: '20', ww2Campaign: json({ v: 2, step: 1, done: ['bob0710'], raf: { fighters: 6, pilots: 14, away: [{ back: 2, light: 4, serious: 0 }] } }) });
  const f = makeScreen(fails, split);
  ok(f.G.S.pilots === 14 && waiting(f) === 4, 'a v2 save owns the roster: ' + f.G.S.pilots + ' ' + waiting(f));
  const lost = makeScreen(fails, makeStorage({ ww2Pilots: '3', ww2Campaign: '{' }));
  ok(lost.G.S.pilots === 3, 'a broken campaign falls back to the stored roster: ' + lost.G.S.pilots);
  // 깨진 저장값과 저장소 예외
  for (const raw of ['{', 'null', '"x"', '[]']) ok(fresh(makeScreen(fails, makeStorage({ ww2Campaign: raw }))), 'broken save must start over: ' + raw);
  const throwing = { getItem() { throw new Error('SecurityError'); }, setItem() { throw new Error('QuotaExceededError'); } };
  for (const [name, storage] of [['throwing methods', throwing], ['blocked storage', 'blocked']]) {
    try {
      const s = makeScreen(fails, storage);
      ok(fresh(s), name + ': must start a new campaign');
      s.click('mode:bob0710'); s.click('launch');
      finish(s, 1, 1);
      ok(s.G.S.camp.history.length === 1 && s.G.S.camp.raf.pilots === s.G.S.pilots, name + ': the result must still apply');
      s.click('hangar');
      s.G.campReset(); s.G.render();
      ok(fresh(s), name + ': reset must work');
    } catch (e) { fails.push('campaign screen: ' + name + ' crashed: ' + e.message); }
  }
  return fails;
}

// 탄띠의 선택 · 저장 · 출격 적용 · HUD 를 화면째 돌려 본다
function runBeltScreenCheck() {
  const fails = [];
  const ok = (c, m) => { if (!c) fails.push('belt screen: ' + m); };
  const frames = (s, n) => { for (let i = 0; i < n; i++) { s.G.step(1 / 60); if (i % 30 === 0) s.G.render(); } };
  const hudNext = (s) => {
    const seen = [];
    s.g2d.fillText = (t) => seen.push(String(t));
    s.G.render();
    delete s.g2d.fillText;
    return seen.filter((t) => t.startsWith('다음 ')).join();
  };

  const store = makeStorage();
  const a = makeScreen(fails, store);
  ok(a.G.S.opts.belt === 'std', 'the default belt is std');
  a.G.render();
  const acts = a.G.S.hits.map((h) => h.act).filter((x) => x.startsWith('belt:'));
  ok(acts.join() === 'belt:std,belt:trace,belt:ap,belt:inc', 'the hangar needs four belt buttons: ' + acts.join());
  for (const k of ['trace', 'inc', 'std', 'ap']) {
    a.click('belt:' + k);
    ok(a.G.S.opts.belt === k && store.data.ww2Belt === k, 'button must select and save ' + k);
  }
  a.G.act('belt:std'); a.G.act('belt:ap');
  ok(a.G.S.opts.belt === 'ap' && store.data.ww2Belt === 'ap', 'act must save the belt');
  const writes = store.writes.ww2Belt;
  for (const bad of ['belt:zzz', 'belt:', 'belt', 'belt:toString', 'belt:__proto__']) a.G.act(bad);
  ok(a.G.S.opts.belt === 'ap' && store.data.ww2Belt === 'ap' && store.writes.ww2Belt === writes, 'unknown keys must be ignored: ' + a.G.S.opts.belt);
  a.G.S.opts.belt = 'ap';   // 위 검사가 실패해도 모르는 키로 격납고를 그리다 멈추지 않게 되돌린다
  ok(makeScreen(fails, store).G.S.opts.belt === 'ap', 'a reload must keep the belt');
  for (const raw of ['zzz', '', 'toString', '__proto__']) ok(makeScreen(fails, makeStorage({ ww2Belt: raw })).G.S.opts.belt === 'std', 'broken save must fall back to std: ' + raw);

  a.click('mode:bob0710'); a.click('launch');
  const me = a.G.world.me;
  ok(me.belt === 'ap', 'the sortie must use the chosen belt: ' + me.belt);
  const pos = JSON.stringify(me.beltPos);
  ok(hudNext(a) === '다음 철', 'HUD next round must be ap: ' + hudNext(a));
  for (let i = 0; i < 5; i++) a.G.render();
  ok(JSON.stringify(me.beltPos) === pos, 'drawing the HUD must not advance the belt');
  a.fire('mousedown', {}); a.G.step(1 / 60); a.fire('mouseup', {});
  ok(me.fired === 8 && hudNext(a) === '다음 보', 'HUD must follow the belt after one salvo: ' + me.fired + ' ' + hudNext(a));
  a.key('Backspace'); a.key('Backspace');
  frames(a, 60 * 6);
  ok(a.G.world.me !== me && a.G.world.me.alive && a.G.world.me.belt === 'ap', 'bail-out takeover must keep the belt: ' + a.G.world.me.belt);

  const throwing = { getItem() { throw new Error('SecurityError'); }, setItem() { throw new Error('QuotaExceededError'); } };
  for (const [name, storage] of [['throwing methods', throwing], ['blocked storage', 'blocked']]) {
    try {
      const s = makeScreen(fails, storage);
      ok(s.G.S.opts.belt === 'std', name + ': default belt');
      s.click('belt:inc'); s.click('mode:duel'); s.click('launch');
      ok(s.G.S.opts.belt === 'inc' && s.G.world.me.belt === 'inc', name + ': the selection must still apply');
    } catch (e) { fails.push('belt screen: ' + name + ' crashed: ' + e.message); }
  }
  return fails;
}

// ===== 미드웨이 2부 (VB-6 SBD 급강하 폭격, midway.js) =====
// 이 함수는 게임 파일을 실은 VM 안에서 돈다 (본문을 문자열로 넘긴다). 밖의 변수는 쓰지 않는다. { res, fails } 를 돌려준다
function midwayBody() {
  const res = {}, fails = [];
  const ok = (c, m) => { if (!c) fails.push('midway: ' + m); };
  const DT = 1 / 60, C = WW2_MIDWAY;
  const newW = (seed) => ww2NewMission({ mode: 'midway', midwayPart: 2 }, seed);   // 2부부터 (기본 출격은 1부: midway1Body 가 본다)
  const level = (p, alt) => {
    const bank = Math.atan2(-p.B.r[1], p.B.u[1]);
    p.ctrl.roll = clamp(-bank * 2 - p.w.p * 0.4, -1, 1);
    p.ctrl.pitch = clamp((clamp((alt - p.pos[1]) * 0.05, -8, 8) - p.vel[1]) * 0.02 + p.w.q * -0.2, -0.4, 0.4);
  };
  // ctl(w) 가 매 프레임 플레이어 조종간을 정한다. 끝나면 phase 가 바뀐 시각들을 돌려준다
  const run = (w, ctl, maxT) => {
    const log = { phases: [] };
    let n = 0, phase = w.midway.phase;
    while (!w.over && n < 60 * (maxT || 400)) {
      if (ctl && w.me.alive && !w.playerOut) ctl(w);
      ww2MissionStep(w, DT, false); w.events.length = 0; n++;
      if (w.midway.phase !== phase) { phase = w.midway.phase; log.phases.push([phase, w.t]); }
      for (const p of w.midway.wing) if (p !== w.me && p.alive && !p.ordnance) log.minAi = Math.min(log.minAi == null ? 1e9 : log.minAi, p.pos[1]);
    }
    log.n = n;
    return log;
  };
  const autoCtl = (noise) => { let st = null; return (w) => { if (!st) st = ww2MidwayPlayerPilot(w, noise); ww2MidwayPilot(w, w.me, st, DT); }; };
  const passive = (w) => level(w.me, C.alt);
  const json = (x) => JSON.stringify(x);

  // ---- 등록: WW2_MISSIONS 밖, 공개 함수 ----
  ok(!Object.prototype.hasOwnProperty.call(WW2_MISSIONS, 'midway') && ww2MissionCfg('midway') === null, 'midway must not be in WW2_MISSIONS');
  ok(['ww2MidwayNew', 'ww2MidwayStep', 'ww2MidwayStartDive', 'ww2MidwayRelease', 'ww2MidwayBail', 'ww2MidwayPredictBomb', 'ww2MidwayPilot', 'ww2MidwayPlayerPilot', 'ww2MidwayResult'].every((k) => typeof this[k] === 'function'), 'public functions');
  ok(ww2PlayerPlane('sbd3') === 'spit1', 'the SBD must not be selectable for the Battle of Britain');

  // ---- fm: 기존 기체 불변, 폭탄 질량, 공랭 ----
  {
    const sp = ww2NewPlane('spit1', [0, 1000, 0], 0, 100, { ordnance: true });
    ok(sp.ordnance === false && sp.diveBrake === false && sp.diveBrakeExt === 0 && ww2Mass(sp) === WW2_AIRCRAFT.spit1.mass, 'spit1: no ordnance, no brake, mass unchanged');
    const a = ww2NewPlane('sbd3', [0, 1000, 0], 0, 100), b = ww2NewPlane('sbd3', [0, 1000, 0], 0, 100, { ordnance: true });
    ok(!a.ordnance && ww2Mass(a) === 3750 && b.ordnance && ww2Mass(b) === 3750 + 454, 'sbd3 mass with and without the bomb ' + ww2Mass(a) + ' ' + ww2Mass(b));
    ok(Math.abs(ww2StallSpeed(b) / ww2StallSpeed(a) - Math.sqrt(4204 / 3750)) < 1e-9, 'the bomb raises the stall speed');
    b.ordnance = false;
    ok(ww2Mass(b) === 3750, 'after the drop the mass comes off');
    ok(ww2CooledParts(a).length === 0 && ww2CooledParts(sp).join() === 'engine', 'air-cooled single has no coolant parts, the Spitfire keeps its');
    const draws = (key) => {
      const w = ww2NewWorld(1); let n = 0;
      w.rand = () => { n++; return 0; };
      const p = ww2NewPlane(key, [0, 1000, 0], 0, 100);
      ww2Damage(w, p, 'engine', 9, false, null, true);
      return { n, leak: p.coolantLeak };
    };
    const ds = draws('sbd3'), dsp = draws('spit1');
    ok(!ds.leak && ds.n === 0 && dsp.leak && dsp.n === 1, 'sbd3 engine hits never leak coolant and draw no random number; spit1 unchanged ' + json([ds, dsp]));
    const hot = (key) => { const p = ww2NewPlane(key, [0, 1000, 0], 0, 100); p.temp = 170; p.assist.radiator = false; p.rad = 0.15; for (let i = 0; i < 60; i++) { level(p, 1000); ww2StepPlane(p, DT); } return p.hp.engine / (p.spec.hp || WW2_FIGHTER_HP).engine; };
    ok(hot('sbd3') === 1 && hot('spit1') < 1, 'overheat hurts only liquid-cooled engines (sbd3 ' + hot('sbd3') + ', spit1 ' + hot('spit1') + ')');
  }
  // ---- 급강하 브레이크: 전개 · 접힘 시간, 70도 강하 평형 속도 ----
  {
    const p = ww2NewPlane('sbd3', [0, 4000, 0], 0, 80, { ordnance: true });
    p.diveBrake = true;
    let n = 0;
    while (p.diveBrakeExt < 1 && n < 600) { level(p, 4000); ww2StepPlane(p, DT); n++; }
    ok(Math.abs(n * DT - WW2_AIRCRAFT.sbd3.diveBrake.deployT) < 0.05, 'brake deploys in deployT: ' + (n * DT).toFixed(2));
    p.diveBrake = false; n = 0;
    while (p.diveBrakeExt > 0 && n < 900) { level(p, 4000); ww2StepPlane(p, DT); n++; }
    ok(Math.abs(n * DT - WW2_AIRCRAFT.sbd3.diveBrake.retractT) < 0.05, 'brake retracts in retractT: ' + (n * DT).toFixed(2));
    const dive = (brake) => {
      const g = 70 * D2R, d = [0, -Math.sin(g), Math.cos(g)];
      const q = ww2NewPlane('sbd3', [0, 7000, 0], 0, 100, { ordnance: true });
      q.B = { r: [1, 0, 0], u: V.cross(d, [1, 0, 0]), f: d.slice() }; q.vel = V.mul(d, 100);
      q.throttle = 0; q.rad = 0.15; q.assist.radiator = false; q.diveBrake = brake; q.diveBrakeExt = brake ? 1 : 0;
      for (let i = 0; i < 60 * 32; i++) { ww2MwTrack(q, d); ww2StepPlane(q, DT); }
      return { ias: q.ias * 3.6, y: q.pos[1], path: Math.asin(-q.vel[1] / V.len(q.vel)) * R2D };
    };
    const br = dive(true), nb = dive(false);
    res.diveBrakeIas = br.ias; res.diveNoBrakeIas = nb.ias;
    // 내려가는 동안 공기가 짙어져 진대기속도가 줄어야 하므로, 정지 평형(termKmh)보다 지시속도가 몇 % 높게 머문다
    ok(br.ias > WW2_AIRCRAFT.sbd3.diveBrake.termKmh - 10 && br.ias < WW2_AIRCRAFT.sbd3.diveBrake.termKmh + 35 && Math.abs(br.path - 70) < 2, 'with the brake a 70 degree dive settles near termKmh in fm.js: ' + json(br));
    ok(nb.ias > br.ias * 1.35, 'without the brake the dive runs away: ' + json(nb));
  }
  // ---- 편성 · 함선 ----
  {
    const w = newW(1), mw = w.midway, ak = mw.akagi, me = w.me;
    ok(w.mode === 'midway' && mw.phase === 'sbd' && mw.part === 2 && mw.t === 0 && !w.over, 'starts in phase sbd');
    ok(w.planes.length === 3 && w.planes.every((p) => p.key === 'sbd3' && p.side === 'raf' && p.ordnance && p.alive) && mw.wing[1] === me && w.planes[1] === me, 'three loaded SBDs, the player is number 2');
    ok(w.planes.filter((p) => p.isPlayer).length === 1 && me.isPlayer && me.callsign === '2번기 Best' && mw.wing[0].callsign === '1번기' && mw.wing[2].callsign === '3번기', 'callsigns');
    ok(me.immune === true && mw.immune === true && mw.immuneOffBy === null, 'immune from the start of phase sbd');
    ok(ak.name === 'akagi' && ak.halfW === 15.25 && ak.halfL === 124.5 && ak.deckY > 10 && ak.speed > 10 && ak.turn, 'Akagi deck 249 x 30.5 m, under way');
    const esc = mw.ships.filter((s) => s.name === 'escort'), kaga = mw.kaga;
    ok(esc.length >= 2 && kaga && kaga.fire > 0.5 && kaga.hits.length >= 2 && Math.hypot(kaga.pos[0] - ak.pos[0], kaga.pos[2] - ak.pos[2]) > 5000, 'escorts and a burning Kaga far off');
    ok(mw.ships.every((s) => ['kind', 'name', 'pos', 'heading', 'speed', 'deckY', 'halfW', 'halfL', 'hits', 'fire', 'sinkT'].every((k) => s[k] !== undefined)), 'ship objects follow the common format');
    const hd = Math.hypot(me.pos[0] - ak.pos[0], me.pos[2] - ak.pos[2]);
    ok(hd >= 3500 && hd <= 4300 && Math.abs(me.pos[1] - 5000) < 100, 'the player starts about 3.8 km out at 5,000 m: ' + hd.toFixed(0) + ' ' + me.pos[1]);
    const dist = (p) => V.dist(p.pos, ak.pos);
    ok(dist(mw.wing[0]) < dist(me) && dist(mw.wing[2]) > dist(me), 'number 1 ahead, number 3 behind');
    // 조종을 넘겨받는 순간 세 항모(아카기 · 불타는 Kaga · Soryu)가 수평 화각 안에 있다. main.js 의 FOCAL 은 수평 절반 40도이고, 여기서는 배 길이 몫으로 30도 안을 요구한다.
    // 세로 화각(1280x720 에서 절반 약 25도)은 고도 5,000m 라 배가 화면 아래에 있다: 배와 연기 기둥은 급강하에 들어가야 보인다 (수평만 검사한다)
    {
      const soryu = mw.soryu, f = V.norm([me.vel[0], 0, me.vel[2]]), rt = [f[2], 0, -f[0]];
      const look = (s) => { const d = [s.pos[0] - me.pos[0], 0, s.pos[2] - me.pos[2]]; return { az: Math.atan2(V.dot(d, rt), V.dot(d, f)) * R2D, far: Math.hypot(d[0], d[2]), toAk: Math.hypot(s.pos[0] - ak.pos[0], s.pos[2] - ak.pos[2]) }; };
      const a = look(ak), k = look(mw.kaga), s = look(soryu);
      ok(soryu && soryu.name === 'soryu' && mw.ships.filter((x) => x.name === 'soryu').length === 1 && mw.ships.length === 6 && soryu.fire > 0.5 && soryu.hits.length >= 2, 'a burning Soryu is the sixth ship');
      ok(mw.ships.every((x) => x.pos[1] === 0 && x.pos.every(Number.isFinite)), 'every ship sits on the sea surface (y = 0)');
      ok(Math.abs(a.az) < 5 && k.az < -15 && k.az > -30 && s.az > 10 && s.az < 30, 'at the handover Akagi, Kaga and Soryu are inside the horizontal view: ' + json([a.az, k.az, s.az].map((x) => +x.toFixed(1))));
      ok(k.toAk >= 5000 && k.toAk <= 6000 && s.toAk >= 6000 && s.toAk <= 7000 && k.far > a.far && s.far > a.far, 'Kaga 5-6 km and Soryu 6-7 km from Akagi, both beyond it: ' + json([k.toAk, s.toAk].map(Math.round)));
      ok(Math.max(...soryu.hits.map((h) => h.t)) > Math.max(...mw.kaga.hits.map((h) => h.t)), 'Soryu was hit more recently than Kaga');
      // 불타는 두 척은 대공포를 쏘지 않고, 편대 경로와 겹치지 않고, 아무도 부딪히지 않는다
      const w3 = newW(3), m3 = w3.midway, st = { v: null };
      let near = 1e9, fromOnBurning = 0, flakN = 0;
      run(w3, (x) => {
        if (!st.v) st.v = ww2MidwayPlayerPilot(x);
        ww2MidwayPilot(x, x.me, st.v, DT);
        for (const p of x.planes) for (const sh of [m3.kaga, m3.soryu]) near = Math.min(near, Math.hypot(p.pos[0] - sh.pos[0], p.pos[2] - sh.pos[2]));
        for (const fl of x.midway.flak) if (fl.t === 0 && fl.from) { flakN++; for (const sh of [m3.kaga, m3.soryu]) { const l = ww2MidwayLocal(sh, fl.from); if (Math.abs(l[0]) <= sh.halfW + 1 && Math.abs(l[1]) <= sh.halfL + 1) fromOnBurning++; } }
      }, 120);
      ok(flakN > 20 && fromOnBurning === 0 && !m3.shipHits, 'the burning carriers never fire flak and nothing hits them: ' + json({ flakN, fromOnBurning, shipHits: m3.shipHits }));
      ok(near > 2500, 'no aircraft passes within 2.5 km of the burning carriers: ' + Math.round(near));
    }
    let maxRate = 0, lo = 9, hi = -9;
    for (let t = 0; t < 300; t += 0.5) { const h = ww2MwHeading(ak, t), h2 = ww2MwHeading(ak, t + 0.5); maxRate = Math.max(maxRate, Math.abs(h2 - h) / 0.5); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    ok(hi - lo > 5 * D2R && maxRate < 1 * D2R, 'Akagi turns gently: swing ' + ((hi - lo) * R2D).toFixed(1) + ' deg, max ' + (maxRate * R2D).toFixed(2) + ' deg/s');
  }
  // ---- 폭탄 탄도 ----
  {
    const w = newW(2), mw = w.midway, ak = mw.akagi;
    const pos = [ak.pos[0] + 40000, 1000, ak.pos[2]], vel = [60, -40, 20];
    const pr = ww2MidwayPredictBomb(w, pos, vel, ak);
    const t0 = (-40 + Math.sqrt(1600 + 2 * G0 * 1000)) / G0, far = Math.hypot(60, 20) * t0, got = Math.hypot(pr.point[0] - pos[0], pr.point[2] - pos[2]);
    ok(pr && !pr.deck && Math.abs(pr.tof / t0 - 1) < 0.03 && got < far && got > far * 0.97, 'ballistics: inherits velocity, falls with gravity, a little drag ' + json([pr.tof, t0, got, far]));
    // 실제 진행과 예측이 같다
    const b = { pos: pos.slice(), vel: vel.slice(), role: 'test', owner: null, t: 0, done: false };
    mw.bombs.push(b);
    run(w, passive, 30);
    ok(b.done && V.dist(b.point, pr.point) < 1, 'the live bomb lands where it was predicted: ' + V.dist(b.point || [0, 0, 0], pr.point).toFixed(2));
    // 투하: 기체 속도를 이어받고, 질량이 빠지고, 두 번 떨어뜨릴 수 없다
    const w2 = newW(2), me = w2.me, v0 = me.vel.slice();
    const bomb = ww2MidwayRelease(w2, me);
    ok(bomb && !me.ordnance && ww2Mass(me) === 3750 && V.dist(bomb.vel, v0) < V.len(v0) * 0.03 && ww2MidwayRelease(w2, me) === null && w2.midway.playerBomb.released, 'release inherits the velocity and drops the mass once');
  }
  // ---- 갑판 판정 경계 (돌아간 배) ----
  {
    const w = newW(3), ak = ww2MwShipCopy(w.midway.akagi);
    ak.heading = 0.7;
    const drop = (lx, lz) => ww2MwBombCross(ww2MidwayToWorld(ak, lx, lz, ak.deckY + 0.5), ww2MidwayToWorld(ak, lx, lz, ak.deckY - 0.5), ak);
    const W = ak.halfW, L = ak.halfL;
    for (const [lx, lz, hit] of [[W - 0.2, 0, true], [W + 0.2, 0, false], [-W + 0.2, 0, true], [-W - 0.2, 0, false], [0, L - 0.2, true], [0, L + 0.2, false], [0, -L + 0.2, true], [0, -L - 0.2, false], [W - 0.2, L - 0.2, true], [W + 0.2, L - 0.2, false]]) {
      const r = drop(lx, lz);
      ok(hit ? r && r.deck : !r, 'deck edge ' + lx.toFixed(1) + ',' + lz.toFixed(1) + ' must ' + (hit ? 'hit' : 'miss'));
    }
    const sea = ww2MwBombCross(ww2MidwayToWorld(ak, W + 3, 0, 0.5), ww2MidwayToWorld(ak, W + 3, 0, -0.5), ak);
    ok(sea && !sea.deck && Math.abs(sea.local[0] - (W + 3)) < 1e-6, 'outside the deck the bomb reaches the water');
    const side = ww2MwBombCross(ww2MidwayToWorld(ak, W + 1, 0, 0.6), ww2MidwayToWorld(ak, W - 2, 0, -0.4), ak);
    ok(side && side.deck && side.side, 'a bomb that passes the deck edge and enters the hull below it is a hit (side)');
  }
  // ---- 플레이어 폭탄 보정: 최대 10m, 중심선 쪽, 못 겨눈 탄은 빗나간다 ----
  {
    const w = newW(3), ak = w.midway.akagi, F = [Math.sin(ak.heading), 0, Math.cos(ak.heading)];
    const pos = V.add(ww2MidwayToWorld(ak, 0, -200, 0), [0, 600, 0]);
    const solve = (lx, lz) => {   // 그 배 좌표에 떨어지는 속도
      const v = [F[0] * 45, -125, F[2] * 45], deck = Object.assign(ww2MwShipCopy(ak), { halfW: Infinity, halfL: Infinity });   // 보정은 갑판 높이에서 잰다
      for (let k = 0; k < 6; k++) {
        const pr = ww2MidwayPredictBomb(w, pos, v, deck), tw = ww2MidwayToWorld(pr.ship, lx, lz, 0);
        v[0] += (tw[0] - pr.point[0]) / pr.tof; v[2] += (tw[2] - pr.point[2]) / pr.tof;
      }
      return v;
    };
    let maxShift = 0, helped = 0;
    for (const lx of [0, 5, 10, 14, 16, 18, 20, 22, 25, 28, 30, 35, 39, 41, 50, 70]) for (const lz of [-60, 0, 90]) {
      const v = solve(lx, lz), a = ww2MidwayAssist(w, pos, v), before = a.before, after = a.after;
      ok(Math.abs(before[0] - lx) < 0.5, 'assist test setup ' + lx + ' ' + before[0].toFixed(2));
      maxShift = Math.max(maxShift, a.shift);
      ok(a.shift <= C.assist.max + 1e-9, 'assist must move the impact at most 10 m: ' + a.shift.toFixed(3) + ' at ' + lx + ',' + lz);
      if (Math.abs(lx) >= C.assist.radius + 0.5) ok(a.shift === 0, 'no assist outside the radius: ' + lx);
      if (lx > 0.5 && lx < C.assist.radius - 0.5) ok(Math.abs(after[0]) < Math.abs(before[0]), 'assist pulls toward the centreline ' + lx);
      const p2 = ww2MidwayPredictBomb(w, pos, a.vel, ak);
      if (lx >= ak.halfW + C.assist.max + 0.5) ok(!p2.deck, 'a bomb that misses the deck by more than 10 m must still miss: ' + lx + ',' + lz);
      if (lx > ak.halfW && p2.deck) helped++;
    }
    res.assistMax = maxShift;
    ok(helped > 0, 'the assist must turn some near misses into hits');
    // 실제 투하: 30m 옆을 겨눈 탄은 분산이 있어도 빗나간다
    const me = w.me;
    me.pos = pos.slice(); me.vel = solve(ak.halfW + 30, 0); me.B.f = V.norm(me.vel); me.B.r = V.norm(V.cross([0, 1, 0], me.B.f)); me.B.u = V.cross(me.B.f, me.B.r);
    const bomb = ww2MidwayRelease(w, me);
    for (let i = 0; i < 60 * 30 && !bomb.done; i++) { ww2MwShipSub(ak, w.t, DT); ww2MidwayStepBombs(w, DT); w.t += DT; }
    ok(!bomb.hit && bomb.assistM === 0, 'a bomb aimed 30 m off must miss: ' + bomb.missM);
  }
  // ---- 면역: 격추 · 즉사 불가, 화재 사망 없음, 해면 충돌은 막지 않는다 ----
  {
    const w = newW(4), me = w.me;
    for (const [part, d] of [['pilot', 100], ['wingL', 500], ['wingR', 500], ['tail', 500], ['engine', 500], ['fuel', 500]]) ww2Damage(w, me, part, d, false, null, true);
    ok(me.alive && ['pilot', 'wingL', 'wingR', 'tail', 'engine'].every((k) => me.hp[k] > 0), 'immune: heavy hits must not kill ' + json(me.hp));
  }
  {   // 화재: 면역 중 40초 타도 죽지 않는다. 예비 시간(3번기가 혼자 들어가지 않게 묶고)이 지나면 면역이 풀린다
    const w = newW(4), me = w.me;
    me.fire = 0.001;
    run(w, passive, 40);
    ok(me.alive && w.midway.immune && me.fire <= 10, 'immune: 40 s of fire must not kill ' + me.deadBy);
    me.fire = 0;
    w.midway.pilots[2].hold = () => true;
    run(w, passive, C.immuneMaxT + 2 - w.midway.t);
    ok(w.midway.immuneOffBy === 'timeout' && !me.immune, 'immunity falls back to the time limit: ' + w.midway.immuneOffBy);
    ww2Damage(w, me, 'pilot', 100, false, null, true);
    ok(!me.alive, 'after the immunity a lethal hit kills');
  }
  {   // 3번기 폭탄 폭발로 해제 (플레이어가 들어가지 않으면 3번기는 100초에 혼자 들어간다)
    const w = newW(5), mw = w.midway;
    let offT = null;
    run(w, (x) => { passive(x); if (offT == null && !mw.immune) offT = x.t; }, C.timeLimit + 30);
    const tb = mw.bombs.find((b) => b.role === 'tail');
    ok(mw.immuneOffBy === 'wingman' && tb && tb.done && offT != null && offT >= tb.releaseT, 'the tail bomb explosion ends the immunity: ' + mw.immuneOffBy);
    ok(w.over && !mw.playerBomb.released && w.result.akagi === 'survived' && w.result.playerBomb.released === false && w.t < C.timeLimit + 15, 'no release: the mission still ends by the time limit ' + w.t.toFixed(0) + ' ' + w.over);
    ok(mw.wingBombs.length === 2 && mw.wingBombs.every((b) => !b.hit), 'wingmen miss even without the player');
  }
  {   // 수면 충돌은 면역과 관계없이 끝
    const w = newW(6), me = w.me;
    me.pos[1] = 40; me.vel = [0, -60, 50];
    run(w, null, 30);
    ok(!me.alive && me.deadBy === '추락' && w.over && w.result.alive === false && w.result.akagi === 'survived' && w.result.grade === '패배', 'hitting the sea while immune still ends the flight: ' + me.deadBy + ' ' + w.over);
  }
  {   // 탈출
    const w = newW(7);
    run(w, passive, 15);
    ok(ww2Bail(w) === true && w.playerOut === 'bailed' && w.chutes.length === 1 && ww2Bail(w) === false, 'bail out over the sea');
    run(w, null, 60);
    ok(w.over && w.result.bailed && !w.result.alive && w.result.akagi === 'survived' && ww2Result(w) === w.result, 'bailing out ends the mission: ' + w.over);
  }
  // ---- 자동 급강하 (여러 시드): 명중 → 격침, 1 · 3번기는 빗나감, 회복 고도, 단계 시간 ----
  let hits = 0;
  for (const seed of [1, 2, 3, 4]) {
    const w = newW(seed), mw = w.midway, ak = mw.akagi, me = w.me;
    let minMe = 1e9;
    const pilot = autoCtl();
    const log = run(w, (x) => { pilot(x); if (mw.playerBomb.released && me.alive) minMe = Math.min(minMe, me.pos[1]); });
    const r = w.result, pb = mw.bombs.find((b) => b.role === 'player'), lb = mw.bombs.find((b) => b.role === 'lead'), tb = mw.bombs.find((b) => b.role === 'tail');
    if (r.playerBomb.hit) hits++;
    ok(r && r.mission === 'midway' && r.akagi === 'sunk' && r.grade === '대승' && r.alive && r.playerBomb.hit && r.playerBomb.assistM <= C.assist.max, 'seed ' + seed + ': the dive autopilot must sink Akagi ' + json(r.playerBomb));
    ok(ak.fire > 0.5 && ak.hits.length >= 3 && mw.secondary.every((s) => s.done), 'seed ' + seed + ': fire and secondary explosions');
    ok(lb && tb && !lb.hit && !tb.hit && lb.local[0] < -ak.halfW && Math.abs(lb.local[1]) < ak.halfL * 0.5 && tb.local[1] < -ak.halfL, 'seed ' + seed + ': number 1 beside the island, number 3 astern ' + json([lb && lb.local, tb && tb.local]));
    ok(lb.releaseT < pb.releaseT && tb.releaseT > pb.releaseT && tb.releaseT < pb.releaseT + 12, 'seed ' + seed + ': release order 1, player, 3 ' + json([lb.releaseT, pb.releaseT, tb.releaseT]));
    ok(mw.wing.every((p) => p.alive) && log.minAi > 100, 'seed ' + seed + ': the wingmen pull out safely ' + (log.minAi || 0).toFixed(0));
    ok(pb.releaseAlt > 500 && pb.releaseAlt < 600 && minMe > 60, 'seed ' + seed + ': release near 550 m recovers above the sea ' + pb.releaseAlt.toFixed(0) + ' ' + minMe.toFixed(0));
    ok(mw.diveCue === true && mw.playerDiveT != null, 'seed ' + seed + ': the dive point call was given');
    ok(r.immuneOffBy === 'pullout', 'seed ' + seed + ': pulling out below 500 m ends the immunity ' + r.immuneOffBy);
    const aft = log.phases.find((x) => x[0] === 'aftermath'), done = log.phases.find((x) => x[0] === 'done');
    ok(aft && done && done[1] - aft[1] >= 8 && done[1] - aft[1] <= 10.5 && w.over.indexOf('격침') >= 0, 'seed ' + seed + ': aftermath 8-10 s then done ' + json(log.phases));
    if (seed === 1) res.autoRun = { t: w.t, release: pb.releaseAlt, bottom: minMe, assist: r.playerBomb.assistM, offset: r.playerBomb.offsetM };
  }
  res.autoHits = hits;
  {   // 500m 투하도 해면 위로 회복한다. 자동 조종이 배면인 채 투하하면 당길 때 100m 넘게 더 잃는다
    for (const seed of [1, 2, 3]) {
      const w = newW(seed), me = w.me, pilot = autoCtl({ rel: -50 });
      let minMe = 1e9;
      run(w, (x) => { pilot(x); if (x.midway.playerBomb.released && me.alive) minMe = Math.min(minMe, me.pos[1]); });
      ok(me.alive && minMe > 100, 'seed ' + seed + ': release near 500 m recovers ' + minMe.toFixed(0));
    }
  }
  {   // 급강하 지점 안내는 한 번, 조종을 넘겨받고 20~40초 뒤. 3번기는 늦게 들어가는 플레이어보다 먼저 투하하지 않는다
    for (const late of [0, 500]) {
      const w = newW(5), mw = w.midway;
      let st = null, cueT = null, cues = 0, n = 0;
      while (!w.over && n < 60 * 200) {
        if (!st) { st = ww2MidwayPlayerPilot(w); st.pushDist -= late; }
        if (w.me.alive) ww2MidwayPilot(w, w.me, st, DT);
        ww2MissionStep(w, DT, false); n++;
        for (const e of w.events) if (e.text.indexOf('급강하 지점') >= 0) { cues++; cueT = mw.t; }
        w.events.length = 0;
      }
      const pb = mw.bombs.find((b) => b.role === 'player'), tb = mw.bombs.find((b) => b.role === 'tail');
      ok(cues === 1 && cueT >= 20 && cueT <= 40, 'one dive point call 20-40 s after the take-over: ' + cues + ' ' + cueT);
      ok(pb && tb && tb.releaseT > pb.releaseT, 'number 3 releases after the player (late ' + late + ' m) ' + json([pb && pb.releaseT, tb && tb.releaseT]));
    }
  }
  {   // 1번기는 플레이어 조작과 무관하다: 같은 시드에서 플레이어가 가만히 있어도 똑같이 내려가 같은 자리에서 투하한다
    const a = newW(8), b = newW(8);
    run(a, passive, 75);   // 임무가 끝나기 전의 같은 시각에 견준다
    let st = null;
    run(b, (x) => { if (!st) st = ww2MidwayPlayerPilot(x); ww2MidwayPilot(x, x.me, st, DT); }, 75);
    const la = a.midway.bombs.find((x) => x.role === 'lead'), lb = b.midway.bombs.find((x) => x.role === 'lead');
    ok(la && lb && la.releaseT === lb.releaseT && V.dist(la.owner.pos, lb.owner.pos) < 1e-6, 'number 1 flies the same dive whatever the player does');
  }
  {   // 빗나감 → 생존
    const w = newW(9);
    run(w, autoCtl({ x: 45 }));
    const r = w.result;
    ok(r.playerBomb.released && !r.playerBomb.hit && r.playerBomb.missM > 5 && r.akagi === 'survived' && r.grade === '패배' && w.over.indexOf('생존') >= 0, 'a miss leaves Akagi afloat: ' + json(r.playerBomb) + ' ' + w.over);
    ok(w.midway.akagi.fire === 0 && w.midway.akagi.hits.length === 0, 'a miss does not set Akagi on fire');
  }
  {   // 대공포: 폭연 · 예광이 생기고, 형식이 midway_scene 과 맞다
    const w = newW(10);
    let heavy = 0, light = 0;
    run(w, (x) => { if (!x.__st) x.__st = ww2MidwayPlayerPilot(x); ww2MidwayPilot(x, x.me, x.__st, DT); for (const f of x.midway.flak) { if (f.t === 0) { if (f.kind === 'heavy') heavy++; else light++; } } });
    ok(heavy > 20 && light > 20 && w.midway.flak.every((f) => f.pos.every(Number.isFinite) && (f.kind === 'heavy' || (f.kind === 'light' && f.from))), 'flak bursts and tracers ' + heavy + ' ' + light);
    res.flakHits = w.result.flakHits;
  }
  // 플레이어 폭탄 분산이 AI 보다 작다
  // ---- 교차 검증에서 찾은 결함과 보정 세기의 회귀 검사 ----
  {   // 보정 세기: 갑판 밖 약 2.5m 까지만 살린다 (옆 · 함수 · 함미 끝 모두), 상한 5m 이하
    ok(C.assist.max <= 5 && C.assist.gain <= 0.2, 'assist stays weak ' + json(C.assist));
    const w = newW(3), ak = w.midway.akagi, F = [Math.sin(ak.heading), 0, Math.cos(ak.heading)];
    const pos = V.add(ww2MidwayToWorld(ak, 0, -200, 0), [0, 600, 0]);
    const assisted = (lx, lz) => {
      const v = [F[0] * 45, -125, F[2] * 45], deck = Object.assign(ww2MwShipCopy(ak), { halfW: Infinity, halfL: Infinity });
      for (let k = 0; k < 6; k++) {
        const pr = ww2MidwayPredictBomb(w, pos, v, deck), tw = ww2MidwayToWorld(pr.ship, lx, lz, 0);
        v[0] += (tw[0] - pr.point[0]) / pr.tof; v[2] += (tw[2] - pr.point[2]) / pr.tof;
      }
      const a = ww2MidwayAssist(w, pos, v), d = (l) => Math.hypot(Math.max(0, Math.abs(l[0]) - ak.halfW), Math.max(0, Math.abs(l[1]) - ak.halfL));
      return { shift: a.shift, miss: d(a.after) };
    };
    ok(assisted(ak.halfW + 2, 0).miss === 0, 'a bomb 2 m off the side is saved');
    ok(assisted(ak.halfW + 4.5, 0).miss > 0 && assisted(-ak.halfW - 4.5, 40).miss > 0, 'a bomb 4.5 m off the side still misses');
    const bow = assisted(0, ak.halfL + 4.5);
    ok(bow.miss > 0, 'a bomb 4.5 m past the bow still misses (no long pull along the deck) ' + json(bow));
  }
  {   // 낮은 고도 탈출 실패 · 해면 충돌: 면역이 죽은 조종사를 되살리지 않는다
    const w = newW(11), me = w.me;
    me.pos[1] = WW2_CHUTE_ALT - 20; me.vel = [0, -10, 70];
    ok(ww2Bail(w) === false && !me.alive, 'bail below the chute altitude fails');
    ww2MissionStep(w, DT, false);
    ok(me.hp.pilot === 0 && me.immune === false, 'the immunity floor must not revive a dead pilot ' + me.hp.pilot);
  }
  {   // 제한 시간 뒤(결과 단계)에는 플레이어가 투하할 수 없다
    const w = newW(12);
    w.midway.pilots[2].hold = () => true;
    w.midway.t = C.timeLimit - DT / 2;
    ww2MissionStep(w, DT, false);
    ok(w.midway.phase === 'aftermath' && ww2MidwayRelease(w, w.me) === null && w.me.ordnance && !w.midway.playerBomb.released, 'no release after the time limit');
  }
  {   // 낮고 평평한 탄도가 선체를 통과하지 않는다
    const w = newW(3), ak = ww2MwShipCopy(w.midway.akagi);
    ak.heading = 0.4;
    let r = null, p0 = ww2MidwayToWorld(ak, 40, 0, 12);
    for (let x = 39; x > -60 && !r; x--) { const p1 = ww2MidwayToWorld(ak, x, 0, 12 - (40 - x) * 0.05); r = ww2MwBombCross(p0, p1, ak); p0 = p1; }
    ok(r && r.deck && r.side && r.local[0] > ak.halfW - 1.5 && r.point[1] > 0, 'a flat bomb hits the hull side ' + json(r && r.local));
  }
  ok(C.dispersion.player < C.dispersion.ai, 'player dispersion below the AI');
  // 함선 충돌: 면역 중에도 추락하고, 잔해는 배를 따라간다. 갑판 위를 스치면 살고 함교에 닿으면 죽는다
  {
    const w = newW(5), mw = w.midway, ak = mw.akagi, me = w.me, lead = mw.wing[0];
    const put = (p, lx, lz, y) => { p.pos = ww2MidwayToWorld(ak, lx, lz, y); p.vel = ww2MidwayToWorld({ pos: [0, 0, 0], heading: ak.heading }, 0, 90, 0); p.B = { f: [Math.sin(ak.heading), 0, Math.cos(ak.heading)], u: [0, 1, 0], r: [Math.cos(ak.heading), 0, -Math.sin(ak.heading)] }; };
    put(me, 0, 0, ak.deckY + 3); ww2MwShipHit(w, me, me.pos.slice());
    ok(me.alive && !mw.shipHits, 'flying just above the deck is not a collision');
    put(me, -11, 20, ak.deckY + 10); ww2MwShipHit(w, me, me.pos.slice());
    ok(!me.alive && me.deadBy === '함선 충돌', 'the island is solid');
    const w2 = newW(5), m2 = w2.midway, k2 = m2.akagi, p2 = w2.me;
    p2.pos = ww2MidwayToWorld(k2, k2.halfW + 3, 0, 8); p2.vel = [-Math.cos(k2.heading) * 90, 0, Math.sin(k2.heading) * 90];
    p2.B = { f: V.norm(p2.vel), u: [0, 1, 0], r: V.cross([0, 1, 0], V.norm(p2.vel)) };
    ok(p2.immune === true, 'the player starts immune');
    for (let i = 0; i < 20 && p2.alive; i++) ww2MissionStep(w2, DT, false);
    ok(!p2.alive && !p2.immune && p2.hp.pilot === 0 && p2.deadBy === '함선 충돌' && p2.mwWreck && m2.shipHits.length === 1, 'hitting the hull kills even while immune');
    for (let i = 0; i < 60 * 20 && !w2.over; i++) ww2MissionStep(w2, DT, false);
    const loc = ww2MidwayLocal(k2, p2.pos);
    ok(w2.over && /함선 충돌/.test(w2.over) && Math.abs(loc[0]) <= k2.halfW + 0.1 && Math.abs(loc[1]) <= k2.halfL, 'the wreck rides with the ship and the result says why: ' + w2.over);
    put(lead, 0, 0, 5); ww2MwFly(w, lead, DT);
    ok(!lead.alive && lead.mwWreck, 'an AI wingman collides too');
  }
  return { res, fails };
}
function runMidwayCheck() {
  const ctx = loadWw2();
  return new vm.Script('(' + midwayBody.toString() + ').call(this)', { filename: 'ww2_check_midway' }).runInContext(ctx);
}

// ===== 미드웨이 1부 (VT-3 TBD 뇌격, midway.js 의 WW2_MIDWAY1) =====
// midwayBody 와 같이 VM 안에서 돈다. 여러 조종(무입력 · 저공 직진 · 도주 · 상승 · 선회) x 20시드로 전멸 보장과 phase 순서를 본다
function midway1Body() {
  const res = {}, fails = [];
  const ok = (c, m) => { if (!c) fails.push('midway part 1: ' + m); };
  const DT = 1 / 60, C = WW2_MIDWAY1, json = (x) => JSON.stringify(x);
  const ORDER = ['tbd', 'tbd_dead', 'tbd_last', 'tbd_after', 'card', 'sbd'];
  const END_T = C.limit + C.n * C.killEvery + 40 + C.afterT + C.cardT;   // 안전장치가 다 떨어뜨리고 추락 · 자막까지 끝나는 상한 (s)
  const bankTo = (p, deg) => {   // 날개 수평 자세에서 deg 만큼 굴린 기저
    const f = V.norm([p.B.f[0], 0, p.B.f[2]]), r0 = V.cross([0, 1, 0], f), u0 = [0, 1, 0], a = deg * D2R;
    p.B.f = f; p.B.r = V.add(V.mul(r0, Math.cos(a)), V.mul(u0, -Math.sin(a))); p.B.u = V.cross(p.B.f, p.B.r);
  };
  // 1부를 끝까지 돌린다. style 은 ww2MidwayTbdAutopilot 의 조종. 기록: phase 전이 시각, 게이지 단조성, 자리 바뀜, 추락 시간
  const runPart1 = (seed, style) => {
    const w = ww2NewMission({ mode: 'midway' }, seed), mw = w.midway, me0 = w.me, st = ww2MidwayTbdAutopilot(w, style);
    const log = { seed, style, phases: [['tbd', 0]], hzUp: 0, hzMin: 1e9, hzMax: -1e9, seat: 0, n: 0, lastAtEntry: null, zeroMinClean: 1e9 };
    let ph = mw.phase, hz = mw.highZero;
    while (mw.part === 1 && log.n < 60 * (END_T + 30)) {
      if (me0.alive && !w.playerOut) ww2MidwayTbdFly(w, me0, st, DT);
      ww2MissionStep(w, DT, false); w.events.length = 0; log.n++;
      if (mw.part === 1 && w.me !== me0) log.seat++;
      if (mw.highZero > hz + 1e-12) log.hzUp++;
      hz = mw.highZero; log.hzMin = Math.min(log.hzMin, hz); log.hzMax = Math.max(log.hzMax, hz);
      if (mw.phase !== ph) {
        ph = mw.phase; log.phases.push([ph, +(w.t - (mw.t0 || 0)).toFixed(3)]);
        if (ph === 'tbd_last' && mw.lastPlane) log.lastAtEntry = { y: mw.lastPlane.pos[1], impacted: mw.lastPlane.mwImpactT != null };
      }
      if (mw.part === 1) for (const z of mw.zeros) if (z.alive && !z.damaged) log.zeroMinClean = Math.min(log.zeroMinClean, z.pos[1]);
    }
    log.t = w.t; log.w = w; log.me0 = me0;
    return log;
  };

  // ---- 등록 · 시작 ----
  ok([typeof ww2MidwayStartTorpedo, typeof ww2MidwayDropCheck, typeof ww2MidwayDropTorpedo, typeof ww2MidwayTbdAutopilot, typeof ww2MidwayTbdFly, typeof ww2MidwayHighZero].every((k) => k === 'function'), 'public functions');
  {
    const w = ww2NewMission({ mode: 'midway' }, 1), mw = w.midway, me = w.me, H = mw.hiryu;
    ok(mw.part === 1 && mw.phase === 'tbd' && mw.t === 0 && !w.over && !w.playerOut, 'the default sortie starts part 1 in phase tbd');
    ok(ww2NewMission({ mode: 'midway', midwayPart: 2 }, 1).midway.phase === 'sbd', 'midwayPart 2 starts part 2');
    ok(mw.vt3.length === 12 && mw.vt3.every((p) => p.key === 'tbd1' && p.side === 'raf' && p.ordnance && p.alive && p.pos[1] <= 30 && p.pos[1] > 20), 'VT-3: twelve loaded TBDs low over the sea');
    ok(w.planes.filter((p) => p.isPlayer).length === 1 && me === mw.vt3[C.playerIdx] && me.isPlayer && mw.pilots1[C.playerIdx] === null && mw.pilots1.filter(Boolean).length === 11, 'the player is number 6 of VT-3');
    ok(H && H.name === 'hiryu' && ['kind', 'name', 'pos', 'heading', 'speed', 'deckY', 'halfW', 'halfL', 'hits', 'fire', 'sinkT'].every((k) => H[k] !== undefined) && H.speed > 10 && H.turn, 'Hiryu follows the common ship format, under way');
    ok(mw.ships.every((s) => s.turn && mw.ships.every((o) => o === s || o.turn !== s.turn)), 'ships do not share turn objects');
    const d = Math.hypot(me.pos[0] - H.pos[0], me.pos[2] - H.pos[2]);
    ok(d > C.zone.far + 3000 && d < 9000, 'VT-3 starts several km out: ' + d.toFixed(0));
    ok(mw.highZero === 24 && ww2MidwayHighZero(mw) === 24 && mw.zeros.length === C.initZeros && mw.zeros.every((z) => z.key === 'a6m2' && z.side === 'lw' && z.aiFloor === C.zero.floor && z.aiVne === C.zero.vne && z.pos[1] > 500), 'gauge 24 and the first Zeros already down');
    ok(w.planes.filter((p) => p.side === 'lw').every((p) => p.mwZero) && !w.planes.some((p) => p.spec.bomber), 'only Zeros on the enemy side, no bombers');
  }
  // ---- ai.js 게이트: 필드가 없는 기체는 그대로 ----
  {
    const a = ww2NewPlane('a6m2', [0, 30, 0], 0, 110), b = ww2NewPlane('a6m2', [0, 30, 0], 0, 110);
    b.aiFloor = C.zero.floor;
    ok(ww2RecoverAlt(a) === 250 && ww2RecoverAlt(b) === C.zero.floor, 'recover floor only with aiFloor ' + ww2RecoverAlt(a) + ' ' + ww2RecoverAlt(b));
    a.vel[1] = -10; b.vel[1] = -10;
    ok(ww2RecoverAlt(a) >= 300 && ww2RecoverAlt(b) < 60, 'recover margin ' + ww2RecoverAlt(a).toFixed(0) + ' ' + ww2RecoverAlt(b).toFixed(0));
    // VNE: 급강하 한도를 넘으면 출력을 뺀다 (필드가 없으면 그대로 전개)
    const dive = (vne) => {
      const w = ww2NewWorld(3), z = ww2NewPlane('a6m2', [0, 1500, 0], 0, 150), foe = ww2NewPlane('tbd1', [0, 30, 1800], 0, 50);
      z.aiFloor = C.zero.floor; if (vne) z.aiVne = vne; z.skill = 'regular';
      const d = V.norm([0, -0.3, 1]); z.B = { r: [1, 0, 0], u: V.cross(d, [1, 0, 0]), f: d.slice() }; z.vel = V.mul(d, 150);
      ww2AiStep(w, z, foe, DT);
      return z.throttle;
    };
    ok(dive(C.zero.vne) <= 0.25 && dive(0) === 1, 'over VNE the Zero throttles back ' + dive(C.zero.vne) + ' ' + dive(0));
  }
  // ---- 투하 한계 경계 ----
  {
    const w = ww2NewMission({ mode: 'midway' }, 2), me = w.me, D = me.spec.ordnance.drop;
    const set = (alt, kmh, bank) => { me.pos[1] = alt; me.ias = kmh / 3.6; bankTo(me, bank); return ww2MidwayDropCheck(w, me); };
    for (const [alt, kmh, bank, good] of [[D.maxAltM, 180, 0, true], [D.maxAltM + 0.01, 180, 0, false], [D.minAltM, 180, 0, true], [D.minAltM - 0.01, 180, 0, false],
      [10, D.maxIasKmh - 0.001, 0, true], [10, D.maxIasKmh + 0.1, 0, false], [10, 180, D.maxBankDeg - 0.01, true], [10, 180, -(D.maxBankDeg - 0.01), true], [10, 180, D.maxBankDeg + 0.1, false], [10, 180, -(D.maxBankDeg + 0.1), false]]) {
      const c = set(alt, kmh, bank);
      ok(c.ok === good && (good ? c.reason === null : typeof c.reason === 'string'), `drop limit ${alt}m ${kmh}km/h ${bank}deg must be ${good ? 'ok' : 'out'}: ` + json(c));
    }
    ok(D.maxAltM === 15 && D.maxIasKmh === 204, 'the Mk 13 limits are the data.js values');
    const over = set(D.maxAltM + 0.3, 180, 0).reason, fast = set(10, D.maxIasKmh + 0.4, 0).reason;
    ok(/고도 16m, 15m/.test(over) && /205km\/h, 204km\/h/.test(fast), 'a value just over the limit is not printed as the limit itself: ' + over + ' | ' + fast);
  }
  // ---- 전이 경계: 플레이어가 마지막 생존자 · 전원이 같은 틱에 추락 · 최대 프레임(0.05) ----
  for (const kind of ['playerLast', 'sameTick']) {
    const w = ww2NewMission({ mode: 'midway' }, 11), mw = w.midway, me = w.me, order = [mw.phase];
    for (const p of mw.vt3) if (kind === 'sameTick' || p !== me) ww2Kill(p, '검사');
    for (let i = 0; i < 20 * 200 && mw.part === 1; i++) {
      if (kind === 'playerLast' && i < 40) me.hp.pilot = 5;
      if (kind === 'playerLast' && i === 40) ww2Kill(me, '검사');
      ww2MissionStep(w, 0.05, false);
      if (mw.phase !== order[order.length - 1]) order.push(mw.phase);
    }
    ok(json(order) === json(ORDER) && mw.part1 && mw.part1.vt3Lost === 12 && (kind !== 'playerLast' || mw.lastPlane === me) && mw.lastPlane && w.me !== me && w.playerOut === null, kind + ': part 2 follows ' + json(order));
  }
  // ---- 어뢰: 정상 투하는 달리고, 한계 밖은 부서져 가라앉고, 배에 닿아도 터지지 않는다 ----
  {
    const w = ww2NewMission({ mode: 'midway' }, 3), mw = w.midway, me = w.me, H = mw.hiryu;
    // 히류 정횡 900m, 10m, 180km/h, 수평: 배를 향해 똑바로
    const place = (p, lx) => {
      const pos = ww2MidwayToWorld(H, lx, 0, 10), dir = V.norm([H.pos[0] - pos[0], 0, H.pos[2] - pos[2]]);
      p.pos = pos; p.vel = V.mul(dir, 50); p.B = { f: dir.slice(), r: V.cross([0, 1, 0], dir), u: [0, 1, 0] }; p.ias = 50;
    };
    place(me, 900);
    const hz0 = mw.highZero;
    const tp = ww2MidwayDropTorpedo(w, me);
    ok(tp && tp.ok && !me.ordnance && mw.playerDrop && mw.playerDrop.ok && mw.playerDrop.inZone && ww2MidwayDropTorpedo(w, me) === null, 'a good drop in the zone: ' + json(mw.playerDrop));
    ok(hz0 - mw.highZero >= C.drain.dropBonus - 1e-9 && mw.dropBonus === C.drain.dropBonus, 'a good drop at the drop point takes ' + C.drain.dropBonus + ' Zeros off the gauge');
    ok(w.events.some((e) => /어뢰 투하!/.test(e.text)), 'radio on the drop');
    // 배만 움직이며 어뢰를 본다 (AI · Zero 는 멈춘 채로)
    const stepTorp = (sec) => { for (let i = 0; i < 60 * sec; i++) { for (const s of mw.ships) ww2MwShipSub(s, w.t, DT); w.t += DT; ww2MwStepTorpedoes(w, DT); } };
    stepTorp(1.5);
    ok(tp.running && !tp.broken && Math.abs(V.len(tp.vel) - C.torpedo.speed) < 0.01, 'the torpedo runs at 33.5 kt after entry');
    ok(w.events.some((e) => /정상 항주/.test(e.text)), 'radio on a good entry');
    // 똑바로 배 가운데를 겨눈 어뢰: 닿아도 불발
    for (const s of mw.ships) { s.speed = 0; s.turn = null; }   // 배를 세우고 가운데를 똑바로 겨눈다
    const from = ww2MidwayToWorld(H, -700, 0, 0), dir = V.norm([H.pos[0] - from[0], 0, H.pos[2] - from[2]]);
    const t2 = { pos: [from[0], 0, from[2]], vel: V.mul(dir, C.torpedo.speed), age: 0, running: true, entryAge: 5, ok: true, broken: false, dud: false, owner: mw.vt3[0], player: false, minD: Infinity };
    mw.torpedoes.push(t2);
    stepTorp(70);
    ok(t2.dud && mw.duds >= 1 && H.hits.length === 0 && H.fire === 0 && H.sinkT === 0 && mw.ships.every((s) => s.hits.length === 0), 'a torpedo that reaches a hull is a dud and never hits ' + json({ dud: t2.dud, duds: mw.duds }));
    ok(!mw.torpedoes.includes(t2), 'the dud sinks and is removed');
    // 한계 밖: 고도 28m 투하 → 부서져 가라앉음
    const w2 = ww2NewMission({ mode: 'midway' }, 4), b = ww2MidwayDropTorpedo(w2, w2.me);
    ok(b && !b.ok && /높다/.test(b.reason) && w2.midway.playerDrop && !w2.midway.playerDrop.ok && w2.midway.highZero === 24, 'a high drop is out of limits and earns nothing');
    for (let i = 0; i < 60 * 6; i++) { w2.t += DT; ww2MwStepTorpedoes(w2, DT); }
    ok(b.broken && !w2.midway.torpedoes.includes(b) && w2.events.some((e) => /어뢰 파손/.test(e.text)), 'out of limits: the torpedo breaks up with a radio call and sinks');
    // ww2MidwayRelease(L 키)가 1부에서는 어뢰로 간다
    const w3 = ww2NewMission({ mode: 'midway' }, 5);
    ok(ww2MidwayRelease(w3, w3.me) && w3.midway.torpedoes.length === 1 && w3.midway.bombs.length === 0, 'L drops the torpedo in part 1');
  }
  // ---- 전멸 보장 · phase 순서 · 자리 바뀜 없음 · 2부 전이 (5 조종 x 4시드 = 20시드) ----
  const styles = ['none', 'straight', 'flee', 'climb', 'circle'], runs = [];
  let seed = 100;
  for (const style of styles) for (let k = 0; k < 4; k++) runs.push(runPart1(++seed, style));
  let cleanCrash = 0;
  const surv = {}, hzEnd = {};
  for (const r of runs) {
    const w = r.w, mw = w.midway, tag = r.style + ' seed ' + r.seed, p1 = mw.part1;
    const order = r.phases.map((x) => x[0]);
    ok(json(order) === json(ORDER), tag + ': phase order ' + json(r.phases));
    ok(mw.part === 2 && mw.phase === 'sbd' && w.me.key === 'sbd3' && w.me !== r.me0 && w.planes.length === 3 && mw.immune, tag + ': part 2 starts after part 1');
    ok(p1 && p1.durationT <= END_T && r.phases[r.phases.length - 1][1] <= END_T + 5, tag + ': part 1 ends in time ' + (p1 && p1.durationT.toFixed(1)));
    ok(r.seat === 0, tag + ': no takeover in part 1');
    ok(p1.vt3Lost === 12 && mw.vt3.every((p) => !p.alive) && mw.lastPlane.mwImpactT != null, tag + ': VT-3 wiped out');
    ok(r.hzUp === 0 && r.hzMin >= 0 && r.hzMax <= 24 && p1.highZero >= 0 && p1.highZero <= 24, tag + ': gauge only goes down within 0..24 ' + json([r.hzUp, r.hzMin, r.hzMax]));
    ok(p1.torpedoHits === 0 && mw.vt3.length === 12, tag + ': no torpedo hits');
    const ph = Object.fromEntries(r.phases.map((x) => [x[0], x[1]]));
    ok(ph.tbd_after - ph.tbd_last >= 0 && ph.card - ph.tbd_after >= C.afterT - 0.02 && ph.card - ph.tbd_after <= C.afterT + 0.05 && ph.sbd - ph.card >= C.cardT - 0.02, tag + ': tbd_after 2 s, card then part 2 ' + json(r.phases));
    ok(mw.lastPlane && p1.lastImpactT >= p1.lastShotT && r.lastAtEntry && (r.lastAtEntry.impacted || r.lastAtEntry.y < C.lastAlt), tag + ': tbd_last starts just before the last plane hits the water ' + json(r.lastAtEntry));
    // 격추된 TBD 는 바로 사라지지 않는다: 15m 위에서 격추된 기체는 1.2초 넘게 떨어진다
    for (const p of mw.vt3) if (p.mwFall && p.mwImpactT - p.mwDeadT < 1.2 && p.mwFall.y0 > 15) ok(false, tag + ': a shot-down TBD vanished too fast ' + (p.mwImpactT - p.mwDeadT).toFixed(2));
    ok(p1.playerSurvT != null && p1.playerSurvT > 0, tag + ': player survival time recorded');
    cleanCrash += p1.zeroCrash;
    (surv[r.style] = surv[r.style] || []).push(+p1.playerSurvT.toFixed(1));
    (hzEnd[r.style] = hzEnd[r.style] || []).push(p1.highZero);
    const rr = ww2MidwayResult(w);
    ok(rr.part1 === mw.part1 && rr.part === 2 && rr.akagi === 'survived', tag + ': the result carries the part 1 record');
  }
  ok(cleanCrash <= 2, 'Zeros must not fly into the sea: ' + cleanCrash + ' undamaged crashes in 20 runs');
  const avg = (xs) => xs.reduce((a, b) => a + b, 0) / xs.length;
  ok(avg(hzEnd.straight) < avg(hzEnd.none) - 2, 'holding the course empties the sky faster than doing nothing ' + json(hzEnd));
  res.survival = surv; res.highZeroEnd = hzEnd; res.zeroCleanCrash = cleanCrash; res.runT = runs.map((r) => +r.w.midway.part1.durationT.toFixed(0));
  return { res, fails };
}
// vm 컨텍스트는 전역 접근이 느려 20판(약 5천 초의 모의)이 2분 넘게 걸린다. ww2_sim.cjs 처럼 같은 파일 목록을 함수 하나로 묶어 돌린다 (전역을 더럽히지 않는다)
function runMidway1Check() {
  const src = FILES.map((f) => fs.readFileSync(path.join(GAME, f), 'utf8')).join('\n;\n');
  return new Function(src + '\n;return (' + midway1Body.toString() + ')();')();
}

// 미드웨이 화면: 격납고 → 출격 → J · L → 결과 → 재시도 · 탈출 · 격납고. ww2Pacific 만 저장하고 영국 본토 항공전 저장은 건드리지 않는다
function runMidwayScreenCheck() {
  const fails = [];
  const ok = (c, m) => { if (!c) fails.push('midway screen: ' + m); };
  const frames = (s, n) => { for (let i = 0; i < n; i++) { s.G.step(1 / 60); if (i % 30 === 0) s.G.render(); } };
  const texts = (s) => { const seen = []; s.g2d.fillText = (t) => seen.push(String(t)); try { s.G.render(); } finally { delete s.g2d.fillText; } return seen; };
  const bad = (seen, label) => { const b = seen.filter((t) => /undefined|NaN|\[object/.test(t)); ok(!b.length, label + ': bad text ' + b.slice(0, 3).join(' | ')); };
  const store = makeStorage();
  const s = makeScreen(fails, store);
  s.click('mode:midway');
  ok(s.G.S.opts.mode === 'midway', 'the MIDWAY tab selects midway');
  s.G.render();
  ok(!s.G.S.hits.some((h) => /^plane:|^belt:/.test(h.act)), 'no plane or belt buttons for midway: ' + s.G.S.hits.map((h) => h.act).join());
  const hangar = texts(s);
  bad(hangar, 'hangar');
  ok(hangar.some((t) => t.indexOf('SBD-3') >= 0) && hangar.some((t) => t.indexOf('아카기') >= 0), 'the hangar shows the SBD and Akagi');
  ok(hangar.some((t) => t.indexOf('TBD-1') >= 0) && hangar.some((t) => t.indexOf('히류') >= 0) && hangar.some((t) => /1부/.test(t)), 'the hangar briefs part 1 (TBD, Hiryu)');
  s.G.act('plane:hurricane1');
  s.click('launch');
  let W = s.G.world;
  const cam = () => vm.runInContext('CAM.pos[1]', s.sandbox);
  const V3n = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };   // 화면 VM 의 V 는 여기서 못 쓴다
  // ---- 1부: TBD 로 출격, HUD, 저공 카메라, 일시정지 재시도는 1부부터, 어뢰 ----
  ok(W && W.mode === 'midway' && W.midway.part === 1 && W.midway.phase === 'tbd' && W.me.key === 'tbd1' && s.G.S.opts.midwayPart === undefined, 'launch starts part 1 with the TBD');
  if (!W) return fails;
  frames(s, 60);
  const hud1 = texts(s);
  bad(hud1, 'part 1 HUD');
  ok(hud1.some((t) => /고공 Zero \d+ \/ 24/.test(t)) && hud1.some((t) => /VT-3 생존 \d+\/12/.test(t)) && hud1.some((t) => /투하 (가능|불가)/.test(t)) && hud1.some((t) => /^히류 /.test(t)), 'part 1 HUD: gauge, VT-3 count, drop limits, Hiryu mark ' + hud1.filter((t) => /Zero|VT-3|투하|히류/.test(t)).slice(0, 6).join(' | '));
  ok(!hud1.some((t) => /아카기|DIVE BRK/.test(t)), 'no part 2 text in part 1');
  {   // 1부에서는 구름을 걷지 않는다
    const real = s.sandbox.ww2DrawSea, opts = [];
    s.sandbox.ww2DrawSea = function (c, t, o) { opts.push(o); return real.apply(this, arguments); };
    try { s.G.render(); } finally { s.sandbox.ww2DrawSea = real; }
    ok(opts.length === 1 && opts[0] === undefined, 'part 1 draws the sea with no cloud-clear option ' + JSON.stringify(opts[0]));
  }
  W.me.pos[1] = 4; W.me.B.f = V3n([W.me.B.f[0], 0.6, W.me.B.f[2]]); s.G.render();   // 기수를 든 채 4m: 체이스 카메라가 수면 아래로 갈 자세
  ok(cam() >= 2.5, 'the chase camera stays above the sea ' + cam());
  s.key('KeyC'); s.G.render(); ok(cam() >= 2.5, 'the cockpit camera stays above the sea ' + cam()); s.key('KeyC');
  ok(s.G.S.msgs.length && s.G.S.msgs.every((m) => m.speaker === 'TORPEDO THREE'), 'part 1 radio is VT-3');
  s.key('KeyJ');
  ok(!W.me.diveBrake, 'J does nothing on the TBD');
  s.key('KeyP');
  const pause1 = texts(s);
  ok(pause1.some((t) => /1부\(뇌격\)부터 다시/.test(t)) && s.G.S.hits.some((h) => h.act === 'restart'), 'pause in part 1 offers a part 1 restart');
  s.click('restart');
  ok(s.G.world !== W && s.G.world.midway.part === 1 && s.G.world.midway.phase === 'tbd' && s.G.S.opts.midwayPart === undefined, 'restart during part 1 starts part 1 again');
  W = s.G.world;
  frames(s, 30);
  s.key('KeyL');   // 고도 약 28m: 한계 밖이라 부서진다
  ok(!W.me.ordnance && W.midway.torpedoes.length === 1 && W.midway.playerDrop && !W.midway.playerDrop.ok, 'L above 15 m drops a torpedo that will break');
  frames(s, 30);
  s.key('KeyL');
  ok(W.midway.torpedoes.filter((t) => t.player).length <= 1 && s.G.S.msgs.some((m) => /어뢰/.test(m.text)), 'a second L does nothing, the radio talks about the torpedo');
  frames(s, 360);
  ok(!W.midway.torpedoes.some((t) => t.player) && W.midway.playerDrop.ok === false, 'the broken torpedo sinks');
  // 끝까지: 플레이어가 손을 놓아도 1부가 끝나 2부가 같은 화면에서 이어진다 (옮겨 타지 않는다)
  const seen = [W.midway.phase], me1 = W.me;
  let n1 = 0, seatMoved = false, introRadio = '';
  while (W.midway.phase !== 'sbd' && n1++ < 60 * 400) {
    if (W.midway.phase === 'intro' && seen[seen.length - 2] === 'card' && !introRadio) introRadio = s.G.S.msgs.map((m) => m.text).join(' | ');
    if (W.midway.phase === 'card') s.G.S.msgs.push({ speaker: 'X', text: 'STALE PART 1', ttl: 60 });   // 전이 때 밀려 있던 무전
    s.G.step(1 / 60);
    if (n1 % 30 === 0) { s.G.render(); if (n1 % 600 === 0) bad(texts(s), 'part 1 after the player is down'); }
    if (W.midway.phase !== seen[seen.length - 1]) seen.push(W.midway.phase);
    if (W.midway.part === 1 && (W.me !== me1 || s.G.S.me !== me1)) seatMoved = true;
  }
  ok(JSON.stringify(seen) === JSON.stringify(['tbd', 'tbd_dead', 'tbd_last', 'tbd_after', 'card', 'intro', 'sbd']) && !seatMoved, 'part 1 phases on screen, no takeover ' + JSON.stringify(seen));
  ok(W.midway.part === 2 && W.midway.phase === 'sbd' && W.me.key === 'sbd3' && s.G.S.me === W.me && s.G.S.tgt === null && W.midway.part1 && W.midway.part1.vt3Lost === 12, 'part 2 follows part 1 on the same screen');
  ok(/^[^|]*10:22/.test(introRadio) && !/STALE|VT-3/.test(introRadio) && !s.G.S.msgs.some((m) => /STALE|VT-3/.test(m.text)) && s.G.S.msgs.length, 'part 2 starts with its own radio: ' + introRadio);
  frames(s, 60);
  bad(texts(s), 'flight HUD');
  s.key('KeyJ');
  ok(W.me.diveBrake === true, 'J deploys the dive brake');
  frames(s, 240);
  ok(W.me.diveBrakeExt === 1, 'the brake opens fully');
  {   // 2부 조종 중 아카기를 가리는 구름 걷기: 그리는 쪽이 표적을 넘기고, 원뿔 안 구름만 연속으로 옅어지며, 1부 · 연출은 그대로
    const real = s.sandbox.ww2DrawSea, opts = [];
    s.sandbox.ww2DrawSea = function (c, t, o) { opts.push(o); return real.apply(this, arguments); };
    try { s.G.render(); } finally { s.sandbox.ww2DrawSea = real; }
    const ak = W.midway.ships.find((x) => x.name === 'akagi');
    ok(opts.length === 1 && opts[0] && opts[0].clear && opts[0].clear.k === 1 && Math.abs(opts[0].clear.pos[0] - ak.pos[0]) < 1e-6 && Math.abs(opts[0].clear.pos[2] - ak.pos[2]) < 1e-6, 'part 2 flight passes the Akagi to the sea as the cloud-clear target ' + JSON.stringify(opts[0]));
    const u = vm.runInContext('(' + function () {
      const sv = CAM.pos.slice(), out = {};
      CAM.pos[0] = 0; CAM.pos[1] = 3400; CAM.pos[2] = 0;
      const cl = _mwClearCone({ pos: [0, 17, 3400], k: 1 }), half = _mwClearCone({ pos: [0, 17, 3400], k: 0.5 });
      const mk = (x, y, z) => ({ x, y, z, r: 500, flat: 0.5 });
      out.none = _mwClearCone({ pos: [0, 17, 3400], k: 0 }) === null && _mwClearCone(null) === null;
      out.onLine = _mwClearMul(mk(0, 1708, 1700), cl);
      out.half = _mwClearMul(mk(0, 1708, 1700), half);
      out.off = _mwClearMul(mk(2600, 1708, 1700), cl);
      out.behind = _mwClearMul(mk(0, 0, 5200), cl);
      out.farOnLine = _mwClearMul(mk(0, 40, 3300), cl);   // 표적 바로 앞(카메라에서 멀다): 원뿔 안이면 걷힌다
      let prev = _mwClearMul(mk(0, 1708, 1700), cl), maxStep = 0, mono = true;
      for (let x = 25; x <= 3000; x += 25) { const m = _mwClearMul(mk(x, 1708, 1700), cl); maxStep = Math.max(maxStep, Math.abs(m - prev)); if (m < prev - 1e-9) mono = false; prev = m; }
      out.maxStep = maxStep; out.mono = mono; out.edge = prev;
      CAM.pos[0] = sv[0]; CAM.pos[1] = sv[1]; CAM.pos[2] = sv[2];
      return out;
    }.toString() + ')()', s.sandbox);
    ok(u.none && u.onLine < 0.02 && Math.abs(u.half - 0.5) < 0.02 && u.off > 0.99 && u.behind > 0.99 && u.farOnLine < 0.3, 'cloud clear multiplier: ' + JSON.stringify(u));
    ok(u.mono && u.maxStep < 0.15 && u.edge > 0.99, 'cloud clear fades smoothly with angle (no pop): ' + JSON.stringify(u));
  }
  s.key('KeyT'); s.key('KeyC', { shiftKey: true }); s.G.render();
  ok(s.G.S.tgt === null, 'T with no enemy aircraft must stay empty');
  s.key('KeyC');   // 조종석
  ok(s.G.S.msgs.every((m) => m.speaker === 'BOMBING SIX'), 'part 2 radio is VB-6');
  s.fire('mousedown', { button: 2 }); s.G.render(); bad(texts(s), 'telescope'); ok(s.G.S.scope === true, 'the telescope flag hides the gun sight'); s.fire('mouseup', { button: 2 });
  s.G.render(); ok(s.G.S.scope === false, 'the gun sight returns without the telescope');
  const ahead = (d) => W.me.pos.map((x, i) => x + W.me.B.f[i] * d);   // 화면 VM 의 V 는 lexical 전역이라 여기서 쓸 수 없다
  W.midway.flak.push({ pos: ahead(300), t: 0.2, kind: 'heavy' }, { pos: ahead(200), t: 0.1, kind: 'light', from: W.midway.akagi.pos.slice() });
  W.midway.blasts.push({ pos: [ahead(800)[0], 0, ahead(800)[2]], y: 0, t0: W.t - 0.5, scale: 1.25, water: true }, { ship: W.midway.akagi, local: [0, 20], y: 17, t0: W.t - 1, scale: 1.3 });
  s.key('KeyC');   // 체이스
  s.G.render();
  s.key('KeyL');
  ok(!W.me.ordnance && W.midway.bombs.filter((b) => b.role === 'player').length === 1 && W.midway.playerBomb.released, 'L releases the bomb');
  frames(s, 30);
  s.key('KeyL');
  ok(W.midway.bombs.filter((b) => b.role === 'player').length === 1, 'a second L does nothing');
  s.key('KeyJ');
  let n = 0;
  while (!(W.over && W.overT > 2) && n++ < 60 * 90) s.G.step(1 / 60);
  s.G.render();
  ok(W.over && W.result && W.result.akagi === 'survived' && !W.result.playerBomb.hit, 'a bomb from 4,500 m misses and the result comes: ' + W.over);
  bad(texts(s), 'result screen');
  ok(store.data.ww2Pacific === JSON.stringify({ v: 1, akagi: 'survived' }) && !store.writes.ww2Campaign && !store.writes.ww2Pilots && !store.writes.ww2Belt, 'only ww2Pacific is saved: ' + JSON.stringify(store.writes));
  ok(s.G.S.hits.some((h) => h.act === 'restart1'), 'the result offers a restart from part 1');
  s.click('restart1');
  ok(s.G.world !== W && s.G.world.midway.part === 1 && s.G.S.opts.midwayPart === undefined, 'restart1 starts part 1');
  s.G.act('restart'); ok(s.G.world.midway.part === 1, 'restart in part 1 stays in part 1');
  s.G.S.opts.midwayPart = 2; s.G.act('launch'); ok(s.G.world.midway.part === 1, 'launch clears the part 2 flag');
  W = s.G.world; W.midway.part = 2; s.G.act('restart');
  ok(s.G.world && s.G.world !== W && s.G.world.mode === 'midway' && s.G.world.midway.phase === 'sbd' && s.G.S.opts.midwayPart === 2 && s.G.world.me.ordnance, 'retry starts again from part 2');
  // 탈출 → 결과
  s.key('Backspace'); s.key('Backspace');
  ok(s.G.world.playerOut === 'bailed', 'Backspace twice bails out');
  n = 0;
  while (!(s.G.world.over && s.G.world.overT > 2) && n++ < 60 * 60) { s.G.step(1 / 60); if (n % 60 === 0) s.G.render(); }
  ok(s.G.world.over && s.G.world.result.bailed, 'bailing out reaches the result screen');
  s.click('hangar');
  ok(s.G.world === null, 'back to the hangar');
  // 일시정지 메뉴
  s.click('mode:midway'); s.click('launch'); frames(s, 30);
  s.key('KeyP'); bad(texts(s), 'pause'); ok(s.G.S.hits.some((h) => h.act === 'restart'), 'pause has restart');
  s.key('Backspace');
  // 영국 본토 항공전 임무는 그대로
  s.click('mode:bob0710'); s.click('launch');
  ok(s.G.world && s.G.world.mode === 'bob0710' && !s.G.world.midway && s.G.S.opts.midwayPart === undefined, 'bob0710 still launches normally');
  frames(s, 60);
  s.key('KeyJ'); s.key('KeyL');
  ok(!s.G.world.me.diveBrake, 'J does nothing on a Spitfire');
  const leak = texts(s).filter((t) => /1,000lb|DIVE BRK|아카기|\[L\]|실린더/.test(t));
  ok(!leak.length && !s.G.world.bombs.some((b) => b.role), 'nothing of midway leaks into bob0710: ' + leak.join(' | '));
  ok(s.G.S.msgs.every((m) => m.speaker === 'SECTOR CONTROL'), 'bob radio is unchanged');
  s.key('KeyP'); s.key('Backspace');
  // 미드웨이로 돌아오면 새 상태이고, 일시정지 중에는 J · L 이 먹지 않는다
  s.click('mode:midway'); s.click('launch');
  const again = s.G.world;
  ok(again.mode === 'midway' && again.midway.part === 1 && again.midway.phase === 'tbd' && again.me.key === 'tbd1' && again.me.ordnance && again.midway.torpedoes.length === 0 && again.midway.t === 0 && again.midway.highZero === 24 && (!s.G.S.tgt || (s.G.S.tgt.mwZero && again.planes.includes(s.G.S.tgt))), 'midway after bob0710 starts clean in part 1');
  s.key('KeyP'); s.key('KeyJ'); s.key('KeyL');
  ok(again.me.ordnance && !again.me.diveBrake && again.midway.torpedoes.length === 0, 'J and L do nothing while paused');
  s.key('Backspace');
  // 1024x640: 어뢰 투하 한계 창은 가운데 아래로 올라오는 무전 창보다 위에 있어야 한다
  const s3 = makeScreen(fails, makeStorage());
  s3.sandbox.innerWidth = 1024; s3.sandbox.innerHeight = 640; s3.fire('resize', {});
  s3.G.act('mode:midway'); s3.G.act('launch'); frames(s3, 30);
  const at = [];
  s3.g2d.fillText = (t, x, y) => at.push([String(t), y]);
  try { s3.G.render(); } finally { delete s3.g2d.fillText; }
  const dropY = at.find((a) => /^투하 (가능|불가)/.test(a[0])), radioY = at.find((a) => /TORPEDO THREE/.test(a[0]));
  ok(dropY && radioY && dropY[1] + 40 < radioY[1] - 20, 'the drop limit box is not under the radio window at 1024x640: ' + JSON.stringify([dropY, radioY]));
  // 새로 띄우면 지난 결과를 읽는다
  const s2 = makeScreen(fails, store);
  ok(s2.G.S.pacific && s2.G.S.pacific.akagi === 'survived', 'ww2Pacific is read back');
  s2.click('mode:midway');
  ok(texts(s2).some((t) => t.indexOf('지난 출격: 아카기 생존') >= 0), 'the hangar shows the last Pacific result');
  return fails;
}

// 미드웨이 연출(cinema.js): 배속 · 카메라 대상 · 자막 순서 · 입력 차단 · 일시정지 · 전이 뒤 상태
function runMidwayCinemaCheck() {
  const fails = [];
  const ok = (c, m) => { if (!c) fails.push('midway cinema: ' + m); };
  const DT = 1 / 60;
  const start = () => { const s = makeScreen(fails); s.click('mode:midway'); s.click('launch'); return s; };
  const run = (s, cond, max) => { let n = 0; while (!cond(s.G.world) && n++ < max) s.G.step(DT); return cond(s.G.world); };
  const inPhase = (p) => (w) => w.midway.phase === p;
  const cam = (s) => vm.runInContext('CAM.pos.slice()', s.sandbox);
  const audio = (s) => vm.runInContext('ww2CinemaAudio()', s.sandbox);
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const texts = (s) => { const seen = []; s.g2d.fillText = (t) => seen.push(String(t)); try { s.G.render(); } finally { delete s.g2d.fillText; } return seen; };
  // world.t 가 실시간 1초(60프레임) 동안 늘어난 몫 / 1초
  const rate = (s, n) => { const t0 = s.G.world.t; for (let i = 0; i < n; i++) s.G.step(DT); return (s.G.world.t - t0) / (n * DT); };
  // 연출 중에 눌러도 아무 일이 없어야 하는 입력
  const blocked = (s, label) => {
    const W = s.G.world, me = W.me, before = [me.ordnance, me.diveBrake, me.throttle, me.ctrl.pitch, W.midway.phase, W.bullets.filter((b) => b.owner === me).length];
    for (const k of ['Enter', 'KeyL', 'KeyJ', 'KeyT', 'KeyC', 'KeyG', 'KeyK', 'KeyZ', 'Backspace', 'Backspace', 'End', 'End']) s.key(k);
    s.fire('keydown', { code: 'KeyS' }); s.fire('keydown', { code: 'Space' }); s.fire('mousedown', {}); s.fire('mousedown', { button: 2 });
    for (let i = 0; i < 3; i++) s.G.step(DT);
    s.G.render();
    const focalOk = s.G.focal < 1.5 * 1280;
    s.fire('keyup', { code: 'KeyS' }); s.fire('keyup', { code: 'Space' }); s.fire('mouseup', {}); s.fire('mouseup', { button: 2 });
    const after = [me.ordnance, me.diveBrake, me.throttle, me.ctrl.pitch, W.midway.phase, W.bullets.filter((b) => b.owner === me).length];
    ok(s.G.world === W && !s.G.paused && JSON.stringify(before) === JSON.stringify(after) && focalOk && (W.midway.part === 1 || !W.playerOut), label + ': input must be ignored ' + JSON.stringify([before, after]));
  };
  const frozen = (s, label) => {
    s.key('KeyP'); s.G.render();
    const W = s.G.world, snap = () => JSON.stringify([W.t, W.midway.t, W.midway.phase, W.cine.t, W.cine.shotT, cam(s), audio(s)]), a = snap();
    for (let i = 0; i < 90; i++) s.G.step(0) ;
    ok(s.G.paused, label + ': P pauses');
    s.key('Enter');
    ok(s.G.world === W && s.G.paused, label + ': Enter is ignored while paused');
    s.G.render();
    ok(s.G.S.hits.some((h) => h.act === 'restart') && s.G.S.hits.some((h) => h.act === 'hangar') && snap() === a, label + ': the pause menu offers restart and hangar, the scene holds');
    s.key('KeyP');
    ok(!s.G.paused, label + ': P resumes');
  };

  const s = start();
  let W = s.G.world;
  ok(W.midway.show && W.midway.show.introLen > 0 && W.cine, 'launch attaches the cinema');
  ok(Math.abs(rate(s, 60) - 1) < 0.01 && audio(s).gain === 1 && audio(s).muffle === 0, 'part 1 starts at 1x with full sound');
  W.me.hp.pilot = 0; vm.runInContext('ww2Kill(WW2.world.me, "test")', s.sandbox);
  ok(run(s, inPhase('tbd_dead'), 10), 'the player is down');
  const r8 = rate(s, 60);
  ok(Math.abs(r8 - 8) < 0.05, '8x after the player is down: ' + r8);
  ok(texts(s).some((t) => t.indexOf('8배속') >= 0), 'the 8x mark is on screen');
  const f1 = W.cine.focus;
  for (let i = 0; i < 20; i++) s.G.step(DT);
  s.G.render();
  ok(f1 && f1.alive && f1 !== W.me && W.vt3 === undefined && W.midway.vt3.includes(f1) && (W.cine.focus !== f1 || dist(cam(s), f1.pos) < 90), 'the camera follows a living VT-3 plane: ' + (f1 && dist(cam(s), f1.pos)));
  const cur = W.cine.focus;
  cur.hp.pilot = 0; vm.runInContext('ww2Kill(WW2.world.cine.focus, "test")', s.sandbox);
  s.G.step(DT);
  ok(W.cine.focus !== cur && W.cine.focus.alive, 'the camera moves to the next living plane');
  blocked(s, 'tbd_dead');
  frozen(s, 'tbd_dead');
  // 남은 기를 하나만 남기고 떨어뜨려 마지막 장면으로
  vm.runInContext('for (const p of WW2.world.midway.vt3) if (p.alive && p !== WW2.world.cine.focus) ww2Kill(p, "test")', s.sandbox);
  vm.runInContext('ww2Kill(WW2.world.cine.focus, "test"); WW2.world.cine.focus.pos[1] = 40', s.sandbox);
  ok(run(s, inPhase('tbd_last'), 600), 'last plane near the water');
  const L = W.midway.lastPlane, rs = rate(s, 30);
  ok(Math.abs(rs - 0.5) < 0.01 || W.midway.phase !== 'tbd_last', '0.5x on the last plane: ' + rs);
  s.G.render();
  ok(W.cine.focus === L && dist(cam(s), L.pos) < 90, 'the camera stays close to the last plane: ' + dist(cam(s), L.pos));
  for (let i = 0; i < 60; i++) s.G.step(DT);
  ok(audio(s).muffle > 0.5 && audio(s).gain < 0.8, 'the sound muffles and fades: ' + JSON.stringify(audio(s)));
  blocked(s, 'tbd_last');
  frozen(s, 'tbd_last');
  ok(run(s, inPhase('card'), 1200), 'card after the crash');
  ok(W.cine.focus === L && L.mwImpactT != null && W.t - L.mwImpactT >= 2, 'two seconds after the crash');
  // 자막: 한 번에 하나씩, 정해진 순서. 각각 2초 넘게 완전히 보인다
  const want = ['[10:20] 제3뇌격비행대대 전멸', '그 시각...', '[10:22] 제6폭격비행대대 공역 진입'], seen = [], held = {};
  let n = 0, several = false, cardFrames = 0;
  while (W.midway.phase === 'card' && n++ < 900) {
    const on = texts(s).filter((t) => want.includes(t));
    if (on.length > 1) several = true;
    if (on.length) { if (seen[seen.length - 1] !== on[0]) seen.push(on[0]); held[on[0]] = (held[on[0]] || 0) + 1; }
    if (n === 200) { blocked(s, 'card'); frozen(s, 'card'); }
    s.G.step(DT); cardFrames++;
  }
  ok(!several && JSON.stringify(seen) === JSON.stringify(want), 'captions in order ' + JSON.stringify(seen));
  ok(want.every((t) => held[t] >= 150 && held[t] <= 190) && cardFrames < 700, 'each caption is readable ' + JSON.stringify(held) + ' ' + cardFrames);
  ok(W.midway.phase === 'intro' && W.midway.part === 2 && audio(s).gain < 0.2 && W.me.key === 'sbd3', 'intro follows the card, silent until then');
  const y0 = W.me.pos[1], speed = rate(s, 60);
  s.G.render();
  ok(Math.abs(speed - 1) < 0.01 && y0 === 5000 && W.me.pos[1] === 5000 && !W.bullets.length && !W.midway.flak.length && W.midway.playerDiveT === null, 'intro: level flight at 1x, no combat');
  blocked(s, 'intro');
  frozen(s, 'intro');
  let last = null, lastMe = null;
  while (W.midway.phase === 'intro') { s.G.render(); last = cam(s); lastMe = W.me.pos.slice(); s.G.step(DT); }
  s.G.render();
  const off = (c, p) => [c[0] - p[0], c[1] - p[1], c[2] - p[2]];
  ok(dist(off(last, lastMe), off(cam(s), W.me.pos)) < 1.5, 'the intro camera ends on the chase camera: ' + dist(off(last, lastMe), off(cam(s), W.me.pos)));
  const P0 = vm.runInContext('WW2_MIDWAY', s.sandbox);
  ok(W.midway.phase === 'sbd' && W.midway.t < 0.02 && W.midway.immune && W.me.immune && !W.playerOut && Math.abs(Math.hypot(W.me.pos[0] - W.midway.akagi.pos[0], W.me.pos[2] - W.midway.akagi.pos[2]) - P0.dist) < 5, 'control is handed over in the normal part 2 start state');
  ok(s.G.S.msgs.some((m) => /J: 다이브 브레이크/.test(m.text)) && texts(s).some((t) => t.indexOf('조종 인수') === 0), 'the J and L guide at handover');
  ok(Math.abs(rate(s, 120) - 1) < 0.01 && !s.G.S.fast && audio(s).gain === 1 && audio(s).muffle === 0, 'after the handover: 1x and full sound');
  s.key('KeyJ'); s.key('KeyL');
  ok(W.me.diveBrake && !W.me.ordnance, 'J and L work after the handover');
  s.key('KeyP'); s.key('Backspace');
  ok(s.G.world === null && audio(s).gain === 1, 'hangar resets the sound state');

  // 살아 있는 마지막 기가 바다에 박는 경우: 'tbd_last' 가 한 틱이어도 장면은 1.5초 이상 0.5배속. 그리고 card · intro 에서의 재시도
  const s2 = start();
  W = s2.G.world;
  vm.runInContext('for (const p of WW2.world.midway.vt3) if (p !== WW2.world.me) { p.alive = false; p.mwDeadT = -1; p.mwImpactT = -1; p.gone = true; } WW2.world.me.pos[1] = 0.5;', s2.sandbox);
  ok(run(s2, inPhase('tbd_last'), 20), 'the player hits the sea as the last one');
  const t0 = W.t;
  let frames = 0;
  while (W.midway.phase !== 'card' && frames++ < 600) s2.G.step(DT);
  ok(frames * DT >= 2.4 && frames * DT < 3.5 && W.t - t0 < frames * DT - 0.6, 'the last scene lasts at least 1.5 s in slow motion: ' + (frames * DT).toFixed(2) + ' s real, ' + (W.t - t0).toFixed(2) + ' s sim');
  s2.key('KeyP'); s2.click('restart');
  ok(s2.G.world !== W && s2.G.world.midway.part === 1 && s2.G.world.midway.phase === 'tbd' && !s2.G.paused, 'retry during the card starts part 1');
  // 20 fps 에서도 배속이 같고 phase 를 건너뛰지 않는다
  const s3 = start();
  W = s3.G.world;
  vm.runInContext('ww2Kill(WW2.world.me, "test")', s3.sandbox);
  const seq = [W.midway.phase];
  let real = 0;
  while (W.midway.phase !== 'intro' && real < 120) { s3.G.step(0.05); real += 0.05; if (W.midway.phase !== seq[seq.length - 1]) seq.push(W.midway.phase); }
  ok(JSON.stringify(seq) === JSON.stringify(['tbd', 'tbd_dead', 'tbd_last', 'tbd_after', 'card', 'intro']), 'no phase is skipped at 20 fps ' + JSON.stringify(seq));
  s3.key('KeyP'); s3.click('restart');
  W = s3.G.world;
  ok(W.midway.part === 2 && W.midway.phase === 'sbd' && s3.G.S.opts.midwayPart === 2, 'retry during the intro skips straight to the part 2 controls');
  ok(Math.abs(rate(s3, 30) - 1) < 0.01 && !texts(s3).some((t) => want.includes(t)), 'part 2 retry has no captions');
  return fails;
}

// 소리(sound.js): 가짜 AudioContext 로 생성 · 루프 중복 · 옵션 · 음소거 · 연출 muffle · 발음 상한 · 시뮬레이션 불변을 본다
function makeFakeAudio() {
  const log = { contexts: [] };
  class Param {
    constructor(v) { this.value = v || 0; }
    check(v, t) { if (!Number.isFinite(v) || !Number.isFinite(t) || t < 0) throw new Error('bad audio param ' + v + ' ' + t); this.value = v; }
    setValueAtTime(v, t) { this.check(v, t); }
    linearRampToValueAtTime(v, t) { this.check(v, t); }
    exponentialRampToValueAtTime(v, t) { if (!(v > 0)) throw new Error('exponential ramp to ' + v); this.check(v, t); }
    setTargetAtTime(v, t, tau) { if (!(tau > 0)) throw new Error('bad time constant'); this.check(v, t); }
  }
  class Ctx {
    constructor() { this.currentTime = 0; this.sampleRate = 8000; this.state = 'running'; this.destination = {}; this.nodes = []; log.contexts.push(this); }
    node(kind, params) {
      const n = { kind, started: false, stopped: false, loop: false, connect() {}, start() { this.started = true; }, stop() { this.stopped = true; } };
      for (const k in params) n[k] = new Param(params[k]);
      this.nodes.push(n);
      return n;
    }
    createGain() { return this.node('gain', { gain: 1 }); }
    createOscillator() { return this.node('osc', { frequency: 440 }); }
    createBiquadFilter() { return this.node('filter', { frequency: 350, Q: 1 }); }
    createBufferSource() { return this.node('source', {}); }
    createStereoPanner() { return this.node('pan', { pan: 0 }); }
    createWaveShaper() { return this.node('shaper', {}); }
    createDynamicsCompressor() { return this.node('comp', { threshold: -24, knee: 30, ratio: 12, attack: 0.003, release: 0.25 }); }
    createBuffer(ch, len) { const d = new Float32Array(len); return { getChannelData: () => d }; }
    resume() { this.state = 'running'; }
    suspend() { this.state = 'suspended'; }
  }
  return { Ctx, log };
}

function runWw2SoundCheck() {
  const fails = [];
  const ok = (c, m) => { if (!c) fails.push('sound: ' + m); };
  const DT = 1 / 60;
  const open = (storage, noAudio) => {
    const s = makeScreen(fails, storage), fake = makeFakeAudio();
    if (!noAudio) s.sandbox.AudioContext = fake.Ctx;
    s.sandbox.Date = { now: () => 4321 };   // 출격 시드를 고정한다
    s.log = fake.log;
    s.st = () => s.sandbox.WW2Sound.stats();
    s.run = (n) => { for (let i = 0; i < n; i++) { if (s.G.world) s.G.step(DT); const c = s.log.contexts[0]; if (c) c.currentTime += DT; s.G.render(); } };
    // 멈추지 않는(stop 을 예약하지 않은) 음원 = 루프
    s.loops = () => s.log.contexts[0].nodes.filter((n) => (n.kind === 'osc' || n.kind === 'source') && n.started && !n.stopped).length;
    s.run1 = (code) => vm.runInContext(code, s.sandbox);
    return s;
  };

  const none = open(null, true);
  none.click('mode:duel'); none.click('launch'); none.fire('mousedown', {}); none.run(120);
  ok(!none.st().context && none.G.world.t > 1, 'the game runs without AudioContext');
  const broken = open();
  broken.sandbox.AudioContext = function () { throw new Error('no device'); };
  broken.click('mode:duel'); broken.click('launch'); broken.run(30);
  ok(!broken.st().context && broken.G.world.t > 0.3, 'a failing AudioContext leaves the game alone');

  const s = open();
  ok(s.log.contexts.length === 0, 'no context before the first gesture (autoplay policy)');
  s.click('mode:duel'); s.click('launch'); s.run(30);
  ok(s.log.contexts.length === 1, 'one context after the first click: ' + s.log.contexts.length);
  const nLoops = s.loops();
  let st = s.st();
  ok(st.master > 0.3 && st.own > 0.1 && st.ownFreq > 50 && st.wind > 0 && st.brake === 0 && st.muffleHz > 19000, 'engine and wind play in flight ' + JSON.stringify(st));
  s.fire('mousedown', {}); s.run(60); s.fire('mouseup', {});
  ok(s.st().played.mg303 >= 8 && s.st().played.mg303 <= 20, 'own guns sound, capped by the minimum gap: ' + s.st().played.mg303);
  s.run1('ww2Damage(WW2.world, WW2.world.me, "tail", 0.5, false, null, false)'); s.run(2);
  ok(s.st().played.hit === 1, 'a hit on me sounds once');
  const idle = (v) => s.run1('WW2.world.me.throttle = ' + v);
  idle(0.1); s.run(1); const f0 = s.st().ownFreq; idle(1); s.run(1);
  ok(s.st().ownFreq > f0 + 40, 'engine pitch follows the throttle');
  s.run1('WW2.world.me.hp.engine = 0'); s.run(2);
  ok(s.st().own === 0, 'a stopped engine is silent');
  // 일시정지 · 탭 숨김 · 격납고
  s.key('KeyP'); s.run(2);
  ok(s.st().master === 0, 'pause mutes');
  s.key('KeyP'); s.run(2);
  ok(s.st().master > 0.3, 'resume unmutes');
  s.doc.hidden = true; s.run(2);
  ok(s.st().master === 0, 'a hidden tab mutes');
  s.doc.hidden = false; s.run(2);
  s.key('KeyP'); s.key('Backspace'); s.run(2);
  ok(s.st().master === 0, 'the hangar is silent');
  for (const mode of ['duel', 'free', 'bob0915', 'midway', 'duel']) { s.click('mode:' + mode); s.click('launch'); s.run(20); s.key('Enter'); s.run(20); s.key('KeyP'); s.key('Backspace'); s.run(2); }
  ok(s.log.contexts.length === 1 && s.loops() === nLoops, `restarts and mission changes must not add loops: ${s.loops()} vs ${nLoops}, contexts ${s.log.contexts.length}`);
  // 결과 화면
  s.click('mode:duel'); s.click('launch'); s.run(5);
  s.run1('ww2Kill(WW2.world.planes[1], "test")'); s.run(200);
  ok(s.G.world.over && s.st().master === 0, 'the result screen is silent');
  s.key('Backspace'); s.run(1);
  // 발음 상한: 같은 순간에 아무리 많이 불러도 24 를 넘지 않는다
  s.run1('for (let i = 0; i < 400; i++) { WW2Sound.play(["mg303","mg50","cannon","rear","enemyGun","hit","flyby","explosion","splash","flakHeavy","flakLight","bomb","torpedo","radio"][i % 14], { dist: 10 }); }');
  ok(s.st().peakVoices > 10 && s.st().peakVoices <= 24 && s.st().voices <= 24, 'voice cap: ' + s.st().voices + ' peak ' + s.st().peakVoices);
  for (let i = 0; i < 300; i++) { s.log.contexts[0].currentTime += 0.03; s.run1('for (const k of ["mg303","cannon","hit","explosion","splash","flakHeavy","flyby","bomb","torpedo"]) WW2Sound.play(k, { dist: 10 })'); ok(s.st().voices <= 24, 'voice cap over time'); if (s.st().voices > 24) break; }

  // 옵션: 저장 · 끄면 조용 · 다시 켜기 · 꺼 둔 채 새로고침
  const store = makeStorage();
  const o = open(store);
  o.click('sound'); o.run(1);
  ok(store.data.ww2Sound === '0' && o.st().master === 0, 'the option is saved and mutes');
  o.click('mode:duel'); o.click('launch'); o.fire('mousedown', {}); o.run(60); o.fire('mouseup', {});
  ok(o.st().master === 0 && !o.st().played.mg303, 'no sound while switched off');
  const o2 = open(store);
  o2.click('mode:duel'); o2.click('launch'); o2.run(10);
  ok(o2.log.contexts.length === 0, 'a saved "off" creates no context');
  o2.key('KeyP'); o2.key('Backspace'); o2.click('sound'); o2.click('launch'); o2.run(10);
  ok(store.data.ww2Sound === '1' && o2.log.contexts.length === 1 && o2.st().master > 0.3, 'switching it back on starts the sound');

  // 소리는 시뮬레이션에 영향이 없다: 같은 시드 · 같은 입력이면 결과와 난수 위치가 같다
  const sim = (noAudio) => {
    const q = open(null, noAudio);
    q.click('mode:bob0710'); q.click('launch'); q.fire('mousedown', {}); q.run(900);
    const W = q.G.world;
    return JSON.stringify([W.t, W.shots, W.planes.map((p) => [p.pos, p.vel, p.hp, p.ammo]), W.rand(), Object.keys(W.planes[0]).sort()]);
  };
  ok(sim(false) === sim(true), 'sound must not change the simulation');

  // 미드웨이: 8배속에서 폭주하지 않고, 연출의 muffle 과 게인을 따른다
  const m = open();
  m.click('mode:midway'); m.click('launch'); m.run(30);
  m.run1('WW2.world.me.pos[1] = 10; ww2MidwayDropTorpedo(WW2.world, WW2.world.me)'); m.run(2);
  ok(m.st().played.torpedo === 1, 'torpedo release sounds');
  m.run1('ww2Kill(WW2.world.me, "test")'); m.run(2);
  ok(m.G.world.midway.phase === 'tbd_dead' && m.st().own === 0, 'no own engine after the player is down');
  const before = Object.assign({}, m.st().played), t0 = m.log.contexts[0].currentTime;
  let n = 0;
  while (m.G.world.midway.phase === 'tbd_dead' && n++ < 2400) { m.run(1); if (m.st().voices > 24) break; }
  const secs = m.log.contexts[0].currentTime - t0, count = Object.keys(m.st().played).reduce((a, k) => a + m.st().played[k] - (before[k] || 0), 0);
  ok(m.st().peakVoices > 0 && m.st().peakVoices <= 24 && count < secs * 40 + 20, `8x stays bounded: ${count} sounds in ${secs.toFixed(1)}s, peak ${m.st().peakVoices}`);
  n = 0; while (m.G.world.midway.phase !== 'tbd_last' && n++ < 2400) m.run(1);
  m.run(90);
  ok(m.G.world.midway.phase !== 'tbd_last' || (m.st().muffleHz < 2000 && m.st().master < 0.5 && m.st().master > 0), 'muffled and fading on the last plane ' + JSON.stringify(m.st()));
  n = 0; while (m.G.world.midway.phase !== 'card' && n++ < 2400) m.run(1);
  m.run(150);
  ok(m.G.world.midway.phase === 'card' && m.st().master === 0 && m.st().muffleHz < 500, 'silent during the captions');
  n = 0; while (m.G.world.midway.phase !== 'sbd' && n++ < 2400) m.run(1);
  m.run(120);
  ok(m.st().master > 0.5 && m.st().muffleHz > 19000 && m.st().own > 0.1, 'the sound is back for the dive ' + JSON.stringify(m.st()));
  m.key('KeyJ'); m.run(240);
  ok(m.st().brake > 0.1, 'dive brakes roughen the wind: ' + m.st().brake);
  m.key('KeyL'); m.run(2);
  ok(m.st().played.bomb === 1, 'bomb release sounds');
  m.run(1800);
  const p = m.st().played;
  ok((p.explosion || 0) + (p.splash || 0) > (before.explosion || 0) + (before.splash || 0) && p.flakHeavy > 0 && p.radio > 0, 'bomb impact, flak and radio ' + JSON.stringify(p));
  return fails;
}

// 미국 항모(enterprise · yorktown)와 SBD-3 착륙장치 · 착함 고리: 상수, 그리기에 예외 없음(착함 접근 500m ~ 갑판 위 2m, 화면 밖으로 튀는 좌표 없음),
// 갑판 모양의 정확함(화면 점마다 시선이 갑판에 닿는지와 칠해진 다각형을 견준다), 갑판 표식 · 재정비 장면 · 피격, ww2DrawModel 옵션 gear · hook
function runMidwayDeckCheck() {
  const fails = [];
  const ok = (c, m) => { if (!c) fails.push('midway deck: ' + m); };
  const s = makeScreen(fails), sb = s.sandbox;
  const get = (code) => vm.runInContext(code, sb);
  const wires = get('WW2_DECK_WIRES'), D = get('WW2_US_DECK'), STY = get('_MW_STYLES');
  const VWc = get('VW'), VHc = get('VH'), F = get('FOCAL'), CAM = get('CAM');
  // ---- 상수 ----
  ok(Array.isArray(wires) && wires.length >= 4 && wires.length <= 9 && wires.every(Number.isFinite), 'WW2_DECK_WIRES is a list of 4 to 9 numbers: ' + JSON.stringify(wires));
  ok(wires.every((z, i) => i === 0 || z - wires[i - 1] >= 3 && z - wires[i - 1] <= 12), 'wires ascend from the stern with 3 to 12 m spacing: ' + JSON.stringify(wires));
  ok(wires[0] >= -D.L + 10 && wires[wires.length - 1] < 0, 'wires lie on the aft half, at least 10 m clear of the stern edge');
  ok(D.W * 2 >= 25.5 && D.W * 2 <= 26.5 && D.L * 2 >= 244 && D.L * 2 <= 250 && D.deckY >= 15 && D.deckY <= 20, 'Yorktown-class flight deck about 248 x 26 m, 15 to 20 m above the water: ' + JSON.stringify([D.W, D.L, D.deckY]));
  ok(D.elevators.length === 3 && D.elevHW * 2 >= 12 && D.elevHW * 2 <= 16 && D.elevHL * 2 >= 13 && D.elevHL * 2 <= 16, 'three centre-line elevators about 15 x 13 m');
  const ez = D.elevators.slice().sort((a, b) => a - b);
  ok(ez.every((z, i) => Math.abs(z) + D.elevHL < D.L && (i === 0 || z - ez[i - 1] > 2 * D.elevHL + 10)), 'elevators stay on the deck and do not touch each other: ' + JSON.stringify(ez));
  ok(wires.every((z) => ez.every((e) => Math.abs(z - e) > D.elevHL + 0.5)), 'no arresting wire lies over an elevator');
  const I = D.island;
  ok(Array.isArray(I) && I.length === 5 && I.every(Number.isFinite) && I[0] > D.W * 0.5 && I[1] > I[0] && I[1] < D.W + 3 && I[2] > -D.L && I[3] < D.L && I[3] > I[2] && I[4] >= 8 && I[4] <= 20, 'island box [x0,x1,z0,z1,height] on the starboard side (+x) inside the ship: ' + JSON.stringify(I));
  ok(ez.every((e) => I[3] < e - D.elevHL || I[2] > e + D.elevHL || I[0] > D.elevHW), 'the island does not stand on an elevator');
  for (const n of ['enterprise', 'yorktown']) {
    const st = STY[n];
    ok(st && st.island === 1 && st.W === D.W && st.L === D.L && st.deckY === D.deckY && st.us === true && typeof st.deckPts === 'function', n + ': style matches WW2_US_DECK, island on the starboard side');
  }
  ok(STY.enterprise.num === '6' && STY.yorktown.num === '5' && STY.enterprise !== STY.yorktown && STY.enterprise.hull !== STY.yorktown.hull && STY.enterprise.hull.length === STY.yorktown.hull.length && STY.enterprise.hull.every((h, i) => h !== STY.yorktown.hull[i]), 'hull numbers 6 and 5, and the two styles share no nested table');
  ok(['akagi', 'hiryu', 'kaga', 'soryu', 'escort'].every((n) => STY[n] && !STY[n].us && STY[n].hull === undefined && STY[n].deckPts === undefined), 'the Japanese styles are unchanged (no US fields)');
  // ---- 그리기 ----
  const mkRec = () => {
    const rec = { fills: [], path: [], bad: 0, maxAbs: 0, fillStyle: '', strokeStyle: '', lineWidth: 1, globalAlpha: 1 };
    const pt = (x, y) => { if (!Number.isFinite(x) || !Number.isFinite(y)) rec.bad++; else rec.maxAbs = Math.max(rec.maxAbs, Math.abs(x), Math.abs(y)); rec.path.push([x, y]); };
    return new Proxy(rec, {
      get: (t, k) => (k in t ? t[k]
        : k === 'beginPath' ? () => { t.path = []; } : k === 'moveTo' || k === 'lineTo' ? pt
          : k === 'fill' ? () => { t.fills.push({ col: String(t.fillStyle), pts: t.path.slice() }); }
            : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : () => {}),
      set: (t, k, v) => { t[k] = v; return true; },
    });
  };
  const setCam = (pos, yaw, pitch) => {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    CAM.pos = pos.slice(); CAM.r = [cy, 0, -sy]; CAM.f = [sy * cp, sp, cy * cp]; CAM.u = [-sp * sy, cp, -sp * cy];
  };
  const ship = (name, extra) => Object.assign({ kind: 'carrier', name, pos: [0, 0, 0], heading: 0, speed: 0, deckY: D.deckY, halfW: D.W, halfL: D.L, hits: [], fire: 0, sinkT: 0 }, extra);
  const draw = (sh, opt, t) => { const rec = mkRec(); sb.ww2DrawCarrier(rec, sh, t === undefined ? 12 : t, opt); return rec; };
  const Y = D.deckY;
  // 카메라 [x, y, z, yaw, pitch]: 착함 접근(함미 뒤 500 · 300 · 150 · 60 · 20 · 5m, 3.5도 활공), 갑판 위 2m, 옆, 섬 곁 · 안, 갑판 아래, 먼 거리
  const cams = [];
  for (const d of [500, 300, 150, 60, 20, 5, 0]) cams.push([0, Y + 2 + (d + 5) * 0.061, -D.L - d, 0, -0.06]);
  for (const z of [-118, -100, -60, 0, 40, 100]) for (const [yaw, pit] of [[0, 0], [0, -0.25], [Math.PI / 2, -0.1], [Math.PI, -0.1], [-Math.PI / 2, -0.3], [0.7, -0.5], [2.4, -0.05]]) cams.push([0, Y + 2, z, yaw, pit]);
  cams.push([9, Y + 2, -60, Math.PI / 2, 0], [-4, Y + 0.6, -105, 0, -0.02], [3, Y + 2, 20, 0.3, 0], [11.4, Y + 2, 16, 0, 0], [11.4, Y + 6, 16, 1.0, -0.2]);   // 섬 곁 · 섬 안
  cams.push([60, Y + 2, 0, -Math.PI / 2, 0], [-60, Y + 10, 30, Math.PI / 2, -0.05], [0, Y - 6, -60, 0, 0.1], [0, 5, -200, 0, 0.2], [0, 100, -1500, 0, -0.05], [0, 200, -12000, 0, 0], [0, 400, 40000, Math.PI, 0]);
  const limit = Math.max(VWc, VHc) + 4000 + 60;
  let draws = 0;
  for (const name of ['enterprise', 'yorktown']) {
    for (const variant of ['clean', 'crew', 'hit']) {
      const sh = ship(name, variant === 'hit' ? { hits: [{ local: [3, -30], t: 0 }, { local: [-4, 20], t: 5 }], fire: 0.7, speed: 8, heading: 0.4 } : {});
      const opt = variant === 'crew' ? { deckCrew: { at: [0, -40], t: 3.1 } } : undefined;
      for (const c of cams) {
        setCam([c[0], c[1], c[2]], c[3], c[4]);
        let rec;
        try { rec = draw(sh, opt); } catch (e) { fails.push('midway deck: ' + name + ' ' + variant + ' camera ' + c.map((v) => +v.toFixed(2)).join(',') + ' threw: ' + e.message); continue; }
        draws++;
        ok(rec.bad === 0 && rec.maxAbs <= limit, name + ' ' + variant + ' camera ' + c.map((v) => +v.toFixed(2)).join(',') + ': drawn coordinates must be finite and within ' + limit + ' px of the screen: bad ' + rec.bad + ' max ' + Math.round(rec.maxAbs));
      }
    }
  }
  ok(draws === 2 * 3 * cams.length, 'every camera position drew without an exception: ' + draws + ' of ' + 2 * 3 * cams.length);
  // ---- 갑판 모양: 화면 점마다 (시선이 갑판 평면에 닿고 갑판 윤곽 안인가) 와 (칠해진 가장 큰 나무색 다각형 안인가) 를 견준다 ----
  const inPoly = (pts, x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) if ((pts[i][1] > y) !== (pts[j][1] > y) && x < (pts[j][0] - pts[i][0]) * (y - pts[i][1]) / (pts[j][1] - pts[i][1]) + pts[i][0]) c = !c; return c; };
  const area = (pts) => { let a = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += pts[j][0] * pts[i][1] - pts[i][0] * pts[j][1]; return Math.abs(a) / 2; };
  const deckOutline = STY.enterprise.deckPts(D.W, D.L);
  for (const [pos, yaw, pit, label] of [[[0, Y + 2, -100], 0, -0.25, 'forward at 2 m'], [[0, Y + 2, -100], Math.PI / 2, -0.35, 'across the deck at 2 m'], [[5, Y + 2, 20], 0.8, -0.5, 'oblique at 2 m'], [[0, Y + 0.8, -115], 0.05, -0.08, 'at 0.8 m near the stern'], [[0, Y + 30, -160], 0, -0.3, 'approach 36 m behind, 30 m up'], [[-3, Y + 2, -124.5], -0.4, -0.2, 'on the stern edge']]) {
    setCam(pos, yaw, pit);
    const rec = draw(ship('enterprise'));
    const wood = rec.fills.filter((f) => /^rgb\(/.test(f.col) && f.pts.length >= 3).map((f) => { const m = f.col.match(/\d+/g).map(Number); return { f, m }; }).filter((q) => q.m[0] - q.m[2] > 30 && q.m[0] > 60).map((q) => q.f).sort((a, b) => area(b.pts) - area(a.pts));
    if (!wood.length) { fails.push('midway deck: no wooden deck polygon was painted ' + label); continue; }
    const poly = wood[0].pts;
    let bad = 0, n = 0;
    for (let iy = 1; iy < 36; iy++) for (let ix = 1; ix < 64; ix++) {
      const sx = ix * VWc / 64, sy = iy * VHc / 36, cx = (sx - VWc / 2) / F, cy = -(sy - VHc / 2) / F;
      const dir = [0, 1, 2].map((k) => CAM.r[k] * cx + CAM.u[k] * cy + CAM.f[k]);
      let hit = false;
      if (dir[1] < -1e-9) { const t = (Y - pos[1]) / dir[1]; if (t >= 1) hit = inPoly(deckOutline, pos[0] + dir[0] * t, pos[2] + dir[2] * t); }
      const got = inPoly(poly, sx, sy);
      n++;
      if (hit !== got) bad++;
    }
    ok(bad / n < 0.02, 'deck shape ' + label + ': the painted deck must match the true deck outline from the view (' + bad + ' of ' + n + ' sample points differ)');
  }
  // ---- 표식 · 재정비 장면 · 피격 ----
  {
    const cnt = (rec, col) => rec.fills.filter((f) => f.col === col).length;
    setCam([0, Y + 45, -10], Math.PI, -0.6);   // 함미 쪽을 내려다본다: 와이어 6줄과 재정비 장면이 모두 보인다
    const base = draw(ship('yorktown')), crew = draw(ship('yorktown'), { deckCrew: { at: [0, -50], t: 3.1 } }), crew2 = draw(ship('yorktown'), { deckCrew: { at: [0, -50], t: 9.7 } });
    ok(cnt(base, 'rgb(34,32,30)') === wires.length, 'one dark cable per WW2_DECK_WIRES entry is painted: ' + cnt(base, 'rgb(34,32,30)') + ' of ' + wires.length);
    ok(crew.fills.length > base.fills.length + 60, 'the deck crew option adds parked planes, a cart and people: ' + base.fills.length + ' -> ' + crew.fills.length);
    ok(JSON.stringify(crew.fills) !== JSON.stringify(crew2.fills), 'the deck crew moves with t');
    ok(draw(ship('yorktown'), { deckCrew: undefined }).fills.length === base.fills.length && draw(ship('yorktown'), {}).fills.length === base.fills.length, 'no deckCrew option: the deck stays empty');
    const hit = draw(ship('yorktown', { hits: [{ local: [3, -60], t: 0 }], fire: 0.5 }), undefined, 12);
    ok(cnt(hit, 'rgb(14,12,11)') >= 1, 'a hit paints the torn deck');
    // 섬 옆면 함번: 우현(+x)에서 보면 흰 숫자가 그려지고, 좌현에서는 그려지지 않는다
    setCam([60, Y + 6, 16], -Math.PI / 2, -0.05);
    const sb6 = draw(ship('enterprise')), sb5 = draw(ship('yorktown'));
    setCam([-60, Y + 6, 16], Math.PI / 2, -0.05);
    const port = draw(ship('enterprise'));
    ok(cnt(sb6, 'rgb(230,228,216)') === 5 + 1 && cnt(sb5, 'rgb(230,228,216)') === 5 && cnt(port, 'rgb(230,228,216)') === 0, 'hull number: 6 is six strokes (afgecd has 6) and 5 has five, only from starboard: ' + cnt(sb6, 'rgb(230,228,216)') + ' ' + cnt(sb5, 'rgb(230,228,216)') + ' ' + cnt(port, 'rgb(230,228,216)'));
  }
  // ---- ww2DrawModel 옵션 gear · hook ----
  {
    const realD2 = sb.ww2Draw2D;
    let last = 0;
    sb.ww2Draw2D = function (c, queue) { last = queue.length; };
    const faces = get('WW2_MODELS'), all = faces.sbd3, gearN = all.filter((f) => f.part === 'gear').length, hookN = all.filter((f) => f.part === 'hook').length, baseN = all.length - gearN - hookN;
    const B = { r: [1, 0, 0], u: [0, 1, 0], f: [0, 0, 1] }, cnt = (key, o) => { last = -1; setCam([0, 0, -300], 0, 0); sb.ww2DrawModel(mkRec(), key, [0, 0, 0], B, o); return last; };
    try {
      ok(cnt('sbd3') === baseN && cnt('sbd3', {}) === baseN && cnt('sbd3', { gear: false, hook: false }) === baseN, 'sbd3 without the options draws the unchanged base faces: ' + cnt('sbd3') + ' vs ' + baseN);
      ok(cnt('sbd3', { gear: true }) === baseN + gearN && cnt('sbd3', { hook: true }) === baseN + hookN && cnt('sbd3', { gear: true, hook: true }) === all.length, 'gear adds ' + gearN + ' faces, hook adds ' + hookN + ': ' + cnt('sbd3', { gear: true }) + ' ' + cnt('sbd3', { hook: true }) + ' ' + cnt('sbd3', { gear: true, hook: true }));
      ok(cnt('sbd3', { gear: true, hook: true, noOrdnance: true }) === all.length - all.filter((f) => f.part === 'ordnance').length, 'the options combine with noOrdnance');
      for (const k of Object.keys(faces)) if (k !== 'sbd3' && Array.isArray(faces[k])) ok(cnt(k, { gear: true, hook: true }) === cnt(k), k + ': the gear and hook options change nothing on a model without those parts');
    } finally { sb.ww2Draw2D = realD2; }
    // main.js drawPlane 는 플레이어 · 기체의 gear · hook 을 그대로 넘긴다 (p.hook 이 없으면 거짓)
    const src = fs.readFileSync(path.join(GAME, 'ww2', 'main.js'), 'utf8');
    ok(/ww2DrawModel\(ctx, p\.key, p\.pos, p\.B, \{[^}]*gear: !!p\.gear[^}]*hook: !!p\.hook/.test(src), 'main.js drawPlane passes gear and hook to ww2DrawModel');
    const iShip = src.indexOf('if (mw) drawMidwayBack(mw);'), iPlane = src.indexOf('.forEach(([p]) => drawPlane(p, own && p === me))');
    ok(iShip > 0 && iPlane > iShip && src.indexOf('ww2DrawCarrier(ctx, s, world.t)') > 0, 'main.js paints the ships before the aircraft, so a deck never covers a plane standing on it');
  }
  return fails;
}
// 기체 묶어 그리기 (ui.js ww2DrawModel · ww2BatchFlush): 겉모습(같은 면 · 같은 앞뒤)은 그대로이고 renderQueue 호출만 줄어드는가.
// 가짜 AircraftGL 이 호출을 기록하고, 묶기를 끈 같은 장면과 면 단위로 견준다
function runBatchCheck() {
  const fails = [];
  const ok = (c, m) => { if (!c) fails.push('batch: ' + m); };
  const fmt = (x) => Math.round(x * 1e4) / 1e4;
  const VWc = 1280, VHc = 720;
  // 모든 기체(내 기체 제외)를 카메라 앞에 흩뿌린다 (시드 고정). wide 는 화면 밖 · 카메라 뒤까지 섞는다
  const scatter = (s, lo, hi, wide, seed) => {
    const W = s.G.world, me = W.me;
    let sd = seed;
    const R = () => (sd = (sd * 48271) % 2147483647) / 2147483647;
    const { r, u, f } = me.B;
    for (const p of W.planes) {
      if (p === me || p.gone) continue;
      const d = lo * Math.pow(hi / lo, R()) * (wide && R() < 0.15 ? -1 : 1), ad = Math.abs(d);
      const x = (R() * 2 - 1) * (wide ? 1.6 : 0.45) * ad, y = (R() * 2 - 1) * (wide ? 1.2 : 0.25) * ad, a = (R() * 2 - 1) * Math.PI;
      for (let k = 0; k < 3; k++) p.pos[k] = me.pos[k] + f[k] * d + r[k] * x + u[k] * y;
      const c = Math.cos(a), sn = Math.sin(a);
      p.B = { r: [0, 1, 2].map((k) => r[k] * c - f[k] * sn), u: u.slice(), f: [0, 1, 2].map((k) => f[k] * c + r[k] * sn) };
    }
  };
  // 화면 네 가장자리와 카메라 바로 곁(뒤 ~ 앞 20m)에 걸치게 놓는다: 컬링이 조금이라도 보이는 기체를 빼지 않는지 본다
  const scatterEdge = (s, seed) => {
    const W = s.G.world, me = W.me, F = s.G.focal;
    let sd = seed, i = 0, nj = 0;   // nj: 카메라 곁 기체의 순번 (앞뒤 5.5m 간격, 좌우 번갈아: 서로 겹쳐 박히지 않는다)
    const R = () => (sd = (sd * 48271) % 2147483647) / 2147483647;
    s.G.render();   // 카메라를 현재 기체 자세로 맞춘 뒤 그 카메라 기준으로 놓는다
    const { r, u, f, pos: cp } = vm.runInContext('({ pos: CAM.pos.slice(), r: CAM.r.slice(), u: CAM.u.slice(), f: CAM.f.slice() })', s.sandbox);
    for (const p of W.planes) {
      if (p === me || p.gone) continue;
      const side = i++ % 6, near = side >= 4;
      const d = near ? -9 + nj * 5.5 : 60 * Math.pow(800 / 60, R()), ap = near ? 0 : 9 / d * F;   // 기체 반경의 화면 크기
      let sx = VWc * R(), sy = VHc * R();
      if (side === 0) sx = -ap * 1.2 + R() * ap * 2.4; else if (side === 1) sx = VWc - ap * 1.2 + R() * ap * 2.4;
      else if (side === 2) sy = -ap * 1.2 + R() * ap * 2.4; else if (side === 3) sy = VHc - ap * 1.2 + R() * ap * 2.4;
      const x = near ? (nj++ % 2 ? 3.5 : -3.5) : (sx - VWc / 2) / F * d, y = near ? (R() * 2 - 1) * 2 : -(sy - VHc / 2) / F * d;
      for (let k = 0; k < 3; k++) p.pos[k] = cp[k] + f[k] * d + r[k] * x + u[k] * y;
      const a = (R() * 2 - 1) * Math.PI, c = Math.cos(a), sn = Math.sin(a);
      p.B = { r: [0, 1, 2].map((k) => r[k] * c - f[k] * sn), u: u.slice(), f: [0, 1, 2].map((k) => f[k] * c + r[k] * sn) };
    }
  };
  const camOf = (s) => vm.runInContext('({ pos: CAM.pos.slice(), r: CAM.r.slice(), u: CAM.u.slice(), f: CAM.f.slice() })', s.sandbox);
  const toCamP = (cam, p) => { const d = [p[0] - cam.pos[0], p[1] - cam.pos[1], p[2] - cam.pos[2]]; return [d[0] * cam.r[0] + d[1] * cam.r[1] + d[2] * cam.r[2], d[0] * cam.u[0] + d[1] * cam.u[1] + d[2] * cam.u[2], d[0] * cam.f[0] + d[1] * cam.f[1] + d[2] * cam.f[2]]; };
  // 면이 화면 사각형(가장자리 여유 0)에 닿을 수 있는가: renderQueue 와 같이 z 0.5 에서 자른 다각형의 경계 상자. 없으면 null
  const faceBox = (cam, q) => {
    const cp = q.w.map((p) => toCamP(cam, p));
    if (Math.max(...cp.map((c) => c[2])) <= 0.35) return null;
    const xs = [], ys = [];
    const push = (x, y, z) => { xs.push(VWc / 2 + x / z * FOCALc); ys.push(VHc / 2 - y / z * FOCALc); };
    for (let i = 0; i < cp.length; i++) {
      const a = cp[i], b = cp[(i + 1) % cp.length];
      if (a[2] >= 0.5) push(a[0], a[1], a[2]);
      if ((a[2] >= 0.5) !== (b[2] >= 0.5)) { const t = (0.5 - a[2]) / (b[2] - a[2]); push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, 0.5); }
    }
    if (!xs.length) return null;
    return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  };
  let FOCALc = 900;
  const touches = (b) => !!b && b[2] >= 0 && b[0] <= VWc && b[3] >= 0 && b[1] <= VHc;
  const faceKey = (q) => q.w.map((p) => p.map(fmt).join(',')).join(';') + '|' + (q.rgba ? q.rgba.map(fmt).join(',') : q.fill);
  // 한 프레임을 그려 호출(기체별 면 목록 묶음의 배열)을 기록한다. batched=false 는 묶기 · 컬링 없이 기체마다 한 호출(이전 동작)
  const capture = (s, batched, glReturn) => {
    const calls = [];
    const sb = s.sandbox;
    const realGL = sb.AircraftGL, realQ = sb.ww2DrawQueues, realB = sb.ww2BatchBegin, realE = sb.ww2BatchEnd;
    sb.AircraftGL = { isAvailable: () => true, renderQueue() { return glReturn === undefined ? true : glReturn; } };
    sb.ww2DrawQueues = function (ctx, queues) { calls.push(queues.slice()); return realQ.apply(this, arguments); };
    if (!batched) { sb.ww2BatchBegin = () => {}; sb.ww2BatchEnd = () => {}; }
    try { s.G.render(); } finally { sb.AircraftGL = realGL; sb.ww2DrawQueues = realQ; sb.ww2BatchBegin = realB; sb.ww2BatchEnd = realE; }
    FOCALc = s.G.focal;
    return calls;
  };
  const scene = (mode, label, steps) => {
    const s = makeScreen(fails);
    s.click('mode:' + mode); s.click('launch');
    if (!s.G.world) { fails.push('batch: ' + label + ' did not launch'); return null; }
    for (let i = 0; i < steps; i++) s.G.step(1 / 60);
    return s;
  };
  const planeOf = (W, q) => {   // 면 목록이 어느 기체의 것인가: 첫 점에서 가장 가까운 기체
    const c = [0, 0, 0];
    let n = 0;
    for (const f of q) for (const v of f.w) { c[0] += v[0]; c[1] += v[1]; c[2] += v[2]; n++; }
    let best = null, bd = 1e9;
    for (const p of W.planes) { const d = Math.hypot(p.pos[0] - c[0] / n, p.pos[1] - c[1] / n, p.pos[2] - c[2] / n); if (d < bd) { bd = d; best = p; } }
    return bd < 6 ? best : null;   // 면 정점의 무게중심은 기체 원점에서 몇 m 안
  };
  const checkScene = (s, label, wide, minCut) => {
    const W = s.G.world, me = W.me;
    const base = capture(s, false), bat = capture(s, true);
    const cam = camOf(s);
    const flat = (calls) => calls.reduce((a, c) => a.concat(...c), []);
    // 1) 면: 묶기 전에 화면에 닿던 면은 전부 그대로 나오고, 새 면은 없다 (컬링은 안 닿는 기체만 뺀다)
    const want = new Map(), got = new Map();
    for (const q of flat(base)) if (touches(faceBox(cam, q))) { const k = faceKey(q); want.set(k, (want.get(k) || 0) + 1); }
    for (const q of flat(bat)) { const k = faceKey(q); got.set(k, (got.get(k) || 0) + 1); }
    let lost = 0, extra = 0;
    for (const [k, n] of want) lost += Math.max(0, n - (got.get(k) || 0));
    const wantAll = new Map();
    for (const q of flat(base)) { const k = faceKey(q); wantAll.set(k, (wantAll.get(k) || 0) + 1); }
    for (const [k, n] of got) extra += Math.max(0, n - (wantAll.get(k) || 0));
    ok(lost === 0, `${label}: ${lost} faces that reach the screen vanished`);
    ok(extra === 0, `${label}: ${extra} faces appeared that were not drawn before`);
    // 2) 기체별 호출 번호 · 거리 · 화면 상자
    const info = new Map();
    bat.forEach((call, ci) => call.forEach((queue) => {
      const p = planeOf(W, queue);
      if (!p) { fails.push(`batch: ${label}: a face list matches no plane`); return; }
      let box = null;
      for (const q of queue) { const b = faceBox(cam, q); if (b) box = box ? [Math.min(box[0], b[0]), Math.min(box[1], b[1]), Math.max(box[2], b[2]), Math.max(box[3], b[3])] : b; }
      info.set(p, { call: ci, d: toCamP(cam, p.pos)[2], box, n: call.length });
    }));
    // 3) 묶음 규칙: 내 기체와 60m 안은 혼자, 한 호출의 기체들은 거리대 안(가장 먼 것의 0.55 · 1km 밖은 0.45 배 이상), 서로 화면에서 안 겹친다
    const byCall = new Map();
    for (const [p, v] of info) (byCall.get(v.call) || byCall.set(v.call, []).get(v.call)).push([p, v]);
    for (const [ci, list] of byCall) {
      if (list.some(([p, v]) => p === me || v.d < 60)) ok(list.length === 1, `${label}: call ${ci} mixes the own or near plane (${list.length} planes)`);
      const far = Math.max(...list.map(([, v]) => v.d)), near = Math.min(...list.map(([, v]) => v.d));
      ok(list.length === 1 || near >= far * (far < 1000 ? 0.55 : 0.45) - 1e-6, `${label}: call ${ci} spans ${near.toFixed(0)}..${far.toFixed(0)} m`);
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i][1].box, b = list[j][1].box;
        ok(!(a && b && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]), `${label}: two planes in call ${ci} overlap on screen`);
      }
    }
    // 4) 앞뒤: 화면에서 겹치는 두 기체는 먼 것이 먼저 (이전 동작과 같은 순서)
    const all = [...info.entries()];
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const [, A] = all[i], [, B] = all[j];
      if (!A.box || !B.box || !(A.box[0] < B.box[2] && B.box[0] < A.box[2] && A.box[1] < B.box[3] && B.box[1] < A.box[3])) continue;
      const far = A.d >= B.d ? A : B, near = far === A ? B : A;
      ok(far.call < near.call, `${label}: overlapping planes drawn near-first (far ${far.d.toFixed(0)} m call ${far.call}, near ${near.d.toFixed(0)} m call ${near.call})`);
    }
    // 5) 호출 수: 화면에 닿는 기체 수보다 충분히 적다
    const visible = [...info.keys()].length;
    ok(bat.length <= Math.max(1, Math.ceil(visible * 0.8)) || visible < 4, `${label}: ${bat.length} calls for ${visible} visible planes`);
    if (minCut) ok(bat.length < base.length * minCut, `${label}: ${bat.length} calls vs ${base.length} per-plane calls (want < ${minCut}x)`);
    return { base: base.length, bat: bat.length, visible };
  };
  const res = {};
  // 1부 (미드웨이 VT-3 + Zero) · 09-15 (두 파): 화면 안에 다 들어오는 장면, 안팎이 섞인 장면
  for (const [mode, steps] of [['midway', 300], ['bob0915', 60]]) {
    for (const [label, lo, hi, wide, seed, cut] of [['narrow', 60, 3500, false, 7, 0.8], ['close', 40, 400, false, 11, 0.9], ['wide', 60, 3500, true, 5, 0.9]]) {
      const s = scene(mode, `${mode} ${label}`, steps);
      if (!s) continue;
      scatter(s, lo, hi, wide, seed);
      res[`${mode}.${label}`] = checkScene(s, `${mode} ${label}`, wide, cut);
    }
    for (const seed of [21, 22, 23]) {
      const s = scene(mode, `${mode} edge`, steps);
      if (!s) continue;
      scatterEdge(s, seed);
      res[`${mode}.edge${seed}`] = checkScene(s, `${mode} edge ${seed}`, true, 0);
    }
    const s = scene(mode, `${mode} flight`, steps);
    if (s) res[`${mode}.flight`] = checkScene(s, `${mode} flight`, false, 0);
  }
  // 2D 폴백: GL 이 없거나 renderQueue 가 false 를 주면 2D 로 그린다 (기체 면이 채워진다)
  for (const mode of ['glOff', 'rqFalse']) {
    const s = scene('midway', 'fallback ' + mode, 120);
    if (!s) continue;
    scatter(s, 60, 3500, false, 3);
    let fills = 0;
    const real2d = s.sandbox.ww2Draw2D;
    s.sandbox.ww2Draw2D = function (c, queue) { fills += queue.length; return real2d.apply(this, arguments); };
    try {
      if (mode === 'glOff') { s.sandbox.AircraftGL = { isAvailable: () => false, renderQueue() { fails.push('batch: GL used while unavailable'); return false; } }; s.G.render(); }
      else capture(s, true, false);
    } catch (e) { fails.push(`batch: ${mode} render threw: ${e.message}`); }
    s.sandbox.ww2Draw2D = real2d;
    ok(fills > 500, `${mode}: the 2D fallback drew only ${fills} fills`);
  }
  return { fails, res };
}

// ===== 항모 착함 연습 (deck.js): 착함 · 이함 성공률, 갑판 고정, 경계, 자동 조종 =====
const DECK_BODY = `
(function () {
  const res = {}, fails = [];
  const ok = (c, m) => { if (!c) fails.push('deck: ' + m); };
  const D = WW2_DECK, DT = 1 / 60;
  const step = (w, dt) => { ww2MissionStep(w, dt || DT, false); w.events.length = 0; };
  const fresh = (seed, start) => { const w = ww2NewMission({ mode: 'deck' }, seed || 1); if (start === 'launch') ww2DeckPlace(w, 'launch'); return w; };
  const run = (w, pilot, done, limit) => { for (let i = 0; i < 60 * (limit || 200); i++) { if (w.me.alive && !w.deck.fade) pilot(w, DT); step(w); if (done(w.deck)) return true; } return false; };
  const auto = () => { const st = ww2DeckPilotState(); return (w, dt) => ww2DeckAutopilot(w, st, dt); };
  const human = (seed) => { const h = ww2DeckHuman({ seed }); return (w, dt) => h.step(w, dt); };
  const landed = (d) => d.phase === 'stopped' || d.phase === 'failed' || d.bolters > 0;
  // ---------- 49 시드: 착함 · 이함 ----------
  for (const [name, make] of [['auto', auto], ['human', human]]) {
    const R = res[name] = { landed: 0, wires: [0, 0, 0, 0, 0, 0], sink: 0, sinkMax: 0, offMax: 0, fails: {}, launch: 0, run: 0, runMax: 0 };
    for (let seed = 1; seed <= 49; seed++) {
      const w = fresh(seed), d = w.deck;
      run(w, make(seed), landed);
      if (d.phase === 'stopped' && d.last.wire) {
        const L = d.last; R.landed++; R.wires[L.wire - 1]++; R.sink += L.sink; R.sinkMax = Math.max(R.sinkMax, L.sink); R.offMax = Math.max(R.offMax, Math.abs(L.offset));
        ok(w.me.alive && w.me.onGround && Math.abs(w.me.pos[1] - D.deckY - w.me.spec.gearH) < 1e-9 && w.me.deck.u === 0 && L.g >= D.arrestGMin - 1e-9 && L.g <= D.arrestGMax + 1e-9, name + ' seed ' + seed + ': trapped aircraft must rest on the deck after a 1.5 to 2.5 G stop: ' + L.g);
      } else { const c = d.bolters ? 'bolter' : d.failCode || 'timeout'; R.fails[c] = (R.fails[c] || 0) + 1; }
      const w2 = fresh(seed, 'launch'), d2 = w2.deck;
      run(w2, make(seed), (x) => x.launches > 0 || x.phase === 'failed', 60);
      if (d2.launches) { R.launch++; R.run += d2.run; R.runMax = Math.max(R.runMax, d2.run); }
    }
    R.sink /= Math.max(1, R.landed); R.run /= Math.max(1, R.launch);
    ok(R.launch === 49 && R.runMax <= 250, name + ': every bomb-loaded takeoff from the stern must succeed within 250 m: ' + R.launch + '/49 max ' + Math.round(R.runMax));
  }
  ok(res.auto.landed === 49, 'automatic landing must succeed 49/49: ' + res.auto.landed + ' ' + JSON.stringify(res.auto.fails));
  ok(res.human.landed >= 30 && res.human.landed <= 41, 'the human-like pilot must land 60 to 85 percent (30 to 41 of 49): ' + res.human.landed + ' ' + JSON.stringify(res.human.fails));
  ok(res.human.wires.filter((n) => n > 0).length >= 3, 'human-like landings must spread over at least three wires: ' + res.human.wires);
  // ---------- 갑판 위 정지: 60초, dt 셋, 배가 직진 · 선회 ----------
  for (const dt of [0.05, 1 / 60, 1 / 144]) for (const turn of [0, 0.02]) {
    const w = fresh(3, 'launch'), d = w.deck; d.ship.turnRate = turn;
    let drift = 0, sunk = 0, hd = 0;
    const [x0, z0] = ww2MidwayLocal(d.ship, w.me.pos), h0 = d.ship.heading, p0 = d.ship.pos.slice();
    for (let t = 0; t < 60; t += dt) {
      step(w, dt);
      const [x, z] = ww2MidwayLocal(d.ship, w.me.pos);
      drift = Math.max(drift, Math.hypot(x - x0, z - z0));
      sunk = Math.max(sunk, Math.abs(w.me.pos[1] - D.deckY - w.me.spec.gearH));
      hd = Math.max(hd, Math.abs(ww2DeckWrap(Math.atan2(w.me.B.f[0], w.me.B.f[2]) - d.ship.heading)));
    }
    const tag = 'dt ' + dt.toFixed(4) + ' turn ' + turn;
    ok(w.me.alive && w.me.onGround && drift < 1e-6 && sunk < 1e-9 && hd < 1e-9, tag + ': a parked aircraft must not slide or sink: ' + JSON.stringify([drift, sunk, hd]));
    ok(Math.hypot(d.ship.pos[0] - p0[0], d.ship.pos[2] - p0[2]) > (turn ? 500 : 590) && (turn ? Math.abs(d.ship.heading - h0) > 1.1 : d.ship.heading === h0), tag + ': the ship must have moved');
    ok(Math.abs(V.dot(V.sub(w.me.vel, ww2DeckPointVel(d.ship, w.me.pos)), [1, 1, 1])) < 1e-9, tag + ': velocity equals the deck point velocity');
    ok(Math.abs(w.me.ias - (D.shipSpeed + D.windSpeed)) < 0.6 || turn, tag + ': wind over deck about 15 m/s: ' + w.me.ias);
  }
  // ---------- 선회하는 배 위에서의 착함 활주 · 제동 ----------
  {
    const w = fresh(4, 'launch'), d = w.deck; d.ship.turnRate = 0.01; d.task = 'land'; d.phase = 'rollout';
    Object.assign(w.me.deck, { z: -110, u: 27, armed: true, hz: -117, touch: { sink: 2, offset: 0, z: -110, kmh: 150 } });
    for (let i = 0; i < 600; i++) step(w);
    ok(d.last && d.last.wire === 1 && d.landings.length === 1, 'a rollout on a turning deck must trap and stop: ' + JSON.stringify(d.last));
  }
  // ---------- 접지 경계 ----------
  const touch = (o) => {
    const w = fresh(1), d = w.deck, p = w.me, s = d.ship, c = Object.assign({ x: 0, z: -97, sink: 2, bank: 0, pitch: 4, wheels: null, gear: true, closing: 27 }, o);
    const dt = 1 / 240, wheels = c.wheels == null ? c.sink * dt / 2 : c.wheels;
    p.gear = c.gear;
    p.pos = ww2MidwayToWorld(s, c.x, c.z, D.deckY + p.spec.gearH + wheels);
    const F = [Math.sin(s.heading), 0, Math.cos(s.heading)];
    p.vel = V.add(V.mul(F, s.speed + c.closing), [0, -c.sink, 0]);
    const f = [F[0] * Math.cos(c.pitch * D2R), Math.sin(c.pitch * D2R), F[2] * Math.cos(c.pitch * D2R)], r = V.cross([0, 1, 0], F), u = V.cross(f, r), b = c.bank * D2R;
    p.B = { r: rotV(r, f, -b), u: rotV(u, f, -b), f };
    Object.assign(p.deck, { x: c.x, z: c.z - c.closing * dt, w: wheels + c.sink * dt });
    step(w, dt);
    return { w, d, p, code: p.alive ? (p.onGround ? 'down' : 'air') : p.deck.fail };
  };
  const expect = (o, code, label) => { const t = touch(o); ok(t.code === code, label + ': expected ' + code + ', got ' + t.code); return t; };
  expect({ sink: 6.4 }, 'down', 'sink 6.4 m/s');
  expect({ sink: 6.6 }, 'hard', 'sink 6.6 m/s');
  expect({ bank: 14 }, 'down', 'bank 14 deg right'); expect({ bank: -14 }, 'down', 'bank 14 deg left');
  expect({ bank: 16 }, 'bank', 'bank 16 deg'); expect({ bank: -16 }, 'bank', 'bank -16 deg');
  expect({ pitch: 19 }, 'down', 'pitch 19'); expect({ pitch: 22 }, 'pitch', 'pitch 22'); expect({ pitch: -9 }, 'pitch', 'pitch -9');
  expect({ z: -123.8, wheels: -0.5 }, 'down', 'half a metre low over the ramp is forgiven');
  expect({ z: -123.8, wheels: -0.8 }, 'ramp', 'ramp strike');
  expect({ z: -123.8, wheels: -6 }, 'ramp', 'flying into the stern');
  expect({ z: -126, wheels: -0.8 }, 'air', 'astern of the deck is still air');
  expect({ x: 12.9 }, 'down', 'centre 12.9 m off the centreline stays on deck');
  expect({ x: -13.4, wheels: -0.1 }, 'air', 'beyond the deck edge is a miss');
  expect({ gear: false, wheels: -1.3 }, 'gearUp', 'gear up landing');
  expect({ x: 10, z: 15 }, 'island', 'island collision');
  expect({ wheels: 20, sink: 0, x: 10, z: 15 }, 'air', 'passing above the island');
  // 옆으로 구르면 떨어진다
  {
    const t = touch({ x: 12.9, z: -60 });
    t.p.deck.yaw = 0.5; t.p.throttle = 0;
    for (let i = 0; i < 600 && t.p.alive; i++) step(t.w);
    ok(!t.p.alive && t.p.deck.fail === 'overboard', 'rolling off the side falls into the sea: ' + t.p.deck.fail);
  }
  // 와이어 번호: 접지 지점에 따라 1~6, 지나치면 볼터
  for (const [z, wire] of [[-117, 1], [-104.5, 1], [-99.5, 2], [-93.5, 3], [-87.5, 4], [-81.5, 5], [-76, 6]]) {
    const t = touch({ z });
    for (let i = 0; i < 600 && t.d.phase !== 'stopped'; i++) step(t.w);
    ok(t.d.phase === 'stopped' && t.d.last.wire === wire, 'touchdown at z ' + z + ' catches wire ' + wire + ': ' + (t.d.last && t.d.last.wire));
  }
  // 접지 때 조종간을 당기고 있어도 와이어 전에는 튀어 오르지 않는다
  {
    const t = touch({ z: -104 });
    for (let i = 0; i < 300 && t.d.phase !== 'stopped'; i++) { t.p.ctrl.pitch = 1; t.p.throttle = 0.5; step(t.w); }
    ok(t.d.phase === 'stopped' && t.d.last.wire, 'holding back pressure at touchdown still traps');
  }
  // 볼터: 그대로 다시 이함, 실패로 세지 않고 선수 너머에서 접근 위치로
  {
    const t = touch({ z: -55 });
    let flew = false, back = false;
    for (let i = 0; i < 60 * 60; i++) {
      if (!t.w.deck.fade && t.w.me === t.p) { t.p.throttle = 1; t.p.ctrl.pitch = t.p.onGround ? 0.8 : clamp((3 - t.p.vel[1]) * 0.08, -0.3, 0.3); t.p.ctrl.roll = clamp(-ww2DeckBank(t.p) * 2 - t.p.w.p * 0.4, -1, 1); }
      step(t.w);
      if (t.w.me === t.p && !t.p.onGround && t.p.alive) flew = true;
      if (t.w.me !== t.p) { back = true; break; }
    }
    ok(flew && back && t.d.bolters === 1 && t.d.crashes === 0 && t.d.phase === 'approach' && t.d.attempts === 2, 'bolter, go around and restart from the approach: ' + JSON.stringify([flew, back, t.d.bolters, t.d.crashes, t.d.phase, t.d.failCode]));
    const b = touch({ z: -55 });
    for (let i = 0; i < 1200 && b.d.phase !== 'stopped'; i++) { b.p.throttle = 0; b.p.brake = true; step(b.w); }
    ok(b.d.phase === 'stopped' && b.d.last.wire === null, 'braking after a bolter stops without a wire');
  }
  // ---------- 실패 → 재시작, 두 번 실패 → 자동 ----------
  {
    const w = fresh(2), d = w.deck;
    const crash = () => { const p = w.me; p.pos[1] = 0.5; for (let i = 0; i < 400 && w.me === p; i++) step(w); return w.me !== p; };
    ok(!ww2DeckToggleAuto(w) && !d.auto, 'no automatic landing before two failures');
    ok(crash() && d.phase === 'approach' && d.fails.land === 1 && !w.over, 'a crash restarts the approach and does not fail the mission');
    ok(!ww2DeckToggleAuto(w), 'still no automatic landing after one failure');
    ok(crash() && d.fails.land === 2, 'second failure counted');
    ok(w.me.alive && !d.auto, 'automatic landing is offered, not forced');
    ok(ww2DeckToggleAuto(w) && d.auto, 'Y turns the automatic landing on');
    run(w, () => {}, (x) => x.phase === 'stopped' || x.phase === 'failed');
    ok(d.phase === 'stopped' && d.last.auto === true && d.fails.land === 0 && !d.auto, 'the automatic landing traps and resets the counter: ' + d.phase);
    // 멈춘 뒤: 재무장 → 함미 대기 위치
    run(w, () => {}, (x) => x.task === 'launch' && !x.fade, 10);
    const [x, z] = ww2MidwayLocal(d.ship, w.me.pos);
    ok(d.phase === 'launch' && w.me.ordnance && w.me.onGround && Math.abs(x) < 1e-6 && Math.abs(z - D.spotZ) < 1e-6 && w.me.throttle === 0, 'rearmed at the stern for takeoff ' + JSON.stringify([d.phase, x, z]));
    // 이함 실패 두 번 → 자동 이함
    const sink = () => { const p = w.me; p.onGround = false; p.pos = ww2MidwayToWorld(d.ship, 40, 0, 0.5); for (let i = 0; i < 400 && w.me === p; i++) step(w); };
    sink(); sink();
    ok(d.fails.launch === 2 && d.task === 'launch' && d.phase === 'launch', 'two failed takeoffs restart at the stern: ' + JSON.stringify([d.fails, d.phase]));
    ok(ww2DeckToggleAuto(w), 'automatic takeoff offered');
    run(w, () => {}, (x) => x.launches > 0 || x.phase === 'failed', 60);
    ok(d.launches === 1 && d.fails.launch === 0 && !d.auto, 'automatic takeoff succeeds');
    run(w, auto(), (x) => x.task === 'land' && !x.fade, 90);
    ok(d.phase === 'approach' && !w.me.ordnance && w.me.alive, 'after the climb out the next approach starts without the bomb');
  }
  // ---------- 다른 임무는 불변: 갑판 표면 없음 ----------
  for (const mode of ['bob0710', 'free', 'midway']) { const w = ww2NewMission({ mode }, 1); ok(!w.deck && w.planes.every((p) => !p.surface && !p.deck), mode + ': no deck surface or wind outside the practice'); }
  // 접근 안내
  {
    const w = fresh(1), d = w.deck, p = w.me;
    ok(Math.abs(ww2DeckVref(p) - ww2StallSpeed(p) * D.vrefK) < 1e-9 && ww2DeckVref(p) > 35 && ww2DeckVref(p) < 50, 'approach speed comes from the stall speed: ' + ww2DeckVref(p));
    const set = (x, dist, dh) => { d.lso.t = 0; p.deck.x = x; p.deck.z = D.aimZ - dist; p.deck.w = dist * Math.tan(D.glide) + dh; p.ias = ww2DeckVref(p); ww2DeckLso(w, DT); return d.lso.text; };
    ok(set(0, 1000, 0).indexOf('좋다') === 0, 'on the glide path');
    ok(set(0, 1000, 25).indexOf('높다') >= 0, 'high'); ok(set(0, 1000, 11).indexOf('높다') >= 0, 'high stays on inside the hysteresis band'); ok(set(0, 1000, 5).indexOf('높다') < 0, 'high clears');
    ok(set(0, 1000, -25).indexOf('낮다') >= 0, 'low');
    ok(set(40, 1000, 0).indexOf('왼쪽') >= 0, 'right of centre: come left'); ok(set(-40, 1000, 0).indexOf('오른쪽') >= 0, 'left of centre: come right');
    ok(set(0, 60, 0).indexOf('착함!') === 0, 'cut call close in');
    ok(set(0, 150, -6).indexOf('복행') === 0, 'wave off when low close in');
    ok(set(0, 100, 0).indexOf('복행') === 0, 'wave off latches');
  }
  return { res, fails };
})()
`;
function runDeckCheck() {
  const out = new vm.Script(DECK_BODY, { filename: 'ww2_deck_check' }).runInContext(loadWw2());
  return { res: out.res, fails: Array.from(out.fails) };
}

// 격납고 '착함' → 입력 → 그리기 → 일시정지 → 격납고 복귀
function runDeckScreenCheck() {
  const fails = [];
  const ok = (c, m) => { if (!c) fails.push('deck screen: ' + m); };
  const store = makeStorage(), s = makeScreen(fails, store), G = s.G, get = (c) => vm.runInContext(c, s.sandbox);
  ok(get('JSON.stringify([WW2_DECK.wires, WW2_DECK.halfW, WW2_DECK.halfL, WW2_DECK.deckY, WW2_DECK.island]) === JSON.stringify([WW2_DECK_WIRES, WW2_US_DECK.W, WW2_US_DECK.L, WW2_US_DECK.deckY, WW2_US_DECK.island])'), 'deck.js constants match midway_scene.js');
  s.click('mode:deck'); G.render();
  ok(G.S.opts.mode === 'deck' && !G.S.hits.some((h) => h.act.indexOf('plane:') === 0 || h.act.indexOf('belt:') === 0), 'the practice tab has no aircraft or belt buttons');
  const before = JSON.stringify(store.data);
  s.click('launch');
  let W = G.world;
  ok(!!W && W.mode === 'deck' && W.me.key === 'sbd3' && W.me.gear && W.me.flaps && W.me.hook, 'launch starts the practice in landing configuration');
  const frames = (n) => { for (let i = 0; i < n; i++) { G.step(1 / 60); if (i % 30 === 0) G.render(); } };
  const draw = () => { const seen = [], ft = s.g2d.fillText; s.g2d.fillText = (t) => { seen.push(String(t)); }; try { G.render(); } finally { if (ft) s.g2d.fillText = ft; else delete s.g2d.fillText; } return seen; };
  frames(120);
  let text = draw();
  ok(text.some((t) => t.indexOf('LSO') === 0) && text.some((t) => t.indexOf('목표') >= 0) && text.some((t) => t.indexOf('착륙장치') >= 0), 'HUD shows the LSO, target speed and gear state');
  ok(!text.some((t) => t.indexOf('80~110') >= 0 || t.indexOf('NaN') >= 0 || t.indexOf('undefined') >= 0), 'no fixed 80 to 110 text, NaN or undefined');
  const hp = s.sandbox.ww2HudPlayer(G.S);
  ok(Math.abs(hp.pos[1] - (W.me.pos[1] - W.me.spec.gearH - 17.5)) < 1e-9 && Math.abs(Math.hypot(...hp.vel) - W.me.ias / Math.sqrt(get('ww2Rho(WW2.world.me.pos[1])') / 1.225)) < 0.5, 'HUD tapes read height above the deck and airspeed: ' + JSON.stringify([hp.pos[1], Math.hypot(...hp.vel), W.me.ias]));
  // 일시정지
  s.key('KeyP'); const t0 = W.t, pos = W.me.pos.slice(); G.render();
  ok(G.S.hits.some((h) => h.act === 'hangar') && G.S.hits.some((h) => h.act === 'resume'), 'pause menu has resume and hangar');
  s.key('KeyP');
  // Backspace 두 번: 탈출도 사망도 없다
  s.key('Backspace'); s.key('Backspace'); frames(5);
  ok(G.world === W && W.me.alive && !W.playerOut && !W.over, 'the bail keys do nothing harmful in the practice');
  // 갑판 위에서 카메라는 갑판 아래로 가지 않는다
  get('ww2DeckPlace(WW2.world, "launch")'); G.step(1 / 60); G.render();
  W.me.B = { r: W.me.B.r, u: get('rotV(WW2.world.me.B.u, WW2.world.me.B.r, -0.9)'), f: get('rotV(WW2.world.me.B.f, WW2.world.me.B.r, -0.9)') };
  G.render();
  ok(get('CAM.pos[1]') >= 17.5 + 1.2 - 1e-9, 'camera stays above the deck: ' + get('CAM.pos[1]'));
  // 이함: 키로 스로틀 전개
  get('ww2DeckPlace(WW2.world, "launch")'); W = G.world;
  s.fire('keydown', { code: 'Space' });
  let pulled = false;
  for (let i = 0; i < 60 * 30 && !W.deck.launches; i++) { if (!pulled && W.me.ias > 39) { s.fire('keydown', { code: 'KeyS' }); pulled = true; } if (pulled && !W.me.onGround) s.fire('keyup', { code: 'KeyS' }); G.step(1 / 60); if (i % 30 === 0) G.render(); }
  s.fire('keyup', { code: 'Space' }); s.fire('keyup', { code: 'KeyS' });
  ok(W.deck.launches === 1 && W.me.alive, 'takeoff with Space and S: ' + W.deck.phase);
  // 암전 중 그리기, Y 키(실패 전에는 무시)
  s.key('KeyY'); ok(!W.deck.auto, 'Y does nothing before two failures');
  W.deck.fails[W.deck.task] = 2; text = draw(); ok(text.some((t) => t.indexOf('[Y]') === 0), 'the automatic option is shown after two failures');
  s.key('KeyY'); ok(W.deck.auto, 'Y turns automatic control on'); frames(30); frames(60);
  // 격납고로 갔다 다시: 잔존 상태 없음, 저장 불변
  s.key('KeyP'); s.click('hangar');
  ok(G.world === null, 'back to the hangar');
  G.render();
  s.click('launch'); const w2 = G.world;
  ok(w2 !== W && w2.deck.crashes === 0 && w2.deck.fails.land === 0 && !w2.deck.auto && w2.deck.phase === 'approach' && w2.deck.landings.length === 0, 'a new practice starts clean');
  ok(JSON.stringify(store.data) === before, 'the practice writes no campaign or save data: ' + JSON.stringify(store.data));
  // 두 번째 볼터도 세고, 갑판 끝에서 굴러 떨어지면 '다시 떴다' 라고 하지 않는다
  {
    const b = makeScreen(fails), run = (c) => vm.runInContext(c, b.sandbox);
    b.G.S.opts.mode = 'deck'; b.G.start();
    const said = [], ev = b.G.world.events, push = ev.push.bind(ev);
    ev.push = (e) => { said.push(e.text); return push(e); };
    // 갑판 중심선의 (z) 위치에 바퀴를 갑판 5cm 위로 놓는다
    const put = (z, rel, thr) => run('(() => { const W = WW2.world, p = W.me, s = W.deck.ship, F = [Math.sin(s.heading), 0, Math.cos(s.heading)];'
      + 'p.B = { r: V.cross([0, 1, 0], F), u: [0, 1, 0], f: F.slice() }; p.pos = ww2MidwayToWorld(s, 0, ' + z + ', s.deckY + p.spec.gearH + 0.05);'
      + 'p.vel = V.add(ww2DeckPointVel(s, p.pos), [F[0] * ' + rel + ', -2, F[2] * ' + rel + ']); p.deck.w = 0.05; p.w.p = p.w.q = p.w.r = 0; p.throttle = ' + thr + '; W.deck.fade = null; })()');
    const tick = (n) => { for (let i = 0; i < n; i++) b.G.step(1 / 60); };
    b.fire('keydown', { code: 'Space' });
    for (let k = 0; k < 2; k++) { put(-70, 28, 1); b.fire('keydown', { code: 'KeyS' }); tick(240); b.fire('keyup', { code: 'KeyS' }); }
    b.fire('keyup', { code: 'Space' });
    ok(b.G.world.deck.bolters === 2, 'every bolter is counted: ' + b.G.world.deck.bolters);
    run('ww2DeckPlace(WW2.world, "approach")'); said.length = 0;
    put(-40, 18, 0); tick(300);
    ok(b.G.world.deck.task === 'land' && !said.some((t) => t.indexOf('다시 떴다') === 0), 'rolling off the bow is not announced as taking off again: ' + said.join(' | '));
    // 좁은 화면: 실패 원인 · Y 안내가 무전 창(아래 가운데) 위에 있다
    b.sandbox.innerWidth = 1024; b.sandbox.innerHeight = 640; b.fire('resize', {});
    const d = b.G.world.deck; d.phase = 'failed'; d.failCode = 'ramp'; d.fails.land = 2;
    const at = [], ft = b.g2d.fillText;
    b.g2d.fillText = (t, x, y) => { if (/램프 스트라이크|\[Y\]/.test(String(t))) at.push(y); };
    b.G.render();
    if (ft) b.g2d.fillText = ft; else delete b.g2d.fillText;
    ok(at.length === 2 && at.every((y) => y < 300), 'deck notices stay above the radio window on 1024x640: ' + JSON.stringify(at));
  }
  return fails;
}

function runWw2Check() {
  const ctx = loadWw2();
  const out = new vm.Script(BODY, { filename: 'ww2_check' }).runInContext(ctx);
  out.fails.push(...runScreenCheck());
  out.fails.push(...runBob0818ScreenCheck());
  out.fails.push(...runBob0915ScreenCheck());
  out.fails.push(...runCampaignScreenCheck());
  out.fails.push(...runBeltScreenCheck());
  const mid = runMidwayCheck();
  out.res.midway = mid.res;
  out.fails.push(...mid.fails);
  const mid1 = runMidway1Check();
  out.res.midway1 = mid1.res;
  out.fails.push(...mid1.fails);
  out.fails.push(...runMidwayScreenCheck());
  out.fails.push(...runMidwayDeckCheck());
  const deck = runDeckCheck();
  out.res.deck = deck.res;
  out.fails.push(...deck.fails);
  out.fails.push(...runDeckScreenCheck());
  const batch = runBatchCheck();
  out.res.batch = batch.res;
  out.fails.push(...batch.fails);
  out.fails.push(...runMidwayCinemaCheck());
  out.fails.push(...runWw2SoundCheck());
  return out;
}

module.exports = { runWw2Check, runBatchCheck, runMidwayCheck, runMidway1Check, runMidwayScreenCheck, runMidwayDeckCheck, runDeckCheck, runDeckScreenCheck, runMidwayCinemaCheck, runWw2SoundCheck };

if (require.main === module) {
  const { res, fails } = runWw2Check();
  if (process.argv.includes('-v')) console.log(JSON.stringify(res, (k, v) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v), 1));
  for (const f of fails) console.log('[FAIL] ' + f);
  console.log(fails.length ? `WW2 CHECK FAILED: ${fails.length}` : 'WW2 CHECK OK');
  process.exit(fails.length ? 1 : 0);
}
