# The Unsung Ace — 구현 명세서 (기체·시스템·기능 추가 시 반드시 지킬 것)

> **이 문서의 목적**: 기체, 날개, 엔진, 조종계, 센서, 무장, 멀티플레이, UI 등을 추가하거나 고칠 때 **무엇을 어디까지 맞춰야 하는지**를 코드 근거와 함께 못 박아, 다른 작업자(사람이든 에이전트든)가 이어서 작업할 때 오류가 늘어나는 것을 막는다.
>
> **작성 기준**: 2026-12-19 시점의 코드를 직접 읽고, 일부는 실행해서 확인했다. 줄 번호는 그 시점 기준이며 코드가 바뀌면 어긋난다. 줄 번호보다 함수·표 이름을 신뢰할 것.

---

## 0. 읽는 법

### 0.1 문서 우선순위
1. `AGENTS.md` (고증, 도감, 무장 등록, audit 의무). 항상 최우선.
2. **이 문서**.
3. `AIRCRAFT_WEAPON_AUTHORING_GUIDE.md` (스키마 템플릿). 이 문서와 충돌하는 항목은 **부록 B**의 정정을 따른다.
4. 기능별 명세(`docs/MP_*_SPEC.md`, `docs/STEALTH_ROLES_PENETRATOR_SPEC.md`). 단, 구현이 끝난 명세는 코드가 우선이다(부록 B 참고).
5. 코드. 문서와 코드가 다르면 코드가 현실이다. 다만 코드가 문서와 달라진 사실을 발견하면 이 문서를 고친다.

### 0.2 표기
| 표기 | 뜻 |
|---|---|
| **MUST** / 금지 | 어기면 버그이거나 다른 시스템이 깨진다. |
| **SHOULD** | 어겨도 당장 깨지지 않지만 품질·고증이 무너진다. |
| `[AUDIT]` | `node scripts/audit.cjs`가 자동으로 잡는다. |
| `[수동]` | audit이 잡지 못한다. 작성자가 직접 확인하고 보고해야 한다. |
| `[부채]` | 현재 코드가 이미 이 규칙을 어기고 있다(부록 A). **선례로 삼지 말 것.** |
| `unverified` | 조사했으나 확정하지 못함. |

### 0.3 가장 중요한 사실 하나
이 코드베이스는 **필드를 빠뜨려도 크래시하지 않고 조용히 기본값으로 동작하는 곳이 많다.** 그래서 "돌아가니까 맞겠지"가 통하지 않는다. 대표 사례:

| 빠뜨린 것 | 실제로 일어나는 일 |
|---|---|
| `AIRCRAFT_WING_TYPE` 미등록 | `SWEPT_WING`으로 처리 (`getWingPlanformSpec`) |
| `RADAR_PROFILE` 미등록 | F-16C 레이더로 처리 (`getRadarProfile`) |
| `AIRCRAFT_DATALINK` 미등록 | `LINK16`으로 처리 (`getAircraftDatalink`) |
| `AIRCRAFT_RWR` 미등록 | `DIGITAL`, 회피 등급 3 |
| `NO_HMD_AIRCRAFT` 미등록 | HMD 있음으로 처리 |
| `AIRCRAFT.rwrDeg` 누락 | RWR 방위가 `NaN` |
| 서버 `AIRCRAFT_GEN_MAP` 미등록 | 세대 4.0으로 처리 (PT 비용·피해 배율 영향) |
| 서버 `AIRCRAFT_ROLE_MAP` 미등록 | `MULTIROLE`로 처리 |
| `swing` 필드 일부 누락 | `normalizeSwing`이 0.68~0.76배 기본값으로 채움 (NaN 아님) |
| `getWaveDragProfile`의 군 목록에 없음 | AB 보유 초음속기는 중간 항력 군, AB 없는 기체는 아음속 공격기(A-10급) 프로파일 (§4.3) |
| 모델 `intake`에 모르는 문자열 | 흡입구가 그려지지 않음 |

**새 기체·기능을 만들 때는 "크래시가 없다"가 아니라 "모든 표에 명시 등록했다"를 완료 기준으로 삼는다.** 전체 등록 목록은 §11.

---

## 1. 공통 원칙 (모든 변경에 적용)

| # | 원칙 | 이유 |
|---|---|---|
| P1 | **한 사실은 한 곳에서만 정의한다.** 서버와 클라이언트가 같이 읽어야 하는 값은 공용 파일로 뺀다 (`asm_routes.js`, `saboteur.js` 방식, §12.4). | 같은 값을 두 곳에 쓰면 반드시 어긋난다(해군 HP 1200 vs 1420 사건). |
| P2 | **표준 스키마와 표준 단위만 쓴다.** 각도 `rad`(`* D2R`), 추력 `N`(`* LBF`), 질량 `lb`, 면적 `m²`. 가변익 후퇴각만 `deg`. | 도 단위 입력은 양력·실속을 붕괴시킨다. |
| P3 | **조용한 폴백을 믿지 않는다.** §0.3 표의 모든 항목을 새 기체에 **명시적으로** 등록한다. | 크래시 없이 틀린 값이 들어간다. |
| P4 | **데이터 ↔ 3D 모델 ↔ 서버 미러 표가 서로 일치해야 한다.** 일치를 코드가 강제하지 않는 곳이 대부분이다. | 엔진 수, 날개 후퇴각 범위, 세대 값 등이 어긋나도 audit은 통과한다. |
| P5 | **하드코딩된 키 목록을 전수 확인한다.** 새 기체를 `getWaveDragProfile`, `getHighAoaBleedMul`, `useTrueLiftDir`, `HEAVY_GEAR_KEYS`, `REVERSER_KEYS`, `AIRBRAKE_MAP`, `FLIR_AIRCRAFT_SET` 등에 넣을지 판단하고 결과를 기록한다. | 목록에 없으면 기본값이 적용되고, 기본값이 부적절한 경우가 많다. |
| P6 | **새 상태 필드는 "저장 / 리플레이 / 멀티플레이 동기화"를 각각 넣을지 말지 결정해 기록한다.** 누락해도 오류가 없다. | 값이 조용히 기본값으로 돌아간다(§13). |
| P7 | **AI와 원격 기체가 같은 필드를 어떻게 쓰는지 확인한다.** 플레이어 경로만 고치고 끝내지 않는다. | 예: AI는 가변익 후퇴각을 쓰지 않고, 적 AI 레이더는 기체별 `RADAR_PROFILE`을 거의 쓰지 않는다. |
| P8 | **파생형 기체는 객체를 복사한다.** `Object.assign({}, AIRCRAFT.x, {...})`는 얕은 복사라 `swing`, `tvc`, `loadouts`가 원본과 같은 객체를 가리킨다. 중첩 객체는 새로 만든다. | 한쪽을 고치면 다른 쪽도 바뀐다(`su24`↔`su24mp`, `xfa27`↔`xfa27rail`). |
| P9 | **다른 기체의 3D 모델·표를 별칭으로 재사용하지 않는다.** 같은 형상이 필요하면 팩토리 함수를 한 번 더 호출해 별개 객체를 만든다. | `initAircraftRigs`가 별칭 객체의 `modelKey`를 마지막 키로 덮어쓴다. |
| P10 | **전역 로드 순서를 존중한다.** 파일 최상위에서 나중에 로드되는 전역을 평가하지 않는다(§15). | `ReferenceError` 또는 조용한 상속 오류. |
| P11 | **변경 후 `node scripts/audit.cjs`는 오류 0건이어야 한다.** `ws` 를 못 찾으면 의존성 미설치이므로 `npm install` 후 다시 실행한다. 비행·공력·엔진·AI를 건드렸으면 `node scripts/flight_bench.cjs --verify-determinism`도 실행한다. | AGENTS.md §4 의무. |
| P12 | **audit이 못 잡는 불변식을 새로 만들면 audit에 추가한다.** 못 잡는 항목은 보고서에 "수동 확인"으로 적는다. | AGENTS.md §4. |
| P13 | **추측으로 수치를 넣지 않는다.** 실기는 실기 근거, 가상기는 동급 기준기 범위(§3.3)를 따른다. | AGENTS.md §1~§3. |

---

## 2. 작업 유형별 완료 정의 (Definition of Done)

변경 유형을 정하고, 해당 체크리스트(부록 C)를 모두 통과해야 "끝"이다. 끝났다고 보고할 때는 **무엇을 audit이 잡았고, 무엇을 수동 확인했고, 무엇을 확인하지 못했는지**를 구분해서 적는다.

| 유형 | 반드시 읽을 장 | 체크리스트 |
|---|---|---|
| 신규 고정익 기체 | §3, §4, §5, §7, §8, §9, §11 | 부록 C-1 |
| 가변익 기체 추가·수정 | §6 + 위 | 부록 C-2 |
| 날개 평면형 타입 추가·수정 | §5 | 부록 C-3 |
| 엔진·추진·조종계 변경 | §3, §4 | 부록 C-4 |
| 센서(레이더·RWR·IRST·HMD·DL) 변경 | §9 | 부록 C-5 |
| 무장 추가·수정 | §10, `AIRCRAFT_WEAPON_AUTHORING_GUIDE.md` §4 | 부록 C-6 |
| 서버 메시지·서버 권위 기능 | §12 | 부록 C-7 |
| 키 입력·HUD·UI 추가 | §14 | 부록 C-8 |
| 저장되는 상태 필드 추가 | §13 | 부록 C-9 |

---

## 3. 기체 기본 데이터: 중량·추진·공력·한계

### 3.1 표준 필드 (모두 `AIRCRAFT.<key>` 안)

단위 규칙: 상수 `LB=0.45359237`, `LBF=4.4482216`, `G0=9.80665`, `D2R`, `R2D`는 `data/core.js` 상단에 있다. 시뮬레이션은 고정 `DT=1/60`이며 프레임당 최대 3스텝이다. `stepWorld`는 세 번째 인자(dt)를 무시한다.

| 필드 | 단위 | 규칙 | 소비처 | 틀렸을 때 | 검사 |
|---|---|---|---|---|---|
| `emptyLb`, `fuelLb` | lb | 실기 공허중량·내부연료. `massKg()`가 `(empty + fuel*연료%) * LB`에 외부 연료·무장을 더한다. | `sim/core.js massKg`, 엔벨로프(`empty + 0.5·fuel`), AI(`empty + 0.65·fuel + 1800`) | 비표준 `dryMass`/`massLb` 사용 시 질량 NaN(커밋 bbb0531) | [AUDIT] 전 기체 20틱 NaN(4f-3) |
| `wetN`, `dryN` | N | `wetN ≥ dryN`. AB가 없으면 **`wetN === dryN`, `abMul: 1`** 로 쓴다. `noAb: true`는 아음속 공격기 판정(`getAirframeCombatProfile`)·`qMax` 등에도 쓰이므로 **1~2세대 클래식 제트에는 붙이지 않는다.** | `thrustAt`, `hasAfterburnerAc(ac)`(`wetN > dryN×1.001`이고 `noAb` 아님)가 AB 장비를 판정하고 없으면 AB 토글을 거부한다 | `wet==dry`인데 AB를 켤 수 있으면 추력은 그대로고 연료만 `abMul×2.4`배로 탄다 | [AUDIT] (3b: `noAb`면 `wet===dry`, AB 없으면 `abMul===1`) |
| `burnDry`, `abMul` | lb/s, 배율 | `burnDry` = 건식 최대 소모율. AB 소모 = `burnDry·abMul·2.40·(0.75+0.25·abFrac)`. AB 기체 `abMul`은 대체로 2.1~3.1. | `sim/core.js` 연료 소모 | 값이 작으면 AB 지속시간이 비현실적으로 길다. | [수동] |
| `S` | m² | 익면적. 기존 분포 17~478, 중앙 46.5. | 양력·항력, 엔벨로프, AI 실속 판정 | 작으면 AI가 상시 실속(`ai.js reqAoA = reqCl/clA`) | [수동] |
| `cd0`, `k` | 무차원 | `cd0` 0.0085~0.03, `k` 0.044~0.20. 엔벨로프에서 `cd0 ≥ 0.005`, `k ≥ 0.015`로 하한 처리. | 항력, 엔벨로프 | 작으면 최고속·지속G 과대 | [수동] |
| `clA` | **1/rad** | `0.080 * R2D` 형태. | `clOf` | 도당 값(`0.08`)을 그대로 넣으면 양력이 거의 0 | [수동] |
| `aStall`, `maxAoA`, `fcsAoA` | **rad** | `* D2R` 필수. **`aStall < 1.25`, `maxAoA < 1.60`, `fcsAoA ≤ maxAoA`.** | `clOf`, FBW, 엔벨로프(`min(fcsAoA, aStall)`) | 도 단위 입력 시 붕괴 | [AUDIT] 한도 `aStall≤1.25`, `maxAoA≤1.65`, `fcsAoA≤1.50` (4f-2). 주의: 코드가 `aStall>1.4`, `maxAoA>1.6`이면 도 단위로 보고 **자동 변환**하므로(`normalizeAircraftSpecs`) 1.4 이하의 도 단위 실수(예 `aStall: 1.3` = 1.3도)는 걸러지지 않는다. |
| `clMax` | 무차원 | 실속 시 양력 감소는 `stallDrop`이 있으면 하한 0.38, 없으면 0.7. | `clOf` | | [수동] |
| `pr`, `rr`, `yr` | **rad/s** | `* D2R` 필수. | `stepPlayer` 조종 응답 | 도 단위 입력 시 조종이 거의 안 됨 | [수동] |
| `fcsG` | G | FBW G 제한. `effFcsG = min(fcsG[+2·tvcPow], 엔벨로프 nInst[+tvc.g])`, 하한 1.25. AI·윙맨은 `clamp(fcsG, 6, 10.5)`. | `stepPlayer`, `flyAI` | | [수동] |
| `structG` | G | **`structG ≥ fcsG`**. `gAbs > structG`가 0.5초 지속되면 손상. | `stepPlayer` | | [수동] (현재 전 기체 만족) |
| `hp`, `gearH` | | `gearH > 0` 필수(접지 높이 `deck+gearH`). | 피격·접지 | `gearH` 불일치 시 지면에서 뜨거나 파묻힘 | [AUDIT] `gearH > 0` |
| `supercruise` | bool | **실기에서 AB 없는 초음속 순항이 실전 입증된 기체만 `true`.** AGENTS.md §1-2. | `thrustAt`(건식 램 `1+0.5·clamp(M−0.4,0,1.3)`), `getWaveDragProfile`(프로파일 0.017), 엔벨로프, AI Ps, 플레이어 게이팅(`supercruise && !p.st.bomb && stDrag<0.006`) | 외부 스토어를 달면 슈퍼크루즈는 사라진다. | [수동] |
| `ramRecovery` | `{startMach, fullMach, relief, endMach?}` | **공개 최고 속도보다 느린 기체에만** 쓴다. 고마하에서 고도에 따른 추력 감쇠 지수(0.7)를 최대 `relief`(≤0.65)만큼 줄인다. `startMach` 이하 0, `fullMach` 이상 최대(smoothstep), `endMach-0.3~endMach` 구간에서 0으로 페이드. 현재 sr71a·f4e·f4ej_kai. | `thrustAt` (`altDecayRelief` 옵션과 큰 쪽 사용) | 이미 공개 속도에 도달하는 기체(f15·f16·f22·su27·f35c·mig25rb·mig31 등)에 쓰면 과속한다. 값은 반드시 **실제 연료 질량**(초기 연료의 절반 등)으로 고도 유지 장기 시험(300~400초, 시작 속도를 바꿔)을 해서 맞춘다. 연료를 99999처럼 크게 넣으면 기체가 수 배 무거워져 결과가 틀어진다. | [AUDIT] 필드 범위·허용 목록(3b), 고마하 효과·저속 무변화·SR-71A 24km 순항(4b-10) |
| `noAb` | bool | AB 없는 기체. | `thrustAt`, `qWallCdAt`(qMax 36000 Pa) | | [수동] |
| `gun`, `gunName`, `gunRate`, `gunDmg` | | `gun > 0`이면 `AC_GUN_MUZZLES.<key>` 필수. | 기총 | | [AUDIT] |
| `rwrDeg` | deg | **숫자 필수.** | `stepRwr` (`sensors.js:1899-1902`) | 누락 시 RWR 방위 NaN | [AUDIT] (3b) |
| `tvc` | `{g, gNeg, gYaw, drag}` | **2D 노즐은 `gYaw: 0`, 3D 노즐만 `gYaw > 0`.** | `stepPlayer` TVC 블록, 조종 요 효율 | | [AUDIT] 단 `f22 f15smtd su47` 3기만 검사 |
| `hasThrustReverser` | bool | 실기 보유 기체만. 코드는 `f15smtd`와 `tornado*` 키를 하드코딩으로도 허용한다(`core.js:2736,2789`). 지상 제동 분기는 `ac.hasThrustReverser`만 본다(`:3547`). | | | [수동] |
| `hasViff`, `stovlMaxN`, `viffMode`, `viffMaxKt`, `viffAutoRetractKt`, `viffAngles`, `viffRate` | | VTOL/STOVL(§4.7) | | | [수동] |

### 3.2 코드가 읽지 않는 / 쓰면 안 되는 필드

| 필드 | 실태 |
|---|---|
| `dryMass`, `abN`, `milN`, `sfcDry`, `rollMax` | 표준이 아님. NaN 또는 무시. |
| `heliMaxSpd`, `heliClimb`, `heliYawRate`, `heliPitchMax`, `heliRollMax`, `heliNoIrHeat`, `vtolHoverThrustMul` | **어떤 코드도 읽지 않는다** (grep으로 확인). 가이드에 있으나 무효. 헬기 스키마는 `rotorSpec`(§4.9). |
| `isGen6`, `isGen7` | `qWallCdAt`에서만 읽고 어디서도 설정하지 않아 해당 분기는 죽은 코드. |

### 3.3 파생 수치 점검 (기체를 추가하면 직접 계산해서 보고)

아래 수치는 **2026-12-19 기존 기체의 실측 분포**(내부 연료 50%, 무장 없음)이며 "허용 범위"가 아니라 **이상치 탐지용 참고선**이다. 벗어나면 이유를 보고서에 적는다.

