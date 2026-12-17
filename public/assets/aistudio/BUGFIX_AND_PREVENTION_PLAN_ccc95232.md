# The Unsung Ace 종합 버그 수정 및 동일 유형 원천 차단 계획서

- **기준 문서**: `docs/CODE_REVIEW_FINDINGS.md` (1차), `docs/CODE_AUDIT_PHASE2_FINAL.md` (2차, 150건: CRITICAL 3 · HIGH 57 · MEDIUM 65 · LOW 25)
- **목적**: 단발성 패치로 끝내지 않고, **버그를 양산한 6대 구조적 원인**을 **4층 자동 검증 게이트(`audit.cjs` + `audit_mp.cjs`)**로 원천 차단하면서 우선순위 순서대로 전 이슈를 안전하게 해소한다.
- **작업 원칙**: 단계(Phase)마다 **독립 로컬 커밋**을 남기며, **매 단계 완료 시 자동 감사 `0 errors`**를 통과해야 다음 단계로 넘어간다. (`git push` 금지)

---

## 1. 6대 구조적 주원인 → 4층 자동 차단 게이트 매핑

이 보고서의 150건+ 이슈는 아래 6개 구조적 원인에서 반복 파생되었다. 개별 수정과 함께 대응 게이트를 코드로 고정해 **동일 유형 버그의 재유입을 영구 차단**한다.

| # | 구조적 주원인 | 대표 파생 버그 | 원천 차단 게이트 |
| :-: | :--- | :--- | :--- |
| **1** | **전역 스코프 오타 + `typeof` 가드 침묵**<br>존재하지 않는 함수/상수를 `typeof`로 감싸 에러 없이 기능만 꺼짐 | `getAircraftRole`, `getMpClassRole`, `getEngineCount`, `getAircraftGen`, `WEAPON_MATCHUP`, `DIFF_KEY`, `MP`, `WEAPONS`, `resetAirSubsystems`, `airRho`, `killPlayer`, `nationKp` | **1층(정적 심볼 게이트)**: 전 파일의 `typeof X === 'function'` / `typeof X !== 'undefined'` 대상을 추출해 VM 로드 후 전역에 없으면 **즉시 FAIL** (최소 허용 목록만 예외). 내부 확정 함수에는 `typeof` 가드 사용 금지. |
| **2** | **기체·무장 데이터 6개 파일 분산 + 스키마 미검증**<br>필드 1개 누락 시 폴백(F-16 레이더, SWEPT 익형, NaN)이 조용히 대체 | `C1`(가변익 NaN), `C2`(도 단위 각도), `SIM-01`(`gearH`), `DTA-02`(XFA-27), `DTB-04~06`(노치·익형·헬기 레이더), `RND-06~07` | **2층(데이터 스키마 게이트)**: 전 기체 필수 필드·단위(라디안)·레이더 직접 등록(F-16 폴백 금지)·유효 익형 ID·선행조건 키·문자열 데이터링크·총구/마운트·모델 리그 일치를 자동 검사. |
| **3** | **핵심 로직 복사-붙여넣기 분산 (SSOT 부재)**<br>노치·실속각·보급·역할·`proj()` 계약이 여러 파일에 복제되어 불일치 | `MIS-01`(SAM 인자 밀림), `HUD-03`(실속각), `DTB-03`(M4 버킷), `AIB-04/05`, `proj()[2]` NaN | **SSOT 헬퍼 통합 + 시그니처 검사**: `notchSpeed`, `effStallAngle`, `resupplyPlayerStores`, `getEffectiveRole` 단일화 + 다인자 핵심 함수 호출 인자 수 정적 검사. |
| **4** | **멀티 클라-서버 프로토콜 계약 & 통합 테스트 부재**<br>필드명·팀 소유권·HP/보급/재접속/이탈 상태 머신 어긋남 | `MPC-01~18`, `SRV-01~06`, `RND-01`(원격 폭탄 크래시), `C5`(서버 무검증) | **4층(멀티 통합 게이트 `audit_mp.cjs`)**: 가짜 WebSocket으로 서버+클라 시나리오 8종(PvP 미사일·보급·재접속·이탈·AWACS·종료·치트/오염 패킷) 자동 실행. |
| **5** | **시뮬 · 렌더 · 저장(체크포인트/리플레이) 경계 침범**<br>렌더가 시뮬 상태를 쓰거나, 체크포인트가 수동 화이트리스트라 누락/순환참조 발생 | `SYS-01`(Tu-22M3 크래시), `SYS-02~06`, `HUD-05`, `APP-01~05`, `WPN-01`, `ai.js` `+= 0.05` | **3층(행동·경계 회귀 게이트)**: ① `render/*.js`의 `W.*` 시뮬 상태 쓰기 정적 차단 ② 전 기체 60틱 비행 `NaN` 0건 ③ 체크포인트 `JSON.stringify` 왕복(Round-Trip) 테스트 ④ 투사체 단위 `try/catch`. |
| **6** | **`audit.cjs`의 거짓 통과(False Green)**<br>기존 `stepWorld(w, 0.016)` 잘못된 인자 + 1틱 스모크로 치명적 버그 미검출 | 1·2차 치명적 버그 대다수가 `0 errors` 통과 | **Phase 0에서 게이트를 먼저 강화**해 현재 버그가 빨간불(FAIL)로 잡히는 것을 확인한 뒤, 수정으로 초록불(PASS) 전환. |

