# 미드웨이 임무 작업 기록과 공통 규격

시작 2027-01-02 01:48 KST. 목표 10:00 KST(늦어져도 정밀도 우선). 모든 실행기는 작업 전에 이 문서를 읽는다.

## 0. 환경 규칙 (OS 샌드박스)

- git 명령은 같은 줄에서 `$env:GIT_CONFIG_GLOBAL="NUL"` 을 먼저 설정한다. **실행기는 커밋하지 않는다**(커밋은 총괄이 한다).
- `git add -A`, `git commit -a` 금지. 샌드박스가 `.kiro/agents/` 를 숨겨 삭제로 보인다. reset · checkout · restore · clean · stash · push 는 거부된다.
- Node `child_process` 로 파이프 출력을 받으면 영원히 멈춘다. `ww2_sim.cjs` 는 `--no-pin` 으로만 실행하고, 앞에 `(Get-Process -Id $PID).ProcessorAffinity=[IntPtr]255` 를 둔다. `bench` 금지.
- Edge 스크린샷: `--headless=new --no-sandbox --disable-gpu --user-data-dir=$env:TEMP\... --screenshot=$env:TEMP\x.png`, `Start-Process -PassThru` 후 `WaitForExit(60000)`.
- 파일 편집 도구는 프로젝트 안에서만 쓴다. 임시 파일은 명령으로 `$env:TEMP` 에 만든다.
- 긴 명령은 출력을 파일로 돌리고 타임아웃을 둔다. `node scripts/audit.cjs` 는 약 2~4분, `node scripts/ww2_check.cjs` 는 약 1~2분.
- 거부·차단된 명령은 우회하지 말고 보고한다.

## 1. 소유자가 정한 임무 (1942-06-04)

1부 — 플레이어는 VT-3 의 TBD. VT-3 전멸이 다음 단계 조건. 플레이어가 영향을 주고 있음을 게이지(고공이 비어 감)로 보여 준다. 플레이어 첫 기체가 격추되면 다른 기체로 옮기지 않고 즉시 8배속. 마지막 VT-3 기체가 수면에 닿기 직전 0.5배속(소리 로패스 또는 페이드아웃), 완전히 추락할 때까지 카메라가 따라가고 2초 뒤 암전. 전체 화면 자막 `[10:20] 제3뇌격비행대대 전멸` → `그 시각...` → `[10:22] 제6폭격비행대대 공역 진입`.

2부 — 화면이 밝아지며 5000m 에서 진입하는 VB-6 를 비추고, 편대 중간쯤의 기체(R. Best)로 카메라가 옮겨 가 조종을 잇는다. 아카기 공격 때 앞뒤에 1기씩. 첫 기의 폭탄은 빗나간다(이때 플레이어에게 치명타 면역). 플레이어 폭탄은 투하 오차가 조금 작고 중앙으로 아주 약하게 유도된다. 3번기 폭탄이 터지거나, 플레이어가 500m 아래에서 기수를 당기면 면역 해제. 플레이어 폭탄이 빗나가면 아카기 생존.

만드는 순서(소유자 지정): ① SBD 와 항모 → ② TBD 와 A6M2 → ③ 연출 → ④ 사운드(본편 사운드 엔진을 고쳐서 이식).

### 총괄이 정한 것 ([제안], 아침에 보고)

- 게이지는 `고공 Zero N → 0` 남은 수. 플레이어가 코스를 오래 유지할수록 많이 줄고, 격추 뒤에도 남은 VT-3 가 계속 줄인다.
- 1부는 반드시 끝난다(Zero 증원). 1부 어뢰는 명중하지 않는다(역사). 1부의 표적 항모는 Hiryu(VT-3 의 실제 표적), 2부는 Akagi. F4F 엄호대는 넣지 않는다.
- 면역에는 예비 시간 제한을 둔다. 보정은 최대 10m. CCIP(계산 조준점)는 넣지 않는다(소유자 원칙).
- 2부에서 실패하면 10:22 부터 다시. 1부 손실은 영국 본토 항공전 조종사 인원과 무관.
- 소리는 2차대전 모드 전체에 적용하고, 격납고에 끄기 옵션을 둔다.

