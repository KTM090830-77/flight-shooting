# The Unsung Ace (`flight-shooting`) — 기체·무장 고증 및 추가 필수 규칙

배틀패스, 테크트리, 개인 추가, 보스/특수 기체 등 **어떤 경로로든 기체 또는 무장을 새로 추가하거나 수정할 때는 처음부터 아래 고증 기준을 모두 확인하고 반영**해야 한다.

---

## 1. 현실 기체 고증 필수 체크리스트 (추가 시 전 항목 동시 반영)

1. **엔진 · 추력 · 중량 · 공력 (표준 스키마 준수)**
   - 반드시 엔진 표준 필드(`emptyLb`, `fuelLb`, `wetN`, `dryN`, `burnDry`, `abMul`, `S`, `cd0`, `k`, `pr`, `rr`, `yr`, `fcsG`, `structG`)만 사용한다. (`dryMass`, `abN`, `sfcDry`, `rollMax` 등 비표준 필드 금지 → `NaN`/`undefined` 유발)
   - 실기 엔진의 밀리터리(`dryN`) 및 애프터버너(`wetN`) 추력, 공허중량, 연료량을 고증대로 기입한다. 임의 버프·과출력 금지.
   - **엔진 수 및 배치**: 단발(`SUBSYS_SPEC.singleEngineAc`), 3·4·6발 다발(`SUBSYS_SPEC.multiEngineCount`), 주익 나셀 엔진 3D 노즐 좌표(`flames: [[x, y, z], ...]`), 터보프롭(`noNozzle: true, props: [...]`)을 실기와 일치시킨다.
2. **특수 능력 (실기 보유 여부 엄격 적용)**
   - **슈퍼크루즈(`supercruise`)**: 실기에서 애프터버너 없이 초음속 순항이 실전 입증된 기체만 `true`. (`F-15S/MTD`, `F-16XL` 등 미지원 기체는 `false`)
   - **추력편향(`tvc`)**: 2D 노즐은 반드시 `gYaw: 0`(요잉 편향 불가), 3D 노즐만 `gYaw > 0`. 역추진(`hasThrustReverser`)도 실기 보유 기체만 적용.
   - **HMD(`NO_HMD_AIRCRAFT` / `hasHmdAc`)**: 실기에 HMD가 없는 기체(1~3세대 전원, 초기 4세대·폭격기·공격기, `F-22A`, `F-15S/MTD`, `F-16XL` 등)는 반드시 HMD 미탑재 처리한다. (단, 레이더 보유 기체의 SEAM 슬레이빙은 유지)
   - **데이터링크(`AIRCRAFT_DATALINK` / `getAircraftDatalink`)**: 미탑재 기체(1~3세대 등)는 명시적으로 `'NONE'`, 수신 전용(`F-2A` 등)은 `rxOnly: true`, 진영별 규격(`LINK16` / `TKS2` / `JIDS` / `OMNI`)을 정확히 지정한다.
   - **레이더 · IRST · RWR · NCTR · 함재기(`CARRIER_CAPABLE_AC`)**: 실기 레이더 유무(`noRadar`), 세대별 탐지거리·FOV·NCTR 등급, 함재기 여부를 모두 반영한다.
3. **기총 및 다연장 총구 위치**
   - 실기 기총명(`gunName`), 구경, 문수, 장탄수를 맞추고, **`public/game/data/profiles.js`의 `AC_GUN_MUZZLES`에 실제 총구 개수·좌표(2/3/4/6연장 포함)와 수렴 거리**를 반드시 등록한다.
4. **파일런 및 탑재 무장 (`public/game/data/pylons.js`)**
   - 기본 폴백(`default:`)에 방치하지 말고, **기체별 전용 `case '<key>':` 파일런 스키마**를 작성해 실기에서 실제로 탑재 가능한 파일런 수·습식(wet) 여부·무장 조합만 넣는다.
   - 테크트리 필터(`resolveTreeLoadout`, `filterPylonSchemaForTechTree`)가 해당 기체의 고유 시대 무장(`aim9b`, `r3s` 등)을 다른 미사일로 덮어쓰지 않도록 확인한다.
5. **전용 3D 모델 (`public/game/render/aircraft_models.js`)**
   - 다른 기체 모델을 재탕하지 않고, 기종 고유의 흡입구·주익·미익·엔진 배치를 반영한 전용 3D 모델을 등록한다.
6. **도감 설명 (`public/game/data/flavor.js`)**
   - 기체(`AC_FLAVOR`), 신규 무장·기총·TGP·특수장비(`WPN_FLAVOR`) 설명을 빠짐없이 추가한다.
   - **문체 규칙**: 기체 설명 첫 줄은 `... 1세대 제트 전투기.`처럼 **명사형 종결**로 통일하며, 게임 시스템 메타 용어(예: `0.5 PT`, `배틀패스 보상`, `기수 정렬 보조`, `교리 보너스`)를 절대 넣지 않는다.

---

## 2. 무장 고증 규칙

- 신규 미사일·폭탄·로켓·기총·포드를 추가할 때는 실기 중량(`lb`/`massKg`), 추진 시간(`burn`), 최대 G(`gmax`), 시커 특성(`rearAspectOnly`, `cagedOnly`, `noIir`, `irccm`, `gimbal`, `hmdConeDeg`)을 고증에 맞게 설정한다.
- 특히 구형 초기 IR(`AIM-9B`, `R-3S` 등)은 **후방 전용(`rearAspectOnly: true`) + 영구 케이지드(`cagedOnly: true`, 발사 전 표적 추적·SEAM 불가)** 특성을 유지한다.
- `WPN` 등록과 동시에 `pylons.js` 슬롯 분류, `resolveIrWpnKey` 등 리졸버, `flavor.js` `WPN_FLAVOR` 설명까지 누락 없이 한 번에 연동한다.

---

## 3. 현실에 없는 가상기 밸런스 규칙

- 6세대·7세대 가상기 및 오리지널 기체는 **동급 세대의 기존 기준 기체**(예: 6세대는 `X-02S`, `X-40`, `CFA-44` 수준)와 유사한 추중비·중량·항력·내구도·선회 스탯 범위를 유지한다.
- 배틀패스나 특수 해금 기체라는 이유로 동급 대비 과도한 추력·무적급 스탯을 부여하지 않는다.
