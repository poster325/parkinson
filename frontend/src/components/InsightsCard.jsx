function mean(arr) {
  if (!arr.length) return 0;
  return arr.reduce((a, b) => a + b, 0) / arr.length;
}

function stddev(arr) {
  if (arr.length < 2) return 0;
  const m = mean(arr);
  const v = mean(arr.map((x) => (x - m) ** 2));
  return Math.sqrt(v);
}

function fmt(x, digits = 2) {
  return Number.isFinite(x) ? x.toFixed(digits) : "--";
}

function stabilityLabel(hzStd) {
  // Heuristic labels for UX only (NOT medical).
  if (!Number.isFinite(hzStd)) return "--";
  if (hzStd < 0.25) return "Very stable";
  if (hzStd < 0.6) return "Stable";
  if (hzStd < 1.2) return "Variable";
  return "Highly variable";
}

export default function InsightsCard({ analysis, freqHistoryHz }) {
  const hz = analysis?.dominantFrequencyHz;
  const conf = analysis?.confidence;
  const peak = analysis?.peakMagnitude;
  const bandMin = analysis?.band?.minHz;
  const bandMax = analysis?.band?.maxHz;

  const hist = Array.isArray(freqHistoryHz) ? freqHistoryHz : [];
  const histStd = stddev(hist);
  const histMean = mean(hist);

  const inBand =
    Number.isFinite(hz) &&
    Number.isFinite(bandMin) &&
    Number.isFinite(bandMax) &&
    hz >= bandMin &&
    hz <= bandMax;

  // Confidence is peak/median spectrum magnitude in our backend.
  const confLabel =
    !Number.isFinite(conf) ? "--" : conf >= 6 ? "High" : conf >= 3 ? "Medium" : "Low";

  return (
    <div className="card">
      <div className="card-title">Extended insights (research / screening)</div>

      <div className="insightsGrid">
        <div className="insight">
          <div className="insight-k">Tremor band</div>
          <div className="insight-v">
            {Number.isFinite(bandMin) && Number.isFinite(bandMax) ? `${bandMin}–${bandMax} Hz` : "--"}
          </div>
        </div>
        <div className="insight">
          <div className="insight-k">In band now</div>
          <div className="insight-v">{inBand ? "Yes" : "No / unknown"}</div>
        </div>
        <div className="insight">
          <div className="insight-k">Rhythm stability</div>
          <div className="insight-v">
            {stabilityLabel(histStd)} <span className="mutedSmall">(σ={fmt(histStd, 2)} Hz)</span>
          </div>
        </div>
        <div className="insight">
          <div className="insight-k">Avg frequency (recent)</div>
          <div className="insight-v">{fmt(histMean, 2)} Hz</div>
        </div>
        <div className="insight">
          <div className="insight-k">Signal confidence</div>
          <div className="insight-v">
            {confLabel} <span className="mutedSmall">({fmt(conf, 2)})</span>
          </div>
        </div>
        <div className="insight">
          <div className="insight-k">Peak magnitude</div>
          <div className="insight-v">{fmt(peak, 2)}</div>
        </div>
      </div>

      <div className="divider" />

      <div className="insightText">
        <div className="insightText-title">How to read this (plain language)</div>
        <ul className="insightList">
          <li>
            <b>Dominant frequency</b> is the strongest repeating motion detected in the selected tremor band.
          </li>
          <li>
            <b>Rhythm stability</b> is how steady the detected frequency stays over the last ~30 updates.
          </li>
          <li>
            <b>Confidence</b> increases when there is a clear spectral peak vs background activity.
          </li>
        </ul>
        <div className="disclaimer">
          This UI is for prototyping and educational purposes and is <b>not a medical diagnosis</b>.
        </div>
      </div>
    </div>
  );
}

