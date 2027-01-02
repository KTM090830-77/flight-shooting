// [ww2/fm.js] 프로펠러기 비행 모델: 양력·항력, 과급 엔진과 프로펠러 추력, 토크, 실속·스핀, 냉각, 연료, 지상 활주·착륙. DOM 비의존.
// p.ground(x, z) 가 'land' 를 돌려주는 곳에만 착륙할 수 있다. 없으면 어디든 닿는 순간 추락이다.
// math.js 의 V, clamp, rotateBasis 를 쓴다. 회전 부호: w = [-q, r, -p] (q 기수 올림, r 기수 오른쪽, p 오른쪽 롤).

const WW2_FM = { overheatC: 120, maxStep: 1 / 90, flapCl: 0.45, flapCd: 0.075, gearCd: 0.022, maxSink: 4.5 };

// 비상 출력 종류. heat 는 발열 배수. 물·메탄올 분사와 아산화질소는 그 장치를 단 기체를 넣을 때 추가한다
const WW2_WEP_TYPES = { boost: { label: '과급압 해제', heat: 1.2 } };
// 열 · 냉각 · 누출 (게임 설계값)
const WW2_HEAT = {
  capC: 110, maxC: 200, autoRadiator: 0.95,
  coolantEnough: 0.7, coolingDry: 0.1,          // 냉각수가 70% 아래면 냉각이 나빠지고, 바닥나면 10% 만 남는다
  recoverBelowC: 80, recoverPerDeg: 0.01,        // (80 - 온도) x 0.01 초 / 초
  overRate: [0.03, 0.15], overRamp: 60, overDmg: [3, 8],
  sealT: 12,
};
// 방루 등급별로 구멍이 막히지 않고 남는 비율 [7.7mm 급, 20mm]
const WW2_SEAL = { none: [1, 1], partial: [0.35, 0.6], full: [0, 0.3] };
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
    hp: Object.assign({}, spec.hp || WW2_FIGHTER_HP),
    fuel: spec.fuel * (o.fuelFrac == null ? 1 : o.fuelFrac),
    gear: false, flaps: false, brake: false, onGround: false, ground: null,
    coolantLeak: false, coolant: 1, leakCool: 0, leakFixed: 0, leakSeal: 0, wepOver: 0, wepHits: 0, rand: Math.random,
    fire: 0, alive: true, deadBy: null,
    ammo: spec.guns.map((g) => g.ammo * g.pos.length),
    gunT: spec.guns.map(() => 0),
    belt: o.belt || 'std', beltPos: spec.guns.map((g) => g.pos.map((_, i) => i)),   // 탄띠 구성과 총마다의 순환 칸. 재보급해도 유지한다
    turretAmmo: (spec.turrets || []).map(() => spec.gun.ammo),
    turretT: (spec.turrets || []).map(() => 0),
    fired: 0, hits: 0,
    // 급강하 브레이크(spec.diveBrake 가 있는 기체만): diveBrake 는 조종사가 고른 상태(J 로 전환), diveBrakeExt 는 실제로 펴진 정도 0~1
    diveBrake: false, diveBrakeExt: 0,
    // 투하 무장(spec.ordnance)을 달았는가. opts.ordnance 가 참일 때만 단다. 달려 있는 동안 ww2Mass 가 그 질량을 더한다
    ordnance: !!(o.ordnance && spec.ordnance),
  };
}
// 지금 질량 (kg): 기체 + 달고 있는 투하 무장. 무장이 없으면 spec.mass 그대로다
function ww2Mass(p) { return p.ordnance ? p.spec.mass + p.spec.ordnance.massKg : p.spec.mass; }
// 치명타 면역(p.immune)의 하한: 조종사 · 날개 · 꼬리 · 엔진이 0 이 되지 않게 한다 (최대치 대비 비율). 지면 · 수면 충돌은 막지 않는다
const WW2_IMMUNE_FLOOR = { pilot: 0.34, wingL: 0.15, wingR: 0.15, tail: 0.15, engine: 0.2, engineL: 0.2, engineR: 0.2 };
function ww2ImmuneFloor(p) {
  const max = p.spec.hp || WW2_FIGHTER_HP;
  for (const k in WW2_IMMUNE_FLOOR) if (p.hp[k] != null) p.hp[k] = Math.max(p.hp[k], max[k] * WW2_IMMUNE_FLOOR[k]);
  if (p.fire > 10) p.fire = 10;   // 화재로 죽지 않게 타이머를 묶는다 (면역이 풀리면 남은 시간만큼 탄다)
}

