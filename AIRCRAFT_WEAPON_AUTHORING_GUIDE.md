# The Unsung Ace — 기체·무장 추가 공용 작성 가이드 & 규격서

> **목적**: 새로운 기체(고정익·가변익·VTOL·헬리콥터·정찰기·폭격기·가상기) 또는 무장(미사일·폭탄·로켓·기총·포드)을 추가·수정할 때 **필드 누락·단위 혼동(도/라디안)·비표준 스키마·연동 누락**으로 인한 `NaN` 크래시나 사일런트 버그를 원천 차단하기 위한 공용 작성 툴(체크리스트·규격·템플릿)입니다.
>
> **주의**: 본 문서에는 코드와 다른 항목(표 위치, 가변익 필드 수, 헬기·VTOL 필드 등)이 있다. 충돌 시 루트의 `IMPLEMENTATION_SPEC.md`(특히 부록 B)를 따른다.
>
> 모든 신규 기체·무장은 본 문서의 스키마와 순서를 정확히 따른 뒤, 반드시 `node scripts/audit.cjs`를 실행하여 **오류 0건**을 확인해야 합니다.

---

## 1. 단위 및 명명 절대 규칙 (Units & Naming)

| 항목 | 내부 엔진 단위 | 올바른 표기 예시 | 금지 예시 (버그 유발) |
| --- | --- | --- | --- |
| 받음각 / 실속각 / 조종각속도 | **라디안 (`rad`)** | `aStall: 28 * D2R`, `maxAoA: 45 * D2R`, `fcsAoA: 34 * D2R`, `pr: 68 * D2R` | `aStall: 28`, `maxAoA: 45` (**도(deg) 그대로 입력 금지 → 양력·실속 붕괴**) |
| 양력 기울기 (`clA`, `clAMax`) | **`1 / rad`** | `clA: 0.082 * R2D` (≈ 4.70) | `clA: 0.082` (도당 기울기 그대로 입력 금지) |
| 가변익 후퇴각 (`swing.min/max/presets/rate`) | **도 (`deg`, `deg/s`)** | `min: 25, max: 67, rate: 14, presets: [25, 45, 67]` | 라디안 입력 금지 |
| 엔진 추력 (`wetN`, `dryN`) | **뉴턴 (`N`)** | `wetN: 29500 * LBF`, `dryN: 17155 * LBF` | 비표준 키 `abN`, `milN` 금지 |
| 기체·연료·무장 중량 | **파운드 (`lb`)** | `emptyLb: 22000`, `fuelLb: 12000`, `lb: 350` | 비표준 키 `dryMass`, `massLb` 금지 |
| 익면적 (`S`) | **제곱미터 (`m²`)** | `S: 56.5` | `ft²` 단위 그대로 입력 금지 |
| 데이터링크 (`AIRCRAFT_DATALINK[key]`) | **표준 문자열 코드** | `'NONE'`, `'LINK16'`, `'TKS2'`, `'JIDS'`, `'OMNI'` | `{ family: 'MADL', ... }` **객체 할당 절대 금지** |

---

## 2. 기체 추가 표준 스키마 (`AIRCRAFT.<key>`)

기체는 `public/game/data/core.js`, `public/game/data/techtree.js`, `public/game/data/scenarios.js`, `public/game/data/battlepass.js` 중 소속 트리에 맞는 파일에 등록합니다. **필드는 아래 순서를 유지**합니다.

### 2-1. 기본 고정익 템플릿 (필수 표준 필드)

