# 기체별 탑재 무장 고증 이슈 목록

작성: 2026-12 · 대상: 플레이어 기체 155종의 파일런 선택지(`getPylonSchema`, 테크트리 필터 끈 상태) · 상태: **A·A2절과 Brimstone은 수정 완료** (`LOADOUT_FIX_PLAN.md`), AARGM-ER·SPEAR 3·C절은 남음

확인하지 않은 것: 기총, 적 AI 무장, 테크트리를 켠 상태의 차이, 탑재 수량·스테이션 위치.
근거: 웹 검색으로 확인한 것은 Mirage III, F-14 AMRAAM, F-16 AIM-7, Brimstone, Su-27뿐이다. 나머지는 일반 지식에 의한 판정이므로 고치기 전에 항목별로 확인한다.

## A. 명백한 불일치

| 기체 | 문제 |
|---|---|
| MiG-17F, J-5, MiG-19P, J-6 | FAB-1500(1.5t 폭탄). MiG-17F·J-5는 S-8KOM(후대 로켓)도 있음 |
| Mirage IIIE | Magic 2 (운용 기록은 Magic 1까지, 소유자 확인) |
| 중국 공군·해군기 | CM-400AKG (수출용 무장, 중국군 운용 미확인) |
| Mirage 2000-5, EF2000, FA-50 | AGM-84 하푼 |
| H-6K, H-20 | 러시아제 Kh-59, H-20은 Kh-69도 있음 |
| J-10C, JH-7A, J-15, J-15DT | 대함 무장이 미국 AGM-84 하푼 (다른 중국기는 YJ-12) |
| Su-24M, MiG-29SMT, MiG-21bis, J-7E, J-10A, J-10C, JH-7A, H-6K, Q-5E | 미국 Mk 83 |
| J-20, J-10A, J-10C, J-16, JH-7A, JH-7A2, J-15, J-15T, H-6K, H-20 | 미국 Mk 84 |
| F-14D | AIM-120(통합 안 됨), AIM-9X(통합 안 됨) |
| F-8E | AIM-9M(1982년 이후 무장) |
| EA-18G | AIM-7, 매버릭, Mk 84, Brimstone. 반대로 주무장인 AGM-88이 없음 |
| Su-27S, Su-33 | Kh-31P, KAB-500, Kh-35, FAB-1500 (실기는 무유도 대지 무장만, 폭탄은 500kg급까지) |
| Su-25SM3 | Vikhr(Su-25T/TM 무장), Kh-35, FAB-1500 |
| Su-17M4 | Kh-31P |
| Yak-38M | KAB-500 |
| Mi-8AMTSh | Vikhr (실기는 Ataka/Shturm) |
| Tu-22M3 | Kh-25MR, Kh-35 |
| Tu-160M2 | Kh-25MR, Kh-35 |
| MiG-25RB | R-27ER. 반대로 주 임무인 폭탄이 없음 |
| Gripen C/E, JA 37 | Super 530D (JA 37은 Skyflash 운용) |
| Gripen C/E, JA 37, J 35J, Tornado ECR | Magic 2 |
| Tornado GR4 | IRIS-T, TAURUS, MW-1, SDB, AGM-84 (RAF는 ASRAAM, Storm Shadow) |
| F-35A/B (JASDF) | AAM-3, AAM-4B, AAM-5, AIM-7, ASM-2 (F-35에 통합 안 됨) |
| F-35A (ROKAF) | KGGB, CBU-105, CBU-58B, 매버릭 |

## A2. 임무 8(SP2) 자위 무장 기본값 (코드 문제)

`ammoNames`가 없는 기체는 임무 8의 고정 자위 무장이 미국제로 나온다.

- AIM-120C: Tu-22M3, Tu-160M2, MiG-25RB, Ka-52, Z-10ME, AH-64E, Rafale, Tornado GR4A, SR-71A, B-2A
- AIM-9X: Tu-160M2, MiG-17F, J-5, F-84F, Mystère IV A, Sea Hawk, UH-60M, CH-53K, F-117A, SR-71A, B-2A

## B. 여러 기체에 깔린 무장 (방침 결정 필요)

- **Brimstone: 60종.** 실운용은 Tornado GR4, Typhoon, 사우디 Tornado IDS 정도다. F-16, F/A-18, F-15K, B-1B, A-7D, A-6E, JA 37 등에도 있다.
- **AGM-88G AARGM-ER: 18종.** 실기 통합 대상은 F/A-18E/F, EA-18G, F-35 계열이다. F-16V, KF-16U, F-15K, F-15E, A-6E 등은 해당하지 않는다. 구형 AGM-88 HARM 항목을 새로 두면 대체할 수 있다.
- **SPEAR 3:** Tornado ECR, Gripen E, Rafale M은 해당하지 않는다.

## C. 확인·판단 필요

- F-16C의 AIM-7: 물리적으로는 가능하고 일부 수출형(이집트)은 운용했다. USAF F-16C는 운용하지 않았다.
- Mirage IIIE의 Hydra 70: 프랑스 운용형이 아니다(SNEB).
- MiG-19P의 R-3S, MiG-31BM의 R-77M, Jaguar GR.1의 Magic 2·AS.30, F/A-18C의 CBU-87/58, B-1B의 CBU-58.
- KF-16U·F-15K 계열의 미사용 무장, MiG-17F의 S-24B.

## D. 제외 (의도한 설계로 봄)

- 시제기·기술실증기·가상기: XB-70A, YF-12A, XF10F, YF-23A, YA-9A, XFV-12A, X-2, F-15S/MTD, F-16XL, Su-47, Yak-141, Su-75, 6세대기, 보스·에이스 컴뱃 기체.
- 전 기체 공통의 B-61(핵 임무), 어뢰·ASROC(대잠 임무).

## 참고 링크

- <https://en.wikipedia.org/wiki/Dassault_Mirage_III>
- <https://en.wikipedia.org/wiki/AN/AWG-9>
- <https://www.f-16.net/forum/viewtopic.php?t=57760>
- <https://en.wikipedia.org/wiki/Brimstone_(missile)>
- <https://www.milavia.net/aircraft/su-27/su-27_weapons.htm>