## 2. 공통 고정 규격 (임의 변경 금지)

- 임무 키 `midway`. `WW2_MISSIONS` 에 **등록하지 않는다**(영국 본토 항공전 전용 로직과 분리). `mission.js` 의 `ww2NewMission` · `ww2MissionStep` 첫머리에서 `ww2MidwayNew(o, seed)` · `ww2MidwayStep(world, dt, playerFire)` 로 넘긴다.
- 기체 키: `sbd3`, `tbd1`, `a6m2` (`data.js` 의 `WW2_AIRCRAFT`).
- `spec.side` 는 **팀**이다: 플레이어 쪽(미국 포함) `'raf'`, 적(일본 포함) `'lw'`. 국적은 `spec.nation: 'us' | 'ijn'`. 기존 `side` 비교 코드는 바꾸지 않는다.
- `sbd3` · `tbd1` 에는 `bomber: true` 를 붙이지 않는다(폭격기 AI · 저지 판정과 섞임). 대신 `attacker: true`. 후방 기총은 `turrets` + `gun`.
- 모델 표식: `ww2BuildModel` 의 `markType: 'us' | 'hinomaru'`. 미국은 1942-06 형(파란 원에 흰 별, 가운데 붉은 점 없음), 일본은 붉은 원만(욱일기 금지). 기존 `roundel` 동작은 그대로.
- 새 파일: `ww2/midway.js`(임무 규칙, DOM 없음), `ww2/midway_scene.js`(바다·항모·대공포·어뢰·폭발 그리기), `ww2/cinema.js`(배속·카메라·암전·자막), `ww2/sound.js`(소리).
- `index.html` 순서: `… mission.js → midway.js → campaign.js → models.js → midway_scene.js → cinema.js → ui.js → sound.js → main.js`.
- `ww2_check.cjs` · `ww2_sim.cjs` 의 `FILES` 에는 `midway.js` 만 더한다.
- 함선 객체: `{ kind: 'carrier', name: 'akagi'|'hiryu'|'kaga'|'soryu'|'escort', pos: [x,0,z], heading(rad, 0 = +z), speed(m/s), deckY(m), halfW(m), halfL(m), hits: [{ local: [x, z], t }], fire: 0~1, sinkT }`. 아카기 비행갑판은 약 249 × 30.5m.
- 상태 객체 `world.midway = { phase, t, ... }`. phase 값: `'tbd'`(1부 조종) · `'tbd_dead'`(플레이어 격추, 8배속) · `'tbd_last'`(마지막 기 추락, 0.5배속) · `'tbd_after'`(추락 뒤 2초) · `'card'`(암전 자막) · `'intro'`(VB-6 진입 장면) · `'sbd'`(2부 조종) · `'aftermath'`(폭격 결과) · `'done'`.
- 조작 키: `J` 다이브 브레이크(전환), `L` 폭탄 · 어뢰 투하.
- 태평양 전황 저장: localStorage `ww2Pacific = { v: 1, akagi: 'sunk'|'survived' }`. 영국 본토 항공전 저장(`ww2Campaign`, `ww2Pilots`)은 건드리지 않는다.

## 3. 완료 기준

`node scripts/ww2_check.cjs` OK, `node scripts/audit.cjs` 0건, 영국 본토 항공전 세 임무의 같은 시드 결과 불변.

## 4. 진행 기록 (단계가 끝날 때마다 덧붙인다)