---

## 2. 전체 우선순위 로드맵 (Phase 0 ~ Phase 6)

| Phase | 우선순위 | 핵심 목표 | 해결 규모 | 난이도 / 위험도 |
| :---: | :---: | :--- | :--- | :---: |
| **Phase 0** | **최우선 (선행)** | 4층 자동 차단 게이트(`audit.cjs` 1~3층 + `audit_mp.cjs` 뼈대) 선구축 | 재발 원천 차단 기반 | 중 / 낮음 |
| **Phase 1** | **P0 (즉시)** | 게임 정지(CRITICAL 3건) + 1~3줄로 고쳐지는 미정의 전역·핵심 고장 일괄 복구 | CRITICAL 3 + HIGH ~22 | 낮음 / 낮음 |
| **Phase 2** | **P1-A (최상)** | 멀티플레이어 클라이언트·서버 핵심 결함 및 상태 동기화 복구 | HIGH 15 + MEDIUM 6 + LOW 5 | 중~높음 / 중 |
| **Phase 3** | **P1-B (높음)** | 체크포인트·보급·AI·센서·조작·교리·오디오·HUD 싱글/공통 HIGH 복구 | HIGH ~20 + MEDIUM ~15 | 중 / 중 |
| **Phase 4** | **P1-C (중상)** | 노치 기준 통일 + 락 상실 시 모터 차단 제거 & INS 최근접 재포착 (`MICA-EM` 유지) | 고증 핵심 (1차 3단계 반영) | 중 / 중 |
| **Phase 5** | **P2 (중)** | 렌더링 성능(M5.5 지형/SAM)·틱 CPU 절감·3D 모델/리그·리플레이/데스크톱 안정화 | MEDIUM ~30 + LOW ~15 | 중 / 낮음 |
| **Phase 6** | **P3 (선택/장기)** | 멀티 서버 안티치트 검증(C5)·배포(C6)·대형 비행물리(ISA 밀도/`qMax`/양력 혼합/AI 에너지) | 공개 서버·고증 고도화 | 높음 / 높음 |

---

## 3. 단계별 상세 실행 계획

### Phase 0: 4층 자동 차단 게이트 선구축 (재발 원천 차단)
> **목표**: 버그를 고치기 전에 먼저 검사망을 깔아, 앞으로 어떤 파일에 새 기체·무장·기능을 추가해도 동일 유형 버그가 커밋 직전에 100% 걸리게 만든다.