| 항목 | 기존 분포 |
|---|---|
| AB 추중비 | 4세대 중앙 1.03, 4.5세대 1.24, 5세대 1.16, 6세대 1.54(상위 10% 1.99) |
| 건식 추중비 | f16 0.82, f15 0.93, f22 0.90, su27 0.72, su57 0.84, f35c 0.73 |
| 6세대 가상 기준기 (AB/건식) | x02s 1.94/1.28, x40 1.92/1.40, cfa44 1.72/1.09 |
| 날개하중 | 중앙 333 kg/m² (하위 10% 228, 상위 10% 473) |
| 연료 비율 `fuel/(empty+fuel)` | 0.23~0.76, 중앙 0.33 |
| 등가 SFC `burnDry·3600/dry(lbf)` | 10~90% 구간 0.26~0.67, 중앙 0.58 |
| AB 지속시간(내부 연료) | 대체로 5~10분 (f16 5.4분, f15 5.2분, f22 5.5분) |
| 이륙 시간 | 중앙 8.9초. 활주로 가용 약 3800m |
| 접근속도 | `vref = 1.35·vs`가 최대 204 kt. 접지 한도 `LAND_LIM = {maxSink 10 m/s, maxSpeed 150 m/s}` |
| 서버 순간이동 판정 | 위치 변화가 `maxSpd·max(dt,0.25)·1.5+950`을 넘으면 거부. `maxSpd` 기본 1120 m/s. 현재 최고 M2.7로 여유 있음 |

**가상기(6·7세대, 오리지널)**: 동급 기준기(`X-02S`, `X-40`, `CFA-44`)와 같은 추중비·중량·항력·내구도·선회 범위를 유지한다(AGENTS.md §3). 가이드 §5-3의 "추중비 약 1.7~2.0"과 위 표가 일치한다. 배틀패스·특수 해금이라는 이유로 올리지 않는다.

### 3.4 국가 교리가 걸리는 값
`TECH_TREE_AIRCRAFT[key].nation`에 따라 `fuelBurnMul`(미국 0.96), `fuelCapMul`(중국 1.10), `accelMul`(일본 1.05) 등이 적용된다(`techtree.js:100-107`). **`TECH_TREE_AIRCRAFT` 노드가 없으면 미국 교리가 적용되고, NCTR·세대 계산은 gen 4.0으로 떨어진다.** 현재 `bm335`가 노드 없음 `[부채]`.

### 3.5 연료·낙하탱크
- 고도 보너스: 6500m 초과 소모 −22%, 1800m 미만 +16%(`core.js:65`).
- 낙하탱크: 개당 2000 lb, 빈 탱크 260 lb로 전역 고정(`profiles.js:1506`). 장착 불가 기체는 `pwmk1`, `tu22`.
- 연료 덤프는 없다. 빙고 경고는 내부 연료 15% 미만 음성뿐.

---

## 4. 공력·조종계·비행 모델

### 4.1 비행 모델 v2와 엔벨로프
- `FM_V2`(`data/core.js`)와 `sim/envelope.js`는 **기체 정의에 새 필드를 요구하지 않는다.** `emptyLb fuelLb wetN dryN S cd0 k clA aStall clMax fcsAoA fcsG swing supercruise noAb`에서 최초 조회 시 `ac._env`(고도 0~20km 2km 간격 × 마하 0.2~2.6 0.1 간격 = 275칸 `Float32Array`)를 지연 생성한다. 따라서 이 필드가 틀리면 플레이어 FBW와 AI 기동이 **동시에** 틀어진다.
- 순간 최대 G(`nInst`)는 `clOf(min(fcsAoA, aStall))`·`S`·질량에서, 지속 G(`nSust`)는 `thrustAt`·`cd0`·`k`·`waveCD`·`qWallCdAt`에서 나온다.
- **런타임에 기체 스펙을 바꿨다면 `invalidateAircraftEnvelope(ac)`를 호출한다.** 현재 정의만 있고 호출처가 0건이다(`envelope.js:148`).
- 가변익 기체는 엔벨로프가 후퇴각을 **마하에 대해 선형**으로 스케줄한다(`_evalSweepAtMach`). 실제 `swingAutoTarget`은 smoothstep이고 액추에이터 지연이 있어 둘은 다른 곡선이다(§6.2, §6.4).
- 캐시 필드(`ac._env`, `ac._sonicCd`)는 `_` 접두사이며 체크포인트·리플레이에 저장하지 않는다. 단 **자동으로 걸러내는 코드는 없다**(§13.2).

### 4.2 조종 응답
- `baseEff = clamp(EAS/120, 0.15, 1)`, `EAS = V·√(ρ/ρ0)`. 고고도에서 조종이 자연스럽게 둔해진다.
- 함재기(`CARRIER_CAPABLE_AC`)는 `LOW_SPEED_STABILITY_SPEC`가 효율 하한 0.56, 82 m/s에서 만점으로 끌어올린다(`profiles.js:290`).
- 2차 응답: `wn = min(18, max(1.5, 2.15·wDamp))`, `wDamp = 8`(RSS 기체는 FCS OFF일 때 `rss.damp`). 상태 `p.w`(각속도), `p.wd`(각가속도).
- **즉각 응답(zero-lag)** 기체는 `ZERO_CONTROL_LAG_AC`(`profiles.js:1333`: `x40 cfa44 pwmk1 adfx02`)와 `techtree.js:5891`(`x02s`), `:6046`(`adf11f`)이 push한 항목뿐이다. 일반 기체는 zero-lag를 쓰지 않는다.
- FBW 피치 상한: `sqrt(effFcsG²−1)·G0/max(V,45)`.
- FCS가 켜져 있고 `aoa ≥ fcsAoA`이며 TVC가 꺼져 있으면 피치 업이 막힌다(`core.js:3357`).
- G-LOC 임계값(`missions.js:5978`): 일반 5.5G, 6세대 실존 14G, 가상 6세대 24G.
- **상태 초기화**: `p.w = [0,0,0]`과 함께 반드시 `p.wd = [0,0,0]`을 초기화한다(스폰 `core.js:375`, 접지 `:3573-3574`, 헬기 매 틱). `[AUDIT]` 체크포인트 `wd` 유한성.

### 4.3 기체별로 따로 등록하는 프로파일 표 (새 기체에 대해 전부 판단)

| 표 | 위치 | 미등록 시 |
|---|---|---|
| `THROTTLE_AIRBRAKE_PROFILE` | `profiles.js:46` | 기본(thr/sb 속도 0.5) |
| `ENERGY_FIGHT_PROFILE` | `profiles.js:298` | 기본값 |
| `SPEED_AGILITY_PROFILE` | `profiles.js:3302` | **F-16 값으로 대체** |
| `RSS_PROFILE` | `data/core.js:458` | RSS 없음 |
| `FLAP_SPEC.fighterKeys` / `manualCombatKeys` | `profiles.js:243-281` | **AUTO 플랩이 없는 일반 3단 플랩.** 파생 기체는 `_bpCopyAircraftTables`가 복사 |
| `SUBSYS_SPEC.liftingBodyAc` | `profiles.js:1401` | 날개 한쪽 소실 시 생환 불가 처리 |
| `getWaveDragProfile(key)` | `pylons.js` (`WAVE_DRAG_FAMILY` + 군 목록) | 변형기는 원형기 군, 그 밖의 AB 보유 초음속기는 중간 항력(`peak 0.056`), AB 없는 공격기·VTOL·폭격기·클래식 제트는 아음속 공격기 프로파일(`peak 0.088`) |
| `getHighAoaBleedMul(key)` | `pylons.js` | 1.05 |
| `useTrueLiftDir` | `core.js:3604` | 일반 양력 방향 (`b1b b2a tu22 ac130 h6k h20 pakda`만 true) |
| `FLIR_AIRCRAFT_SET` / `hasFlirSystem` | `sim/core.js:45` | `genIdx ≥ 4` 아니면 FLIR 없음 |
| `HEAVY_GEAR_KEYS`, `REVERSER_KEYS`, `AIRBRAKE_MAP` | `aircraft_rig.js:1421-1422`, `:532-643` | 기본 기어, 역추력 표시 없음, `fuselageSide` 에어브레이크 |

**`getWaveDragProfile`**: 예전에는 목록에 없는 기체가 모두 `peak 0.088`을 받아 `f15e`가 M0.93(해수면)에 묶였다. 지금은 ① 변형기를 `WAVE_DRAG_FAMILY`로 원형기 군에 연결하고 ② 목록에 없어도 애프터버너 보유 초음속기(클래식·폭격기 제외)는 `peak 0.056`을 받는다. **`[AUDIT]` 3b가 'AB 보유 초음속기가 0.088을 받으면' 실패시킨다.** 새 고속 기체는 최고속을 `flight_bench`로 측정하고, 의도와 다르면 군 목록에 키를 추가한다. 실측(AB, 45초 가속 시험) 예: `f15e` 해수면 M0.93→0.98·3km M0.96→1.29, `f35a` 3km M1.36→1.47, `su30sm2` 3km M0.98→1.44, `mig25rb` 3km M0.94→1.40. **45초 시험은 최고속 수렴 전 값이라 절대 최고속은 별도 검증이 필요하다.** `mig21`·`ja37`·`sr71a`는 아직 10km M1.0~1.1에 머문다(원인은 항력이 아닌 추력·가속 쪽일 수 있음, unverified).

### 4.4 슈퍼크루즈 / AB / 추력 모델
- 건식 추력: `dryN·(0.04+0.96t)·altFactor·ramDry`, `altFactor = (ρ/1.225)^0.7`. 일반 기체는 M0.92 이상에서 건식 추력이 붕괴(`ramDry`)하고, 슈퍼크루즈 기체는 `1+0.5·clamp(M−0.4,0,1.3)`.
- AB: `thr ≥ 0.5`에서만 켜지며 `wetMin = max(dry50·1.25, 0.76·wetN)`에서 `wetN`까지 보간. 스로틀이 0.5 아래로 내려가면 자동 해제.
- 추력 자체에는 스풀이 없다. 스로틀·에어브레이크 속도는 `THROTTLE_AIRBRAKE_PROFILE`이 입력단에서 처리한다.
- **램 압축 추력 회복 (`ramRecovery`)**: `altFactor`의 지수 0.7은 20km 이상에서 모든 기체를 아음속으로 떨어뜨린다. 실기가 더 빠른 기체(SR-71A J58 블리드 바이패스 터보램제트, MiG-25/31, F-4)만 고마하에서 이 지수를 줄여 보정한다. 램 배율을 따로 곱하는 방식은 마하 5~8까지 과속해서 쓰지 않는다.
  - 공개 기준: SR-71A 순항 마하 3.2(NASA FS-030, 기록은 3.3), MiG-25 운용 한계 2.83, MiG-31 2.83, F-4E 2.23.
  - 시험값(고도 유지 300~400초, 연료 50%): sr71a 24km M3.0~3.3(조정 전 0.9 이하로 고도 유지 불가), 20km M3.0~3.2, f4e·f4ej_kai 11~13km M2.14~2.28(조정 전 1.73~1.84). 3km 이하 속도는 변하지 않는다.
  - yf12a(YF-12A, 배틀패스 S7 T15): 공개 기준 1965-05-01 기록 비행 3,331km/h(M3.1대), Wikipedia 제원 최대 M3.35, J58(JTD11D-20A) 2기 건식 20,500 / AB 31,500lbf. SR-71A와 같은 `ramRecovery { startMach 1.2, fullMach 2.8, relief 0.25, endMach 3.5 }`를 쓴다. 시험값(고도 유지 300초, 연료 50%, 시작 M2.8, 거버너 3.2): 20km M3.15, 22km M3.17, 24km M3.18 (거버너를 빼면 22km M3.32).
  - xb70a(XB-70A, 배틀패스 S6 T15): 공개 기준 최대 M3.1, 순항 M3.0(Wikipedia XB-70, 1965-10-14 M3.02 도달), YJ93-GE-3 6기 건식 19,900 / AB 28,000lbf. 추중비(AB, 연료 50%)가 약 0.43으로 SR-71A(0.63)보다 낮아 `ramRecovery { startMach 1.2, fullMach 2.8, relief 0.38, endMach 3.4 }`를 쓴다(0.30에서는 20km M2.79에 머묾). 시험값(고도 유지 300초, 연료 50%, 시작 M2.8, 거버너 3.1): 무장 없음 20km M2.98, 21km M3.03 / Skybolt-C 2발 + T-12(HARD 외부 항력) 20km M2.82 / 시작 M2.0이면 400초 뒤 M2.57(가속 중).
  - 시작 속도에 따라 도달 마하가 다르다(M1.5에서 시작한 SR-71A는 20km에서 2.6~2.9에 머문다). 시험은 시작 마하를 바꿔 본다.
  - mig25rb(보정 없이 13~17km M2.7~2.9, 공개 한계 2.83)와 mig31·mig31k(보정 없이 M3.07 이상)는 이미 공개 속도에 도달하므로 이 필드를 쓰지 않는다.
  - 미해결: mig21(MiG-21bis)은 램 보정(0.5)으로도 M1.4 수준이라 추력·항력 데이터 자체의 문제로 보인다. 실기 엔진(R-25-300) 수치 확인 후 별도 처리. 과속 기체(f35c M2.4 vs 공개 1.6, f22, f16)는 이 필드의 대상이 아니다.
- **공개 최고 마하 거버너 (`AIRCRAFT_TOP_MACH`, `data/profiles.js`)**: 추력·항력은 고증값 그대로 두고, 실기보다 빠른 과속을 `thrustAt`이 막는다. 표 값 -0.10 ~ +0.10 마하 구간에서 추력을 5%까지 줄이고(smoothstep), 그 위에서는 중력(급강하)만이 속도를 더한다. 거버너는 고정 흡입구 압력 회복 손실, 구조·열 한계, FCS 속도 제한을 한 값으로 대신한다.
  - 값은 고고도 최대속도(공개 제원). F-35 계열 1.6, F-16 2.05, F-15 2.5, F-22 2.25, Su-57 2.0, MiG-31 2.83, F-4 2.23, MiG-21 2.05, B-1B 1.25, SR-71A 3.3 등. 공개 수치가 없는 6세대 실존 계획기는 2.5, 가상기 3.0(ADF-11F 3.5, PAK-DP 4.0)으로 **설정**했다. 소유자가 바꿀 값이다.
  - 표에 넣지 않는 기체: 아음속 공격기·수송기·VTOL(`noAb`, qMax 한계가 따로 있음), 1세대 아음속 클래식, MiG-25RB(전용 리미터 `mig25MachLimit`), bm335. 새 기체는 표에 넣거나 audit 부채 목록(감소만 가능)에 들어간다.
  - 시험(연료 50%, 고도 유지 240초): 거버너 적용 후 최고속도는 표 값 -0.04 ~ +0.02. 3km 이하 속도는 거의 변하지 않는다(`flight_bench` 변화 1.3% 이하).
- **FCS 1G 트림**: 스틱을 놓으면 FCS가 1G 받음각 `a1g`를 유지한다. 실제 양력식과 같은 항을 모두 써야 수평이 유지된다: `a1g = ((W·cosγ − T·sinα) / (q·S·geLiftMul·liftMul·highAltLiftMul) − cl0) / clA` (`cl0` = 기어 + 플랩 + 함재 접근 보너스). 이전에는 곱 배율과 `cosγ`, 추력 수직 성분이 빠져 모든 기체가 스폰 후 서서히 상승했다(F-16 30초 +2°, A-10 +10°). 지금은 30초 후 모든 기체의 비행경로각이 ±0.8° 이내에서 고정된다. 새 양력 배율을 `L` 계산에 추가하면 `a1g`에도 같이 넣는다.
- **MiG-21 항력**: 파생 폴백(F-35C급 `0.056/0.024`)은 얇은 델타익에 과해서 최고속도가 M1.74에 그쳤다. `WAVE_DRAG_FAMILY.mig21 = 'f16'`로 M1.9~2.0(공개 2.05). 긴급 AB(M>1·4km 미만 97kN)는 모델링하지 않는다.
- **F-16V 추력**: 31,500/19,200lbf는 실기 근거가 없어 F-16C와 같은 29,200/17,800lbf(F100-PW-229·F110-GE-129 급)로 낮췄다.
- 12km 건식 100%에서 슈퍼크루즈 기체는 M1.94~2.02(f22, su57), 일반 기체는 M0.98~1.0(f15, f16, f35c)에 수렴한다. 새 기체가 이 분리를 따르는지 확인한다.

### 4.5 TVC
- `p.tvcOn = ac.tvc && p.tvcToggle && !onGround`. 키는 **X**.
- 저속에서는 `min(tvc.g, fcsG)·tvcPow`로 보충, 그 이상에서는 `+2.0G`를 가산한다. 음의 방향은 `gNeg`.
- 요 편향은 `gYaw`로만 가능하다. 2D 노즐(`gYaw=0`)은 조종의 요 효율이 `baseEff`로 제한된다.
- 속도벡터 정렬은 **165 m/s 미만이거나 각오차 0.34 rad 초과일 때만** 적용된다(`core.js:3635-3650`). 이 조건을 넓히면 고속 G가 줄어든다(커밋 3905206, 21d3188). **건드리지 말 것.**
- `tvcPow`는 엔진 효율 × 연료 유무. 연료가 없으면 0.
- 실측 `tvc` 분포: `g` 6.4~12, `gNeg` 3.2~9, `gYaw` 0~6, `drag` 0.01~0.082.
- AOA 리미터 `hasAoaLimiter`(현재 `pwmk1`만)는 `AOA_LIMITER_SPEC`를 따로 쓴다.
- 3D 모델의 `nozzleStyle`(`tvc2d`/`round`)은 **노즐 모양만** 정한다. 2D/3D 편향 모드는 `ac.tvc.gYaw > 0` 여부로 정해지며 둘은 독립이다(실제로 `x40 f47 x02s` 등 3D 편향기도 `tvc2d` 노즐을 쓴다). 따라서 일치 검사는 하지 않는다. `ac.tvc`가 있고 `rig.vtol`이 없으면 리그가 TVC 노즐을 자동 구성하며 정적 `tailNozzle` 파트를 지운다(`aircraft_rig.js:1450-1466`). 이때 `flames`가 비어 있으면 노즐이 사라진다.

### 4.6 역추력
`thr`가 −0.20까지 내려가고 추력은 `−dryN·0.42·revFrac·altFactor·engMul`. 보유 기체는 실기 근거가 있을 때만(`tornado_*`, `ja37`, `f15smtd`).

