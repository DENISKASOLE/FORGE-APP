import { useState } from "react";
import { createPortal } from "react-dom";
import { BRAND } from "../../theme/tokens.js";
import { Button } from "../../components/ui/Button.jsx";
import { useIsMobile } from "../../lib/browser.js";
import { isoDate } from "../../lib/dateUtils.js";
import { sessionForWorkout, sessionStatsV2, detectSessionPBs, sessionEntriesV2 } from "../../lib/trainingLogs.js";
import { MEASUREMENT_FIELDS } from "../../lib/constants.js";
import { showToast } from "../../components/ui/Toast.jsx";
import { generateClientSummary, getTrainingInsight } from "../../lib/ai.js";
import { CheckInsTab } from "../checkin/CheckInsTab.jsx";
import { TransformPhotos } from "./TransformPhotos.jsx";
import { BodyCompositionCard } from "./BodyComposition.jsx";
import { MeasurementsEditor } from "../progress-report/MeasurementsEditor.jsx";
import { ProgressReportBuilder } from "../progress-report/ProgressReportBuilder.jsx";
import { HabitsTab } from "./HabitsTab.jsx";
import { HeroCard, KpiRow, SectionCard, ListRow, PaceChart, InsightCard } from "../../components/ui/DesignSystem.jsx";
import { weightHistoryFromCheckins } from "../../lib/clientMetrics.js";
import { BackButton } from "../../components/ui/BubbleButton.jsx";

