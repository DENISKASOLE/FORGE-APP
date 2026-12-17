import { useEffect, useRef, useState } from "react";
import { showToast } from "../../components/ui/Toast.jsx";
import { haptic } from "../../lib/haptics.js";
import { HapticTap } from "../../components/ui/HapticTap.jsx";
import { startOfWeek, addDays } from "../../lib/dateUtils.js";
import { uid } from "../../lib/uid.js";
import { compressImage } from "../../lib/compressImage.js";
import { uploadClientPhoto } from "../../lib/storage.js";
import { itemMacros, mealTotals, resolvePlanDayNum, dayOfWeekISO } from "./nutritionV2Math.js";
import { emptyMacros } from "./nutritionV2Model.js";
import { FUEL, fuelLbl } from "./fuelTheme.js";
import { MealPlate } from "./MealPlate.jsx";

const SIZE_OPTIONS = ["Small", "Normal", "Large"];
// A swap option counts as "noticeably less protein" than the planned
// meal at this gap - matches this codebase's other "is this a real
// difference" thresholds (macroSanityCheck, HEAVY_EXTRAS_PCT).
const SWAP_PROTEIN_GAP_PCT = 0.15;

function nowHHMM() {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
function fmtTime12(hhmm) {
  const [h, m] = (hhmm || "00:00").split(":").map(Number);
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}
function weekdayName(dayNum, todayISO) {
  const monday = startOfWeek(new Date(`${todayISO}T00:00:00`));
  return addDays(monday, dayNum - 1).toLocaleDateString(undefined, { weekday: "long" });
}
// "Chapati and chicken curry" from the meal's first two items - a short,
// readable title for the radio card; the full ingredient line (with
// amounts) goes underneath as the subtitle.
function mealShortTitle(items) {
  if (!items.length) return "Nothing planned";
  const names = items.length === 1 ? [items[0].name] : [items[0].name, items[1].name];
  const joined = names.join(" and ").toLowerCase();
  return joined.charAt(0).toUpperCase() + joined.slice(1);
}
function itemsLine(items) {
  return items.map((it) => `${it.qty}${it.unit === "piece" ? "" : ` ${it.unit}`} ${it.name.toLowerCase()}`).join(", ");
}
// Every OTHER weekday's version of this meal, one row per day - the
// client's whole week to choose from, same day even when two days
// happen to share the same food (each is still its own labeled day).
function swapOptionsFor(plan, mealKey, todayDayNum, todayISO, todayMeal) {
  const options = [];
  // One option per DISTINCT meal: identical meals on several weekdays (and
  // anything identical to today's meal) are shown once, not once per day.
  const sig = (items) => items.map((it) => `${it.foodId || it.name}:${it.qty}${it.unit}`).sort().join("|");
  const seen = new Set(todayMeal ? [sig(todayMeal.items || [])] : []);
  for (let dayNum = 1; dayNum <= 7; dayNum++) {
    if (dayNum === todayDayNum) continue;
    const resolved = resolvePlanDayNum(plan, dayNum);
    const meal = resolved?.meals?.find((m) => m.key === mealKey);
    if (!meal || !meal.items.length) continue;
    const k = sig(meal.items);
    if (seen.has(k)) continue;
    seen.add(k);
    options.push({ dayNum, dayName: weekdayName(dayNum, todayISO), meal, totals: mealTotals(meal) });
  }
  return options;
}

// Client · Change a meal (docs/design/fuel-tab/Swap.dc.html,
// DECISIONS.md "Fuel tab redesign"). A bottom sheet over Today with 3
// independent ways to log a meal that didn't go to plan - no-shame
// logging throughout, nothing here is shown in red.
//
// `meal` is the plan meal being changed (its own `.items` are the
// planned prescription, shown as the fallback eating-out estimate).
// `todayISO` is actually whichever date FuelToday has selected (real
// date navigation lives there) - named for what every entry gets
// stamped with, not necessarily literally today. `plan`/`entries`/
// `todayMarks`/`onWrite` are that same date's data, passed straight
// through so this sheet writes via the same writeDay path.
export function FuelSwap({ client, plan, meal, todayISO, entries, todayMarks, onWrite, onClose, only = null }) {
  const todayDayNum = dayOfWeekISO(todayISO);
  // only="else": opened from the meal screen's "Log something else", where
  // the coach's options and eating out already live - show just the
  // free-text/photo section.
  const options = only === "else" || only === "out" || !plan ? [] : swapOptionsFor(plan, meal.key, todayDayNum, todayISO, meal);
  const [selectedDay, setSelectedDay] = useState(null);
  const [query, setQuery] = useState("");
  const [size, setSize] = useState("Normal");
  const [photoFile, setPhotoFile] = useState(null);
  const [saving, setSaving] = useState(false);
  const plannedTotals = mealTotals(meal);
  // "Log something else" is a short form, not a full-screen sheet: it must
  // open at the top with everything on one screen (Denis, 2026-12-17).
  // The old top:64 + flex spacer stretched it full-height with a blank
  // middle and Save stranded at the bottom, so it looked blank on open.
  const compact = only === "else" || only === "out";
  const sheetRef = useRef(null);
  useEffect(() => { if (sheetRef.current) sheetRef.current.scrollTop = 0; }, []);

  function replaceMealEntries(added) {
    // No plan: each description is added to the meal, never replacing.
    const kept = !plan ? entries : entries.filter((e) => e.meal !== meal.key || e.extra);
    return onWrite([...kept, ...added], todayMarks);
  }

  async function saveSwap(option) {
    haptic("success");
    const time = nowHHMM();
    const title = mealShortTitle(option.meal.items);
    const added = option.meal.items.map((it) => ({
      id: uid(), date: todayISO, meal: meal.key, name: title, foodId: it.foodId, qty: it.qty, unit: it.unit,
      macros: itemMacros(it), source: "sub", time, planItemId: null, estimate: false, replaces: meal.key, reason: null, photo: null,
    }));
    await replaceMealEntries(added);
    showToast(`Logged as swapped for ${meal.name}.`, "success");
    onClose();
  }

  async function logEatingOut() {
    haptic("success");
    const desc = query.trim();
    if (only === "out" && !desc && !photoFile) { showToast("Describe what you ate first.", "warn"); return; }
    setSaving(true);
    let photoPath = null;
    if (only === "out" && photoFile) {
      try {
        const blob = await compressImage(photoFile);
        photoPath = await uploadClientPhoto(client.id, "fuel-log", blob);
      } catch {
        showToast("Couldn't upload the photo - logged without it.", "warn");
      }
    }
    const estimate = meal.eatingOutEstimate && Object.keys(meal.eatingOutEstimate).length ? meal.eatingOutEstimate : plannedTotals;
    const entry = {
      id: uid(), date: todayISO, meal: meal.key, name: desc ? `Eating out: ${desc}` : "Eating out", foodId: null, qty: null, unit: null,
      macros: { ...emptyMacros(), ...estimate }, source: photoPath ? "photo" : "quick", time: nowHHMM(), planItemId: null, estimate: true, replaces: null,
      reason: only === "out" ? `Eating out · ${size}` : "Eating out", note: desc || null, photo: photoPath,
    };
    await replaceMealEntries([entry]);
    setSaving(false);
    showToast(`Logged ${meal.name.toLowerCase()} as eating out.`, "success");
    onClose();
  }

  async function saveSomethingElse() {
    haptic("success");
    setSaving(true);
    let photoPath = null;
    if (photoFile) {
      try {
        const blob = await compressImage(photoFile);
        photoPath = await uploadClientPhoto(client.id, "fuel-log", blob);
      } catch {
        showToast("Couldn't upload the photo - logged without it.", "warn");
      }
    }
    const entry = {
      id: uid(), date: todayISO, meal: meal.key, name: query.trim() || "Something else", foodId: null, qty: null, unit: null,
      macros: emptyMacros(), source: photoPath ? "photo" : "quick", time: nowHHMM(), planItemId: null, estimate: true, replaces: null, reason: size, photo: photoPath,
    };
    await replaceMealEntries([entry]);
    setSaving(false);
    showToast(`Logged ${meal.name.toLowerCase()}.`, "success");
    onClose();
  }

  function saveMain() {
    if (only === "out") { logEatingOut(); return; }
    const selected = options.find((o) => o.dayNum === selectedDay);
    if (selected) { saveSwap(selected); return; }
    if (query.trim() || photoFile) { saveSomethingElse(); return; }
    showToast("Pick a swap, or describe what you had, first.", "warn");
  }

  return (
    <div className="fx-scrim" style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(10,20,19,.6)", fontFamily: "var(--sans)" }}>
      <div ref={sheetRef} data-fuel-swap-sheet={compact ? "compact" : "full"} className="fx-sheet" style={{ position: "absolute", left: 0, right: 0, bottom: 0, top: compact ? "auto" : 64, maxHeight: compact ? "calc(100dvh - 16px)" : undefined, background: "var(--sheet)", boxShadow: "0 -12px 40px rgba(0,0,0,.35)", borderTop: `1px solid ${FUEL.lineSoft}`, borderRadius: "26px 26px 0 0", padding: compact ? "10px 20px calc(16px + env(safe-area-inset-bottom))" : "10px 20px calc(24px + env(safe-area-inset-bottom))", display: "flex", flexDirection: "column", gap: compact ? 12 : 18, overflowY: "auto", color: FUEL.text, fontWeight: 500 }}>
        <div style={{ width: 40, height: 4, borderRadius: 9, background: FUEL.lineDashed, margin: "0 auto" }} />

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={fuelLbl}>{meal.name} · {fmtTime12(meal.time)}</div>
            <div style={{ fontFamily: "var(--display)", fontSize: 22, fontWeight: 500, marginTop: 4 }}>{only === "else" ? "Log something else" : only === "out" ? "Eating out" : "Change this meal"}</div>
          </div>
          <button onClick={onClose} aria-label="Close" style={{ width: 44, height: 44, borderRadius: 99, background: FUEL.card2, border: "1px solid var(--line-strong)", boxShadow: "0 6px 18px -10px rgba(60,45,30,.35)", display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", flexShrink: 0 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke={FUEL.text} strokeWidth="2.4" strokeLinecap="round" /></svg>
          </button>
        </div>

        {options.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div style={fuelLbl}>1 · Swap for another plan meal</div>
            <div style={{ fontSize: 12, color: FUEL.muted, marginBottom: 2 }}>Coach-approved {meal.name.toLowerCase()}s from your week. Same job, different food.</div>
            {options.map((opt) => {
              const selected = selectedDay === opt.dayNum;
              const gap = plannedTotals.protein > 0 ? (plannedTotals.protein - opt.totals.protein) / plannedTotals.protein : 0;
              const hint = gap >= SWAP_PROTEIN_GAP_PCT && opt.meal.note ? opt.meal.note : null;
              return (
                <label key={opt.dayNum} style={{ display: "flex", gap: 10, alignItems: "center", padding: "10px 12px", borderRadius: 16, border: `1px solid ${selected ? FUEL.text : FUEL.line}`, background: selected ? FUEL.card2 : FUEL.card, cursor: "pointer" }}>
                  <MealPlate meal={opt.meal} size={44} radius={10} />
                  <input type="radio" name="swap" checked={selected} onChange={() => setSelectedDay(opt.dayNum)} style={{ width: 20, height: 20, accentColor: FUEL.text, flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14 }}>{mealShortTitle(opt.meal.items)}</div>
                    <div style={{ fontSize: 12, color: FUEL.muted, marginTop: 3 }}>{opt.dayName}'s {meal.name.toLowerCase()} · {itemsLine(opt.meal.items)}</div>
                    {hint && <div style={{ fontSize: 12, color: FUEL.amber, marginTop: 4 }}>{hint}</div>}
                  </div>
                  <div style={{ textAlign: "right", fontSize: 12, color: FUEL.protein, whiteSpace: "nowrap" }}>{Math.round(opt.totals.protein)} g<br /><span style={{ color: FUEL.muted }}>protein</span></div>
                </label>
              );
            })}
          </div>
        )}

        {only !== "else" && only !== "out" && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          <div style={fuelLbl}>{options.length > 0 ? "2" : "1"} · Eating out</div>
          <div style={{ padding: 14, borderRadius: 16, background: FUEL.card2, border: `1px solid ${FUEL.line}`, display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, textAlign: "center", fontSize: 11, letterSpacing: ".06em", textTransform: "uppercase" }}>
              <div style={{ padding: "10px 4px", borderRadius: 12, background: FUEL.card }}><div style={{ fontSize: 18, color: FUEL.protein }}>1st</div>Grilled protein</div>
              <div style={{ padding: "10px 4px", borderRadius: 12, background: FUEL.card }}><div style={{ fontSize: 18 }}>+1</div>One starch</div>
              <div style={{ padding: "10px 4px", borderRadius: 12, background: FUEL.card }}><div style={{ fontSize: 18, color: FUEL.coral }}>Skip</div>Fried &amp; sweet drinks</div>
            </div>
            <button onClick={logEatingOut} style={{ height: 46, borderRadius: 12, border: `1px solid ${FUEL.lineSoft}`, background: FUEL.card, color: FUEL.text, fontSize: 12, letterSpacing: ".1em", textTransform: "uppercase", cursor: "pointer" }}>Log as eating out</button>
          </div>
        </div>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {only !== "else" && only !== "out" && <div style={fuelLbl}>{options.length > 0 ? "3" : "2"} · Something else</div>}
          <div style={{ display: "flex", gap: 8 }}>
            <label aria-label="Add a photo" style={{ width: 56, height: compact ? 48 : 52, flexShrink: 0, borderRadius: 14, border: `1px dashed ${FUEL.lineDashed}`, background: FUEL.card, display: "flex", alignItems: "center", justifyContent: "center", cursor: "pointer", position: "relative" }}>
              {photoFile
                ? <img src={URL.createObjectURL(photoFile)} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 13 }} />
                : <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="none" stroke={FUEL.text} strokeWidth="2" strokeLinejoin="round" /><circle cx="12" cy="13" r="3.5" fill="none" stroke={FUEL.text} strokeWidth="2" /></svg>}
              <input type="file" accept="image/*" capture="environment" onChange={(e) => setPhotoFile(e.target.files?.[0] || null)} style={{ display: "none" }} />
            </label>
            <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={only === "out" ? "What did you eat at the restaurant?" : "What did you eat?"} style={{ flex: 1, height: compact ? 48 : 52, borderRadius: 14, border: `1px solid ${FUEL.lineSoft}`, background: FUEL.card, color: FUEL.text, padding: "0 14px", fontSize: 14, fontWeight: 500, fontFamily: "inherit" }} />
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8 }}>
            {SIZE_OPTIONS.map((s) => (
              <button key={s} onClick={() => setSize(s)} style={{ height: compact ? 40 : 44, borderRadius: 12, border: `1px solid ${size === s ? FUEL.text : FUEL.lineSoft}`, background: size === s ? FUEL.card2 : FUEL.card, color: FUEL.text, fontSize: 12, letterSpacing: ".08em", textTransform: "uppercase", cursor: "pointer" }}>{s}</button>
            ))}
          </div>
          <div style={{ fontSize: 12, color: FUEL.muted }}>{only === "out" ? "Grilled protein first, one starch, skip fried food and sweet drinks. Coach Denis sees this." : "No counting. A photo and a word is enough. Coach Denis sees it."}</div>
        </div>

        {!compact && <div style={{ flex: 1 }} />}
        <button onClick={saveMain} disabled={saving} style={{ position: "relative", height: compact ? 50 : 54, borderRadius: 16, background: FUEL.text, color: FUEL.onText, border: "none", fontSize: 13, letterSpacing: ".12em", textTransform: "uppercase", cursor: saving ? "default" : "pointer", opacity: saving ? 0.6 : 1 }}>{saving ? "Saving..." : `Save ${meal.name.toLowerCase()}`}{!saving && <HapticTap />}</button>
      </div>
    </div>
  );
}