1. **`scripts/audit.cjs` 1층 — 정적 심볼·시그니처·경계 게이트**
   - `typeof <ID> === 'function'` 및 `typeof <ID> !== 'undefined'` 패턴 전수 수집 → VM 로드 후 `globalThis[ID]` 부재 시 FAIL (화이트리스트: `window`, `document`, `localStorage`, `AudioContext`, `WebGLRenderingContext`, `module`, `require` 등 외부 환경 API만 허용).
   - `render/*.js`에서 `W.` 시뮬 상태 직접 대입 금지 (`W._hud*`, `W.mpSpectateTarget` 등 렌더 전용 키만 화이트리스트).
   - 핵심 다인자 함수(`applyMultipathOffset` 등) 호출 인자 개수 정적 검사.
2. **`scripts/audit.cjs` 2층 — 데이터 스키마 & `AGENTS.md` 규칙 강제 게이트**
   - 전 `AIRCRAFT` 키 검사:
     - `Number.isFinite(ac.gearH) && ac.gearH > 0`
     - `ac.aStall < 1.0 && ac.maxAoA < 1.5` (도 단위 오기입 영구 차단)
     - `ac.swing` 존재 시 `rate`, `presets`, `autoMachMin`, `autoMachMax` 유한값 + 3D 모델 `swingWing` 리그 존재 확인
     - `!ac.noRadar` 기체는 `RADAR_PROFILE[k]` 직접 등록 필수(F-16 폴백 금지) + `notchGateMs`, `notchBlockT` 유한값 필수
     - `AIRCRAFT_WING_TYPE[k]` ∈ `Object.keys(WING_PLANFORM_TYPES)`
     - `AIRCRAFT_DATALINK[k]`는 문자열이며 `DATALINK_STANDARDS` 유효 키
     - `TECH_TREE_NODES[k].prereq` 모든 원소가 실존 키이며 순환 없음
     - `ac.gun > 0`이면 총구/마운트 등록 확인, 2D-TVC 기체는 `gYaw === 0` 확인
     - `WPN` / `BOMB` / `ROCKET` 참조 키 전수 유효성 검사
3. **`scripts/audit.cjs` 3층 — 물리·행동·체크포인트 회귀 게이트**
   - 기존 잘못된 호출 `stepWorld(w, 0.016)` → 정상 입력 객체 `stepWorld(w, { pitch: 0, roll: 0, yaw: 0, thr: 0.8, brake: false, gun: false })`로 교체.
   - **전 기체 60틱 비행 테스트**: `pos`, `vel`, `G`, `sweep`, `aoa`에 `NaN`/`Infinity`/예외 0건.
   - **행동 회귀 테스트**: ① SAM 발사 시 표적 방향 추적(정북 `+Z` 고정 금지) ② 헬기 표적 비-IIR 미사일 면역 분기 예외 0건 ③ 헬기 고도별 밀도 변화(`dens(h)`) ④ 체크포인트 `save → JSON.stringify → load → 10틱` 왕복(Tu-22M3 포함).
4. **`scripts/audit_mp.cjs` 4층 — 멀티플레이어 클라-서버 통합 게이트 (신규 작성)**
   - 가짜 WebSocket으로 `electron/mp-server.cjs` + `public/game/multiplayer.js` 동시 구동.
   - Phase 2에서 통과시킬 8개 시나리오(PvP 미사일, 재접속, 이탈 유령 피어, 재출격 보급, AWACS 기지대공/AI AWACS, 매치 종료 방 나가기, 원격 미지 `wpnKey` 폭탄 수신 방어, 호스트 이탈 인계) 검증.

---

### Phase 1: P0 크래시 · 치명적 고장 · 미정의 전역 일괄 복구
> **목표**: 대부분 1~5줄 수정으로 CRITICAL 3건 전부와 HIGH 20건+를 한 번에 해결한다.

