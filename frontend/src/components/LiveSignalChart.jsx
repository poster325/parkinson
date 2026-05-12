import { useMemo } from "react";

const WIDTH = 720;
const HEIGHT = 320;
const PAD_LEFT = 48;
const PAD_RIGHT = 18;
const PAD_TOP = 18;
const PAD_BOTTOM = 42;
const WINDOW_SECONDS = 8;

function clamp(n, min, max) {
  return Math.max(min, Math.min(max, n));
}

function toLinePath(points) {
  if (!points.length) return "";
  return points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
}

export default function LiveSignalChart({ series, title = "자이로 gx (Gyro gx)" }) {
  const chart = useMemo(() => {
    const maxAbsValue = series.reduce((max, p) => {
      const y = Number(p.y);
      return Number.isFinite(y) ? Math.max(max, Math.abs(y)) : max;
    }, 0);
    const yLimit = Math.max(50, Math.ceil((maxAbsValue * 1.15) / 10) * 10);
    const innerW = WIDTH - PAD_LEFT - PAD_RIGHT;
    const innerH = HEIGHT - PAD_TOP - PAD_BOTTOM;

    const points = series
      .map((p) => {
        const t = clamp(Number(p.tRelSec ?? 0), -WINDOW_SECONDS, 0);
        const x = PAD_LEFT + ((t + WINDOW_SECONDS) / WINDOW_SECONDS) * innerW;
        const normalizedY = clamp(Number(p.y) / yLimit, -1, 1);
        const y = PAD_TOP + innerH / 2 - normalizedY * (innerH / 2);
        return { x, y };
      })
      .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));

    const tickLabels = Array.from({ length: WINDOW_SECONDS + 1 }, (_, i) => i - WINDOW_SECONDS).map((sec) => ({
      x: PAD_LEFT + ((sec + WINDOW_SECONDS) / WINDOW_SECONDS) * innerW,
      text: sec === 0 ? "0" : String(sec)
    }));

    return { path: toLinePath(points), tickLabels, yLimit };
  }, [series]);

  const centerY = PAD_TOP + (HEIGHT - PAD_TOP - PAD_BOTTOM) / 2;
  const topY = PAD_TOP;
  const bottomY = HEIGHT - PAD_BOTTOM;
  const leftX = PAD_LEFT;
  const rightX = WIDTH - PAD_RIGHT;

  return (
    <div className="card">
      <div className="card-title">실시간 자이로 (Live gyro)</div>
      <div className="chartWrap" role="img" aria-label={title}>
        <svg className="liveSvg" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none">
          <rect x="0" y="0" width={WIDTH} height={HEIGHT} fill="transparent" />

          {[topY, centerY, bottomY].map((y) => (
            <line key={y} x1={leftX} x2={rightX} y1={y} y2={y} className="chartGrid" />
          ))}
          {chart.tickLabels.map((tick) => (
            <line key={tick.text} x1={tick.x} x2={tick.x} y1={topY} y2={bottomY} className="chartGrid faint" />
          ))}

          <line x1={leftX} x2={rightX} y1={centerY} y2={centerY} className="chartZero" />

          <text x={leftX - 8} y={topY + 4} textAnchor="end" className="chartText">
            {chart.yLimit}
          </text>
          <text x={leftX - 8} y={centerY + 4} textAnchor="end" className="chartText">
            0
          </text>
          <text x={leftX - 8} y={bottomY + 4} textAnchor="end" className="chartText">
            -{chart.yLimit}
          </text>

          {chart.tickLabels.map((tick) => (
            <text key={tick.text} x={tick.x} y={HEIGHT - 16} textAnchor="middle" className="chartText">
              {tick.text}
            </text>
          ))}

          {chart.path ? <path d={chart.path} className="chartLine" /> : null}

          <text x={(leftX + rightX) / 2} y={HEIGHT - 2} textAnchor="middle" className="chartText">
            최근 시간, 초 (time, s, recent)
          </text>
          <text x="14" y={HEIGHT / 2} textAnchor="middle" className="chartText vertical">
            도/초 (deg/s)
          </text>
        </svg>
      </div>
    </div>
  );
}

