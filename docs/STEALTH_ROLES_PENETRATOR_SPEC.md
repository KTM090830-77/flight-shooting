# 동적 스텔스 RWS · 멀티패스 150m · 역할군 전면 개편 및 침투폭격기(`PENETRATOR`) 통합 구현 명세서

> **문서 목적**: 다음 작업 세션에서 추가 탐색 없이 바로 구현에 착수할 수 있도록, 모든 설계 수치·규칙·수정 대상 파일 및 핵심 함수/라인 위치를 정리한 실행 명세서이다.
> **필수 준수 규칙**: `AGENTS.md` (모든 기체·무장 실기 고증, 상세 해설, `LORE_GLOSSARY.md` 용어 준수, 변경 후 반드시 `node scripts/audit.cjs` 0 errors 확인, **`git push` 금지 — 로컬 커밋만 수행**).

> **구현 후 정정 (2026-12-19)**: 이 문서는 설계 당시 수치다. 구현된 코드(`sim/sensors.js`)와 다른 계수가 있으며 **코드가 우선**이다. 차이점:
> - 탐지각 배율(`aspectMul`): 코드는 정면 ±45° 1.00 / 측면 1.75 / 후방 ±45° 1.45 (이 문서의 1.00/1.30/1.20 아님)
> - 애프터버너 배율: 코드는 1.25 (이 문서의 1.18 아님)
> - AWACS ×1.75, 대스텔스 `stealthDetMul` 계수는 코드에 없다 (`stealthDetMul`은 테크트리 UI 표시 전용)
> - 5G 13~16 km, 6G 8~11 km 목표값은 코드의 `baseRws`(5G 12400~14200 m, 6G 9200~10200 m)와 `sensorMul`·`aspectMul`이 곱해진 결과로 달라진다
> - 이 문서의 줄 번호(`sensors.js L129~154` 등)는 현재 코드와 맞지 않는다
> 멀티패스 150 m와 정찰 저항(`getStealthReconResist`)은 문서와 코드가 일치한다. 센서 규칙 전반은 `IMPLEMENTATION_SPEC.md` §9를 본다.

---

## 1. 지형 멀티패스(Multipath) 고도 상향 (`55 m → 150 m AGL`)

### 설계 사양
- 현재 `55 m AGL`인 지표/해면 멀티패스 유효 고도를 **`150 m AGL`**로 상향한다.
- 고도별 교란 계수(`seaGroundK`) 곡선:
  - `agl <= 60 m`: 최대 강도 `1.0` (초저공 완전 교란)
  - `60 m < agl <= 150 m`: `1.0` → `0.12` 선형/부드러운 감쇠 (`clamp(1 - ((agl - 60) / 90) * 0.88, 0.12, 1.0)`)
  - `agl > 150 m`: `0` (비활성)
- 기존 도심 빌딩 차폐(`building`) 및 채프 시너지(`synergyMul = 1.85`) 로직은 그대로 유지한다.

### 수정 대상 파일
| 파일 경로 | 대상 함수 / 위치 | 수정 내용 |
| :--- | :--- | :--- |
| `public/game/sim/aa_missiles.js` | `getMultipathEnv(W, T)` (L1092~1125) | `agl <= 55` → `agl <= 150` 상향 및 0~60m(1.0) / 60~150m(1.0→0.12) 감쇠 곡선 적용. |
| `public/game/sim/sensors.js` | `P._multipathActive` 갱신부 (L1162~1165) | `getMultipathEnv` 결과 그대로 연동되는지 확인. |
| `public/game/render/hud.js` | 멀티패스 HUD 표시부 (`_multipathActive` 검색) | 150m 이하 구간에서 `MULTIPATH` 인디케이터 정상 표시 확인. |

---

## 2. 동적 스텔스 RWS 피탐 거리 & 정찰 마킹 저항

### 2-1. 동적 RWS 탐지 / 락온 거리 (45~72 km 맵 스케일)

현재 `getEffectiveRadarRanges(P, e)`는 `detR`에 스텔스/RCS 감쇠를 적용하지 않아 스텔스기도 100~144km에서 RWS에 노출된다. 아래 공식으로 **실시간 동적 RWS 피탐 거리(`effRwsDet`)**와 **락온 거리(`effLock`)**를 계산한다.

$$\text{effRwsDet} = \text{baseRws} \times M_{\text{aspect}} \times M_{\text{ab}} \times M_{\text{sensor}} + \Delta_{\text{bay}} + \Delta_{\text{pylon}}$$