```js
AIRCRAFT.my_fighter = {
  // 1) 식별 및 설명
  key: 'my_fighter',
  name: 'F-XX Example',
  desc: '4.5세대 다목적 전투기',

  // 2) 중량 · 추진 (반드시 표준 필드만 사용)
  emptyLb: 24000,                        // 공허 중량 (lb)
  fuelLb: 11000,                         // 내부 연료 (lb)
  wetN: 29500 * 2 * LBF,                 // 애프터버너 총 추력 (N) — 쌍발이면 × 2
  dryN: 17800 * 2 * LBF,                 // 밀리터리 총 추력 (N)
  burnDry: (0.76 * 17800 * 2 / 3600) * 0.8, // 밀리터리 연료 소모율 (lb/s)
  abMul: 2.8,                            // AB 시 연료 소모 배율

  // 3) 공력 · 조종 (각도 계열은 반드시 * D2R, 양력 기울기는 * R2D)
  S: 46.0,                               // 익면적 (m²)
  cd0: 0.0155,                           // 영양력 항력계수
  k: 0.088,                              // 유도항력 계수
  clA: 0.080 * R2D,                      // 양력 기울기 (1/rad)
  aStall: 28 * D2R,                      // 실속 받음각 (rad, 반드시 < 1.25)
  clMax: 1.75,                           // 최대 양력계수
  maxAoA: 42 * D2R,                      // 물리 최대 받음각 (rad, 반드시 < 1.60)
  fcsAoA: 30 * D2R,                      // FCS 제한 받음각 (rad, 반드시 <= maxAoA)
  pr: 64 * D2R,                          // 최대 피치 각속도 (rad/s)
  rr: 195 * D2R,                         // 최대 롤 각속도 (rad/s)
  yr: 34 * D2R,                          // 최대 요 각속도 (rad/s)
  fcsG: 9.0,                             // FCS G 제한
  structG: 13.5,                         // 기골 파괴 G 한계

  // 4) 내구도 · 기총 · 센서
  hp: 165,
  gearH: 1.8,
  gun: 510,                              // 기총 미탑재 시 0
  gunName: 'M61A1 20mm',
  gunRate: 100,                          // 발/초
  gunDmg: 8,
  rwrDeg: 1.0,
  supercruise: false,                    // 실기 실전 입증 기체만 true
  hasIrst: false,
  hasTgp: true,
  tgpName: 'AN/AAQ-33 Sniper XR',
  hasThrustReverser: false,              // 실기 보유 기체(Tornado, Viggen, F-15S/MTD 등)만 true

  // 5) 기본 무장 프리셋
  loadouts: [
    { aim9: 2, aim9Type: 'aim9', aim120: 4, aim120Type: 'aim120', aim7: 0 },
  ],
};
```

### 2-2. 가변익 기체 (`swing`) 필수 스키마 및 배열 순서

가변익 기체(`F-14D`, `Tornado` 계열, `Su-24` 계열, `Su-17M4`, `Tu-22M3`, `Tu-160M2`, `B-1B`, `X-02S`, `XFA-27` 등)는 **`swing` 객체 안에 아래 11개 필드를 전부 유한 숫자로 빠짐없이 기입**해야 합니다. 하나라도 누락되면 `swingAero()` / `swingAutoTarget()`에서 `NaN`이 발생합니다.

```js
swing: {
  min: 25,                // [1] 최소 후퇴각 (deg, 전진 펼침 상태)
  max: 67,                // [2] 최대 후퇴각 (deg, 고속 후퇴 상태, min < max)
  rate: 14,               // [3] 초당 후퇴각 변화율 (deg/s, > 0)
  presets: [25, 45, 67],  // [4] 오름차순 배열 [최소, 중간, 최대] — 모든 원소는 [min, max] 범위 내
  cd0Max: 0.0135,         // [5] 최대 후퇴 시 cd0 (보통 기본 cd0보다 낮음)
  clAMax: 0.056 * R2D,    // [6] 최대 후퇴 시 양력 기울기 (1/rad, 반드시 * R2D)
  aStallMax: 15 * D2R,    // [7] 최대 후퇴 시 실속각 (rad, 반드시 * D2R)
  clMaxMax: 1.08,         // [8] 최대 후퇴 시 최대 양력계수
  maxAoAMax: 20 * D2R,    // [9] 최대 후퇴 시 최대 받음각 (rad, 반드시 * D2R)
  rollMul: 1.28,          // [10] 최대 후퇴 시 롤 레이트 배율 (보통 1.15 ~ 1.35)
  autoMachMin: 0.58,      // [11a] AUTO 가변익 후퇴 시작 마하수 (autoMachMin < autoMachMax)
  autoMachMax: 1.18,      // [11b] AUTO 가변익 최대 후퇴 완료 마하수
}
```
> 함께 등록: `AIRCRAFT_WING_TYPE.<key> = 'SWING_WING'` (`public/game/data/profiles.js`).

### 2-3. 추력편향 (`tvc`) 규칙

