/** One measured series over time. The table under it holds the same numbers. */
export function LineChart({ title, unit, points }: { title: string; unit: string; points: { at: string; label: string; value: number }[] }) {
  const [W, H, L, R, T, B] = [640, 220, 52, 14, 14, 30];
  const values = points.map((p) => p.value);
  const top = niceCeil(Math.max(...values));
  const times = points.map((p) => Date.parse(p.at));
  const span = times[times.length - 1] - times[0] || 1;
  const x = (i: number) => L + ((times[i] - times[0]) / span) * (W - L - R);
  const y = (v: number) => T + (1 - v / top) * (H - T - B);
  const dots = points.length <= 14;
  return (
    <figure className="stack">
      <figcaption><b>{title}</b> <span className="soft">({unit})</span></figcaption>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}: from ${values[0]} to ${values[values.length - 1]} ${unit}`}>
        {[0, top / 2, top].map((v) => (
          <g key={v}>
            <line className="grid" x1={L} x2={W - R} y1={y(v)} y2={y(v)} />
            <text x={L - 8} y={y(v) + 4} textAnchor="end">{v}</text>
          </g>
        ))}
        <polyline className="series" points={points.map((p, i) => `${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ")} />
        {dots && points.map((p, i) => <circle key={p.at} className="dot" cx={x(i)} cy={y(p.value)} r={4.5}><title>{`${p.label}: ${p.value} ${unit}`}</title></circle>)}
        <text x={L} y={H - 6}>{points[0].label}</text>
        <text x={W - R} y={H - 6} textAnchor="end">{points[points.length - 1].label}</text>
      </svg>
      <details className="small">
        <summary>Show the numbers</summary>
        <div className="scroll" style={{ maxHeight: "16rem", overflowY: "auto" }} tabIndex={0} role="region" aria-label={`${title}, all values`}>
          <table>
            <thead><tr><th>When</th><th className="num">{unit}</th></tr></thead>
            <tbody>{points.map((p) => <tr key={p.at}><td>{p.label}</td><td className="num">{p.value}</td></tr>)}</tbody>
          </table>
        </div>
      </details>
    </figure>
  );
}

function niceCeil(v: number) {
  const step = 10 ** Math.floor(Math.log10(Math.max(v, 1)));
  return [1, 2, 3, 4, 5, 6, 8, 10].map((m) => m * step).find((c) => c >= v) ?? v;
}