### 4.7 VTOL / STOVL (`hasViff`)
- 필드: `hasViff`, `stovlMaxN`, `viffMode`(`STOVL_ONLY`/`COMBAT_VIFF`), `viffMaxKt`, `viffAutoRetractKt`, `viffAngles`, `viffRate`. `CARRIER_CAPABLE_AC` 등록 확인.
- 추력 블렌드: `T = T(1−blend) + max(T, stovlT)·blend`, `blend = min(angle/45, 1)`, `stovlT = stovlMaxN·(0.08+0.92t)`(`core.js:3195-3203`).
- 호버: `viffAngle ≥ 50`이면 고정익 1G 트림을 끄고 RCS 수평 유지를 쓴다(`:3339-3355`, 버그 수정 e61396f). **VTOL 90° 후방 피치업 버그가 한 번 있었으니 이 분기를 바꾸면 수직 호버 테스트를 직접 한다.**
- 수직 항력은 `viffAngle ≥ 55`에서 평판 항력 ×1.15.
- 함재 착함 특례: `viffAngle ≥ 35`이고 115 kt 이하면 와이어와 무관하게 성공(`systems.js:5631`).
- 호버 가능 여부는 풀연료 클린 기준 수직 추중비로 확인한다(f35b 0.96, yak141 1.19, harrier 1.05~1.17). **`stovlMaxN`이 없으면 일반 추력으로 동작한다**(`f35b_jp`가 해당).
- 체크포인트는 VIFF 각도·목표를 저장하지 않는다(복원 시 현재 값이 남음, unverified).

### 4.8 터보프롭
**물리 모델이 없다.** 추력은 일반 제트 곡선을 쓰고, 3D 모델의 `props`/`noNozzle`은 렌더 전용이다(`ac130`: `noAb`, `wetN==dryN`). 터보프롭 기체는 `noNozzle: true`, `flames: []`, `props: [[x,y,z],...]`를 쓰고, `props.length ≥ 3`이면 `eng1..N`에 연결된다(`world.js`). 프로펠러 개수와 엔진 수를 맞춘다.

### 4.9 헬리콥터
- 스키마는 **`rotorSpec`** 뿐이다. 코드가 쓰는 필드: `coaxial`, `maxSpeedMs`, `maxClimbMs`, `maxPitchDeg`, `maxRollDeg`, `yawRateDeg`, `etlSpeedMs`, `vrsSinkMs`(`heli_physics.js:320-329`). `rotorSpec`이 없으면 기본값(78 m/s 등).
- 리프트는 `rawTwr = wetN/(m·g)`를 [1.52, 1.92]로 클램프. 연료는 `burnDry`. 상승 한도 6800m 하드캡.
- 필수 연동: `isHeli: true`, `AIRCRAFT_CLASS`(`ATTACK_HELI`/`TRANSPORT_HELI`), `HELI_GUN_MOUNTS`, 서버 `HELI_AIRCRAFT`와 `AIRCRAFT_ROLE_MAP`, `AIRCRAFT_WING_TYPE = 'ROTORCRAFT'`, `RADAR_PROFILE`(`missions.js:6001`이 읽음), 헬기 손상 인형.
- 모델은 `buildRealisticAirframe`를 쓰지 않고 객체 리터럴(`parts`, `mainRotors`, `tailRotors`, `flames: []`, `noNozzle`)을 직접 만들며 `dims`/`anchors`가 없다.
- 헬기 감사는 지정된 6기만 검사한다(`audit.cjs:1694-1760`). 새 헬기는 개별 테스트가 필요하다 `[수동]`.

### 4.10 착륙·함재
- 접지 한도 `LAND_LIM`, 테일스트라이크 피치 15°(함재기 +3°), 뱅크 12°(함재기 15°). 기어 전개는 300 kt 미만에서만.
- 함재기 판정은 `CARRIER_CAPABLE_AC`(**`scenarios.js:1630`**, 가이드의 techtree/profiles 안내는 틀림). 와이어는 `CARRIER_LANDING_SPEC`(5개).
- 실제 함재 운용 여부(AGENTS.md §1-2)와 맞춰 등록한다.

### 4.11 비행 모델을 바꿀 때의 검증 절차
1. 변경 전: `node scripts/flight_bench.cjs`로 현재 값을 기록.
2. 변경 후: 같은 명령으로 비교, `--verify-determinism`으로 결정성 확인(두 번 돌려 정확히 일치해야 한다. 약 8초).
3. `docs/flight_baseline.json`은 `"fmV2": null`, 즉 **FM_V2 도입 이전 기준**이다. 기본 실행은 FM_V2가 켜져 있어 10km Gmax가 f16 −22%, f15 −24%로 나오는 것이 정상이다. 비교하려면 `--fm-v2=off`를 쓰고, 기준선 갱신(`--write-baseline`)은 **사람이 판단**한다.
4. `flight_bench`는 허용 오차나 실패 조건이 없고 델타만 출력한다. 수치 판단은 작성자 몫이다.
5. 기준 기체 8종(`f16 f15 su27 f18 tornado_ids b1b x40 x02s`)만 측정한다. 새 기체는 `REF_AIRCRAFT`에 일시적으로 넣어 측정한다.
6. `[AUDIT]` 4f-3(NaN, 20틱), 4f-3b(엔벨로프 유한성·`0 ≤ nSust ≤ nInst`, f16/f15/su27/f18의 3km M0.85 `nInst`가 `0.8~3.0×fcsG` 안, 30초 풀스틱 G ≤ `effFcsG+0.85`, 10km 롤이 해수면의 1.15배 초과, 2차 응답, AI 9G 10초 후 속도 ≤305). **4f-3의 20틱은 연료·장기 거동을 잡지 못한다.**

---

## 5. 날개 평면형 (`AIRCRAFT_WING_TYPE`)

### 5.1 정의와 위치 (가이드와 다름)
- **`WING_PLANFORM_TYPES`**: `techtree.js:3394-3560`, 18종 (`SWITCHBLADE` 추가).
- **`AIRCRAFT_WING_TYPE`**: **`data/techtree.js:3550~3690`** (`profiles.js`가 아니다). `battlepass.js`와 `techtree.js` 후반부가 같은 표를 덮어쓰며 **마지막에 쓴 값이 이긴다**(`techtree.js:5862-5869, 6034, 6119, 6867, 6934, 7081`, `battlepass.js:1404-1408, 2168-2170`). 기체의 평면형을 바꿀 때는 모든 덮어쓰기 지점을 grep한다.
- 미등록·미지의 타입은 `SWEPT_WING`으로 떨어진다(`getWingPlanformSpec`). 전 기체 등록은 `[AUDIT]`(`audit.cjs:204`), 값이 `WING_PLANFORM_TYPES`에 존재하는지도 `[AUDIT]`(`:2215-2220`).

### 5.2 타입 목록

| 계열 | 타입 |
|---|---|
| 전진익 | `FORWARD_SWEPT` |
| 델타 | `TAILLESS_DELTA`, `STEALTH_TAILLESS`, `STEALTH_DELTA`(F-117A 전용), `CANARD_DELTA`, `DOUBLE_DELTA`, `CROPPED_DELTA`, `TAILED_DELTA` |
| 후퇴·테이퍼·직선 | `TAPERED_SWEPT`, `SWEPT_WING`, `TRAPEZOIDAL`, `STRAIGHT_WING` |
| 특수 | `SWING_WING`, `FLYING_WING`, `BWB`, `SPECIAL_WING`, `SWITCHBLADE`(가변 전진익, §6.8), `ROTORCRAFT` |

### 5.3 평면형이 실제로 영향을 주는 것 / 주지 않는 것
**준다 (물리·UI)**
- `evalWingPlanformAero(acKey, mach, aoaDeg, sweepDeg, acObj)`(`techtree.js:3699`)의 **하드코딩된 `switch`**가 `liftMul`, `stallBonusDeg`, `inducedDragMul`, `waveDragMul`, `extraCd`, `pitchMul`, `rollMul`, `flutter`를 돌려준다. 소비처: `sim/core.js:2847-2911`(CL·유도항력·조파항력·플러터), `:3310-3311`(선회·롤 배율), `:2612`(실속 보너스), `sim/envelope.js:76-89`(AI 엔벨로프), HUD·격납고·테크트리 UI 표기.
- `ROTORCRAFT`는 `case`가 없어 중립값.

**주지 않는다 (함정)**
- **3D 모델, 피격 구역, 손상 인형은 평면형 타입을 읽지 않는다.** 타입과 모델 형상은 자동으로 일치하지 않는다 `[수동]`.
- `WING_PLANFORM_TYPES`의 `pros`/`cons` 문구만 고쳐도 물리는 그대로다. 수치는 `switch` 안에 하드코딩이다.

### 5.4 규칙
1. **MUST** 신규 기체는 `AIRCRAFT_WING_TYPE`에 **명시 등록**한다(미등록 시 조용히 `SWEPT_WING`).
2. **MUST** 형상(3D 모델)과 타입이 일치하도록 직접 확인한다. 예: 델타 모델인데 `TRAPEZOIDAL` 등록 금지. `[수동]`
3. **MUST** 새 타입을 만들면 세 곳을 같이 만든다: ① `WING_PLANFORM_TYPES` 항목(`id`, `name`, `short`, `badge`, `color`, `pros`, `cons`) ② `evalWingPlanformAero`의 `case` ③ `AIRCRAFT_WING_TYPE` 매핑. `case`를 빼면 중립값으로 조용히 동작한다.
4. **SHOULD** `evalWingPlanformAero`는 순수 함수로 두고 `sim/envelope.js`도 같은 함수를 호출하므로, 수치를 바꾸면 **AI 엔벨로프도 함께 바뀐다**는 점을 보고서에 적는다.
5. **MUST** 파생 기체(배틀패스 변형 등)는 `_bpCopyAircraftTables`(`battlepass.js:1634`)로 보조 표를 복사한다. 새 기체 키 기반 표를 새로 만들면 이 함수의 목록에도 추가한다. 이 함수는 "없을 때만, **참조** 복사"다(`AC_GUN_MUZZLES`는 원본과 같은 객체).

---

## 6. 가변익 (`swing`)

### 6.1 데이터 필드 (12개, 가이드는 "11개"라고 적음)
`normalizeSwing(ac)`(`sim/core.js:419-445`)가 모든 필드를 읽고 `ac.swing`을 **직접 수정해** 누락 필드를 채운다. `newWorld()` 첫 줄(`normalizeAircraftSpecs`)에서 호출된다.

| 필드 | 단위 | 누락 시 조용히 채워지는 값 | 규칙 |
|---|---|---|---|
| `min` | deg | 20 | 전개(최소 후퇴) |
| `max` | deg | `max(min+1, ·)`, 폴백 68 | `min < max` |
| `rate` | deg/s | 8.0 | `> 0`. 실기 분포 7~8.5. 가상기 `xfa27`은 16 |
| `presets` | deg | `[min, round((min+max)/2), max]` | 오름차순, 모두 `[min,max]` 안. 코드는 임의 길이를 지원하고 audit은 2개 이상을 요구. 가이드의 "3개"는 관례 |
| `autoMachMin` | Mach | 0.52 (별칭 `m0`) | `autoMachMin < autoMachMax` |
| `autoMachMax` | Mach | 1.10 (별칭 `m1`), `min+0.05` 이하이면 `min+0.55` | |
| `cd0Max` | 무차원 | `ac.cd0 × 0.76` | 최대 후퇴 시 `cd0`. **기준 `cd0`보다 작게** |
| `clAMax` | **1/rad** | `ac.clA × 0.68` | `0.056 * R2D` 형태. **변환 없이 넣으면 양력 기울기가 거의 0** |
| `aStallMax` | **rad** | `aStall × 0.72` (1.4 초과면 도로 보고 자동 변환) | `* D2R`. 기준 `aStall`보다 작게 |
| `clMaxMax` | 무차원 | `clMax × 0.70` | 기준보다 작게 |
| `maxAoAMax` | **rad** | `maxAoA × 0.72` (1.6 초과면 자동 변환) | `* D2R` |
| `rollMul` | 배율 | 1.25 | 대체로 1.15~1.35 |

> **정정**: 가이드는 "하나라도 누락되면 NaN"이라 했지만 **사실이 아니다.** 코드가 파생 기본값으로 채워 NaN은 나지 않고, 대신 **오타·누락이 드러나지 않는다.** 그래서 "모든 필드를 명시 기입"하는 규칙이 더 중요하다.

### 6.2 보간 — 무엇이 후퇴각에 따라 변하고, 무엇이 안 변하는가
`swingAero(p)`(`core.js:459-468`): `t = clamp((p.sweep − min)/max(1e-3, max − min), 0, 1)`로 **6개 값만** 선형 보간한다.

| 변하는 값 | 후퇴 0(`ac.X`) → 최대 후퇴(`swing.XMax`) |
|---|---|
| `cd0`, `clA`, `aStall`, `clMax`, `maxAoA` | `lerp(ac.X, sw.XMax)` |
| `rollMul` | `lerp(1, sw.rollMul)` |

**변하지 않는 값**: `S`(익면적), `k`(유도항력 계수), `pr`/`rr`/`yr`, `structG`, 추력. 즉 **후퇴각에 따른 날개 면적·유도항력 변화는 `swing` 블록에 없다.** 이를 흉내 내려고 `swing`에 비표준 필드를 넣지 않는다.

**평면형 레이어가 같은 후퇴각으로 한 번 더 곱해진다.** `evalWingPlanformAero`의 `case 'SWING_WING'`(`techtree.js:3877-3900`)은 `swing.min/max` 기준 비율로 `liftMul 1.16→0.94`, `inducedDragMul 0.86→1.18`, `waveDragMul 1.28→0.82`, `stallBonusDeg +3.2→−1.2`, `pitchMul 1.08→0.96`, `rollMul 1.04→1.08`을 준다. `M > 0.86`이고 비율이 0.55 미만이면 `extraCd`(최대 0.036)와 `flutter`(최대 0.95)가 붙는다. **따라서 `AIRCRAFT_WING_TYPE.<key> = 'SWING_WING'` 등록이 빠지면 가변익 물리의 절반이 `SWEPT_WING`으로 대체된다.**

### 6.3 후퇴각 제어
- 스폰: `sweep = min`, `sweepAutoMode = true`(공중 스폰도 `min`에서 시작해 `rate`로 이동).
- AUTO: 매 프레임 `sweepTarget = swingAutoTarget(ac, M)`; `s = smoothstep(clamp((M−autoMachMin)/max(0.05, autoMachMax−autoMachMin), 0, 1))`, `target = min + (max−min)·s`. `rate·dt`로 이동 제한. `M ≥ autoMachMax`이면 `max`로 고정.
- 수동: **N** 키가 `cycleSweep`(AUTO → `presets[0]` → … → 마지막 → AUTO). 비가변익기에서는 같은 키가 6세대 모드 순환이다.
- **기어·플랩·함재 상태와 연동된 후퇴각 로직은 없다.** 착함 시 전개는 파일럿이 한다.
- 날개 피격은 후퇴각과 무관하다(`damage.js`에 `sweep` 참조 없음).
- 날개가 비후퇴 상태에서 `M > 0.86`이면 플러터가 걸리고 HUD에 `⚠ WING BUFFET — SWEEP WINGS [N]!`이 뜬다.

### 6.4 AI·원격·리플레이·저장에서의 취급 (P7)
| 경로 | 후퇴각 취급 |
|---|---|
| AI(`flyAI`) | **후퇴각을 쓰지 않는다.** 원본 `aStall/clA/cd0`(전개 상태)로 판단하고, 렌더는 `defaultDeg`로 고정. |
| 멀티플레이 원격 기체 | `state:update`에 `sweep`이 **없다.** 원격 기체는 항상 `defaultDeg`로 그려진다. |
| 체크포인트 | `sweep`, `sweepTarget`, `sweepAutoMode` 저장·복원(`systems.js:371,540`). |
| 리플레이 | 키프레임 `sw`(소수 1자리). |
| 엔벨로프 | 별도 구현. 마하에 대한 **선형** 스케줄. 플레이어 `swingAutoTarget`(smoothstep)과 다르다. |

### 6.5 3D 모델 (`rig.swingWing`)
모델은 `buildRealisticAirframe({... rig: { swingWing: {...} } })`로 선언한다.

| 필드 | 뜻 |
|---|---|
| `pivot [x,y,z]` | 날개 뿌리 피벗 (우현 쪽 좌표, 좌현은 거울 복제) |
| `minDeg`, `maxDeg` | **`ac.swing.min/max`와 같아야 한다 (코드가 연결하지 않으므로 수동 일치)** |
| `defaultDeg` | AI·원격·정적 렌더의 후퇴각. 없으면 `(min+max)×0.35`(격납고 폴백) |
| `spanLen`, `rootLead`, `rootTrail`, `chordTip`, `tipDy`, `thick`, `accentTip` | 형상 |

- 좌표 규약: `+x` 외측, `+z` 전방, **후퇴각 0° = 직선익**. 팁 앞전 `tLE = [px + spanLen·cos, py + tipDy, pz + rootLead − spanLen·sin]`(`buildSwingWings`, `aircraft_rig.js:464-501`). `sgn = ±1`로 거울 복제.
- 정적 `wing:`은 **글러브(날개 뿌리)만** 그린다. 가변 날개 본체는 리그가 그린다. 한쪽 날개가 소실되면(`subsys.wingL/R.dead`) 그쪽만 생략.
- 같은 `rig.swingWing` 기하를 쓰는 곳: `buildSwingWings`(`:464`), 플래퍼론(`_pushWingControlBrakes`, `:738`), 날개 스포일러 에어브레이크(`:1173`, B-1B·Tu-22).
- 현재 가변익 모델은 8개(`f14d su24 tu22 su17m4 tornado 3종 b1b tu160m2 xfa27`)가 `swingWing`을 가진다.