```js
// 2D 노즐 (피치·롤 편향만 가능 — F-22A, F-15S/MTD, Su-47 등)
tvc: { g: 7.5, gNeg: 4.5, gYaw: 0, drag: 0.042 }  // 반드시 gYaw: 0 !

// 3D 노즐 (전방향 편향 — Su-35S, Su-57, Su-30SM2, 6세대 가상기 등)
tvc: { g: 8.5, gNeg: 5.0, gYaw: 4.2, drag: 0.038 }
```

### 2-4. VTOL / STOVL (`hasViff`), 헬리콥터 (`isHeli`), 정찰기 (`isRecon`) 추가 필드

- **VTOL (`hasViff: true`)**:
  - `hasViff: true`, `vtolHoverThrustMul` 등 VTOL 보조 파라미터 설정.
  - `CARRIER_CAPABLE_AC` 등록 여부 확인 (`public/game/data/techtree.js` / `profiles.js`).
- **헬리콥터 (`isHeli: true`)**:
  - 필수 필드: `isHeli: true`, `heliMaxSpd`, `heliClimb`, `heliYawRate`, `heliPitchMax`, `heliRollMax`, `heliNoIrHeat: true`(저열원/IR 억제 기체일 경우).
  - 필수 연동:
    - `AIRCRAFT_CLASS.<key> = { cat: 'ATTACK_HELI' | 'TRANSPORT_HELI', sub: '...' }` (`profiles.js`)
    - `HELI_GUN_MOUNTS.<key>` (`profiles.js` — `HMD_TURRET` / `LIMITED_MOUNT` / `FIXED`)
    - `HELI_AIRCRAFT` Set (`electron/mp-server.cjs`)
    - `AIRCRAFT_ROLE_MAP.<key>` (`electron/mp-server.cjs`)
- **정찰기 (`isRecon: true`)**:
  - 필수 필드: `isRecon: true`, `reconSpec: { airMaxAltM, gndMaxAltM, dlMaxAltM, fovDeg }`.
  - 필수 연동: `RECON_AIRCRAFT` Set & `AIRCRAFT_ROLE_MAP.<key> = 'RECON'` (`electron/mp-server.cjs`).

### 2-5. 비행 모델 v2 (`FM_V2`) 및 성능 한계표(`envelope`) 자동 파생 규칙

`public/game/sim/envelope.js`와 `FM_V2`(`public/game/data/core.js`)는 **기체 정의에 새 필드를 요구하지 않고** 기존 표준 필드만으로 플레이어·AI 공용 공력 성능 한계표(`ac._env`)를 자동 생성합니다.

- **추가 필수 필드 0개**: `emptyLb`, `fuelLb`, `wetN`, `dryN`, `S`, `cd0`, `k`, `clA`, `aStall`, `clMax`, `fcsAoA`, `fcsG`, `swing`, `supercruise`, `noAb` 값이 정확하면 최초 조회 시 `ac._env`(고도 `0~20 km`, 2 km 간격 × 마하 `0.2~2.6`, 0.1 간격 = 275칸 `Float32Array`)가 지연 생성·캐시됩니다.
- **표준 공력·추력 수치 엄격 준수**:
  - 순간 최대 G(`nInst`)는 `clOf(min(fcsAoA, aStall))`와 익면적 `S`, 중량에서 직접 유도되어 플레이어 FBW(`effFcsG`)와 AI `flyAI`의 G 상한을 동시에 결정합니다. `S`·`clA`·`aStall`·`fcsAoA`를 과대/과소 입력하면 저속·고고도 선회 한계와 AI 기동이 함께 왜곡됩니다.
  - 지속 가능 G(`nSust`)와 AI 에너지 감속(`Ps = (T − D(n)) / m`)은 순수 추력 함수 `thrustAt()`과 `cd0`·`k`·`waveCD`·`qWallCdAt`에서 계산됩니다. `wetN`/`dryN`/`cd0`/`k`의 고증 준수가 필수입니다.
