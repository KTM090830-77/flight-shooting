// [ww2/guns.js] 기총 발사, 탄도(중력·항력), 부위별 피격. DOM 비의존.

// 기체 좌표 상자 [부위, 최소, 최대]. 앞에서부터 맞은 부위를 고른다.
function ww2HitBoxes(spec) {
  if (spec.hitBoxes) return spec.hitBoxes;
  const hs = spec.span / 2;
  return [
    ['pilot', [-0.34, 0.05, spec.cockpit[2] - 0.45], [0.34, 0.95, spec.cockpit[2] + 0.45]],
    ['fuel', [-0.45, -0.45, spec.fuelTankZ[0]], [0.45, 0.45, spec.fuelTankZ[1]]],
    ['engine', [-0.5, -0.55, 1.6], [0.5, 0.55, 4.3]],
    ['wingL', [-hs, -0.42, -0.7], [-0.55, 0.12, 1.3]],
    ['wingR', [0.55, -0.42, -0.7], [hs, 0.12, 1.3]],
    ['tail', [-1.9, -0.25, -5.6], [1.9, 1.5, -3.6]],
    ['fuselage', [-0.45, -0.55, -3.6], [0.45, 0.55, 1.6]],
  ];
}

// 선분이 상자와 만나는 첫 지점의 매개변수 (없으면 -1)
function ww2SegBox(a, b, min, max) {
  let t0 = 0, t1 = 1;
  for (let i = 0; i < 3; i++) {
    const d = b[i] - a[i];
    if (Math.abs(d) < 1e-9) {
      if (a[i] < min[i] || a[i] > max[i]) return -1;
      continue;
    }
    let u = (min[i] - a[i]) / d, v = (max[i] - a[i]) / d;
    if (u > v) { const s = u; u = v; v = s; }
    if (u > t0) t0 = u;
    if (v < t1) t1 = v;
    if (t0 > t1) return -1;
  }
  return t0;
}

function ww2Local(plane, pt) {
  const d = V.sub(pt, plane.pos);
  return [V.dot(d, plane.B.r), V.dot(d, plane.B.u), V.dot(d, plane.B.f)];
}

// gi 번 기총의 mi 번 총이 이번에 쏘는 탄종. 탄띠를 쓰지 않는 기총이면 undefined
function ww2BeltKind(p, gi, mi) {
  const belt = p.spec.guns[gi].belt && WW2_BELTS[p.belt];
  if (!belt) return undefined;
  const i = p.beltPos[gi][mi];
  p.beltPos[gi][mi] = (i + 1) % belt.rounds.length;
  return belt.rounds[i % belt.rounds.length];
}
// kind 는 WW2_ROUNDS 의 탄종 (없으면 탄종 효과 없음)
function ww2Damage(world, target, part, dmg, fromRear, attacker, shell, kind) {
  const rnd01 = world.rand;
  const round = (kind && WW2_ROUNDS[kind]) || {};
  const fireMul = round.fire || 1;
  const engineMul = (part === 'engine' || part === 'engineL' || part === 'engineR') && round.engine || 1;
  const bomber = !!target.spec.bomber;
  target.lastHit = part;
  target.damaged = true;
  target.hitT = world.t;
  if (attacker && attacker.isPlayer) target.byPlayer = true;
  if (bomber) {   // 폭격기 이탈 판정용 명중 수
    if (attacker && attacker.isPlayer) target.myHits = (target.myHits || 0) + (round.score || 1);
    else target.mateHits = (target.mateHits || 0) + (round.score || 1);
  }
  if (part === 'fuselage') {   // 동체: 가끔 조종선을 끊는다
    if (rnd01() < 0.08 * dmg) target.hp.tail = Math.max(0, target.hp.tail - dmg);
  } else {
    // 조종석 뒤 방탄판: 뒤에서 온 소구경탄은 절반쯤 막힌다. 방탄판이 없는 기체(spec.pilotArmor === false, A6M2)는 막지 않고 난수도 뽑지 않는다
    if (part === 'pilot' && !bomber && target.spec.pilotArmor !== false && !round.pierce && fromRear && dmg < 5 && rnd01() < 0.5) return;   // 철갑탄은 관통한다
    target.hp[part] = Math.max(0, target.hp[part] - dmg * engineMul);
  }
  // 액랭 엔진은 냉각수가 새고, 쌍발의 엔진실(engineL · engineR)은 불이 붙는다. 액랭 쌍발(Bf 110)은 둘 다 해당한다.
  // 단발은 liquidCooled === false(공랭 성형, SBD-3)일 때만 냉각수가 없다 (그때는 난수도 뽑지 않는다)
  const liquid = (part === 'engine' && target.spec.engine.liquidCooled !== false) || ((part === 'engineL' || part === 'engineR') && target.spec.engine.liquidCooled);
  if (liquid && rnd01() < 0.05 * dmg * engineMul) ww2PunctureCoolant(target, shell);
  if (part === 'fuel') ww2PunctureFuel(target, shell);
  if ((part === 'engineL' || part === 'engineR') && !target.fire && rnd01() < 0.004 * dmg * fireMul) target.fire = 0.001;
  if (part === 'fuel' && !target.fire && rnd01() < (target.hp.fuel <= 0 ? 0.5 : 0.015 * dmg * (bomber ? 0.3 : 1)) * fireMul) target.fire = 0.001;
  if (target.immune) ww2ImmuneFloor(target);   // 치명타 면역(미드웨이 2부의 플레이어): 아래 격추 판정에 걸리지 않는다
  if (target.hp.pilot <= 0) ww2Kill(target, '조종사 피격');
  else if (target.hp.wingL <= 0 || target.hp.wingR <= 0) ww2Kill(target, '날개 파손');
  else if (target.hp.tail <= 0) ww2Kill(target, '꼬리 파손');
  else if (target.hp.engineL <= 0 && target.hp.engineR <= 0) ww2Kill(target, '양쪽 엔진 정지');   // 쌍발만 해당 (단발은 engineL 이 없다)
}

