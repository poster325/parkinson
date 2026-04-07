import { useEffect, useMemo, useState } from "react";
import { createWsClient } from "../api/wsClient.js";

export function useWebSocket() {
  const url = useMemo(() => {
    const envUrl = import.meta.env.VITE_WS_URL;
    if (envUrl) return envUrl;
    // Default to same host as the website (works on mobile when served by backend).
    // If you open http://<PC-IP>:3001 on your phone, this becomes ws://<PC-IP>:3001
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    return `${proto}//${window.location.host}`;
  }, []);

  const [connected, setConnected] = useState(false);
  const [lastError, setLastError] = useState(null);
  const [status, setStatus] = useState(null);
  const [sample, setSample] = useState(null);
  const [analysis, setAnalysis] = useState(null);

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
        if (type === "status") setStatus(payload);
        if (type === "sample") setSample(payload);
        if (type === "analysis") setAnalysis(payload);
      }
    });

    return () => client.stop();
  }, [url]);

  return { url, connected, lastError, status, sample, analysis };
}

