# The Unsung Ace 2차 코드 점검 최종 보고서

생성: 2026-12-16T18:14:24.080Z (merge_final.cjs 자동 생성, 다시 실행하면 갱신됨). 프로젝트 소스는 수정하지 않았다.
전제: docs/CODE_REVIEW_FINDINGS.md(1차)와 docs/FLIGHT_MODEL_REFACTOR_PLAN.md 범위는 수정 완료로 보고 제외했다. Part A는 2차 중간 보고서(docs/CODE_AUDIT_PHASE2.md)를 그대로 옮긴 것이고, Part B는 잔여 파일 감사(docs/audit_rem_01~06.md)다.

## 0. 진행 현황

| 청크 | 접두어 | 파일 | 상태 | 이슈 수 |
|---|---|---|---|---|
| 중간 | SIM·SYS·MIS·WPN·AIA·AIB·ORD·HUD | sim/*, math.js, ai.js, wingman.js, render/hud.js | 완료 | CRITICAL 2 · HIGH 35 · MEDIUM 42 · LOW 0 |
| 01 | DTB | data/profiles.js, data/pylons.js, data/techtree.js, techtree.js(UI) | 완료 | CRITICAL 0 · HIGH 2 · MEDIUM 4 · LOW 5 |
| 02 | DTA | data/core.js, data/scenarios.js, data/battlepass.js, data/flavor.js(코드), battlepass_ui.js | 완료 | CRITICAL 0 · HIGH 2 · MEDIUM 2 · LOW 5 |
| 03 | MPC | multiplayer.js, mp/ui.js, mp/cutscene.js | 완료 | CRITICAL 0 · HIGH 12 · MEDIUM 3 · LOW 3 |
| 04 | APP | main.js, render/ui.js, sfx.js, bgm.js | 완료 | CRITICAL 0 · HIGH 1 · MEDIUM 4 · LOW 4 |
| 05 | RND | render/world.js, render/aircraft_gl.js, render/aircraft_rig.js, render/aircraft_models.js | 완료 | CRITICAL 1 · HIGH 2 · MEDIUM 2 · LOW 2 |
| 06 | SRV | electron/*, server.ts, src/*, vite.config.ts, replay.js | 완료 | CRITICAL 0 · HIGH 3 · MEDIUM 8 · LOW 6 |

합계: CRITICAL 3 · HIGH 57 · MEDIUM 65 · LOW 25 (중간 79건 + 잔여 71건). 중간 보고서에는 중복 1건(MIS-05 = WPN-07)이 포함돼 있다.

## 1. 등록되지 못한 부분

없음. 모든 청크 보고서가 완성 형태(보류 영역·의심 섹션 포함)로 등록됐다.

보고서는 모두 등록됐지만, 청크가 스스로 밝힌 검토 깊이의 한계는 다음과 같다(재분석 후보).

- rem_04 (APP): `render/ui.js` 2923~5616행(보스·HUD 그리기 코드)은 훑어보기만 했다.
- rem_05 (RND): `aircraft_models.js`의 기종별 빌더(`mkF18`~`mkFlyingWing`, `_buildRotodomeParts`)는 줄 단위로 읽지 않고, 149개 모델의 정점·면·리그 출력을 하네스로 검사해 대체했다. WebGL 컨텍스트 손실 복구는 VM에서 재현할 수 없어 보류.
- rem_02 (DTA): `data/core.js` 기체·무장 표와 `data/scenarios.js` 미션 사양 같은 큰 리터럴 표는 스크립트로 구조와 NaN만 검사했다.
- rem_06 (SRV): `electron/main.cjs`, `server.ts`, `src/*`는 의존성이 설치돼 있지 않아 실행하지 못하고 코드확인만 했다(SRV-09, SRV-10 등).
- 각 청크 보고서 끝의 "보류 영역 (재분석 필요)" 항목은 Part B에 그대로 있다.

## 2. 잔여 감사 신규 이슈 요약 (심각도별 제목)

### CRITICAL

- RND-01 원격 플레이어가 BOMB 표에 없는 `wpnKey`로 폭탄 발사를 보내면 받는 모든 클라이언트의 렌더 루프가 멈춘다 (rem_05)

### HIGH

- DTB-01 `WEAPON_MATCHUP` 미정의로 3세대 무장 13종 상성 배율이 전부 1.0 (rem_01)
- DTB-02 1·2세대 클래식 제트기 탑승 시 적기가 3세대(F-4·F-5·MiG-21 등)로 매칭됨 (rem_01)
- DTA-01 `_bpAwardSmallKp`가 존재하지 않는 `TECH_TREE_STATE.nationKp`에 적립해 배틀패스 KP 보상·수동 착륙/착함 보너스가 전부 증발 (rem_02)
- DTA-02 XFA-27(S1 Tier 30 최종 보상)에 레이더 프로필이 없어 F-16 APG-68로 동작하고, 정규화 루프가 maxStt 6을 1로 깎음 (rem_02)
- MPC-01 경기 중 재접속하면 hello:ack가 peerId를 새 값으로 덮어써 자기 식별이 깨짐 (rem_03)
- MPC-02 같은 기체·프리셋으로 재출격하면 탄약·연료가 보충되지 않음 (rem_03)
- MPC-03 공중급유기 충돌 사망이 서버에 보고되지 않아 리스폰이 오지 않음 (rem_03)
- MPC-04 기본 방 설정에서 적 인간 플레이어의 미사일이 피격자 화면에 생성되지 않음 (rem_03)
- MPC-05 스냅샷 복사에서 ewMode·chaffSeq·dfmCounter가 빠져 PvP 기만체·재밍·DFM 카운터가 복제되지 않음 (rem_03)
- MPC-06 경기 중 나간 플레이어가 살아 있는 정지 표적으로 영구히 남음 (rem_03)
- MPC-07 MP 재보급의 "기체 내구도 100% 복구"가 실제로 적용되지 않음 (`resetAirSubsystems` 미정의 + HP 서버 원복) (rem_03)
- MPC-08 MP 보급이 출격과 다른 프리셋 목록을 써서 보급 후 무장 구성이 바뀜 (rem_03)
- MPC-09 존재하지 않는 `MP_STATE.room.conquest`를 읽어 AWACS 기지 대공 진입이 불가능하고 레이더 점령 시간이 0 (rem_03)
- MPC-10 AI AWACS 자동 지휘가 한 번도 동작하지 않고 시작 즉시 사망 1로 기록됨 (rem_03)
- MPC-11 호스트의 bot:stats_sync가 적 인간 플레이어를 AI 행으로 중복 보내고 아군 AI는 빠뜨림 (rem_03)
- MPC-12 결과 화면의 '방 나가기'가 MP 월드를 떠나지 않아 격납고로 돌아갈 방법이 없음 (rem_03)
- APP-01 SFX 엔진이 음소거·마스터 볼륨 설정을 읽지 않아 엔진·기총·폭발·경보음이 항상 기본 음량으로 재생 (rem_04)
- RND-02 M5.5에서 레이더 지면 하이라이트와 역원뿔을 매 프레임 SAM 38개 전부에 대해 다시 계산해 지형 그리기 시간이 약 2배가 된다 (rem_05)
- RND-03 SAM 지표 패치(`drawGroundPad`)가 화면 밖·카메라 뒤 패치까지 매 프레임 196면과 `terrainH` 784회를 다시 만든다 (rem_05)
- SRV-01 경기 중 끊긴 플레이어가 '유령 피어'로 영구 잔류해 티켓전 판정·거점 점령·다음 경기·방 삭제를 오염시킴 (rem_06)
- SRV-02 awacs:skill 방송이 팀을 송신자 팀으로 덮어써 호스트가 대행하는 적 팀 AI AWACS 스킬이 호스트 팀에 적용됨 (MPC-10 서버측 원인) (rem_06)
- SRV-03 서버에 현장 보급 HP 복구 경로가 없어 MP 재보급의 내구도 복구가 다음 스냅샷에서 원복됨 (MPC-07 서버측 원인) (rem_06)

### MEDIUM

- DTB-03 커스텀 파일런 버킷이 미션 번호 이동을 반영하지 않아 M4(대함) 구성이 M1·M5 공대공 출격에 적용됨 (rem_01)
- DTB-04 정찰기 4종 레이더 프로필에 노치 필드가 없어 플레이어 레이더가 PD 노치에 걸리지 않음 (rem_01)
- DTB-05 정찰기 3종 익형 ID 오타로 SWEPT_WING 공력이 적용됨 (Tornado GR4A 가변익 효과 소실) (rem_01)
- DTB-06 공격헬기 3종(AH-64E·Ka-52·Z-10ME)이 F-16 APG-68 레이더 프로필(탐지 88km)로 동작 (rem_01)
- DTA-03 `getAirframeCombatProfile`이 적 코드 45개 중 28개와 플레이어 기체 27종을 F-16 프로필로 해석 (F-35A 코드는 Su-35로) (rem_02)
- DTA-04 battlepass.js가 추가한 레이더 프로필 5종에 노치 필드가 없어 해당 기체 레이더가 빔 기동에 노치되지 않음 (rem_02)
- MPC-13 `getAircraftRole` 미정의로 수송헬기 공병 활주로 복구 상태가 매 프레임 꺼짐 (rem_03)
- MPC-14 WVR 프리셋 제한이 재출격·보급에서 풀림 (rem_03)
- MPC-15 MP 텔레메트리가 `W.mpPeers` 레코드와 빈 `W.allies`를 읽어 AWACS ESM·아군 재밍 페널티가 항상 0 (rem_03)
- APP-02 Alt(자유 시점)를 누른 채 포커스를 잃으면(Alt+Tab) 자유 시점과 시커 카메라 슬레이브가 풀리지 않음 (rem_04)
- APP-03 결과 화면에서 리플레이 스튜디오를 열면 엔진·버핏·IR 시커 루프음이 리플레이 내내 울림 (rem_04)
- APP-04 이어하기(영속 체크포인트)로 재개한 뒤 '현재 미션 재시작'을 누르면 격납고에서 선택돼 있던 다른 기체로 재출격 (rem_04)
- APP-05 아레나에서 추락 후 F7 '리스폰·재보급'을 누르면 추락 지점에서 되살아나 첫 틱에 다시 사망 (rem_04)
- RND-04 PIP 시점과 본 화면의 크기가 달라 공용 WebGL 캔버스가 매 프레임 4회 재할당된다 (rem_05)
- RND-05 X-40은 TVC 노즐과 애프터버너 화염이 항상 그려지지 않는다 (벡터형 `flames`를 TVC 리그가 숫자로 취급) (rem_05)
- SRV-04 AWACS 지휘관 상태(isAwacs·후보·지휘관 ID)가 팀 이동·방 이탈 때 정리되지 않음 (rem_06)
- SRV-05 세션 복구 뒤 옛 소켓의 늦은 close가 복구된 플레이어를 방에서 지우거나 특수기 슬롯을 해제함 (rem_06)
- SRV-06 F-35C NUKE로 재출격하면 그 경기에서 얻은 훈장과 텔레메트리가 초기화됨 (rem_06)
- SRV-07 멀티플레이 매치가 싱글 리플레이 보관함(최근 5개)에 'FAILED' 출격으로 저장됨 (rem_06)
- SRV-08 리플레이 이벤트 260개 상한이 선착순이라 장기 출격에서 SORTIE_END와 후반 격추·피격 이벤트가 버려짐 (rem_06)
- SRV-09 macOS에서 창을 모두 닫은 뒤 Dock으로 다시 열면 이미 닫힌 로컬 서버를 불러 빈 창이 뜸 (rem_06)
- SRV-10 디브리핑 요청을 클라이언트가 끊거나 90초 타임아웃이 나도 Gemini 업스트림 스트림이 계속 실행됨 (rem_06)
- SRV-11 데스크톱 로컬 서버가 클라이언트가 끊은 파일 스트림을 닫지 않아 파일 핸들이 누적됨 (rem_06)

### LOW

- DTB-07 MiG-17F·MiG-19P 로켓 키 `'s8'`이 시뮬에서 Hydra-70으로 처리됨 (rem_01)
- DTB-08 파일런 메타의 미정의 `AGM_*`/`ARM_*` 폴백이 실제 무장 상수와 중량·이름이 다름 (rem_01)
- DTB-09 `AC_ROLE_BADGE` 쓰기는 정의도 소비처도 없는 죽은 코드 (실제 영향 없음) (rem_01)
- DTB-10 테크트리 UI의 BP 탭에서 KP 전송을 열면 도착 국가가 'bp'로 설정돼 전송이 항상 실패 (rem_01)
- DTB-11 테크트리 UI가 1·2세대 클래식 기체를 '3G'로, 세대 열 머리를 '-1 / 3G'로 표시 (rem_01)
- DTA-05 `GUN_MUZZLE_MOUNTS` 미정의로 BP 기체 4종 총구·반동 오프셋이 기총 종류 기본값으로 동작 (ADF-01은 좌우 반전) (rem_02)
- DTA-06 `WEAPON_MOUNT_PROFILES` 미정의로 BP 기체 무장 발사 위치가 주익면적 추정 폴백으로 계산됨 (rem_02)
- DTA-07 매치 중복 방지 키에 매치 식별자가 없어 같은 방·같은 점수 재경기의 XP가 적립되지 않음 (rem_02)
- DTA-08 M4(고래 사냥) 무전 `firstEscortSunk`·`cruiserSunk` 10줄이 어떤 코드에서도 발동되지 않음 (rem_02)
- DTA-09 XFA-27·ADF-01이 `STORES.internalAc`에 없어 기본 로드아웃이 외부 장착으로 계산됨 (rem_02)
- MPC-16 `getMpClassRole` 미정의로 AI 편대장 선정이 '공중우세기 우선'을 무시하고 leaderId·leaderCallsign이 어긋남 (rem_03)
- MPC-17 재출격 패널이 지상군 필드명을 잘못 읽어 항상 MBT(E-737) 사양을 표시 (rem_03)
- MPC-18 AWACS 로컬 전적이 승리 사유가 같은 연속 매치를 같은 매치로 보고 누락 (rem_03)
- APP-06 미정의 `DIFF_KEY` 때문에 APEX M1 비행 중 디버그 치트 입력 분기가 동작하지 않음 (bgm.js:16은 실영향 없음) (rem_04)
- APP-07 SFX에 없는 `railgun`·`laser`·`boom`·`exp` 메서드를 호출해 보스 특수무장 효과음이 전부 무음 (rem_04)
- APP-08 SFX 공력 버핏이 존재하지 않는 `P.gLoad`·`P.airbrake`를 읽어 고G·에어브레이크 버핏음이 나지 않음 (rem_04)
- APP-09 새 월드로 바꿔도 `lastHit`이 초기화되지 않아 다음 출격 첫 프레임에 명중 확인음이 한 번 울림 (rem_04)
- RND-06 빌더가 모르는 키·흡입구 타입을 쓴 모델은 그 파츠가 사라진다 (ADF-01 카나드 NaN, F/A-18C·ADF-01·Hunter·Sea Hawk 흡입구 없음) (rem_05)
- RND-07 Su-24MP·Tornado GR4A는 가변익 기체인데 모델에 `swingWing` 리그가 없어 날개가 고정 형상으로 그려진다 (rem_05)
- SRV-12 리플레이 미사일 무장 조회가 미정의 전역 `WEAPONS`를 써 항상 `{name, burn:6}` 폴백 (교체 대상 `WPN`) (rem_06)
- SRV-13 리플레이가 MISSION56 지형 플래그를 기록·복원하지 않고, AI 압축은 지형 플래그를 아예 적용하지 않음 (rem_06)
- SRV-14 디브리핑 진행 중 '↻ 재분석'을 누르면 취소된 이전 요청이 새 요청의 로딩 표시를 꺼버림 (rem_06)
- SRV-15 훅을 거치지 않은 HP 감소를 리플레이가 보조 기록할 때 '잔여 HP'를 두 번 빼서 표시 (rem_06)
- SRV-16 혼자 있는 방의 코드로 다시 room:join 하면 방이 삭제된 채 그 방에 갇힘 (rem_06)
- SRV-17 지휘관이 없는 팀에서 AWACS 기종 버튼을 누른 플레이어가 vote_state에 지휘관으로 방송됨 (rem_06)

## 3. 미정의 전역 최종 판정

2차 중간 보고서 2장의 미정의 전역을 각 청크가 규명한 결과다. 상세 근거는 오른쪽 이슈 ID를 따른다.

| 이름 | 사용 위치 | 실제 영향 | 교체 대상 | 이슈 |
|---|---|---|---|---|
| `getMpClassRole` | multiplayer.js:1589, 1590, 1603 | AI 편대장 선정의 공중우세기 우선 규칙이 무시되고 leaderId·표시 이름이 어긋남 | 같은 파일 L28 `getRoleMetaForAc(key)` (`getAircraftRoleClass(key).id` 문자열 반환, `FIGHTER` 비교·`MULTIROLE` 기본값 호환) | MPC-16 |
| `getAircraftRole` | multiplayer.js:3138 (+ 2차 ORD-05·HUD-04 위치) | 수송헬기 공병 활주로 복구 상태가 매 프레임 꺼짐 (2차: 헬기 X키 행동 불능, HUD 안내 공백) | `getRoleMetaForAc(key)` 또는 `getAircraftRoleClass(key).id` (data/profiles.js:231) | MPC-13 (+ ORD-05, HUD-04) |
| `resetAirSubsystems` | multiplayer.js:3212 | MP 재보급의 기체 내구도 복구가 적용되지 않음. 서버에도 HP 복구 경로가 없어 다음 스냅샷에서 원복 | `repairAllSubsystemsExceptCockpit(P)` (sim/damage.js:158) + 콕핏 복구. `initSubsystems`·`initAirSubsystems`는 부위가 있으면 무동작, `repairAirSubsystems`는 AI용. 서버에 복구 메시지 추가 필요 | MPC-07, SRV-03 (ORD-06 수정에도 같은 함수 사용 가능) |
| `WEAPONS` | replay.js:656 (실사용 1곳) | 리플레이 미사일이 항상 `{name, burn:6}` 폴백. 현재 보이는 영향은 플레이어 IIR 미사일 8종의 IIR 마커 색 누락뿐 | `WPN` (data/core.js:1456). 단순 교체 시 `rgb(51,NaN,NaN)`이 되므로 리플레이 프록시에 `lockT`를 함께 추가 | SRV-12 |
| `AC_ROLE_BADGE` | data/techtree.js:6126 | 없음 (정의도 소비처도 없는 죽은 코드). bm335 배지는 `AIRCRAFT_CLASS.bm335`에서 이미 나옴 | 해당 줄 삭제 | DTB-09 |
| `WEAPON_MATCHUP` | data/techtree.js:6256-6269 | 3세대 무장 13종의 상성 행이 등록되지 않아 배율이 전부 1.0 | `WEAPON_ARMOR_MATCHUP` (data/pylons.js:4489, 같은 행 형식). 교체 후에도 ARM·YJ-8 행은 피해 적용부가 `kh31p`·`ashm` 키를 넘겨 쓰이지 않으므로 키 매핑도 함께 수정 | DTB-01 |
| `GUN_MUZZLE_MOUNTS` | data/battlepass.js:1233-1237 | BP 기체 4종 총구·반동 오프셋이 기총 종류 기본값 (ADF-01은 좌우 반전) | `AC_GUN_MOUNT_OVERRIDE` (data/profiles.js:496, 같은 `{xOff, yOff}` 형식). `AC_GUN_MUZZLES`는 형식이 달라 대체 불가 | DTA-05 |
| `WEAPON_MOUNT_PROFILES` | data/battlepass.js:1239-1243 | BP 기체 무장 발사 위치가 주익면적 추정 폴백 (f16xl 날개 끝 6.57m, 실제 4.95m) | `AC_WEAPON_MOUNT_PROFILE` (data/profiles.js:907, 같은 형식) | DTA-06 |
| `AGM_WALLEYE / AGM_BULLPUP / AGM_AS30 / AGM_KH23 / ARM_SHRIKE / ARM_MARTEL / ARM_KH25MP` | data/pylons.js:275-278, 312-314 | 파일런 메타가 폴백 `{name, lb}`를 씀. 영향은 작음 (Kh-23M 5lb, Martel 2lb 차이, 표시 이름 2곳) | `WALLEYE` / `AGM12` / `AS30` / `KH23` / `AGM45` / `AS37_MARTEL` / `KH25MP` (data/core.js). Bullpup·Shrike도 `AGM12`·`AGM45`로 존재 | DTB-08 |
| `DIFF_KEY` | main.js:1663, bgm.js:16 (+ 2차 SYS-02 systems.js:409) | main.js: APEX M1 비행 중 디버그 치트 분기가 동작하지 않음. bgm.js: 다음 줄이 `DIFF.key`로 폴백해 실영향 없음 | main.js는 `DIFF.key`. bgm.js:16은 삭제. systems.js는 SYS-02 | APP-06 (+ SYS-02) |

---

# Part A. 2차 중간 보고서 (79건) 우선 수정 순서

### 1. 우선 수정 순서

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

---

# Part B. 잔여 파일 감사 상세 (docs/audit_rem_01~06.md)

---

<!-- source: docs/audit_rem_01.md -->
### DTB: public/game/data/profiles.js, public/game/data/pylons.js, public/game/data/techtree.js, public/game/techtree.js

검증 하네스: `%TEMP%\audit2\_h.cjs`, 스크래치 `%TEMP%\audit2\DTB_*.cjs`. 대형 리터럴 표(파일런 case, 기체·로드아웃 등록)는 전 기체 × 미션 1~13 × (레거시 / 테크트리 초기 / 전체 해금) 3모드로 프로그램 점검했다(`DTB_struct1~4.cjs`). 무기 키·NaN·스테이션 옵션·선행조건 순환·hasW 노드 ID는 아래 이슈 외 이상 없음. 래퍼 체인(loadoutsOf·selAcOrder·getMission7Loadouts·canEquipDropTank·resolveSlot2Key·recordWorldClear)은 인자·반환값을 모두 전달하고 중복 적용이 없음, 테크트리 UI 리스너·스타일은 1회만 등록됨, `getPylonAirframeLimits` 캐시는 해금 전후 프리셋 상한 위반 0건(DTB_t6)으로 확인.

#### [심각도: HIGH] DTB-01 `WEAPON_MATCHUP` 미정의로 3세대 무장 13종 상성 배율이 전부 1.0
- **위치:** `public/game/data/techtree.js` > 최상위 블록 (L6256-6269) — `if (typeof WEAPON_MATCHUP !== 'undefined') {` / `WEAPON_MATCHUP.agm12 = { SOFT: 1.05, RADAR: 1.30, ...`
- **검증:** 재현 (`typeof WEAPON_MATCHUP`=undefined, `getWeaponMatchupMul(k, 표적)`이 agm12·kh23·as30·walleye·bl755·zuni·s24b·sneb68·type90 등 13키 × 5범주 모두 1)
- **발생 조건:** 테크트리 3세대 스타터 무장(UNIFIED_M3/M4 로드아웃의 불펍·Kh-23M·AS-30·월아이·BL755·주니·S-24B·SNEB·Type 90)으로 지상·함선 타격 시 항상.
- **근본 원인:** 실제 표 이름은 `WEAPON_ARMOR_MATCHUP`(data/pylons.js:4489, techtree.js보다 먼저 로드, 행 형식 `{SOFT,RADAR,ARMOR,FORTIFIED,SHIP}` 동일, 조회 키 소문자). 가드가 항상 거짓이라 등록이 통째로 빠진다. 호출부 `ag_missiles.js:131`(`S.key`), `bombs.js:449/749`(`b.type`), `missions.js:6185`(`S.key`)는 모두 이 키로 조회하므로 행이 없어 1.0 폴백. 예: AS-30 대함 1.28·대벙커 1.25, 월아이 대함 1.35, SNEB 대벙커 0.70, BL755 대함 0.75가 전부 1.0.
- **수정 지침:**
  - 불변 조건: `getWeaponMatchupMul`의 보스 부위 하한 0.85, 기존 행 값.
  - 핵심 변경: `- if (typeof WEAPON_MATCHUP !== 'undefined') {` → `+ if (typeof WEAPON_ARMOR_MATCHUP !== 'undefined') {`, 이하 13줄 `WEAPON_MATCHUP.` → `WEAPON_ARMOR_MATCHUP.`
- **사이드 이펙트 주의사항:** 교체해도 ARM 3행(agm45·kh25mp·martel)은 `sp_weapons.js:210`이 `a.type`을 `'kh31p'`로 접어 읽히지 않고, yj8 행은 대함 경로가 `'ashm'` 고정(`ag_missiles.js:983`)이라 읽히지 않는다(해당 파일 쪽 수정 필요). M3·M4 피해 밸런스가 바뀐다.

#### [심각도: HIGH] DTB-02 1·2세대 클래식 제트기 탑승 시 적기가 3세대(F-4·F-5·MiG-21 등)로 매칭됨
- **위치:** `public/game/data/techtree.js` > `resolveEnemyCodeForWorld` (L1948-1952) — `const tierOrder = targetGen === 4 ? [4, 3, 2, 1]` … `: [0, 1, 2];`
- **검증:** 재현 (mig17f·f86f: 창 `playerGenIdx=-1, min/max=-1/-1`인데 8회 선택 `f5,j7,f4,j7,m3,21,f5,21` 전부 genIdx 0. `newWorld(mig17f, M1)` 초기 호위기 `m3, 21`)
- **발생 조건:** 테크트리 활성(기본값) + 무료 스타터 클래식 14종(f86f·mig17f·hunter_f6 등) 중 하나로 출격.
- **근본 원인:** pGen<0이면 `targetGen=-1`로 정하지만 `tierOrder` 삼항식에 -1 분기가 없어 `[0,1,2]`로 떨어진다. `ENEMY_GEN_POOLS['-1']`(f86·hnt·m17·m19, ENEMY_TYPES 존재 확인)은 도달 불가능한 최종 폴백에서만 쓰인다. 격납고 UI는 "1~2세대 클래식 제트기" 매칭을 표시(`getNationGenerationWindow` rangeLabel).
- **수정 지침:**
  - 불변 조건: pGen 0~5의 기존 세대 분배·스텔스/6세대 상한.
  - 핵심 변경: `    : targetGen === 1 ? [1, 2, 0]` 다음 줄에 `+   : targetGen === -1 ? [-1]` 추가.
- **사이드 이펙트 주의사항:** `getEnemyRwrEvasionProfile`(profiles.js:5000-5004)은 genIdx -1 적(AIRCRAFT_RWR 미등록 f86f·hunter_f6·mig17f·mig19s)에 최고 단계 4를 돌려준다(재현). 수정 후 클래식 적이 최신 RWR 회피를 하게 되므로 `if (et.genIdx < 0) return TIERS[1]`을 함께 넣는다. `canPick` 동일기종 2기 상한 때문에 한 웨이브 8기 초과 시 최종 폴백(같은 풀)으로 간다.

#### [심각도: MEDIUM] DTB-03 커스텀 파일런 버킷이 미션 번호 이동을 반영하지 않아 M4(대함) 구성이 M1·M5 공대공 출격에 적용됨
- **위치:** `public/game/data/pylons.js` > `pylonMissionBucket` (L41-48) — `if (m === 2 || m === 9) return 'naval';` / `return 'a2a';`
- **검증:** 재현 (`setCustomPylonState('f16', 4, {S3·S4·S6·S7:'mk83:2'}, true)` 후 `getActiveCustomLoadoutFor('f16', 1)` → `bombs=8 mk83, aim9=2`. M5도 active=true)
- **발생 조건:** M4 고래 사냥 작전에서 파일런 편집을 적용한 뒤 같은 기체로 M1·M5·M5.6·M6.5·아레나 출격(또는 그 반대).
- **근본 원인:** `applyMission3To10Shift`(profiles.js:2187)가 함대전을 M3→M4로 옮기고 `loadoutsOf`도 M4→`loadouts3`(대함)로 바꿨지만 버킷 함수는 M4를 옛 비상 탈출 기준 `'a2a'`로 둔다. `getActiveCustomLoadoutFor`(main.js:360-369)는 버킷 키로 저장본을 찾아 그대로 컴파일한다.
- **수정 지침:**
  - 불변 조건: 기존 'a2a'·'strike'·'naval'·'sp2'·'m45' 키(저장 데이터 호환).
  - 핵심 변경: `if (m === 2 || m === 9) return 'naval';` 아래에 `+ if (m === 4) return 'fleet';`
- **사이드 이펙트 주의사항:** 이미 `<기체>::a2a`에 저장된 M4 구성은 구분할 수 없어 M1·M5용으로 남는다(사용자 재설정 필요). 호출부 main.js:367·390·450, mp/ui.js:333·388, render/ui.js:964는 수정 불필요.

#### [심각도: MEDIUM] DTB-04 정찰기 4종 레이더 프로필에 노치 필드가 없어 플레이어 레이더가 PD 노치에 걸리지 않음
- **위치:** `public/game/data/techtree.js` > `registerClassic1G2GJets` IIFE의 정찰기 등록 (L6851) — `if (typeof RADAR_PROFILE !== 'undefined') RADAR_PROFILE[rk] = rm.r;`
- **검증:** 재현 (`getRadarProfile(AIRCRAFT.mig25rb).notchGateMs`=undefined, sr71a·tornado_gr4a·j8fr 동일)
- **발생 조건:** sr71a·mig25rb·tornado_gr4a·j8fr로 출격해 적기가 빔(노치) 기동을 할 때.
- **근본 원인:** `reconMeta.r` 객체가 기존 프로필을 통째로 대체하면서 `notchGateMs`·`notchBlockT`를 빠뜨렸다. `sensors.js:1455` `Math.abs(rrNow) <= rProf.notchGateMs`가 `undefined` 비교로 항상 거짓이라 노치 소거가 일어나지 않는다(다른 프로필은 enrichRadarProfiles처럼 병합해 필드 보유).
- **수정 지침:**
  - 불변 조건: reconMeta의 탐지·락온·GMTI 값.
  - 핵심 변경: `RADAR_PROFILE[rk] = Object.assign({ notchGateMs: rm.r.gen === 'MECH' ? 44 : 14, notchBlockT: rm.r.gen === 'MECH' ? 2.7 : 1.4 }, rm.r);`
- **사이드 이펙트 주의사항:** 같은 결손이 battlepass.js:1288-1293(b2a·j15dt·f15smtd·f16xl·adf01)에도 있다(배정 범위 밖). AI 레이더도 `ai.js:161`에서 같은 필드를 읽는다.

#### [심각도: MEDIUM] DTB-05 정찰기 3종 익형 ID 오타로 SWEPT_WING 공력이 적용됨 (Tornado GR4A 가변익 효과 소실)
- **위치:** `public/game/data/techtree.js` > reconMeta (L6845-6847) — `mig25rb: { wing: 'TRAPEZOID'` / `tornado_gr4a: { wing: 'SWING'` / `j8fr: { wing: 'DELTA_TAIL'`
- **검증:** 재현 (`getWingPlanformSpec` 세 기체 모두 `SWEPT_WING`. GR4A M0.4·후퇴각 25°: lift 0.99 / 실속 −1.0° / 유도항력 1.02, 같은 swing의 tornado_ids는 1.16 / +3.2° / 0.86. M1.1 미후퇴 시 IDS extraCd 0.0192·flutter 0.51, GR4A 0)
- **발생 조건:** 세 기체 출격 시 전 구간(`sim/core.js:2699` 매 틱 평가).
- **근본 원인:** `WING_PLANFORM_TYPES` 키는 `TRAPEZOIDAL`·`SWING_WING`·`TAILED_DELTA`이고, 없는 ID는 `getWingPlanformSpec`(L3675)이 SWEPT_WING으로 폴백한다. HUD 공력 배지(hud.js:2676)와 테크트리 카드도 'SWEPT'로 표시.
- **수정 지침:**
  - 불변 조건: 나머지 reconMeta 필드.
  - 핵심 변경: `'TRAPEZOID'`→`'TRAPEZOIDAL'`, `'SWING'`→`'SWING_WING'`, `'DELTA_TAIL'`→`'TAILED_DELTA'`.
- **사이드 이펙트 주의사항:** 세 기체의 실속·선회·최고속이 바뀌므로 비행 측정 재확인. 전 `AIRCRAFT_WING_TYPE` 값 중 무효 ID는 이 3건뿐(DTB_struct3).

#### [심각도: MEDIUM] DTB-06 공격헬기 3종(AH-64E·Ka-52·Z-10ME)이 F-16 APG-68 레이더 프로필(탐지 88km)로 동작
- **위치:** `public/game/data/techtree.js` > `registerClassic1G2GJets` IIFE 헬기 등록 (L6934, L6977, L7020) — `noRadar: false, hasGmti: true, hasIrst: true, hasTgp: true,` / 등록 루프 (L7051) `const _heliWingKeys = [...]`
- **검증:** 재현 (세 헬기 `newWorld` 후 `getEffectiveRadarRanges` → `detR 88000, lockR 66000, fov 60°, radar 'AN/APG-68(V)9'`)
- **발생 조건:** 세 공격헬기로 출격(공중 표적 탐지·락온), 테크트리 상세 패널의 레이더 성능 표시.
- **근본 원인:** 헬기 등록 루프가 익형·DL·ACE_PLAYABLE만 넣고 `RADAR_PROFILE` 항목을 만들지 않아 `getRadarProfile`(pylons.js:4439)이 `RADAR_PROFILE.f16`으로 폴백한다. `getEffectiveRadarRanges`(sensors.js:281-316)에 헬기 관측자 상한이 없다.
- **수정 지침:**
  - 불변 조건: 수송헬기 3종(`noRadar: true`)은 그대로.
  - 핵심 변경: 루프 안에 `if (!AIRCRAFT[hk].noRadar && !RADAR_PROFILE[hk]) RADAR_PROFILE[hk] = { gen, radar, detRangeM, lockRangeM, fovDeg, lookDownMul, notchGateMs, notchBlockT };`(실기 마스트 FCR 수치로 기입, gen은 기존 열거값 사용)
- **사이드 이펙트 주의사항:** `isAesaRadarAc`(profiles.js:1418), sensors.js:210 `sensorMul`, techtree.js UI `renderDetailPanel`의 레이더 문구가 함께 바뀐다. xfa27도 f16 폴백(battlepass.js, 범위 밖).

#### [심각도: LOW] DTB-07 MiG-17F·MiG-19P 로켓 키 `'s8'`이 시뮬에서 Hydra-70으로 처리됨
- **위치:** `public/game/data/techtree.js` > `registerClassic1G2GJets` (L6631, 6633, 6635, 6647, 6649, 6651) — `rockets: 16, rocketKind: 's8' }`
- **검증:** 재현 (전 미션 프리셋 79건 `rocketKind='s8'`, 다른 기체는 없음)
- **발생 조건:** 두 기체의 로켓 프리셋으로 출격.
- **근본 원인:** `rocketSpec`(sim/core.js:118-126)은 `'s8kom'`만 S-8로 매핑해 나머지는 ROCKET_HYDRA(피해 220, 반경 16, 740m/s)로 떨어진다(ROCKET_S8은 280·18·610). 격납고 라벨만 `startsWith('s8')`(render/ui.js:67)로 'S-8KOM'을 표시하고 HUD는 'Hydra-70'.
- **수정 지침:**
  - 불변 조건: 로켓 수량.
  - 핵심 변경: 6곳 `rocketKind: 's8'` → `rocketKind: 's8kom'`
- **사이드 이펙트 주의사항:** `presetToPylonConfig`(pylons.js:3785)의 `pickAvail([rk, 'hydra70', 's8kom'])` 결과가 S-8로 바뀐다.

#### [심각도: LOW] DTB-08 파일런 메타의 미정의 `AGM_*`/`ARM_*` 폴백이 실제 무장 상수와 중량·이름이 다름
- **위치:** `public/game/data/pylons.js` > `getPylonOptMeta` (L275-278, L312-314) — `kh23: { spec: typeof AGM_KH23 !== 'undefined' ? AGM_KH23 : { name: 'Kh-23M', lb: 632 }` / `martel: { spec: typeof ARM_MARTEL ... lb: 1170 }`
- **검증:** 재현 (7키 `getPylonOptMeta(...).unitLb` vs data/core.js 상수: kh23 632 vs 637, martel 1170 vs 1168, 나머지 동일. 이름 'Nord AS-30' vs 'AS.30', 'AS-37 Martel' vs 'AS.37 Martel')
- **발생 조건:** 커스텀 파일런으로 Kh-23M·마텔 탑재(중량), AS-30·마텔 선택(이름).
- **근본 원인:** 실제 상수는 `WALLEYE`(core.js:861), `AGM12`(:847, Bullpup), `AS30`(:851), `KH23`(:849), `AGM45`(:863, Shrike), `AS37_MARTEL`(:867), `KH25MP`(:865)이며 모두 `{name, lb}`를 갖고 pylons.js보다 먼저 로드된다(브리프의 "BULLPUP·SHRIKE 후보 없음"은 AGM12·AGM45로 확인). 커스텀 경로 중량은 `pylonItems.unitLb`(sim/core.js:197·586·675), 프리셋 경로는 `agmSpec/armSpec(p).lb`(:646·653·688·695)를 써서 발당 5lb·2lb 어긋난다.
- **수정 지침:**
  - 불변 조건: 폴백 객체 유지(가드 그대로), `short` 라벨.
  - 핵심 변경: 가드·참조 식별자만 교체 — `AGM_WALLEYE→WALLEYE, AGM_BULLPUP→AGM12, AGM_AS30→AS30, AGM_KH23→KH23, ARM_SHRIKE→AGM45, ARM_MARTEL→AS37_MARTEL, ARM_KH25MP→KH25MP`
- **사이드 이펙트 주의사항:** `deduplicatePylonSchema`(L3151)는 `meta.name`으로 중복을 묶으므로 이름 변경 후 같은 스테이션 중복 여부 확인.

#### [심각도: LOW] DTB-09 `AC_ROLE_BADGE` 쓰기는 정의도 소비처도 없는 죽은 코드 (실제 영향 없음)
- **위치:** `public/game/data/techtree.js` > 최상위 (L6126) — `if (typeof AC_ROLE_BADGE !== 'undefined') AC_ROLE_BADGE.bm335 = 'STRATEGIC BOMBER';`
- **검증:** 재현 (`typeof AC_ROLE_BADGE`=undefined, 전 파일 grep 결과 이 줄 외 참조 없음, `getAircraftRoleClass('bm335').id`='BOMBER')
- **발생 조건:** 로드 시 1회(항상 건너뜀).
- **근본 원인:** 역할 배지 표를 읽는 UI가 없다. BM-335 역할 표시는 이미 L6110 `AIRCRAFT_CLASS.bm335 = { cat: 'BOMBER', ... }`가 담당한다. 올바른 교체 대상 없음.
- **수정 지침:**
  - 불변 조건: L6110 `AIRCRAFT_CLASS.bm335`.
  - 핵심 변경: 해당 줄 삭제(또는 그대로 두어도 동작 차이 없음).
- **사이드 이펙트 주의사항:** 없음.

#### [심각도: LOW] DTB-10 테크트리 UI의 BP 탭에서 KP 전송을 열면 도착 국가가 'bp'로 설정돼 전송이 항상 실패
- **위치:** `public/game/techtree.js` > `ensureOverlay` 클릭 핸들러 (L1190) — `if (kpXferOpen && activeNation !== 'boss') { kpXferTo = activeNation;`
- **검증:** 코드확인
- **발생 조건:** 'BP 기체' 탭을 연 상태에서 "⇄ KP 전송" 토글.
- **근본 원인:** 'boss'만 제외해 `kpXferTo='bp'`가 된다. 도착 `<select>`에는 정규 6개국만 있어 selected가 없고 첫 항목이 보이지만, 전송 버튼은 `transferNationKillPoints`(data/techtree.js:872)에서 "정규 6개 국가 간에만" 오류. 보이는 값과 같은 국가를 다시 고르면 change 이벤트가 없어 계속 실패.
- **수정 지침:**
  - 불변 조건: 일반 국가 탭의 기본 도착 국가 = 현재 탭.
  - 핵심 변경: `- activeNation !== 'boss'` → `+ REGULAR_NATIONS.includes(activeNation)`
- **사이드 이펙트 주의사항:** 같은 핸들러의 출발/도착 동일 시 보정 로직(L1191-1195).

#### [심각도: LOW] DTB-11 테크트리 UI가 1·2세대 클래식 기체를 '3G'로, 세대 열 머리를 '-1 / 3G'로 표시
- **위치:** `public/game/data/techtree.js` > `getAircraftGenMeta` (L1600) — `return GEN_TIERS[Math.max(0, Math.min(5, idx))] || GEN_TIERS[1];` / `public/game/techtree.js` > `renderTreeGraph` (L803-809)
- **검증:** 재현 (하네스로 `openTechTreeModal('usa')` 렌더 HTML: F-86F 카드 배지 '3G', 열 머리 `-1 / 3G / 4G`, `-1 / 5G` 등)
- **발생 조건:** 클래식 스윔레인이 있는 국가 탭(usa·rus·rok·eur·chn·jpn) 표시 시.
- **근본 원인:** 클래식 노드 genIdx=-1을 0으로 클램프하고, 열 머리는 `GEN_TIERS[-1]`이 없어 숫자 -1을 그대로 출력한다.
- **수정 지침:**
  - 불변 조건: genIdx 0~5 표기.
  - 핵심 변경: `if (idx < 0) return { id: 'classic', short: node.gen === '2' ? '2G' : '1G', label: '1~2세대 클래식', color: '#d6c28b' };` 를 L1600 앞에, 열 머리 map에서 `g < 0 ? '1~2G' : ...`
- **사이드 이펙트 주의사항:** `getAircraftGenMeta` 호출부(techtree.js:560·945) 표시만 바뀐다. `getAircraftGenNum`(KP 세대차 계산)은 건드리지 않는다.

### 보류 영역 (재분석 필요)
- public/game/data/pylons.js:4064-4110 | `compilePylonLoadout` ↔ sim `agmSpec`/`armSpec`/`rocketSpec`/`consumePylonStore` | 서로 다른 agm_var·rocket·bomb 종류를 여러 스테이션에 섞으면 `L.agmKind`·`L.rocketKind`(마지막 값)와 `L.bomb`(첫 값) 하나로 접혀 전 탄이 한 종류 스펙으로 발사될 수 있음 | 실제 발사 스펙 선택이 sim 쪽 `variantAmmo` 소비 로직(검토 완료 파일)에 달려 있어 단기간에 인과 확정 불가.

### 의심(미확인)
- data/profiles.js:4161-4162 `initMissionEnvironment`가 SP 미션 시각·날씨를 `Math.random()`으로 뽑는다. 체크포인트 복원(sim/systems.js:451)에서 재호출되면 날씨가 바뀔 수 있음(미실행).
- data/techtree.js:1841·1858 `resolveEnemyCodeForWorld`가 `Math.random()`을 써서 시드 재현(리플레이·체크포인트 재시작)과 적 구성이 어긋날 수 있음(미실행).
- data/pylons.js:3883 정확해 DFS가 남은 스테이션에 문자열 `'empty'`를 넣는데, empty 옵션이 없는 비잠금 스테이션이면 `resolvePylonOptIdx`가 defaultIdx 무장을 싣는다. 현재 데이터에는 해당 스테이션이 없음(잠재).
- data/pylons.js:4189 `_pylonMeta.selections`에 보정 전 `selections`를 저장한다(보정본 `effSelections` 아님). 읽는 곳을 찾지 못함(잠재).

---

<!-- source: docs/audit_rem_02.md -->
### DTA: public/game/data/core.js, public/game/data/scenarios.js, public/game/data/battlepass.js, public/game/battlepass_ui.js, public/game/data/flavor.js(코드만)

검증 하네스: `%TEMP%\audit2\_h.cjs`, 스크래치 `%TEMP%\audit2\DTA_*.cjs`(battlepass.js 로드 직전·직후 상태 비교는 `DTA_pl.cjs` 부분 로더). 아래 이슈 외에 확인한 것: `setDifficulty`는 6개 난이도 36가지 전환 조합에서 잔존 필드 0(DIFF·BEAM 완전 덮어쓰기, `DTA_t13`), `dens`/`soundSpd` 호출 30여 곳은 모두 미터 단위 `pos[1]`이고 NaN은 생성하지 않고 통과만 시킴, 배틀패스 UI는 `modal.innerHTML` 교체 방식이라 열 때마다 리스너가 쌓이지 않음(오버레이·ESC 리스너는 1회 등록, 열린 동안 main.js:1710·mp/ui.js:2344가 게임 키 입력 차단), BP 티어 보상은 `bpLoad()` 재로드 후 다시 지급되지 않음(`DTA_t18`: T1-2 지급 → 재로드 → 다음 매치는 T3-5만), XP 상한·음수 클램프 정상, 시나리오 대사 1,236줄의 화자·시간 필드와 튜토리얼 48종·적 도감·M7 편대 표·WPN_FLAVOR 231항목(키 중복 0)·데이터 표 NaN 0건.

#### [심각도: HIGH] DTA-01 `_bpAwardSmallKp`가 존재하지 않는 `TECH_TREE_STATE.nationKp`에 적립해 배틀패스 KP 보상·수동 착륙/착함 보너스가 전부 증발
- **위치:** `public/game/data/battlepass.js` > `_bpAwardSmallKp` (L672-673) — `if (!TECH_TREE_STATE.nationKp) TECH_TREE_STATE.nationKp = {};` / `TECH_TREE_STATE.nationKp[nation] = (TECH_TREE_STATE.nationKp[nation] || 0) + amt;`
- **검증:** 재현 (`_bpAwardSmallKp(20,'f16')`·`(35,'f15smtd')` 반환 20/35인데 `TECH_TREE_STATE.kp` 6개국 모두 0 그대로, `nationKp={usa:20,bp:35}`, `saveTechTree()` 저장본에 nationKp 없음. 매치 결과 요약은 `totalKpGained=10`으로 표시)
- **발생 조건:** 멀티 매치 종료로 KP 티어 도달(S1 9티어 90 KP, S2 18티어 180 KP), 수동 착륙(sim/core.js:3671·3696, +20), 수동 착함(sim/systems.js:5677, +25/+35). 화면에는 "+N KP"가 표시된다.
- **근본 원인:** 테크트리 KP는 `TECH_TREE_STATE.kp`·`totalKpEarned`(data/techtree.js:516 `_makeInitialTechTreeState`)이고 `nationKp`는 읽는 곳이 없으며 `saveTechTree()`(L553) 저장 목록에도 없다. 게다가 BP 기체는 `getAircraftNation`(L546)이 `'bp'`를 돌려 정규 국가 밖 칸에 쌓인다.
- **수정 지침:**
  - 불변 조건: 반환값(적립량), `unlockAll`이면 저장 생략(saveTechTree 기존 동작).
  - 핵심 변경: `awardNationKillPoints`(data/techtree.js:1011)와 같은 국가 해석으로 실제 필드에 적립
    ```
    let nation = getAircraftNation(activeAcKey);
    if (TECH_TREE_STATE.kp[nation] == null) nation = TECH_TREE_STATE.kp[TECH_TREE_STATE.bossKpTarget] != null ? TECH_TREE_STATE.bossKpTarget : 'usa';
    TECH_TREE_STATE.kp[nation] = (TECH_TREE_STATE.kp[nation] || 0) + amt;
    TECH_TREE_STATE.totalKpEarned[nation] = (TECH_TREE_STATE.totalKpEarned[nation] || 0) + amt;
    ```
- **사이드 이펙트 주의사항:** 고치면 2차 SIM-07(터치앤고 반복 +20 KP, sim/core.js:3518)이 실제 KP 무한 적립이 되므로 SIM-07 제한과 함께 적용한다. SIM-07의 재현값("usa nationKp +20, +40, +60")은 이 죽은 필드를 측정한 것이다.

#### [심각도: HIGH] DTA-02 XFA-27(S1 Tier 30 최종 보상)에 레이더 프로필이 없어 F-16 APG-68로 동작하고, 정규화 루프가 maxStt 6을 1로 깎음
- **위치:** `public/game/data/battlepass.js` > `registerBattlePassAircraft` 레이더 보완 블록 (L1287-1295, xfa27 항목 없음) / 정규화 루프 (L1317-1319) — `const gen = rp && rp.gen ? rp.gen : 'MECH';` / `if (gen === 'MECH' || gen === 'PD') { ac.maxStt = 1;`
- **검증:** 재현 (`getRadarProfile(AIRCRAFT.xfa27)` → `AN/APG-68(V)9`, MECH, 탐지 88 km·락온 66 km·FOV 60°. 같은 급 adf01은 AESA 225/180 km·84°, x02s 210/168 km. 정의값 `maxStt: 6` → battlepass.js 로드 직후 1, 월드에서 `maxStt(P)`=1)
- **발생 조건:** XFA-27로 출격하는 모든 경우. 시즌 화면이 내세우는 "6표적 동시 교전"(L354)이 STT 1표적이 되고 격납고 MTT 배지(render/ui.js:656)도 사라진다. TWS 일제사격은 `twsSalvoMax: 6`으로 따로 유지된다.
- **근본 원인:** 같은 블록이 f15smtd·f16xl·adf01 프로필은 만들면서 xfa27만 빠뜨렸다. `getRadarProfile`(pylons.js:4439)은 `RADAR_PROFILE.f16`으로 폴백하고, 루프는 `rp`가 없으면 MECH로 보고 가상기(`FICTIONAL_AIRCRAFT_KEYS`)도 STT 1로 고정한다. `FICTIONAL_AIRCRAFT_KEYS` 중 AIRCRAFT에 있는 8종 가운데 프로필 없는 기체는 xfa27뿐이다.
- **수정 지침:**
  - 불변 조건: 다른 기체의 maxStt 정규화 결과(로드 시 124기 변경 내역).
  - 핵심 변경: 루프보다 위(L1293 다음)에 추가. 수치는 x02s·adf01 수준 가상 AESA 예시
    ```
    if (!RADAR_PROFILE.xfa27) RADAR_PROFILE.xfa27 = { gen: 'AESA', radar: 'XFA-27 Multi-Target AESA', detRangeM: 210000, lockRangeM: 168000, fovDeg: 82, lookDownMul: 1.0, stealthDetMul: 1.45, lpi: true, gmti: true, gmtiRangeM: 150000, notchGateMs: 8, notchBlockT: 0.8 };
    ```
- **사이드 이펙트 주의사항:** `isAesaRadarAc`(profiles.js:1418), `getEffectiveRadarRanges`(sensors.js:281), 테크트리 상세 패널 레이더 문구가 함께 바뀐다. 멀티 밸런스(6표적 STT) 확인.

#### [심각도: MEDIUM] DTA-03 `getAirframeCombatProfile`이 적 코드 45개 중 28개와 플레이어 기체 27종을 F-16 프로필로 해석 (F-35A 코드는 Su-35로)
- **위치:** `public/game/data/core.js` > `getAirframeCombatProfile` (L198-202, L209) — `const k = rawKey.toLowerCase();` / `const bfm = BFM_PROFILE[k] || BFM_PROFILE[rawKey] || BFM_PROFILE['16'];` / `const isExperimental = ['x40', 'cfa44', 'pwmk1', 'adfx02'].includes(k);`
- **검증:** 재현 (코드 vs `ENEMY_TYPES[code].model` 결과: '22s' GEN4/74/E8/R6 vs GEN5/92/E10/R9.6, '57s'·'35c'·'k21'·6세대 'fx','gc','fc','kx','pd','pda','f3' 모두 GEN4/74/E8/R6, '35'(F-35A)는 `BFM_PROFILE['35']`=Su-35라 GEN45/87/ONE_CIRCLE. 플레이어 기체 27종(BP 4종, 클래식 14종 등)은 BFM_PROFILE 없음, adf01은 GEN4/74)
- **발생 조건:** OMEGA 난이도 AI 지휘관 `computeLocalOmegaDirective`(ai.js:3062 `P.ac`, L3090 `e.ace || e.code`)의 편대 에너지·선회 점수, 리플레이/AAR 상성 판정(replay.js:257·480·731·746, `evaluateAirframeMatchup` L376).
- **근본 원인:** 호위기 `e.code`는 ENEMY_TYPES 키('22s','57s','ef','rf','16v' 등)인데 함수는 이를 AIRCRAFT/BFM_PROFILE 키로만 찾고, 없으면 `BFM_PROFILE['16']`과 GEN4 기본값으로 조용히 떨어진다. 2차 AIA-06은 ai.js의 다른 호출부(L153·654·2240)만 다뤘다.
- **수정 지침:**
  - 불변 조건: 객체 인자(`P.ac`)와 에이스 키(`e.ace`) 우선 해석.
  - 핵심 변경: 문자열 코드를 모델 키로 먼저 바꾸고, 가상기는 EXPERIMENTAL로 분류
    ```
    const et = !isObj && typeof ENEMY_TYPES !== 'undefined' ? ENEMY_TYPES[rawKey] : null;
    const k = String((et && et.model) || rawKey).toLowerCase();
    const isExperimental = ['x40','cfa44','pwmk1','adfx02'].includes(k) || (typeof FICTIONAL_AIRCRAFT_KEYS !== 'undefined' && FICTIONAL_AIRCRAFT_KEYS.has(k));
    ```
    BP 4종은 battlepass.js 등록부에 `BFM_PROFILE.<key> = {...}`를 추가(scenarios.js:1092 `BFM_PROFILE.cfa44`와 같은 방식).
- **사이드 이펙트 주의사항:** `ACES.su35.code`가 '35'라 코드만 넘기는 호출부가 생기면 F-35A로 해석된다(현재 호출부는 모두 `e.ace` 우선). AIA-06의 `acKeyOf`와 같은 매핑이라 함께 적용하면 일관된다.

#### [심각도: MEDIUM] DTA-04 battlepass.js가 추가한 레이더 프로필 5종에 노치 필드가 없어 해당 기체 레이더가 빔 기동에 노치되지 않음
- **위치:** `public/game/data/battlepass.js` > 레이더 보완 블록 (L1288, L1290-1293) — `if (!RADAR_PROFILE.j15dt) RADAR_PROFILE.j15dt = { gen: 'AESA', radar: 'KLJ-7A / Type 1475 AESA', detRangeM: 205000, ...` (notchGateMs·notchBlockT 없음)
- **검증:** 재현 (`getRadarProfile(AIRCRAFT[k]).notchGateMs` = undefined: j15dt·f15smtd·f16xl·adf01·b2a. 같은 블록의 ac130·bm335는 기존 정의가 있어 48/44)
- **발생 조건:** 플레이어가 j15dt·f15smtd·f16xl·adf01로 출격하고 적기가 빔(노치) 기동할 때(b2a는 a2gOnly라 영향 작음).
- **근본 원인:** `sensors.js:1455` `Math.abs(rrNow) <= rProf.notchGateMs`가 undefined 비교로 항상 거짓이다. 1장 DTB-04(정찰기 4종)와 같은 결손이고, DTB-04가 범위 밖으로 남긴 부분이다.
- **수정 지침:**
  - 불변 조건: 각 프로필의 탐지·락온·GMTI 값.
  - 핵심 변경: 같은 IIFE 정규화 루프의 `if (rp) {`(L1303) 안에 기본값 보충. 이 루프는 techtree.js에서 만든 정찰기 프로필도 순회하므로 DTB-04까지 한 번에 해결된다
    ```
    if (rp.notchGateMs == null) { rp.notchGateMs = rp.gen === 'AESA' ? 14 : rp.gen === 'PESA' ? 24 : 34; rp.notchBlockT = rp.gen === 'AESA' ? 1.4 : rp.gen === 'PESA' ? 1.9 : 2.3; }
    ```
- **사이드 이펙트 주의사항:** AI 쪽 `ai.js:161`도 같은 필드를 읽는다. battlepass.js 이후 파일에서 추가되는 RADAR_PROFILE은 0건(부분 로드 스냅샷)이라 루프 한 곳으로 충분하다.

#### [심각도: LOW] DTA-05 `GUN_MUZZLE_MOUNTS` 미정의로 BP 기체 4종 총구·반동 오프셋이 기총 종류 기본값으로 동작 (ADF-01은 좌우 반전)
- **위치:** `public/game/data/battlepass.js` > `registerBattlePassAircraft` (L1233-1237) — `if (typeof GUN_MUZZLE_MOUNTS !== 'undefined') {` / `GUN_MUZZLE_MOUNTS.f15smtd = { xOff: 1.05, yOff: 0.14 };`
- **검증:** 재현 (실제 [xOff,yOff]: f15smtd [0,-0.35](의도 [1.05,0.14]), f16xl [0,-0.35](의도 [-0.78,0.22]), xfa27 [0.42,-0.08](의도 [0.82,0.10]), adf01 [-0.55,-0.12](의도 [0.90,0.08]. gunName '25mm COFFIN…'이 GUN_BALLISTICS_SPEC에 없어 M61 행 폴백). 총구는 넷 다 `[x, y, 4.4]` 단일, 수렴 800 m)
- **발생 조건:** 네 기체로 기총 사격 시 항상.
- **근본 원인:** 같은 `{xOff, yOff}` 형식의 실제 표는 `AC_GUN_MOUNT_OVERRIDE`(data/profiles.js:496)다. 이 값은 `getGunBallisticsSpec`(L579)을 거쳐 (1) 반동 요·롤 토크 `yawTorque = gs.xOff * …`(sim/core.js:3300-3301)와 (2) `AC_GUN_MUZZLES` 미등록 기체의 총구 `[gs.xOff, gs.yOff, 4.4]`(profiles.js:756-758, aa_missiles.js:634-661)를 정한다. 그래서 f15smtd·f16xl은 반동 요 토크 0에 동체 하부 중앙에서 발사되고, adf01은 반동 방향이 반대다. `AC_GUN_MUZZLES`(L599, `{convergenceM, barrels:[[x,y,z]]}`)와는 형식이 달라 그대로 대입할 수 없다.
- **수정 지침:**
  - 불변 조건: 가드 구조, 기존 `AC_GUN_MOUNT_OVERRIDE` 항목.
  - 핵심 변경: L1233-1237의 `GUN_MUZZLE_MOUNTS` 5곳 → `AC_GUN_MOUNT_OVERRIDE`(값 그대로). AGENTS.md 3항(수렴거리 등록)까지 맞추려면 추가로 `AC_GUN_MUZZLES.f15smtd = { convergenceM: 800, barrels: [[1.05, 0.14, 4.2]] };` 식 4줄.
- **사이드 이펙트 주의사항:** f15smtd·f16xl에 반동 요 토크가 생겨 사격 중 기수 흔들림이 F-15/F-16과 같아진다. adf01 반동 크기는 `GUN_BALLISTICS_SPEC`에 '25mm COFFIN 고속기관포' 행을 넣지 않으면 M61(14.7 kN) 그대로다.

#### [심각도: LOW] DTA-06 `WEAPON_MOUNT_PROFILES` 미정의로 BP 기체 무장 발사 위치가 주익면적 추정 폴백으로 계산됨
- **위치:** `public/game/data/battlepass.js` > `registerBattlePassAircraft` (L1239-1243) — `if (typeof WEAPON_MOUNT_PROFILES !== 'undefined') {` / `WEAPON_MOUNT_PROFILES.f16xl = WEAPON_MOUNT_PROFILES.f16v || WEAPON_MOUNT_PROFILES.f16;`
- **검증:** 재현 (`getWeaponMountProfile` 폴백 halfSpan: f15smtd 6.47(의도 f15ex 6.50), xfa27 6.21(x02s 6.80), f16xl 6.57(f16v 4.95), adf01 6.24(adfx02 7.15). f16xl 윙팁 레일 발사점 x=6.57 m, 실기 반스팬 약 5.2 m)
- **발생 조건:** 네 기체의 미사일·폭탄 발사(`resolveWeaponLaunchMount`, profiles.js:1017, 호출 20여 곳).
- **근본 원인:** 실제 표는 `AC_WEAPON_MOUNT_PROFILE`(profiles.js:907, 같은 `{halfSpan, wingTipY, …}` 형식)이다. 이름이 틀려 `getWeaponMountProfile`(L998)이 `sqrt(S*0.72)` 추정값을 쓴다. 차이는 1.6 m 이하라 시각·초기 궤적 영향만 있다.
- **수정 지침:**
  - 불변 조건: 다른 기체 프로필.
  - 핵심 변경: L1239-1243의 `WEAPON_MOUNT_PROFILES` 9곳 → `AC_WEAPON_MOUNT_PROFILE`.
- **사이드 이펙트 주의사항:** 참조 대입이라 원본 객체를 공유한다(나중에 한쪽을 고치면 둘 다 바뀜). adfx02 복사본의 등 TLS 좌표 `tlsPos:[0,1.35,1.5]`는 현재 폴백(missions.js:5097)과 같아 TLS 발사점은 그대로다(도감의 "기수 TLS"와는 다름). f16xl은 f16v의 4.95 m보다 실기 5.2 m에 맞춘 개별 항목이 더 정확하다.

#### [심각도: LOW] DTA-07 매치 중복 방지 키에 매치 식별자가 없어 같은 방·같은 점수 재경기의 XP가 적립되지 않음
- **위치:** `public/game/data/battlepass.js` > `bpRecordMatchResult` (L717-718) — `` const matchKey = `${matchOverMsg.roomId || 'r'}_${(matchOverMsg.match && matchOverMsg.match.startedAt) || ''}_...`; `` / `if (BP_STATE.processedMatchIds.includes(matchKey)) return null;`
- **검증:** 재현 (같은 roomId·winReason·점수 배열의 두 번째 `match:over` → `null`, 키 `ROOM1__TIME_620,120`, XP 610 그대로)
- **발생 조건:** 같은 방 연속 매치가 같은 종료 사유·같은 점수 배열로 끝날 때(소수 인원 무득점 매치 등). 최근 30개 키가 저장돼 재접속 뒤에도 막힌다.
- **근본 원인:** 서버 `serializeMatchMeta`(electron/mp-server.cjs:1745)에 `startedAt`이 없어 항상 빈 문자열이다. 매치마다 다른 `room.match.seed`(L1851)는 직렬화하지 않는다.
- **수정 지침:**
  - 불변 조건: 같은 `match:over`를 두 번 받을 때의 중복 차단.
  - 핵심 변경: 서버 `serializeMatchMeta` 반환값에 `seed: m.seed` 추가, 클라 키의 `startedAt` 자리를 `(m.seed || m.startedAt || '')`로 교체.
- **사이드 이펙트 주의사항:** 새 키 형식이라 기존 저장 키와 충돌하지 않는다. 클라우드 server.ts가 같은 엔진을 쓰는지 확인(코드확인 범위 밖).

#### [심각도: LOW] DTA-08 M4(고래 사냥) 무전 `firstEscortSunk`·`cruiserSunk` 10줄이 어떤 코드에서도 발동되지 않음
- **위치:** `public/game/data/scenarios.js` > `SCENARIO[3].ingame` (L300 `firstEscortSunk: [`, L309 `cruiserSunk: [`, 미션 이동 후 `SCENARIO[4]`, profiles.js:2216)
- **검증:** 재현 (M4 월드에서 DDG→CG→CVN 순으로 격침 후 `W.radioDone` = `start, fleetAlert, cvnSunk`. 전 파일 `triggerScenarioEvent` 리터럴 98종·동적 12곳 중 두 키 호출 0건)
- **발생 조건:** M4에서 구축함·순양함을 격침할 때 항상(칸의 추격 선언 등 스토리 대사 누락).
- **근본 원인:** 함대 스텝 `stepMission3Fleet`(sim/weapons.js:1369-1383)은 `sunkCount`·`cvnAlive`를 계산하지만 `cvnSunk`만 트리거한다.
- **수정 지침:**
  - 불변 조건: `triggerScenarioEvent`의 `W.radioDone` 1회 보장.
  - 핵심 변경: sim/weapons.js:1370(`cvnAlive` 계산) 다음에 추가
    ```
    if (ships.some((s) => !s.alive && s.shipType === 'ddg')) triggerScenarioEvent(W, 'firstEscortSunk');
    if (ships.some((s) => !s.alive && s.shipType === 'cg')) triggerScenarioEvent(W, 'cruiserSunk');
    ```
- **사이드 이펙트 주의사항:** `firstEscortSunk`에는 칸 생존 전제 대사가 있어 `!W.radioDone.khanKilled` 조건을 함께 건다. 동시 격침 시 무전 큐가 길어진다.

#### [심각도: LOW] DTA-09 XFA-27·ADF-01이 `STORES.internalAc`에 없어 기본 로드아웃이 외부 장착으로 계산됨
- **위치:** `public/game/data/core.js` > `STORES.internalAc` (L811) / `public/game/data/battlepass.js` > `registerBattlePassAircraft` (추가 등록 없음. profiles.js:4351은 j20을 이 방식으로 넣음)
- **검증:** 재현 (HARD xfa27 기본 로드아웃 `storesAgility` stDrag 0.00193(cd0 0.0116의 17%)·roll 0.850, 목록에 넣으면 0·0.887. adf01 0.00149·0.892 → 0·0.922. stealthLock 보유 기체 중 목록 밖은 xfa27·kf21·kf21_b2·sr71a)
- **발생 조건:** 두 기체의 프리셋 로드아웃 출격. HARD 이상 항력·롤 둔화, 전 난이도에서 날개 피격 시 외장 무장 절반 손실(sim/damage.js:257 `isInternalOnly` 거짓), ADF-01 FAEB 탑재 시 내부창 조파항력 감소(sim/core.js:2755) 미적용.
- **근본 원인:** 도감·시즌 설명은 두 기체를 내부 무장창 기체로 정의하지만 BP 등록부가 내부창 목록을 갱신하지 않아 `collectStoreItems`(sim/core.js:569-571)의 `isInternal`이 거짓이다.
- **수정 지침:**
  - 불변 조건: 커스텀 파일런 경로의 스테이션별 `zone` 판정.
  - 핵심 변경: battlepass.js 등록부에 추가
    ```
    if (typeof STORES !== 'undefined' && Array.isArray(STORES.internalAc)) for (const k of ['xfa27', 'adf01']) if (!STORES.internalAc.includes(k)) STORES.internalAc.push(k);
    ```
- **사이드 이펙트 주의사항:** 테크트리 상세 '내부창' 배지(techtree.js:990)가 생긴다. pylons.js의 두 기체 파일런 스키마 zone과 일치하는지 확인.

### 보류 영역 (재분석 필요)
- public/game/multiplayer.js:1219 + public/game/data/core.js:73-92 | 멀티 `newWorld`, `setDifficulty`, `isHardcoreApexDiff` | 멀티 월드를 difficulty 없이 만들어 직전 싱글 난이도가 남는다(재현: omega 후 같은 인자로 생성 시 `DIFF.key='omega'`, `isHardcoreApexDiff()=true`). 미사일 피해표(aa_missiles.js:1254), 재무장 시간(hud.js:4168), 보급 페널티(sim/core.js:3841)가 클라마다 달라질 수 있음 | 원격 플레이어 피해가 `hit:claim`으로 오가는 경로에서 이 표가 쓰이는지 multiplayer.js·서버까지 추적해야 영향이 확정된다.

### 의심(미확인)
- data/core.js:2813-2831 `checkUnlockAllParam`이 `?unlock=all` 1회 방문으로 에이스 해금을 `saveUnlocks()`로 영구 저장한다(main.js:149-156 재적용 블록은 저장하지 않음). MISSION_CLEARS 루프는 scenarios.js 로드 전이라 실행되지 않는다. 디버그 의도인지 미확인.
- 방 규칙 기본값 testNoEnemyFire=true(1차 3장 항목, mp-server.cjs:19, mp/ui.js:1438 체크 기본)이면 `bpRecordMatchResult`(battlepass.js:681-693)가 항상 "테스트 모드 적립 불가"로 끝나 배틀패스가 진행되지 않는다. 1차 항목의 영향 확대라 이슈로 넣지 않음.
- battlepass.js:1031-1035·1091-1095 F-16XL·ADF-01의 `radarRange`·`radarCone`·`radarTrackMax`·`rcsRange`·`irRange`는 읽는 코드가 없다(grep 0건). 설계 수치(예: 76 km)가 RADAR_PROFILE(115 km)과 다르게 무시된다.
- scenarios.js:1623 `CARRIER_CAPABLE_AC`에 xfa27이 없다(도감·AIRCRAFT_CLASS는 "함재 슈퍼플레인"). M4 함재기 전용 필터(core.js:2522)에서 빠진다. 의도 여부 미확인.
- battlepass.js:534 `Object.assign(base.stats, parsed.stats)`가 타입 검증 없이 병합해 손상된 저장본의 문자열 값이 `stats.kills + …`에서 문자열 연결될 수 있다(정상 저장본에서는 발생하지 않음).

---

<!-- source: docs/audit_rem_03.md -->
### MPC: public/game/multiplayer.js, public/game/mp/ui.js, public/game/mp/cutscene.js

재현은 공용 하네스(`%TEMP%\audit2\_h.cjs`)에 가짜 WebSocket(리스너·send 기록)을 끼워 `_MP.connectWs` → `hello:ack` → `room:state` → `match:start` 순으로 서버 메시지를 주입하고 `MP_NET.step`/`stepWorld`를 돌려 확인했다(스크립트 `MPC_h1.cjs`~`MPC_h6.cjs`). 서버 형식은 `electron/mp-server.cjs`의 직렬화 코드를 읽고 맞췄다. 이미 알려진 C5 서버 신뢰 문제, ORD-03, ORD-06은 다시 적지 않았다.

#### [심각도: HIGH] MPC-01 경기 중 재접속하면 hello:ack가 peerId를 새 값으로 덮어써 자기 식별이 깨짐
- **위치:** `public/game/multiplayer.js` > `handleServerMessage` 'hello:ack' (L1658-1660) — `MP_STATE.peerId = msg.peerId;` / `launchMultiplayerWorld` (L1213) — `const me = spawns.find((s) => s.id === MP_STATE.peerId) || spawns[0];`
- **검증:** 재현 — 매치 진입 후 close → 예약된 재접속 실행 → open에서 `session:resume`(P1/T1) 전송 확인 → 서버 순서대로 hello:ack(P9), session:resumed(P1), room:state, match:start(resumed) 주입. 결과: `peerId='P9'`, 내 기체가 spawns[0]인 P0의 su27·RED 팀·P0 위치로 생성, P1(나 자신)이 적대 원격 엔티티로 추가, victimId P1 격추 메시지 후에도 로컬 `alive=true`.
- **발생 조건:** 매치 중 연결이 끊겨 1.8초 뒤 자동 재접속(L410-413)이 성공할 때마다.
- **근본 원인:** 서버는 새 연결마다 새 id의 hello:ack를 먼저 보내고(mp-server.cjs:3280-3286), session:resume 처리 뒤 원래 id를 `session:resumed`(:3316)로 알린다. 클라이언트는 hello:ack로 peerId·sessionToken을 무조건 덮고 `session:resumed` 케이스가 없다. 이후 `=== MP_STATE.peerId` 비교(스냅샷 자기 항목, 피격, 격추, 리스폰)가 모두 빗나가고 다음 재접속 토큰도 무효가 된다.
- **수정 지침:**
  - 불변 조건: 최초 접속의 hello:ack 처리, 재접속 실패 시 새 세션으로 전환.
  - 핵심 변경:
    ```
    // 'open'에서 session:resume 전송 직후: MP_STATE._resumePending = true;
    case 'hello:ack': if (MP_STATE._resumePending) { MP_STATE._freshHello = msg; break; } /* 기존 처리 */
    case 'session:resumed': MP_STATE._resumePending = false; MP_STATE._freshHello = null; break;
    // 'error' code RESUME_FAILED: _freshHello의 peerId/token 적용, inMatch=false, exitMultiplayerToHangar()
    ```
- **사이드 이펙트 주의사항:** 재개용 match:start(mp-server.cjs:3318-3340)는 `branch`·`alive`·`isAwacs`를 싣지 않는데 `launchMultiplayerWorld`는 월드를 새로 만들고 세 분기 모두 `P.alive = true`(L1362, L1378, L1411)로 둔다. 리스폰 대기 중 재접속하면 즉시 부활하고 지상군은 `me.aircraft` 전투기로 생성되며 텔레메트리·킬피드가 초기화된다(보류 영역 2).

#### [심각도: HIGH] MPC-02 같은 기체·프리셋으로 재출격하면 탄약·연료가 보충되지 않음
- **위치:** `public/game/multiplayer.js` > `handleServerMessage` 'player:respawn' (L2756-2757) — `P.fuel = P.fuelMax || P.fuel;` / `if (P.st && P.stMax) Object.assign(P.st, P.stMax);`
- **검증:** 재현 — TDM F-15C, `aim9·gun·cm = 0`, 연료 300 lb로 만든 뒤 같은 기체·프리셋으로 player:killed → player:respawn: P 재사용(`rebuilt=false`), aim9 0 / gun 0 / cm 0 / 연료 300 그대로. `P.stMax`·`P.fuelMax`는 public/game 전체에서 대입되는 곳이 없다(읽기 L1186, L2756-2757, L3043뿐).
- **발생 조건:** 재출격 화면에서 기체·프리셋·커스텀 파일런을 바꾸지 않고 재출격할 때(L2696 재생성 조건이 거짓인 기본 경로).
- **근본 원인:** 존재하지 않는 필드로 보급해 두 줄이 모두 무동작이다. 재출격 화면 안내(ui.js:725 "재출격 시 선택한 무장으로 탄약 완충")와도 다르다.
- **수정 지침:**
  - 불변 조건: 기체·프리셋 변경 시 `makePlayer` 재생성 경로, AWACS 비무장 처리(L2758).
  - 핵심 변경:
    ```
    - P.fuel = P.fuelMax || P.fuel;
    - if (P.st && P.stMax) Object.assign(P.st, P.stMax);
    + refillAllPlayerWeapons(W, P);   // MPC-08 수정본 기준(프리셋·커스텀·연료·드롭탱크)
    ```
- **사이드 이펙트 주의사항:** `refillAllPlayerWeapons`(L3039)는 `P.st`를 새 객체로 바꾼다. WVR 제한(MPC-14)을 이 뒤에 다시 적용해야 한다. 같은 블록의 엔진 상태 잔존은 ORD-06 범위다.

#### [심각도: HIGH] MPC-03 공중급유기 충돌 사망이 서버에 보고되지 않아 리스폰이 오지 않음
- **위치:** `public/game/multiplayer.js` > `stepMpTankerAndRunway` (L3098-3106) — `if (dCore < 38) {` … `P.hp = 0;` / `P.alive = false;`
- **검증:** 재현 — TDM에서 급유기 중심 10 m에 배치 후 1스텝: `alive=false`, player:crash 0건. 이어서 300틱(stepWorld+MP_NET.step): player:crash 0건, state:update 중단, `respawnOpen=false`, 서버 스냅샷(alive:true, respawnT 0) 수신 후 HP만 100으로 돌아오고 alive는 false 유지.
- **발생 조건:** 공중급유 접근 중 급유기와 38 m 이내로 겹칠 때(모든 모드, 공방전은 서버 구동 급유기도 동일).
- **근본 원인:** `killAc`를 거치지 않고 필드만 바꿔 MP 분기의 `MP_NET.sendCrash`(sim/core.js:1658-1664)가 호출되지 않는다. 서버는 살아 있다고 보고 리스폰 타이머를 돌리지 않으며, 클라이언트는 `P.alive`가 false라 상태 전송(L2909)도 멈춘다. HUD는 "0.0초 후 자동 리스폰"을 계속 표시한다(hud.js:3724-3728).
- **수정 지침:**
  - 불변 조건: 급유기 격추·45초 재등장, 충돌 이펙트·메시지.
  - 핵심 변경:
    ```
    - P.hp = 0;
    - P.alive = false;
    + if (typeof killAc === 'function') killAc(W, P, '공중급유기 충돌 추락');
    + else { P.hp = 0; P.alive = false; }
    ```
- **사이드 이펙트 주의사항:** 사인 문자열에 '추락'이 있어야 ADF-11F 코어 분리 분기(core.js:1629-1635)를 타지 않는다(분리를 허용할지는 정책 결정). 서버 `player:crash`(mp-server.cjs:4080)가 player:killed를 방송하는지 확인.

#### [심각도: HIGH] MPC-04 기본 방 설정에서 적 인간 플레이어의 미사일이 피격자 화면에 생성되지 않음
- **위치:** `public/game/multiplayer.js` > 'weapon:fire' (L1836) — `const m = launch(W, shooter, msg.wpnKey, tgt);` / 플래그 L1248-1250 — `const testNoFire = rules.testNoEnemyFire !== false;` … `w.testNoEnemyFire = testNoFire;` / 호출 대상 sim/aa_missiles.js:256 — `if (owner && owner.side === 1 && isTestCeasefire(W)) {`
- **검증:** 재현 — rules에 testNoEnemyFire 없음(서버 기본 true, mp-server.cjs:19): P2의 weapon:fire(aim120 → P1) 주입 시 `W.missiles` 증가 0, 직접 `launch` 호출은 `alive:false` 스텁만 반환. `W.testNoEnemyFire=false`면 1발 생성(owner.isRemotePlayer, tgt=W.player).
- **발생 조건:** 로비 기본값(ui.js:1438 체크됨)인 '적 AI 무장 발사 억제'가 켜진 방에서 적 팀(FFA는 전원) 인간 플레이어가 미사일을 쏠 때마다.
- **근본 원인:** 원격 적 플레이어는 side 1 escort로 만들어진다(L433-434). AI용 휴전 플래그가 인간 발사 복제까지 막아 피격자에게는 RWR·MAWS 경보, 회피·기만 대상이 없고, 사수 클라이언트의 hit:claim 피해만 도착한다.
- **수정 지침:**
  - 불변 조건: AI 적기·SAM·기지 방공의 휴전 동작, 배틀패스 테스트 모드 판정(battlepass.js:682-684).
  - 핵심 변경 (호출 대상 한 줄, 또는 호출부에서 플래그를 잠시 내리는 방식):
    ```
    - if (owner && owner.side === 1 && isTestCeasefire(W)) {
    + if (owner && owner.side === 1 && !owner.isRemotePlayer && isTestCeasefire(W)) {
    ```
- **사이드 이펙트 주의사항:** 같은 `side === 1` 휴전 패턴이 aa_missiles.js:602(기총), sp_weapons.js:445에도 있으나 원격 인간은 현재 그 경로로 복제되지 않는다. 호출부 방식이면 URL `?test` 조건(core.js:4)도 함께 우회해야 한다. 1차 문서 3장의 "서버 testNoEnemyFire 기본값 true"를 고쳐도 호스트가 테스트 모드를 켜면 같은 문제가 남는다.

#### [심각도: HIGH] MPC-05 스냅샷 복사에서 ewMode·chaffSeq·dfmCounter가 빠져 PvP 기만체·재밍·DFM 카운터가 복제되지 않음
- **위치:** `public/game/multiplayer.js` > 'world:snapshot' (L1766-1784) — `MP_STATE.remoteSnapshots.set(p.id, { pos: p.pos, vel: p.vel, … rxT: now });` / 사용부 `stepMultiplayerClient` (L2867, L2874, L2885, L2890)
- **검증:** 재현 — 서버 형식대로 P2에 `ewMode:'SPOT', chaffSeq:940, dfmCounter:{seq:2}` 전송: 저장된 스냅샷에 세 필드 모두 undefined, 1틱 후 기만체 0·`ent.ewMode='ESM'`·`_radarJamLevel` 0·sigVapor 0. 같은 값을 스냅샷에 직접 넣으면 기만체 4, 'SPOT', 재밍 0.505, vapor 1.
- **발생 조건:** PvP에서 상대가 채프·플레어를 뿌리거나 SPOT/BARRAGE 재밍을 켜거나 DFM 카운터 기동을 할 때마다.
- **근본 원인:** 서버는 세 필드를 보낸다(mp-server.cjs:3178-3181). 클라이언트의 필드별 복사에서 누락됐다. 기만체 복제 경로는 이것뿐이다(weapon:fire `kind:'cm'`을 보내는 코드가 없음). 그래서 내 미사일은 인간 상대의 기만체에 절대 속지 않는다.
- **수정 지침:**
  - 불변 조건: 기존 필드 복사와 rxT 갱신.
  - 핵심 변경:
    ```
      rg: p.rg || null,
    + ewMode: p.ewMode || 'ESM',
    + chaffSeq: p.chaffSeq || 0,
    + dfmCounter: p.dfmCounter || null,
    ```
- **사이드 이펙트 주의사항:** chaffSeq는 `1000 − 잔여 cm`(L2939)이라 첫 스냅샷에 가짜 사출 1회가 나고, 보급으로 cm이 늘면 이전 최대값을 넘을 때까지 복제되지 않는다. 엔티티 생성 시 `_lastChaffSeq`를 첫 값으로 두고 값이 줄면 재동기화한다. 재밍은 `MP_NET.step`이 stepWorld 뒤(main.js:3147-3153)에 쓰고 sensors.js:1339가 다음 틱에 덮어쓰므로 AIB-03과 같은 수정이 있어야 레이더에 반영된다.

#### [심각도: HIGH] MPC-06 경기 중 나간 플레이어가 살아 있는 정지 표적으로 영구히 남음
- **위치:** `public/game/multiplayer.js` > 'world:snapshot' (L1726) — `for (const p of (msg.peers || [])) {` (스냅샷에 없는 피어를 지우는 코드 없음) / `stepMultiplayerClient` (L2840-2861)
- **검증:** 재현 — P2를 뺀 스냅샷을 보낸 뒤 2초 진행: `W.mpPeers`·`remoteSnapshots`에 P2 유지, 엔티티가 `W.escorts`에 `alive=true`로 남고 마지막 위치+vel×0.25(z 9060)에서 정지.
- **발생 조건:** 경기 중 다른 플레이어가 방을 나갈 때(서버가 `room.players`에서 삭제, mp-server.cjs:3225). 흔한 상황.
- **근본 원인:** 피어 집합의 차이를 계산하지 않는다. 남은 엔티티는 레이더·미사일·AI 봇·기지 대공의 표적이 되지만 hit:claim은 서버에서 무시된다. 적 봇 보충(L2971 `oppHumans`)도 떠난 인간을 계속 세어 봇이 덜 채워진다.
- **수정 지침:**
  - 불변 조건: 재접속 대기 피어(서버가 `connected:false`로 계속 보냄)는 유지.
  - 핵심 변경 (스냅샷 루프 뒤):
    ```
    const seen = new Set((msg.peers || []).map((p) => p.id));
    for (const [pid, rec] of W.mpPeers) if (!seen.has(pid)) {
      rec.ent.alive = false; const arr = rec.hostile ? W.escorts : W.wingmen;
      const i = arr.indexOf(rec.ent); if (i >= 0) arr.splice(i, 1);
      W.mpPeers.delete(pid); MP_STATE.remoteSnapshots.delete(pid);
    }
    ```
- **사이드 이펙트 주의사항:** 살아 있는 엔티티를 배열에서 바로 빼면 WPN-04(레이더 트랙·STT 잔존) 조건이 되므로 `alive=false`로 먼저 처리하거나 WPN-04 수정과 함께 적용한다. `W.mpPeerList`(스코어보드)는 스냅샷 값이라 영향 없음.

#### [심각도: HIGH] MPC-07 MP 재보급의 "기체 내구도 100% 복구"가 실제로 적용되지 않음 (`resetAirSubsystems` 미정의 + HP 서버 원복)
- **위치:** `public/game/multiplayer.js` > `stepMpTankerAndRunway` (L3211-3212) — `P.hp = Math.round((P.ac.hp || 100) * ((doc && doc.hullMul) || 1));` / `if (typeof resetAirSubsystems === 'function') resetAirSubsystems(P);` / HP 덮어쓰기 'world:snapshot' (L1746-1748) — `W.player.hp = Math.min(W.player.hpMax, p.hp);`
- **검증:** 재현 — 공방전 중앙 활주로(레이더 아군 점령)에 정지, 동체 ratio 0.6·좌엔진 파괴·엔진 화재·`engExtinguished.L`·HP 55로 만든 뒤 5초: 보급 완료(`mpRunwayRearmDone`), HP 100, 그러나 동체 0.6·engL dead·화재 1·소화 차단 그대로. 이어서 서버 형식 스냅샷(hp 55) 1개에 HP 55로 복귀.
- **발생 조건:** 공방전 진영·중앙 활주로, 헬리패드, FARP 보급(L3209)마다.
- **근본 원인:** (1) `resetAirSubsystems`는 어디에도 없어 부위 손상·화재·엔진 차단/소화/폭발·열손상이 남는다(다음 피탄 때 damage.js가 부위 비율로 HP를 다시 계산). 후보 중 `initSubsystems`(damage.js:113)·`initAirSubsystems`(:670)는 `subsys`가 있으면 아무것도 안 하고, `repairAirSubsystems`(:704)는 AI용이라 8개 부위와 `engFuelCut.L/R`만 지우며 eng1~6·로터·소화/폭발/열손상을 놓친다. 플레이어용으로 맞는 것은 `repairAllSubsystemsExceptCockpit(P)`(damage.js:158, SP 보급이 사용: missions.js:3749, :4475)이며 ORD-06이 제안한 엔진 필드 초기화를 이미 포함한다. (2) HP는 서버 권위인데 이 경로는 서버에 아무것도 보내지 않는다. `state:update`에는 HP가 없고(mp-server.cjs:3819-3860) 서버 보급 핸들러도 없어 다음 스냅샷(50~75 ms)에서 원래 HP로 돌아간다.
- **수정 지침:**
  - 불변 조건: 보급 시간(3.2초 × 교리 배율), 무장·연료 보급, 메시지.
  - 핵심 변경:
    ```
    + if (typeof repairAllSubsystemsExceptCockpit === 'function') repairAllSubsystemsExceptCockpit(P);
    + const ck = P.subsys && P.subsys.cockpit; if (ck) { ck.dmg = 0; ck.ratio = 0; ck.sev = 0; ck.dead = false; }
    + P.hp = P.hpMax || Math.round((P.ac.hp || 100) * ((doc && doc.hullMul) || 1));
    - if (typeof resetAirSubsystems === 'function') resetAirSubsystems(P);
    + sendWs({ type: 'player:field_repair', source: rearmSource });  // 서버: 위치 검증 후 peer.hp = peer.hpMax (신규)
    ```
- **사이드 이펙트 주의사항:** 순서가 중요하다(`repairAllSubsystemsExceptCockpit`가 damage.js:181에서 HP를 콕핏 비율로 덮음). 서버 핸들러는 SRV 범위다. `P.ac.hp × hullMul`은 서버 `hpMax`(로비가 보낸 `ac.hp`)보다 커질 수 있어 `P.hpMax` 기준이 안전하다. ORD-06(리스폰 엔진 상태)도 같은 함수로 해결된다.

#### [심각도: HIGH] MPC-08 MP 보급이 출격과 다른 프리셋 목록을 써서 보급 후 무장 구성이 바뀜
- **위치:** `public/game/multiplayer.js` > `refillAllPlayerWeapons` (L3039-3048) — `const baseL = (P.loadout) || (P.ac.loadouts && P.ac.loadouts[P.loadoutIdx || 0]) || …;` / `P.st = loadoutStores(P.ac, baseL);`
- **검증:** 재현 — 해상 공방전 F-16 프리셋 0 출격 `aim120=0, bomb=4` → AWACS RESUPPLY(awacs:skill) 수신 후 `aim120=4, bomb=0`. `P.loadout`은 존재하지 않는다(makePlayer는 `customLoadout`만 둠, core.js:324). 전 기체에서 `loadoutsOf(ac, 3|5)[0]`과 `ac.loadouts[0]`의 탄수가 다른 조합 222건.
- **발생 조건:** 활주로·헬리패드·FARP 보급(L3210)과 AWACS RESUPPLY 스킬(L3243)마다.
- **근본 원인:** 출격(`makePlayer`, core.js:299-302)은 `loadoutsOf(ac, mission)`을 쓰는데 보급은 기본 `ac.loadouts`를 쓴다. 커스텀 파일런(`P.customLoadout`)도 무시하고 `variantAmmo`·`pylonItems`·드롭탱크를 복구하지 않는다. SP `stepResupply`(core.js:3870-3893)는 셋 다 처리한다.
- **수정 지침:**
  - 불변 조건: AWACS 비무장 분기(L3041-3045), 교리 연료 배율.
  - 핵심 변경:
    ```
    const list = loadoutsOf(P.ac, W.mission || (W.mpConquestIsNaval ? 3 : 5));
    - const baseL = (P.loadout) || (P.ac.loadouts && P.ac.loadouts[P.loadoutIdx || 0]) || …;
    + const baseL = P.customLoadout || list[clamp(P.loadoutIdx || 0, 0, list.length - 1)];
      P.st = loadoutStores(P.ac, baseL);
    + if (baseL && baseL._pylonMeta) { /* core.js:3884-3893과 같은 pylonItems·variantAmmo·dropTank 복구 */ }
    ```
- **사이드 이펙트 주의사항:** AIB-04/AIB-05와 같은 계열의 네 번째 사본이다. 보급 뒤 WVR 제한(MPC-14) 재적용. `P.bombArms`(core.js:3883)도 맞춰야 CCRP 연발이 유지된다.

#### [심각도: HIGH] MPC-09 존재하지 않는 `MP_STATE.room.conquest`를 읽어 AWACS 기지 대공 진입이 불가능하고 레이더 점령 시간이 0
- **위치:** `public/game/multiplayer.js` > `getFriendlyBaseAaPos` (L3829), `isEnemyAsmThreatActive` (L3843), `stepMpTelemetry` (L4615) — `const cq = MP_STATE.room && MP_STATE.room.conquest;`
- **검증:** 재현 — 공방전, `W.mpIsAwacs=true`, 적이 레이더 점령(`W.mpMatch.conquest.radarSite.owner='RED'`): `canUseAwacsBaseAa` → ok:false, 사유 "레이더 사이트를 점령했을 때만". `MP_STATE.room.conquest`에 같은 객체를 넣으면 ok:true. 레이더 사이트 안 5초 비행: `radarCapSec` 0 → 넣은 뒤 5.0.
- **발생 조건:** 공방전 AWACS 지휘관이 [F5]를 누를 때 항상. 모든 공방전 플레이어의 '공역 통제' 뱃지 집계.
- **근본 원인:** room:state는 conquest를 `match.conquest`에만 싣는다(mp-server.cjs:1741, 1772). 클라이언트·서버 어디에서도 `room.conquest`를 만들지 않는다(전체 grep 3곳이 모두 읽기). 기지 대공 위치도 기지 좌표 대신 폴백(0, ±28000)이 된다.
- **수정 지침:**
  - 불변 조건: 해상전 호위함 기준, 저공 지원 중 차단, 수리 대기.
  - 핵심 변경 (세 곳 동일):
    ```
    - const cq = MP_STATE.room && MP_STATE.room.conquest;
    + const cq = (W && W.mpMatch && W.mpMatch.conquest) || (MP_STATE.room && MP_STATE.room.match && MP_STATE.room.match.conquest);
    ```
- **사이드 이펙트 주의사항:** `serializeConquestState`(mp-server.cjs:1383-1460)에 `bases[team].pos`, `isNaval`, `aliveEscorts`, `radarSite.owner/pos/radius`가 모두 있어 형식이 맞는다. 기지 대공이 처음으로 실제 동작하므로 CIWS 탄(`W.bullets`, L4234)·SAM 생성 경로와 밸런스를 확인한다.

#### [심각도: HIGH] MPC-10 AI AWACS 자동 지휘가 한 번도 동작하지 않고 시작 즉시 사망 1로 기록됨
- **위치:** `public/game/multiplayer.js` > `stepAiAwacsAndBotStats` (L4320-4323) — `const awAlive = !awEnt || awEnt.alive !== false;` … `if (!awAlive) continue;` / 초기값 `launchMultiplayerWorld` (L1293) — `BLUE: { deployed: false, alive: false, …`
- **검증:** 재현 — 인간 AWACS 없는 공방전을 호스트로 60초 진행: awacs:skill 전송 0건, hvtCd·dlCd가 초기값(18/34)에서 그대로, score 0, deaths 1. bot:stats_sync의 AI AWACS 행이 `d1 s0`.
- **발생 조건:** 인간 AWACS 지휘관이 없는 팀이 있는 모든 공방전(호스트가 실행).
- **근본 원인:** `mpAwacs[team].alive`는 '전장에 나와 있음'을 뜻한다(대기 궤도 false, CLIMB_OUT 종료 시 L3306에서 다시 false). 이를 격추 여부로 써서 대기 상태에서 모든 스킬이 막히고, DL_BOOST가 나가지 않으니 alive가 true가 될 기회도 없다. `wasAlive` 초기값이 true라 첫 틱에 `deaths++`.
- **수정 지침:**
  - 불변 조건: 인간 지휘관 팀 제외, 스킬 쿨다운 값, 2.5초 통계 동기화.
  - 핵심 변경:
    ```
    // stepMpAwacs의 entRef 격추 분기(L3379)에 추가: aw.shotDown = true;
    - const awAlive = !awEnt || awEnt.alive !== false;
    + const awAlive = !(awEnt && awEnt.shotDown);
    ```
- **사이드 이펙트 주의사항:** 서버 awacs:skill 방송이 `team`을 송신자 팀(`peer.team`)으로 덮는다(mp-server.cjs:5307-5320). 호스트가 보낸 적 팀 AI 스킬이 호스트 팀 스킬로 퍼지므로 서버에서 호스트 송신 시 `msg.team`을 허용해야 한다. 적 팀 HVT 후보 `W.allies`(L4356)는 MP에서 항상 빈 배열이라 `W.wingmen`으로 바꾼다.

#### [심각도: HIGH] MPC-11 호스트의 bot:stats_sync가 적 인간 플레이어를 AI 행으로 중복 보내고 아군 AI는 빠뜨림
- **위치:** `public/game/multiplayer.js` > `stepAiAwacsAndBotStats` (L4391) — `if (!e || e.isRemotePeer) continue;` / (L4417-4418) — `collectPool(W.allies, myT);` `collectPool(W.escorts, oppT);`
- **검증:** 재현 — TDM 호스트, 적 인간 P2 + 적 봇 3 + 아군 봇 3: 전송 행 `BOT_11|RED|HUMAN_FOE`, `BOT_BOT_RED_…_0~2`. 아군 봇(W.wingmen 3기)은 0행, `W.allies.length=0`. 원격 엔티티 플래그는 `isRemotePlayer=true`, `isRemotePeer` 없음.
- **발생 조건:** 적 인간이 1명 이상인 모든 MP 매치에서 호스트가 2.5초마다.
- **근본 원인:** 원격 엔티티 플래그 이름이 다르고(`isRemotePlayer`), MP의 아군은 `W.wingmen`에 있는데 `W.allies`(newWorld의 빈 배열)를 읽는다. 서버는 이 행을 `aiRoster`에 넣어 최종 스코어보드에 합친다(mp-server.cjs:5370-5400, 2054-2060). 인간 복제 행은 생존 2.5초마다 +14점이 쌓여 10분이면 약 3,360점이 되어 MVP 컷신·결과 화면 상위를 차지한다.
- **수정 지침:**
  - 불변 조건: 적 AI 봇과 AI AWACS 행 전송.
  - 핵심 변경:
    ```
    - if (!e || e.isRemotePeer) continue;
    + if (!e || e.isRemotePlayer) continue;
    - collectPool(W.allies, myT);
    + collectPool(W.wingmen, myT);
    ```
- **사이드 이펙트 주의사항:** 이미 서버에 쌓인 `BOT_<숫자>` 행은 매치가 끝날 때까지 남는다. 아군 봇이 처음 보드에 들어가므로 `buildClassMvpsFromResult`(cutscene.js:9-) MVP 분포가 바뀐다.

#### [심각도: HIGH] MPC-12 결과 화면의 '방 나가기'가 MP 월드를 떠나지 않아 격납고로 돌아갈 방법이 없음
- **위치:** `public/game/mp/ui.js` > `bindOverlayEvents` 'leaveRoom' (L1942-1946) — `sendWs({ type: 'room:leave' });` `MP_STATE.room = null;` / `public/game/multiplayer.js` 'room:left' (L1682-1689)
- **검증:** 코드확인 — 결과 화면 버튼(ui.js:1089 `data-act="leaveRoom"`, 로비는 :1526), 'room:left'는 `inMatch=false`만 하고 `exitMultiplayerToHangar`를 부르지 않음. `exitMultiplayerToHangar` 호출부는 room:state LOBBY+inMatch(L1696-1698)와 `leaveMatchToLobby`(L5163) 둘뿐. main.js의 재시작·격납고 키는 모두 `!W.isMultiplayer` 조건(L2371-2372, 2415, 2421)이고, MP에서는 일시정지가 매 프레임 해제된다(main.js:3135 `if (W && W.isMultiplayer && view.paused) view.paused = false;`). KeyL은 격납고에서만 동작(L2119).
- **발생 조건:** 매치 종료 후 비호스트가 호스트의 로비 복귀를 기다리지 않고 결과 화면에서 '방 나가기'를 누를 때.
- **근본 원인:** 같은 버튼이 로비용 처리만 한다. 오버레이를 닫으면 `W.over='MP_OVER'`인 MP 월드에 남고 새로고침 외에는 SP로 돌아갈 수 없다.
- **수정 지침:**
  - 불변 조건: 로비(매치 전) 나가기 동작.
  - 핵심 변경:
    ```
    const wasInMatch = MP_STATE.inMatch;
    sendWs({ type: 'room:leave' });
    MP_STATE.room = null; MP_STATE.matchResult = null; MP_STATE.inMatch = false;
    if (wasInMatch && typeof window.exitMultiplayerToHangar === 'function') window.exitMultiplayerToHangar();
    renderMpOverlay();
    ```
- **사이드 이펙트 주의사항:** 'room:left'에서도 활성 월드가 MP면 같은 복귀를 하면 다른 경로(서버 강퇴 등)까지 막을 수 있다. MVP 컷신 진행 중이면 `finishMvpCutscene(true)` 선행.

#### [심각도: MEDIUM] MPC-13 `getAircraftRole` 미정의로 수송헬기 공병 활주로 복구 상태가 매 프레임 꺼짐
- **위치:** `public/game/multiplayer.js` > `stepMpTankerAndRunway` (L3138) — `const myRole = (typeof getAircraftRole === 'function' && P.ac) ? getAircraftRole(P.ac.key) : '';` / (L3190) — `P.heliRepairActive = false;`
- **검증:** 재현 — 공방전, uh60m(`getAircraftRoleClass('uh60m').id = 'TRANSPORT_HELI'`)이 마비된 아군 활주로 위 20 m 호버, `heliRepairActive=true`: 1프레임 뒤 false, 2초간 heli:runway_repair 0건. `getAircraftRole`을 임시로 `getAircraftRoleClass(k).id`로 정의하면 유지되고 2.5초에 2건 전송.
- **발생 조건:** 지상 공방전에서 아군 활주로가 마비됐을 때 수송헬기가 [X] 공병 복구를 켤 때.
- **근본 원인:** 역할이 항상 ''라 L3176 조건이 거짓이고 else(L3189-3191)가 매 프레임 플래그를 지운다. 지금은 ORD-05 때문에 [X] 자체가 꺼져 가려져 있고, ORD-05를 고쳐도 키 입력 1회의 즉시 펄스(heli_physics.js:838-839)만 남아 서버 부스트가 3.6초(mp-server.cjs:4313)마다 끊기며 HUD(hud.js:4050)도 비활성으로 보인다.
- **수정 지침:**
  - 불변 조건: 복구 범위·속도·고도 조건, 1.2초 펄스 간격.
  - 핵심 변경 (같은 IIFE의 L28 `getRoleMetaForAc`가 `getAircraftRoleClass(key).id` 문자열을 돌려줌):
    ```
    - const myRole = (typeof getAircraftRole === 'function' && P.ac) ? getAircraftRole(P.ac.key) : '';
    + const myRole = P.ac ? getRoleMetaForAc(P.ac.key) : '';
    ```
- **사이드 이펙트 주의사항:** ORD-05(heli_physics.js:764, :820), HUD-04(hud.js:4009)와 같은 교체라 함께 적용해야 [X] 토글과 HUD가 일치한다.

#### [심각도: MEDIUM] MPC-14 WVR 프리셋 제한이 재출격·보급에서 풀림
- **위치:** `public/game/multiplayer.js` > `launchMultiplayerWorld` (L1251-1255) — `if (rules.presetLimit === 'WVR' && w.player && w.player.st) {` / 'player:respawn' 재생성 (L2698) — `const rebuilt = makePlayer(true, nextPresetIdx, nextAcKey, respawnMission, false, nextCustom);`
- **검증:** 재현 — WVR TDM F-15C: 출격 `aim120 0 / aim7 0` → 프리셋 1로 재출격 `aim7 8` → F-16으로 재출격 `aim7 4`. MPC-08 재현에서 보급 후 `aim120 4`도 같은 원인.
- **발생 조건:** presetLimit 'WVR' 방에서 재출격 때 기체·프리셋을 바꾸거나, 공방전 보급(MPC-08)이 일어날 때.
- **근본 원인:** 제한을 출격 1회에만 `P.st`에 적용한다. 재생성(`makePlayer`)·`refillAllPlayerWeapons`는 제한을 모른다. 서버도 검사하지 않는다.
- **수정 지침:**
  - 불변 조건: ALL/BVR/CONQUEST 프리셋 동작.
  - 핵심 변경:
    ```
    function applyMpPresetLimit(W, P) {
      if (!W.mpRules || W.mpRules.presetLimit !== 'WVR' || !P || !P.st) return;
      P.st.aim120 = 0; P.st.aim7 = 0; P.st.kh69 = 0; P.st.kh47 = 0; P.st.ashm = 0;
    }
    // L1251-1255 대체, L2700(재생성 직후)과 refillAllPlayerWeapons 끝에서 호출
    ```
- **사이드 이펙트 주의사항:** 커스텀 파일런은 `variantAmmo`로 발사를 판정하므로(aa_missiles.js:420) 같은 키를 0으로 맞춰야 한다. MPC-02 수정과 같은 지점.

#### [심각도: MEDIUM] MPC-15 MP 텔레메트리가 `W.mpPeers` 레코드와 빈 `W.allies`를 읽어 AWACS ESM·아군 재밍 페널티가 항상 0
- **위치:** `public/game/multiplayer.js` > `stepMpTelemetry` (L4597-4604) — `for (const al of (W.allies || []))` / `if (r && r.alive && !r.hostile && V.dist(awPos, r.pos) <= 55000)`, (L4636, L4643) — `if (!r || !r.alive) continue;` / `applyAwacsSkillEvent` (L3239) — `const allyCnt = 1 + (W.allies ? … : 0) + (… .filter((r) => r && r.alive && !r.hostile) …)`
- **검증:** 코드확인 — `W.mpPeers` 값은 `{ ent, hostile, data }`(L1423, L1427, L1791)라 `r.alive`·`r.pos`가 없다. MP의 아군은 `W.wingmen`(원격 아군 L1426, AI L1490)에만 있고 `W.allies`는 newWorld의 빈 배열(core.js:819)이며 MP에서 채우는 곳이 없다(MPC-11 재현에서 `W.allies.length=0`).
- **발생 조건:** 공방전 AWACS 지휘관의 저공 ESM 지원, 광역(BARRAGE) 재밍 사용, AWACS RESUPPLY 사용 시.
- **근본 원인:** `awacsEsmSec`과 `ewFriendlySec`이 항상 0, `awacsResupplied`는 스킬당 고정 10이다. 그래서 '최고 지휘관'(awacsCmdScore)은 재보급 횟수만, '전파 통제관'(ewNetSec)은 아군 재밍 페널티 없이 판정된다(뱃지 정의 L4768, L4782).
- **수정 지침:**
  - 불변 조건: 적 쪽 집계(`W.escorts` 순회)와 배수.
  - 핵심 변경:
    ```
    // W.wingmen에 원격 아군 인간과 아군 AI가 모두 들어 있으므로
    - for (const al of (W.allies || [])) {          // L3239, L4597, L4643
    + for (const al of (W.wingmen || [])) {
    // W.mpPeers 순회 두 곳(L4601-4603, L4635-4640)은 삭제 (적 인간은 W.escorts에서 이미 집계)
    ```
- **사이드 이펙트 주의사항:** 같은 레코드 오용이 `collectBaseAaTargets`(L3958-3963)에도 있으나 적 인간이 `W.escorts` 루프로 이미 잡혀 동작 영향은 없다. 서버 상한(mp-server.cjs:5349-5351).

#### [심각도: LOW] MPC-16 `getMpClassRole` 미정의로 AI 편대장 선정이 '공중우세기 우선'을 무시하고 leaderId·leaderCallsign이 어긋남
- **위치:** `public/game/multiplayer.js` > `launchMultiplayerWorld` AI 편대 편성 (L1589-1590, L1603, L1612) — `const rA = (typeof getMpClassRole === 'function' && a.ac) ? … : 0;` / `leaderId: members[0] ? members[0].id : null,`
- **검증:** 재현 — 아군 AI [su75, f15, a10, su25sm3]: 편대장 'Su-75'(MULTIROLE, 최고 세대), 구성원 role 전부 'MULTIROLE'(실제 MULTIROLE/FIGHTER/ATTACK/ATTACK). `typeof getMpClassRole === 'undefined'`.
- **발생 조건:** 서버 편대 목록이 없을 때 로컬 AI 편대를 만드는 모든 공방전(L1578).
- **근본 원인:** 역할 비교가 항상 0이라 세대 순으로만 정렬된다. `leaderId`는 정렬 전 `members[0]`, `leaderCallsign`은 정렬 후 `sorted[0]`이라 서로 다른 기체를 가리킬 수 있다. 영향은 AWACS 지도·HUD의 편대장 표시(hud.js:1250, :5660)와 지령 메시지(L3540)에 한정된다(members[].role 사용처 없음).
- **수정 지침:**
  - 불변 조건: 4기 1편대 분할, 세대 2차 정렬.
  - 핵심 변경 (L28 `getRoleMetaForAc`는 문자열 id 반환으로 `=== 'FIGHTER'` 비교와 'MULTIROLE' 기본값이 그대로 맞음):
    ```
    - const rA = (typeof getMpClassRole === 'function' && a.ac) ? (getMpClassRole(a.ac.key) === 'FIGHTER' ? 1 : 0) : 0;
    + const rA = (a.ac && getRoleMetaForAc(a.ac.key) === 'FIGHTER') ? 1 : 0;   // rB, L1603 role 동일
    - leaderId: members[0] ? members[0].id : null,
    + leaderId: (members.find((m) => ldr && m.botSlot === ldr.botSlot) || members[0] || {}).id || null,
    ```
- **사이드 이펙트 주의사항:** 서버 `resolveAircraftRole`(mp-server.cjs:208)은 서버 전용이라 클라이언트에서 쓸 수 없다.

#### [심각도: LOW] MPC-17 재출격 패널이 지상군 필드명을 잘못 읽어 항상 MBT(E-737) 사양을 표시
- **위치:** `public/game/mp/ui.js` > `renderRespawnOverlay` (L612) — `const sSpec = W.player.surfSpec || (… getSurfaceSpec(W.player.surfClass || 'MBT', W.player.surfAwacsType || 'e737', …))`, (L624) `W.player.surfClass === 'APC'`
- **검증:** 코드확인 — `initSurfacePlayer`는 `P.surfaceClass`, `P.surfaceSpec`, `P.awacsType`를 쓴다(surface_units.js:584-586). `surfSpec`·`surfClass`·`surfAwacsType`은 public/game에서 대입되는 곳이 없다.
- **발생 조건:** 공방전 지상·해상 병과가 격파되어 재출격 패널을 볼 때.
- **근본 원인:** 필드명 오기로 실제 병종·진영과 무관하게 MBT/E-737 사양(이름, PT, 속도, 내구도, 주무장)이 표시되고 APC [G]·MLRS [M] 조작 안내가 나오지 않는다.
- **수정 지침:**
  - 불변 조건: 패널 레이아웃.
  - 핵심 변경:
    ```
    - W.player.surfSpec || (… getSurfaceSpec(W.player.surfClass || 'MBT', W.player.surfAwacsType || 'e737', …))
    + W.player.surfaceSpec || (… getSurfaceSpec(W.player.surfaceClass || 'MBT', W.player.awacsType || 'e737', …))
    // L624의 W.player.surfClass 두 곳 → W.player.surfaceClass
    ```
- **사이드 이펙트 주의사항:** `sSpec.displayName`·`cost`·`maxKmh`·`mainWeaponName` 필드가 `getSurfaceSpec` 반환값에 있는지 확인.

#### [심각도: LOW] MPC-18 AWACS 로컬 전적이 승리 사유가 같은 연속 매치를 같은 매치로 보고 누락
- **위치:** `public/game/mp/cutscene.js` > `buildClassMvpsFromResult` (L136-137) — `if (MP_STATE.isAwacs && MP_STATE._lastAwacsStatMatchId !== (mr.matchId || mr.winReason)) {`
- **검증:** 코드확인 — match:over에는 `matchId`가 없다(mp-server.cjs:2071-2079: roomId, winner, winReason, humanCount, match, scoreboard).
- **발생 조건:** AWACS로 두 매치를 연속으로 치렀고 두 매치의 `winReason` 문자열이 같을 때(예: 같은 승리 조건).
- **근본 원인:** 중복 방지 키가 사실상 `winReason`이라 두 번째 매치의 `fs_awacs_stats_v1` 승·전 기록이 빠진다. 로비의 "내 AWACS n승/n전"(ui.js:1491)이 틀린다.
- **수정 지침:**
  - 불변 조건: 결과 화면 재렌더링 때 중복 기록하지 않는 동작.
  - 핵심 변경:
    ```
    // launchMultiplayerWorld: MP_STATE._curMatchId = `${startMsg.roomId}_${startMsg.seed}`;
    - … !== (mr.matchId || mr.winReason)) {
    + … !== (mr.matchId || MP_STATE._curMatchId || mr.winReason)) {
    ```
- **사이드 이펙트 주의사항:** 재접속 match:start(resumed)도 같은 seed를 보내므로 키가 유지된다(mp-server.cjs:3322).

### 보류 영역 (재분석 필요)
- `multiplayer.js:1289, 2454-2472` + `mp/ui.js:1476-1479` + `mp-server.cjs:4840, 4872, 5283-5300` | `launchMultiplayerWorld`, 'awacs:vote_state'/'awacs:role', 로비 AWACS 블록 | `MP_STATE.isAwacs`는 공방전 로비 렌더·투표 메시지에서만 갱신되고 방 이탈·모드 변경 때 지워지지 않는다. 이전 공방전 지휘관이 TDM 등 다른 방에 들어가면 `w.mpIsAwacs=true`로 비무장 AWACS 출격이 될 수 있다(match:start의 `me.isAwacs`는 무시) | 서버 `peer.isAwacs`도 방 이동 시 초기화되지 않아 클라이언트·서버 중 어느 쪽 기준으로 고칠지 결정이 필요
- `multiplayer.js:1206-1652` + `mp-server.cjs:3318-3340, 3510-3536` | `launchMultiplayerWorld`, session:resume·late join | 재개·난입 match:start가 월드를 통째로 재생성: alive·branch 누락으로 사망자 부활·지상군의 전투기 생성, 텔레메트리 초기화, 호스트 재접속 시 봇이 새 `mpBotId`로 재생성되어 서버 aiRoster에 중복 행 | 서버 페이로드 형식과 클라이언트 월드 수명이 함께 바뀌어야 함(MPC-01 수정 후 재검증)
- `multiplayer.js:2479-2491, 3253-3262` | 'host:world_sync', `applyAwacsSkillEvent` DL_BOOST | 적 팀 DL_BOOST마다 `mkAc` AWACS 엔티티를 `W.escorts`에 추가하고 지우지 않으며, 이 엔티티는 `isMpBot`이지만 `mpBotSlot`·`mpBotTeam`이 없어 비호스트의 봇 동기화 매칭(`undefined === undefined`)에 걸릴 수 있다 | MPC-10 수정 후에야 DL_BOOST가 실제로 발생하므로 그 뒤 동작 확인 필요

### 의심(미확인)
- WebSocket 'close' 핸들러(L404-415)가 닫힌 소켓이 현재 소켓(`MP_STATE.ws`)인지 보지 않아, 열린 소켓을 `connectWs`로 교체하면 옛 소켓의 늦은 close가 새 연결의 `connected`·`pingTimer`를 지우고 경기 중이면 재접속 루프를 만들 수 있다. 현재 UI에서 경기 중 `connectWs` 경로는 찾지 못했다.
- 'match:over'(L2796-2816)가 `inMatch`·roomId를 확인하지 않아 방을 나간 직후 도착한 match:over가 격납고 위에서 MVP 컷신·배틀패스 정산을 실행할 수 있다(경쟁 조건).
- `stepMultiplayerClient`의 `ent.alive = snap.alive`(L2844)가 player:killed/player:respawn으로 바꾼 원격기 생사를 다음 스냅샷(50~75 ms)까지 되돌린다.

---

<!-- source: docs/audit_rem_04.md -->
### APP: public/game/main.js, public/game/render/ui.js, public/game/sfx.js, public/game/bgm.js

#### [심각도: HIGH] APP-01 SFX 엔진이 음소거·마스터 볼륨 설정을 읽지 않아 엔진·기총·폭발·경보음이 항상 기본 음량으로 재생
- **위치:** `public/game/sfx.js` > `getVolSettings` (L37-46) — `const muted = !!us.sfxMuted;` / `us.sfxVol != null ? clampV(Number(us.sfxVol), 0, 1) : 0.72`
- **검증:** 재현(필드 부재) + 코드확인. 하네스에서 `Object.keys(USER_SETTINGS)` = `masterVolume,bgmVolume,muted,bgmMuted,hudCompact,voiceWarnings,glocEnabled,graphicsQuality,autoPauseOnBlur`. `sfxMuted/sfxVol/sfxEngineVol/sfxWeaponVol/sfxRwrVol`은 public/game 전체에서 sfx.js만 읽고, 쓰는 곳이 없다.
- **발생 조건:** 격납고 `🔊 SFX / 🔇 MUTE` 버튼(ui.js:423 → main.js:764 `toggleMute`), 일시정지 메뉴 음소거(hud.js:5438)·마스터 볼륨 슬라이더(main.js:753 `setMasterVolume`)를 쓴 뒤의 모든 비행.
- **근본 원인:** 설정 객체(main.js:723)의 필드명은 `muted`/`masterVolume`인데 SFX는 없는 `sfx*` 필드를 읽어 항상 기본값(마스터 0.72)으로 버스 게인을 건다. `beep`·RWR 큐·음성 경보(`effectiveAudioGain`)와 BGM(`getTargetUserVolume`)은 설정을 따르므로, 음소거해도 SFX 엔진(엔진 루프, 버핏, IR 그로울, 기총, 미사일 발사, 폭발, 소닉붐, RWR 펄스, PULL UP·화재 경보)만 계속 울린다. 버튼 라벨이 'SFX'라 사용자가 바로 체감한다.
- **수정 지침:**
  - 불변 조건: 버스별 기본 비율(엔진 0.65, 무장 0.85, RWR 0.75), `applyBusVolumes`의 매 프레임 램프 방식.
  - 핵심 변경:
    ```
    const muted = !!(us.muted || us.sfxMuted);
    const base = us.sfxVol != null ? clampV(Number(us.sfxVol), 0, 1) : 0.72;
    const mv = typeof us.masterVolume === 'number' ? clampV(us.masterVolume, 0, 1) : 1;
    const master = muted ? 0 : base * mv;
    ```
- **사이드 이펙트 주의사항:** `applyBusVolumes`는 `updateFlight`(비행 중)에서만 불리므로 격납고에서 바꾼 값은 다음 출격 첫 프레임에 반영된다. 일시정지 메뉴 테스트 버튼(main.js:1441, :1444)이 음소거를 자동 해제하는 동작과 충돌 없음.

#### [심각도: MEDIUM] APP-02 Alt(자유 시점)를 누른 채 포커스를 잃으면(Alt+Tab) 자유 시점과 시커 카메라 슬레이브가 풀리지 않음
- **위치:** `public/game/main.js` > `autoPauseOnFocusLoss` (L3025) — `for (const k in keys) keys[k] = false;` / `syncModifierKeys` (L3012, Ctrl·Shift만 처리)
- **검증:** 재현. `view.look = true`에서 `autoPauseOnFocusLoss()` → `{look: true, lookYaw: 0.7, paused: true, AltLeft: false}`. 이어 `syncModifierKeys({altKey:false,...})`, `togglePauseMenu(false)` 후에도 `look: true`.
- **발생 조건:** 비행 중 Alt를 누른 채 창 전환(Alt+Tab 등)해 Alt keyup이 다른 창으로 가는 경우. Windows에서 흔한 조작.
- **근본 원인:** 자유 시점은 Alt keydown(L1856)에서 켜고 Alt keyup(L3008)에서만 끈다. blur/visibilitychange 핸들러는 `keys`·`mouseDown`만 지우고 `view.look`·`lookYaw/Pitch`·포인터락을 그대로 둔다(주석은 Alt도 처리한다고 쓰지만 분기가 없다). 복귀 후 `frame`이 매 프레임 `W.player.seekDir = CAM.f`(L3146)를 넣어 HMD IR 시커(sensors.js:1784)·AGM/TGP 지점·폭탄 조준·AI 시선 판정(ai.js:3999)이 카메라 방향을 따르고, 마우스 이동은 시점 회전(L2492)으로 가서 `pickTrack`(L2497)이 동작하지 않는다. Alt를 다시 눌렀다 뗄 때까지 지속된다. 우클릭 홀드 중 blur 시 `view.zoom = 2.5`도 같은 이유로 남는다.
- **수정 지침:**
  - 불변 조건: Alt 홀드 중 자유 시점·포인터락, 일시정지 시 키 초기화.
  - 핵심 변경:
    ```
    // autoPauseOnFocusLoss 안, 그리고 syncModifierKeys 안에서 e.altKey === false 일 때
    if (view.look) { view.look = false; view.lookYaw = 0; view.lookPitch = 0;
      try { if (document.exitPointerLock) document.exitPointerLock(); } catch (_) {} }
    if (!view.map) view.zoom = 1;   // (blur 경로만)
    ```
- **사이드 이펙트 주의사항:** `syncModifierKeys`는 keydown 캡처에도 등록돼 있다(L3022). Alt keydown 이벤트 자체는 `altKey === true`라 해제되지 않는다. 지상 유닛·기지 대공 포인터락(L2972, L2997)은 `view.look`과 무관. 우클릭 줌은 L3002.

#### [심각도: MEDIUM] APP-03 결과 화면에서 리플레이 스튜디오를 열면 엔진·버핏·IR 시커 루프음이 리플레이 내내 울림
- **위치:** `public/game/main.js` > `frame` (L3105) — `if (typeof REPLAY_UI !== 'undefined' && REPLAY_UI.active) { ... requestAnimationFrame(frame); return; }`
- **검증:** 코드확인. 루프 게인을 내리는 함수는 `SFX.silenceLoops`(sfx.js:188)뿐이고 호출부는 main.js:3128(스토리), :3137(일시정지·격납고), sfx.js:283(사망)뿐이다. replay.js에는 호출이 없다(`openReplayStudio` L1377-1386은 `REPLAY_UI.active = true`만 설정).
- **발생 조건:** 플레이어 생존 상태의 `W.over`(CLEAR, 시간 초과 등)에서 [E](main.js:2362) 또는 결과 화면 `openFullReplay`(L2861)로 리플레이를 연다.
- **근본 원인:** `W.over` 뒤에도 일시정지·격납고가 아니면 `SFX.updateFlight`가 매 프레임 루프 게인을 비행 값으로 유지한다(updateFlight에 `W.over` 가드 없음). 리플레이 분기는 그보다 먼저 return해 `updateFlight`도 `silenceLoops`도 부르지 않으므로 마지막 `setTargetAtTime` 값(스로틀 0.8 기준 터빈 0.069·배기 0.104, IR 선택 시 그로울 0.022~0.048, sfx.js:301-324)이 리플레이를 닫을 때까지 유지된다.
- **수정 지침:**
  - 불변 조건: 리플레이 분기의 early return 구조, BGM 처리(L3095 `replayActive`).
  - 핵심 변경:
    ```
    if (typeof REPLAY_UI !== 'undefined' && REPLAY_UI.active) {
      if (window.SFX && window.SFX.silenceLoops) window.SFX.silenceLoops();
      ...
    ```
- **사이드 이펙트 주의사항:** 리플레이를 닫으면(replay.js:1409) 다음 프레임 `updateFlight`가 다시 게인을 올린다(정상). 격납고에서 연 리플레이는 이미 무음이라 영향 없음.

#### [심각도: MEDIUM] APP-04 이어하기(영속 체크포인트)로 재개한 뒤 '현재 미션 재시작'을 누르면 격납고에서 선택돼 있던 다른 기체로 재출격
- **위치:** `public/game/main.js` > `restartCurrentSortie` (L1398) — `setWorld(mk(curMs));` / `resumePersistedCheckpoint` (L1606)는 `sel.mission`·`sel.diff`·`sel.spMode`만 갱신
- **검증:** 재현. f15로 M1 비행 중 영속 체크포인트 저장 → 격납고 `sel.ai`=0(f4e) → `resumePersistedCheckpoint()` 후 `W.player.ac.key`=`f15` → `restartCurrentSortie()` 후 `f4e`.
- **발생 조건:** 격납고 이어하기 카드/[C](ui.js:807)로 SP 체크포인트(missions.js:4635, systems.js:1726)를 재개 → 일시정지 메뉴 '↻ 현재 미션 재시작'(hud.js:5553). 재개 전 격납고 선택이 체크포인트 기체와 다르면 항상 발생.
- **근본 원인:** 재개 경로는 `bm.acKey`·`bm.loadoutIdx`·`bm.customLoadout`으로 `newWorld`를 직접 만들지만, 재시작은 `mk()`가 격납고 인덱스(`orderList[sel.ai]`, `sel.lo[sel.ai]`, `getActiveCustomLoadoutFor`)로 다시 만든다. 재개한 출격의 부팅 정보가 월드에 남지 않는다.
- **수정 지침:**
  - 불변 조건: 격납고에서 직접 출격한 미션의 재시작은 기존 `mk(curMs)`.
  - 핵심 변경:
    ```
    // resumePersistedCheckpoint: newWorld 직후 baseW._bootMeta = bm;
    // restartCurrentSortie 맨 앞(훈련 분기 다음):
    if (W && W._bootMeta) { const nw = buildWorldFromBootMeta(W._bootMeta); nw._bootMeta = W._bootMeta;
      setWorld(nw); thr = W.player.thr; CAM.init = false; briefing = false; return; }
    // buildWorldFromBootMeta = resumePersistedCheckpoint의 newWorld({...}) 부분을 분리(loadCheckpoint 없이)
    ```
- **사이드 이펙트 주의사항:** M6.5 재개(L1611 `effM`)는 `newWorld(mission 6)` 뒤 `loadCheckpoint`가 6.5로 바꾸므로, 재시작 시 6.5 분기(L1412-1416 `mk(6.5)`)와의 우선순위를 정한다. `bm.diffKey`는 SYS-02 때문에 현재 항상 `normal`이므로 SYS-02 수정과 함께 검증한다.

#### [심각도: MEDIUM] APP-05 아레나에서 추락 후 F7 '리스폰·재보급'을 누르면 추락 지점에서 되살아나 첫 틱에 다시 사망
- **위치:** `public/game/main.js` > keydown 아레나 F7 분기 (L2199) — `W.over = null; W.phase = 'COMBAT'; P.alive = true; P.hp = P.ac.hp;` 다음 `resupplyArenaPlayer(W)`(L545)
- **검증:** 재현. 아레나(f4e, FREE) 30틱 비행 → AGL 2m·하강 60m/s로 지면 충돌(`W.over='DEAD'`, `CRASH: 기어 미전개 접지`) → F7 분기 4줄 실행 → `alive: true, AGL 1m, vel 0/-29.9/60, W.aar 유지` → 다음 `stepWorld` 0번째 틱에 다시 `alive:false, over:'DEAD'`.
- **발생 조건:** 아레나(미션 11)에서 지면·해면 충돌로 사망한 뒤 F7. 공중 격추 뒤 F7은 사망 위치·절반 속도로 살아나고 부위 손상(`P.subsys`)·화재·`P.ejected`가 그대로 남는다(코드확인).
- **근본 원인:** F7 분기는 생존 중 '적 재배치 + 재보급'용으로 작성돼 위치·자세·속도, 부위 손상, 사출 상태, `W.aar`를 복구하지 않는다. `resupplyArenaPlayer`도 무장·연료·쿨다운만 채운다. 메시지는 "내 기체 무장·체력 완전 복구 완료!"라고 표시한다.
- **수정 지침:**
  - 불변 조건: 생존 중 F7(적 재배치·재보급)과 F8/F9 동작, 아레나 설정(`sel.arena`).
  - 핵심 변경:
    ```
    if (e.code === 'F7') {
      if (!P.alive) { const wv = W.arenaWave || 1; setWorld(makeArenaWorld());
        W.arenaWave = wv; if (wv > 1) spawnArenaEntities(W, wv);
        thr = W.player.thr; CAM.init = false; beep(780, 0.07, 0.04); return; }
      ... 기존 생존 중 분기 ...
    ```
- **사이드 이펙트 주의사항:** `makeArenaWorld`는 `sel.arena`를 읽는다. F8/F9가 `sel.arena.infAmmo/god`를 동기화하므로(L2209, L2216) 값은 유지된다. 지형 플래그(`MISSION3/4/45_ACTIVE`)는 `makeArenaWorld`가 다시 설정한다(L493-495).

#### [심각도: LOW] APP-06 미정의 `DIFF_KEY` 때문에 APEX M1 비행 중 디버그 치트 입력 분기가 동작하지 않음 (bgm.js:16은 실영향 없음)
- **위치:** `public/game/main.js` > `checkDebugCheatKey` (L1663) — `(typeof DIFF_KEY !== 'undefined' && DIFF_KEY === 'apex')` / `public/game/bgm.js` > `getBgmDifficultyTier` (L16) — `if (typeof DIFF_KEY !== 'undefined' && DIFF_KEY) k = DIFF_KEY;`
- **검증:** 재현. `typeof DIFF_KEY` = `undefined`. `newWorld({difficulty:'apex', mission:1})` 후 `DIFF.key`=`apex`. `briefing=false`에서 `cheatcodefordebug` 17자를 넣어도 소비 0건, `_debugCheatIdx` 0 유지. 조건을 `DIFF.key === 'apex'`로 바꾸면 참. BGM은 인자 없이 `BGM.getDifficultyTier()`를 불러도 apex=2·omega=2·normal=1로 정상(다음 줄 `DIFF.key` 폴백이 같은 값). 프레임 루프는 항상 `diffKey: sel.diff`(main.js:3101)를 넘긴다.
- **발생 조건:** APEX M1 비행 중 치트 코드 입력. 격납고 분기(`sel.diff === 'apex'`)는 정상.
- **근본 원인:** 현재 난이도 키는 `DIFF.key`(data/core.js:73. `setDifficulty`가 `DIFFICULTIES[key]`의 소문자 `key`를 복사)다. 비행 중에는 `newWorld`가 `setDifficulty(opt.difficulty)`(sim/core.js:804)를 먼저 부르므로 keydown 시점의 `DIFF.key`는 월드 난이도와 같다. 형식(소문자 키)도 비교값 `'apex'`와 일치한다.
- **수정 지침:**
  - 불변 조건: 격납고 분기 조건, BGM 트랙 선택 결과.
  - 핵심 변경:
    ```
    // main.js:1663
    ... && W.mission === 1 && (typeof DIFF !== 'undefined' && DIFF.key === 'apex') && ...
    // bgm.js:16 줄 삭제(바로 아래 DIFF.key 분기가 같은 역할)
    ```
- **사이드 이펙트 주의사항:** 수정 후 APEX M1 비행 중에는 `c` 다음 키부터 시퀀스가 맞는 동안 단축키가 소비된다(예: `c`→`h`면 도움말 토글이 먹힌다, L1690). sim/systems.js:409(SYS-02)도 같은 교체.

#### [심각도: LOW] APP-07 SFX에 없는 `railgun`·`laser`·`boom`·`exp` 메서드를 호출해 보스 특수무장 효과음이 전부 무음
- **위치:** `public/game/sfx.js` > `SFX` 객체 (L272-437, 정의 메서드: `unlock, silenceLoops, updateFlight, playSonicBoom, playGun, playMissileLaunch, playExplosion, playHitConfirm, playPsmCounter, playAsmGate, playRedLock`). 호출부: `sim/missions.js:1123`, `:4111`, `sim/systems.js:3095` `SFX.railgun()`, `sim/systems.js:1547` `SFX.laser()`, `:2784` `SFX.boom()`, `sim/missions.js:5707` `SFX.exp()`
- **검증:** 재현. 로드 후 `typeof SFX.railgun/exp/laser/boom` 모두 `undefined`. 호출부는 전부 존재 가드라 예외 없이 건너뛴다.
- **발생 조건:** 레일건·레이저·대형 폭발 이벤트가 나는 보스전마다.
- **근본 원인:** 호출부가 기대하는 메서드명이 SFX 공개 API에 없다.
- **수정 지침:**
  - 불변 조건: 기존 메서드 시그니처.
  - 핵심 변경:
    ```
    railgun() { playTone(220, 0.35, 0.22, 'sawtooth', busWeapon, 60); playNoiseBurst(0.4, 0.26, 'bandpass', 2400, 300, 0.9, busWeapon); },
    laser()   { playTone(1900, 0.25, 0.08, 'sine', busWeapon, 1400); },
    boom()    { SFX.playExplosion(0, true); },
    exp()     { SFX.playExplosion(0, false); },
    ```
- **사이드 이펙트 주의사항:** 호출부가 플레이어와의 거리를 넘기지 않아 감쇠가 없다. 필요하면 호출부(sim/*)에 거리 인자를 추가한다. `unlocked` 전에는 무시된다(정상).

#### [심각도: LOW] APP-08 SFX 공력 버핏이 존재하지 않는 `P.gLoad`·`P.airbrake`를 읽어 고G·에어브레이크 버핏음이 나지 않음
- **위치:** `public/game/sfx.js` > `updateFlight` (L308, L311) — `const gLoad = Math.abs(P.gLoad || 1);` / `(P.airbrake ? 0.35 : 0)`
- **검증:** 코드확인. `gLoad`·`airbrake` 필드는 public/game 전체에서 이 두 줄에만 있다. 실제 필드는 `p.G`(sim/core.js:3064, heli_physics.js:697)와 `p.brake`(sim/core.js:2592).
- **발생 조건:** 모든 비행. `gLoad`가 항상 1이라 `(gLoad - 3.5)` 항이 0이고, 버핏은 코브라·AoA 리미터 해제·VIFF·DFM 반격 중에만 난다.
- **근본 원인:** 필드명 불일치.
- **수정 지침:**
  - 불변 조건: 버핏 강도 공식.
  - 핵심 변경:
    ```
    const gLoad = Math.abs(P.G || 1);
    ... + (P.brake && !P.onGround ? 0.35 : 0)
    ```
- **사이드 이펙트 주의사항:** 지상 활주 중 휠 브레이크도 `p.brake`라 `!P.onGround` 조건을 둔다.

#### [심각도: LOW] APP-09 새 월드로 바꿔도 `lastHit`이 초기화되지 않아 다음 출격 첫 프레임에 명중 확인음이 한 번 울림
- **위치:** `public/game/main.js` > `frame` (L3174) — `if (W.hitSeq !== lastHit) { lastHit = W.hitSeq; ... beep(760, 0.10, 0.055); }` / `setWorld` (L937)
- **검증:** 코드확인. `newWorld`는 `hitSeq: 0`(sim/core.js:820)으로 시작하고 `lastHit`(L944)은 `setWorld`에서 건드리지 않는다.
- **발생 조건:** 명중이 1회 이상 있었던 출격 뒤 재시작·다음 미션·훈련·MP 진입 등 `setWorld` 후 첫 비행 프레임.
- **근본 원인:** 프레임 간 비교용 이전 값이 월드 수명주기와 분리돼 있다. 새 월드의 `W.hitInfo`가 null이라 일반 명중음 분기로 간다.
- **수정 지침:**
  - 불변 조건: 같은 월드 안의 명중음 동작.
  - 핵심 변경:
    ```
    function setWorld(nextW) { W = nextW; window.W = nextW; lastHit = (nextW && nextW.hitSeq) || 0; resetRwrAudio(); return W; }
    ```
- **사이드 이펙트 주의사항:** `let lastHit`(L944)은 `setWorld` 정의(L937)보다 아래지만 첫 호출은 로드 완료 뒤 이벤트 핸들러에서 일어나므로 TDZ 문제 없음. 체크포인트 재개는 같은 월드를 쓰므로 영향 없음.

### 보류 영역 (재분석 필요)
- `public/game/bgm.js:982-990, 426-458, 314-323, 563-573, 669-740` | `initStorage`, `scanDesktopFolder`, `getTrackSources`, `playTrack`/`tryLoadCandidate` | 로드 직후(`?mission=` 직접 진입 등) IndexedDB·Electron 폴더 스캔이 끝나기 전에 `syncWorld`가 트랙을 시작하면 정적 파일 후보만으로 시도하고, 모두 실패하면 `currentId`가 그대로 남아 트랙이 바뀔 때까지 사용자 음원으로 재시도하지 않을 수 있다 | 실제 브라우저의 IndexedDB 완료 시점과 첫 프레임 순서를 하네스(더미 IndexedDB·Audio)로 재현할 수 없다.
- `public/game/render/ui.js:2923-5616` | `drawAasObj`, `drawSubmarineObj`, `drawSituationalTutorial`, `drawAc130Hud`, `drawRearTurretHud`, `drawTopDownDamageDoll`, `drawCarrierArrestingWires3D`, `drawXanxusObj`, `drawChandelierObj`, `drawStonehengeObj` | 렌더 전용 함수로 훑기만 했다. 게임 상태 쓰기는 `W.env._lightMul`(L5671, 렌더 전용 world.js:939만 읽음)과 `tut.hits` 초기화뿐임을 grep으로 확인했으나 수치·성능은 정밀 검토하지 않았다 | 보스 모델 좌표계(`xanxusToWorld` 등)와 sim 측 상태 필드가 얽혀 있어 시간 내 인과 확인이 어렵다.

### 의심(미확인)
- 미션 탭·SP 모드 전환(main.js:131, :137, :2037, :2646, :2821)은 `sel.lo`만 초기화하고 인덱스 기반 `sel.acUp`·`sel.dropTank`는 남긴다. 기체 순서가 다른 M4(함재기 전용)·M5(AC_ORDER4)로 바꾸면 같은 인덱스의 다른 기체에 파생형 토글이 넘어갈 수 있다(드롭탱크는 sim/core.js:312에서 재검증됨).
- F-35C를 도감에서 U로 3단계(Nuke, `sel.acUp=2`)까지 돌린 뒤 격납고로 나오면, 격납고·출격은 `!!2`로 F-35B인데 keydown의 `acCur`(main.js:1981)는 `f35c_nuke`라 W/S의 `deactivateCustomPylons`·Q의 `canEquipDropTank`가 다른 키를 대상으로 한다.
- `inp.pitch/roll/yaw` 평활 상태(main.js:3071)가 `setWorld` 후에도 남아, 조종간을 당긴 채 재시작하면 새 월드 첫 0.3초가량 잔여 입력이 들어갈 수 있다.
- `togglePauseMenu`(main.js:1383)는 음성 경보 큐를 비우지 않아(blur 경로 L3034만 `speechSynthesis.cancel`) P/ESC 일시정지 직후 대기 중이던 경보 음성이 일시정지 화면에서 재생될 수 있다.
- BGM `getTargetUserVolume`(bgm.js:608)은 음소거만 반영하고 `masterVolume`은 곱하지 않는다. 별도 BGM 슬라이더가 있어 의도일 수 있으나 APP-01 수정 시 마스터 볼륨 의미를 통일할지 결정이 필요하다.

---

<!-- source: docs/audit_rem_05.md -->
### RND: public/game/render/world.js, public/game/render/aircraft_gl.js, public/game/render/aircraft_rig.js, public/game/render/aircraft_models.js

검증 환경: 공용 하네스(`%TEMP%\audit2\_h.cjs`). 시간 측정은 Node 기준이며 더미 ctx라 래스터 비용은 빠져 있다. `aircraft_models.js`는 빌더·헬퍼 함수를 읽고, 모델 테이블 149개는 하네스로 정점 유한성·면 정점 수·빈 모델·기체 키 대응·리그 출력(상태 7종)을 검사했다(빈 모델 0, 3정점 미만 면 0, 모델 없는 AIRCRAFT 키 0, 잘못된 ENEMY_TYPES/ACES 모델 키 0).

#### [심각도: CRITICAL] RND-01 원격 플레이어가 BOMB 표에 없는 `wpnKey`로 폭탄 발사를 보내면 받는 모든 클라이언트의 렌더 루프가 멈춘다
- **위치:** `public/game/render/world.js` > `drawBombObj` (L3927) — `r = Math.max(2.5, (BOMB[b.type].radius * 0.12 * FOCAL) / c[2]);` / 생성부 `public/game/multiplayer.js` > 'weapon:fire' (L1914, L1919) — `const Bspec = (... BOMB[msg.wpnKey]) ? BOMB[msg.wpnKey] : null;` / `type: msg.wpnKey || 'gbu31',`
- **검증:** 재현
- **발생 조건:** 멀티 매치에서 `weapon:fire { kind: 'bomb', wpnKey: <BOMB에 없는 키> }`가 도착할 때. 서버는 `cleanStr(msg.wpnKey, 32, 'aim120')`(mp-server.cjs:3930)만 하고 그대로 중계한다. 조작된 클라이언트나 BOMB 키가 다른 버전의 클라이언트가 보내면 된다.
- **근본 원인:** 미사일 분기는 `WPN[msg.wpnKey]`를 확인하지만(multiplayer.js:1828) 폭탄 분기는 `Bspec`이 null이어도 객체를 `W.bombs`에 넣는다. `drawBombObj`는 `BOMB[b.type]`을 확인 없이 읽는다. 하네스에서 같은 모양의 객체(`type: 'mk82'`, `'zzz'`)를 넣으면 `stepWorld`는 통과하고 `drawWorld`가 `TypeError: ... reading 'radius' at drawBombObj (world.js:3927)`로 끝난다. `main.js:3197` `renderFrame` 호출에 try가 없어 `requestAnimationFrame(frame)`(L3198)이 다시 예약되지 않는다.
- **수정 지침:**
  - 불변 조건: 정상 키(`P.bombType`, bombs.js:173)의 원격 폭탄 복제와 요격(`weapon:intercepted`) 동작.
  - 핵심 변경 (수신부 검증 + 렌더 방어 둘 다):
    ```
    // multiplayer.js L1914(Bspec 계산) 다음 줄: 모르는 폭탄은 복제하지 않는다
    if (!Bspec) break;
    // world.js L3927
    const Bs = BOMB[b.type]; const r = Math.max(2.5, ((Bs ? Bs.radius : 20) * 0.12 * FOCAL) / c[2]);
    ```
- **사이드 이펙트 주의사항:** 같은 무확인 패턴이 `drawCcip`(world.js:4297 `const B = BOMB[P.bombType]`)과 미사용 함수 `storesLine`(L4451)에 있다. 로컬 `P.bombType`은 현재 로드아웃 검사에서 모두 BOMB 키였다. 서버(mp-server.cjs:3930)에서 `kind`별 허용 키 검사를 추가하면 다른 클라이언트도 보호된다.

#### [심각도: HIGH] RND-02 M5.5에서 레이더 지면 하이라이트와 역원뿔을 매 프레임 SAM 38개 전부에 대해 다시 계산해 지형 그리기 시간이 약 2배가 된다
- **위치:** `public/game/render/world.js` > `drawTerrain` (L1015-1016, L1032) — `if (W && W.mission === 5.5 && !W.b61Detonated && cw <= 250) {` / `const glow = calcRadarGroundGlow(W, ...)`, `calcRadarGroundGlow` (L854-869), `collectRadarConePolys` (L871-934)
- **검증:** 재현
- **발생 조건:** M5.5 진행 중 매 프레임(B61 폭발 전). PIP 시점의 `drawTerrain`에서도 역원뿔은 다시 계산된다.
- **근본 원인:** 근거리·정밀 지형 셀마다(`cw <= 250`, 프레임당 약 1,800셀) `W.ground` 전체를 돌며 `isPointInRadarCone`을 부른다(L857-866). 역원뿔은 SAM마다 28방위 × 최대 8회 `terrainH`로 능선을 다시 찾고 클로저 56개를 만든다(L889-932). SAM 위치와 지형은 정적이고 바뀌는 값은 `failCount` 정도인데 캐시가 없다. 측정(AGL 300m): `drawTerrain` 29.0ms, 글로우 제거 시 22.4ms, 글로우·원뿔 제거 시 14.4ms. 1차 문서의 지형 컬링·할당 항목(world.js:957, :1004-1029)과 별개로 약 14.6ms가 더해진다.
- **수정 지침:**
  - 불변 조건: 하이라이트 색, 원뿔이 산 능선에서 잘리는 모양, `failCount`에 따른 확대.
  - 핵심 변경: SAM별 결과를 키로 캐시한다.
    ```
    const key = failCnt + '|' + (g.coneDeg || 0) + '|' + (g.curDetectR || g.baseDetectR || 0);
    if (g._coneKey !== key) { g._coneRim = computeRim(g); g._coneKey = key; }  // L889-907을 computeRim으로 분리
    // 글로우: W._glowCache(Map: x0,z0,cw -> glow)를 failCnt가 바뀔 때만 비운다
    ```
- **사이드 이펙트 주의사항:** 파괴된 SAM(`g.alive` false)은 지금처럼 건너뛴다. `isPointInRadarCone`(sim 쪽) 판정식이 바뀌면 캐시 키에 반영해야 한다.

#### [심각도: HIGH] RND-03 SAM 지표 패치(`drawGroundPad`)가 화면 밖·카메라 뒤 패치까지 매 프레임 196면과 `terrainH` 784회를 다시 만든다
- **위치:** `public/game/render/world.js` > `drawGroundPad` (L843-852) — `for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {` / 호출부 `drawWorld` (L2352) — `if (g.kind === 'sam' && isTargetVisibleFromPos(CAM.pos, g.pos, 12)) drawGroundPad(ctx, g);`
- **검증:** 재현
- **발생 조건:** 20km 안에 지형 가시선이 통하는 SAM이 있는 미션(M2, M3, M5.5, M6 등). PIP의 `drawWorld`에서 한 번 더 반복된다.
- **근본 원인:** 호출 조건이 거리와 지형 가시선뿐이고 시야 절두체 검사가 없다. 패치마다 14×14 사각형을 만들면서 공유 정점 높이를 다시 계산하고(`terrainH` 784회, 고유 정점은 225개), 사각형마다 `rgb()` 문자열을 만든다. 측정: M5.5(SAM 38개, 그려지는 패치 13개 중 6개는 카메라 뒤, 2개는 화면 밖) `drawWorld` 14.05ms → 패치 제거 시 1.70ms. M3 3.75ms → 1.45ms.
- **수정 지침:**
  - 불변 조건: 패치 크기(±70m), 체커 음영, 표적 모델보다 먼저 그리는 순서.
  - 핵심 변경: 절두체 컬링 + 정적 높이 캐시.
    ```
    if (!inCamFrustum(g.pos, 160)) return;   // L845 뒤
    if (!g._padH) { g._padH = new Float32Array((n + 1) * (n + 1)); /* terrainH로 한 번 채움 */ }
    // 사각형 정점 높이는 g._padH[i * (n + 1) + j]에서 읽고, 체커 색 문자열 2개도 g에 캐시
    ```
- **사이드 이펙트 주의사항:** SAM이 움직이지 않는다는 전제다. 이동 SAM이 생기면 위치 비교로 캐시를 무효화한다. 미션이 바뀌면 SAM 객체가 새로 만들어지므로 미션별 지형(`MISSION4_ACTIVE`) 차이는 문제없다.

#### [심각도: MEDIUM] RND-04 PIP 시점과 본 화면의 크기가 달라 공용 WebGL 캔버스가 매 프레임 4회 재할당된다
- **위치:** `public/game/render/aircraft_gl.js` > `_ensureSize` (L168-177), `renderQueue` (L272) — `if (_glW !== tw || _glH !== th) { _canvas.width = tw;` / `_ensureSize(vw, vh, dpr);`
- **검증:** 재현
- **발생 조건:** Kh-59 미사일 캠(`hud.js:759`), LANTIRN TGP PIP(`hud.js:1471`, TGP 기체가 A/G 슬롯 5·6 선택 시 상시), Kh-29 PIP(`hud.js:1522`) 시야 안에 GL로 그리는 물체(기체, 멀티 지상·해상 유닛 `sim/surface_units.js:1481`)가 있을 때.
- **근본 원인:** 오프스크린 캔버스가 모듈 전역 하나(`_canvas`)이고 호출마다 그때의 `VW/VH`(PIP 300x200, 본 화면 1280x720)로 `width`, `height`를 각각 다시 대입한다. 대입할 때마다 드로잉 버퍼(MSAA 색·깊이, `preserveDrawingBuffer`)를 새로 잡는다. 하네스에서 WebGL 모의 캔버스로 본 화면+미사일 캠을 5프레임 그리면 리사이즈 18회(`w300,h200,w1280,h720` 반복), PIP이 없으면 0회다.
- **수정 지침:**
  - 불변 조건: 투영식(`u_scale = 2*focal/vw`), 시저 박스, `drawImage` 대상 좌표.
  - 핵심 변경: 캔버스는 커질 때만 키우고 작은 뷰는 좌상단 뷰포트만 쓴다.
    ```
    if (tw > _glW || th > _glH) { _glW = Math.max(_glW, tw); _glH = Math.max(_glH, th); _canvas.width = _glW; _canvas.height = _glH; }
    _vpW = tw; _vpH = th;
    gl.viewport(0, _glH - _vpH, _vpW, _vpH);   // L405 대체 (WebGL 원점은 좌하단)
    // srcX1/srcY1 상한(L398-399)은 _glW/_glH 대신 _vpW/_vpH
    ```
- **사이드 이펙트 주의사항:** 시저 Y(`scY = _glH - srcY1`, L403)는 캔버스 전체 높이 기준이라 그대로 맞는다. 호출부 `render/world.js:817`, `sim/surface_units.js:1481`, `mp/cutscene.js:253-260`.

#### [심각도: MEDIUM] RND-05 X-40은 TVC 노즐과 애프터버너 화염이 항상 그려지지 않는다 (벡터형 `flames`를 TVC 리그가 숫자로 취급)
- **위치:** `public/game/render/aircraft_rig.js` > `buildTvcRig` (L348, L364) — `const fx = tvc.flames[i];` / `const pivot = [fx, cy, zPivot];`, `initAircraftRigs` (L1446, L1452)
- **검증:** 재현
- **발생 조건:** `MODELS.x40`(`aircraft_models.js:1589` `flames: [[-2.06, 0.20, -11.7], [2.06, 0.20, -11.7]]`)을 그릴 때 항상(플레이어 X-40, MOON 11 에이스, `x40_intro` 컷신).
- **근본 원인:** `initAircraftRigs`가 TVC 기체의 정적 `tailNozzle` 파츠를 지우고(L1446) `flames`를 그대로 복사한다(L1452). `buildTvcRig`는 `fx`를 숫자로 가정해 배열+숫자 문자열 연결이 생긴다. 하네스 결과 노즐 파츠 10/10, AB 플룸 2/2의 x좌표가 `"-2.06,0.2,-11.70.744"` 같은 문자열(→ NaN)이다. GL 경로는 `cz`가 NaN이라 폴리곤을 버리고, `skipDefaultFlames = true`(L1486)라 `drawAc`의 기본 화염(`world.js:515`, 벡터형을 처리함)도 건너뛴다. TVC 모델 24종 중 벡터형 `flames`는 x40 하나다.
- **수정 지침:**
  - 불변 조건: 숫자형 `flames` TVC 23종의 형상.
  - 핵심 변경: `drawAc` 1-B와 같은 방식으로 분해한다.
    ```
    const fItem = tvc.flames[i], isVec = Array.isArray(fItem);
    const fx = isVec ? fItem[0] : fItem, fy = isVec ? fItem[1] : cy;
    const zPiv = isVec ? fItem[2] + len * 0.42 : zPivot;
    const pivot = [fx, fy, zPiv];   // 역추력 베인 계산의 cy, zR0도 fy, zPiv 기준
    ```
- **사이드 이펙트 주의사항:** 같은 숫자 가정이 `buildThrustReverserBuckets`(L413 `for (const fx of flames)`)와 `interEngineSplit`(L822 `Math.abs(M.flames[0])`)에도 있다. 현재 해당 기체(ja37, tornado 3종, f15smtd, f14d, mig29smt)는 숫자형이라 증상은 없다.

#### [심각도: LOW] RND-06 빌더가 모르는 키·흡입구 타입을 쓴 모델은 그 파츠가 사라진다 (ADF-01 카나드 NaN, F/A-18C·ADF-01·Hunter·Sea Hawk 흡입구 없음)
- **위치:** `public/game/render/aircraft_models.js` > `MODELS.adf01` (L1849-1850) — `intake: 'dualChin', ...` / `canard: { rx: 1.24, ry: 0.08, span: 3.45, rLE: 6.2, tLE: 4.4, tTE: 3.2, rTE: 4.0 }`
- **검증:** 재현(ADF-01 NaN 정점), 코드확인(흡입구)
- **발생 조건:** 해당 기체를 그릴 때 항상.
- **근본 원인:** `buildRealisticAirframe` 카나드 블록(L367-374)은 `zF/zR/tipZF/tipZR`를 읽는데 ADF-01은 주익용 키를 넣어 카나드 상·하면 4면의 z가 `undefined`(→ NaN)다. 149개 모델 중 비유한 정점이 있는 모델은 adf01 하나다. `addIntakes`(L92-160)는 `chin/sideBox/dsi/underTwin/sideRound/dorsal`만 처리해 `sideTwin`(f18c L624), `dualChin`(adf01), `side`(hunter_f6 L1980, sea_hawk L2009)는 아무것도 만들지 않는다. f9f(L1910)는 `extraParts`로 흡입구를 넣어 영향이 없다.
- **수정 지침:**
  - 불변 조건: 다른 모델의 빌더 출력.
  - 핵심 변경:
    ```
    canard: { rx: 1.24, y: 0.08, span: 3.45, zF: 6.2, tipZF: 4.4, tipZR: 3.2, zR: 4.0 },
    // f18c: 'underTwin', adf01: 'chin', hunter_f6 / sea_hawk: 'sideRound' (또는 extraParts로 직접 추가)
    ```
- **사이드 이펙트 주의사항:** `canardGeom` 앵커(L514-)도 같은 키를 쓴다. `scripts/audit.cjs`에 정점 유한성 검사와 `intake` 타입 허용 목록 검사를 넣으면 재발을 막는다.

#### [심각도: LOW] RND-07 Su-24MP·Tornado GR4A는 가변익 기체인데 모델에 `swingWing` 리그가 없어 날개가 고정 형상으로 그려진다
- **위치:** `public/game/render/aircraft_models.js` > `MODELS.su24mp` (L2068), `MODELS.tornado_gr4a` (L2145) — 고정 `wing: { ... }`만 있고 `rig`가 없다
- **검증:** 재현(전 기체 검사에서 `ac.swing`은 있고 `rig.swingWing`이 없는 기체는 이 2종), 코드확인
- **발생 조건:** 두 기체 비행 중 후퇴각이 바뀌어도 날개가 움직이지 않는다. 격납고 데모는 `getAircraftRigCapabilities`(aircraft_rig.js L1510 `hasSwing: !!(rig.swingWing || (ac && ac.swing))`)가 true라 "가변후퇴익" 단계를 보여 주지만 움직이는 파츠가 없다.
- **근본 원인:** 원형(`MODELS.su24` L848/L857, `mkTornado` L998/L1010)은 `rig.swingWing`으로 정의됐는데 파생 모델 두 개는 고정 `wing`으로 새로 만들었다. `buildArticulatedAircraftRig`는 `rig.swingWing`이 있을 때만 가변익을 만든다(L1474).
- **수정 지침:**
  - 불변 조건: 파생 모델의 동체·외부 장착물 형상.
  - 핵심 변경: 원형처럼 고정 `wing`을 빼고 `rig.swingWing`을 넣는다(값은 L857, L1010을 치수에 맞게 복사).
    ```
    wing: null,
    rig: { swingWing: { pivot: [...], minDeg, maxDeg, defaultDeg, spanLen, rootLead, rootTrail, chordTip } },
    ```
- **사이드 이펙트 주의사항:** `wingSpoiler`/`ctrl_*` 에어브레이크는 `rig.swingWing`이 있으면 그 기하를 쓴다(aircraft_rig.js L1161-1164).

### 보류 영역 (재분석 필요)
- `public/game/render/aircraft_gl.js:91-166` | `_initGL`, `webglcontextlost/restored` 핸들러 | 첫 초기화 도중 컨텍스트가 손실되면 셰이더 컴파일 실패로 `_failed = true`(L135)가 영구히 남아 복구 후에도 GL 경로를 다시 시도하지 않을 수 있다 | 실제 브라우저 GPU 손실 이벤트 순서가 필요하고 VM에서는 재현할 수 없다.
- `public/game/render/world.js:1141-1146, 2352` + `ai.js`의 `isAirTargetSpotted` + `hud.js:752-1560` | `drawWorld`, `isTargetVisibleFromPos`, PIP 3종 | PIP마다 `drawWorld`를 다시 돌려 표적 가시성·스포팅 판정(지형 샘플 최대 54회/표적)을 반복한다. 42인 멀티에서 프레임당 비용이 측정되지 않았다 | 스포팅 판정이 ai 쪽 로직과 얽혀 있고 멀티 월드 재현이 필요하다.

### 의심(미확인)
- `mp/cutscene.js:253, 290`: MVP 컷신 캔버스(`innerWidth*dpr`)와 본 화면의 GL 목표 크기가 다르면 RND-04와 같은 재할당이 컷신 동안 반복된다(동시 렌더 여부 미확인).
- `render/world.js:4021`: M5.5 `drawGroundTargets`가 SAM마다 매 프레임 `hasLOS(CAM.pos, ant)`를 부른다(비용 미측정).
- `render/hud.js:3805`: `_hudLabelBoxes` 초기화는 `drawHud`에만 있어, 기지 대공·지상 유닛 HUD 분기에서 PIP이 켜지면 라벨 상자가 프레임마다 쌓일 수 있다(해당 조건 성립 여부 미확인).
- `render/aircraft_rig.js:1333-1345`: 헬기 모델(ah64e, uh60m, ka52 등)은 `dims`가 없어 착륙장치가 기본 치수(noseZ 10, bodyW 1.5)로 붙는다(시각 확인 안 함).

---

<!-- source: docs/audit_rem_06.md -->
### SRV: electron/mp-server.cjs, electron/main.cjs, electron/preload.cjs, electron/security.cjs, server.ts, vite.config.ts, src/* (App.tsx, main.tsx, index.css, components/DesktopHudShell.tsx, hooks/useOnlineStatus.ts, hooks/usePWAInstall.ts, types/desktop.d.ts), public/game/replay.js

검증 방법: 서버는 스크래치 스크립트에서 `Module._load`로 `require('ws')`를 가짜 객체로 바꾸고 `createMultiplayerEngine`만 생성해 가짜 소켓으로 메시지를 주입했다(`%TEMP%\audit2\SRV_eh.cjs`, `SRV_e1.cjs`~`SRV_e3.cjs`, listen/bind 없음). replay.js는 공용 하네스(`SRV_rp1.cjs`~`SRV_rp4.cjs`), main.cjs 파일 스트림은 같은 호출 패턴을 Node 단독으로 모의했다(`SRV_pipe.cjs`). server.ts와 Electron 수명주기는 실행할 수 없어 코드확인만 했다. 1차 문서 C5/C6·3장 표 항목(hit:claim·base_hit·bot-kill 미검증, state:update 순간이동, hpMax 자가 설정, customLoadout 증폭, maxPayload/Origin/속도 제한, 호스트 이탈 후 hostId, isPointInAsmCorridor 인자 순서, testNoEnemyFire 기본값, 문구 오류, Dockerfile, trust proxy, CSP)은 다시 적지 않았다. preload.cjs·security.cjs·src/*에서는 보고할 결함을 찾지 못했다(`desktop.d.ts`에 mp* 메서드 타입이 빠진 것은 런타임 영향이 없어 제외).

#### [심각도: HIGH] SRV-01 경기 중 끊긴 플레이어가 '유령 피어'로 영구 잔류해 티켓전 판정·거점 점령·다음 경기·방 삭제를 오염시킴
- **위치:** `electron/mp-server.cjs` > `ws.on('close')` (L5444-5449) — `const keep = !!(room && room.status === 'PLAYING');` / `leaveCurrentRoom` (L3217-3222) — `peer.connected = false;` `peer.ws = null;` / 점령 루프 (L2335, L2838) — `if (!p.alive || !p.pos) continue;`
- **검증:** 재현(SRV_e1.cjs) — TDM_TICKET 2인 경기 중 RED 게스트 소켓 close: 방에 `connected:false, alive:true`로 남고 스냅샷도 alive. RED 티켓을 0으로 만들어도 600 ms 뒤 PLAYING 유지. 호스트 `room:return_lobby` 뒤에도 잔류해 방 목록은 1/2인데 세 번째 입장은 `ROOM_FULL`. 다음 `room:launch`에서 유령이 `alive:true, hp 160`으로 spawns에 포함. 호스트가 나가면 유령만 남은 방이 `rooms`에서 지워지지 않고 hostId가 유령으로 넘어감. DOMINATION에서는 거점 A 안에서 끊긴 RED 유령이 1.6초 동안 진행도 0 → -9.4, capPts +12.5를 계속 쌓음.
- **발생 조건:** PLAYING 중 탭 닫기·네트워크 단절·하트비트 terminate로 소켓이 닫히고 session:resume이 오지 않을 때. 공개 서버에서 흔하다.
- **근본 원인:** 재접속 대기로 남긴 피어를 지우는 유예 타이머가 없다. `finishMatch`, `room:return_lobby`(L3803-3815), `startMatchNow`(L1919 `orderedPeers`는 전원 스폰)도 `connected`를 보지 않는다. 점령·생존 집계(L2113-2114, L2335, L2838)는 `connected`를 확인하지 않고, 방 삭제 조건(L3120 `room.players.size === 0`)은 유령 때문에 영원히 거짓이다. keep 경로는 `socketsByPeer`(L5448)에서도 빠지지 않아 방·피어 객체가 서버 수명 동안 누적되고 `server.ts` `/healthz`의 `activeRooms`(L643)도 계속 늘어난다.
- **수정 지침:**
  - 불변 조건: 경기 중 짧은 단절 뒤 session:resume 복구(클라이언트는 1.8초 후 재접속), 대기 피어의 스냅샷 `connected:false` 표시.
  - 핵심 변경:
    ```
    // close(L5446): if (keep) peer.disconnectedAt = Date.now();   resume 성공(L3312) 시 peer.disconnectedAt = 0
    // tick 방 루프(L3119 뒤): for (const p of Array.from(room.players.values())) if (!p.connected &&
    //   (room.status !== 'PLAYING' || Date.now() - (p.disconnectedAt || 0) > 90000)) { leaveCurrentRoom(p, false); socketsByPeer.delete(p.id); }
    // L2335·L2838: if (!p.alive || !p.pos || !p.connected) continue;
    ```
- **사이드 이펙트 주의사항:** tick 안에서 `leaveCurrentRoom`의 호스트 이전·`checkVictoryConditions`(L3231-3236)가 호출되므로 배열 사본으로 순회한다. 1차 문서의 "호스트 이탈 후 hostId" 수정과 같은 경로라 함께 적용한다. 생존 집계(L2113-2114)는 짧은 단절로 즉시 패배하지 않도록 유예 후 제거에 맡긴다. 제거 뒤 RESUME_FAILED 처리는 MPC-01 범위.

#### [심각도: HIGH] SRV-02 awacs:skill 방송이 팀을 송신자 팀으로 덮어써 호스트가 대행하는 적 팀 AI AWACS 스킬이 호스트 팀에 적용됨 (MPC-10 서버측 원인)
- **위치:** `electron/mp-server.cjs` > `case 'awacs:skill'` (L5307-5320) — `team: peer.team,` / 송신부 `public/game/multiplayer.js` (L4359, L4367, L4375) — `{ type: 'awacs:skill', skill: 'DL_BOOST', team: tm }`
- **검증:** 재현(SRV_e2.cjs) — 공방전 BLUE 호스트가 `{skill:'DL_BOOST', team:'RED'}` 전송 → 상대 클라이언트가 받은 `team`은 'BLUE'.
- **발생 조건:** 인간 AWACS가 없는 팀이 있는 공방전에서 호스트가 AI AWACS 스킬(HVT·RESUPPLY·DL_BOOST)을 보낼 때. 지금은 MPC-10 때문에 전송이 없어 잠복해 있고 MPC-10을 고치는 즉시 발현된다.
- **근본 원인:** 서버가 `msg.team`을 무시한다. 적 팀 AI의 재보급·데이터링크 부스트·HVT 지정이 호스트 팀에 중복 적용되고 적 팀은 받지 못한다. `peer.isAwacs` 확인도 없어 아무 플레이어나 자기 팀 스킬을 무제한 발동할 수 있다.
- **수정 지침:**
  - 불변 조건: 인간 지휘관이 보낸 스킬은 그 지휘관의 팀으로 방송.
  - 핵심 변경:
    ```
    const reqTeam = (msg.team === 'BLUE' || msg.team === 'RED') ? msg.team : peer.team;
    const cmd = room.awacsCommander && room.players.get(room.awacsCommander[reqTeam]);
    const aiRelay = peer.id === room.hostId && !(cmd && cmd.connected && cmd.isAwacs);
    if (!aiRelay && !peer.isAwacs) return;
    broadcastRoom(room, { type: 'awacs:skill', /* 기존 필드 */ team: aiRelay ? reqTeam : peer.team });
    ```
- **사이드 이펙트 주의사항:** 클라이언트 `applyAwacsSkillEvent`(multiplayer.js:3239 부근)가 수신 `team`으로 대상 팀을 고르는지 확인한다. 권한 판정이 `isAwacs`에 의존하므로 SRV-04를 먼저 고친다.

#### [심각도: HIGH] SRV-03 서버에 현장 보급 HP 복구 경로가 없어 MP 재보급의 내구도 복구가 다음 스냅샷에서 원복됨 (MPC-07 서버측 원인)
- **위치:** `electron/mp-server.cjs` > `case 'state:update'` (L3818-3918, HP 필드 없음) / 스냅샷 (L3168) — `hp: Math.round(p.hp),` / 클라이언트 덮어쓰기 `public/game/multiplayer.js` (L1746-1748, MPC-07 인용)
- **검증:** 코드확인 — 서버에서 `peer.hp`를 올리는 곳은 경기 시작(L1945), 리스폰(L3065), 난입(L3495), Raven 재결합(L4141) 넷뿐이고 보급·수리 메시지 핸들러가 없다.
- **발생 조건:** 공방전 진영 활주로·헬리패드·FARP 보급마다(MPC-07).
- **근본 원인:** HP는 서버 권위(`hit:claim` L4001, `player:ai_damage` L4100가 `peer.hp`를 깎음)인데 보급은 클라이언트 로컬에서만 HP를 채운다. 50~75 ms 뒤 스냅샷의 `hp`가 원래 값으로 되돌린다.
- **수정 지침:**
  - 불변 조건: 피해 판정의 서버 권위, 리스폰·Raven 재결합 HP.
  - 핵심 변경:
    ```
    case 'player:field_repair': {   // 신규 (클라이언트 송신은 MPC-07 수정안)
      const room = peer.roomId && rooms.get(peer.roomId); if (!room || room.status !== 'PLAYING' || !peer.alive || !room.match || !room.match.conquest) return;
      if (!isNearOwnRearmPoint(room.match.conquest, peer)) return;  // peer.pos로 아군 활주로(pos·halfL)·helipadPos·fieldSupplies 반경 확인
      const now = Date.now(); if (now - (peer._lastFieldRepairMs || 0) < 3000) return; peer._lastFieldRepairMs = now;
      peer.hp = peer.hpMax; break; }   // 다음 world:snapshot의 hp로 전파
    ```
- **사이드 이펙트 주의사항:** 위치 판정은 클라이언트가 보고한 `peer.pos`라 1차 C5(순간이동) 수정 전에는 우회 가능하다. 활주로·헬리패드 좌표는 `createCapitalConquestState`(L1154-1176), FARP는 `heli:deploy_support`(L4350-4357) 형식을 쓴다. 해상전은 항모 갑판 기준을 따로 둔다.

#### [심각도: MEDIUM] SRV-04 AWACS 지휘관 상태(isAwacs·후보·지휘관 ID)가 팀 이동·방 이탈 때 정리되지 않음
- **위치:** `electron/mp-server.cjs` > `room:set_team` (L3597-3615) — `peer.team = want;` / `leaveCurrentRoom` (L3210-3237) / `awacs:nominate` (L4839-4840) — `if (pl.team === team) pl.isAwacs = (pl.id === room.awacsCommander[team]);`
- **검증:** 재현(SRV_e2.cjs) — 공방전 로비에서 BLUE 단독 후보 등록(자동 지휘관) → RED로 이동: `isAwacs:true` 유지, BLUE 지휘관 ID도 그대로. 방을 나가 TDM 방을 만들면 room:state에 `branch:'AWACS', cost:0`, match:start spawns에 `isAwacs:true`. 다른 방에서 BLUE 후보 5명이 등록 후 퇴장하면 후보 목록 5명(방 안 0명)이 남고, 남은 호스트의 후보 등록은 "선착순 5명" 메시지로 거부.
- **발생 조건:** 공방전 로비에서 후보·지휘관이 팀을 바꾸거나 방을 나간 뒤 다른 방에 들어갈 때.
- **근본 원인:** `isAwacs`는 연결 단위 피어 객체에 남고, 갱신은 같은 팀 피어(L4839-4840, L4871-4872)만 한다. 팀 이동·퇴장 경로에 후보·투표·지휘관 정리가 없다. 그 결과 한 피어가 양 팀에서 지휘관으로 판정되고, 다른 모드 방에서도 AWACS 병과·예산 0(L817, L1717)으로 처리되며, 떠난 후보가 5칸을 영구 점유해 그 팀은 인간 지휘관을 뽑을 수 없다. 클라이언트측 증상은 audit_rem_03 보류 영역 1.
- **수정 지침:**
  - 불변 조건: 로비 투표·단독 후보 자동 선정(L4834-4838), 경기 시작 시 인간 지휘관 판정(L1859).
  - 핵심 변경:
    ```
    function dropAwacsState(room, peer) { peer.isAwacs = false; if (!room) return;
      for (const tm of ['BLUE', 'RED']) { const c = (room.awacsCandidates || {})[tm]; if (c && c.includes(peer.id)) c.splice(c.indexOf(peer.id), 1);
        if (room.awacsVotes && room.awacsVotes[tm]) delete room.awacsVotes[tm][peer.id];
        if (room.awacsCommander && room.awacsCommander[tm] === peer.id) room.awacsCommander[tm] = null; } }
    // 호출: leaveCurrentRoom 비유지 경로(L3224 앞), room:set_team(L3607 앞), room:create·room:join 진입 시
    ```
- **사이드 이펙트 주의사항:** 지휘관이 빠진 뒤 후보가 1명이면 자동 선정 규칙을 다시 적용한다. 재접속 대기(keep) 경로에서는 지우지 않는다. SRV-02 권한 판정이 이 값에 의존한다.

#### [심각도: MEDIUM] SRV-05 세션 복구 뒤 옛 소켓의 늦은 close가 복구된 플레이어를 방에서 지우거나 특수기 슬롯을 해제함
- **위치:** `electron/mp-server.cjs` > `session:resume` (L3306-3316) — `oldPeer.ws = ws;` `Object.assign(peer, oldPeer);` / `ws.on('close')` (L5444-5449)
- **검증:** 재현(SRV_e2.cjs) — TDM 경기 중 새 소켓으로 resume 성공(옛 소켓은 열린 상태) → 경기 종료(FINISHED) → 옛 소켓 close: 복구된 피어가 `room.players`에서 삭제되고 새 소켓은 이후 방 채팅을 받지 못함.
- **발생 조건:** 클라이언트가 먼저 끊김을 감지해 1.8초 뒤 재접속했는데 서버는 하트비트(L5498, 25초 주기 2회)로 옛 소켓을 늦게 닫을 때(Wi-Fi 전환 같은 반개방 연결).
- **근본 원인:** 옛 연결의 클로저가 쥔 피어 객체는 resume 뒤에도 같은 `id`·`roomId`를 갖고, close 핸들러는 그 소켓이 피어의 현재 소켓인지 보지 않는다. PLAYING이면 같은 id로 `releaseEmergencySlotsForPeer`(폭격기·린드부름 슬롯 해제)를, 그 외 상태면 `room.players.delete(id)`와 `socketsByPeer.delete(id)`를 실행해 복구된 피어를 지운다.
- **수정 지침:**
  - 불변 조건: 현재 소켓의 정상 close 처리와 keep 경로.
  - 핵심 변경:
    ```
      ws.on('close', () => {
    +   if (peer.ws && peer.ws !== ws) return;   // 이 연결의 세션은 이미 다른 소켓으로 복구됨
        const room = peer.roomId && rooms.get(peer.roomId);
    ```
- **사이드 이펙트 주의사항:** resume이 `oldPeer.ws = ws`(L3311)로 옛 객체의 `ws`를 새 소켓으로 바꾸기 때문에 비교가 성립한다. 이 줄을 지우는 정리를 하면 조건이 깨진다.

#### [심각도: MEDIUM] SRV-06 F-35C NUKE로 재출격하면 그 경기에서 얻은 훈장과 텔레메트리가 초기화됨
- **위치:** `electron/mp-server.cjs` > `respawnPeerNow` NUKE 분기 (L2955-2956) — `p.badges = {};` `p.telemetry = null;`
- **검증:** 재현(SRV_e2.cjs) — 공방전에서 `badges {firstBlood, blackout, giantSlayer}`, `nukeReady`인 플레이어가 격추 → NUKE 선택 → 재출격: `badges '{}'`, `telemetry null`.
- **발생 조건:** 공대공 8연속 킬로 얻은 NUKE 출격권을 실제로 쓸 때.
- **근본 원인:** `startMatchNow`의 경기 초기화 줄(L1959-1960)이 NUKE 분기에 붙여넣어져 있다(들여쓰기도 어긋남). 텔레메트리는 클라이언트가 2초마다 다시 보내 복구되지만(multiplayer.js:4678), 서버만 판정하는 훈장(firstBlood·blackout·reconVsRecon·reconCounter·giantSlayer·denuke·uad·reconMultiSpot)은 되살아나지 않아 결과 화면·MVP 집계에서 빠진다. 대상이 그 경기 최고 활약자다.
- **수정 지침:**
  - 불변 조건: NUKE 출격 시 `nukeReady=false`, `nukeDropped=false`, `a2aStreak=0`, 출격 알림.
  - 핵심 변경:
    ```
      p.nukeDropped = false;
      p.lindwurmSortieBaseDmg = 0;
    - p.badges = {};
    - p.telemetry = null;
    ```
- **사이드 이펙트 주의사항:** `doomsday`·`defcon1`·`mad`는 투하 시점(L4537-4544)에 설정되므로 영향 없음.

#### [심각도: MEDIUM] SRV-07 멀티플레이 매치가 싱글 리플레이 보관함(최근 5개)에 'FAILED' 출격으로 저장됨
- **위치:** `public/game/replay.js` > `ensureReplayRecorder` (L81) — `if (!W || W.isTraining) return null;` / `recordReplayEvent` (L156) / 호출부 `sim/weapons.js:1279`, `:1296`, `:406`
- **검증:** 재현(SRV_rp2.cjs) — `W.isMultiplayer = true` 월드에서 120틱 뒤 `_replayRec` 생성(키프레임 8), `W.over='MP_OVER'` 1틱 뒤 `_replaySaved`, 보관함 0 → 1건, `outcome:'LOSE'`.
- **발생 조건:** 모든 MP 매치 종료(multiplayer.js:2800 `W.over = 'MP_OVER'`).
- **근본 원인:** 레코더 진입 조건에 MP 제외가 없고 stepWorld는 MP에서도 레코더와 저장을 부른다. MP 매치마다 5칸 링 버퍼(profiles.js:3873)의 SP 기록이 하나씩 밀려나고, 결과는 `W.over === 'CLEAR'` 기준이라 항상 LOSE다. 보관함에서 열면 SP 지형 위에 MP 궤적이 그려지고, 디브리프의 `applyReplayMistakeReinforcement`가 MP 데이터로 SP AI 프로필을 강화한다. 디브리프에서 바로 여는 경로(main.js:2363, 2861)는 `!W.isMultiplayer`로 막혀 있어 의도와도 어긋난다.
- **수정 지침:**
  - 불변 조건: SP 미션·아레나 녹화, 훈련 제외.
  - 핵심 변경:
    ```
    - if (!W || W.isTraining) return null;            // L81, L156
    + if (!W || W.isTraining || W.isMultiplayer) return null;
    ```
- **사이드 이펙트 주의사항:** `recordReplayPlayerDamage`·`stepReplayRecorder`·`finalizeAndSaveSortieReplay`는 `ensureReplayRecorder`/`W._replayRec`를 거치므로 함께 꺼진다. MP 녹화가 필요하면 별도 저장소로 분리한다.

#### [심각도: MEDIUM] SRV-08 리플레이 이벤트 260개 상한이 선착순이라 장기 출격에서 SORTIE_END와 후반 격추·피격 이벤트가 버려짐
- **위치:** `public/game/replay.js` > `recordReplayEvent` (L158) — `if (!rec || rec.events.length >= REPLAY_MAX_EVENTS) return null;`
- **검증:** 재현(SRV_rp2.cjs) — CM 1회 사출 = CM_DROP 1건. 이벤트를 260개로 채운 뒤 `finalizeAndSaveSortieReplay`: 저장 이벤트 260, `SORTIE_END` 없음.
- **발생 조건:** CM 사출·미사일 발사·적 발사 경보가 많은 장기 미션, 아레나 무한 탄약(`arenaInfAmmo`)에서 260건을 넘길 때.
- **근본 원인:** 저가치 이벤트(CM_DROP, MISSILE_FIRED, ENEMY_LAUNCH)가 상한을 먼저 채우면 이후 KILL·DAMAGE_*·SORTIE_END가 전부 거부된다. 타임라인 핀, 로컬 디브리프의 실수 진단(`mslHitEvents`, `stallEvents`), AI 압축(`_selectPriorityEvents`)이 출격 후반을 보지 못하고, 카운터(`rec.missileHits` 등)와 이벤트 목록이 어긋난다.
- **수정 지침:**
  - 불변 조건: 상한 260, 이벤트 형식.
  - 핵심 변경:
    ```
    if (rec.events.length >= REPLAY_MAX_EVENTS) {
      if (!/^(SORTIE_END|KILL|DAMAGE_|ENERGY_STALL|NOTCH_SUCCESS)/.test(String(type))) return null;
      const i = rec.events.findIndex((e) => e.type === 'CM_DROP' || e.type === 'MISSILE_FIRED' || e.type === 'ENEMY_LAUNCH');
      if (i >= 0) rec.events.splice(i, 1); else if (type !== 'SORTIE_END') return null;
    }
    ```
- **사이드 이펙트 주의사항:** `rec.lastGunBurst`(L202-213)는 이벤트 객체 참조로 연사를 병합하므로, 목록에서 지워진 객체에 병합된 연사는 목록에 남지 않는다(카운터는 유지). `_selectPriorityEvents`의 "마지막 SORTIE_END 포함"(L843-849) 가정이 이 수정으로 성립한다.

#### [심각도: MEDIUM] SRV-09 macOS에서 창을 모두 닫은 뒤 Dock으로 다시 열면 이미 닫힌 로컬 서버를 불러 빈 창이 뜸
- **위치:** `electron/main.cjs` > `window-all-closed` (L503-515) — `localServer.close();` `localServer = null;` / `activate` (L496-499) — `createMainWindow(allowedOrigin + '/');`
- **검증:** 코드확인 — darwin에서는 `app.quit()`을 하지 않아 앱이 살아 있고, `activate`는 서버를 다시 띄우지 않고 같은 origin을 로드한다. `package.json`에 `dist:mac`(dmg) 타깃이 있다.
- **발생 조건:** macOS 빌드에서 창을 닫고(앱은 Dock에 남음) Dock 아이콘으로 다시 열 때. LAN 호스트도 함께 꺼진다.
- **근본 원인:** 창 수명과 서버 수명을 같은 이벤트에서 끊는다. 127.0.0.1 로더 서버가 닫혀 `loadURL`이 연결 거부로 실패한다.
- **수정 지침:**
  - 불변 조건: Windows/Linux에서 창을 닫으면 서버 정리 후 종료.
  - 핵심 변경:
    ```
    app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
    app.on('will-quit', () => {
      if (mpHostServer) { void mpHostServer.close(); mpHostServer = null; }
      if (localServer) { localServer.close(); localServer = null; }
    });
    ```
- **사이드 이펙트 주의사항:** `will-quit`은 `desktop:quit`(L248-250)과 Cmd+Q 모두에서 호출된다. dev 모드(ELECTRON_DEV_URL)는 로컬 서버가 없어 영향 없음.

#### [심각도: MEDIUM] SRV-10 디브리핑 요청을 클라이언트가 끊거나 90초 타임아웃이 나도 Gemini 업스트림 스트림이 계속 실행됨
- **위치:** `server.ts` > `runStreamingDebriefWithRetry` (L450) — `const stream = await ai.models.generateContentStream({` / 타임아웃 (L481-483) — `new Promise<never>((_, reject) => {` / `res.on('close')` (L551-555)
- **검증:** 코드확인 — `isAborted()`는 `for await` 청크 루프 안에서만 확인된다. 첫 청크 전 추론 단계와 타임아웃 뒤에는 `Promise.race`만 끝나고 안쪽 async 함수와 업스트림 요청은 계속 돈다(타임아웃 후에는 클라이언트가 붙어 있어 `clientClosed`도 거짓). 요청에 취소 신호가 없다.
- **발생 조건:** 리플레이 스튜디오를 닫거나(replay.js `closeReplayStudio`가 fetch abort) ↻ 재분석을 누를 때, 90초 타임아웃 때.
- **근본 원인:** 클라이언트 abort가 업스트림 취소로 이어지지 않는다. 버려진 호출이 모델 응답이 끝날 때까지 쿼터와 메모리를 쓰고 재분석마다 동시 호출이 쌓인다(IP당 분당 20회 상한으로 규모는 제한됨).
- **수정 지침:**
  - 불변 조건: SSE 이벤트 형식, 재시도 1회, 90초 상한.
  - 핵심 변경:
    ```
    const upstream = new AbortController();                 // 라우트에서 생성해 opts.signal로 전달
    res.on('close', () => { if (!res.writableEnded) { clientClosed = true; upstream.abort(); } });
    // 시도마다 attemptCtl = new AbortController(); opts.signal abort 시 attemptCtl.abort()
    // generateContentStream({ model, contents, config: { ...기존, abortSignal: attemptCtl.signal } }); 타임아웃 reject 직전 attemptCtl.abort()
    ```
- **사이드 이펙트 주의사항:** 사용하는 @google/genai 버전의 `config.abortSignal` 지원 여부를 확인한다(미지원이면 스트림 이터레이터 `return()`으로 대체). abort 오류가 `isTransientUpstreamError`에서 재시도로 분류되지 않게 한다.

#### [심각도: MEDIUM] SRV-11 데스크톱 로컬 서버가 클라이언트가 끊은 파일 스트림을 닫지 않아 파일 핸들이 누적됨
- **위치:** `electron/main.cjs` > `streamFileWithRange` (L116) — `fs.createReadStream(filePath, {start, end}).pipe(res);` / (L121)
- **검증:** 재현(SRV_pipe.cjs, 같은 호출 패턴을 Node 단독 모의) — 820 KB 파일을 `.pipe()`로 보내다 대상 스트림을 destroy: 500 ms 뒤 `rsDestroyed:false, rsClosed:false, fd:3` 유지(Node v24).
- **발생 조건:** `<audio>`가 BGM 요청을 끊을 때(트랙 전환·시크·루프), 정적 파일 전송 중 페이지 이동.
- **근본 원인:** `Readable.pipe`는 대상이 닫혀도 원본을 파괴하지 않는다(unpipe 후 일시정지). 끊긴 요청마다 파일 핸들과 버퍼가 프로세스 종료까지 남고, Windows에서는 사용자 BGM 폴더 파일도 잠긴 채로 남는다.
- **수정 지침:**
  - 불변 조건: Range/HEAD 응답 헤더와 상태 코드.
  - 핵심 변경:
    ```
    const { pipeline } = require('stream');
    - fs.createReadStream(filePath, {start, end}).pipe(res);
    + pipeline(fs.createReadStream(filePath, {start, end}), res, () => {});
    // L121도 같은 방식
    ```
- **사이드 이펙트 주의사항:** 콜백의 ERR_STREAM_PREMATURE_CLOSE는 정상 중단이므로 로그하지 않는다.

#### [심각도: LOW] SRV-12 리플레이 미사일 무장 조회가 미정의 전역 `WEAPONS`를 써 항상 `{name, burn:6}` 폴백 (교체 대상 `WPN`)
- **위치:** `public/game/replay.js` > `buildReplayWorldProxy` (L655-656) — `t: 1.0,` / `w: (typeof WEAPONS !== 'undefined' && WEAPONS[m0.type]) || { name: m0.type || 'AAM', burn: 6 },`
- **검증:** 재현(SRV_rp1.cjs) — `typeof WEAPONS === 'undefined'`. `WPN`(data/core.js:1456) 46종 모두 `name`·`burn` 보유, 최소 burn ≥ 1.0. 실제 출격 녹화의 미사일 type(`aim120, aim9, r77_1, r27er`)은 모두 WPN 키다(라이브 미사일은 `type`=키, `w = WPN[type]`, aa_missiles.js:259, :279). 프록시 미사일 4발 모두 `{"name":"aim120","burn":6}` 형태.
- **발생 조건:** 리플레이 3D 뷰에 미사일이 있을 때마다.
- **근본 원인:** drawWorld가 `m.w`에서 읽는 값은 `burn`(world.js:1929), `manualTerminalStt`(:1972), `isIirAim9`의 `w.irccm`(aa_missiles.js:244-248)뿐이다. `t`가 1.0 고정이라 `burn` 폴백은 결과가 같고(항상 화염 표시), `manualTerminalStt`는 WPN 어디에도 없다. 실제 차이는 플레이어 IIR 미사일 8종(aim9, qaam, r74, aam5, mica_ir, mica_ir_ng, iris_t, pl10)의 IIR 마커 색이 안 나오는 것뿐이며 리플레이에는 미사일 이름 라벨이 없다. 단순히 `WPN`으로 바꾸면 `isIirAim9`가 참이 되어 프록시에 없는 `m.lockT` 때문에 `iirDwellColor(NaN)` = `'rgb(51,NaN,NaN)'`(무효 색, 직전 strokeStyle 재사용)이 된다.
- **수정 지침:**
  - 불변 조건: WPN에 없는 type의 폴백 객체.
  - 핵심 변경:
    ```
    - t: 1.0,
    - w: (typeof WEAPONS !== 'undefined' && WEAPONS[m0.type]) || { name: m0.type || 'AAM', burn: 6 },
    + t: 1.0, lockT: m0.lk || 0, burning: m0.bn != null ? !!m0.bn : undefined,
    + w: (typeof WPN !== 'undefined' && WPN[m0.type]) || { name: m0.type || 'AAM', burn: 6 },
    // 녹화 missilesSnap(L395-405): lk: _rNum(m.lockT || 0, 2), bn: m.burning === false ? 0 : 1
    ```
- **사이드 이펙트 주의사항:** `bn`이 없는 구버전 리플레이는 `burning: undefined`라 기존처럼 `t ≤ burn`으로 판정된다. 녹화 필드는 미사일당 2개 늘어난다(최대 1200 프레임).

#### [심각도: LOW] SRV-13 리플레이가 MISSION56 지형 플래그를 기록·복원하지 않고, AI 압축은 지형 플래그를 아예 적용하지 않음
- **위치:** `public/game/replay.js` > `ensureReplayRecorder` (L122-126) — `terrainFlags: {` / `_renderReplay3DViewport` (L1445-1452) / `compressReplayForAi` (L964) — `const agl = Math.max(0, p.pos[1] - (typeof terrainH === 'function' ? terrainH(p.pos[0], p.pos[2]) : 0));`
- **검증:** 재현(SRV_rp3.cjs) — M5.6 출격 녹화의 terrainFlags `{m3:false,m4:false,m45:false}`. M1 월드를 만든 뒤 그 리플레이를 렌더하면 drawTerrain 시점 `MISSION56_ACTIVE=false`, 공항 중심(0, 22000) 지형고 0 → 1994 m.
- **발생 조건:** M5.6 리플레이를 다른 미션 월드(격납고 등)에서 열 때, MISSION56_ACTIVE가 켜진 상태에서 다른 리플레이를 열 때. AI 압축은 녹화 미션과 현재 지형이 다르면 항상.
- **근본 원인:** `terrainH`(data/core.js:2578)는 M4 → M45 → M56 → M3 순으로 플래그를 보는데 리플레이는 m3/m4/m45만 다룬다. M5.6 공항 분지가 링 지형 산악(약 2 km)으로 그려져 기체·활주로가 산에 묻히고 계기 AGL이 틀린다. 반대로 M56이 켜져 있으면 바다(M3) 리플레이가 공항 분지로 그려진다. `compressReplayForAi`의 `aglM`은 현재 월드 지형으로 계산돼 AI 디브리프 입력이 틀린다.
- **수정 지침:**
  - 불변 조건: 기존 리플레이의 m3/m4/m45 처리.
  - 핵심 변경:
    ```
    // L122-126: m56: typeof MISSION56_ACTIVE !== 'undefined' ? !!MISSION56_ACTIVE : false,
    // _renderReplay3DViewport: savedM56 저장 → MISSION56_ACTIVE = !!tf.m56 → finally에서 복원 (m3/m4/m45와 동일)
    // compressReplayForAi: timeline 계산을 같은 저장·설정·복원 헬퍼(withReplayTerrain(rec, fn))로 감싼다
    ```
- **사이드 이펙트 주의사항:** `m56`이 없는 구버전 기록은 false(현재와 같음). 아레나 지형(main.js:493-495)도 같은 플래그를 쓰므로 함께 맞는다.

#### [심각도: LOW] SRV-14 디브리핑 진행 중 '↻ 재분석'을 누르면 취소된 이전 요청이 새 요청의 로딩 표시를 꺼버림
- **위치:** `public/game/replay.js` > `requestReplayAiDebrief` (L1349-1351) — `if (aborted) { REPLAY_UI.loadingAi = false; return null; }`
- **검증:** 재현(SRV_rp4.cjs, VM에 AbortController를 주입하고 디브리프 fetch만 보류) — 첫 요청 대기 중 재분석: 직후 `loadingAi:true`, 마이크로태스크 뒤 첫 요청의 AbortError 처리로 `loadingAi:false`인데 두 번째 요청은 진행 중(`aiAbortCtrl` 설정, 미완료). 두 번째 응답 후에는 정상(grade A, stage done).
- **발생 조건:** 첫 분석(SSE 최대 90초) 중 재분석 버튼을 누를 때.
- **근본 원인:** 취소된 요청이 전역 UI 상태를 무조건 내린다. 패널이 진행 바 대신 "로컬 전술 엔진 폴백 분석 (Gemini 응답 불가)"과 이전 사유를 보여 주고, 새 요청의 SSE stage 갱신은 보이지 않는다.
- **수정 지침:**
  - 불변 조건: 스튜디오 닫기 시 로딩 해제(`closeReplayStudio` L1407-1412).
  - 핵심 변경:
    ```
      if (aborted) {
    -   REPLAY_UI.loadingAi = false;
    +   if (!REPLAY_UI.aiAbortCtrl) REPLAY_UI.loadingAi = false;   // 더 새 요청이 진행 중이면 유지
        return null;
      }
    ```
- **사이드 이펙트 주의사항:** finally(L1342-1346)는 자기 컨트롤러일 때만 `aiAbortCtrl`을 비우므로 조건이 성립한다. `closeReplayStudio`는 `abortActiveReplayDebrief`로 먼저 null로 만든다.

#### [심각도: LOW] SRV-15 훅을 거치지 않은 HP 감소를 리플레이가 보조 기록할 때 '잔여 HP'를 두 번 빼서 표시
- **위치:** `public/game/replay.js` > `recordReplayPlayerDamage` (L187) — `const hpAfter = Math.max(0, Math.round((P.hp || 0) - (amt || 0)));` / 보조 경로 `stepReplayRecorder` (L290) — `recordReplayPlayerDamage(W, lost, fallbackSrc, W.lastHitMeta, null);`
- **검증:** 재현(SRV_rp3.cjs) — HP 100 → 70을 훅 없이 감소: 기록 이벤트 `hpAfter 40, dmg 30`, 실제 HP 70.
- **발생 조건:** 지형 스침·환경 피해 등 `sim/core.js:2318` 훅을 거치지 않은 HP 감소.
- **근본 원인:** 훅은 HP 차감 전에 호출되는데(core.js:2318 다음의 `applyPlayerSubsystemHit`가 차감), 보조 경로는 이미 차감된 `P.hp`로 같은 함수를 부른다. 이벤트 문구와 `hpAfter`가 실제보다 `lost`만큼 낮다(직후 L292 `rec.lastHp = P.hp`로 레코더 상태는 복구).
- **수정 지침:**
  - 불변 조건: 훅 경로의 계산.
  - 핵심 변경:
    ```
    - function recordReplayPlayerDamage(W, amt, src, hitMeta, cred) {
    + function recordReplayPlayerDamage(W, amt, src, hitMeta, cred, hpApplied) {
    - const hpAfter = Math.max(0, Math.round((P.hp || 0) - (amt || 0)));
    + const hpAfter = Math.max(0, Math.round((P.hp || 0) - (hpApplied ? 0 : (amt || 0))));
    // L290: recordReplayPlayerDamage(W, lost, fallbackSrc, W.lastHitMeta, null, true);
    ```
- **사이드 이펙트 주의사항:** 호출부는 core.js:2318과 L290 둘뿐이다(전체 grep).

#### [심각도: LOW] SRV-16 혼자 있는 방의 코드로 다시 room:join 하면 방이 삭제된 채 그 방에 갇힘
- **위치:** `electron/mp-server.cjs` > `case 'room:join'` (L3472) — `leaveCurrentRoom(peer, false);` 다음 `room.players.set(peer.id, peer);`
- **검증:** 재현(SRV_e1.cjs) — TDM 방 생성 후 같은 코드로 join: `rooms`에서 방이 사라지고, 이후 `room:set_team`이 무시되며 목록에도 없음.
- **발생 조건:** 혼자 있는 방장이 초대 코드로 자기 방에 다시 들어가거나 join이 중복 전송될 때(드묾). 다인 방에서 방장이 재입장하면 호스트 권한이 넘어간다.
- **근본 원인:** `leaveCurrentRoom`이 마지막 인원 퇴장으로 방을 `rooms`에서 지운 뒤, 미리 조회한 `room` 객체에 피어를 다시 넣는다. `peer.roomId`가 Map에 없는 방을 가리켜 모든 방 메시지가 무시된다.
- **수정 지침:**
  - 불변 조건: 다른 방으로의 이동.
  - 핵심 변경:
    ```
    + if (peer.roomId === room.id) { sendJson(ws, serializeRoomState(room)); return; }
      leaveCurrentRoom(peer, false);
    ```
- **사이드 이펙트 주의사항:** 공방전 난입 중 중복 join도 같은 조기 반환으로 match:start 재전송을 막는다.

#### [심각도: LOW] SRV-17 지휘관이 없는 팀에서 AWACS 기종 버튼을 누른 플레이어가 vote_state에 지휘관으로 방송됨
- **위치:** `electron/mp-server.cjs` > `case 'awacs:select_type'` (L5276) — `commanderId: (room.awacsCommander && room.awacsCommander[team]) || peer.id,`
- **검증:** 재현(SRV_e3.cjs) — 공방전 로비, 후보·지휘관 없음, 팀원이 `awacs:select_type`(kj2000) 전송 → 방송된 `awacs:vote_state.commanderId`가 송신자, 서버 지휘관은 없음, 송신자 `isAwacs:false`.
- **발생 조건:** 로비 AWACS 블록의 기종 버튼(ui.js:1502, 팀원 전원에게 표시)을 지휘관 선정 전에 누를 때.
- **근본 원인:** 지휘관이 없을 때 폴백으로 송신자 id를 넣는다. 클라이언트는 이 값을 `MP_STATE.awacsLobby[team].commanderId`에 저장하고(multiplayer.js:2456), 결과 MVP 컷신은 서버 지휘관이 없으면 이 값을 쓴다(cutscene.js:109). 그래서 AI AWACS 팀이 이기면 기종 버튼만 누른 플레이어가 AWACS 지휘관으로 연출되고 병과 MVP 후보에서 빠진다(cutscene.js:115).
- **수정 지침:**
  - 불변 조건: 기종 변경 방송.
  - 핵심 변경:
    ```
    - commanderId: (room.awacsCommander && room.awacsCommander[team]) || peer.id,
    + commanderId: (room.awacsCommander && room.awacsCommander[team]) || null,
    ```
- **사이드 이펙트 주의사항:** 클라이언트 L2461은 `null === peerId`로 `isAwacs=false`가 되어 기존 동작(ui.js:1477 재계산)과 같아진다.

### 보류 영역 (재분석 필요)
- `electron/mp-server.cjs:3803-3815, 1928-1932` | `room:return_lobby`, `startMatchNow` | 호스트가 PLAYING 중에도 로비 복귀할 수 있고(상태 검사 없음), 특수 자산(폭격기·NUKE·린드부름) 탑승자를 원래 기체로 되돌리지 않은 채 `baseAircraft=null`로 지워 다음 공방전 시작 때 f16으로 강제 교체된다 | 경기 중단이 의도된 호스트 권한인지, FINISHED 뒤에만 허용할지 정책 결정 필요
- `electron/mp-server.cjs:3920-3943, 4886-4916, 5307-5320, 5406-5421` | `weapon:fire`, `host:world_sync`, `awacs:skill`, `awacs:base_aa_fire` | `origin/vel/dir/target/pos`·`tanker/awacs`를 숫자 검증 없이 `.slice(0,3)`나 원본 그대로 중계한다. JSON `1e309`(Infinity → 재직렬화 null)나 문자열이 수신 클라이언트의 `launch`·스킬 처리로 들어가 NaN을 만들 수 있다 | 1차 C5(클라이언트 주장 미검증)와 범위가 겹치고 수신측(multiplayer.js) 영향 확인이 필요
- `electron/main.cjs:313-341` | `desktop:mp-host-start` | `await startStandaloneLanHost` 중 두 번째 호출이 `mpHostServer === null`을 보고 서버를 하나 더 띄울 수 있다. 같은 포트면 EADDRINUSE로 실패하지만 포트가 다르면 첫 서버가 참조를 잃고 프로세스 종료까지 남는다 | 렌더러 UI의 연타·포트 변경 경로 확인 필요

### 의심(미확인)
- `vite.config.ts:73` BGM runtimeCaching `statuses: [0, 200, 206]`: Cache API `put`은 206 응답을 거부하므로 Range 요청으로 받는 BGM은 캐시되지 않고 SW 오류만 남을 수 있다(RangeRequestsPlugin 필요). 브라우저 미실행.
- `electron/mp-server.cjs:5538` `startStandaloneLanHost`의 `server.once('error')`가 listen 성공 뒤에도 남아, 이후 서버 오류 한 번에 엔진만 shutdown되고 HTTP 서버는 열린 채 남을 수 있다.
- `electron/main.cjs:47, 359` 저장된 창 좌표를 현재 디스플레이 영역과 대조하지 않아 보조 모니터를 뺀 뒤 실행하면 창이 화면 밖에 생성될 수 있다(Electron 미실행).
- `electron/mp-server.cjs:4308-4311` `heli:runway_repair`는 `Number(pPos[0])`가 NaN이면 거리 비교가 모두 거짓이 되어 어디서든 복구 부스트가 걸린다(문자열 pos 전송). C5 계열.
- `public/game/replay.js:1377-1381` `openReplayStudio`의 `await loadSortieReplay` 동안 보관함을 닫거나 다른 리플레이를 누르면 늦게 끝난 로드가 스튜디오를 연다.

---

# Part C. 2차 중간 보고서 상세 (CODE_AUDIT_PHASE2.md 3장)

### 3. 영역별 상세 보고서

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
