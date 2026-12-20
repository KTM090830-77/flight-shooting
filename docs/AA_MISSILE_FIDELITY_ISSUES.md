# 공대공 무장 고증/로직 이슈 목록 (후속 수정용)

작성 시점: 2026-12-19 · 대상: `public/game` 공대공 미사일(가상 무장 제외) · 상태: **조사 결과만 정리, 코드는 수정 전**

수정 시 `AGENTS.md` 규칙(도감 `flavor.js`, `scripts/audit.cjs` 갱신, 테크트리 연동)을 함께 적용한다.

## 범위와 제외

- **수치만 고치면 되는 항목은 최저 우선도로 D절에 따로 모았다.** (A~C절을 먼저 처리)
- **제외 2: 소유자가 의도한 설계.** 90° 빔 Pk 0, 기동 방어는 결정적·소모성 대응수단은 확률적, IIR `lockT` 3.2초 플레어 면역 램프(연속 램프), 기총 노즈 보조.
- **제외 3: AIM-9M `SUSPEND` IRCCM.** 1985 NDPC 정책 메모(AIM-9M: 다색 레티클, 급상승 거부, 좁은 추적 시야, 기억 기능)의 "기억 기능"을 "플레어를 무시하고 표적의 기존 운동 외삽 위치로 조향"으로 단순화한 모델로 판단해 유지. 정지 중 유도점은 `m.est` 외삽 위치이며 직진 비행이 아니다. 후속 정리는 문구뿐이다(아래 C3).

## A. 코드 버그 (동작이 의도와 어긋남)

### A1. SARH 발사 허용거리가 AIM-7M 기준으로 고정됨 (HIGH)
- 위치: `sim/aa_missiles.js` > 발사 함수 > `else` 분기의 `if (d > maxLaunchRange('aim7', P.pos[1], P))`
- 대상: `tws = arh || twsLaunch`가 거짓인 SARH 전부 (aim7, aim7p, r27er, r3r, r530, super530d)
- 영향: 미사일 자체 값(R-27ER `launchPlus` +20km, R-3R 실제 약 8km, R.530 실제 약 20km)이 발사 허용 판정에 반영되지 않는다. HUD 사거리 표시(`wpnKey` 사용)와 불일치.
- 수정: `maxLaunchRange(type, ...)`로 교체하고, R-3R·R.530에 `launchRange`(또는 `baseRange`)를 명시. 현재는 기본 분기(`clamp(40000 + 2.5 * alt, 40000, 70000)`)가 적용되어 R-3R·R.530도 40~70km로 표시된다.

### A2. 정밀 데이터링크가 `linkGuide` 없는 미사일의 갱신을 막음 (MEDIUM)
- 위치: `sim/aa_missiles.js` > 발사 함수 `m.impreciseDl = !dlPreciseMsl`, 비행 함수 `dlActive = (!!w.linkGuide || m.impreciseDl || ...)`
- 증상: 레이더를 켠 채 링크 표적만으로 쏜 AIM-120C·R-77-1·PL-12 등에서 `lEntry.precise`가 참이면 `impreciseDl = false`가 되고, `linkGuide`도 거짓이어서 `dlActive`가 거짓. 정밀 링크가 부정확 링크보다 불리한 역전.
- 수정: `dlActive`에서 "링크 발사(`m.dlMode`가 있음)" 조건을 따로 두거나, `impreciseDl` 대신 "링크 표적 발사" 플래그를 분리.

### A3. Meteor `linkGuide` 누락 (MEDIUM)
- 위치: `data/core.js` > `WPN.meteor`
- 증상: `dlPreciseMsl` 목록에는 있어 "DL-CEC 정밀"로 표시되지만, 비행 중 `isImprecise`가 항상 참이 되어 오차 약 280m의 갱신만 받는다. 실기 Meteor는 양방향 데이터링크와 타 플랫폼 정보 수신을 지원.
- 수정: `linkGuide: true` 추가.

