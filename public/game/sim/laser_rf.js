// [sim/laser_rf.js] 레이저 거리측정(LRF) · 레이저 경보(LWR) · EOTS 탐지 (출처와 설계값: docs/LASER_RANGING_SPEC.md)
//  - IRST/EOTS 모드에서 Shift+O로 켠다 (기본 OFF). 선택 표적 1기의 거리를 잰다: 거리 · DLZ 표시, 중간유도 오차 제거
//  - 레이저 경보장치를 가진 적은 거리를 재는 순간 알아챈다. AI는 조준자를 표적으로 바꾸고, 12km 안이면 플레어를 뿌린다
//  - EOTS 기체는 비행운 · 배기 연기가 있는 표적의 IRST 탐지 거리가 1.5배 (레이더 · IR 락 거리는 그대로)
const F35_KEYS = ['f35a', 'f35a_rok', 'f35a_eur', 'f35a_jp', 'f35b', 'f35b_eur', 'f35b_jp', 'f35c', 'f35c_nuke'];
const EOTS_KEYS = [...F35_KEYS, 'j20', 'j35', 'x40'];
// 거리측정 최대 거리(m). 공개 수치: Su-35 · Su-30MKI(SM2) · 포럼 수치: Su-27/33 · MiG-29 · 나머지는 게임 설계값
const LRF_RANGE = {
  su35: 20000, su30sm2: 3500, su27: 10000, su33: 10000, mig29smt: 6500, mig29kr: 6500,
  su57: 20000, rafale: 20000, rafale_m: 20000, rafale_f5: 20000, j20: 20000, j35: 20000, x40: 20000,
  ah64e: 10000, ka52: 10000, z10me: 10000,
};
for (const k of F35_KEYS) LRF_RANGE[k] = 20000;
// 레이저 경보장치: 출처가 확인된 기체만 (Praetorian · SPECTRA · L-140 · AN/AVR-2B). 'ef' · 'rf'는 적 AI 코드
const LWR_KEYS = ['ef2000', 'rafale', 'rafale_m', 'rafale_f5', 'ka52', 'ah64e', 'ef', 'rf'];
const LASER_SPEC = { eotsSigMul: 1.5, alertT: 6, flareRange: 12000, flareCdT: 6, peerAlertT: 1.5 };

