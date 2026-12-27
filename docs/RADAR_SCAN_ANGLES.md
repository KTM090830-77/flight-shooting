# 레이더 조사각 고증 표

값은 기수 기준 ±도. 출처가 있는 항목은 적용했다(`data/core.js RADAR_SCAN_DEG`, 가동 안테나는 `RADAR_MECH_DRIVE_DEG`).
조사는 2차 자료(위키, 블로그, 게임 커뮤니티)가 대부분이고 제조사 문서는 드물다. 등급: **출처** = 수치를 적은 페이지가 있음 · **유도** = 총 조사 범위에서 계산 · **추정** = 안테나 형식으로 짐작, 출처 없음 · **불명**.

## 1. 적용한 항목

| 레이더 (게임 기체) | 이전 좌우 | 적용 좌우 / 상하 | 출처 |
|---|---|---|---|
| Zhuk-ME (mig29smt, mig29kr) | 60, 64 | 85 / 50 | [Wikipedia](https://en.wikipedia.org/wiki/Zhuk_(radar)) |
| N001 (su27) | 58 | 60 / 55 | [Wikipedia](https://en.wikipedia.org/wiki/Mech_radar) |
| RP-22SM (mig21) | 35 | 30 / 18 (자료 간 차이 있음) | [블로그](https://fdra-aereo.blogspot.com/2013/11/radares-aereos-sapfir-21-rp-22-urss.html) |
| RP-25M (mig25rb) | 55 | 55 / 45 | [블로그](https://fdra.blogspot.com/2015/04/radar-de-combate-aereo-phazotron-sapfir.html) |
| AN/APG-73 (f18c) | 62 | 70 / 60 (커뮤니티) | [DCS 포럼](https://forum.dcs.world/topic/368064-f-18c-radar-not-scanning-on-startup/) |
| AN/APG-65 (harrier2p) | 62 | 70 / 60 (커뮤니티) | [WT 포럼](https://forum.warthunder.com/t/hughes-an-apg-65-radar-series-technical-data-and-discussion/1694) |
| AN/APQ-120 (f4e, xfv12a) | 52 | 60 / 60 | [Heatblur 매뉴얼](https://f4.manuals.heatblur.se/systems/radar/air_to_air.html) |
| RBE2 AESA (rafale, rafale_m) | 68, 70 | 70 / 60 | [Rafale 해설](https://omnirole-rafale.com/avionique/rbe2/) |
| KLJ-7A (j10c) | 64 | 60 / 60 (JF-17용 제안 사양) | [East Pendulum](https://www.eastpendulum.com/lkf601e-klj-7a-qui-sera-le-prochain-radar-aesa-du-jf-17) |
| JL-10A (jh7a) | 58 | 60 / 60 | [자료](https://www.militarydrones.org.cn/jl-10a-radar-p00729p1.html) |
| Irbis-E · CAPTOR-E · ES-05 (su35, su30sm2, ef2000, gripen_e) | 72, 74, 78, 100 | 가동 안테나 (창 ±60, 합산 ±120 / ±100) | [Wikipedia](https://en.wikipedia.org/wiki/Irbis-E), [Leonardo](https://electronics.leonardo.com/en/products/raven-1) |

출처는 있지만 적용하지 않은 것:

- **AN/APG-78 Longbow (ah64e):** 확인한 ±45°는 지상 탐색 값이다. 게임의 이 판정은 공중 표적용이라 90° 그대로 둔다.
- **Zaslon-M (mig31):** ±70 / 60으로 현재 값과 같다.

## 2. 출처가 없어 적용하지 않은 항목

현재 값을 유지한다. 통상값 ±60°를 넣으면 아래 기체의 조사각이 좁아진다.

| 기체 | 현재 |
|---|---|
| F-22A, YF-23A (APG-77 계열, 유도값 ±60) | 72 |
| F-35 계열 (APG-81) | 70~72 |
| F/A-18E, EA-18G (APG-79) | 66 |
| F-15E, F-15EX, F-15K 개량, F-15JSI (APG-82) | 68~70 |
| F-16V, KF-16U (APG-83) | 64 |
| KF-21 계열, F-2A, X-2 | 66~70 |
| J-20, J-35, J-16, J-16D, J-15T | 68~72 |
| Su-57, Su-75, Su-34, Su-47, Su-33, Yak-141 | 58~75 |
| F-14D, Super Etendard, Rafale F5 | 54~72 |

## 3. 그대로 두는 항목

- 이미 맞음: APG-63/66/68/70(±60), APQ-164(±60), RDY(±60), APQ-159(±45), Irbis-E · CAPTOR-E · ES-05(가동 안테나, 적용 완료).
- 가상 레이더: XFA-27, X-02S, X-40, ADF, ADFX-02, CFA-44, Cordium, 6세대 계열 등.
- 불명(자료 없음): APQ-94/126/156, ASG-18, PS-011/A, J/AWG-12, PN-AD, Obzor/Novella, Ka-52, H-6, Z-10.
- Type 226 (j7e): 실기는 조준선 거리 측정기에 가깝지만, 그대로 옮기면 탐지가 안 되므로 32 유지.

## 4. 남은 결정

1. Su-57 (구현 완료)
   - [확정] 측면 배열은 A안: 75~120° 영역에서 탐지·락 거리 37%(모듈 수 404 / 1,514의 3/4제곱), 항상 켜짐. [자료](https://www1.ru/en/news/2024/06/26/unikalnaia-osobennost-istrebitelia-su-57-ekspert-rasskazal-o-vozmoznostiax-rlk-n036-belka.html)
   - [확정] 주익 앞전 L밴드 배열(N036L)은 방위 경고까지. 실기 용도는 [피아식별과 전자전](https://en.wikipedia.org/wiki/Byelka_(radar)). 제안: 스텔스 표적의 방위만 알려 주고 락은 안 되게 함(거리 배율 2배는 게임 설계값).

Su-30SM2는 오너 결정으로 Su-35와 같은 가동 안테나(±120°)를 쓴다. 실기 SM2의 레이더는 [Irbis-E라는 보도](https://continental-defence.com/upgraded-su-30sm2-fighter-jet-receives-more-thrust-ability-to-control-uavs)와 [개량 Bars-R라는 보도](https://defensemirror.com/news/31216/Deliveries_Begin_of_Su_30SM2__Super_Sukhoi__to_the_Russian_Armed_Forces)가 갈린다.

Bars 레이더를 쓰는 Su-30SM(SM2 이전 형)은 게임에 없고, 나중에 배틀패스에 예외 케이스로 넣을 예정이다.
