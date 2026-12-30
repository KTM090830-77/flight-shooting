// [ww2/fm.js] 프로펠러기 비행 모델: 양력·항력, 과급 엔진과 프로펠러 추력, 토크, 실속·스핀, 냉각. DOM 비의존.
// math.js 의 V, clamp, rotateBasis 를 쓴다. 회전 부호: w = [-q, r, -p] (q 기수 올림, r 기수 오른쪽, p 오른쪽 롤).

const WW2_FM = { overheatC: 120, maxStep: 1 / 90 };

function ww2Rho(h) { return 1.225 * Math.pow(Math.max(0.2, 1 - 2.25577e-5 * Math.max(0, h)), 4.2559); }

function ww2Table(tbl, x) {
  if (x <= tbl[0][0]) return tbl[0][1];
  for (let i = 1; i < tbl.length; i++) {
    if (x <= tbl[i][0]) {
      const [x0, y0] = tbl[i - 1], [x1, y1] = tbl[i];
      return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
    }
  }
  return tbl[tbl.length - 1][1];
}

// 과급기: 해면에서 전개 고도까지 오르다가 그 위에서는 공기 밀도를 따라 줄어든다
function ww2CurvePower(c, h) {
  if (h <= c.peakAlt) return c.sl + (c.peak - c.sl) * Math.max(0, h) / c.peakAlt;
  return c.peak * Math.pow(ww2Rho(h) / ww2Rho(c.peakAlt), 1.1);
}
function ww2EnginePower(spec, h, wep) {
  const rated = ww2CurvePower(spec.engine.rated, h);
  return wep ? Math.max(rated, ww2CurvePower(spec.engine.wep, h)) : rated;
}

function ww2NewPlane(key, pos, heading, speed, opts) {
  const spec = WW2_AIRCRAFT[key];
  const o = opts || {};
  const f = [Math.sin(heading), 0, Math.cos(heading)];
  return {
    key, spec, side: spec.side, isPlayer: !!o.isPlayer,
    pos: pos.slice(), vel: V.mul(f, speed), B: { r: V.cross([0, 1, 0], f), u: [0, 1, 0], f: f.slice() },
    w: { p: 0, q: 0, r: 0 },
    ctrl: { pitch: 0, roll: 0, yaw: 0 },
    throttle: 0.85, wep: false, wepLeft: spec.engine.wep.limit, rad: 0.5, temp: 80,
    assist: Object.assign({ rudder: false, radiator: true }, o.assist || {}),
    G: 1, alpha: 0, beta: 0, ias: speed * Math.sqrt(ww2Rho(pos[1]) / 1.225),
    stalled: false, stallT: 0, spin: 0, recoverT: 0, negT: 0, posT: 0, cut: false,
    blackout: 0, buffet: 0,
    hp: { engine: 30, pilot: 6, wingL: 90, wingR: 90, tail: 35, fuel: 25 },
    coolantLeak: false, fire: 0, alive: true, deadBy: null,
    ammo: spec.guns.map((g) => g.ammo * g.pos.length),
    gunT: spec.guns.map(() => 0),
    fired: 0, hits: 0,
  };
}

function ww2Kill(p, why) {
  if (!p.alive) return;
  p.alive = false;
  p.deadBy = why;
}

// 피격 부위의 남은 상태 (0~1)
function ww2Health(p, part) {
  const max = { engine: 30, pilot: 6, wingL: 90, wingR: 90, tail: 35, fuel: 25 }[part];
  return clamp(p.hp[part] / max, 0, 1);
}

function ww2StepEngine(p, rho, iasMs, dt) {
  const spec = p.spec;
  const health = ww2Health(p, 'engine');
  if (p.wep && p.wepLeft <= 0) p.wep = false;
  const wep = p.wep && p.throttle > 0.95;
  if (wep) p.wepLeft = Math.max(0, p.wepLeft - dt);

  // 음의 G: 부력식 기화기(Merlin)는 연료가 끊긴다
  if (spec.engine.negGCut) {
    if (p.G < -0.05) { p.negT += dt; p.posT = 0; } else if (p.G > 0.3) { p.posT += dt; if (p.posT > 1.0) p.negT = 0; }
    if (p.negT > 0.25) p.cut = true;
    if (p.cut && p.posT > 1.0) p.cut = false;
  }

  const avail = health <= 0 || p.cut ? 0 : ww2EnginePower(spec, p.pos[1], wep) * (0.35 + 0.65 * health);
  const power = avail * p.throttle;

  // 냉각기: 자동이면 온도에 맞춰 여닫는다
  if (p.assist.radiator) p.rad = clamp(p.rad + (p.temp > 98 ? 0.4 : p.temp < 85 ? -0.3 : 0) * dt, 0.15, 1);
  const load = power / spec.engine.rated.peak;
  const cooling = (0.45 + 0.55 * p.rad) * Math.sqrt(Math.max(0.25, iasMs / 100)) * (p.coolantLeak ? 0.35 : 1);
  const target = 15 + 78 * Math.pow(load, 1.5) * (wep ? 1.2 : 1) / cooling;
  p.temp += (target - p.temp) * Math.min(1, dt / 45);
  if (p.temp > WW2_FM.overheatC) p.hp.engine = Math.max(0, p.hp.engine - (p.temp - WW2_FM.overheatC) * 0.02 * dt);
  return power;
}