- [x] 1-A SBD 제원·모델 (data.js, models.js)
- [x] 1-B 항모·바다·대공포 그리기 (midway_scene.js)
- [x] 1-C 2부 급강하 폭격 규칙과 연결 (midway.js, fm.js, main.js 등)
- [x] 1-D 교차 검증 → 커밋
- [x] 2-A TBD · A6M2 제원·모델
- [x] 2-B 1부 규칙 (VT-3, Zero, 어뢰, 게이지)
- [x] 2-C 교차 검증 → 커밋
- [x] 3 연출 (cinema.js) → 커밋
- [x] 4 사운드 (sound.js) → 커밋
- [x] 5 격납고·결과·재시도 화면, 문서, 밸런스 측정, 최종 검증 → 커밋

### 1-C 작업 노트

- 기준 사본: `node scripts/ww2_sim.cjs snapshot $env:TEMP\base_mid` (작업 전, 8개 파일). 작업 전 `ww2_check` OK (1분 40초).
- 계획: fm(브레이크 · 폭탄 질량 · 공랭) → guns(공랭 누출 없음 · 면역 하한) → midway.js → mission 위임 → main · ui · index.html → 검사 → 측정 → 불변 증명.
- [완료] fm.js: `ww2Mass(p)`, `p.diveBrake`/`p.diveBrakeExt`, `p.ordnance`(opts.ordnance 일 때만), `ww2ImmuneFloor`, 공랭 단발 `ww2CooledParts` 빈 목록. guns.js: 공랭 단발 냉각수 누출 없음(난수도 안 뽑음), `target.immune` 하한.
- [완료] midway.js 초안(2부 전체 흐름, AI 급강하 자동 조종 `ww2MidwayPilot`, 폭탄 탄도 · 갑판 판정 · 보정 · 대공포 · 결과). mission.js 위임(`ww2NewMission` · `ww2MissionStep` · `ww2Result` · `ww2Bail`), `ww2PlayerPlane` 은 attacker 제외. index.html 로드 순서 + 도움말.
- 개발용 임시 `scripts/_mw_dev.cjs` (끝나면 지운다). 자동 조종 시드 1~20 전부 명중, 순진한 조준(기수를 지금 배 중심에) 은 옆으로 약 27m 빗나감.
- [완료] main.js(J · L, FLIGHT_KEYS, midway 배경 · 함선 · 폭탄 · 대공포 · 폭발 분기, 망원 조준경, ww2Pacific 저장, 재시도 = 2부), ui.js(WW2_MODE_UI.midway, 격납고 SBD 고정, HUD 카드, 일시정지 · 결과, 플랩 · 폭탄 그리기).
- [완료] ww2_check: `midwayBody` · `runMidwayScreenCheck` 추가, OK (1분 55초). ww2_sim: FILES + `midway` 명령 + 기준 사본에 없는 나중 파일 허용.
- [완료] 불변: 07-10 identity 20/20, 08-18 · 09-15 시드 1~3 (공중 · 지상 x 사격 · 무입력) 24/24 (임시 `scripts/_id_tmp.cjs`, 지울 것).
- 측정(ww2_sim midway, 49시드): auto 100%, careful(옆 σ12 · 앞뒤 σ30m) 96%, rough(σ30 · 70m) 49%, naive 100%(보정 포함). 550m 투하 회복 최저 평균 209m, 500m 투하 최저 80m, 450m 최저 43m.
- [완료] Edge 스크린샷 4장(격납고 · 급강하 망원 조준경 · 급강하 체이스 · 명중 뒤 아카기). 시작 프로세스(`Start-Process`)로는 PNG 가 안 나오고 호출 연산자 `& $edge ...` 로는 나온다. `$env:TEMP\mw_dive.png` 등은 1-B 의 옛 파일이니 헷갈리지 말 것.
- [완료] `node scripts/audit.cjs` 0건 (2분 43초). 임시 파일(_mw_dev.cjs · _id_tmp.cjs · _shot.html · PNG 사본) 삭제. 1-C 끝, 커밋은 총괄이 한다.

### 1-D 교차 검증 노트