#### 기본 거리 등급표
| 등급 | 대상 기체 | 기본 RWS (`baseRws`) | 기본 락온 (`effLock`) |
| :--- | :--- | :---: | :---: |
| **비스텔스 (1~4G)** | `F-15C`, `Su-27`, `F-16C`, `MiG-29` 등 | 기존 레이더 최대치 (`65~120 km`) | 기존 유지 (`48~85 km`) |
| **준스텔스 (4.5G)** | `Rafale`, `EF2000`, `F-15EX`, `KF-21 B1/B2`, `Gripen E` | **34 ~ 42 km** | **24 ~ 30 km** |
| **5세대 스텔스 (내부무장)** | `F-22A`, `F-35A/B/C`, `J-20`, `Su-57`, `KF-21 B3`, `Su-75` | **13 ~ 16 km** | **6 ~ 8 km** |
| **6세대 스텔스 · 전익기 · 침투기** | `F-47`, `F/A-XX`, `GCAP`, `FCAS`, `J-36`, `B-2A`, `H-20`, `PAK DA`, **`F-117A`** | **8 ~ 11 km** | **4 ~ 6 km** |

> **AI 5·6세대기 정합**: `public/game/data/core.js`의 `ENEMY_TYPES` 내 5·6세대기 `stealthLock`이 현재 `21,000 ~ 30,000 m`로 과대 설정되어 있으므로, 플레이어 기체와 동일한 스케일(5G `6,000~8,000 m`, 6G `4,500~6,000 m`)로 일괄 조정한다.

#### 동적 페널티 / 센서 계수
| 변수 | 조건 | 값 |
| :--- | :--- | :--- |
| `M_aspect` | 탐지자 시선 대비 표적 기수 각도: 정면(≤30°) / 측면(30~150°) / 후방(>150°) | `1.00` / `1.30` / `1.20` |
| `M_ab` | 표적 애프터버너 점화(`ab === true` 또는 `thr > 1.0`) | `1.18` (Dry: `1.00`) |
| `Δ_bay` | 스텔스기 미사일·폭탄 발사 직후 **5.0초간** (`e._bayOpenUntil > W.t`) | RWS **`+12,000 m`**, 락온 **`+6,000 m`** |
| `Δ_pylon` | 스텔스기 외부 파일런 장착 수(`externalStoreCount`) | 1개당 **`+2,500 m`** (최대 `+18,000 m`) |
| `M_sensor` | 일반 X-밴드 / 대스텔스 레이더(`stealthDetMul`) / **AWACS·정찰기 DL** | `1.00` / `stealthDetMul` (`1.25~1.40`) / **`1.75`** |

### 2-2. 모든 스텔스기의 정찰 마킹 저항 (Stealth Recon Resistance)
적 정찰기(`R`키 포드 및 `stepAiReconUnits` AI 정찰기)가 스텔스기를 스캔·마킹할 때 적용:

| 스텔스 등급 | 공중 스캔 가능 거리 배율 | 스캔 소요 시간 배율 | 마킹 지속 시간 배율 (기본 25초) |
| :--- | :---: | :---: | :---: |
| **5세대 스텔스기** | **×0.70** (`18 km → 12.6 km`) | **×1.25** | **×0.65** (`25초 → 16.2초`) |
| **6세대 스텔스 · 전익기 · `F-117A`** | **×0.55** (`18 km → 9.9 km`) | **×1.45** | **×0.50** (`25초 → 12.5초`) |

- **저항 약화 예외**: 표적 스텔스기가 **무장창 개방 중(`_bayOpenUntil > W.t`)**이거나 **외부 파일런을 장착(`externalStoreCount > 0`)**한 경우 위 감소/증가 보정치를 **절반(50%)으로 약화**한다.

