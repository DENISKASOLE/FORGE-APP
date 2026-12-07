import { BRAND } from "../../theme/tokens.js";

// Coach note + the exercise's coaching cues, shown while logging (coach and client).
export function CueList({ note, cues = [] }) {
  const list = (cues || []).filter(Boolean);
  if (!note && !list.length) return null;
  return (
    <div style={{ background: BRAND.card2, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: BRAND.radiusControl, padding: 12, display: "grid", gap: 8 }}>
      {note && <div style={{ fontSize: 13 }}><span style={{ color: BRAND.gold, fontWeight: 500 }}>Coach: </span>{note}</div>}
      {list.length > 0 && (
        <div>
          <div style={{ color: BRAND.muted, fontSize: 10, fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.14em", marginBottom: 6 }}>Cues</div>
          <ol style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 4 }}>{list.map((c, i) => <li key={i} style={{ fontSize: 13, lineHeight: 1.4 }}>{c}</li>)}</ol>
        </div>
      )}
    </div>
  );
}
