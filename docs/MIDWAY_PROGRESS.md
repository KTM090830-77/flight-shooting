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

- [ ] 1-A SBD 제원·모델 (data.js, models.js)
- [ ] 1-B 항모·바다·대공포 그리기 (midway_scene.js)
- [x] 1-C 2부 급강하 폭격 규칙과 연결 (midway.js, fm.js, main.js 등)
- [ ] 1-D 교차 검증 → 커밋
- [ ] 2-A TBD · A6M2 제원·모델
- [ ] 2-B 1부 규칙 (VT-3, Zero, 어뢰, 게이지)
- [ ] 2-C 교차 검증 → 커밋
- [ ] 3 연출 (cinema.js) → 커밋
- [ ] 4 사운드 (sound.js) → 커밋
- [ ] 5 격납고·결과·재시도 화면, 문서, 밸런스 측정, 최종 검증 → 커밋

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