### 수정 대상 파일
| 파일 경로 | 대상 함수 / 위치 | 수정 내용 |
| :--- | :--- | :--- |
| `public/game/sim/sensors.js` | `getEffectiveRadarRanges(P, e)` (L129~154), `isStealthBlocked(P, e)` (L265~285) | 동적 RWS 피탐 거리 `getDynamicStealthRwsRange(P, e, W)` 신설 및 `detR`/`lockR`에 반영. |
| `public/game/sim/sensors.js` | `stepReconPodAndDl(W, P, dt)` (L618~665), `stepAiReconUnits(W, dt)` (L724~765) | 스텔스 마킹 저항 함수 `getStealthReconResist(e, W)` 적용 (스캔 거리·스캔 시간·마킹 지속시간 차등). |
| `public/game/sim/aa_missiles.js`, `ag_missiles.js`, `bombs.js` | 플레이어/적기 무장 발사 직후 | 스텔스기 발사 시 `shooter._bayOpenUntil = W.t + 5.0` 기록. |
| `public/game/data/core.js` | `ENEMY_TYPES` (L2114~2132) | AI 5G/6G `stealthLock`을 플레이어 기체 스케일(5G `6~8km`, 6G `4.5~6km`)로 정합. |
| `public/game/render/hud.js` | 스텔스기 HUD 상태 표시부 | `STEALTH: LOW-OBS` / `⚠ BAY OPEN (+12KM)` / `⚠ EXT STORES` 실시간 상태 배지 출력. |

---

## 3. 스텔스 다목적기 전용: 무경보 은밀 ASM (Silent ASM)

### 설계 사양
- **적용 대상**: `role === 'MULTIROLE'`이면서 스텔스 속성(`ac.stealthLock > 0`)을 가진 기체 (`F-35A/B/C`, `F-35A ROKAF/EUR/JP`, `Su-75`, `KF-21 B3`, `F/A-XX`, `GCAP`, `FCAS`, `KF-XX`).
- **동작 규칙**:
  - 스텔스 다목적기가 적 본진 ASM 회랑에 진입할 때, **자신이 적 정찰기에 의해 마킹되지 않은 상태(`!(P.reconMarkedUntil && W.t < P.reconMarkedUntil)`)라면 적 팀 전체에 발령되는 ASM 침투 경고 알림을 생략**한다.
  - 반대로 **적 정찰기 마킹이 찍혀 있는 상태라면 일반 기체와 동일하게 적 팀에 ASM 경보가 발령**된다.
  - 스텔스 다목적기 본인 HUD에는 `SILENT ASM (은밀 진입 · 미경보)` 또는 `⚠ ASM EXPOSED (정찰 마킹 감지됨)` 상태를 표시한다.

### 수정 대상 파일
| 파일 경로 | 대상 함수 / 위치 | 수정 내용 |
| :--- | :--- | :--- |
| `public/game/sim/weapons.js` | ASM 진입 판정 및 `sendAsmAlert` / 상태 전파부 (L640~760) | `isSilentAsm = isStealthMultirole && !(P.reconMarkedUntil && W.t < P.reconMarkedUntil)` 판정 추가, `silent: true` 플래그 전달. |
| `public/game/multiplayer.js` | ASM 이벤트 송수신 핸들러 | `msg.silent === true` 수신 시 적 팀 경고 배너/사운드 생략. |
| `electron/mp-server.cjs` | ASM 진입 브로드캐스트 핸들러 | `silent` 플래그를 그대로 중계(필요 시 마킹 상태와 연동). |
| `public/game/render/hud.js` | ASM 상태 HUD 표시부 | `SILENT ASM` / `ASM EXPOSED` 인디케이터 출력. |

---

## 4. 신규 역할군: 침투폭격기 (`PENETRATOR`) 및 `F-117A Nighthawk` 추가

### 4-1. 침투폭격기(`PENETRATOR`) 핵심 규칙 (**조건 완화 반영**)
- **핵심 특능 — 레이더 점령 전 단독 본진 직타**:
  - 공방전에서 중앙 레이더 사이트(또는 해상 호위구축함)를 점령·격파하기 **전에도 적 본진 직접 타격 및 사전 ASM 진입 가능**.
  - **타격 조건 (완화 확정)**:
    - ~~멀티패스(150m) 강제 조건 및 스텔스 은신 강제 조건은 제거한다.~~
    - **유일한 필수 조건**: **적 본진 8 km 이내에 직접 근접**해야 사전 타격/ASM이 허용된다 (장거리 순항미사일 원거리 날먹 방지).
- **밸런스 제약**:
  - 폭장량이 적은 정밀 소폭장 운용(1회 소티당 본진 HP의 **약 6~10% 견제 타격** 수준, 단독 완파 불가).
  - 공중전 DFM 불가 (`canDfm: false`), 반격 기동 시 **저공 채프·플레어 폭주 이탈** 수행.
  - 레이더 미점령 상태에서도 적 기지 **CIWS 및 근접 방공**은 정상 작동.

