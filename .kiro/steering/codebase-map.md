# 코드베이스 지도 (The Unsung Ace)

파일을 찾을 때 이 지도를 먼저 본다. 줄 수와 줄 번호는 작성 시점 값이므로 **줄 번호는 Select-String(grep)으로 확인한 뒤** 그 주변만 읽는다.

```powershell
Select-String -Path public/game/sim/*.js -Pattern 'function stepRadar\b'
```

## 1. 스크립트 로드 순서 (`public/game/index.html` 55~102행)

모든 스크립트는 전역 스코프를 공유한다. 로드 시점에 실행되는 코드는 **뒤 파일의 `const` 를 볼 수 없다**.

1. 기반: `math.js`
2. data: `data/core` → `data/scenarios` → `data/profiles` → `data/pylons` → `data/techtree` → `data/flavor` → `data/battlepass` → `data/asm_routes` → `data/saboteur` → `data/loadout_fidelity`
3. 오디오: `bgm.js` → `sfx.js`
4. sim: `sim/core` → `envelope` → `heli_physics` → `surface_units` → `sensors` → `passive_geo` → `visual_sig` → `laser_rf` → `awacs_calls` → `ejection` → `hit_shape` → `aa_missiles` → `ag_missiles` → `bombs` → `weapons` → `damage` → `sp_weapons` → `optical_camo` → `systems` → `missions` → `ai.js`
5. render: `render/aircraft_gl` → `world` → `aircraft_models` → `aircraft_rig` → `hud` → `ui`
6. UI/MP: `replay.js` → `techtree.js` → `wingman.js` → `multiplayer.js` → `mp/cutscene` → `mp/ui` → `battlepass_ui.js` → `main.js`

2차대전(`ww2/index.html`): `../math` → `../render/aircraft_gl` → `../render/hud` → `../render/ui` → `data` → `fm` → `guns` → `ai` → `mission` → `midway` → `deck` → `campaign` → `models` → `midway_scene` → `cinema` → `ui` → `sound` → `main`

이름이 겹치는 파일: `data/core.js`≠`sim/core.js`, `data/techtree.js`(데이터)≠`techtree.js`(UI), `ai.js`≠`ww2/ai.js`.

## 2. 파일 인덱스 `[경로 | 줄 수 | 담당 | 핵심 전역·함수]`

### data (`public/game/data/`)
- `core.js` | 2969 | 기본 기체·무장·RWR 원형, 난이도 | `AIRCRAFT`(506), `WPN`(1484), `BOMB`(774), `AIRCRAFT_RWR`, `selAcOrder`
- `scenarios.js` | 2890 | 시나리오·무전·보스 제원·적 도감·튜토리얼 | `SCENARIO`, `CARRIER_CAPABLE_AC`, `ENEMY_ENCYCLOPEDIA`, `TUTORIAL_DEFS`, `getMission7Loadouts`
- `profiles.js` | 5582 | 물리 프로필·총구·손상·착함·SP 시나리오·현실기 확장 | `AC_GUN_MUZZLES`(641), `SUBSYS_SPEC`(1411), `NO_HMD_AIRCRAFT`/`hasHmdAc`(1494~), `resolveSlot2Key`, `resolveWeaponLaunchMount`
- `pylons.js` | 5521 | 파일런 스키마·로드아웃 컴파일·상성·국가별 기체 | `getPylonSchema`(439), `filterPylonSchemaForTechTree`(3797), `compilePylonLoadout`, `RADAR_PROFILE`(4677), `getWeaponMatchupMul`
- `techtree.js` | 7231 | 테크트리·데이터링크·6~7세대·익형·통합 로드아웃 | `TECH_TREE_AIRCRAFT`(156), `TECH_TREE_WEAPONS`(351), `resolveTreeLoadout`(1055), `AIRCRAFT_DATALINK`(2043), `AIRCRAFT_WING_TYPE`(3576)
- `flavor.js` | 5085 | 기체·무장 도감 | `AC_FLAVOR`(2~), `WPN_FLAVOR`(994~)
- `battlepass.js` | 3822 | 배틀패스 S1~S4+ 보상·기체·무장 등록 | `BP_SKINS`, `BP_SEASON_ORDER`, `registerBattlePassAircraft`(1598), `bpRecordMatchResult`, `bpRedeemHiddenCode`
- `asm_routes.js` | 273 | 공방전 ASM 루트(JTAC), 서버 공용 | `ASM_ROUTES_LIB`
- `saboteur.js` | 85 | 폭파조·은신·핵장치, 서버 공용 | `SABOTEUR_LIB`
- `loadout_fidelity.js` | 193 | 프리셋 로드아웃 고증 최종 필터 | `LOADOUT_FIX`, `fixPresetLoadout`, `selfDefenseFromPylons`

