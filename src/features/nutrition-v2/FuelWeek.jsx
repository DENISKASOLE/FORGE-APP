import { useMemo } from "react";
import { useEdgeSwipeBack } from "../../lib/gestures.js";
import { BRAND } from "../../theme/tokens.js";
import { isoDate } from "../../lib/dateUtils.js";
import { buildProgramDays } from "../../lib/programModel.js";
import { weightTrend } from "../../lib/clientMetrics.js";
import { BackButton } from "../../components/ui/BubbleButton.jsx";
import { currentWeekOnPlan } from "./nutritionV2Math.js";
import { dayTypeFor } from "./fuelDayType.js";
import { FUEL, fuelLbl } from "./fuelTheme.js";

// My week, brought up to the Fuel standard (Denis, 2026-12-16, approved
// mockup): current week Mon-Sun, thin teal on-plan ring, today mint,
// small meal squares, future days quiet. Forge teal (var(--accent)) is
// the only green here - the old --green ticks are gone.
const TEAL = "var(--accent)";
const CARD = { background: FUEL.card, border: `1px solid ${FUEL.line}`, borderRadius: 24, padding: 18 };

const MEAL_MARK = {
  planned: { bg: TEAL, fg: "#fff", mark: "✓", label: "As planned" },
  swapped: { bg: "color-mix(in srgb, var(--accent) 45%, var(--page))", fg: "#fff", mark: "⇄", label: "Swapped" },
  offplan: { bg: FUEL.amber, fg: "#fff", mark: "+", label: "Off-plan" },
  missed: { bg: "transparent", fg: FUEL.dim, mark: "", label: "Missed", border: `1px dashed ${FUEL.lineDashed}` },
  future: { bg: "transparent", fg: FUEL.dim, mark: "", label: "Coming up", border: `1px solid ${FUEL.line}` },
};

function dayShortName(dateISO) {
  return new Date(`${dateISO}T00:00:00`).toLocaleDateString(undefined, { weekday: "short" });
}

function OnPlanCard({ weekInfo }) {
  const pct = weekInfo.onPlanPct != null ? Math.round(weekInfo.onPlanPct * 100) : null;
  const R = 44, C = 2 * Math.PI * R;
  return (
    <div style={{ ...CARD, display: "flex", alignItems: "center", gap: 18 }}>
      <div style={{ position: "relative", width: 104, height: 104, flexShrink: 0 }} role="img" aria-label={pct != null ? `${pct}% on plan this week` : "No meals counted yet this week"}>
        <svg width="104" height="104" viewBox="0 0 104 104" aria-hidden="true">
          <circle cx="52" cy="52" r={R} fill="none" stroke="color-mix(in srgb, var(--accent) 14%, transparent)" strokeWidth="7" />
          <circle
            cx="52" cy="52" r={R} fill="none" stroke={TEAL} strokeWidth="7" strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={C * (1 - (pct ?? 0) / 100)}
            transform="rotate(-90 52 52)"
          />
        </svg>
        <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
          <div style={{ fontFamily: BRAND.display, fontSize: 24, fontWeight: 800, lineHeight: 1 }}>{pct != null ? `${pct}%` : "—"}</div>
          <div style={{ fontSize: 10, color: FUEL.dim, marginTop: 3 }}>on plan</div>
        </div>
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 15, fontWeight: 700 }}>{weekInfo.onPlanCount} of {weekInfo.totalCount} meals</div>
        <div style={{ fontSize: 13, color: FUEL.muted, marginTop: 3 }}>ticked or swapped this week</div>
        <div style={{ display: "flex", alignItems: "baseline", gap: 8, marginTop: 14 }}>
          <span style={{ fontFamily: BRAND.display, fontSize: 22, fontWeight: 800, color: FUEL.amber }}>{weekInfo.streak}</span>
          <span style={{ fontSize: 13, color: FUEL.muted }}>day streak</span>
        </div>
      </div>
    </div>
  );
}