- **EAS 조종 효율 및 2차 응답 (`p.wd`)**:
  - 조종면 효율 `baseEff`는 등가대기속도(`EAS = spd · √(ρ/ρ0)`)를 사용합니다. 해수면 조종감은 기존과 동일하며 고고도에서 자연스럽게 둔해집니다. 함재기 저속 안정성은 기존 `CARRIER_CAPABLE_AC` 등록만으로 유지됩니다.
  - 일반 기체는 임계감쇠 2차 응답(`p.wd` 각가속도 상태 포함, `wn = min(FM_V2.wnMax, FM_V2.wnRatio * wDamp)`)을 사용하며, `hasZeroControlLag(ac)`에 등록된 실험기(`X-40`, `CFA-44`, `PW-Mk.I` 등)만 즉각 응답을 유지합니다.
- **밑줄(`_`) 캐시 및 직렬화 규약**:
  - `ac._env`, `ac._sonicCd` 같은 런타임 캐시 필드는 절대 체크포인트(`sim/systems.js`)나 리플레이(`replay.js`)에 직렬화하지 않습니다. 기체 스펙을 런타임에 동적 변경했다면 `invalidateAircraftEnvelope(ac)`를 호출합니다.
  - 플레이어 상태를 초기화하거나 리셋할 때 `p.w = [0, 0, 0]`과 함께 반드시 `p.wd = [0, 0, 0]`도 초기화합니다.

---

## 3. 기체 추가 시 10개 파일 필수 연동 체크리스트

신규 기체 `<key>`를 추가할 때 **아래 10곳을 한 번에 빠짐없이 등록**합니다.

| 순서 | 파일 경로 | 등록 항목 및 규칙 |
| --- | --- | --- |
| 1 | `public/game/data/techtree.js` (또는 `core.js` / `battlepass.js`) | `AIRCRAFT.<key>` 정의 (표준 필드·단위 준수) |
| 2 | `public/game/data/techtree.js` | `TECH_TREE_AIRCRAFT.<key>` 등록 (`nation`, `gen`, `genIdx`, `col`, `row`, `cost`, `prereq` — **`prereq` 배열의 모든 키가 실제 `AIRCRAFT`에 존재하는지 필수 확인!**) |
| 3 | `public/game/data/techtree.js` | `AIRCRAFT_DATALINK.<key>`에 **문자열 코드**(`'NONE'` / `'LINK16'` / `'TKS2'` / `'JIDS'` / `'OMNI'`) 등록. HMD 미탑재 기체는 `NO_HMD_AIRCRAFT`에 등록, 함재기는 `CARRIER_CAPABLE_AC`에 등록 |
| 4 | `public/game/data/core.js` | 국가 판별 함수(`isRuAc`, `isFrAc`, `isSweAc`, `isJpAc`, `isChnYj12Ac` 등)에 `<key>` 추가 (대함미사일·HUD·RWR 국가 분기용) |
| 5 | `public/game/data/profiles.js` | ① `AIRCRAFT_CLASS.<key>` (`cat`, `sub`)<br>② `AIRCRAFT_WING_TYPE.<key>`<br>③ **`AC_GUN_MUZZLES.<key>`** (`gun > 0`인 모든 기체 필수! 좌표 규약: `[x우현+, y상방+, z전방+]`, 수렴거리 `convergenceM`)<br>④ `SUBSYS_SPEC.singleEngineAc` 또는 `multiEngineCount` (단발/3·4·6발 기체)<br>⑤ `FLAP_SPEC.fighterKeys` / `manualCombatKeys` (해당 시)<br>⑥ `RADAR_PROFILE.<key>` 및 `AIRCRAFT_RWR.<key>` |
| 6 | `public/game/data/pylons.js` | **`switch (key)`에 전용 `case '<key>':` 파일런 스키마 작성** (`default:` 폴백 방치 금지). `wet: true` 여부, 실기 탑재 가능 무장 코드, 테크트리 필터(`mapOptForTechTree` / `resolveTreeLoadout`) 연동 확인 |
| 7 | `public/game/render/aircraft_models.js` | **`MODELS.<key> = buildRealisticAirframe({ ... })` 전용 3D 모델 작성** (타 기체 별칭 복사 금지! 엔진 노즐 `flames` 개수·좌표와 `SUBSYS_SPEC` 엔진 수 일치 필수) |
| 8 | `public/game/data/flavor.js` | `AC_FLAVOR.<key>` 5문단 배열 작성 (1문단 명사형 종결 / 2문단 공력·구조 / 3문단 무장·센서 / 4문단 전투·역사 / 5문단 `「애칭」라는 애칭으로 불린다.`, 게임 메타 용어 금지, `LORE_GLOSSARY.md` 고유명사 준수). 후행 로드 파일(`battlepass.js` 등)은 반드시 `if (!AC_FLAVOR[k])` 가드 사용 |
| 9 | `electron/mp-server.cjs` | `AIRCRAFT_GEN_MAP.<key>`, `AIRCRAFT_ROLE_MAP.<key>`, 필요 시 `EW_JAM_AIRCRAFT` / `RECON_AIRCRAFT` / `HELI_AIRCRAFT` / `STEALTH_MULTIROLE_AIRCRAFT` / `EMERGENCY_BOMBERS` 등록 |
| 10 | `scripts/audit.cjs` | 신규 기믹이 있을 경우 회귀 스모크 테스트 추가 후 `node scripts/audit.cjs` 실행 → **0 errors 확인** |