### 6.6 가변익 기체 추가 절차 (모두 필수)
1. `AIRCRAFT.<key>.swing`에 12개 필드를 **전부 명시**. `clAMax`는 `* R2D`, `aStallMax`·`maxAoAMax`는 `* D2R`. 파생형이면 `swing` 객체를 **새로 만든다**(P8).
2. `AIRCRAFT_WING_TYPE.<key> = 'SWING_WING'` (모든 덮어쓰기 지점 확인).
3. `MODELS.<key>`에 `rig.swingWing`을 넣고 `minDeg/maxDeg`를 `swing.min/max`와 일치, `defaultDeg` 지정. 별칭 금지(P9).
4. 후퇴 시 변하는 값의 방향 점검: `cd0Max < cd0`, `clAMax < clA`, `aStallMax < aStall`, `clMaxMax < clMax`, `maxAoAMax < maxAoA`.
5. `swing.rate`는 실기 근거(분포 7~8.5 deg/s). 가상기를 다른 기체보다 크게 하려면 근거를 적는다.
6. UI 문구: `ui.js`의 가변익 범위는 이제 `ac.swing.min/max`에서 읽는다(예전에는 `'가변익 16°~69°'` 하드코딩). 문구를 새로 쓸 때도 기체 데이터를 읽는다.
7. 후퇴각 동기화가 없다는 사실(§6.4)을 변경 보고에 포함한다.

### 6.7 audit이 잡는 것 / 못 잡는 것

**잡는다** `[AUDIT]`
- 3b(`audit.cjs`, **정규화 이전 원본 데이터** 기준): `swing` 12개 필드의 명시 기입·유한성, `min<max`, `rate>0`, `autoMachMin<autoMachMax`, `presets` 오름차순·범위, `clAMax`의 1/rad 단위(1~9), `aStallMax ≤ 1.25`·`maxAoAMax ≤ 1.60`(rad), `XMax <` 기준값, `AIRCRAFT_WING_TYPE = SWING_WING`과 `swing`의 쌍방 일치, `MODELS.<key>.rig.swingWing` 존재와 `minDeg/maxDeg` 일치, `swing`·`tvc` 객체 공유 금지.
- 4f-2: 정규화 이후 값의 유한성(보조).
- 전 기체 리그 구성(`buildArticulatedAircraftRig`)이 전개·최소 후퇴각에서 유한한 정점을 만든다.

**못 잡는다** `[수동]`
1. `p.sweep`을 변화시키며 `swingAero`·`cycleSweep`·체크포인트 왕복·AUTO 응답을 검사하는 시뮬레이션 케이스.
2. 엔벨로프(선형)와 `swingAutoTarget`(smoothstep)의 불일치.
3. 모델이 실제로 보기 좋은지(특히 `su24mp`·`tornado_gr4a`의 `swingWing` 값은 `su24`·`tornado` 모델 비율을 축소해 만든 것으로 육안 확인이 필요하다).

---

### 6.8 가변 전진익 (`morph`) — `swing`과 별개의 시스템

**왜 따로 만들었나.** 전진익과 후퇴익은 공력(발산·플러터, 날개 뿌리 실속)과 구조가 다르고, `swing`의 전제(각도 deg, 후퇴할수록 고속용, 날개만 움직임)가 §6.1~6.5의 다섯 층에 박혀 있다. X-02S는 외익 패널과 수직미익이 **함께 변형**하므로 각도가 아니라 **전개율**(1 = 전개, 0 = 수납)로 표현한다. `swing`은 그대로이고 후퇴익 13기는 영향이 없다.

| 항목 | 내용 |
|---|---|
| 사용 기체 | `x02s` 하나. **순수 자동 제어**(설정상 수동 조작 없음). N 키는 아무 일도 하지 않는다. |
| 데이터 | `AIRCRAFT.<key>.morph = { kind, rate(/s), machExtend, machFold, aoaHoldDeg, stealthFoldMul }` |
| 검증 | `getMorphSpec(ac)`(`sim/core.js`)가 모든 필드의 유한성을 확인하고 **누락을 조용히 채우지 않는다.** `null`이면 audit 실패. `swing`과 함께 쓸 수 없다. |
| 상태 | `p.morph`(현재), `p.morphTarget`(목표). 체크포인트에 저장·복원, 리플레이 `mf` 기록·보간. **멀티플레이 미동기화**(원격 기체는 전개 형상). |
| 자동 규칙 | `morphAutoTarget(ac, M, aoaDeg)`: 마하 `machExtend`(0.80) 이하 전개, `machFold`(1.04) 이상 수납, 사이 smoothstep. 받음각이 `aoaHoldDeg-4°`~`aoaHoldDeg`(10°~14°)이면 전개를 유지(램프). |
| 액추에이터 | `morph.rate`(0.5/s) 이하로만 이동. 완전 전환 약 2초. |
| 공력 | 평면형 `SWITCHBLADE`(`evalWingPlanformAero`의 6번째 인자 `shape` = 전개율). 전진익 기본 공력에 전개·수납 계수를 연속 보간한다(피치 1.22↔0.96, 롤 1.20↔1.04, 실속 +12°↔+5°, 유도항력 0.75↔0.90, 조파항력 1.27↔0.74, 플러터 65% 완화↔제거). `shape`를 생략하면 전개. 엔벨로프(`sim/envelope.js`)도 같은 함수에 `morphAutoTarget` 값을 넘긴다. |
| 스텔스 | `morphStealthMul(e)`: 전개 1.0 ~ 수납 `stealthFoldMul`(0.88). `sensors.js`의 `g6StealthMul`에 곱해진다. |
| 형상 | 9단계 모델: `<key>`(전개), `<key>_m1`~`_m7`, `<key>_folded`(수납). **로드 시점에 `aircraft_models.js`에서 만든다**(런타임 생성은 `initAircraftRigs` 이후라 rig 기본값을 받지 못함). 단계마다 별개 객체(별칭 금지). 외익 패널 폭과 미익 높이·캔트를 매개변수로 보간. |
| 렌더 | `world.js`가 `a.morph`로 단계를 고른다. AI·원격 기체는 `morph`가 없어 전개 형상. 새 단계 모델은 `AIRBRAKE_MAP`(`aircraft_rig.js`)과 `initAircraftRigs`의 `acMap` 정규식에도 등록해야 한다. |
| HUD | 상태 필 `WNG nn%A`. |

**제거·미적용**
- 6세대 특성(`gen6Trait`) A/B 모드와 N 키 수동 전환: 제거. 레이더·재밍·반동·연료·열 배율, 추력 배율도 함께 사라졌다. 공력 효과(선회·롤·실속·항력·플러터)만 위 평면형 계수로 옮겼다.
- AI의 `morph` 사용: 없음(AI X-02S는 전개 공력). 멀티플레이 `morph` 동기화: 없음(필요하면 §12.2의 세 곳을 모두 고친다).

**5세대 분류 (에이스 컴뱃 설정)**
`TECH_TREE_AIRCRAFT.x02s`의 표기 `gen`만 `'5'`로 바꾸고, **내부 세대(`genIdx 4`)·레이더(210/168 km, 82°)·`maxStt` 6·MAWS·스텔스 티어(6G)·FLIR는 6세대급 그대로** 둔다. **멀티플레이 PT 비용만 분류에 맞춰 5.0**(노드 `mpCost`, 클라이언트 `getAircraftGenSafe`, 서버 `AIRCRAFT_GEN_MAP`; audit가 세 곳의 일치를 확인)(설정상 분류만 5세대이고 센서·제원은 6세대급, 기본 비행 성능이 압도적). 표기 `gen`은 UI 라벨(`techtree.js`)에만 쓰이고 센서·세대 계산은 `genIdx`를 읽으므로 둘을 분리할 수 있다. 바뀐 것은 도감·태그·`AIRCRAFT_CLASS` 문구와 특수 능력(`gen6Trait`) 제거다. **기체 본체 성능(추력·익면적·`fcsG`·HP), G-LOC 등급(`FICTIONAL_6G`), zero-lag, RWR도 그대로.**

**새 가변 전진익 기체를 추가할 때**
1. `AIRCRAFT.<key>.morph` 6개 필드를 모두 기입(`getMorphSpec`가 `null`이면 audit 실패). `swing`과 섞지 않는다.
2. `AIRCRAFT_WING_TYPE.<key> = 'SWITCHBLADE'`(또는 새 평면형 `case`를 §5.4의 세 곳과 함께 추가).
3. 모델 9단계(`<key>`, `<key>_m1~7`, `<key>_folded`)를 `aircraft_models.js`에서 로드 시 생성하고 `AIRBRAKE_MAP`에 등록, `initAircraftRigs`의 `acMap` 매핑과 `world.js` 모델 선택 규칙(`a.ac.key + '_m' + 단계`)을 따른다.
4. 새 상태 필드는 §13.4 표로 결정(저장은 이미 `morph`·`morphTarget`).
5. 변경 전후 `flight_bench` 비교.

`[AUDIT]` 4b-8(스키마, 9단계 모델과 rig 기본값, 자동 일정·단조성, 액추에이터 속도, 평면형 보간, 스텔스, 5세대 등록, 체크포인트, 렌더·HUD)과 4g-3(리플레이 `mf` 기록·보간)이 잡는다. `[수동]`: 모델 형상이 실제 전개 상태와 맞는지, 멀티플레이 원격 표시.

---

## 7. 3D 모델·리그·렌더

### 7.1 좌표계와 단위
- **x = 우현(+), y = 상방(+), z = 전방(+)**, 단위 미터 1:1. 기수 `noseZ`(+), 꼬리 `tailZ`(−). F-16은 `noseZ 9.6`, `tailZ −8.6`, 반스팬 5.55.
- 파트 한 개 = `[정점배열, shade, 재질, (태그)]`. 재질: `body bodyDark canopy radome intake nozzle accent`. **모르는 재질 문자열은 `world.js`에서 body로 떨어진다.**
- 폴리곤은 **볼록하고 거의 평면**이어야 한다. GL은 첫 정점 기준 팬 삼각분할을 쓰고 `CULL_FACE`는 꺼져 있다.
- 좌우 대칭: `_sym`(x 반전)과 `addWingPair`가 처리한다. **자동 대칭 대상**: 주익, 카나드, LEX, 수평미익, 수직미익(single은 ±th), 벤트럴, 윙렛, 팁포드, 흡입구. **자동 대칭이 아닌 것: `flames`, `props`, `extraParts`, `AC_GUN_MUZZLES.barrels`.** 양쪽을 직접 나열하거나 `_sym(...)`으로 감싼다. 한쪽만 쓰면 비대칭 모델이 되어도 에러가 없다.

### 7.2 `buildRealisticAirframe` 파라미터 (`aircraft_models.js:281-545`)
| 구분 | 파라미터 |
|---|---|
| 동체 | `noseZ tailZ bodyW topH botH noseDrop stations[[z,halfW,topY,botY,chineY,deckW]] radomeIdx tailTaper` |
| 부가 | `spine cft stinger lex{rx,tx,y,zF,zM,zR,rx2} ventral extraParts` |
| 캐노피 | `canopy(bubble\|tandem\|sideBySide\|bomber\|stealth\|coffin\|none) canopyZF canopyZR canopyW canopyH canopyTint` |
| **흡입구** | `intake`는 **`chin sideBox dsi underTwin sideRound dorsal none`만 유효.** `intakeX/Y/W/H/ZF/ZR`. 그 밖의 문자열은 **아무것도 그려지지 않는다.** `[AUDIT]` 3b가 `MODELS.<key>.buildSpec`(빌더가 기록)과 `window.AIRFRAME_OPTION_VALUES`를 대조한다(`tailType`·`canopy`·`nozzleStyle`도 같다). |
| 주익 | `wing{rx,ry,span,ty,rLE,tLE,tTE,rTE,rx2,spanTE,thick,accent,outer{},winglet{},tipPod}` |
| 미익 | `hstab{...}`, `canard{rx,span,zF,tipZF,tipZR,zR,y,dih,accent}`, `tailType(single\|twin\|canted\|vtail\|htail\|tailless) tailX/H/Cant/ZF/ZR/TipZF/TipZR/BaseY` |
| 엔진 | `flames flameY nozzleR nozzleStyle(round\|tvc2d) noNozzle props propR` |
| 기타 | `accent radomeCol rig{}` |

`tailType` 오타는 else(쌍미익 분기)로, 재질 오타는 body로 처리된다. 반환값에 `dims`와 `anchors{wing,tail,canard}`가 붙고 리그의 에어브레이크가 이 앵커에 밀착된다. `f117a`와 헬기는 `buildRealisticAirframe`을 쓰지 않아 `dims`/`anchors`가 없고 리그가 기본 `dims`로 대체한다.

### 7.3 엔진 노즐·화염 (`flames`)
- 항목은 숫자 `x`(y=`flameY`, z=`tailZ`) 또는 `[x,y,z]`. **작성 순서는 왼쪽(x 음수) → 오른쪽(x 양수)**이며 이 순서가 엔진 슬롯 번호가 된다.
- 3발 이상: `flames[i]` ↔ `sys['eng'+(i+1)]`(`world.js:537`). 2발 이하: x 부호로 `engL/engR`, **x=0은 `engL`**(`:540-543`). `a.abEngs.length === flames.length`여야 엔진별 AB가 적용된다(`:532`).
- **엔진 수 = `getEngineCountAc`** (`profiles.js:1442`; `SUBSYS_SPEC.singleEngineAc` → 1, `multiEngineCount` → N, 그 밖 2). **`flames` 개수와의 일치를 코드가 강제하지 않는다.** 불일치하면 크래시 없이 엔진별 화재·AB 렌더, 손상 인형, 엔진 슬롯이 어긋난다. `[AUDIT]` 3b가 엔진 수와 `flames`(터보프롭은 `props`) 개수를 대조한다. 알려진 예외는 `sea_hawk`(단발 엔진의 이분 배기 2개) 하나이며 부채 목록에 있다. `pakda`(4발)·`pwmk1`(3발)는 `multiEngineCount`에 등록해 맞췄다.
- `AGENTS.md §1-1`의 "주익 나셀 엔진 3D 노즐 좌표" 규칙: 날개 위·아래에 엔진이 있는 기체는 `[x,y,z]` 형식으로 실제 나셀 위치를 쓴다.

### 7.4 총구·파일런
- **`AC_GUN_MUZZLES.<key> = { convergenceM, barrels: [[x,y,z],...] }`**, 모델과 같은 좌표계, 발사 시 `pos + r·x + u·y + f·z`로 변환. 순환 순서 `barrels[(shotCnt−1) % n]`. 항목이 없으면 `[xOff, yOff, 4.4]`로 대체. `gun > 0`이면 필수 `[AUDIT]`.
- **파일런**: `pylons.js`의 `_mkStation(id, name, zone, arm, bx, by, opts, extra)`. `arm`은 −1~1 정규화 횡방향 값으로 3D 앵커가 아니다. 모멘트·롤 임펄스(`core.js:201,633,772`), 날개 절단 시 좌우 투하물 손실(`damage.js:250`)에 쓰인다. `bx/by`는 무장 화면 카드 배치용이며 모델 스팬과 일치할 필요가 없다. **무장은 3D 모델에 그려지지 않는다.**

### 7.5 리그(조종면 애니메이션)
- 동적 리그는 `buildArticulatedAircraftRig`(`aircraft_rig.js:1480`)가 매 프레임 만든다. `farLod`(4200m 초과)에서는 에어브레이크·기어·역추력을 생략하고 **가변익은 항상 그린다.**
- **3D 플랩·에일러론·엘리베이터·슬랫 애니메이션은 없다.** 조종면 동작은 `ctrl_*` 에어브레이크(러더 토인/아웃)와 카나드 하향이 전부. `FLAP_SPEC`은 **물리 전용**이다(`stepFlaps`가 `dCl0/dClMax/dStallDeg/dCd/turnRateBonus`를 보간).
- `AIRBRAKE_MAP`에 없으면 `fuselageSide` 에어브레이크(실기와 다를 수 있음).
- VTOL: `rig.vtol.type`은 `yak38 | yak141 | harrier | f35b`.
- `initAircraftRigs()`는 **`aircraft_rig.js` 로드 시점**에 `MODELS`·`AIRCRAFT`를 순회한다(`:1424,1645`). 이후에 추가된 모델은 `rig` 기본값을 받지 못한다. 모델을 추가하는 파일은 `aircraft_models.js`(로드 순서상 `aircraft_rig.js`보다 앞)이어야 한다.
- 지상 접지는 `ac.gearH`, 휠 모델은 `botH`·`noseZ`로 따로 계산한다(`aircraft_rig.js:1339ff`). 두 값이 어긋나면 지면에서 떠 보이거나 파묻힌다 `[수동]`.

### 7.6 성능
코드상 정점·파트 수 상한은 없다. 기존 153개 모델 평균 76파트, 최대 `bm335` 126, `ah64e` 114, `awacs` 111, 최소 `f117a` 39. 정적 파트는 매 프레임 `pts.map(toW)`·법선·조명 계산을 하고 캐시가 없다. **기존 최대(126파트)를 크게 넘기지 않는다** `[수동]`. GL 경로는 `Float32Array` 스트림을 재사용하지만 폴리곤마다 `camPts = new Array(n)`을 새로 할당한다("Zero-GC" 주석은 완전히 사실이 아님). 감사 하네스는 WebGL이 없어 캔버스 폴백 경로만 돈다.

### 7.7 audit이 모델에 대해 잡는 것 / 못 잡는 것
**잡는다** `[AUDIT]`: 전 기체 `MODELS[...]` 존재(`:207`), 모든 파트 정점 유한(`:2236-2247`), 모든 `WING_TYPE`이 유효(`:2215`), AircraftGL 투영 일치·깊이 단조성(`:1925-1965`), 8개 기체 360° `drawAc` 스모크.

**3b가 추가로 잡는다** `[AUDIT]`: 모델 별칭(같은 객체를 두 키에 할당), `intake`/`tailType`/`canopy`/`nozzleStyle`의 알 수 없는 값, 엔진 수 ↔ `flames`/`props` 개수, `swing` ↔ `rig.swingWing`.

**못 잡는다** `[수동]`: 모델 크기 ↔ `S`·`gearH`, 파일런 개수 ↔ 모델, 총구 좌표가 기수 안에 있는지, 재질 문자열 오타, `AIRBRAKE_MAP`·`FLAP_SPEC` 소속, 비대칭 `flames`/`props`, 형상이 실기와 맞는지.

---

## 8. 엔진 수·서브시스템·피격·손상

### 8.1 엔진 수 등록
- `SUBSYS_SPEC.singleEngineAc`(단발), `SUBSYS_SPEC.multiEngineCount`(3·4·6발)는 코드 내 목록이다(`profiles.js:1408, 1419`). `techtree.js:5872`에서도 일부를 push한다. **등록하지 않은 기체는 쌍발로 취급된다.** 새 단발기·다발기는 반드시 등록한다.
- 슬롯은 `eng1~eng6`까지만 지원(`damage.js:48`, `/^eng[1-6]$/`). 3발 이상은 절반으로 나눠 좌우 집계(`syncMultiEngineAggregates`, `damage.js:81`). Shift+1~6이 엔진별 연료 차단.