| 작업 묶음 | 대상 이슈 ID | 수정 파일 | 핵심 수정 및 사이드 이펙트 주의 |
| :--- | :--- | :--- | :--- |
| **1-1. 크래시 & 월드 정지 (CRITICAL 3건 + P0)** | `RND-01`, `SYS-01`, `SIM-01`, `MIS-01`, `MIS-02`, `C1`, `C2`, `C3` | `render/world.js`, `sim/systems.js`, `data/techtree.js`, `sim/core.js`, `ai.js`, `sim/missions.js`, `sim/aa_missiles.js`, `sim/weapons.js` | · `RND-01`: 원격 폭탄 생성 시 `BOMB[wpnKey]` 부재 폴백/가드 추가.<br>· `SYS-01`: Tu-22M3 체크포인트 직렬화 순환 참조 제거.<br>· `SIM-01`/`C2`: `sr71a`, `mig25rb`, `tornado_gr4a`, `j8fr`, `f117a`에 `gearH` 추가 + `aStall`/`maxAoA` `* D2R` + `fcsAoA` 추가.<br>· `C1`: `normalizeSwing(ac)` 추가.<br>· `MIS-01`: `ai.js:5496` `applyMultipathOffset(W, ...)` 첫 인자 `W` 복구 (SAM 정북 비행 해결).<br>· `MIS-02`: M12/M13 이중 스텝 제거.<br>· `C3`: `dTarget(m.tgt)` null 가드 + `weapons.js` 미사일 루프 단위 `try/catch`. |
| **1-2. 미정의 전역 10종 일괄 교체** | `WPN-02`, `WPN-03`, `ORD-04`, `ORD-05`, `HUD-04`, `MPC-13`, `MPC-16`, `SYS-02`, `APP-06`, `DTB-01`, `DTB-08`, `DTB-09`, `DTA-05`, `DTA-06`, `SRV-12`, `C4` | `sim/weapons.js`, `sim/core.js`, `sim/heli_physics.js`, `sim/systems.js`, `render/hud.js`, `multiplayer.js`, `main.js`, `bgm.js`, `data/techtree.js`, `data/pylons.js`, `data/battlepass.js`, `replay.js` | · `MP` → `window.MP_NET`, `getAircraftGen` → `getAircraftGenNum`, `getEngineCount` → `getEngineCountAc`.<br>· `getAircraftRole` → `getAircraftRoleClass(key).id` (4곳 동시 교체: `heli_physics.js`, `hud.js`, `multiplayer.js` 등).<br>· `getMpClassRole` → `getRoleMetaForAc(key)`.<br>· `DIFF_KEY` → `DIFF.key` (`systems.js`, `main.js`; `bgm.js` 불필요 줄 삭제).<br>· `WEAPON_MATCHUP` → `WEAPON_ARMOR_MATCHUP` (`sp_weapons.js:210` ARM 키·`ag_missiles.js:983` `yj8` 키 매핑도 함께 정비).<br>· `GUN_MUZZLE_MOUNTS` → `AC_GUN_MOUNT_OVERRIDE`, `WEAPON_MOUNT_PROFILES` → `AC_WEAPON_MOUNT_PROFILE`, `AGM_*/ARM_*` → 실제 `data/core.js` 상수.<br>· `WEAPONS` → `WPN` (`replay.js` 프록시에 `lockT` 함께 추가해 `rgb(51,NaN,NaN)` 방지).<br>· `airRho` → `dens`, `killPlayer` → `killAc`. `AC_ROLE_BADGE` 죽은 줄 삭제. |
| **1-3. 핵심 데이터/매칭 결함** | `AIB-01`, `DTA-01` + `SIM-07`, `DTA-02`, `DTA-04`, `DTB-02`, `DTB-04`, `DTB-05`, `DTB-06` | `sim/aa_missiles.js`, `data/battlepass.js`, `sim/core.js`, `data/techtree.js`, `data/profiles.js` | · `AIB-01`: `launch()`에서 `m.side` 설정.<br>· **`DTA-01` + `SIM-07` 동시 수정**: `_bpAwardSmallKp`가 `TECH_TREE_STATE.kp`·`totalKpEarned`에 적립하도록 고치면서, 터치앤고 반복 KP 지급(`SIM-07`) 1회 제한을 반드시 함께 적용.<br>· `DTA-02` + `DTA-04`: `RADAR_PROFILE.xfa27` 추가 및 BP 레이더 5종에 `notchGateMs`/`notchBlockT` 추가.<br>· **`DTB-02` + RWR 동시 수정**: `resolveEnemyCodeForWorld`에 `targetGen === -1 ? [-1]` 추가 + `getEnemyRwrEvasionProfile`에서 `et.genIdx < 0`이면 `TIERS[1]` 반환.<br>· `DTB-04/05/06`: 정찰기 4종 노치 필드, 3종 익형 ID 오타(`TRAPEZOIDAL`/`SWING_WING`/`TAILED_DELTA`), 공격헬기 3종 마스트 FCR `RADAR_PROFILE` 등록, `tornado_gr4a` 선행조건 키 수정. |