### 4-2. 신규 기체 `F-117A Nighthawk` (미국 4G · 4.0 PT · `PENETRATOR`)
- **고증 제원**:
  - 엔진: GE F404-F1D2 무애프터버너 × 2 (`dryN: 21,600 * LBF`, `noAb: true`, 최대 마하 0.92 아음속)
  - 익형: `STEALTH_DELTA` (67.5° 급후퇴 다면체 스텔스 델타익), `emptyLb: 29,500`, `fuelLb: 18,000`, `fcsG: 6.0`, `structG: 8.0`
  - 스텔스: 극스텔스 (`stealthLock: 4200`, RWS `8~10 km`, 정찰 마킹 저항 6G/전익기급 `-45% / -50%`)
  - 센서: **레이더 미탑재 (`noRadar: true`)** + **FLIR/DLIR 광학·레이저 타게팅 포드** (`hasIrst: true`)
  - 무장: **기관포 미탑재 (`gun: 0`)**, **공대공 미사일 미탑재**, 내부 무장창 **`GBU-27 Paveway III` 2000lb 레이저 유도폭탄 × 2발** 한정 (또는 `GBU-31 JDAM` × 2발).
  - 모델링: 다면체(Faceted) 쐐기형 블랙 스텔스 동체, V자형 버터플라이 미익, 격자 흡입구, 평면 슬릿 배기구.
  - 상세 해설(`AC_FLAVOR.f117a`): `F-15S/MTD`, `XFA-27` 수준 분량의 고증 해설 작성.

### 4-3. 침투폭격기(`PENETRATOR`) 배정 기체 목록
- 신규: **`F-117A Nighthawk`** (미국)
- 기존 재편: **`Tornado IDS`** (유럽), **`Su-24M`** (러시아), **`A-6E Intruder`** (미국), **`JH-7A`** (중국)

---

## 5. 전체 10대 역할군 최종 개편 표

| 역할군 코드 | 한글명 | 대표 배정 기체 | 공중/지상 배율 | DFM / ASM / 반격 | 고유 역할 능력 |
| :--- | :--- | :--- | :---: | :---: | :--- |
| `FIGHTER` | 제공전투기 | `F-22`, `F-15C`, `Su-27/35/57`, `J-20`, `EF2000`, `F-47`, `J-50` | 120% / 80% | **DFM** / × / **강제 CRA** | 공중 우세 최강자 |
| `INTERCEPTOR` | **초고속 요격기** *(신설)* | `MiG-31`, `MiG-31K`, `PAK-DP`, `F-14D`, `F-15JSI` | 115% / 70% | × / × / **AB 긴급 이탈** | **특수기(AWACS·정찰·폭격·핵·린드부름) 피해 +25% · 락온 거리 +20%** |
| `SEAD_EW` | **전자전·SEAD** *(신설)* | `EA-18G`, `Tornado ECR`, `Su-24MP`, `J-16D`, `J-15DT` | 90% / 방공 **160%** | × / **ASM** / **ECM 펄스(4초)** | **방공·레이더·기지대공 피해 160% · ARM 명중 시 기지 방공 마비 시간 +50%** |
| `PENETRATOR` | **침투폭격기** *(신설)* | **`F-117A`**, `Tornado IDS`, `Su-24M`, `A-6E`, `JH-7A` | 75% / 130% | × / **사전 ASM(≤8km)** / **채프 이탈** | **레이더 미점령 상태에서도 적 본진 8km 이내 직접 타격·ASM 가능** |
| `STRIKE` | **종심 전폭기** *(개편)* | `F-15E/EX/K`, `Su-34`, `Tornado GR4`, `J-16`, `J-36`, `F-4E` | 95% / **135%** | × / **고속 ASM** / **채프 폭주 이탈** | 레이더 점령 후 고속·대폭장 본진 폭격 특화 |
| `MULTIROLE` | 다목적기 | `F-16`, `F/A-18`, `F-35`, `Rafale`, `Gripen`, `KF-21 B2/3`, `J-10C` | 100% / 100% | **DFM** / **ASM** / **강제 CRA** | 유일한 DFM+ASM 양립 · **스텔스 다목적기는 미마킹 시 무경보 ASM** |
| `ATTACK` | 공격기 | `A-10C`, `Su-25SM3`, `AC-130J`, `Harrier`, `Su-17M4`, `A-4M/7D` | 80% / 125% | × / **ASM** / **30초 DFM 면역** | 중장갑 CAS·지상전 지속력 |
| `BOMBER` | 전략폭격기 | `B-2A`, `B-1B`, `Tu-160M2`, `Tu-22M3`, `H-6K`, `H-20`, `PAK DA`, `BM-335` | 50% / 180% | × / **ASM** / **6초 긴급 가속** | 대규모 본진 폭격·역전 전략 자산 |
| `RECON` | **정찰기** *(공식 편입)* | `SR-71A`, `MiG-25RB`, `Tornado GR4A`, `J-8FR` | 마킹 ×2.0 (본진 ×1.5) | 기종별 차등 / × / 차등 | 다중 마킹·저빈도 DL·조기경보·**스텔스 다목적기 무경보 ASM 무력화** |
| `SPECIAL` | **가상 특수기** *(순수화)* | `X-40`, `CFA-44`, `PW-Mk.I`, `ADFX-02`, `ADF-01`, `ADF-11F`, `X-02S`, `XFA-27` | 110% / 110% | **DFM** / **ASM** / **강제 CRA** | BP/가상 슈퍼플레인 전용 |

