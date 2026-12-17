# The Unsung Ace 2차 코드 점검 (중간 결과)

작성 기준: 2026-12-16 시점의 `flight-shooting (3)` 소스. 전제: `docs/CODE_REVIEW_FINDINGS.md`의 모든 항목과 `docs/FLIGHT_MODEL_REFACTOR_PLAN.md`의 범위는 이미 수정됐다고 보고, 그 밖에서 **새로 찾은 오류만** 적었다. 프로젝트 파일은 수정하지 않았다.

**중간 결과다.** 전체 파일 중 일부만 끝났다(0장 참조). 각 이슈의 `검증` 줄은 `재현`(헤드리스 하네스로 실행해 확인) 또는 `코드확인`(정의부와 호출부를 읽어 확인)이다. 이 문서를 합치는 동안 개별 이슈를 다시 실행해 보지는 않았다.

---

## 0. 진행 현황

| 상태 | 파일 |
|---|---|
| 완료 (8개 보고서) | `sim/core.js`, `math.js` (SIM) · `sim/systems.js` (SYS) · `sim/missions.js` (MIS) · `ai.js` 1~3450행 (AIA) · `ai.js` 3450행~끝, `wingman.js` (AIB) · `sim/aa_missiles.js`, `sim/sensors.js`, `sim/weapons.js` (WPN) · `sim/ag_missiles.js`, `sim/bombs.js`, `sim/sp_weapons.js`, `sim/surface_units.js`, `sim/damage.js`, `sim/heli_physics.js` (ORD) · `render/hud.js` (HUD) |
| 미검토 | `render/world.js`, `render/aircraft_gl.js`, `render/aircraft_rig.js`, `render/aircraft_models.js`, `render/ui.js`, `main.js`, `sfx.js`, `bgm.js`, `battlepass_ui.js`, `replay.js`, `techtree.js`(UI), `mp/cutscene.js`, `multiplayer.js`, `mp/ui.js`, `electron/*`, `server.ts`, `src/*`, `data/*` 전부 |

심각도별 개수 (완료분): CRITICAL 2 · HIGH 35 · MEDIUM 42 · 합계 79. 중복 1건(MIS-05 = WPN-07)이 포함된 수치다.

---

## 1. 우선 수정 순서

### P0: 먼저 고칠 것 (게임 정지·세이브 손상 또는 한두 줄로 고쳐지는 큰 기능 고장)

| ID | 내용 | 규모 |
|---|---|---|
| SYS-01 | Tu-22M3 비행 중 체크포인트 저장 시 순환 참조로 `JSON.stringify`가 `stepWorld` 안에서 예외 → 게임 정지 | 작음 |
| SIM-01 | `sr71a`, `mig25rb`, `tornado_gr4a`, `j8fr`, `f117a`에 `gearH` 없음 → 지면 접촉 미판정, 착륙 불가, 지상 출격 미션에서 NaN (1차 C2 대상 기체와 같으니 함께 수정) | 작음 |
| MIS-01 | `ai.js:5496`이 `applyMultipathOffset`을 `W` 없이 호출해 인자가 밀림 → **모든 SAM이 정북(+Z)으로 날아감**. 훈련 T3 3단계가 저절로 클리어 | 한 줄 |
| MIS-02 | M12(Stonehenge), M13(ADFX-02)이 틱마다 두 번 스텝 → 제한시간·실패 판정이 절반 | 작음 |
| AIB-01 | `launch()`가 `m.side`를 설정하지 않아 난이도별 적 미사일 동시 비행 상한이 무효 | 한 줄 |
| WPN-02 | `MP` → 실제는 `window.MP_NET`. DFM 카운터/교전 이벤트가 전송되지 않음 | 한 줄 |
| WPN-03 | `getAircraftGen` → 실제는 `getAircraftGenNum`. 모든 기체가 4.0세대로 처리, NCTR·스텔스 배수 오류 | 한 줄 |
| ORD-04 | `getEngineCount` → 실제는 `getEngineCountAc`. 3·4·6발 기체 7종이 쌍발로 동작 | 한 줄 |
| ORD-05, HUD-04 | `getAircraftRole` → 실제는 `getAircraftRoleClass(key).id`. 헬기 X키 행동 전부 불능, SEAD 보너스 미적용, HUD 안내 공백. `multiplayer.js:3138`도 같은 이름 사용(미검토 파일) | 한 줄 × 4곳 |
| SYS-02 | `DIFF_KEY` → 실제는 `DIFF.key`. 체크포인트가 난이도를 항상 `normal`로 저장. `main.js:1663`, `bgm.js:16`도 같은 이름 사용(미검토 파일) | 한 줄 × 3곳 |

### P1: 일반 플레이에서 바로 체감되는 HIGH

- **체크포인트 복원 계열 (한 번에 수정 권장)**: SYS-03(AAR/블랙박스 미초기화), SYS-04(스냅샷 화이트리스트 누락: `slot2`, `radarMul`, `genIdx`, 드론 플래그), SYS-05(커스텀 로드아웃 무시), SYS-06(수리 루프 미작동, 엔진 폭발 상태 유지), MIS-03(견인 기만체 쿨다운이 절대 시간), MIS-11(Chandelier 충돌 캐시)
- **커스텀 로드아웃 보급 계열**: SYS-05, AIB-04(M6→6.5 `variantAmmo`), AIB-05(M7 공중 보급), 그리고 MIS 보고서가 지적한 세 번째 사본 `missions.js:3741`(`stepMission10`)
- **적 IR 미사일 키 하드코딩 계열**: AIA-03(에이스 매핑 미적용), AIA-04, AIB-07(시그니처/BFM 중 `'aim9'` 고정)
- **멀티 지상/해상 유닛**: ORD-01(AI 유닛 재장전 안 됨), ORD-02(플레이어 포탄이 원격 대상에 피해 없음), ORD-03(AI 피격이 로컬 플레이어 전과로 서버에 중복 전송), ORD-06(같은 기체 리스폰 시 엔진 상태 유지)
- **조작·판정**: WPN-01(DFM·헬기 회피 키가 프레임 단위로 읽혀 저/고주사율에서 누락·이중 토글), SIM-02(ACLS 자동착륙 6/6 추락), SIM-03(멀티 착륙 판정이 싱글 공항 박스만 인정), AIB-02(A-10C 윙맨 착륙/재무장 중 명령 시 지면 충돌), AIB-06(M6 무장 소진 FAIL 오판)
- **AI·센서**: AIA-01(기동 스크립트가 멈춘 채 레이더 추적 불가 30초), AIA-02(폭격기 플레어 `type` 누락으로 유인 0/40), AIB-03(ACE 이상 적 재밍이 플레이어 레이더에 미반영), WPN-04(배열에서 제거된 기체의 트랙·STT 잔존), WPN-05(정찰 패시브 데이터링크가 없는 객체에 기록)
- **교리 보너스**: SIM-04(러시아 `hullMul` 첫 피격에 소실), SIM-05(한국 `resupplySpeedMul` 무시)
- **HUD**: HUD-01(멀티 매치 패널이 경고 배너를 덮음), HUD-02(HOJ·EW·ACLS 배너가 공방전 분기 안에 갇힘)

### P2: MEDIUM
나머지 42건. 성능 항목은 SYS-08(TFR 리본 매 틱 재계산, 2.34 ms), AIB-10(`pickEnemyAirTarget`의 `hasLOS` 매 틱, 약 1 ms), WPN-06(기총탄 거리 사전검사 없음, 7 ms/틱), ORD-07(CCRP 해 매 틱 계산, 1.7 ms), MIS-12(Chandelier 충돌, 최대 2.3 ms), MIS-04(훈련 클리어 블록이 초당 60회 `localStorage` 쓰기)가 비용 대비 효과가 크다.

---

## 2. 미검토 파일에서 확인된 미정의 전역 (영향 미분석)

전체 스크립트를 로드한 뒤 `typeof`로 확인한 결과, 아래 이름은 `typeof` 가드 뒤에서 쓰이지만 어디에도 정의돼 있지 않다. 해당 분기는 항상 폴백으로 간다. 파일 검토가 끝나지 않아 영향과 올바른 대상은 아직 분석하지 않았다.

| 이름 | 위치 |
|---|---|
| `getMpClassRole` | `multiplayer.js:1589`, `:1590`, `:1603` |
| `resetAirSubsystems` | `multiplayer.js:3212` (멀티 리스폰. ORD-06과 관련 가능) |
| `getAircraftRole` | `multiplayer.js:3138` (P0의 ORD-05와 같은 교체) |
| `DIFF_KEY` | `main.js:1663`, `bgm.js:16` (P0의 SYS-02와 같은 교체) |
| `WEAPONS` | `replay.js:656` (`WPN`일 가능성) |
| `AGM_WALLEYE`, `AGM_BULLPUP`, `AGM_AS30`, `AGM_KH23`, `ARM_SHRIKE`, `ARM_MARTEL`, `ARM_KH25MP` | `data/pylons.js:275-278`, `:312-314` (폴백 객체가 `{name, lb}`뿐) |
| `AC_ROLE_BADGE`, `WEAPON_MATCHUP` | `data/techtree.js:6126`, `:6256` |
| `GUN_MUZZLE_MOUNTS`, `WEAPON_MOUNT_PROFILES` | `data/battlepass.js:1233`, `:1239` |

---

## 3. 영역별 상세 보고서

아래는 영역별 보고서 원문이다. 각 보고서 끝에 "보류 영역(재분석 필요)"과 "의심(미확인)"이 있다.


---

### SYS: public/game/sim/systems.js

재현은 공용 하네스(`%TEMP%\audit2\_h.cjs`)에서 실행했다. 시간 측정값은 Node 기준이다.

#### [심각도: CRITICAL] SYS-01 Tu-22M3 후방 터렛 상태를 JSON 복제하다 순환 참조 예외 → stepWorld/frame 중단
- **위치:** `public/game/sim/systems.js` > `saveCheckpoint` (L384) — `turret: P.turret ? JSON.parse(JSON.stringify(P.turret)) : null,` / 원인 데이터 `stepRearTurret` (L5434, L5452) — `tr.leadSolutions.push({ e, d, ...` , `tr.autoTgt = bestAuto ? bestAuto.e : null;`
- **검증:** 재현 — Tu-22M3, M1, 플레이어 후방 1.2km 적기에 아군 AIM-120 1발 발사 → 40틱 후 `saveCheckpoint(W,'WAVE 1 폭격기 격추 완료')` → `TypeError: Converting circular structure to JSON ... property 'def'`.
- **발생 조건:** 플레이어가 Tu-22M3(`hasRearTurret`)이고, 체크포인트 저장 순간 후방 60° 사거리 안의 적기가 미사일 회피 중(`e.def`/`e.defs`에 `m.tgt === e`인 미사일 보유)일 때. 저장 호출부 전부(ai.js:4993 M1 웨이브 전환, sim/core.js:4280, sim/missions.js 등).
- **근본 원인:** 터렛 상태가 살아있는 엔티티 참조(`leadSolutions[].e`, `autoTgt`, `assistTgt`)를 들고 있어 JSON 깊은 복제가 `e.def.m.tgt → e` 순환에서 throw한다. `saveCheckpoint`에 try가 없고 호출부는 `stepWorld` 내부이며, main.js:3141 `while (acc >= DT) { stepWorld(W, inp); ... }`에도 try가 없어 `frame()`이 `requestAnimationFrame` 재등록 전에 종료된다(게임 정지). 순환이 없을 때도 적 엔티티 전체가 스냅샷에 복제된다.
- **수정 지침:**
  - 불변 조건: 터렛 `ammo/reloadT/mode/curYaw/curPitch/shotsFired/shotsHit` 저장·복원 유지.
  - 핵심 변경:
    ```
    turret: P.turret ? JSON.parse(JSON.stringify(P.turret, (k, v) =>
      (k === 'autoTgt' || k === 'assistTgt') ? null : (k === 'leadSolutions' ? [] : v))) : null,
    ```
- **사이드 이펙트 주의사항:** 복원부 L553은 그대로 둔다(`stepRearTurret`가 매 틱 L5432~5452에서 재계산). 후방 터렛 HUD가 `leadSolutions` 빈 배열 1틱을 허용하는지 확인.

#### [심각도: HIGH] SYS-02 미정의 `DIFF_KEY` 때문에 영속 체크포인트 난이도가 항상 NORMAL로 저장되어 이어하기 시 난이도 강등
- **위치:** `public/game/sim/systems.js` > `saveCheckpoint` (L409) — `const diffKey = typeof DIFF_KEY !== 'undefined' ? DIFF_KEY : 'normal';`
- **검증:** 재현 — `setDifficulty('apex')` + `newWorld({difficulty:'apex',...})` 후 persistent 저장: `DIFF.key='apex'`, 저장된 `diffKey`·`bootMeta.diffKey`는 `'normal'`, `typeof DIFF_KEY === 'undefined'`.
- **발생 조건:** NORMAL이 아닌 난이도에서 persistent 체크포인트(보스·에이스·M5.5 등)를 저장하고 격납고에서 [C] 이어하기.
- **근본 원인:** 현재 난이도 키는 `DIFF.key`(data/core.js:73 `const DIFF`, L80 `setDifficulty`가 `key` 필드를 가진 `DIFFICULTIES[key]`를 복사)에 있다. main.js:1612-1614 `resumePersistedCheckpoint`가 `bm.diffKey`로 `sel.diff`를 덮고 `setDifficulty('normal')`을 호출하므로 APEX/OMEGA 런이 NORMAL로 재개된다. render/ui.js:799-803 이어하기 카드도 NORMAL로 표시한다.
- **수정 지침:**
  - 불변 조건: 저장 스키마(v2)와 `bootMeta` 구조 유지.
  - 핵심 변경: `const diffKey = (typeof DIFF !== 'undefined' && DIFF.key) || 'normal';`
- **사이드 이펙트 주의사항:** 같은 미정의 이름이 bgm.js:16, main.js:1663에도 있다(타 담당, 대상은 동일하게 `DIFF.key`). 이미 저장된 체크포인트는 다음 저장 때 교정된다.

#### [심각도: HIGH] SYS-03 loadCheckpoint가 `W.aar`·`W.blackbox`를 비우지 않아 재개 후 클리어하면 사망 AAR이 표시되고 블랙박스가 폐기된 타임라인으로 오염
- **위치:** `public/game/sim/systems.js` > `loadCheckpoint` (L461) — `W.over = null; W.deathCause = ''; W.cutscene = null; ...`(aar/blackbox 없음) / `buildVictoryBlackboxAar` (L4674) — `if (!W || W.aar) return;` / `recordBlackboxSample` (L4155) — `while (bb.samples.length > 56 && W.t - bb.samples[0].t > 10.4)`
- **검증:** 재현 — M1, t=2s 저장 → t=42s `buildBlackboxAar`(사망) → `loadCheckpoint` → 20초 비행 → `W.over='CLEAR'` + `buildVictoryBlackboxAar`: `W.aar.isVictory === false` 유지. 샘플 149개(상한 56), `samples[0].t=30.1 > W.t=22`.
- **발생 조건:** 사망(sim/core.js:1680이 `W.aar` 설정) → Enter/C로 체크포인트 재개(main.js:1590 `retryFromCheckpoint`) → 미션 클리어. 일반 플레이의 흔한 흐름.
- **근본 원인:** 남은 `W.aar` 때문에 hud.js:5143 `if (clear && !W.aar ...)`가 승리 AAR 생성을 건너뛰고 hud.js:5146이 사망 분석을 "ACCOMPLISHED" 디브리핑에 표시한다. `W.t`가 과거로 돌아가 트리밍 조건이 음수로 거짓이 되므로 (사망시각−저장시각)×5개만큼 샘플이 쌓이고, L3866/L3881의 `W.t - e.t <= 14` 필터도 미래 시각 항목을 남긴다. `enemyLedger`·`killHighlights`는 같은 id로 되살아난 적기에 취소된 교전 기록을 계속 쓴다.
- **수정 지침:**
  - 불변 조건: 사망 시 AAR 생성(L4775)과 승리 AAR 생성 경로 유지.
  - 핵심 변경: L461 다음 줄에 `W.aar = null; W.blackbox = null;` (`initBlackbox` L3778이 다음 샘플에서 재생성).
- **사이드 이펙트 주의사항:** hud.js:5143-5146. 저장 이전 격추 하이라이트를 미션 전체로 유지하려면 스냅샷에 `killHighlights`만 별도로 넣는 방식을 검토.

#### [심각도: HIGH] SYS-04 cloneEntitySnap 화이트리스트 누락으로 복원 후 적 BVR 무장·레이더 배수와 MQ-101/SLUAV/라팔 역할 플래그가 사라짐
- **위치:** `public/game/sim/systems.js` > `cloneEntitySnap` (L71-131) — `slot1: e.slot1 || null`은 있으나 `slot2/radarMul/genIdx`(생성: ai.js:69-73), `isM6Uav/uavRole/m6DropT/m6Ignited/shieldIdx`(L1266-1276), `isSluav/sluavClimbing/sluavClimbAlt/sluavLaunchDir/sluavLaunchSpd`(L2408-2419), `isSubRafale`(L2462), `isPatrol`, `isFlightLead` 없음.
- **검증:** 재현 — (a) `TECH_TREE_CFG.enabled=true`, `mkEscort('29')`: 저장 전 `slot2='r77_1', radarMul=0.88, genIdx=1` → 복원 후 셋 다 undefined. (b) M7 `spawnAasUavSwarm` 4기 → save/load 후 `isM6Uav` 0기(코드 '101' 4기 생존), 이어서 사출 상한 12기를 새로 사출(총 16기).
- **발생 조건:** 모든 체크포인트 재개(테크트리 모드 적기 전부). M7 AAS·M8 알리콘 보스 체크포인트(L1708, L1726, L2698, L3007)에서는 무인기·라팔 상태까지 깨진다.
- **근본 원인:** `restoreEntityList`(L134)가 `Object.assign({}, s)`로 화이트리스트 필드만 되살린다. 결과: ai.js:3867/4318/4885의 `e.slot2` 판정이 `'aim120'`/`'aim7'`로 폴백해 국가별 BVR이 바뀌고 ai.js:134 레이더 배수가 1.0이 된다. MQ-101은 일반 호위기 AI(ai.js:449, :2743)로 돌고, AAS 격추 연쇄 격추(sim/core.js:1841)·HUD 카운트(render/hud.js:2328)·사출 상한(L1245, L2391, L2456) 집계에서 빠진다.
- **수정 지침:**
  - 불변 조건: 기존 필드와 복원부 구조 유지(복원은 Object.assign이라 추가 필드가 자동 반영).
  - 핵심 변경 (cloneEntitySnap 반환 객체에 추가):
    ```
    slot2: e.slot2 || null, radarMul: e.radarMul, genIdx: e.genIdx, isFlightLead: !!e.isFlightLead, isPatrol: !!e.isPatrol,
    isM6Uav: !!e.isM6Uav, uavRole: e.uavRole || null, m6DropT: e.m6DropT || 0, m6Ignited: !!e.m6Ignited, shieldIdx: e.shieldIdx || 0,
    isSluav: !!e.isSluav, sluavClimbing: !!e.sluavClimbing, sluavClimbAlt: e.sluavClimbAlt, sluavLaunchSpd: e.sluavLaunchSpd,
    sluavLaunchDir: e.sluavLaunchDir ? e.sluavLaunchDir.slice() : null, isSubRafale: !!e.isSubRafale,
    ```
- **사이드 이펙트 주의사항:** replay.js:358, :593이 같은 플래그를 따로 직렬화한다(일치 여부 확인). 기존 저장본은 필드가 없어 지금과 같은 폴백으로 동작.

#### [심각도: HIGH] SYS-05 'full' 체크포인트 보급이 커스텀 로드아웃을 무시하고 프리셋 무장으로 교체
- **위치:** `public/game/sim/systems.js` > `applyCheckpointResupply` (L202-207) — `L = list[clamp(P.loadoutIdx || 0, 0, list.length - 1)] || list[0];` → `P.st = loadoutStores(P.ac, L);`
- **검증:** 재현 — M6, F-16 `customLoadout {aim120:6, aim9:2}`, 무장 소진 후 `resupplyOnLoad` 저장→복원: `aim120 0, aim9 2, bomb 4`(프리셋 0번 내용).
- **발생 조건:** 커스텀 파일런으로 출격해 보스·에이스 체크포인트(`resupplyOnLoad: true`)에서 재개(인메모리·영속 모두).
- **근본 원인:** 기지 보급(sim/core.js:3813 `(W.mission !== 8 && p.customLoadout) ? p.customLoadout : list[...]`)이나 ai.js:6596과 달리 `P.customLoadout`을 보지 않는다. `has*`/`bombType`/`pylonItems`는 스냅샷(커스텀) 값으로 남아 `P.st`와 어긋난다.
- **수정 지침:**
  - 불변 조건: M55_BOSS 분기(L196-198, 의도적 공대공 프리셋)와 M8 분기 유지.
  - 핵심 변경 (else 분기):
    ```
    L = (W.mission !== 8 && P.customLoadout) ? P.customLoadout
      : (list[clamp(P.loadoutIdx || 0, 0, list.length - 1)] || list[0]);
    ```
- **사이드 이펙트 주의사항:** `recalcPlayerPylonState`(L549)가 `applyCheckpointResupply`(L648)보다 먼저 호출된다. 커스텀 보급 후 `pylonItems` 수량 재충전과 재계산을 기지 보급 경로(sim/core.js:3813 이후)와 같게 맞출 것.

#### [심각도: HIGH] SYS-06 체크포인트 수리가 부위 스키마 불일치로 무동작이고, 사망 시 엔진 상태가 재개 후에도 남아 엔진이 계속 꺼짐
- **위치:** `public/game/sim/systems.js` > `applyCheckpointResupply` (L173-181) — `if (P.subsys[sk] && typeof P.subsys[sk].hp === 'number') {` / `loadCheckpoint` 플레이어 복원부(L500-555)와 `saveCheckpoint` player 스냅샷(L338-385)에 `engFuelCut/engExploded/engExtinguished/engFireSec/engThermalDmg/engSpoolT` 없음.
- **검증:** 재현 — F-16 engL·wingR 완파 후 `resupplyOnLoad` 저장 → 사망 상태(`engExploded.L`, `engFuelCut.L`, `engFireSec.L=12`) 설정 → `loadCheckpoint`: `engL.dead`/`wingR.dead` true, `engExploded.L`/`engFuelCut.L` true, `engFireSec.L` 12 그대로.
- **발생 조건:** (a) 부위 손상 상태에서 저장된 'full'/'safe' 체크포인트 재개: "HP·무장 100% 보급" 메시지와 달리 엔진·주익 파손과 `sys.fires` 화재 유지. (b) 모든 모드: 엔진 폭발·연료 차단·소화 상태로 사망 후 재개하면 같은 `P` 객체가 재사용되어 해당 엔진이 계속 꺼진다(sim/core.js:2796 `cutS` → 추력 0). 단발기는 재개 직후 무추력.
- **근본 원인:** 플레이어 부위는 `{dmg,max,ratio,sev,dead}`(sim/damage.js:121-124)인데 존재하지 않는 `hp/hpMax/damaged/failed`로 수리한다. 엔진 상태 필드는 스냅샷 대상이 아니다.
- **수정 지침:**
  - 불변 조건: 'none' 모드는 저장 시점 손상을 그대로 복원.
  - 핵심 변경:
    ```
    // applyCheckpointResupply L173-181 대체 (missions.js:801)
    if (typeof repairAllSubsystemsFull === 'function') repairAllSubsystemsFull(P);
    // saveCheckpoint player: engState: JSON.parse(JSON.stringify({ engFuelCut: P.engFuelCut, engExtinguished: P.engExtinguished, engExploded: P.engExploded, engFireSec: P.engFireSec, engThermalDmg: P.engThermalDmg, engSpoolT: P.engSpoolT })),
    // loadCheckpoint: Object.assign(P, sp.engState ? JSON.parse(JSON.stringify(sp.engState)) : { engFuelCut: null, engExtinguished: null, engExploded: null, engFireSec: null, engThermalDmg: null, engSpoolT: null });
    ```
- **사이드 이펙트 주의사항:** null 필드는 sim/core.js:2765-2770이 기본값으로 재생성. `repairAllSubsystemsFull`은 engL/engR만 수리하므로 3·4·6발 기체(eng1~6)는 sim/damage.js:158 `repairAllSubsystemsExceptCockpit`의 슬롯 처리를 함께 적용. `P.hp = P.ac.hp`는 기존 L163과 동일.