- **Phase 1 완료 기준**: `audit.cjs` 1층·2층·3층 **전체 PASS (`0 errors`)**.

---

### Phase 2: 멀티플레이어 핵심 결함 및 클라-서버 동기화 복구
> **목표**: 실제 멀티플레이어(특히 공방전·PvP·AWACS)를 정상 작동 상태로 완전히 복구한다.

| 작업 묶음 | 대상 이슈 ID | 수정 파일 | 핵심 수정 내용 |
| :--- | :--- | :--- | :--- |
| **2-1. 접속·이탈·재접속 생명주기** | `MPC-01`, `MPC-06`, `SRV-01`, `SRV-04`, `SRV-05`, `SRV-16`, `SRV-17` | `multiplayer.js`, `electron/mp-server.cjs` | · 재접속 시 `hello:ack`가 기존 `peerId`를 덮어쓰지 않도록 세션 복구 우선 처리.<br>· 경기 중 소켓 종료 시 유령 피어를 즉시 정리(티켓·점령·방 삭제·적기 엔티티 제거 동기화)하되, 세션 복구된 새 소켓이 있으면 옛 소켓의 늦은 `close`를 무시(`SRV-05`).<br>· 팀 이동·방 이탈 시 `isAwacs`/후보/지휘관 ID 정리(`SRV-04`). |
| **2-2. PvP 전투 & 스냅샷 복제** | `MPC-04`, `MPC-05`, `ORD-01`, `ORD-02`, `ORD-03` | `multiplayer.js`, `electron/mp-server.cjs`, `sim/weapons.js`, `sim/core.js` | · 기본 방 설정에서 `testNoEnemyFire` 등 오작동으로 인간 플레이어 미사일이 피격자 화면에 생성되지 않는 결함 수정(`MPC-04`, `mp-server.cjs:19` 기본값 점검).<br>· 스냅샷 복사 시 `ewMode`, `chaffSeq`, `dfmCounter` 포함(`MPC-05`).<br>· 멀티 지상/해상 유닛 재장전, 포탄 원격 피해 적용, AI 피격의 로컬 전과 중복 전송 차단(`ORD-01~03`). |
| **2-3. 재출격·보급·WVR 제한** | `MPC-02`, `MPC-03`, `MPC-07` + `SRV-03`, `MPC-08`, `MPC-14`, `ORD-06`, `SRV-06` | `multiplayer.js`, `electron/mp-server.cjs`, `sim/damage.js` | · 같은 기체·프리셋 재출격 시 탄약·연료·엔진 상태 완전 초기화(`MPC-02`, `ORD-06`).<br>· 공중급유기 충돌 사망 서버 보고(`MPC-03`).<br>· MP 재보급 HP/서브시스템 복구(`repairAllSubsystemsExceptCockpit` + 콕핏 복구 + 서버 `player:resupply` HP 복구 경로 신설, `MPC-07`+`SRV-03`).<br>· 보급 시 출격과 동일한 프리셋/WVR 제한 유지(`MPC-08`, `MPC-14`).<br>· `F-35C NUKE` 재출격 시 훈장·텔레메트리 보존(`SRV-06`). |
| **2-4. AWACS · 결과화면 · 방 나가기** | `MPC-09`, `MPC-10` + `SRV-02`, `MPC-11`, `MPC-12`, `MPC-15`, `MPC-17`, `MPC-18` | `multiplayer.js`, `mp/ui.js`, `electron/mp-server.cjs` | · 존재하지 않는 `MP_STATE.room.conquest` → 실제 `W.mpMatch.conquest` 경로 수정(`MPC-09`: 기지 대공 진입·레이더 점령시간 복구).<br>· `awacs:skill` 서버 방송이 AI 대행 팀을 호스트 팀으로 덮어쓰지 않도록 `msg.team` 검증·유지(`MPC-10`+`SRV-02`).<br>· `bot:stats_sync` 적 인간 중복 제외·아군 AI 포함(`MPC-11`).<br>· 결과 화면 '방 나가기'가 MP 월드를 정리하고 격납고로 정상 복귀하도록 수정(`MPC-12`).<br>· MP 텔레메트리 아군 배열 참조 수정(`MPC-15`), 지상군 재출격 패널 필드명 수정(`MPC-17`). |

