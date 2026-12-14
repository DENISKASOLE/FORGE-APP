import { useMemo, useState } from "react";
import { BRAND } from "../../theme/tokens.js";
import { isoDate, startOfWeek, addDays, DAYS } from "../../lib/dateUtils.js";
import { mealTotals, planForDate, planVersionForDate, mealOutcomeFor, dayOnPlanTally, mergeLegacyMacroLog } from "./nutritionV2Math.js";
import { MEAL_KEYS, newPlanMeal } from "./nutritionV2Model.js";
import { FuelMealLog } from "./FuelMealLog.jsx";
import { FuelPlanView } from "./FuelPlanView.jsx";
import { FUEL, MACRO_COLOR } from "./fuelTheme.js";
import { PlusIcon, CheckIcon } from "./fuelUi.jsx";
import { DayStrip } from "../../components/ui/Screen.jsx";
import { useCoachName } from "../../lib/useCoachName.js";
import { screenCard, screenLabel, tint } from "../../components/ui/screenStyles.js";
import { HeroCard, SegmentedControl, SectionCard, ProgressBar } from "../../components/ui/DesignSystem.jsx";

// Calories + macros (Dec 2026): Eaten on the left, an open ring with "kcal
// left" in the middle, Goal on the right, then three macro bars with their
// names above. Ring and bars start full and count down as food is logged
// (Denis, Nov 20 2026).
export function CalorieGauge({ now, target }) {
  const goal = target.kcal || 0;
  const free = !(goal > 0);
  const eaten = Math.round(now.kcal || 0);
  const left = Math.max(Math.round(goal - eaten), 0);
  const pct = free ? 1 : Math.max(0, Math.min(1, 1 - eaten / goal));
  const num = (v) => Number(v).toLocaleString();
  const big = { fontSize: 26, fontWeight: 700, letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums", lineHeight: 1.1 };
  const cap = { fontSize: 11, color: FUEL.dim, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", marginTop: 2 };
  const arc = "M 26.1 93.9 A 48 48 0 1 1 93.9 93.9";
  return (
    <div style={{ padding: "0 6px" }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr auto 1fr", alignItems: "center", gap: 4 }}>
        <div style={{ textAlign: "center" }}>{!free && <><div style={big}>{num(eaten)}</div><div style={cap}>Eaten</div></>}</div>
        <div style={{ position: "relative", width: 128, height: 128 }}>
          <svg viewBox="0 0 120 120" width="128" height="128" aria-hidden="true">
            <path d={arc} pathLength="1" fill="none" stroke="var(--line-strong)" strokeWidth="7" strokeLinecap="round" />
            {pct > 0 && <path d={arc} pathLength="1" fill="none" stroke="var(--accent)" strokeWidth="7" strokeLinecap="round" strokeDasharray={`${pct} 1`} />}
          </svg>
          <div style={{ position: "absolute", inset: 0, display: "grid", placeContent: "center", textAlign: "center", paddingBottom: 6 }}>
            <div style={{ ...big, fontSize: 24 }}>{num(free ? eaten : left)}</div>
            <div style={{ fontSize: 12, color: FUEL.dim, fontWeight: 500 }}>{free ? "kcal today" : "kcal left"}</div>
          </div>
        </div>
        <div style={{ textAlign: "center" }}><div style={big}>{free ? "—" : num(Math.round(goal))}</div><div style={cap}>{free ? "No goal yet" : "Goal"}</div></div>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 14, marginTop: 8 }}>
        {[["protein", "Protein"], ["carbs", "Carbs"], ["fat", "Fat"]].map(([key, label]) => {
          const t = Math.round(target[key] || 0);
          const n = Math.round(now[key] || 0);
          const w = t > 0 ? Math.max(0, 100 - Math.min(100, (n / t) * 100)) : 100;
          return (
            <div key={key} style={{ minWidth: 0 }}>
              <div style={{ ...cap, marginTop: 0 }}>{label}</div>
              <div style={{ fontSize: 15, fontVariantNumeric: "tabular-nums", margin: "2px 0 6px" }}><b>{n}</b><span style={{ color: FUEL.dim }}>{t > 0 ? ` / ${t}g` : " g"}</span></div>
              <div style={{ height: 7, borderRadius: 9, background: `color-mix(in srgb, ${MACRO_COLOR[key]} 16%, transparent)`, overflow: "hidden" }}><div style={{ width: `${w}%`, height: "100%", borderRadius: 9, background: MACRO_COLOR[key] }} /></div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Days for the shared Home-style strip. Dot: green = every meal on plan,
// orange = something logged but not all on plan; no plan = teal if
// anything was logged.
function fuelStripDays(plans, logs, marks, dateISO, todayISO) {
  const monday = startOfWeek(new Date(`${dateISO}T00:00:00`));
  return DAYS.map((name, i) => {
    const date = addDays(monday, i);
    const iso = isoDate(date);
    const future = iso > todayISO;
    const p = planForDate(plans, iso);
    const entries = logs?.[iso] || [];
    let dot = null;
    if (!future) {
      if (p) {
        const t = dayOnPlanTally(p, iso, todayISO, entries, marks?.[iso] || {});
        if (t.total && t.onPlan === t.total) dot = "var(--green)";
        else if (entries.length || t.onPlan) dot = "var(--orange)";
      } else if (entries.length) dot = "var(--accent)";
    }
    return { iso, name: name.slice(0, 3), num: date.getDate(), dot, label: date.toDateString() };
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
    <div style={{ ...screenCard, borderRadius: "var(--radius-card-v2)", padding: 15 }}>
      <button onClick={onOpen} style={{ width: "100%", display: "flex", alignItems: "center", gap: 12, background: "none", border: "none", padding: 0, color: FUEL.text, cursor: "pointer", textAlign: "left", fontFamily: "inherit" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontFamily: BRAND.display, fontSize: 15, fontWeight: 700, letterSpacing: "-0.02em" }}>{cap(meal.name)}</span>
            {outcome === "swapped" && <span style={pill(FUEL.proteinTrack, FUEL.protein)}>Swapped</span>}
            {!free && outcome === "offplan" && logged && <span style={pill("var(--orange-bg)", FUEL.amber)}>Off-plan</span>}
            {!free && isNext && !logged && <span style={pill("var(--btn-bg)", "var(--btn-ink)")}>Next</span>}
          </div>
          <div style={{ fontSize: 13, fontWeight: 500, color: FUEL.muted, marginTop: 2 }}>
            {hasLayers
              ? <>{loggedTime ? `${loggedTime} · ` : ""}{Math.round(t.kcal)} kcal · <span style={{ color: MACRO_COLOR.protein }}>{Math.round(t.protein)}P</span></>
              : free ? <>Tap to log</> : <><span style={{ color: FUEL.text, fontWeight: 600 }}>{meal.time}</span> · {Math.round(planned.kcal)} kcal planned</>}
          </div>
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
export function FuelToday({ client, updateClient, plans, logs, marks, notes, onWrite, onOpenWeek }) {
  const todayISO = isoDate();
  const [dateISO, setDateISO] = useState(todayISO);
  const [view, setView] = useState("log");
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
      {/* Nov 20 2026 (Denis): big bold "Nutrition", no "Today"; Log/Plan
          back in one switch; Week became Progress, on the right. */}
      <div>
        <div style={{ fontFamily: BRAND.display, fontSize: 27, fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1.1, color: FUEL.text }}>Nutrition</div>
        <div style={{ fontSize: 12.5, fontWeight: 500, color: BRAND.muted, marginTop: 3 }}>{sub}</div>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <SegmentedControl options={[{ key: "log", label: "Log" }, { key: "plan", label: "Plan" }]} value={view} onChange={setView} style={{ minWidth: 150 }} />
        <button type="button" onClick={onOpenWeek}
          style={{ padding: "10px 16px", borderRadius: 999, border: `1px solid ${BRAND.line}`, background: BRAND.card2, color: BRAND.muted, cursor: "pointer", fontFamily: BRAND.sans, fontSize: 11, fontWeight: 600, textTransform: "uppercase", letterSpacing: ".12em" }}>Progress</button>
      </div>

      {view === "plan" ? (
        <FuelPlanView plans={plans} dateISO={dateISO} todayISO={todayISO} />
      ) : (
        <>
          <div style={{ ...screenCard, borderRadius: "var(--radius-card-v2)", padding: "10px 10px 6px" }}>
            <DayStrip days={fuelStripDays(plans, logs, marks, dateISO, todayISO)} value={dateISO} todayISO={todayISO} onSelect={(d) => setDateISO(d.iso)} />
          </div>
          <HeroCard
            eyebrow={dateISO === todayISO ? "Fuel today" : "Fuel"}
            value={target.kcal > 0 ? `${Math.max(Math.round(target.kcal - totals.kcal), 0).toLocaleString()} kcal left` : `${Math.round(totals.kcal).toLocaleString()} kcal`}
            support={target.kcal > 0 ? `${Math.round(totals.kcal).toLocaleString()} of ${Math.round(target.kcal).toLocaleString()} kcal eaten` : "No calorie goal yet — logging still counts."}
            stats={[
              { label: "Protein", value: target.protein > 0 ? `${Math.round(totals.protein)}/${Math.round(target.protein)}g` : `${Math.round(totals.protein)}g` },
              { label: "Carbs", value: target.carbs > 0 ? `${Math.round(totals.carbs)}/${Math.round(target.carbs)}g` : `${Math.round(totals.carbs)}g` },
              { label: "Fat", value: target.fat > 0 ? `${Math.round(totals.fat)}/${Math.round(target.fat)}g` : `${Math.round(totals.fat)}g` },
            ]}
          />
          <SectionCard title="Macros" sub={target.kcal > 0 ? "Progress toward today's targets" : "Logged so far"}>
            <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
              {[["protein", "Protein"], ["carbs", "Carbs"], ["fat", "Fat"]].map(([key, label]) => (
                <div key={key}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 700, marginBottom: 5 }}>
                    <span style={{ color: BRAND.muted }}>{label}</span>
                    <span style={{ fontFamily: BRAND.display, color: BRAND.text, fontVariantNumeric: "tabular-nums" }}>{Math.round(totals[key] || 0)}{target[key] > 0 ? ` / ${Math.round(target[key])}g` : "g"}</span>
                  </div>
                  <ProgressBar value={totals[key] || 0} max={target[key] > 0 ? target[key] : Math.max(totals[key] || 0, 1)} color={MACRO_COLOR[key]} />
                </div>
              ))}
            </div>
          </SectionCard>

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