#### [심각도: MEDIUM] SYS-07 recordBlackboxKill이 격추 주체를 확인하지 않아 아군·자멸 격추가 플레이어 AAR 하이라이트가 되고 목록이 무제한 누적
- **위치:** `public/game/sim/systems.js` > `recordBlackboxKill` (L4170-4172) — `if (!P || !P.alive || !victim || victim.isAasPart || victim.isSubPart) return;` / L4647 `bb.killHighlights.push({` / 호출부 sim/core.js:1876, :1908
- **검증:** 재현 — M1, 60km 밖 적기를 cred·pDmg 없이 `killAc(W, e, '지형 충돌')` → 하이라이트 '기동 격추 (Maneuver Kill)', 승리 AAR headline "★ [기동 격추 달성] 탄약 소모 없이 … FAR AWAY BANDIT의 지면 충돌 유도!".
- **발생 조건:** 윙맨·아군 SAM·잔해·AAS 추락 연쇄(sim/core.js:1841)·적 자체 CFIT 등 플레이어와 무관한 escort/bomber 사망.
- **근본 원인:** `masteryKill`(sim/core.js:2072-2073)의 `cred.by === 'player'`/pDmg 기여 판정이 없다. 보스·에이스 기본 점수 500(L4268) 때문에 윙맨이 잡은 에이스가 1순위가 된다. 하이라이트 1건이 playerTrack 최대 56점과 교전기 3기 트랙을 보관하는데 상한이 없다.
- **수정 지침:**
  - 불변 조건: 플레이어 격추·어시스트와 기존 기동 격추 크레딧 기준은 유지.
  - 핵심 변경:
    ```
    const pd = victim.pDmg || {}; let tot = 0; for (const k in pd) tot += pd[k];
    const byP = (victim.cred && victim.cred.by === 'player') || tot >= MASTERY.assistFrac * (victim.pMax || victim.hpMax || 1);
    if (!byP && !isPlayerManeuverKill(victim, src)) return;   // 기동 격추 크레딧 판정이 쓰는 기존 기준으로 대체
    // push 후: if (bb.killHighlights.length > 12) { bb.killHighlights.sort((a, b) => b.priorityScore - a.priorityScore); bb.killHighlights.length = 12; }
    ```
- **사이드 이펙트 주의사항:** `buildVictoryBlackboxAar`(L4686 정렬, '출격 교전 종합'의 `highlights.length`)가 상한 수 기준으로 바뀐다. `isPlayerManeuverKill`은 가칭이며 기동 격추 마스터리(+2) 지급부의 실제 조건을 재사용해야 한다.

#### [심각도: MEDIUM] SYS-08 TFR 리본을 매 틱 전체 재탐색(18스텝×17방향×SAM 수)해 M5.5에서 틱 비용이 약 10배
- **위치:** `public/game/sim/systems.js` > `stepTfrAutopilot` (L6104-6105) — `updateTfrRibbon(W, p);` / `sampleTfrOptimalStep` (L5923, L5944) — `for (let deg = -32; deg <= 32; deg += 4)` 안의 `for (const g of W.ground)`
- **검증:** 재현(측정) — M5.5 Su-24M TFR ON: `stepWorld` 2.34 ms/틱, OFF 0.22 ms/틱. `updateTfrRibbon` 단독 2.6 ms/호출(경로 중간), M1은 0.38 ms.
- **발생 조건:** TFR 탑재기 TFR ON 비행(sim/core.js:2667-2668). SAM 38기가 있는 M5.5(TFR 설계 용도)에서 최대.
- **근본 원인:** 18노드 리본을 60Hz로 다시 계산하고, 후보 방향마다 `W.ground` 전체를 돌며 `isPointInRadarCone`(→`hasLOS`)을 호출한다. 프레임당 2틱이면 수 ms가 추가된다.
- **수정 지침:**
  - 불변 조건: 리본 형태·레이더 회피 비용 함수 유지.
  - 핵심 변경:
    ```
    p._tfrRibT = (p._tfrRibT || 0) - dt;                       // stepTfrAutopilot
    if (p._tfrRibT <= 0 || !p.tfrRibbon) { p._tfrRibT = 0.1; updateTfrRibbon(W, p); }
    // updateTfrRibbon: 반경 (curDetectR*1.05 + steps*stepD) 안의 생존 SAM만 1회 필터해 sampleTfrOptimalStep에 전달
    ```
- **사이드 이펙트 주의사항:** 협곡 피치 제어가 `rib[1..4].center`를 쓴다(L6124-6127). `p.tfrWallWarn`/`p.tfrRecBankDeg`(HUD)도 10Hz 갱신이 된다. 지상 대기 중 호출(sim/core.js:2670)은 그대로.

#### [심각도: MEDIUM] SYS-09 보스 격파 틱에 경고가 켜져 있으면 `W.tlsWarn`/`W.subRailWarn`이 미션 종료까지 고착
- **위치:** `public/game/sim/systems.js` > `stepAas` (L1663, L1666) — `if (!aas || !aas.alive) return;`이 `W.tlsWarn = false;`보다 앞 / `stepSubmarine` (L3189, L3191) 동일. 호출 가드 sim/weapons.js:478-479.
- **검증:** 코드확인
- **발생 조건:** TLS 조준선 경고(L1792) 또는 알리콘 레일건 경고(L3507)가 켜진 틱에 AAS 코어 격파(sim/core.js:1832-1842) 또는 알리콘 격침(sim/core.js:1813).
- **근본 원인:** 리셋이 생존 중에만 실행되고, 격파 후에는 weapons.js 가드 때문에 함수 자체가 호출되지 않는다. 격파 처리도 TLS 부위 파괴(sim/core.js:1851) 외에는 리셋하지 않는다. main.js:1142 최우선(rank 7) 경보음과 render/hud.js:2877-2878 경고 문구가 계속 나온다.
- **수정 지침:**
  - 불변 조건: 생존 중 경고 판정 로직 유지.
  - 핵심 변경: sim/core.js:1832-1842 코어 격파 처리에 `W.tlsWarn = false;`, :1813 격침 처리에 `W.subRailWarn = false;` 추가. `loadCheckpoint` L461에 `W.tlsWarn = false; W.subRailWarn = false;` 추가.
- **사이드 이펙트 주의사항:** sim/missions.js:441/672(잔서스 레일건 경고)가 같은 패턴인지 확인.

### 보류 영역 (재분석 필요)
- `sim/systems.js:444-665`, `sim/core.js`(플레이어 사망 처리), `main.js:1590-1660` | `loadCheckpoint`, `killAc`, `retryFromCheckpoint` | `P` 객체를 재사용하므로 스냅샷에 없는 플레이어 필드(`rsT`, `carrierWire/carrierTrapDone/carrierBolter`, `autoLand`, `ab`, `radar.sensor`, tfr 관련, G-LOC 외 상태)가 사망 시점 값으로 남는다. SYS-06은 그중 엔진 상태만 확인한 것 | 해당 필드가 수십 개 파일에서 사망 시 변경되는지 전수 확인이 필요
- `sim/systems.js:3778-4671` | `stepBlackbox`, `recordBlackboxSample`, `recordBlackboxKill` | 멀티플레이 월드에서 가드 없이 돌아 봇·원격기 사망마다 하이라이트가 쌓이고 `enemyLedger`가 커질 수 있음 | multiplayer.js의 월드 수명과 원격 엔티티 kind/id 재사용 구조를 함께 봐야 함
- `sim/systems.js:218-442`, `sim/missions.js`(보스 빌더) | `saveCheckpoint`의 `Object.assign({}, W.aas / W.sub / W.xanxus / W.chandelier)` 얕은 복사 | 현재 생성 시 필드는 원시값 또는 별도 복제라 문제없지만, 런타임에 추가되는 중첩 객체 필드가 있으면 스냅샷과 라이브 객체가 공유되어 재시도마다 변형된 값이 복원됨 | 보스 객체 필드가 missions.js 여러 함수에서 동적으로 추가되어 전수 확인 필요

### 의심(미확인)
- `loadCheckpoint` L554가 `P.radar`를 새로 만들면서 `sensor`(OFF/IRST)를 버린다. M5.5 EMCON(sim/core.js:1034)이 재개 후 RADAR(sim/sensors.js:1395)로 바뀌지만 피탐 영향은 확인하지 못함.
- `savePersistedCheckpoint`(L11-22)가 quota 등으로 실패해 false를 돌려줘도 무시되고 L436-441 메시지는 "브라우저 이어하기 저장됨"을 표시한다.
- `spawnAasUavSwarm` L1254 `bayIdx = ((aas.uavBayCursor = … + 1) + i)` 이중 증가로 베이 인덱스가 2씩 건너뛰어 사출 위치가 겹친다(외형).
- `stepRearTurret` `tr.steadyMap`(L5407)이 적 id별 엔트리를 지우지 않아 미션 동안 누적된다(소규모).
- 격납고 UI(render/ui.js:734)가 매 프레임 `loadPersistedCheckpoint()`로 최대 약 95KB 문자열을 `localStorage.getItem`으로 동기 읽는다.

---

### SIM: public/game/sim/core.js, public/game/math.js

재현은 공용 하네스(`_h.cjs`)로 index.html 순서 전체 로드 후 실행했다. math.js에서는 보고할 결함을 찾지 못했다(의심 5번만 기록).

#### [심각도: CRITICAL] SIM-01 `gearH` 없는 5개 기체: 윙맨·플레이어 좌표 NaN, 지면 관통, 착륙 불가
- **위치:** `public/game/sim/core.js` > `stepPlayer` (L3507) — `const gy = deckH + ac.gearH;` / `spawnWingmen` (L933) — `pos = [s[0], terrainH(s[0], s[1]) + P.ac.gearH, s[1]]`
- **검증:** 재현
- **발생 조건:** `sr71a`, `mig25rb`, `tornado_gr4a`, `j8fr`, `f117a`(정의 `data/techtree.js:6747`, `:6769`, `:6794`, `:6817`, `:6862`, 다섯 다 `gearH` 없음)를 해금해 출격. 테크트리 `selAcOrder`(`data/techtree.js:1545`)는 미션 1/2/8에서도 이 기체들을 목록에 넣는다. (C2는 같은 5종의 각도 단위·`fcsAoA`만 다루고 `gearH`는 다루지 않는다.)
- **근본 원인:** `gy`가 NaN이면 `p.pos[1] <= gy`가 항상 거짓이라 접지, `touchdown`, 지면 충돌 판정이 모두 꺼진다. 지상 주기 윙맨(L933), 미션 4 항모 재보급 위치(L3905), 미션 8 지상 스폰(`sim/systems.js:1949`, `:1955`, `:2264`, `:2269`)은 `ac.gearH`를 폴백 없이 더해 NaN 좌표를 만든다. 다른 사용처(L321, `sim/heli_physics.js:420`, `multiplayer.js:1395`)는 `|| 2.8` 폴백을 쓴다.
- **재현 결과:** f117a·j8fr 미션 1 지상 출격: 윙맨 3기 pos가 스폰 즉시 NaN, 플레이어는 활주로 아래 y=-16까지 떨어져 이륙 불가. f117a 미션 8 지상 출격: 120틱 후 플레이어 pos NaN. f117a·sr71a가 150m AGL에서 45° 강하: 지형 아래 561m까지 관통하고 생존(F-16은 55틱에 `CRASH`).
- **수정 지침:**
  - 불변 조건: `gearH`가 있는 136기의 접지 높이와 판정은 그대로.
  - 핵심 변경: 기체 등록 정규화 단계(C1의 `normalizeSwing`과 같은 위치)에서 한 번 채운다. 사용처 폴백도 같이 넣으면 이중 방어가 된다.
    ```
    for (const k in AIRCRAFT) { const ac = AIRCRAFT[k]; if (!Number.isFinite(ac.gearH)) ac.gearH = 2.8; }
    // 또는 core.js:3507  const gy = deckH + (Number.isFinite(ac.gearH) ? ac.gearH : 2.8);
    ```
  - `scripts/audit.cjs` 기체 스키마 검사에 `gearH` 유한성을 추가한다.
- **사이드 이펙트 주의사항:** 착함 보조 표시 `render/ui.js:4620`, 자동착륙 목표 `sim/core.js:3707`도 `gearH`를 읽는다. 대형기(SR-71 등)는 실기 값으로 데이터 기입이 더 정확하다.

#### [심각도: HIGH] SIM-02 자동착륙(ACLS)이 시험한 모든 조건에서 강하율 과다로 추락
- **위치:** `public/game/sim/core.js` > `stepAutoLand` (L3780-3783) — `const glideAlt = dH > 45 ? (tgt.pos[1] + dH * Math.tan(3.5 * D2R)) : (tgt.pos[1] - 0.8);` / `const wantDir = V.norm(V.sub(aimPt, p.pos));`
- **검증:** 재현
- **발생 조건:** Shift+G로 ACLS를 켜고 조종간을 놓는다. 미션 1 활주로(시작 2.5~7km, 150~600m, 활공로 위 시작 포함) 5회와 미션 5.5 항모 1회가 모두 `CRASH: 강하율 과다 32~34m/s`로 끝났다(`LAND_LIM.maxSink` 10).
- **근본 원인:** 조준점은 목표(또는 리드) 지점 위, '현재 거리의 활공 고도'에 놓인다. 그래서 조준선이 거의 수평이 되어 기체가 활공로 위에 계속 남는다(목표 88m 앞에서 AGL 26m). dH가 45m 이하가 되면 조준점이 접지 높이 아래로 바뀌고, 목표를 수평으로 지나치면 조준선이 뒤·아래를 향해 기수가 급강하한다.
- **수정 지침:**
  - 불변 조건: 해제 조건(조종 입력 0.25 초과), 속도 스케줄, 지상 제동, `usedAutoLand` 처리.
  - 핵심 변경: 점 조준을 활공각 추종으로 바꾸고, 목표 통과 후에는 활주로 방향을 유지한다. 리드 지점 고도만 바로잡는 안과 `wantDir[1]` 하한을 두는 안은 VM 실험에서 여전히 4/4 추락했다(15~51m/s).
    ```
    const altErr = (tgt.pos[1] + dH * Math.tan(3.5 * D2R)) - p.pos[1];
    const gam = clamp(-3.5 * D2R + altErr * 0.004, -6 * D2R, 0.5 * D2R);
    const h = dH > 60 ? [dx / dH, 0, dz / dH] : [0, 0, tgt.appSign];
    const wantDir = V.norm([h[0] * Math.cos(gam), Math.sin(gam), h[2] * Math.cos(gam)]);
    ```
    VM 실험에서 이 형태는 4건 중 3건이 안전 접지했다(강하율 3.6~8.5m/s). 7km/600m 시작 1건은 아직 추락해 추가 조정이 필요하다(보류 영역 참조).
- **사이드 이펙트 주의사항:** `getAutoLandTarget`(L3704)는 `appSign`을 매 틱 다시 계산한다(L3727). 항모 와이어 판정 `evaluateCarrierWireTouchdown`(`sim/systems.js:5597`)은 접지 위치에 의존한다. `stepPlayer`는 물리 적분(L3513) 뒤에 autoland가 속도를 덮어쓴다(L3521).

#### [심각도: HIGH] SIM-03 멀티: 착륙 판정이 싱글 AIRPORT 박스만 인정한다. 진영·중앙 활주로 착륙은 추락, 원점 착륙은 SP 재보급(WVR 제한 무시)
- **위치:** `public/game/sim/core.js` > `touchdown` (L3677) — `const inAP = Math.abs(p.pos[0]) < AIRPORT.halfX && Math.abs(p.pos[2]) < AIRPORT.halfZ;` / `stepResupply` (L3838)
- **검증:** 재현
- **발생 조건:** MP 월드는 `newWorld({ mission: 5 또는 3 })`(`multiplayer.js:1219`)로 만들어 L3677 분기를 탄다. 고정익이 진영 활주로(`electron/mp-server.cjs:1152`, pos `[-1250, 0, ±baseZ]`)나 중앙 보급 활주로(x≈550, `multiplayer.js:3144`)에 접지한다. MP 안내문 `mp/ui.js:1334`는 "보급 활주로 착륙 시 3.5초 만에 복구"라고 착륙을 안내한다.
- **근본 원인:** `touchdown`과 `stepResupply` 모두 `W.isMultiplayer`나 `W.mpMatch.conquest`를 보지 않는다. 진영·중앙 활주로는 `inAP` 밖이라 `CRASH: 비행장 외 지점 접지`가 되고 `killAc`가 MP 추락으로 처리한다. MP 재보급(`multiplayer.js:3132-3219`)은 접지 또는 16m 미만 저공 통과를 받지만 접지 경로는 도달할 수 없다. 반대로 (0,0) 박스 평지에 내리면 SP `stepResupply`가 `loadoutStores` 전체를 복구해 WVR 제한(`multiplayer.js:1251`, aim120/aim7=0)을 무시하고 착륙 보너스 +20 KP도 준다.
- **재현 결과:** mission 5 + `isMultiplayer`, 기어 내림, 68m/s, 강하율 1.2m/s로 접지. (-1250, 30000)과 (550, 0)은 `alive=false`. (0, 0)은 `alive=true`, 4초 정지 후 aim7 0→4.
- **수정 지침:**
  - 불변 조건: SP 미션 판정, 보너스, 재보급 동작 그대로.
  - 핵심 변경: `touchdown` 앞에 MP 분기를 두고 SP 재보급은 MP에서 끈다.
    ```
    if (W.isMultiplayer) {   // touchdown 첫 줄
      const why = mpLandingRejectReason(W, p);  // 진영/중앙 활주로 박스 + 기어·강하율·롤·속도
      if (why) { killAc(W, p, 'CRASH: ' + why); return false; }
      return true;                               // KP 보너스·SP 메시지 없음
    }
    // stepResupply 첫 줄: if (W.isMultiplayer) return;
    ```
- **사이드 이펙트 주의사항:** 박스 수치는 `multiplayer.js:3144-3160`의 `runways`, `radarSite` 판정과 같아야 한다. 활주로 마비(`disabledT > 0`) 때 착륙을 허용할지, 해상 정복전(`cq.isNaval`, 활주로 없음)을 기존처럼 추락 처리할지 정책 결정이 필요하다.

#### [심각도: HIGH] SIM-04 러시아 교리 `hullMul`(내구도 +8%)이 첫 피격에 사라짐
- **위치:** `public/game/sim/core.js` > `makePlayer` (L371) — `hp: Math.round(ac.hp * ((... getNationDoctrine(ac.key).hullMul : 1) || 1))` / `stepResupply` (L3969, L3925)
- **검증:** 재현
- **발생 조건:** 러시아 기체(예: su27, `ac.hp` 165)로 출격한 뒤 피해를 1이라도 받는다.
- **근본 원인:** hullMul은 스폰 HP에만 곱해진다. 이후 HP는 `sim/damage.js:470`, `:621`(`P.hp = ... P.ac.hp * coreRem`), 재보급 수리(L3969), Raven 재결합(L3925)에서 `ac.hp` 기준으로 다시 계산된다.
- **재현 결과:** su27 스폰 HP 178 → `hurt(W, P, 1)` 후 164. 피해 1에 HP가 14 줄었다.
- **수정 지침:**
  - 불변 조건: hullMul 1.0 국가(전 국가 중 rus 외)의 HP 계산 그대로.
  - 핵심 변경: 기준 HP를 한 번 저장해 재계산 지점에서 쓴다.
    ```
    p.hpBase = Math.round(ac.hp * hullMul);                       // makePlayer
    P.hp = Math.max(1, Math.round((P.hpBase || P.ac.hp) * coreRem)); // damage.js:181,:470,:621,:1211, core.js:3969,:3925
    ```
- **사이드 이펙트 주의사항:** HUD HP% 분모가 `ac.hp`인지 확인. MP 보급(`multiplayer.js:3211`)은 이미 hullMul을 곱한다. 체크포인트 저장(`sim/systems.js:302`)에 새 필드 포함 여부.

#### [심각도: HIGH] SIM-05 한국 교리 '재무장·재급유 +35%'(`resupplySpeedMul`)가 싱글 재보급에 반영되지 않음
- **위치:** `public/game/sim/core.js` > `stepResupply` (L3849-3850) — `const acResupplyMul = (p.ac && p.ac.resupplyMul > 0) ? p.ac.resupplyMul : 1.0;` / `const timeMul = (p.resupplyTimeMul || 1.0) / acResupplyMul;`
- **검증:** 재현
- **발생 조건:** ROK 기체(kf21, f15k 등)로 싱글 기지 착륙 재보급.
- **근본 원인:** 교리 표(`data/techtree.js:54`)의 `resupplySpeedMul: 1.35`를 읽는 곳은 MP(`multiplayer.js:3066`)뿐이다. SP는 기체 필드 `resupplyMul`만 본다.
- **재현 결과:** f16(usa), kf21·f15k(rok) 모두 1단계 보급 2.50초.
- **수정 지침:**
  - 불변 조건: 기체별 `resupplyMul`(Gripen C/E 1.54, `data/techtree.js:3009`, `:3040`)과 3번 와이어 `resupplyTimeMul` 효과 유지.
  - 핵심 변경:
    ```
    const doc = typeof getNationDoctrine === 'function' ? getNationDoctrine(p.ac.key) : null;
    const timeMul = (p.resupplyTimeMul || 1.0) / acResupplyMul / ((doc && doc.resupplySpeedMul) || 1);
    ```
- **사이드 이펙트 주의사항:** 2단계 수리 시간(L3962 `fullSec`)도 `timeMul`을 쓰므로 같이 빨라진다. 교리 설명 범위(재무장·재급유)와 맞출지 결정. 미션 8 경로 `applyMission7PhaseResupplyAndTakeoff`(`sim/systems.js:2162`)는 별도 계산.

#### [심각도: MEDIUM] SIM-06 손상 엔진 연기가 `type: 'chaff'` 디코이로 등록돼 레이더 미사일이 연기로 표적을 바꿈
- **위치:** `public/game/sim/core.js` > `stepPlayer` (L3035-3042) — `W.decoys.push({ type: 'chaff', pos: sPosL, vel: V.mul(p.vel, 0.25), t: 0, life: 0.7, alive: true, heat: 0, ownerId: p.id });`
- **검증:** 재현
- **발생 조건:** 플레이어 엔진 `sev > 0.15`(흔한 엔진 피탄). 초당 18회 × 엔진 수로 수명 0.7초 채프가 꼬리 9m 뒤에 생겨 최대 13개가 유지된다.
- **근본 원인:** `chaffSeduce`(`sim/aa_missiles.js:2028`), `reacquire`(`:1199`), 멀티패스 `getMultipathEnv`(`:1148-1154`)는 `type === 'chaff'`만 보고 연기와 실제 채프를 구분하지 않는다.
- **재현 결과:** 적 AIM-120 정면·후방 각 12회. 엔진 정상: 연기로 표적 전환 0/12. 엔진 sev 0.29: 12/12 전환, 비행 틱의 22~30% 동안 `m.tgt !== P`. 플레이어 피해 발생은 양쪽 모두 12/12였다(연기가 기체 바로 뒤라 근접신관 범위).
- **영향:** `m.tgt === P`로 위협을 세는 RWR 발사 경보(`sim/sensors.js:1914`), MAWS(`:1919`), AI 판단(`ai.js:3412`, `:3926`), 리플레이(`replay.js:274`)가 해당 틱에 미사일을 놓친다.
- **수정 지침:**
  - 불변 조건: 연기 렌더(`render/world.js:1987` decoys 루프)와 수명.
  - 핵심 변경: 연기 디코이에 표시를 달고 기만 판정에서 뺀다(또는 `W.fx` 연기 타입으로 옮긴다).
    ```
    W.decoys.push({ type: 'chaff', smoke: true, ... });          // core.js:3037, :3041
    if (!d.alive || d.type !== 'chaff' || d.smoke) continue;      // aa_missiles.js:1151, :1199, :2028
    ```
- **사이드 이펙트 주의사항:** 레이더 화면 채프 표시(`render/hud.js:4517-4524`), 리플레이 디코이 기록(`replay.js:407`)에서도 smoke 제외 여부를 정한다.

#### [심각도: MEDIUM] SIM-07 터치앤고 반복으로 '수동 착륙 보너스 +20 KP'가 무제한 적립됨
- **위치:** `public/game/sim/core.js` > `touchdown` (L3696, L3671) — `_bpAwardSmallKp(20, p.ac && p.ac.key);` / `stepPlayer` (L3518) — `if (p.pos[1] > gy + 28) { p.usedAutoLand = false; p.manualLandBonusGiven = false; }`
- **검증:** 재현
- **발생 조건:** 접지 → 28m 이상 상승 → 재접지를 반복. god/test 모드, 아레나(미션 11), MP 원점 박스(SIM-03)에서도 지급된다.
- **근본 원인:** 지급 플래그가 고도 28m만 넘으면 풀리고, `_bpAwardSmallKp`(`data/battlepass.js:664`)에는 상한·쿨다운이 없다. 격추 KP(1~6)보다 크다.
- **재현 결과:** 3회 반복에 usa `nationKp` +20, +40, +60.
- **수정 지침:**
  - 불변 조건: 일반 착륙 1회당 보너스 지급과 자동착륙 사용 시 미지급.
  - 핵심 변경: 실제 출격 비행 뒤 1회로 제한한다(예: 이륙 후 일정 시간·거리 경과, 디버그/MP/아레나 제외).
    ```
    const ok = !W.god && !W.isMultiplayer && !W.isArena && W.t - (p._landBonusT ?? -1e9) > 180;
    if (ok && !p.usedAutoLand && !p.manualLandBonusGiven) { p._landBonusT = W.t; /* 기존 지급 */ }
    ```
