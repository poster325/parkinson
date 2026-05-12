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
  if (!Number.isFinite(hzStd)) return "--";
  if (hzStd < 0.25) return "매우 안정적 (Very stable)";
  if (hzStd < 0.6) return "안정적 (Stable)";
  if (hzStd < 1.2) return "변동 있음 (Variable)";
  return "변동 큼 (Highly variable)";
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

  const confLabel =
    !Number.isFinite(conf) ? "--" : conf >= 6 ? "높음 (High)" : conf >= 3 ? "보통 (Medium)" : "낮음 (Low)";

  return (
    <div className="card">
      <div className="card-title">확장 정보 (Extended insights)</div>

      <div className="insightsGrid">
        <div className="insight">
          <div className="insight-k">떨림 대역 (Tremor band)</div>
          <div className="insight-v">
            {Number.isFinite(bandMin) && Number.isFinite(bandMax) ? `${bandMin}-${bandMax} Hz` : "--"}
          </div>
        </div>
        <div className="insight">
          <div className="insight-k">현재 대역 내 (In band now)</div>
          <div className="insight-v">{inBand ? "예 (Yes)" : "아니오 / 알 수 없음 (No / unknown)"}</div>
        </div>
        <div className="insight">
          <div className="insight-k">리듬 안정성 (Rhythm stability)</div>
          <div className="insight-v">
            {stabilityLabel(histStd)} <span className="mutedSmall">(sigma={fmt(histStd, 2)} Hz)</span>
          </div>
        </div>
        <div className="insight">
          <div className="insight-k">최근 평균 주파수 (Avg frequency, recent)</div>
          <div className="insight-v">{fmt(histMean, 2)} Hz</div>
        </div>
        <div className="insight">
          <div className="insight-k">신호 신뢰도 (Signal confidence)</div>
          <div className="insight-v">
            {confLabel} <span className="mutedSmall">({fmt(conf, 2)})</span>
          </div>
        </div>
        <div className="insight">
          <div className="insight-k">피크 크기 (Peak magnitude)</div>
          <div className="insight-v">{fmt(peak, 2)}</div>
        </div>
      </div>

      <div className="divider" />

      <div className="insightText">
        <div className="insightText-title">읽는 방법 (How to read this)</div>
        <ul className="insightList">
          <li>
            <b>주요 주파수 (Dominant frequency)</b>는 선택된 떨림 대역에서 가장 강하게 반복되는 움직임입니다.
          </li>
          <li>
            <b>리듬 안정성 (Rhythm stability)</b>은 최근 약 30번의 업데이트 동안 주파수가 얼마나 일정한지 보여줍니다.
          </li>
          <li>
            <b>신뢰도 (Confidence)</b>는 배경 신호보다 뚜렷한 피크가 있을 때 높아집니다.
          </li>
        </ul>
        <div className="disclaimer">
          이 화면은 연구 및 교육용 프로토타입이며 <b>의학적 진단이 아닙니다 (not a medical diagnosis)</b>.
        </div>
      </div>
    </div>
  );
}