- 고친 결함: ① 낮은 고도 탈출 실패 뒤 면역 하한이 죽은 조종사의 HP 를 되살림 ② 제한 시간 뒤에도 플레이어 투하 가능 ③ 낮고 평평한 탄도가 선체를 통과 ④ 보정이 갑판 높이와 수면 착탄점을 섞어 재서 갑판 밖 탄에서 꺼짐.
- 보정 `WW2_MIDWAY.assist`: 반경 23m · 이득 0.14 · 상한 3.5m (갑판 밖 약 2.5m 까지). 1절의 "최대 10m" 제안보다 약하다.
- 측정(같은 196시드, 보정 0 → 현재): careful 79% → 88%, rough 34% → 44%, naive 94% → 96%, auto 100%. naive(자동 조종이 기수를 배 중심에 고정)는 보정 없이도 94% 라서 밸런스 단계에서 따로 볼 것.
- 남은 것: 기체와 함선의 충돌 판정이 없다(비행갑판을 뚫고 지나간다).
- 검증: ww2_check OK, audit 0건, 07-10 identity 20/20.

### 2-B 작업 노트

- 기준 사본: `node scripts/ww2_sim.cjs snapshot $env:TEMP\base_2b` (작업 전, 9개 파일 + main · ui · midway_scene · index.html 사본). HEAD 9b424b7.
- 계획(순서): ① guns.js pilotArmor · ai.js 필드 게이트(aiFloor · aiVne) ② midway.js 1부(ww2MidwayStartTorpedo · 단계 · Zero · 게이지 · 어뢰 · 추락 · 안전장치) ③ mission/main/ui(1부 HUD · 그리기 · 재시도 규칙) ④ ww2_check 1부 검사 + 기존 2부 검사는 midwayPart:2 ⑤ ww2_sim midway1 측정 ⑥ 불변(identity · bob) ⑦ audit · 스크린샷.
- 결정: Zero AI 저공 교전은 기체별 필드 p.aiFloor(회복 고도 기준, 없으면 250 그대로) · p.aiVne(IAS km/h, 넘으면 감속)로만 켠다. 기존 기체는 필드가 없어 동작 · 난수 소비가 같다.
- [완료] guns.js pilotArmor(	arget.spec.pilotArmor !== false, 난수 순서 그대로). ai.js: ww2RecoverAlt 가 p.aiFloor 이면 기준 고도 aiFloor · 여유 1.5초(없으면 250m · 5초 그대로), speed 모드 저공 강하 금지, p.aiVne 초과 시 감속.
- [완료] midway.js 1부 초안: WW2_MIDWAY1, ww2MidwayStartTorpedo · ww2MidwayStepTorpedo · 게이지(ww2MwDrain/Pressure) · Zero(ww2MwSpawnZero/PickFor/Zeros) · TBD 조종(ww2MwLowFly/TbdPilot) · 어뢰(ww2MidwayDropCheck/DropTorpedo, ww2MwStepTorpedoes) · 추락(ww2MwFall) · 안전장치 · 단계. 검사용 ww2MidwayTbdAutopilot/TbdFly. ww2MidwayNew 은 midwayPart===2 일 때만 2부.
- 첫 측정(개발 하네스 $env:TEMP\mw1.cjs): 여유 5초일 때 Zero 가 거의 못 쏘고(탄 268발) 후방 총수에게 꼬리를 잃음 → 여유 1.5초로 고침. 조정 뒤 straight 10시드 생존 평균 약 77초(57~147), 무입력은 13초에 해면 충돌, 게이지 끝 straight 0~10 · 무입력 15~16, Zero 무피해 해면 충돌 20판 중 1, 프레임당 약 0.09ms.
- [완료] main.js(재시도: 2부 중 · 2부 결과에서만 2부부터, 1부는 빨리 감기 제외, 카메라 수면 위 2.5m, 어뢰 그리기, L 어뢰 문구), ui.js(1부 카드 · 게이지 막대 · 투하 가능 표시 · 히류 표식 · 조준기 기본값 · 일시정지 1부 문구 · 결과 1부 줄 · 격납고 1부/2부 브리핑 · TBD 전시), index.html 도움말.
- [완료] ww2_check: midwayBody 는 midwayPart:2, a6m2 방탄판을 실제 검사로 바꿈(난수 1회/0회), midway1Body 추가(20시드 · 5조종, new Function 로 실어 약 26초). ww2_sim: midway 는 midwayPart:2, midway1 명령 추가.
- 측정(ww2_sim midway1, 49시드, 8 워커): straight 생존 평균 79.2s(p10/50/90 55/70/136), 정상 투하 지점 도달 8/49, 남은 고공 Zero straight 6.4(0~11) · 무입력 15.3 · 도주 15.9 · 상승 15.4 · 선회 13.1, 1부 길이 최대 265s, 전부 끝남, Zero 무피해 해면 충돌 245판 중 2, 게이지 증가 0, 프레임당 0.3ms(8 워커 동시, 단독 약 0.09ms). 무입력은 13초에 해면 충돌.
- [완료] 불변: 07-10 identity 20/20, 08-18 · 09-15 시드 1~3 x 공중·지상 x 사격·무입력 24/24(임시 $env:TEMP\bobid.cjs), 2부(midwayPart:2) 기준 사본과 같은 결과 40/40($env:TEMP\p2id.cjs, 자동 · 오차 조준 x 시드 1~20).
- [완료] 화면: 격납고 · 체이스 · 조종석 · 어뢰 투하 장면 Edge 스크린샷 4장($env:TEMP\mw1_*.png). 2부 전이 장면은 페이지 안에서 1부를 통째로 돌리는 동안 Edge 가 PNG 를 쓰지 않아 못 찍었다(전이는 ww2_check 화면 검사가 본다). 스크린샷에서 찾아 고친 것: 카메라 옆에서 터진 경대공포 예광이 화면을 가로지르는 띠(midway_scene.js 굵기 상한 5px), 투하 표시의 ○×를 '안/밖'으로, 격납고 2부 줄 줄임.
- [완료] ww2_check OK(약 175초, 1부 검사 26초 + 화면 14초 포함), audit 0건(약 220초). 2-B 끝. 커밋은 총괄이 한다.
- 남은 것(다음 단계): 8배속 · 0.5배속 · 카메라 · 자막(cinema.js 가 phase · lastPlane · lastImpactT 를 읽는다), 무입력이면 13초에 해면 충돌, AI TBD 는 대부분(49판 평균 8~10기) 투하까지 살아남는다.