function ww2Kill(p, why) {
  if (!p.alive) return;
  p.alive = false;
  p.deadBy = why;
}

// 피격 부위의 남은 상태 (0~1)
function ww2Health(p, part) {
  const max = (p.spec.hp || WW2_FIGHTER_HP)[part];
  return clamp(p.hp[part] / max, 0, 1);
}

// 착륙장치를 내리거나 플랩을 편 상태까지 반영한 1G 실속 속도 (IAS, m/s)
function ww2StallSpeed(p) {
  const s = p.spec;
  return Math.sqrt(2 * ww2Mass(p) * G0 / (1.225 * s.S * (s.clMax + (p.flaps ? WW2_FM.flapCl : 0))));
}

// 엔진이 낼 수 있는 출력 비율 (손상 반영). 쌍발은 남은 쪽만 낸다
function ww2EngineFactor(p) {
  const one = (part) => { const h = ww2Health(p, part); return h <= 0 ? 0 : 0.35 + 0.65 * h; };
  return p.hp.engineL == null ? one('engine') : (one('engineL') + one('engineR')) / 2;
}

// 냉각수 · 과열 · 비상 출력 초과가 적용되는 액랭 엔진 부위. 공랭(Do 17, 단발 SBD-3 의 engine.liquidCooled === false)은 빈 목록이다.
// 단발은 liquidCooled 를 적지 않으면 액랭으로 본다. 쌍발도 냉각수 · 온도는 기체 하나의 상태로 둔다 (게임 단순화: 한쪽이 뚫려도 양쪽이 함께 뜨거워진다)
function ww2CooledParts(p) {
  if (p.hp.engine != null) return p.spec.engine.liquidCooled === false ? [] : ['engine'];
  return p.spec.engine.liquidCooled ? ['engineL', 'engineR'] : [];
}
// 냉각수 구멍 하나. 가벼우면 약 5분, 여러 곳이 뚫리면 약 1분 안에 엔진이 멈춘다
function ww2PunctureCoolant(p, shell) {
  p.coolantLeak = true;
  p.leakCool = Math.min(1 / 45, p.leakCool + (shell ? 1 / 90 : 1 / 300));
}
// 연료탱크 구멍 하나. 방루 등급(spec.seal)에 따라 곧 막히는 몫과 계속 새는 몫이 나뉜다
function ww2PunctureFuel(p, shell) {
  const rate = shell ? 0.5 : 0.06;   // kg/s
  const open = WW2_SEAL[p.spec.seal || 'none'][shell ? 1 : 0];
  p.leakFixed = Math.min(2, p.leakFixed + rate * open);
  p.leakSeal = Math.min(3, p.leakSeal + rate * (1 - open));
}
function ww2StepEngine(p, rho, iasMs, dt) {
  const spec = p.spec, H = WW2_HEAT, wepSpec = spec.engine.wep;
  // 비상 출력은 제한 시간이 지나도 풀리지 않는다. 그 대신 무작위로 엔진이 상한다
  const wep = p.wep && p.throttle > 0.95;
  const over = wep && p.wepLeft <= 0;
  if (wep) p.wepLeft = Math.max(0, p.wepLeft - dt);
  // 음의 G: 부력식 기화기(Merlin)는 연료가 끊긴다
  if (spec.engine.negGCut) {
    if (p.G < -0.05) { p.negT += dt; p.posT = 0; } else if (p.G > 0.3) { p.posT += dt; if (p.posT > 1.0) p.negT = 0; }
    if (p.negT > 0.25) p.cut = true;
    if (p.cut && p.posT > 1.0) p.cut = false;
  }
  const factor = ww2EngineFactor(p);
  const full = p.cut || p.fuel <= 0 || factor <= 0 ? 0 : ww2EnginePower(spec, p.pos[1], wep);
  const power = full * factor * p.throttle;
  p.leakSeal *= Math.exp(-dt / H.sealT);
  p.fuel = Math.max(0, p.fuel - (power * spec.sfc / 3.6e6 + p.leakFixed + p.leakSeal) * dt);
  p.coolant = Math.max(0, p.coolant - p.leakCool * dt);
  // 냉각기: 자동이면 온도에 맞춰 여닫는다. 손으로 다루는 것보다 효율이 조금 낮다
  if (p.assist.radiator) p.rad = clamp(p.rad + (p.temp > 98 ? 0.4 : p.temp < 85 ? -0.3 : 0) * dt, 0.15, 1);
  // 발열은 스로틀 기준이다: 손상돼 출력이 줄어도 그 기체의 최대 출력을 쓰면 정상 최대 출력만큼 뜨거워진다
  const load = full * p.throttle / spec.engine.rated.peak;
  const fill = H.coolingDry + (1 - H.coolingDry) * Math.min(1, p.coolant / H.coolantEnough);
  const cooling = (p.assist.radiator ? H.autoRadiator : 1) * (0.45 + 0.55 * p.rad) * Math.sqrt(Math.max(0.25, iasMs / 100)) * fill;
  let target = Math.min(H.maxC, 15 + 78 * Math.pow(load, 1.5) * (wep ? WW2_WEP_TYPES[wepSpec.type].heat : 1) / cooling);
  // 제한 시간 안의 비상 출력은 엔진과 냉각 계통이 멀쩡하면 과열까지 가지 않는다
  const cooled = ww2CooledParts(p);
  if (wep && !over && p.coolant >= 1 && cooled.every((part) => ww2Health(p, part) >= 1)) target = Math.min(target, H.capC);
  p.temp += (target - p.temp) * Math.min(1, dt / 45);
  if (p.temp > WW2_FM.overheatC) for (const part of cooled) p.hp[part] = Math.max(0, p.hp[part] - (p.temp - WW2_FM.overheatC) * 0.02 * dt);
  if (over) {
    p.wepOver += dt;
    const rate = H.overRate[0] + (H.overRate[1] - H.overRate[0]) * Math.min(1, p.wepOver / H.overRamp);
    for (const part of cooled) {   // 쌍발은 엔진마다 따로 상한다
      if (p.hp[part] > 0 && p.rand() < rate * dt) {
        p.hp[part] = Math.max(0, p.hp[part] - (H.overDmg[0] + (H.overDmg[1] - H.overDmg[0]) * p.rand()));
        p.wepHits++;
      }
    }
  } else if (p.wepLeft > 5) p.wepOver = 0;
  // 80도 아래로 식히면 비상 출력 시간이 조금씩 돌아온다. 차가울수록 빠르다
  if (!wep && p.temp < H.recoverBelowC) p.wepLeft = Math.min(wepSpec.limit, p.wepLeft + (H.recoverBelowC - p.temp) * H.recoverPerDeg * dt);
  return power;
}function ww2StepPlane(p, dt) {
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
  // p.surface(움직이는 갑판, deck.js)가 있으면 갑판 위는 갑판 상대 좌표로, 공중은 바람 속 공기 좌표로 적분한다. 없으면 지면 높이 0 · 바람 없음
  if (p.onGround) { if (p.surface) ww2DeckGroundStep(p, dt); else ww2GroundStep(p, dt); return; }
  const wind = p.surface ? p.surface.wind : null;
  if (wind) p.vel = V.sub(p.vel, wind);   // 여기부터 p.vel 은 대기속도 벡터 (균일한 바람이라 관성 좌표다)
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
  const flapCl = p.flaps ? WW2_FM.flapCl : 0;
  if (alpha <= stallA) cl += flapCl;
  const wl = ww2Health(p, 'wingL'), wr = ww2Health(p, 'wingR');
  cl *= 0.7 + 0.15 * (wl + wr);
  const AR = spec.span * spec.span / spec.S;
  let cd = spec.cd0 + cl * cl / (Math.PI * spec.e * AR) + 0.0035 * p.rad + 0.25 * beta * beta + 0.02 * (2 - wl - wr);
  if (spec.slats && cl > 1.0) cd += 0.09 * (cl - 1.0) * (cl - 1.0);
  if (p.flaps) cd += WW2_FM.flapCd;
  if (p.gear) cd += WW2_FM.gearCd;
  if (alpha > stallA) cd += 1.3 * Math.pow(Math.sin(Math.min(1.4, alpha - stallA + 0.08)), 2);
  // 급강하 브레이크: 천천히 펴지고 더 천천히 접힌다. 편 만큼 항력계수가 늘어난다 (spec.diveBrake 가 없는 기체는 건드리지 않는다)
  if (spec.diveBrake) {
    const db = spec.diveBrake;
    p.diveBrakeExt = p.diveBrake ? Math.min(1, p.diveBrakeExt + dt / db.deployT) : Math.max(0, p.diveBrakeExt - dt / db.retractT);
    cd += db.cd * p.diveBrakeExt;
  }
  const mass = ww2Mass(p);

  const perp = (a) => V.norm(V.sub(a, V.mul(vh, V.dot(a, vh))));
  const upP = perp(B.u), rtP = perp(B.r);
  const lift = q * spec.S * cl, drag = q * spec.S * cd, side = -q * spec.S * 0.55 * clamp(beta, -0.5, 0.5);

  // ---------- 엔진 · 프로펠러 ----------
  const power = ww2StepEngine(p, rho, iasMs, dt);
  const eff = spec.engine.propEff * (1 - 0.25 * Math.exp(-speed / 90));   // 저속에서는 프로펠러 효율이 낮다
  let thrust = Math.min(spec.engine.staticThrust * p.throttle, eff * power / Math.max(20, speed));
  if (power <= 0) thrust = -q * 0.12;   // 멈춘 프로펠러의 저항

  const aero = V.add(V.add(V.mul(upP, lift), V.mul(vh, -drag)), V.add(V.mul(rtP, side), V.mul(B.f, thrust)));
  const acc = V.add(V.mul(aero, 1 / mass), [0, -G0, 0]);
  p.G = V.dot(aero, B.u) / (mass * G0);
  p.vel = V.madd(p.vel, acc, dt);
  p.pos = V.madd(p.pos, p.vel, dt);

  // ---------- 조종 ----------
  const vs = ww2StallSpeed(p);   // 1G 실속 속도 (IAS)
  const auth = clamp(Math.pow(iasMs / vs, 2) / 1.8, 0.12, 1);                  // 저속에서 조종면이 헐거워진다
  const tail = 0.35 + 0.65 * ww2Health(p, 'tail');
  const wounded = p.hp.pilot < 6 ? 0.8 : 1;
  const faint = clamp(1 - Math.max(0, p.blackout - 0.6) * 2.2, 0.1, 1);
  const power01 = power / spec.engine.rated.peak;

  // 피치: 조종간은 받음각 명령. 1G 수평 비행 받음각을 중립으로 잡는다 (자동 트림)
  const trim = clamp((mass * G0 / Math.max(1, q * spec.S) - spec.cl0 - flapCl) / cla, -0.06, stallA * 0.8);
  const gMax = ww2Table(spec.stickG, ias) * wounded;
  const alphaG = (gMax * mass * G0 / Math.max(1, q * spec.S) - spec.cl0 - flapCl) / cla;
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
    for (const k of ['engine', 'engineL', 'engineR']) if (p.hp[k] != null) p.hp[k] = Math.max(0, p.hp[k] - 0.8 * dt);
    if (p.immune) ww2ImmuneFloor(p);   // 치명타 면역: 엔진 하한과 화재 타이머를 묶는다
    else if (p.fire > (spec.bomber ? 30 : 22)) ww2Kill(p, '화재');
  }
  if (!wind) { ww2Contact(p); return; }
  p.vel = V.add(p.vel, wind); p.pos = V.madd(p.pos, wind, dt);   // 대지 좌표로 돌려놓는다
  ww2DeckContact(p);
}

