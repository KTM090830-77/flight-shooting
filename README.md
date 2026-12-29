<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/f9caa9dd-de1e-4f16-897d-b6f391c5f132

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## 조작 키 (추가 기능)

전체 조작 키는 게임 안 도움말(H)과 `docs/CONTROLS.md`에 있습니다. 최근 추가된 키:

| 키 | 기능 |
|---|---|
| `Home` / `Numpad9` | 광학 위장 켜기·끄기 (XFA-33 계열). 송신기 40km 이내에서만 동작, 활성 중 최고 마하 1.5, 무장 발사 시 3초 · 피탄 시 15초 해제(해제 중 받는 피해 +50%) |
| `O` | IR 시커 모드 순환: 수동(MAN, 기본: 1.5° 원 안에서만 락) → 락 유지(HOLD: 한 번 잡은 표적을 짐벌 한계 · 사거리 · 시선 각속도 70°/s 이내에서 계속 추적, 락 시간(dwell)도 계속 누적) → 전방 탐색(SCAN: 기준 방향 ±20° 안의 표적을 스스로 찾아 락온 후 유지). IR 무장(1번 IR · 2번 R-27ET · FA-36 HPAA) 선택 중에만 동작하며, 그 외에는 `I`와 같은 레이더/IRST 센서 토글. AIM-9B · R-3S(영구 케이지드)는 두 모드 모두 쓸 수 없다. **수동 위치탐지(F-22A · F-35 · Rafale)**: RWR에 잡힌 적을 `T`로 선택해 레이더를 끈 채 능동(ARH) 미사일을 쏜다. F-22A는 약 1초(레이더 큐잉), F-35·Rafale은 5~12초(수동 추정). 상대는 시커가 켜질 때까지 경고를 받지 않는다. **협동 삼각측량**: 데이터링크로 연결된 아군 수동 탐지기와 시선이 4° 이상 벌어지면 F-35·Rafale도 1초 만에 거리를 확정한다. **윙맨 전파 통제(`Numpad6`)**: 송신 → 전파 침묵 → 1기만 조사 순환(선택한 윙맨은 개별 전환). 침묵 윙맨은 편대·데이터링크 항적이 있을 때만 능동탄을 쏜다. **비행운 · 배기 연기**: 고도 8~12km의 고정익기는 비행운(25km), F-4 · MiG-29는 AB를 끈 상태에서 검은 연기(18km)를 남긴다. 눈에 보일 뿐이며 레이더 탐지·락 거리는 바뀌지 않는다. **Su-57**: 측면 배열(±120°, 거리 37%)과 주익 앞전 L밴드(스텔스 표적의 방위만 경고). **가동 안테나 기체(Su-35 · Su-30SM2 · Typhoon · Gripen E)** 는 IR 무장이 아닐 때 `O`가 레이더 안테나 순회 시작/정지다(다시 누르면 그 위치에서 멈춤). 자유 시점(`Alt`) 중에는 안테나가 시점 방향을 따라가고, 키를 떼면 그 방향에 남는다. STT 락 중에는 안테나가 표적을 자동 추종한다. 전자주사 창은 ±60°, 합산 한계는 Su-35 · Su-30SM2 ±120° · Typhoon/Gripen E ±100° |
| `Backspace` ×2 (또는 `End` ×2) | 비상 탈출(사출). 생존하면 UH-60M(민첩) 또는 CH-53K(고속 · 3발, `1`/`2`로 선택)로 조종사를 구조해 와서 예비기로 재출격한다 (작전당 1회, 클리어 KP 30% 감소). 구조 헬기에서 `Backspace` / `End`는 안전한 순항 구간 건너뛰기 |
| `Shift+C` | 표적 추적 시점. 레이더 · GMTI 지정 표적, 없으면 10km 안의 적기를 계속 주시한다. 다시 누르면 해제 |
| `Shift+O` | 레이저 거리측정 켜기·끄기 (기본 OFF, IRST/EOTS 모드). 선택 표적 1기의 거리 · 발사 가능 구간을 표시하고 중간유도 오차를 없앤다. Su-35 · Su-30SM2 · Su-27/33 · MiG-29 · Su-57 · Rafale · F-35 · J-20 · J-35 · X-40 · AH-64E · Ka-52 · Z-10ME. 레이저 경보장치가 있는 적(Typhoon · Rafale · Ka-52 · AH-64E)은 재는 순간 알아챈다. EOTS 기체(F-35 · J-20 · J-35 · X-40)는 비행운 · 연기 표적 탐지 거리 1.5배. 상세: `docs/LASER_RANGING_SPEC.md` |
| `X` (TVC 기체) | TVC는 지상에서도 작동한다. 추중비 0.3 이상의 추력을 주면 저속에서 기수를 들어 이륙 속도 · 활주 거리가 줄어든다(3D 노즐은 저속 조향도 도움). 지상에서 뜬 뒤 기어를 올리기 전까지는 공중 TVC의 추가 G · 실속 무시가 꺼진다(HUD `TVC:T/O`) |
| `J` (EA-36) | EA-36 Barricader는 범용 ESM/BARRAGE/SPOT 순환 대신 IEWS(ECM+ESM 90초 · 반경 50km · 3회 · 회당 재사용 60초)를 가동한다. 0번 슬롯 IEWS 좌클릭과 같은 동작 |