### 2-C 교차 검증 노트

- 고친 결함: ① 1부 끝 무전이 대기열에 남아 2부 안내(10:22 · J · L)가 늦게 나옴. 자리가 바뀔 때 무전과 연기를 비운다(main.js seatChanged) ② 1024x640 에서 어뢰 투하 한계 창이 무전 창에 가려짐. 화면 폭 1118 미만이면 y=160 에 둔다(ui.js) ③ 한계를 조금 넘은 값이 '15/15m 밖' · '15m, 15m 보다 높다' 로 표시됨. 올림으로 바꿈(ui.js · midway.js).
- 검사 추가(ww2_check): 플레이어가 마지막 생존자 · 전원 같은 틱 추락(dt 0.05), 한계 직상 문구, 전이 뒤 무전, 1024x640 투하 창 위치.
- 검증: ww2_check OK, audit 0건, 07-10 identity 20/20, 08-18 · 09-15 24/24, 2부 40/40.
- 화면: Edge 를 `--remote-debugging-port` 로 띄우고 Node 의 WebSocket(CDP)으로 `WW2.step` 을 나눠 돌리면 1부→2부 전이도 찍힌다.
- 남은 것(3단계): 플레이어가 격추된 뒤 1부가 1배속으로 최대 약 4분 이어진다(무입력이면 13초에 추락, 끝은 약 243초). 1024x640 에서 임무 카드와 나침반이 겹친다(영국 본토 항공전 HUD 도 같은 배치). 태평양 무전의 송신자가 'SECTOR CONTROL 지상 관제' 다. 'card' 단계에서 Enter 를 누르면 1부부터 다시 한다.

