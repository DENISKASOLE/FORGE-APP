// "Swap exercise" control used by the workout logger (single and superset).
// Client: only the coach's chosen substitutes. Coach: no limit.
import { useState } from "react";
import { BRAND } from "../../theme/tokens.js";
import { inputStyle } from "../../components/ui/Field.jsx";
import { swapOptions } from "../../lib/substitutes.js";
import { TRAIN } from "./trainTheme.js";
import { resolveExerciseThumb } from "../../lib/exerciseVideos.js";
import { ExerciseVisual } from "./ExerciseVisual.jsx";

const pill = { background: TRAIN.chip, color: TRAIN.ink, border: `1px solid ${TRAIN.hairline}`, borderRadius: 999, padding: "9px 15px", minHeight: 42, fontWeight: 600, cursor: "pointer", fontSize: 14, fontFamily: BRAND.sans };
const thumbPill = { ...pill, display: "inline-flex", alignItems: "center", gap: 9, padding: "5px 14px 5px 5px", minHeight: 44 };

export function SwapExercise({ entry, library, programSubs, isCoach, open, onToggle, onPick, hideButton = false }) {
  const [query, setQuery] = useState("");
  const { options, allowTyped, total } = swapOptions({ originalName: entry.name, library, programSubs, isCoach, query });
  const showSearch = isCoach || total > 6;
  return (
    <div>
      {!hideButton && <button className="liquid-glass" onClick={() => { onToggle(); setQuery(""); }} style={{ borderRadius: 999, color: TRAIN.deep, fontWeight: 600, cursor: "pointer", fontSize: 14, padding: "10px 16px", minHeight: 44, fontFamily: BRAND.sans }}>{open ? "Cancel swap" : "⇄ Swap exercise"}</button>}
      {open && (
        <div style={{ marginTop: 8 }}>
          {!isCoach && total === 0 ? (
            <div style={{ fontSize: 13, color: TRAIN.muted, lineHeight: 1.5 }}>Your coach hasn't set any swaps for this exercise. Message your coach if you can't do it today.</div>
          ) : (
            <>
              {!isCoach && <div style={{ fontSize: 13.5, color: TRAIN.muted, marginBottom: 8 }}>Swaps your coach approved for {entry.name}:</div>}
              {showSearch && <input className="liquid-search" placeholder={isCoach ? "Search any exercise..." : "Search swaps..."} value={query} onChange={(e) => setQuery(e.target.value)} style={inputStyle({ background: TRAIN.chip, color: TRAIN.ink, border: `1px solid ${TRAIN.hairline}`, borderRadius: 14 })} />}
            </>
          )}
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
            {entry.substitutedName && <button onClick={() => onPick("")} style={pill}>Use original: {entry.name}</button>}
            {options.map((n) => (
              <button key={n} onClick={() => onPick(n)} style={{ ...thumbPill, ...(entry.substitutedName === n ? { borderColor: TRAIN.ink, color: TRAIN.ink, fontWeight: 700 } : null) }}>
                <ExerciseVisual name={n} thumb={resolveExerciseThumb({ name: n, library: Array.isArray(library) ? library : [] })} size={34} radius={10} />
                {n}
              </button>
            ))}
            {isCoach && allowTyped && query.trim() && <button onClick={() => onPick(query.trim())} style={{ ...pill, background: TRAIN.deep, color: TRAIN.deepInk, border: `1px solid ${TRAIN.deep}` }}>Use “{query.trim()}”</button>}
          </div>
        </div>
      )}
    </div>
  );
}

// Chip picker for choosing substitute exercises (library + program builder).
export function SubstitutePicker({ value = [], onChange, names = [], exclude = "", hint }) {
  const [q, setQ] = useState("");
  const chosen = value || [];
  const lower = (x) => String(x || "").toLowerCase();
  const matches = q.trim() ? names.filter((n) => lower(n).includes(lower(q)) && !chosen.includes(n) && lower(n) !== lower(exclude)).slice(0, 8) : [];
  return (
    <div>
      {hint && <div style={{ color: TRAIN.muted, fontSize: 11, marginBottom: 6, lineHeight: 1.4 }}>{hint}</div>}
      {chosen.length > 0 && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 6 }}>
          {chosen.map((n) => (
            <span key={n} style={{ display: "inline-flex", alignItems: "center", gap: 6, background: TRAIN.surface, color: TRAIN.ink, border: `1px solid ${TRAIN.lineStrong}`, borderRadius: 999, padding: "5px 6px 5px 10px", fontSize: 12, fontWeight: 600 }}>
              {n}
              <button type="button" aria-label={`Remove ${n}`} onClick={() => onChange(chosen.filter((x) => x !== n))} style={{ border: "none", background: "transparent", color: TRAIN.muted, cursor: "pointer", fontSize: 13, padding: "0 2px" }}>✕</button>
            </span>
          ))}
        </div>
      )}
      <input className="liquid-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search an exercise to add as a swap..." style={inputStyle()} />
      {matches.length > 0 && (
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
          {matches.map((n) => <button key={n} type="button" onClick={() => { onChange([...chosen, n]); setQ(""); }} style={pill}>+ {n}</button>)}
        </div>
      )}
    </div>
  );
}
