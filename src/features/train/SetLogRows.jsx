import { BRAND } from "../../theme/tokens.js";
import { fmtLoggedSet } from "../../lib/trainingLogs.js";
import { TRAIN, trainTick } from "./trainTheme.js";
import { TRACKING_FIELDS, trackingFieldsFor } from "./trainRoadmap.js";

// Shared set-logging rows: set #, tracking-field columns, tick. Used by
// the single-exercise roadmap view and SupersetLogger so both stay on
// the exact same fields/behavior. Denis (2026-12-15): minimal hairline
// rows on white, black type, tick = small outline circle that fills
// full-strength teal with a white tick when done. Columns follow the client's tracking
// fields (weight/reps/time/distance/RPE/calories, up to 4).
const FIELD_META = {
  weight: { label: (side) => (side ? `Kg/${side}` : "Kg"), inputMode: "decimal", placeholder: (prev) => prev.load || "kg" },
  reps: { label: (side) => (side ? `Reps/${side}` : "Reps"), inputMode: "numeric", placeholder: (prev) => prev.reps || "reps" },
  time: { label: () => "Seconds", inputMode: "numeric", placeholder: (prev) => prev.duration || "s" },
  distance: { label: () => "Distance", inputMode: "decimal", placeholder: (prev) => prev.distance || "m" },
  calories: { label: () => "Kcal", inputMode: "numeric", placeholder: (prev) => prev.calories || "kcal" },
};
const setKeyOf = (key) => TRACKING_FIELDS.find((f) => f.key === key)?.setKey || key;

