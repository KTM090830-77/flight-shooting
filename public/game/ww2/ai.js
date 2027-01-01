// [ww2/ai.js] 전투기 AI, 표적 선택, 폭격기 편대 비행. 플레이어와 같은 비행 모델을 조종간·스로틀로만 다룬다. DOM 비의존.

const WW2_AI_SKILL = {
  rookie: { label: '신병', react: 0.55, aimErr: 0.030, pull: 0.60, fireRange: 420, fireCone: 4.0 },
  regular: { label: '숙련', react: 0.28, aimErr: 0.014, pull: 0.72, fireRange: 360, fireCone: 2.6 },
  ace: { label: '에이스', react: 0.12, aimErr: 0.005, pull: 0.82, fireRange: 320, fireCone: 1.8 },
};

// 원하는 방향 dir 로 기수를 가져가는 조종 입력
function ww2SteerTo(p, dir, pullLimit) {
  const lx = V.dot(dir, p.B.r), ly = V.dot(dir, p.B.u), lz = V.dot(dir, p.B.f);
  const off = Math.acos(clamp(lz, -1, 1));
  const c = p.ctrl;
  if (off < 7 * D2R) {
    // 조준 구간: 날개를 크게 돌리지 않고 피치·러더로 미세 조정
    c.pitch = clamp(Math.atan2(ly, lz) * 9 + 0.05, -0.5, pullLimit);
    c.yaw = clamp(Math.atan2(lx, lz) * 7, -0.8, 0.8);
    c.roll = clamp(Math.atan2(lx, Math.max(0.05, ly)) * 0.4 - p.w.p * 0.3, -0.5, 0.5);
  } else {
    // 양력 방향을 표적 쪽으로 눕힌 뒤 당긴다
    const bank = Math.atan2(lx, ly);
    c.roll = clamp(bank * 1.8 - p.w.p * 0.35, -1, 1);
    c.pitch = Math.abs(bank) < 0.7 ? clamp(off * 2.2, 0, pullLimit) : 0.1;
    c.yaw = 0;
  }
}

// 탄이 날아가는 동안 적이 움직일 만큼 앞을 겨눈 방향 (조준 오차 포함)
function ww2LeadDir(p, foe, err, errMul) {
  const tof = V.dist(foe.pos, p.pos) / (p.spec.guns[0].muzzle * 0.82);
  const lead = V.add(foe.pos, V.mul(V.sub(foe.vel, p.vel), tof));
  lead[1] += 0.5 * G0 * tof * tof;
  return V.norm(V.add(V.norm(V.sub(lead, p.pos)), V.mul(err, errMul)));
}

// 반환값: 이번 프레임에 방아쇠를 당기는가
function ww2AiTrigger(p, foe, sk, ai) {
  if (!p.alive || !foe.alive || p.spin) return false;
  return V.dist(foe.pos, p.pos) < sk.fireRange && V.angle(p.B.f, ww2LeadDir(p, foe, ai.err, sk.aimErr)) < sk.fireCone * D2R;
}