- **사이드 이펙트 주의사항:** 미션 4/8 섬 활주로 분기(L3669-3673)에도 같은 조건을 건다. 재무장 착륙마다 주는 것이 기획 의도인지 확인이 필요하다.

#### [심각도: MEDIUM] SIM-08 기동 격추 1건이 `W.kills`를 2 올림
- **위치:** `public/game/sim/core.js` > `awardManeuverKillMastery` (L1991) — `W.kills = (W.kills || 0) + 1;` / `killAc` (L1897, ace 분기 L1874) — `W.kills++;`
- **검증:** 재현
- **발생 조건:** 플레이어 5.5km 이내의 적이 피탄 없이 지형이나 샹들리에 구조물에 충돌한다(`sim/weapons.js:500`, `sim/missions.js:1720`). 두 호출부 모두 바로 뒤에 `killAc`를 부른다.
- **근본 원인:** `awardManeuverKillMastery`가 킬을 세고, 이어지는 `killAc`의 일반/ace 분기가 또 센다.
- **재현 결과:** 지면 0.5m 위 적 1기, stepWorld 1틱 → `W.kills` 0 → 2.
- **영향:** HUD KILLS(`render/hud.js:2239` 등), 결과 화면(`render/hud.js:5176`, `sim/systems.js:4750`), 리플레이 KILL 이벤트(`replay.js:294`)가 부풀려진다.
- **수정 지침:**
  - 불변 조건: 마스터리 +2, 국가 KP, MANEUVER KILL 메시지.
  - 핵심 변경: L1991 한 줄 삭제(두 호출부 모두 `killAc`로 이어지므로 킬은 거기서 1회 집계된다).
- **사이드 이펙트 주의사항:** 다른 호출부가 생기면 `killAc` 동반 여부를 확인한다. 체크포인트 `kills`(`sim/systems.js:302`)는 영향 없음.

#### [심각도: MEDIUM] SIM-09 프리셋 보조연료탱크를 비상 투하하면 기지 재보급 후에도 복구되지 않음
- **위치:** `public/game/sim/core.js` > `stepResupply` (L3894-3896) — `if (p.hasDropTank) { p.extFuel = p.extFuelMax || DROP_TANK_SPEC.totalFuelLb; ... }` / `resupplyNeeds` (L3818)
- **검증:** 재현
- **발생 조건:** 출격 화면에서 보조연료탱크를 켠 프리셋 로드아웃(커스텀 파일런 아님) → J 길게 눌러 투하(`executeEmergencyJettison`, `sim/systems.js:5707`) → 기지 착륙·정지.
- **근본 원인:** 투하가 `hasDropTank=false`, `dropTankCount=0`, `extFuel=0`으로 만든다. 재보급 분기는 `p.hasDropTank`일 때만 연료를 채우고, `resupplyNeeds`도 탱크 결손을 보급 사유로 보지 않는다. 커스텀 파일런 분기(L3885-3893)는 `_pylonMeta`에서 탱크를 복구하므로 두 경로가 다르다.
- **재현 결과:** f16 `dropTank: true` → 투하 → 재보급 완료(`rearmDone` true, aim9 복구) 후에도 `hasDropTank` false, `extFuel` 0.
- **수정 지침:**
  - 불변 조건: 커스텀 파일런 경로, 탱크 미장착 출격.
  - 핵심 변경: 초기 탱크 수를 보관해 재보급 때 되돌린다.
    ```
    // makePlayer: baseDropTankCount: initDtCnt
    if (p.baseDropTankCount > 0) { p.dropTankCount = p.baseDropTankCount; p.hasDropTank = true;
      p.extFuel = p.extFuelMax; p.jettisonDone = false; p._extTankEmptyMsg = false; }
    // resupplyNeeds: if (p.baseDropTankCount > 0 && !p.hasDropTank) return true;
    ```
- **사이드 이펙트 주의사항:** 체크포인트 복원(`sim/systems.js:544`)이 탱크 필드를 개별 복원하므로 새 필드도 포함한다. '투하하면 끝'이 의도라면 커스텀 경로와 정책을 통일한다.

#### [심각도: MEDIUM] SIM-10 스로틀 역추진(공중 포함) 중 HUD `[REV]` 표시가 항상 꺼짐
- **위치:** `public/game/sim/core.js` > `stepPlayer` (L3058, L3351) — `p.thrustRevOn = true;` 뒤 같은 틱에 `p.carrierHookEngaged = false; p.thrustRevOn = false;`
- **검증:** 코드확인
- **발생 조건:** 역추진 가능 기체(L2590 `hasRevCap`: Tornado 계열, F-15S/MTD, `hasThrustReverser`)가 스로틀을 0 미만으로 내린다.
- **근본 원인:** L3058에서 켠 플래그를 L3351이 무조건 끈다. 다시 켜는 곳(L3370)은 지상 + `ac.hasThrustReverser` + 브레이크일 때뿐이다. HUD(`render/hud.js:2642`, `:2646`)는 stepPlayer 뒤에 읽으므로 스로틀 역추진은 표시되지 않는다. 추력 자체(음의 T)는 정상 적용된다.
- **수정 지침:**
  - 불변 조건: 지상 브레이크 역추진(L3368-3378) 동작.
  - 핵심 변경: L3351의 `p.thrustRevOn = false;`를 추력 계산 앞(L3055 이전)으로 옮긴다.
- **사이드 이펙트 주의사항:** `thrustRevOn`을 읽는 곳은 `render/hud.js:2642`, `:2646` 두 곳뿐이다(grep).

### 보류 영역 (재분석 필요)
- `public/game/sim/core.js:3761-3797`, `:3505-3521` | `stepAutoLand`, `stepPlayer` 적분 순서, `getAutoLandTarget` | SIM-02 활공각 추종 수정안도 7km/600m 시작 1건은 추락(61.8m/s) | 물리 적분 뒤 속도를 덮어쓰는 구조, AIRPORT 밖 지형 고도, 접근 방향 `appSign` 재계산이 얽혀 있다.
- `public/game/sim/core.js:2136-2152` + `electron/mp-server.cjs` `hit:claim` 계열 | `hurt`, 서버 역할 배율 | INTERCEPTOR ×1.25 / SEAD_EW ×1.6을 MP 송신(`sendEscortHit`, `sendRunwayHit`, `sendTankerHit` 등) 전에 곱하므로 서버 역할 배율과 이중 적용될 수 있다 | 서버의 대상 종류별 배율 표를 모두 대조해야 한다.
- `public/game/sim/core.js:2379-2406` | `hasLOS` | 샘플 수 상한 40이라 60km 이상에서 간격이 1.5~4km가 되어 폭 좁은 능선을 건너뛸 수 있다 | SAM·미사일·M45 레이더 원뿔 등 호출부가 많고 지형 함수별 특징 길이를 따로 확인해야 한다.

### 의심(미확인)
- `sim/core.js:1281` 미션 5.5 발각 후 60초마다 F-16C 2기 증원이 핵 기폭이나 종료 전까지 계속된다. `W.escorts`는 죽은 항목도 지우지 않는다(`ai.js:5044` pursuer만). PAL 영구 잠금(ABORT_RTB) 후 장시간 비행 시 AI 수가 쌓일 수 있다.
- `sim/core.js:3908` 미션 4 항모 재보급이 `W.phase = 'TAKEOFF'`로 바꾼 뒤 'COMBAT'으로 되돌리는 코드가 없다. 현재 이 값에 의존하는 미션 4 로직은 찾지 못했다.
- `sim/core.js:2511` MP AWACS 분기가 `p.g = 1.0`을 쓴다(`p.G` 오타로 보임, G 값이 갱신되지 않음).
- `sim/core.js:1561` Raven 코어 분리 시 aim120을 2발로 줄이지만 Darkfire 자동 보충(L3555-3576)이 `maxAim120`까지 다시 채운다.
- `math.js:13` `V.norm`은 NaN·영벡터를 `[0,0,1]`로 바꿔 NaN 원인을 숨긴다. `sim/core.js:3786`의 `|| p.r` 폴백은 도달할 수 없다(수직 기수 시 r=[0,0,1]).

---

### MIS: public/game/sim/missions.js

#### [심각도: HIGH] MIS-01 지대공·함대공 SAM이 항공기 표적을 전혀 유도하지 못하고 북쪽(+Z)으로 직진함
- **위치:** `public/game/ai.js` > `stepSamMissile` (L5496) — `applyMultipathOffset(s, tp, s.tgt || orig)`. 정의는 `sim/aa_missiles.js:1161` `function applyMultipathOffset(W, m, tp, T) { if (!tp || !T || !T.pos) return tp;`. 배정 파일의 영향 지점: `missions.js` > `stepXanxus` VLS SAM (L580-585), `stepTrainingWorld` T3 SM-2ER (L3043-3048).
- **검증:** 재현. M2 지상 SAM을 `launchSam`으로 쏘고 직선 비행 표적에 600틱 진행했다. 현 코드는 첫 틱에 속도가 `(0,0,136)`으로 꺾이고 최소 접근거리가 8,843m→8,783m였다. 인자를 `(W, s, tp, T)`로 고친 대조군은 2,469m까지 접근했다. 훈련 T3 3단계는 SM-2ER이 발사 0.8초 만에 반대 방향으로 날아가 `lost`가 되어 입력 없이 클리어됐다.
- **발생 조건:** 항공기(플레이어·윙맨·MP 적기)를 노리는 모든 SAM/ESSM. 미사일 요격용(`isMslTgt`) SAM만 정상이다.
- **근본 원인:** 호출에서 `W`가 빠져 인자가 한 칸씩 밀린다. `T`가 `undefined`라 함수가 세 번째 인자(표적 객체 자체)를 그대로 돌려준다. `guide()`가 배열 대신 객체를 받아 가속도가 NaN이 되고 `s.la`도 NaN이 된다. `V.norm`(math.js:13)이 NaN 벡터를 `[0,0,1]`로 바꿔서 속도가 항상 +Z로 고정된다.
- **수정 지침:**
  - 불변 조건: 미사일 표적(`isMslTgt`)은 멀티패스 보정을 하지 않는 기존 분기를 유지한다.
  - 핵심 변경:
    ```
    - ? applyMultipathOffset(s, tp, s.tgt || orig) : tp;
    + ? applyMultipathOffset(W, s, tp, s.tgt || orig) : tp;
    ```
- **사이드 이펙트 주의사항:** SAM 위협이 0에서 정상으로 돌아오므로 M2·M5.5·M3(강철의 폭풍)·M4 함대·잔자스 VLS·MP 기지 방공의 난이도를 다시 확인해야 한다. T3 훈련(`missions.js:3044`)은 `active: true`로 생성되어 고친 뒤에는 실제로 회피해야 통과한다.

#### [심각도: HIGH] MIS-02 SP5 스톤헨지(M12)·SP6 ADFX-02(M13) 미션 로직이 틱마다 2회 실행됨
- **위치:** `public/game/sim/weapons.js` > `stepWorld` (L482-483) — `if (W.mission === 12) stepStonehenge(W, dt);`, 그리고 같은 틱 L1277 `stepMission` → `ai.js:4977-4978` — `if (W.mission === 12 && ...) return stepStonehenge(W, dt);` (main.js:568 래퍼는 통과만 시킴)
- **검증:** 재현. 60틱(1.0초) 동안 M13 `W.v2Timer`가 2.000 줄었다. M12는 `sh.t`와 `W.shAltBreachT`가 2.000 늘었다. 호출 횟수를 세면 `stepWorld` 1회당 각 2회였다.
- **발생 조건:** 싱글 M12·M13을 일반 플레이할 때 항상.
- **근본 원인:** 보스 스텝을 `stepWorld`가 직접 부르고, 틱 끝의 `stepMission`이 같은 함수를 다시 부른다. 그래서 dt가 두 번 적용된다. 결과는 다음과 같다. V2 제한시간이 240초에서 120초로 준다. 고도제한 실패가 5초에서 2.5초로 당겨진다. 포탑 선회·장전·차징이 2배속이 된다. 전원부·냉각부 무력화가 60/120초에서 30/60초로 줄어 7스택 달성이 어려워진다. 1200mm 탄자와 공중 재보급 쿨다운도 2배속이다.
- **수정 지침:**
  - 불변 조건: M9·M10과 같은 구조(본 스텝은 weapons.js에서 1회)를 유지한다.
  - 핵심 변경 (`ai.js` `stepMission`):
    ```
    - if (W.mission === 12 && typeof stepStonehenge === 'function') return stepStonehenge(W, dt);
    - if (W.mission === 13 && typeof stepMission13 === 'function') return stepMission13(W, dt);
    + if (W.mission === 12 || W.mission === 13) return; // weapons.js:482-483에서 1회 처리
    ```
- **사이드 이펙트 주의사항:** `MISSION12.gun`, `altBreachFailT`, `MISSION13.v2TimeLimit`, 시나리오 이벤트 `v2_180/120/60/30`이 2배속 체감에 맞춰져 있었을 수 있다. 보스 격추 CLEAR 판정은 다음 틱(weapons.js:483)으로 1틱 늦어진다.

#### [심각도: HIGH] MIS-03 체크포인트 복원 후 예인 디코이가 수 분간 사용 불가
- **위치:** `public/game/sim/missions.js` > `toggleTowedDecoy` (L6000) — `P.decoy.ready[slotIdx] = W.t + (spec.cooldown || 28);`
- **검증:** 재현. F/A-18(ALE-50, 2기, 쿨다운 30초)로 M3에서 t=0.5에 체크포인트를 저장했다. t=240.5에 디코이 2기를 쓰고 `loadCheckpoint`를 실행하자 `W.t=0.5`, `ready=[270.5, 270.5]`가 되었다. 이후 `toggleTowedDecoy`가 270초 동안 실패했다.
- **발생 조건:** `towedDecoy` 보유기(`f18`, `ef2000`, `b1b`, `f15k_upg`)가 체크포인트 이후 디코이를 쓰고 격추되어 체크포인트를 불러올 때.
- **근본 원인:** 재충전 시각을 절대 시각 `W.t`로 저장한다. `loadCheckpoint`(systems.js:444~)는 `W.t`를 되돌리지만 `P.decoy`는 복원하거나 초기화하지 않는다. 기지 재보급(core.js:3914)만 `P.decoy`를 다시 만든다. `iepwsReady`, `cmReady`는 스냅샷에 들어 있어 이 문제가 없다.
- **수정 지침:**
  - 불변 조건: 충전 수, 쿨다운 값, HUD의 `W.t >= r` 판정은 유지한다.
  - 핵심 변경: `loadCheckpoint`에서 core.js:3914와 같이 `P.decoy`를 다시 만든다. 또는 사용 시점에 미래 값을 잘라낸다.
    ```
    const cdMax = spec.cooldown || 28;
    P.decoy.ready = P.decoy.ready.map((r) => Math.min(r, W.t + cdMax));
    ```
- **사이드 이펙트 주의사항:** `render/hud.js:2659`, `:2841`(잔여 충전 표시), `sim/systems.js:444-560`, `sim/core.js:3914`.

#### [심각도: MEDIUM] MIS-04 훈련 수료 후 클리어 블록이 매 틱 다시 실행되어 localStorage를 초당 60회 쓰고 메시지를 덮어씀
- **위치:** `public/game/sim/missions.js` > `stepBfmTrainingCourse` (L2924-2937), `stepSignatureTrainingCourse` (L2639-2652), `stepTrainingWorld` T2 (L3023), T3 (L3051), T4 (L3076), T5 (L3094), TS (L3119) — `if (typeof markTrainingCourseCleared === 'function') markTrainingCourseCleared(...); W.over = 'CLEAR';`
- **검증:** 재현. T4는 표적 전멸 뒤 120틱 동안 `TRAINING_CLEARS` 쓰기가 120회였다. `W.callout.t`도 매 틱 갱신됐다. BFM 0A는 마지막 단계 통과 뒤 120틱 동안 쓰기 120회였고, `W.msgs` 5칸이 모두 "전 단계 실습 수료 완료!"로 채워졌다.
- **발생 조건:** 모든 훈련 코스에서 수료 후 Backspace를 누를 때까지. 훈련은 CLEAR 뒤에도 `stepWorld`가 계속 돈다(main.js:3162는 `!W.isTraining`만 처리).
- **근본 원인:** 클리어 조건(`D.cleared && clearHoldT <= 0`, `!W.trainingSam.alive` 등)이 CLEAR 이후에도 계속 참이다. 블록 안에 `W.over` 검사가 없다. `markTrainingCourseCleared`(profiles.js:1801)는 호출마다 `JSON.stringify`와 `localStorage.setItem`을 실행한다.
- **수정 지침:**
  - 불변 조건: 첫 수료 시 기록, 콜아웃, 메시지는 그대로 1회 실행한다.
  - 핵심 변경: `stepTrainingWorld` 진입부에 한 줄을 추가한다.
    ```
      if (!W || !W.isTraining) return;
    + if (W.over === 'CLEAR') return;   // 수료 후 단계 판정·기록 반복 방지
    ```
- **사이드 이펙트 주의사항:** 수료 후에도 무적·연료·CM 자동 보충(L2944-2948)이 필요하면 그 줄들을 새 return 위로 올린다. `main.js:2184`(Backspace 재시작)는 영향이 없다.

#### [심각도: MEDIUM] MIS-05 TWS 살보의 2~4번째 미사일이 `variantAmmo`를 차감하지 않음
- **위치:** `public/game/sim/missions.js` > `stepTwsSalvoQueue` (L5972-5975) — `P.st[item.sk]--; launch(W, P, item.type, item.tgt);`. 대조: `sim/aa_missiles.js:532-533`의 첫 발은 `P.st[sk]--; decAamVariant(type);`
- **검증:** 재현. `P.st.aim120=6`, `variantAmmo.arh.aim120=6`에서 첫 발과 큐 2발을 쏘았다. 미사일은 3발 나갔고 `P.st.aim120=3`이 되었지만 `variantAmmo.arh.aim120=5`에 머물렀다.
- **발생 조건:** 파일런 편집기로 만든 커스텀 로드아웃에서 TWS 살보(최대 4발)를 쏠 때. ARH 변형이 2종 이상이면 무장 목록에 나타난다.
- **근본 원인:** 큐 발사가 `fire()`의 `decAamVariant`를 거치지 않는다. ARH 변형이 2종 이상이면 `getSlotWeaponEntries`(weapons.js:21-25)가 `variantAmmo`로 잔탄을 표시한다. 그래서 쏜 변형의 잔탄이 과다 표시된다. 그 변형을 실제 적재량보다 더 쏘게 되고, 다른 변형은 표시상 남아 있는데 `P.st`가 0이라 "소진"이 된다.
- **수정 지침:**
  - 불변 조건: `P.st` 차감과 `launch()`의 파일런 소모(aa_missiles.js:263)는 유지한다.
  - 핵심 변경:
    ```
      P.st[item.sk]--;
    + const cat = item.sk === 'aim9' ? 'ir' : item.sk === 'aim120' ? 'arh' : 'bvr';
    + if (P.variantAmmo && P.variantAmmo[cat] && P.variantAmmo[cat][item.type] != null) P.variantAmmo[cat][item.type] = Math.max(0, P.variantAmmo[cat][item.type] - 1);
    ```
- **사이드 이펙트 주의사항:** 큐에 넣을 때 `variantAmmo`를 예약 차감하는 방식으로 바꾸면 `fire()` 쪽(aa_missiles.js:536-541)도 함께 고쳐야 한다. 체크포인트 스냅샷의 `variantAmmo`(systems.js:379)를 확인한다.

#### [심각도: MEDIUM] MIS-06 스톤헨지: 냉각부를 먼저, 전원부를 나중에 파괴하면 냉각부의 120초 무력화가 사라짐
- **위치:** `public/game/sim/missions.js` > `onStonehengePartKilled` (L4332-4339) — `if (part.partType === 'shPower') { ... t.fireOneAndDisable = false;`
- **검증:** 재현. 같은 포탑에서 냉각부→전원부 순서로 `killAc`하면 `fireOneAndDisable=false`가 되었다. 61초 뒤 재가동해도 120초 무력화가 다시 일어나지 않았다. 반대 순서(전원부→냉각부)는 `fireOneAndDisable=true`가 유지됐다.
- **발생 조건:** M12에서 한 포탑의 냉각부를 먼저 부수고, 그 1발이 나가기 전에 전원부를 부술 때.
- **근본 원인:** 전원부 처리에서 냉각부의 대기 플래그를 지운다. 냉각부는 포탑당 1회(`coolingUsed`)라 다시 얻을 수 없다. 그래서 7스택 클리어에 쓸 수 있는 일시 스택 하나가 사라진다.
- **수정 지침:**
  - 불변 조건: 전원부 파괴 즉시 60초 정지와 `chargeT = 0`은 유지한다.
  - 핵심 변경:
    ```
      t.chargeT = 0;
    - t.fireOneAndDisable = false;
    ```
  - 재가동 후 첫 발에서 기존 L4613-4619 로직으로 120초 무력화가 적용된다.
- **사이드 이펙트 주의사항:** 포탑 본체 파괴(L4357)에서 플래그를 지우는 동작은 그대로 둔다. `countStonehengeStacks`(L4382)의 집계는 바뀌지 않는다.

#### [심각도: MEDIUM] MIS-07 플레이어 TLS·MPBM이 잠수함·잔자스·샹들리에 부위에 2배 피해를 줌
- **위치:** `public/game/sim/missions.js` > `stepAdfxTls` (L5217), `triggerMpbmExplosion` (L5387), `stepMpbmBlasts` (L5490) — `[...W.bombers, ..., ...(W.xanxus.parts), ...(W.chandelier.parts)]`
- **검증:** 재현. M10 대공포 부위에 TLS를 1틱 조사하자 `hurt`가 2회 호출되어 7.0 피해가 들어갔다(기대값 3.5). MPBM 폭발과 잔류 구름도 틱당 `hurt`가 2회였다. M9 잔자스 부위는 25/25개가 `W.bombers`에 들어 있다.
- **발생 조건:** TLS·MPBM 보유기(ADFX-02)로 M8·M9·M10을 플레이할 때.
- **근본 원인:** 보스 부위는 생성 시 `W.bombers`에도 들어간다(L135, L909, systems.js:2046). 피해 풀이 두 배열을 함께 펼쳐서 같은 객체가 두 번 나온다. 표적 탐색 풀(L5045, L5299, L5320)은 중복돼도 결과가 같다.
- **수정 지침:**
  - 불변 조건: `A.alive` 필터와 풀 대상 범위는 유지한다.
  - 핵심 변경: 피해를 주는 3곳의 풀을 `[...new Set([...])]`로 중복 제거한다.
- **사이드 이펙트 주의사항:** 같은 중복 풀 패턴이 배정 밖 `sim/bombs.js:1000`, `sim/ag_missiles.js:190`, `:219`, `:512`에도 있다(아래 보류 영역). 보스전 밸런스가 이 2배 피해에 맞춰졌는지 확인한다.

#### [심각도: MEDIUM] MIS-08 샹들리에: 같은 틱에 구조물 충돌로 사망한 뒤 DEAD를 CLEAR로 덮어쓰고 PW-Mk.I를 해금함
- **위치:** `public/game/sim/missions.js` > `stepChandelier` (L1830 `stepChandelierCollisions(W, dt);`, L1925, L1962) — `if (ch.phase === 3 && corePart && (corePart.destroyed || !corePart.alive)) {`
- **검증:** 재현. Phase 3에서 코어가 파괴된 상태로 플레이어를 데크 박스 안에 두고 `stepChandelier`를 1회 실행했다. 결과는 `P.alive=false`, `W.over='CLEAR'`, `W.unlocked='pwmk1'`였다. 냉각 장치 10기가 전멸한 상태로 같은 시험을 하면 `W.over='DEAD'`인데 `m9_w2_trench` 컷신이 시작됐다. 이 컷신은 끝날 때 영구 체크포인트를 저장한다(L1304).
- **발생 조건:** 무기 스텝에서 코어 또는 마지막 냉각 장치가 파괴된 다음 틱에 플레이어가 구조물에 충돌해 사망할 때(1틱 창). 포신 안에서 코어를 근접 사격하는 상황에서 생긴다.
- **근본 원인:** `stepChandelierCollisions`가 `killAc(P)`로 `W.over='DEAD'`를 설정한 뒤에도 `stepChandelier`가 계속 실행된다. 클리어 판정과 W2 컷신 판정에 `!W.over` 조건이 없다.
- **수정 지침:**
  - 불변 조건: 클리어 시 해금과 컷신 전환은 그대로 둔다.
  - 핵심 변경:
    ```
      if (!ch || !ch.alive || W.cutscene) return;
    + if (W.over) return;
    ```
