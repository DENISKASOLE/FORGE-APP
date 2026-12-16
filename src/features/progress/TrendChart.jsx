import { useId } from "react";
import { BRAND } from "../../theme/tokens.js";

// Trend chart (Denis, 2026-12-16): back to the original chart language,
// cleaned up - one smooth line, soft gradient area fill under it, small
// points on each reading, solid end dot. No dotted thread, no hollow
// constellation points, no grid. Colour comes from the metric: weight
// teal, body fat amber, muscle green, weekly volume teal - full strength.
export function TrendChart({ points, ariaLabel, color = "var(--accent)", baselineZero = false, emptyText = "No readings yet." }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const pts = (points || []).filter((p) => Number.isFinite(Number(p.value)));
  if (!pts.length) {
    return <div data-trend-chart="empty" style={{ fontFamily: BRAND.sans, fontSize: 12, color: BRAND.dim, padding: "18px 2px 10px" }}>{emptyText}</div>;
  }
  const W = 320, H = 104, PX = 14, PY = 14;
  const values = pts.map((p) => Number(p.value));
  let lo = baselineZero ? 0 : Math.min(...values);
  let hi = Math.max(...values);
  if (hi === lo) { hi = lo + 1; if (!baselineZero) lo -= 1; }
  if (!baselineZero) { const pad = (hi - lo) * 0.14; lo -= pad; hi += pad; }
  const x = (i) => (pts.length === 1 ? W / 2 : PX + (i * (W - PX * 2)) / (pts.length - 1));
  const y = (v) => H - PY - ((v - lo) / (hi - lo)) * (H - PY * 2);
  const coords = pts.map((p, i) => [x(i), y(Number(p.value))]);
  // Smooth curve through every point (Catmull-Rom -> cubic bezier).
  let line = `M${coords[0][0].toFixed(1)} ${coords[0][1].toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)], p1 = coords[i], p2 = coords[i + 1], p3 = coords[Math.min(coords.length - 1, i + 2)];
    const c1x = p1[0] + (p2[0] - p0[0]) / 6, c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6, c2y = p2[1] - (p3[1] - p1[1]) / 6;
    line += ` C${c1x.toFixed(1)} ${c1y.toFixed(1)}, ${c2x.toFixed(1)} ${c2y.toFixed(1)}, ${p2[0].toFixed(1)} ${p2[1].toFixed(1)}`;
  }
  const area = `${line} L${coords[coords.length - 1][0].toFixed(1)} ${H} L${coords[0][0].toFixed(1)} ${H} Z`;
  const summary = pts.map((p) => p.display || `${p.label}: ${p.value}`).join(", ");
  const gradId = `trendFill-${uid}`;
  return (
    <svg data-trend-chart="chart" role="img" aria-label={`${ariaLabel}. ${summary}`} viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: "block", overflow: "visible", color }}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      {pts.length > 1 && <path data-trend-area="true" d={area} fill={`url(#${gradId})`} stroke="none" />}
      {pts.length > 1 && (
        <path data-trend-line="true" d={line} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      )}
      {pts.map((p, i) => {
        const last = i === pts.length - 1;
        return (
          <g key={`${p.label}-${i}`}>
            <title>{p.display || `${p.label}: ${p.value}`}</title>
            {last && pts.length > 1 && <circle cx={coords[i][0]} cy={coords[i][1]} r="10" fill="currentColor" opacity="0.16" />}
            <circle cx={coords[i][0]} cy={coords[i][1]} r={last ? 5 : 3}
              fill="currentColor" stroke="var(--card)" strokeWidth={last ? 2 : 1.5} />
          </g>
        );
      })}
    </svg>
  );
}