### 8.2 피격 구역은 미터 하드코딩이다
`damage.js:596`: **`|lx| ≥ 2.0 && −5.5 < lz < 3.5`이면 주익, `lz ≥ 3.8`이면 레이돔/콕핏.** 모델 스팬·길이와 무관하다. 3발 이상은 `normX = (lx+4.5)/9`로 엔진을 나눈다(±4.5m 밖은 양끝 엔진으로 몰림). **F-16급(반스팬 ~5.5m)을 크게 벗어나는 대형·소형 기체는 구역이 어긋난다.** 신규 기체는 주요 피격 위치별로 맞는 부위가 맞는지 직접 확인한다 `[수동]`.

### 8.3 날개 소실
- 한쪽 날개가 완파되면 `core.js:3408-3430`이 비대칭 롤·요 토크를 준다. `liftingBodyAc` 목록의 기체가 FCS 정상이고 255 kt 이상이면 생환하고 그 외는 스핀.
- 양쪽 날개가 모두 완파되면 `damage.js:669`가 즉사 처리.
- 렌더는 `world.js:719-720`이 `|x|>1.8`이고 `−7.5<z<4.5`인 정적 파트 중심을 지운다. 이 범위의 쌍미익·카나드·LEX도 함께 사라질 수 있다.

### 8.4 손상 인형(`ui.js:4086-4380`)
모델과 날개 타입을 읽지 않고 **엔진 수와 기체 키로 고정 실루엣**을 고른다: 헬기 전용, 6발(`bm335`형), 4발(`ac130` / `h20·b2a` / 그 외 `b1b·tu160m2`형), 3발(J-36형), 그 외 1~2발 일반형. **새 4발 기체는 `b1b`형으로 그려진다.** 새 형상이면 실루엣을 추가한다.

### 8.5 HP
- 서버 `resolveServerHpMax`가 역할별 상한(`SERVER_ROLE_HP_CAP`, 기본 195)으로 클라이언트 주장을 제한한다. 상한 표의 역할명은 `AIRCRAFT_ROLE_MAP`의 역할명과 같아야 한다(예전에는 `ATTACKER`라는 존재하지 않는 이름이라 `a10`·`su25sm3`가 195로 잘렸다. 지금은 `ATTACK 260`, `PENETRATOR 225`). `[AUDIT]` 4h가 역할명 일치를 확인하고, **클라이언트 HP가 서버에서 여전히 잘리는 기체 18기(6세대 전투기·헬기·`ac130 b1b tu160m2 bm335` 등)는 부채 목록**에 있다(서버 HP는 상한이 우선이므로 소유자 판단이 필요). 예외로 하드코딩된 기체: `b2a b1b tu160m2 h20 pakda`(380), `tu22 h6k ac130`(350), AWACS(360).
- **HP 195 초과 기체를 추가하면 서버에서 얼마로 잘리는지 직접 확인한다.** 현재 195 초과 고정익 25기 중 하드코딩 예외가 아닌 기체는 서버에서 역할 상한을 받는다.

---

## 9. 센서·항전

> 핵심: **센서 필드는 대부분 누락해도 조용히 기본값으로 동작한다.** 새 기체에 아래 표를 전부 명시 등록한다.

### 9.1 기체별 센서 데이터 (신규 기체가 정의해야 하는 것)

| 이름 | 위치 | 타입·단위 | 누락 시 |
|---|---|---|---|
| `noRadar` | `AIRCRAFT` | bool | false = 레이더 있음 |
| `RADAR_PROFILE[key]` | `pylons.js:4470`(뼈대), `techtree.js:3236 enrichRadarProfiles`가 덧씌움, 이후 `techtree.js 3390·4466·5380·5842·6025·6861`, `battlepass.js:1559` | `gen`('MECH'/'PESA'/'AESA'/'NONE'; 'PD'도 쓰임), `notchGateMs`(m/s), `notchBlockT`(s), `detRangeM`, `lockRangeM`(m), `fovDeg`(**반각**), `lookDownMul`, `lpi`, `noTws`, `gmti`, `gmtiRangeM`, `a2gOnly` | **F-16 레이더**로 대체 |
| `stealthDetMul` | `RADAR_PROFILE` | 배율 | **표시 전용.** 탐지 계산에 쓰이지 않는다(`techtree.js:1012`) |
| `AIRCRAFT.maxStt`, `sttPeriphery`, `twsPenalty`, `twsSalvoMax` | `AIRCRAFT` | | `maxStt` 1. `battlepass.js:1584-1600`이 MECH/PD는 1, 실존 PESA/AESA는 최대 2로 강제. 가상기만 MTT 허용 |
| `stealthLock` | `AIRCRAFT` | m, 0 = 비스텔스 | 0 |
| `STEALTH_TIER_{6G,5G,SEMI}_KEYS` | `sensors.js:121-135` | Set | 미등록이면 `stealthLock ≤ 5800` → gen6, 그 밖 gen5 (`b1b`(22000), `sr71a`(18000)가 gen5 티어를 받는 것이 의도인지는 unverified) |
| `AIRCRAFT_RCS_M2[key]` | `sensors.js:322` | m² | 5.0 (스텔스 락 있으면 0.08). `bomber` 30. **NCTR 크기 라벨에만 쓰인다.** 현재 45기 누락 |
| `rwrDeg` | `AIRCRAFT` | deg | **NaN 방위** |
| `AIRCRAFT_RWR[key]` | `data/core.js:1892` | `{type, model, short, evasionTier, noRwr?, noThreatId?, coarseAzDeg?, permanentAnalog?}`, `type` ∈ `NONE`/`WEST_ANALOG`/`SPO15`/`DIGITAL` | `DIGITAL`, 티어 3 (현재 15기 누락) |
| `AIRCRAFT.maws.range` | `AIRCRAFT` | m | 없으면 MAWS 없음. `WEST_ANALOG`은 MAWS 미연동 |
| `dircm`, `dircm360`, `dircmSpec` | `AIRCRAFT` | | 없음 |
| `hasIrst`, `eotsRange` | `AIRCRAFT`, `scenarios.js:778` | bool | false. IRST 거리는 **전역 `IRST_SPEC`(20~80 km)이고 기체별 값은 없다** |
| `hasTgp`, `tgpName` | `AIRCRAFT` | | false. LANTIRN 블록(`sensors.js:1812-1850`, 28000m, 짐벌 135°) |
| `NO_HMD_AIRCRAFT` | **`profiles.js:1451`** (가이드는 techtree라 적음) | Set | **목록에 없으면 HMD 있음** |
| `AIRCRAFT_DATALINK[key]` | `techtree.js:2029` | `'NONE'`/`'LINK16'`/`'TKS2'`/`'JIDS'`/`'OMNI'` **문자열만, 객체 금지** | **`'LINK16'`** (현재 `tu160m2` 누락) |
| `hasJammer`, `ewMode`, `alq131`, `aesaSpotJam` | `AIRCRAFT` | | 없음 |
| `counterStealth`, `hasIepws` | `scenarios.js:931`, `sim/core.js:356` | | |
| `isRecon`, `reconSpec{airMaxAltM, gndMaxAltM, dlMaxAltM, fovDeg, scanAirSec, scanGndSec, lowAltBonusMul, lowAltThreshM, spawnAltM, spawnMach, spawnThr, podPitchDeg, podMaxYawDeg}` | `techtree.js:6772-6850` | | `reconSpec` 없으면 기본(18/20/24 km, 14°, 스폰 14000m M1.2 0.90) |
| `TECH_TREE_AIRCRAFT[key].genIdx` | `techtree.js` | 0=3G … 5=7G, −1=1·2G | **노드가 없으면 gen 4.0** |
| 서버 미러 | `mp-server.cjs:148,184,228-235` | `AIRCRAFT_GEN_MAP`, `AIRCRAFT_ROLE_MAP`, `EW_JAM_AIRCRAFT`, `RECON_AIRCRAFT`, `INTERCEPTOR_AIRCRAFT`, `STEALTH_MULTIROLE_AIRCRAFT`, `HELI_AIRCRAFT` | 세대 4.0 / `MULTIROLE` |

### 9.2 필드 간 일관성 규칙

| 규칙 | 위반 시 증상 |
|---|---|
| **MUST** `noRadar: true`면 플레이어 레이더 UI가 없다. `hasIrst`가 있어도 `stepRadar`가 먼저 종료하므로 태그만 남는다. (`f117a`, `harrier_na`) | IRST UI에 도달 불가 |
| **SHOULD** `noRadar`인 기체의 `RADAR_PROFILE.detRangeM`은 0에 가깝게. 현재 7기(`su24` 48 km, `mig31k` 160 km 등)가 양수 | 플레이어 레이더는 꺼지지만 프로필이 `a2gOnly`/`gmti` 정규화와 AI 노치에 쓰인다 |
| **MUST** 5·6세대 스텔스 기체는 `STEALTH_TIER_*_KEYS`에 키를 등록한다 | 임계값(`stealthLock`)에 따른 대체 분류 |
| **MUST** `MECH` 레이더는 `maxStt = 1` `[AUDIT]`, 비가상기는 `maxStt ≤ 2` `[AUDIT]`, 실존 PESA/AESA는 최대 2 | |
| **MUST** `AIRCRAFT_DATALINK`는 문자열 코드. 미탑재(1~3세대)는 `'NONE'`, 수신 전용(`f2a` 등)은 `rxOnly`. 코드는 `noRadar`이거나 `k==='f2a'`일 때만 `rxOnly`로 처리한다(`techtree.js:2113-2115` 하드코딩) | `'NONE'`이면 `stepLink`가 `W.link={}`로 끝나 **공유 표적이 표시되지 않고 ARH 데이터링크 발사도 막힌다**(`aa_missiles.js:544`). 코드끼리의 성능 차이는 없고 같은 코드끼리 또는 한쪽 `OMNI`일 때만 호환 |
| **MUST** HMD 없는 기체(1~3세대 전원, 초기 4세대·폭격기·공격기, `f22`, `f15smtd`, `f16xl` 등)는 `NO_HMD_AIRCRAFT`에 등록. 단 SEAM 슬레이빙(`sttLockedTarget`)은 HMD와 무관하게 유지되며 `noRadar`와 `cagedOnly`(AIM-9B/R-3S)에서만 차단된다 | HMD 콘 `hmdConeDeg`가 그대로 적용됨 |
| **MUST** `rwrDeg`는 숫자. `AIRCRAFT_RWR.type: 'NONE'`이면 RWR·MAWS 전부 없음 | NaN 방위 |
| **MUST** `genIdx`↔NCTR 등급: `noRadar` → NONE, gen < 3.8 → NONE, < 4.4 → SIZE, < 4.9 → FAMILY, 그 외 EXACT(`sensors.js:396`) | 노드 없으면 gen 4.0 = SIZE |
| **MUST** 헬기 키도 `RADAR_PROFILE`에 등록 | `missions.js:6001`이 읽음 |

### 9.3 탐지거리가 실제로 계산되는 방식
**플레이어 `stepRadar`** (`sensors.js:1394-1520`, `getEffectiveRadarRanges` `:281-318`):

```
detR  = detRangeM × bomberMul(1.25 if bomber) × lookDown × radomeMul(1−0.58·sev) × counterStealth.normalMul
        × iepwsMul × gen6Trait.radarRangeMul × _ewRadarRangeMul × heliClutter
lockR = lockRangeM × (위 배율) × interceptorLockMul(1.20)
탐지 조건: d < detR × radEnvMul  AND  각도 < fov(×0.76 if realisticRadar)  AND  blockT ≤ 0  AND  LOS
radEnvMul = 기상 radarMul × 국가 교리 radarRangeMul
```

- **RCS 항이 없다.** 탐지거리는 `detRangeM`에 배율만 곱한다. `AIRCRAFT_RCS_M2`는 NCTR 크기 라벨에만 쓰인다. `docs/TUA-Technical-Manual.html` 3.3절의 "탐지거리 ∝ RCS의 4제곱근"은 **구현되어 있지 않다.** 스텔스 표적은 `getDynamicStealthRwsRange`(`sensors.js:162`)가 `detR = min(detR, effRwsDet)`로 별도 상한을 건다.
- 스텔스 RWS 상한: `effRwsDet = baseRws × g6StealthMul × aspectMul × abMul × sensorMul + Δbay(12000) + min(18000, 2500×extCount)`. `baseRws`: gen6 `f117a` 9500 / `b2a h20 pakda pda` 9200 / 기타 10200, gen5 `f22 f22s yf23a` 12400 / `f35*` 13200 / 기타 14200, semi `kf21 kf21_b2 k21 x2_jp rafale_f5` 45000 / 기타 52000. `aspectMul` 정면±45° 1.00, 측면 1.75, 후방±45° 1.45. `abMul` 1.25. `sensorMul` 대스텔스/gen≥5.9 1.30, AESA gen≥4.9 1.18, AESA/PESA 1.08, gen≥3.9 1.00, 그 외 0.78.
- **`docs/STEALTH_ROLES_PENETRATOR_SPEC.md`의 일부 계수(aspect 1.00/1.30/1.20, AB 1.18, AWACS ×1.75, 5G 13~16 km, 6G 8~11 km)는 코드와 다르다. 코드가 우선이다.** 멀티패스 150m와 정찰 저항(5G ×0.70/1.25/0.65, 6G ×0.55/1.45/0.50)은 `getStealthReconResist`(`sensors.js:245`)와 일치한다.
- **적 AI 레이더는 기체별 프로필을 쓰지 않는다.** `ai.js:151-170`이 60000/55000/38000 m와 ±60°를 고정으로 쓰고, 적 기체의 `RADAR_PROFILE`에서는 `notchGateMs`와 `notchBlockT`만 쓴다. **새 기체의 레이더 성능을 높여도 그 기체가 적일 때는 효과가 없다.** 의도한 효과면 `aiRadar`(`ai.js:116`)를 따로 연결해야 한다.
- IRST: `irstDetectRange`는 aspect 0(정면)~1(후방) 보간. 건식 `20+0.38·60·aspect` km, AB `(20+0.30·60)+0.70·60·aspect` km, 구름 ×(1−0.55·cloud).
- B-scope 표시 한계: `RNG = 100000` m(`hud.js:4760`), 방위 ±60°(`:4923`), 레이더 콘 60° 고정(`:55`). **`detRangeM > 100 km`이거나 `fovDeg > 60`이면 화면에 일부만 표시된다.**

**기존 기체 실제 값 (km, 반각°)** — 신규 기체의 세대별 기준선

| 세대 | 기체 | det / lock / fov |
|---|---|---|
| 3G | `mig21` / `f4e` / `kf5e` | 32/22/35 · 58/42/52 · 37/25/45 |
| 4G MECH | `f16` / `f15` / `su27` / `mig29smt` | 88/66/60 · 112/88/62 · 90/66/58 · 92/68/60 |
| 4G PESA | `su34` / `su35` / `mig31` | 108/84/62 · 155/122/72 · 165/130/70 |
| 4.5G AESA | `f16v` / `f18` / `rafale` / `ef2000` / `f15ex` | 118/92/64 · 126/98/66 · 128/100/68 · 142/112/78 · 148/118/68 |
| 5G | `f35c` / `f22` / `su57` / `j20` | 146/118/70 · 162/132/72 · 152/122/75 · 156/126/72 |
| 6G 실존 | `f47` / `j36` / `pakdp` | 175/145/76 · 185/150/78 · 195/158/78 |
| 가상 | `x40` / `adf01` / `xfa27` / `adf11f` | 180/150/80 · 225/180/84 · 220/175/82 · 235/185/86 |

1G·2G는 레이더·DL·RWR이 모두 없다(`isClassicJet`). 같은 레이더인데 값이 다른 경우(`f35a` 168/134 vs `f35c` 146/118)는 `techtree.js:5842-5849`가 나중에 덮어쓰기 때문이다. **실기 근거 없이 위 범위를 벗어나지 않는다**(AGENTS.md §1-2).

### 9.4 새 센서 종류·모드를 추가할 때 손볼 곳 (직전 기능 `1288758`, `7d1c6cf`의 변경 파일에서 도출)
1. **데이터**: `RADAR_PROFILE`(전체 필드), `AIRCRAFT` 플래그, 키 표 3종(`AIRCRAFT_RWR`, `AIRCRAFT_DATALINK`, `NO_HMD_AIRCRAFT`), `AIRCRAFT_RCS_M2`, 스텔스 티어 Set, `genIdx`.
2. **시뮬**: `sensors.js` 함수 추가, 호출은 `weapons.js:632`(`stepRadar → stepLink → stepRwr → updateSeeker`) 순서에 맞춘다. 미사일 쪽은 `aa_missiles.js:528-545`(발사 가능), `:1619-1622`(DL 유도), `:1692`(중간 갱신).
3. **AI**: `aiRadar`는 기체 프로필을 쓰지 않으므로 효과가 필요하면 따로 연결. RWR 회피는 `getEnemyRwrEvasionProfile`(`profiles.js:5496`) 경유.
4. **HUD/UI**: B-scope(`hud.js:4759`), 타깃 마커(`:4208-4243`), 상태 헤더(`:2723`), RWR 그리기(`:4987, 5291, 5351`), `ui.js` 기체 태그(`:646-681`)·격납고.
5. **입력**: `main.js` 키(§14).
6. **멀티플레이**: 클라이언트 `multiplayer.js`(스냅샷 `:3040-3100`, 전송 `:3152`)와 서버 미러 Set 등록. 서버 `recon:mark`(`:5359`)는 `RECON_AIRCRAFT` 소속과 고정 배율(2.0/1.5)·지속시간 clamp만 검증하고 **사거리·FOV·스텔스 저항은 클라이언트 값을 믿는다.** 원격 기체의 스텔스 무장창 개방·외부 장착 상태는 스냅샷에 실리지 않는다(`unverified`).
7. **리플레이**: `replay.js`는 **레이더·STT·DL·정찰 마킹·재밍을 기록하지 않는다.** RWR/MAWS 보유 플래그(`_replaySensorFlags`)만 있다. 디브리핑에 반영하려면 레코더·서버 화이트리스트·프롬프트·로컬 대체를 모두 고쳐야 한다(§13.3).
8. **도감/매뉴얼**: `flavor.js`, `docs/TUA-Technical-Manual.html` 3.2~3.3절.
9. **audit**: 새 `tryRun`과 데이터 게이트에 새 필드 검사를 추가.