// 방어 총좌 (폭격기 · 쌍발 호위기의 후방 기관총수): 사거리와 사각 안의 가장 가까운 적 전투기를 쏜다
function ww2FireTurrets(world, p, dt) {
  const spec = p.spec, g = spec.gun;
  for (let i = 0; i < spec.turrets.length; i++) {
    p.turretT[i] = Math.max(0, p.turretT[i] - dt);
    if (!p.alive || p.turretT[i] > 0 || p.turretAmmo[i] <= 0) continue;
    const t = spec.turrets[i];
    const muzzle = V.add(p.pos, V.add(V.add(V.mul(p.B.r, t.pos[0]), V.mul(p.B.u, t.pos[1])), V.mul(p.B.f, t.pos[2])));
    const axis = V.norm(V.add(V.add(V.mul(p.B.r, t.dir[0]), V.mul(p.B.u, t.dir[1])), V.mul(p.B.f, t.dir[2])));
    let best = null, bd = 350;
    for (const e of world.planes) {
      if (e.side === p.side || !e.alive || e.gone) continue;
      const d = V.dist(e.pos, muzzle);
      if (d < bd && V.angle(V.sub(e.pos, muzzle), axis) < t.cone * D2R) { best = e; bd = d; }
    }
    if (!best) continue;
    // 짧게 끊어 쏜다
    const burst = (world.t + i * 0.7) % 2.2 < 1.1;
    p.turretT[i] = burst ? 60 / g.rpm : 0.2;
    if (!burst) continue;
    const tof = bd / g.muzzle;
    const aim = V.add(best.pos, V.mul(V.sub(best.vel, p.vel), tof));
    aim[1] += 0.5 * G0 * tof * tof;
    const dir = V.norm(V.add(V.norm(V.sub(aim, muzzle)), [(world.rand() - 0.5) * 2 * g.spread, (world.rand() - 0.5) * 2 * g.spread, (world.rand() - 0.5) * 2 * g.spread]));
    p.turretAmmo[i]--; world.shots++;
    world.bullets.push({ pos: muzzle, prev: muzzle, vel: V.add(p.vel, V.mul(dir, g.muzzle)), t: 0, g, owner: p, tracer: world.shots % 4 === 0 });
  }
}

