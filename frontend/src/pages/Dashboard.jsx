import { useEffect, useMemo, useRef, useState } from "react";
import FrequencyCard from "../components/FrequencyCard.jsx";
import LiveSignalChart from "../components/LiveSignalChart.jsx";
import RawDataTable from "../components/RawDataTable.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import InsightsCard from "../components/InsightsCard.jsx";
import SymptomAssessmentButton from "../components/SymptomAssessmentButton.jsx";
import { useWebSocket } from "../hooks/useWebSocket.js";
import { useRollingSeries } from "../hooks/useRollingSeries.js";

function msNow() {
  return Date.now();
}

export default function Dashboard() {
  const { connected, lastError, status, sample, analysis } = useWebSocket();
  const { series, pushPoint } = useRollingSeries({ maxSeconds: 8, maxPoints: 140, renderEveryMs: 80 });
  const [freqHistoryHz, setFreqHistoryHz] = useState([]);
  const lastAnalysisAtRef = useRef(null);
  const gyroBaselineRef = useRef(null);

  const serialConnected = Boolean(status?.serialConnected);
  const backendOk = connected;
  const fftActive = Boolean(status?.fftActive ?? serialConnected);

  useEffect(() => {
    if (!sample || !Number.isFinite(sample.gx)) return;
    const t = Number.isFinite(sample.timestamp_ms) ? sample.timestamp_ms : msNow();
    const gx = Number(sample.gx);
    if (gyroBaselineRef.current === null) gyroBaselineRef.current = gx;

    let corrected = gx - gyroBaselineRef.current;
    if (Math.abs(corrected) < 1.5) {
      gyroBaselineRef.current = gyroBaselineRef.current * 0.995 + gx * 0.005;
      corrected = gx - gyroBaselineRef.current;
    }

    pushPoint({ t, y: corrected, tRelSec: 0 });
  }, [sample, pushPoint]);

  useEffect(() => {
    const hz = analysis?.dominantFrequencyHz;
    if (!Number.isFinite(hz)) return;
    const key = analysis?.tsMs ?? status?.lastAnalysisAtMs ?? Date.now();
    if (lastAnalysisAtRef.current === key) return;
    lastAnalysisAtRef.current = key;

    setFreqHistoryHz((prev) => {
      const next = prev.concat([hz]);
      return next.length > 30 ? next.slice(next.length - 30) : next;
    });
  }, [analysis, status?.lastAnalysisAtMs]);

  const seriesWithRel = useMemo(() => {
    if (!series.length) return [];
    const newest = series[series.length - 1].t;
    return series.map((p) => ({
      ...p,
      tRelSec: (p.t - newest) / 1000
    }));
  }, [series]);

  return (
    <div className="container">
      <header className="header">
        <div>
          <div className="title">떨림 주파수 모니터 (Tremor frequency monitor)</div>
          <div className="subtitle">Arduino MPU6050 / USB 시리얼 (USB serial) / Node.js / WebSocket</div>
        </div>
        <div className="badges">
          <StatusBadge
            label="백엔드 (Backend)"
            ok={backendOk}
            detail={backendOk ? "WebSocket 연결됨 (WebSocket connected)" : "WebSocket 연결 끊김 (WebSocket disconnected)"}
          />
          <StatusBadge
            label="시리얼 (Serial)"
            ok={serialConnected}
            detail={serialConnected ? "Arduino 연결됨 (Arduino connected)" : "연결 끊김 / 미설정 (Disconnected / not configured)"}
          />
          <StatusBadge label="FFT (FFT)" ok={fftActive} detail={fftActive ? "활성 (Active)" : "비활성 (Inactive)"} />
        </div>
      </header>

      {lastError ? <div className="alert">오류 (Error): {lastError}</div> : null}

      <main className="grid">
        <section className="grid-left">
          <LiveSignalChart series={seriesWithRel} title="자이로 gx (Gyro gx)" />
        </section>
        <section className="grid-right">
          <FrequencyCard analysis={analysis} />
          <SymptomAssessmentButton analysis={analysis} />
          <InsightsCard analysis={analysis} freqHistoryHz={freqHistoryHz} />
          <RawDataTable sample={sample} />
        </section>
      </main>
    </div>
  );
}