export function SetLogRows({ entry, timed, lastSets, best, prog, rpePickerFor, setRpePickerFor, patchSet, addSet, toggleDone, side = null, onHistory = null }) {
  // Denis: ticking completes a set, and 3 sets are always displayed
  // with an Add set option below. Prescribed counts above 3 show in
  // full; below 3, ghost rows pad the display and only become real
  // data when typed into or ticked (patchSet/toggleDone pad on write).
  const displaySets = entry.sets.length >= 3 ? entry.sets : [...entry.sets, ...Array.from({ length: 3 - entry.sets.length }, () => ({ reps: "", load: "", duration: "", rpe: "", done: false }))];
  const currentIdx = displaySets.findIndex((s) => !s.done);
  const fields = trackingFieldsFor(entry);
  const columns = `30px ${fields.map((f) => (f === "rpe" ? "0.7fr" : "1fr")).join(" ")} 44px`;
  const numInput = {
    fontFamily: BRAND.display, width: "100%", minWidth: 0, minHeight: 44,
    background: "transparent", border: "none", color: TRAIN.ink,
    fontWeight: 700, fontSize: 20, letterSpacing: "-0.01em", textAlign: "center",
    outline: "none", fontVariantNumeric: "tabular-nums", padding: 0,
  };
  return (
    <div>
      {side && <div style={{ fontFamily: BRAND.sans, color: TRAIN.muted, fontSize: 13, fontWeight: 500, paddingBottom: 8 }}>Single-side: log load and reps per {side}</div>}
      {best && (
        <div style={{ fontFamily: BRAND.sans, color: TRAIN.muted, fontSize: 13, fontWeight: 500, paddingBottom: 8 }}>
          Your best: <span style={{ color: TRAIN.ink, fontWeight: 700 }}>{fmtLoggedSet(best.set, timed, side)}</span>{best.date ? ` · ${best.date}` : ""}
          {lastSets?.length > 0 && <> · Last: <span style={{ color: TRAIN.ink, fontWeight: 600 }}>{lastSets.filter((s) => s.done || s.load || s.reps || s.duration).map((s) => fmtLoggedSet(s, timed, side)).join(", ")}</span></>}
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: columns, gap: 6, paddingBottom: 4 }}>
        <div style={{ fontFamily: BRAND.sans, color: TRAIN.faint, fontSize: 12, fontWeight: 600 }}>Set</div>
        {fields.map((f) => (
          <div key={f} style={{ fontFamily: BRAND.sans, color: TRAIN.faint, fontSize: 12, fontWeight: 600, textAlign: "center" }}>
            {f === "rpe" ? "RPE" : FIELD_META[f].label(side)}
          </div>
        ))}
        <div />
      </div>
      {displaySets.map((s, si) => {
        const prev = lastSets[si] || {};
        const isCurrent = si === currentIdx;
        return (
          <div key={si} style={{
            display: "grid", gridTemplateColumns: columns, gap: 6, alignItems: "center",
            padding: "4px 0", borderTop: `1px solid ${TRAIN.hairline}`,
            opacity: !s.done && !isCurrent ? 0.55 : 1,
          }}>
            <div style={{ fontFamily: BRAND.display, fontWeight: isCurrent ? 700 : 500, fontSize: 14, fontVariantNumeric: "tabular-nums", color: isCurrent ? TRAIN.ink : TRAIN.muted }}>{si + 1}</div>
            {fields.map((f) => {
              if (f === "rpe") {
                return (
                  <div key={f} style={{ position: "relative" }}>
                    <button onClick={() => setRpePickerFor(rpePickerFor === `${entry.id}:${si}` ? null : `${entry.id}:${si}`)} aria-label={`RPE for set ${si + 1}`} style={{ fontFamily: BRAND.display, width: "100%", minHeight: 44, background: "transparent", border: "none", color: s.rpe ? TRAIN.ink : TRAIN.faint, fontWeight: 700, fontSize: 18, textAlign: "center", cursor: "pointer", fontVariantNumeric: "tabular-nums" }}>{s.rpe || "—"}</button>
                    {rpePickerFor === `${entry.id}:${si}` && (
                      <div style={{ position: "absolute", top: "calc(100% + 4px)", right: 0, zIndex: 20, background: TRAIN.surface, border: `1px solid ${TRAIN.hairline}`, borderRadius: 12, padding: 6, display: "flex", gap: 4, boxShadow: "0 12px 30px -14px rgba(0,0,0,.35)" }}>
                        {[6, 7, 8, 9, 10].map((n) => (
                          <button key={n} onClick={() => { patchSet(entry.id, si, { rpe: String(n) }); setRpePickerFor(null); }} style={{ fontFamily: BRAND.display, width: 40, height: 40, borderRadius: 999, border: `1px solid ${String(s.rpe) === String(n) ? TRAIN.ink : TRAIN.hairline}`, background: String(s.rpe) === String(n) ? TRAIN.ink : TRAIN.surface, color: String(s.rpe) === String(n) ? "#FFFFFF" : TRAIN.ink, fontWeight: 700, fontSize: 15, cursor: "pointer" }}>{n}</button>
                        ))}
                      </div>
                    )}
                  </div>
                );
              }
              const setKey = setKeyOf(f);
              return (
                <input key={f} className="set-input" inputMode={FIELD_META[f].inputMode} aria-label={`${FIELD_META[f].label(side)} set ${si + 1}`}
                  placeholder={FIELD_META[f].placeholder(prev)} value={s[setKey] || ""}
                  onChange={(e) => patchSet(entry.id, si, { [setKey]: e.target.value })}
                  style={{ ...numInput, color: s.done ? TRAIN.muted : TRAIN.ink }} />
              );
            })}
            <div style={{ display: "grid", placeItems: "center" }}>
              <button aria-label={s.done ? `Set ${si + 1} done, tap tick to undo` : `Tick to complete set ${si + 1}`} aria-pressed={!!s.done} onClick={() => toggleDone(entry, si)} style={{ width: 44, height: 44, borderRadius: "50%", border: "none", background: "transparent", cursor: "pointer", display: "grid", placeItems: "center", padding: 0, touchAction: "manipulation" }}>
                <span style={trainTick(!!s.done)}>✓</span>
              </button>
            </div>
          </div>
        );
      })}
      <div style={{ display: "flex", gap: 22, alignItems: "center", borderTop: `1px solid ${TRAIN.hairline}`, paddingTop: 6 }}>
        <button onClick={() => addSet(entry.id)} style={{ fontFamily: BRAND.sans, minHeight: 40, padding: "8px 0", border: "none", background: "transparent", color: TRAIN.muted, fontWeight: 600, fontSize: 13.5, cursor: "pointer" }}>+ Add set</button>
        {onHistory && <button onClick={onHistory} style={{ fontFamily: BRAND.sans, minHeight: 40, padding: "8px 0", border: "none", background: "transparent", color: TRAIN.muted, fontWeight: 600, fontSize: 13.5, cursor: "pointer" }}>History</button>}
      </div>
      {prog && (
        <div style={{ fontFamily: BRAND.sans, color: TRAIN.muted, fontSize: 13.5, fontWeight: 500, lineHeight: 1.5, marginTop: 8 }}>
          {prog.ai
            ? `Same weight 2 sessions running — try ${prog.ai.suggestion}${prog.ai.reasoning ? ` (${prog.ai.reasoning})` : ""}`
            : prog.reason === "plateau" ? `Same weight 2 sessions running — try +${prog.bump}kg today` : `Progressive overload — +${prog.bump}kg vs last week`}
        </div>
      )}
    </div>
  );
}
