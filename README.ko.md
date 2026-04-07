# 떨림(진전) 주파수 모니터 (Arduino → USB 시리얼 → Node.js → 웹 대시보드)

이 프로젝트는 **아두이노 + MPU6050 센서**의 IMU 데이터를 **USB 케이블(시리얼)** 로 PC에 보내고, PC에서 **실시간으로 떨림 주파수(Hz)** 를 계산해서 웹 화면에 보여주는 **시험용(prototype)** 입니다.

지금은 센서가 없어도 테스트할 수 있도록, **가짜 센서(시뮬레이터)** 기능도 포함되어 있어요. (정이든에게 설명하기 쉽게, 최대한 “복붙으로 실행” 기준으로 적었습니다.)

## 폴더 구성
- `backend/` (서버)
  - 센서 데이터(한 줄 JSON)를 읽음 (진짜 시리얼 or 시뮬레이터)
  - 최근 몇 초 데이터를 저장
  - 떨림 주파수(Hz)를 계산
  - 웹으로 실시간 전송(WebSocket)
- `frontend/` (웹 화면)
  - 연결 상태 표시(서버/시리얼/FFT)
  - 현재 주파수(Hz) 표시
  - `gx` 그래프 표시
  - 가장 최근 샘플 값 표로 표시
- `arduino/` (아두이노 스케치)
  - MPU6050 데이터를 읽어서 **한 줄 JSON** 으로 계속 출력

---

## 전체 흐름(한 줄 요약)
1) **센서(또는 시뮬레이터)** 가 100Hz로 샘플을 만듦 →  
2) PC의 **backend**가 샘플을 받음(시리얼/시뮬레이터) →  
3) backend가 최근 4초(기본값) 데이터를 모아서 **주파수(Hz)** 계산 →  
4) backend가 웹페이지/실시간 데이터(WebSocket)를 제공 →  
5) **PC/휴대폰 브라우저(frontend)** 가 실시간으로 화면에 표시

---

## 코드 구조를 “지도처럼” 이해하기 (정이든용)
아래는 “어떤 기능이 어디에 있는지”를 파일 단위로 설명한 목록이에요.

### backend/ (서버) — 중요한 파일들
- **`backend/src/index.js`**
  - 서버의 “시작점(메인)”
  - 환경설정(`.env`)을 읽고
  - 데이터 입력(시리얼 or 시뮬레이터)을 선택하고
  - FFT 분석을 주기적으로 돌리고
  - WebSocket으로 결과를 브라우저에 보내요
- **`backend/src/config/env.js`**
  - `.env` 값을 읽어서 설정을 만드는 곳
  - 여기서 바꾸는 값 예: `SERIAL_MODE`, `SERIAL_PORT`, `BAUD_RATE`, `FFT_WINDOW_SECONDS`, `SIM_FREQ_HZ` 등
- **`backend/src/http/expressApp.js`**
  - HTTP(웹) 라우팅
  - `/health`, `/status`, `/config` 같은 API 제공
  - 그리고 `frontend/dist`를 정적 파일로 제공해서 “진짜 웹사이트”처럼 열리게 해요
- **`backend/src/ws/wsServer.js`**
  - WebSocket 서버
  - 브라우저가 연결되면 `status/config`를 먼저 보내주고, 이후 실시간 업데이트를 방송해요
- **`backend/src/services/serialIngestService.js`**
  - 진짜 아두이노가 있을 때: `SERIAL_PORT`에서 들어오는 “한 줄 JSON”을 계속 읽어서 샘플로 바꿔요
- **`backend/src/services/simulatedIngestService.js`**
  - 센서가 없을 때: “가짜 샘플”을 100Hz로 만들어서 샘플로 보내요
  - `SIM_FREQ_HZ`, `SIM_NOISE_STD`, `SIM_SWEEP` 설정이 여기서 쓰여요
- **`backend/src/services/rollingBuffer.js`**
  - 최근 샘플을 메모리에 계속 저장해두는 “원형 버퍼(링버퍼)”
  - FFT는 여기서 최근 4초치(기본값) 데이터를 가져가서 분석해요
- **`backend/src/services/fftService.js`**
  - “주파수(Hz) 계산”을 담당
  - DC 제거(평균 제거) → 창 함수(Hann) → 스펙트럼 계산 → 2~10Hz에서 가장 큰 피크 찾기
- **`backend/src/processing/*`**
  - FFT 관련 작은 함수들이 모여 있는 폴더(전처리, 윈도우, 피크 찾기 등)

### frontend/ (웹 화면) — 중요한 파일들
- **`frontend/src/pages/Dashboard.jsx`**
  - 화면의 메인 페이지(대시보드)
  - 상태 배지(Backend/Serial/FFT), 주파수 카드, 그래프, 최신 샘플 표를 배치해요
- **`frontend/src/hooks/useWebSocket.js`**
  - WebSocket 연결/재연결 담당
  - 서버에서 오는 메시지 `type=status|sample|analysis` 를 받아서 화면 상태를 업데이트해요
  - 휴대폰에서도 잘 되도록 “현재 접속한 웹사이트 주소”를 기준으로 WebSocket을 연결해요
- **`frontend/src/components/LiveSignalChart.jsx`**
  - `gx`의 최근 값을 Chart.js로 그려요
- **`frontend/src/components/FrequencyCard.jsx`**
  - 현재 dominant frequency(Hz), peak, confidence 같은 숫자를 보여줘요
- **`frontend/src/components/RawDataTable.jsx`**
  - 가장 최근 샘플(ax~gz)을 표로 보여줘요

