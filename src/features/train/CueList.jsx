import { BRAND } from "../../theme/tokens.js";
import { TRAIN, trainChip } from "./trainTheme.js";

// Coach note + technique cues while logging, at Fuel quality: the coach
// cue is one elegant sand line (Denis's voice, always visible), and the
// numbered technique cues collapse behind a small pill instead of
// cluttering the card. The detail sheet passes expanded to show all.
export function CueList({ note, cues = [], expanded = false }) {
  const list = (cues || []).filter(Boolean);
  if (!note && !list.length) return null;
  const cueRows = (
    <div style={{ display: "grid", gap: 0, marginTop: expanded ? 0 : 8 }}>
      {list.map((c, i) => (
        <div key={i} style={{ display: "flex", gap: 10, padding: "8px 0", borderTop: `1px solid ${TRAIN.hairline}`, fontFamily: BRAND.sans, fontSize: 13.5, lineHeight: 1.5, color: TRAIN.muted }}>
          <span style={{ color: TRAIN.deep, fontWeight: 700, fontVariantNumeric: "tabular-nums", flexShrink: 0 }}>{i + 1}</span>
          <span>{c}</span>
        </div>
      ))}
    </div>
  );
  return (
    <div style={{ display: "grid", gap: 8 }}>
      {note && (
        <div style={{ display: "flex", gap: 9, alignItems: "flex-start", background: TRAIN.chip, border: `1px solid ${TRAIN.hairline}`, borderRadius: 16, padding: "10px 12px" }}>
          <span aria-hidden="true" style={{ width: 22, height: 22, borderRadius: "50%", background: TRAIN.deep, color: TRAIN.deepInk, display: "grid", placeItems: "center", fontSize: 10.5, fontWeight: 800, flexShrink: 0, marginTop: 1 }}>D</span>
          <span style={{ fontFamily: BRAND.sans, fontSize: 14, lineHeight: 1.5, color: TRAIN.ink }}>
            <span style={{ color: TRAIN.muted, fontWeight: 650 }}>Coach: </span>{note}
          </span>
        </div>
      )}
      {list.length > 0 && (expanded ? cueRows : (
        <details>
          <summary style={{ ...trainChip, cursor: "pointer", listStyle: "none", minHeight: 30, boxSizing: "border-box" }}>
            Technique cues · {list.length}
          </summary>
          {cueRows}
        </details>
      ))}
    </div>
  );
}