### A4. AAM-5가 IRIS-T가 아니라 AIM-9X를 상속함 (LOW~MEDIUM)
- 위치: `data/core.js` > `WPN.aam5 = Object.assign({}, WPN.iris_t || WPN.aim9, ...)`
- 원인: `core.js`(스크립트 45번)가 `profiles.js`(47번)보다 먼저 로드되어 `WPN.iris_t`가 아직 없다. 실제 값은 `thrustN` 12455N, `burn` 6, `boostT` 3, `life` 28, `minMach` 0.6으로 AIM-9X와 같다.
- 수정: AAM-5를 `profiles.js`로 옮기거나 필요한 필드를 직접 명시.

### A5. 폭격기 플레어가 어떤 IR 미사일도 속이지 못함 (MEDIUM)
- 위치: `ai.js` 90행 근처 `W.decoys.push({ ... kind: 'flare', ... })`
- 증상: 모든 시커는 `d.type === 'flare'`로 검사하는데 이 객체에는 `type`이 없다.
- 수정: `type: 'flare'` 추가. (다른 곳의 플레어는 `type`을 이미 사용)

### A6. Tu-160M2 데이터링크가 기본값 LINK16으로 처리됨 (LOW)
- 위치: `data/techtree.js` > `AIRCRAFT_DATALINK`에 `tu160m2` 항목 없음 → `getAircraftDatalink`의 `|| 'LINK16'`
- 수정: 러시아 기체 규격(`TKS2`)을 명시. (조사 시점에 이 기본값에 걸리는 기체는 이것뿐)

## B. 고증과 어긋남 (중요)

### B1. 후방 전용 시커(AIM-9B, R-3S)가 비행 중 후방 조건을 검사하지 않음 (HIGH)
- 위치: `sim/aa_missiles.js` > `irRange()`의 `if (w.rearAspectOnly && aspect < 0.62) return 0` (발사 전 락온에만 사용)
- 증상: 발사 후 표적이 선회해 배기구가 안 보여도 계속 추적한다. 이 시커의 핵심 약점이 빠져 있다. 또한 주석·도감의 "태양 극취약"에 해당하는 태양 유혹 처리가 미사일 쪽에 없다.
- 수정 방향: 비행 중 표적 대비 측방·전방 상대각 임계 초과가 일정 시간 지속되면 락 상실. 태양은 별도 설계 필요(도감의 문구를 줄이는 선택지도 있음).

### B2. 헬기 IR 락온 면역 규칙이 대헬기 무장까지 막음 (MEDIUM, 설계 의도 확인 필요)
- 위치: `sim/aa_missiles.js` > `isHeliIrImmuneToWeapon` (IIR 계열과 `ty90`만 허용)
- 실행 결과 면역(락온 불가): aim9m, r73, r60m, magic2, pl5e, aam3, r27et, **stinger, igla_s**
- 실제: Stinger·Igla-S는 헬기 자위용으로 만든 무장이고, R-60은 Mi-24의 대헬기 무장이었다.
- 수정 방향: 헬기 탑재 대헬기 무장(stinger, igla_s, 필요 시 r60m)은 예외 처리.

### B3. 데이터링크 규격 오류 (MEDIUM)
- F-22A: 코드는 `LINK16` 송수신. 실기는 Link-16 수신 전용이라고 알려져 있다. 현재 `rxOnly`는 F-2A와 `noRadar` 기체에만 적용된다. (출처 미확인, 확인 후 수정)
- JA-37: 코드는 `LINK16`. 비겐은 Link-16 이전 기체로, 스웨덴 자체 링크였던 것으로 알려져 있다. (출처 미확인)

