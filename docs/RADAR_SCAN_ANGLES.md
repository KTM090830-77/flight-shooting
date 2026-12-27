# 레이더 조사각 고증 표 (승인 대기)

값은 기수 기준 ±도. **아직 데이터에 적용하지 않았다.** 승인하면 `RADAR_PROFILE`의 `azDeg` / `elDeg`에 넣는다.
조사는 2차 자료(위키, 블로그, 게임 커뮤니티)가 대부분이고 제조사 문서는 드물다. 등급: **출처** = 수치를 적은 페이지가 있음 · **유도** = 총 조사 범위에서 계산 · **추정** = 안테나 형식으로 짐작, 출처 없음 · **불명**.

## 1. 현재 값과 달라지는 항목 (출처 또는 유도)

| 레이더 (게임 기체) | 현재 좌우 | 제안 좌우 / 상하 | 등급 | 출처 |
|---|---|---|---|---|
| Zhuk-ME (mig29smt 60, mig29kr 64, yak141 60) | 60~64 | 85 / 50 | 출처 (yak141은 추정) | [Wikipedia](https://en.wikipedia.org/wiki/Zhuk_(radar)) |
| AN/APG-73 (f18c) | 62 | 70 / 60 | 출처 (커뮤니티) | [DCS 포럼](https://forum.dcs.world/topic/368064-f-18c-radar-not-scanning-on-startup/) |
| AN/APG-65 (harrier2p) | 62 | 70 / 60 | 출처 (커뮤니티) | [WT 포럼](https://forum.warthunder.com/t/hughes-an-apg-65-radar-series-technical-data-and-discussion/1694) |
| AN/APG-71 (f14d) | 68 | 65 / 60 | 추정 (AWG-9 값 준용) | [Forecast Intl.](https://www.forecastinternational.com/archive/disp_old_pdf.cfm?ARC_ID=113) |
| AN/APQ-120 (f4e 52, xfv12a 52) | 52 | 60 / 60 | 출처 | [Heatblur 매뉴얼](https://f4.manuals.heatblur.se/systems/radar/air_to_air.html) |
| Agave/Anemone (super_etendard) | 54 | 70 / 54 | 출처 (블로그) | [블로그](https://fdra-naval.blogspot.com/2024/04/super-etendard-los-radares-agaveanemone.html) |
| RBE2 AESA (rafale 68, rafale_m 70, rafale_f5 72, fcas 78) | 68~72 | 70 / 60 (fcas는 가상기라 유지) | 좌우 출처 | [Rafale 해설](https://omnirole-rafale.com/avionique/rbe2/) |
| N001 / N001K (su27, su33) | 58 | 60 / 55 | 출처 (su33은 추정) | [Wikipedia](https://en.wikipedia.org/wiki/Mech_radar) |
| RP-22SM (mig21) | 35 | 30 / 18 | 출처 (자료 간 차이 있음) | [블로그](https://fdra-aereo.blogspot.com/2013/11/radares-aereos-sapfir-21-rp-22-urss.html) |
| RP-25M (mig25rb) | 55 | 55 / 45 | 출처 | [블로그](https://fdra.blogspot.com/2015/04/radar-de-combate-aereo-phazotron-sapfir.html) |
| Zaslon-M (mig31) / Zaslon (pakdp는 가상이라 유지) | 70 | 70 / 60 | 출처 (-M은 추정) | [Wikipedia](https://en.wikipedia.org/wiki/Zaslon) |
| N011M Bars (su30sm2 74, su47 68) | 68~74 | 70 / 45 | 출처 (su47 장착은 추정) | [Wikipedia](https://en.wikipedia.org/wiki/Bars_radar) |
| Longbow (ah64e) | 90 | 45 / 25 (지상 모드 기준) | 출처 (게임 모드 매뉴얼) | [매뉴얼](https://ah-64d-apache-official-project.github.io/targeting/fcr/) |

## 2. 출처 없이 "보통 ±60°"라서 좁아지는 항목 (적용 여부 결정 필요)

| 기체 | 현재 | ±60 적용 시 |
|---|---|---|
| F-22A, YF-23A (APG-77 계열, 유도값 ±60) | 72 | 60 |
| F-35 계열 (APG-81) | 70~72 | 60 |
| F/A-18E, EA-18G (APG-79) | 66 | 60 |
| F-15E, F-15EX, F-15K 개량, F-15JSI (APG-82) | 68~70 | 60 |
| F-16V, KF-16U (APG-83) | 64 | 60 |
| KF-21 계열, F-2A, X-2 | 66~70 | 60 |
| J-10C, J-20, J-35, J-16, J-16D, J-15T | 64~72 | 60 |
| Su-57 (기수 배열), Su-75 | 68~75 | 60 |
| Su-34 | 62 | 60 |

고증에 맞지만 5세대 전투기의 조사각이 한꺼번에 좁아진다.

## 3. 그대로 두는 항목

- 이미 맞음: APG-63/66/68/70(±60), APQ-164(±60), RDY(±60), APQ-159(±45), Irbis-E · CAPTOR-E · ES-05(가동 안테나, 적용 완료).
- 가상 레이더: XFA-27, X-02S, X-40, ADF, ADFX-02, CFA-44, Cordium, 6세대 계열 등.
- 불명(자료 없음): APQ-94/126/156, ASG-18, PS-011/A, J/AWG-12, PN-AD, Obzor/Novella, Ka-52, H-6, Z-10.
- Type 226 (j7e): 실기는 조준선 거리 측정기에 가깝지만, 그대로 옮기면 탐지가 안 되므로 32 유지.

## 4. 결정이 필요한 것

1. Su-57의 측면 배열: 합산 ±120°(유도값)를 고정 안테나로 줄지. [자료](https://www1.ru/en/news/2024/06/26/unikalnaia-osobennost-istrebitelia-su-57-ekspert-rasskazal-o-vozmoznostiax-rlk-n036-belka.html)
2. Bars(Su-30SM)는 기계 구동 옵션으로 ±90°가 가능하다는 자료가 있다. 가동 안테나에 넣을지.
