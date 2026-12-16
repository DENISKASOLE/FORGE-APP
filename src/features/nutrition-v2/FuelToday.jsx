import { useMemo, useState } from "react";
import { BRAND } from "../../theme/tokens.js";
import { isoDate, startOfWeek, addDays, DAYS } from "../../lib/dateUtils.js";
import { mealTotals, planForDate, planVersionForDate, mealOutcomeFor, dayOnPlanTally, mergeLegacyMacroLog } from "./nutritionV2Math.js";
import { MEAL_KEYS, newPlanMeal } from "./nutritionV2Model.js";
import { FuelMealLog } from "./FuelMealLog.jsx";
import { FuelPlanView } from "./FuelPlanView.jsx";
import { FUEL, MACRO_COLOR } from "./fuelTheme.js";
import { PlusIcon, CheckIcon } from "./fuelUi.jsx";
import { MealPlate } from "./MealPlate.jsx";
import { CalendarStrip } from "../../components/ui/CalendarStrip.jsx";
import { useCoachName } from "../../lib/useCoachName.js";
import { screenCard, screenLabel, tint } from "../../components/ui/screenStyles.js";
import { MainTabTitle } from "../../components/ui/MainTabTitle.jsx";
import { mainTabSubmenuTop } from "../../components/ui/mainTabTitle.js";
import { BackButton } from "../../components/ui/BubbleButton.jsx";