- **사이드 이펙트 주의사항:** `stepMission9`(L2012)는 이미 `!W.over`를 검사한다. 스타우로스 타이머(L1843)와 공중 재보급(L1871)도 이 줄 뒤에 있어 종료 후 멈춘다(의도와 맞음).

#### [심각도: MEDIUM] MIS-09 AC-130 자동 방어가 CM 재장전 중 매 틱 경고를 띄워 HUD 메시지를 모두 밀어냄
- **위치:** `public/game/sim/missions.js` > `stepAc130WeaponsAndAutoDefense` (L3509-3511) — `if (threatMsl && minD <= 8500 && P.st.cm > 0) { dropCM(W, P, 3); }`
- **검증:** 재현. M3 AC-130 포수 모드(wsel 2)에서 5km 거리에 IR 위협 미사일을 두고 30틱 진행했다. 미리 넣은 'MISSION UPDATE TEST'가 사라지고 `W.msgs` 5칸이 모두 "CM 재장전 중 (1.6s)"였다.
- **발생 조건:** AC-130 포수 모드에서 8.5km 안에 위협 미사일이 있고 CM 슬롯이 모두 재장전 중일 때.
- **근본 원인:** 플레이어용 `dropCM`(sensors.js:1199)은 슬롯이 없으면 `msg()`를 호출한다. `msg`는 큐를 5개로 자른다(core.js:18). 자동 방어가 슬롯 상태를 보지 않고 매 틱 호출해서 임무 메시지가 83ms 안에 밀려난다.
- **수정 지침:**
  - 불변 조건: 슬롯이 준비되면 즉시 자동 사출하는 동작은 유지한다.
  - 핵심 변경:
    ```
    const cmSlotReady = !P.cmReady || P.cmReady.some((r) => W.t >= r);
    const cmLeft = (P.st.flare || 0) + (P.st.chaff || 0) > 0;
    if (threatMsl && minD <= 8500 && cmSlotReady && cmLeft) dropCM(W, P, 3);
    ```
- **사이드 이펙트 주의사항:** `sim/sensors.js:1160-1200`(`ac.cmSlots`, `ensureSplitCm`). 일반기의 수동 CM 경고 동작은 바뀌지 않는다.

#### [심각도: MEDIUM] MIS-10 잔자스 VLS SAM의 발사원이 발사 시점 좌표와 영구 alive로 고정됨
- **위치:** `public/game/sim/missions.js` > `stepXanxus` (L581) — `site: { kind: 'ship', alive: true, pos: xb.pos, state: 'LOCK' },`
- **검증:** 코드확인. `xb.pos`는 매 틱 새 배열로 바뀐다(L536 `xb.pos = V.madd(...)`). 그래서 `site.pos`는 발사 순간 좌표에 머문다. 함대공 중간유도(`ai.js:5484`)는 `g.alive && aglOk && hasLOS(antPos, orig.pos)`만 검사한다.
- **발생 조건:** VLS SAM 비행 중 VLS 부위가 파괴되거나 잔자스가 이동할 때. MIS-01을 고친 뒤에 실제 영향이 드러난다.
- **근본 원인:** 발사마다 새 리터럴 객체를 만들고 갱신하지 않는다. 그래서 발사원이 파괴돼도 중간유도가 끊기지 않고, LOS를 이동 전 위치에서 계산한다. 일반 SAM 포대는 포대가 파괴되면 유도가 끊긴다.
- **수정 지침:**
  - 불변 조건: 함선형 중간유도 규칙(`kind: 'ship'`, minAGL)은 유지한다.
  - 핵심 변경:
    ```
    if (!xb.samSite) xb.samSite = { kind: 'ship', alive: true, pos: xb.pos, state: 'LOCK', name: xb.name };
    xb.samSite.pos = xb.pos; xb.samSite.alive = xb.alive && aliveSams.length > 0;
    ... site: xb.samSite,
    ```
- **사이드 이펙트 주의사항:** `ai.js:5437-5484`(g.pos, g.alive, g.kind), `sim/systems.js:4000-4001`(site.id/name 표시), 체크포인트의 `xb` 얕은 복사(systems.js:258)에 `samSite`가 함께 복사된다.

#### [심각도: MEDIUM] MIS-11 체크포인트 복원 후 샹들리에 충돌 박스 캐시가 이전 커버 객체를 가리킴
- **위치:** `public/game/sim/missions.js` > `getChandelierCollisionBoxes` (L1542-1543) — `const cacheKey = cx + '|' + cy + '|' + cz + '|' + coverMask;` / `if (ch._boxCacheKey === cacheKey && ch._boxCache) return ch._boxCache;`
- **검증:** 재현. M10에서 체크포인트를 저장하고 복원하자 커버 박스 6개의 `partRef`가 모두 복원된 `ch.parts`와 `W.bombers`에 없었다. 커버 박스에 기총탄을 넣으면 실제 커버 HP는 300→300 그대로였고, 고아 객체의 HP만 300→270으로 줄었다.
- **발생 조건:** M10 체크포인트(Phase 2/3) 복원 뒤 살아 있는 커버를 기총, AAM, ADMM, 집속탄 자탄, 대함·대레이더 미사일로 칠 때. 이 시점에는 냉각 장치가 이미 전멸해서, 영향은 남은 커버를 파괴할 수 없는 정도다.
- **근본 원인:** 스냅샷(systems.js:271)과 복원(:616)이 `Object.assign`으로 `_boxCache`/`_boxCacheKey`를 그대로 복사한다. 캐시 키에 부위 객체 동일성이 없어서, 같은 커버 마스크면 옛 `partRef`가 든 박스를 돌려준다.
- **수정 지침:**
  - 불변 조건: 위치·커버 마스크 기반 캐시는 유지한다.
  - 핵심 변경:
    ```
    - if (ch._boxCacheKey === cacheKey && ch._boxCache) return ch._boxCache;
    + if (ch._boxCacheKey === cacheKey && ch._boxCache && ch._boxCacheParts === ch.parts) return ch._boxCache;
      ... (빌드 후) ch._boxCacheParts = ch.parts;
    ```
- **사이드 이펙트 주의사항:** `sim/systems.js:270-277`, `:615-623`. 스냅샷에서 `_boxCache`, `_strutCache`를 빼는 방법도 가능하다.

#### [심각도: MEDIUM] MIS-12 샹들리에 구조물 충돌이 탄 하나마다 박스 캐시 키·포신 기저를 다시 계산함
- **위치:** `public/game/sim/missions.js` > `stepChandelierCollisions` (L1690~) → `hitChandelierStructure` (L1635 `getChandelierCollisionBoxes(ch)`, L1645 `worldToChandBarrelLocal`, L1672 `getChandStrutPairs`)
- **검증:** 재현(측정). M10에서 요새 쪽으로 기총을 연사해 경계 안 탄이 약 180발일 때 `stepChandelierCollisions` 평균은 0.58ms였다(같은 측정의 `stepWorld` 4.4ms). 부하가 있던 이전 측정에서는 2.30ms였다. 고정 60점 기준으로 박스 키 계산만 건너뛰면 0.80→0.52ms로 줄었다.
- **발생 조건:** M10에서 요새 근처를 기총으로 공격하거나 적 대공포 24문이 사격할 때.
- **근본 원인:** 플레이어, 적기, 윙맨, 폭탄, 미사일, 기총탄 하나마다 커버 마스크를 계산하려고 부위 42개를 순회한다. 매번 키 문자열과 basis 객체를 만든 뒤 박스 80개를 선형 탐색한다.
- **수정 지침:**
  - 불변 조건: 판정 순서(박스 → 포신 → 지지 철골)와 결과는 같아야 한다.
  - 핵심 변경: `stepChandelierCollisions` 시작에서 `boxes`와 `basis`를 한 번 구한다. 이를 `hitChandelierStructure(W, pos, pad, boxes, basis)`로 넘기고, 인자가 없으면 기존 경로를 탄다.
- **사이드 이펙트 주의사항:** `sim/ag_missiles.js:9`도 `hitChandelierStructure(W, p, 0)`를 호출한다(선택 인자라 호환). 같은 틱에 커버가 파괴되면 박스 갱신이 1틱 늦어진다.

### 보류 영역 (재분석 필요)
- `sim/bombs.js:996-1000`, `sim/ag_missiles.js:187-190`, `:219`, `:512` | `sdbExplode`, `kh59Explode` 외 | MIS-07과 같은 `[...W.bombers, ..., chandelier.parts]` 중복 풀이라 SDB·Kh-59 스플래시가 보스 부위에 2배로 들어갈 수 있음 | 배정 파일 밖이고 풀마다 피해 루프를 확인해야 함
- `sim/core.js:1626-1666` (`killAc`), `sim/weapons.js:351`, `:1281` | `killAc`, `stepWorld` | CLEAR 이후에도 월드가 정상 분기로 계속 돌아, 그 뒤 플레이어가 사망하면 `W.over='DEAD'`가 CLEAR를 덮어쓸 수 있음 | `main.js:3162` 결과 화면 전환 타이밍과 `_clearRecorded`가 얽힘

### 의심(미확인)
- M13의 우군 사일로(`friendly: true`, `W.ground`, L4694)가 플레이어 TLS·MPBM 피해/근접신관 풀(L5217, L5387, L5455, L5490)에서 걸러지지 않아 MPBM이 사일로 근처에서 조기 기폭할 수 있음.
- `stepXanxus`의 `p.hp <= 0 && !p.destroyed → destroyed` 폴백(L553)은 `alive`를 끄지 않고 보조 궤도도 노출하지 않음(노출은 core.js:1714 `killAc` 경로뿐). `killAc` 없이 HP가 0이 되는 경로가 있으면 Phase 1 진행이 막히거나 파괴된 무장이 계속 사격함.
- 체크포인트 복원 후 `P.tls.lockTgt`, `P.tgpTgt`, `P.ac130Turret.assistTgt`가 복원 전 객체(alive=true)를 계속 가리켜 TLS 자동 추적·AC-130 선회가 유령 위치를 향할 수 있음.
- 아퀼라 퇴각 판정(core.js:1931)이 `W.aquilaEntered30km`를 요구해 30km 진입 전 격추는 무효인데, 출현 메시지(missions.js:4300)는 "30km 진입 전 … 아퀼라 1기를 격추하라"라고 안내함.
- 훈련 T3 3단계 통과 조건(L3051 `W.sams.every((s) => !s.alive || s.lost)`)은 무적 상태에서 SM-2ER에 맞아도 미사일이 소멸해 "회피" 단계가 통과됨.

---

### WPN: public/game/sim/aa_missiles.js, public/game/sim/sensors.js, public/game/sim/weapons.js

#### [심각도: HIGH] WPN-01 DFM·헬기 비상회피 트리거(`inp.dfmTrigger`)가 프레임당 틱 수에 따라 유실되거나 두 번 처리됨
- **위치:** `public/game/sim/weapons.js` > `stepWorld` (L1161, L1175, L600) — `if (!dfmTriggerConsumed && inp.dfmTrigger) {` / 원인부: `public/game/main.js` > `readInput` (L3081) `inp.dfmTrigger = dfmComboHeld && !inp._dfmComboPrev;`, `frame` (L3145-3147) `while (acc >= DT) { stepWorld(W, inp); acc -= DT; }`
- **검증:** 재현 (MP `CAPITAL_CONQUEST` 모의 월드, 같은 `inp`로 2틱 실행: 0틱 `mpDfmState.active=true` → 1틱 `false`). 0틱 프레임에서의 유실은 코드확인.
- **발생 조건:** 한 프레임에 고정틱이 2개 이상(30fps 이하, 프레임 끊김)이면 DFM 진입 직후 다음 틱에 수동 해제된다. 120/144Hz처럼 틱이 0개인 프레임에서 누른 입력은 stepWorld에 도달하지 않는다(144Hz 약 58%, 120Hz 약 50%).
- **근본 원인:** 에지 트리거를 프레임마다 계산하고, 틱 루프가 이를 소비·초기화하지 않는다. 0틱 프레임에서도 `_dfmComboPrev`가 갱신되어 에지가 버려진다. 2틱 이상이면 같은 `inp`가 L1175(진입)와 다음 틱 L1161(해제)를 모두 통과한다. 헬기 Space+B 비상회피(L600, 싱글 포함)도 같은 유실을 겪는다.
- **수정 지침:**
  - 불변 조건: 키를 누른 순간 정확히 1회 처리, 누르고 있는 동안 반복 없음.
  - 핵심 변경:
    ```
    // main.js readInput: 소비될 때까지 래치
    inp.dfmTrigger = inp.dfmTrigger || (dfmComboHeld && !inp._dfmComboPrev);
    // main.js frame: 첫 틱에서 소비
    while (acc >= DT) { stepWorld(W, inp); inp.dfmTrigger = false; acc -= DT; }
    ```
- **사이드 이펙트 주의사항:** 지상차량 분기 `main.js:3062`의 `inp.dfmTrigger = false` 유지. `triggerHeliEmergencyEvade` 10초 쿨다운(weapons.js:600 호출부). WPN-02 수정 후에는 이 버그 때문에 진입 직후 해제된 DFM에도 `dfm:engage`가 서버로 나가므로 함께 고친다.

#### [심각도: HIGH] WPN-02 DFM 카운터·DFM 교전 네트워크 이벤트가 한 번도 전송되지 않음 (`MP` → `window.MP_NET`)
- **위치:** `public/game/sim/weapons.js` > `stepWorld` (L1077-1078, L1188-1189) — `if (typeof MP !== 'undefined' && typeof MP.sendDfmCounter === 'function' && ...`
- **검증:** 재현 (전체 로드 후 `typeof MP === 'undefined'`, `typeof window.MP_NET.sendDfmCounter === 'function'`, `sendDfmEngage`도 존재)
- **발생 조건:** 멀티 CAPITAL_CONQUEST에서 원격 플레이어를 상대로 카운터 기동을 하거나 DFM에 진입할 때 항상.
- **근본 원인:** 네트워크 훅은 `multiplayer.js:4871` `window.MP_NET = {...}`에만 있고 `MP` 전역은 없다. 가드가 항상 거짓이라 `dfm:counter`/`dfm:engage`가 서버(`mp-server.cjs:4027`, `:4050`)로 가지 않는다. 그 결과 (1) 상대 추격자가 `dfm:countered`(multiplayer.js:2269)를 받지 못해 DFM이 풀리지 않고 오버슈트 경고도 없다. (2) 서버 `peer.dfmTargetId`와 `dfm:asm_broken` 경로가 죽는다. (3) `dfmCounters` 텔레메트리는 `sendDfmCounter` 안(multiplayer.js:4931)에서만 증가하므로 항상 0이고, '반격의 달인' 배지(multiplayer.js:4770)가 지급되지 않는다.
- **수정 지침:**
  - 불변 조건: 비연결·싱글에서는 무동작(`MP_NET` 내부 `inMatch/connected` 검사 유지).
  - 핵심 변경:
    ```
    const net = (typeof window !== 'undefined') ? window.MP_NET : null;
    if (net && typeof net.sendDfmCounter === 'function' && threatAttacker && threatAttacker.peerId) net.sendDfmCounter(threatAttacker.peerId, previewManeuver.name);
    if (dfmTgt.peerId && net && typeof net.sendDfmEngage === 'function') net.sendDfmEngage(dfmTgt.peerId);
    ```
- **사이드 이펙트 주의사항:** 서버 `dfm:engage`의 ASM 차단은 1차 문서 3장의 `isPointInAsmCorridor` 인자 순서 버그(mp-server.cjs:4063)가 고쳐져야 발동한다. WPN-01을 함께 고치지 않으면 engage가 중복·허위 전송된다.

#### [심각도: HIGH] WPN-03 `getAircraftGen` 미정의로 전 기체가 4.0세대로 계산되어 NCTR 등급과 스텔스 탐지 배수가 틀림
- **위치:** `public/game/sim/sensors.js` > `getDynamicStealthRwsRange` (L211) — `const obsGen = (typeof getAircraftGen === 'function' && P.ac.key) ? getAircraftGen(P.ac.key) : (P.ac.gen || 4.0);`, `getNctrTier` (L396) 동일 패턴
- **검증:** 재현. AIRCRAFT 141기 중 `gen` 필드 보유 0기. 현재 NCTR 등급 SIZE 110 / NONE 31(전부 `noRadar`). `getAircraftGenNum`을 쓰면 NONE 41 / SIZE 27 / FAMILY 38 / EXACT 35. 스텔스 `sensorMul`: f22·f35a 1.08(정상 1.18), x02s 1.08(정상 1.30), mig21·f4e 1.00(정상 0.78).
- **발생 조건:** 항상(레이더 보유 기체 전부).
- **근본 원인:** 존재하지 않는 함수 대신 폴백 `ac.gen`을 읽는데 기체 데이터에 `gen` 필드가 없다. 실제 함수는 `getAircraftGenNum(acOrKey)`(`data/techtree.js:1603`, genIdx→3.0/4.0/4.5/5.0/6.0/7.0)이다. 그래서 4.5세대 이상도 FAMILY/EXACT 식별이 없고, 3세대 기계식 레이더는 스텔스 감쇠(0.78)를 받지 않으며, 5·6세대 AESA 보너스(1.18/1.30)가 꺼진다.
- **수정 지침:**
  - 불변 조건: 함수가 없을 때의 폴백 동작, `counterStealth` 우선 분기.
  - 핵심 변경: 두 곳의 `getAircraftGen` → `getAircraftGenNum` (가드 포함 동일 치환).
- **사이드 이펙트 주의사항:** HUD NCTR 라벨(`render/hud.js:3880` `getNctrDisplayLabel`). 스텔스 탐지·락 거리를 쓰는 `getEffectiveRadarRanges`(sensors.js:281), `isStealthBlocked`(:429), `stealthLockMsg`. 3세대는 스텔스 탐지거리 22% 감소, 5세대 AESA는 약 9%, 6세대는 약 20% 증가하므로 밸런스를 재확인한다.

#### [심각도: HIGH] WPN-04 살아 있는 기체가 배열에서 빠지면 레이더 트랙·STT가 영구히 남음(유령 표적)
- **위치:** `public/game/sim/sensors.js` > `stepRadar` (L1436, L1523) — `for (const e of [...W.bombers, ...W.escorts]) { if (!e.alive) { delete R.tracks[e.id]; ...` / `for (const id of R.sttSet.slice()) { const tr = R.tracks[id]; if (!tr || tr.age > 3) ...`
- **검증:** 재현. F-16 M1에서 적기를 STT한 뒤 alive 상태로 `W.escorts`에서 제거하고 30초 진행: 트랙 존재(age 0 고정), `R.mode='STT'`, `liveTracks`·`sttLockedTarget`·`isAirTargetSpotted`가 모두 그 객체를 반환.
- **발생 조건:** MP 동적 이벤트 유닛 정리(`multiplayer.js:948-953` splice, 생존 상태), 훈련 BFM/시그니처 드릴 단계 전환(`missions.js:2197`, `:2351` `W.escorts = []`, 레이더 미초기화).
- **근본 원인:** 트랙 노화(`tr.age += 0.1`)와 삭제가 현재 배열을 순회할 때만 일어난다. 배열 밖 엔티티의 트랙은 age가 멈춰 계속 '신선'하고 STT 해제 조건(age > 3)도 성립하지 않는다. 결과: 레이더가 유령 STT에 고정되고 HUD에 정지 표적이 남는다. IR 시커 SEAM 슬레이브와 기총 리드가 유령을 가리키고, 그 대상으로 쏜 미사일은 충돌 풀에 없는 객체를 쫓는다. 단일 STT 기체는 다른 표적으로 유도 중인 ARH가 `aa_missiles.js:1459`의 `sw` 조건으로 중간유도 단절 처리된다.
- **수정 지침:**
  - 불변 조건: 사망 처리, 노치 차단, DFM 강제 트랙(weapons.js:1207, 대상이 W.escorts 안) 동작 유지.
  - 핵심 변경 (0.1초 레이더 틱, 루프 직후):
    ```
    const present = new Set([...W.bombers, ...W.escorts].map((e) => String(e.id)));
    for (const id in R.tracks) if (!present.has(id)) { delete R.tracks[id]; delete R._notchBlock[id]; }
    R.sttSet = R.sttSet.filter((id) => present.has(String(id)));
    if (R.tgt != null && !present.has(String(R.tgt))) R.tgt = null;
    ```
- **사이드 이펙트 주의사항:** `P.twsPinnedIds`/`repinTwsToCurrentTarget`(sensors.js:1524-1530), `R.tgt`를 쓰는 `fire()`(aa_missiles.js:450) 및 `linkOnly`. 같은 원인으로 `m.orig`가 배열에서 빠진 비행 중 미사일은 `life`가 끝날 때까지 정지 객체를 쫓는다(stepMissile, 영향은 수명으로 제한됨).

#### [심각도: HIGH] WPN-05 정찰기 패시브 데이터링크가 존재하지 않는 `W.link.contacts`에 기록되어 동작하지 않음
- **위치:** `public/game/sim/sensors.js` > `stepReconPodAndDl` (L762-763), `stepAiReconUnits` (L889-890) — `if (W.link && W.link.contacts) { W.link.contacts[e.id] = { e, pos: ..., by: 'RECON' }; }`
- **검증:** 재현. mig25rb·j8fr로 40km 전방 적기를 400틱 유지: `e._reconDlSeenT`는 설정되지만(`seen=true`) `W.link[e.id]`는 비어 있고(`linked=false`) `W.link.contacts`는 항상 없음.
- **발생 조건:** 정찰기(sr71a, mig25rb, tornado_gr4a, j8fr) 탑승 시와 아군 AI 정찰기가 있을 때 항상.
- **근본 원인:** `W.link`는 `stepLink`(sensors.js:1625-1650)가 `W.link[id] = {e,pos,vel,t,by}` 평면 맵으로 쓰고, 어디서도 `contacts`를 만들지 않는다(ai.js:5045, systems.js:498, sensors.js:1561/1594 모두 `{}`). 그래서 DL 공유 분기가 항상 건너뛰어진다. 대신 설정되는 `e._reconDlSeenT`는 어디서도 읽지 않는다. HUD는 `P.reconDlActive`로 DL 송출 중이라고 표시하고(hud.js:3949) 마킹 메시지도 "아군 데이터링크 공유"라고 안내한다.
- **수정 지침:**
  - 불변 조건: 주기(2.5s/6s), 거리·LOS 조건, `playerCanUseDatalink`가 false면 `stepLink`가 `W.link`를 비우는 동작.
  - 핵심 변경 (두 곳):
    ```
    if (!W.link) W.link = {};
    W.link[e.id] = { e, pos: e.pos.slice(), vel: (e.vel || ZERO).slice(), t: W.t, by: 'RECON' };
    ```
- **사이드 이펙트 주의사항:** `stepLink` 말미 정리(`LINK.showT`, sensors.js:1650), `linkOnly`/`linkFresh`를 쓰는 HUD 표적 표시와 ARH DL 발사(aa_missiles.js:452, :484). AI 정찰기 분기는 `stepLink`처럼 `areDatalinksCompatible(pAc, u.ac.key)` 검사를 넣을지 정한다.

#### [심각도: MEDIUM] WPN-06 기총탄마다 전 표적을 할당 포함 선분 검사(브로드페이즈 없음)
- **위치:** `public/game/sim/aa_missiles.js` > `stepBullet` (L2146, L2163) — `const pool = b.side === 0 ? [...W.bombers, ...W.escorts, ...W.ground, ...` / `const d0 = V.sub(V.madd(A.pos, A.vel || ZERO, -dt), p0), sc = segClosest(...)`
- **검증:** 재현. M3(A-10, 지상 표적 68)에서 플레이어 탄 400발 `stepBullet` 1틱 6.99ms(Node). 적 탄(side 1, 표적 소수) 400발은 0.54ms. 풀 배열 생성만은 0.27ms라 대부분이 표적별 `V.sub/V.madd/segClosest` 할당·계산이다.
- **발생 조건:** 지상 표적이 많은 미션에서 기총 연사(M61 100발/s × 수명 2.5s ≈ 250발 비행 → 틱당 약 4ms).
- **근본 원인:** 탄 × 표적 O(N·M) 전수 검사이고, 거리상 닿을 수 없는 표적도 배열 3개를 할당하며 최근접점을 계산한다.
- **수정 지침:**
  - 불변 조건: 동일 명중 판정(반경 + hitTol, 선분 최근접).
  - 핵심 변경 (루프 첫 줄):
    ```
    const reach = (V.len(b.vel) + (A.vel ? V.len(A.vel) : 0)) * dt + (A.radius || 6) + 5;
    const dx = A.pos[0] - p0[0], dy = A.pos[1] - p0[1], dz = A.pos[2] - p0[2];
    if (dx * dx + dy * dy + dz * dz > reach * reach) continue;
    ```
- **사이드 이펙트 주의사항:** 같은 패턴인 side-1 CIWS 요격 풀(L2046), side-0 유도무장 요격 풀(L2071), `stepMissile` 충돌 풀(L1910)에도 적용 가능. `A.vel`이 없는 대상(지상) 처리.