### B4. R-74가 IIR이며 LOAL·헬기 락온 가능으로 처리됨 (LOW~MEDIUM)
- 위치: `data/core.js` > `WPN.r74` (`irccm.type: 'IIR'`, `noIir` 없음) / `sim/sensors.js` > `loalTarget`이 `noIir`로 LOAL을 판정
- 실제: Wikipedia는 관성항법을 R-74M2에만 붙여 설명한다(R-73 페이지).
- 수정 방향: LOAL 가능 여부를 `noIir`와 분리한 전용 필드로 두고, R-74의 시커 분류를 재검토.

### B5. 비-프랑스 기체에 Super 530D 배정 (MEDIUM)
- JA-37: `ammoNames`에는 `RB 71`(Skyflash)로 되어 있는데 실제 무장은 `super530d`.
- Gripen C/E 파일런에도 `super530d`가 있다. 실기에서는 쓴 적이 없다.
- 테크트리 EU 대체 매핑(`Meteor → Super 530D` 등)도 같이 점검 필요.

### B6. R-27ER / AIM-7P 중간유도·종말조명 모델 (분석 중)
- 위치: `sim/aa_missiles.js` > `insCoastSarh` 분기
- 현재 구현: 중간유도 갱신과 종말 조명을 STT 하나로 묶었다.
  - STT 유지 중이고 (`m.t < 1.2` 또는 표적이 시커 FOV 25° 안)이면 `illum` 참, 표적 실제 위치로 `m.est`를 갱신.
  - 그 밖(STT 해제, 또는 FOV 밖)이면 `illum` 거짓, `m.fresh = false`, 선형 외삽만 한다. 주석상 "TWS 갱신 금지". 표적 5.5km(`sttWarnDist`)에서 재락을 요청하고, 2.2km 안까지 미조명이면 `m.lost`.
- 근거 자료(사용자 제공):
  - 소련 교범 발췌: R-27은 라디오 보정 관성 유도 + 종말구간 반능동 시커. 즉 중간유도 갱신과 종말 조명은 별개 기능이다.
  - missilery.info 9Б-1101К 페이지: 시커는 운반체 사격통제의 표적지정을 받은 후 1초 안에 사용 준비, 표적(ЭПР 3 m²) 포착거리 25km, "라디오 보정 관성 유도 시간 30초(운반체와 최대 25km 이격 기준)"로 읽히나 문장 해석이 모호함.
  - "СНП 모드 자동 포착, 최대 발사거리의 85%": 기술한 대로라면 СНП는 TWS(сопровождение на проходе)이고 TWS→STT 자동 전환 규칙으로 보인다(DCS FC 매뉴얼 TWS 항목과 일치). 이 경우 미사일 비행 중 거동의 근거가 아니라 발사 전 레이더 전환 규칙이다. 원문의 주어(레이더인지 미사일 시커인지) 확인 필요.
- 추가 근거(사용자 제공, 교범 321쪽): 유도 시스템은 "시커가 표적을 추적하지 않은 채 궤적의 최대 70%까지 라디오 보정 관성 유도"를 쓰고, 보정 신호는 **레이더 방사의 부엽(사이드로브)**으로 전송된다. 궤적 종말 구간에서 시커가 표적을 포착해 반능동 유도로 넘어간다. 같은 자료 주변에서 R-27ER은 R-27R의 추진체만 교체한 형이라고 확인됨(시커·유도 구조는 R-27R과 동일).
- 판단:
  1. STT→TWS 전환 시 "순수 관성"은 부정확하다. 보정은 부엽 방사로 전달되어 주빔 조명(STT)과 별개 채널이다. 레이더가 방사하며 표적 트랙을 가지는 동안 보정은 유지된다고 보는 쪽이 자료와 맞다. 단, TWS에서 보정이 가능한지 명시한 문장은 아직 못 봤다.
  2. 종말 조명 요구 시점이 너무 늦다. 현재는 5.5km 경고·2.2km 상실. 자료는 궤적 마지막 약 30% 구간(약 25km급 포착거리)부터 시커 추적을 전제한다.
  3. 시커가 추적하지 않는 구간(최대 70%)에도 현재 코드는 시커 계열 로직을 적용한다. `sarhNow()`가 참이면 비행 초기부터 `chaffSeduce(...)`가 실행되어 장거리에서도 채프가 시커를 유혹한다(채프 800m 이내·시커 시야 `fov` 25° 안·표적 시선 10° 이내면 확률 판정). 실제로 이 구간의 시커는 표적을 보지 않는다. AIM-7M(발사 전 락온 상태에서 시커가 처음부터 추적)과 달리 R-27ER·AIM-7P에는 맞지 않는다.
