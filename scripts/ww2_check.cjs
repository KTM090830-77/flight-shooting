#!/usr/bin/env node
// 2차대전 모드 검사: 비행 모델 성능이 기준값 근처인지, 스핀·음의 G·토크·기총·AI 와 임무(폭격·이착륙·재보급·탈출·교체)가 동작하는지 DOM 없이 확인한다.
// 단독 실행: node scripts/ww2_check.cjs  (-v 로 측정값 출력). scripts/audit.cjs 도 불러 쓴다.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const GAME = path.join(__dirname, '..', 'public', 'game');
const FILES = ['math.js', 'ww2/data.js', 'ww2/fm.js', 'ww2/guns.js', 'ww2/ai.js', 'ww2/mission.js'];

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
  const FIGHTERS = Object.keys(WW2_AIRCRAFT).filter((k) => !WW2_AIRCRAFT[k].bomber);
  for (const key of FIGHTERS) {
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
  for (const key of FIGHTERS) {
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
    ok(w.me !== p && w.me.isPlayer && w.me.alive && !w.playerOut && !w.over && w.casualties === 0, 'take over a wingman after bailing out: ' + w.playerOut);
    const hurt = mission({}, 4); hurt.me.hp.pilot = 1;
    ok(ww2Bail(hurt) && hurt.injury === '중상' && hurt.casualties === 1, 'a serious injury costs a pilot: ' + hurt.injury);
    run(hurt, 30);
    ok(hurt.casualties === 1 && ww2Result(hurt).casualties === 1, 'the same pilot is counted once: ' + hurt.casualties);
    const low = mission({}, 4), lowPlane = low.me; lowPlane.pos[1] = 80;
    ok(!ww2Bail(low) && lowPlane.hp.pilot === 0, 'bail out too low must fail');
    run(low, 5);
    ok(low.me !== lowPlane && low.casualties === 1, 'a failed bail out costs a pilot: ' + low.casualties);
    const mates = mission({}, 4);
    const [a, b, c] = mates.planes.filter((x) => x.side === 'raf' && x !== mates.me);
    a.hp.pilot = 0; ww2Kill(a, '조종사 피격');
    ww2Kill(b, '날개 파손');
    c.pos[1] = 60; ww2Kill(c, '꼬리 파손');
    run(mates, 3);
    ok(a.pilotOutcome === '전사' && c.pilotOutcome === '전사' && (b.pilotOutcome === '무사' || b.pilotOutcome === '경상') && mates.chutes.length === 1, 'wingmen bail out: ' + [a.pilotOutcome, b.pilotOutcome, c.pilotOutcome]);
    ok(mates.casualties === 2 && JSON.stringify(ww2Result(mates).matePilots) === JSON.stringify([['전사', 2], [b.pilotOutcome, 1]]), 'wingman losses count once: ' + mates.casualties);
    const early = mission({}, 4);
    early.me.hp.pilot = 0; ww2Kill(early.me, '조종사 피격');
    ww2End(early, 'test');
    ok(early.result.casualties === 1, 'a death just before the mission ends still counts');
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
      for (; t < sec && p.alive && p.hp.engine > 0; t += DT) {
        level(p, 2000);
        if (each) each(p);
        ww2StepPlane(p, DT);
        max = Math.max(max, p.temp);
      }
      return { p, t, max };
    };
    for (const key of FIGHTERS) {
      const boost = fly(key, 290, (p) => { p.throttle = 1; p.wep = true; });
      ok(boost.p.hp.engine === 30 && boost.max <= WW2_HEAT.capC + 0.5, key + ' boost within the limit must not overheat: ' + boost.max.toFixed(0));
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
    ok(WW2_AIRCRAFT.spit1.seal === 'partial' && WW2_AIRCRAFT.bf109e.seal === 'partial' && WW2_AIRCRAFT.do17z.seal === 'full', 'seal data');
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
    localStorage: { data: {}, getItem(k) { return k in this.data ? this.data[k] : null; }, setItem(k, v) { this.data[k] = String(v); } },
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
  let seed = 5;
  const rnd01 = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const CODES = ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyQ', 'KeyE', 'Space', 'ShiftLeft', 'AltLeft'];
  for (const mode of ['bob0710', 'duel', 'free']) {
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
    if (G.S.pilots !== 19 || sandbox.localStorage.data.ww2Pilots !== '19') fails.push('a seriously injured pilot must leave the roster: ' + G.S.pilots);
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
