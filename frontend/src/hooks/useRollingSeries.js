import { useMemo, useRef, useState } from "react";

// Keeps a rolling time-series for charting.
// Uses a ref for mutable updates and a small state bump to trigger re-render.
export function useRollingSeries({ maxSeconds = 10 }) {
  const seriesRef = useRef([]);
  const [version, setVersion] = useState(0);

  function pushPoint(pt) {
    if (!pt) return;
    seriesRef.current.push(pt);
    const newestT = pt.t;
    const cutoff = newestT - maxSeconds * 1000;
    while (seriesRef.current.length && seriesRef.current[0].t < cutoff) {
      seriesRef.current.shift();
    }
    setVersion((v) => (v + 1) % 1_000_000);
  }

  const value = useMemo(() => {
    // Create a shallow copy to keep Chart.js data stable-ish
    return seriesRef.current.slice();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  return { series: value, pushPoint };
}