// 바퀴나 동체가 지면·수면에 닿았는지
function ww2Contact(p) {
  const gearH = p.spec.gearH;
  if (p.gear && p.pos[1] <= gearH) {
    const bank = Math.atan2(-p.B.r[1], p.B.u[1]), pitch = Math.asin(clamp(p.B.f[1], -1, 1));
    const soft = -p.vel[1] <= WW2_FM.maxSink && Math.abs(bank) < 12 * D2R && pitch > -8 * D2R && pitch < 20 * D2R && Math.hypot(p.vel[0], p.vel[2]) < 75;
    if (soft && p.ground && p.ground(p.pos[0], p.pos[2]) === 'land') {
      if (p.vel[1] > 0.5) return;   // 막 떠오르는 중
      p.onGround = true; p.pos[1] = gearH; p.vel[1] = 0; p.spin = 0;
      return;
    }
    p.pos[1] = Math.max(1, p.pos[1]); ww2Kill(p, '착륙 실패');
    return;
  }
  if (p.pos[1] <= 1) { p.pos[1] = 1; ww2Kill(p, '추락'); }
}

// 지상 활주: 추력 - 저항 - 구름/제동 마찰, 러더로 방향 조종
function ww2GroundStep(p, dt) {
  const spec = p.spec;
  let speed = Math.hypot(p.vel[0], p.vel[2]);
  let heading = Math.atan2(p.B.f[0], p.B.f[2]);
  p.G = 1; p.alpha = 0; p.beta = 0; p.stalled = false; p.buffet = 0; p.stallT = 0; p.spin = 0;
  p.blackout = Math.max(0, p.blackout - 0.35 * dt);
  const power = ww2StepEngine(p, ww2Rho(p.pos[1]), speed, dt);
  const thrust = power > 0 ? Math.min(spec.engine.staticThrust * p.throttle, spec.engine.propEff * 0.8 * power / Math.max(20, speed)) : 0;
  const drag = 0.5 * 1.225 * speed * speed * spec.S * (spec.cd0 + 0.05 + (p.flaps ? WW2_FM.flapCd : 0));
  const mass = ww2Mass(p), friction = mass * G0 * (0.04 + (p.brake ? 0.35 : 0));
  speed = Math.max(0, speed + (thrust - drag - friction) / mass * dt);
  heading += p.ctrl.yaw * 0.6 * Math.min(1, speed / 8) * dt;
  const vs = ww2StallSpeed(p);
  const fwd = [Math.sin(heading), 0, Math.cos(heading)];
  const pitch = speed > vs * 0.7 ? clamp(p.ctrl.pitch, 0, 1) * 9 * D2R : 0;
  const r = V.cross([0, 1, 0], fwd);
  const f = [fwd[0] * Math.cos(pitch), Math.sin(pitch), fwd[2] * Math.cos(pitch)];
  p.B.r = r; p.B.f = f; p.B.u = V.cross(f, r);
  p.w.p = 0; p.w.q = 0; p.w.r = 0;
  p.ias = speed;
  p.vel = V.mul(fwd, speed);
  p.pos = V.madd(p.pos, p.vel, dt);
  p.pos[1] = spec.gearH;
  if (p.ground && p.ground(p.pos[0], p.pos[2]) !== 'land') { ww2Kill(p, '착륙 실패'); return; }
  // 이륙: 실속 속도를 넘겨 당기거나, 충분히 빠르면 뜬다
  if ((speed > vs * 1.12 && p.ctrl.pitch > 0.2) || speed > vs * 1.45) {
    p.onGround = false;
    const up = 8 * D2R;
    p.B.f = [fwd[0] * Math.cos(up), Math.sin(up), fwd[2] * Math.cos(up)];
    p.B.u = V.cross(p.B.f, r);
    p.vel = [fwd[0] * speed, 2.5, fwd[2] * speed];
    p.pos[1] = spec.gearH + 0.3;
  }
}
