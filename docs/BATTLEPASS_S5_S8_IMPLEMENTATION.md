# 배틀패스 S5 ~ S8 구현 명세 (구현 담당자용)

> 이 문서는 `PLAN_BATTLEPASS_S5_S8.md`(기획·결정 기록)를 **코드 위치와 작업 순서로 옮긴 구현 명세**다. 다른 환경에서 이어서 구현할 수 있도록, 현재 코드 상태를 직접 확인한 사실과 사용자가 확정한 결정, 아직 정해지지 않은 항목을 구분해 적었다.
> 상태: **구현 전**. S1~S4는 구현 완료, S5~S8은 데이터·기체·시스템 모두 미구현.

## 0. 읽는 법

### 0.1 표기
| 태그 | 의미 |
|---|---|
| **[확정]** | 사용자가 명시적으로 정했다. 바꾸지 말고 구현한다. |
| **[제안]** | 이 문서가 권하는 값/방식. 구현 전에 사용자 승인이 필요하다. |
| **[미결]** | 근거 자료나 결정이 없다. 구현자가 임의로 정하지 말고 묻는다. |
| **[검증]** | 외부 자료로 구현 직전에 다시 확인할 값이다. 이 문서의 수치는 기억/2차 자료일 수 있다. |

### 0.2 함께 읽을 문서 (우선순위 순)
1. `AGENTS.md`: 기체·무장 고증, 가상기 밸런스, `node scripts/audit.cjs` 실행 의무.
2. `IMPLEMENTATION_SPEC.md`: 신규 기체의 등록 연동 총괄표(§11), 체크리스트(부록 C-1, C-6), 입력·HUD(§14), 서버(§12).
3. `AIRCRAFT_WEAPON_AUTHORING_GUIDE.md`: 가이드(위 명세와 다른 곳은 명세가 우선).
4. `LORE_GLOSSARY.md`: 고유명사 번역. `Strangereal`은 서술에 쓰지 않는다.
5. `PLAN_BATTLEPASS_S5_S8.md`: 결정 근거와 원작 설정.

### 0.3 작업 규칙 (사용자 선호)
- 기획 질문(의견·가능 여부)에는 의견과 권장 파라미터, 미결 질문을 먼저 낸다. 사용자가 답하면 그다음 구현한다. "확인 후 최종결정"은 최종 사양 표를 승인받으라는 뜻이지 구현하라는 뜻이 아니다.
- 가상기는 원작 설정을 웹 검색으로 확인한 뒤 계획한다. 출처 URL은 사용자가 준 것과 같은 페이지인지 확인한다.
- 구현 후 `node scripts/audit.cjs`가 `ws` 모듈 실패 1건만 남기는지 확인한다. 새 기믹은 audit에도 추가한다.

---

## 1. 현재 코드 상태 (확인한 사실)

| 항목 | 위치 | 상태 |
|---|---|---|
| 시즌 레지스트리 `BP_SEASONS` (S1·S2 상시 등록) | `public/game/data/battlepass.js:348` | 완료 |
| 시즌 순서 `BP_SEASON_ORDER` | 같은 파일 `:375` | `s1`~`s4`만 있음 |
| 30티어 트랙 빌더 `_bpBuildTrack(spec)` | `:557` | 칭호 4(티어 2·12·22 + T30 칭호)·도장 4·화염 3 배치를 만든다 |
| 대기 시즌 `BP_SEASONS_PENDING` (S3·S4) | `:588` | 전용 기체가 `AIRCRAFT`에 모두 있으면 `bpRegisterReadySeasons()`가 자동 등록 (`:626`, 파일 끝에서 1회 호출) |
| 파생형 보조 표 복사 `_bpCopyAircraftTables(src, new)` | `:1634` | S3·S4 파생형이 사용 |
| 파생형 등록 예 | `registerXfa27Rail()` `:1810`, `registerAdf01Helios()` `:1970` | `Object.assign({}, src, {...})` 후 보조 표를 복사 |
| 도감/무장 설명 | `AC_FLAVOR` / `WPN_FLAVOR` (`flavor.js`, `battlepass.js`가 `if (!AC_FLAVOR[k])` 가드로 보충) | `battlepass.js`가 짧은 스텁으로 덮어쓰지 않도록 주의 |
| 서버 비용·역할 | `electron/mp-server.cjs` `AIRCRAFT_GEN_MAP`(`:162~174`), 역할 맵(`:191~217`) | 6세대 가상기 6.0, `SPECIAL` 역할. X-02S만 5.0 |
| audit | `scripts/audit.cjs:1048` 'BattlePass Wave2 (S3/S4) data integrity' | `['s3_phantom_meridian','s4_iron_tempest']`만 검사 → S5~S8 추가 필요 |