- 제안(미적용): 3단계 분리.
  1. 중간유도(시커 비추적): 발사기 레이더가 방사 중이고 표적 신선한 트랙(STT 또는 TWS)이 있으면 `m.est` 갱신. TWS는 정밀도를 낮춰 잡음 부여(`impreciseDl` 방식). 이 구간에서 `chaffSeduce` 비활성. 트랙이 끊기면 마지막 `est` 외삽(현 코드와 동일).
  2. 종말 진입: 남은 거리 ≤ max(시커 포착거리, 발사 거리의 30%) 또는 잔여 비행시간 비율 30% 이하(둘 중 하나로 확정 필요). 이때부터 시커 지정이 필요하다.
  3. 종말 조명: 진입 후 STT 조명이 없으면 유도 상실(현재 5.5km/2.2km 규칙 대체). 시커 계열 로직(채프 유혹, 시커 FOV)은 여기서부터 적용.
- 노칭 연동(별건, 결정 보류): `sarhNow()`가 참인 상태에서 노칭이 걸리면 즉시 `m.lost`. 중간유도 구간 실제로는 레이더 트랙 상실 → 보정 중단 후 관성 비행이다. 소유자 설계(노칭 결정적 처리)와 얽혀 있어 이번 제안에서는 건드리지 않는다.
- 열린 질문: ① 교범에서 TWS 중 라디오 보정 허용 여부 ② 종말 진입 기준(거리 30% 대 포착거리 대 시간 비율) ③ 85% TWS→STT 자동 전환을 플레이어에 넣을지 ④ 발사 자체를 TWS에서 허용할지(현재 STT 필수).
- R-27ER=R-27R 동일 시커이므로 R-27R을 추가할 때 같은 유도 파라미터를 공유할 수 있다.
- AIM-7P도 같은 분기를 쓰므로 변경 시 영향 범위에 포함된다. (AIM-7P Block II는 발사 항공기의 중간유도 갱신 수신)

## C. 확인 필요 (결정 보류)

- C1. IIR `lockT` 학습이 플레어 저항 램프와 구름 이탈 확률 모두 플레이어 발사 미사일에만 적용됨 (`isIirAim9`가 `m.owner.kind !== 'player'`면 거짓). AI 발사 AIM-9X·IRIS-T·MICA IR이 플레이어보다 플레어에 취약. 의도된 난이도인지 확인.
- C2. `linkGuide` 값: R-37M, MICA EM(구형), R-77-1은 `false`인데 실기는 데이터링크 갱신을 가진다(R-77 페이지·MICA 페이지). AIM-54C는 `true`인데 AWG-9 자체 갱신만 가졌다는 설명이 있다. 확인 후 정리.
- C3. `SUSPEND` 문구: 주석과 `msg`의 "시커 추적 일시정지"를 "추적 해 기억 유지(Memory)" 취지로 바꾸고, 도감에도 같은 설명을 적용. 발동 각도 18°는 메모의 "아주 좁은 시야"보다 넓으나 시야 값이 비공개라 튜닝값. PL-5E II, Stinger, Igla-S는 이 모델을 빌려 쓰는 근사.
- C4. 후방 락 요구가 없는 구형 SARH(R-3R, R.530)의 반응 모델은 이번에 검토하지 않음.

## D. 수치 수정 항목 (최저 우선도)