### 기총 총구 좌표(`AC_GUN_MUZZLES`) 배열 규칙
```js
// 좌표계: [x (우현 +, 좌현 -), y (상방 +, 하방 -), z (기수 전방 +, 기미 후방 -)] (단위: m)
// 다연장 기총은 좌현→우현, 상단→하단 순으로 배열하며 convergenceM(수렴거리, m)을 지정
my_twin_gun_ac: {
  convergenceM: 700,
  barrels: [
    [-0.54, -0.36, 4.0], // 좌현 포구
    [ 0.54, -0.36, 4.0], // 우현 포구
  ],
},
```

---

## 4. 무장 추가 표준 스키마 & 체크리스트

### 4-1. 공대공 미사일 (`WPN.<key>`, `public/game/data/core.js`)

```js
WPN.my_aam = {
  key: 'my_aam',
  name: 'AIM-XX',
  kind: 'ARH',              // 'IR' | 'SARH' | 'ARH'
  lb: 355,                  // 발당 중량 (lb) — 기체 massKg() 및 비행성능에 직접 반영
  speed: 1380,              // 최고 속도 (m/s)
  accel: 340,               // 부스트 가속도 (m/s²)
  burn: 8.5,                // 로켓 모터 연소 시간 (s)
  drag: 0.00018,            // 관성 비행 항력 계수
  gmax: 40,                 // 최대 기동 G
  range: 110000,            // 최대 사거리 (m)
  life: 95,                 // 최대 비행 수명 (s)
  dmg: 145,                 // 탄두 위력
  prox: 18,                 // 근접 신관 반경 (m)
  gimbal: 60 * D2R,         // 시커 짐벌 한계 (rad, 반드시 * D2R)
  hmdConeDeg: 65,           // HMD 오프보어사이트 각도 (deg, 구형 IR은 0)
  // IR 전용 고증 플래그:
  // rearAspectOnly: true,  // AIM-9B, R-3S 등 초기 후방 전용 시커
  // cagedOnly: true,       // 발사 전 표적 추적·SEAM 불가 (초기 IR)
  // noIir: true,           // 비-IIR 시커
  // irccm: 0.65,           // 플레어 기만 내성 (0 ~ 0.95)
};
```

> **ARH 시커/유도 주의사항**:
> - 모든 일반 ARH 미사일은 중기 유도 상실·노치 시 로터/모터가 꺼지지 않고 INS 관성비행 후 온보드 시커 콘 내 최근접 공중 표적(아군 포함)을 자동 재포착합니다.
> - 예외적으로 `mica_em` / `mica_em_ng`는 기존 MICA-EM 전용 로직을 유지합니다.

### 4-2. 폭탄 (`BOMB.<key>`) & 대함미사일 (`ASHM_*`)

- **폭탄 (`BOMB.<key>`)**: `name`, `lb`, `dmg`, `radius`(폭발 반경 m), `guided`(정밀유도 여부), `laser`(레이저 유도 여부), `cd`(항력계수)를 실기 중량·탄두 기준으로 입력합니다.
- **대함미사일 (`ASHM_*`)**: `key`, `name`, `lb`, `speed`, `accel`, `turn`, `skimAlt`, `terminalSkimAlt`, `popupDist`, `seekerRange`, `fov`, `hp`, `radius`, `dmg`, `life`, `weaveRange`, `weaveDeg`, `weaveFreq`를 모두 입력하고 `ashmSpec(ac)`에 연결합니다.