기존 시즌 한 개당 필요한 데이터량: 칭호 4 · 도장 4 · 화염 3 · T15/T30 기체 각 1 (`BP_TITLES`, `BP_SKINS`, `BP_FLAMES`에 `seasonId`, `tier`가 있는 항목).

### 1.1 이번 세션에서 바뀐 공통 규칙 (신규 기체에 모두 적용)
이 문서 이전 작업에서 audit이 강화됐다. 신규 기체를 넣으면 아래에서 실패한다.
1. **`AIRCRAFT_TOP_MACH`(`data/profiles.js`) 등록 필수**: 표에 없으면 audit 3b의 부채 목록 위반이다(아음속 `noAb`·1세대·`mig25MachLimit`·`bm335`만 예외). 값은 공개 최고 마하수.
2. **`AIRCRAFT_RCS_M2` 등록 필수**(부채 목록에 새 기체 추가 금지).
3. `TECH_TREE_AIRCRAFT.<key>` 노드, `AIRCRAFT_RWR`, `RADAR_PROFILE`(레이더가 있으면), `AIRCRAFT_DATALINK` 문자열, `rwrDeg` 유한 숫자.
4. 도감 `AC_FLAVOR`는 **정확히 5문단**, 마지막 문단은 「애칭(의미)」 문단.
5. 파생형 모델은 원형과 **별개 객체**여야 하고 자기 `modelKey`를 받아야 한다(audit 4b-9). `swing`/`tvc`도 객체를 공유하지 않는다(깊은 복사).
6. 램 회복 `ramRecovery`는 공개 속도보다 느린 기체에만 쓴다(허용 목록 `AIRCRAFT_RAM_RECOVERY_ALLOWED`).
7. 서버 `AIRCRAFT_GEN_MAP`/`AIRCRAFT_ROLE_MAP` 등록(없으면 gen 4.0, 클라 값과 다름).
8. 신규 항공기 키는 등록 연동 총괄표(`IMPLEMENTATION_SPEC.md` §11)의 13곳을 모두 확인한다.

---

## 2. 시즌 데이터 구현 (S5~S8 공통, 난이도 낮음)

### 2.1 작업 순서
1. `BP_SEASON_ORDER`(`battlepass.js:375`)에 `s5`~`s8` ID를 추가한다. 레지스트리가 미완성 시즌을 제외하므로 미리 넣어도 안전하다 (`bpGetSeasonList`가 falsy를 걸러낸다).
2. `BP_TITLES`·`BP_SKINS`·`BP_FLAMES`에 시즌당 칭호 4(티어 2·12·22·30), 도장 4(티어 3·10·18·29), 화염 3(티어 6·14·26)을 추가한다. 항목마다 `seasonId`와 `tier`를 맞춘다. 티어 배치는 S3·S4와 같다.
3. `BP_TIERS_S5` ~ `BP_TIERS_S8`을 `_bpBuildTrack({ title, skin, flame, t15, t30 })`로 만든다 (S3: `:571`을 그대로 따라 한다).
4. `BP_SEASONS_PENDING`에 시즌 객체 4개를 추가한다. 필드: `id, wave, shortName, name, subtitle, maxTier:30, xpPerTier:1000, t15Key, t30Key, accent, tiers, exclusives[2]`.
   - `wave`: S5·S6 = 3, S7·S8 = 4.
   - `exclusives[0]`는 T15, `exclusives[1]`은 T30 (audit이 순서를 검사).
5. 각 기체의 `TECH_TREE_AIRCRAFT.<key>`에 `bpSeasonId`, `bpTierReq`(15 또는 30)를 넣는다 (audit이 검사).
6. 시즌 선택 UI(`BattlePassUI`)가 8개 시즌을 감당하는지 확인한다: 목록 스크롤·티켓 흐름(T30 완주 시 시즌 티켓 +1)·저장 상태 `_makeEmptySeasonState`. **[미결]** 8개 탭 배치.
7. `scripts/audit.cjs:1048`의 시즌 배열에 S5~S8을 추가한다. 시즌 데이터만 먼저 넣는 단계에서는 기체가 없으므로 "등록 여부 == 기체 준비 여부" 검사가 이를 허용해야 한다(현 audit은 허용).