function ww2StepPlane(p, dt) {
  const n = Math.max(1, Math.ceil(dt / WW2_FM.maxStep));
  for (let i = 0; i < n; i++) ww2Substep(p, dt / n);
}

function ww2Substep(p, dt) {
  const spec = p.spec, B = p.B, c = p.ctrl;
  if (!p.alive) {   // 추락하는 잔해
    p.vel = V.madd(V.mul(p.vel, 1 - 0.15 * dt), [0, -G0, 0], dt);
    p.pos = V.madd(p.pos, p.vel, dt);
    rotateBasis(B, [0.4, 0.3, -2.0], dt);
    if (p.pos[1] <= 0) { p.pos[1] = 0; p.vel = [0, 0, 0]; }
    return;
  }
  const speed = Math.max(1, V.len(p.vel));
  const vh = V.mul(p.vel, 1 / speed);
  const rho = ww2Rho(p.pos[1]);
  const iasMs = speed * Math.sqrt(rho / 1.225), ias = iasMs * 3.6;
  p.ias = iasMs;
  const q = 0.5 * rho * speed * speed;
  const vr = V.dot(vh, B.r), vu = V.dot(vh, B.u), vf = V.dot(vh, B.f);
  const alpha = Math.atan2(-vu, vf);
  const beta = Math.asin(clamp(vr, -1, 1));
  p.alpha = alpha; p.beta = beta;

  // ---------- 양력 · 항력 ----------
  const stallA = spec.stallDeg * D2R;
  const cla = (spec.clMax - spec.cl0) / stallA;
  const negA = -(0.9 + spec.cl0) / cla;
  let cl;
  if (alpha > stallA) cl = Math.max(0.75 * spec.clMax - 0.6 * (alpha - stallA - 0.09), 0.3) + Math.max(0, 1 - (alpha - stallA) / 0.09) * 0.25 * spec.clMax;
  else if (alpha < negA) cl = -0.65;
  else cl = spec.cl0 + cla * alpha;
  const wl = ww2Health(p, 'wingL'), wr = ww2Health(p, 'wingR');
  cl *= 0.7 + 0.15 * (wl + wr);
  const AR = spec.span * spec.span / spec.S;
  let cd = spec.cd0 + cl * cl / (Math.PI * spec.e * AR) + 0.0035 * p.rad + 0.25 * beta * beta + 0.02 * (2 - wl - wr);
  if (spec.slats && cl > 1.0) cd += 0.09 * (cl - 1.0) * (cl - 1.0);
  if (alpha > stallA) cd += 1.3 * Math.pow(Math.sin(Math.min(1.4, alpha - stallA + 0.08)), 2);

  const perp = (a) => V.norm(V.sub(a, V.mul(vh, V.dot(a, vh))));
  const upP = perp(B.u), rtP = perp(B.r);
  const lift = q * spec.S * cl, drag = q * spec.S * cd, side = -q * spec.S * 0.55 * clamp(beta, -0.5, 0.5);

  // ---------- 엔진 · 프로펠러 ----------
  const power = ww2StepEngine(p, rho, iasMs, dt);
  const eff = spec.engine.propEff * (1 - 0.25 * Math.exp(-speed / 90));   // 저속에서는 프로펠러 효율이 낮다
  let thrust = Math.min(spec.engine.staticThrust * p.throttle, eff * power / Math.max(20, speed));
  if (power <= 0) thrust = -q * 0.12;   // 멈춘 프로펠러의 저항

  const aero = V.add(V.add(V.mul(upP, lift), V.mul(vh, -drag)), V.add(V.mul(rtP, side), V.mul(B.f, thrust)));
  const acc = V.add(V.mul(aero, 1 / spec.mass), [0, -G0, 0]);
  p.G = V.dot(aero, B.u) / (spec.mass * G0);
  p.vel = V.madd(p.vel, acc, dt);
  p.pos = V.madd(p.pos, p.vel, dt);

  // ---------- 조종 ----------
  const vs = Math.sqrt(2 * spec.mass * G0 / (1.225 * spec.S * spec.clMax));   // 1G 실속 속도 (IAS)
  const auth = clamp(Math.pow(iasMs / vs, 2) / 1.8, 0.12, 1);                  // 저속에서 조종면이 헐거워진다
  const tail = 0.35 + 0.65 * ww2Health(p, 'tail');
  const wounded = p.hp.pilot < 6 ? 0.8 : 1;
  const faint = clamp(1 - Math.max(0, p.blackout - 0.6) * 2.2, 0.1, 1);
  const power01 = power / spec.engine.rated.peak;

  // 피치: 조종간은 받음각 명령. 1G 수평 비행 받음각을 중립으로 잡는다 (자동 트림)
  const trim = clamp((spec.mass * G0 / Math.max(1, q * spec.S) - spec.cl0) / cla, -0.02, stallA * 0.8);
  const gMax = ww2Table(spec.stickG, ias) * wounded;
  const alphaG = (gMax * spec.mass * G0 / Math.max(1, q * spec.S) - spec.cl0) / cla;
  const aMax = Math.max(trim, Math.min(stallA * 1.2, alphaG));
  const stick = clamp(c.pitch, -1, 1) * faint;
  const alphaCmd = stick >= 0 ? trim + stick * (aMax - trim) : trim + stick * (trim - negA * 0.85);
  const pathQ = V.dot(acc, upP) / Math.max(25, speed);
  const qTgt = clamp(pathQ + 3.2 * auth * tail * (alphaCmd - alpha), -1.6, 1.6);

  // 롤: 속도에 따른 최대 롤률, 저속 고출력에서는 토크가 왼쪽으로 민다
  const pMax = ww2Table(spec.roll, ias) * D2R * wounded;
  const torqueRoll = 0.16 * power01 * clamp(1.3 - iasMs / 110, 0, 1);
  let pTgt = clamp(c.roll, -1, 1) * faint * pMax * auth - (p.assist.rudder ? torqueRoll * 0.4 : torqueRoll) + (wr - wl) * 0.5;

  // 요: 러더는 옆미끄럼 명령. 자동 러더가 없으면 토크와 역요(adverse yaw)를 직접 잡아야 한다
  let betaCmd = -clamp(c.yaw, -1, 1) * 0.2 * tail;
  if (!p.assist.rudder) betaCmd += 0.085 * power01 * clamp(1.6 - iasMs / 100, 0, 1) + 0.07 * (p.w.p / Math.max(0.5, pMax));
  const pathR = V.dot(acc, rtP) / Math.max(25, speed);
  const rTgt = clamp(pathR + 2.6 * auth * (beta - betaCmd), -1.5, 1.5);

  // ---------- 실속 · 스핀 ----------
  const aboveStall = alpha > stallA && iasMs > 8;
  p.stalled = aboveStall;
  p.buffet = clamp((alpha - stallA * 0.82) / (stallA * 0.25), 0, 1);
  p.stallT = aboveStall ? p.stallT + dt : 0;
  p.noSpinT = Math.max(0, (p.noSpinT || 0) - dt);
  if (!p.spin && !p.noSpinT && p.stallT > 0.35 && (Math.abs(beta) > 0.045 || Math.abs(c.yaw) > 0.5)) p.spin = beta < 0 ? 1 : -1;

  if (p.spin) {
    const k = Math.min(1, 2.5 * dt);
    p.w.p += (p.spin * 2.3 - p.w.p) * k;
    p.w.r += (p.spin * 1.5 - p.w.r) * k;
    p.w.q += (pathQ + 2.0 * (stallA * 1.5 - alpha) - p.w.q) * k;
    // 회복: 반대쪽 러더를 차고 조종간을 당기지 않는다
    const antiSpin = c.yaw * p.spin < -0.5 && c.pitch <= 0.05;
    p.recoverT = antiSpin ? p.recoverT + dt : Math.max(0, p.recoverT - dt);
    if (p.recoverT > 1.0 || (iasMs > vs * 2.2)) { p.spin = 0; p.recoverT = 0; p.stallT = 0; p.noSpinT = 2; p.w.p *= 0.2; p.w.r *= 0.2; }
  } else {
    if (aboveStall) pTgt += (beta < 0.005 ? 1 : -1) * spec.stallSharp * 0.9;   // 날개 떨어짐
    p.w.p += (pTgt - p.w.p) * Math.min(1, 6 * dt);
    p.w.q += (qTgt - p.w.q) * Math.min(1, (3 + 5 * auth) * dt);
    p.w.r += (rTgt - p.w.r) * Math.min(1, 6 * dt);
  }
  rotateBasis(B, [-p.w.q, p.w.r, -p.w.p], dt);

  // ---------- 조종사 G · 화재 · 지면 ----------
  p.blackout = clamp(p.blackout + (p.G > 4.5 ? (p.G - 4.5) * 0.09 : -0.35) * dt, 0, 1);
  if (p.fire > 0) {
    p.fire += dt;
    p.hp.engine = Math.max(0, p.hp.engine - 0.8 * dt);
    if (p.fire > 22) ww2Kill(p, '화재');
  }
  if (p.pos[1] <= 1) { p.pos[1] = 1; ww2Kill(p, '추락'); }
}
