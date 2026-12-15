import { TRAIN } from "./trainTheme.js";

// Coach note + the exercise's coaching cues, shown while logging.
// Denis (2026-12-15): plain text only - "Coach: ..." as a line of text,
// no note card, no coloured edge.
export function CueList({ note, cues = [] }) {
  const list = (cues || []).filter(Boolean);
  if (!note && !list.length) return null;
  return (
    <div style={{ display: "grid", gap: 6 }}>
      {note && (
        <div style={{ fontSize: 14.5, lineHeight: 1.5, color: TRAIN.ink }}>
          <span style={{ color: TRAIN.muted, fontWeight: 600 }}>Coach: </span>{note}
        </div>
      )}
      {list.length > 0 && (
        <ol style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 3 }}>
          {list.map((c, i) => <li key={i} style={{ fontSize: 13.5, lineHeight: 1.45, color: TRAIN.muted }}>{c}</li>)}
        </ol>
      )}
    </div>
  );
}