// Calories + macros (Denis final, 2026-12-16): compact card, three thin
// concentric rings (outer Protein in Forge teal, middle Carbs blue,
// inner Fat brown) around kcal left, one line per macro on the right
// with grams left and no "left" word. Rings start full and drain as
// food is logged (countdown, Denis Nov 20 2026).
export function CalorieGauge({ now, target }) {
  const goal = target.kcal || 0;
  const free = !(goal > 0);
  const eaten = Math.round(now.kcal || 0);
  const left = Math.max(Math.round(goal - eaten), 0);
  const num = (v) => Number(v).toLocaleString();
  const macros = [
    ["protein", "Protein", "var(--accent)", 56],
    ["carbs", "Carbs", MACRO_COLOR.carbs, 50],
    ["fat", "Fat", MACRO_COLOR.fat, 44],
  ].map(([key, label, color, r]) => {
    const t = Math.round(target[key] || 0);
    const n = Math.round(now[key] || 0);
    const hasTarget = t > 0;
    const grams = hasTarget ? Math.max(t - n, 0) : n;
    const pct = hasTarget ? Math.max(0, Math.min(1, grams / t)) : 1;
    return { key, label, color, r, grams, pct, hasTarget };
  });
  return (
    <div data-fuel-numbers="true" style={{ ...screenCard, borderRadius: 24, padding: 16, display: "flex", gap: 16, alignItems: "center", boxShadow: "0 8px 22px color-mix(in srgb, var(--ink) 6%, transparent)" }}>
      <div style={{ position: "relative", width: 118, height: 118, flexShrink: 0 }}>
        <svg viewBox="0 0 118 118" width="118" height="118" aria-hidden="true" style={{ display: "block", transform: "rotate(-90deg)" }}>
          {macros.map(({ key, color, r, pct }) => (
            <g key={key}>
              <circle cx="59" cy="59" r={r} fill="none" stroke={`color-mix(in srgb, ${color} 16%, transparent)`} strokeWidth="6" />
              {pct > 0 && <circle data-macro-ring={key} data-left-pct={Math.round(pct * 100)} cx="59" cy="59" r={r} fill="none" stroke={color} strokeWidth="6" pathLength="1" strokeDasharray={`${pct} 1`} />}
            </g>
          ))}
        </svg>
        <div style={{ position: "absolute", inset: 0, display: "grid", placeContent: "center", textAlign: "center" }}>
          <div style={{ fontFamily: BRAND.display, fontSize: 19, fontWeight: 800, letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums", lineHeight: 1 }}>{num(free ? eaten : left)}</div>
          <div style={{ fontSize: 9, color: FUEL.dim, fontWeight: 500, marginTop: 3 }}>{free ? "kcal today" : "kcal left"}</div>
        </div>
      </div>
      <div style={{ flex: 1, minWidth: 0, fontSize: 14, lineHeight: 2.3, whiteSpace: "nowrap" }}>
        {macros.map(({ key, label, color, grams, hasTarget }) => (
          <div key={key} aria-label={`${label} ${grams} grams ${hasTarget ? "left" : "eaten"}`}>
            <span aria-hidden="true" style={{ color }}>●</span>{` ${label} `}<b style={{ fontVariantNumeric: "tabular-nums" }}>{`${grams}g`}</b>
          </div>
        ))}
        <div style={{ color: FUEL.dim, fontSize: 12, lineHeight: 1.6, fontVariantNumeric: "tabular-nums" }}>{`${num(eaten)} eaten${free ? "" : ` of ${num(Math.round(goal))}`}`}</div>
      </div>
    </div>
  );
}

// Days for the shared calendar strip (Denis, 2026-12-16): same rings
// as Train. Plan day scheduled/fully logged = teal, partly logged =
// amber, past plan day unlogged = soft red missed, no plan = grey
// dotted. Derived only from existing plan/logs/marks.
export function fuelRingState(plans, logs, marks, iso, todayISO) {
  const p = planForDate(plans, iso);
  const entries = logs?.[iso] || [];
  if (!p) return entries.length ? "done" : "rest";
  const t = dayOnPlanTally(p, iso, todayISO, entries, marks?.[iso] || {});
  if (t.total && t.onPlan === t.total) return "done";
  if (entries.length || t.onPlan) return "started";
  if (iso < todayISO) return "missed";
  return "scheduled";
}
function fuelStripDays(plans, logs, marks, dateISO, todayISO) {
  const monday = startOfWeek(new Date(`${dateISO}T00:00:00`));
  return DAYS.map((name, i) => {
    const date = addDays(monday, i);
    const iso = isoDate(date);
    const state = fuelRingState(plans, logs, marks, iso, todayISO);
    return { key: iso, iso, name: name.slice(0, 3), num: date.getDate(), state,
      label: `${date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}, ${state === "rest" ? "no plan" : state === "started" ? "partly logged" : state}${iso === todayISO ? ", today" : ""}` };
  });
}

// Logged entries grouped for display: a swap writes one entry per item
// all titled with the swap's name, so group by name and sum.
function loggedLayers(mealEntries) {
  const map = new Map();
  mealEntries.forEach((e) => {
    const key = e.name || "Logged";
    const cur = map.get(key) || { name: key, kcal: 0, count: 0, qty: e.qty, unit: e.unit };
    cur.kcal += e.macros?.kcal || 0;
    cur.count += 1;
    map.set(key, cur);
  });
  return [...map.values()];
}
function sumEntries(list) {
  return list.reduce((t, e) => ({ kcal: t.kcal + (e.macros?.kcal || 0), protein: t.protein + (e.macros?.protein || 0), carbs: t.carbs + (e.macros?.carbs || 0), fat: t.fat + (e.macros?.fat || 0) }), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
}

function MealRow({ meal, outcome, isNext, mealEntries, onOpen, free = false }) {
  // The tick means the meal itself is logged; extras added from the +
  // quick log show as layers but don't tick the meal.
  const logged = free ? mealEntries.length > 0 : mealEntries.some((e) => !e.extra);
  const hasLayers = mealEntries.length > 0;
  const t = sumEntries(mealEntries);
  const planned = mealTotals(meal);
  const loggedTime = mealEntries.find((e) => e.time)?.time || "";
  return (
    <div style={{ ...screenCard, padding: 14 }}>
      <button onClick={onOpen} style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, background: "none", border: "none", padding: 0, color: FUEL.text, cursor: "pointer", textAlign: "left", fontFamily: "inherit" }}>
        {!free && meal.items?.length > 0 && <MealPlate meal={meal} size={96} radius={16} />}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 17, fontWeight: 600, letterSpacing: "-0.01em" }}>{cap(meal.name)}</span>
            {outcome === "swapped" && <span style={pill(FUEL.proteinTrack, FUEL.protein)}>Swapped</span>}
            {!free && outcome === "offplan" && logged && <span style={pill("var(--orange-bg)", FUEL.amber)}>Off-plan</span>}
            {!free && isNext && !logged && <span style={pill("var(--btn-bg)", "var(--btn-ink)")}>Next</span>}
          </div>
          <div style={{ fontSize: 13, fontWeight: 500, color: FUEL.muted, marginTop: 2 }}>
            {hasLayers
              ? <>{loggedTime ? `${loggedTime} · ` : ""}{Math.round(t.kcal)} kcal · <span style={{ color: MACRO_COLOR.protein }}>{Math.round(t.protein)}P</span></>
              : free ? <>Tap to log</> : <><span style={{ color: FUEL.text, fontWeight: 600 }}>{meal.time}</span> · {Math.round(planned.kcal)} kcal · <span style={{ color: MACRO_COLOR.protein }}>{Math.round(planned.protein)}P</span> · <span style={{ color: MACRO_COLOR.carbs }}>{Math.round(planned.carbs)}C</span> · <span style={{ color: MACRO_COLOR.fat }}>{Math.round(planned.fat)}F</span></>}
          </div>
          {!free && !hasLayers && meal.items?.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 7 }}>
              {meal.items.slice(0, 6).map((it, n) => (
                <span key={`${it.name}-${n}`} style={{ fontSize: 10.5, fontWeight: 600, color: FUEL.muted, background: FUEL.card2, border: `1px solid ${FUEL.line}`, padding: "2px 7px", borderRadius: 99 }}>{it.name}</span>
              ))}
            </div>
          )}
        </div>
        {logged ? (
          <div aria-label="Logged" style={{ width: 34, height: 34, display: "grid", placeItems: "center", flexShrink: 0 }}><CheckIcon color="var(--accent)" size={24} /></div>
        ) : (
          <div aria-label={`Log ${meal.name}`} style={{ width: 34, height: 34, borderRadius: 99, background: FUEL.card2, border: `1px solid ${FUEL.line}`, display: "grid", placeItems: "center", flexShrink: 0 }}><PlusIcon color={FUEL.red} /></div>
        )}
      </button>
      {hasLayers && (
        <div style={{ minWidth: 0, marginTop: 8, display: "flex", flexDirection: "column" }}>
          {loggedLayers(mealEntries).map((l) => (
            <div key={l.name} style={{ minWidth: 0, display: "flex", justifyContent: "space-between", gap: 10, padding: "8px 0", borderTop: `1px solid color-mix(in srgb, var(--ink) 9%, transparent)`, fontSize: 13 }}>
              <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontWeight: 600 }}>{l.name}{l.count === 1 && l.qty != null ? <span style={{ color: FUEL.dim }}> · {l.qty}{l.unit === "piece" ? " pc" : ` ${l.unit}`}</span> : null}</span>
              <span style={{ color: FUEL.text, fontWeight: 600, flexShrink: 0 }}>{Math.round(l.kcal)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
function pill(bg, fg) {
  return { fontSize: 10, letterSpacing: ".1em", textTransform: "uppercase", padding: "3px 8px", borderRadius: 99, fontWeight: 600, background: bg, color: fg };
}

// Client · Fuel (Nov 2026 redesign, approved mockup fuel-log-v2):
// Log/Plan toggle, week strip of on-plan rings, a slim summary card (thin
// calorie gauge + macro bars), then one slim row per meal with a + on the
// right. Tapping a meal opens FuelMealLog, where all logging happens;
// logged foods show as small layers under the meal here. Same data layer
// as before (planForDate, log entries, mealOutcomeFor) - new UI only.
// Viewing a date after today is read-only.
export function FuelToday({ client, updateClient, plans, logs, marks, notes, onWrite, onOpenWeek, initialView = "log" }) {
  const todayISO = isoDate();
  const [dateISO, setDateISO] = useState(todayISO);
  const [view, setView] = useState(initialView === "plan" ? "plan" : "log");
  const [openMealKey, setOpenMealKey] = useState(null);
  const coachName = useCoachName(client.trainer_id);
  const editable = dateISO <= todayISO;
  const plan = planForDate(plans, dateISO);
  const dateMarks = marks?.[dateISO] || {};
  const entries = useMemo(() => {
    const existing = logs?.[dateISO] || [];
    if (existing.length) return existing;
    const legacyDay = client.nutrition?.macro_log?.[dateISO];
    return legacyDay ? mergeLegacyMacroLog(legacyDay, dateISO) : existing;
  }, [logs, dateISO, client.nutrition]);
  // No plan (default for anyone without one, Nov 2026): the same screen
  // with the four standard meals and free logging - search, barcode,
  // photo/description, eating out. No targets, no on-plan tally.
  const free = !plan;
  const orderedMeals = plan?.meals ? [...plan.meals].sort((a, b) => a.time.localeCompare(b.time)) : MEAL_KEYS.map((k) => newPlanMeal(k)).sort((a, b) => a.time.localeCompare(b.time));
  const totals = sumEntries(entries);
  const target = plan?.targets || {};
  const tally = plan ? dayOnPlanTally(plan, dateISO, todayISO, entries, dateMarks) : { onPlan: 0, total: 0 };
  const firstOpenKey = orderedMeals.find((m) => mealOutcomeFor(dateISO, todayISO, m, entries, dateMarks) === "missed")?.key;
  const openMeal = orderedMeals.find((m) => m.key === openMealKey);

  if (openMeal) {
    return (
      <FuelMealLog client={client} updateClient={updateClient} free={free} plan={plan} meal={openMeal} dateISO={dateISO} entries={entries} dateMarks={dateMarks} editable={editable}
        onWrite={(nextEntries, nextMarks) => onWrite(dateISO, nextEntries, nextMarks)} onBack={() => setOpenMealKey(null)} />
    );
  }

  const version = planVersionForDate(plans, dateISO);
  const sub = free ? "No plan yet - log what you eat" : `Plan v${version?.version || ""} from ${coachName ? `Coach ${coachName}` : "your coach"} · ${Math.round(target.kcal || 0).toLocaleString()} kcal`;

  return (
    <div style={{ width: "100%", minWidth: 0, maxWidth: "100%", color: FUEL.text, fontFamily: BRAND.sans, display: "flex", flexDirection: "column", gap: 12, paddingBottom: 12 }}>
      {/* Unified sticky title (Denis, 2026-12-16); plan subtitle
          scrolls under it, Log|Plan + Progress stick below it. */}
      {view === "plan" ? (
        // Plan is its own screen (Denis, 2026-12-16): Log|Plan and
        // Progress disappear, circle chevron Back returns to Log.
        <MainTabTitle title="Nutrition" left={<BackButton onClick={() => setView("log")} />} />
      ) : (
        <>
      <MainTabTitle title="Nutrition" />
      <div style={{ fontSize: 14, color: BRAND.muted, marginTop: -8 }}>{sub}</div>
      <div data-fuel-controls="true" style={{ position: "sticky", top: mainTabSubmenuTop, zIndex: 65, display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, margin: "0 -2px", padding: "6px 2px 10px", background: "linear-gradient(to bottom, var(--page) 86%, transparent)" }}>
        <div role="tablist" className="liquid-seg">
          <div aria-hidden="true" data-seg-bubble="true" className="liquid-seg-bubble liquid-teal" style={{ "--seg-count": 2, transform: `translateX(${view === "plan" ? 100 : 0}%)` }} />
          {[["log", "Log"], ["plan", "Plan"]].map(([k, label]) => (
            <button key={k} type="button" role="tab" aria-selected={view === k} onClick={() => setView(k)}
              style={{ position: "relative", zIndex: 1, flex: 1, padding: "9px 18px", minHeight: 38, borderRadius: 999, border: "none", cursor: "pointer", fontFamily: BRAND.sans, fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: ".12em", background: "transparent", color: view === k ? BRAND.btnInk : BRAND.muted, transition: "color .2s ease" }}>{label}</button>
          ))}
        </div>
        <button type="button" onClick={onOpenWeek} className="liquid-glass"
          style={{ padding: "10px 16px", minHeight: 44, borderRadius: 999, color: BRAND.muted, cursor: "pointer", fontFamily: BRAND.sans, fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: ".12em" }}>Progress</button>
      </div>
        </>
      )}

      {view === "plan" ? (
        <FuelPlanView plans={plans} dateISO={dateISO} todayISO={todayISO} clientName={client?.name || ""} />
      ) : (
        <>
          {/* Home-style calendar, no card (Denis final, 2026-12-16);
              calories + macros in their own card under it. */}
          <CalendarStrip days={fuelStripDays(plans, logs, marks, dateISO, todayISO)} value={dateISO} todayISO={todayISO} onSelect={(d) => setDateISO(d.iso)} />
          <CalorieGauge now={totals} target={target} />

          {notes?.shared && (
            <div style={{ ...screenCard, padding: "10px 14px", display: "flex", gap: 10, alignItems: "center" }}>
              <div style={{ width: 26, height: 26, borderRadius: 99, background: tint(), color: "var(--accent)", fontSize: 12, display: "grid", placeItems: "center", flexShrink: 0, fontWeight: 700 }}>D</div>
              <div style={{ fontSize: 13, lineHeight: 1.4, color: FUEL.muted }}>{notes.shared}</div>
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", margin: "4px 2px -4px" }}>
            <div style={screenLabel}>{dateISO === todayISO ? "Today's meals" : "Meals"}</div>
            {!free && <div style={{ fontSize: 13, fontWeight: 600, color: FUEL.protein }}>{tally.onPlan} of {orderedMeals.length} on plan</div>}
          </div>

          {(
            <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 8 }}>
              {orderedMeals.map((meal) => (
                <MealRow key={meal.key} meal={meal} outcome={mealOutcomeFor(dateISO, todayISO, meal, entries, dateMarks)} isNext={meal.key === firstOpenKey && dateISO === todayISO}
                  mealEntries={entries.filter((e) => e.meal === meal.key)} onOpen={() => setOpenMealKey(meal.key)} free={free} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }
