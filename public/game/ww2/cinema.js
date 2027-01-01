// [ww2/cinema.js] 미드웨이 연출: 배속 · 카메라 · 암전 자막 · 2부 진입 장면. 화면 전용이다(규칙은 midway.js, 이 파일은 phase 를 읽기만 한다).
// main.js 가 출격 때 ww2CinemaAttach 를 부른다. 붙이지 않은 월드(검사 · 모의)는 자막 · 진입 장면 없이 midway.js 의 기본 길이로 진행한다.
// 난수(world.rand)를 쓰지 않는다. 길이는 모두 실시간 초이고, 일시정지 중에는 ww2CinemaStep 이 불리지 않아 연출도 멈춘다.
//
//   ww2CinemaSpeed(world)   이번 프레임의 시뮬레이션 배속 (8 · 0.5 · 1)
//   ww2CinemaActive(world)  조종 · 사격 · 투하 · 재출격 입력을 막는 구간인가
//   ww2CinemaStep(world, dt) 시뮬레이션을 돌린 뒤 실시간 dt 로 한 번
//   ww2CinemaCamera(world)  연출 카메라면 CAM 을 정하고 true
//   ww2CinemaAudio()        { muffle: 0~1, gain: 0~1 } (사운드 단계가 읽는다)
const WW2_CINE = {
  fast: 8, slow: 0.5,
  shotMin: 1.5,                                        // 마지막 기 장면(0.5배속)의 최소 길이
  cardOut: 0.9, capStart: 1.1, capLen: 3.0, capFade: 0.6, cardLen: 10.3,   // 암전 → 자막 3개
  introLen: 9.5, introIn: 1.4, introMove: [4.2, 8.6],  // 진입 장면: 밝아지기 · 플레이어 기체로 옮겨 가는 구간
  guideT: 5, noteT: 3,
};
const WW2_CINE_PHASES = { tbd_dead: 1, tbd_last: 1, tbd_after: 1, card: 1, intro: 1 };
// 멀리 앞서가는 본대 (그림만). [앞, 오른쪽, 위] m
const WW2_CINE_BODY = [[330, -150, 45], [300, -185, 40], [290, -120, 36], [560, -20, 85], [530, -55, 80], [520, 15, 76], [820, -330, 60], [790, -365, 55], [780, -300, 51]];
let _ww2CineAudio = { muffle: 0, gain: 1 };

function ww2CinemaAudio() { return { muffle: _ww2CineAudio.muffle, gain: _ww2CineAudio.gain }; }
function ww2CinemaReset() { _ww2CineAudio = { muffle: 0, gain: 1 }; }
function ww2CinemaAttach(world) {
  ww2CinemaReset();
  if (!world || !world.midway) return;
  world.midway.show = { cardLen: WW2_CINE.cardLen, introLen: WW2_CINE.introLen };
  world.cine = { phase: world.midway.phase, t: 0, shotT: null, focus: null, blend: [0, 0, 0], dir: [0, 0, 1], impactT: 0, guideT: 0, note: null, bombs: 0, body: null, hitT: null };
}
const ww2CinemaPhase = (world) => (world && world.midway && world.cine ? world.midway.phase : null);
function ww2CinemaActive(world) { return !!WW2_CINE_PHASES[ww2CinemaPhase(world)]; }
function ww2CinemaHidesHud(world) { const p = ww2CinemaPhase(world); return p === 'tbd_last' || p === 'tbd_after' || p === 'card' || p === 'intro'; }
function ww2CinemaSpeed(world) {
  const p = ww2CinemaPhase(world);
  if (p === 'tbd_dead') return WW2_CINE.fast;
  if (p === 'tbd_last') return WW2_CINE.slow;
  // 살아 있는 채 바다에 박아 'tbd_last' 가 한 틱이어도 장면이 shotMin 초는 보이게 한다
  if (p === 'tbd_after' && world.cine.shotT != null && world.cine.shotT < WW2_CINE.shotMin) return WW2_CINE.slow;
  return 1;
}