필드 이름은 `data/core.js`(`WPN`) 기준이고 `r77_1`·`r77m`·`iris_t`·`pl15`·`pl10`은 `profiles.js`, `pl12`는 `pylons.js`에 있다. 질량을 바꿀 때는 `dryMassKg + propMassKg = massKg`를 유지하고 `lb`(= massKg × 2.2046 반올림)도 같이 갱신한다. 출처는 주로 Wikipedia 제원표라서 제원이 출처마다 다른 항목은 비고에 적었다.

### D1. 질량·길이·직경

| 무장 | 필드 | 현재 | 자료값 | 비고 |
|---|---|---|---|---|
| R-3R (`r3r`) | `massKg` | 83 | 93 | K-13 페이지(R-3R 발사 중량 93kg). 길이 3.42m는 일치 |
| AIM-174B (`aim174`) | `lengthM` | 6.55 | 5.0 | 6.55m는 부스터를 단 SM-6 길이로 보임 |
| AIM-174B | `massKg` | 860 | 830 | 1,830lb. `lb` 1890 → 1830 |
| AIM-54C (`aim54`) | `lengthM` | 4.01 | 3.9 | |
| AIM-54C | `massKg` | 463 | 460 | 1,015lb |
| R-37M (`r37`) | `lengthM` | 4.2 | 4.06 | Wikipedia 기준. 출처에 따라 4.2m도 있음 |
| R-37M | `massKg` | 600 | 510 | RVV-BD(수출형) 기준. 600kg은 구형 R-37 값으로 보임. 확인 후 결정 |
| TY-90 (`ty90`) | `massKg` | 20 | 25 | |
| TY-90 | `lengthM` | 1.86 | 1.95 | 직경 0.09m는 일치 |
| R-60M (`r60m`) | `massKg` | 43.5 | 45 | R-60M은 R-60보다 42mm 길다 |
| R-60M | `lengthM` | 2.09 | 약 2.13 | 위와 같은 페이지 |
| R-73 (`r73`) | `diaM` | 0.17 | 0.165 | 사소함 |
| PL-12 (`pl12`) | `massKg` | 199 | 180 | Wikipedia는 180kg. 199kg을 쓰는 자료도 있어 출처 간 차이. 확인 후 결정 |

위 항목의 `propMassKg`는 `massKg` 변화량만큼 조정하면 된다(건조 질량은 유지).

### D2. 사거리(`maxLaunchRange` / `launchRange` / `launchPlus` / `baseRange`)

공통: 아래 값은 모두 "최대 발사 허용 거리"로, 헤드온 고고도 기준 최대 사거리에 가깝다. 밸런스를 위해 줄인 것이라면 유지해도 된다(그 경우 이 표는 참고만).

| 무장 | 현재 | 자료값 | 비고 |
|---|---|---|---|
| R-3R | 40~70km(기본 분기) | 약 8km | A1과 함께 수정(`launchRange` 지정) |
| R.530 (`r530`) | 40~70km(기본 분기) | 20km(최소 1.5km), 마하 2.7 | A1과 함께 수정 |
| Super 530D (`super530d`) | 40~70km | 40km | 고고도에서 70km까지 올라감. 상한 조정 검토 |
| R-77-1 (`r77_1`) | 40~70km | 110km | `launchRange` 없음 |
| R-77M (`r77m`) | 105km | 190km | |
| AIM-120D (`aim120d`) | 65~105km | 130~160km | `launchPlus` 10km. AIM-120C 55~95km(자료 90km)는 일치 |
| AIM-174B | 135~165km | 240km 이상 | `launchPlus` 95km |
| AIM-54C | 155km | 184km | |
| R-37M | 120km | 200km(RVV-BD), 300~400km(R-37M) | |
| PL-15 | 115km | 145km(PL-15E), 200~300km(국내형) | |
| Meteor | 115km | 120~200km 이상 | 사소함 |
| R-27ER (`r27er`) | 60~90km | 약 66km(유효, 정면), 최대 130km | 대략 일치. A1 수정 후 재확인 |