### 역할군 개편 수정 대상 파일
| 파일 경로 | 대상 함수 / 위치 | 수정 내용 |
| :--- | :--- | :--- |
| `public/game/data/profiles.js` | `AIRCRAFT_ROLE_CLASSES` (L44~51), `AIRCRAFT_CLASS` (L53~165) | `INTERCEPTOR`, `SEAD_EW`, `PENETRATOR`, `RECON` 추가 및 134기체+`f117a` 역할 재배정. |
| `public/game/data/techtree.js` | 미국 트리 + `AIRCRAFT.f117a` 정의 | `F-117A Nighthawk` 정규 추가(제원·익형·무장·스텔스·내부 GBU-27 × 2). |
| `public/game/data/flavor.js` | `AC_FLAVOR.f117a` | `F-117A` 상세 해설 추가 (`F-15S/MTD` 수준 분량). |
| `public/game/render/aircraft_models.js` | `MODELS.f117a` | 다면체 스텔스 쐐기형 동체 + V-tail 절차적 3D 모델 추가. |
| `public/game/render/ui.js` | `SEL_COL.f117a` (L133) | 격납고 기체 대표 색상 등록. |
| `public/game/sim/weapons.js` | `roleProf` (L615~646), 카운터 보상부 (L940~962), `targetUnlocked` (L638) | 10대 역할군별 `airMul`/`groundMul`/`canDfm`/`canAsm`/`canCounter`/카운터 효과 구현. `PENETRATOR`는 `distToEnemyBase <= 8000`일 때 `targetUnlocked` 없이도 사전 ASM/직타 허용. |
| `public/game/sim/core.js` | `hurt()` 본진/방공/특수기 피해 계산부 (L2130~2165) | `INTERCEPTOR` 특수기 +25%, `SEAD_EW` 방공/기지대공 160%, `PENETRATOR` 레이더 미점령 시 본진 8km 이내 직타 허용. |
| `public/game/multiplayer.js` | `getBaseDmgEfficiencyLabel()` (L35~49), 기지 방공 마비 처리 | 로비 라벨에 10대 역할군 표시 반영 + `SEAD_EW` ARM 명중 시 기지 대공 수리/마비 시간 +50%. |
| `electron/mp-server.cjs` | `base:hit` 검증부 | `PENETRATOR` 역할 기체가 레이더 미점령 상태에서 본진 8km 이내 타격 시 서버 측 `base:hit` 정상 수용. |

---

## 6. 구현 완료 후 필수 검증 체크리스트

1. **`scripts/audit.cjs` 확장 및 실행 (`0 errors` 필수)**:
   - `getMultipathEnv`가 `140m AGL`에서 `active === true`, `160m AGL`에서 `active === false` 반환하는지 검증.
   - `F-22` / `F-117A`의 동적 RWS 탐지 거리가 10~16km 범위이며, `_bayOpenUntil` 활성 시 `+12km` 증가하는지 검증.
   - 스텔스기 정찰 마킹 저항(스캔 거리/지속시간 감소) 검증.
   - `F-117A` 모델/제원/해설/역할(`PENETRATOR`) 무결성 및 8km 이내 레이더 미점령 타격 검증.
   - `node scripts/audit.cjs` 실행 → **`AUDIT PASSED: 0 errors`** 확인.
2. **교범 갱신(선택)**:
   - 변경 완료 후 `docs/TUA-Technical-Manual.html`, `docs/TUA-Training-Manual.html`에 반영하고 `node scripts/build_manual_pdf.cjs` 실행.
3. **로컬 커밋 전용**:
   - `git commit`만 수행하며 **절대 `git push` 하지 않는다**.
