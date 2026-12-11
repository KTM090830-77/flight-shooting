# The Unsung Ace — 0원($0) 온라인 서버 배포 가이드

이 프로젝트는 **Express 정적 웹 서빙 + `/ws/mp` 멀티플레이 WebSocket 브로커 + 출격 리플레이 분석**이 단일 Node.js 프로세스로 동작하며, 별도의 유료 데이터베이스가 필요하지 않습니다. 또한 `GEMINI_API_KEY`를 설정하지 않으면 리플레이 분석이 **무료 내장 로컬 전술 분석 엔진**으로 자동 전환되므로 API 과금 없이 완전 0원으로 운영할 수 있습니다.

---

## 플랫폼별 0원 배포 옵션 비교

| 플랫폼 | 월 비용 | 멀티플레이(`/ws/mp`) | 24시간 무중단 | 난이도 | 추천 상황 |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Render Free** | $0 | 지원 (WSS 자동) | 15분 유휴 시 슬립 (~30초 기동) | 매우 쉬움 (5분) | GitHub 연동 원클릭 배포, 지인 테스트 |
| **Koyeb Free** | $0 | 지원 (WSS 자동) | 유휴 시 스케일 투 제로 (빠른 기동) | 쉬움 (5분) | Docker 기반 빠른 무료 호스팅 |
| **Oracle Cloud Always Free VM** | $0 (영구) | 지원 | **상시 가동 (슬립 없음)** | 보통 (15분) | 24시간 공개 멀티플레이 상시 서버 |
| **Cloudflare Pages** | $0 | 미지원 (정적 전용) | 상시 가동 | 매우 쉬움 | 싱글플레이 전용 초고속 CDN |

---

## 방법 1: Render Free 원클릭 배포 (가장 간편 · 5분)

1. 이 저장소를 본인의 **GitHub 리포지토리**에 업로드합니다.
2. [Render](https://render.com)에 무료 가입(신용카드 불필요) 후 **New + → Blueprint**를 선택합니다.
3. GitHub 리포지토리를 연결하면 루트의 `render.yaml`이 자동 인식됩니다.
4. `GEMINI_API_KEY` 입력란은 **비워둔 채로** Apply를 누르면 `Dockerfile`로 자동 빌드·배포됩니다.
5. 배포 완료 후 발급된 `https://<서비스명>.onrender.com` 주소로 접속하면 웹 게임과 WSS 멀티플레이 방 생성/참가가 즉시 동작합니다.
   - 헬스체크 확인: `https://<서비스명>.onrender.com/healthz`

> **참고**: Render Free 플랜은 15분간 접속이 없으면 절전(Sleep) 모드로 전환되며, 첫 접속 시 약 20~40초 후 자동 기동합니다.

---

## 방법 2: Koyeb Free 배포 (Docker)

1. [Koyeb](https://www.koyeb.com)에 가입 후 **Create Web Service → GitHub** 선택.
2. Builder를 **Dockerfile**로 지정하고, Instance 타입은 **Free** 선택.
3. Port를 `3000`, Health check path를 `/healthz`로 설정합니다.
4. 환경변수에 `NODE_ENV=production`, `ELECTRON_SKIP_BINARY_DOWNLOAD=1` 추가 후 Deploy를 클릭합니다.

---

## 방법 3: Oracle Cloud Always Free VM (24시간 무중단 · 완전 0원 추천)

슬립 없이 24시간 상시 멀티플레이 서버를 돌리고 싶다면 Oracle Cloud의 영구 무료 VM(`VM.Standard.A1.Flex` ARM 4 OCPU / 24GB RAM 또는 `E2.1.Micro`)을 사용할 수 있습니다.

```bash
# 1. VM(Ubuntu) 접속 후 Docker 설치
curl -fsSL https://get.docker.com | sh
sudo usermod -aG docker $USER

# 2. 프로젝트 클론 및 컨테이너 빌드·실행
git clone <YOUR_REPO_URL> unsung-ace && cd unsung-ace
docker build -t unsung-ace .
docker run -d --name unsung-ace --restart unless-stopped -p 3000:3000 unsung-ace

# 3. 동작 확인
curl http://127.0.0.1:3000/healthz
```

- HTTPS(WSS)를 무료로 붙이려면 **Caddy** 리버스 프록시(자동 Let's Encrypt SSL) 또는 **Cloudflare Tunnel (`cloudflared`)**을 연결하면 도메인 포트 개방 없이도 무료 HTTPS + WebSocket으로 서비스할 수 있습니다.

---

## 방법 4: Cloudflare Pages (싱글플레이 전용 0원 CDN)

멀티플레이 없이 싱글플레이 캠페인·아레나만 무료 초고속으로 배포하려면:
1. Cloudflare Pages에서 GitHub 리포지토리 연결.
2. Build command: `ELECTRON_SKIP_BINARY_DOWNLOAD=1 npm run build`
3. Build output directory: `dist`

---

## 로컬에서 프로덕션 컨테이너 사전 테스트

```bash
docker build -t unsung-ace .
docker run --rm -p 3000:3000 unsung-ace
# 브라우저에서 http://localhost:3000 접속 및 http://localhost:3000/healthz 확인
```