function ww2FireGuns(world, p, firing, dt) {
  const spec = p.spec;
  for (let gi = 0; gi < spec.guns.length; gi++) {
    const g = spec.guns[gi];
    p.gunT[gi] = Math.max(0, p.gunT[gi] - dt);
    if (!firing || !p.alive) continue;
    let guard = 0;
    while (p.gunT[gi] <= 0 && p.ammo[gi] > 0 && guard++ < 4) {
      p.gunT[gi] += 60 / g.rpm;
      for (let mi = 0; mi < g.pos.length; mi++) {
        const m = g.pos[mi];
        if (p.ammo[gi] <= 0) break;
        p.ammo[gi]--; p.fired++;
        const muzzle = V.add(p.pos, V.add(V.add(V.mul(p.B.r, m[0]), V.mul(p.B.u, m[1])), V.mul(p.B.f, m[2])));
        // 수렴 거리에서 조준선과 만나도록 겨눈다 (탄 낙하만큼 살짝 위로)
        const tof = spec.converge / g.muzzle;
        const aim = V.add(p.pos, V.add(V.mul(p.B.f, spec.converge), V.mul(p.B.u, spec.cockpit[1] + 0.5 * G0 * tof * tof * 1.1)));
        const dir = V.norm(V.add(V.sub(aim, muzzle), [(world.rand() - 0.5) * 2 * g.spread * spec.converge, (world.rand() - 0.5) * 2 * g.spread * spec.converge, (world.rand() - 0.5) * 2 * g.spread * spec.converge]));
        world.shots++;
        const bullet = { pos: muzzle, prev: muzzle, vel: V.add(p.vel, V.mul(dir, g.muzzle)), t: 0, g, owner: p, tracer: world.shots % 5 === 0 };
        const kind = ww2BeltKind(p, gi, mi);
        if (kind) { bullet.kind = kind; if (WW2_ROUNDS[kind].tracer) bullet.tracer = true; }
        world.bullets.push(bullet);
      }
    }
  }
}

function ww2StepBullets(world, dt) {
  const keep = [];
  for (const b of world.bullets) {
    b.t += dt;
    b.prev = b.pos;
    b.vel = V.madd(V.mul(b.vel, Math.max(0, 1 - b.g.drag * dt)), [0, -G0, 0], dt);
    b.pos = V.madd(b.pos, b.vel, dt);
    let hit = false;
    for (const t of world.planes) {
      // 같은 편은 맞지 않는다
      if (t === b.owner || t.side === b.owner.side || !t.alive || t.gone) continue;
      const far = t.spec.span + 10 + 900 * dt;
      const dx = b.pos[0] - t.pos[0], dy = b.pos[1] - t.pos[1], dz = b.pos[2] - t.pos[2];
      if (dx * dx + dy * dy + dz * dz > far * far) continue;
      // 표적의 이동을 반영해 상대 선분으로 판정한다
      const a = ww2Local(t, V.madd(b.prev, t.vel, dt)), c = ww2Local(t, b.pos);
      const reach = V.len(V.sub(c, a)) + 8;
      if (Math.abs(a[0]) > reach || Math.abs(a[1]) > reach || Math.abs(a[2]) > reach) continue;
      let best = 2, part = null;
      for (const [name, min, max] of t.boxes || (t.boxes = ww2HitBoxes(t.spec))) {
        const s = ww2SegBox(a, c, min, max);
        if (s >= 0 && s < best) { best = s; part = name; }
      }
      if (part) {
        b.owner.hits++;
        const fx = { pos: V.add(b.prev, V.mul(V.sub(b.pos, b.prev), best)), t: 0, shell: !!b.g.shell };
        if (b.kind && WW2_ROUNDS[b.kind].flash) fx.flash = true;
        world.hitFx.push(fx);
        ww2Damage(world, t, part, b.g.dmg, c[2] > a[2], b.owner, !!b.g.shell, b.kind);
        hit = true;
        break;
      }
    }
    if (!hit && b.t < 1.4 && b.pos[1] > 0) keep.push(b);
  }
  world.bullets = keep;
  for (const fx of world.hitFx) fx.t += dt;
  world.hitFx = world.hitFx.filter((fx) => fx.t < 0.25);
}

function ww2NewWorld(seed) {
  let s = (seed || 1) >>> 0;
  return {
    t: 0, planes: [], bullets: [], hitFx: [], shots: 0, over: null, overT: 0,
    rand: () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; },
  };
}