- **Phase 2 완료 기준**: `node scripts/audit_mp.cjs` 8대 통합 시나리오 **전체 PASS (`0 errors`)** + `audit.cjs` PASS.

---

### Phase 3: 싱글플레이어 체감 · 체크포인트 · AI · 오디오 · HUD 복구
> **목표**: 싱글 캠페인, 아레나, AI 교전, 사운드, HUD에서 바로 체감되는 HIGH/핵심 MEDIUM을 일괄 정리한다.

| 작업 묶음 | 대상 이슈 ID | 수정 파일 | 핵심 수정 내용 |
| :--- | :--- | :--- | :--- |
| **3-1. 체크포인트 & 커스텀 보급 일원화** | `SYS-03~06`, `MIS-03`, `MIS-11`, `AIB-04`, `AIB-05`, `DTB-03`, `APP-04` | `sim/systems.js`, `sim/missions.js`, `data/pylons.js`, `main.js` | · 체크포인트 복원 시 AAR/블랙박스·누락 필드(`slot2`, `radarMul`, `genIdx`, 드론, 수리/엔진 폭발 상태, 견인 기만체 상대 쿨다운, Chandelier 캐시) 일괄 복원.<br>· 커스텀 로드아웃 보급 공통 헬퍼(`resupplyPlayerStores`)로 M6→6.5 / M7 / M10 3곳 통합.<br>· `pylonMissionBucket`에 `m === 4` → `'fleet'` 분리(`DTB-03`).<br>· 체크포인트 재개 후 '현재 미션 재시작' 시 체크포인트 기체 유지(`APP-04`). |
| **3-2. AI · 센서 · 교리 · 조작 판정** | `AIA-01~04`, `AIB-02/03/06/07`, `WPN-01/04/05`, `SIM-02~05`, `DTA-03`, `ai.js:283` | `ai.js`, `sim/sensors.js`, `sim/weapons.js`, `sim/core.js`, `data/core.js` | · `ai.js:283` 회피 해제 타이머 `+= 0.05` → `+= dt`; 폭격기 플레어 `type: 'flare'` 추가(`AIA-02`); 적 IR 키 하드코딩 제거(`AIA-03/04`, `AIB-07`); `AIA-01` 기동 스크립트 정지 복구; `AIB-03` ACE 재밍 반영; `AIB-02/06` 윙맨 착륙 충돌·M6 FAIL 오판 수정.<br>· `WPN-01` DFM/헬기 회피 입력을 틱 큐로 버퍼링; `WPN-04` 제거 기체 STT 정리; `WPN-05` 정찰 DL 기록 대상 수정.<br>· `SIM-02~05` ACLS 자동착륙·멀티 착륙판정·러시아 `hullMul`·한국 `resupplySpeedMul` 복구.<br>· `DTA-03` `getAirframeCombatProfile` 코드→모델 키 변환 추가. |
| **3-3. 오디오 · 입력 · 아레나 · HUD** | `APP-01~03`, `APP-05`, `APP-07~09`, `HUD-01~06`, `proj()[2]` | `sfx.js`, `main.js`, `render/hud.js`, `render/world.js` | · `APP-01`: SFX 엔진에 마스터 볼륨·음소거 게인 노드 연결.<br>· `APP-02/03/05/07~09`: `blur` 시 `Alt` 자유시점 해제, 리플레이 진입 시 루프음 정지, 아레나 F7 리스폰 안전 고도 복귀, 보스 특수무장 SFX 메서드 및 `P.G`/`P.brake` 버핏 연결, `lastHit` 초기화.<br>· `HUD-01~06`: 멀티 패널/경고 배너 레이아웃 분리, HOJ/EW/ACLS 배너 공방전 분기 해제, `effStallAngle` SSOT 공유, `W.railgunWarn`을 `stepWorld`로 이동, 지상유닛 사망 시 전투기 HUD 차단, `proj()` `[2]` 참조 제거(GMTI 다이아몬드·활주로 분화구 복구). |