### D3. 시커 시야각(`fov`, `gimbal`, `hmdConeDeg`)

| 무장 | 필드 | 현재 | 자료값 | 비고 |
|---|---|---|---|---|
| R-73 | `hmdConeDeg` | 75 | 약 40° | R-73 페이지(시커가 중심선에서 40°까지 포착) |
| R-74 | `hmdConeDeg` | 80 | 미확인 | R-73 계열이라 같은 기준 적용 여부 확인 |
| R-60M | `hmdConeDeg` | 34 | ±20° | `fov` 36도 같이 조정 |

### D4. 추진 데이터 (`thrustN`, `burn`, `propMassKg`)

- **AIM-9B, R-3S:** `thrustN × burn / (propMassKg × 9.81)` 환산 시 비추력(Isp)이 약 82초로 고체추진제 값(220~270초)보다 훨씬 낮다. `propMassKg`가 약 3배 크거나 추력이 낮다. 두 필드 중 근거가 있는 쪽을 찾아 맞춘다. 영향은 질량 감소 계산에 한정되는 걸로 보인다.
- **Stinger, Igla-S, TY-90:** 같은 환산에서 Isp가 약 315~325초로 고체추진제 한계(약 270초)를 넘는다. `propMassKg`가 작다.
- **R.530:** 코드는 16.5kN × 6.5초 단일 추력이다. Wikipedia는 83.3kN × 2.7초 + 6.5초 순항이라고 적는다. 다만 83.3kN × 2.7초를 추진제 60kg으로 환산하면 Isp가 약 380초가 되어 비현실적이므로, 자료값이 의심스럽다. 교차 확인 전에는 반영하지 않는다.

### D5. 주석·문서 표현

- `data/core.js`의 R-3R 주석 `R-3R (AA-2D Atoll-D)`: AA-2D는 IR형 R-13M. R-3R은 AA-2B/C.
- `data/core.js`의 Super 530D 주석 "마하 4.5급": Wikipedia는 Super 530F가 마하 4.5, 530D는 마하 5 미만.

## E. 가상 무장(QAAM, Darkfire, Starfire) 기준표 (초안, 결정 대기)

### E1. 기준 원칙(합의 방향)
1. 정체성은 시리즈 전체의 합집합으로 정한다(어느 판에서든 그 무장을 대표하는 특징).
2. 수치는 최신 시점(에이스 컴뱃 7·8)을 기준으로 하되, 이 게임의 인게임 순위 안에서 배치한다. 인게임 현실 무장 사거리는 이미 줄여 놓았으므로(예: AIM-120D 실제 130~160km, 코드 65~105km) 절대값을 옮기지 않는다.
3. 효과 수치(피해량 등)는 이 게임의 `MISSILE_DMG` 표로 구현한다. AC04식 명중률(열 발 중 아홉)은 가져오지 않는다. 명중률은 플레어·노치·IIR 램프가 정한다.
4. 가상 무장은 현실 기체에 싣지 않는다(현실에 없으므로). 예외는 아래 E2의 F-15S/MTD.

### E2. QAAM
- 원작 특징: 재추격, 넓은 락온, 후방(6시) 락(AC5 이후), 헬멧 레티클 비행경로 밖 락(AC6), 높은 피해량, 국가별 모티브(AIM-9X, IRIS-T, AAM-5, R-73).
- 피해량(미적용, 결정 대기): PS2 시대 표준 미사일의 2배, AC7·AC8은 약 1.5배(소유자 기억, 이번 조사에서 판별별 수치는 미확인). 최신 기준 1.5배를 쓴다.
  - 구현 방식(제안): "1.5발분 피해"로 해석. `missileDmgVsAir`에서 QAAM(`w.dmgMul = 1.5`)일 때 `kill' = 1 - (1 - kill)^1.5`(표준 난이도 IR 0.65→약 0.79, 하드코어 0.35→약 0.48), `frac`은 1.5배 후 1.0 상한. 단순 ×1.5는 표준 난이도에서 kill 0.975로 거의 확정 격추가 되어 피한다. 보스 부위·`T.ace` 고정값 분기에도 같은 배율 적용 여부 결정 필요.