#### [심각도: MEDIUM] WPN-07 TWS 살보 후속탄이 변형 탄수(`variantAmmo`)를 차감하지 않고 변형 잔량을 무시하고 예약됨
- **위치:** `public/game/sim/aa_missiles.js` > `fire` (L538-540) — `const maxMore = Math.min(salvoTargets.length - 1, P.st[sk]);` / 소비부 `public/game/sim/missions.js` > `stepTwsSalvoQueue` (L5964-5976) — `P.st[item.sk]--; launch(W, P, item.type, item.tgt);`
- **검증:** 코드확인
- **발생 조건:** 2번 슬롯에 ARH 변형이 2종 이상(커스텀 파일런)이고 TWS 살보(`P.twsSalvo`)로 2표적 이상 발사.
- **근본 원인:** 첫 발만 `decAamVariant`를 거치고, 후속 예약 수는 슬롯 합계 `P.st[sk]` 기준이며 큐 소비 시 `variantAmmo`를 건드리지 않는다. 예: aim120c 1발 + aim120d 3발, 4표적 살보 → aim120c 4발 발사, `consumePylonStore`는 fallback으로 aim120d 파일런을 소모, UI는 aim120c 1·aim120d 3이 남은 것으로 표시하지만 `st.aim120`은 0.
- **수정 지침:**
  - 불변 조건: 살보 간격 0.22s, 표적 생존 검사.
  - 핵심 변경:
    ```
    // fire(): 변형 잔량으로 상한
    const vaLeft = (P.variantAmmo && P.variantAmmo[vaCatAam] && P.variantAmmo[vaCatAam][type] != null) ? P.variantAmmo[vaCatAam][type] : Infinity;
    const maxMore = Math.min(salvoTargets.length - 1, P.st[sk], vaLeft);
    // stepTwsSalvoQueue: P.st 차감 직후 같은 방식으로 variantAmmo[cat][item.type] 1 차감 (cat을 큐 항목에 저장)
    ```
- **사이드 이펙트 주의사항:** `getSlotWeaponEntries` 슬롯 2 표시(weapons.js:20-29), 자동 전환 로직(aa_missiles.js:409-421).

#### [심각도: MEDIUM] WPN-08 PLSL 구름 감쇠가 존재하지 않는 `W.weather`(소문자)를 검사해 항상 꺼짐
- **위치:** `public/game/sim/aa_missiles.js` > `gunFire` (L633) — `(W.weather === 'overcast' || W.weather === 'storm' || W.weather === 'rain')`, `stepBullet` (L2038) 동일
- **검증:** 재현. `W.weather`는 어디서도 대입되지 않아 `undefined`. 날씨는 `W.env.weather`(키: CLEAR/SCATTERED/CLOUDY/CANYON_OVERCAST/STORM, 대문자). ADF-11F로 3,500m에서 쏜 PLSL 탄 피해가 감쇠 없이 그대로(10→10, `_cloudAttened=false`).
- **발생 조건:** PLSL 탑재기(ADF-11F 등)가 2,600~4,600m 구름층에서 사격할 때 항상.
- **근본 원인:** 필드명·대소문자 불일치. 설계상 감쇠값(`RAVEN_PLSL_SPEC.cloudAtten` 0.45)이 적용되지 않는다.
- **수정 지침:**
  - 불변 조건: 고도대 조건, 한 번만 감쇠(`_cloudAttened`).
  - 핵심 변경 (두 곳):
    ```
    const wx = (W.env && W.env.weather) || W.weather || 'CLEAR';
    const wetCloud = wx === 'CLOUDY' || wx === 'CANYON_OVERCAST' || wx === 'STORM';
    ```
- **사이드 이펙트 주의사항:** 같은 원인이 `sim/damage.js:1324` `isWetWeather`(`W.weather === 'rain'`)에도 있다. `getCloudCoverAt`(aa_missiles.js:1112)이 검사하는 'RAIN'/'OVERCAST'는 존재하지 않는 키다.

#### [심각도: MEDIUM] WPN-09 DLZ의 NEZ 하한이 최대사거리보다 커져 사격 불가 상황에 NEZ(녹색)가 표시됨
- **위치:** `public/game/sim/aa_missiles.js` > `calcAamDlz` (L61) — `const rTr = clamp(rMax * nezFrac * altDiffMul, 1800, rMax * 0.85);`
- **검증:** 코드확인 (`math.js:4` `clamp`는 x < a이면 a를 반환하므로 a > b일 때 하한 1800이 이긴다)
- **발생 조건:** `rMax < 약 2,118m`. 대표적으로 후방 전용 IR(AIM-9B, R-3S)을 정면·측면에서 겨눌 때 `irRange`가 0을 반환해 `rMax = 0`.
- **근본 원인:** 상한이 하한보다 작은 경우를 처리하지 않는다. `rTr = 1800`, `rMin = 550`이라 550~1,800m에서 `inNez = true`, `inMax = false`가 되고 HUD(`render/hud.js:1845` 이후)가 녹색 NEZ 테두리를 그린다.
- **수정 지침:**
  - 불변 조건: 정상 사거리에서의 NEZ 값.
  - 핵심 변경:
    ```
    const rTr = Math.min(rMax, clamp(rMax * nezFrac * altDiffMul, 1800, Math.max(1800, rMax * 0.85)));
    ```
- **사이드 이펙트 주의사항:** HUD DLZ 막대 스케일(rMax 기준)과 `inNez`/`inMax` 표시 분기.

### 보류 영역 (재분석 필요)
- `public/game/sim/aa_missiles.js:132-147`, `:257-286` | `irRange`, `irLockOK` | 기상 IR 배수를 진행 중인 월드가 아니라 `window.W`에서 읽는다. 리플레이·훈련·MP 등 `window.W`와 실제로 스텝되는 월드가 다를 때 다른 월드의 날씨가 적용될 수 있다. | 월드 수명주기가 `main.js:938`, `replay.js`, `multiplayer.js:getActiveWorld`에 나뉘어 있다.
- `public/game/sim/weapons.js:357-391` | `stepWorld`(W.over 분기) | 게임 종료 후 미사일·폭탄만 스텝되고 기총탄·기만체·SAM·로켓은 정지·미정리 상태로 남는다. 종료 후 화면(데스캠, 리플레이 저장 마지막 프레임)에 영향이 있는지 확인 필요. | 렌더·리플레이 기록이 이 상태를 어떻게 쓰는지 다른 파일에 있다.

### 의심(미확인)
- `sensors.js:1132-1143` `triggerPlayerCM`: BURST 모드 첫 사출도 `bypassSlotLimit=true`로 호출되어, BURST에서는 슬롯 재장전 제한 없이 F 연타로 기만체를 사출할 수 있다(의도 여부 미확인).
- `sensors.js:518` `stepStealthBay`: SAM 객체에 없는 `s.launcher`를 참조해(실제 필드는 `site`) 외부 무장 탑재 스텔스기의 SAM 유도 차단 거리를 발사대가 아닌 미사일 위치 기준으로 계산한다. 지상 SAM은 사이트 LOCK 해제로 별도 차단되어 실제 영향은 불명.

---

### AIA: public/game/ai.js (L1–3450, 호출부 확인용으로 L3480–4910 일부 열람)

#### [심각도: HIGH] AIA-01 진행 함수가 건너뛰어지면 시그니처/BFM 기동(`e.sig`)이 그 단계에 영구 동결
- **위치:** `public/game/ai.js` > `aiEscort` (L4646) — `const sigOut = (tgt === P && !antiKiteRecommit && !e.isMpBot) ? (stepAceSignatureManeuver(...) || ...)`; `stepAceSignatureManeuver` (L896) `if (!isTargetAce || !P || !P.alive || e.retreating) return null;`, `stepStandardSignatureManeuver` (L1564), `stepCommonBfmManeuver` (L2295)
- **검증:** 재현
- **발생 조건:** 기동 중(`e.sig.active`)에 리시(`stepAntiKiteLeash`)가 재돌입을 켜거나, `pickEnemyAirTarget`이 표적을 윙맨으로 바꾸거나, `e.retreating`/`W.isTraining`이 참이 될 때.
- **근본 원인:** `S.t` 진행과 종료는 세 step 함수의 [A] 블록에서만 일어난다. 위 조건에서는 step 함수가 호출되지 않거나 [A] 전에 `return null`하므로 기동이 멈춘다. 그런데 `flyAI`는 `e.sig.active`만 보고 자세 오버라이드(L590), `minSpd`/`maxDecel`(L567), `heatMul`(L643), `sigClimbSafe`(L508, STEALTH_JTURN·MIG31 계열은 지형 회피 해제)를 계속 적용한다. `sim/sensors.js:1456`, `sim/aa_missiles.js:1541`/`:1773`은 `dopplerNotch`를 보고 플레이어 레이더 트랙을 매 틱 지우거나 미사일을 노치시킨다. 리시는 `EXTEND` 계열 단계만 취소한다(L2731). 하네스(HARD, M5, F-16 호위기가 `F16_SNAP_BEAM` 진행 중, `coldStreakT` 4.6): 30초 동안 `sig.t` 0 고정, `dopplerNotch` 1800/1800틱, 6km 거리 플레이어 레이더 트랙 0/1800틱. 대조군은 2초 후 기동이 끝나고 트랙 198/480틱. 리시가 7초마다 다시 걸려 사실상 무기한이다. 윙맨 표적 전환 시에도 5초 동결, 트랙 0틱 확인.
- **수정 지침:**
  - 불변 조건: 표적이 플레이어이고 리시가 없을 때의 기동 진행·종료, 리시의 `ZOOM_CLIMB→RECOMMIT_CURVE` 전환.
  - 핵심 변경: 진행 중인 기동은 [A]에서 항상 객체를 반환하므로, sigOut이 null인데 active면 이번 틱에 진행되지 않은 것이다. `aiEscort`에서 sigOut 계산 직후:
    `if (!sigOut && e.sig && e.sig.active) { const S = e.sig; S.active = false; S.overrideAttitude = false; S.dopplerNotch = false; S.heatMul = null; S.pitchAng = S.yawAng = S.rollBurst = 0; e.sigSupercruise = false; }`
- **사이드 이펙트 주의사항:** `ai.js:2726-2733`(리시 취소), `sim/damage.js:743`, `flyAI` L413/L418/L522의 기존 해제와 겹쳐도 무해하다. 중단된 기동은 이미 소모한 쿨다운(`sigDefCd`, `stdDefCd`, `bfmCd`)을 돌려받지 않는다.

#### [심각도: HIGH] AIA-02 2단계 폭격기 자체 플레어에 `type`이 없어 IR 미사일을 전혀 기만하지 못함
- **위치:** `public/game/ai.js` > `aiBomber` (L93-97) — `W.decoys.push({ ... kind: 'flare', side: 1, t: 0, life: 4.5, heat: 2.4, alive: true })`
- **검증:** 재현
- **발생 조건:** `cm > 0`인 폭격기(티어 2: Tu-160 `cm 8`, Tu-160M2 `cm 12`)에 플레이어 IR 미사일이 2.4km 안으로 접근.
- **근본 원인:** IR 기만 판정 전부(`sim/aa_missiles.js:165`, `:1352`, `:1394`, `:1413`, `:1434`, `reacquire` `:1199`)와 렌더(`render/world.js:1989`)가 `d.type === 'flare'`를 검사한다. 폭격기 디코이는 `kind`만 있어 모두 건너뛰고 `b.cm`만 줄어든다. 하네스(폭격기 후방 2.6km 발사, 40회): R-60M 그대로 0/40 기만, `type:'flare'`를 붙이면 40/40. AIM-9M은 0/40 대 1/40.
- **수정 지침:**
  - 불변 조건: 사출 조건(2.4km, `cmCd` 3.2초), 수명·열량 값.
  - 핵심 변경: `{ type: 'flare', kind: 'flare', pos: ..., vel: ..., side: 1, t: 0, life: 4.5, heat: 2.4, alive: true }`
- **사이드 이펙트 주의사항:** `render/world.js:1989`(플레어로 그려지기 시작), `render/hud.js:4523`, `replay.js:407`(`d.kind` 사용). 2단계 폭격기 격추 난이도가 오르므로 M1 밸런스 확인.

#### [심각도: HIGH] AIA-03 에이스 IR 슬롯 매핑이 실행되지 않아 Su-35/Su-57 에이스가 AIM-9X를 사용
- **위치:** `public/game/ai.js` > `ensureEnemyIrSlot` (L726) — `if (e.slot1) return;` / `mkEscort` (L72) — `extra.slot1 = et.irSlot || 'aim9';`
- **검증:** 재현
- **발생 조건:** 테크트리 활성(`TECH_TREE_CFG.enabled`, 런타임 기본 true)에서 기본 코드로 만든 뒤 `e.ace`를 붙이는 에이스 전부: 몰리도(`sim/missions.js:463-464`, '15'+su35), 웨어울프 1·2(`missions.js:914-915`, '15'+su35), 아퀼라 4기(`missions.js:4286-4287`, '16'+su35), 훈련 Su-57 드론(`missions.js:3113-3114`).
- **근본 원인:** `mkEscort`가 기본 코드의 `irSlot`('15'/'16' → 'aim9')을 미리 채운다. `ensureEnemyIrSlot`은 L726에서 반환하므로 아래의 에이스 매핑(su35→r73, su57→r74)이 실행되지 않는다. L727 `if (!e.ace && et && et.irSlot)`는 에이스 우선 의도를 보여 준다. 하네스: '15'+su35, '16'+su35, '16'+su57 모두 `slot1='aim9'`(AIM-9X). 일반 사격 경로(`ai.js:3894`, `:4324`, `:4905`의 `irKey`)도 이 값을 쓴다.
- **수정 지침:**
  - 불변 조건: 비에이스 호위기의 `et.irSlot` 사용, L719-723의 R-27ET 지급.
  - 핵심 변경:
    `if (e.slot1 && (!e.ace || e._aceIrSlotSet)) return;`
    `if (e.ace) e._aceIrSlotSet = true;` (이후 기존 분기로 `e.slot1` 덮어쓰기, f22는 기존대로 'aim9')
- **사이드 이펙트 주의사항:** `sim/aa_missiles.js:104` `resolveIrWpnKey`(락 거리에 R-73 `lockRangeMul` 0.78 적용), RWR 표시명, AIA-04(시그니처 사격 경로는 별도 수정 필요).

#### [심각도: MEDIUM] AIA-04 시그니처 기동 사격이 `'aim9'` 고정이라 R-73 탑재 호위기가 AIM-9X를 발사
- **위치:** `public/game/ai.js` > `stepAceSignatureManeuver` (L964, L1032, L1181, L1248) — `launch(W, e, 'aim9', P);` / 호출부 `aiEscort` (L4656) — `launch(W, e, 'aim9', tgt);`
- **검증:** 재현
- **발생 조건:** HARD 이상에서 `irSlot: 'r73'`인 Su-27('27'), Su-33, Su-34, MiG-31이 `allowWeapons` 단계에 들어가거나, 에이스가 공격 기동 사격.
- **근본 원인:** 락 판정 `irLockOK(e, P, null, …)`는 `resolveIrWpnKey(e)`(=r73, 락 거리 ×0.78)로 통과시키고 발사는 키를 하드코딩한다. 하네스: '27' 호위기 `FLANKER_HOOK/RECOVER`, `slot1='r73'`인데 발사 무장 `aim9 / AIM-9X`.
- **수정 지침:**
  - 불변 조건: 사격 조건·쿨다운·`e.st.aim9` 차감.
  - 핵심 변경: 일반 경로(L3894)와 같은 식을 쓴다. `const irKey = (e.slot1 && WPN[e.slot1] && WPN[e.slot1].seek === 'IR') ? e.slot1 : 'aim9'; launch(W, e, irKey, P);`
- **사이드 이펙트 주의사항:** L4387, L4410, L4573(3450 이후, 다른 검토 범위)도 같은 패턴. 에이스는 AIA-03과 함께 고쳐야 올바른 무장이 된다.

#### [심각도: MEDIUM] AIA-05 MAWS 보유 판정이 존재하지 않는 코드와 비교해 일반 스텔스 호위기가 수동 HOJ/ARM을 탐지 못함
- **위치:** `public/game/ai.js` > `isEnemyRadarMissileDetected` (L226) — `e.code === 'ea18g' || e.code === 'j16d' || e.code === 'su35' || ... || e.code === 'f35'`
- **검증:** 재현
- **발생 조건:** 비에이스 '22s'(F-22), '57s'(Su-57), '35'(F-35A) 호위기에 `passiveHoj`/`passiveArm`/`radiating === false` 미사일이 접근.
- **근본 원인:** `ENEMY_TYPES` 키는 '22s', '57s', '35', '35c', 'j16' 등이고 비교 대상 6개는 하나도 키로 존재하지 않는다(MP 봇도 `ENEMY_TYPES` 코드를 씀, `multiplayer.js:1080`). 그래서 MAWS는 에이스만 가진다. NORMAL(`ewHojDetectProb` 0)에서 5km 수동 미사일: '22s', '57s', '35' 모두 미탐지, 코드를 모델 키로 바꾸면 탐지.
- **수정 지침:**
  - 불변 조건: 에이스 MAWS, 7.2km 거리, `_ewEmconT` 5.5초.
  - 핵심 변경: `const mk = (ENEMY_TYPES[e.code] && ENEMY_TYPES[e.code].model) || e.code;` 후 `hasMaws = !!(e && (e.ace || MAWS_AC_KEYS.has(mk)))`. 목록은 모델 키(ea18g, su35, su57, f22, f35a_eur, f35c 등)로 실기 보유 여부를 확인해 정한다.
- **사이드 이펙트 주의사항:** `ai.js:4020` `isEwHostile`도 같은 패턴(범위 밖). 탐지되면 L228 EMCON으로 적 재밍이 꺼진다.

#### [심각도: MEDIUM] AIA-06 적 코드로 BFM·레이더 프로필을 조회해 26~31종이 F-16 값으로 떨어짐
- **위치:** `public/game/ai.js` > `aceDogfightBfm` (L654-657) — `const myKey = ... (e.ace || e.code || '16'); const myP = BFM_PROFILE[myKey] || BFM_PROFILE['16'];` / `aiRadar` (L153) — `getRadarProfile(e.ac || e.ace || e.model || e.code)` / `getBfmAirframeWeights` (L2240) — `code === '35' || code === '57'`
- **검증:** 재현
- **발생 조건:** ACE 이상(`DIFF.aceBfm`) 9km 이내 근접전, 그리고 모든 난이도의 AI 레이더 노치 게이트.
- **근본 원인:** 호위기에는 `e.model`/`e.ac`가 없고 `e.code`는 `ENEMY_TYPES` 키다. `BFM_PROFILE`에 없는 코드가 31개('29', 'j10', 'rf', 'ef', '22s', '57s' 등), `RADAR_PROFILE`에서 F-16으로 떨어지는 코드가 26개다. 측정: F-22('22s') BFM energy 8.0(모델 10.0), cornerSpd 225(200); 레이더 `notchGateMs` 34(f22 10), Su-57 34(11), EF2000 34(14). `getBfmAirframeWeights`의 '35'는 F-35A이고 '57'은 훈련 드론뿐이며 '22s'/'57s'는 빠져 있다.
- **수정 지침:**
  - 불변 조건: 에이스(`e.ace`) 키 우선, 플레이어는 `P.ac.key`.
  - 핵심 변경: `const acKeyOf = (u) => u.ace || (ENEMY_TYPES[u.code] && ENEMY_TYPES[u.code].model) || u.code;`를 L654, L655(`P.ac` 없는 표적), L153, L2240의 키 계산에 쓴다.
- **사이드 이펙트 주의사항:** `apexTacticalDecision` L3488-3491 같은 패턴(범위 밖). `data/profiles.js`의 `ENEMY_CODE_TO_ACKEY`에는 '22s', '57s'가 없다. F-22/Su-57 호위기 노치가 어려워지므로 밸런스 확인.

#### [심각도: MEDIUM] AIA-07 플레어만 사출하면 텔레메트리가 CM 사용을 놓쳐 `flareEarly` 학습값이 틀림
- **위치:** `public/game/ai.js` > `stepApexTelemetry` (L2766-2767) — `const curCm = P.st ? P.st.cm : 0; if (curCm < tel.lastCm) {`
- **검증:** 재현
- **발생 조건:** 플레이어가 FLARE 모드, 또는 AUTO에서 IR 위협만 있을 때(`resolveAutoCmTypes` → `['flare']`) 사출하고 채프 잔량이 플레어 이상.
- **근본 원인:** 플레이어 분리 탄창은 `st.cm = Math.max(st.flare, st.chaff)`(`sim/sensors.js:1213`)라서 플레어만 줄면 `st.cm`이 변하지 않는다. 하네스(APEX): 플레어 4회 40→36, 채프 40, `st.cm` 40 유지, `flareEarlyN` 0. BOTH 2회 후에야 2. 이 값은 `commitAiSortieLearning`(`data/profiles.js:3792`)으로 저장소에 누적되고 `apexFireWeapons`의 플레어 유인 사격 조건(L3884 `prof.flareEarly > 0.52`)이 읽는다.
- **수정 지침:**
  - 불변 조건: 조기 판정 거리(3.4km/2.6km)와 가중치(1.0/0.12).
  - 핵심 변경: `const cmSum = (s) => (s && s.flare != null && s.chaff != null) ? s.flare + s.chaff : ((s && s.cm) || 0);`를 `curCm`과 L2760 `lastCm` 초기값에 쓴다.
- **사이드 이펙트 주의사항:** 재보급으로 늘어나는 경우는 `<` 비교라 무해. `data/profiles.js:3751` 스냅샷 계산.

#### [심각도: MEDIUM] AIA-08 텔레메트리 노치 성공 판정이 미사일 접근률을 써서 완벽한 빔도 실패로 학습
- **위치:** `public/game/ai.js` > `stepApexTelemetry` (L2836-2838) — `const rr = Math.abs(rangeRate(m.pos, m.vel, P.pos, P.vel)); ... if (rr < 36) tel.notchOk += 1;`
- **검증:** 재현
- **발생 조건:** 플레이어를 추적하는 레이더 미사일이 1.2~14km에 있을 때마다(0.25초 표본).
- **근본 원인:** `rangeRate`는 미사일 속도를 포함한 접근률이라 비행 중 미사일은 수백 m/s가 나온다. 하네스: 시선 방향 표적 속도 8.2 m/s(완벽 빔)에서 rangeRate −691.8, notchOk 0/3. 1차 문서 2-2 노치 헬퍼 교체 목록(5곳)에 없는 별도 호출부다. `notchSkill`이 0 근처로 학습·저장되어 OMEGA `NOTCH_PUNISH` 지령(L3157 `prof.notchSkill > 0.52`)이 거의 나오지 않는다.
- **수정 지침:**
  - 불변 조건: 표본 거리 창, 36 m/s 임계(의미가 바뀌므로 재확인).
  - 핵심 변경: `const rr = Math.abs(V.dot(P.vel, V.norm(V.sub(P.pos, m.pos))));` (1차 문서의 `notchSpeed` 헬퍼를 도입하면 그것을 사용)
- **사이드 이펙트 주의사항:** `data/profiles.js:3752` notchSkill, 이미 저장된 `AI_PROFILE.notchSkill`은 알파 블렌딩으로 서서히 회복된다.

#### [심각도: MEDIUM] AIA-09 BFM 종료 후 에이스 콤보 예약이 소비되지 않아 콤보 기능이 무동작
- **위치:** `public/game/ai.js` > `finishCommonBfm` (L2279) — `const canChainSig = isTargetAce || (!bt.aceOnlyCombo && isStdFighter);`
- **검증:** 코드확인
- **발생 조건:** 에이스(su35/f22/su57/X-40)가 공용 BFM을 끝내고 콤보 확률 판정에 성공.
- **근본 원인:** `e.bfmChainPending`을 읽는 곳은 `stepStandardSignatureManeuver`(L1970-1975)뿐인데 이 함수는 L1565에서 에이스면 바로 null을 반환한다. `stepAceSignatureManeuver`는 이 필드를 읽지 않아 1.85초 뒤 만료된다. NORMAL은 `aceOnlyCombo: true`라 콤보 기능 전체가 무동작이고, HARD 이상에서도 에이스 콤보(가장 높은 `revComboChance`)는 무동작이다.
- **수정 지침:**
  - 불변 조건: 일반기 콤보 경로(L1970-1977).
  - 핵심 변경: `stepAceSignatureManeuver` [B] 시작부에서 `const chain = (e.bfmChainPending && W.t <= e.bfmChainPending.expiresAt) ? e.bfmChainPending.role : null;`을 구하고, 해당 역할 분기에서 쿨다운과 확률 판정을 통과시킨 뒤 발동 시 `e.bfmChainPending = null`.
- **사이드 이펙트 주의사항:** L1344 `sigGlobalCd` 우회 여부를 stepStd(L1975)와 같게 맞출 것.