### 2.2 시즌 개요 (기획 확정 + 가안)
| 시즌 | 가안 이름 | 테마 | 테마색 제안 | T15 | T30 |
|---|---|---|---|---|---|
| S5 | AZURE TRIDENT | 함재기 | 해군 청색 + 데크 주황 | XF10F Jaguar `[확정]` | FA-36 Game `[확정]` |
| S6 | OBSIDIAN HAMMER | 폭격기 | 흑색 + 진홍 | XB-70A Valkyrie `[확정]` | XFA-33 Fenrir `[확정]` |
| S7 | SILVER LANCE | 요격기 | 은색 + 얼음 청색 | YF-12A `[확정]` | EA-36 Barricader `[확정]` |
| S8 | ASCENDING HALO | VTOL | 녹색 + 호박색 | XFV-12A `[확정]` | XFA-33 파생(공중우세기형) `[확정]` |

- 시즌 이름은 **[미결]** (가안일 뿐). 이름·부제·티어 보상 도장/화염 이름은 구현 전에 승인받는다.
- T15는 현실 시제기·기술 실증기, T30은 가상기 `[확정]`. S7·S8 T30은 S5·S6 T30의 파생형이다.
- **파생형 규칙 `[확정]`**: 비행 제원·스펙시트는 원형과 같다. 무장·특수 장비만 다르다.

### 2.3 시즌별 의존 관계
```
S5 T30 (FA-36)  ──복제──▶ S7 T30 (EA-36)
S6 T30 (XFA-33) ──복제──▶ S8 T30 (XFA-33 파생)
S6 광학 위장 시스템 ───재사용──▶ S8 파생형
```
S6가 핵심 작업이다(VTOL, 광학 위장). S8 파생형은 S6 완료 후에만 가능하다.

---

## 3. 신규 기체 등록 체크리스트 (모든 T15/T30 공통)

각 항목을 `IMPLEMENTATION_SPEC.md` §11과 대조한다. 신규 기체 `<key>`에 대해:

| # | 항목 | 비고 |
|---|---|---|
| 1 | `AIRCRAFT.<key>` 표준 엔진 필드만 사용 | `emptyLb fuelLb wetN dryN burnDry abMul S cd0 k clA aStall clMax maxAoA fcsAoA pr rr yr fcsG structG hp gearH`. 각도는 rad(`deg * D2R`). `noAb`면 `wetN === dryN`, `abMul: 1` |
| 2 | `TECH_TREE_AIRCRAFT.<key>` | `nation gen genIdx col row cost prereq`, `bpSeasonId`, `bpTierReq` |
| 3 | `AIRCRAFT_DATALINK` / `AIRCRAFT_WING_TYPE` | 문자열 코드(`NONE/LINK16/TKS2/JIDS/OMNI`), 평면형 등록 |
| 4 | `AIRCRAFT_CLASS`, `AC_GUN_MUZZLES`(`gun > 0`), `SUBSYS_SPEC.singleEngineAc/multiEngineCount`, `NO_HMD_AIRCRAFT` | 1~3세대·구형은 HMD 없음 |
| 5 | `RADAR_PROFILE`, `AIRCRAFT_RWR`, `rwrDeg`, `AIRCRAFT_RCS_M2` | 레이더가 없으면 `noRadar` |
| 6 | `pylons.js` 전용 `case '<key>':` | 기본 폴백 금지. 테크트리 필터(`mapOptForTechTree`)가 고유 시대 무장을 덮어쓰지 않는지 확인 |
| 7 | `getWaveDragProfile` / `getHighAoaBleedMul` | 파생 폴백(F-35C급 0.056/0.024)에 맡기지 말고 기체 형상에 맞는 군을 지정 |
| 8 | **`AIRCRAFT_TOP_MACH`** | 공개 최고 마하. 가상기는 설정값 |
| 9 | `CARRIER_CAPABLE_AC` (`data/scenarios.js:1630`) | 함재기만 |
| 10 | `MODELS.<key>` 전용 3D (`render/aircraft_models.js`), 가변익이면 `rig.swingWing` | 별칭 금지 |
| 11 | `AC_FLAVOR.<key>` 5문단, `WPN_FLAVOR` | 시스템 메타 용어(PT, 배틀패스 보상 등) 금지 |
| 12 | 서버: `AIRCRAFT_GEN_MAP`, `AIRCRAFT_ROLE_MAP`, 필요 시 `EW_JAM_AIRCRAFT` 등 | 클라 `mpCost`와 일치 |
| 13 | `scripts/audit.cjs` | 신규 기믹별 `tryRun` |

가상기 밸런스 `[확정]` (`AGENTS.md` §3): 6세대는 `X-02S`, `X-40`, `CFA-44` 수준의 추중비·중량·항력·내구도·선회 범위를 유지한다. 배틀패스 기체라는 이유로 과출력 금지.

