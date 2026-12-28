// [sim/awacs_calls.js] 싱글 플레이 AWACS 전술 관제 콜 (방위 · 거리 · 고도 · 진행 방향)
//  - 스토리 무전이 비어 있을 때만 내보내고, 스토리 무전이 들어오면 바로 자리를 내준다 (sim/systems.js stepRadio)
//  - 5·6세대 스텔스기는 stealthRange 안에서만 잡는다
const AWACS_CALL = {
  range: 90000, groupR: 6000, stealthRange: 20000,
  threatRange: 9000, threatAspectDeg: 110,   // 기수 기준 이 각도보다 뒤에 붙은 가까운 적은 경고
  minGap: 10, threatGap: 15, picture: 45, quiet: 6,
};

function awacsContacts(W) {
  const P = W.player;
  return [...(W.escorts || []), ...(W.bombers || [])].filter((e) => {
    if (!e || !e.alive || !e.pos || e.friendly || e.side === 0 || e.cloaked || e.isBfmDrone) return false;
    if (e.isAasPart || e.isSubPart || e.isXanxusPart || e.isChandelierPart || e.isStonehengePart) return false;
    const d = V.dist(P.pos, e.pos);
    if (d > AWACS_CALL.range) return false;
    const tier = typeof getStealthTier === 'function' ? getStealthTier(e) : 'none';
    return d <= AWACS_CALL.stealthRange || (tier !== 'gen5' && tier !== 'gen6');
  });
}
// 가까이 모인 적을 한 묶음으로 (플레이어에게 가까운 묶음부터)
function awacsGroups(P, list) {
  const rest = list.slice().sort((a, b) => V.dist(P.pos, a.pos) - V.dist(P.pos, b.pos));
  const groups = [];
  while (rest.length) {
    const lead = rest.shift();
    const members = [lead];
    for (let i = rest.length - 1; i >= 0; i--) if (V.dist(lead.pos, rest[i].pos) <= AWACS_CALL.groupR) members.push(rest.splice(i, 1)[0]);
    groups.push({ lead, members });
  }
  return groups;
}
// HUD 나침반과 같은 기준 (+Z = 북, 시계 방향)
function awacsBearing(from, to) { return (Math.atan2(to[0] - from[0], to[2] - from[2]) * R2D + 360) % 360; }
function awacsAspect(P, e) {
  const v = e.vel || e.f || [0, 0, 0];
  if (V.len(v) < 1) return '정지';
  const c = V.dot(V.norm(v), V.norm(V.sub(P.pos, e.pos)));
  return c > 0.7 ? '접근 중' : c < -0.7 ? '이탈 중' : '측면 통과';
}
function awacsGroupText(P, g) {
  const b = Math.round(awacsBearing(P.pos, g.lead.pos)) % 360;
  const km = Math.max(1, Math.round(V.dist(P.pos, g.lead.pos) / 1000));
  const alt = Math.max(0, Math.round(g.lead.pos[1] / 500) * 500);
  return `적기 ${g.members.length}기, 방위 ${String(b).padStart(3, '0')}, 거리 ${km}킬로, 고도 ${alt < 500 ? '초저공' : alt + '미터'}, ${awacsAspect(P, g.lead)}.`;
}
function awacsThreatText(P, e) {
  const rel = (awacsBearing(P.pos, e.pos) - awacsBearing([0, 0, 0], P.f) + 360) % 360;
  const dy = e.pos[1] - P.pos[1];
  const level = dy > 600 ? ' 위' : dy < -600 ? ' 아래' : '';
  return `경고! ${Math.round(rel / 30) || 12}시 방향${level}, ${Math.max(1, Math.round(V.dist(P.pos, e.pos) / 1000))}킬로에 적기! 후방 경계!`;
}
function awacsSay(W, text) {
  const name = String(W.m55Awacs || '플라스크').replace(/^AWACS\s*/, '');
  const meta = typeof speakerMeta === 'function' ? speakerMeta(name) : null;
  const isAwacs = !!(meta && /AWACS|관제/.test(meta.role || ''));
  const dur = clamp(2.4 + text.length * 0.05, 3.0, 5.0);
  W.radioCur = {
    speaker: isAwacs ? meta.name : 'AWACS ' + name, role: isAwacs ? meta.role : 'AWACS 공중 작전통제관', col: '#ffd24a',
    text, dur, maxDur: dur, isAwacsCall: true,
  };
}
function stepAwacsCalls(W, dt) {
  if (!W || W.isMultiplayer || W.isTraining || W.over || W.cutscene || W.phase === 'CUTSCENE') return;
  const P = W.player;
  if (!P || !P.alive || P.onGround) return;
  const S = W.awacsCall || (W.awacsCall = { gap: 0, threatGap: 0, sinceCall: 0, idle: 0, seen: {} });
  S.gap -= dt; S.threatGap -= dt; S.sinceCall += dt;
  if (W.radioCur || (W.radioQueue && W.radioQueue.length)) { S.idle = 0; return; }
  S.idle += dt;
  if (S.gap > 0 && S.threatGap > 0) return;
  const list = awacsContacts(W);
  if (!list.length) return;
  const say = (text) => { awacsSay(W, text); S.gap = AWACS_CALL.minGap; S.sinceCall = 0; };
  // 1) 뒤에 붙은 가까운 적: 대기 시간 없이 바로 경고
  if (S.threatGap <= 0) {
    const cosLim = Math.cos(AWACS_CALL.threatAspectDeg * D2R);
    const near = list.filter((e) => V.dist(P.pos, e.pos) <= AWACS_CALL.threatRange && V.dot(P.f, V.norm(V.sub(e.pos, P.pos))) < cosLim)
      .sort((a, b) => V.dist(P.pos, a.pos) - V.dist(P.pos, b.pos))[0];
    if (near) { S.threatGap = AWACS_CALL.threatGap; say(awacsThreatText(P, near)); return; }
  }
  if (S.gap > 0 || S.idle < AWACS_CALL.quiet) return;
  // 2) 처음 잡힌 묶음, 3) 한동안 조용했으면 가장 가까운 묶음의 현재 위치
  const groups = awacsGroups(P, list);
  const fresh = groups.find((g) => g.members.every((e) => !S.seen[e.id]));
  if (fresh) {
    say('신규 접촉! ' + awacsGroupText(P, fresh));
  } else if (S.sinceCall >= AWACS_CALL.picture) {
    say('현재 가장 가까운 ' + awacsGroupText(P, groups[0]));
  } else return;
  for (const e of (fresh || groups[0]).members) S.seen[e.id] = true;
}
