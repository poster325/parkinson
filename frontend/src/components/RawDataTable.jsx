export default function RawDataTable({ sample }) {
  const rows = [
    ["timestamp_ms", sample?.timestamp_ms],
    ["ax", sample?.ax],
    ["ay", sample?.ay],
    ["az", sample?.az],
    ["gx", sample?.gx],
    ["gy", sample?.gy],
    ["gz", sample?.gz]
  ];

  return (
    <div className="card">
      <div className="card-title">최신 샘플 (Latest sample)</div>
      <table className="table">
        <tbody>
          {rows.map(([k, v]) => (
            <tr key={k}>
              <td className="td-key">{k}</td>
              <td className="td-val">{Number.isFinite(v) ? v.toFixed(3) : String(v ?? "--")}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="hint">출처 (Source): USB 시리얼의 줄 단위 JSON (newline-delimited JSON over USB serial)</div>
    </div>
  );
}

