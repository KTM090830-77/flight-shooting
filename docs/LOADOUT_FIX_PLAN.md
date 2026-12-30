# 탑재 무장 고증 수정 계획 (2차, 구현 반영)

상태: **구현 완료** · 근거 목록: `docs/LOADOUT_FIDELITY_ISSUES.md`
표시: [확정] 소유자 결정 · [도출] 확정에서 따라 나오는 것 · [제안] 승인 필요 · [미결] 답이 필요

## 확정 사항

- [확정] 임무 8 문제와 명백한 불일치를 먼저 제거한다.
- [확정] Brimstone은 가상기·6세대기에서도 제거한다.
- [확정] CM-400AKG는 확인 후 제거하고, 비슷한 역할의 무장을 추가한다.
- [확정] GBU-53/B는 이번에 넣지 않는다.
- [확정] F-8E에 AIM-9D와 AIM-9C를 추가한다.
- [확정] S-25 계열은 하나만 남긴다.
- [확정] 동구권은 동구권 로켓을 추가해 대전차 수단을 만든다. 서구권은 나라별로 구성한다.
- [확정] Mirage IIIE는 Magic 1이다.

## 확인 결과

- CM-400AKG: 운용국은 파키스탄과 세르비아이고 중국군은 목록에 없다([CM-400](https://en.wikipedia.org/wiki/CM-400)). → 중국기에서 제거한다.
- KD-88(AKD-88): 중국 공군·해군 항공대가 운용한다. TV/적외선 영상 유도이고 JH-7A, J-10C, J-16, J-15에서 쏜다([KD-88](https://en.wikipedia.org/wiki/KD-88)).

## 1단계: 새 데이터 없이 고치는 것

### 임무 8 자위 무장
- [제안] 임무 8의 자위 AAM은 그 기체의 평시 파일런에 있는 AAM 중에서만 고른다. 평시에 AAM이 없으면 싣지 않는다.
- 위치: `data/scenarios.js` `getMission7Loadouts`와 `data/profiles.js`의 덮어쓰기 두 곳.

### 제거·교환
| 기체 | 처리 |
|---|---|
| F-14D | AIM-120 제거, AIM-9X → AIM-9M |
| EA-18G | AIM-7·매버릭·Mk 84 제거, AGM-88 추가 |
| Tornado GR4 | IRIS-T·TAURUS·MW-1·SDB·AGM-84·CBU-58 제거 |
| Tornado ECR | Magic 2 제거 |
| Gripen C/E, JA 37, J 35J | Magic 2·Super 530D 제거 |
| F-35A/B (JASDF) | AAM-3·AAM-4B·AAM-5·AIM-7·ASM-2 제거 |
| F-35A (ROKAF) | KGGB·CBU-105·CBU-58B·매버릭 제거 |
| Tu-22M3, Tu-160M2 | Kh-25MR·Kh-35 제거 (GMTI 자동 추가에서 폭격기 제외) |
| Su-17M4 / Yak-38M | Kh-31P 제거 / KAB-500 제거 |
| EF2000, FA-50 | [제안] AGM-84 제거 |
| Mirage 2000-5 | [제안] AGM-84 → AM39 Exocet |

## 2단계: 신규 무장과 교체

제거와 추가를 같은 커밋에서 한다.

### 신규 무장 (성능 수치는 구현 때 출처를 확인해 정한다)
| 무장 | 분류 | 대상 |
|---|---|---|
| AIM-9D | 후방 위주 IR | F-8E (AIM-9M 대체) |
| AIM-9C | 반능동 레이더(SARH) | F-8E |
| Magic 1 | 후방 위주 IR | Mirage IIIE (Magic 2 대체) |
| S-25OFM | 대구경 로켓 (1발 1파일런) | 동구권 공격기·전투기 |
| S-13 | 122mm 로켓 (5발 포드) | 동구권 공격기·전투기 |
| S-5 | 57mm 로켓 | MiG-17F, MiG-19P, J-5, J-6 |
| FAB-250, FAB-500 | 무유도 폭탄 | 동구권의 Mk 83·Mk 84, 1세대기의 FAB-1500 대체 |
| 9M120 Ataka | 헬기 대전차 | Mi-8AMTSh (Vikhr 대체) |
| KD-88 | 장거리 TV 유도 | J-10C, J-16, J-16D, JH-7A/A2, J-15/T/DT, H-6K |
| YJ-83K | 아음속 대함 | J-10C, JH-7A, J-15, J-15DT (AGM-84 대체) |

- [도출] S-25는 **S-25OFM(무유도 로켓)** 을 남기고 S-25L(레이저 유도)은 뺀다. 로켓을 추가한다는 방향에 맞고, 레이저 유도 역할은 기존 유도 미사일과 겹친다. ("250FM"을 S-25OFM으로 해석했다.)
- [도출] AIM-9C는 MiG-21의 R-3R처럼 BVR 슬롯의 SARH로 만든다. 지금은 SARH 발사 허용 거리가 AIM-7M 기준으로 고정돼 있어(`AA_MISSILE_FIDELITY_ISSUES.md` A1) 함께 고친다.
- [도출] KD-88은 TV 유도라서 GMTI 레이더 자동 락온 대상이 아니다. 플레이어가 화면으로 조준한다.
- J-20, J-35, J-50, J-36, H-20은 CM-400AKG를 빼기만 한다. KD-88(길이 4.7m)은 내부 무장창에 넣지 않는다. J-10A도 빼기만 한다.

### 적용 대상
- S-13·S-25OFM: Su-17M4, Su-24M, Su-25, Su-27S, Su-33, Su-30SM2, Su-34, Su-35S, MiG-29SMT, MiG-29KR. MiG-21bis는 S-24B를 유지한다.
- Su-27S·Su-33: Kh-31P·KAB-500·Kh-35·FAB-1500 → FAB-250/500, S-8, S-13, S-25OFM.
- MiG-25RB: R-27ER 제거, FAB-500 추가.
- 중국기의 Mk 83·Mk 84: FAB와 같은 성능의 중국제 250kg·500kg 폭탄으로 표기한다.
- [제안] H-6K·H-20의 러시아제 Kh-59·Kh-69 제거(KD-88이 대신함), 중국기의 Kh-31P는 YJ-91로 표기한다.

## 2-1. Su-25SM3 → Su-25TM 전환 [제안]

**의견: 전환을 권한다.**
- 게임의 Su-25는 Vikhr로 전차를 잡는 기체다. 임무 8 프리셋도 Vikhr를 쓴다. Vikhr는 Su-25T/TM의 무장이라 TM이면 그대로 맞다.
- 단점: TM은 소수만 만들어졌고 정식 운용에 이르지 못했다([Flightglobal 1996](https://www.flightglobal.com/fixed-wing/1996/01/sukhoi-details-su-25tm-frogfoot-upgrade-project/)). SM3가 실제 현용 개량형이다. 게임에 시제기(Yak-141, Su-47)가 이미 있으므로 받아들일 만하다고 본다.
- TM을 별도 기체로 추가하는 방법도 있으나, 3D 모델·테크트리·도감을 새로 만들어야 하고 거의 같은 기체가 둘이 된다.

전환 시 작업:
- 내부 키 `su25sm3`는 유지한다. 저장된 해금 상태와 멀티플레이가 이 키를 쓴다.
- 이름·도감·테크트리 표기, 3D 기수(Shkval 창), RWR 표기, 중량·기총 배치 확인.
- 레이더는 지금처럼 없음으로 둔다. Kopyo 레이더는 선택 장착 포드였다.
- 무장: Vikhr 유지(최대 16발), R-73, S-8·S-13·S-25OFM, FAB-250/500, KAB-500Kr, Kh-29, Kh-25ML(선택). Kh-35·FAB-1500 제거.

SM3로 남기면: Vikhr·Kh-35·FAB-1500을 빼고 Kh-25ML을 신규로 추가한다. 임무 8 프리셋도 바꾼다.

## 3단계: Brimstone 제거와 서구권 대체

- [도출] Tornado GR4와 EF2000에만 남긴다.
- 위치: `data/pylons.js`의 GMTI 자동 추가(`_mkOpt('brimstone', 3)`).
- [도출] 테크트리의 `us_brimstone`·`kr_brimstone`·`jp_brimstone` 노드를 없애고 연구한 사람에게 KP 24를 돌려준다. `eu_brimstone`은 남긴다.
- [도출] GBU-53/B를 넣지 않으므로, 두 기종을 뺀 서구권 GMTI 레이더에는 레이더로 락온하는 대지 무장이 없어진다.
- 저장된 커스텀 파일런의 Brimstone이 기본값으로 바뀌는지 시험한다.

### 나라별 대전차 구성 [제안]
| 나라 | 구성 |
|---|---|
| 미국 | AGM-65, CBU-105, APKWS II(신규) |
| 영국 | Brimstone (Tornado GR4, Typhoon) |
| 프랑스 | AASM (Rafale C F4에 추가) |
| 독일·이탈리아 | AGM-65, MW-1 |
| 스웨덴 | AGM-65(Rb 75), BK90 Mjölner(신규) |
| 한국 | AGM-65, CBU-105 |
| 일본 | JDAM |

APKWS II는 Hellfire처럼 작은 레이저 유도탄으로 만들면 새 로직이 필요 없다.

## 구현 때 함께 고칠 곳

- 파일런 선택지(`data/pylons.js`)와 임무별 프리셋 로드아웃을 같이 고친다.
- 신규 무장: `data/core.js` 제원, 파일런 메타·슬롯 분류·테크트리 필터, `data/techtree.js` 나라별 노드, `data/flavor.js` 도감, HUD 이름, 적 AI 무장.
- `scripts/audit.cjs`: 기체별 금지 무장 표를 파일런·프리셋·임무 8에서 검사한다. 프리셋의 무장이 파일런에도 있는지 검사한다.
- 단계마다 감사 스크립트를 돌리고 로컬 커밋한다.

## 결정 (구현 전 마지막 답변)

- [확정] Su-25SM3를 Su-25TM으로 전환한다.
- [확정] KD-88은 AGM-84H와 같은 방식(지도 핑 재지정 + 영상 수동 락온)으로 만든다.
- [확정] 나라별 대전차 구성을 승인한다.
- [확정] H-6K·H-20의 러시아제 미사일을 제거한다.

## 구현 메모

- 파일런 선택지는 `data/pylons.js`, 프리셋 교정과 임무 8 규칙은 `data/loadout_fidelity.js`에 있다.
- 계획에 없었지만 같은 성격이라 함께 고친 것: JH-7A2의 매버릭 제거, Q-5E의 Hydra-70 → Type 90, 중국기 Kh-31P 표기 → YJ-91.
- 로켓은 한 번에 한 종류만 싣도록 배타 규칙을 넣었다.
- 무유도 로켓·폭탄(S-5, S-13, S-25OFM, FAB, 250-3)은 기존 S-8KOM·Mk 83처럼 테크트리 노드를 두지 않았다.
- `data/pylons.js`에는 17개 기체의 `case`가 두 번 있고 뒤의 것은 실행되지 않는다. 정리하지 않았다.

## 남은 항목

- [미결] AGM-88G AARGM-ER가 대상이 아닌 기체(F-16V, KF-16U, F-15K, F-15E, A-6E 등)에 남아 있다.
- [미결] SPEAR 3가 Tornado ECR, Gripen E, Rafale M에 남아 있다.
- [미결] `LOADOUT_FIDELITY_ISSUES.md` C절(확인·판단 필요)은 손대지 않았다.
