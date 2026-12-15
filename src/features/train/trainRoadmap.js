// Pure presentation helpers for the Train roadmap (Denis, 2026-12-15).
// No data-model changes: everything here derives from the existing
// program/session JSON. Tracking-field choices and comments, when the
// client sets them, live as optional keys on the session entry - old
// sessions simply don't have them and fall back to the defaults below.
import { estimateOneRepMax, fmtLoad } from "../../lib/trainingLogs.js";
import { isTimedExercise } from "../../lib/browser.js";

// "3 sets · 60kg · 12, 10, 12 reps" - the whole job in one line.
export function prescriptionLine(ex = {}) {
  const sets = ex.sets || [];
  if (!sets.length) return "";
  const timed = isTimedExercise(ex.name);
  const parts = [`${sets.length} set${sets.length === 1 ? "" : "s"}`];
  const loads = sets.map((s) => fmtLoad(s.targetLoad, ex.loadType)).filter(Boolean);
  const uniqLoads = [...new Set(loads)];
  if (uniqLoads.length === 1) parts.push(uniqLoads[0]);
  else if (uniqLoads.length > 1) parts.push(loads.join(", "));
  const reps = sets.map((s) => s.targetReps || "?");
  if (reps.some((r) => r !== "?")) parts.push(timed || reps.some((r) => /[a-z]/i.test(r)) ? reps.join(", ") : `${reps.join(", ")} reps`);
  if (ex.rest) parts.push(`rest ${ex.rest}`);
  return parts.join(" · ");
}


// Coloured prescription metrics for the Fuel-style meta line:
// sets in deep teal, load in ink, reps in blue, rest in amber - the
// training equivalent of Fuel's protein/carbs/fat colours.
export function prescriptionParts(ex = {}) {
  const sets = ex.sets || [];
  if (!sets.length) return [];
  const timed = isTimedExercise(ex.name);
  const parts = [{ text: `${sets.length} set${sets.length === 1 ? "" : "s"}`, tone: "sets" }];
  const loads = sets.map((s) => fmtLoad(s.targetLoad, ex.loadType)).filter(Boolean);
  const uniqLoads = [...new Set(loads)];
  if (uniqLoads.length === 1) parts.push({ text: uniqLoads[0], tone: "load" });
  else if (uniqLoads.length > 1) parts.push({ text: loads.join(", "), tone: "load" });
  const reps = sets.map((s) => s.targetReps || "?");
  if (reps.some((r) => r !== "?")) {
    parts.push({ text: timed || reps.some((r) => /[a-z]/i.test(r)) ? reps.join(", ") : `${reps.join(", ")} reps`, tone: "reps" });
  }
  const rpes = [...new Set(sets.map((s) => s.targetRpe).filter(Boolean))];
  if (rpes.length === 1) parts.push({ text: `RPE ${rpes[0]}`, tone: "rest" });
  if (ex.rest) parts.push({ text: `rest ${ex.rest}`, tone: "rest" });
  return parts;
}

// Roadmap sections (Denis, 2026-12-15): a workout reads Warm-up ->
// Main -> Finisher (or the coach-named final block). Supersets and
// circuits are GROUPS INSIDE Main, never a section of their own, so
// legacy programs (straight, circuit, straight) show one Main pill
// with a Circuit sub-label instead of Circuit replacing Main. A
// circuit the coach named Finisher/Core/Stretch/Warm-up is that final
// (or opening) section, with the circuit as its group label. No data
// migration: this is display-layer only.
const PHASE_NAME = /^(warm[\s-]?up|finisher|core|stretch|cool[\s-]?down|conditioning)$/i;
export function roadmapBlockInfo(block) {
  if (!block) return { section: "Main", group: null };
  const name = String(block.name || "").trim();
  if (block.type === "superset") return { section: "Main", group: name || "Superset" };
  if (block.type === "circuit") {
    const circuit = `Circuit${block.rounds ? ` x${block.rounds}` : ""}`;
    if (name && PHASE_NAME.test(name)) return { section: name, group: circuit };
    return { section: "Main", group: name || circuit };
  }
  return { section: name || "Main", group: null };
}
export function blockSectionLabel(block) {
  return roadmapBlockInfo(block).section;
}
// Merge consecutive items sharing a section into one roadmap section,
// so Main is labelled once however many blocks it spans.
export function mergeRoadmapSections(items) {
  const sections = [];
  for (const item of items || []) {
    const last = sections[sections.length - 1];
    if (last && last.label === item.section) last.items.push(item);
    else sections.push({ label: item.section, items: [item] });
  }
  return sections;
}