### arduino/ (아두이노) — 중요한 점
- **`arduino/tremor-monitor-mpu6050/tremor-monitor-mpu6050.ino`**
  - MPU6050을 읽고, **한 줄 JSON만** 계속 출력해요
  - 디버그 문장이 섞이면 backend에서 JSON 파싱이 깨져요 (그래서 “데이터 모드”를 강조)

---

## 1) 센서 없이 실행하기 (추천) — 시뮬레이터 모드

### (A) 백엔드(서버) 실행

PowerShell(터미널) 열고 아래를 순서대로 실행하세요:

```powershell
cd backend
copy .env.example .env
notepad .env
```

메모장에 열린 `.env` 파일에서 아래 줄을 찾아 이렇게 바꾸세요:
- `SERIAL_MODE=sim`

그리고 서버 실행:

```powershell
npm install
npm run start
```

서버는 기본으로 `http://localhost:3001` 에서 실행되고,
웹과 통신하는 WebSocket 주소는 `ws://localhost:3001` 입니다.

### (B) 프론트엔드(웹) 실행

새 PowerShell 창을 하나 더 열고:

```powershell
cd frontend
copy .env.example .env
npm install
npm run dev
```

브라우저에서 아래를 열면 됩니다:
- `http://localhost:5173/`

정상이라면 화면에서:
- **Backend**: 연결됨
- **Serial**: 연결됨(시뮬레이터)
- **Dominant frequency**: 대략 `5 Hz` 근처 (기본값)

---

## 휴대폰에서 보기 (진짜 웹사이트처럼 접속)
핸드폰에서 실시간 화면을 보려면, PC가 “웹서버”처럼 페이지를 제공해야 합니다.

### 1) 프론트엔드(웹) 빌드하기 (한 번만)
```powershell
cd frontend
npm install
npm run build
```

### 2) 백엔드(서버)를 네트워크에 공개하기
`backend/.env` 파일에서:
- `HTTP_HOST=0.0.0.0`

그리고 실행:
```powershell
cd backend
npm run start
```

### 3) 휴대폰으로 접속하기
- **PC와 휴대폰이 같은 와이파이(같은 네트워크)** 에 있어야 합니다.
- Windows에서 PC IP 확인:
```powershell
ipconfig
```
- 휴대폰 브라우저에서 아래 주소로 접속:
  - `http://<PC의_IP주소>:3001/`

이렇게 열면, 웹페이지가 자동으로 같은 주소로 WebSocket 연결을 해서 실시간 데이터가 보입니다.

---

## 2) 시뮬레이터(가짜 센서) 값 바꾸기

`backend/.env` 파일을 열고 아래 값을 바꾸면 됩니다:
- `SIM_FREQ_HZ=5` : 떨림 주파수(Hz)
- `SIM_AMPLITUDE=50` : 진폭(값이 크면 그래프가 더 크게 흔들림)
- `SIM_NOISE_STD=2` : 노이즈(값이 크면 더 지저분/불규칙)

주파수를 2~10Hz 사이에서 “천천히 변화(sweep)” 시키고 싶으면:
- `SIM_SWEEP=true`
- `SIM_SWEEP_MIN_HZ=2`
- `SIM_SWEEP_MAX_HZ=10`
- `SIM_SWEEP_PERIOD_S=20` (한 번 왕복?이 아니라 한 사이클 기준으로 20초)

바꾼 다음에는 백엔드를 껐다가 다시 켜면 반영됩니다.

---

## 3) (나중에) 진짜 아두이노/센서 연결하기 — 시리얼 모드

1) 아두이노에 스케치 업로드
- 위치: `arduino/tremor-monitor-mpu6050/`
- 중요한 점: **한 줄에 JSON 1개**만 출력해야 합니다. (디버그 문장 섞이면 파싱이 깨져요)

2) 윈도우에서 COM 포트 찾기

```powershell
cd backend
npm run list-ports
```

3) `backend/.env` 설정 바꾸기
- `SERIAL_MODE=serial`
- `SERIAL_PORT=COM3` (예시. 본인 PC에 맞게)
- `BAUD_RATE=115200` (아두이노 스케치와 반드시 같아야 함)

4) 백엔드/프론트엔드 실행은 위와 동일합니다.

---

## 데이터 형식(아두이노 → 서버)
서버는 **줄바꿈으로 구분된 JSON** 을 기대합니다. 예:

```json
{"timestamp_ms":123456,"ax":0.12,"ay":-0.03,"az":9.81,"gx":4.21,"gy":-2.10,"gz":0.42}
```

필수 키:
- `timestamp_ms`, `ax`, `ay`, `az`, `gx`, `gy`, `gz`

---

## 자주 생기는 문제
- **웹에서 Backend가 disconnected**
  - `backend` 서버가 실행 중인지 확인 (`npm run start`)
  - `frontend/.env` 의 `VITE_WS_URL` 이 `ws://localhost:3001` 인지 확인
- **(진짜 센서 연결 시) 파싱 에러**
  - 아두이노가 JSON 말고 다른 글자를 출력하면 서버가 깨짐
  - baud rate가 서로 다르면 깨짐 (`BAUD_RATE`)
- **주파수(Hz)가 이상하게 나옴**
  - 데이터가 너무 노이즈가 많거나(`SIM_NOISE_STD`), 창 길이가 너무 짧을 수 있어요
  - `FFT_WINDOW_SECONDS` 를 늘리면 더 정확해지지만 반응이 느려집니다