// ---------- 카메라 자리 ----------
const _ww2Flat = (v, fallback) => { const l = Math.hypot(v[0], v[2]); return l > 1 ? [v[0] / l, 0, v[2] / l] : fallback; };
// 따라가는 TBD 의 뒤 · 옆 위
function _ww2CineChase(p) {
  const f = _ww2Flat(p.vel, _ww2Flat([p.B.f[0] * 10, 0, p.B.f[2] * 10], [0, 0, 1])), r = [f[2], 0, -f[0]];
  return { pos: [p.pos[0] - f[0] * 30 + r[0] * 12, Math.max(3, p.pos[1] + 8), p.pos[2] - f[2] * 30 + r[2] * 12], at: [p.pos[0] + f[0] * 12, p.pos[1] - 6, p.pos[2] + f[2] * 12] };   // 기체가 화면 가운데 위에 오게(무전 창에 가리지 않게)
}
// 마지막 기: 앞쪽 옆에서 가까이. 수면에 닿은 뒤에는 물기둥이 다 보이게 천천히 물러난다
function _ww2CineClose(p, dir, impactT) {
  const e = clamp(impactT / 0.7, 0, 1), k = 1 + 0.9 * e * (2 - e);
  const r = [dir[2], 0, -dir[0]];
  return { pos: [p.pos[0] + (r[0] * 19 + dir[0] * 10) * k, Math.max(3.5, p.pos[1] + 2) + 3.5 * k, p.pos[2] + (r[2] * 19 + dir[2] * 10) * k], at: [p.pos[0], p.pos[1] + 1 + 5 * e, p.pos[2]] };
}
function _ww2CineShot(world) {
  const c = world.cine, p = c.focus;
  if (!p) return null;
  return world.midway.phase === 'tbd_dead' ? _ww2CineChase(p) : _ww2CineClose(p, c.dir, c.impactT);
}
// 대상이나 구도를 바꿀 때: 지금 카메라 자리에서 새 자리로 미끄러지듯 옮긴다
function _ww2CineRefocus(world, p, phaseChange) {
  const c = world.cine, old = c.focus ? (c.prevShot || _ww2CineShot(world)) : null, prevPos = old ? V.add(old.pos, c.blend) : [CAM.pos[0], CAM.pos[1], CAM.pos[2]];
  c.focus = p;
  if (phaseChange) c.dir = _ww2Flat(p.vel, _ww2Flat([p.B.f[0] * 10, 0, p.B.f[2] * 10], c.dir));
  const now = _ww2CineShot(world);
  const d = V.sub(prevPos, now.pos);
  c.blend = V.len(d) < 1500 ? d : [0, 0, 0];   // 너무 멀면 그냥 자른다
}
// 다음에 따라갈 생존 VT-3: 지금 보던 기체에서 가장 가까운 기체
function _ww2CineNextFocus(world, from) {
  let best = null, bd = Infinity;
  for (const p of world.midway.vt3) {
    if (!p.alive || p.gone) continue;
    const d = V.dist(p.pos, from);
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

function ww2CinemaStep(world, dt) {
  if (!world || !world.midway || !world.cine) return;
  const mw = world.midway, c = world.cine, phase = mw.phase, changed = phase !== c.phase, from = c.phase;
  if (changed) {
    c.phase = phase; c.t = 0;
    if (phase === 'tbd_last') c.shotT = 0;
    if (phase === 'intro') {
      const me = world.me, f = _ww2Flat(me.vel, [0, 0, 1]);
      c.focus = null; c.shotT = null; c.blend = [0, 0, 0];
      c.body = { t0: world.t, pos: me.pos.slice(), f, r: [f[2], 0, -f[0]], speed: Math.hypot(me.vel[0], me.vel[2]) };
    }
    if (from === 'intro' && phase === 'sbd') c.guideT = WW2_CINE.guideT;
  }
  c.t += dt;
  if (c.shotT != null) c.shotT += dt;
  // 따라갈 기체
  if (phase === 'tbd_dead' || phase === 'tbd_last' || phase === 'tbd_after') {
    const k = Math.exp(-dt * 4.5);
    c.blend = [c.blend[0] * k, c.blend[1] * k, c.blend[2] * k];
    let want = c.focus;
    if (mw.lastPlane && (phase !== 'tbd_dead' || !mw.vt3.some((p) => p.alive))) want = mw.lastPlane;
    else if (!want || !want.alive || want.gone) want = _ww2CineNextFocus(world, (want || world.me).pos) || mw.lastPlane;
    if (want && (want !== c.focus || (changed && phase === 'tbd_last'))) _ww2CineRefocus(world, want, phase !== 'tbd_dead');
    if (c.focus && c.focus.mwImpactT != null) c.impactT += dt;
    c.prevShot = _ww2CineShot(world);
  }
  // 1 · 3번기 폭탄: 화면 밖에서 터지므로 글로도 알린다
  if (mw.part === 2 && mw.wingBombs && mw.wingBombs.length > c.bombs) {
    const b = mw.wingBombs[mw.wingBombs.length - 1];
    c.bombs = mw.wingBombs.length;
    c.note = { text: b.role === 'lead' ? '1번기 폭탄 폭발 — 함교 옆 해면, 빗나감' : '3번기 폭탄 폭발 — 함미 뒤 해면, 빗나감', t: WW2_CINE.noteT };
  }
  if (c.note) { c.note.t -= dt; if (c.note.t <= 0) c.note = null; }
  if (c.guideT > 0 && phase !== 'intro') c.guideT = Math.max(0, c.guideT - dt);
  if (mw.part === 2 && mw.akagiHitT != null) c.hitT = (c.hitT || 0) + dt;
  // 소리: 0.5배속부터 먹먹해지며 줄고, 진입 장면에서 돌아온다
  const want = phase === 'tbd_last' ? [1, 0.3] : phase === 'tbd_after' || phase === 'card' ? [1, 0] : [0, 1];
  const toward = (v, to, rate) => (v < to ? Math.min(to, v + rate * dt) : Math.max(to, v - rate * dt));
  _ww2CineAudio = { muffle: toward(_ww2CineAudio.muffle, want[0], 1.0), gain: toward(_ww2CineAudio.gain, want[1], 0.6) };
}

function _ww2CineLook(pos, at) {
  const f = V.norm(V.sub(at, pos)), r = V.norm(V.cross([0, 1, 0], f));
  CAM.pos = pos; CAM.f = f; CAM.r = r; CAM.u = V.cross(f, r);
}
function ww2CinemaCamera(world) {
  const phase = ww2CinemaPhase(world);
  if (!WW2_CINE_PHASES[phase]) return false;
  const c = world.cine, me = world.me;
  if (phase === 'intro') {
    const f = _ww2Flat(me.vel, [0, 0, 1]), r = [f[2], 0, -f[0]];
    const at = (a, b, u) => [me.pos[0] + f[0] * a + r[0] * b, me.pos[1] + u, me.pos[2] + f[2] * a + r[2] * b];
    const T = world.midway.t, [m0, m1] = WW2_CINE.introMove;
    let k = clamp((T - m0) / (m1 - m0), 0, 1);
    k = k * k * (3 - 2 * k);
    const drift = Math.min(T, m0);
    // 2차 베지어: 편대 뒤 오른쪽 바깥 → (3번기 왼쪽으로 돌아) → 플레이어의 체이스 자리(updateCamera 와 같은 뒤 20m · 위 4.2m)
    const p0 = [-105 + drift * 4, 132 - drift * 5, 20], p1 = [-75, 10, 30], p2 = [-20, 0, 4.2];
    const q = (i) => (1 - k) * (1 - k) * p0[i] + 2 * (1 - k) * k * p1[i] + k * k * p2[i];
    const pos = at(q(0), q(1), q(2));
    const d0 = V.norm(V.sub(at(35, -30, -1), pos)), d1 = me.B.f;
    const dir = V.norm([d0[0] + (d1[0] - d0[0]) * k, d0[1] + (d1[1] - d0[1]) * k, d0[2] + (d1[2] - d0[2]) * k]);
    _ww2CineLook(pos, V.add(pos, V.mul(dir, 100)));
    return true;
  }
  const shot = _ww2CineShot(world);
  if (!shot) return phase === 'card';   // card 는 검은 화면이라 직전 카메라로 둔다
  const pos = V.add(shot.pos, c.blend);
  if (pos[1] < 2.5) pos[1] = 2.5;
  _ww2CineLook(pos, shot.at);
  return true;
}

// ---------- 그리기 ----------
// 격추 뒤 따라가는 동안과 마지막 기를 가까이 보는 동안에는 불 · 연기를 작고 옅게 그린다 (1 = 평소 크기). 카메라 바로 앞의 검은 연기가 기체를 가리지 않게
function ww2CinemaSmokeScale(world) { const p = ww2CinemaPhase(world); return p === 'tbd_dead' || p === 'tbd_last' || p === 'tbd_after' ? 0.35 : 1; }
// 진입 장면의 본대: 조종을 넘긴 뒤에는 Kaga 쪽(왼쪽)으로 갈라져 간다
function ww2CinemaDrawWorld(ctx, world) {
  const c = world && world.cine, b = c && c.body;
  if (!b || world.midway.part !== 2) return;
  const t = world.t - b.t0;
  if (t > 60) return;
  const turn = Math.max(0, t - WW2_CINE.introLen), fwd = b.speed * t + 6 * turn, side = -1.2 * turn * turn;
  const r = [b.r[0], 0, b.r[2]], B = { r, u: [0, 1, 0], f: b.f };
  for (const [a, s, u] of WW2_CINE_BODY) {
    const pos = [b.pos[0] + b.f[0] * (a + fwd) + r[0] * (s + side), b.pos[1] + u, b.pos[2] + b.f[2] * (a + fwd) + r[2] * (s + side)];
    if (toCam(pos)[2] < 5 || V.dist(pos, CAM.pos) > 5000) continue;
    ww2DrawModel(ctx, 'sbd3', pos, B, { flat: true });   // 300m 밖 9기: GL 로 한 대씩 그리면 프레임이 밀린다
  }
}
// 명중 뒤 아카기: 조종은 그대로 두고 작은 창(후방 사수 시점)으로 보여 준다
function _ww2CineInset(ctx, world) {
  const mw = world.midway, ak = mw.akagi;
  const w = Math.round(clamp(VW * 0.22, 220, 300)), h = Math.round(w * 0.55), x = VW - w - 16, y = 78;   // 고도 테이프 위
  const old = { pos: CAM.pos, r: CAM.r, u: CAM.u, f: CAM.f, VW, VH, FOCAL };
  ctx.save();
  ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.translate(x, y);
  VW = w; VH = h; FOCAL = w / 2 / Math.tan(27 * D2R);
  const s = Math.sin(ak.heading), k = Math.cos(ak.heading), orbit = 0.9 + world.cine.hitT * 0.03;
  const lx = Math.sin(orbit) * 330, lz = -Math.cos(orbit) * 330;
  _ww2CineLook([ak.pos[0] + k * lx + s * lz, 150, ak.pos[2] - s * lx + k * lz], [ak.pos[0], ak.deckY + 25, ak.pos[2]]);
  ww2DrawSea(ctx, world.t);
  ww2DrawCarrier(ctx, ak, world.t);
  for (const b of mw.blasts) if (b.ship === ak) ww2DrawBlast(ctx, ww2MidwayBlastPos(b), world.t - b.t0, b.scale, {});
  VW = old.VW; VH = old.VH; FOCAL = old.FOCAL;
  CAM.pos = old.pos; CAM.r = old.r; CAM.u = old.u; CAM.f = old.f;
  ctx.restore();
  ctx.strokeStyle = '#ff9a8a'; ctx.lineWidth = 1.6; ctx.strokeRect(x, y, w, h);
  txtFit(ctx, '후방 사수 시점 — 아카기 화재', x + 8, y + 16, w - 16, '#ffd24a', 'left', 12, 9);
}
function _ww2CineText(ctx, text, y, col, size, alpha) {
  if (alpha <= 0) return;
  ctx.save(); ctx.globalAlpha = clamp(alpha, 0, 1);
  txtFit(ctx, text, VW / 2, y, VW * 0.9, col, 'center', size, 10);
  ctx.restore();
}
// HUD 위에 얹는 것: 8배속 표시 · 띠 · 암전과 자막 · 진입 장면 · 조종 인수 안내 · 폭탄 알림 · 아카기 창
function ww2DrawCinema(ctx, S) {
  const world = S.world, phase = ww2CinemaPhase(world);
  if (!phase) return;
  const mw = world.midway, c = world.cine, C = WW2_CINE, size = Math.round(Math.min(VW, VH) * 0.045);
  if (phase === 'tbd_dead') {
    const bw = Math.min(VW - 40, 340);
    drawChamferBox(ctx, VW / 2 - bw / 2, 18, bw, 46, 'rgba(6, 18, 14, 0.88)', '#8de4ff', 7, 1.8);
    txtFit(ctx, '▶▶ 8배속', VW / 2, 38, bw - 20, '#8de4ff', 'center', 17, 11);
    const p = c.focus;
    txtFit(ctx, `VT-3 남은 ${mw.vt3.filter((q) => q.alive).length}/${mw.vt3.length}기${p && p.alive ? ` · ${p.callsign}` : ''}`, VW / 2, 56, bw - 20, '#e8f6ee', 'center', 12, 9);
  } else if (phase === 'tbd_last' || phase === 'tbd_after') {
    const bar = Math.round(VH * 0.09 * clamp((c.shotT || 0) / 0.5, 0, 1));
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, VW, bar); ctx.fillRect(0, VH - bar, VW, bar);
  } else if (phase === 'card') {
    const t = mw.t;
    ctx.fillStyle = `rgba(0,0,0,${clamp(t / C.cardOut, 0, 1).toFixed(3)})`; ctx.fillRect(0, 0, VW, VH);
    const lines = (mw.card && mw.card.lines) || [];
    lines.forEach((line, i) => {
      const a = t - C.capStart - i * C.capLen;
      if (a > 0 && a < C.capLen) _ww2CineText(ctx, line, VH / 2, '#d8ecff', size, Math.min(a / C.capFade, (C.capLen - a) / C.capFade));
    });
  } else if (phase === 'intro') {
    const T = mw.t, dark = 1 - clamp(T / C.introIn, 0, 1);
    ww2DrawRadio(ctx, S);
    if (dark > 0) { ctx.fillStyle = `rgba(0,0,0,${dark.toFixed(3)})`; ctx.fillRect(0, 0, VW, VH); }
    _ww2CineText(ctx, 'VB-6 · 고도 5,000m', VH * 0.16, '#d8ecff', Math.round(size * 0.75), Math.min((T - 1) / 0.6, (C.introMove[0] + 1 - T) / 0.6));
    _ww2CineText(ctx, '2번기 Best — 조종을 넘겨받는다', VH * 0.16, '#ffd24a', Math.round(size * 0.75), (T - C.introMove[1] + 1.2) / 0.5);
  } else {
    if (c.guideT > 0) _ww2CineText(ctx, '조종 인수 — J: 다이브 브레이크 · L: 폭탄 투하', VH * 0.22, '#ffd24a', 18, c.guideT / 0.6);
    if (c.note && !world.over) _ww2CineText(ctx, c.note.text, VH * 0.27, '#ffb08a', 19, c.note.t / 0.5);
    if (c.hitT != null && c.hitT > 0.2 && !world.over) _ww2CineInset(ctx, world);
  }
}