### 9.5 audit이 센서에 대해 잡는 것 / 못 잡는 것
**잡는다** `[AUDIT]`: `RADAR_PROFILE`의 `notchGateMs`·`notchBlockT` 양수, `noRadar`가 아닌 기체의 프로필 존재(`audit.cjs:2198-2213`), `AIRCRAFT_DATALINK` 값이 유효 문자열(`:2190`), MECH `maxStt`, 비가상 DTT 상한, 정찰기 4종, 스텔스 멀티패스·베이 개방, 헬기 레이더 프로필(DTB-06), 무RWR 14기의 `stepRwr` 빈 출력.

**3b·4h가 추가로 잡는다** `[AUDIT]`: **`rwrDeg` 숫자 여부**, `AIRCRAFT_RWR` 등록, **`AIRCRAFT_DATALINK` 등록과 코드 유효성**, 레이더 프로필 존재, 3세대 이하 기체의 `NO_HMD_AIRCRAFT` 등록, `AIRCRAFT_RCS_M2`(신규 기체 필수, 기존 45기는 부채 목록), `TECH_TREE_AIRCRAFT` 노드(`bm335`만 예외), 서버 세대·역할·헬기·정찰기·재머 표와 클라이언트의 일치.

**못 잡는다** `[수동]`: `detRangeM`/`lockRangeM`/`fovDeg`의 존재·단위, `hasIrst`와 `noRadar`의 모순, 스텔스 티어 Set 등록, `gen`과 `lookDownMul/fovDeg/lpi`의 정합, 센서 값의 HUD 렌더 NaN.

---

## 10. 무장 (요약 — 상세는 가이드 §4와 AGENTS.md §2)

가이드 §4(스키마, 6곳 연동)와 AGENTS.md §2(고증, 구형 IR은 `rearAspectOnly`+`cagedOnly`, 현실 무장은 운용국 전체의 `TECH_TREE_WEAPONS` 등록)를 따른다. 코드에서 확인된 추가 함정:

1. **`Object.assign({}, WPN.x, ...)`로 파생할 때 `WPN.x`가 더 늦게 로드되는 파일에서 정의되면 조용히 다른 값을 상속한다.** `data/core.js → scenarios.js → profiles.js → pylons.js` 순이다. 예: `WPN.aam5`가 `core.js`에서 `WPN.iris_t || WPN.aim9`를 상속하는데 `iris_t`는 `profiles.js`에 있어 AIM-9X를 상속한다. AAM 정의 위치: 대부분 `data/core.js`, 일부(`r77_1 r77m iris_t pl15 pl10`)는 `profiles.js`, `pl12`는 `pylons.js`.
2. **발사 허용 거리**는 `maxLaunchRange`(`sim/core.js`)가 정한다: `launchRange` 지정 → `launchPlus + baseRange` → 기본 `clamp(40000+2.5·alt, 40000, 70000)`. **`launchRange`가 없는 미사일은 실기 사거리와 무관하게 40~70 km를 받는다.** 새 미사일은 `launchRange`를 명시한다. SARH(`twsLaunch` 없음) 발사 허가 검사가 `maxLaunchRange('aim7', ...)`로 고정돼 있는 알려진 버그가 있다(`docs/AA_MISSILE_FIDELITY_ISSUES.md` A1).
3. **플레어·디코이는 `type: 'flare'`** 여야 시커가 인식한다. `kind: 'flare'`는 무시된다(폭격기 자기방어 플레어가 이 버그로 무효 — 문서 기록).
4. 헬기 IR 락 가능 여부: `isHeliIrImmuneToWeapon`은 IIR 미사일과 TY-90만 헬기를 락할 수 있다. 새 IR 미사일은 이 분류를 확인한다.
5. 중량 변경 시 `dryMassKg + propMassKg = massKg`를 유지하고 `lb`도 같이 고친다.
6. 새 무장은 `WPN_FLAVOR`(도감), 파일런 분류·테크트리 필터, 서버 `resolveMaxWeaponDamage` 상한(정규식 기반)까지 같이 연동한다. 상한을 넘는 정당한 무장이면 서버 정규식을 확인한다.

---

## 11. 등록 연동 총괄표 (신규 기체 `<key>` — 가이드 §3의 정정판)

가이드는 "10곳"이라 했으나 위치 안내 일부가 틀리고, 아래 항목이 빠져 있다. **굵게** 표시는 가이드와 다르거나 가이드에 없는 항목.

| # | 파일 | 등록 항목 |
|---|---|---|
| 1 | `data/techtree.js`(또는 `core.js`/`battlepass.js`/`scenarios.js`) | `AIRCRAFT.<key>` |
| 2 | `data/techtree.js` | `TECH_TREE_AIRCRAFT.<key>`(`nation gen genIdx col row cost prereq` — `prereq`의 모든 키가 실제 `AIRCRAFT`에 있어야 함 `[AUDIT]`) |
| 3 | `data/techtree.js` | `AIRCRAFT_DATALINK.<key>` 문자열 |
| 4 | **`data/techtree.js`** | **`AIRCRAFT_WING_TYPE.<key>`** (가이드는 `profiles.js`라 함. 덮어쓰기 지점 확인) |
| 5 | `data/core.js` | 국가 판별 함수(`isRuAc` `isFrAc` `isSweAc` `isJpAc` `isChnYj12Ac` 등) |
| 6 | `data/profiles.js` | `AIRCRAFT_CLASS`, `AC_GUN_MUZZLES`(gun>0), `SUBSYS_SPEC.singleEngineAc/multiEngineCount`, `FLAP_SPEC`, **`NO_HMD_AIRCRAFT`(`profiles.js:1451`)**, `HEAVY_GEAR_KEYS` 판단 |
| 7 | **`data/pylons.js`** | **`RADAR_PROFILE.<key>`** (뼈대 `:4470`), `AIRCRAFT_RWR`(`data/core.js`), 전용 `case '<key>':` 파일런, **`getWaveDragProfile`/`getHighAoaBleedMul` 판단** |
| 8 | `data/scenarios.js` | **`CARRIER_CAPABLE_AC`(`:1630`)**, `hasIrst` 7기 일괄 설정 등 |
| 9 | `render/aircraft_models.js` | `MODELS.<key>` 전용 모델(별칭 금지). 가변익이면 `rig.swingWing` |
| 10 | `data/flavor.js` | `AC_FLAVOR.<key>` 5문단 (후행 파일은 `if (!AC_FLAVOR[k])` 가드) |
| 11 | **`electron/mp-server.cjs`** | **`AIRCRAFT_GEN_MAP`**(미등록 4.0 — **서버 gen은 PT 비용이라 클라 값과 다르다**: 클래식 0.5 vs 1/2, recon 2.0 vs 4, `mig31k` 4.5 vs 4, `f16xl` 4.0 vs 4.5), `AIRCRAFT_ROLE_MAP`, 필요 시 `EW_JAM_AIRCRAFT RECON_AIRCRAFT HELI_AIRCRAFT STEALTH_MULTIROLE_AIRCRAFT EMERGENCY_BOMBERS`, HP 195 초과면 상한 확인 |
| 12 | `scripts/audit.cjs` | 신규 기믹이 있으면 `tryRun` 추가 |
| 13 | **파생형이면** `battlepass.js` `_bpCopyAircraftTables` | 보조 표 복사 확인 |

> 동적 등록: `techtree.js:5872`·`pylons.js:5144`처럼 **나중 파일이 앞선 표에 push/덮어쓰는 지점**이 있다. 기존 표에 항목이 없어 보여도 grep으로 전 파일을 확인한다.

---

## 12. 멀티플레이·서버

### 12.1 권위 구조
- **서버 권위**: 피격 확정(`hit:claim`), 기지·거점 HP, 점령, ASM 게이트, 폭파조 은신·핵 장치, 활주로 HP 등.
- **호스트(방장 브라우저) 권위**: AI 봇, AI 지상 유닛, 보병, 급유기, AWACS 위치. `host:world_sync`로 서버에 보낸다(최대 약 10Hz, 봇 40·지상 16·보병 12). 서버는 **이전 HP보다 큰 값과 사망 부활만** 되돌린다(`:6205-6215`).
- 따라서 **호스트 계산 결과를 서버가 그대로 믿는 영역**(`host:world_sync`의 탱커·AWACS, `player:ai_damage`의 `dmg`(1~450 클램프만))이 있다. 새 메시지가 이런 경로를 모델로 삼지 않는다.

### 12.2 새 클라이언트→서버 메시지 체크리스트
1. `mp-server.cjs`의 단일 `switch (msg.type)`(`:4374-6900`)에 `case '…': { … break; }`를 추가. 시작에서 `peer.roomId`, `room.status === 'PLAYING'`, `peer.alive`를 검사한다.
2. **속도 제한**: 연결당 초당 140개 초과는 버려지고 400개 초과는 `close(1008)`이다. 원문 65536자 초과는 버린다. `state:update`가 20Hz이므로 고빈도 메시지를 추가하면 이 한도에 영향을 준다. 새 메시지는 합산 전송을 기본으로 한다(`surface:hit`을 0.2초 단위로 합산하는 방식).
3. **검증 헬퍼를 반드시 거친다**: `resolveServerHpMax`, `validatePeerStateUpdate`(좌표 ±250000, 순간이동), `resolveMaxWeaponDamage`(무기명 정규식 상한), `sanitizeCustomLoadout`(4KB, 키 32개, `__proto__` 차단, 숫자 0~64), `hit:claim`(중복 방지 `recordEventId` 600개 순환, 초당 35건, 아군 오사 차단, 기총 5km·그 외 195km).
4. **클라이언트가 주장하는 `hpMax`·`pos`·`dmg`를 무검증 수용하지 않는다.**
5. 새 상태 필드는 **세 곳을 모두** 고친다: 서버 `state:update` 핸들러(`:4943`, 알려진 필드만 개별 검증해 반영), `world:snapshot`의 `peersSnap`(`:4131-4178`), 클라이언트 수신(`multiplayer.js:1830`). 하나라도 빠지면 오류 없이 값이 사라진다.
6. 전송: 전원에게 같은 내용이면 `broadcastRoom`, 팀 전용은 팀 필터를 직접 건다(`sendAsmPlanToPeer`), 수신자마다 다르면 수신자별 직렬화(`world:snapshot` 은신 필터). **적에게 숨겨야 하는 정보는 서버에서 아예 보내지 않는다**(클라이언트에서 숨기는 것은 패킷으로 노출된다).
7. 프로토콜 버전 필드가 **없다**. 필드 추가는 대체로 안전(서버가 모르는 필드를 무시)하나 **의미를 바꾸는 변경은 안전하지 않다** → 클라이언트·서버를 함께 배포한다.

### 12.3 클라이언트 ↔ 서버 미러 표
서버가 따로 가진 표: `AIRCRAFT_GEN_MAP`(142개), `AIRCRAFT_ROLE_MAP`(103개), `EW_JAM_AIRCRAFT`, `RECON_AIRCRAFT`, `HELI_AIRCRAFT`, `STEALTH_MULTIROLE_AIRCRAFT`, `OPTICAL_CAMO_AIRCRAFT`(클라이언트 `ac.opticalCamo` 기체), `EMERGENCY_BOMBERS`, `SURFACE_UNIT_NAVAL_HP`, `NAVAL_FACTION_HP_MUL`, `SURFACE_SMALLCAL_MUL`.
- 광학 위장 미러 필드 `camo`(§12.2 항목 5의 세 곳): 클라이언트 `state:update.camo`(=`P.cloaked`) → 서버가 `isPeerCamoAllowed`(기체·`CAPITAL_CONQUEST`·자기 팀 점령 레이더 사이트 40km)로 다시 판정해 `peer.camo` → `peersSnap.camo` → 클라이언트 원격 엔티티 `ent.cloaked`. 위장 표적에 대한 6km 밖 `lockTargetId`는 서버가 지운다(`camoRadarHidden`). `[AUDIT]` 4g-2c.
- **`[AUDIT]` 대조**: 해군 HP 표·진영 배율(`audit.cjs:895-925`, 서버 소스를 텍스트로 파싱), `SURFACE_SMALLCAL_MUL`.
- **`[AUDIT]` 4h**: `AIRCRAFT_GEN_MAP`이 전 `AIRCRAFT` 키를 덮고, 서버 역할(`resolveAircraftRole`)이 클라이언트 `getAircraftRoleClass`와 같고, `HELI_AIRCRAFT`·`RECON_AIRCRAFT`·`EW_JAM_AIRCRAFT`가 클라이언트 `isHeli`·`isRecon`·`hasJammer`와 맞는다. `mpCost`가 있는 노드는 서버 세대표와 같다(4b-8).
- 서버 `ROLE_MAP` 미등록 기체는 `MULTIROLE`이다. 이 역할이 클라이언트와 같을 때만 생략할 수 있다(4h가 확인).

### 12.4 서버가 읽는 공용 데이터 파일 (P1)
`loadSharedGameLib(fileName, globalName, validate)`(`mp-server.cjs:1194`)가 `public/game/data/`(없으면 `dist/game/data/`)의 파일을 **텍스트로 읽어 빈 `vm` 컨텍스트에서 `src + ';GlobalName'`으로 평가**한다. 그러므로:
- 이런 파일은 DOM·다른 전역에 의존하지 않는 **순수 `const X = (function(){ ... })()`** 형태여야 한다. 현재 `asm_routes.js`(`ASM_ROUTES_LIB`), `saboteur.js`(`SABOTEUR_LIB`).
- 로드 실패는 **경고만 남기고 해당 기능이 조용히 꺼진다**(`:1211`).
- `index.html`에서는 이 파일을 쓰는 `sim` 파일보다 앞에 둔다.

### 12.5 서버 테스트
- `ws` 모듈이 없으면 audit 4g가 `[FAIL][MP-SERVER] Cannot find module 'ws'`로 실패한다. audit 은 오류 0건이어야 하며, `ws` 를 못 찾으면 의존성 미설치이므로 `npm install` 후 다시 실행한다.
- 서버 단위 시험: audit 4g-2 방식(`Module._load`를 가로채 `ws`를 스텁으로 대체, 끝나면 복원). 엔진 내부(핸들러)는 `createMultiplayerEngine()`이 `_test`로 노출한 것만 접근 가능하고, `Date.now`를 고정 시계로 바꿔 시험하며 `engine.shutdown()`을 부른다(타이머가 있다).
- `scripts/audit_mp.cjs`는 진짜 `ws`로 서버를 띄우는 종단 시험인데 **어디서도 호출하지 않는다**(수동 실행).

---

## 13. 저장·직렬화·리플레이

### 13.1 localStorage
키: `fs_unlocks`, `fs_mastery`, `fs_ac_mastery`, `fs_mission_clears`, `fs_tutorials_seen`, `fs_sp_intro_seen`, `fs_training_clears_v1`, `fs_ai_profile`, `fs_tech_tree_v1`, `fs_wingman_slots_v1`, `fs_realism_mods_v1`, `fs_mp_battlepass_v1`, `ua_custom_pylons_v1`, `ua_gun_belts_v1`, `fs_fuel_pct_v1`, `fs_awacs_stats_v1`, `unsungAce_checkpoint_v2`, `unsungAce_settings_v1`, `ua_mp_callsign`. 리플레이는 IndexedDB `fs_replays_v1`(최대 5개).
- 키 이름 접미사(`_v1`, `_v2`)와 페이로드 `version`을 함께 쓴다. **체크포인트는 `version !== 2`면 조용히 버려진다**(`systems.js:35`). 설정은 필드별 타입 검사 후 기본값에 덮어쓴다(`main.js:728-740`) — **신규 필드에는 이 패턴을 따른다.** 해금·숙련은 버전이 없고 `!!s[k]`로 읽는다.
- **`resetAllSaveData()`(`profiles.js:4532`)의 `removeItem` 목록은 수동 관리다.** 새 저장 키는 여기에 추가한다. `[AUDIT]` 4h는 이 목록의 키가 코드 어딘가에서 실제로 쓰이는지(죽은 키 금지)를 확인한다. 예전의 `fs_battlepass_v1`은 실제 키 `fs_mp_battlepass_v1`로 고쳤다.
- 영구 진행 상태(해금·숙련·마스터리) 테스트는 전역 상태를 오염시킨다. 테스트는 상태를 저장·복원한다.

### 13.2 체크포인트(`sim/systems.js`)
- **화이트리스트 방식**이다. `saveCheckpoint`(`:221`)가 필드를 하나씩 나열하고(`snap.player = {…}` `:322-381`, 월드 `:289-318`), `loadCheckpoint`(`:449`)가 필드마다 직접 대입한다. **새 플레이어 상태 필드는 저장 쪽과 복원 쪽 두 곳에 모두 넣는다.** 누락해도 오류가 없고 값만 기본값으로 돌아간다. 구버전 스냅샷 허용은 `'pylonItems' in sp` 패턴(`:552-553`).
- 순환 참조: `subsys`는 `cloneSubsysSafe`를 거친다(`attacker` 제외). 엔티티 참조를 가진 객체를 `JSON.stringify`하면 순환 오류. 
- **`_` 접두사 캐시를 저장하지 않는다는 규칙은 코드로 강제되지 않는다.** 예외도 있다(`_cpFourTurrets`, `systems.js:262`). 캐시를 새로 만들면 직렬화에 들어가지 않는지 확인한다.

### 13.3 리플레이(`replay.js`)
- 4Hz 키프레임 최대 1200개(초과 시 2:1 솎음). 필드: `p`(위치·속도·자세·hp·cm·스로틀·노즐 등), `e b w`(적·폭격기·윙맨), `m`(미사일), `d`(기만체), `oc`.
- 새 텔레메트리를 AI 디브리핑에 반영하려면 **레코더 → `compressReplayForAi` → 서버 `sanitizeDebriefPayload`(`server.ts:138`, 화이트리스트에 없으면 필드가 버려짐) → `buildDebriefPrompt`(`:281`) → 로컬 대체 `buildLocalFallbackDebrief`(`replay.js:1151`)** 네 곳을 같이 고친다.

### 13.4 새 상태 필드 결정표 (P6)
필드를 추가할 때 아래 표를 채워 보고서에 포함한다.