#### [심각도: MEDIUM] AIA-10 OMEGA 지휘관이 편대 전원 방어 중이면 매 틱 전술을 재계산
- **위치:** `public/game/ai.js` > `stepOmegaAiCommander` (L3430) — `|| (anyDef && !prevDragBag && squad.length >= 2)` / (L3472) `cmd.lastDragBag = !!localData.dragBagActive;`
- **검증:** 재현
- **발생 조건:** OMEGA, 2기 이상 편대에 방어 중 기체가 있는데 Drag&Bag 역공 후보(비방어, 26km 이내)가 없을 때(예: 전원 방어).
- **근본 원인:** 인터럽트 기준이 "Drag&Bag 미발동"이라 발동이 불가능한 상황에서는 `lastDragBag`가 계속 false이고 매 틱 인터럽트가 걸린다. 하네스: 2기 모두 방어 시 2초에 `computeLocalOmegaDirective` 120회(1기 방어·무방어는 2회). 틱마다 unitMeta 배열, Set, Map, 정렬, 주문 객체를 다시 만든다. 편대 규모가 작아 비용 상한은 있다.
- **수정 지침:**
  - 불변 조건: 1.8초 주기와 나머지 인터럽트, `DRAG_AND_BAG` 무전 판정.
  - 핵심 변경: 조건을 `(anyDef && !cmd.lastAnyDef && squad.length >= 2)`로 바꾸고 L3439 갱신부에 `cmd.lastAnyDef = anyDef;` 추가.
- **사이드 이펙트 주의사항:** L3456 `DRAG_AND_BAG` 판정은 `prevDragBag`을 그대로 쓴다.

#### [심각도: MEDIUM] AIA-11 `e._hojDetectRoll`이 미사일 ID마다 쌓이고 정리되지 않음
- **위치:** `public/game/ai.js` > `isEnemyRadarMissileDetected` (L232-234) — `e._hojDetectRoll[m.id] = rnd() < DIFF.ewHojDetectProb;` / `aiEscort` (L4027-4029, `'arm_' + armM.id`)
- **검증:** 코드확인
- **발생 조건:** 수동 HOJ/ARM 미사일이 12.5km 안에 들어올 때마다 키 1개.
- **근본 원인:** `aiDefense`(L266-269)는 `_lateNotchRoll`만 살아 있는 미사일 ID로 정리한다. `_hojDetectRoll`은 엔티티 수명 동안 늘어나기만 한다(미사일 수에 비례, 상한 있음, 장시간 MP 봇에서 가장 큼). 기능 오류는 없다.
- **수정 지침:**
  - 불변 조건: 미사일당 1회 확률 판정.
  - 핵심 변경: L266-269 정리 블록을 `_hojDetectRoll`에도 적용하고, `'arm_'` 접두 키는 `W.kh31ps` 생존 ID로 확인.
- **사이드 이펙트 주의사항:** `ai.js:4027` 키 형식.

### 보류 영역 (재분석 필요)
- `ai.js:263-306` | `aiDefense`, `mkDef`, `stepMissile`(`sim/aa_missiles.js`) | 미사일이 `lost`이거나 기만체로 재표적돼도 `alive`인 동안 `e.defs`가 남아 CM 계획표(`D.rel`, 미사일당 최대 3회)를 계속 사출할 수 있음 | lost 미사일의 `alive` 해제 시점이 aa_missiles.js 수명 로직에 달려 있음
- `ai.js:2681-2738` | `stepAntiKiteLeash`, `flyAI` | AIA-01 재현에서 재돌입 중에도 7초마다 리시가 다시 걸렸다(`coldStreakT` 재누적). 동결된 기동의 자세/속도 상한 때문인지, 리시 정렬 판정 자체 문제인지 미확정 | 리시 판정이 flyAI 결과(속도 벡터)에 의존

### 의심(미확인)
- `fireSigCountermeasure`(L878-886)는 `dropCM`이 실패(묶음 슬롯 재장전 중)해도 true를 반환하고 호출부가 `cmDropped`/`cmStage`를 먼저 세워 그 단계 CM이 조용히 생략될 수 있음.
- `emitOmegaInterceptRadio`(L3040)는 `W.radioCur`를 직접 넣어 `BGM.onRadioLine`(`sim/systems.js:770`) 훅을 거치지 않음. BGM 연동 누락 여부 미확인.
- `flyAI` L536-537 회전 보간은 `ang`≈π(목표 방향이 속도 정반대)에서 `sin(ang)`≈1e-16으로 나눠 방향이 임의로 튈 수 있음(NaN은 `V.norm`이 막음).
- `stepAceSignatureManeuver` [B](L1344)는 `e.sig.active` 검사가 없어 에이스의 공용 BFM 진행 중에 에이스 기동이 덮어쓸 수 있음. 의도 여부 미확인.
- `aiDefense`가 호위기마다 매 틱 `[...W.missiles, ...W.sams]`, `Object.values(e.defs)`, `_lateNotchRoll` 보유 시 `new Set()`을 생성(호위기 수 × 미사일 수 할당).

---

### AIB: public/game/ai.js (L3450~끝), public/game/wingman.js

검증 환경: `%TEMP%\audit2\_h.cjs` 하네스(게임 37개 스크립트 VM 로드)로 재현. `public/game` 전체를 grep해 범위 내 함수의 후행 재정의 여부를 확인했다(재정의는 `stepMission` 1건, `main.js:568` 미션 11 래퍼뿐이고 동작에 영향 없음). `wingman.js`는 리스너 재등록·해제(`keydown` 캡처 동일 참조로 추가/제거, 모달 내부 리스너는 `innerHTML` 교체로 함께 폐기)와 닫힌 뒤 참조를 확인했고 새 결함은 찾지 못했다.

#### [심각도: HIGH] AIB-01 편대 동시 비행 미사일 상한(`maxInFlightMsl`)이 항상 무효
- **위치:** `public/game/ai.js` > `canSquadFireMissile` (L3802) — `if (m.alive && !m.lost && m.side === 1 && m.tgt === tgt) activeCount++;`
- **검증:** 재현 (적기 1기가 플레이어에게 `launch` 8발 → `W.missiles[i].side === undefined`, `canSquadFireMissile(W,e,P,true) === true`. HARD M5 90초 동안 플레이어를 노린 적 미사일 동시 최대 9발, 상한 4)
- **발생 조건:** 모든 난이도, 적기가 플레이어에게 미사일을 쏘는 모든 경로.
- **근본 원인:** `launch()`(`sim/aa_missiles.js:255`)가 만드는 미사일 객체에 `side` 필드가 없다. 그래서 `activeCount`가 늘 0이고 상한 검사가 통과한다. 발사 간격(`squadShotGap`)만 동작하며, APEX의 IR 사격처럼 `ignoreGap=true`로 부르는 경로는 제한이 전혀 없다.
- **수정 지침:**
  - 불변 조건: `tgt !== W.player`이거나 `e.side !== 1`이면 기존처럼 true.
  - 핵심 변경: `- m.side === 1` → `+ m.owner && m.owner.side === 1` (`sim/systems.js:3622`와 같은 판정)
- **사이드 이펙트 주의사항:** 상한이 실제로 걸리면 난이도별 교전 압박이 줄어든다(`data/core.js:11-56`의 `maxInFlightMsl`). 같은 `m.side === 1` 오류가 `replay.js:976`(`incomingMsl` 집계)에도 있다.

#### [심각도: HIGH] AIB-02 착륙·재무장 중인 CAS 윙맨에게 귀환 취소나 F1~F4를 내리면 즉시 지면 충돌로 격추
- **위치:** `public/game/ai.js` > `toggleWingRtbOrder` (L6170) — `w.rtbState = null; w.manualRtb = false; w.tgt = null; w.status = 'WAIT';`, `wingCommand` (L6195, L6212) — `if (tw.manualRtb && tw.rtbState) { tw.rtbState = null; ...}`
- **검증:** 재현 (M3, W1을 F6 귀환 후 활주로 `REARM` 상태로 두고 F6 재입력 또는 전체 F1 → 다음 `stepWorld`에서 `killAc(..., '저공 기동 중 지면 충돌')`, `sim/weapons.js:512`)
- **발생 조건:** 미션 3 A-10C 윙맨이 `ROLLOUT`/`REARM`(활주로 정지) 상태일 때 F6 재입력(취소)이나 F1~F4 명령. 탄약 소진 자동 귀환(`dmgRtb=false`)도 F6으로 취소된다.
- **근본 원인:** 취소가 `rtbState`만 null로 만들고 `gs`(이륙 스크립트)는 켜지 않는다. 윙맨은 속도 0.01 m/s, 지면 높이 1.8 m로 공중 AI에 넘어가고, `weapons.js:505-513` 충돌 검사(반경 6×0.5=3 m)가 `ROLLOUT/REARM`만 제외하므로 바로 격추된다.
- **수정 지침:**
  - 불변 조건: 공중(`RTB`) 단계 취소는 지금처럼 즉시 복귀. `dmgRtb`는 취소 불가 유지.
  - 핵심 변경: 취소 3곳을 공용 헬퍼로 모은다.
    `const onGround = w.rtbState === 'ROLLOUT' || w.rtbState === 'REARM';`
    `w.rtbState = null; w.manualRtb = false; if (onGround) { w.gs = 'ROLL'; w.status = 'TKOFF'; }`
- **사이드 이펙트 주의사항:** `wingTakeoff`(ai.js:6225-6261) ROLL은 `w.vel` 방향을 쓰므로 `[0,0,0.01]`이면 +Z로 활주한다. `APPROACH`(저고도 플레어) 중 취소도 별도로 확인해야 한다.

#### [심각도: HIGH] AIB-03 ACE 이상 적기 EW 재밍(`P._radarJamLevel`)이 레이더·HUD에 전혀 반영되지 않음
- **위치:** `public/game/ai.js` > `aiEscort` EW 블록 (L4050) — `P._radarJamLevel = Math.min(1.0, Math.max(P._radarJamLevel || 0, jamStr));`
- **검증:** 재현 (ACE, Su-35 9 km 정면 SPOT 재밍 180틱: `aiEscort` 직후 최대 0.473, `stepRadar` 진입 시와 `stepWorld` 종료 후(HUD) 모두 0.000)
- **발생 조건:** `DIFF.ewPowerMul > 0`(ACE/APEX/OMEGA)에서 EW 적기가 2.8~34 km에서 재밍할 때.
- **근본 원인:** 틱 순서가 `aiEscort`(weapons.js:464) → `updatePlayerEwRadarEffects`(weapons.js:515, `sensors.js:1339`에서 `P._radarJamLevel = clamp(totalJamLvl)`로 덮어씀) → `stepRadar`(weapons.js:598, `sensors.js:1467`에서 읽음) 순이다. `updatePlayerEwRadarEffects`는 `e.ewActive`를 보지 않으므로 aiEscort가 쓴 값은 읽히기 전에 사라진다.
- **수정 지침:**
  - 불변 조건: 아군 간섭·고정 EW 기체(`ewJamming/hasJamAura/hasJammer`) 계산은 유지.
  - 핵심 변경: aiEscort는 `e._jamOnP = jamStr`(비재밍 시 0)만 기록하고, `updatePlayerEwRadarEffects`의 적기 루프에서 `if (e.ewActive && e._jamOnP > hostileJamLvl) hostileJamLvl = e._jamOnP;`
- **사이드 이펙트 주의사항:** `sensors.js:1317-1341`(방위 `hostileJamAzFrac` 함께 갱신), `hud.js:4475`, `multiplayer.js:2881`(같은 필드를 다른 시점에 씀).

#### [심각도: HIGH] AIB-04 M6→M6.5 전환·보스전 재보급 후 커스텀 로드아웃 미사일이 "소진"으로 발사 불가
- **위치:** `public/game/ai.js` > `beginMission55Transition` (L6600-6606) — `if (refL && typeof loadoutStores === 'function' && P.st) { const fullSt = loadoutStores(P.ac, refL); ...`, `applyMission55ResupplyAndSpawn` (L6631) — `P.st = loadoutStores(P.ac, aaL);`
- **검증:** 재현 (F-15 커스텀 로드아웃 `variantAmmo.bvr.aim7` 4발을 M6에서 소진 → 전환·보급 후 `P.st.aim7 = 8`이지만 `fire()`가 "AIM-7M 소진"으로 거부, 미사일 0발)
- **발생 조건:** 커스텀 파일런(`_pylonMeta.variantAmmo`)으로 M6을 진행해 어떤 AAM 변형을 소진한 뒤 에이스를 격추하고 M6.5로 넘어갈 때.
- **근본 원인:** 두 함수 모두 `P.st`만 채우고 `P.variantAmmo`/`P.pylonItems`를 복구하지 않는다. `fire()`(`aa_missiles.js:420`)는 `P.variantAmmo[cat][type] <= 0`이면 `P.st`와 무관하게 막는다. 정상 보급 `stepResupply`(`sim/core.js:3883-3891`)와 아레나 보급(`main.js:586-588`)은 이 필드를 복구한다.
- **수정 지침:**
  - 불변 조건: M6.5 보스전 AA 강제 편성(`aaL`)은 유지.
  - 핵심 변경: 전환 시 `refL._pylonMeta`가 있으면 `P.variantAmmo = JSON.parse(JSON.stringify(refL._pylonMeta.variantAmmo)); P.pylonItems = ...map(copy)`. AA 강제 편성 시에는 `P.variantAmmo = null; P.pylonItems = null;`(또는 `aaL` 기준으로 재구성).
- **사이드 이펙트 주의사항:** `P.customLoadout`가 남아 있어 M6.5 착륙 보급(`stepResupply`)은 커스텀으로 되돌린다. 의도에 맞는지 확인해야 한다. 체크포인트 `resupplyOnLoad`(`systems.js:545`).

#### [심각도: HIGH] AIB-05 M7(AAS) 공중 재보급 라인이 커스텀 로드아웃을 프리셋으로 바꾸고 매 쿨다운마다 반복 보급
- **위치:** `public/game/ai.js` > `stepMission6` (L6946) — `const L = loadoutsOf(P.ac, W.mission)[P.loadoutIdx];`
- **검증:** 재현 (F-16 커스텀 AIM-120 8발 → 보급 후 `aim120: 0`(프리셋 값), 보급 직후에도 `resupplyNeeds() === true`, `airResupplyCd = 15`)
- **발생 조건:** 미션 7을 커스텀 로드아웃으로 출격해 남쪽 재보급 라인을 통과할 때.
- **근본 원인:** 보급 판정 `resupplyNeeds`(`sim/core.js:3812`)는 `p.customLoadout`를 기준으로 삼지만, 적용은 `P.customLoadout`를 무시하고 프리셋 인덱스를 쓴다. `variantAmmo`/`pylonItems`/드롭탱크도 복구하지 않는다. 두 기준이 영원히 어긋나므로 쿨다운마다 다시 프리셋을 덮어쓴다.
- **수정 지침:**
  - 불변 조건: 커스텀이 없으면 기존 프리셋 보급.
  - 핵심 변경: `const list = loadoutsOf(P.ac, W.mission); const L = P.customLoadout || list[clamp(P.loadoutIdx || 0, 0, list.length - 1)];` 이후 `L._pylonMeta`가 있으면 `stepResupply`(core.js:3883-3891)와 같은 필드 복구.
- **사이드 이펙트 주의사항:** 같은 패턴이 범위 밖 `sim/missions.js:1878`(`stepChandelier`), `:4468`(`stepStonehenge`)에도 있다.

#### [심각도: HIGH] AIB-06 M6 협곡 "공대지 무장 소진" 실패 판정이 로켓·Vikhr를 무장으로 보지 않음
- **위치:** `public/game/ai.js` > `stepMission4` (L5240-5276) — `const hasAmmo = (st.bomb || 0) > 0 || ... (st.gun || 0) > 0;`, `W.bullets.some((b) => b.side === 0);`
- **검증:** 재현 (M6 CANYON, `P.st.rocket = 19`, 그 외 0 → 첫 `stepMission4`에서 `W.over = 'FAIL'`, "공대지 무장 소진 (사일로 파괴 불가)"). 미션 6 프리셋 중 로켓/Vikhr 탑재 24종(a10, su25sm3, su17m4, mig19s 등).
- **발생 조건:** 사일로 생존 중 로켓(또는 Vikhr)만 남고 기총탄도 0일 때(소량 기총 기체, 무기총 기체), 또는 마지막 로켓이 비행 중일 때.
- **근본 원인:** 재고 목록에 `st.rocket`, `st.vikhr`가 없고, 비행 중 목록에 `W.rockets`, `W.vikhrs`가 없다. 로켓은 `rocketExplode`(`missions.js:6166`, `stepRockets` `:6193`)가 `W.ground`(사일로 포함)에 피해를 준다.
- **수정 지침:**
  - 불변 조건: 기존 무장 키 판정 유지.
  - 핵심 변경: `hasAmmo`에 `(st.rocket || 0) > 0 || (st.vikhr || 0) > 0`, `inFlight`에 `(W.rockets && W.rockets.some((r) => r.alive)) || (W.vikhrs && W.vikhrs.some((v) => v.alive))` 추가.
- **사이드 이펙트 주의사항:** Vikhr가 사일로에 피해를 주는지(`missions.js:6392` `stepVikhrs`)와 `W.vikhrs` 배열명을 확인한다.

#### [심각도: HIGH] AIB-07 시그니처/공용 BFM 사격 분기가 기체 고유 IR 미사일 대신 AIM-9X를 쏘고 편대 예산도 무시
- **위치:** `public/game/ai.js` > `aiEscort` sigOut 분기 (L4656) — `e.st.aim9--; e.msl9T = e.ace ? 4.5 : 7.5; launch(W, e, 'aim9', tgt);`
- **검증:** 재현 (NORMAL, `m19`(MiG-19, `slot1 = 'r3s'`)가 sigOut 분기에서 `aim9(AIM-9X)` 발사. 같은 시점 `canSquadFireMissile(W,e,P,true) === false`(상한 도달)여도 발사됨. 분기 선택만 스텁으로 강제했고 발사 코드는 원본)
- **발생 조건:** NORMAL 이상에서 일반 적기가 공용 BFM(`stepCommonBfmManeuver`, `allowWeapons: true` 반환)이나 시그니처 기동 중 6.5 km·35° 안에서 IR 락을 얻을 때.
- **근본 원인:** 다른 사격 경로(비APEX L4905, `apexFireWeapons` L3894, MP 봇 L4324)는 `e.slot1`(`ensureEnemyIrSlot`이 국가/시대별로 `aim9b`, `r3s`, `r73`, `pl10` 등으로 설정)을 쓰는데 이 분기만 `'aim9'`(WPN.aim9 = AIM-9X, 전방위·HMD 80°)로 고정했다. `canSquadFireMissile`/`markSquadMissileFired`도 빠졌다. 그래서 F-86·Hunter·MiG-19 같은 후방 전용 초기 IR 기체가 전방위 AIM-9X를 쏜다(AGENTS.md 무장 고증 규칙 위반).
- **수정 지침:**
  - 불변 조건: 발사 조건(거리·각·`irLockOK`)과 쿨다운 유지.
  - 핵심 변경: `const irKey = (e.slot1 && WPN[e.slot1] && WPN[e.slot1].seek === 'IR') ? e.slot1 : 'aim9';` 조건에 `&& canSquadFireMissile(W, e, tgt, true)` 추가, `launch(W, e, irKey, tgt); markSquadMissileFired(W, e, tgt);`
- **사이드 이펙트 주의사항:** 같은 하드코딩이 범위 밖 시그니처 함수(ai.js:964, :1032, :1181, :1248)와 보스/무인기 경로(L4387, L4410, L4573)에 있다. 보스는 의도일 수 있으니 확인한다.

#### [심각도: MEDIUM] AIB-08 CAS 윙맨이 수동 귀환·재무장 후 `RTB` 명령에 고착돼 교전하지 않음
- **위치:** `public/game/ai.js` > `stepWingmanRtb` CAS `REARM` 완료 (L5889-5902) — `w.rtbState = null; w.gs = 'ROLL';`
- **검증:** 재현 (M3 W1 F6 → 재무장 완료·재이륙 후 `manualRtb=true`, `order='RTB'`, `assignWingTargets` 결과 `tgt=null status=RTB`. 20초 뒤에도 무표적, 같은 시점 W2는 SAM 교전 중)
- **발생 조건:** 미션 3에서 A-10C 윙맨에게 F6(개별 또는 전체)으로 귀환을 지시하고 재무장이 끝났을 때.
- **근본 원인:** 일반 전투기 경로(L5772-5773)는 완료 시 `manualRtb=false`, `order=null`로 되돌리지만 CAS 경로는 둘 다 그대로 둔다. `getWingmanOrder`가 계속 `RTB`를 돌려준다. 남은 `manualRtb=true` 때문에 이후 탄약 소진 자동 귀환도 F1~F4로 취소되고 AIB-02로 이어진다.
- **수정 지침:**
  - 불변 조건: 재무장·수리·재이륙 흐름 유지.
  - 핵심 변경: 완료 블록에 `if (w.manualRtb) { w.manualRtb = false; if (w.order === 'RTB') w.order = null; }`
- **사이드 이펙트 주의사항:** `toggleWingRtbOrder`(L6166-6180), `wingCommand`(L6195, L6212)의 `manualRtb` 판정.

#### [심각도: MEDIUM] AIB-09 적기 `e.jamT`가 한 번 재밍하면 영구히 0.5로 남아 EMCON 중에도 재머로 취급됨
- **위치:** `public/game/ai.js` > `aiEscort` EW 블록 (L4049, L4052, L4057) — `e.jamT = 0.5;` / `e.ewMode = 'EMCON'; e.ewActive = false;`
- **검증:** 재현 (ACE, 재밍 후 적기를 40 km로 이동해 10초 → `ewMode=EMCON ewActive=false jamT=0.5`)
- **발생 조건:** ACE 이상에서 EW 적기가 한 번 재밍한 뒤 거리 이탈(>34 km, <2.8 km), 사거리 밖 EMCON, 표적 전환(윙맨 표적이면 블록 자체를 건너뛰어 `ewActive`도 true로 남음).
- **근본 원인:** 적기의 `jamT`를 줄이는 코드가 없다(감소는 `stepPlayer`의 `core.js:2588` 플레이어 전용). 0으로 되돌리는 곳은 ARM 탐지 EMCON 두 분기(L4018, L4035)뿐이다. 소비처 `aa_missiles.js:460`(HOJ 수동 발사), `:503`, `sp_weapons.js:32`·`:91`·`:132`(AIR-ARM 방사원 판정)가 `(e.jamT || 0) > 0`을 재머로 본다.
- **수정 지침:**
  - 불변 조건: 재밍 중 매 틱 `jamT = 0.5` 갱신.
  - 핵심 변경: aiEscort 시작부에 `if (e.jamT > 0) { e.jamT = Math.max(0, e.jamT - dt); if (e.jamT <= 0) e.ewActive = false; }`. EMCON 두 분기(L4052, L4057)에도 `e.jamT = 0`.
- **사이드 이펙트 주의사항:** `aa_missiles.js:1669`는 `ewMode !== 'EMCON'`을 함께 검사하므로 영향 없음. 멀티 봇도 aiEscort를 거친다.

#### [심각도: MEDIUM] AIB-10 `pickEnemyAirTarget`(escort)가 적기마다 매 틱 모든 윙맨에 `hasLOS` 수행
- **위치:** `public/game/ai.js` > `pickEnemyAirTarget` (L3925, L3932) — `const losW = hasLOS(shooter.pos, w.pos); if (!losW) continue;`
- **검증:** 재현(측정) (M7 7개 편대 합류: 윙맨 25, 적기 약 5 → `hasLOS` 129~141회/틱, `pickEnemyAirTarget` 0.86~1.1 ms/틱, `stepWorld` 7.1~7.7 ms/틱(하네스). 윙맨 3기일 때는 0.16 ms)
- **발생 조건:** 윙맨이 많은 미션(M7 증원 7개 편대, M6.5 증원 15기)에서 적기 수에 비례.
- **근본 원인:** `aiEscort`(L3990)가 매 틱 호출하고, 48 km 안의 윙맨마다 위협·잉여 조건을 보기 전에 지형 LOS(최대 40샘플)를 먼저 계산한다. 레이더(`e.rtick` 0.1초)와 달리 주기 제한이 없다.
- **수정 지침:**
  - 불변 조건: 선택 결과(위협 윙맨 > 잉여 화력 윙맨 > 플레이어) 유지.
  - 핵심 변경: 루프에서 `wThreateningMe || wMuchCloser || (dw < bestSurplusD && angW < 55°)`일 때만 `hasLOS`를 계산한다. 추가로 `aiEscort`에서 `e.rtick` 주기(0.1초)에만 재선택하고 `e._pickTgt`(살아 있을 때만)를 재사용한다.
- **사이드 이펙트 주의사항:** 0.1초 캐시 시 표적 전환이 최대 6틱 늦어진다. `aiRadar(W, e, tgt)` 호출(L3992)과 같은 주기로 맞추면 자연스럽다.

