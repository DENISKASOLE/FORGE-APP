import { Fragment, useEffect } from "react";
import { BRAND } from "../../theme/tokens.js";
import { fmtLoggedSetTotal, fmtHistoryDate } from "../../lib/trainingLogs.js";
import { weightModeFor } from "../../lib/loadType.js";
import { TRAIN, trainChip } from "./trainTheme.js";
import { TRACKING_FIELDS, trackingFieldsFor, rpePickerDismissedBy } from "./trainRoadmap.js";
import { haptic } from "../../lib/haptics.js";
import { HapticTap } from "../../components/ui/HapticTap.jsx";

// Shared set-logging rows: set #, tracking-field columns, tick. Used by
// the single-exercise roadmap view and SupersetLogger so both stay on
// the exact same fields/behavior. Fuel quality: each set is a hairline
// layer row like Fuel's logged ingredients, inputs sit in soft sand
// fields with large tabular numbers, and the tick is a generous
// 38px outline circle with a small green tick when done (Denis 2026-12-22: never a big filled green circle). Columns follow the
// client's tracking fields (weight/reps/time/distance/RPE/calories).
const FIELD_META = {
  weight: { label: (side) => (side ? `Kg/${side}` : "Kg"), inputMode: "decimal", placeholder: (prev) => prev.load || "kg" },
  reps: { label: (side) => (side ? `Reps/${side}` : "Reps"), inputMode: "numeric", placeholder: (prev) => prev.reps || "reps" },
  time: { label: () => "Seconds", inputMode: "numeric", placeholder: (prev) => prev.duration || "s" },
  distance: { label: () => "Distance", inputMode: "decimal", placeholder: (prev) => prev.distance || "m" },
  calories: { label: () => "Kcal", inputMode: "numeric", placeholder: (prev) => prev.calories || "kcal" },
};
const setKeyOf = (key) => TRACKING_FIELDS.find((f) => f.key === key)?.setKey || key;