| 필드 | 체크포인트 | 리플레이 | `state:update`(서버·스냅샷·수신) | 근거 |
|---|---|---|---|---|
| (예) `p.sweep` | 저장 | `sw` | **안 보냄**(원격은 `defaultDeg`) | 의도적 단순화 |

---

## 14. 입력·HUD·UI

### 14.1 키 입력
- 단일 `keydown`(`main.js:1700-3052`)은 **앞쪽 `if … return` 체인이 뒤쪽 `switch`보다 우선**한다. 순서: 전역(F11) → 모달 가드(`:1710-1714`) → MP 채팅/핑/AWACS → `keys[e.code] = true`(`:1811`) → 지상군 블록(`:1811-1878`) → 리플레이·스토리 → 브리핑(`:1894-2188`) → 컷신·튜토리얼·일시정지·아레나 → 비행 `switch`(`:2321-2466`). 홀드 입력은 `readInput()`(`:3097`)가 `keys[]`에서 읽는다.
- **새 모달을 만들면 `main.js:1710-1714`에 `isXOpen()` 가드를 추가한다.** 안 하면 키가 조종으로 새어 나간다. 별도 `keydown` 리스너가 `mp/ui.js:2361`, `battlepass_ui.js:463`, `techtree.js:1311`, 채팅 입력(`mp/ui.js:1854`)에 있다.
- **이미 겹쳐 쓰는 키(새 키를 정할 때 피할 것)**: `L`(미션8 MAD / TGP·Kh-29 락), `Enter`(TGP 락 / 재시작), `ShiftRight`(Kh-29 락), `U`(숙련 변형 토글 / 포탑·AC-130·TWS), `J`(JTAC 패널 / 재머 / 투기 길게), `F7·F8·F9`(CCRP / 아레나 / 훈련), `Digit1·2·T·F·Space·Esc`(AWACS 기지방공 활성 시), `Digit6~9`(AWACS 명령), `F1~F4`(윙맨 명령 / MP AWACS 스킬), `T`(MP 무전 핑), `Enter·Tab`(MP 채팅), `R`(TWS·STT / 정찰기 포드), `V`(FCS / 헬기 오토호버), `X`(TVC / 헬기 전술), `N`(가변익 / 6세대 모드), `F`(기만체 / 폭파조 장치), `C`, `H`, `P`, `M`, `I`(레이더 센서), `O`(IR 무장 선택 중 IR 시커 모드 순환 §14.4, 그 외 `I`와 동일), `Y`, `Z`, `G`, `K`, `B`.
- 지상·해군: WASD 주행, Space 동축, 1~4 탄종, R 락, G 보병 하차, V 조준경, JTAC 패널 J/Q/E/Z/X/Enter/Esc. 헬기: Space/Ctrl 컬렉티브.
- 마우스: 좌클릭 발사, 우클릭 줌, 휠은 비행 중 미사용, 우클릭 메뉴 차단.
- **실패 패턴**: 같은 `switch`의 중복 `case`는 첫 번째만 동작하고 나머지는 죽은 코드. 다른 블록의 같은 키는 앞선 `return`이 가로채 새 기능이 조용히 안 먹는다. **audit에 키 충돌 검사가 없다** `[수동]`.
- **절차**: ① `main.js` 전체에서 `Key<X>`/`Digit<N>`을 grep, 모드별(비행/지상/헬기/브리핑/MP) 사용처를 확인 ② 모달 가드 ③ 도움말 `public/game/index.html:18-50` ④ `docs/TUA-Technical-Manual.html` 부록 A ⑤ 새 홀드 키는 `keys[]`를 쓰면 포커스 상실 시 자동 해제(`autoPauseOnFocusLoss`).

### 14.2 HUD 레이아웃
- 좌표는 전역 `VW`/`VH`(`world.js:9`, 기본 1280×720)를 쓴다. 리플레이·컷신은 이를 임시로 바꿨다 복원하므로 **HUD 코드는 `VW`/`VH`를 써야 한다**(`try/finally` 복원 여부는 unverified).
- 텍스트: `txt()`, `measureTxtW()`, **`txtFit(ctx,s,x,y,maxW,col,align,size,minSize)`**(`hud.js:5-12`, 0.5px씩 줄이다 `minSize`에서 `…`로 자름). 넘칠 수 있는 문자열은 `txtFit`을 쓴다.
- **중앙 상단 배너는 커서 `W._hudTopY`를 읽고 갱신한다.** `drawBossStatusBar`가 기준값을 반환하고(`:4440`) 각 배너가 `W._hudTopY = y + h + gap`으로 갱신한다. **고정 y 좌표를 쓰면 겹친다.**
- 표적 라벨 충돌: `deconflictHudLabelY`(`world.js:4093-4115`)는 표적 라벨만 처리한다.
- 과거 겹침 사건: `61e5eb8`(MACH/G/AoA 박스), `01c3b1e`(우상단 환경 배지), `9566d18`(정찰기 HUD), `eb4ca3b`(연료 선택기·난이도 바), `ee62132`(테크트리).
- **audit은 UI 겹침·넘침을 잡지 못한다.** 2D 컨텍스트 목은 모든 메서드가 빈 함수이고 `measureText`는 항상 `{width:40}`이다(`audit.cjs:90`). `drawHud`/`drawWorld` 호출은 예외가 나는지만 본다. 새 HUD 요소는 1280×720에서 직접 확인하고(`Edge` 헤드리스 스크린샷 가능), 다른 해상도·한글 긴 문자열을 확인한다 `[수동]`.

### 14.3 문구
- 한글 UI 문구에서 게임 메타 용어를 도감에 섞지 않는다(AGENTS.md §1-6). 고유명사는 `LORE_GLOSSARY.md`.
- `ui.js:2269`처럼 기체별 값을 문자열로 하드코딩하지 않는다.


### 14.4 IR 시커 모드 (`O` 키 · `P.irMode`)
- 상태: `P.irMode` = `'MAN'`(기본) | `'HOLD'` | `'SCAN'`, 래치 `P.irLatch`(+`irLatchKey`), 스캔 `P.irScanTgt/irScanT/irScanAcq/irScanOn`, 시선 각속도 `P.irRateDeg/irRateT`. 새 월드(`sim/core.js` makePlayer)와 체크포인트 복원(`sim/systems.js`)에서 `MAN`으로 초기화한다. 서버·멀티 전송 없음(로컬 상태).
- 상수(`data/core.js`, `IR_CONE_DEG` 옆): `IR_TRACK_RATE_DEG = 70`(deg/s), `IR_TRACK_RATE_HYST_T = 0.15`(s), `IR_RATE_RELEASE_BLOCK_T = 1.0`(s, 각속도 초과로 푼 표적을 재래치하지 않는 시간), `IR_SCAN = { coneDeg: 20, sweepDegPerSec: 60, fovDeg: 1.5, minAcqT: 0.1, maxAcqT: 0.5 }`. 새 수치는 이 상수만 고친다(AI의 `AI_IR_CONE_DEG`는 별개이며 AI 기체는 이 경로를 쓰지 않는다).
- 로직은 `updateSeeker`(`sim/sensors.js`)의 보어사이트/SEAM 탐색 직후, dwell(`irLockT`) 계산 직전에 들어간다. `HOLD`/`SCAN`에서 락(`P.irTgt`)이 생기면 `P.irLatch`로 래치하고, 다음 프레임부터 래치 표적이 `irHoldCheck`(생존 · 적 목록 · 기수 기준 `maxGimbalDeg` · 프리플레어 · `irLockOK`: 사거리/LOS/헬기 IR 면역/광학 위장/IEPWS)와 시선 각속도 `|r x vrel| / |r|^2`(0.15초 히스테리시스)를 통과하는 동안 `P.irTgt`를 그 표적으로 고정한다. 해제 시 `irLockPrev = null`로 `irLockT`가 0부터 다시 쌓인다. 무장 전환 · 모드 변경 · 다른 IR 무장으로 바뀌면 해제(모드 값은 유지). 래치 우선순위: 래치된 표적은 SEAM 슬레이브(레이더 STT)·HMD 시점·보어사이트보다 우선하며, 래치 중에 STT 지정이나 HMD 시선이 다른 표적으로 바뀌어도 위 해제 조건이나 O 키 모드 변경 전에는 바뀌지 않는다(락이 없을 때의 최초 획득 순서는 SEAM > HMD/보어사이트 그대로). audit `K1~K4`가 검증한다.
- 키: `O`는 `handleIrModeKey(W)`(IR 무장이 활성이고 `cagedOnly`가 아니면 `cycleIrSeekerMode`, 케이지드이고 무레이더면 거부 메시지, 그 외 `toggleRadarSensor`). `I`는 항상 레이더 센서 토글. 새 키를 추가할 때는 `main.js`의 `case 'KeyO'`가 컨텍스트 의존임을 유의한다.
- HUD(`render/hud.js`): `drawSeeker`가 래치 표적을 1.5° 원 밖에서도 따라가고(`TRACK HOLD`), SCAN 중에는 ±20° 점선 원과 훑는 시커 원(`IR SCAN`)을 그린다. 락 표시 아래에 `IR MAN/HOLD/SCAN` 태그(래치 중에는 `TRACK HOLD  LOS n / 70°/s`), 각속도 초과 해제 직후 2초간 `IR 락 해제: 추적 각속도 초과` 점멸.
- 검증: `scripts/audit.cjs`의 `IR seeker modes: ...` 시험(순환 · 케이지드 거부 · 10/30/60° 유지 · 짐벌/각속도/사망/프리플레어/무장 전환 해제 · dwell 3.2초 · SCAN 15°/25°/2표적/HMD · HPAA · R-27ET · HUD)과 4g-2d(키 바인딩 · 문서 동기화 텍스트 검사).

---

## 15. 로드 순서·전역 스코프·빌드

### 15.1 로드 순서 (`public/game/index.html`)
1. `math` → `data/core` → `scenarios` → `profiles` → `pylons` → `techtree` → `flavor` → `battlepass` → `asm_routes` → `saboteur`
2. `bgm` → `sfx` → `sim/core` → `envelope` → `heli_physics` → `surface_units` → `sensors` → `aa_missiles` → `ag_missiles` → `bombs` → `weapons` → `damage` → `sp_weapons` → `systems` → `missions`
3. `ai` → `render/aircraft_gl` → `world` → `aircraft_models` → `aircraft_rig` → `hud` → `ui`
4. `replay` → `techtree`(UI) → `wingman` → `multiplayer` → `mp/cutscene` → `mp/ui` → `battlepass_ui` → `main`

### 15.2 규칙
- 최상위 `const`/`let`은 공용 전역 렉시컬 스코프이며 `window` 속성이 아니다. **같은 이름을 두 파일에서 `const`/`let`으로 선언하면 나중 파일 전체가 `SyntaxError: Identifier 'A' has already been declared`로 실행되지 않는다.** 현재 최상위 이름 1704개 중 중복 0개.
- `function` 중복은 오류 없이 **나중 파일이 덮어쓴다.**
- 파일 최상위에서 **나중에 로드되는 전역을 즉시 평가하면 `ReferenceError`.** 함수 본문 안에서 호출 시점에 참조하는 것은 안전하다.
- IIFE 파일(`multiplayer.js`, `mp/ui.js`, `mp/cutscene.js`, UI `techtree.js`, `battlepass_ui.js`, `wingman.js`)은 `window.MP_NET`, `window._MP` 같은 export로만 노출한다. 호출하는 쪽은 `typeof X === 'function'`으로 가드한다.
- **`typeof` 가드 뒤에 오타가 숨는다.** 가드된 함수명이 실제 정의와 일치하는지 확인한다. audit 5a-2/5a-3이 일부를 잡는다.
- `battlepass.js`는 이미 정의된 표를 **무조건 대입**으로 확장한다(`AIRCRAFT.f15smtd =`, `TECH_TREE_AIRCRAFT.*`, `AIRCRAFT_CLASS`, `AIRCRAFT_WING_TYPE`, `AIRCRAFT_RWR`, `AC_GUN_MOUNT_OVERRIDE` …). `AC_FLAVOR`, `RADAR_PROFILE`, `AIRCRAFT_DATALINK`는 `if (!X.key)` 가드를 쓴다. **같은 키를 두 파일에서 정의하면 마지막 값이 이긴다.** `battlepass.js`가 `AC_FLAVOR`를 짧은 스텁으로 덮어쓰지 않도록 주의(AGENTS.md).

### 15.3 새 파일을 추가할 때
- **`public/game/index.html`에 `<script src>` 등록만 하면 된다.** audit은 목록을 하드코딩하지 않고 `index.html`을 파싱한다(`audit.cjs:44-56`). 번들러 설정은 필요 없다(`vite.config.ts`에 `publicDir` 설정이 없어 `public/game/**`가 `dist/game/**`로 그대로 복사된다).
- 서버가 읽는 공용 데이터라면 §12.4 규칙.
- 순서를 강제하는 audit 검사는 `sim/envelope.js`가 `sim/core.js` 바로 뒤인지 하나뿐이다(`:2703-2708`).
- audit은 `public/game` 아래 **모든 `.js`를 구문 검사**한다. 임시 스니펫을 `public/` 안에 두면 `[FAIL][SYNTAX]`가 난다. **임시 파일은 `public/` 밖에 만들고 작업 후 삭제한다.**

---

## 16. 검증 (audit·bench) — 작성 규칙

### 16.1 실행
```
node scripts/audit.cjs                           # 기대값: 오류 0건. 'ws' 미발견 시 npm install 후 재실행
node scripts/flight_bench.cjs --verify-determinism   # 비행·공력·엔진·AI 변경 시
```
PowerShell에서는 `[FAIL]` 줄이 **stderr**로 나온다: `Start-Process node -ArgumentList 'scripts/audit.cjs' -Wait -NoNewWindow -RedirectStandardOutput out.txt -RedirectStandardError err.txt` 후 err.txt에서 `[FAIL]|AUDIT`를 찾는다. 소요 약 10초.

### 16.2 audit 구조 (`scripts/audit.cjs`)
1. 구문 검사(`vm.Script`) → 2. `index.html` 순서 VM 로드 → 3~4. 데이터·시뮬레이션(**대형 템플릿 문자열 하나**, `:191`~`:2693`) → 4g 이후 Node 쪽 서버 블록 → 5. 정적 분석.
- 등록: `tryRun(label, fn)`(예외를 `simErrs`에 모음), `dataErrs.push(…)`, Node 쪽 `fail(tag, msg)`. 종료 코드 1 = 실패.

### 16.3 테스트 코드 작성 제약 (VM 템플릿 문자열 안)
- **백틱, `${`, 백슬래시 이스케이프 금지.** `'\n'`은 실제 개행으로 바뀌어 `[FAIL][SIM]` 구문 오류가 난 사례가 있다. 텍스트 파싱은 `indexOf`/`split(String.fromCharCode(10))`로.
- `require`/`fs`/`REPO`를 쓸 수 없다. 서버 소스가 필요하면 `sandbox.__AUDIT_MP_SERVER_SRC`(`:166`)로 텍스트를 주입해 문자열 검색으로 파싱한다.
- 스텁: `rctx = getContext('2d')`. `window.MP_NET`은 테스트에서 임시 객체로 교체(`isActive: () => true` 필요)하고 `try/finally`로 복원.
- `newWorld({...})`의 프리셋 옵션은 **`loadout:`**(숫자 인덱스 또는 `'B'`)이다(`makePlayer(..., opt.loadout, ...)`). **`loadoutIdx:`는 무시된다.** `audit.cjs`·`flight_bench.cjs`의 호출을 모두 `loadout:`로 고쳤고, `[AUDIT]` 4h가 스크립트에 `loadoutIdx` 옵션이 다시 들어오는지 검사한다.
- 시작 직후 약 400프레임은 발사가 무시된다(인트로). `stepWorld`는 dt 인자를 무시한다. `stepWorld`가 가짜 레이더 STT 집합을 지우므로 락 시험은 매 프레임 재주입한다.
- 무작위 적을 쓰는 시험은 흔들릴 수 있다. 다표적 검사 전에 적을 `alive=true`로 되살린다.
- **영구 진행 상태(해금·숙련)를 건드리는 테스트는 전역 상태를 격리한다.**
- 문자열 `Date.now`를 쓰는 서버 시험은 `Date.now`를 고정 시계로 바꾸고 `finally`에서 복원. `sinceMs = 0` 같은 값은 truthiness 검사로 누락될 수 있으니 `== null`을 쓴다.

### 16.4 정적 분석(5단계)이 잡는 것 / 못 잡는 것
**잡는다**: 정의되지 않은 `name(` 호출, `typeof X === 'function'`/`!== 'undefined'` 가드 뒤의 오타, 함수 안의 9개 변수(`ac sys victim killer peer room unit P W`) 미선언 사용.
**못 잡는다**: 로드 순서를 고려한 참조, 프로퍼티 호출(`obj.fn()`), 동적 호출, 문자열 키, 같은 줄에 `typeof name`이 있을 때 그 줄의 `name(` 호출(`:3406`).
- 3단계 일반 기체 루프의 `FLAVOR` 검사(`:224-226`)는 **전역 `FLAVOR`가 정의되지 않아 죽은 코드**로 남아 있다. 대신 3b가 전 기체의 `AC_FLAVOR` 존재·게임 메타 용어 금지·첫 문단 마침표를 검사하고, 5문단과 애칭 마무리는 **신규 기체에 필수**(기존 위반은 부채 목록)로 강제한다.

### 16.5a 구현 명세서 불변식과 부채 목록(ratchet) 규칙
`audit.cjs`의 **3b**(VM, 정규화 이전 원본 데이터)와 **4h**(Node, 서버 표·저장 키·스크립트 옵션)가 이 문서의 규칙을 기계적으로 강제한다.
- **새 위반은 실패한다.** 고치기 어려워 남겨 둔 기존 위반은 '감소만 가능한 부채 목록'(`ratchet`)에 키를 적어 둔다. 목록에 없는 키가 위반하면 실패하고, **고쳐서 목록의 키가 위반하지 않게 되면 "목록에서 지우라"며 실패한다.** 목록은 줄어들기만 한다.
- 현재 부채 목록: `AIRCRAFT_RCS_M2` 미등록 45기, 도감 5문단 위반 2기(`a10 bm335`), 도감 애칭 마무리 위반 57기, 엔진 수↔`flames` 예외 `sea_hawk`, `TECH_TREE_AIRCRAFT` 노드 없음 `bm335`, 서버 HP 상한이 클라이언트 HP를 자르는 18기.
- 새 기체는 부채 목록에 **추가하지 않는다.** 규칙을 지켜 등록한다.
- 새 불변식을 만들면 3b(클라이언트 데이터) 또는 4h(서버·파일)에 추가하고, 부채가 있으면 같은 방식으로 고정한다.