function isEotsAc(ac) { return !!(ac && EOTS_KEYS.includes(ac.key)); }
function lrfRangeM(ac) { return (ac && ac.hasIrst && LRF_RANGE[ac.key]) || 0; }
function lwrEquipped(u) {
  if (!u) return false;
  return [u.ac && u.ac.key, u.acKey, u.code, u.model, u.ace].some((k) => k && LWR_KEYS.includes(String(k).toLowerCase()));
}
// EOTS의 영상 탐색: 비행운 · 연기가 보이는 표적은 더 멀리서 잡는다
function eotsSigMul(sh, e) {
  return sh && isEotsAc(sh.ac) && typeof visualSignature === 'function' && visualSignature(e) ? LASER_SPEC.eotsSigMul : 1;
}
// 지금 이 표적의 거리를 레이저로 재고 있는가
function lrfRanging(P, e) {
  const R = P && P.radar;
  if (!R || R.sensor !== 'IRST' || !P.lrfOn) return false;
  const tr = e && R.tracks && R.tracks[e.id];
  return !!(tr && tr.lrf && tr.e === e);
}
function toggleLaserRanger(W) {
  const P = W && W.player;
  if (!P || !P.alive) return false;
  const rng = lrfRangeM(P.ac);
  if (!rng) { msg(W, '레이저 거리측정기 미탑재 기체입니다', 1.5); return false; }
  P.lrfOn = !P.lrfOn;
  if (!P.lrfOn) stepLaserRanger(W, P);
  call(W, P.lrfOn ? 'LASER RANGER: ON' : 'LASER RANGER: OFF', P.lrfOn ? '#ff7a6a' : '#aaa');
  msg(W, P.lrfOn
    ? '레이저 거리측정 켜짐 — IRST 선택 표적의 거리를 잽니다 (최대 ' + (rng / 1000) + 'km' + (P.radar && P.radar.sensor === 'IRST' ? '' : ', I 키로 IRST 전환 필요') + ')'
    : '레이저 거리측정 꺼짐 — 완전 수동 추적', 3);
  return true;
}
// stepRadar가 항적을 갱신한 뒤 호출 (10Hz). 레이저는 선택 표적 1기만 비춘다
function stepLaserRanger(W, P) {
  const R = P && P.radar;
  if (!R) return;
  for (const tr of Object.values(R.tracks || {})) tr.lrf = false;
  const rng = lrfRangeM(P.ac);
  if (!rng || !P.lrfOn || !P.alive || R.sensor !== 'IRST' || R.tgt == null) return;
  const tr = R.tracks[R.tgt];
  if (!tr || !tr.e || !tr.e.alive || tr.age > 0.5 || V.dist(P.pos, tr.e.pos) > rng || !hasLOS(P.pos, tr.e.pos)) return;
  tr.lrf = true;
  laserIlluminate(W, P, tr.e);
}
function laserIlluminate(W, P, e) {
  if (!lwrEquipped(e)) return;
  if (e.isRemotePlayer || e.peerId) return;   // 원격 조종사의 경보는 상대 화면에서 처리 (lasingPeerId → 서버 중계)
  if (!(e._lwrT > 0)) msg(W, '⚠ 적기 레이저 경보장치 작동 — 거리 측정이 탐지되었습니다 (Shift+O로 끄기)', 2.5);
  e._lwrT = LASER_SPEC.alertT;
}
// 적 AI: 경보를 받은 동안 조준자(플레이어)를 표적으로 삼는다. 반환값 = 새 표적
function stepAiLaserWarning(W, e, tgt, dt) {
  if (e._lwrFlareCd > 0) e._lwrFlareCd -= dt;
  if (!(e._lwrT > 0)) return tgt;
  e._lwrT -= dt;
  const P = W.player;
  if (!P || !P.alive || e.friendly || e.side === 0) return tgt;
  if (!(e._lwrFlareCd > 0) && e.st && e.st.cm > 0 && V.dist(e.pos, P.pos) < LASER_SPEC.flareRange) {
    e._lwrFlareCd = LASER_SPEC.flareCdT;
    if (dropCM(W, e, 1)) e.cmLast = W.t;
  }
  return P;
}
// 서버로 보낼 값: 지금 레이저로 재고 있는 원격 조종사
function lasingPeerId(P) {
  const R = P && P.radar;
  if (!R || R.tgt == null) return null;
  const tr = R.tracks && R.tracks[R.tgt];
  return tr && tr.e && tr.e.peerId && lrfRanging(P, tr.e) ? tr.e.peerId : null;
}
// 멀티플레이: 적 조종사가 나를 레이저로 잴 때 (LWR 탑재 기체만 안다)
function receiveLaserWarning(W, fromPos) {
  const P = W && W.player;
  if (!P || !P.alive || !lwrEquipped(P) || !fromPos) return false;
  const rel = V.sub(fromPos, P.pos), hf = V.norm([P.f[0], 0, P.f[2]]), hr = [hf[2], 0, -hf[0]];
  const brg = Math.round(Math.atan2(V.dot(rel, hr), V.dot(rel, hf)) * R2D);
  const side = (brg >= 0 ? 'R' : 'L') + Math.abs(brg) + '°';
  if (!P.lwr || !(P.lwr.until > W.t)) call(W, 'LASER WARNING ' + side, '#ff5a4a');
  P.lwr = { until: W.t + LASER_SPEC.peerAlertT, side };
  return true;
}
function drawLaserWarningHud(ctx, W) {
  const P = W.player;
  if (!P || !P.lwr || !(P.lwr.until > W.t)) return;
  txt(ctx, '⚠ LASER WARNING ' + P.lwr.side, VW / 2, VH * 0.24, '#ff5a4a', 'center', 15);
}
