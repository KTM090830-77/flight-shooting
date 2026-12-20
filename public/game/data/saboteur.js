// 공방전(CAPITAL_CONQUEST) 경장갑 폭파조(SABOTEUR) · 지상 속도 배율 · 은신 · 핵 장치 공용 정의
// - 브라우저: 전역 SABOTEUR_LIB (index.html에서 sim/surface_units.js보다 먼저 로드)
// - 서버: electron/mp-server.cjs가 이 파일을 텍스트로 읽어 vm으로 평가해 같은 값을 사용 (package.json "type": "module" 때문에 require 불가)
// - 명세: docs/MP_GROUND_FORCES_SPEC.md §13
const SABOTEUR_LIB = (function () {
  'use strict';
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  const CLASS_KEY = 'SABOTEUR';
  const MAX_KMH = 105;               // 폭파조 기본 최고속 (배율 전; 클라이언트 SURFACE_CLASSES.SABOTEUR.land.maxKmh와 같아야 함)
  const LAND_SPEED_SCALE = 2.75;     // 육상 지상 유닛 최고속·가속 배율 (선회율 유지)

  // 은신: 서버가 적 팀 수신자에게 위치를 보내지 않는다 (개인 시야). 고속일수록 더 가까운 거리에서만 노출 → 우회 속도에 보상
  const STEALTH = {
    baseRangeM: 10000,        // 정지·저속에서 적이 발견하는 거리
    fastRangeM: 5000,         // 고속에서 발견하는 거리
    slowFrac: 0.20,           // 최고속 대비 이 비율 이하 = baseRange
    fastFrac: 0.80,           // 최고속 대비 이 비율 이상 = fastRange
    confirmSec: 2.0,          // 시야 안에 연속으로 있어야 노출
    holdSec: 5.0,             // 시야를 벗어난 뒤에도 유지
    baseExposeM: 6000,        // 적 본진 6km 이내 상시 노출
    reconRangeM: 20000,       // 적 정찰기(RECON) 시야
    reconTeamShareSec: 15,    // 정찰기가 보면 같은 팀에는 15초 간격 갱신(정찰기 본인은 즉시)
  };

  // 핵 장치(소형 핵 파괴 장비, SADM 모티프): 설치 20초 → 신관 30초 → 기폭 시 본진 최대 HP의 정확히 절반
  const DEVICE = {
    hpMax: 300,               // 설치된 장치의 내구도 (항공기 기총·폭탄·미사일로 파괴 가능)
    plantRangeM: 1200,        // 적 본진 중심 1.2km 이내에서만 설치
    plantSec: 20,             // 정차 설치 시간 (이동·피격 시 취소)
    fuseSec: 30,              // 신관 시간
    cooldownSec: 360,         // 팀당 재사용 대기 (설치 시작 기준)
    baseFrac: 0.5,            // 기폭 피해 = 본진 최대 HP × 0.5 (정찰·ASM 배율 미적용)
    defuseSec: 10,            // 해체 시간 (APC 보병 하차 / 적 폭파조 정차)
    defuseRangeM: 60,
    stillSpdMs: 3.5,          // 설치·해체 정차 판정 속도
    moveCancelM: 12,          // 설치 중 허용 이동 거리
  };

  // 충돌·지형 피해 (폭파조 전용): 건물 충돌, 10° 이상 오르막을 70km/h 이상으로 돌진, 3m/s 이상 강하
  const COLLISION = {
    buildingFreeSpd: 25,      // 이 속도(m/s) 이하 건물 접촉은 피해 없이 막히기만 함
    buildingK: 1.2,           // 피해 = (속도 − 25) × 1.2
    slopeDeg: 10,
    slopeMinSpd: 70 / 3.6,    // 70km/h
    slopeBase: 4,
    slopeK: 0.55,             // 피해 = 4 + (속도 − 19.4) × 0.55
    descentMin: 3,            // 강하 속도(m/s)
    descentK: 0.7,            // 피해 = 2 + (강하 − 3) × 0.7 × (1 + 속도/40)
    cooldownSec: 0.5,
  };

  // 속도(m/s)에 따른 적의 발견 거리(m)
  function detectionRangeM(spd, maxSpd) {
    const f = clamp(((Math.abs(spd) / Math.max(1, maxSpd)) - STEALTH.slowFrac) / (STEALTH.fastFrac - STEALTH.slowFrac), 0, 1);
    return Math.round(STEALTH.baseRangeM + (STEALTH.fastRangeM - STEALTH.baseRangeM) * f);
  }
  function buildingImpactDamage(spd) {
    const v = Math.abs(spd);
    return v > COLLISION.buildingFreeSpd ? Math.round((v - COLLISION.buildingFreeSpd) * COLLISION.buildingK * 10) / 10 : 0;
  }
  // slopeRad: 진행 방향 오르막 각(라디안, +는 오름)
  function slopeImpactDamage(spd, slopeRad) {
    const v = Math.abs(spd);
    if (!(slopeRad >= COLLISION.slopeDeg * Math.PI / 180) || v < COLLISION.slopeMinSpd) return 0;
    return Math.round((COLLISION.slopeBase + (v - COLLISION.slopeMinSpd) * COLLISION.slopeK) * 10) / 10;
  }
  // vyDown: 강하 속도(m/s, 아래로 +)
  function descentImpactDamage(spd, vyDown) {
    if (!(vyDown >= COLLISION.descentMin)) return 0;
    return Math.round((2 + (vyDown - COLLISION.descentMin) * COLLISION.descentK * (1 + Math.abs(spd) / 40)) * 10) / 10;
  }
  // 핵 장치 기폭 피해: 최대 HP의 정확히 절반
  function deviceBaseDamage(baseHpMax) {
    return (baseHpMax || 0) * DEVICE.baseFrac;
  }
  function horizDist(a, b) {
    return Math.hypot(a[0] - b[0], a[2] - b[2]);
  }

  return Object.freeze({
    CLASS_KEY, MAX_KMH, LAND_SPEED_SCALE, STEALTH, DEVICE, COLLISION,
    detectionRangeM, buildingImpactDamage, slopeImpactDamage, descentImpactDamage, deviceBaseDamage, horizDist,
  });
})();