---

## 4. 시즌별 구현

### 4.1 S5 · 함재기 (Wave 3)

#### S5 T15 · Grumman XF10F Jaguar `[확정]` (키 제안: `xf10f`)
- 미 해군 최초의 가변익 함재전투기 시제기(1950년대 초). 가변익은 기존 `swing` 시스템을 쓴다.
- **[검증]** 엔진(Westinghouse J40 계열), 후퇴각 범위, 중량, 기총, 최고 속도를 구현 전에 출처로 다시 확인한다. 이 문서는 수치를 적지 않았다.
- 함재기 등록(`CARRIER_CAPABLE_AC`), 1~3세대 취급(HMD 없음, 데이터링크 `NONE`).
- 가변익 요구: `IMPLEMENTATION_SPEC.md` §6, 부록 C-2 (12개 원본 필드, `AIRCRAFT_WING_TYPE: 'SWING_WING'`, `MODELS.<key>.rig.swingWing`).

#### S5 T30 · FA-36 Game `[확정]` (키 제안: `fa36`)
원작 근거: `PLAN_BATTLEPASS_S5_S8.md` §3-1 (출처 https://acecombat.wiki.gg/wiki/FA-36_Game). 실기 모티브는 X-36.

| 항목 | 사양 |
|---|---|
| 분류 | 6세대 가상 함재 스텔스 전투공격기, 쌍발 단좌, `CARRIER_CAPABLE_AC` 등록 `[확정]` |
| 형상 | 무미익 람다 날개 + 카나드 + **가동 날개 끝**, DSI 흡입구, 기수 하부 EOTS 포드, 좌측 흡입구 위 기관포 블리스터 |
| 추진 | 엔진별 3패들 **3D TVC** (`gYaw > 0`), 쌍발(`multiEngineCount` 아님, 기본 2발) |
| 무장창 | 3개: 작은 측면 2(열추적 미사일) + 큰 복부 1. `pylons.js` case를 베이 3개로 작성 (`F-22`/`CFA-44` 참고) |
| 센서 | `hasIrst`/`hasTgp`(EOTS), 6세대 레이더·RWR·데이터링크(`LINK16`/진영 규격) |
| 제원 | 공개 수치 없음. 6세대 기준 기체 범위 안에서 **[제안]** 후 승인 |
| 특수 무장 | 0번 슬롯 순환: **HPAA + SOD 둘 다 장착 `[확정]`**, SASM은 후순위 |
| 번역 | 애칭 **「게임(투계)」 `[확정]`**. `LORE_GLOSSARY.md`에 FA-36 / Game 추가 |

가동 날개 끝 리그 `[확정]`: 기존 가변익(swing) 시스템을 확장한다.
- **주의**: `swing`은 `normalizeSwing`으로 12개 필드를 읽어 `clA, cd0, aStall, maxAoA` 등을 후퇴각으로 보간한다. 날개 끝 전체를 `swing`으로 두면 공력 변화가 과해진다. **[제안]** 공력은 작은 값(예: 후퇴 변화 `cd0Max`, `clAMax`를 원형과 거의 같게)으로 두고, 주된 표현은 3D 리그(`rig.swingWing` 방식의 날개 끝 회전)와 속도 연동(`swingAutoTarget`, 마하 1 초과 시 하향)으로 한다. 별도 시스템인 `morph`(X-02S 전진익, `IMPLEMENTATION_SPEC.md` §6.8)는 쓰지 않는다. **[미결]** 날개 끝이 공력에 주는 영향의 크기.

HPAA / SOD 사양 (둘 다 가상 무장이라 테크트리 의무 등록 대상 아님):
| 무장 | 원작 | 구현 방향 |
|---|---|---|
| HPAA | 고출력 공대공: 일반 미사일의 약 2배 피해, 호밍·재장전 불리, 2발 일제 | **[제안]** `WPN`에 신규. 피해 약 2배, `gmax`/seeker 낮춤, 2발 동시 발사. 수치는 승인 필요 |
| SOD | 스탠드오프 디스펜서: 활공하며 소형 폭탄을 넓게 살포 | **[제안]** 활공 폭탄 계열(`BOMB`)에 소형 자탄 살포. 수치 승인 필요 |

### 4.2 S6 · 폭격기 (Wave 3, 가장 큰 작업)

#### S6 T15 · North American XB-70A Valkyrie `[확정]` (키 제안: `xb70a`)
- 마하 3급 시험 폭격기. 실기는 **무장 없음 · 시험기** (2기 제작).
- **[검증]** 6 × GE YJ93 추력·중량·최고 마하(공개 순항 마하 3.0 전후)·날개 면적·접히는 날개 끝.
- **[미결]** 게임에서의 무장: 실기대로 무장 없음(SR-71 선례) vs 가상 폭장. 고증 규칙(`AGENTS.md`)은 실기 우선.
- 고속 기체이므로 `AIRCRAFT_TOP_MACH`(≈3.0), 필요하면 `ramRecovery`/`qMax` 처리(`SR-71`과 같은 방식)를 같이 설계한다. 6발 `multiEngineCount`, `flames` 6개.
- 분류는 폭격기(`AIRCRAFT_CLASS.cat = 'BOMBER'`).

#### S6 T30 · XFA-33 Fenrir `[확정]` (키 제안: `xfa33`)
원작 근거: `PLAN_BATTLEPASS_S5_S8.md` §4 (출처 https://acecombat.wiki.gg/wiki/XFA-33_Fenrir).

| 항목 | 사양 |
|---|---|
| 분류 | **폭격기로 출시** `[확정]` (원작은 실험 전투공격기이나 크기가 폭격기급). 기총·공대공 미사일·일반 AESA 레이더는 유지 |
| 형상 | 다면체 크롭드 델타 + 하향 윙렛 + V미익 + 카나드 + 이중 흡기구, 전륜 기어는 조종석 아래 포드 |
| 추진 | 주엔진 2기(TVC는 **요 방향만**, 피치 0, `gYaw > 0`) + 중앙 제3 엔진이 아래로 선회해 VTOL |
| VTOL | `STOVL_ONLY` 방식 `[확정]`: 가벼우면 수직 이착륙, 만재 시 단거리 활주. `hasViff`/`stovlMaxN` 재활용. 중앙 엔진 선회 리그 신규 |
| 제원 | 공개 수치 없음 → 폭격기급(B-1B/H-20 범위)으로 추정해 **[미결] 승인 필요**: 중량·추력·VTOL 가능 중량 한계·STOVL 속도 상한 |
| 무장 (S6 원형) | 광학 위장 + **LSWM**(축소 SWBM) + 대형 폭장, **HPM 없음** `[확정]` |
| 도감 | 마지막 문단은 「펜리어」로 끝낸다(괄호 의미 없음). 글로서리: 레서스 / 글레이푸닐 / 코핀 |

### 4.3 S7 · 요격기 (Wave 4)

#### S7 T15 · Lockheed YF-12A `[확정]` (키 제안: `yf12a`)
- 마하 3급 요격기 시제기. 같은 계열 SR-71의 처리(`ramRecovery`, 고속 한계)를 참고한다.
- 무장: 신규 AIM-47은 테크트리 등록 범위가 커서 **기존 AIM-174/AIM-54급으로 시작 `[확정]`**, AIM-47은 후속 과제.
- **[검증]** 최고 속도(공개 마하 3.2대), 엔진(J58), 레이더(ASG-18). `AIRCRAFT_TOP_MACH` 등록.

#### S7 T30 · EA-36 Barricader `[확정]` (키 제안: `ea36`)
원작 근거: `PLAN_BATTLEPASS_S5_S8.md` §3-3 (출처 https://acecombat.wiki.gg/wiki/EA-36_Barricader). FA-36의 전자전 파생.

| 항목 | 사양 |
|---|---|
| 컨셉 | 재밍으로 적이 탐지하지 못하게 한 채 요격 `[확정]` |
| 비행 제원 | **FA-36과 동일** `[확정]`. 원작의 "선회 제한"은 구현하지 않고 **탑재량 감소로만 반영** |
| 특수 무장 | 0번 슬롯 순환: **IEWS / 4AAM**. HPAA·SOD·XSDB 제외 |
| 번역 | **「바리케이더(막아내는 자)」** `[확정]`. 글로서리에 EA-36 Barricader 추가 |
| 외형 | 조종석 뒤 등면 확대 + 안테나 2개, 날개 끝에 상시 ECM 포드, 기수·꼬리 원뿔 흑색 |

### 4.4 S8 · VTOL (Wave 4)

#### S8 T15 · Rockwell XFV-12A `[확정]` (키 제안: `xfv12a`)
`PLAN_BATTLEPASS_S5_S8.md` §5의 사양을 그대로 따른다. 요약:
| 항목 | 값 |
|---|---|
| 엔진 | `dryN = 16,489 lbf`, `wetN = 28,089 lbf` (F401-PW-400, 표준 필드만), `supercruise: false`, TVC·HMD 없음 |
| 중량 | 공허 13,800 lb, 연료 약 4,800~5,000 lb(만재 19,500에서 역산) |
| 면적 `S` | 날개 + 캐나드 합산 **약 40.8 m²** `[확정]` |
| 기동 | `pr/rr/yr = 50.5/170/26`, `fcsG 8.25` `[확정]` (B·C안 평균, 시험 기록이 아닌 가정임을 도감·코드 주석에 명시) |
| 최고 속도 | 보수적으로 **마하 2.0** `[확정]`. 하드 리미터 없이 항력(`cd0`, 파형 항력 군)으로 맞추고 고도 약 11km 실측값을 보고. **[제안]** `AIRCRAFT_TOP_MACH.xfv12a`는 audit 때문에 필요하므로 **2.05**로 두어 거버너가 실제 최고속도를 결정하지 않게 한다 |
| 레이더 | F-4E의 레이더(기계식, 단일 STT) `[확정]` |
| 데이터링크 | `LINK16` **수신 전용**(`rxOnly: true`, F-2A 방식) `[확정]` |
| 무장 | M61 20mm 639발, AIM-7 2(동체 하부) + AIM-9L 2(**게임에서는 `aim9m`로 대체** `[확정]`). 파일런: 동체 하부 스패로우 2 + 컨포멀 마운트 2 |
| VTOL | `hasViff`, `stovlMaxN ≈ 가동 중량의 75%` `[확정]`: 보통 중량에서는 수직 이륙 불가, 활주 이륙과 가벼운 수직 착륙·호버링만 가능 |

#### S8 T30 · XFA-33 파생형 (공중우세기) `[확정: A안]` (키 제안: `xfa33a`, 이름 **[미결]**)
- 원작 근거: `XFA-33 -Alect-`(근접전·선회·장거리 미사일 운용 사양). 후대 재생산형(오렐리아)은 VTOL·광학 위장이 빠져 근거로 쓰지 않는다.
- 비행 제원은 S6 원형과 동일 `[확정]`.

| 항목 | S6 XFA-33 (원형) | S8 파생형 |
|---|---|---|
| 광학 위장 | O | O |
| LSWM | **O** | **X** |
| HPM | X | **O** |
| 폭장 | 대형 | 축소 |
| 공대공 | 기본 AAM | **중거리 이상 AAM 중심** |

---

## 5. 신규 시스템 구현 명세

### 5.1 광학 위장 (S6 · S8, 난이도 높음)
확정 규칙 `[확정]`:
| 항목 | 규칙 |
|---|---|
| 동작 조건 | **레이더 사이트 40km 이내**에서만 |
| 송신기 | 멀티 `CAPITAL_CONQUEST`: 아군이 점령한 레이더 사이트. 싱글: 아군 기지(AWACS 지휘 하 기지, 미션 1~3 포함) |
| 활성 중 | 최고 속도 **마하 1.5** |
| 해제 | 무장 발사 시 3초 / 피탄 시 15초 |
| 해제 중 페널티 | 피탄 해제 15초 동안 **받는 피해 +50%** |
| 이점 | 지상 AI 대공(SAM/AAA)이 표적으로 삼지 않음 + 레이더 피탐지거리 크게 감소 |
| 종료 | 범위 이탈 / 사이트 상실·파괴 시 즉시 해제 |

구현 지점(코드 확인 결과):
- **송신기 판정(멀티)**: 서버에 `radarSite`가 있다 (`electron/mp-server.cjs:1763, 2122, 2233`). 점령 상태·소유자를 클라에 알려야 한다. 서버 권위 기능이므로 `IMPLEMENTATION_SPEC.md` §12.2 체크리스트(메시지, 서버 검증, 클라 미러)를 따른다.
- **송신기 판정(싱글)**: 싱글 AWACS는 위치 엔티티가 없고 레이더 사이트 점령은 멀티 전용이다. 따라서 **미션별 기준점 표**가 필요하다. **[미결]** 미션 1~13의 기준점, 40km 안에 기지가 없는 미션의 처리.
- **속도 제한**: `thrustAt`의 거버너와 같은 방식(마하 1.5 부근에서 추력을 줄임)을 쓰되 활성 중에만 적용. 현재 거버너는 `AIRCRAFT_TOP_MACH`(정적 표)라서, 활성 중 임시 한도를 위한 옵션 인자가 필요하다(`mig25ThrustLimMul`처럼 `thrustAt` 옵션으로 전달).
- **은신 효과**: 육안 시인 거리·화염 은닉(`sensors.js`), 레이더 피탐지(`stealthDetMul`·RCS 감소 계수; `techtree.js`에 `stealthDetMul` 표가 있음), 지상 대공 AI의 표적 선정(`ai.js`)에서 은신 기체 제외.
- **[미결]** 레이더 피탐지거리 감소 비율(제안 약 70% 감소), 시인 거리 감소 비율, **조작 키**(기존 키와 겹치지 않아야 함: `main.js` keydown과 `index.html` 도움말을 먼저 확인, `Digit0` 슬롯 순환과의 충돌 주의), HUD 표시(활성/해제 사유/남은 시간), 저장 상태 필요 여부.
- 단순화: 원작의 "구조 손상 시 완전 정지", "엔진 소음 저감"은 포함하지 않는다.

### 5.2 HPM (S8 파생형, 난이도 중~높음)
- 광학 위장과 **같은 송신기(레이더 사이트 40km 이내) 조건** `[확정]`.
- 효과: 표적의 엔진·연료계 열손상. **[제안]** 기존 엔진 열손상 계통(`engThermalDmg`, `damage.js`, `core.js`)을 재활용.
- **[미결]** 사거리, 지속 시간, 재충전, 열손상 계수, 싱글에서 송신기(기지) 역할 정의, 대상(플레이어/AI), 서버 판정.

### 5.3 LSWM (S6 원형, 난이도 중)
- 축소형 SWBM: 광역 충격파 탄도 미사일 `[확정]`.
- 기존 광역 무장(MPBM 등)과의 중복 여부를 점검한다. `WPN`/`BOMB` 등록 시 `pylons.js` 슬롯 분류, 테크트리 필터, 리졸버, `WPN_FLAVOR`까지 한 번에 연동(`AGENTS.md` §2). 가상 무장이라 `TECH_TREE_WEAPONS` 의무 등록은 없다.
- **[미결]** 슬롯 배치, 피해·반경 수치.

### 5.4 IEWS (S7, 난이도 중)
`[확정]` 수치:
| 항목 | 값 |
|---|---|
| 효과 | ECM + ESM 동시 전개: 범위 내 적의 락온·미사일 호밍 저하 + 아군(자신 포함) 미사일·락온 성능 강화 |
| 지속 | **90초** (`JAM.duration` 45초의 2배) |
| 범위 | **50 km** (`JAM.range`와 동일) |
| 충전 | **3회**, 재사용 **60초** (`JAM`과 동일) |

- 재활용: `JAM`(`data/core.js:666`: `range 50000, duration 45, cooldown 60, charges 3, enemyMul 0.3, allyMul 1.5`), `hasJammer`, `jamEff`, 멀티 `aesaJamOn`/`ewMode`.
- 서버: `EW_JAM_AIRCRAFT` 등에 `ea36` 추가 여부 확인(`IMPLEMENTATION_SPEC.md` §11 항목 11).

### 5.5 4AAM (S7)
- 락온 **4표적**(다중 락) `[확정]`. 재충전 **19.0초/발** = 다크파이어(`WPN.darkfire.regenT` 14.0) + 5초 `[확정]`.
- 사거리: 일반 미사일보다 길고 SARH보다 짧은 중거리. **[미결]** 사거리·피해 수치. 6표적 동시 교전을 가진 XFA-27의 락 배분 구현(`XFA_*` 계열)을 참고.

### 5.6 XFA-33 VTOL 리그 (S6)
- `hasViff`/`stovlMaxN`을 쓴다(`F-35B` 방식 STOVL, 만재 시 단거리 활주). 중앙 엔진 선회 노즐은 대형기 전용 리그로 신규 제작(`IMPLEMENTATION_SPEC.md` §4.7 VTOL/STOVL, §7.5 리그).
- 주엔진 TVC는 요 방향만(`tvc.gYaw > 0`, 피치 성분 0). 3엔진 `flames` 노즐 좌표.

---

## 6. 작업 순서 · 완료 정의

각 단계는 `node --check` + `node scripts/audit.cjs`(오류는 `ws` 1건만) 후 로컬 커밋한다. 검증 실패 시 커밋하지 않는다.

| 단계 | 내용 | 난이도 | 선행 |
|---|---|---|---|
| 3-1 | S5·S6 시즌 데이터(§2) | 낮음 | 이름·보상 승인 |
| 3-2 | S6 XFA-33: 모델·리그·VTOL·제원·도감·파일런 | 높음 | 제원 승인 |
| 3-3 | 광학 위장 시스템(§5.1) | 높음 | 키·수치·싱글 기준점 승인 |
| 3-4 | LSWM(§5.3) | 중 | 수치 승인 |
| 3-5 | S5 T30 FA-36 Game(무미익 모델·가동 날개 끝·HPAA/SOD) + S5·S6 T15 | 높음 | 제원 승인 |
| 4-1 | S7·S8 시즌 데이터 | 낮음 | 3-1 |
| 4-2 | S7 EA-36(IEWS·4AAM) + S8 XFA-33 파생형 | 중 | 3-2, 3-5 |
| 4-3 | HPM(§5.2) | 중~높음 | 3-3, 수치 승인 |
| 4-4 | S7·S8 T15 시험기 | 중 | 출처 검증 |

### 6.1 기체 한 개를 끝냈다고 보고하기 전
`IMPLEMENTATION_SPEC.md` 부록 C-1(신규 고정익), 가변익이면 C-2, 무장이면 C-6, 키·HUD면 C-8, 저장 상태면 C-9를 모두 통과한다. 보고에는 **audit이 잡은 것 / 수동 확인한 것 / 확인하지 못한 것**을 분리해 적는다.

### 6.2 audit에 추가할 검증
| 검증 | 내용 |
|---|---|
| 시즌 무결성 | `scripts/audit.cjs:1048`의 배열에 S5~S8 추가: 30티어 순서, 보상 표 ID·시즌·티어 일치, T15/T30 기체 보상, `exclusives` 순서, 등록 여부 = 기체 준비 여부 |
| 파생형 | 비행 제원 필드가 원형과 동일, 모델·`swing`·`tvc` 객체 비공유, `modelKey` 고유 |
| 광학 위장 | 송신기 밖에서는 동작 안 함, 마하 1.5 제한, 발사 3초·피탄 15초 해제, 피탄 해제 중 피해 +50%, 대공 AI 제외 |
| IEWS/4AAM | 지속 90초·범위 50km·3회/60초, 4표적, 재충전 19초 |
| 최고 속도 | 새 기체의 고도 유지 최고속도가 `AIRCRAFT_TOP_MACH` 부근(`4b-11` 방식 참고). 시험 시 연료는 초기값의 50%로 고정하고 99999 같은 값은 쓰지 않는다 |
| 서버 | 신규 키가 `AIRCRAFT_GEN_MAP`, `AIRCRAFT_ROLE_MAP`에 있고 클라 `mpCost`와 일치 |

---

## 7. 미결 사항 요약 (사용자 결정 필요)

1. **시즌 이름·부제·보상 이름**(S5~S8 도장·화염·칭호).
2. **XB-70A**의 게임 내 무장(실기 무장 없음 → 무장 없는 시험기로 둘지, 가상 폭장).
3. **XF10F · XB-70A · YF-12A** 수치(검증 후 승인).
4. **XFA-33 제원 추정치**(중량, 추력, VTOL 가능 중량 한계, STOVL 속도 상한).
5. **광학 위장**: 피탐지거리 감소 비율, 시인 거리 감소 비율, 조작 키, 싱글 미션별 기준점 표(미션 1~13).
6. **HPM**: 사거리·지속·재충전·열손상 계수, 싱글 송신기 정의.
7. **LSWM**: 슬롯 배치, 피해·반경.
8. **4AAM**: 사거리·피해.
9. **HPAA / SOD / FA-36 날개 끝**: 수치와 공력 영향 크기.
10. **S8 파생형** 이름과 키.
11. **시즌 8개 UI** 배치.
12. **서버 비용(`mpCost`)**: 6세대 가상기 6.0, 현실 시험기는 해당 세대 값. 일관성 확인.

## 8. 알려진 위험

- `battlepass.js`는 `AC_FLAVOR`를 스텁으로 덮어쓸 수 있다. 후행 파일의 `if (!AC_FLAVOR[k])` 가드를 유지한다.
- `data/` 파일 로드 순서: `battlepass.js`가 `pylons.js`·`techtree.js`·`sensors.js`보다 **먼저** 로드된다. 이 파일들이 나중에 표를 덮어쓰므로 해당 표는 그쪽 리터럴에 직접 항목을 추가해야 한다(`IMPLEMENTATION_SPEC.md` §15).
- 파생형의 `_bpCopyAircraftTables`가 복사하지 않는 표(예: 모델, 서버 표)는 따로 등록해야 한다.
- 광학 위장·HPM은 멀티플레이 서버 권위 기능이다. 클라 단독으로 구현하면 방 호스트 외 플레이어와 어긋난다.