### sim (`public/game/sim/`, `ai.js`)
- `sim/core.js` | 5027 | 월드 생성·스폰·피해·플레이어 비행 | `makePlayer`(337), `normalizeAircraftSpecs`(483), `newWorld`(925), `stepPlayer`(2756), `hurt`/`killAc`
- `sim/envelope.js` | 184 | 선회 성능 envelope | `buildAircraftEnvelope`, `getAircraftEnvelope`, `sampleEnvelope`
- `sim/heli_physics.js` | 1116 | 회전익 물리 | `stepHelicopterPlayer`, `stepHeliGunTurret`, `vtolHoverForce`, `HELI_OEI_STAGES`
- `sim/surface_units.js` | 2555 | MP 지상·함선 유닛(물리·무장·모델·HUD) | `SURFACE_CLASSES`, `getSurfaceSpec`, `stepSurfacePlayer`, `stepSurfaceAiUnits`, `drawSurfaceHud`
- `sim/sensors.js` | 2210 | 레이더·스텔스·DIRCM·CM·데이터링크·시커·RWR | `stepRadar`, `stepRwr`, `updateSeeker`, `stepLink`, `AIRCRAFT_RCS_M2`
- `sim/passive_geo.js` | 285 | 수동 위치탐지·L밴드 | `stepPassiveGeo`, `stepLBand`, `passiveTrackFor`
- `sim/visual_sig.js` | 106 | 비행운·배기 연기 | `VISUAL_SIG`, `stepVisualSig`
- `sim/laser_rf.js` | 101 | LRF·LWR·EOTS | `stepLaserRanger`, `toggleLaserRanger`, `laserIlluminate`
- `sim/awacs_calls.js` | 92 | 싱글 AWACS 콜 | `stepAwacsCalls`
- `sim/ejection.js` | 369 | 사출·조종사 구조 | `startEject`, `stepSeat`, `startRescue`, `EJECT_SPEC`
- `sim/hit_shape.js` | 302 | 메시 히트박스 | `hitShapeTest`, `hitMeshOf`, `hitZoneKey`
- `sim/aa_missiles.js` | 2614 | AAM DLZ·발사·유도, 기총·기만체 | `calcAamDlz`, `resolveIrWpnKey`(107), `fire`, `stepMissile`, `gunFire`
- `sim/ag_missiles.js` | 1011 | 공대지·대함 미사일 | `fireAgm`, `fireKh29`, `fireAshm`, `stepAshmMissile`
- `sim/bombs.js` | 1264 | 폭탄·집속·CCIP/CCRP·SDB·전술핵 | `dropBomb`, `stepBomb`, `computeCcrpSolution`, `stepSdbBomb`
- `sim/weapons.js` | 1811 | 무장 슬롯·선택·월드 스텝·함대 방어 | `stepWorld`(372), `selectWeapon`, `getActiveSlotWeapon`, `stepShipDefense`
- `sim/damage.js` | 1781 | 계통 손상·화재·다발 엔진·파편 | `addSubsysDmg`, `applyPlayerSubsystemHit`, `applyAirSubsystemHit`, `stepAircraftFires`
- `sim/sp_weapons.js` | 3063 | 특수무장(ARM·레일건·ADMM·UAV·레이저) | `stepKh31pMissile`, `fireRailgunShot`, `stepRailgun`, `stepAdmmMissile`, `deployUav45`
- `sim/optical_camo.js` | 245 | 광학 위장 | `stepOpticalCamo`, `toggleOpticalCamo`, `getCamoTransmitterStatus`
- `sim/systems.js` | 6542 | 체크포인트·무전·보스(AAS·잠수함)·블랙박스/AAR·터렛 | `saveCheckpoint`, `loadCheckpoint`, `stepAas`, `stepSubmarine`, `buildBlackboxAar`
- `sim/missions.js` | 7187 | 미션 페이즈·보스·훈련·AC-130 | `stepXanxus`, `stepTrainingWorld`, `stepAc130WeaponsAndAutoDefense`, `stepStonehenge`, `stepMission56`
- `ai.js` | 7118 | 적·호위·편대기 AI, 적 SAM | `flyAI`(413), `aiEscort`, `apexTacticalDecision`, `stepSamMissile`, `aiWingman`