export function entryDone(entry) {
  const sets = entry?.sets || [];
  return sets.length > 0 && sets.every((s) => s.done);
}
export function stepEntries(step) {
  return step?.type === "superset" ? step.entries : step?.entry ? [step.entry] : [];
}
export function stepDone(step) {
  const entries = stepEntries(step);
  return entries.length > 0 && entries.every(entryDone);
}
// First step that still has work - where the roadmap opens.
export function firstOpenStep(steps) {
  const i = (steps || []).findIndex((s) => !stepDone(s));
  return i === -1 ? Math.max(0, (steps || []).length - 1) : i;
}

// Logged sets as one quiet line for a collapsed finished exercise.
export function loggedLine(entry) {
  const timed = isTimedExercise(entry?.substitutedName || entry?.name);
  return (entry?.sets || [])
    .filter((s) => s.done || s.reps || s.load || s.duration)
    .map((s) => (timed || s.duration ? (s.duration || s.reps || "-") : s.load ? `${s.load} x ${s.reps || "-"}` : `${s.reps || "-"} reps`))
    .join(" · ");
}

// Plate math for a barbell load: plates per side on a 20kg bar.
const PLATES = [25, 20, 15, 10, 5, 2.5, 1.25];
export function plateMath(load, barKg = 20) {
  const total = parseFloat(load);
  if (!Number.isFinite(total) || total <= barKg) return null;
  let perSide = (total - barKg) / 2;
  const plates = [];
  for (const p of PLATES) {
    while (perSide >= p - 1e-9) { plates.push(p); perSide = Math.round((perSide - p) * 100) / 100; }
  }
  if (perSide > 0.01) return null; // not loadable with standard plates
  return plates;
}
export function plateMathLine(load) {
  const plates = plateMath(load);
  if (!plates?.length) return "";
  return `Plates per side: ${plates.join(" + ")} (20kg bar)`;
}

// Tracking fields (HubFit copy): the client picks up to 4 columns.
// weight/reps/time/RPE map onto fields the engine already logs;
// distance/calories are stored as optional keys on the set JSON.
export const TRACKING_FIELDS = [
  { key: "weight", label: "Weight", setKey: "load" },
  { key: "reps", label: "Reps", setKey: "reps" },
  { key: "time", label: "Time", setKey: "duration" },
  { key: "distance", label: "Distance", setKey: "distance" },
  { key: "rpe", label: "RPE", setKey: "rpe" },
  { key: "calories", label: "Calories", setKey: "calories" },
];
export function defaultTrackingFields(entry) {
  const timed = isTimedExercise(entry?.substitutedName || entry?.name);
  return timed ? ["weight", "time", "rpe"] : ["weight", "reps", "rpe"];
}
export function trackingFieldsFor(entry) {
  const chosen = (entry?.trackingFields || []).filter((k) => TRACKING_FIELDS.some((f) => f.key === k));
  return chosen.length ? chosen.slice(0, 4) : defaultTrackingFields(entry);
}

// Finish summary: totals + per-exercise hairline table rows.
// Only sets that were actually logged count, matching sessionStatsV2.
export function sessionSummary(session) {
  let totalSets = 0, totalVolume = 0, totalReps = 0;
  const exercises = [];
  for (const e of session?.entries || []) {
    const name = e.substitutedName || e.name;
    const timed = isTimedExercise(name);
    const rows = [];
    let subtotal = 0;
    (e.sets || []).forEach((s, i) => {
      if (!(s.done || s.reps || s.load || s.duration)) return;
      const load = parseFloat(s.load) || 0;
      const reps = parseFloat(s.reps) || 0;
      const vol = Math.round(load * reps);
      subtotal += vol;
      totalSets += 1;
      totalVolume += vol;
      totalReps += reps;
      const oneRm = timed ? null : estimateOneRepMax(load, reps);
      rows.push({
        set: i + 1,
        weight: s.duration ? s.duration : load ? `${s.load} kg` : "-",
        reps: timed || s.duration ? "-" : s.reps || "-",
        oneRm: oneRm ? Math.round(oneRm) : "-",
        vol: vol || "-",
        rpe: s.rpe || "",
      });
    });
    if (rows.length) exercises.push({ id: e.id, name, timed, rows, subtotal, comment: e.comment || "" });
  }
  return { totalSets, totalVolume: Math.round(totalVolume), totalReps: Math.round(totalReps), exercises };
}

export function summaryShareText(session, summary) {
  const lines = [
    `${session?.workoutName || "Workout"}${session?.date ? ` · ${session.date}` : ""}`,
    `${summary.totalSets} sets · ${summary.totalVolume.toLocaleString()} kg volume · ${summary.totalReps} reps`,
    ...summary.exercises.map((ex) => `${ex.name}: ${ex.rows.map((r) => (ex.timed ? r.weight : `${r.weight} x ${r.reps}`)).join(", ")}`),
  ];
  return lines.join("\n");
}

// Training screens (preview, logger, finish, report) hide the client
// bottom nav; the Train days home keeps it.
export function isTrainImmersive(live, openKey) { return !!(live || openKey); }
