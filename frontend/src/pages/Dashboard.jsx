import { useEffect, useMemo, useRef, useState } from "react";
import FrequencyCard from "../components/FrequencyCard.jsx";
import LiveSignalChart from "../components/LiveSignalChart.jsx";
import RawDataTable from "../components/RawDataTable.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import InsightsCard from "../components/InsightsCard.jsx";
import { useWebSocket } from "../hooks/useWebSocket.js";
import { useRollingSeries } from "../hooks/useRollingSeries.js";

function msNow() {
  return Date.now();
}

export default function Dashboard() {
  const { connected, lastError, status, sample, analysis } = useWebSocket();
  const { series, pushPoint } = useRollingSeries({ maxSeconds: 10 });
  const [freqHistoryHz, setFreqHistoryHz] = useState([]);
  const lastAnalysisAtRef = useRef(null);

  // Status fields are provided by backend; keep frontend tolerant if missing.
  const serialConnected = Boolean(status?.serialConnected);
  const backendOk = connected;
  const fftActive = Boolean(status?.fftActive ?? true);

  useEffect(() => {
    if (!sample || !Number.isFinite(sample.gx)) return;
    const t = Number.isFinite(sample.timestamp_ms) ? sample.timestamp_ms : msNow();
    const newestT = t;
    // Build a relative-time label (negative to zero) for nicer x-axis display.
    pushPoint({ t: newestT, y: sample.gx, tRelSec: 0 });
    // Recompute relative seconds for all points by shifting based on newest.
    // This keeps labels small and readable without date formatting.
    // Note: series is a snapshot; we update relative values on next render.
  }, [sample, pushPoint]);

  useEffect(() => {
    const hz = analysis?.dominantFrequencyHz;
    if (!Number.isFinite(hz)) return;
    // Avoid double-add in React StrictMode dev re-renders by checking a timestamp-ish key.
    const key = analysis?.tsMs ?? status?.lastAnalysisAtMs ?? Date.now();
    if (lastAnalysisAtRef.current === key) return;
    lastAnalysisAtRef.current = key;

    setFreqHistoryHz((prev) => {
      const next = prev.concat([hz]);
      // keep a small recent history for “stability” (about last ~30 updates)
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
          <div className="title">Tremor frequency monitor</div>
          <div className="subtitle">Arduino MPU6050 → USB serial → Node.js → WebSocket</div>
        </div>
        <div className="badges">
          <StatusBadge
            label="Backend"
            ok={backendOk}
            detail={backendOk ? "WebSocket connected" : "WebSocket disconnected"}
          />
          <StatusBadge
            label="Serial"
            ok={serialConnected}
            detail={serialConnected ? "Arduino connected" : "Disconnected / not configured"}
          />
          <StatusBadge label="FFT" ok={fftActive} detail={fftActive ? "Active" : "Inactive"} />
        </div>
      </header>

      {lastError ? <div className="alert">Error: {lastError}</div> : null}

      <main className="grid">
        <section className="grid-left">
          <LiveSignalChart series={seriesWithRel} title="Gyro gx" />
        </section>
        <section className="grid-right">
          <FrequencyCard analysis={analysis} />
          <InsightsCard analysis={analysis} freqHistoryHz={freqHistoryHz} />
          <RawDataTable sample={sample} />
        </section>
      </main>
    </div>
  );
}