- **Phase 3 완료 기준**: `audit.cjs` (체크포인트 왕복 + HUD/AI 회귀 포함) **PASS (`0 errors`)**.

---

### Phase 4: 노치 판정 통일 & 미사일 INS·최근접 재포착 (1차 리뷰 3단계 + 사용자 설계 확정)
> **목표**: 1차 리뷰에서 확정된 노치·미사일 고증 개편을 독립 커밋으로 적용하고 5개 시나리오로 정량 검증한다.

- **핵심 변경**:
  1. `notchSpeed(fromPos, tgtPos, tgtVel) = Math.abs(V.dot(tgtVel, V.norm(V.sub(tgtPos, fromPos))))` 단일 헬퍼로 5곳 통일 (`sensors.js:1454`, `aa_missiles.js:1539`, `:1771`, `ai.js:160`, `:5474`).
  2. 락 상실(`m.blind`/노치) 시 `m.noThrust`로 고체 로켓 모터를 강제 차단하는 로직 제거.
  3. 락이 끊긴 시점부터 **관성항법(INS)으로 비행**하면서 **자체 레이더 시커 시야 내에 잡힌 가장 가까운 표적(적·아군 불문, 아군 피격 가능)**을 자동 재포착·추적.
  4. **예외**: **`MICA-EM`은 기존(현행) 동작을 그대로 유지**.
- **검증 시나리오 5종 (`audit.cjs` 행동 테스트 추가)**:
  1. 정면 교전 정상 명중
  2. 이상적 90° 빔 기동 노치 성공
  3. 15km 동속 추미(Tail Chase) 정상 명중 (오판 노치·모터 차단 제거 확인)
  4. 노치 후 아군 기체가 시커 전방 최근접일 때 아군 재포착 가능성 확인
  5. `MICA-EM` 기존 동작 불변 확인

---

### Phase 5: 렌더링 성능 · 틱 최적화 · 3D 모델/리그 · 리플레이/데스크톱 폴리싱
> **목표**: 프레임 드랍(M5.5 등)과 잔여 MEDIUM/LOW 버그를 깔끔하게 정리한다.

1. **렌더 & 틱 성능**:
   - `RND-02/03`: M5.5 SAM 38개 하이라이트·지표 패치 카메라 시야 컬링 + 정적 지오메트리 캐시.
   - `RND-04`: PIP 전용 캔버스 분리로 WebGL 캔버스 프레임당 4회 재할당 제거.
   - `WPN-06`(기총탄 바운딩 거리 사전검사), `SYS-08`(TFR 리본 캐시/간격 갱신), `ORD-07`(CCRP 해 간격 계산), `AIB-10`(`hasLOS` 주기화), `MIS-04`(훈련 클리어 `localStorage` 변경 시에만 저장).
