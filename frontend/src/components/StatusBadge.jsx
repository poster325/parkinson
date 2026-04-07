export default function StatusBadge({ label, ok, detail }) {
  const cls = ok ? "badge badge-ok" : "badge badge-bad";
  return (
    <div className={cls} title={detail || ""}>
      <div className="badge-dot" />
      <div className="badge-text">
        <div className="badge-label">{label}</div>
        {detail ? <div className="badge-detail">{detail}</div> : null}
      </div>
    </div>
  );
}