### render
- `render/aircraft_gl.js` | 481 | WebGL Z-buffer 기체 렌더러 | `renderQueue`, `_initGL`, `computeDepthAB`
- `render/world.js` | 4826 | 카메라·지형·월드 오브젝트·CCIP | `updateCamera`, `MODELS`(416), `drawAc`, `drawWorld`(1186), `drawGroundTargets`
- `render/aircraft_models.js` | 2829 | 기체 3D 모델 레지스트리(`MODELS.<key>`) | `buildRealisticAirframe`(288), `mkF4`, `mkFlanker`, `mkF35`, `mkKf21`
- `render/aircraft_rig.js` | 1765 | 가동 파츠(VTOL·TVC·기어·에어브레이크) | `buildVtolRig`, `buildTvcRig`, `buildAirbrakes`, `buildLandingGear`, `AIRBRAKE_MAP`
- `render/hud.js` | 6714 | HUD·전술맵·레이더/RWR 화면 | `drawHud`(4467), `drawMap`, `drawRadar`, `drawMpMatchHud`, `drawOverlay`
- `render/ui.js` | 5751 | 격납고·파일런 편집·도감·튜토리얼·보스 모델 | `drawSelect`(228), `drawPylonEditorModal`, `drawInspect`, `drawEnemyInspect`, `drawSituationalTutorial`

### UI / MP / 셸
- `main.js` | 3354 | 입력·루프·경보음·아레나·설정 | `readInput`(3137), `frame`(3182), `checkDebugCheatKey`, `makeArenaWorld`, `stepRwrAudio`
- `multiplayer.js` | 5506 | MP 클라이언트 상태·메시지·동기화 | `MP_STATE`(220), `launchMultiplayerWorld`, `handleServerMessage`(1730), `stepMultiplayerClient`, `syncCapitalConquestDefenses`
- `mp/ui.js` | 2384 | MP 로비·리스폰 UI | `renderMpOverlay`, `renderRespawnOverlay`, `bindOverlayEvents`
- `mp/cutscene.js` | 691 | MVP 컷신 | `startMvpCutscene`, `buildClassMvpsFromResult`
- `replay.js` | 2374 | 녹화·리플레이·AI 디브리핑 | `stepReplayRecorder`, `compressReplayForAi`, `buildLocalFallbackDebrief`, `renderReplayStudio`
- `techtree.js` | 1336 | 테크트리 UI | `renderTechTreeModal`, `renderTreeGraph`, `renderDetailPanel`
- `wingman.js` | 587 | 편대원 편성 모달 | `openWingmanModal`, `render`
- `battlepass_ui.js` | 473 | 배틀패스 UI | `renderBpModal`, `ensureOverlayEl`
- `bgm.js` | 1542 | BGM 엔진 | `BGM_TRACKS`, `resolveMissionBgm`, `playTrack`, `syncWorld`
- `sfx.js` | 450 | 효과음 | `SFX`, `initLoops`, `playTone`
- `math.js` | 78 | 벡터·기저 | `rotV`, `rotateBasis`, `sanitizeBasis`, `rnd`
- `public/game/index.html` | 104 | 스크립트 로드 순서
- `server.ts` | 723 | 웹 서버 + 리플레이 디브리핑 API(Gemini) | `createApp`, `sanitizeDebriefPayload`, `buildDebriefPrompt`
- `electron/main.cjs` | 516 | 데스크톱 셸 | `createMainWindow`, `startLoopbackServer`, `registerIpcHandlers`
- `electron/security.cjs` · `preload.cjs` | 173 · 29 | 경로 검증 · IPC 브리지

