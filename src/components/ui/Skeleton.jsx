import { BRAND } from "../../theme/tokens.js";
export function Skeleton({ label = "Loading", rows = 3 }) {
  return <div role="status" aria-label={label} aria-busy="true" style={{ padding: 18, display: "grid", gap: 12 }}>
    <span className="sr-only">{label}</span>
    {Array.from({ length: rows }).map((_, i) => <div key={i} className="forge-skeleton" style={{ height: i === 0 ? 28 : 64, borderRadius: 16, background: BRAND.card2 }} />)}
  </div>;
}
export function LoadingCard({ label = "Loading" }) { return <Skeleton label={label} rows={2} />; }
