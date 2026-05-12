function getAssessment(hz) {
  if (!Number.isFinite(hz)) {
    return {
      key: "unknown",
      label: "측정 대기",
      english: "Waiting",
      range: "-- Hz"
    };
  }

  if (hz >= 0 && hz < 4) {
    return {
      key: "normal",
      label: "정상",
      english: "Normal",
      range: "0-3.9 Hz"
    };
  }

  if (hz >= 4 && hz < 6) {
    return {
      key: "parkinsonian",
      label: "파킨슨성 떨림",
      english: "Parkinsonian Tremor",
      range: "4-5.9 Hz"
    };
  }

  if (hz >= 6 && hz <= 10) {
    return {
      key: "essential",
      label: "본태성 떨림",
      english: "Essential Tremor",
      range: "6-10 Hz"
    };
  }

  return {
    key: "physiological",
    label: "생리적 / 불안 떨림",
    english: "Physiological / Anxiety Tremor",
    range: ">10 Hz"
  };
}

export default function SymptomAssessmentButton({ analysis }) {
  const hz = analysis?.dominantFrequencyHz;
  const assessment = getAssessment(hz);

  return (
    <div className="card assessmentCard">
      <div className="card-title">증상 판단 (Symptom Assessment)</div>
      <div className="assessmentLayout">
        <button
          type="button"
          className={`assessmentButton assessmentButton-${assessment.key}`}
          aria-label={`증상 판단: ${assessment.label} (${assessment.english})`}
        >
          <span className="assessmentLabel">{assessment.label}</span>
          <span className="assessmentEnglish">({assessment.english})</span>
        </button>
        <div className="assessmentMeta">
          <div>
            <span className="muted">현재 주파수 (Current frequency):</span>{" "}
            {Number.isFinite(hz) ? `${hz.toFixed(2)} Hz` : "--"}
          </div>
          <div>
            <span className="muted">판단 범위 (Assessment range):</span> {assessment.range}
          </div>
        </div>
      </div>
    </div>
  );
}