- 후방 락: 현재 `hmdConeDeg: 95`로 후방 180° 락 불가. 확장 여부와 방식 결정 필요.
- **적용 완료(2026-12-19): 지속추진 + 25km 비행거리 한도 + 무제한 재추적.** `WPN.qaam.sustain = { cruiseMach: 2.2, tau: 1.5, maxPathM: 25000, relookT: 1.2 }`. 추력은 속도 유지용 조절로 상시 작동(상한 `thrustN`), 질량 고정, 수명은 시간이 아닌 `m.pathM`(누적 비행거리)로 판정하고 25km 초과 시 자폭한다. TVC 최대 G(62)는 부스트(`boostT` 4.5초)에만 쓰고 이후 `aeroGmax`(44)로 선회한다. `reattackMax: 999`(사실상 무제한)이며 재추적은 비행거리 한도·시선 차폐·속도 하한(185m/s)에 의해서만 끝난다.
- **적용 완료: 시커를 게이트위드 IRCCM으로 변경.** IIR 학습(lockT) 면역은 쓰지 않는다(`noIir: true`). 재추적 선회 중에도 게이트위드 플레어 낚임 판정을 유지하고, 플레어에 낚이면 `relookT`(1.2초) 뒤 또는 플레어 소멸 시 진짜 표적(`m.orig`)을 각도와 상관없이 다시 지정한다(360° 인지). `heliLock`(헬기 락온)과 `loalCapable`(LOAL)은 유지.
- 검증: `scripts/audit.cjs`에 QAAM 지속추진·자폭·무제한 재추적·플레어 재지정·F-15S/MTD 무탑재 테스트 추가. 기존 기준선 실패(`ws` 모듈 없음) 외 오류 없음.
- 탑재: 현재 F-15S/MTD(BP S1 T15, 실기체), XFA-27(BP S1 T30), ADF-01 FALKEN/Helios(BP S2), ADF-11F에 있음. F-15S/MTD는 실기체라 QAAM을 제거하고 AIM-9X로 변경했다(2026-12-19 적용, `battlepass.js` 로드아웃·하이라이트, `pylons.js` 레일/CFT 옵션, `techtree.js` 안내 문구). `node scripts/audit.cjs`는 기존 기준선 실패(`ws` 모듈 없음) 외 오류 없음.
- 도감: `flavor.js`의 "초고기동 공대공 미사일"을 용어집 확정 번역 "고기동 공대공 미사일"로 정정.

### E3. Darkfire BVRAAM (추후 교정 — 소유자 결정: QAAM 구현·플레이 확인 이후)
- 원작: X-02S 무장창의 "개량형 Dark Fire 중거리 공대공 미사일"(AC7). 시리즈 전체로는 X-02 전용 XMAA/XLAA/4AAM(소유자 기억, 미확인). AC7에서 X-02S의 4AAM은 다른 기체 4AAM보다 유도 시작 전 직선비행이 짧았다(소유자 기억). 즉 X-02 변형은 같은 계열 표준보다 상위로 설정되어 있다.
- 수정 제안 정정: 앞서 "AIM-120D~AAM-4B급(105~122km)으로 낮춘다"고 했으나, X-02 변형이 계열 표준보다 강하다는 점을 반영해 **AAM-4B(122km)와 AIM-260(145km) 사이(약 130~145km)**를 권장한다. 현재 165km는 인게임 2위(PL-17 168km 다음)라 AIM-54(155km)와 AIM-260(145km)을 넘는다. 최종 값은 결정 필요.
- 초기 유도 대기: 이 게임에는 어떤 미사일에도 유도 시작 지연(`guideDelayT` 류) 모델이 없다. 구현하려면 TWS 다표적 살보 전용 필드를 새로 도입해야 한다(표준 약 1.0초, Darkfire는 짧게). 필수 아님, 결정 필요.
- 다표적 4표적과 14초 자동 보충: 프로젝트 고유 설계로 유지. 4표적은 기체별 `twsSalvoMax`로 결정되며 미사일 성능이 아니다.
- 도감: "차세대 장거리 능동 공대공 미사일"을 "개량형 중거리"로 정정(사거리를 위 범위로 맞출 경우). 용어집에 Darkfire·Starfire 확정 번역 추가.

