import { useEffect, useMemo, useRef, useState } from "react";
import { createWsClient } from "../api/wsClient.js";

export function useWebSocket() {
  const url = useMemo(() => {
    const envUrl = import.meta.env.VITE_WS_URL;
    if (envUrl) return envUrl;

    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";

    // During local development we run:
    // - frontend on Vite dev server (http://localhost:5173)
    // - backend + WebSocket on http://localhost:3001
    // In that case we need to point the WS client explicitly at the backend.
    if (import.meta.env.DEV) {
      const host = window.location.hostname || "localhost";
      return `${proto}//${host}:3001`;
    }

    // Default to same host as the website (works on mobile when served by backend).
    // If you open http://<PC-IP>:3001 on your phone, this becomes ws://<PC-IP>:3001
    return `${proto}//${window.location.host}`;
  }, []);

  const [connected, setConnected] = useState(false);
  const [lastError, setLastError] = useState(null);
  const [status, setStatus] = useState(null);
  const [sample, setSample] = useState(null);
  const [analysis, setAnalysis] = useState(null);
  const lastStatusRenderAtRef = useRef(0);
  const lastSampleRenderAtRef = useRef(0);
  const lastAnalysisRenderAtRef = useRef(0);

  useEffect(() => {
    const client = createWsClient({
      url,
      onOpen: () => {
        setConnected(true);
        setLastError(null);
      },
      onClose: () => setConnected(false),
      onError: () => setLastError("WebSocket error"),
      onMessage: (msg) => {
        if (!msg || typeof msg !== "object") return;
        const { type, payload } = msg;
        const now = Date.now();
        if (type === "status" && now - lastStatusRenderAtRef.current >= 1000) {
          lastStatusRenderAtRef.current = now;
          setStatus(payload);
        }
        if (type === "sample" && now - lastSampleRenderAtRef.current >= 120) {
          lastSampleRenderAtRef.current = now;
          setSample(payload);
        }
        if (type === "analysis" && now - lastAnalysisRenderAtRef.current >= 250) {
          lastAnalysisRenderAtRef.current = now;
          setAnalysis(payload);
        }
      }
    });

    return () => client.stop();
  }, [url]);

  return { url, connected, lastError, status, sample, analysis };
}