export function SetLogRows({ entry, timed, lastSets, best, rpePickerFor, setRpePickerFor, patchSet, addSet, toggleDone, side = null, onHistory = null, onSwap = null, swapOpen = false, hideBest = false }) {
  // Denis: ticking completes a set, and 3 sets are always displayed
  // with an Add set option below. Prescribed counts above 3 show in
  // full; below 3, ghost rows pad the display and only become real
  // data when typed into or ticked (patchSet/toggleDone pad on write).
  const displaySets = entry.sets.length >= 3 ? entry.sets : [...entry.sets, ...Array.from({ length: 3 - entry.sets.length }, () => ({ reps: "", load: "", duration: "", rpe: "", done: false }))];
  const currentIdx = displaySets.findIndex((s) => !s.done);
  const fields = trackingFieldsFor(entry);
  const weightMode = weightModeFor(entry);
  const weightLabel = side ? `Kg/${side}` : weightMode === "pair" ? "Kg each" : weightMode === "barbell" ? "Kg/side" : "Kg";
  const columns = `26px ${fields.map((f) => (f === "rpe" ? "0.72fr" : "1fr")).join(" ")} 46px`;
  const pickerOpenHere = !!rpePickerFor && rpePickerFor.startsWith(`${entry.id}:`);
  useEffect(() => {
    if (!pickerOpenHere) return undefined;
    const onPointerDown = (e) => { if (rpePickerDismissedBy(e.target)) setRpePickerFor(null); };
    // Ignore the scroll-anchoring adjustment the in-flow picker
    // itself causes on open; a real scroll after that dismisses.
    const openedAt = Date.now();
    const onScroll = () => { if (Date.now() - openedAt > 350) setRpePickerFor(null); };
    document.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [pickerOpenHere, setRpePickerFor]);
  const numInput = {
    fontFamily: BRAND.display, width: "100%", minWidth: 0, minHeight: 48,
    background: TRAIN.chip, border: `1px solid ${TRAIN.hairline}`, borderRadius: 14,
    color: TRAIN.muted, fontWeight: 500, fontSize: 19, letterSpacing: "-0.01em",
    textAlign: "center", outline: "none", fontVariantNumeric: "tabular-nums",
    padding: "0 4px", boxSizing: "border-box",
  };
  return (
    <div>
      {side && <div style={{ fontFamily: BRAND.sans, color: TRAIN.muted, fontSize: 13, fontWeight: 500, paddingBottom: 8 }}>Single-side: log load and reps per {side}</div>}
      {/* No "Last" chip: last session already shows as the grey
          placeholder values inside the set inputs below (Denis). */}
      {best && !hideBest && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 5, paddingBottom: 10 }}>
          <span style={trainChip}>Best <b style={{ color: TRAIN.deep }}>{fmtLoggedSetTotal(best.set, timed, best.entry || entry)}</b>{best.date ? ` · ${fmtHistoryDate(best.date)}` : ""}</span>
        </div>
      )}
      <div style={{ display: "grid", gridTemplateColumns: columns, gap: 6, paddingBottom: 4 }}>
        <div style={{ fontFamily: BRAND.sans, color: TRAIN.faint, fontSize: 12, fontWeight: 600 }}>Set</div>
        {fields.map((f) => (
          <div key={f} style={{ fontFamily: BRAND.sans, color: TRAIN.faint, fontSize: 12, fontWeight: 600, textAlign: "center" }}>
            {f === "rpe" ? "RPE" : f === "weight" ? weightLabel : FIELD_META[f].label(side)}
          </div>
        ))}
        <div />
      </div>
      {displaySets.map((s, si) => {
        const prev = lastSets[si] || {};
        const isCurrent = si === currentIdx;
        // Denis 2026-12-16: ALL unticked numbers grey - previous,
        // active next set, and edited-but-unticked alike. Only
        // ticking makes numbers bold ink (white dark, black light).
        const numStyle = () => s.done
          ? { color: TRAIN.ink, fontWeight: 850 }
          : { color: TRAIN.muted, fontWeight: 500 };
        return (
          <Fragment key={si}>
          <div style={{
            display: "grid", gridTemplateColumns: columns, gap: 6, alignItems: "center",
            padding: "8px 6px", margin: "0 -6px", borderRadius: 16, borderTop: `1px solid ${TRAIN.hairline}`,
            background: s.done ? "color-mix(in srgb, var(--accent) 7%, transparent)" : "transparent",
            opacity: !s.done && !isCurrent ? 0.62 : 1,
          }}>
            <div style={{ fontFamily: BRAND.display, fontWeight: s.done ? 850 : 500, fontSize: 14, fontVariantNumeric: "tabular-nums", color: s.done ? TRAIN.ink : TRAIN.muted }}>{si + 1}</div>
            {fields.map((f) => {
              if (f === "rpe") {
                return (
                  <div key={f}>
                    <button data-rpe-toggle="true" aria-expanded={rpePickerFor === `${entry.id}:${si}`} data-set-number={s.done ? "logged" : "pending"} onClick={() => setRpePickerFor(rpePickerFor === `${entry.id}:${si}` ? null : `${entry.id}:${si}`)} aria-label={`RPE for set ${si + 1}`} style={{ fontFamily: BRAND.display, width: "100%", minHeight: 48, background: TRAIN.chip, border: `1px solid ${TRAIN.hairline}`, borderRadius: 14, ...(s.rpe ? numStyle() : { color: TRAIN.faint, fontWeight: 500 }), fontSize: 18, textAlign: "center", cursor: "pointer", fontVariantNumeric: "tabular-nums", boxSizing: "border-box" }}>{s.rpe || "—"}</button>
                  </div>
                );
              }
              const setKey = setKeyOf(f);
              return (
                <div key={f} style={{ minWidth: 0 }}>
                  <input className="set-input" data-set-number={s.done ? "logged" : "pending"} inputMode={FIELD_META[f].inputMode} aria-label={`${f === "weight" ? weightLabel : FIELD_META[f].label(side)} set ${si + 1}`}
                    placeholder={FIELD_META[f].placeholder(prev)} value={s[setKey] || ""}
                    onChange={(e) => patchSet(entry.id, si, { [setKey]: e.target.value })}
                    style={{ ...numInput, ...numStyle() }} />
                  {/* No "Total Xkg" under the input (Denis 2026-12-17):
                      it pushed kg out of line with reps/RPE. One-side
                      math stays in the background for volume/Best. */}
                </div>
              );
            })}
            <div style={{ display: "grid", placeItems: "center" }}>
              <button aria-label={s.done ? `Set ${si + 1} done, tap tick to undo` : `Tick to complete set ${si + 1}`} aria-pressed={!!s.done} onClick={() => { if (!s.done) haptic("tick"); toggleDone(entry, si); }} style={{ position: "relative", width: 46, height: 48, borderRadius: "50%", border: "none", background: "transparent", cursor: "pointer", display: "grid", placeItems: "center", padding: 0, touchAction: "manipulation" }}>
                <span style={{
                  width: 38, height: 38, borderRadius: "50%", display: "grid", placeItems: "center",
                  border: `1.5px solid ${s.done ? TRAIN.deep : isCurrent ? TRAIN.deep : TRAIN.lineStrong}`,
                  background: TRAIN.surface,
                  color: s.done ? TRAIN.deep : "transparent",
                  fontSize: 15, fontWeight: 800, lineHeight: 1, boxSizing: "border-box",
                }} data-set-tick={s.done ? "done" : "pending"}>{s.done ? "✓" : ""}</span>
                <HapticTap />
              </button>
            </div>
          </div>
          {/* RPE picker in flow, never absolute (Denis 2026-12-17):
              it pushes the rows below it down instead of floating
              behind the Swap | Add set | History row. */}
          {rpePickerFor === `${entry.id}:${si}` && (
            <div data-rpe-picker="true" role="group" aria-label={`Choose RPE for set ${si + 1}`} style={{ display: "flex", gap: 6, justifyContent: "flex-end", padding: "2px 6px 10px" }}>
              {[6, 7, 8, 9, 10].map((n) => (
                <button key={n} onClick={() => { patchSet(entry.id, si, { rpe: String(n) }); setRpePickerFor(null); }} style={{ fontFamily: BRAND.display, width: 42, height: 42, borderRadius: 999, border: `1px solid ${String(s.rpe) === String(n) ? TRAIN.deep : TRAIN.hairline}`, background: String(s.rpe) === String(n) ? TRAIN.deep : TRAIN.surface, color: String(s.rpe) === String(n) ? TRAIN.deepInk : TRAIN.ink, fontWeight: 700, fontSize: 15, cursor: "pointer" }}>{n}</button>
              ))}
            </div>
          )}
          </Fragment>
        );
      })}
      {/* Denis 2026-12-16: one action row filling the width, in this
          order for every open exercise (single + superset selected):
          Swap | + Add set | History. Swap used to hide in the ...
          menu (single) or sit on its own row below (superset),
          leaving wasted space and a longer card. */}
      <div data-exercise-action-row="true" style={{ display: "flex", gap: 8, alignItems: "stretch", borderTop: `1px solid ${TRAIN.hairline}`, paddingTop: 12 }}>
        {onSwap && <button data-action="swap" className="liquid-glass" aria-expanded={swapOpen} onClick={onSwap} style={{ ...trainChip, background: undefined, border: undefined, flex: "1 1 0", minWidth: 0, minHeight: 44, padding: "10px 6px", fontSize: 14, color: TRAIN.deep, cursor: "pointer", fontFamily: BRAND.sans, whiteSpace: "nowrap" }}>{swapOpen ? "Cancel" : "⇄ Swap"}</button>}
        <button data-action="add-set" className="liquid-glass" onClick={() => addSet(entry.id)} style={{ ...trainChip, background: undefined, border: undefined, flex: "1 1 0", minWidth: 0, minHeight: 44, padding: "10px 6px", fontSize: 14, color: TRAIN.deep, cursor: "pointer", fontFamily: BRAND.sans, whiteSpace: "nowrap" }}>+ Add set</button>
        {onHistory && <button data-action="history" className="liquid-glass" onClick={onHistory} style={{ ...trainChip, background: undefined, border: undefined, flex: "1 1 0", minWidth: 0, minHeight: 44, padding: "10px 6px", fontSize: 14, cursor: "pointer", fontFamily: BRAND.sans, whiteSpace: "nowrap" }}>History</button>}
      </div>
    </div>
  );
}
