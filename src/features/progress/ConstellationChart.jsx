import { BRAND } from "../../theme/tokens.js";

// Constellation chart (Denis, 2026-12-16, style C): every reading is a
// hollow point of light, a dotted thread joins them, the latest point is
// solid teal with a halo. One component for the body-composition trend
// and weekly volume so both charts speak the same language.
export function ConstellationChart({ points, ariaLabel, baselineZero = false, emptyText = "No readings yet." }) {
  const pts = (points || []).filter((p) => Number.isFinite(Number(p.value)));
  if (!pts.length) {
    return <div data-constellation="empty" style={{ fontFamily: BRAND.sans, fontSize: 12, color: BRAND.dim, padding: "18px 2px 10px" }}>{emptyText}</div>;
  }
  const W = 320, H = 104, PX = 16, PY = 16;
  const values = pts.map((p) => Number(p.value));
  let lo = baselineZero ? 0 : Math.min(...values);
  let hi = Math.max(...values);
  if (hi === lo) { hi = lo + 1; if (!baselineZero) lo -= 1; }
  if (!baselineZero) { const pad = (hi - lo) * 0.12; lo -= pad; hi += pad; }
  const x = (i) => (pts.length === 1 ? W / 2 : PX + (i * (W - PX * 2)) / (pts.length - 1));
  const y = (v) => H - PY - ((v - lo) / (hi - lo)) * (H - PY * 2);
  const d = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(Number(p.value)).toFixed(1)}`).join(" ");
  const summary = pts.map((p) => p.display || `${p.label}: ${p.value}`).join(", ");
  return (
    <svg data-constellation="chart" role="img" aria-label={`${ariaLabel}. ${summary}`} viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", overflow: "visible" }}>
      {pts.length > 1 && (
        <path d={d} fill="none" stroke="var(--accent)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="0.1 7" />
      )}
      {pts.map((p, i) => {
        const last = i === pts.length - 1;
        return (
          <g key={`${p.label}-${i}`}>
            <title>{p.display || `${p.label}: ${p.value}`}</title>
            {last && <circle cx={x(i)} cy={y(Number(p.value))} r="11" fill="var(--accent)" opacity="0.18" />}
            <circle cx={x(i)} cy={y(Number(p.value))} r={last ? 6 : 5}
              fill={last ? "var(--accent)" : "var(--card)"} stroke="var(--accent)" strokeWidth="2.5" />
          </g>
        );
      })}
    </svg>
  );
}
