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

전체 조작 키는 게임 안 도움말(H)과 기술 교범 부록 A(`docs/TUA-Technical-Manual.html`)에 있습니다. 최근 추가된 키:

| 키 | 기능 |
|---|---|
| `Home` / `Numpad9` | 광학 위장 켜기·끄기 (XFA-33 계열). 송신기 40km 이내에서만 동작, 활성 중 최고 마하 1.5, 무장 발사 시 3초 · 피탄 시 15초 해제(해제 중 받는 피해 +50%) |
| `J` (EA-36) | EA-36 Barricader는 범용 ESM/BARRAGE/SPOT 순환 대신 IEWS(ECM+ESM 90초 · 반경 50km · 3회 · 회당 재사용 60초)를 가동한다. 0번 슬롯 IEWS 좌클릭과 같은 동작 |
