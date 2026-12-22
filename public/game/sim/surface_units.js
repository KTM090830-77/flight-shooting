// [sim/surface_units.js] 수도 공방전 15+5+1 합동전 전용 육군 기갑 5종 · 항모전 함선 5종 데이터, 물리, 무장, 보병하차, 3D 모델 및 전용 HUD
// - 싱글 테크트리에는 미수록되는 멀티플레이 전용 자산
// - AWACS 기종(e737 서방 / a100 러시아 / kj2000 중국)에 따라 진영별 실기 명칭·색상·디테일 자동 매핑

(function (global) {
  'use strict';

  const SURFACE_CLASS_ORDER = ['MBT', 'IFV', 'APC', 'SPAAG', 'MLRS', 'SABOTEUR'];
  // 육상 지상 유닛 최고속·가속 배율 (공용 정의 data/saboteur.js, 선회율은 그대로). 서버 속도 상한은 이 배율을 전제로 설정됨
  const LAND_SPEED_SCALE = (typeof SABOTEUR_LIB !== 'undefined' && SABOTEUR_LIB.LAND_SPEED_SCALE) ? SABOTEUR_LIB.LAND_SPEED_SCALE : 2.75;

  // ---------------------------------------------------------------------------
  // 해군 부무장 (부포 + 대함 미사일) — 조절 상수는 이 블록에 모여 있음
  //  - 부포(Space): 주포와 별개로 동시 사격하는 보조 함포. 밸런스 기준은 "주포 지속 DPS 대비 약 30%"
  //  - 대함 미사일([n] 탄종 선택 + 좌클릭 + [R] 락온): 항공기 대함미사일(하푼 dmg 1350)의 약 25% 수준이라 전함도 한방에 안 죽음
  //  - 함선 CIWS는 접근하는 대함 미사일을 확률적으로 요격(ciwsIntercept)
  // ---------------------------------------------------------------------------
  const NAVAL_GUN_PRESETS = {
    // 5인치급 다수 포신 양용 부포 포대 (아이오와급 12문 등): 연속 사격, 대공 근접신관
    DP_BATTERY: { caliberMm: 127, dmg: 22, intervalSec: 0.85, splashR: 10, muzzle: 800, ammoMax: 400, rangeM: 6500, canAA: true, proxR: 14, airBonus: 1.2, spread: 0.006 },
    // 단장 127/130mm 양용포 (순양함 후부 포 등)
    DP_GUN: { caliberMm: 127, dmg: 36, intervalSec: 2.0, splashR: 12, muzzle: 880, ammoMax: 300, rangeM: 7000, canAA: true, proxR: 14, airBonus: 1.15, spread: 0.004 },
    // 76~100mm 중구경 속사포 (고속함 함포)
    MID_GUN: { caliberMm: 76, dmg: 40, intervalSec: 1.6, splashR: 9, muzzle: 900, ammoMax: 240, rangeM: 5500, canAA: true, proxR: 14, airBonus: 1.15, spread: 0.004 },
    // 25~30mm 소구경 기관포 (Mk 38, AK-630 등): 소구경(<30mm)은 장갑 함선에 감쇠(smallCalMul) 적용
    AUTO_GUN: { caliberMm: 30, dmg: 7, intervalSec: 0.25, splashR: 3, muzzle: 1000, ammoMax: 800, rangeM: 3500, canAA: true, proxR: 0, airBonus: 1.0, spread: 0.010 },
  };

  // 함급별 대함 미사일 기본 성능 (수량·명칭은 진영별 navalArms에서 지정)
  const NAVAL_ASM_PRESETS = {
    MBT:   { dmg: 340, splashR: 22, speed: 330, salvo: 2, gapSec: 0.7, cooldownSec: 9.0, minRangeM: 900 },
    IFV:   { dmg: 320, splashR: 22, speed: 330, salvo: 2, gapSec: 0.7, cooldownSec: 9.0, minRangeM: 900 },
    APC:   { dmg: 300, splashR: 20, speed: 330, salvo: 2, gapSec: 0.7, cooldownSec: 9.0, minRangeM: 900 },
    SPAAG: { dmg: 280, splashR: 20, speed: 330, salvo: 2, gapSec: 0.7, cooldownSec: 9.0, minRangeM: 900 },
  };

  // 지상 측 함정(W.ground의 호위구축함·항모)의 CIWS 요격 확률 (플레이어·AI 함선은 함급별 ciwsIntercept 사용)
  const NAVAL_GROUND_SHIP_CIWS = { ddg: 0.35, cg: 0.40, cvn: 0.50 };

  // 부포 포탑/포대 선체 장착 위치 (선체 로컬 [우, 상, 전]) — 발사 위치와 3D 모델 겸용
  const NAVAL_SECONDARY_MOUNTS = {
    MBT:   [[-8.6, 7.4, 18], [8.6, 7.4, 18], [-8.6, 7.4, 2], [8.6, 7.4, 2], [-8.6, 7.4, -14], [8.6, 7.4, -14]],
    IFV:   [[0, 6.2, -30]],
    APC:   [[-6.0, 6.0, 6], [6.0, 6.0, 6]],
    SPAAG: [[-5.0, 6.4, -26], [5.0, 6.4, -26]],
    MLRS:  [[0, 4.6, 14]],
  };

  // 체급별 차등 코스트 (육·해군 별도 예산 18.0 PT 기준: 5병과 균형 편제 = 4.5 + 3.5 + 2.5 + 4.0 + 3.5 = 18.0 PT)
  const SURFACE_CLASSES = {
    MBT: {
      id: 'MBT',
      cost: 4.5,
      land: {
        roleLabel: '주력 전차',
        shortLabel: 'MBT',
        maxKmh: 60,
        accel: 7.2,
        turnRateDegS: 38,
        hp: 640,
        armorLabel: '두꺼움 (복합장갑)',
        smallCalMul: 0.25,
        splashMul: 0.55,
        captureMul: 1.15,
        mainGun: {
          name: '120mm 활강포',
          caliberMm: 120,
          dmg: 145,
          splashR: 18,
          muzzle: 1580,
          reloadSec: 5.2,
          elevMinDeg: -8,
          elevMaxDeg: 22,
          turretRateDegS: 44,
          canAA: false,
        },
        coax: { name: '7.62mm 동축기관총', dmg: 6, muzzle: 850, rof: 0.09, ammoMax: 900 },
        radarRangeM: 3200,
        desc: '최고 60km/h · 120mm 활강포 + 동축기관총 · 두꺼운 장갑으로 전선 돌파와 거점 사수 담당',
      },
      naval: {
        roleLabel: '전함',
        shortLabel: 'BB',
        maxKt: 31,
        accel: 2.8,
        turnRateDegS: 10,
        hp: 1420,
        armorLabel: '초중장갑 (전함 벨트)',
        smallCalMul: 0.20,
        splashMul: 0.50,
        captureMul: 1.0,
        mainGun: {
          name: '406mm 3연장 주포',
          caliberMm: 406,
          dmg: 220,
          splashR: 34,
          muzzle: 920,
          reloadSec: 7.5,
          elevMinDeg: -4,
          elevMaxDeg: 45,
          rangeM: 38700,   // 아이오와급 16"/50 Mk7 실측 최대사거리(45° 기준). 진영별 실제값은 NAVAL_ARMS.*.MBT.main에서 override
          turretRateDegS: 18,
          salvo: 3,
          canAA: false,
        },
        coax: { name: '20mm CIWS', dmg: 14, muzzle: 880, rof: 0.14, ammoMax: 1200 },
        ciwsIntercept: 0.45,
        radarRangeM: 48000,   // 가장 긴 전함 주포 사거리(소비예츠키 소유즈 45.6km) 이상으로 설정해 자함 주포 전 사거리에서 탐지 가능
        desc: '압도적 장갑과 대구경 함포 일제사격에 양용 부포 포대·대함 미사일·다중 CIWS를 갖춘 해상 주력함',
      },
    },
    IFV: {
      id: 'IFV',
      cost: 3.5,
      land: {
        roleLabel: '보병전투차',
        shortLabel: 'IFV',
        maxKmh: 80,
        accel: 9.8,
        turnRateDegS: 48,
        hp: 380,
        armorLabel: '보통 (균형 장갑)',
        smallCalMul: 0.45,
        splashMul: 0.72,
        captureMul: 1.35,
        mainGun: {
          name: '40mm 기관포',
          caliberMm: 40,
          dmg: 38,
          splashR: 9,
          muzzle: 1120,
          reloadSec: 0.26,
          magSize: 32,
          magReloadSec: 4.5,
          elevMinDeg: -10,
          elevMaxDeg: 52,
          turretRateDegS: 68,
          canAA: true,
        },
        coax: { name: '7.62mm 동축기관총', dmg: 6, muzzle: 850, rof: 0.09, ammoMax: 800 },
        radarRangeM: 3800,
        desc: '최고 80km/h · 40mm 속사 기관포 + 동축기관총 · 기동전·콘보이 소탕·저공 헬기 견제 만능',
      },
      naval: {
        roleLabel: '순양함',
        shortLabel: 'CG',
        maxKt: 34,
        accel: 3.5,
        turnRateDegS: 14,
        hp: 860,
        armorLabel: '보통 (순양함 선체)',
        smallCalMul: 0.40,
        splashMul: 0.68,
        captureMul: 1.0,
        mainGun: {
          name: '127mm 속사 함포',
          caliberMm: 127,
          dmg: 74,
          splashR: 18,
          muzzle: 960,
          reloadSec: 1.45,
          elevMinDeg: -5,
          elevMaxDeg: 65,
          rangeM: 24000,   // 5"/54~130mm급 순양함 함포 실사거리(약 22~24km) 기준
          turretRateDegS: 34,
          canAA: true,
        },
        coax: { name: '30mm CIWS 기관포', dmg: 12, muzzle: 940, rof: 0.10, ammoMax: 1100 },
        ciwsIntercept: 0.35,
        radarRangeM: 26000,   // 함포 사거리(24km) 전역에서 탐지 가능하도록 상향
        desc: '균형 잡힌 속도와 속사 함포, 대함 미사일로 호위함 격파·함대 기동전을 주도하는 다목적 순양함',
      },
    },
    APC: {
      id: 'APC',
      cost: 2.5,
      land: {
        roleLabel: '병력수송장갑차',
        shortLabel: 'APC',
        maxKmh: 100,
        accel: 12.6,
        turnRateDegS: 58,
        wheeled: true,
        hp: 270,
        armorLabel: '약간 얇음 (차륜형 경장갑)',
        smallCalMul: 0.65,
        splashMul: 0.85,
        captureMul: 2.0,
        canDeployInfantry: true,
        mainGun: {
          name: '12.7mm 중기관총 RWS',
          caliberMm: 12.7,
          dmg: 14,
          splashR: 3,
          muzzle: 920,
          reloadSec: 0.11,
          magSize: 80,
          magReloadSec: 3.2,
          elevMinDeg: -10,
          elevMaxDeg: 60,
          turretRateDegS: 88,
          canAA: true,
        },
        coax: { name: '12.7mm 동축기관총', dmg: 12, muzzle: 900, rof: 0.11, ammoMax: 1000 },
        radarRangeM: 4200,
        desc: '최고 100km/h 차륜형 · 고속 레이더 점령(2배) + [G] 보병 하차(맨패즈 헬기 우선 + 대전차 무반동포/재블린)',
      },
      naval: {
        roleLabel: '구축함',
        shortLabel: 'DDG',
        maxKt: 38,
        accel: 4.4,
        turnRateDegS: 19,
        hp: 660,
        armorLabel: '약간 얇음 (고속 선체)',
        smallCalMul: 0.55,
        splashMul: 0.80,
        captureMul: 1.5,
        isHeliSpawnDeck: true,
        heliDeckLocalPos: [0, 6.5, -28],
        mainGun: {
          name: '127mm 단장 함포',
          caliberMm: 127,
          dmg: 58,
          splashR: 15,
          muzzle: 940,
          reloadSec: 1.9,
          elevMinDeg: -5,
          elevMaxDeg: 65,
          rangeM: 24000,   // 5"/54~130mm급 구축함 함포 실사거리(약 22~24km) 기준
          turretRateDegS: 42,
          canAA: true,
        },
        coax: { name: '20mm 팰렁스 CIWS', dmg: 11, muzzle: 980, rof: 0.08, ammoMax: 1200 },
        ciwsIntercept: 0.30,
        radarRangeM: 26000,   // 함포 사거리(24km) 전역에서 탐지 가능하도록 상향
        desc: '고속 기동 + 대함 미사일 · 아군 헬리콥터 이동식 해상 스폰장·재보급 비행갑판 운용 가능',
      },
    },
    SPAAG: {
      id: 'SPAAG',
      cost: 4.0,
      land: {
        roleLabel: '자주대공포',
        shortLabel: 'SPAAG',
        maxKmh: 70,
        accel: 8.6,
        turnRateDegS: 44,
        hp: 215,
        armorLabel: '얇음 (대공 레이더 차체)',
        smallCalMul: 0.78,
        splashMul: 0.92,
        captureMul: 1.1,
        hasAirLead: true,
        ammoModes: [
          { id: 'AA', label: '76mm HE-VT (대공 근접신관)', dmg: 52, proxR: 26, splashR: 16, muzzle: 1180, airBonus: 1.35, armorPen: 0.55 },
          { id: 'AP', label: '76mm APFSDS (대지 철갑탄)', dmg: 76, proxR: 0, splashR: 6, muzzle: 1420, airBonus: 0.85, armorPen: 1.25 },
        ],
        mainGun: {
          name: '76mm 오토매틱 속사포',
          caliberMm: 76,
          dmg: 52,
          splashR: 16,
          muzzle: 1180,
          reloadSec: 0.52,
          magSize: 16,
          magReloadSec: 4.8,
          elevMinDeg: -6,
          elevMaxDeg: 82,
          turretRateDegS: 92,
          canAA: true,
        },
        coax: { name: '7.62mm 동축기관총', dmg: 6, muzzle: 850, rof: 0.09, ammoMax: 800 },
        radarRangeM: 13500,
        desc: '최고 70km/h · 76mm 대공/대지 겸용 속사포 + 동축기관총 · 락온 항공기 3D 리드선 제공',
      },
      naval: {
        roleLabel: '대공전투함',
        shortLabel: 'AAW',
        maxKt: 35,
        accel: 3.8,
        turnRateDegS: 15,
        hp: 740,
        armorLabel: '중경장갑 (위상배열 방공함)',
        smallCalMul: 0.48,
        splashMul: 0.75,
        captureMul: 1.0,
        hasAirLead: true,
        hasFleetSam: true,
        ammoModes: [
          { id: 'AA', label: '76mm HE-VT (대공 근접신관)', dmg: 56, proxR: 32, splashR: 18, muzzle: 1200, airBonus: 1.40, armorPen: 0.60 },
          { id: 'AP', label: '76mm SAPOM (대함 반철갑)', dmg: 82, proxR: 0, splashR: 10, muzzle: 1320, airBonus: 0.85, armorPen: 1.20 },
          { id: 'SAM', label: '함대 방공 미사일', dmg: 85, proxR: 30, splashR: 20, muzzle: 920, isSam: true },
        ],
        mainGun: {
          name: '76mm 양용포 + 함대 방공망',
          caliberMm: 76,
          dmg: 56,
          splashR: 18,
          muzzle: 1200,
          reloadSec: 0.50,
          magSize: 20,
          magReloadSec: 4.6,
          elevMinDeg: -5,
          elevMaxDeg: 84,
          rangeM: 16000,   // 76mm 오토 멜라라급 대공전투함 함포 실사거리(약 16km) 기준
          turretRateDegS: 90,
          canAA: true,
        },
        coax: { name: '20mm CIWS 근접방어', dmg: 12, muzzle: 980, rof: 0.08, ammoMax: 1200 },
        ciwsIntercept: 0.55,
        radarRangeM: 22000,
        desc: '광역 방공 레이더 · 항공기 리드선 · 76mm 근접신관 대공포 및 함대 방공 미사일 + 대함 미사일 운용하는 대공전투함',
      },
    },
    MLRS: {
      id: 'MLRS',
      cost: 3.5,
      land: {
        roleLabel: '미사일차량 (MLRS)',
        shortLabel: 'MLRS',
        maxKmh: 90,
        accel: 11.0,
        turnRateDegS: 50,
        wheeled: true,
        hp: 155,
        armorLabel: '매우 얇음 (비장갑 발사차량)',
        smallCalMul: 1.0,
        splashMul: 1.15,
        captureMul: 0.9,
        noMainGun: true,
        rocketLauncher: {
          name: '12연장 다연장 로켓포',
          maxRockets: 12,
          fireInterval: 0.42,
          podReloadSec: 16.0,
          elevMinDeg: 4,
          elevMaxDeg: 58,
          turretRateDegS: 48,
          ammoTypes: [
            { id: 'HE',   label: '고폭탄 (HE · 광역 제압)',     dmg: 92,  splashR: 52, speed: 340, guided: false, armorPen: 0.70 },
            { id: 'HEAT', label: '대전차고폭탄 (HEAT · 중장갑)', dmg: 155, splashR: 22, speed: 380, guided: false, armorPen: 1.55 },
            { id: 'PGM',  label: '정밀유도탄 (PGM · 락온/맵유도)', dmg: 138, splashR: 28, speed: 430, guided: true,  armorPen: 1.35 },
            // 전술탄도탄: 6연장 포드 1개 자리를 미사일 1발이 차지하는 실기 운용(M142/M270의 ATACMS 포드)을 따라 12발 중 6발분 소모.
            // 고각 로프트 후 급강하, 락온 또는 맵 좌표 필수. 본진 HP 피해 불가(MP_GROUND_FORCES_SPEC: MLRS 본진 피해 불가 원칙)
            { id: 'ATACMS', label: 'ATACMS급 전술탄도탄 (6발분 소모 · 락온/맵유도)', dmg: 520, splashR: 70, speed: 950, guided: true, armorPen: 1.8,
              podCost: 6, loft: true, burnT: 6.0, thrust: 140, life: 60, caliberMm: 610, noBaseDmg: true },
          ],
        },
        coax: { name: '7.62mm 차체기관총', dmg: 6, muzzle: 840, rof: 0.10, ammoMax: 600 },
        radarRangeM: 8500,
        desc: '최고 90km/h · 주포 없음 · 12발 로켓 발사대(HE/HEAT/정밀유도/전술탄도탄 6발분 선택) + 차체기관총 · 매우 얇은 장갑',
      },
      naval: {
        roleLabel: '유도탄고속함',
        shortLabel: 'PGM',
        maxKt: 46,
        accel: 5.8,
        turnRateDegS: 26,
        hp: 340,
        armorLabel: '매우 얇음 (초고속 스텔스 정)',
        smallCalMul: 0.92,
        splashMul: 1.10,
        captureMul: 1.1,
        noMainGun: true,
        rocketLauncher: {
          name: '12발 대함·지상 유도탄 발사기',
          maxRockets: 12,
          fireInterval: 0.45,
          podReloadSec: 16.5,
          elevMinDeg: 5,
          elevMaxDeg: 50,
          turretRateDegS: 55,
          ammoTypes: [
            { id: 'HE',   label: '고폭 로켓탄 (HE)',             dmg: 105, splashR: 54, speed: 360, guided: false, armorPen: 0.75 },
            { id: 'HEAT', label: '대함 철갑고폭탄 (AP-HEAT)',    dmg: 175, splashR: 26, speed: 410, guided: false, armorPen: 1.60 },
            { id: 'PGM',  label: '정밀 대함유도탄 (ASM-PGM)',    dmg: 160, splashR: 32, speed: 460, guided: true,  armorPen: 1.45 },
          ],
        },
        coax: { name: '12.7mm 선체기관총', dmg: 10, muzzle: 880, rof: 0.10, ammoMax: 700 },
        ciwsIntercept: 0.15,
        radarRangeM: 16000,
        desc: '최고속 46kt 기습정 · 12발 유도탄(HE/AP-HEAT/정밀유도 선택) + 속사 함포 · 매우 얇은 선체',
      },
    },
  };
  // 경장갑 폭파조 (육상 전용, 팀당 1대): 후방 침투·사보타주 + 핵 장치. 해상 맵에는 대응물이 없어 유도탄고속함으로 전환됨
  SURFACE_CLASSES.SABOTEUR = {
    id: 'SABOTEUR',
    cost: 3.0,
    land: {
      roleLabel: '경장갑 폭파조',
      shortLabel: 'SABOT',
      maxKmh: 105,
      accel: 15.0,
      turnRateDegS: 62,
      wheeled: true,
      hp: 80,
      armorLabel: '극히 얇음 (경장갑 · 기관총에 치명적)',
      smallCalMul: 1.5,
      splashMul: 1.4,
      captureMul: 0.5,
      noMainGun: true,
      isSaboteur: true,
      collisionDamage: true,
      coax: { name: '7.62mm 개인화기', dmg: 6, muzzle: 840, rof: 0.12, ammoMax: 400 },
      radarRangeM: 4000,
      desc: '최고 105km/h(×2.75) · 주포 없음 · 은신 침투 · 적 본진 1.2km 이내에서 핵 장치 설치(신관 30초, 기폭 시 본진 최대 HP 50%) · 건물·급경사 충돌 시 피해',
    },
    naval: Object.assign({}, SURFACE_CLASSES.MLRS.naval, { roleLabel: '유도탄고속함 (폭파조 대체 배치)' }),
  };

  // AWACS 기종별 3진영 실기 명칭·도장 매핑
  const SURFACE_FACTION_ROSTER = {
    e737: {
      faction: '서방 연합 (E-737)',
      landCol: [118, 128, 102],
      navalCol: [122, 136, 152],
      land: {
        MBT:   { code: 'M1A2',    name: 'M1A2 SEPv3 에이브람스' },
        IFV:   { code: 'CV9040',  name: 'CV9040 보병전투차' },
        APC:   { code: 'STRYKER', name: 'M1126 스트라이커' },
        SPAAG: { code: 'OTOMAT',  name: 'OTOMATIC 76mm 자주대공포' },
        MLRS:  { code: 'HIMARS',  name: 'M142 하이마스 MLRS' },
        SABOTEUR: { code: 'JACKAL',  name: '재칼 3 고기동 경장갑 정찰차' },
      },
      naval: {
        MBT:   { code: 'IOWA',    name: 'BB-61 아이오와급 전함' },
        IFV:   { code: 'TICO',    name: '타이콘데로가급 순양함' },
        APC:   { code: 'BURKE',   name: '알레이버크급 구축함' },
        SPAAG: { code: 'NANSEN',  name: '프리드쇼프 난센급 호위함' },
        MLRS:  { code: 'PKX-A',   name: '윤영하급 유도탄고속함' },
        SABOTEUR: { code: 'PKX-A',   name: '윤영하급 유도탄고속함' },
      },
    },
    a100: {
      faction: '러시아/동구권 (A-100)',
      landCol: [96, 114, 92],
      navalCol: [108, 122, 134],
      land: {
        MBT:   { code: 'T-90M',   name: 'T-90M 프라리프' },
        IFV:   { code: 'BMP-3M',  name: 'BMP-3M 보병전투차' },
        APC:   { code: 'BTR-82A', name: 'BTR-82A 차륜장갑차' },
        SPAAG: { code: '2S38-76', name: '2S38-76 데리바치야 대공포' },
        MLRS:  { code: 'TORNADO', name: '9A54 토르나도-S MLRS' },
        SABOTEUR: { code: 'TIGR-M',  name: 'GAZ-233014 티그르-M 경장갑차' },
      },
      naval: {
        MBT:   { code: 'SOVSOYUZ', name: '프로젝트 23 소비예츠키 소유즈급 전함' },
        IFV:   { code: 'SLAVA',   name: '슬라바급 순양함' },
        APC:   { code: 'UDALOY',  name: '우달로이급 구축함' },
        SPAAG: { code: 'KARA',    name: '카라급 대형 방공함' },
        MLRS:  { code: 'BUYAN-M', name: '부얀-M급 유도탄고속함' },
        SABOTEUR: { code: 'BUYAN-M', name: '부얀-M급 유도탄고속함' },
      },
    },
    kj2000: {
      faction: '중국 인민해방군 (KJ-2000)',
      landCol: [106, 120, 98],
      navalCol: [130, 144, 156],
      land: {
        MBT:   { code: 'ZTZ-99A', name: 'ZTZ-99A 주력전차' },
        IFV:   { code: 'ZBD-04A', name: 'ZBD-04A 보병전투차' },
        APC:   { code: 'ZBL-08',  name: 'ZBL-08 차륜장갑차' },
        SPAAG: { code: 'PGZ-76',  name: 'PGZ-76 자주대공포' },
        MLRS:  { code: 'PHL-16',  name: 'PHL-16 다연장로켓' },
        SABOTEUR: { code: 'CS/VP3',  name: 'CS/VP3 경장갑 전술차' },
      },
      naval: {
        MBT:   { code: 'HOOD',    name: '어드미럴급 순양전함 후드 (도입 가정)' },
        IFV:   { code: 'T055-CG', name: '055형 미사일 순양함' },
        APC:   { code: 'T052D',   name: '052D형 구축함' },
        SPAAG: { code: 'T054A',   name: '054A형 호위함' },
        MLRS:  { code: 'TYPE022', name: '022형 허우베이 고속함' },
        SABOTEUR: { code: 'TYPE022', name: '022형 허우베이 고속함' },
      },
    },
  };

  // 진영별 실제 함정 부무장 구성: 명칭·구경·수량은 실제 함급 기준, 성능은 NAVAL_GUN_PRESETS / NAVAL_ASM_PRESETS 사용
  //  - secondary: 주포·CIWS 외의 보조 함포 (실제로 없으면 null)
  //  - asm: 함대함 미사일 (수량 = 탑재수, 실제로 없으면 null)
  //  - ciwsName: 근접방어체계 명칭 (요격 확률은 함급별 ciwsIntercept)
  const NAVAL_ARMS = {
    // 서방: 아이오와(1980년대 개수) / 타이콘데로가 / 알레이버크 / 프리드쇼프 난센 / 윤영하
    e737: {
      // 2차대전 설계 전함(러시아 소유즈, 중국 후드)과 형평을 맞춰 아이오와도 대함 미사일 없이 주포·부포로만 운용 (1980년대 개수 이전 원형 기준)
      // 주포 실측값: 16"/50 Mk7, 포구속도 762m/s, 45° 앙각 최대사거리 38,700m(24mi)
      MBT:   { main: { name: '406mm(16"/50) Mk 7 3연장 주포 (3기 9문)', caliberMm: 406, rangeM: 38700, elevMaxDeg: 45, muzzle: 762 }, secondary: { preset: 'DP_BATTERY', caliberMm: 127, name: '5"/38 Mk 12 양용 부포 (쌍열 6기 12문)', override: { rangeM: 16640, muzzle: 792 } }, asm: null, ciwsName: '20mm 팰렁스 CIWS ×4' },
      IFV:   { main: { name: '127mm Mk 45 함포 (5"/54)', caliberMm: 127 }, secondary: { preset: 'DP_GUN', caliberMm: 127, name: '127mm Mk 45 후부 함포' }, asm: { name: 'RGM-84 하푼', count: 12 }, ciwsName: '20mm 팰렁스 CIWS ×2' },
      APC:   { main: { name: '127mm Mk 45 함포 (5"/62)', caliberMm: 127 }, secondary: { preset: 'AUTO_GUN', caliberMm: 25, name: '25mm Mk 38 기관포 ×2' }, asm: { name: 'RGM-84 하푼', count: 8 }, ciwsName: '20mm 팰렁스 CIWS' },
      SPAAG: { main: { name: '76mm 오토 멜라라 슈퍼 래피드', caliberMm: 76 }, secondary: null, asm: { name: '나발 스트라이크 미사일(NSM)', count: 8 }, ciwsName: '12.7mm 시프로텍터 원격기관총 ×3', ciwsIntercept: 0.50, samName: 'RIM-162 ESSM' },
      MLRS:  { secondary: { preset: 'MID_GUN', caliberMm: 76, name: '76mm 컴팩트 함포' }, asm: null },
    },
    // 러시아: 프로젝트 23 소비예츠키 소유즈(미취역 설계) / 슬라바 / 우달로이 II / 카라 / 부얀-M
    a100: {
      // 주포 실측값: B-37 406mm/50, 포구속도 830m/s, 45° 앙각 최대사거리 45,600m. 부포 B-38 152mm 최대사거리 약 30,000m
      MBT:   { main: { name: '406mm B-37 3연장 주포 (3기 9문)', caliberMm: 406, rangeM: 45600, elevMaxDeg: 45, muzzle: 830 }, secondary: { preset: 'DP_BATTERY', caliberMm: 152, name: '152mm B-38 쌍열 6기(12문) + 100mm B-34 양용포 12문', override: { dmg: 30, intervalSec: 0.8, splashR: 12, muzzle: 950, rangeM: 28000 } }, asm: null, ciwsName: '37mm 70-K 4연장 대공포 ×10', ciwsIntercept: 0.10 },
      IFV:   { main: { name: 'AK-130 130mm 쌍열 함포', caliberMm: 130 }, secondary: null, asm: { name: 'P-1000 불칸', count: 12, evade: 0.85 }, ciwsName: 'AK-630M 30mm CIWS ×6' },
      APC:   { main: { name: 'AK-130 130mm 쌍열 함포', caliberMm: 130 }, secondary: null, asm: { name: '3M80 모스키트', count: 8, evade: 0.85 }, ciwsName: 'AK-630M 30mm CIWS ×4' },
      SPAAG: { main: { name: '76mm AK-726 쌍열 함포 ×2', caliberMm: 76 }, secondary: null, asm: { name: '메텔 (URPK-3)', count: 8 }, ciwsName: 'AK-630M 30mm CIWS ×4', samName: 'M-11 시토름 (SA-N-3)' },
      MLRS:  { secondary: { preset: 'MID_GUN', caliberMm: 100, name: 'A-190 100mm 함포', override: { dmg: 46, intervalSec: 2.0 } }, asm: null },
    },
    // 중국: 어드미럴급 순양전함 후드(타국 전함 도입 가정, 중국 실존 전함 없음) / 055 / 052D / 054A / 022
    kj2000: {
      // 중국 실존 전함이 없어 예외적으로 타국 전함(어드미럴급 순양전함 후드)을 도입. 15인치 주포 · 4인치 양용포 · 31kt 고속 · 순양전함 특유의 얇은 장갑
      // 주포 실측값: 15"/42 Mk I, 포구속도 804m/s. 순양전함 특유의 낮은 앙각(30°)으로 최대사거리 27,600m(신포신 기준)에 그침 — 화력·사거리 모두 열세, 속도로 보완
      // 부포 QF 4"/45 Mk XVI 최대사거리 18,150m(45° 앙각)
      MBT:   { main: { name: '381mm(15"/42) Mk I 연장 주포 (4기 8문)', caliberMm: 381, dmgMul: 0.90, rangeM: 27600, elevMaxDeg: 30, muzzle: 804 }, secondary: { preset: 'DP_BATTERY', caliberMm: 102, name: '4"/45 QF Mk XVI 양용 쌍열포 ×6 (12문)', override: { dmg: 20, intervalSec: 0.7, splashR: 9, muzzle: 820, rangeM: 18150 } }, asm: null, ciwsName: '20mm 오리콘 대공기관포 (다수)', ciwsIntercept: 0.05 },
      IFV:   { main: { name: 'H/PJ-38 130mm 함포', caliberMm: 130 }, secondary: null, asm: { name: 'YJ-18', count: 12, evade: 0.85 }, ciwsName: 'H/PJ-11 30mm CIWS' },
      APC:   { main: { name: 'H/PJ-38 130mm 함포', caliberMm: 130 }, secondary: null, asm: { name: 'YJ-18', count: 8, evade: 0.85 }, ciwsName: 'H/PJ-11 30mm CIWS' },
      SPAAG: { main: { name: 'H/PJ-26 76mm 함포', caliberMm: 76 }, secondary: null, asm: { name: 'YJ-83', count: 8 }, ciwsName: 'Type 730 30mm CIWS ×2', samName: 'HHQ-16 (HQ-16)' },
      MLRS:  { secondary: { preset: 'AUTO_GUN', caliberMm: 30, name: 'H/PJ-13 30mm 6연장 기관포' }, asm: null },
    },
  };

  // 폭파조는 해상 맵에서 유도탄고속함(MLRS 해상형)으로 전환되므로 같은 부무장을 쓴다
  for (const awKey of Object.keys(NAVAL_ARMS)) NAVAL_ARMS[awKey].SABOTEUR = NAVAL_ARMS[awKey].MLRS;
  NAVAL_SECONDARY_MOUNTS.SABOTEUR = NAVAL_SECONDARY_MOUNTS.MLRS;

  // 진영별 함선 성향 (기지 대공 MP_BASE_AA_SPECS처럼 우열이 아닌 장단점으로 분화)
  //  - 서방: 균형형 / 러시아: 고화력·고체력·저기동(리드샷에 취약) / 중국: 포화·저체력·고기동(일격이탈)
  //  - hpMul·speedMul·turnMul·accelMul은 함급 기본값에 곱함, mainDmgMul은 주포·함포 모드 피해에 곱함
  //  - asmSalvoBonus는 일제 사격 발수 가산, asmCooldownMul은 일제 후 재장전 배율
  //  - 서버(electron/mp-server.cjs)의 NAVAL_FACTION_HP_MUL과 hpMul이 같아야 함 (audit가 대조)
  const NAVAL_FACTION_TRAITS = {
    e737:   { label: '균형형', hpMul: 1.00, speedMul: 1.00, turnMul: 1.00, accelMul: 1.00, mainDmgMul: 1.00, asmSalvoBonus: 0, asmCooldownMul: 1.00 },
    a100:   { label: '고화력·고체력·저기동', hpMul: 1.25, speedMul: 0.85, turnMul: 0.80, accelMul: 0.80, mainDmgMul: 1.15, asmSalvoBonus: 0, asmCooldownMul: 1.00 },
    kj2000: { label: '포화·저체력·고기동', hpMul: 0.80, speedMul: 1.15, turnMul: 1.20, accelMul: 1.20, mainDmgMul: 1.00, asmSalvoBonus: 1, asmCooldownMul: 0.80 },
  };

  function getSurfaceSpec(classKey, awacsType, isNaval) {
    const ck = SURFACE_CLASSES[classKey] ? classKey : 'MBT';
    const aw = SURFACE_FACTION_ROSTER[awacsType] ? awacsType : 'e737';
    const base = SURFACE_CLASSES[ck];
    const domain = isNaval ? base.naval : base.land;
    const fac = SURFACE_FACTION_ROSTER[aw];
    const unitMeta = (isNaval ? fac.naval : fac.land)[ck];
    const tr = isNaval ? (NAVAL_FACTION_TRAITS[aw] || NAVAL_FACTION_TRAITS.e737) : null;
    const maxKtScaled = isNaval ? Math.round(domain.maxKt * tr.speedMul * 10) / 10 : 0;
    const maxSpdMs = isNaval ? (maxKtScaled * 0.514444) : (domain.maxKmh / 3.6 * LAND_SPEED_SCALE);
    const spec = {
      classKey: ck,
      awacsType: aw,
      isNaval: !!isNaval,
      cost: base.cost,
      code: unitMeta.code,
      name: unitMeta.name,
      faction: fac.faction,
      color: isNaval ? fac.navalCol : fac.landCol,
      maxSpdMs,
      ...domain,
    };
    if (!isNaval) {
      // 육상 최고속·가속 ×LAND_SPEED_SCALE (HUD·UI 표기용 maxKmh도 배율 반영, 선회율은 그대로)
      spec.maxKmh = Math.round(domain.maxKmh * LAND_SPEED_SCALE);
      spec.accel = Math.round(domain.accel * LAND_SPEED_SCALE * 100) / 100;
      spec.speedScale = LAND_SPEED_SCALE;
    }
    // 육상 MLRS 전술탄도탄 진영별 명칭 (서방 M142 하이마스 = MGM-140 ATACMS 실탑재, 나머지 진영은 동급 전술탄도탄 표기)
    if (!isNaval && ck === 'MLRS' && domain.rocketLauncher && Array.isArray(domain.rocketLauncher.ammoTypes)) {
      const atacmsLabel = aw === 'e737'
        ? 'MGM-140 ATACMS 전술탄도탄 (6발분 소모 · 락온/맵유도)'
        : 'ATACMS급 전술탄도탄 (6발분 소모 · 락온/맵유도)';
      spec.rocketLauncher = Object.assign({}, domain.rocketLauncher, {
        ammoTypes: domain.rocketLauncher.ammoTypes.map((a) => (a.id === 'ATACMS' ? Object.assign({}, a, { label: atacmsLabel }) : a)),
      });
    }
    if (isNaval) {
      const arms = (NAVAL_ARMS[aw] && NAVAL_ARMS[aw][ck]) || {};
      // 진영 성향: 체력·최고속·선회·가속
      spec.traitLabel = tr.label;
      spec.hp = Math.round(domain.hp * tr.hpMul);
      spec.maxKt = maxKtScaled;
      spec.turnRateDegS = Math.round(domain.turnRateDegS * tr.turnMul * 100) / 100;
      spec.accel = Math.round(domain.accel * tr.accelMul * 100) / 100;
      // 함정별 주포 명칭·구경, 진영 화력 배율 (원본 domain 객체는 건드리지 않음)
      const mo = arms.main || {};
      const gunMul = tr.mainDmgMul * (mo.dmgMul || 1);
      if (domain.mainGun) {
        spec.mainGun = Object.assign({}, domain.mainGun, {
          name: mo.name || domain.mainGun.name,
          caliberMm: mo.caliberMm || domain.mainGun.caliberMm,
          dmg: Math.round(domain.mainGun.dmg * gunMul),
          // 실제 함급마다 사거리·최대앙각·초속이 크게 다른 전함(406/381mm급) 위주로 진영별 override 사용, 없으면 도메인 기본값
          rangeM: mo.rangeM || domain.mainGun.rangeM,
          elevMaxDeg: mo.elevMaxDeg || domain.mainGun.elevMaxDeg,
          muzzle: mo.muzzle || domain.mainGun.muzzle,
        });
      }
      if (arms.ciwsIntercept != null) spec.ciwsIntercept = arms.ciwsIntercept;
      spec.secondary = null;
      spec.asm = null;
      if (arms.secondary) {
        const pre = NAVAL_GUN_PRESETS[arms.secondary.preset] || NAVAL_GUN_PRESETS.MID_GUN;
        spec.secondary = Object.assign({}, pre, arms.secondary.override || {}, {
          name: arms.secondary.name,
          caliberMm: arms.secondary.caliberMm || pre.caliberMm,
          mounts: NAVAL_SECONDARY_MOUNTS[ck] || [[0, 6, 0]],
        });
      }
      if (arms.asm && NAVAL_ASM_PRESETS[ck]) {
        const ap = NAVAL_ASM_PRESETS[ck];
        spec.asm = Object.assign({}, ap, {
          name: arms.asm.name,
          count: arms.asm.count,
          evade: arms.asm.evade != null ? arms.asm.evade : 1.0,   // 초음속 미사일은 표적 CIWS 요격 확률에 곱해 낮춤
          salvo: ap.salvo + tr.asmSalvoBonus,
          cooldownSec: Math.round(ap.cooldownSec * tr.asmCooldownMul * 100) / 100,
        });
      }
      if (arms.ciwsName && domain.coax) spec.coax = Object.assign({}, domain.coax, { name: arms.ciwsName });
      // 탄종 목록: 주포 계열 모드는 진영 화력 배율을 적용하고, 방공 미사일은 함정별 명칭으로 교체
      let modes = null;
      if (Array.isArray(domain.ammoModes)) {
        modes = domain.ammoModes.map((m) => {
          if (m.isSam) return Object.assign({}, m, arms.samName ? { label: `${arms.samName} 함대 방공 미사일` } : {});
          return m.dmg ? Object.assign({}, m, { dmg: Math.round(m.dmg * gunMul) }) : Object.assign({}, m);
        });
      }
      if (spec.asm) {
        // 대함 미사일은 탄종 선택([1]~[n])의 마지막 모드로 추가 (대공전투함은 AA/AP/SAM 뒤 4번)
        if (!modes) modes = [{ id: 'GUN', label: `${spec.mainGun ? spec.mainGun.name : '주포'}` }];
        modes.push({ id: 'ASM', isAsm: true, label: spec.asm.name });
      }
      if (modes) spec.ammoModes = modes;
    }
    return spec;
  }

  // ---------------------------------------------------------------------------
  // 1) 전용 3D 다면체 모델 빌더 (기존 WebGL Z-Buffer 렌더러와 100% 호환)
  // ---------------------------------------------------------------------------
  function _addBox(parts, x0, x1, y0, y1, z0, z1, matTop, matSide, kBase) {
    const k = kBase || 0.92;
    parts.push([[[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], k * 1.0, matTop || 'body']);
    parts.push([[[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], k * 0.58, 'bodyDark']);
    parts.push([[[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], k * 0.88, matSide || 'body']);
    parts.push([[[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], k * 0.72, matSide || 'bodyDark']);
    parts.push([[[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], k * 0.82, matSide || 'body']);
    parts.push([[[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], k * 0.82, matSide || 'body']);
  }

  const _surfaceModelCache = Object.create(null);

  function buildSurfaceModel3D(classKey, isNaval, withSecondary) {
    const cacheKey = `${classKey}_${isNaval ? 'N' : 'L'}${isNaval && withSecondary ? 'S' : ''}`;
    if (_surfaceModelCache[cacheKey]) return _surfaceModelCache[cacheKey];
    const hull = [];
    const turret = [];
    const barrel = [];
    let turretPivot = [0, 2.0, 0.2];
    let barrelPivot = [0, 0.35, 1.4];

    if (!isNaval) {
      // 지상 기갑 5종 (실제 대비 가시성을 위해 1.55배 스케일 기준, 중심 바닥 y=0)
      if (classKey === 'MBT') {
        // 주력 전차: 넓은 저상 장갑 차체 + 좌우 궤도 스커트 + 각진 복합장갑 포탑 + 120mm 장포신
        _addBox(hull, -2.6, 2.6, 0.45, 1.95, -4.8, 4.6, 'body', 'body', 0.94);
        _addBox(hull, -3.15, -2.35, 0.0, 1.45, -4.9, 4.7, 'bodyDark', 'intake', 0.72);
        _addBox(hull,  2.35,  3.15, 0.0, 1.45, -4.9, 4.7, 'bodyDark', 'intake', 0.72);
        _addBox(hull, -2.2, 2.2, 1.95, 2.2, -4.5, -1.8, 'bodyDark', 'nozzle', 0.76);
        turretPivot = [0, 1.95, 0.4];
        _addBox(turret, -2.0, 2.0, 0.0, 1.25, -2.8, 2.2, 'body', 'body', 0.98);
        _addBox(turret, -1.6, 1.6, 0.1, 1.05, 2.2, 3.1, 'body', 'bodyDark', 0.92);
        _addBox(turret, -1.7, 1.7, 1.25, 1.38, -2.5, -1.3, 'accent', 'accent', 0.95);
        barrelPivot = [0, 0.62, 2.8];
        _addBox(barrel, -0.22, 0.22, -0.22, 0.22, 0.0, 7.6, 'nozzle', 'nozzle', 0.90);
      } else if (classKey === 'IFV') {
        // 보병전투차: 경사 장갑 차체 + 궤도 + 중형 포탑 + 40mm 기관포
        _addBox(hull, -2.2, 2.2, 0.45, 2.1, -4.4, 4.2, 'body', 'body', 0.94);
        _addBox(hull, -2.65, -2.0, 0.0, 1.35, -4.5, 4.3, 'bodyDark', 'intake', 0.72);
        _addBox(hull,  2.0,  2.65, 0.0, 1.35, -4.5, 4.3, 'bodyDark', 'intake', 0.72);
        turretPivot = [0, 2.1, 0.5];
        _addBox(turret, -1.45, 1.45, 0.0, 1.15, -1.8, 1.8, 'body', 'bodyDark', 0.96);
        _addBox(turret, 1.45, 1.95, 0.2, 0.95, -0.7, 1.2, 'accent', 'bodyDark', 0.92);
        barrelPivot = [0, 0.58, 1.7];
        _addBox(barrel, -0.15, 0.15, -0.15, 0.15, 0.0, 5.2, 'nozzle', 'nozzle', 0.92);
      } else if (classKey === 'APC') {
        // 병력수송장갑차: 8x8 차륜형 고속 장갑차 + 상부 원격 12.7mm RWS 포탑
        _addBox(hull, -2.05, 2.05, 0.65, 2.35, -4.6, 4.3, 'body', 'body', 0.95);
        _addBox(hull, -1.75, 1.75, 2.35, 2.52, -3.8, -0.8, 'accent', 'accent', 0.94);
        // 8x8 차륜 4쌍
        for (const wz of [-3.4, -1.2, 1.1, 3.2]) {
          _addBox(hull, -2.42, -1.85, 0.0, 1.18, wz - 0.58, wz + 0.58, 'intake', 'intake', 0.65);
          _addBox(hull,  1.85,  2.42, 0.0, 1.18, wz - 0.58, wz + 0.58, 'intake', 'intake', 0.65);
        }
        turretPivot = [0, 2.35, 1.1];
        _addBox(turret, -0.75, 0.75, 0.0, 0.78, -0.85, 0.85, 'bodyDark', 'nozzle', 0.90);
        barrelPivot = [0, 0.48, 0.75];
        _addBox(barrel, -0.09, 0.09, -0.09, 0.09, 0.0, 2.8, 'nozzle', 'nozzle', 0.90);
      } else if (classKey === 'SPAAG') {
        // 자주대공포 (OTOMATIC 76mm): 대형 고각 대공 포탑 + 수색/추적 레이더 접시 + 76mm 장포신
        _addBox(hull, -2.4, 2.4, 0.45, 1.9, -4.6, 4.4, 'body', 'body', 0.93);
        _addBox(hull, -2.9, -2.2, 0.0, 1.35, -4.7, 4.5, 'bodyDark', 'intake', 0.72);
        _addBox(hull,  2.2,  2.9, 0.0, 1.35, -4.7, 4.5, 'bodyDark', 'intake', 0.72);
        turretPivot = [0, 1.9, 0.1];
        _addBox(turret, -1.85, 1.85, 0.0, 1.85, -2.4, 2.0, 'body', 'body', 0.96);
        // 상부 대공 수색 레이더 안테나 + 전방 추적 레이돔
        _addBox(turret, -1.35, 1.35, 1.85, 2.65, -1.9, -1.3, 'radome', 'accent', 0.98);
        _addBox(turret, -0.55, 0.55, 1.45, 2.25, 1.35, 2.15, 'radome', 'radome', 0.96);
        barrelPivot = [0, 1.0, 1.95];
        _addBox(barrel, -0.20, 0.20, -0.20, 0.20, 0.0, 7.2, 'nozzle', 'nozzle', 0.94);
      } else if (classKey === 'SABOTEUR') {
        // 폭파조: 낮고 넓은 4륜 경장갑 정찰차 + 롤바 + 후방 장비함(핵 장치 케이스) + 상부 경기관총
        _addBox(hull, -1.65, 1.65, 0.55, 1.55, -3.4, 3.1, 'body', 'body', 0.94);
        _addBox(hull, -1.3, 1.3, 1.55, 2.05, -1.0, 1.6, 'canopy', 'canopy', 0.96);
        _addBox(hull, -1.2, 1.2, 1.55, 2.0, -3.3, -1.5, 'bodyDark', 'accent', 0.90);
        for (const wz of [-2.4, 2.1]) {
          _addBox(hull, -2.0, -1.5, 0.0, 1.05, wz - 0.55, wz + 0.55, 'intake', 'intake', 0.65);
          _addBox(hull,  1.5,  2.0, 0.0, 1.05, wz - 0.55, wz + 0.55, 'intake', 'intake', 0.65);
        }
        turretPivot = [0, 2.05, 0.6];
        _addBox(turret, -0.35, 0.35, 0.0, 0.45, -0.4, 0.4, 'bodyDark', 'bodyDark', 0.90);
        barrelPivot = [0, 0.25, 0.35];
        _addBox(barrel, -0.05, 0.05, -0.05, 0.05, 0.0, 1.6, 'nozzle', 'nozzle', 0.90);
      } else {
        // MLRS (미사일차량): 6x6 고속 트럭 차체 + 후방 12연장 로켓 발사 포드 (주포 없음)
        _addBox(hull, -2.0, 2.0, 0.75, 2.65, 1.2, 4.6, 'body', 'body', 0.94);
        _addBox(hull, -1.85, 1.85, 1.75, 2.55, 3.8, 4.65, 'canopy', 'canopy', 0.96);
        _addBox(hull, -2.0, 2.0, 0.75, 1.55, -4.8, 1.2, 'bodyDark', 'bodyDark', 0.84);
        for (const wz of [-3.6, -1.5, 3.0]) {
          _addBox(hull, -2.35, -1.8, 0.0, 1.15, wz - 0.60, wz + 0.60, 'intake', 'intake', 0.65);
          _addBox(hull,  1.8,  2.35, 0.0, 1.15, wz - 0.60, wz + 0.60, 'intake', 'intake', 0.65);
        }
        turretPivot = [0, 1.65, -2.0];
        _addBox(turret, -1.55, 1.55, 0.0, 0.8, -1.8, 1.8, 'bodyDark', 'bodyDark', 0.88);
        barrelPivot = [0, 0.8, 0.0];
        // 12연장 로켓 포드 (고각 회전)
        _addBox(barrel, -1.7, 1.7, 0.0, 1.95, -2.6, 2.8, 'body', 'accent', 0.96);
        _addBox(barrel, -1.5, 1.5, 0.2, 1.75, 2.78, 2.90, 'intake', 'intake', 0.55);
      }
    } else {
      // 항모전 수상함 5종 (해상 시인성 및 구축함 헬기갑판 규모 반영)
      if (classKey === 'MBT') {
        // 전함 (Battleship): 거대 선체 + 상부구조물 + 전후 대구경 3연장 주포탑
        _addBox(hull, -10.5, 10.5, 0.0, 6.2, -58, 52, 'bodyDark', 'body', 0.92);
        hull.push([[[-10.5, 6.2, 52], [10.5, 6.2, 52], [0, 6.8, 68]], 0.95, 'body']);
        _addBox(hull, -6.5, 6.5, 6.2, 16.5, -18, 14, 'body', 'body', 0.96);
        _addBox(hull, -3.2, 3.2, 16.5, 24.0, -8, 8, 'body', 'radome', 0.98);
        _addBox(hull, -4.5, 4.5, 6.2, 9.8, -42, -26, 'body', 'bodyDark', 0.90);
        turretPivot = [0, 6.4, 28];
        _addBox(turret, -5.2, 5.2, 0.0, 3.8, -5.5, 5.5, 'body', 'accent', 0.98);
        barrelPivot = [0, 2.0, 5.0];
        for (const bx of [-2.4, 0, 2.4]) _addBox(barrel, bx - 0.55, bx + 0.55, -0.55, 0.55, 0, 18.5, 'nozzle', 'nozzle', 0.92);
      } else if (classKey === 'IFV') {
        // 순양함 (Cruiser)
        _addBox(hull, -7.8, 7.8, 0.0, 5.2, -46, 42, 'bodyDark', 'body', 0.93);
        hull.push([[[-7.8, 5.2, 42], [7.8, 5.2, 42], [0, 5.6, 56]], 0.95, 'body']);
        _addBox(hull, -5.2, 5.2, 5.2, 14.0, -16, 16, 'body', 'body', 0.96);
        _addBox(hull, -2.5, 2.5, 14.0, 20.5, -4, 9, 'body', 'radome', 0.98);
        turretPivot = [0, 5.4, 27];
        _addBox(turret, -2.8, 2.8, 0.0, 2.6, -3.2, 3.2, 'body', 'bodyDark', 0.96);
        barrelPivot = [0, 1.4, 2.8];
        _addBox(barrel, -0.42, 0.42, -0.42, 0.42, 0, 11.5, 'nozzle', 'nozzle', 0.92);
      } else if (classKey === 'APC') {
        // 구축함 (Destroyer — 후미 대형 아군 헬기 비행갑판 스폰장 + 'H' 마킹 데칼!)
        _addBox(hull, -7.4, 7.4, 0.0, 5.0, -44, 38, 'bodyDark', 'body', 0.93);
        hull.push([[[-7.4, 5.0, 38], [7.4, 5.0, 38], [0, 5.4, 50]], 0.95, 'body']);
        _addBox(hull, -4.8, 4.8, 5.0, 12.6, -12, 16, 'body', 'body', 0.95);
        _addBox(hull, -2.2, 2.2, 12.6, 18.2, -2, 8, 'body', 'radome', 0.97);
        // 후미 헬기 비행갑판 (z = -43..-14) + 노란색/시안 착함 표시판
        _addBox(hull, -6.8, 6.8, 5.0, 5.35, -43, -14, 'intake', 'bodyDark', 0.85);
        _addBox(hull, -4.2, 4.2, 5.35, 5.48, -34, -22, 'accent', 'accent', 0.98);
        turretPivot = [0, 5.2, 26];
        _addBox(turret, -2.3, 2.3, 0.0, 2.3, -2.6, 2.6, 'body', 'bodyDark', 0.95);
        barrelPivot = [0, 1.2, 2.3];
        _addBox(barrel, -0.34, 0.34, -0.34, 0.34, 0, 9.5, 'nozzle', 'nozzle', 0.92);
      } else if (classKey === 'SPAAG') {
        // 이지스함 (Aegis Warship — 대형 팔각형 SPY-1/6 위상배열 레이더 함교 + VLS)
        _addBox(hull, -8.2, 8.2, 0.0, 5.4, -48, 42, 'bodyDark', 'body', 0.94);
        hull.push([[[-8.2, 5.4, 42], [8.2, 5.4, 42], [0, 5.8, 55]], 0.95, 'body']);
        _addBox(hull, -5.8, 5.8, 5.4, 15.2, -14, 18, 'body', 'radome', 0.98);
        _addBox(hull, -4.2, 4.2, 15.2, 21.5, -5, 11, 'radome', 'accent', 0.98);
        _addBox(hull, -4.6, 4.6, 5.4, 6.1, 19, 31, 'bodyDark', 'intake', 0.88); // 전방 VLS 셀
        turretPivot = [0, 5.6, 34];
        _addBox(turret, -2.4, 2.4, 0.0, 2.4, -2.6, 2.6, 'body', 'accent', 0.96);
        barrelPivot = [0, 1.3, 2.4];
        _addBox(barrel, -0.36, 0.36, -0.36, 0.36, 0, 10.5, 'nozzle', 'nozzle', 0.94);
      } else {
        // 유도탄고속함 (Stealth Guided-Missile Patrol Craft)
        _addBox(hull, -5.4, 5.4, 0.0, 3.6, -24, 20, 'body', 'body', 0.95);
        hull.push([[[-5.4, 3.6, 20], [5.4, 3.6, 20], [0, 3.9, 32]], 0.96, 'body']);
        _addBox(hull, -3.4, 3.4, 3.6, 8.2, -4, 10, 'body', 'canopy', 0.96);
        turretPivot = [0, 3.8, -11];
        _addBox(turret, -3.2, 3.2, 0.0, 1.6, -4.5, 4.5, 'bodyDark', 'bodyDark', 0.88);
        barrelPivot = [0, 1.6, 0.0];
        _addBox(barrel, -3.4, 3.4, 0.0, 3.4, -5.5, 5.5, 'body', 'accent', 0.96);
      }
    }

    // 부포 장착대: 선체 고정 포탑 + 전방 포신 (발사 위치는 NAVAL_SECONDARY_MOUNTS와 동일 좌표)
    if (isNaval && withSecondary && NAVAL_SECONDARY_MOUNTS[classKey]) {
      const big = classKey === 'MBT' ? 1.3 : (classKey === 'IFV' ? 1.0 : (classKey === 'MLRS' ? 0.9 : 0.7));
      for (const m of NAVAL_SECONDARY_MOUNTS[classKey]) {
        _addBox(hull, m[0] - 1.1 * big, m[0] + 1.1 * big, m[1] - 1.2 * big, m[1] + 0.9 * big, m[2] - 1.4 * big, m[2] + 1.4 * big, 'body', 'bodyDark', 0.94);
        _addBox(hull, m[0] - 0.16 * big, m[0] + 0.16 * big, m[1] - 0.16 * big, m[1] + 0.16 * big, m[2] + 1.4 * big, m[2] + 4.2 * big, 'nozzle', 'nozzle', 0.90);
      }
    }

    const built = { hull, turret, barrel, turretPivot, barrelPivot, isNaval: !!isNaval };
    _surfaceModelCache[cacheKey] = built;
    return built;
  }

  // ---------------------------------------------------------------------------
  // 2) 플레이어 및 AI 육·해군 유닛 초기화 / 주행·항해 물리 / 사격 / 보병 하차
  // ---------------------------------------------------------------------------
  function initSurfacePlayer(P, classKey, awacsType, isNaval, spawnPos, spawnHeading) {
    const spec = getSurfaceSpec(classKey, awacsType, isNaval);
    const h = spawnHeading != null ? spawnHeading : (spawnPos && spawnPos[2] > 0 ? Math.PI : 0);
    const sx = spawnPos ? spawnPos[0] : 0;
    const sz = spawnPos ? spawnPos[2] : 0;
    const sy = isNaval ? 0 : ((typeof terrainH === 'function' ? terrainH(sx, sz) : 0) + 0.5);

    P.isSurface = true;
    P.isNaval = !!isNaval;
    P.surfaceClass = spec.classKey;
    P.surfaceSpec = spec;
    P.awacsType = spec.awacsType;
    P.onGround = true;
    P.alive = true;
    P.pos = [sx, sy, sz];
    P.vel = [0, 0, 0];
    P.heading = h;
    P.surfSpd = 0;
    P.turretYaw = h;
    P.turretPitch = isNaval ? 0.06 : 0.04;
    P.hp = spec.hp;
    P.hpMax = spec.hp;
    P.thr = 0;
    P.ab = false;
    P.gear = false;
    P.fcs = true;
    P.fuel = 9999;

    // 무장 상태
    P.surfGunCd = 0;
    P.surfMagLeft = (spec.mainGun && spec.mainGun.magSize) ? spec.mainGun.magSize : 1;
    P.surfMagReloadT = 0;
    P.surfCoaxCd = 0;
    P.surfCoaxAmmo = spec.coax ? spec.coax.ammoMax : 600;
    // 해군 부무장: 부포(Space) 잔탄·쿨다운, 대함 미사일 잔탄·연사 상태
    P.surfSecCd = 0;
    P.surfSecAmmo = spec.secondary ? spec.secondary.ammoMax : 0;
    P.surfSecMountIdx = 0;
    P.surfAsmLeft = spec.asm ? spec.asm.count : 0;
    P.surfAsmCd = 0;
    P.surfAsmBurstN = 0;
    P.surfAmmoIdx = 0; // SPAAG(AA/AP/SAM), MLRS(HE/HEAT/PGM)
    P.surfRockets = spec.rocketLauncher ? spec.rocketLauncher.maxRockets : 0;
    P.surfRocketMax = spec.rocketLauncher ? spec.rocketLauncher.maxRockets : 0;
    P.surfRocketReloadT = 0;
    P.surfInfantryCd = 0;
    P.surfLockTgt = null;
    P.surfPgmPos = null;
    P.surfZoom = false;

    const f = [Math.sin(h), 0, Math.cos(h)];
    const r = [Math.cos(h), 0, -Math.sin(h)];
    P.f = f;
    P.r = r;
    P.u = [0, 1, 0];
    P.ac = Object.assign({}, P.ac || {}, {
      key: `surf_${spec.classKey.toLowerCase()}`,
      name: spec.name,
      isSurface: true,
      isHeli: false,
      isNaval: !!isNaval,
      fuelLb: 9999,
      hp: spec.hp,
      noRadar: false,
    });
    return P;
  }

  // 락온된 공중/지상 표적에 대한 중력+항력 탄도 예측 리드 포인트 계산 (SPAAG 76mm / 이지스함 / AI 포술 공용)
  function solveSurfaceAirLead(shooterPos, tgtPos, tgtVel, projSpd, projOpts, windVec) {
    if (!shooterPos || !tgtPos) return null;
    const vSpd = Math.max(120, projSpd || 1180);
    const opts = projOpts || { kind: 'shell', caliberMm: 76 };
    if (typeof solveBallisticIntercept === 'function') {
      const sol = solveBallisticIntercept(shooterPos, [0, 0, 0], tgtPos, tgtVel || [0, 0, 0], vSpd, opts, windVec || null);
      if (sol) {
        return {
          pos: sol.aimPoint,
          dir: sol.dir,
          tti: sol.tof,
          dist: sol.dist,
          dropM: sol.dropM,
          impactSpd: sol.impactSpd,
        };
      }
    }
    const tv = tgtVel || [0, 0, 0];
    const relX = tgtPos[0] - shooterPos[0];
    const relY = tgtPos[1] - shooterPos[1];
    const relZ = tgtPos[2] - shooterPos[2];
    const d0 = Math.hypot(relX, relY, relZ);
    if (d0 < 10) return { pos: tgtPos.slice(), tti: 0.05, dist: d0, dropM: 0, impactSpd: vSpd };
    let t = d0 / vSpd;
    let lx = tgtPos[0], ly = tgtPos[1], lz = tgtPos[2];
    for (let i = 0; i < 4; i++) {
      lx = tgtPos[0] + tv[0] * t;
      ly = tgtPos[1] + tv[1] * t + 0.5 * 9.81 * t * t;
      lz = tgtPos[2] + tv[2] * t;
      t = Math.hypot(lx - shooterPos[0], ly - shooterPos[1], lz - shooterPos[2]) / vSpd;
    }
    return { pos: [lx, ly, lz], tti: t, dist: d0, dropM: 0.5 * 9.81 * t * t, impactSpd: vSpd };
  }

  // 장거리 함포(곡사) 사격 솔루션: solveSurfaceAirLead는 평사(저각) · 짧은 비행시간 전제라 수십 km 밖 표적에 필요한
  // 고각을 찾지 못하고 사거리를 크게 밑도는 각도를 내놓는다(실측 확인됨). 거친 전진적분(1초 스텝)으로 앙각별
  // 사거리·비행시간을 구해 이분 탐색으로 목표 수평거리에 맞는 앙각을 찾는다.
  // 비행시간이 70~130초에 달해(아이오와 16인치 실측도 약 90초) 접근 중인 표적이 그 사이 수 km 이동하므로,
  // 1차 해의 비행시간으로 표적 이동을 예측한 리드 지점까지 거리를 다시 풀어 2회 수렴시킨다(그렇지 않으면
  // 교전 거리가 계속 좁혀지는 상황에서 포탄이 항상 표적을 넘겨 쏘는 현상이 실측으로 확인됨).
  // 정밀 명중이 목적이 아니라 "사거리 안에서 쏠 수 있는 각도"가 목적이라 스텝은 거칠게 잡아 비용을 낮춤
  function solveNavalLobFiringSolution(shooterPos, targetPos, targetVel, muzzleSpd, caliberMm, elevMaxDeg) {
    const proj = { kind: 'shell', caliberMm };
    // 사거리를 최대로 늘리는 앙각은 어떤 포도 45° 부근을 넘지 않음(교본 기준각). 84°처럼 매우 높은 elevMaxDeg(대공 겸용포)가
    // 들어와도 거의 수직 발사가 되어 수평사거리가 오히려 급감하므로, 대수상 사격용 탐색 상한은 45°로 고정
    const maxElev = Math.min(45, Math.max(5, elevMaxDeg || 45));
    const flightAt = (elevDeg) => {
      const rad = elevDeg * D2R;
      const vel = [0, muzzleSpd * Math.sin(rad), muzzleSpd * Math.cos(rad)];
      const pos = [0, 2.5, 0];
      const dt = 1.0;
      let t = 0;
      for (; t < 200; t += dt) {
        if (typeof stepBallisticVelocity === 'function') stepBallisticVelocity(vel, pos, proj, dt, null);
        else vel[1] -= 9.81 * dt;
        pos[0] += vel[0] * dt; pos[1] += vel[1] * dt; pos[2] += vel[2] * dt;
        if (pos[1] < 0) break;
      }
      return { range: pos[2], time: t };
    };
    const solveElevFor = (distM) => {
      const top = flightAt(maxElev);
      if (top.range < distM) return top.time ? { elevDeg: maxElev, time: top.time } : { elevDeg: maxElev, time: 60 };
      let lo = 1, hi = maxElev, loS = flightAt(lo), hiS = top;
      for (let i = 0; i < 7; i++) {
        const mid = (lo + hi) / 2, r = flightAt(mid);
        if (r.range < distM) { lo = mid; loS = r; } else { hi = mid; hiS = r; }
      }
      return { elevDeg: (lo + hi) / 2, time: (loS.time + hiS.time) / 2 };
    };
    const tv = targetVel || [0, 0, 0];
    let dx = targetPos[0] - shooterPos[0], dz = targetPos[2] - shooterPos[2];
    let sol = solveElevFor(Math.hypot(dx, dz));
    for (let pass = 0; pass < 2; pass++) {
      const px = targetPos[0] + tv[0] * sol.time, pz = targetPos[2] + tv[2] * sol.time;
      dx = px - shooterPos[0]; dz = pz - shooterPos[2];
      sol = solveElevFor(Math.hypot(dx, dz));
    }
    return { pitchDeg: sol.elevDeg, yaw: Math.atan2(dx, dz), flightTime: sol.time };
  }

  function _getSurfaceTurretMuzzle(u) {
    const spec = u.surfaceSpec || getSurfaceSpec(u.surfaceClass, u.awacsType, u.isNaval);
    const mod = buildSurfaceModel3D(spec.classKey, spec.isNaval);
    const h = u.heading || 0;
    const ch = Math.cos(h), sh = Math.sin(h);
    const tp = mod.turretPivot;
    const pivX = u.pos[0] + ch * tp[0] + sh * tp[2];
    const pivY = u.pos[1] + tp[1];
    const pivZ = u.pos[2] - sh * tp[0] + ch * tp[2];
    const ty = u.turretYaw != null ? u.turretYaw : h;
    const ep = u.turretPitch != null ? u.turretPitch : 0.05;
    const ce = Math.cos(ep), se = Math.sin(ep);
    const dir = [Math.sin(ty) * ce, se, Math.cos(ty) * ce];
    const len = spec.isNaval ? 10.0 : 5.5;
    return {
      pos: [pivX + dir[0] * len, pivY + dir[1] * len + (spec.isNaval ? 1.5 : 0.6), pivZ + dir[2] * len],
      dir,
    };
  }

  function stepSurfacePlayer(W, P, inp, dt) {
    if (!W || !P || !P.alive || !P.isSurface) return;
    const spec = P.surfaceSpec || getSurfaceSpec(P.surfaceClass, P.awacsType, P.isNaval);
    const isNaval = !!spec.isNaval;
    const maxSpd = spec.maxSpdMs;
    const revMax = maxSpd * (isNaval ? 0.35 : 0.42);

    // W/S 가감속, A/D 조향 (기존 비행 입력 pitch/roll/yaw 재활용)
    const driveIn = (inp && inp.surfDrive != null) ? inp.surfDrive : ((inp && inp.pitch) ? -inp.pitch : 0);
    const steerIn = (inp && inp.surfSteer != null) ? inp.surfSteer : ((inp && inp.roll) ? inp.roll : ((inp && inp.yaw) ? inp.yaw : 0));

    if (Math.abs(driveIn) > 0.05) {
      P.surfSpd = clamp(P.surfSpd + driveIn * spec.accel * dt, -revMax, maxSpd);
    } else {
      const drag = isNaval ? 1.8 : 7.5 * LAND_SPEED_SCALE;
      if (Math.abs(P.surfSpd) <= drag * dt) P.surfSpd = 0;
      else P.surfSpd -= Math.sign(P.surfSpd) * drag * dt;
    }

    // 차륜형(APC/MLRS) 및 함선은 이동 중 조향이 자연스럽고, 궤도형(MBT/IFV/SPAAG)은 제자리 피벗 선회 가능
    const canPivot = !isNaval && !spec.wheeled;
    const steerEff = canPivot ? 1.0 : clamp(Math.abs(P.surfSpd) / Math.max(2.0, maxSpd * 0.25), isNaval ? 0.22 : 0.35, 1.0);
    const revSign = P.surfSpd < -0.5 ? -1 : 1;
    P.heading = (P.heading || 0) + steerIn * (spec.turnRateDegS * D2R) * steerEff * revSign * dt;

    // 포탑 회전·고각 추종 (마우스 조준)
    const elevMin = ((spec.mainGun && spec.mainGun.elevMinDeg) || (spec.rocketLauncher && spec.rocketLauncher.elevMinDeg) || -6) * D2R;
    const elevMax = ((spec.mainGun && spec.mainGun.elevMaxDeg) || (spec.rocketLauncher && spec.rocketLauncher.elevMaxDeg) || 55) * D2R;
    const tRate = ((spec.mainGun && spec.mainGun.turretRateDegS) || (spec.rocketLauncher && spec.rocketLauncher.turretRateDegS) || 50) * D2R;
    if (inp && typeof inp.turretYawDelta === 'number' && inp.turretYawDelta !== 0) {
      P.turretYaw = (P.turretYaw != null ? P.turretYaw : P.heading) + clamp(inp.turretYawDelta, -tRate * dt * 3.0, tRate * dt * 3.0);
      inp.turretYawDelta = 0;
    }
    if (inp && typeof inp.turretPitchDelta === 'number' && inp.turretPitchDelta !== 0) {
      P.turretPitch = clamp((P.turretPitch || 0) + inp.turretPitchDelta, elevMin, elevMax);
      inp.turretPitchDelta = 0;
    }

    const fx = Math.sin(P.heading), fz = Math.cos(P.heading);
    const nx = P.pos[0] + fx * P.surfSpd * dt;
    const nz = P.pos[2] + fz * P.surfSpd * dt;

    // 맵 경계 안전 클램핑
    const maxMap = (W.mpConquest && W.mpConquest.baseZ ? W.mpConquest.baseZ + 6000 : 48000);
    const cx = clamp(nx, -maxMap, maxMap);
    const cz = clamp(nz, -maxMap, maxMap);

    if (isNaval) {
      P.pos[0] = cx;
      P.pos[1] = 0;
      P.pos[2] = cz;
      P.vel = [fx * P.surfSpd, 0, fz * P.surfSpd];
      const waveRoll = Math.sin((W.t || 0) * 1.15 + cx * 0.01) * 0.025;
      P.f = [fx, 0, fz];
      P.r = [fz, waveRoll, -fx];
      P.u = [-fx * waveRoll, 1, -fz * waveRoll];
    } else {
      const hC = typeof terrainH === 'function' ? terrainH(cx, cz) : 0;
      const hF = typeof terrainH === 'function' ? terrainH(cx + fx * 4, cz + fz * 4) : hC;
      const hR = typeof terrainH === 'function' ? terrainH(cx + fz * 4, cz - fx * 4) : hC;
      const pitchSlope = clamp(Math.atan2(hF - hC, 4), -0.45, 0.45);
      const rollSlope = clamp(Math.atan2(hR - hC, 4), -0.38, 0.38);
      // 급경사 감속
      if (pitchSlope > 0.14 && P.surfSpd > 0) P.surfSpd = Math.max(0, P.surfSpd - pitchSlope * 14 * LAND_SPEED_SCALE * dt);
      P.pos[0] = cx;
      P.pos[1] = hC + 0.35;
      P.pos[2] = cz;
      P.vel = [fx * P.surfSpd, (hF - hC) * 0.25 * (P.surfSpd / 4), fz * P.surfSpd];
      if (spec.collisionDamage) stepSaboteurHazards(W, P, spec, dt, hC, pitchSlope);
      const cp = Math.cos(pitchSlope), sp = Math.sin(pitchSlope);
      P.f = V.norm([fx * cp, sp, fz * cp]);
      const rawR = V.norm([fz, Math.sin(rollSlope), -fx]);
      P.u = V.norm(V.cross(P.f, rawR));
      P.r = V.norm(V.cross(P.u, P.f));
    }

    P.thr = clamp(Math.abs(P.surfSpd) / Math.max(1, maxSpd), 0, 1);

    // 쿨다운 및 재장전 갱신
    tickSurfaceReload(W, P, spec, dt, true);

    // 락온 표적 생존 유지 검사
    if (P.surfLockTgt && !P.surfLockTgt.alive) P.surfLockTgt = null;
  }

  function acquireSurfaceTarget(W, P, cycleNext) {
    if (!W || !P || !P.isSurface) return null;
    const spec = P.surfaceSpec || getSurfaceSpec(P.surfaceClass, P.awacsType, P.isNaval);
    const maxR = spec.radarRangeM || 8000;
    const cands = [];
    const addList = (arr, isAir) => {
      if (!Array.isArray(arr)) return;
      for (const e of arr) {
        if (!e || !e.alive || !e.pos || e.friendly || e.side === 0) continue;
        const d = V.dist(P.pos, e.pos);
        if (d > maxR || d < 35) continue;
        cands.push({ e, d, isAir });
      }
    };
    addList(W.escorts, true);
    addList(W.bombers, true);
    addList(W.mpSurfaceUnits, false);
    addList(W.ground, false);
    if (!cands.length) {
      P.surfLockTgt = null;
      return null;
    }
    // SPAAG/이지스함은 공중 표적 우선, 그 외는 지상/해상 표적 우선
    cands.sort((a, b) => {
      const pa = spec.hasAirLead ? (a.isAir ? 0 : 1) : (a.isAir ? 1 : 0);
      const pb = spec.hasAirLead ? (b.isAir ? 0 : 1) : (b.isAir ? 1 : 0);
      if (pa !== pb) return pa - pb;
      return a.d - b.d;
    });
    if (cycleNext && P.surfLockTgt) {
      const idx = cands.findIndex((c) => c.e === P.surfLockTgt);
      P.surfLockTgt = cands[(idx + 1) % cands.length].e;
    } else {
      P.surfLockTgt = cands[0].e;
    }
    if (typeof beep === 'function') beep(880, 0.06, 0.04);
    return P.surfLockTgt;
  }

  function fireSurfaceMainWeapon(W, P) {
    if (!W || !P || !P.alive || !P.isSurface) return false;
    const spec = P.surfaceSpec || getSurfaceSpec(P.surfaceClass, P.awacsType, P.isNaval);
    if (!W.surfaceProjectiles) W.surfaceProjectiles = [];

    // 1) MLRS / 유도탄고속함: 주포 없음 -> 12발 로켓/유도탄 발사대 (HE / HEAT / PGM)
    if (spec.noMainGun && spec.rocketLauncher) {
      if (P.surfGunCd > 0 || P.surfRocketReloadT > 0) return false;
      if ((P.surfRockets || 0) <= 0) {
        P.surfRocketReloadT = spec.rocketLauncher.podReloadSec;
        if (typeof call === 'function') call(W, `로켓 잔탄 소진 — 재장전 중 (${spec.rocketLauncher.podReloadSec}s)`, '#ffd24a');
        return false;
      }
      const ammoList = spec.rocketLauncher.ammoTypes;
      const ammo = ammoList[clamp(P.surfAmmoIdx || 0, 0, ammoList.length - 1)];
      const podCost = Math.max(1, ammo.podCost || 1);
      const isPlayerShooter = P === W.player;
      // 전술탄도탄(ATACMS): 포드 1개(6발분) 잔탄이 있어야 하며, 락온 또는 맵 좌표 없이 발사하지 않음
      if ((P.surfRockets || 0) < podCost) {
        if (isPlayerShooter && typeof call === 'function' && (W._surfPodWarnT == null || W.t - W._surfPodWarnT > 1.5)) {
          W._surfPodWarnT = W.t;
          call(W, `${ammo.label}: 잔탄 ${P.surfRockets}/${podCost}발분 부족 — 다른 탄종 사용 또는 재장전 후 발사`, '#ffd24a');
        }
        return false;
      }
      const muz = _getSurfaceTurretMuzzle(P);
      const tgt = ammo.guided ? (P.surfLockTgt && P.surfLockTgt.alive ? P.surfLockTgt : null) : null;
      const tgtPos = ammo.guided ? (tgt ? tgt.pos.slice() : (P.surfPgmPos ? P.surfPgmPos.slice() : null)) : null;
      if (podCost > 1 && !tgt && !tgtPos) {
        if (isPlayerShooter && typeof call === 'function' && (W._surfPodWarnT == null || W.t - W._surfPodWarnT > 1.5)) {
          W._surfPodWarnT = W.t;
          call(W, `${ammo.label}: [R] 표적 락온 또는 [M] 맵 좌표 지정 후 발사`, '#55f5ff');
        }
        return false;
      }

      W.surfaceProjectiles.push({
        id: 'SR_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        kind: 'rocket',
        ammoId: ammo.id,
        caliberMm: ammo.caliberMm || (spec.isNaval ? 180 : 122),
        owner: P,
        side: P.side != null ? P.side : 0,
        team: P.team || null,
        pos: muz.pos.slice(),
        vel: [muz.dir[0] * (ammo.speed * 0.68), Math.max(25, muz.dir[1] * (ammo.speed * 0.68) + 38), muz.dir[2] * (ammo.speed * 0.68)],
        speedMax: ammo.speed,
        burnT: ammo.burnT != null ? ammo.burnT : (ammo.guided ? 4.5 : 1.4),
        thrustAccel: ammo.thrust != null ? ammo.thrust : (ammo.guided ? 150 : 210),
        dmg: ammo.dmg,
        splashR: ammo.splashR,
        armorPen: ammo.armorPen || 1.0,
        guided: !!ammo.guided,
        loft: !!ammo.loft,
        noBaseDmg: !!ammo.noBaseDmg,
        tgt,
        tgtPos,
        t: 0,
        life: ammo.life != null ? ammo.life : (ammo.guided ? 28 : 18),
        alive: true,
        trail: [],
      });
      P.surfRockets = Math.max(0, (P.surfRockets || 0) - podCost);
      P.surfGunCd = spec.rocketLauncher.fireInterval * (podCost > 1 ? 3 : 1);
      if (podCost > 1 && isPlayerShooter && typeof call === 'function') {
        call(W, `🚀 ${ammo.label.split(' (')[0]} 발사! (잔탄 ${P.surfRockets}/${spec.rocketLauncher.maxRockets})`, '#ffea55');
      }
      if (P.surfRockets === 0) {
        P.surfRocketReloadT = spec.rocketLauncher.podReloadSec;
        if (typeof call === 'function') call(W, `12발 전탄 발사 완료 — 재장전 시작 (${spec.rocketLauncher.podReloadSec}s)`, '#ffd24a');
      }
      if (typeof beep === 'function') beep(ammo.guided ? 680 : 420, 0.09, 0.05);
      return true;
    }

    // 1-b) 해군 대함 미사일 모드: 탄종 [n]으로 선택 후 좌클릭 발사 ([R] 표적 락온 필요, 주포 쿨다운과 별개)
    if (Array.isArray(spec.ammoModes) && spec.ammoModes.length) {
      const m0 = spec.ammoModes[clamp(P.surfAmmoIdx || 0, 0, spec.ammoModes.length - 1)];
      if (m0 && m0.isAsm) return fireSurfaceAsm(W, P);
    }

    // 2) MBT / IFV / APC / SPAAG / 전함 / 순양함 / 구축함 / 이지스함 주포
    const gun = spec.mainGun;
    if (!gun || P.surfGunCd > 0 || P.surfMagReloadT > 0) return false;
    const muz = _getSurfaceTurretMuzzle(P);

    let mode = null;
    if (Array.isArray(spec.ammoModes) && spec.ammoModes.length) {
      mode = spec.ammoModes[clamp(P.surfAmmoIdx || 0, 0, spec.ammoModes.length - 1)];
    }

    // 대공전투함 함대 방공 미사일 발사 모드 (SM-2 / ESSM / M-11 / HHQ-16 등 함정별 명칭)
    if (mode && mode.isSam) {
      if (!P.surfLockTgt || !P.surfLockTgt.alive) {
        if (typeof call === 'function') call(W, '⚠ 방공 미사일 발사에는 먼저 [R] 공중 표적 락온이 필요합니다!', '#ffd24a');
        return false;
      }
      W.surfaceProjectiles.push({
        id: 'SAM_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        kind: 'sam',
        ammoId: 'SAM',
        owner: P,
        side: P.side != null ? P.side : 0,
        team: P.team || null,
        pos: [P.pos[0], P.pos[1] + 9, P.pos[2]],
        vel: [muz.dir[0] * 320, Math.max(220, muz.dir[1] * 320), muz.dir[2] * 320],
        speedMax: mode.muzzle || 920,
        dmg: mode.dmg || 85,
        proxR: mode.proxR || 30,
        splashR: mode.splashR || 20,
        guided: true,
        tgt: P.surfLockTgt,
        t: 0,
        life: 24,
        alive: true,
        trail: [],
      });
      P.surfGunCd = 3.2;
      if (typeof beep === 'function') beep(960, 0.10, 0.05);
      return true;
    }

    const salvo = gun.salvo || 1;
    const muzzleSpd = (mode && mode.muzzle) ? mode.muzzle : gun.muzzle;
    const dmg = (mode && mode.dmg) ? mode.dmg : gun.dmg;
    const splashR = (mode && mode.splashR != null) ? mode.splashR : (gun.splashR || 8);
    const proxR = (mode && mode.proxR) ? mode.proxR : 0;
    const armorPen = (mode && mode.armorPen) ? mode.armorPen : 1.0;

    for (let s = 0; s < salvo; s++) {
      const spread = salvo > 1 ? (s - (salvo - 1) * 0.5) * 0.008 : 0.0015;
      const sx = muz.dir[0] + (Math.random() - 0.5) * spread;
      const sy = muz.dir[1] + (Math.random() - 0.5) * spread * 0.6;
      const sz = muz.dir[2] + (Math.random() - 0.5) * spread;
      const norm = V.norm([sx, sy, sz]);
      W.surfaceProjectiles.push({
        id: 'SH_' + Date.now() + '_' + s + '_' + Math.random().toString(36).slice(2, 5),
        kind: 'shell',
        ammoId: mode ? mode.id : 'STD',
        caliberMm: gun.caliberMm || 76,
        owner: P,
        side: P.side != null ? P.side : 0,
        team: P.team || null,
        pos: muz.pos.slice(),
        vel: [norm[0] * muzzleSpd, norm[1] * muzzleSpd, norm[2] * muzzleSpd],
        dmg,
        splashR,
        proxR,
        airBonus: (mode && mode.airBonus) ? mode.airBonus : 1.0,
        armorPen,
        t: 0,
        // 해군 함포는 사거리가 24~45km라 비행시간이 수십~백수십초(아이오와 16인치 실측 ~90초)에 달함. 사거리/350을 비행시간 근사치로 써서 충분한 여유를 둠
        life: spec.isNaval ? Math.max(15, (gun.rangeM || 20000) / 350) : (gun.caliberMm >= 120 ? 11.0 : 6.5),
        alive: true,
        trail: [],
      });
    }

    P.surfGunCd = gun.reloadSec;
    if (gun.magSize) {
      P.surfMagLeft = Math.max(0, (P.surfMagLeft || 1) - 1);
      if (P.surfMagLeft <= 0) {
        P.surfMagReloadT = gun.magReloadSec || 4.5;
        if (typeof call === 'function') call(W, `${gun.name} 탄창 재장전 (${P.surfMagReloadT.toFixed(1)}s)`, '#ffd24a');
      }
    }
    if (typeof beep === 'function') beep(gun.caliberMm >= 120 ? 190 : (gun.caliberMm >= 40 ? 310 : 540), 0.08, 0.05);
    return true;
  }

  // 해군 부포 (Space 홀드 / AI 자동): 선체 장착대에서 주포와 같은 방향으로 보조 함포탄 발사
  function fireSurfaceSecondary(W, U) {
    if (!W || !U || !U.alive || !U.isSurface) return false;
    const spec = U.surfaceSpec || getSurfaceSpec(U.surfaceClass, U.awacsType, U.isNaval);
    const sec = spec.secondary;
    if (!sec || (U.surfSecCd || 0) > 0 || (U.surfSecAmmo || 0) <= 0) return false;
    if (!W.surfaceProjectiles) W.surfaceProjectiles = [];
    const mounts = sec.mounts && sec.mounts.length ? sec.mounts : [[0, 6, 0]];
    const idx = (U.surfSecMountIdx || 0) % mounts.length;
    U.surfSecMountIdx = (U.surfSecMountIdx || 0) + 1;
    const m = mounts[idx];
    const h = U.heading || 0;
    const ch = Math.cos(h), sh = Math.sin(h);
    const ty = U.turretYaw != null ? U.turretYaw : h;
    const ep = U.turretPitch != null ? U.turretPitch : 0.05;
    const ce = Math.cos(ep), se = Math.sin(ep);
    const aim = [Math.sin(ty) * ce, se, Math.cos(ty) * ce];
    const sp = sec.spread || 0.004;
    const d = V.norm([aim[0] + (Math.random() - 0.5) * sp, aim[1] + (Math.random() - 0.5) * sp * 0.6, aim[2] + (Math.random() - 0.5) * sp]);
    const pos = [
      U.pos[0] + ch * m[0] + sh * m[2] + d[0] * 3.5,
      U.pos[1] + m[1] + 0.6 + d[1] * 3.5,
      U.pos[2] - sh * m[0] + ch * m[2] + d[2] * 3.5,
    ];
    W.surfaceProjectiles.push({
      id: 'SEC_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      kind: 'shell',
      ammoId: 'SEC',
      caliberMm: sec.caliberMm,
      owner: U,
      side: U.side != null ? U.side : 0,
      team: U.team || null,
      pos,
      vel: [d[0] * sec.muzzle, d[1] * sec.muzzle, d[2] * sec.muzzle],
      dmg: sec.dmg,
      splashR: sec.splashR,
      proxR: sec.canAA ? (sec.proxR || 0) : 0,
      airBonus: sec.airBonus || 1.0,
      armorPen: 1.0,
      t: 0,
      life: Math.max(6.5, (sec.rangeM || 6500) / 350),   // 부포도 사거리(최대 28km)에 맞춰 비행시간 여유 확보
      alive: true,
      trail: [],
    });
    U.surfSecCd = sec.intervalSec;
    U.surfSecAmmo = Math.max(0, (U.surfSecAmmo || 0) - 1);
    if (U === W.player && typeof beep === 'function' && (U.surfSecMountIdx % 3) === 1) beep(sec.caliberMm >= 100 ? 260 : (sec.caliberMm >= 40 ? 330 : 560), 0.05, 0.035);
    return true;
  }

  // 해군 대함 미사일: 락온 표적(함선·지상 시설)으로 유도. 연속 salvo발 후 cooldownSec 재장전.
  // 표적 함선의 CIWS는 접근 중인 미사일을 확률(ciwsIntercept)로 요격한다 (stepSurfaceProjectiles)
  function fireSurfaceAsm(W, U) {
    if (!W || !U || !U.alive || !U.isSurface) return false;
    const spec = U.surfaceSpec || getSurfaceSpec(U.surfaceClass, U.awacsType, U.isNaval);
    const asm = spec.asm;
    if (!asm || (U.surfAsmCd || 0) > 0) return false;
    const isPlayer = (U === W.player);
    const warn = (txt) => {
      if (!isPlayer || typeof call !== 'function') return;
      if (U._asmWarnAt != null && (W.t || 0) - U._asmWarnAt < 1.5) return;
      U._asmWarnAt = W.t || 0;
      call(W, txt, '#ffd24a');
    };
    if ((U.surfAsmLeft || 0) <= 0) { warn(`⚠ ${asm.name} 잔탄 소진!`); return false; }
    const tgt = U.surfLockTgt;
    if (!tgt || !tgt.alive || !tgt.pos) { warn('⚠ 대함 미사일 발사에는 먼저 [R] 함선·시설 표적 락온이 필요합니다!'); return false; }
    const isSurfTgt = !!(tgt.isSurface || tgt.surfaceSpec || tgt.kind === 'ship' || tgt.shipType || tgt.mpBaseTeam || tgt.mpEscortId);
    if (!isSurfTgt) { warn('⚠ 대함 미사일은 함선·지상 표적 전용입니다 ([R]로 표적 전환).'); return false; }
    const d = V.dist(U.pos, tgt.pos);
    const maxR = spec.radarRangeM || 12000;
    if (d < asm.minRangeM) { warn(`⚠ 표적이 최소 사거리(${asm.minRangeM}m) 안쪽입니다.`); return false; }
    if (d > maxR) { warn(`⚠ 표적이 사거리(${(maxR / 1000).toFixed(1)}km) 밖입니다.`); return false; }
    if (!W.surfaceProjectiles) W.surfaceProjectiles = [];
    const h = U.heading || 0;
    const from = [U.pos[0] + Math.sin(h) * 8, U.pos[1] + 9, U.pos[2] + Math.cos(h) * 8];
    const dir = V.norm(V.sub([tgt.pos[0], tgt.pos[1] + 6, tgt.pos[2]], from));
    W.surfaceProjectiles.push({
      id: 'ASM_' + Date.now() + '_' + Math.random().toString(36).slice(2, 5),
      kind: 'asm',
      ammoId: 'ASM',
      caliberMm: 120,
      owner: U,
      side: U.side != null ? U.side : 0,
      team: U.team || null,
      pos: from,
      vel: [dir[0] * asm.speed * 0.55, dir[1] * asm.speed * 0.55 + 20, dir[2] * asm.speed * 0.55],
      speedMax: asm.speed,
      burnT: 75,
      thrustAccel: 95,
      dmg: asm.dmg,
      splashR: asm.splashR,
      proxR: 34,
      aimYOffset: 6,
      noGravity: true,
      evade: asm.evade != null ? asm.evade : 1.0,
      armorPen: 1.0,
      guided: true,
      tgt,
      t: 0,
      life: 85,
      alive: true,
      trail: [],
    });
    U.surfAsmLeft = Math.max(0, (U.surfAsmLeft || 0) - 1);
    U.surfAsmBurstN = (U.surfAsmBurstN || 0) + 1;
    if (U.surfAsmBurstN >= asm.salvo) { U.surfAsmBurstN = 0; U.surfAsmCd = asm.cooldownSec; } else { U.surfAsmCd = asm.gapSec; }
    if (isPlayer && typeof beep === 'function') beep(720, 0.10, 0.05);
    if (isPlayer && typeof call === 'function') call(W, `🚀 ${asm.name} 발사! (잔탄 ${U.surfAsmLeft}/${asm.count})`, '#55f5ff');
    return true;
  }

  function fireSurfaceCoaxMg(W, P) {
    if (!W || !P || !P.alive || !P.isSurface) return false;
    const spec = P.surfaceSpec || getSurfaceSpec(P.surfaceClass, P.awacsType, P.isNaval);
    // 해군 함선은 Space = 부포 (기관총 CIWS는 접근 대함 미사일을 자동 요격)
    if (spec.secondary) return fireSurfaceSecondary(W, P);
    if (!spec.coax || P.surfCoaxCd > 0 || (P.surfCoaxAmmo || 0) <= 0) return false;
    const muz = _getSurfaceTurretMuzzle(P);
    if (!W.bullets) W.bullets = [];
    const sp = 0.008;
    const d = V.norm([muz.dir[0] + (Math.random() - 0.5) * sp, muz.dir[1] + (Math.random() - 0.5) * sp, muz.dir[2] + (Math.random() - 0.5) * sp]);
    W.bullets.push({
      pos: muz.pos.slice(),
      vel: [d[0] * spec.coax.muzzle, d[1] * spec.coax.muzzle, d[2] * spec.coax.muzzle],
      owner: P,
      side: P.side != null ? P.side : 0,
      dmg: spec.coax.dmg,
      caliberMm: 7.62,
      t: 0,
      life: 2.0,
      alive: true,
    });
    P.surfCoaxCd = spec.coax.rof || 0.1;
    P.surfCoaxAmmo = Math.max(0, (P.surfCoaxAmmo || 0) - 1);
    return true;
  }

  // APC [G] 보병 분대 하차 (맨패즈 반: 헬기 우선 타게팅 + 거리 내 고정익 사격 / 대전차 반: 무반동포 + 탑어택 재블린)
  function deployApcInfantrySquad(W, P) {
    if (!W || !P || !P.alive || !P.isSurface) return { ok: false, reason: 'NOT_SURFACE' };
    const spec = P.surfaceSpec || getSurfaceSpec(P.surfaceClass, P.awacsType, P.isNaval);
    if (spec.isNaval || spec.classKey !== 'APC') {
      if (typeof call === 'function') call(W, '⚠ 보병 분대 하차는 지상전 병력수송장갑차(APC) 전용입니다!', '#ffaa44');
      return { ok: false, reason: 'NOT_APC' };
    }
    if ((P.surfInfantryCd || 0) > 0.1) {
      if (typeof call === 'function') call(W, `보병 분대 재편성 대기 (${Math.ceil(P.surfInfantryCd)}초)`, '#ffd24a');
      return { ok: false, reason: 'COOLDOWN' };
    }
    if (!Array.isArray(W.mpInfantrySquads)) W.mpInfantrySquads = [];
    // 동일 소유자의 기존 분대 교체 (차량당 최대 1개 소대 유지)
    const ownerId = P.id || P.peerId || 'LOCAL_APC';
    W.mpInfantrySquads = W.mpInfantrySquads.filter((sq) => sq.ownerId !== ownerId);

    const h = P.heading || 0;
    const backX = P.pos[0] - Math.sin(h) * 18;
    const backZ = P.pos[2] - Math.cos(h) * 18;
    const sideX = Math.cos(h) * 14;
    const sideZ = -Math.sin(h) * 14;
    const yL = (typeof terrainH === 'function' ? terrainH(backX - sideX, backZ - sideZ) : P.pos[1]) + 1.2;
    const yR = (typeof terrainH === 'function' ? terrainH(backX + sideX, backZ + sideZ) : P.pos[1]) + 1.2;

    const sqId = `INF_${ownerId}_${Math.floor((W.t || 0) * 10)}`;
    const team = P.team || (P.side === 1 ? 'RED' : 'BLUE');
    const side = P.side != null ? P.side : 0;

    const manpads = {
      id: `${sqId}_AA`,
      ownerId,
      team,
      side,
      friendly: side === 0,
      role: 'MANPADS',
      label: '하차 보병 [맨패즈 대공반]',
      pos: [backX - sideX, yL, backZ - sideZ],
      hp: 65,
      hpMax: 65,
      alive: true,
      ammo: 4,
      fireCd: 1.5,
      rangeHeliM: 4600,
      rangeJetM: 3600,
      expiresT: (W.t || 0) + 180,
    };
    const atTeam = {
      id: `${sqId}_AT`,
      ownerId,
      team,
      side,
      friendly: side === 0,
      role: 'AT_TEAM',
      label: '하차 보병 [대전차반: 무반동포·재블린]',
      pos: [backX + sideX, yR, backZ + sideZ],
      hp: 75,
      hpMax: 75,
      alive: true,
      javelinAmmo: 3,
      recoillessAmmo: 6,
      fireCd: 1.8,
      rangeRecoillessM: 950,
      rangeJavelinM: 2600,
      expiresT: (W.t || 0) + 180,
    };
    W.mpInfantrySquads.push(manpads, atTeam);
    P.surfInfantryCd = 40.0;
    const isMe = (P === W.player);
    if (isMe && typeof call === 'function') call(W, '🪖 보병 분대 하차 완료! (맨패즈반: 헬기 우선 · 대전차반: 무반동포/재블린)', '#54f0a0');
    if (isMe && typeof MP_NET !== 'undefined' && MP_NET && typeof MP_NET.sendDeployInfantry === 'function' && W.isMultiplayer) {
      MP_NET.sendDeployInfantry(manpads.pos, atTeam.pos);
    }
    return { ok: true, manpads, atTeam };
  }

  // APC 하차 보병 분대 AI 시뮬레이션 (맨패즈: 헬기 최우선 + 저공 고정익 / 대전차반: 무반동포 + 탑어택 재블린)
  function stepSurfaceInfantrySquads(W, dt) {
    if (!W || !Array.isArray(W.mpInfantrySquads) || !W.mpInfantrySquads.length) return;
    if (!W.surfaceProjectiles) W.surfaceProjectiles = [];

    for (let i = W.mpInfantrySquads.length - 1; i >= 0; i--) {
      const sq = W.mpInfantrySquads[i];
      if (!sq || !sq.alive || (sq.expiresT && (W.t || 0) > sq.expiresT)) {
        W.mpInfantrySquads.splice(i, 1);
        continue;
      }
      sq.fireCd = Math.max(0, (sq.fireCd || 0) - dt);
      if (sq.fireCd > 0) continue;

      if (sq.role === 'MANPADS' && (sq.ammo || 0) > 0) {
        // 1순위: 사거리 내 적 헬리콥터 / 2순위: 사거리 내 저공 적 고정익
        let bestHeli = null, bestHeliD = sq.rangeHeliM || 4600;
        let bestJet = null, bestJetD = sq.rangeJetM || 3600;
        const scanAir = (arr) => {
          if (!Array.isArray(arr)) return;
          for (const e of arr) {
            if (!e || !e.alive || !e.pos) continue;
            if ((e.side != null ? e.side : 1) === sq.side) continue;
            if (e.cloaked && typeof cloakVisibility === 'function' && !cloakVisibility(sq.pos, e).eye) continue;   // 광학 위장: MANPADS 육안 규칙
            const d = V.dist(sq.pos, e.pos);
            const isHeli = !!(e.isHeli || (e.ac && e.ac.isHeli));
            if (isHeli) {
              if (d < bestHeliD) { bestHeliD = d; bestHeli = e; }
            } else if (d < bestJetD && (e.pos[1] - sq.pos[1]) < 2800) {
              bestJetD = d; bestJet = e;
            }
          }
        };
        if (sq.side === 0) {
          scanAir(W.escorts);
          scanAir(W.bombers);
        } else {
          if (W.player && W.player.alive && !W.player.isSurface) scanAir([W.player]);
          scanAir(W.allies);
        }
        const chosen = bestHeli || bestJet;
        if (chosen) {
          const dir = V.norm(V.sub(chosen.pos, sq.pos));
          W.surfaceProjectiles.push({
            id: 'MPD_' + Date.now() + '_' + i,
            kind: 'manpads',
            ammoId: 'MANPADS',
            owner: sq,
            side: sq.side,
            team: sq.team,
            pos: [sq.pos[0], sq.pos[1] + 2.2, sq.pos[2]],
            vel: [dir[0] * 380, Math.max(95, dir[1] * 380 + 45), dir[2] * 380],
            speedMax: 680,
            dmg: 48,
            proxR: 22,
            splashR: 12,
            guided: true,
            tgt: chosen,
            t: 0,
            life: 11,
            alive: true,
            trail: [],
          });
          sq.ammo--;
          sq.fireCd = 6.5;
          if (sq.side === 0 && typeof call === 'function') {
            call(W, `🚀 아군 맨패즈반 → ${bestHeli ? '적 헬기 우선' : '적기'} 대공 발사! (잔탄 ${sq.ammo})`, '#54f0a0');
          }
        }
      } else if (sq.role === 'AT_TEAM') {
        // 적 지상 기갑/콘보이 탐색 -> 950m 이내 무반동포, 950~2600m 탑어택 재블린 발사!
        let bestTgt = null, bestD = sq.rangeJavelinM || 2600;
        const scanGround = (arr) => {
          if (!Array.isArray(arr)) return;
          for (const g of arr) {
            if (!g || !g.alive || !g.pos) continue;
            if ((g.side != null ? g.side : 1) === sq.side) continue;
            const d = V.dist(sq.pos, g.pos);
            if (d < bestD) { bestD = d; bestTgt = g; }
          }
        };
        scanGround(W.mpSurfaceUnits);
        if (sq.side === 0) scanGround(W.ground);
        if (sq.side === 1 && W.player && W.player.alive && W.player.isSurface) scanGround([W.player]);

        if (bestTgt) {
          if (bestD <= (sq.rangeRecoillessM || 950) && (sq.recoillessAmmo || 0) > 0) {
            // 근거리 무반동포 직사
            const dir = V.norm(V.sub([bestTgt.pos[0], bestTgt.pos[1] + 1.5, bestTgt.pos[2]], sq.pos));
            W.surfaceProjectiles.push({
              id: 'RCL_' + Date.now() + '_' + i,
              kind: 'shell',
              ammoId: 'RECOILLESS',
              caliberMm: 84,
              owner: sq,
              side: sq.side,
              team: sq.team,
              pos: [sq.pos[0], sq.pos[1] + 1.8, sq.pos[2]],
              vel: [dir[0] * 320, dir[1] * 320 + 18, dir[2] * 320],
              dmg: 88,
              splashR: 10,
              armorPen: 1.35,
              t: 0,
              life: 5.5,
              alive: true,
              trail: [],
            });
            sq.recoillessAmmo--;
            sq.fireCd = 4.8;
          } else if ((sq.javelinAmmo || 0) > 0) {
            // 중거리 탑어택 재블린(Javelin) 발사!
            const dir = V.norm(V.sub(bestTgt.pos, sq.pos));
            W.surfaceProjectiles.push({
              id: 'JAV_' + Date.now() + '_' + i,
              kind: 'javelin',
              ammoId: 'JAVELIN',
              owner: sq,
              side: sq.side,
              team: sq.team,
              pos: [sq.pos[0], sq.pos[1] + 2.0, sq.pos[2]],
              vel: [dir[0] * 110, 145, dir[2] * 110], // 초기 상향 탑어택 궤적
              speedMax: 240,
              dmg: 185,
              splashR: 12,
              armorPen: 1.85,
              guided: true,
              topAttack: true,
              tgt: bestTgt,
              t: 0,
              life: 16,
              alive: true,
              trail: [],
            });
            sq.javelinAmmo--;
            sq.fireCd = 7.2;
            if (sq.side === 0 && typeof call === 'function') {
              call(W, `🎯 아군 대전차반 재블린 발사! (잔탄 ${sq.javelinAmmo})`, '#ffd24a');
            }
          }
        }
      }
    }
  }

  // 지상/해상 탄두·로켓·맨패즈·재블린 물리 및 피격 판정
  function stepSurfaceProjectiles(W, dt) {
    if (!W || !Array.isArray(W.surfaceProjectiles) || !W.surfaceProjectiles.length) return;
    for (let i = W.surfaceProjectiles.length - 1; i >= 0; i--) {
      const pr = W.surfaceProjectiles[i];
      if (!pr || !pr.alive) { W.surfaceProjectiles.splice(i, 1); continue; }
      pr.t += dt;
      if (pr.t > pr.life) { pr.alive = false; W.surfaceProjectiles.splice(i, 1); continue; }

      if (pr.trail) {
        pr.trail.push(pr.pos.slice());
        if (pr.trail.length > 14) pr.trail.shift();
      }

      // 대함 미사일 CIWS 요격: 표적이 2.4km 안으로 들어오면 1회 판정 (함급별 ciwsIntercept, 지상 측 함정은 NAVAL_GROUND_SHIP_CIWS)
      if (pr.kind === 'asm' && !pr._ciwsDone && pr.tgt && pr.tgt.alive && pr.tgt.pos && V.dist(pr.pos, pr.tgt.pos) < 2400) {
        pr._ciwsDone = true;
        const psSpec = pr.tgt.surfaceSpec;
        const pIntercept = psSpec ? (psSpec.ciwsIntercept || 0) : (NAVAL_GROUND_SHIP_CIWS[pr.tgt.shipType] || 0);
        if (pIntercept > 0 && Math.random() < pIntercept * (pr.evade != null ? pr.evade : 1.0)) {
          pr.alive = false;
          if (W && W.fx) W.fx.push({ type: 'boom', pos: pr.pos.slice(), t: 0, big: false });
          if (pr.owner === W.player && typeof call === 'function') call(W, '✖ 표적 함선의 CIWS가 대함 미사일을 요격했습니다', '#ff8a66');
          W.surfaceProjectiles.splice(i, 1);
          continue;
        }
      }

      const windVec = W && W.env && W.env.windVec;
      if (pr.guided) {
        // 유도탄(PGM · 맨패즈 · 재블린 · 함대 SAM): 추진 연소 구간 가속 + 공력 항력 + 유도 기동 항력 + 연소 종료 후 중력 낙하
        const burnT = pr.burnT != null ? pr.burnT : (pr.kind === 'sam' ? 6.5 : pr.kind === 'manpads' ? 3.2 : 4.2);
        const curSpd = Math.max(1, V.len(pr.vel));
        const curDir = [pr.vel[0] / curSpd, pr.vel[1] / curSpd, pr.vel[2] / curSpd];
        let aimPos = pr.tgt && pr.tgt.alive ? pr.tgt.pos : pr.tgtPos;
        if (aimPos && pr.aimYOffset) aimPos = [aimPos[0], aimPos[1] + pr.aimYOffset, aimPos[2]];   // 대함 미사일: 상부구조물 높이로 조준해 수면 선폭발 방지
        let nextDir = curDir;
        let turnAng = 0;
        if (aimPos) {
          if (pr.topAttack && pr.t < 2.2) {
            aimPos = [aimPos[0], aimPos[1] + 150, aimPos[2]];
          }
          // 전술탄도탄(ATACMS): 남은 수평거리에 비례한 고각 조준점으로 로프트 → 1.8km 이내에서 표적으로 급강하
          if (pr.loft) {
            const hdL = Math.hypot(aimPos[0] - pr.pos[0], aimPos[2] - pr.pos[2]);
            if (hdL > 1800) aimPos = [aimPos[0], aimPos[1] + Math.min(hdL * 0.35, 9000), aimPos[2]];
          }
          const toT = V.sub(aimPos, pr.pos);
          const dist = V.len(toT);
          if (dist > 1) {
            const tgtDir = [toT[0] / dist, toT[1] / dist, toT[2] / dist];
            const turnK = Math.min(1, dt * (pr.kind === 'manpads' || pr.kind === 'sam' ? 7.5 : 4.8));
            nextDir = V.norm([
              curDir[0] + (tgtDir[0] - curDir[0]) * turnK,
              curDir[1] + (tgtDir[1] - curDir[1]) * turnK,
              curDir[2] + (tgtDir[2] - curDir[2]) * turnK,
            ]);
            turnAng = Math.acos(clamp(curDir[0] * nextDir[0] + curDir[1] * nextDir[1] + curDir[2] * nextDir[2], -1, 1));
          }
        }
        const thrustA = pr.t < burnT ? (pr.thrustAccel || (pr.kind === 'sam' ? 240 : 175)) : 0;
        const maxSpd = pr.speedMax || 420;
        let spdNext = thrustA > 0 ? Math.min(maxSpd, curSpd + thrustA * dt) : curSpd;
        // 기동 유도항력(Turn Drag) 반영
        spdNext = Math.max(60, spdNext * Math.max(0.85, 1 - turnAng * 0.45));
        pr.vel = [nextDir[0] * spdNext, nextDir[1] * spdNext, nextDir[2] * spdNext];
        // 공력 항력 + 중력 적용 (추진 중에는 양력으로 중력 일부 상쇄, 연소 후에는 본격 중력 강하)
        const gravScale = (pr.t < burnT || spdNext > 190) ? 0.25 : 1.0;
        if (typeof stepBallisticVelocity === 'function') {
          stepBallisticVelocity(pr.vel, pr.pos, { kind: 'rocket', caliberMm: pr.caliberMm || 120, noGravity: true }, dt, windVec);
        }
        // 대함 미사일(터보제트 순항)은 양력으로 중력을 상쇄: 적용하면 장거리에서 서서히 가라앉아 수면에 선폭발함
        if (!pr.noGravity) pr.vel[1] -= 9.81 * gravScale * dt;
      } else {
        // 비유도 로켓(MLRS HE/HEAT): 초기 추력 연소 + 전 구간 중력·공력 항력 적용
        if (pr.kind === 'rocket' && pr.t < (pr.burnT || 1.4)) {
          const curSpd = Math.max(1, V.len(pr.vel));
          const maxSpd = pr.speedMax || 380;
          const addSpd = Math.min(maxSpd, curSpd + (pr.thrustAccel || 210) * dt);
          const sc = addSpd / curSpd;
          pr.vel[0] *= sc; pr.vel[1] *= sc; pr.vel[2] *= sc;
        }
        if (typeof stepBallisticVelocity === 'function') {
          stepBallisticVelocity(pr.vel, pr.pos, pr, dt, windVec);
        } else {
          pr.vel[1] -= 9.81 * dt;
        }
      }

      pr.pos[0] += pr.vel[0] * dt;
      pr.pos[1] += pr.vel[1] * dt;
      pr.pos[2] += pr.vel[2] * dt;

      const gh = typeof terrainH === 'function' ? terrainH(pr.pos[0], pr.pos[2]) : 0;
      let hitEntity = null;
      let detonated = pr.pos[1] <= gh + 0.4;

      // 근접신관 / 직격 판정 (적 항공기·헬기 + 적 지상/해상 유닛)
      const checkTargets = (arr, hitR) => {
        if (!Array.isArray(arr) || hitEntity) return;
        for (const e of arr) {
          if (!e || !e.alive || !e.pos || e === pr.owner) continue;
          if ((e.side != null ? e.side : 1) === pr.side) continue;
          if (pr.noBaseDmg && e.mpBaseTeam) continue;
          const d = V.dist(pr.pos, e.pos);
          const effR = Math.max(hitR, pr.proxR || 0);
          if (d <= effR) {
            hitEntity = e;
            detonated = true;
            return;
          }
        }
      };

      if (pr.side === 0) {
        checkTargets(W.escorts, 14);
        checkTargets(W.bombers, 18);
        checkTargets(W.mpSurfaceUnits, 16);
        checkTargets(W.ground, 16);
      } else {
        if (W.player && W.player.alive) checkTargets([W.player], W.player.isSurface ? 16 : 14);
        checkTargets(W.allies, 14);
        checkTargets(W.mpSurfaceUnits, 16);
      }

      if (detonated) {
        pr.alive = false;
        if (W && W.fx) W.fx.push({ type: 'boom', pos: pr.pos.slice(), t: 0, big: (pr.splashR || 10) >= 24 });
        const applyDmg = (e, dmgAmt) => {
          if (!e || !e.alive) return;
          if (pr.noBaseDmg && e.mpBaseTeam) return; // 전술탄도탄은 본진(HQ/항모) HP 피해 불가
          if (e.isSurface && e.surfaceSpec) {
            const pen = pr.armorPen || 1.0;
            const mul = (pr.caliberMm && pr.caliberMm < 30) ? (e.surfaceSpec.smallCalMul || 0.5) : 1.0;
            const eff = Math.max(4, dmgAmt * mul * clamp(pen, 0.5, 2.0));
            e.hp = Math.max(0, (e.hp || 100) - eff);
            if (e.hp <= 0) e.alive = false;
            if (pr.side === 0 && pr.owner === W.player && typeof MP_NET !== 'undefined' && MP_NET && typeof MP_NET.sendSurfaceHit === 'function' && W.isMultiplayer && e.id) {
              MP_NET.sendSurfaceHit(e.id, eff, pr.ammoId || pr.kind);
            }
          } else if (typeof hurt === 'function') {
            const cr = pr.owner === W.player ? { by: 'player', type: 'gun' } : { by: 'ai', type: pr.kind || 'shell' };
            hurt(W, e, dmgAmt, pr.ammoId || pr.kind, cr, pr.pos, pr.vel);
          }
        };
        if (hitEntity) {
          const bonus = (!hitEntity.isSurface && pr.airBonus) ? pr.airBonus : 1.0;
          applyDmg(hitEntity, pr.dmg * bonus);
        } else if ((pr.splashR || 0) > 4) {
          const rMax = pr.splashR;
          const splashList = (arr) => {
            if (!Array.isArray(arr)) return;
            for (const e of arr) {
              if (!e || !e.alive || !e.pos || (e.side != null ? e.side : 1) === pr.side) continue;
              const d = V.dist(pr.pos, e.pos);
              if (d <= rMax) applyDmg(e, pr.dmg * (1 - d / rMax) * 0.85);
            }
          };
          splashList(W.mpSurfaceUnits);
          if (pr.side === 0) splashList(W.ground);
        }
        W.surfaceProjectiles.splice(i, 1);
      }
    }
  }

  function tickSurfaceReload(W, u, spec, dt, isPlayer) {
    if (!u || !spec) return;
    if (u.surfGunCd > 0) u.surfGunCd = Math.max(0, u.surfGunCd - dt);
    if (u.surfCoaxCd > 0) u.surfCoaxCd = Math.max(0, u.surfCoaxCd - dt);
    if (u.surfSecCd > 0) u.surfSecCd = Math.max(0, u.surfSecCd - dt);
    if (u.surfAsmCd > 0) u.surfAsmCd = Math.max(0, u.surfAsmCd - dt);
    if (u.surfSecAmmo == null && spec.secondary) u.surfSecAmmo = spec.secondary.ammoMax;
    if (u.surfAsmLeft == null && spec.asm) u.surfAsmLeft = spec.asm.count;
    if (u.surfInfantryCd > 0) u.surfInfantryCd = Math.max(0, u.surfInfantryCd - dt);
    if (u.surfMagLeft == null && spec.mainGun && spec.mainGun.magSize) {
      u.surfMagLeft = spec.mainGun.magSize;
    }
    if (u.surfRockets == null && spec.rocketLauncher) {
      u.surfRockets = spec.rocketLauncher.maxRockets || 12;
    }
    if (u.surfMagReloadT > 0) {
      u.surfMagReloadT = Math.max(0, u.surfMagReloadT - dt);
      if (u.surfMagReloadT <= 0 && spec.mainGun && spec.mainGun.magSize) {
        u.surfMagLeft = spec.mainGun.magSize;
        if (isPlayer && typeof call === 'function') call(W, `${spec.mainGun.name} 장전 완료`, '#7dff8a');
      }
    }
    if (u.surfRocketReloadT > 0) {
      u.surfRocketReloadT = Math.max(0, u.surfRocketReloadT - dt);
      if (u.surfRocketReloadT <= 0 && spec.rocketLauncher) {
        u.surfRockets = spec.rocketLauncher.maxRockets || 12;
        if (isPlayer && typeof call === 'function') call(W, `로켓 포드 ${u.surfRockets}발 재장전 완료!`, '#7dff8a');
      }
    }
  }

  // AI 육·해군 유닛 행동 루프 (레이더 사이트 점령 · 콘보이 소탕 · 적 기갑/함선 교전 · 대공 사격)
  function stepSurfaceAiUnits(W, dt) {
    if (!W || !Array.isArray(W.mpSurfaceUnits) || !W.mpSurfaceUnits.length) return;
    const cq = W.mpConquest || null;
    for (const u of W.mpSurfaceUnits) {
      if (!u || !u.alive || u.isRemoteHuman) continue;
      const spec = u.surfaceSpec || getSurfaceSpec(u.surfaceClass, u.awacsType, u.isNaval);
      u.surfaceSpec = spec;
      tickSurfaceReload(W, u, spec, dt, false);

      // 1) 목표 지점 결정: 지상전은 중앙 레이더 사이트 / 콘보이 이벤트, 항모전은 중앙 해역 / 적 함선
      let goal = [0, 0, u.side === 0 ? 1400 : -1400];
      const jtacEnemyBase = (cq && cq.bases && (u.team === 'BLUE' || u.team === 'RED')) ? cq.bases[u.team === 'BLUE' ? 'RED' : 'BLUE'] : null;
      if (cq && !u.isNaval && spec.classKey === 'IFV' && cq.radarSite && cq.radarSite.owner === u.team && jtacEnemyBase && Array.isArray(jtacEnemyBase.pos)) {
        // 봇 JTAC(IFV): 아군이 레이더를 점령하면 적 본진 18.5km 지점(JTAC 지정 구역 20km 안)까지 전진해 정차 → 서버가 정차 8초 후 무작위 루트 지정
        const eb = jtacEnemyBase.pos;
        const outward = u.team === 'BLUE' ? 1 : -1;
        goal = [eb[0] + (((u.slotIdx || 0) % 3) - 1) * 1800, 0, eb[2] + outward * 18500];
      } else if (cq && !u.isNaval && cq.dynamicEvent && cq.dynamicEvent.active && cq.dynamicEvent.pos && spec.classKey !== 'SPAAG') {
        goal = cq.dynamicEvent.pos;
      } else if (cq && !u.isNaval && cq.radarSite && cq.radarSite.groundPos) {
        const rs = cq.radarSite.groundPos;
        const spreadAng = ((u.slotIdx || 0) * 1.25) + (u.side === 0 ? 0.5 : Math.PI + 0.5);
        const rad = spec.classKey === 'MLRS' ? 2800 : (spec.classKey === 'SPAAG' ? 1600 : 480);
        goal = [rs[0] + Math.cos(spreadAng) * rad, 0, rs[2] + Math.sin(spreadAng) * rad];
      } else if (u.isNaval) {
        const zBand = spec.classKey === 'APC' ? (u.side === 0 ? 11000 : -11000) : (u.side === 0 ? 7500 : -7500);
        goal = [((u.slotIdx || 0) - 2) * 2600, 0, zBand];
      }

      const dx = goal[0] - u.pos[0], dz = goal[2] - u.pos[2];
      const distGoal = Math.hypot(dx, dz);
      const wantH = Math.atan2(dx, dz);
      let dH = wantH - (u.heading || 0);
      while (dH > Math.PI) dH -= Math.PI * 2;
      while (dH < -Math.PI) dH += Math.PI * 2;
      u.heading = (u.heading || 0) + clamp(dH, -spec.turnRateDegS * D2R * dt, spec.turnRateDegS * D2R * dt);

      // 해상 순양함(IFV 클래스, JTAC)은 중앙 해역 목표점에서 정차해 정차 유지 조건을 만족시킴
      const wantSpd = distGoal > 350 ? spec.maxSpdMs * 0.85 : ((u.isNaval && spec.classKey !== 'IFV') ? spec.maxSpdMs * 0.35 : 0);
      u.surfSpd = (u.surfSpd || 0) + clamp(wantSpd - (u.surfSpd || 0), -spec.accel * dt, spec.accel * dt);
      u.pos[0] += Math.sin(u.heading) * u.surfSpd * dt;
      u.pos[2] += Math.cos(u.heading) * u.surfSpd * dt;
      u.pos[1] = u.isNaval ? 0 : ((typeof terrainH === 'function' ? terrainH(u.pos[0], u.pos[2]) : 0) + 0.35);
      u.vel = [Math.sin(u.heading) * u.surfSpd, 0, Math.cos(u.heading) * u.surfSpd];

      // APC AI: 레이더 사이트 인근 진입 시 자동으로 보병 분대 하차
      if (!u.isNaval && spec.classKey === 'APC' && distGoal < 2400 && u.surfInfantryCd <= 0) {
        deployApcInfantrySquad(W, u);
      }

      // 2) 교전 표적 탐색 및 사격
      let bestTgt = null, bestD = spec.radarRangeM || 5500;
      const scan = (arr, isAir) => {
        if (!Array.isArray(arr)) return;
        for (const e of arr) {
          if (!e || !e.alive || !e.pos || (e.side != null ? e.side : 1) === u.side) continue;
          if (isAir && !spec.hasAirLead && spec.classKey !== 'IFV') continue;
          if (isAir && e.cloaked && typeof cloakVisibility === 'function' && !cloakVisibility(u.pos, e).radar) continue;   // 광학 위장: 레이더 사격통제 규칙
          const d = V.dist(u.pos, e.pos);
          if (d < bestD) { bestD = d; bestTgt = e; }
        }
      };
      if (spec.hasAirLead) {
        if (u.side === 0) { scan(W.escorts, true); scan(W.bombers, true); }
        else { if (W.player && W.player.alive && !W.player.isSurface) scan([W.player], true); scan(W.allies, true); scan(W.wingmen, true); }
      }
      scan(W.mpSurfaceUnits, false);
      if (u.side === 0) scan(W.ground, false);
      if (u.side === 1 && W.player && W.player.alive && W.player.isSurface) scan([W.player], false);

      if (bestTgt) {
        const isAirTgt = !bestTgt.isSurface && bestTgt.pos[1] > u.pos[1] + 25;
        const gunCal = (spec.mainGun && spec.mainGun.caliberMm) || 76;
        const gunMuz = (spec.mainGun && spec.mainGun.muzzle) || 1180;
        const lead = (!spec.noMainGun)
          ? solveSurfaceAirLead(
              u.pos,
              bestTgt.pos,
              bestTgt.vel || [0, 0, 0],
              gunMuz,
              { kind: 'shell', caliberMm: gunCal, ammoId: isAirTgt ? 'AA' : 'AP' },
              W && W.env && W.env.windVec
            )
          : { pos: bestTgt.pos };
        // 대형 함포(사거리 수십 km)는 평사 유도선(solveSurfaceAirLead)으로 필요한 고각·착탄 리드를 구하지 못하므로
        // (실측 확인: 비행시간 70~130초 동안 접근 표적이 이동해 항상 과탄착) 전용 곡사 솔루션으로 방위·앙각을 함께 구함
        if (spec.isNaval && !isAirTgt && spec.mainGun && spec.mainGun.rangeM) {
          u._lobCd = (u._lobCd || 0) - dt;
          if (u._lobCd <= 0 || u._lobSol == null) {
            u._lobCd = 1.4 + rnd() * 0.5;
            u._lobSol = solveNavalLobFiringSolution(u.pos, bestTgt.pos, bestTgt.vel || [0, 0, 0], gunMuz, gunCal, spec.mainGun.elevMaxDeg || 45);
          }
          u.turretYaw = u._lobSol.yaw;
          u.turretPitch = clamp(u._lobSol.pitchDeg * D2R, -0.1, 1.35);
        } else {
          const aimP = lead ? lead.pos : bestTgt.pos;
          const rx = aimP[0] - u.pos[0], ry = aimP[1] - (u.pos[1] + 2.5), rz = aimP[2] - u.pos[2];
          u.turretYaw = Math.atan2(rx, rz);
          u.turretPitch = clamp(Math.atan2(ry, Math.hypot(rx, rz) || 1), -0.1, 1.35);
        }
        u.surfLockTgt = bestTgt;
        // 해군 함포는 실제 사거리(mainGun.rangeM, 16~45km)를 그대로 교전거리로 사용. 지상 전차포는 기존 근접 교전거리(4.2km) 유지
      const navalGunRangeM = spec.isNaval && spec.mainGun && spec.mainGun.rangeM;
      const mainEngageRangeM = spec.noMainGun ? 7500 : (navalGunRangeM || (isAirTgt ? 6500 : 4200));
      if (u.surfGunCd <= 0 && bestD < mainEngageRangeM) {
          if (spec.noMainGun && spec.rocketLauncher) {
            u.surfAmmoIdx = bestTgt.isSurface ? 1 : 2;
            // 만탄(12발) 상태의 육상 MLRS는 비지상유닛 고정 표적(방공망·시설 등, 본진 제외)에 전술탄도탄 1발(6발분) 우선 사용
            const atIdx = spec.rocketLauncher.ammoTypes.findIndex((a) => a.id === 'ATACMS');
            if (atIdx >= 0 && !bestTgt.isSurface && !bestTgt.mpBaseTeam && !isAirTgt && (u.surfRockets || 0) >= (spec.rocketLauncher.maxRockets || 12)) {
              u.surfAmmoIdx = atIdx;
            }
          } else if (spec.hasAirLead) {
            u.surfAmmoIdx = isAirTgt ? 0 : 1;
          }
          fireSurfaceMainWeapon(W, u);
          u.surfGunCd = Math.max(u.surfGunCd, spec.hasAirLead ? 0.9 : 3.4);
        }
        // 해군 부포: 주포와 별개로 사거리 내 표적에 자동 사격 (공중 표적은 canAA 부포만)
        if (spec.secondary && (u.surfSecCd || 0) <= 0 && bestD < (spec.secondary.rangeM || 4000) && (!isAirTgt || spec.secondary.canAA)) {
          fireSurfaceSecondary(W, u);
        }
        // 해군 대함 미사일: 함선·시설 표적이 최소 사거리 밖일 때만 (표적 락온은 AI가 직접 지정)
        if (spec.asm && (u.surfAsmCd || 0) <= 0 && (u.surfAsmLeft || 0) > 0 && !isAirTgt && bestD > spec.asm.minRangeM) {
          u.surfLockTgt = bestTgt;
          fireSurfaceAsm(W, u);
        }
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 3) 전용 3D 렌더링 (WebGL Z-Buffer 공유) + 카메라 + 지상/해상 전용 HUD
  // ---------------------------------------------------------------------------
  function drawSurfaceUnit3D(ctx, u, dist) {
    if (!ctx || !u || !u.alive || !u.pos) return;
    const spec = u.surfaceSpec || getSurfaceSpec(u.surfaceClass, u.awacsType, u.isNaval);
    const mod = buildSurfaceModel3D(spec.classKey, spec.isNaval, !!spec.secondary);
    const h = u.heading || 0;
    const ty = u.turretYaw != null ? u.turretYaw : h;
    const tp = u.turretPitch != null ? u.turretPitch : 0.05;
    const baseCol = spec.color || (spec.isNaval ? [120, 134, 150] : [110, 122, 98]);
    const accentCol = u.side === 0 ? [85, 225, 165] : [235, 95, 78];
    const fog = Math.min(0.7, (dist || 0) / 85000);
    const strokeAlpha = dist > 4500 ? 0.14 : 0.34;
    const ch = Math.cos(h), sh = Math.sin(h);
    const cty = Math.cos(ty), sty = Math.sin(ty);
    const ctp = Math.cos(tp), stp = Math.sin(tp);

    const toW_hull = (q) => [
      u.pos[0] + ch * q[0] + sh * q[2],
      u.pos[1] + q[1],
      u.pos[2] - sh * q[0] + ch * q[2],
    ];
    const tpivW = toW_hull(mod.turretPivot);
    const toW_turret = (q) => [
      tpivW[0] + cty * q[0] + sty * q[2],
      tpivW[1] + q[1],
      tpivW[2] - sty * q[0] + cty * q[2],
    ];
    const bpivW = toW_turret(mod.barrelPivot);
    const toW_barrel = (q) => {
      // q[2] 앞방향에 고각 tp 적용 후 방위각 ty 적용
      const by = q[1] * ctp + q[2] * stp;
      const bz = -q[1] * stp + q[2] * ctp;
      return [
        bpivW[0] + cty * q[0] + sty * bz,
        bpivW[1] + by,
        bpivW[2] - sty * q[0] + cty * bz,
      ];
    };

    const queue = [];
    const addParts = (parts, xform) => {
      for (let i = 0; i < parts.length; i++) {
        const it = parts[i];
        const pts = it[0], k = it[1] || 0.9, mat = it[2] || 'body';
        const w = pts.map(xform);
        let cx = 0, cy = 0, cz = 0;
        for (let j = 0; j < w.length; j++) { cx += w[j][0]; cy += w[j][1]; cz += w[j][2]; }
        cx /= w.length; cy /= w.length; cz /= w.length;
        const e1 = V.sub(w[1], w[0]), e2 = V.sub(w[2], w[0]);
        let n = V.norm(V.cross(e1, e2));
        const vDir = V.norm(V.sub(CAM.pos, [cx, cy, cz]));
        if (V.dot(n, vDir) < 0) n = [-n[0], -n[1], -n[2]];
        const ndotl = Math.max(0, V.dot(n, LIGHT));
        const shv = (0.38 + 0.22 * (0.5 + 0.5 * n[1]) + 0.46 * ndotl) * k;
        let col = baseCol;
        let layer = 'opaque';
        if (mat === 'bodyDark') col = [baseCol[0] * 0.72, baseCol[1] * 0.74, baseCol[2] * 0.76];
        else if (mat === 'intake') col = [24, 28, 32];
        else if (mat === 'nozzle') col = [48, 52, 58];
        else if (mat === 'radome') col = [188, 196, 204];
        else if (mat === 'canopy') col = [58, 114, 162];
        else if (mat === 'accent') { col = accentCol; layer = 'accent'; }
        const r01 = Math.max(0, Math.min(255, Math.round((col[0] * shv) * (1 - fog) + SKY[0] * fog))) / 255;
        const g01 = Math.max(0, Math.min(255, Math.round((col[1] * shv) * (1 - fog) + SKY[1] * fog))) / 255;
        const b01 = Math.max(0, Math.min(255, Math.round((col[2] * shv) * (1 - fog) + SKY[2] * fog))) / 255;
        const depth = (cx - CAM.pos[0]) * CAM.f[0] + (cy - CAM.pos[1]) * CAM.f[1] + (cz - CAM.pos[2]) * CAM.f[2];
        queue.push({
          depth,
          w,
          layer,
          rgba: [r01, g01, b01, 1.0],
          strokeRgba: [16 / 255, 20 / 255, 24 / 255, strokeAlpha],
          fill: rgb(col, shv, fog),
          stroke: `rgba(16,20,24,${strokeAlpha})`,
        });
      }
    };

    addParts(mod.hull, toW_hull);
    addParts(mod.turret, toW_turret);
    addParts(mod.barrel, toW_barrel);

    const glOk = (typeof AircraftGL !== 'undefined' && AircraftGL && typeof AircraftGL.renderQueue === 'function')
      ? AircraftGL.renderQueue(ctx, queue, CAM, VW, VH, FOCAL)
      : false;
    if (!glOk) {
      queue.sort((a, b) => b.depth - a.depth);
      for (let i = 0; i < queue.length; i++) poly(ctx, queue[i].w, queue[i].fill, queue[i].stroke);
    }
  }

  function updateSurfaceCamera(W, P) {
    if (!P || !P.isSurface) return;
    const isNaval = !!P.isNaval;
    const ty = P.turretYaw != null ? P.turretYaw : (P.heading || 0);
    const tp = P.turretPitch != null ? P.turretPitch : 0.05;
    const ce = Math.cos(tp), se = Math.sin(tp);
    const lookDir = V.norm([Math.sin(ty) * ce, se, Math.cos(ty) * ce]);
    const rightV = V.norm(V.cross([0, 1, 0], lookDir));
    const upV = V.norm(V.cross(lookDir, rightV));

    if (P.surfZoom) {
      // 포수 광학 조준경 뷰
      const muz = _getSurfaceTurretMuzzle(P);
      CAM.pos = [muz.pos[0] + upV[0] * (isNaval ? 4.5 : 1.2), muz.pos[1] + (isNaval ? 4.5 : 1.2), muz.pos[2] + upV[2] * (isNaval ? 4.5 : 1.2)];
      CAM.f = lookDir;
      CAM.r = rightV;
      CAM.u = upV;
      FOCAL = Math.min(VW, VH) * 2.15;
    } else {
      // 3인칭 차체/함선 후방 추적 카메라
      const backD = isNaval ? 88 : 19;
      const upH = isNaval ? 28 : 6.4;
      const cp = [
        P.pos[0] - lookDir[0] * backD,
        P.pos[1] + upH - lookDir[1] * (backD * 0.42),
        P.pos[2] - lookDir[2] * backD,
      ];
      if (!isNaval && typeof terrainH === 'function') {
        const gh = terrainH(cp[0], cp[2]);
        if (cp[1] < gh + 2.2) cp[1] = gh + 2.2;
      } else if (cp[1] < 4.0) {
        cp[1] = 4.0;
      }
      const aimPt = [P.pos[0] + lookDir[0] * 140, P.pos[1] + (isNaval ? 8 : 3.2) + lookDir[1] * 140, P.pos[2] + lookDir[2] * 140];
      const cf = V.norm(V.sub(aimPt, cp));
      const cr = V.norm(V.cross([0, 1, 0], cf));
      const cu = V.norm(V.cross(cf, cr));
      CAM.pos = cp;
      CAM.f = cf;
      CAM.r = cr;
      CAM.u = cu;
      FOCAL = Math.min(VW, VH) * 1.15;
    }
    CAM.init = true;
  }

  function drawSurfaceHud(ctx, W, P) {
    if (!ctx || !W || !P || !P.isSurface) return;
    const spec = P.surfaceSpec || getSurfaceSpec(P.surfaceClass, P.awacsType, P.isNaval);
    const isNaval = !!spec.isNaval;
    ctx.save();

    // 1) 중앙 조준 십자선 (포수 줌 시 광학 거리 눈금 추가)
    const cx = VW * 0.5, cy = VH * 0.5;
    ctx.strokeStyle = P.surfZoom ? 'rgba(125,255,150,0.92)' : 'rgba(125,255,150,0.78)';
    ctx.lineWidth = 1.5;
    const gap = P.surfZoom ? 14 : 9, arm = P.surfZoom ? 42 : 20;
    ctx.beginPath();
    ctx.moveTo(cx - arm, cy); ctx.lineTo(cx - gap, cy);
    ctx.moveTo(cx + gap, cy); ctx.lineTo(cx + arm, cy);
    ctx.moveTo(cx, cy - arm * 0.7); ctx.lineTo(cx, cy - gap);
    ctx.moveTo(cx, cy + gap); ctx.lineTo(cx, cy + arm);
    ctx.stroke();
    if (P.surfZoom) {
      for (let t = 1; t <= 4; t++) {
        ctx.beginPath();
        ctx.moveTo(cx - 10 + t * 1.5, cy + gap + t * 16);
        ctx.lineTo(cx + 10 - t * 1.5, cy + gap + t * 16);
        ctx.stroke();
      }
      txtFit(ctx, 'OPTICS 2.2x [RMB]', cx, cy - arm * 0.7 - 12, 160, '#7dff8a', 'center', 10.5, 8);
    }

    // 2) SPAAG / 이지스함: 락온 표적 3D 박스 + 실시간 항공기 예측 리드선!
    if (P.surfLockTgt && P.surfLockTgt.alive && P.surfLockTgt.pos) {
      const tgt = P.surfLockTgt;
      const ts = typeof proj === 'function' ? proj(tgt.pos) : null;
      const distM = V.dist(P.pos, tgt.pos);
      if (ts) {
        ctx.strokeStyle = '#ff6a4a';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(ts[0] - 14, ts[1] - 14, 28, 28);
        txtFit(ctx, `${(tgt.callsign || tgt.code || 'TGT')} ${(distM / 1000).toFixed(1)}km`, ts[0], ts[1] - 20, 140, '#ff8a66', 'center', 10.5, 8);
      }
      if (spec.hasAirLead) {
        const mode = Array.isArray(spec.ammoModes) ? spec.ammoModes[clamp(P.surfAmmoIdx || 0, 0, spec.ammoModes.length - 1)] : null;
        const muzzle = (mode && mode.muzzle) ? mode.muzzle : ((spec.mainGun && spec.mainGun.muzzle) || 1180);
        const lead = solveSurfaceAirLead(
          P.pos,
          tgt.pos,
          tgt.vel,
          muzzle,
          { kind: 'shell', caliberMm: (spec.mainGun && spec.mainGun.caliberMm) || 76, ammoId: mode ? mode.id : 'AA', armorPen: mode ? mode.armorPen : 1.0 },
          W && W.env && W.env.windVec
        );
        const ls = (lead && typeof proj === 'function') ? proj(lead.pos) : null;
        if (ls) {
          if (ts) {
            ctx.save();
            ctx.setLineDash([5, 4]);
            ctx.strokeStyle = 'rgba(85, 245, 255, 0.85)';
            ctx.lineWidth = 1.6;
            ctx.beginPath(); ctx.moveTo(ts[0], ts[1]); ctx.lineTo(ls[0], ls[1]); ctx.stroke();
            ctx.restore();
          }
          ctx.strokeStyle = '#55f5ff';
          ctx.lineWidth = 2.0;
          ctx.beginPath(); ctx.arc(ls[0], ls[1], 11, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.arc(ls[0], ls[1], 2.5, 0, Math.PI * 2); ctx.fillStyle = '#ffea55'; ctx.fill();
          const spdTag = lead.impactSpd ? ` · ${Math.round(lead.impactSpd)}m/s` : '';
          txtFit(ctx, `LEAD ${lead.tti.toFixed(1)}s${spdTag}`, ls[0], ls[1] + 22, 130, '#55f5ff', 'center', 9.5, 8);
        }
      }
    }

    // 3) 좌하단 차체/함선 상태 패널 (방위각 · 포탑각 · 속도 · 장갑 HP)
    const pw = 256, ph = 148, px = 20, py = VH - ph - 20;
    if (typeof drawChamferBox === 'function') {
      drawChamferBox(ctx, px, py, pw, ph, 'rgba(6, 16, 14, 0.86)', 'rgba(90, 215, 145, 0.65)', 8, 1.5);
    }
    txtFit(ctx, `${spec.name}`, px + 12, py + 18, pw - 96, '#7dff8a', 'left', 11.5, 8.5);
    txtFit(ctx, `${spec.roleLabel} · ${spec.cost.toFixed(1)}PT`, px + pw - 10, py + 18, 92, '#ffd24a', 'right', 9.5, 7.8);

    // 차체 + 포탑 방향 미니 나침반
    const dcx = px + 46, dcy = py + 76;
    ctx.fillStyle = 'rgba(4,12,10,0.88)';
    ctx.beginPath(); ctx.arc(dcx, dcy, 30, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(125,255,138,0.4)'; ctx.lineWidth = 1.2; ctx.stroke();
    const relTurret = (P.turretYaw || 0) - (P.heading || 0);
    ctx.save();
    ctx.translate(dcx, dcy);
    // 차체 사각형 (항상 위쪽 기준)
    ctx.fillStyle = 'rgba(45,180,105,0.45)';
    ctx.strokeStyle = '#7dff8a';
    ctx.fillRect(-10, -16, 20, 32);
    ctx.strokeRect(-10, -16, 20, 32);
    // 포탑 및 포신 회전 표시
    ctx.rotate(relTurret);
    ctx.strokeStyle = '#55f5ff';
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -24); ctx.stroke();
    ctx.fillStyle = '#55f5ff';
    ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    const rx = px + 88, rw = pw - 100;
    const spdDisp = isNaval ? `${Math.round(Math.abs(P.surfSpd || 0) * 1.94384)} kt` : `${Math.round(Math.abs(P.surfSpd || 0) * 3.6)} km/h`;
    const maxDisp = isNaval ? `${spec.maxKt} kt` : `${spec.maxKmh} km/h`;
    txtFit(ctx, `SPD ${spdDisp}`, rx, py + 42, rw * 0.55, '#9bc', 'left', 11, 8.5);
    txtFit(ctx, `MAX ${maxDisp}`, rx + rw, py + 42, rw * 0.45, '#7dff8a', 'right', 9.5, 8);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(rx, py + 47, rw, 6);
    ctx.fillStyle = '#55d8ff'; ctx.fillRect(rx, py + 47, rw * clamp(Math.abs(P.surfSpd || 0) / Math.max(1, spec.maxSpdMs), 0, 1), 6);

    const hpFrac = clamp((P.hp || 0) / Math.max(1, P.hpMax || spec.hp), 0, 1);
    const hpCol = hpFrac > 0.55 ? '#7dff8a' : (hpFrac > 0.25 ? '#ffd24a' : '#ff4a4a');
    txtFit(ctx, `ARMOR ${Math.round(P.hp || 0)}/${spec.hp}`, rx, py + 72, rw, hpCol, 'left', 10.5, 8.2);
    ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(rx, py + 77, rw, 7);
    ctx.fillStyle = hpCol; ctx.fillRect(rx, py + 77, rw * hpFrac, 7);

    txtFit(ctx, spec.armorLabel, rx, py + 98, rw, '#bfe8d8', 'left', 9.5, 7.8);
    if (spec.traitLabel) txtFit(ctx, `진영 특성: ${spec.traitLabel}`, rx, py + 114, rw, '#ffd24a', 'left', 9.2, 7.4);
    txtFit(ctx, `WASD 주행 · 마우스 포탑 · LMB 주무장 · Space ${spec.secondary ? '부포' : '기관총'} · R 락온`, px + 10, py + ph - 12, pw - 20, '#8ecfb0', 'left', 8.5, 7.2);

    // 4) 우하단 무장 & 특수기믹 패널 (12발 로켓/탄종, 보병 하차, 구축함 헬기 갑판)
    const ww = 268, wh = 138, wx = VW - ww - 20, wy = VH - wh - 20;
    if (typeof drawChamferBox === 'function') {
      drawChamferBox(ctx, wx, wy, ww, wh, 'rgba(6, 16, 14, 0.86)', 'rgba(90, 215, 145, 0.65)', 8, 1.5);
    }
    if (spec.noMainGun && spec.rocketLauncher) {
      const rl = spec.rocketLauncher;
      const curAmmo = rl.ammoTypes[clamp(P.surfAmmoIdx || 0, 0, rl.ammoTypes.length - 1)];
      txtFit(ctx, `${rl.name}`, wx + 12, wy + 18, ww - 84, '#ffd24a', 'left', 11, 8.5);
      txtFit(ctx, P.surfRocketReloadT > 0 ? `RLD ${P.surfRocketReloadT.toFixed(1)}s` : `${P.surfRockets}/${rl.maxRockets}`, wx + ww - 10, wy + 18, 70, P.surfRockets > 0 ? '#7dff8a' : '#ff7a3c', 'right', 11, 8.5);
      const rowGap = rl.ammoTypes.length >= 4 ? 14 : 18;
      rl.ammoTypes.forEach((am, idx) => {
        const sel = idx === (P.surfAmmoIdx || 0);
        const short = am.podCost > 1 && (P.surfRockets || 0) < am.podCost;
        const col = sel ? (short ? '#ff9a5c' : '#ffea55') : (short ? '#6f7f78' : '#89a89a');
        txtFit(ctx, `[${idx + 1}] ${am.label}`, wx + 12, wy + (rowGap === 14 ? 38 : 40) + idx * rowGap, ww - 24, col, 'left', rowGap === 14 ? 9.4 : 9.8, 7.6);
      });
      txtFit(ctx, spec.secondary ? `[Space] ${spec.secondary.name}: ${P.surfSecAmmo}발` : `[Space] ${spec.coax.name}: ${P.surfCoaxAmmo}발`, wx + 12, wy + 102, ww - 24, '#cfe8d8', 'left', 9.5, 7.8);
      if (curAmmo && curAmmo.podCost > 1 && (P.surfRockets || 0) < curAmmo.podCost) {
        txtFit(ctx, `⚠ 잔탄 ${P.surfRockets}/${curAmmo.podCost}발분 부족 — 재장전 후 발사 가능`, wx + 12, wy + 122, ww - 24, '#ff9a5c', 'left', 8.8, 7.2);
      } else if (curAmmo && curAmmo.guided) {
        const tName = curAmmo.podCost > 1 ? '전술탄도탄' : 'PGM';
        txtFit(ctx, P.surfPgmPos ? `🎯 ${tName} 맵 좌표 지정됨 [M]` : `ℹ [R] 락온 또는 [M] 맵 클릭으로 ${tName} 유도 지정`, wx + 12, wy + 122, ww - 24, '#55f5ff', 'left', 8.8, 7.2);
      }
    } else if (spec.isSaboteur) {
      drawSaboteurPanel(ctx, W, P, spec, wx, wy, ww);
    } else {
      const gun = spec.mainGun;
      const readyStr = P.surfMagReloadT > 0
        ? `RELOAD ${P.surfMagReloadT.toFixed(1)}s`
        : (P.surfGunCd > 0.08 ? `CD ${P.surfGunCd.toFixed(1)}s` : (gun.magSize ? `READY ${P.surfMagLeft}/${gun.magSize}` : 'READY'));
      txtFit(ctx, `${gun.name}`, wx + 12, wy + 18, ww - 95, '#7dff8a', 'left', 11, 8.5);
      txtFit(ctx, readyStr, wx + ww - 10, wy + 18, 86, P.surfGunCd > 0.08 || P.surfMagReloadT > 0 ? '#ffd24a' : '#7dff8a', 'right', 10.5, 8);
      const nModes = Array.isArray(spec.ammoModes) ? spec.ammoModes.length : 0;
      const modeGap = nModes >= 4 ? 14 : 17;
      if (nModes) {
        spec.ammoModes.forEach((md, idx) => {
          const sel = idx === (P.surfAmmoIdx || 0);
          let lbl = md.label;
          if (md.isAsm && spec.asm) {
            const cd = P.surfAsmCd > 0.05 ? ` · CD ${P.surfAsmCd.toFixed(1)}s` : '';
            lbl = `${md.label} ${P.surfAsmLeft}/${spec.asm.count}${cd}`;
          }
          txtFit(ctx, `[${idx + 1}] ${lbl}`, wx + 12, wy + 38 + idx * modeGap, ww - 24, sel ? (md.isAsm ? '#ffea55' : '#55f5ff') : '#89a89a', 'left', 9.5, 7.6);
        });
      }
      const secY = nModes >= 4 ? 100 : 96;
      txtFit(ctx, spec.secondary ? `[Space] ${spec.secondary.name}: ${P.surfSecAmmo}발` : `[Space] ${spec.coax.name}: ${P.surfCoaxAmmo}발`, wx + 12, wy + secY, ww - 24, '#cfe8d8', 'left', 9.5, 7.8);
      if (spec.canDeployInfantry) {
        const infStr = P.surfInfantryCd > 0.1
          ? `🪖 [G] 보병 분대 재편성: ${Math.ceil(P.surfInfantryCd)}s`
          : '🪖 [G] 보병 분대 하차 가능 (맨패즈 + 대전차반)';
        txtFit(ctx, infStr, wx + 12, wy + 118, ww - 24, P.surfInfantryCd > 0.1 ? '#ffd24a' : '#54f0a0', 'left', 9.2, 7.4);
      } else if (spec.asm && spec.ammoModes && spec.ammoModes[clamp(P.surfAmmoIdx || 0, 0, spec.ammoModes.length - 1)].isAsm) {
        const aok = P.surfLockTgt && P.surfLockTgt.alive;
        txtFit(ctx, aok ? '🎯 좌클릭: 대함 미사일 발사 (표적 CIWS가 일부 요격)' : 'ℹ [R] 함선·시설 표적 락온 후 좌클릭으로 발사', wx + 12, wy + 120, ww - 24, aok ? '#ffea55' : '#55f5ff', 'left', 9.0, 7.4);
      } else if (spec.isHeliSpawnDeck) {
        txtFit(ctx, '🚁 아군 헬리콥터 이동식 해상 스폰장 활성', wx + 12, wy + 118, ww - 24, '#38f2ff', 'left', 9.5, 7.6);
      } else if (spec.hasAirLead) {
        txtFit(ctx, '📡 [R/T] 항공기 락온 시 3D 예측 리드선 활성화', wx + 12, wy + 118, ww - 24, '#55f5ff', 'left', 9.2, 7.6);
      }
    }

    drawJtacPanel(ctx, W, P, spec);
    ctx.restore();
  }

  // 공방전 JTAC(IFV / 해상 순양함) ASM 루트 지정 패널 — 키: [J] 열기 · [Q]/[E] IP · [Z]/[X] 루트 · [Enter] 지정 · [Esc] 닫기 (main.js)
  function drawJtacPanel(ctx, W, P, spec) {
    if (!W || !W.isMultiplayer || W.mpMode !== 'CAPITAL_CONQUEST' || !P || spec.classKey !== 'IFV') return;
    const lib = typeof ASM_ROUTES_LIB !== 'undefined' ? ASM_ROUTES_LIB : null;
    const cq = W.mpMatch && W.mpMatch.conquest;
    if (!lib || !cq || !cq.bases) return;
    const myTeam = W.mpTeam || 'BLUE';
    const enemyTeam = myTeam === 'BLUE' ? 'RED' : 'BLUE';
    const eb = cq.bases[enemyTeam];
    const ui = W.mpJtacUi || (W.mpJtacUi = { open: false, ipIdx: 2, routeId: 3, pending: false, lastResult: null });
    const zone = lib.jtacZoneCheck(!!cq.isNaval, P.pos, eb && eb.pos);
    // 로컬 정차 유지 표시 (판정은 서버가 별도로 수행)
    const still = Math.abs(P.surfSpd || 0) <= lib.JTAC.stillSpdMs;
    const hurtNow = W._jtacHpSeen != null && (P.hp || 0) < W._jtacHpSeen - 0.5;
    W._jtacHpSeen = P.hp || 0;
    if (!still || hurtNow || W._jtacStillSince == null) W._jtacStillSince = still && !hurtNow ? W.t : null;
    const held = W._jtacStillSince != null ? Math.max(0, W.t - W._jtacStillSince) : 0;
    const plan = (W.mpAsmPlan && W.mpAsmPlan.team === myTeam) ? W.mpAsmPlan : null;
    const foePlan = cq.asmPlans && cq.asmPlans[enemyTeam];
    const pw = 340, px = VW - pw - 20, py = Math.max(96, VH * 0.14);
    const ph = ui.open ? 236 : 70;
    if (typeof drawChamferBox === 'function') {
      drawChamferBox(ctx, px, py, pw, ph, 'rgba(4, 14, 22, 0.88)', ui.open ? '#55d8ff' : 'rgba(85, 216, 255, 0.55)', 7, 1.5);
    }
    const lim = (zone.limitM / 1000).toFixed(0);
    const cur = Number.isFinite(zone.distM) ? (zone.distM / 1000).toFixed(1) : '?';
    const zoneTxt = cq.isNaval ? `중앙 해역 ${cur}/${lim}km` : `적 본진 ${cur}/${lim}km`;
    txtFit(ctx, `📡 JTAC ASM 루트 지정 [J]`, px + 12, py + 18, pw - 130, '#55d8ff', 'left', 11, 8.5);
    txtFit(ctx, `${zone.ok ? '✔' : '✖'} ${zoneTxt}`, px + pw - 10, py + 18, 124, zone.ok ? '#7dff8a' : '#ff8a66', 'right', 9.8, 7.8);
    const planTxt = plan
      ? `아군 플랜: ${lib.ipLabel(plan.ipIdx)} · ${plan.routeName} · ${plan.state === 'DRAINING' ? '소진 중' : '유효'}${plan.insideCount ? ` · 돌파 ${plan.insideCount}기` : ''} (${plan.byCallsign})`
      : '아군 플랜 없음 — 지정 구역에서 정차 후 지정';
    txtFit(ctx, planTxt, px + 12, py + 38, pw - 24, plan ? '#bfefff' : '#ffd24a', 'left', 9.4, 7.4);
    const foeTxt = foePlan ? `⚠ 적 JTAC 지정: ${lib.ipLabel(foePlan.ipIdx)} 방향 (${foePlan.state === 'DRAINING' ? '소진 중' : '유효'})` : '적 JTAC 플랜 없음';
    txtFit(ctx, foeTxt, px + 12, py + 56, pw - 24, foePlan ? '#ff9a8a' : '#7f9a90', 'left', 9.2, 7.4);
    if (!ui.open) return;
    const rt = lib.getRoute(ui.routeId) || lib.ROUTES[0];
    const n = rt.gates.length;
    const mulLo = lib.routeMul(rt.id, 1, false), mulHi = lib.routeMul(rt.id, n, false);
    txtFit(ctx, `◀ [Q]  ${lib.ipLabel(ui.ipIdx)}  [E] ▶`, px + 12, py + 82, pw - 140, '#ffea55', 'left', 10.5, 8);
    txtFit(ctx, `◀ [Z]  ${rt.id}. ${rt.name}  [X] ▶`, px + 12, py + 102, pw - 140, '#ffea55', 'left', 10.5, 8);
    txtFit(ctx, `${rt.nameKo} · 게이트 ${n} · 약 ${rt.lengthKm}km`, px + 12, py + 122, pw - 140, '#cfe8d8', 'left', 9.4, 7.4);
    txtFit(ctx, `본진 배율 ×${mulLo.toFixed(2)} ~ ×${mulHi.toFixed(2)} (저속기 ×${lib.SLOW_MUL})`, px + 12, py + 140, pw - 140, '#cfe8d8', 'left', 9.4, 7.4);
    const holdOk = held >= lib.JTAC.holdSec;
    txtFit(ctx, `정차 유지 ${Math.min(held, lib.JTAC.holdSec).toFixed(1)} / ${lib.JTAC.holdSec}초`, px + 12, py + 162, pw - 140, holdOk ? '#7dff8a' : '#ffd24a', 'left', 9.8, 7.6);
    const ready = zone.ok && holdOk;
    txtFit(ctx, ui.pending ? '⏳ 서버 검증 중…' : (ready ? '[Enter] 지정 요청 · [Esc] 닫기' : '구역 안에서 정차 유지 후 [Enter] · [Esc] 닫기'), px + 12, py + 182, pw - 24, ready ? '#7dff8a' : '#8ecfb0', 'left', 9.6, 7.6);
    if (ui.lastResult && W.t - (ui.lastResult.t || 0) < 8) {
      txtFit(ctx, `${ui.lastResult.ok ? '✔' : '✖'} ${ui.lastResult.text || ui.lastResult.reason}`, px + 12, py + 204, pw - 24, ui.lastResult.ok ? '#7dff8a' : '#ff8a66', 'left', 9.0, 7.0);
    }
    txtFit(ctx, `IP: 적 본진 반경 ${(lib.IP_RADIUS_M / 1000).toFixed(0)}km 호 · 첫 게이트를 통과한 아군기는 JTAC 피격 후에도 돌파 계속`, px + 12, py + 224, pw - 24, '#7f9a90', 'left', 8.4, 6.8);
    // 루트 미리보기 (로컬 좌표: 위 = IP 쪽, 아래 = 적 본진)
    const bx = px + pw - 120, by = py + 68, bw = 108, bh = 104;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(bx, by, bw, bh);
    let maxR = 1;
    for (const g of rt.gates) maxR = Math.max(maxR, Math.abs(g[0]), Math.abs(g[1]));
    const sc = (bw * 0.46) / maxR;
    const cxm = bx + bw / 2, cym = by + bh / 2;
    const toP = (g) => [cxm + g[1] * sc, cym - g[0] * sc];
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    rt.gates.forEach((g, i) => { const q = toP(g); if (i === 0) ctx.moveTo(q[0], q[1]); else ctx.lineTo(q[0], q[1]); });
    ctx.lineTo(cxm, cym);
    ctx.stroke();
    rt.gates.forEach((g, i) => {
      const q = toP(g);
      ctx.fillStyle = i === 0 ? '#ffea55' : '#55d8ff';
      ctx.beginPath(); ctx.arc(q[0], q[1], i === 0 ? 3.2 : 2.2, 0, Math.PI * 2); ctx.fill();
    });
    ctx.fillStyle = '#ff4d5a';
    ctx.fillRect(cxm - 3, cym - 3, 6, 6);
    ctx.restore();
  }

  // ---------------------------------------------------------------------------
  // 항공기 무장 → AI 지상·해상 유닛 연결 (명세 단계 1)
  //  - 항공기 기총·폭탄·미사일·로켓의 표적 풀에 적 AI 유닛(W.mpSurfaceUnits, side 1)을 추가하고, hurt()가 호스트 AI 유닛 HP를 서버(surface:hit)에 반영한다
  //  - 기총은 탄당 메시지를 보내면 서버 속도 제한(초당 140개)을 넘으므로 0.2초 단위로 합산해 전송한다
  // ---------------------------------------------------------------------------
  function getMpEnemySurfaceTargets(W) {
    const out = [];
    if (!W || !W.isMultiplayer || !Array.isArray(W.mpSurfaceUnits)) return out;
    for (const u of W.mpSurfaceUnits) {
      if (u && u.alive && u.side === 1 && Array.isArray(u.pos)) out.push(u);
    }
    return out;
  }

  // 폭발물 광역 피해를 적 AI 지상 유닛(및 선택적으로 원격 사람 조종 지상 유닛)에 적용. 반환: 맞은 수
  function mpSurfaceSplash(W, pos, radius, dmg, label, opts) {
    const o = opts || {};
    if (o.skip || !W || !W.isMultiplayer || !Array.isArray(pos)) return 0;
    const falloff = o.falloff != null ? o.falloff : 0.7;
    const pool = getMpEnemySurfaceTargets(W);
    if (o.includeRemote && Array.isArray(W.escorts)) {
      for (const e of W.escorts) {
        if (e && e.alive && e.isRemotePlayer && e.isSurface && Array.isArray(e.pos)) pool.push(e);
      }
    }
    let hit = 0;
    for (const u of pool) {
      const d = V.dist(u.pos, pos);
      if (d > radius + (u.radius || 6)) continue;
      const k = clamp(d / Math.max(1, radius), 0, 1);
      hurt(W, u, dmg * (1 - falloff * k), label, { by: 'player', type: o.type || 'ordnance', splash: true });
      hit++;
    }
    return hit;
  }

  function queueMpSurfaceHit(W, unit, eff, src) {
    if (!W || !unit || !unit.id) return;
    if (!W._surfHitBuf) W._surfHitBuf = {};
    const b = W._surfHitBuf[unit.id] || (W._surfHitBuf[unit.id] = { dmg: 0, src: String(src || 'ORDNANCE') });
    b.dmg += eff;
    b.src = String(src || b.src);
  }

  function flushMpSurfaceHits(W, force) {
    const buf = W && W._surfHitBuf;
    if (!buf) return;
    if (!force && (W.t - (W._surfHitFlushT || -9)) < 0.2) return;
    W._surfHitFlushT = W.t;
    for (const id of Object.keys(buf)) {
      const b = buf[id];
      delete buf[id];
      if (b.dmg >= 1 && typeof MP_NET !== 'undefined' && MP_NET && typeof MP_NET.sendSurfaceHit === 'function') {
        MP_NET.sendSurfaceHit(id, Math.min(900, b.dmg), b.src);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 폭파조(SABOTEUR) 충돌·지형 피해: 건물 충돌, 10° 이상 오르막을 70km/h 이상으로 돌진, 3m/s 이상 강하 (모두 속도에 비례)
  // ---------------------------------------------------------------------------
  function applySaboteurImpact(W, P, dmg, why) {
    if (!(dmg > 0)) return;
    P.hp = Math.max(0, (P.hp || 0) - dmg);   // 로컬 예측 (서버 스냅샷이 권위값으로 덮어씀)
    W.camShake = Math.max(W.camShake || 0, clamp(0.25 + dmg / 60, 0.25, 1.1));
    W.camShakeT = 0.25; W.camShakeDur = 0.25;
    if (W.fx) W.fx.push({ type: 'boom', pos: P.pos.slice(), t: 0, big: false });
    if (typeof beep === 'function') beep(200, 0.10, 0.06);
    if (typeof call === 'function') call(W, '💥 ' + why + ' -' + Math.round(dmg) + ' HP (속도에 비례한 피해)', '#ff8a66');
    if (W.isMultiplayer && typeof MP_NET !== 'undefined' && MP_NET && typeof MP_NET.sendAiDamage === 'function') {
      MP_NET.sendAiDamage(dmg, 'COLLISION', why, null);
    }
  }

  function stepSaboteurHazards(W, P, spec, dt, hC, pitchSlope) {
    const L = (typeof SABOTEUR_LIB !== 'undefined') ? SABOTEUR_LIB : null;
    if (!L || !P.alive) return;
    P._hzCd = Math.max(0, (P._hzCd || 0) - dt);
    const spd = Math.abs(P.surfSpd || 0);
    let dmg = 0;
    let why = '';
    // 1) 건물 충돌 (URBAN_CAPITAL): 막히고 반동. 25m/s 초과분만 피해
    const blds = W.mpCityBuildings;
    if (Array.isArray(blds) && blds.length) {
      for (let i = 0; i < blds.length; i++) {
        const b = blds[i];
        const px = (b.hw + 3) - Math.abs(P.pos[0] - b.x);
        const pz = (b.hd + 3) - Math.abs(P.pos[2] - b.z);
        if (px > 0 && pz > 0 && P.pos[1] < b.h + 3) {
          if (px < pz) P.pos[0] += (P.pos[0] >= b.x ? 1 : -1) * px;
          else P.pos[2] += (P.pos[2] >= b.z ? 1 : -1) * pz;
          dmg = L.buildingImpactDamage(spd);
          why = '건물 충돌';
          P.surfSpd *= -0.15;
          break;
        }
      }
    }
    // 2) 급경사 돌진
    if (!why) {
      const sd = L.slopeImpactDamage(spd, pitchSlope);
      if (sd > 0) { dmg = sd; why = '급경사 충돌'; P.surfSpd *= 0.6; }
    }
    // 3) 급강하 착지 (지형 고도 변화로 계산한 강하 속도를 평활화)
    const prevH = P._hzPrevH;
    P._hzPrevH = hC;
    if (prevH != null && dt > 0) {
      const raw = (prevH - hC) / dt;
      P._hzVy = (P._hzVy != null ? P._hzVy : 0) * 0.6 + raw * 0.4;
      if (!why) {
        const dd = L.descentImpactDamage(spd, P._hzVy);
        if (dd > 0) { dmg = dd; why = '급강하 충격'; }
      }
    }
    if (dmg > 0 && P._hzCd <= 0) {
      P._hzCd = L.COLLISION.cooldownSec;
      applySaboteurImpact(W, P, dmg, why);
    }
  }

  // 폭파조 HUD 패널 (우하단): 핵 장치 상태·설치 진행·남은 거리·노출 정보 (서버가 스냅샷으로 보낸 P.sabInfo 사용)
  function drawSaboteurPanel(ctx, W, P, spec, wx, wy, ww) {
    const L = (typeof SABOTEUR_LIB !== 'undefined') ? SABOTEUR_LIB : null;
    const info = P.sabInfo || {};
    const cq = W.mpMatch && W.mpMatch.conquest;
    const enemyTeam = (W.mpTeam || 'BLUE') === 'BLUE' ? 'RED' : 'BLUE';
    const eb = cq && cq.bases && cq.bases[enemyTeam];
    const dBase = eb ? Math.hypot(P.pos[0] - eb.pos[0], P.pos[2] - eb.pos[2]) : null;
    const plantR = L ? L.DEVICE.plantRangeM : 1200;
    const inRange = dBase != null && dBase <= plantR;
    txtFit(ctx, '☢ 핵 장치 (SADM)', wx + 12, wy + 18, ww - 24, '#ffd24a', 'left', 11, 8.5);
    let st = '장치 없음 (재출격 시 재적재)';
    let col = '#ff9a5c';
    if (info.planting) { st = '설치 중 ' + Math.round((info.plantProg || 0) * 100) + '% — 정차 유지!'; col = '#ffea55'; }
    else if (info.devLoaded && (info.cdSec || 0) > 0.5) { st = '팀 재사용 대기 ' + Math.ceil(info.cdSec) + '초'; col = '#ff9a5c'; }
    else if (info.devLoaded) { st = inRange ? '설치 가능 — [F] 설치 시작' : '장치 적재 완료'; col = inRange ? '#7dff8a' : '#cfe8d8'; }
    txtFit(ctx, st, wx + 12, wy + 40, ww - 24, col, 'left', 10, 8);
    if (dBase != null) {
      txtFit(ctx, '적 본진까지 ' + (dBase / 1000).toFixed(1) + 'km · 설치 허용 ' + (plantR / 1000).toFixed(1) + 'km 이내', wx + 12, wy + 58, ww - 24, inRange ? '#7dff8a' : '#9bc', 'left', 9.2, 7.6);
    }
    if (L) {
      const rng = L.detectionRangeM(P.surfSpd || 0, spec.maxSpdMs);
      txtFit(ctx, '적 시야 ' + (rng / 1000).toFixed(1) + 'km (빠를수록 짧음) · 본진 ' + (L.STEALTH.baseExposeM / 1000).toFixed(0) + 'km 이내 상시 노출', wx + 12, wy + 76, ww - 24, '#8ecfb0', 'left', 9, 7.4);
    }
    txtFit(ctx, '[F] 설치 시작/취소 · 적 장치 60m 안 정차 [F] 해체 · 충돌 시 피해', wx + 12, wy + 94, ww - 24, '#cfe8d8', 'left', 8.8, 7.2);
    txtFit(ctx, '[Space] ' + spec.coax.name + ': ' + (P.surfCoaxAmmo != null ? P.surfCoaxAmmo : spec.coax.ammoMax) + '발', wx + 12, wy + 112, ww - 24, '#cfe8d8', 'left', 9.2, 7.6);
    if (info.planting) {
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(wx + 12, wy + 122, ww - 24, 6);
      ctx.fillStyle = '#ffea55'; ctx.fillRect(wx + 12, wy + 122, (ww - 24) * clamp(info.plantProg || 0, 0, 1), 6);
    }
  }

  const _exp = typeof window !== 'undefined' ? window : global;
  if (typeof window !== 'undefined') {
    window.SURFACE_CLASS_ORDER = SURFACE_CLASS_ORDER;
    window.SURFACE_CLASSES = SURFACE_CLASSES;
    window.SURFACE_FACTION_ROSTER = SURFACE_FACTION_ROSTER;
    window.getSurfaceSpec = getSurfaceSpec;
    window.buildSurfaceModel3D = buildSurfaceModel3D;
    window.initSurfacePlayer = initSurfacePlayer;
    window.solveSurfaceAirLead = solveSurfaceAirLead;
    window.stepSurfacePlayer = stepSurfacePlayer;
    window.acquireSurfaceTarget = acquireSurfaceTarget;
    window.fireSurfaceMainWeapon = fireSurfaceMainWeapon;
    window.fireSurfaceCoaxMg = fireSurfaceCoaxMg;
    window.fireSurfaceSecondary = fireSurfaceSecondary;
    window.fireSurfaceAsm = fireSurfaceAsm;
    window.solveNavalLobFiringSolution = solveNavalLobFiringSolution;
    window.NAVAL_GUN_PRESETS = NAVAL_GUN_PRESETS;
    window.NAVAL_ASM_PRESETS = NAVAL_ASM_PRESETS;
    window.NAVAL_ARMS = NAVAL_ARMS;
    window.NAVAL_FACTION_TRAITS = NAVAL_FACTION_TRAITS;
    window.deployApcInfantrySquad = deployApcInfantrySquad;
    window.stepSurfaceInfantrySquads = stepSurfaceInfantrySquads;
    window.stepSurfaceProjectiles = stepSurfaceProjectiles;
    window.stepSurfaceAiUnits = stepSurfaceAiUnits;
    window.getMpEnemySurfaceTargets = getMpEnemySurfaceTargets;
    window.mpSurfaceSplash = mpSurfaceSplash;
    window.queueMpSurfaceHit = queueMpSurfaceHit;
    window.flushMpSurfaceHits = flushMpSurfaceHits;
    window.stepSaboteurHazards = stepSaboteurHazards;
    window.LAND_SPEED_SCALE = LAND_SPEED_SCALE;
    window.drawSurfaceUnit3D = drawSurfaceUnit3D;
    window.updateSurfaceCamera = updateSurfaceCamera;
    window.drawSurfaceHud = drawSurfaceHud;
  } else {
    Object.assign(_exp, {
      SURFACE_CLASS_ORDER, SURFACE_CLASSES, SURFACE_FACTION_ROSTER,
      getSurfaceSpec, buildSurfaceModel3D, initSurfacePlayer, solveSurfaceAirLead,
      stepSurfacePlayer, acquireSurfaceTarget, fireSurfaceMainWeapon, fireSurfaceCoaxMg,
      fireSurfaceSecondary, fireSurfaceAsm, solveNavalLobFiringSolution, NAVAL_GUN_PRESETS, NAVAL_ASM_PRESETS, NAVAL_ARMS, NAVAL_FACTION_TRAITS,
      deployApcInfantrySquad, stepSurfaceInfantrySquads, stepSurfaceProjectiles,
      stepSurfaceAiUnits, drawSurfaceUnit3D, updateSurfaceCamera, drawSurfaceHud,
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