function AITrainingInsightCard({ client }) {
  const [insight, setInsight] = useState(null);
  const [loading, setLoading] = useState(false);

  async function generate() {
    setLoading(true);
    try {
      setInsight(await getTrainingInsight(client));
    } catch (e) {
      showToast(e.message || "Couldn't get a training insight.", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="glass-soft" style={{ padding: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: insight ? 10 : 0 }}>
        <div style={{ fontFamily: BRAND.sans, fontSize: 9, fontWeight: 500, color: BRAND.muted, letterSpacing: "0.14em", textTransform: "uppercase" }}>AI Training Insight</div>
        <button onClick={generate} disabled={loading} style={{ fontFamily: BRAND.sans, background: BRAND.gold, color: BRAND.btnInk, border: "none", borderRadius: 999, padding: "6px 12px", fontWeight: 500, fontSize: 11, cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.6 : 1, whiteSpace: "nowrap", flexShrink: 0 }}>{loading ? "Thinking..." : insight ? "Refresh" : "Get Insight ✨"}</button>
      </div>
      {!insight && !loading && <div style={{ fontFamily: BRAND.sans, fontSize: 12, color: BRAND.dim, lineHeight: 1.5 }}>Spot patterns across your recent training that a single session can't show.</div>}
      {insight && (
        <div style={{ display: "grid", gap: 8 }}>
          <div style={{ fontFamily: BRAND.sans, color: BRAND.text, fontWeight: 600, fontSize: 13, lineHeight: 1.4 }}>{insight.insight}</div>
          {insight.recommendation && <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 12, lineHeight: 1.5 }}>{insight.recommendation}</div>}
        </div>
      )}
    </div>
  );
}

function AIClientSummaryCard({ client }) {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(false);

  async function generate() {
    setLoading(true);
    try {
      setSummary(await generateClientSummary(client));
    } catch (e) {
      showToast(e.message || "Couldn't generate a summary.", "error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="glass" style={{ padding: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: summary ? 12 : 0 }}>
        <div>
          <div style={{ fontFamily: BRAND.sans, fontSize: 8, fontWeight: 500, color: BRAND.muted, letterSpacing: "0.14em", textTransform: "uppercase" }}>Coach only</div>
          <div style={{ fontFamily: BRAND.display, fontWeight: 700, fontSize: 16, color: BRAND.text, marginTop: 2 }}>AI Client Summary</div>
        </div>
        <button onClick={generate} disabled={loading} style={{ fontFamily: BRAND.sans, background: BRAND.gold, color: BRAND.btnInk, border: "none", borderRadius: 999, padding: "8px 14px", fontWeight: 500, fontSize: 12, cursor: loading ? "not-allowed" : "pointer", opacity: loading ? 0.6 : 1, whiteSpace: "nowrap", flexShrink: 0 }}>{loading ? "Thinking..." : summary ? "Regenerate" : "Generate ✨"}</button>
      </div>
      {!summary && !loading && <div style={{ fontFamily: BRAND.sans, fontSize: 12, color: BRAND.dim, lineHeight: 1.5 }}>Analyzes the last 4 weeks of training, nutrition, and habits into one read - useful before a check-in call.</div>}
      {summary && (
        <div style={{ display: "grid", gap: 12 }}>
          <div style={{ fontFamily: BRAND.sans, fontSize: 14, fontWeight: 500, color: BRAND.text, lineHeight: 1.4 }}>{summary.headline}</div>
          {summary.trainingHighlights?.length > 0 && (
            <div>
              <div style={{ fontFamily: BRAND.sans, fontSize: 9, fontWeight: 500, color: BRAND.green, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 6 }}>Training — working</div>
              {summary.trainingHighlights.map((t, i) => <div key={i} style={{ fontFamily: BRAND.sans, fontSize: 12, color: BRAND.muted, lineHeight: 1.5 }}>• {t}</div>)}
            </div>
          )}
          {summary.trainingConcerns?.length > 0 && (
            <div>
              <div style={{ fontFamily: BRAND.sans, fontSize: 9, fontWeight: 500, color: BRAND.red, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 6 }}>Training — concerns</div>
              {summary.trainingConcerns.map((t, i) => <div key={i} style={{ fontFamily: BRAND.sans, fontSize: 12, color: BRAND.muted, lineHeight: 1.5 }}>• {t}</div>)}
            </div>
          )}
          {summary.nutritionHighlights?.length > 0 && (
            <div>
              <div style={{ fontFamily: BRAND.sans, fontSize: 9, fontWeight: 500, color: BRAND.green, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 6 }}>Nutrition — working</div>
              {summary.nutritionHighlights.map((t, i) => <div key={i} style={{ fontFamily: BRAND.sans, fontSize: 12, color: BRAND.muted, lineHeight: 1.5 }}>• {t}</div>)}
            </div>
          )}
          {summary.nutritionConcerns?.length > 0 && (
            <div>
              <div style={{ fontFamily: BRAND.sans, fontSize: 9, fontWeight: 500, color: BRAND.red, letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 6 }}>Nutrition — concerns</div>
              {summary.nutritionConcerns.map((t, i) => <div key={i} style={{ fontFamily: BRAND.sans, fontSize: 12, color: BRAND.muted, lineHeight: 1.5 }}>• {t}</div>)}
            </div>
          )}
          {summary.recommendation && (
            <div style={{ background: BRAND.blueBg, border: `${BRAND.hairline} solid var(--blue)`, borderRadius: 12, padding: 12 }}>
              <div style={{ fontFamily: BRAND.sans, fontSize: 9, fontWeight: 500, color: "var(--blue)", letterSpacing: "0.1em", textTransform: "uppercase", marginBottom: 4 }}>Recommendation</div>
              <div style={{ fontFamily: BRAND.sans, fontSize: 13, color: BRAND.text, lineHeight: 1.5 }}>{summary.recommendation}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function clampPercent(value, total) {
  const v = Number(value || 0);
  const t = Number(total || 0);
  if (!t) return 0;
  return Math.max(0, Math.min(100, Math.round((v / t) * 100)));
}
function metricDisplay(entry, timed) {
  if (!entry) return "-";
  if (timed) return `${entry.value}s`;
  return `${entry.value}kg${entry.reps ? ` x ${entry.reps}` : ""}`;
}
export function ProgressRing({ label, value, total, unit = "", color = BRAND.green, size = 132 }) {
  const pct = clampPercent(value, total);
  const stroke = 10;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const dash = c * (pct / 100);
  return (
    <div style={{ display: "grid", placeItems: "center", minHeight: size + 56 }}>
      <div style={{ position: "relative", width: size, height: size }}>
        <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
          <circle cx={size / 2} cy={size / 2} r={r} stroke={BRAND.card2} strokeWidth={stroke} fill="transparent" />
          <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="transparent" strokeLinecap="round" strokeDasharray={`${dash} ${c - dash}`} />
        </svg>
        <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center" }}>
          <div>
            <div style={{ fontFamily: BRAND.display, fontSize: 26, fontWeight: 500, color: BRAND.text, letterSpacing: "-0.01em" }}>{value || 0}{unit}</div>
            <div style={{ color: BRAND.dim, fontSize: 10, fontWeight: 500 }}>/{total || 0}{unit}</div>
          </div>
        </div>
      </div>
      <div style={{ marginTop: 10, color: BRAND.muted, fontWeight: 500, fontSize: 11, textTransform: "uppercase", letterSpacing: "0.14em" }}>{label}</div>
      <div style={{ color, fontWeight: 500, fontSize: 13, marginTop: 2 }}>{pct}%</div>
    </div>
  );
}

function computePerformanceMetrics(logs) {
  const wanted = ["Dead Hang", "Plank", "Bench Press", "Squat", "Deadlift"];
  const aliases = {
    "Dead Hang": ["dead hang", "dead hung"], "Plank": ["plank"],
    "Bench Press": ["bench press", "flat barbell bench press", "barbell bench press"],
    "Squat": ["squat", "back squat", "barbell squat"], "Deadlift": ["deadlift", "barbell deadlift"],
  };
  const entries = sessionEntriesV2(logs);
  return wanted.map((name) => {
    const keys = aliases[name];
    const data = entries.filter((e) => keys.includes(e.exercise.toLowerCase()));
    const timed = ["Dead Hang", "Plank"].includes(name);
    const sorted = [...data].sort((a, b) => a.value - b.value);
    const best = sorted[sorted.length - 1];
    const recent = data[data.length - 1];
    const first = data[0];
    const trend = first && recent ? recent.value - first.value : 0;
    return { name, timed, best, recent, trend };
  });
}
export function recentPBsAcrossHistory(logs, limit = 5) {
  const completed = [...(logs?.sessions || [])].filter((s) => s.status === "completed" && s.date).sort((a, b) => a.date.localeCompare(b.date));
  const found = [];
  for (let i = 0; i < completed.length; i++) {
    const before = { ...logs, sessions: completed.slice(0, i) };
    const pbs = detectSessionPBs(completed[i], before);
    pbs.forEach((pb) => { if (!pb.detail.includes("first log")) found.push({ ...pb, date: completed[i].date }); });
  }
  return found.slice(-limit).reverse();
}
function VolumeTrendChart({ volumes, color = BRAND.gold }) {
  const w = 300, h = 84, pad = 8;
  const max = Math.max(1, ...volumes);
  const n = volumes.length;
  const coords = volumes.map((v, i) => {
    const x = pad + (n > 1 ? (i / (n - 1)) * (w - pad * 2) : (w - pad * 2) / 2);
    const y = h - pad - (v / max) * (h - pad * 2);
    return [x, y];
  });
  let path = `M${coords[0][0]},${coords[0][1]}`;
  for (let i = 1; i < coords.length; i++) {
    const [x0, y0] = coords[i - 1];
    const [x1, y1] = coords[i];
    const mx = (x0 + x1) / 2;
    path += ` C${mx.toFixed(1)},${y0.toFixed(1)} ${mx.toFixed(1)},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
  }
  const last = coords[coords.length - 1];
  const areaPath = `${path} L${last[0].toFixed(1)},${h - pad} L${coords[0][0].toFixed(1)},${h - pad} Z`;
  const gradId = "volFillGrad";
  return (
    <svg width="100%" height={h} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" style={{ display: "block", overflow: "visible" }}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1={pad} y1={pad} x2={w - pad} y2={pad} stroke="var(--line-soft)" strokeWidth={1} />
      <line x1={pad} y1={h / 2} x2={w - pad} y2={h / 2} stroke="var(--line-soft)" strokeWidth={1} />
      <line x1={pad} y1={h - pad} x2={w - pad} y2={h - pad} stroke="var(--line-soft)" strokeWidth={1} />
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path d={path} stroke={color} strokeWidth={2.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {coords.map(([x, y], i) => i === coords.length - 1 ? (
        <g key={i}>
          <circle cx={x} cy={y} r={7} fill={color} opacity={0.18} />
          <circle cx={x} cy={y} r={3.5} fill={color} />
        </g>
      ) : <circle key={i} cx={x} cy={y} r={2.5} fill={color} opacity={0.4} />)}
    </svg>
  );
}
export function overallAdherence(program, logs) {
  if (!program?.weeks?.length) return { done: 0, total: 0, pct: 0 };
  let done = 0, total = 0;
  program.weeks.forEach((week) => {
    (week.workouts || []).forEach((wo) => {
      total += 1;
      if (sessionForWorkout(logs, week.id, wo.id)?.status === "completed") done += 1;
    });
  });
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 };
}
function weeklyVolumeTrend(logs, weeksBack = 4) {
  const completed = (logs?.sessions || []).filter((s) => s.status === "completed" && s.date);
  const now = new Date();
  const labels = [];
  for (let i = weeksBack - 1; i >= 0; i--) {
    const d = new Date(now); d.setDate(d.getDate() - i * 7);
    labels.push(isoDate(d));
  }
  const volumes = Array(weeksBack).fill(0);
  completed.forEach((s) => {
    const d = new Date(s.date);
    let idx = -1;
    for (let i = 0; i < labels.length; i++) {
      const end = new Date(labels[i]);
      const start = new Date(end); start.setDate(start.getDate() - 6);
      if (d >= start && d <= end) idx = i;
    }
    if (idx < 0) return;
    idx >= 0 && (volumes[idx] += sessionStatsV2(s).volume);
  });
  return { labels, volumes };
}
export function ProgressTab({ client, updateClient, isCoach, hideTitle = false }) {
  const isMobile = useIsMobile(520);
  const [showProgressReport, setShowProgressReport] = useState(false);
  const [showMeasurements, setShowMeasurements] = useState(false);
  const [showHabits, setShowHabits] = useState(false);
  const logs = client.trainingLogs;
  const volumeTrend = weeklyVolumeTrend(logs, 4);
  const pbs = recentPBsAcrossHistory(logs, 5);
  const volPrev = volumeTrend.volumes[volumeTrend.volumes.length - 2];
  const volNow = volumeTrend.volumes[volumeTrend.volumes.length - 1];
  const volumeDeltaPct = volPrev > 0 ? Math.round(((volNow - volPrev) / volPrev) * 100) : null;
  const measurementEntries = MEASUREMENT_FIELDS.filter(([k]) => client.measurements?.[k]).slice(0, 3);
  const adherence = overallAdherence(client.program, logs);
  const completedSessions = (logs?.sessions || []).filter((s) => s.status === "completed").length;
  const weightPts = weightHistoryFromCheckins(client.checkIns, client.measurementsHistory);
  const weightChange = weightPts.length >= 2 ? Math.round((weightPts[weightPts.length - 1].value - weightPts[0].value) * 10) / 10 : null;
  const strength = computePerformanceMetrics(logs).filter((m) => m.best);

  // Coach "Habits" (Nov 2026): the client's steps / sleep / water, opened
  // from the button next to Measurements and Progress Report.
  if (isCoach && showHabits) {
    return <div style={{ display: "grid", gap: 12 }}>
      <div><BackButton onClick={() => setShowHabits(false)}>‹ Back to progress</BackButton></div>
      <HabitsTab client={client} updateClient={updateClient} isCoach />
    </div>;
  }

  return <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12, maxWidth: "100%", overflowX: "clip" }}>
    {!hideTitle && <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 10, flexWrap: "wrap" }}>
      <div>
        <div style={{ fontFamily: BRAND.sans, fontSize: 9, fontWeight: 400, color: BRAND.muted, letterSpacing: "0.1em", marginBottom: 4 }}>PROGRESS</div>
        <div style={{ fontFamily: BRAND.display, fontSize: isMobile ? 24 : 28, fontWeight: 800, letterSpacing: "-0.5px", color: BRAND.text }}>Progress</div>
      </div>
      {isCoach && (
        <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
          <Button variant="ghost" onClick={() => setShowMeasurements(true)} style={{ flexShrink: 0 }}>Measurements</Button>
          <Button variant="dark" onClick={() => setShowProgressReport(true)} style={{ flexShrink: 0 }}>Progress Report</Button>
          <Button onClick={() => { setShowHabits(true); window.scrollTo(0, 0); }} style={{ flexShrink: 0 }}>Habits</Button>
        </div>
      )}
    </div>}

    {isCoach && (<>
    <HeroCard
      eyebrow="Client progress"
      value={adherence.total ? `${adherence.pct}% adherence` : completedSessions ? `${completedSessions} sessions done` : "Just getting started"}
      support={adherence.total ? `${adherence.done} of ${adherence.total} programmed sessions completed` : completedSessions ? "Every logged session builds the trend below." : "Complete a session or check-in and trends appear here."}
      stats={[
        { label: "Sessions", value: String(completedSessions) },
        { label: "PBs", value: String(pbs.length) },
        { label: "Weight", value: weightPts.length ? `${weightPts[weightPts.length - 1].value}kg` : "—" },
      ]}
    />
    <KpiRow items={[
      { label: "Adherence", value: adherence.total ? `${adherence.pct}%` : "—", delta: adherence.total ? `${adherence.done}/${adherence.total} sessions` : undefined },
      { label: "Volume / wk", value: volNow ? `${Math.round(volNow).toLocaleString()}kg` : "—", delta: volumeDeltaPct != null ? `${volumeDeltaPct >= 0 ? "↑" : "↓"} ${Math.abs(volumeDeltaPct)}% vs last wk` : undefined, deltaTone: volumeDeltaPct != null && volumeDeltaPct < 0 ? "warn" : "good" },
      { label: "Weight change", value: weightChange != null ? `${weightChange > 0 ? "+" : ""}${weightChange}kg` : "—", delta: weightPts.length >= 2 ? `since ${weightPts[0].date}` : undefined },
      { label: "Check-ins", value: String((client.checkIns || []).length) },
    ]} />
    {weightPts.length >= 2 && (
      <SectionCard title="Weight trend" sub={`${weightPts[0].value}kg → ${weightPts[weightPts.length - 1].value}kg across ${weightPts.length} weigh-ins`}>
        <PaceChart values={weightPts.slice(-12).map((p) => p.value)} label="Weight trend" />
      </SectionCard>
    )}
    {strength.length > 0 && (
      <SectionCard title="Strength" sub="Best logged set per anchor lift">
        <div style={{ marginTop: 4 }}>
          {strength.map((m, i) => (
            <ListRow key={m.name} title={m.name} sub={m.trend ? `${m.trend > 0 ? "+" : ""}${Math.round(m.trend * 10) / 10}${m.timed ? "s" : "kg"} since first log` : "First logs in"}
              value={metricDisplay(m.best, m.timed)} last={i === strength.length - 1} />
          ))}
        </div>
      </SectionCard>
    )}
    {pbs.length > 0 && <InsightCard lead="Latest PB:">{pbs[0].name} — {pbs[0].detail}. That is the work showing up.</InsightCard>}
    </>)}

    {isCoach && <AIClientSummaryCard client={client} />}

    <BodyCompositionCard client={client} updateClient={updateClient} isCoach={isCoach} />

    <div>
      <div style={{ fontFamily: BRAND.sans, fontSize: 8, fontWeight: 500, color: BRAND.muted, letterSpacing: "0.14em", textTransform: "uppercase", marginBottom: 7 }}>Personal Records</div>
      <div className="glass" style={{ padding: 14 }}>
        {pbs.length === 0 && <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 13 }}>No PBs yet - complete a few sessions and they'll show up here.</div>}
        {pbs.slice(0, 3).map((pb, i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "8px 0", borderTop: i === 0 ? "none" : `${BRAND.hairline} solid ${BRAND.lineSoft}` }}>
            <span style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 11, color: BRAND.text }}>{pb.name}</span>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ fontFamily: BRAND.sans, fontWeight: 700, fontSize: 12, color: BRAND.gold }}>{pb.detail}</span>
              <span style={{ fontFamily: BRAND.sans, fontWeight: 400, fontSize: 9, color: BRAND.green }}>↑ new</span>
            </div>
          </div>
        ))}
      </div>
    </div>

    {measurementEntries.length > 0 && (
      <div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 7 }}>
          <div style={{ fontFamily: BRAND.sans, fontSize: 8, fontWeight: 500, color: BRAND.muted, letterSpacing: "0.14em", textTransform: "uppercase" }}>Measurements</div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${measurementEntries.length}, minmax(0,1fr))`, gap: 8 }}>
          {measurementEntries.map(([key, label]) => (
            <div key={key} className="glass-soft" style={{ borderRadius: 10, padding: 9, textAlign: "center" }}>
              <div style={{ fontFamily: BRAND.sans, fontWeight: 700, fontSize: 14, color: BRAND.text }}>{client.measurements[key]}</div>
              <div style={{ fontFamily: BRAND.sans, fontWeight: 400, fontSize: 8, color: BRAND.muted, marginTop: 3 }}>{label}</div>
            </div>
          ))}
        </div>
      </div>
    )}

    <div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 7 }}>
        <div style={{ fontFamily: BRAND.sans, fontSize: 8, fontWeight: 500, color: BRAND.muted, letterSpacing: "0.14em", textTransform: "uppercase" }}>Weekly Training Volume</div>
        {volumeDeltaPct != null && (
          <span style={{ fontFamily: BRAND.sans, fontWeight: 700, fontSize: 10, color: volumeDeltaPct >= 0 ? BRAND.green : BRAND.red }}>{volumeDeltaPct >= 0 ? "↑" : "↓"} {Math.abs(volumeDeltaPct)}% vs last week</span>
        )}
      </div>
      <div style={{ background: "color-mix(in srgb, var(--card) 70%, transparent)", backdropFilter: "blur(16px)", border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: 16, padding: "14px 14px 4px" }}>
        <VolumeTrendChart volumes={volumeTrend.volumes} />
        <div style={{ display: "flex", marginTop: 6, paddingBottom: 4 }}>
          {volumeTrend.labels.map((_, i) => (
            <div key={i} style={{ flex: 1, textAlign: i === 0 ? "left" : i === volumeTrend.labels.length - 1 ? "right" : "center", fontFamily: BRAND.sans, fontSize: 9, fontWeight: i === volumeTrend.labels.length - 1 ? 700 : 500, color: i === volumeTrend.labels.length - 1 ? BRAND.gold : BRAND.dim }}>W{i + 1}</div>
          ))}
        </div>
      </div>
    </div>

    {/* AI training insight: coach only (removed from the client app Nov 19 2026). */}
    {isCoach && <AITrainingInsightCard client={client} />}

    {showProgressReport && <ProgressReportBuilder client={client} updateClient={updateClient} onClose={() => setShowProgressReport(false)} />}
    {showMeasurements && <MeasurementsEditor client={client} updateClient={updateClient} onClose={() => setShowMeasurements(false)} />}
  </div>;
}

const PROGRESS_TABS = [["trends", "Trends"], ["photos", "Photos"], ["checkins", "Check-in"], ["habits", "Habits"]];

// Progress options live in a bottom dock replacing the main bottom
// nav (Denis, 2026-12-15: "No home icon, just the four options").
// Portal to <body>: the shell's fx-fade entrance transform would
// otherwise become the fixed dock's containing block and drag it
// with the scroll. Same footprint as ClientBottomNav (64px capsule,
// safe-area) so shell content padding and the check-in flow's pinned
// Next/Send bar (offset 88px, above the dock) keep clearing it.
// Liquid glass capsule (Denis, 2026-12-16) with ONE teal bubble that
// slides between the four options, iPhone-style.
export function ProgressDock({ sub, setSub }) {
  const activeIndex = Math.max(0, PROGRESS_TABS.findIndex(([k]) => k === sub));
  const dock = (
    <nav aria-label="Progress" data-progress-dock="true" style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 90, display: "flex", justifyContent: "center", alignItems: "center", padding: "28px 14px max(12px, env(safe-area-inset-bottom))", background: "linear-gradient(to top, var(--page) 45%, transparent)", pointerEvents: "none", fontFamily: BRAND.sans }}>
      <div className="glass-dock" style={{ position: "relative", flex: 1, maxWidth: 440, height: 64, borderRadius: 999, display: "flex", padding: 5, pointerEvents: "auto", boxSizing: "border-box", "--seg-index": activeIndex, "--seg-count": PROGRESS_TABS.length }}>
        <div aria-hidden="true" data-dock-bubble="true" className="liquid-dock-bubble liquid-teal" />
        {PROGRESS_TABS.map(([k, l]) => {
          const active = sub === k;
          return (
            <button key={k} type="button" onClick={() => setSub(k)} aria-current={active ? "page" : undefined}
              style={{ position: "relative", zIndex: 1, flex: 1, minWidth: 0, border: "none", borderRadius: 999, cursor: "pointer", padding: "0 2px", fontFamily: BRAND.sans, fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", background: "transparent", color: active ? "#FFFFFF" : BRAND.muted, transition: "color .2s ease" }}>
              {l}
            </button>
          );
        })}
      </div>
    </nav>
  );
  if (typeof document === "undefined") return dock;
  return createPortal(dock, document.body);
}

export function ProgressHub({ client, updateClient, isCoach, onBack = null }) {
  const [sub, setSub] = useState("trends");
  const isMobile = useIsMobile(520);
  // Coach keeps the old top pills (ProgressHub is a client screen in
  // practice; coach reaches Progress through the client tab bar).
  if (isCoach) {
    return <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
      <div style={{ display: "flex", gap: 6, overflowX: "auto", minWidth: 0, WebkitOverflowScrolling: "touch", overscrollBehaviorX: "contain", scrollbarWidth: "none", scrollSnapType: "x proximity" }}>{PROGRESS_TABS.map(([k, l]) => <button key={k} onClick={() => setSub(k)} style={{ fontFamily: BRAND.sans, fontSize: 11, fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.14em", whiteSpace: "nowrap", padding: "9px 15px", borderRadius: 999, cursor: "pointer", color: sub === k ? BRAND.btnInk : BRAND.muted, background: sub === k ? BRAND.gold : BRAND.card2, border: `${BRAND.hairline} solid ${sub === k ? "transparent" : BRAND.line}` }}>{l}</button>)}</div>
      {sub === "trends" && <ProgressTab client={client} updateClient={updateClient} isCoach={isCoach} />}
      {sub === "photos" && <TransformPhotos client={client} updateClient={updateClient} isCoach={isCoach} />}
      {sub === "checkins" && <CheckInsTab client={client} updateClient={updateClient} isCoach={isCoach} />}
      {sub === "habits" && <HabitsTab client={client} updateClient={updateClient} isCoach={isCoach} />}
    </div>;
  }
  return <div style={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 14 }}>
    {/* No home icon in the dock, so the way out is a small Back by
        the Progress title; it returns to Home and the main nav. */}
    <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0 }}>
      {onBack && <BackButton onClick={onBack} />}
      <div style={{ minWidth: 0 }}>
        <div style={{ fontFamily: BRAND.sans, fontSize: 9, fontWeight: 400, color: BRAND.muted, letterSpacing: "0.1em", marginBottom: 2 }}>PROGRESS</div>
        <div style={{ fontFamily: BRAND.display, fontSize: isMobile ? 24 : 28, fontWeight: 800, letterSpacing: "-0.5px", color: BRAND.text, lineHeight: 1.1 }}>Progress</div>
      </div>
    </div>
    {sub === "trends" && <ProgressTab client={client} updateClient={updateClient} isCoach={isCoach} hideTitle />}
    {sub === "photos" && <TransformPhotos client={client} updateClient={updateClient} isCoach={isCoach} />}
    {sub === "checkins" && <CheckInsTab client={client} updateClient={updateClient} isCoach={isCoach} />}
    {sub === "habits" && <HabitsTab client={client} updateClient={updateClient} isCoach={isCoach} />}
    <ProgressDock sub={sub} setSub={setSub} />
  </div>;
}