### 보류 영역 (재분석 필요)
- `public/game/ai.js:6557-6620` | `beginMission55Transition`, `initMissionEnvironment`, `stepGround`, `saveCheckpoint` | M6 협곡의 `W.ground`(SAM 2·AAG 2·테스트 표적), `W.allies`, `W.bullets/bombs/agms/decoys`를 비우지 않고 `W.mission`만 6.5로 바꾼다. 협곡 대공망이 M6.5에서도 계속 동작할 수 있다. | `MISSION4_ACTIVE` 지형 플래그, 체크포인트 `resupplyOnLoad` 복원, 컷신 흐름이 얽혀 실제 사거리 도달 여부를 확정하지 못했다.
- `public/game/ai.js:3945-3974`, `:5379-5420` | `pickEnemyAirTarget('sam')`, `aiSam` | 표적 선택에 히스테리시스가 없어(`dw < dp*0.68`, `attackingMe`) 플레이어와 윙맨 사이를 0.1초마다 오가면 `g.lockT`가 계속 0으로 초기화돼 SAM이 발사하지 못할 수 있다. | 윙맨 대형 슬롯 거리, SAM 프로필별 락 시간, 윙맨 공격 배정(`assignWingTargets`)이 얽혀 실제 빈도를 측정하지 못했다.

### 의심(미확인)
- `ai.js:5624` `stepSamMissile` 끝의 `else if (P.alive)`: 표적(윙맨, 플레이어 ASM, 아군 SAM의 적기)이 죽어 `lost`가 된 SAM도 플레이어 근접신관 판정을 받는다(아군 함대공 SAM의 오인 피격 포함).
- `ai.js:3952` `pickEnemyAirTarget('sam')`이 시대 프로필 `minAGL` 대신 `SAM.minAGL`을 쓴다(`aiSam` L5379은 프로필 값). 락 불가 플레이어를 고르고 윙맨을 놓칠 수 있다.
- `ai.js:5320` `aiAag`의 `aaDisp = (tgt === P && ...)`에서 `P`는 선택된 표적이라, 플레이어 전용 산포 배율이 윙맨에게도 적용된다.
- `ai.js:4027-4029` `e._hojDetectRoll['arm_'+id]`와 `isEnemyRadarMissileDetected`의 `_hojDetectRoll[m.id]`는 정리되지 않는다(`aiDefense`는 `_lateNotchRoll`만 정리). 적기 수명 동안 누적되지만 상한이 작다.
- `ai.js:5039-5054` `teleportToBase`가 추격기를 `W.escorts`에서 제거하지만 `alive`는 true로 남는다. `P.irTgt` 등 플레이어 측 참조가 정리되는지 확인하지 못했다.

---

### ORD: public/game/sim/ag_missiles.js, sim/bombs.js, sim/sp_weapons.js, sim/surface_units.js, sim/damage.js, sim/heli_physics.js

#### [심각도: HIGH] ORD-01 AI 지상·해상 유닛이 재장전을 못 해 IFV·APC·SPAAG·이지스는 1발, MLRS는 12발 쏘고 영구 침묵
- **위치:** `public/game/sim/surface_units.js` > `stepSurfaceAiUnits` (L1316) — `u.surfGunCd = Math.max(0, (u.surfGunCd || 0) - dt);` / `fireSurfaceMainWeapon` (L867) — `if (!gun || P.surfGunCd > 0 || P.surfMagReloadT > 0) return false;`, (L823) `if (P.surfGunCd > 0 || P.surfRocketReloadT > 0) return false;`
- **검증:** 재현 (AI 유닛 1기 vs 고정 표적 1,500m, 60초): 지상 MBT 12발, 해상 전함 24발. 지상 IFV·APC·SPAAG, 해상 이지스는 각 1발 후 `surfMagReloadT`가 4.5/3.2/4.8/4.6에 고정. 지상 MLRS는 12발 후 `surfRocketReloadT` 16에 고정.
- **발생 조건:** 멀티 수도 공방전(CAPITAL_CONQUEST)에서 탄창(`magSize`)이나 로켓 발사대가 있는 AI 병과. 매 경기 첫 사격 직후부터.
- **근본 원인:** 재장전 타이머 감소와 탄 복구는 `stepSurfacePlayer`(L758-771)에만 있다. AI 루프는 `surfGunCd`·`surfInfantryCd`만 줄인다. AI 유닛 생성(`multiplayer.js:1546`)에 `surfMagLeft`가 없어 첫 발에서 `(P.surfMagLeft || 1) - 1` = 0(L943)이 되고 곧바로 재장전 상태로 들어간다. 이후 그 값은 줄지 않는다. MLRS는 L1385 `Math.max(1, u.surfRockets || 12)`가 0을 12로 다시 채우지만 L823의 `surfRocketReloadT > 0` 검사에서 막힌다.
- **수정 지침:**
  - 불변 조건: 플레이어 재장전 시간·콜아웃, MBT/전함처럼 탄창이 없는 병과의 사격 주기.
  - 핵심 변경: L758-771을 `tickSurfaceReload(W, u, spec, dt, isPlayer)`로 빼고 AI 루프 L1317 뒤에서도 호출한다(콜아웃은 `isPlayer`일 때만).
    ```
    if (u.surfMagLeft == null && spec.mainGun && spec.mainGun.magSize) u.surfMagLeft = spec.mainGun.magSize;
    tickSurfaceReload(W, u, spec, dt, false);
    // L1385: u.surfRockets = Math.max(1, u.surfRockets || 12);  →  삭제(재장전이 복구)
    ```
- **사이드 이펙트 주의사항:** 호스트 `host:world_sync`(mp-server.cjs:4884-4910)가 AI 유닛 상태의 원천이다. AI 대공 화력이 실제로 살아나 헬기·저공기 밸런스가 바뀐다. 플레이어 전용 메시지(`call`)가 AI에서 뜨지 않게 할 것.

#### [심각도: HIGH] ORD-02 지상 플레이어 포탄·로켓이 원격 플레이어·본진·호위함·방어시설에 피해를 주지 못함
- **위치:** `public/game/sim/surface_units.js` > `stepSurfaceProjectiles` 내부 `applyDmg` (L1284) — `hurt(W, e, dmgAmt, pr.ammoId || pr.kind, pr.owner, pr.pos);`
- **검증:** 재현: `MP_NET`을 스텁으로 두고 지상 플레이어 소유 포탄 2발을 원격 플레이어(`isRemotePlayer`)와 적 본진(`mpBaseTeam`)에 명중시키자 `sendHitClaim`·`sendBaseHit`가 0건이었다. 같은 표적에 `{ by: 'player' }` cred로 `hurt`를 부르면 각 1건 전송된다.
- **발생 조건:** 멀티 수도 공방전에서 지상·해상 플레이어의 주포, 로켓, SM-2 탄이 원격 인간 플레이어, 본진, 호위함(`mpEscortId`), 방어시설(`mpDefenseId`), 활주로·급유기에 명중할 때. 매번 발생.
- **근본 원인:** `hurt`의 5번째 인자는 `{ by, type }` 형태의 cred다(`core.js:2133`). 여기에 엔티티(`pr.owner`)를 넘기면 `cred.by === 'player'`가 거짓이 된다. cred가 있으니 `!cred` 폴백도 타지 않는다. 그래서 `core.js:2172-2230`의 MP 분기가 피해를 전송하지 않고 버린다. AI 공중기는 `applyAirSubsystemHit`가 `a.cred = P`(엔티티)를 저장하므로 격추 크레딧도 잃는다.
- **수정 지침:**
  - 불변 조건: 지상 유닛끼리의 피해 처리(L1273-1282)와 적 AI 탄이 로컬 플레이어에게 주는 피해.
  - 핵심 변경:
    ```
    const cr = pr.owner === W.player ? { by: 'player', type: 'gun' } : { by: 'ai', type: pr.kind };
    hurt(W, e, dmgAmt, pr.ammoId || pr.kind, cr, pr.pos, pr.vel);
    ```
- **사이드 이펙트 주의사항:** `hurt`의 역할군 배율(core.js:2137-2152)이 적용되기 시작한다. `surf_*` 키는 MULTIROLE 폴백이라 영향이 없다. 텔레메트리 `gunDmg`가 늘어난다. 하차 보병(`owner = sq`)은 `by: 'ai'`로 둔다.

#### [심각도: HIGH] ORD-03 로컬 AI 지상 유닛의 명중·보병 하차가 로컬 플레이어 명의로 서버에 전송되어 점수·격파 오지급
- **위치:** `public/game/sim/surface_units.js` > `applyDmg` (L1280-1281) — `if (pr.side === 0 && ... && W.isMultiplayer && e.id) { MP_NET.sendSurfaceHit(e.id, eff, ...)` / `deployApcInfantrySquad` (L1045-1047), AI 호출부 `stepSurfaceAiUnits` (L1350) — `deployApcInfantrySquad(W, u);`
- **검증:** 재현: 아군 AI MBT 소유 포탄 1발이 적 AI MBT에 맞으면 `sendSurfaceHit`가 1건 나간다. AI끼리 30초 교전하면 7건이 나간다. 적(side 1) AI APC가 L1350에서 하차하면 `sendDeployInfantry`가 1건 나간다.
- **발생 조건:** 수도 공방전에 AI 지상 유닛이 있으면 모든 클라이언트에서 계속 발생한다(`weapons.js:436-438`에 호스트 검사가 없다).
- **근본 원인:** 전송 조건이 `pr.side === 0`뿐이다. 그래서 아군 AI 유닛과 하차 보병의 탄도 로컬 플레이어가 쏜 것처럼 전송된다. 서버(`mp-server.cjs:4959-5000`)는 송신자에게 점수(피해×0.2, 격파 시 +120, kills+1)를 주고 `player:killed`를 방송한다. 클라이언트마다 같은 AI 교전을 각자 보내므로 피해도 인원수만큼 중복된다. AI APC 하차도 `sendDeployInfantry`를 보낸다. 송신자가 APC 병과면 서버(`mp-server.cjs:4918-4955`)가 +30점을 주고, 적 AI 위치여도 송신자 팀 보병 분대를 만든다. 비송신 경우에도 모든 AI APC 하차마다 로컬 HUD에 "보병 분대 하차 완료" 콜이 뜬다.
- **수정 지침:**
  - 불변 조건: 로컬 hp 감소(L1278-1279)는 유지한다. 호스트는 이 값을 world_sync로 보낸다.
  - 핵심 변경:
    ```
    if (pr.side === 0 && pr.owner === W.player && MP_NET && ... ) MP_NET.sendSurfaceHit(...);
    // deployApcInfantrySquad: const isMe = P === W.player;
    if (isMe && typeof call === 'function') call(...);  if (isMe && MP_NET && W.isMultiplayer) MP_NET.sendDeployInfantry(...);
    ```
- **사이드 이펙트 주의사항:** AI 대 AI 피해는 호스트 world_sync(multiplayer.js:2525-2532의 `lu.hp = su.hp`)로만 반영된다. 비호스트 클라이언트에서는 로컬 AI 교전 결과가 다음 동기화에서 덮어써진다.

#### [심각도: HIGH] ORD-04 `getEngineCount` 미정의로 3·4·6발 기체 7종이 쌍발로 동작
- **위치:** `public/game/sim/damage.js` > `getPlayerEngineCount` (L26) — `if (typeof getEngineCount === 'function') return Math.max(1, getEngineCount(P.ac, P));`
- **검증:** 재현: `typeof getEngineCount`는 'undefined'다. 4발기(b1b, tu160m2, b2a, ac130, h20), 6발기(bm335), 3발기(j36) 모두 `getPlayerEngineCount`가 2, 슬롯이 `L,R`, `subsys.eng1`이 없고, `resolveEngineSlotArg(P, 3)`이 null이다. 같은 기체에서 `getEngineCountAc`는 4/6/3을 반환한다.
- **발생 조건:** 위 7기로 출격하면 항상.
- **근본 원인:** 실제 함수는 `getEngineCountAc`(`data/profiles.js:1387`, `SUBSYS_SPEC.multiEngineCount` 참조)다. 가드가 항상 폴백으로 빠져 1발 또는 2발만 나온다. 그 결과 개별 엔진 부위 생성(L148-153), 피탄 엔진 선택(L575-580), Shift+3~6 연료 차단(`main.js:2272`), 추력 슬롯(`core.js:2772`), HUD(`render/ui.js:4408`, `:4433`)가 모두 쌍발로 동작한다.
- **수정 지침:**
  - 불변 조건: 단발·쌍발 결과(`isSingleEngineAc` 우선, ADF-11F 분리 시 1발).
  - 핵심 변경: `if (typeof getEngineCountAc === 'function') return Math.max(1, getEngineCountAc(P.ac, P));`
- **사이드 이펙트 주의사항:** 수정 후 다발기의 `engL/engR`는 `syncMultiEngineAggregates`(L82)가 덮어쓰는 집계값이 된다. 추력(core.js:2794)은 `eng1..N`을 읽는다. 그런데 SAM 파편 분기(L544-558)와 화재 대상은 `engL/engR`에만 피해를 준다. 그러면 다발기의 SAM 엔진 피해가 추력에 반영되지 않으므로 lx 기준으로 `engN`에 매핑해야 한다. `stepAircraftFires` L1365의 `getPlayerEngineCount(unit)`은 AI(unit.ac 없음)에서 계속 2를 반환한다.

#### [심각도: HIGH] ORD-05 `getAircraftRole` 미정의로 헬기 [X] 전술 행동 전체와 SEAD 엄호 효과가 꺼짐
- **위치:** `public/game/sim/heli_physics.js` > `triggerHeliTacticalAction` (L820) — `const role = (typeof getAircraftRole === 'function') ? getAircraftRole(P.ac.key) : '';` / `getHeliRadarClutterFactor` (L764)
- **검증:** 재현: `typeof getAircraftRole`는 'undefined'다. uh60m과 ah64e로 `triggerHeliTacticalAction`을 부르면 둘 다 false를 반환하고 FARP·레이저 마크가 생기지 않는다. `getAircraftRoleClass(k).id`는 ah64e/ka52/z10me에서 ATTACK_HELI, uh60m/mi8amtsh/z20에서 TRANSPORT_HELI를 반환한다.
- **발생 조건:** 헬기에서 X 또는 Shift+X를 누를 때마다(`main.js:2389`). 아군 SEAD_EW기가 25km 안에서 엄호할 때마다.
- **근본 원인:** role이 빈 문자열이라 모든 분기를 건너뛰고 아무 메시지 없이 false가 된다. 그래서 공병 활주로 복구, FARP 투하, EW 비콘, 버디 레이징이 모두 동작하지 않는다. 버디 레이징의 +20%(`ag_missiles.js:132`, `bombs.js:450`, `:1069`)와 EW 비콘의 SAM 지연(`ai.js:5401`)도 마찬가지다. 클러터 함수의 SEAD 엄호 -20%(`sensors.js:304`에서 호출)도 적용되지 않는다.
- **수정 지침:**
  - 불변 조건: 역할 문자열 값('TRANSPORT_HELI', 'ATTACK_HELI', 'SEAD_EW').
  - 핵심 변경(두 곳): `const role = (typeof getAircraftRoleClass === 'function' && key) ? getAircraftRoleClass(key).id : '';`
- **사이드 이펙트 주의사항:** 싱글에서 `W.localFarp`는 렌더(hud.js:1099, world.js:1312)에만 쓰인다. 재보급 판정은 MP(multiplayer.js:3195)에만 있다. 같은 이름 호출 `render/hud.js:4009`, `multiplayer.js:3138`(타 담당)도 함께 바꿔야 HUD와 일치한다.

#### [심각도: HIGH] ORD-06 MP 같은 기체 재출격 시 엔진 소화·연료차단·폭발·열손상 상태와 MW-1 살포가 그대로 남음
- **위치:** `public/game/multiplayer.js` 리스폰 처리 (L2722-2757) — `P.subsys = null;` 이후 엔진 상태 미초기화 / `public/game/sim/damage.js` > `initSubsystems` (L113)는 `P.subsys`만 만든다.
- **검증:** 코드확인 (makePlayer 재생성 조건 L2696, 리스폰 본문 L2722-2757, 추력 판정 core.js:2796을 모두 읽음)
- **발생 조건:** MP에서 기체·프리셋을 바꾸지 않고 재출격하는 경우. 격추 전에 Shift+F 소화, Shift+숫자 연료 차단, 재시동 폭발 또는 열손상 후유증이 있었으면 발생한다.
- **근본 원인:** 엔진 상태는 P 직속 필드다(damage.js:1090-1091, :1156-1158, :1228-1233). 리스폰은 subsys만 새로 만든다. 그래서 `core.js:2796 cutS = engFuelCut || engExtinguished || engExploded`가 해당 엔진 추력을 계속 0으로 둔다. `engThermalDmg`는 추력 감소와 AB 봉인을 남긴다. MW-1 살포 중 격추되면 `P.mw1Active`(bombs.js:123)가 남아, 재출격 위치에서 남은 웨이브를 뿌린다(`stepMw1Dispenser`는 alive만 검사).
- **수정 지침:**
  - 불변 조건: 리스폰 HP·무장·위치 처리, ADF-11F 분리 복구(core.js:1543-1551) 필드 목록.
  - 핵심 변경: damage.js에 `resetPlayerEngineState(P)`를 추가한다. 본문은 L164-174 슬롯 루프에 engVibAmp, fireFuelBurnLbPerSec, lastEngRestartOutcome 초기화와 `P.mw1Active = null`을 더한 것이다. 리스폰 L2728 `initSubsystems(P)` 직후에 호출한다.
- **사이드 이펙트 주의사항:** brief의 미정의 `resetAirSubsystems`(multiplayer.js:3212, 타 담당)의 실제 대상 후보다(`repairAllSubsystemsExceptCockpit`도 이 필드를 초기화한다). CCRP 무장 상태(`P.ccrp.armed`)도 함께 해제할지 결정해야 한다.

#### [심각도: MEDIUM] ORD-07 CCRP 해를 무장 여부와 무관하게 매 틱 적분해 고고도에서 틱당 약 1.7ms 소모
- **위치:** `public/game/sim/bombs.js` > `stepCcrpAutoRelease` (L347) — `const sol = computeCcrpSolution(p);` → `computeCcrpSolution` (L277) — `bombImpact(p.bombType, s.pos, s.vel, 1 / 30, 90)`
- **검증:** 재현: B-1B, 고도 9,000m, 250m/s, mk84, 지도 핀 30km 조건에서 호출당 1.68ms가 걸린다. TOF가 43.7초라 약 1,310스텝을 돌고 스텝마다 `terrainH`를 2회 부른다. 이 계산이 60Hz로 매 틱 돈다.
- **발생 조건:** CCRP 기체 4종(B-1B·Tu-22M3·Su-24M·Su-34)이 폭탄을 싣고 지도 핀(`kh29Pt`, 순항미사일 등과 공용)을 찍은 상태. CCRP 무장이나 폭탄 선택 여부와 무관하다. 폭탄을 선택하면 `render/world.js:4294`의 `ccipPoint`가 프레임마다 같은 적분을 한 번 더 한다.
- **근본 원인:** 해제 판정(L350) 전에 해를 무조건 구한다. 비용은 낙하 시간에 비례한다.
- **수정 지침:**
  - 불변 조건: 무장 시 투하 타이밍, HUD CCRP 표시(world.js:4329는 `c.sol`이 없으면 직접 계산한다).
  - 핵심 변경:
    ```
    c.solT = (c.solT || 0) - dt;
    if (!c.armed && c.solT > 0) return;          // 비무장: 0.1초 간격
    c.solT = 0.1; const sol = computeCcrpSolution(p); c.sol = sol;
    ```
- **사이드 이펙트 주의사항:** 무장 중에는 매 틱 계산을 유지해야 연발 간격(L398-403)이 맞는다. `c.dropCd` 감소(L346)는 스로틀 앞에 둔다.

#### [심각도: MEDIUM] ORD-08 헬기 경착륙 피해가 다음 피탄·화재 틱에 사라짐
- **위치:** `public/game/sim/heli_physics.js` > `stepHelicopterPlayer` (L677) — `p.hp = Math.max(1, p.hp - hardDmg);`
- **검증:** 재현: AH-64E가 14m/s로 접지하면 HP가 235에서 212로 줄었다. 이어 7.62mm 1 피해로 `hurt`를 부르자 HP가 235로 돌아왔다.
- **발생 조건:** 침하율 10.5~17.5m/s 경착륙 뒤 피탄 1회 또는 화재 1틱.
- **근본 원인:** 헬기 HP는 피탄·화재 때마다 부위 비율로 다시 계산된다(damage.js:470 `P.hp = ac.hp * coreRem`, :1442). 경착륙은 부위 피해 없이 `P.hp`만 깎으므로 재계산에서 사라진다.
- **수정 지침:**
  - 불변 조건: 경착륙 피해량 공식, god/arenaGod 면제.
  - 핵심 변경: `addSubsysDmg(W, p, 'fuselage', hardDmg); const s = p.subsys; p.hp = Math.max(1, Math.round(p.ac.hp * Math.min(1 - s.fuselage.ratio, 1 - s.cockpit.ratio)));`
- **사이드 이펙트 주의사항:** fuselage가 dead가 되면 사망 처리를 해야 한다. 지금 사망 판정은 `applyHeliSubsystemHit`(damage.js:472-481)에만 있다. 치명 분기 L672의 `killPlayer`는 1차 문서 C4 항목이므로 `killAc`로 바꿀 때 함께 맞춘다.

#### [심각도: MEDIUM] ORD-09 MP 해상전 헬기가 함선 갑판을 인식하지 못해 해수면으로 떨어짐
- **위치:** `public/game/sim/heli_physics.js` > `getHeliDeckHeight` (L297-314) — `if (W && (W.mission === 4 || W.mission === 5.5 || W.mission === 8)) {`
- **검증:** 재현: MP 해상 리스폰이 쓰는 미션 3 월드(multiplayer.js:2697 `respawnMission`)에서 리스폰 코드(L2740-2747)와 같은 방식으로 갑판 높이 11.5m(구축함)와 16m(항모)에 착지 상태로 두고 4초를 돌렸다. 두 경우 모두 y=2.8(해수면+기어)까지 떨어져 그 자리에 착지했다.
- **발생 조건:** MP 해상 공방전에서 헬기가 출격하거나 재출격할 때마다(multiplayer.js:1393, :2740).
- **근본 원인:** 갑판 높이를 싱글 미션 4/5.5/8의 고정 좌표로만 판정한다. MP의 항모(`mpBaseTeam` CVN)나 헬기 갑판 구축함(`isHeliSpawnDeck`)이 없어서, 첫 틱에 `pos > newGy + 0.6`이 되어 `onGround = false`로 낙하한다. 콜렉티브가 낮으면 16m 낙하 침하율이 경착륙 기준 10.5m/s에 가까워진다.
- **수정 지침:**
  - 불변 조건: 싱글 미션 갑판·활주로 판정.
  - 핵심 변경: `if (W.isMultiplayer && W.mpConquestIsNaval)`이면 `W.ground`의 아군 `kind === 'ship'`(반경 `radius`)과 `W.mpSurfaceUnits`의 `isHeliSpawnDeck` 위치를 같은 박스 방식으로 검사해 `deckH = Math.max(deckH, 16 또는 11.5)`로 둔다.
- **사이드 이펙트 주의사항:** 리스폰 deckY 상수(multiplayer.js:2741의 16, 11.5)와 일치시키고, 갑판 재보급(multiplayer.js:3195-3200)의 agl 계산도 맞춘다.

#### [심각도: MEDIUM] ORD-10 화재 유발 텔레메트리가 항상 0이라 MP '방화광' 칭호를 받을 수 없음
- **위치:** `public/game/sim/core.js` > `hurt` (L2346, L2356) — `fires: Array.isArray(a.subsys.fires) ? a.subsys.fires.length : 0` (배정 밖 파일이지만 원인은 damage.js의 fires 형식)
- **검증:** 코드확인. `subsys.fires`는 damage.js에서 항상 객체다(L141, L698 `fires: {}`, `ensureSubsysFires` L1005, `igniteAircraftPart`의 `fires[pk] = {...}`).
- **발생 조건:** MP에서 적기에 화재를 일으킬 때마다.
- **근본 원인:** `Array.isArray`가 항상 거짓이라 전후 값이 모두 0이다. 그래서 `fireCaused`가 기록되지 않고, `multiplayer.js:4546`의 `firesCaused`가 0으로 남는다. 경기 종료 '방화광'(pyro) 칭호(multiplayer.js:4776, `min: 1`)는 수여될 수 없다.
- **수정 지침:**
  - 불변 조건: 나머지 부위 파괴 텔레메트리.
  - 핵심 변경: 두 곳 모두 `(typeof getActiveFireParts === 'function') ? getActiveFireParts(a).length : 0` (damage.js:1022)
- **사이드 이펙트 주의사항:** 서버 상한 `n(msg.firesCaused, 999)`(mp-server.cjs:5351).