### ww2 (`public/game/ww2/`, 본편과 별개)
- `data.js` | 421 | 기체 제원(Spitfire · Hurricane · Bf 109 · Bf 110 · Do 17 · He 111 · SBD-3 `sbd3` · TBD-1 `tbd1` · A6M2 `a6m2`), 탄종·탄띠 | `WW2_AIRCRAFT`(92), `WW2_FIGHTER_HP`(74), `WW2_ROUNDS`(79), `WW2_BELTS`(86)
- `fm.js` | 334 | 프로펠러기 비행 모델 | `ww2NewPlane`, `ww2Substep`, `ww2StepEngine`, `WW2_HEAT`
- `guns.js` | 182 | 탄도·피격 | `ww2FireGuns`, `ww2StepBullets`, `ww2Damage`
- `ai.js` | 214 | 전투기·폭격기 AI | `ww2AiStep`, `ww2PickTarget`, `ww2BomberStep`, `ww2Recover`
- `mission.js` | 801 | 임무 규칙(DOM 없음). 07-10 · 08-18 · 09-15(`WW2_BOB0915`, 두 파). `ww2NewMission` · `ww2MissionStep` 첫머리가 미드웨이를 `midway.js` 로 넘긴다 | `ww2NewMission`(287), `ww2MissionCfg`(166), `ww2BuildAirfieldTargets`(179), `ww2SpawnWave`(396), `ww2NextWave`(456), `ww2WaveResult`(538), `ww2Result`(563), `ww2MissionStep`(623), `ww2StepWaveRules`(711), `ww2StepBob`(751)
- `midway.js` | 1139 | 미드웨이 임무 규칙(DOM 없음, `WW2_MISSIONS` 미등록, 임무 키 `midway`). 1부 VT-3 의 TBD 뇌격(히류) · 2부 VB-6 의 SBD 급강하 폭격(아카기): 폭탄 탄도 · 대공포 · 게이지 · 결과 | `WW2_MIDWAY`(32), `ww2MidwayNew`(242), `ww2MidwayStartDive`(259), `ww2MidwayStep`(500), `ww2MidwayResult`(707), `WW2_MIDWAY1`(741), `ww2MidwayStartTorpedo`(764), `ww2MidwayStepTorpedo`(805)
- `deck.js` | 420 | 움직이는 항모 착함 · 이함 연습(DOM 없음, 모드 `deck`, `p.surface`): 갑판 활주 · 와이어 · 접지 판정 · LSO · 자동 조종 | `ww2DeckStart`, `ww2DeckStep`, `ww2DeckContact`, `ww2DeckLso`, `ww2DeckAutopilot`
- `campaign.js` | 229 | 영국 본토 항공전 캠페인 전황·임무 순서(3개)·손실 감산 | `WW2_CAMPAIGN_ORDER`(8), `ww2CampBriefing`(168), `ww2CampLossCut`, `ww2CampApplyResult`(205)
- `models.js` | 427 | 3D 모델(SBD-3 · TBD-1 · A6M2 포함, `markType` `us` · `hinomaru`) | `ww2BuildModel`(7), `WW2_MODELS`(344)
- `midway_scene.js` | 885 | 미드웨이 바다 · 구름 · 항모 · 대공포 · 어뢰 · 폭발 그리기(화면 전용) | `ww2DrawSea`, `ww2DrawCarrier`, `ww2DrawFlak`, `ww2DrawTorpedoes`, `ww2DrawBlast`
- `cinema.js` | 221 | 미드웨이 연출: 8배속 · 0.5배속 · 카메라 · 암전 자막 · 2부 진입 장면(`midway.phase` 를 읽기만 함) | `WW2_CINE`, `ww2CinemaAttach`, `ww2CinemaSpeed`, `ww2CinemaStep`, `ww2CinemaCamera`, `ww2DrawCinema`
- `ui.js` | 884 | 격납고·HUD·결과 | `ww2DrawHangar`, `ww2DrawHud`, `ww2DrawPanels`
- `sound.js` | 425 | 2차대전 소리(샘플 없이 합성, 월드를 읽기만 함, 격납고 `ww2Sound` 옵션) | `WW2Sound`(`unlock` · `update` · `setEnabled`)
- `main.js` | 1044 | 상태·입력·렌더 | `readInput`, `simTick`, `render`
- `index.html` | 70 | WW2 로드 순서

