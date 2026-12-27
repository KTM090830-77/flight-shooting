# 레이저 거리측정 · 레이저 경보 · EOTS 탐지

코드: `public/game/sim/laser_rf.js` · 검사: `scripts/audit.cjs` 4b-LRF

## 규칙

- `Shift+O`로 켜고 끈다. 기본 OFF. IRST/EOTS 모드에서만 작동한다.
- 선택 표적 1기의 거리를 잰다. 거리와 발사 가능 구간(DLZ)이 표시되고, 그 표적을 향한 ARH 중간유도 오차가 없어진다.
- 레이저 경보장치(LWR)를 가진 적은 거리를 재는 순간 알아챈다.
  - AI: 6초 동안 조준자를 표적으로 삼고, 12km 안이면 6초마다 플레어를 뿌린다.
  - 멀티플레이 상대: `LASER WARNING` 방향 표시 (클라이언트가 `lasingTargetId`를 보내고 서버가 중계).
- LWR이 있는 표적을 재고 있으면 HUD 거리 뒤에 `LWR`이 붙는다.
- EOTS 기체(F-35 전 형식 · J-20 · J-35 · X-40)는 비행운 · 배기 연기가 있는 표적의 IRST 탐지 거리가 1.5배다. 레이더 · IR 락 거리는 바뀌지 않는다.
- X-40의 기존 EOTS 개략 거리(`~km`)는 레이저를 꺼도 유지한다 (가상기).

## 거리측정 기체와 근거

| 기체 | 최대 거리 | 근거 |
|---|---|---|
| Su-35 | 20 km | OLS-35 공개 수치 ([warwingsdaily](https://warwingsdaily.com/the-limitations-of-the-ols-35-compared-to-modern-american-pods/)) |
| Su-30SM2 | 3.5 km | Su-30MKI의 OLS-30 수치를 SM2에 적용 ([Wikipedia](https://en.wikipedia.org/wiki/Sukhoi_Su-30MKI)) |
| Su-27 · Su-33 | 10 km | 장착은 [Wikiwand](https://www.wikiwand.com/simple/Sukhoi_Su-27), 거리는 [DCS 포럼](https://forum.dcs.world/topic/81219-about-eos-and-r27-missile-in-su27s-and-mig29s/) |
| MiG-29SMT · MiG-29KR | 6.5 km | 장착은 [Bharat Rakshak](https://www.bharat-rakshak.com/iaf/aircraft/specs/mig-29/), 거리는 [DCS 포럼](https://forum.dcs.world/topic/82135-missile-dynamics-a-discussion/page/3/) |
| Su-57 | 20 km* | 장착 [warwingsdaily](https://warwingsdaily.com/russian-su-57-fighter-jet-delivered-incomplete/) |
| Rafale 3형식 | 20 km* | OSF에 레이저 거리측정기 ([Wikipedia](https://en.wikipedia.org/wiki/Optronique_secteur_frontal)) |
| F-35 전 형식 | 20 km* | EOTS 레이저 조준 ([Lockheed Martin](https://www.lockheedmartin.com/en-us/products/f-35-lightning-ii-eots.html)) |
| J-20 · J-35 | 20 km* | EOTS라는 분류에 따른 추정. 레이저 거리측정기 직접 출처 없음 |
| AH-64E | 10 km* | MTADS 조준장치 ([DSCA 19-14](https://www.globalsecurity.org/military/library/news/2019/05/mil-190509-dsca01.htm)) |
| Ka-52 | 10 km* | GOES-451에 레이저 거리측정기 ([모형 설명](https://www.mn-modelar.com/172-kamov-ka-52-optronic-station-goes-451-with-3d-printed-resin-parts-for-dream-model-kits-158410), 약한 출처) |
| Z-10ME | 10 km* | 레이저 지시 · 거리측정기 ([CMO-DB](https://cmo-db.com/en/cmo/aircraft/7033)) |
| X-40 | 20 km* | 가상기 |

`*` 거리는 게임 설계값.

## 레이저 경보장치 기체

| 기체 | 장치 |
|---|---|
| EF2000 (적 `ef` 포함) | Praetorian, 영국 · 사우디 사양 ([Wikipedia](https://en.wikipedia.org/wiki/Praetorian_DASS)) |
| Rafale (적 `rf` 포함) | SPECTRA ([Fandom](https://military-history.fandom.com/wiki/Thales_Spectra)) |
| Ka-52 | L-140 ([The Intel Drop](https://theinteldrop.org/2023/04/27/ka-52-survives-missile-attack-using-protection-system/)) |
| AH-64E | AN/AVR-2B ([DSCA 19-14](https://www.globalsecurity.org/military/library/news/2019/05/mil-190509-dsca01.htm)) |

확인하지 못해 넣지 않은 기체: F-35 · F-22 · Su-35 · Su-57 · J-20 · Gripen E · Z-10ME.
거리측정기 출처가 없어 넣지 않은 기체: Typhoon(PIRATE) · Gripen E · MiG-31 · F-14D · F-15 계열 · KF-21 · J-10C · J-15 · J-16 · Su-34 · Su-47 · Su-75 외 6세대.
