# Tremor Frequency Monitor (Arduino → USB Serial → Node.js → Web Dashboard)

Test-stage prototype for real-time tremor frequency monitoring using MPU6050 IMU samples streamed over **wired USB serial**.

## What this repo contains
- `backend/`: Node.js + Express server
  - Reads newline-delimited JSON IMU samples (real serial or simulator)
  - Keeps a rolling buffer
  - Computes dominant tremor frequency (sliding window)
  - Broadcasts live samples + analysis over WebSocket
- `frontend/`: React + Vite dashboard
  - Shows connection status
  - Shows dominant frequency
  - Plots live `gx`
  - Shows the latest raw sample values
- `arduino/`: Arduino sketch for MPU6050 (data-only JSON lines)

## How the code is organized (quick map)
### Backend (where to look)
- `backend/src/index.js`: app entrypoint; wires ingest → buffer → analysis → WebSocket + serves `frontend/dist`
- `backend/src/config/env.js`: reads `.env` (SERIAL_MODE, ports, FFT settings, simulator knobs)
- `backend/src/services/serialIngestService.js`: reads newline-delimited JSON from USB serial
- `backend/src/services/simulatedIngestService.js`: generates synthetic IMU samples (no hardware)
- `backend/src/services/rollingBuffer.js`: in-memory ring buffer of recent samples
- `backend/src/services/fftService.js`: dominant frequency extraction (DC removal, windowing, band peak)
- `backend/src/ws/wsServer.js`: WebSocket server, message broadcast
- `backend/src/http/expressApp.js`: `/health` `/status` `/config` + static website hosting

### Frontend (where to look)
- `frontend/src/pages/Dashboard.jsx`: dashboard layout and wiring
- `frontend/src/hooks/useWebSocket.js`: connect/reconnect to backend, consumes `status/sample/analysis`
- `frontend/src/components/LiveSignalChart.jsx`: gx chart (Chart.js)
- `frontend/src/components/FrequencyCard.jsx`: dominant Hz + peak/confidence
- `frontend/src/components/RawDataTable.jsx`: latest sample table

## Quick start (NO Arduino required) — Simulator mode

### 1) Start the backend in simulator mode

```powershell
cd backend
copy .env.example .env
notepad .env
```

In `.env`, set:
- `SERIAL_MODE=sim`

Then run:

```powershell
npm install
npm run start
```

Backend runs on `http://localhost:3001` and WebSocket on `ws://localhost:3001`.

### 2) Start the frontend

Open a new terminal:

```powershell
cd frontend
copy .env.example .env
npm install
npm run dev
```

Open the dashboard:
- `http://localhost:5173/`

You should see:
- **Backend**: connected
- **Serial**: connected (simulated)
- **Dominant frequency** close to `SIM_FREQ_HZ` (default 5 Hz)

## View on mobile (real website)
To view the live dashboard on your phone:

### 1) Build the frontend once
```powershell
cd frontend
npm install
npm run build
```

### 2) Run the backend so it’s reachable on your network
In `backend/.env`:
- `HTTP_HOST=0.0.0.0`

Then:
```powershell
cd backend
npm run start
```

### 3) Open the site from your phone
- Make sure **PC and phone are on the same Wi‑Fi/LAN**
- Find your PC IP address (Windows):
```powershell
ipconfig
```
- On your phone browser, open:
  - `http://<YOUR_PC_IP>:3001/`

The frontend will automatically connect its WebSocket to the same host.

## Switching simulator settings (frequency / sweep / noise)

Edit `backend/.env`:
- `SIM_FREQ_HZ=5` (fixed tremor frequency)
- `SIM_AMPLITUDE=50` (bigger = larger gyro oscillation)
- `SIM_NOISE_STD=2` (bigger = noisier signal)
- `SIM_SWEEP=false` (set to `true` to sweep through a band)
- `SIM_SWEEP_MIN_HZ=2`
- `SIM_SWEEP_MAX_HZ=10`
- `SIM_SWEEP_PERIOD_S=20` (how long a full sweep takes)

## Using a real Arduino over USB serial (later)

1) Flash the Arduino sketch:
- Sketch folder: `arduino/tremor-monitor-mpu6050/`
- Arduino outputs **one JSON object per line** (newline-delimited)

2) Find your serial port (Windows):

```powershell
cd backend
npm run list-ports
```

3) Edit `backend/.env`:
- `SERIAL_MODE=serial`
- `SERIAL_PORT=COM3` (example)
- `BAUD_RATE=115200` (must match Arduino)

4) Start backend + frontend as above.

## Data format (Arduino → Backend)
The backend expects **newline-delimited JSON**, one object per line:

```json
{"timestamp_ms":123456,"ax":0.12,"ay":-0.03,"az":9.81,"gx":4.21,"gy":-2.10,"gz":0.42}
```

Required keys:
- `timestamp_ms`, `ax`, `ay`, `az`, `gx`, `gy`, `gz`

## Frequency extraction (backend)
- Default sample rate: **100 Hz**
- Default FFT window: **4 seconds** → \(N = 400\) samples
- Frequency resolution: \(\Delta f = f_s / N\)
  - Example: \(100 / 400 = 0.25\) Hz
- Dominant peak is selected within the default band **2–10 Hz**

> Note: For a practical prototype, the backend uses a band-limited DFT (only bins in the tremor band). This keeps dependencies light and is fast enough at these sample sizes.

## Common troubleshooting
- **Frontend shows Backend disconnected**
  - Make sure backend is running on port `3001`
  - Check `frontend/.env` (`VITE_WS_URL=ws://localhost:3001`)
- **Serial parse errors (real hardware)**
  - Ensure the Arduino prints *only JSON lines* (no debug text)
  - Ensure baud rate matches (`BAUD_RATE`)
- **Frequency looks wrong**
  - Increase `FFT_WINDOW_SECONDS` (better resolution, more latency)
  - Reduce `SIM_NOISE_STD` (sim mode)
  - Ensure `SAMPLE_RATE_HZ` matches the real device sampling rate