### 3 연출 노트

- `ww2/cinema.js` 는 화면 전용이다. `midway.phase` 를 읽기만 하고 난수를 쓰지 않는다. `ww2CinemaAttach` 를 붙이지 않은 월드(검사 · 모의)와 2부부터 다시 하기에는 진입 장면이 없다.
- 타이밍(`WW2_CINE`, 실시간 초): 플레이어 격추 뒤 8배속, 마지막 VT-3 기 0.5배속(최소 1.5초), 암전 0.9 · 자막 3개 각 3초(1.1초부터) · card 10.3, 진입 장면 9.5(밝아지기 1.4, 4.2~8.6초에 플레이어 기체로 이동), 조종 인수 안내 5, 폭탄 알림 3.
- 후방 사수 시점 창: 아카기 명중 0.2초 뒤부터 오른쪽 위 작은 창(폭 220~300px)에 아카기를 천천히 돌며 보여 준다. 조종은 그대로다.

### 5,000m 진입 조정 (소유자 지정)

- 원인: 브레이크를 편 종단속도(135m/s)와 투하 고도는 4,500m 와 같았다. 달랐던 것은 투하 순간의 자세다. 급강하 조준(`ww2MwTrack`)이 당길 방향 +u · -u 중 지금 자세에 가까운 쪽을 골라, 5,000m 에서는 배면인 채 투하했다. 당기면 수직을 지나 돌아 나와 약 135m 를 더 잃었다.
- 고침: `ww2MwTrack` 은 정립에 가까운 쪽을 고르고 오차가 작으면 정립으로 굴린다. 회복 중 자동 조종은 스로틀을 닫는다.
- 값: `alt` 4500→5000, `dist` 4500→3800, 급강하 시작 여유 `pushLead` 700→900(브레이크는 +300), 3번기 `tailDelay` 3→6초. 3번기는 플레이어가 급강하에 들어가면 따라 내려가지 않고 그 고도에서 스로틀 0.2 로 기다린다.
- `immuneMaxT` 150 · `timeLimit` 240 · 아카기 위치(원점) · 3번기 단독 강하 100초는 그대로 둔다(급강하가 약 28초 뒤에 시작해 여유가 더 늘었다).
- 안내: HUD 에 아카기 표식 · 거리 · 강하각은 있었지만 내려갈 시점 표시는 없어서, 급강하 지점 무전을 한 번 보낸다(`mw.diveCue`, 조종 인수 약 28초 뒤).
- 측정(ww2_sim midway, 49시드, 회복 최저는 평균/최저 m):

| 조종 | 명중 4,500 → 5,000 | 회복 최저 4,500 → 5,000 | 해면 추락 4,500 → 5,000 |
|---|---|---|---|
| auto | 100% → 100% | 209/128 → 220/145 | 0 → 0 |
| careful | 92% → 80% | 178/1 → 204/80 | 1 → 0 |
| rough | 43% → 43% | 147/1 → 185/2 | 1 → 1 (273m 투하) |
| naive | 100% → 100% | 277/251 → 284/262 | 0 → 0 |
| low500 | 100% → 100% | 159/77 → 155/89 | 0 → 0 |
| low450 | 100% → 100% | 79/36 → 100/26 | 0 → 0 |

- AI 1 · 3번기 빗나감 · 손실 0. 3번기는 플레이어보다 2.6~6초 뒤에 투하한다(조준 오차 · 늦은 진입 30시드씩).
- 검증: ww2_check OK, audit 0건. Edge CDP 로 1부를 거쳐 5,000m 진입 장면과 조종 인수 화면을 확인.
- 남은 것: 플레이어가 100초 넘게 급강하하지 않으면 3번기가 먼저 들어간다. 사람이 배면인 채 500m 에서 당기면 정립보다 약 100m 넘게 더 잃는다.

### 4 소리 노트

