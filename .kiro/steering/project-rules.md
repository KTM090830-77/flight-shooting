# The Unsung Ace — 에이전트 필수 준수 규칙

## 1. 문서 우선순위 및 절대 원칙
1. `AGENTS.md` 및 `IMPLEMENTATION_SPEC.md`가 최우선이다. `AIRCRAFT_WEAPON_AUTHORING_GUIDE.md`와 충돌 시 반드시 `IMPLEMENTATION_SPEC.md` 부록 B의 정정을 따른다.
2. **조용한 폴백 금지**: 누락해도 크래시하지 않고 기본값으로 동작하는 표가 많으므로, 신규 기체·기능 추가 시 모든 관련 표에 명시적으로 등록한다.
3. **표준 단위 엄수**: 각도/각속도 `rad` (`* D2R`), 양력기울기 `1/rad` (`* R2D`), 추력 `N` (`* LBF`), 중량 `lb`, 면적 `m²`. (가변익 후퇴각만 `deg`)
4. **로드 순서 및 전역 스코프**: `public/game/index.html` 로드 순서를 엄수한다. 최상위 `const`/`let` 중복 선언(`SyntaxError` 유발) 및 선행 파일에서의 후행 전역 즉시 평가를 금지한다.
5. **객체 복사 및 별칭 금지**: 파생형 기체/무장은 `swing`, `tvc`, `loadouts` 등 중첩 객체를 반드시 새로 복사하고, 3D 모델·표는 별칭(참조 공유)을 절대 쓰지 않는다.

## 2. 핵심 데이터 위치 (가이드 오류 정정본)
- `AIRCRAFT_WING_TYPE`: `public/game/data/techtree.js` (후행 덮어쓰기 지점 전부 확인)
- `RADAR_PROFILE`: `public/game/data/pylons.js` (뼈대) + `techtree.js` / `battlepass.js` 덧쓰기
- `NO_HMD_AIRCRAFT`: `public/game/data/profiles.js`
- `CARRIER_CAPABLE_AC`: `public/game/data/scenarios.js`
- 헬기 물리 스키마: `rotorSpec` (`heliMaxSpd` 등 구형 필드는 미사용)
- 가변익(`swing`): 12개 필드 전부 명시 기입 (가변 전진익 `x02s`는 `morph` 6개 필드 사용)

## 3. 완료 기준 (Definition of Done)
- 모든 코드·데이터 변경 후 반드시 `node scripts/audit.cjs`를 실행하여 **오류 0건**을 확인한다. `Cannot find module 'ws'` 가 나오면 `npm install` 을 먼저 실행한다.
- 비행·공력·엔진·AI 수정 시 `node scripts/flight_bench.cjs --verify-determinism`을 함께 실행한다.
- `audit.cjs`가 잡지 못하는 항목(UI 겹침, 키 충돌, 체크포인트 저장/복원 양쪽 등록, 3D 모델 형상·좌우대칭, 도감 5문단·명사형 종결)은 완료 보고서의 **[수동 확인]** 항목으로 분리해 명시한다.