2. **3D 모델 · 리그 · 데이터 잔여 정리**:
   - `RND-05`: X-40 벡터형 `flames` 처리 복구(TVC 노즐·AB 화염 정상 표시).
   - `RND-06/07`: ADF-01 카나드 NaN·흡입구 누락 4종 복구, `Su-24MP`/`Tornado GR4A` `swingWing` 리그 연결.
   - 1차 2-4장 데이터/고증 정리: `AC_GUN_MUZZLES` 누락 47기, `su47` 2D-TVC `gYaw: 0`, `sr71a` 슈퍼크루즈 해제, 토네이도 4종 `hasThrustReverser`, `tu22.model` 정리, `isRuAc` 11종 보완, `DTB-07/10/11`, `DTA-07/08/09`.
3. **리플레이 & Electron/서버 안정화**:
   - `SRV-07`: 멀티 매치의 싱글 리플레이 보관함 오염 차단.
   - `SRV-08`: 리플레이 이벤트 260개 상한에서 `SORTIE_END`/격추 등 핵심 이벤트 우선 보존.
   - `SRV-09/10/11/13/14/15`: macOS 창 재오픈, 디브리핑 업스트림 AbortController 중단 및 재분석 레이스 수정, 파일 스트림 close 정리, `MISSION56` 지형 플래그 복원, HP 이중 감산 수정.

---

### Phase 6: 공개 서버 보안(C5) · 배포(C6) · 대형 비행물리 개편 (선택/장기)
> **주의**: 아래 항목은 게임 전체 밸런스 또는 서버 구조를 크게 바꾸므로, Phase 1~5가 안정화된 뒤 별도 기준표 측정과 함께 진행한다.

1. **공개 서버 배포 시 최우선 (`C5`, `C6`)**:
   - `electron/mp-server.cjs`: `maxPayload: 64KB`, 초당 메시지 레이트 리밋, Origin 검증, 서버 측 `hpMax`/이동속도 상한 검증, `weapon:fire`↔`hit:claim` 짝 맞춤 및 무장 최대 피해 검증, 호스트 이탈 시 `hostId` 자동 인계, `isPointInAsmCorridor` 인자 순서 수정.
   - `Dockerfile` 추가 또는 `render.yaml` `runtime: node` 전환(`C6`).
2. **대형 비행물리·AI 에너지 개편 (1차 2-1장 · 2-3장)**:
   - 수정 전 기준 기체(`F-16`, `F-15`, `Su-27`, `SR-71A`, `AH-64E`)의 최고속·지속선회율·상승한계·AIM-120 사거리 표를 측정·저장.
   - ① `dens(h)` ISA 표준대기 교체 → ② 기체별 `qMax` 저고도 동압 항력 → ③ `liftDir` 혼합(`k=0.6~0.8`) → ④ 미사일 유도 중 중력 적용 → ⑤ AI Ps 에너지 곡선 + 롤 지연 순으로 **1항목씩 적용 후 기준표 비교**.

---

## 4. `AGENTS.md` 영구 규칙 추가 권장 항목

Phase 0 구현과 함께 `AGENTS.md`에 아래 3줄을 추가하여 모든 향후 작업(사람·LLM 공통)에 강제한다.

1. **내부 심볼 `typeof` 가드 금지**: 같은 저장소에 정의된 함수·상수 호출 시 `typeof X === 'function'`으로 오류를 숨기지 않는다(외부 브라우저/환경 API만 예외).
2. **기체·무장 추가 완료 기준**: 신규 기체 추가 시 반드시 `scripts/audit.cjs` 2층 스키마 게이트(라디안 각도·`gearH`·직접 `RADAR_PROFILE`+노치·유효 익형 ID·모델 리그·60틱 비행 NaN 0건)를 통과해야 한다.
3. **멀티 프로토콜 변경 완료 기준**: `multiplayer.js` 또는 `mp-server.cjs` 수정 시 반드시 `node scripts/audit_mp.cjs` 8대 통합 시나리오를 통과해야 한다.