- `ww2/sound.js` (`window.WW2Sound`). sfx.js 의 구조를 가져온 독립 모듈이고 샘플 파일 없이 전부 합성한다. `index.html` 에서 `ui.js → sound.js → main.js`.
- 월드를 읽기만 한다. main.js `updateSound()` 가 `render()` 끝에서 넘긴 상태를 직전 프레임과 견줘 소리를 낸다(남은 탄, `hitT`, `ordnance`, 새 탄환 · 폭발 · 대공포 · 어뢰 객체, 무전 머리글). midway · mission · guns 는 고치지 않았다.
- 발음 상한 24(일반 18, 중요한 소리만 24), 종류별 최소 간격. 8배속에서도 그리는 프레임마다 한 번만 본다.
- 연출: `ww2CinemaAudio()` 의 muffle 은 마스터 로패스(20kHz → 320Hz), gain 은 마스터 게인에 곱한다.
- 옵션: 격납고 '조작 보조' 줄의 '소리' 버튼, localStorage `ww2Sound` ('0' 이면 끔). 단축키 없음.
- 측정(Edge OfflineAudioContext, 48kHz, peak/RMS): 직렬 엔진 전개 0.139/0.038, 성형 0.203/0.054, .303 0.210/0.016, .50 0.287/0.031, 20mm 0.404/0.049, 폭발 100m 0.475/0.051, 어뢰 투하 0.454/0.027, 전부 동시 0.647/0.181, 클리핑 0. 일시정지 · 연출 게인 0 은 0.
- 검사: ww2_check `runWw2SoundCheck` (가짜 AudioContext). ww2_check OK, audit 0건, 07-10 identity 20/20.
- 남은 것: 귀로 듣는 확인(음색, 음량 균형). 폭격기의 폭탄 투하음은 없다(착탄 · 물기둥만).

### 5 끝-끝 점검과 마감 노트

- 방법: 헤드리스 Edge + CDP 로 실제 키 · 마우스 입력만 보내 격납고 → 1부 → 2부 → 결과 → 재시도 → 격납고 → bob0710 을 1280x720 · 1024x640 에서 완주. 콘솔 예외 · 경고 0건.
- Edge 실행 주의(이 샌드박스): 기본 실행은 60~90초 뒤 C++ 예외(0xE06D7363)로 죽는다. `--guest --edge-skip-compat-layer-relaunch` 를 붙이면 살아 있다. Chrome · Electron 은 파이프 생성이 거부돼 못 쓴다. `.ps1` 실행은 실행 정책에 막히므로 명령을 그대로 적는다.
- 고친 것: 태평양 무전 화자(TORPEDO THREE / BOMBING SIX), 망원 조준경 중 기총 조준 원 숨김, 좁은 화면에서 조준 중 무전 창을 위로, 기체 · 함선 충돌(`ww2MwShipHit`, 선체 · 갑판 · 함교 · 호위함 상부), 함선 350m 안 Zero 회복 고도 60m, 결과 화면 '1부(뇌격)부터 다시', 조준경에 C(조종석)가 필요하다는 안내, 격추 뒤 8배속 동안 연기 축소, 진입 본대 9기를 2D 로 그림(flat), 격납고 잘린 두 줄.
- 충돌 측정: 2부 자동 · 오차 · 무입력 x 49시드 0건, 1부 5조종 x 49시드 0건(Zero 회복 고도를 올리기 전에는 245판 중 2건).
- 검증: ww2_check OK, audit 0건, 07-10 identity 20/20, ww2_sim midway 는 5,000m 표와 같은 값.
- 프레임(sim+render, 헤드리스 소프트웨어 그리기, 평균 ms): 1부 13~17, 2부 21~22, 진입 장면 30~38(고치기 전 130).
- 남은 것(설계 판단): 급강하 중 구름이 수 초 동안 아카기를 가린다. 조준경 안에 녹색 비행경로 표식이 남는다. 1024x640 에서 무전 창이 내 기체를 가리고 임무 카드 · 나침반, 격납고 제원 줄이 겹친다(영국 임무와 공통). 귀로 듣는 소리 확인.

