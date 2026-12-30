// [ww2/guns.js] 기총 발사, 탄도(중력·항력), 부위별 피격. DOM 비의존.

// 기체 좌표 상자 [부위, 최소, 최대]. 앞에서부터 맞은 부위를 고른다.
function ww2HitBoxes(spec) {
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

function ww2Damage(world, target, part, dmg, fromRear) {
  const rnd01 = world.rand;
  target.lastHit = part;
  target.damaged = true;
  if (part === 'fuselage') {   // 동체: 가끔 조종선을 끊는다
    if (rnd01() < 0.08 * dmg) target.hp.tail = Math.max(0, target.hp.tail - dmg);
  } else {
    // 조종석 뒤 방탄판: 뒤에서 온 소구경탄은 절반쯤 막힌다
    if (part === 'pilot' && fromRear && dmg < 5 && rnd01() < 0.5) return;
    target.hp[part] = Math.max(0, target.hp[part] - dmg);
  }
  if (part === 'engine' && rnd01() < 0.05 * dmg) target.coolantLeak = true;
  if (part === 'fuel' && !target.fire && rnd01() < (target.hp.fuel <= 0 ? 0.5 : 0.015 * dmg)) target.fire = 0.001;
  if (target.hp.pilot <= 0) ww2Kill(target, '조종사 피격');
  else if (target.hp.wingL <= 0 || target.hp.wingR <= 0) ww2Kill(target, '날개 파손');
  else if (target.hp.tail <= 0) ww2Kill(target, '꼬리 파손');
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
      for (const m of g.pos) {
        if (p.ammo[gi] <= 0) break;
        p.ammo[gi]--; p.fired++;
        const muzzle = V.add(p.pos, V.add(V.add(V.mul(p.B.r, m[0]), V.mul(p.B.u, m[1])), V.mul(p.B.f, m[2])));
        // 수렴 거리에서 조준선과 만나도록 겨눈다 (탄 낙하만큼 살짝 위로)
        const tof = spec.converge / g.muzzle;
        const aim = V.add(p.pos, V.add(V.mul(p.B.f, spec.converge), V.mul(p.B.u, spec.cockpit[1] + 0.5 * G0 * tof * tof * 1.1)));
        const dir = V.norm(V.add(V.sub(aim, muzzle), [(world.rand() - 0.5) * 2 * g.spread * spec.converge, (world.rand() - 0.5) * 2 * g.spread * spec.converge, (world.rand() - 0.5) * 2 * g.spread * spec.converge]));
        world.shots++;
        world.bullets.push({ pos: muzzle, prev: muzzle, vel: V.add(p.vel, V.mul(dir, g.muzzle)), t: 0, g, owner: p, tracer: world.shots % 5 === 0 });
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
      if (t === b.owner || !t.alive) continue;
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
        world.hitFx.push({ pos: V.add(b.prev, V.mul(V.sub(b.pos, b.prev), best)), t: 0, shell: !!b.g.shell });
        ww2Damage(world, t, part, b.g.dmg, c[2] > a[2]);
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
