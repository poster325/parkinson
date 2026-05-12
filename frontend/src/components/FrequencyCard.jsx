export default function FrequencyCard({ analysis }) {
  const hz = analysis?.dominantFrequencyHz;
  const peak = analysis?.peakMagnitude;
  const confidence = analysis?.confidence;
  const axis = analysis?.axis;

  return (
    <div className="card">
      <div className="card-title">주요 주파수 (Dominant frequency)</div>
      <div className="freq-row">
        <div className="freq-value">{Number.isFinite(hz) ? hz.toFixed(2) : "--"}</div>
        <div className="freq-unit">Hz</div>
      </div>
      <div className="card-sub">
        <div>
          <span className="muted">축 (Axis):</span> {axis || "--"}
        </div>
        <div>
          <span className="muted">피크 (Peak):</span> {Number.isFinite(peak) ? peak.toFixed(2) : "--"}
        </div>
        <div>
          <span className="muted">신뢰도 (Confidence):</span>{" "}
          {Number.isFinite(confidence) ? confidence.toFixed(2) : "--"}
        </div>
      </div>
    </div>
  );
}