### 16.5 그 밖의 사각지대 요약
UI 겹침/넘침, 키 충돌, 체크포인트 필드 누락, 모델 형상이 실제로 맞는지, 도감 명사형 종결·내용 품질, 매뉴얼 동기화, `docs`의 수치 일치, 리플레이·MP 동기화 누락. **이 목록은 §2의 보고서 "수동 확인" 칸으로 가야 한다.**

---

## 17. 문서·도감·매뉴얼 동기화

| 변경 | 갱신 대상 |
|---|---|
| 신규 기체 | `AC_FLAVOR`(5문단, 명사형 종결, 메타 용어 금지, 애칭 마무리), 필요 시 교범 |
| 신규 무장 | `WPN_FLAVOR`, 테크트리 해금 노드(운용국 전체) |
| 키·조작 | `index.html:18-50` 도움말, `docs/TUA-Technical-Manual.html` 부록 A, 훈련 교범, PDF 재생성 `node scripts/build_manual_pdf.cjs`(Edge/Chrome 헤드리스) |
| 센서·무장 규칙 | 기술 교범 3.2~3.3절 등 |
| 기능 명세 | `docs/*.md`를 **구현 상태에 맞게 갱신**(명세와 코드가 갈라지면 오류가 증식한다) |
| 에이스 컴뱃·윙맨 고유명사 | `LORE_GLOSSARY.md` 확정 번역 |

- 교범·도움말·PDF 동기화를 강제하는 검사는 없다 `[수동]`. 기술 교범 부록 B의 일부 표기(`public/index.html`, "134종")는 낡았다.
- 도감 참조 기준은 `F-15S/MTD`, `XFA-27` 등 기존 기체의 분량·밀도.

---

## 18. 반복된 결함 유형과 막는 규칙

| # | 유형 | 대표 커밋 | 막는 규칙 |
|---|---|---|---|
| 1 | 미정의 심볼·오타 호출 | `e8307f2`, `3d709df` | §15.2 `typeof` 가드 오타, audit 5단계 0건 |
| 2 | 직렬화 순환·필드 누락 | `fad49fd` | §13.2 저장·복원 양쪽 |
| 3 | AI 상태 루프(무한 도주) | `b8aa80e`, `7eae4bb` | 상태기계 변경 시 재진입·리셋 조건 검토 + 회귀 테스트 |
| 4 | HUD 겹침·넘침 | `61e5eb8`, `01c3b1e`, `9566d18` | §14.2 `W._hudTopY`·`txtFit` |
| 5 | UI 레이아웃 충돌 | `ee62132`, `eb4ca3b` | 인접 요소 좌표 직접 확인 |
| 6 | 클라이언트·서버 표 불일치 | `db4cd09` | P1, §12.3 + audit 대조 추가 |
| 7 | 고증 데이터·스키마 오류 | `bbb0531`, `8340ea5`, `c35589f` | §3 표준 필드, 2D TVC `gYaw=0`, `noAb` |
| 8 | 도감 품질·덮어쓰기 | `ef13c81`, `af030d2`, `14c7375` | §15.2 가드, §17 |
| 9 | 새 역할·모드의 예외 누락 | `6671b59`, `91d180a` | 새 역할 추가 시 UI·서버 검증·무장 제거·배지 매핑 목록 점검 |
| 10 | 물리·비행 모델 회귀 | `3905206`, `e61396f` | §4.5 TVC 조건 불변, §4.7 VTOL 호버, §4.11 bench |

---

## 부록 A. 알려진 위반 목록과 처리 상태

> 2026-12-19 실측 후 같은 날 처리. **고침**은 코드·데이터를 고치고 audit(3b/4h)가 재발을 막는다. **부채 고정**은 소유자 판단이나 실기 자료가 필요해 남겨 두고 audit `ratchet`로 늘어나지 않게만 막는다. **이 표의 "부채 고정" 기체를 참고 구현으로 복사하지 않는다.**

| # | 항목 | 상태 | 처리 |
|---|---|---|---|
| A1 | `rwrDeg` 누락 11기 | 고침 | `sr71a mig25rb tornado_gr4a j8fr f117a`는 기체 정의에, 헬기 6종은 등록 루프에 값 기입. 3b가 검사 |
| A2 | `AIRCRAFT_RWR` 미등록 15기 | 고침 | 변형기는 원형기 항목 복사(`registerMissingRwr`), `b2a`는 AN/APR-50, 헬기는 `APR-39`·`L-150`·일반 명칭. **`sr71a`·`f117a`·헬기 일부는 기종명을 일반 명칭으로 적었으므로 실기 확인 필요** |
| A3 | `tu160m2` 데이터링크 누락 | 고침 | `'TKS2'` 등록 |
| A4 | 서버 `GEN_MAP`/`ROLE_MAP` 누락 4기 | 고침 | `yf23a 5.0`, `ya9a 4.0`, `xfa27rail`·`adf01helios 6.0`, 역할 등록. 4h가 검사 |
| A5 | `bm335` 테크트리 노드 없음 | 부채 고정 | 특수 병기라 노드가 없다. 의도로 보고 `ratchet`에 명시 |
| A6 | `AIRCRAFT_RCS_M2` 미등록 45기 | 부채 고정 | 실기 RCS 자료가 필요. 신규 기체는 필수 |
| A7 | `wetN === dryN`인데 AB 토글 가능 9기 | 고침 | `hasAfterburnerAc()`로 AB 장비 판정. 클래식 제트에 `noAb`를 붙이지 않은 이유는 §3.1 |
| A8 | `rig.swingWing` 없음 (`su24mp`, `tornado_gr4a`) | 고침 | 원형 모델 비율을 축소한 값으로 추가. **육안 확인 필요** |
| A9 | `swing`/`tvc` 객체 공유 | 고침 | 파생형 정의에서 복사. 3b가 검사 |
| A10 | 모델 별칭 | 고침 | `xfa27rail`·`adf01helios`를 깊은 복사로 별개 객체화. 3b가 검사 |
| A11 | 엔진 수 ↔ `flames` 불일치 | 고침 / 예외 1 | `pakda 4`, `pwmk1 3` 등록. `sea_hawk`(이분 배기)만 부채 고정 |
| A12 | 모르는 `intake` 문자열 | 고침 | `f18c`→`underTwin`, `f9f hunter_f6 sea_hawk`→`sideRound`. **육안 확인 필요** |
| A13 | `ui.js` 가변익 범위 하드코딩 | 고침 | `ac.swing.min/max`를 읽음 |
| A14 | 서버 HP 상한 역할명 불일치 | 고침 / 일부 부채 | `ATTACK 260`, `PENETRATOR 225`로 역할명 일치. 상한이 클라이언트 HP를 자르는 18기는 부채 고정(소유자 판단) |
| A15 | `resetAllSaveData` 죽은 키 | 고침 | 실제 키로 교체. 4h가 죽은 키를 검사 |
| A16 | audit 리그 NaN 게이트 죽은 코드 | 고침 | `buildArticulatedAircraftRig`와 `sweep` 키로 복구(전개·최소 후퇴각) |
| A17 | audit `FLAVOR` 일괄 검사 죽은 코드 | 고침 | 3b가 `AC_FLAVOR` 존재·메타 용어·첫 문단을 검사(5문단·애칭은 신규 필수) |
| A18 | `invalidateAircraftEnvelope` 호출처 없음 | 보류 | 현재 런타임 스펙 변경 경로가 없어 실해 없음. 스펙을 런타임에 바꾸는 기능을 만들 때 호출한다 |
| A19 | `flight_baseline.json` | 고침 | FM_V2 켠 상태로 재생성(`--write-baseline`), 결정성 검증 통과 |
| A20 | `getWaveDragProfile` 기본값 | 고침 | 변형기는 원형기 군, AB 보유 초음속기는 중간 군. 3b가 검사. `f15smtd`·`f16xl`은 고증 조정 기체라 제외 |
| A21 | `STEALTH_ROLES_PENETRATOR_SPEC.md` 계수 | 고침 | 문서 머리에 코드와 다른 항목을 정정 |
| A22 | `W.link.contacts` 생성처 없음 | 보류 | 죽은 코드(unverified). 확인 후 정리 |
| A23 | 서버 `EW_JAM_AIRCRAFT`에 `tornado_gr4a` 없음 | 고침 | 추가. 4h가 `hasJammer`와 대조 |
| A24 | `loadoutIdx` 옵션 | 고침 | 전부 `loadout`로 교체. 4h가 재발 검사 |

---

## 부록 B. 기존 문서와 충돌하는 항목 (이 문서 기준으로 정정)

### `AIRCRAFT_WEAPON_AUTHORING_GUIDE.md`
| 가이드 | 실제 |
|---|---|
| `AIRCRAFT_WING_TYPE`은 `profiles.js` | **`techtree.js:3550`**, 후행 파일이 덮어씀 |
| `RADAR_PROFILE`은 `profiles.js` | **`pylons.js:4470`(뼈대) + `techtree.js` 등이 덧씀** |
| `NO_HMD_AIRCRAFT`는 `techtree.js` | **`profiles.js:1451`** |
| `CARRIER_CAPABLE_AC`는 `techtree.js`/`profiles.js` | **`scenarios.js:1630`** |
| `swing` "11개 필드, 하나라도 빠지면 NaN" | **12개**, 코드가 기본값으로 채워 **NaN은 나지 않음** |
| `presets` "[최소, 중간, 최대] 3개" | 임의 길이 허용(audit은 2개 이상) |
| 가변익 기체 목록에 `X-02S` | **`x02s`는 `swing`이 없다**(`FORWARD_SWEPT`) |
| 헬기 필수 필드 `heliMaxSpd heliClimb heliYawRate heliPitchMax heliRollMax heliNoIrHeat` | **어떤 코드도 읽지 않는다.** 실제 스키마는 `rotorSpec` |
| VTOL `vtolHoverThrustMul` | **존재하지 않는다** |
| `maxAoA < 1.60` 필수 | audit 허용 ≤1.65. 코드는 >1.6이면 도로 보고 자동 변환 |
| 기체 10곳 연동 | 서버 `GEN_MAP/ROLE_MAP`의 **서버 gen이 PT 비용 기준으로 클라와 다름**, `SPEED_AGILITY_PROFILE`·`getWaveDragProfile`·`RSS_PROFILE`·`liftingBodyAc` 등 빠진 항목 있음(§4.3, §11) |
| `flames` 개수와 `SUBSYS_SPEC` 일치 "필수" | 코드는 강제하지 않는다. `audit.cjs` 3b가 강제한다(A11) |

### `AGENTS.md`
- "2D 노즐은 `gYaw: 0`"은 audit이 `f22 f15smtd su47` 3기만 검사한다.
- "`AIRCRAFT_DATALINK`... 미탑재 기체는 `'NONE'`" — 미등록은 조용히 `LINK16`이 된다(A3).

### `docs/STEALTH_ROLES_PENETRATOR_SPEC.md`
- §9.3의 수치 계수 일부가 코드와 다르다(A21). 라인 번호도 낡았다.

### `docs/TUA-Technical-Manual.html`
- 3.3절 "탐지거리 ∝ RCS의 4제곱근"은 구현되어 있지 않다(§9.3).

---

## 부록 C. 변경 유형별 체크리스트

각 항목을 **했다 / 해당 없음(근거) / 못 했다(이유)** 로 표시해 보고한다.

### C-1. 신규 고정익 기체
- [ ] 표준 필드만 사용, 단위(rad/N/lb/m²) 확인, `aStall<1.25`, `maxAoA<1.60`, `fcsAoA≤maxAoA`, `structG≥fcsG`, `gearH>0`
- [ ] AB 없으면 `noAb:true`, `wetN===dryN`, `abMul:1`
- [ ] `supercruise`는 실기 근거가 있을 때만 `true`, `tvc` 2D는 `gYaw:0`, `hasThrustReverser`는 실기 보유 시만
- [ ] `rwrDeg` 숫자, `AIRCRAFT_RWR`, `RADAR_PROFILE`, `AIRCRAFT_DATALINK`(문자열), `NO_HMD_AIRCRAFT`, `AIRCRAFT_RCS_M2`, 스텔스 티어 Set, `TECH_TREE_AIRCRAFT`(`genIdx`) 모두 **명시 등록**
- [ ] `AIRCRAFT_WING_TYPE`(덮어쓰기 지점 확인), `AIRCRAFT_CLASS`, `AC_GUN_MUZZLES`(gun>0), `SUBSYS_SPEC` 엔진 수, `CARRIER_CAPABLE_AC`, `FLAP_SPEC`
- [ ] `getWaveDragProfile`/`getHighAoaBleedMul`/`SPEED_AGILITY_PROFILE`/`ENERGY_FIGHT_PROFILE`/`THROTTLE_AIRBRAKE_PROFILE`/`RSS_PROFILE` 등록 여부 판단 기록
- [ ] 전용 모델 `MODELS.<key>`(별칭 금지), `flames`·`props` 개수 = 엔진 수, `intake`/`tailType` 유효 값, 좌우 대칭 직접 확인
- [ ] 전용 `pylons.js` `case`, 테크트리 필터 확인
- [ ] `AC_FLAVOR` 5문단
- [ ] 서버 `AIRCRAFT_GEN_MAP`, `AIRCRAFT_ROLE_MAP`(+ 해당 Set), HP>195면 서버 상한 확인
- [ ] 파생형이면 중첩 객체 복사, `_bpCopyAircraftTables` 확인
- [ ] `flight_bench`로 해수면/3km/10km 성능·최고속 측정(기존 기체 분포와 비교, 이상치 설명)
- [ ] `audit.cjs` 0건 + 신규 기믹 `tryRun` 추가
- [ ] 보고서에 audit이 못 잡는 항목(§16.5)을 수동 확인 칸으로 기재

### C-2. 가변익 기체
- [ ] C-1 전부
- [ ] `swing` 12개 필드 명시(`clAMax * R2D`, `aStallMax/maxAoAMax * D2R`), 파생형은 `swing` 새 객체
- [ ] `XMax < 기준값`(cd0 제외하고 값이 줄어드는 방향) 확인
- [ ] `AIRCRAFT_WING_TYPE = 'SWING_WING'`
- [ ] `rig.swingWing`(`minDeg/maxDeg`가 `swing.min/max`와 같음, `defaultDeg`)
- [ ] `ui.js:2269` 가변익 범위 문구 확인
- [ ] AI·원격 기체가 후퇴각을 표현하지 않는다는 점 보고
- [ ] 시험: `p.sweep` 변화, `cycleSweep`, AUTO 응답, 체크포인트 왕복

### C-2b. 가변 전진익 (`morph`)
- [ ] §6.8의 `morph` 필드 6개 명시, `swing` 미사용
- [ ] 평면형 `SWITCHBLADE` 등록, 9단계 모델(별개 객체)·`AIRBRAKE_MAP`·`acMap` 정규식
- [ ] 자동 규칙(마하·받음각)과 액추에이터 속도 확인, 수동 조작 없음
- [ ] `flight_bench` 전후 비교, 세대·센서 등록(§9)
- [ ] AI·멀티플레이가 전개율을 표현하지 않는다는 점 보고

### C-3. 날개 평면형 타입
- [ ] `WING_PLANFORM_TYPES` 항목 + `evalWingPlanformAero` `case` + `AIRCRAFT_WING_TYPE` 매핑 3종 모두
- [ ] `sim/core.js`와 `sim/envelope.js`(AI 엔벨로프)에 미치는 영향 보고
- [ ] 모델 형상과 일치 확인

### C-4. 엔진·추진·조종계
- [ ] `thrustAt`·`ramDry`·`waveCD`·`qWallCdAt` 변경 시 `flight_bench` 전후 비교와 `--verify-determinism`
- [ ] TVC 속도벡터 정렬 조건(165 m/s, 0.34 rad) 불변 확인
- [ ] VTOL 변경 시 수직 호버·후방 피치업 확인
- [ ] 새 상태 필드는 §13.4 표 작성, `p.w`/`p.wd` 초기화 쌍
- [ ] AI(`flyAI`)와 윙맨이 같은 필드를 쓰는지 확인

### C-5. 센서
- [ ] §9.1 표의 모든 항목 명시, §9.2 일관성 규칙
- [ ] HUD B-scope 한계(100 km, ±60°)와 충돌 여부
- [ ] 적 AI가 이 센서를 쓰는지(`aiRadar`는 기체 프로필 미사용) 확인
- [ ] 서버 신뢰 경계(`recon:mark` 등), 리플레이 기록 여부 결정
- [ ] 교범 3.2~3.3절

### C-6. 무장
- [ ] 가이드 §4 + AGENTS.md §2 전부, `launchRange` 명시, `Object.assign` 파생의 로드 순서
- [ ] `WPN_FLAVOR`, 파일런·테크트리·`resolveIrWpnKey`, 서버 `resolveMaxWeaponDamage`
- [ ] 플레어류는 `type:'flare'`

### C-7. 서버 메시지·서버 권위 기능
- [ ] §12.2 1~7 전부, 속도 제한(140/s) 영향, 합산 전송
- [ ] 적에게 숨길 정보는 서버에서 보내지 않음, 수신자별 직렬화
- [ ] 공용 데이터는 `loadSharedGameLib` 규칙(순수 IIFE)
- [ ] 서버 테스트(`engine._test`, 고정 시계, `shutdown()`)

### C-8. 키·HUD·UI
- [ ] `main.js` 전체 grep으로 키 충돌 확인(모드별), 모달 가드, 도움말·교범 부록 A
- [ ] HUD는 `VW/VH`, `txtFit`, `W._hudTopY`, 1280×720 직접 확인
- [ ] 하드코딩 문구 금지

### C-9. 저장되는 상태 필드
- [ ] §13.4 표(체크포인트/리플레이/MP) 작성, 저장·복원 양쪽 추가
- [ ] localStorage 키는 `resetAllSaveData` 목록과 버전 접미사
- [ ] 테스트에서 전역 진행 상태 격리