function ww2AiStep(world, p, foe, dt) {
  const sk = WW2_AI_SKILL[p.skill] || WW2_AI_SKILL.regular;
  const ai = p.ai || (p.ai = { t: 0, mode: 'attack', modeT: 0, err: [0, 0, 0] });
  ai.t -= dt; ai.modeT += dt;
  if (!p.alive) return false;
  if (p.wepLeft <= 0) p.wep = false;   // AI 는 제한 시간을 넘기지 않는다

  // 급선회 중에는 입력을 그대로 두고 일정 주기로만 다시 판단한다 (반응 시간)
  if (ai.t > 0) return ww2AiTrigger(p, foe, sk, ai);
  ai.t = sk.react * (0.7 + 0.6 * world.rand()) * (V.dist(foe.pos, p.pos) < 600 ? 0.5 : 1);

  const spec = p.spec;
  const vs = Math.sqrt(2 * spec.mass * G0 / (1.225 * spec.S * spec.clMax));
  const rel = V.sub(foe.pos, p.pos), dist = V.len(rel), toFoe = V.norm(rel);
  const nose = V.dot(p.B.f, toFoe);                       // 1 이면 적이 정면
  const behind = V.dot(foe.B.f, toFoe);                   // 1 이면 내가 적의 뒤
  const big = !!foe.spec.bomber;
  const threat = !big && dist < 700 && V.dot(p.B.f, toFoe) < -0.4 && V.dot(foe.B.f, V.mul(toFoe, -1)) > 0.85;
  const energyAdv = (p.pos[1] - foe.pos[1]) + (V.dot(p.vel, p.vel) - V.dot(foe.vel, foe.vel)) / (2 * G0);

  p.throttle = 1;
  p.wep = p.temp < 105 && p.wepLeft > 0 && (threat || dist < 900);
  let dir, pull = sk.pull, mode = 'attack';
  const flat = V.norm([p.vel[0], 0, p.vel[2]]);
  const sink = -p.vel[1];

  if (p.pos[1] < 250 + Math.max(0, sink) * 5) {
    mode = 'ground'; dir = V.norm([flat[0], 0.6, flat[2]]); pull = 0.85;
  } else if (p.spin) {
    mode = 'spin';
  } else if (p.ias < vs * 1.25) {
    mode = 'speed'; dir = V.norm([flat[0], -0.25, flat[2]]); pull = 0.35;
  } else if (threat && foe.alive) {
    mode = 'defend';
    // 고속의 Bf 109 는 급강하로 떼어낸다. 그 밖에는 적 쪽으로 급선회.
    // 후방 기관총수가 있는 Bf 110 은 무거워 급강하에서 못 빠져나오므로 선회하며 총좌에 맡긴다
    if (spec.slats && !spec.turrets && p.pos[1] > 1800 && p.ias > 100) dir = V.norm([flat[0], -0.75, flat[2]]);
    else {
      const sideways = V.sub(toFoe, V.mul(p.B.f, V.dot(toFoe, p.B.f)));
      dir = V.norm(V.add(V.mul(V.norm(sideways), 1), V.mul(p.B.f, 0.35)));
      pull = Math.min(0.88, sk.pull + 0.1);
    }
  } else if (big && (dist < 130 || (ai.mode === 'peel' && ai.modeT < 3.5))) {
    // 폭격기 공격: 가까이 붙기 전에 옆 위로 빠져 총좌를 벗어난다
    const side = p.slot % 2 ? 1 : -1;
    mode = 'peel'; dir = V.norm([flat[0] + flat[2] * side * 0.9, 0.35, flat[2] - flat[0] * side * 0.9]); pull = 0.7;
  } else if (spec.slats && ai.mode === 'extend' && ai.modeT < 12 && dist < 1100) {
    // Bf 109: 선회전을 피하고 속도를 살려 벌린 뒤 다시 덤빈다
    mode = 'extend'; dir = V.norm([-toFoe[0], p.pos[1] < foe.pos[1] + 250 ? 0.18 : 0, -toFoe[2]]); pull = 0.7;
  } else if (spec.slats && dist < 450 && nose < 0.2 && behind < 0.6 && p.pos[1] > 600) {
    mode = 'extend'; dir = V.norm([-toFoe[0], 0, -toFoe[2]]); pull = 0.7;
  } else if (dist < 120 && nose < 0.5) {
    mode = 'break'; dir = V.norm([flat[0], 0.25, flat[2]]); pull = 0.5;   // 충돌 회피
  } else {
    if (world.rand() < 0.25) ai.err = [(world.rand() - 0.5) * 2, (world.rand() - 0.5) * 2, (world.rand() - 0.5) * 2];
    dir = ww2LeadDir(p, foe, ai.err, sk.aimErr);
    if (dist < (big ? 350 : 160) && behind > 0.7) p.throttle = big ? 0.6 : 0.5;   // 앞지르기 방지
  }
  ww2CoolEngine(p);

  if (mode !== ai.mode) { ai.mode = mode; ai.modeT = 0; }
  if (mode === 'spin') {
    p.ctrl.yaw = -p.spin; p.ctrl.pitch = -0.3; p.ctrl.roll = 0; p.throttle = 0.3;
    ai.t = 0.1;
    return false;
  }
  ww2SteerTo(p, dir, pull);
  if (p.ias < vs * 1.5) p.ctrl.pitch = Math.min(p.ctrl.pitch, 0.4);
  return ww2AiTrigger(p, foe, sk, ai);
}

