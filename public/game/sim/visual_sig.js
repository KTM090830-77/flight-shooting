// [sim/visual_sig.js] 육안 신호: 비행운 · 배기 연기 (수치는 게임 설계값)
//  - 비행운: 고도 8~12km의 고정익기. 25km에서 눈에 띈다
//  - 배기 연기: J79(F-4) · RD-33(MiG-29)를 단 기체가 애프터버너를 끈 상태. 18km에서 눈에 띈다 (AB를 켜면 사라지고 열원은 커진다)
//  - 육안 신호가 있는 표적은 눈으로 레이더를 지향할 수 있어, 스텔스라도 탐지 · 락 거리가 lockFloor 아래로 내려가지 않는다
const VISUAL_SIG = {
  contrailMinAlt: 8000, contrailMaxAlt: 12000, contrailRange: 25000, smokeRange: 18000, lockFloor: 15000, minSpeed: 80,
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

function drawVisualSig(ctx, W) {
  const P = W.player;
  if (!P) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (const a of [P, ...(W.escorts || []), ...(W.bombers || []), ...(W.wingmen || [])]) {
    if (!a || !a.vsTrail || a.vsTrail.length < 2) continue;
    const smoke = a.vsKind === 'SMOKE';
    let prev = null;
    for (let i = 0; i < a.vsTrail.length; i++) {
      const q = proj(a.vsTrail[i]);
      if (q && prev && Math.abs(q[0] - prev[0]) < VW && Math.abs(q[1] - prev[1]) < VH) {
        const k = i / a.vsTrail.length;   // 오래된 쪽일수록 흐리게
        ctx.strokeStyle = smoke ? 'rgba(40,36,32,' + (0.15 + 0.4 * k).toFixed(2) + ')' : 'rgba(240,246,255,' + (0.12 + 0.45 * k).toFixed(2) + ')';
        ctx.lineWidth = smoke ? 3 : 2;
        ctx.beginPath(); ctx.moveTo(prev[0], prev[1]); ctx.lineTo(q[0], q[1]); ctx.stroke();
      }
      prev = q;
    }
  }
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