### 서버 `electron/mp-server.cjs` | 7083 | 멀티플레이 권위 로직
- **클라이언트 미러 표**: `SURFACE_CLASSES`·비용·HP(42~74), `AIRCRAFT_GEN_MAP`(148), `AIRCRAFT_ROLE_MAP`(184), 역할 Set들(229~243), `SERVER_ROLE_HP_CAP`/`FICTIONAL_HP_CAP`(269~), `CONQUEST_BOT_POOLS`(588~), `CONQUEST_MAPS`(1173)
- 공용 파일 로드: `data/asm_routes.js`, `data/saboteur.js` 를 vm 평가(1280~1294)
- 함수: `resolveMaxWeaponDamage`(348), `createCapitalConquestState`, `createMultiplayerEngine`(2035~6916, 내부에 `handleConnection`(4398)와 `case '<type>':` 메시지 처리 4475~), `attachMultiplayerWsServer`, `startStandaloneLanHost`

### scripts
- `audit.cjs` | 7063 | 커밋 전 필수 검사(`node scripts/audit.cjs`). 구획: [1]구문 61 · [2]VM 로드 79 · [3] 데이터 199 · 3b 명세 불변식 230 · [4] 스모크 346~ · 4g 서버 6032 · 4h 미러 표 6625 · [5] 정적 분석 6737
- `audit_mp.cjs` | 800 | 서버+클라이언트 MP 시나리오 | `createBrowserClientVm`, `runAll`
- `flight_bench.cjs` | 505 | 결정론적 비행 성능 벤치 | `createGameVm`, `runBench`
- `ww2_check.cjs` | 4578 | WW2 검사(audit 이 호출) | `loadWw2`, `runWw2Check`
- `build_series_manuals.cjs` | 658 | 시리즈 교범 생성 | `extractInGame`, `seriesDoc`, `threatDoc`
- `build_manual_pdf.cjs` | 153 | HTML→PDF
- `capture_hud.cjs` | 120 | HUD 스크린샷
- `ww2_sim.cjs` | 444 | WW2 병렬 모의전(개발용): `balance [--confirm]` · `snapshot <dir>` · `identity --base <dir>` · `midway` · `midway1` · `bench`(OS 샌드박스에서는 금지, `--no-pin` 으로만 실행) | `detectCores`, `runJobs`, `FILES`(ww2_check 와 같게 유지)

## 3. 대형 파일과 덮어쓰기 주의

### 1,000줄 초과 — 통째로 읽지 말 것
| 줄 수 | 파일 (`public/game/` 생략) |
|---|---|
| 7000+ | `data/techtree` 7231, `sim/missions` 7187, `ai` 7118, `electron/mp-server.cjs` 7083, `scripts/audit.cjs` 7063 |
| 5000~6999 | `render/hud` 6714, `sim/systems` 6542, `render/ui` 5751, `data/profiles` 5582, `data/pylons` 5521, `multiplayer` 5506, `data/flavor` 5085, `sim/core` 5027 |
| 2000~4999 | `render/world` 4826, `data/battlepass` 3822, `main` 3354, `sim/sp_weapons` 3063, `data/core` 2969, `data/scenarios` 2890, `render/aircraft_models` 2829, `sim/aa_missiles` 2614, `sim/surface_units` 2555, `mp/ui` 2384, `replay` 2374, `sim/sensors` 2210, `docs/TUA-Technical-Manual.html` 2059 |
| 1001~1999 | `sim/weapons` 1811, `sim/damage` 1781, `render/aircraft_rig` 1765, `bgm` 1542, `techtree`(UI) 1336, `sim/bombs` 1264, `sim/heli_physics` 1116, `sim/ag_missiles` 1011 |

