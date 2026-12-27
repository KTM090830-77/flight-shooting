// [sim/visual_sig.js] 육안 신호: 비행운 · 배기 연기 (수치는 게임 설계값)
//  - 비행운: 고도 8~12km의 고정익기. 25km에서 눈에 띈다
//  - 배기 연기: J79(F-4) · RD-33(MiG-29)를 단 기체가 애프터버너를 끈 상태. 18km에서 눈에 띈다 (AB를 켜면 사라지고 열원은 커진다)
//  - 눈에 보일 뿐이다: 레이더 · IR 탐지와 락 거리에는 영향이 없다
const VISUAL_SIG = {
  contrailMinAlt: 8000, contrailMaxAlt: 12000, contrailRange: 25000, smokeRange: 18000, minSpeed: 80,
  smokeKeys: ['f4e', 'f4ej_kai', 'mig29smt', 'mig29kr', 'f4', '29'],
  stepT: 0.25, contrailPts: 48, smokePts: 24,
};

// 'CONTRAIL' | 'SMOKE' | null
function visualSignature(a) {
  if (!a || a.alive === false || a.onGround || a.cloaked || !a.pos) return null;
  const ac = a.ac || null;
  if (a.isHeli || (ac && ac.isHeli) || a.isSurface || a.isSurfaceUnit || a.isShip) return null;
  if (V.len(a.vel || ZERO) < VISUAL_SIG.minSpeed) return null;
  const y = a.pos[1];
  if (y >= VISUAL_SIG.contrailMinAlt && y <= VISUAL_SIG.contrailMaxAlt) return 'CONTRAIL';
  if (a.ab) return null;
  return [ac && ac.key, a.code, a.model].some((k) => k && VISUAL_SIG.smokeKeys.includes(String(k).toLowerCase())) ? 'SMOKE' : null;
}
// 관측자 위치에서 표적의 육안 신호가 보이는 거리인가. 보이면 종류, 아니면 null
function visualSeen(obsPos, a) {
  const sig = visualSignature(a);
  if (!sig) return null;
  return V.dist(obsPos, a.pos) <= (sig === 'CONTRAIL' ? VISUAL_SIG.contrailRange : VISUAL_SIG.smokeRange) ? sig : null;
}

function stepVisualSig(W, dt) {
  W.vsT = (W.vsT || 0) - dt;
  if (W.vsT > 0) return;
  W.vsT = VISUAL_SIG.stepT;
  const P = W.player;
  for (const a of [P, ...(W.escorts || []), ...(W.bombers || []), ...(W.wingmen || [])]) {
    if (!a) continue;
    const sig = visualSignature(a);
    if (sig) {
      if (a.vsKind !== sig) { a.vsKind = sig; a.vsTrail = []; }
      a.vsTrail.push(a.pos.slice());
      while (a.vsTrail.length > (sig === 'CONTRAIL' ? VISUAL_SIG.contrailPts : VISUAL_SIG.smokePts)) a.vsTrail.shift();
    } else if (a.vsTrail && a.vsTrail.length) a.vsTrail.shift();   // 신호가 끊기면 꼬리부터 흩어진다
  }
  // 플레이어가 눈으로 볼 수 있는 적 (레이더에 없어도 방향이 보인다)
  const out = [];
  if (P && P.alive) {
    for (const e of [...(W.escorts || []), ...(W.bombers || [])]) {
      if (!e.alive || e.friendly || e.side === 0) continue;
      const sig = visualSeen(P.pos, e);
      if (sig && hasLOS(P.pos, e.pos)) out.push({ e, sig });
    }
  }
  W.visContacts = out;
}

// 선분마다 stroke 하면 기체가 많을 때 프레임이 떨어지므로, 종류·농도별로 묶어 한 번씩만 그린다 (최대 8회)
const VS_BANDS = 4;   // 꼬리 농도 단계 (오래된 쪽일수록 흐리게)
function drawVisualTrails(ctx, W, P) {
  const bands = { CONTRAIL: [[], [], [], []], SMOKE: [[], [], [], []] };
  for (const a of [P, ...(W.escorts || []), ...(W.bombers || []), ...(W.wingmen || [])]) {
    if (!a || !a.vsTrail || a.vsTrail.length < 2) continue;
    const kind = a.vsKind === 'SMOKE' ? 'SMOKE' : 'CONTRAIL';
    const dist = a === P ? 0 : V.dist(P.pos, a.pos);
    if (dist > (kind === 'SMOKE' ? VISUAL_SIG.smokeRange : VISUAL_SIG.contrailRange)) continue;   // 눈에 띄지 않는 거리
    const n = a.vsTrail.length, step = dist > 6000 ? 4 : 2;   // 멀수록 점을 성기게
    let prev = null;
    for (let i = 0; i < n; i = (i === n - 1) ? n : Math.min(n - 1, i + step)) {
      const q = proj(a.vsTrail[i]);
      if (q && prev && Math.abs(q[0] - prev[0]) < VW && Math.abs(q[1] - prev[1]) < VH
        && !((q[0] < 0 && prev[0] < 0) || (q[0] > VW && prev[0] > VW) || (q[1] < 0 && prev[1] < 0) || (q[1] > VH && prev[1] > VH))) {
        bands[kind][Math.min(VS_BANDS - 1, Math.floor((i / n) * VS_BANDS))].push(prev, q);
      }
      prev = q;
    }
  }
  for (const kind of ['CONTRAIL', 'SMOKE']) {
    const smoke = kind === 'SMOKE';
    ctx.lineWidth = smoke ? 3 : 2;
    bands[kind].forEach((pts, band) => {
      if (!pts.length) return;
      const k = (band + 0.5) / VS_BANDS;
      ctx.strokeStyle = smoke ? 'rgba(40,36,32,' + (0.15 + 0.4 * k).toFixed(2) + ')' : 'rgba(240,246,255,' + (0.12 + 0.45 * k).toFixed(2) + ')';
      ctx.beginPath();
      for (let i = 0; i < pts.length; i += 2) { ctx.moveTo(pts[i][0], pts[i][1]); ctx.lineTo(pts[i + 1][0], pts[i + 1][1]); }
      ctx.stroke();
    });
  }
}
function drawVisualSig(ctx, W) {
  const P = W.player;
  if (!P) return;
  ctx.save();
  drawVisualTrails(ctx, W, P);
  // 레이더 항적이 없는 육안 접촉
  const R = P.radar;
  for (const c of (W.visContacts || [])) {
    if (!c.e.alive) continue;
    const tr = R && R.tracks && R.tracks[c.e.id];
    if (tr && tr.age < 2.5) continue;
    const q = proj(c.e.pos);
    if (!q || q[0] < 0 || q[0] > VW || q[1] < 0 || q[1] > VH) continue;
    ctx.strokeStyle = 'rgba(240,246,255,0.8)'; ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(q[0], q[1], 7, 0, Math.PI * 2); ctx.stroke();
    txt(ctx, 'VIS ' + (V.dist(c.e.pos, P.pos) / 1000).toFixed(0) + 'km', q[0], q[1] - 12, 'rgba(240,246,255,0.85)', 'center', 10);
  }
  ctx.restore();
}