### 6-B 작업 노트 (움직이는 항모 착함 · 이함 연습)

- [완료] `ww2/deck.js` 신설(DOM 없음). 로드 순서 `midway.js → deck.js → campaign.js`, ww2_check · ww2_sim `FILES` 갱신(ww2_sim `ADDED_LATER` 에도 추가).
- [완료] 표면: `p.surface`(항모)가 있을 때만 `fm.js` `ww2Substep` 이 갑판 활주(`ww2DeckGroundStep`) · 바람 속 공기 좌표 적분 · 접지 판정(`ww2DeckContact`)을 쓴다. 없으면 기존 경로 그대로.
- [완료] `mission.js`: 모드 `'deck'` 분기(`ww2DeckNew` · `ww2DeckMissionStep`), 착함 연습에는 탈출 없음. `main.js`: LSO 무전, Y 키, 바다 · 항모 그리기, 암전, 카메라 갑판 하한. `ui.js`: 격납고 '착함' 탭, HUD 카드 · LSO · 알림, 속도 테이프=대기속도, 고도 테이프=갑판 기준. `index.html` 도움말.
- 다음 단계(인터미션)가 쓸 함수: `ww2DeckShip(name, o)`, `ww2DeckStart(world, ship, { start: 'approach'|'launch', assist })`, `ww2DeckStep(world, dt)`(world.t 는 부르는 쪽), `ww2DeckPlace(world, to)`, `ww2DeckToggleAuto(world)`, `ww2DeckAutopilot(world, ww2DeckPilotState(), dt)`. 상태 `world.deck{phase: approach|rollout|trap|stopped|launch|airborne|failed, task, attempts, wire, last, landings, launches, bolters, crashes, fails, auto, fade, lso}`.
- 주의: `ww2DeckStart` 는 `world.planes` 를 SBD 한 대로 바꾼다. Yorktown 은 `ww2DeckShip('yorktown')` (치수 같음).
- 측정(49시드, dt 1/60): 자동 착함 49/49(전부 3번 와이어, 침하 1.89m/s), 사람 흉내 38/49=78%(와이어 1~6: 2,3,7,6,12,8, 침하 평균 2.0 최대 2.9m/s, 실패 11건 전부 볼터). 폭탄 적재 이함 49/49 둘 다, 활주 자동 209m · 사람 흉내 평균 215 최대 229m.
- 사람 흉내 값(`WW2_DECK_HUMAN`)은 목표 범위에 맞춰 골랐다. 키를 1/4 단위로 거칠게 누르고 이득이 큰 첫 설정은 14/49(하강률 · 램프 충돌)였다. 실제 난이도는 소유자 시험으로 정한다.
- 손을 놓으면 프로펠러 토크로 왼쪽으로 기운다(8초에 15도, 약 24초에 바다). 비행 모델은 바꾸지 않았다.
- 검사: ww2_check `runDeckCheck` · `runDeckScreenCheck`. 07-10 identity 20/20, 08-18 · 09-15 24/24, midway 2부 49시드 표 동일(모두 `base_deck` 기준).
- 교차 검증에서 고침: 한 기체의 두 번째 볼터가 안내 · 횟수에 빠지던 것, 갑판 끝에서 굴러 떨어질 때 '다시 떴다' 안내, 폭 1118 미만 화면에서 무전 창이 실패 원인 · 착함 결과 · [Y] 안내를 가리던 것(착함 알림을 y=180 으로). ww2_check `runDeckScreenCheck` 에 검사 추가.
- 남은 것(설계 판단): 이함 성공 뒤 접근 위치로 옮겨지기 전에 추락하면 이함 실패로 센다. 자동 조종 중 G 로 착륙장치를 올리면 그대로 실패한다. 체이스 시점에서는 접근 중 내 기체가 항모를 가린다(조종석 C 는 보인다). 키를 길게 누르는 입력 흉내는 성공률이 0~30% 대까지 떨어진다.