### 4-3. 무장 추가 시 필수 연동 6곳

1. `public/game/data/core.js`: `WPN` / `BOMB` / `ASHM_*` 정의 + `massKg()` 중량 계산 경로 확인 (`sim/core.js`).
2. `public/game/data/techtree.js`: 현실(비가상) 무장이라면 **운용하는 모든 국가의 `TECH_TREE_WEAPONS` 노드**에 해금 항목 추가.
3. `public/game/data/pylons.js`: `PYLON_WPN` 메타(중량·표시명·슬롯 타입), 기체별 `case` 옵션, `mapOptForTechTree` / `resolveIrWpnKey` 등 리졸버 연동.
4. `public/game/data/flavor.js`: `WPN_FLAVOR.<key>` 도감 설명 등록.
5. `public/game/sim/weapons.js` / `aa_missiles.js` / `ag_missiles.js`: 발사·유도·명중 경로 및 특수 시커 동작 연결.
6. `electron/mp-server.cjs`: 특수 무장일 경우 `resolveMaxWeaponDamage()` 및 `getCapitalRoleDamageProfile()` 위력 상한 일치 확인.

---

## 5. 금지 패턴 (실제 버그 재발 방지 목록)

1. **`typeof foo === 'function'` 뒤에 존재하지 않는 함수명 방치 금지**: `airRho`(→`dens`), `killPlayer`(→`killAc`), `getEngineCount`(→`getEngineCountAc`), `getAircraftGen`(→`getAircraftGenNum`), `getGunVisualProfile`(→`getGunCaliberVisual`), `resetAirSubsystems`(→`repairAllSubsystemsFull`)처럼 오타가 `typeof` 가드 뒤에 숨어 기능이 통째로 비활성화됩니다. `audit.cjs`가 이를 자동 차단합니다.
2. **`proj(pos)` 반환값의 3번째 원소(`sp[2]`) 참조 금지**: `proj(p)`는 화면 좌표 `[sx, sy]`(길이 2) 또는 `null`만 반환합니다. 카메라 거리는 반드시 `V.dist(CAM.pos, worldPos)`로 계산합니다.
3. **가상 슈퍼기 과출력 금지**: 6세대 가상기는 동급 기준 기체(`X-02S`, `X-40`, `CFA-44`) 수준인 전투 중량 대비 추중비 `~1.7 ~ 2.0` 범위를 유지합니다.
4. **기체 `aStall`/`maxAoA`/`fcsAoA`에 도(deg) 숫자 직접 기입 금지**: 반드시 `* D2R`을 곱합니다.
5. **멀티플레이어 서버에서 클라이언트 주장 `hpMax`·`pos`·`dmg` 무검증 수용 금지**: 반드시 `resolveServerHpMax`, `validatePeerStateUpdate`, `resolveMaxWeaponDamage`, `sanitizeCustomLoadout`을 거칩니다.
6. **기체 정의에 임의의 `envelope` 수동 테이블이나 비표준 `wDamp` 개별 필드 난립 금지**: 성능 한계는 표준 공력·추력 필드에서 `sim/envelope.js`가 자동 파생하며, `ac._env` 같은 밑줄 캐시는 체크포인트·리플레이에 저장하지 않습니다.

---

## 6. 최종 검증 실행 (커밋 전 필수)

```bash
node scripts/audit.cjs
node scripts/flight_bench.cjs --verify-determinism
```
- `audit.cjs`에서 **0 errors**가 출력될 때만 작업을 완료합니다.
- `audit.cjs`는 전 기체 `swing` 스키마·라디안 단위·`prereq` 참조·`AIRCRAFT_DATALINK` 문자열·`AC_GUN_MUZZLES` 누락·2D-TVC `gYaw===0`·전 기체 `ac._env` 유한성·`FM_V2` ON 전 기체 비행 `NaN` 여부 및 G 제한 준수·`typeof` 미정의 함수 호출·서버 검증 로직까지 자동 검증합니다.
- 비행 모델·공력·엔진·AI 기동을 수정했을 때는 `node scripts/flight_bench.cjs`로 기준선(`docs/flight_baseline.json`) 대비 해수면/3km/10km 성능 변화와 `stepPlayer`·`flyAI` 틱 비용을 함께 확인합니다.