읽는 법: ① `Select-String` 으로 함수·키의 줄 번호를 찾고 ② `read_file` 에 `offset`/`limit`(100~300줄)를 줘서 읽는다. 기체 키는 여러 파일에 나오므로 `Select-String -Path public/game/data/*.js -Pattern "\bf16v\b"` 처럼 범위를 먼저 좁힌다.

### 후행 덮어쓰기 — 값이 "안 먹으면" 여기를 본다
표의 최초 선언만 고치면 뒤 파일이 덮을 수 있다. 수정 전 전 data 파일에서 키를 검색한다.

| 대상 | 선언 | 뒤에서 덮거나 확장하는 곳 |
|---|---|---|
| `AIRCRAFT` | `core:506` | `core` 640~ · `scenarios` 894~ · `profiles` 2847~(`applyExistingAircraftUpgrades` 5115) · `pylons` 4901~5409 · `techtree` 2277~7140(`calibrateAllAircraftGuns` 3172, `registerClassic1G2GJets` 6621) · `battlepass` 1598~3819 |
| `RADAR_PROFILE` | `pylons:4677` | `pylons` 5179~5450 · `techtree` `enrichRadarProfiles` 3252~3357, ~6204 · `battlepass` 2936~3515 |
| `AIRCRAFT_WING_TYPE` | `techtree:3576` | `techtree` 5929~6100 · `battlepass` 1859~2922 |
| `AIRCRAFT_DATALINK` | `techtree:2043` | `techtree` 5691~6096 · `battlepass` 2631~2927 |
| `AC_GUN_MUZZLES` | `profiles:641` | `battlepass` 2659~2964 |
| `AC_FLAVOR` / `WPN_FLAVOR` | `flavor:2` / `flavor:994` | `battlepass` 2321~3817 (짧은 스텁 덮어쓰기 금지) |
| `WPN` / `BOMB` | `core:1484` / `core:774` | `core` 1693~2903 · `scenarios:1444` · `profiles` 4785~4826 · `pylons:4890` · `battlepass` 3203~3745 |
| 도감·desc 문자열 | — | `pylons` 4521 `sanitizeAllDescriptions…`, `techtree` 7208 `sanitizeFinalDescriptions` (괄호 정리) |
| RWR | `core:1948` | `techtree` 7193 `registerMissingRwr` |

### 함수 재할당(래핑) — 마지막 정의가 실제 동작
| 함수 | 래핑 지점 (로드 순) |
|---|---|
| `selAcOrder` | `core:2629` → `profiles` 2271, 5208 → `techtree` 1560 |
| `getMission7Loadouts` | `scenarios` → `profiles` 5229, 5439 → `pylons` 5455 → `loadout_fidelity` 179 |
| `loadoutsOf` | → `techtree` 6356(원본 보관), 6585 → `loadout_fidelity` 184 |
| `resolveTreeLoadout` | `techtree:1055` → `loadout_fidelity` 189 |
| `resolveSlot2Key` | `profiles:5305` → `techtree` 1538 |
| `canEquipDropTank` | `profiles` 1579, 2278, 5221 |
| `recordWorldClear` | `scenarios` → `profiles` 1644, 1751, 2480 |

`loadout_fidelity.js` 는 data 중 마지막이라 `LOADOUT_FIX` 대상 기체의 프리셋은 여기서 최종 교정된다.

## 4. 지도 갱신
파일 추가·분리·로드 순서 변경 시 1·2절을, 새 덮어쓰기 지점이 생기면 3절을 함께 고친다. `node_modules`, `.git`, `dist` 는 지도 대상이 아니다.