// 과열이거나 냉각수가 새면 출력을 줄인다
function ww2CoolEngine(p) {
  if (p.temp > 108) { p.throttle = Math.min(p.throttle, 0.6); p.wep = false; }
  else if (p.coolantLeak) p.throttle = Math.min(p.throttle, 0.75);
}
// 표적 선택 (2초마다 갱신). RAF 는 폭격기가 먼저이되 꼬리를 문 적기는 상대한다. 호위기는 편대에 다가온 RAF 기를 노린다
function ww2PickTarget(world, p, dt) {
  p.pickT = (p.pickT || 0) - dt;
  const cur = p.target;
  if (p.pickT > 0 && cur && cur.alive && !cur.gone) return cur;
  p.pickT = 1.5 + world.rand();
  let chaser = null, chaserD = 900, near = null, nearD = Infinity;
  const bombers = [];
  for (const e of world.planes) {
    if (e.side === p.side || !e.alive || e.gone) continue;
    if (e.spec.bomber) { bombers.push(e); continue; }
    const rel = V.sub(e.pos, p.pos), d = V.len(rel);
    if (d < nearD) { near = e; nearD = d; }
    if (d < chaserD && V.dot(p.B.f, rel) < 0 && V.dot(e.B.f, rel) < -0.8 * d) { chaser = e; chaserD = d; }
  }
  let pick = null;
  if (p.side === 'raf') {
    const armed = bombers.filter((b) => !b.released && !b.aborted);
    const list = armed.length ? armed : bombers;
    pick = chaser || (list.length ? list[(p.slot * 2) % list.length] : (nearD < 8000 ? near : null));
  } else {
    const form = world.form;
    const guarding = form ? near && V.dist(near.pos, form.pos) < 3500 : nearD < 6000;
    pick = chaser || (guarding || nearD < 1200 ? near : null);
  }
  p.target = pick;
  return pick;
}

// 표적이 없을 때: 지정한 지점으로 간다
function ww2Cruise(p, point) {
  const to = V.sub(point, p.pos);
  const dir = V.norm([to[0], clamp(to[1], -250, 250), to[2]]);
  p.throttle = 0.8; p.wep = false;
  ww2CoolEngine(p);
  if (p.pos[1] < 400) ww2SteerTo(p, V.norm([p.B.f[0], 0.5, p.B.f[2]]), 0.6);
  else ww2SteerTo(p, dir, 0.45);
}

// 폭격기: 편대 자리(또는 귀환 방향)를 지키며 수평 비행
function ww2BomberStep(world, p) {
  const form = world.form;
  const heading = Math.atan2(p.B.f[0], p.B.f[2]);
  let want = p.home ? Math.PI : 0, alt = form.pos[1] + p.offset[1], speed = form.speed;
  if (!p.home) {
    const dx = form.pos[0] + p.offset[0] - p.pos[0], dz = form.pos[2] + p.offset[2] - p.pos[2];
    want = clamp(dx * 0.002, -0.25, 0.25);
    speed = form.speed + clamp(dz * 0.05, -12, 12);
  }
  let err = want - heading;
  while (err > Math.PI) err -= 2 * Math.PI;
  while (err < -Math.PI) err += 2 * Math.PI;
  const bank = Math.atan2(-p.B.r[1], p.B.u[1]);
  p.ctrl.roll = clamp((clamp(err * 1.2, -0.45, 0.45) - bank) * 2 - p.w.p * 0.4, -1, 1);
  const climb = clamp((alt - p.pos[1]) * 0.05, -6, 6);
  p.ctrl.pitch = clamp((climb - p.vel[1]) * 0.03 - p.w.q * 0.2 + (1 / Math.max(0.6, Math.cos(bank)) - 1) * 0.5, -0.4, 0.6);
  p.ctrl.yaw = 0;
  p.throttle = clamp(p.throttle + (speed - V.len(p.vel)) * 0.002, 0.2, 1);
}