function DayByDayCard({ weekInfo, workoutByDate, todayISO }) {
  return (
    <div style={CARD}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 4 }}>
        <div style={fuelLbl}>Mon – Sun</div>
        <div style={fuelLbl}>Protein</div>
      </div>
      <div>
        {weekInfo.days.map((d, i) => {
          const isToday = d.date === todayISO;
          const isFuture = d.date > todayISO;
          const { label } = dayTypeFor(d.plan, workoutByDate.get(d.date));
          // Calm protein: ink normally, amber only for a past day that
          // genuinely landed well under target. Future shows a dash,
          // never a red 0g.
          const proteinLow = !isFuture && !isToday && d.protein > 0 && d.proteinTarget > 0 && d.protein < d.proteinTarget * 0.9;
          return (
            <div
              key={d.date}
              data-week-day={d.date}
              style={{
                display: "flex", alignItems: "center", gap: 12,
                padding: "11px 8px", margin: "0 -8px",
                borderRadius: 14,
                background: isToday ? "color-mix(in srgb, var(--accent) 10%, transparent)" : "transparent",
                borderBottom: isToday || i === weekInfo.days.length - 1 ? "none" : `1px solid ${FUEL.line}`,
                color: isFuture ? FUEL.dim : FUEL.text,
              }}
            >
              <div style={{ width: 64, flexShrink: 0 }}>
                <div style={{ fontSize: 14, fontWeight: 700, color: isToday ? TEAL : undefined }}>{dayShortName(d.date)}</div>
                <div style={{ fontSize: 11, color: FUEL.dim, marginTop: 2 }}>{isToday ? "Today" : label.replace(/ day$/, "")}</div>
              </div>
              <div style={{ flex: 1, display: "flex", gap: 6, flexWrap: "wrap" }}>
                {d.meals.length ? d.meals.map((m) => {
                  const o = MEAL_MARK[m.outcome] || MEAL_MARK.missed;
                  return (
                    <div
                      key={m.key}
                      aria-label={`${m.name}: ${o.label}`}
                      style={{
                        width: 26, height: 26, borderRadius: 9, flexShrink: 0,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        fontSize: 13, background: o.bg, color: o.fg, border: o.border || "none",
                        boxSizing: "border-box",
                      }}
                    >{o.mark}</div>
                  );
                }) : <span style={{ fontSize: 13, color: FUEL.dim }}>{isFuture ? "Meals ahead" : "No plan"}</span>}
              </div>
              <div style={{ minWidth: 44, textAlign: "right", fontSize: 14, fontWeight: 700, color: isFuture ? FUEL.dim : proteinLow ? FUEL.amber : FUEL.text }}>
                {isFuture ? "—" : `${Math.round(d.protein)}g`}
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 14, marginTop: 12, fontSize: 12, color: FUEL.muted }}>
        {["planned", "swapped", "offplan", "missed"].map((k) => {
          const o = MEAL_MARK[k];
          return (
            <span key={k} style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>
              <span style={{ width: 15, height: 15, borderRadius: 5, background: o.bg, color: o.fg, border: o.border || "none", boxSizing: "border-box", display: "inline-flex", alignItems: "center", justifyContent: "center", fontSize: 10 }}>{o.mark}</span>
              {o.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}

function AvgTile({ label, value, target, suffix, barFg }) {
  const pct = target > 0 ? Math.min(100, Math.round((value / target) * 100)) : 0;
  return (
    <div style={{ ...CARD, borderRadius: 22, padding: 16 }}>
      <div style={fuelLbl}>{label}</div>
      <div style={{ fontFamily: BRAND.display, fontSize: 26, fontWeight: 800, marginTop: 6 }}>
        {Math.round(value).toLocaleString()}{suffix}
        {target > 0 && <span style={{ fontSize: 13, fontWeight: 500, color: FUEL.dim }}> / {Math.round(target).toLocaleString()}{suffix}</span>}
      </div>
      <div style={{ height: 5, borderRadius: 9, background: FUEL.line, marginTop: 10 }}>
        <div style={{ width: `${pct}%`, height: 5, borderRadius: 9, background: barFg }} />
      </div>
    </div>
  );
}

function WeightCard({ trend }) {
  if (!trend) return null;
  const vals = trend.points.map((p) => p.value);
  const min = Math.min(...vals), max = Math.max(...vals);
  const pad = Math.max((max - min) * 0.15, 0.3);
  const lo = min - pad, hi = max + pad;
  const W = 318, H = 70;
  const xs = (i) => (trend.points.length > 1 ? (i / (trend.points.length - 1)) * (W - 8) + 4 : W / 2);
  const ys = (v) => H - 6 - ((v - lo) / (hi - lo || 1)) * (H - 12);
  const points = trend.points.map((p, i) => `${xs(i).toFixed(1)},${ys(p.value).toFixed(1)}`).join(" ");
  const last = trend.points[trend.points.length - 1];
  const changeStr = `${trend.change >= 0 ? "+" : "−"}${Math.abs(trend.change).toFixed(1)} kg`;
  return (
    <div style={CARD}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
        <div style={fuelLbl}>Weight · 7-day average</div>
        <div style={{ fontSize: 13, color: TEAL }}>{changeStr}</div>
      </div>
      <div style={{ fontFamily: BRAND.display, fontSize: 24, fontWeight: 700, marginTop: 6 }}>{last.value}<span style={{ fontSize: 13, color: FUEL.muted }}> kg</span></div>
      <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Weight trend" style={{ marginTop: 8, display: "block", maxWidth: "100%" }}>
        <polyline points={points} fill="none" stroke={TEAL} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={xs(trend.points.length - 1)} cy={ys(last.value)} r="4" fill={TEAL} />
      </svg>
      <div style={{ fontSize: 12, color: FUEL.muted, marginTop: 4 }}>Weigh-ins are tracked at check-in, so one off day doesn't scare you.</div>
    </div>
  );
}

// Client · My week. Current week Mon-Sun (currentWeekOnPlan) - Denis
// 2026-12-16 brought this screen up to the Fuel standard; the rolling
// last-7 view it replaced is gone from here (the Today teaser and coach
// heatmap keep last7DaysOnPlan).
export function FuelWeek({ client, plans, logs, marks, notes, onBack }) {
  const swipeRef = useEdgeSwipeBack(onBack);
  const todayISO = isoDate();
  const weekInfo = currentWeekOnPlan(plans, logs, marks, todayISO);
  const trend = weightTrend(client.checkIns, 8, client.measurementsHistory);
  const workoutByDate = useMemo(() => {
    const map = new Map();
    buildProgramDays(client.program, client.trainingLogs).forEach((d) => map.set(d.dateISO, !!d.workout));
    return map;
  }, [client.program, client.trainingLogs]);

  return (
    <div ref={swipeRef} className="fx-push" style={{ width: "100%", background: FUEL.bg, color: FUEL.text, fontFamily: BRAND.sans, display: "flex", flexDirection: "column", gap: 14, padding: "2px 0 120px" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <BackButton onClick={onBack} />
        <h1 style={{ margin: 0, fontFamily: BRAND.display, fontSize: 33, fontWeight: 800, letterSpacing: "-0.02em", lineHeight: 1.05 }}>My week</h1>
      </div>

      <OnPlanCard weekInfo={weekInfo} />
      <DayByDayCard weekInfo={weekInfo} workoutByDate={workoutByDate} todayISO={todayISO} />

      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 12 }}>
        <AvgTile label="Avg protein" value={weekInfo.avg.protein} target={weekInfo.avgTarget.protein} suffix="g" barFg={TEAL} />
        <AvgTile label="Avg calories" value={weekInfo.avg.kcal} target={weekInfo.avgTarget.kcal} suffix="" barFg={FUEL.text} />
      </div>

      <WeightCard trend={trend} />

      {notes?.shared && (
        <div style={{ ...CARD, display: "flex", gap: 12 }}>
          <div style={{ width: 34, height: 34, borderRadius: 99, background: TEAL, color: "#fff", fontSize: 13, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>D</div>
          <div>
            <div style={fuelLbl}>Coach Denis · weekly review</div>
            <div style={{ fontSize: 14, lineHeight: 1.5, marginTop: 6, color: FUEL.text }}>{notes.shared}</div>
          </div>
        </div>
      )}
    </div>
  );
}