#### [심각도: MEDIUM] ORD-11 YJ-21이 자기 사양을 무시하고 Kh-47M2 상수로 비행
- **위치:** `public/game/sim/ag_missiles.js` > `stepKh47Missile` (L725-808) — `if (a.pos[1] >= KH47.cruiseAlt) {`, `if (a.t > KH47.life) {`
- **검증:** 코드확인. `fireKh47`은 `spec: S`에 `kh47Spec`(core.js:114)이 고른 YJ21을 저장한다. 그런데 비행 함수는 `a.spec`을 읽지 않고 KH47 상수만 쓴다(speed 2700, accel 600, turn 60, cruiseAlt 30000, diveDist 22000, life 180). YJ21 정의(data/core.js:1010-1013)는 speed 2850, speedLow 1650, accel 680, turn 62, cruiseAlt 20500, diveDist 21000, life 220이다.
- **발생 조건:** H-20, H-6K 또는 `hasYj21` 기체로 YJ-21을 발사할 때마다.
- **근본 원인:** 상수가 하드코딩되어 있다. 빗나감 메시지(L722)도 YJ-21에 대해 'Kh-47M2'를 출력한다.
- **수정 지침:**
  - 불변 조건: Kh-47M2의 비행 궤적과 값.
  - 핵심 변경: 함수 첫 줄에 `const S = a.spec || KH47;`를 두고 `KH47.x`를 `(S.x != null ? S.x : KH47.x)`로 바꾼다(cruiseAlt, diveDist, speed, speedLow, accel, turn, life, spiral*). L722는 `S.name`을 쓴다.
- **사이드 이펙트 주의사항:** YJ-21의 수명이 180초에서 220초로, 순항 고도가 30km에서 20.5km로 바뀌어 탄착 시간과 요격 노출이 달라진다.

#### [심각도: MEDIUM] ORD-12 대함미사일 발사 롤 임펄스가 실제 소모 파일런 반대쪽에 걸림
- **위치:** `public/game/sim/ag_missiles.js` > `fireAshm` (L872) — `applyStoreReleaseRollImpulse(P, S.lb || ASHM.lb, (P.bombSide = -(P.bombSide || 1)), 0.65);`
- **검증:** 코드확인 (L830 `sideAs`, `consumePylonStore` core.js:217-247)
- **발생 조건:** 대함미사일을 발사할 때마다.
- **근본 원인:** L830에서 이미 뒤집은 `bombSide`를 다시 뒤집어 넘긴다. 대칭 상태에서 `consumePylonStore`는 `sideAs` 쪽을 소모하므로, 롤 임펄스는 실제 분리된 쪽과 반대로 걸린다. 또 `bombSide`가 매 발사 원위치로 돌아와 좌우 교대 선호가 사라진다. 내부 무장창(`relAs.zone === 'internal'`)에서도 임펄스를 준다. 다른 무장은 external만 검사한다(L499 `fireKh69` 참고).
- **수정 지침:**
  - 불변 조건: 임펄스 크기(lb), 기타 무장의 bombSide 교대.
  - 핵심 변경:
    ```
    const impS = relAs ? (relAs.arm < 0 ? -1 : relAs.arm > 0 ? 1 : sideAs) : sideAs;
    if (typeof applyStoreReleaseRollImpulse === 'function' && (!relAs || relAs.zone === 'external'))
      applyStoreReleaseRollImpulse(P, S.lb || ASHM.lb, impS, relAs ? Math.abs(relAs.arm) : 0.65);
    ```
- **사이드 이펙트 주의사항:** 발사 직후 롤 방향이 지금과 반대가 되어 체감이 달라진다. T3 훈련 강제 이동 분기(L846-871)는 영향이 없다.

### 보류 영역 (재분석 필요)
- `public/game/sim/surface_units.js:1272-1279` | `stepSurfaceProjectiles`의 `applyDmg`, `stepSurfaceAiUnits`, multiplayer 사망·리스폰 처리 | 적 AI 탄이 로컬 지상 플레이어(`W.player.isSurface`)에 맞으면 hp를 직접 깎고 `e.alive = false`만 설정한다. `killAc`도 서버 통지도 없다. 서버 `surface:hit`(mp-server.cjs:4959)는 AI 유닛(`c.surfaceUnits`)만 다루므로 사람 지상 플레이어의 사망·리스폰 흐름이 어긋날 수 있다 | 호스트 world_sync, 서버 사망 이벤트, 클라이언트 리스폰 UI가 얽혀 있음
- `public/game/sim/sp_weapons.js:1431-1445` | `stepWingmenWithUav45Autonomy`, `ai.js` `stepWingmen`/`aiWingman` | `W.wingmen`을 필터 배열로 잠시 바꿔 `stepWingmen`을 돌린 뒤 원래 배열로 되돌린다. 그 사이 `W.wingmen.push`·재할당이 있으면 추가분이 사라지고, 예외가 나면 UAV·원격 아군이 목록에서 빠진 채 남는다 | `aiWingman` 내부 경로 전체를 확인해야 함
- `public/game/sim/heli_physics.js:297-314`, 미션 4/8 항모 | `getHeliDeckHeight`, 항모 이동 로직 | 갑판에 착륙한 헬기가 이동하는 항모를 따라가지 않아 갑판 박스를 벗어나면 해면으로 떨어질 수 있음 | `W.carrier` 이동 여부와 고정익 착함 보정 코드 확인 필요
- `public/game/sim/damage.js:1436-1455`, `core.js:2230-2252` | `stepAircraftFires`(플레이어), `hurt` 서버 권위 분기 | MP에서 서버 피해로 콕핏이나 동체가 dead가 되면 `_mpSubsysNoKill`이 즉사를 막는다. 하지만 화재가 붙어 있으면 다음 틱에 `stepAircraftFires`가 로컬 `killAc`를 불러 서버 HP와 엇갈릴 수 있음 | `killAc`의 MP 송신(core.js:1661)과 서버 HP 동기화가 얽힘

### 의심(미확인)
- `ag_missiles.js:645` `stepKh69Missile` hitPool이 `W.ground`의 아군을 거르지 않는다. MP에서 아군 함선·기지 근처를 지나는 경로면 조기 폭발할 수 있다(ASHM은 L892에서 MP 아군을 거른다).
- `sp_weapons.js:247` ARM 지면 충돌 분기는 피해 없이 소멸한다. 표적 직전 능선에 충돌하면 무피해일 수 있다.
- `bombs.js:432` `bombExplode`의 `const B = BOMB[b.type]`에 폴백이 없다. 현재 W.bombs 타입은 모두 BOMB에 있지만(하네스로 확인), 새 타입이 들어오면 `B.radius` TypeError로 `stepWorld`가 중단된다.
- `surface_units.js:1243` `checkTargets`의 `e.side ?? 1` 기본값 때문에 side가 없는 아군 W.ground 엔티티(MP CVN 등)를 적으로 취급할 수 있다.
- `sp_weapons.js:212` AARGM 좌표 표적 도달 판정이 스윕 없이 `V.dist(a.pos, a.lastKnownPos) <= S.radius`다. 고속에서 지나쳐 지면 충돌(무피해)로 끝날 수 있다.

---

### HUD: public/game/render/hud.js

검증 환경: `%TEMP%\audit2\_h.cjs` 하네스에 fillText·save/restore·drawChamferBox를 기록하는 Proxy ctx를 붙여 `renderFrame`을 직접 호출했다. 전 기체 141종(SP M1, wsel 1~7, 지도), 미션 16종 × 3기체, 훈련 11코스, MP TDM/FFA/DOMINATION/CONQUEST(빈 팀·최소 conquest·사망·AWACS 지도), 지상 유닛 8종을 돌렸다. 예외 0건, save/restore 불균형 0건이었다. NaN 텍스트는 이미 보고된 Tornado(C1)에서만 나왔다.

#### [심각도: HIGH] HUD-01 멀티 매치 패널이 전술 경고 배너(MISSILE ALERT·PULL UP·STALL·SAM LOCK)를 덮음
- **위치:** `public/game/render/hud.js` > `drawHud` (L4096, L4136, L4141): `W._hudTopY = drawBossStatusBar(ctx, W) || 72;` … `drawTacticalWarnings(ctx, W, P);` … `drawMpMatchHud(ctx, W, P);`. `drawTacticalWarnings` (L2931): `const baseY = W._hudTopY || 72;`. `drawMpMatchHud` (L3175): `by = 40`(bh 66). (L3656): `by = 44, … bh = mode === 'DOMINATION' ? 54 : 38`
- **검증:** 재현. 그리기 순서를 기록했다. 경고 박스 y=72..96을 나중에 그린 CONQUEST 패널(y=40..106, 불투명도 0.88)과 DOMINATION 패널(y=44..98, 0.86)이 완전히 덮었다. TDM에서는 경고 박스 위쪽 10px가 겹쳤다. SP에서는 겹침이 없었다.
- **발생 조건:** 멀티 CAPITAL_CONQUEST·DOMINATION(완전히 가림)과 TDM(일부 가림)에서 경고가 뜨는 모든 경우.
- **근본 원인:** 경고 위치는 보스 바가 없을 때의 커서 값 72로 정해진다. MP 패널은 그 뒤에 그려진 다음에야 `W._hudTopY`를 올린다(L3299, L3693). 커서 갱신과 그리기 순서가 반대로 되어 있다(L4093 주석의 "겹침 원천 차단" 의도와 어긋남).
- **수정 지침:**
  - 불변 조건: SP 레이아웃, 경고 우선순위와 점멸, SP에서 drawMpMatchHud를 부르지 않는 동작은 유지한다.
  - 핵심 변경:
    ```
      W._hudTopY = drawBossStatusBar(ctx, W) || 72;
    + if (W.isMultiplayer) drawMpMatchHud(ctx, W, P);   // 커서를 먼저 올림
      ...
      drawTacticalWarnings(ctx, W, P);
    - if (W.isMultiplayer) { drawMpMatchHud(ctx, W, P); }
    ```
- **사이드 이펙트 주의사항:** drawMpMatchHud 끝부분(킬피드·리스폰 박스·TAB 스코어보드, L3716~3799)이 경고·메시지·레이더보다 먼저 그려지게 된다. 스코어보드 위에 경고가 겹치는 것이 문제라면 이 부분은 원래 위치에 남기고 분리한다. VIFF 배너(L4126)는 올라간 커서를 따라 패널 아래로 내려간다(의도와 일치). 지상 유닛 분기 `renderFrame` L5960은 별도 호출이라 영향이 없다.

#### [심각도: HIGH] HUD-02 HOJ·EW 모드·아군 재밍·ACLS·구름/멀티패스 배너가 Conquest 분기 안에만 있어 SP·TDM·FFA·DOMINATION에서 표시되지 않음
- **위치:** `drawMpMatchHud` (L3163) `if (mode === 'CAPITAL_CONQUEST' && m.conquest) {` 안의 L3335~3405. 예: (L3337) `if (P.alive && W.playerHojThreat) {`, (L3375) `if (P.alive && !W.isMultiplayer && !P.onGround && typeof getAutoLandTarget === 'function') {`
- **검증:** 재현. SP f18을 활주로 근처에 두고 `P.autoLand=true`, `_cloudCover=0.9`, `_multipathActive=true`, `playerHojThreat=true`로 설정했다(getAutoLandTarget은 '아군 기지 활주로' 반환). 이 상태에서 renderFrame 텍스트에 ACLS·CLOUD COVER·MULTIPATH·HOJ가 모두 없었다. ea18g로 CLOUD·HOJ·`EW: SPOT`를 확인하면 SP·TDM·DOMINATION에서 모두 false, CAPITAL_CONQUEST에서만 true였다.
- **발생 조건:** Conquest를 제외한 모든 모드. ACLS 배너는 `!W.isMultiplayer` 조건이 MP 전용 분기 안에 있어서 어느 모드에서도 그려지지 않는다(죽은 코드).
- **근본 원인:** 모드 공통 배너 블록이 Conquest 전용 if 블록 안에 들어가 있다. drawMpMatchHud는 `W.isMultiplayer`일 때만 호출된다(L4140). 반면 sim은 SP에서도 값을 채운다: sensors.js:1338-1345(`_ewAllyInterfere`/`_cloudCover`/`_multipathActive`), aa_missiles.js:1849(`playerHojThreat`), sensors.js:1374(`toggleJam`의 `ewMode`), core.js:3744-3758(ACLS). HOJ 배너에는 SP용 문구 분기까지 있다(L3343).
- **수정 지침:**
  - 불변 조건: Conquest에서 지금 보이는 내용, ACLS의 SP 전용 조건, 배너 문구는 유지한다.
  - 핵심 변경:
    ```
    // L3335~3405 블록을 그대로 잘라 함수로 만든다
    function drawEwEnvBanners(ctx, W, P) { /* 기존 블록 */ }
    // drawHud: drawTacticalWarnings(ctx, W, P); 다음 줄
    + drawEwEnvBanners(ctx, W, P);
    ```
- **사이드 이펙트 주의사항:** 배너 y가 `Math.max(82, VH*0.145)`, `VH*0.785`, `Math.max(112, VH*0.182)`로 고정이라 SP에서 경고 스택(L2931~)과 겹칠 수 있다. 기준을 `W._hudTopY`로 바꾸기를 권장한다. 지상 유닛 분기(renderFrame L5959-5960)는 drawHud를 거치지 않으므로, 거기서도 표시하려면 같은 함수를 호출해야 한다. HOJ 경보음(sfx.js:330)은 지금도 동작하며 이 수정과 무관하다.

#### [심각도: MEDIUM] HUD-03 STALL WARNING 임계각이 실제 양력 붕괴각보다 낮아 함재기 착함 접근·TFR 비행 중 오경보
- **위치:** `drawTacticalWarnings` (L2881) `const effStallRad = swingAero(P).aStall + ((P.flapDStall || 0)) + (…stallBonusDeg…) * D2R;`. `drawFlightTapes` (L1771) `const aoaStall = swingAero(P).aStall * R2D;`. 비교 기준은 `sim/core.js` > `clOf` (L2465-2470) `const effStall = Math.max(8 * D2R, aero.aStall + flapStall + tfrStallBonus + wingStallBonus + gen6StallBonus + carrierStallBonus);`
- **검증:** 재현. AoA를 HUD 임계각+1°로 두고 clOf를 ±0.5°에서 비교했다. CL이 계속 증가하는 실속 전 구간인데도 HUD가 "STALL WARNING"을 띄웠다. 대상: f18·f35c·su33의 함재 접근(`carrierApproachActive=true`, 예 f18 3.246→3.293→3.339), f15ex·su24의 TFR ON.
- **발생 조건:** 함재기가 기어를 내리고 220kt 이하로 접근할 때(+4°), TFR ON(+5.5°), aStall이 8° 미만인 기체.
- **근본 원인:** HUD가 sim과 같은 실속각을 따로 계산하면서 TFR 보너스, 함재 접근 보너스, 8° 하한을 빠뜨렸다. AoA 숫자 색(L1771-1777)은 플랩·주익 보너스까지 빠져 더 일찍 빨갛게 된다.
- **수정 지침:**
  - 불변 조건: clOf의 양력 계산 결과는 바뀌지 않아야 한다.
  - 핵심 변경:
    ```
    // sim/core.js: clOf의 effStall 식을 effStallAngle(p, aero)로 추출 (함재 보너스는 p.carrierApproachActive로 판정)
    - const effStallRad = swingAero(P).aStall + ((P.flapDStall || 0)) + (...) * D2R;
    + const effStallRad = effStallAngle(P, swingAero(P));
    - const aoaStall = swingAero(P).aStall * R2D;
    + const aoaStall = effStallAngle(P, swingAero(P)) * R2D;
    ```
- **사이드 이펙트 주의사항:** clOf가 `p.carrierApproachActive`를 설정하는 순서(core.js:2460)를 유지한다. core.js:2757 `baseStallDrag`와 systems.js:3900 `effStallDeg`도 각자 다르게 계산하므로 일관성을 함께 검토한다.

#### [심각도: MEDIUM] HUD-04 헬기 [X] 전술 행동 안내가 항상 비어 있음 (`getAircraftRole` 미정의)
- **위치:** `drawHud` 헬기 블록 (L4009) `const roleH = (typeof getAircraftRole === 'function') ? getAircraftRole(P.ac.key) : '';`, 이어지는 분기 L4061/L4066
- **검증:** 코드확인. `getAircraftRole`은 전역에 정의돼 있지 않다(브리프 목록과 같고, hud.js 전체 식별자를 런타임에서 typeof로 검사했을 때 실제 미정의 함수는 이것 하나였다). 실제로 존재하는 `getAircraftRoleClass(acOrKey)`(data/profiles.js:231)는 `{ id: 'TRANSPORT_HELI' | 'ATTACK_HELI', … }`를 돌려준다(profiles.js:61-62, :213-218).
- **발생 조건:** 헬기 6종(ah64e, ka52, z10me, uh60m, mi8amtsh, z20)이 비행하는 동안 항상.
- **근본 원인:** 존재하지 않는 함수 이름을 써서 폴백 `''`이 TRANSPORT/ATTACK 두 분기를 모두 건너뛴다. 공병 복구, FARP·EW 비콘, 버디 레이징 안내가 한 번도 표시되지 않는다.
- **수정 지침:**
  - 불변 조건: 헬기가 아닌 기체에는 영향이 없어야 한다.
  - 핵심 변경:
    ```
    - const roleH = (typeof getAircraftRole === 'function') ? getAircraftRole(P.ac.key) : '';
    + const roleH = (typeof getAircraftRoleClass === 'function') ? getAircraftRoleClass(P.ac.key).id : '';
    ```
- **사이드 이펙트 주의사항:** 같은 원인이 heli_physics.js:764/:820(실제 [X] 동작)과 multiplayer.js:3138에도 있다. HUD만 고치면 안내 문구는 뜨지만 [X] 동작은 여전히 꺼진 상태일 수 있으므로 함께 고친다.

#### [심각도: MEDIUM] HUD-05 레일건 경보 플래그를 렌더 함수가 계산해 컷신·지상 유닛·기지 대공 화면에서 갱신이 멈춤
- **위치:** `drawTacticalWarnings` (L2861-2876) `W.railgunWarn = railgunWarn;`. 값을 읽는 곳은 `main.js` > `stepRwrAudio` (L1142) `if (W.railgunWarn || W.tlsWarn || W.subRailWarn) {`. 갱신을 건너뛰는 경로는 `renderFrame` (L5955) `if (W.cutscene) { drawCutsceneOverlay(ctx, W); return; }`와 기지 대공·지상 분기(L5956-5961).
- **검증:** 코드확인. `W.railgunWarn`에 값을 넣는 곳은 public/game 전체에서 hud.js:2876 하나뿐이다. stepRwrAudio는 컷신 중에도 돈다(main.js:3185, 컷신 가드 없음. 가드는 `!alive || W.over`뿐).
- **발생 조건:** X-40(ai.js:6721 `e.rg`)이 레일건으로 플레이어를 조준하던 프레임 직후 M6.5 증원 컷신(ai.js:6752 `startSquadReinforceCutscene`)이 시작되면 컷신 내내 true로 고정되고 'boss_sweep' 사이렌이 반복된다. 반대로 MP 지상 유닛이나 기지 대공 화면에서는 값이 갱신되지 않아 경보가 빠진다.
- **근본 원인:** sim과 오디오가 쓰는 상태를 drawHud 경로에서만 갱신한다.
- **수정 지침:**
  - 불변 조건: 경보 판정 기준(레일건 사거리·warnConeR)은 유지한다.
  - 핵심 변경:
    ```
    // hud.js L2861-2875 루프를 calcRailgunWarn(W, P)로 추출
    // sim/weapons.js stepWorld, L386 `W.playerHojThreat = false;` 옆
    + W.railgunWarn = calcRailgunWarn(W, W.player);
    // drawTacticalWarnings: 루프와 대입을 지우고
    + const railgunWarn = !!W.railgunWarn;
    ```
- **사이드 이펙트 주의사항:** main.js:1142의 오디오 우선순위. 레일건 `aimDir` 갱신 시점이 프레임 기준에서 틱 기준으로 바뀐다. 비용은 escorts 1회 순회로 같다.

#### [심각도: MEDIUM] HUD-06 MP 지상·해상 유닛이 격파되면 리스폰 대기 중 전투기 HUD가 그려짐
- **위치:** `renderFrame` (L5958) `} else if (W.player && W.player.isSurface && W.player.alive && typeof drawSurfaceHud === 'function') {`에서 조건이 거짓이면 else 분기 `drawHud(ctx, W, view);`로 간다.
- **검증:** 재현. `initSurfacePlayer`(MBT·SPAAG·MLRS·APC, 육상·해상 8종) 후 `alive=false`로 renderFrame을 호출했다. 생존 시 19~23개이던 텍스트가 78개로 늘고 'RADAR RWS', 'SPD kt (OPT 430)', 'MACH 0.00', 'THR 0%', 'FUEL', 'WEAPONS BAY // LOADOUT' 등 항공기 HUD가 출력됐다.
- **발생 조건:** SURFACE 병과로 출격해 격파된 뒤 리스폰될 때까지.
- **근본 원인:** 분기 조건에 alive가 들어 있어 사망하면 일반 항공기 HUD로 떨어진다. initSurfacePlayer는 기존 P를 재활용하므로 radar·st·ac(fcsG 등)가 남아 있어, 예외 없이 엉뚱한 HUD가 그려진다.
- **수정 지침:**
  - 불변 조건: 생존 시 지상 HUD와 리스폰 박스·킬피드 표시는 유지한다.
  - 핵심 변경:
    ```
    - } else if (W.player && W.player.isSurface && W.player.alive && typeof drawSurfaceHud === 'function') {
    -   drawSurfaceHud(ctx, W, W.player);
    + } else if (W.player && W.player.isSurface) {
    +   if (W.player.alive && typeof drawSurfaceHud === 'function') drawSurfaceHud(ctx, W, W.player);
        drawMpMatchHud(ctx, W, W.player);
    ```
- **사이드 이펙트 주의사항:** 항공기로 리스폰하면 multiplayer.js:2687-2699에서 `curAcKey`가 'surf_*'라 makePlayer로 P를 다시 만들므로 isSurface가 남지 않는다(확인함). 리스폰 DOM 오버레이(multiplayer.js:2422)가 캔버스를 얼마나 가리는지에 따라 체감 정도가 다르다.

### 보류 영역 (재분석 필요)
- `render/hud.js:752-781, 1455-1511, 1513-1565` + `render/world.js:3852-3882` | drawMissileCam / drawLantirnPip / drawKh29Pip / txtHudMarker | PIP 함수들이 CAM·VW·VH·FOCAL 전역을 try/finally 없이 바꿔 쓴다. PIP 안의 drawTgtMarkers는 PIP 로컬 좌표로 본 화면과 같은 `_hudLabelBoxes`에 라벨을 등록해, 라벨 회피가 다른 좌표계 기준으로 동작할 수 있다 | world.js 라벨 회피, renderFrame 그리기 순서, PIP 세 함수가 얽혀 있다
- `render/hud.js:3947, 4043, 5600-5620` | drawHud(정찰·헬기 상단 배지), drawMpLogisticsAndAwacsHud | 정찰·헬기 배지는 직전 프레임의 최종 `_hudTopY`(메시지 토스트 포함)를 쓴다. 급유·활주로 재무장·AWACS 지령 배너는 y가 82/118/156 고정이라 MP 패널이나 경고 스택과 겹칠 수 있다 | 레이아웃 커서가 drawHud, drawMpMatchHud, 다른 파일의 미션 HUD에 걸쳐 있다
- `render/hud.js:1218-1279` + `main.js:2877-2945` | drawMap AWACS 패널, 맵 클릭 핸들러 | AWACS 패널의 버튼 사이 빈틈을 클릭하면 HVT 지정이나 kh29Pt/TFR 핑 경로로 넘어가, 비무장 AWACS에도 핑 지정 메시지가 뜰 수 있다 | 클릭 처리 대부분이 main.js에 있다

### 의심(미확인)
- `drawTacticalWarnings` L2919-2921: 1280px 폭에서 PIP가 켜지면 `mcX(752) ≤ VW/2+135`가 되어 마스터 코션 배지가 숨는다. PIP가 없으면 배지가 컴퍼스 테이프(x 450~830)와 약 32px 겹친다.
- `drawMissileCam`과 `drawKh29Pip`이 같은 사각형(VW-320, 20, 300×200)에 그려져, Kh-59와 Kh-29를 동시에 유도하면 두 화면이 겹친다.
- `drawMap` L1020: 함선 라벨 `${g.hp}`가 반올림 없이 소수 HP를 그대로 표시할 수 있다.
- `drawHud` L4145-4151 MSL TTI 폴백: `m.orig`가 죽고 `m.tgt`가 기만체로 바뀐 미사일은 타이머 패널(getPlayerActiveAamTimers)에서 빠지고, 폴백 표시가 기만체까지의 TTI를 보여 준다.