### E4. Starfire ASM
- 원작: X-02S 무장창의 차세대 대함 미사일, 별칭 "Flipper"(형상 유래). 속도 설정은 확인하지 못함.
- 코드: `speed: 1420` m/s(약 마하 4.2). 도감의 "극초음속"과 "마하 4"는 서로 모순(극초음속은 마하 5 이상). 문구에서 "극초음속"을 빼거나 속도를 올리는 둘 중 하나로 정리.

### E5. 미확정·미검증
- AC7/8 QAAM 피해 1.5배, X-02 전용 계열(XMAA/XLAA/4AAM)과 AC7 초기 유도 대기 차이는 모두 소유자 기억이며 이번 조사에서 확인하지 못했다.
- 인게임 사거리 순위는 현재 `maxLaunchRange` 기준이며 A1 수정 후(SARH 고정 `aim7` 제거) 일부 값이 바뀔 수 있다.

## 출처

- AIM-9M 정책 메모: https://www.esd.whs.mil/Portals/54/Documents/FOID/Reading%20Room/MDR_Releases/FY16/14-M-0540-14-M-1337/Memorandum_For_NDPC_re_Policy_Statements_AIM_9M_and_HARM001.pdf (사용자 인용, 2~3쪽)
- K-13 / R-3R: https://en.wikipedia.org/wiki/Vympel_K-13
- R-73 / R-74: https://en.wikipedia.org/wiki/R-73_(missile)
- R-27: https://en.wikipedia.org/wiki/R-27_(air-to-air_missile)
- R-77: https://en.wikipedia.org/wiki/R-77_(missile)
- Meteor: https://en.wikipedia.org/wiki/MBDA_Meteor
- MICA: https://en.wikipedia.org/wiki/MBDA_MICA
- 9Б-1101К: https://missilery.info/missile/p27/9b1101k
- MiG-29 교범(스캔, scribd): 사용자 제공 URL. 이번 조사에서는 본문을 열지 못해 사용자 인용문에만 의존.
- R-60: https://en.wikipedia.org/wiki/R-60_(missile)
- R-37: https://en.wikipedia.org/wiki/R-37_(missile)
- R.530: https://en.wikipedia.org/wiki/Matra_R530
- Super 530: https://en.wikipedia.org/wiki/Super_530
- AIM-120: https://en.wikipedia.org/wiki/AIM-120_AMRAAM
- AIM-54: https://en.wikipedia.org/wiki/AIM-54_Phoenix
- AIM-174B: https://en.wikipedia.org/wiki/AIM-174B
- PL-12 / PL-15 / PL-10: https://en.wikipedia.org/wiki/PL-12 , https://en.wikipedia.org/wiki/PL-15 , https://en.wikipedia.org/wiki/PL-10
- TY-90: https://en.wikipedia.org/wiki/TY-90
- QAAM: https://acecombat.wiki.gg/wiki/Quick_Maneuver_Air-to-Air_Missile
- X-02S / ADF-11F (Ace Combat 7): https://acecombat.wiki.gg/wiki/X-02S_Strike_Wyvern , https://acecombat.wiki.gg/wiki/ADF-11F_Raven
- 4AAM / XMAA: https://acecombat.wiki.gg/wiki/4_Target_Air-to-Air_Missile , https://acecombat.wiki.gg/wiki/Advanced_Medium-Range_Air-to-Air_Missile
