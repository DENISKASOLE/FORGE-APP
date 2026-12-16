import { useState } from "react";
import { BRAND } from "../../theme/tokens.js";
import { TRAIN, trainChip } from "./trainTheme.js";

// Coach note + technique cues while logging, at Fuel quality: the coach
// cue is one elegant sand line (Denis's voice, always visible), and the
// numbered technique cues collapse behind a small pill instead of
// cluttering the card. The pill carries a › so it reads as tappable,
// and Best sits on the same row at the right (Denis, 2026-12-16) to
// squeeze vertical space. The detail sheet passes expanded.
export function CueList({ note, cues = [], expanded = false, rightSlot = null }) {
  const [open, setOpen] = useState(false);
  const list = (cues || []).filter(Boolean);
  if (!note && !list.length && !rightSlot) return null;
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
      {list.length > 0 && expanded ? cueRows : (list.length > 0 || rightSlot) && (
        <div>
          <div data-cues-best-row="true" style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, minWidth: 0 }}>
            {list.length > 0 ? (
              <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
                style={{ ...trainChip, cursor: "pointer", minHeight: 32, boxSizing: "border-box", fontFamily: BRAND.sans, whiteSpace: "nowrap" }}>
                Technique cues · {list.length} <span aria-hidden="true" style={{ color: TRAIN.deep, fontWeight: 800 }}>{open ? "⌄" : "›"}</span>
              </button>
            ) : <span />}
            {rightSlot}
          </div>
          {open && list.length > 0 && cueRows}
        </div>
      )}
    </div>
  );
}
