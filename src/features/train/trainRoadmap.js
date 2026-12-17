// Pure presentation helpers for the Train roadmap (Denis, 2026-12-15).
// No data-model changes: everything here derives from the existing
// program/session JSON. Tracking-field choices and comments, when the
// client sets them, live as optional keys on the session entry - old
// sessions simply don't have them and fall back to the defaults below.
import { estimateOneRepMax, fmtLoad } from "../../lib/trainingLogs.js";
import { isTimedExercise } from "../../lib/browser.js";
import { totalLoadKg, fmtKg } from "../../lib/loadType.js";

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


// Preview-row prescription, right side (Denis, 2026-12-16):
// "3 × 12, 12, 12" from the program; reps unknown -> "3 sets".
export function previewTarget(ex = {}) {
  const sets = ex.sets || [];
  if (!sets.length) return "";
  const reps = sets.map((s) => String(s.targetReps || "").trim());
  if (reps.some(Boolean)) return `${sets.length} × ${reps.map((r) => r || "?").join(", ")}`;
  return `${sets.length} set${sets.length === 1 ? "" : "s"}`;
}
// Logger target line (Denis, 2026-12-16): "Target 3 sets x 12, 12, 12
// reps". Falls back to the entry's set count for ad-hoc exercises.
export function targetLine(ex = {}, fallbackSets = 0) {
  const sets = ex.sets?.length ? ex.sets : Array.from({ length: fallbackSets }, () => ({}));
  if (!sets.length) return "";
  const timed = isTimedExercise(ex.name);
  const head = `Target ${sets.length} set${sets.length === 1 ? "" : "s"}`;
  const reps = sets.map((s) => String(s.targetReps || "").trim());
  if (!reps.some(Boolean)) return head;
  const list = reps.map((r) => r || "?").join(", ");
  return timed || reps.some((r) => /[a-z]/i.test(r)) ? `${head} x ${list}` : `${head} x ${list} reps`;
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
//
// Real legacy data (Denis's FUNCTIONAL, live PR #127) does not always
// carry the group in block.type: the blocks read
//   { type: "straight", name: "Main" },
//   { type: "straight", name: "Circuit x3" },
//   { type: "straight", name: "Main" }
// i.e. the coach named the sections by hand and the circuit was never
// typed as one. Keying only off type turned "Circuit x3" into a
// section of its own, splitting Main into Main / Circuit x3 / Main.
// So a group-sounding NAME is a group whatever the type says, type
// matching is case-insensitive, and "Main" never doubles as a group.
const PHASES = {
  "warm up": "Warm-up", "warm-up": "Warm-up", warmup: "Warm-up",
  main: "Main", finisher: "Finisher", core: "Core", stretch: "Stretch",
  "cool down": "Cool-down", "cool-down": "Cool-down", cooldown: "Cool-down",
  conditioning: "Conditioning",
  // Forge Method sections (2026-12-17) read as themselves client-side.
  prepare: "Prepare", primer: "Primer", power: "Power", strength: "Strength",
  "athletic circuit": "Athletic Circuit",
};
function canonicalPhase(name) {
  return PHASES[String(name || "").trim().toLowerCase().replace(/\s+/g, " ")] || null;
}
function circuitLabel(rounds) {
  const n = Number(rounds);
  return `Circuit${Number.isFinite(n) && n > 1 ? ` x${n}` : ""}`;
}
// "Circuit x3" / "Circuit × 3" / "Circuit (3 rounds)" / "3-round
// circuit" -> "Circuit x3"; a bare "Circuit" takes the block's rounds.
function circuitNameLabel(name, rounds) {
  const text = String(name || "").trim();
  const m = text.match(/^circuit(?:\s*(?:x|×)?\s*(\d+))?(?:\s*\(?\s*(\d+)\s*rounds?\)?)?$/i)
    || text.match(/^(\d+)[\s-]*rounds?\s+circuit$/i);
  if (!m) return null;
  return circuitLabel(m[1] || m[2] || rounds);
}
function supersetNameLabel(name) {
  const text = String(name || "").trim();
  return /superset$/i.test(text) || /^superset\b/i.test(text) ? text : null;
}
// A phase word carrying its group: "Finisher Circuit x2",
// "Core Superset" -> that phase section, group inside it.
function phaseGroupName(name, rounds) {
  const m = String(name || "").trim().match(/^(warm[\s-]?up|finisher|core|stretch|cool[\s-]?down|conditioning|main)\s+(.+)$/i);
  if (!m) return null;
  const group = circuitNameLabel(m[2], rounds) || supersetNameLabel(m[2]);
  return group ? { section: canonicalPhase(m[1]), group } : null;
}
export function roadmapBlockInfo(block) {
  if (!block) return { section: "Main", group: null };
  const name = String(block.name || "").trim().replace(/\s+/g, " ");
  const type = String(block.type || "").trim().toLowerCase();
  const phase = canonicalPhase(name);
  if (type === "superset") {
    if (phase === "Main") return { section: "Main", group: "Superset" };
    return { section: "Main", group: name || "Superset" };
  }
  if (type === "circuit") {
    const circuit = circuitNameLabel(name, block.rounds) || circuitLabel(block.rounds);
    if (phase && phase !== "Main") return { section: phase, group: circuit };
    if (phase === "Main" || circuitNameLabel(name, block.rounds)) return { section: "Main", group: circuit };
    const phased = phaseGroupName(name, block.rounds);
    if (phased) return phased;
    return { section: "Main", group: name || circuit };
  }
  // Straight (or untyped/legacy) blocks: the name may still be a
  // group the coach typed by hand - that group lives inside Main.
  const phased = phaseGroupName(name, block.rounds);
  if (phased) return phased;
  const group = circuitNameLabel(name, block.rounds) || supersetNameLabel(name);
  if (group) return { section: "Main", group };
  if (phase) return { section: phase, group: null };
  return { section: name || "Main", group: null };
}
export function blockSectionLabel(block) {
  return roadmapBlockInfo(block).section;
}
// Merge consecutive items sharing a section into one roadmap section,
// so Main is labelled once however many blocks it spans. Items whose
// section is itself a group label ("Circuit x3", "Superset") are
// folded into Main as a group first, so even a pre-computed
// Main / Circuit x3 / Main sequence comes back as one Main section
// with the circuit inside it.
export function mergeRoadmapSections(items) {
  const sections = [];
  for (const raw of items || []) {
    let { section, group } = raw || {};
    section = String(section || "Main").trim().replace(/\s+/g, " ");
    const groupSection = circuitNameLabel(section) || supersetNameLabel(section);
    if (groupSection) {
      group = group || groupSection;
      section = "Main";
    } else {
      section = canonicalPhase(section) || section;
    }
    if (group && String(group).trim().toLowerCase() === section.toLowerCase()) group = null;
    const item = { ...raw, section, group: group || null };
    const last = sections[sections.length - 1];
    if (last && last.label.toLowerCase() === section.toLowerCase()) last.items.push(item);
    else sections.push({ label: section, items: [item] });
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

// Small-row meta (Denis, 2026-12-16): in the logger the small rows
// say the job in small grey letters. Upcoming rows show what the
// coach prescribed ("3 x 12 · 60kg", "3 x 40s", "3 x 250m",
// "3 x 12 · BW"); rows already done above on the roadmap show what
// was actually done ("12kg x 3 · 12kg x 4"); a partly-done row shows
// the actual sets plus what is still prescribed. Preview rows stay
// name-only - this meta is logger-only.
function cleanTarget(value, timed) {
  const text = String(value || "").trim();
  if (!text) return "";
  // Bare number on a timed exercise is seconds: Plank "40" -> "40s".
  if (timed && /^\d+(?:\.\d+)?$/.test(text)) return `${text}s`;
  return text;
}
function prescribedMeta(entry, ex) {
  const sets = ex?.sets?.length ? ex.sets : entry?.sets || [];
  if (!sets.length) return "";
  const timed = isTimedExercise(entry?.substitutedName || entry?.name || ex?.name);
  const targets = sets.map((s) => cleanTarget(s.targetReps, timed));
  const uniqTargets = [...new Set(targets.filter(Boolean))];
  let head;
  if (uniqTargets.length === 1 && targets.every(Boolean)) head = `${sets.length} x ${uniqTargets[0]}`;
  else if (uniqTargets.length > 1) head = targets.map((t) => t || "?").join("/");
  else head = `${sets.length} set${sets.length === 1 ? "" : "s"}`;
  const parts = [head];
  const loads = sets.map((s) => fmtLoad(s.targetLoad, ex?.loadType)).filter(Boolean);
  const uniqLoads = [...new Set(loads)];
  if (uniqLoads.length === 1) parts.push(uniqLoads[0]);
  else if (uniqLoads.length > 1) {
    // Ramp loads read as one list: 60/75/82.5kg (kg suffix once).
    const raw = sets.map((s) => s.targetLoad).filter(Boolean);
    parts.push(ex?.loadType && ex.loadType !== "kg" ? loads.join("/") : `${raw.join("/")}kg`);
  }
  const rpes = [...new Set(sets.map((s) => s.targetRpe).filter(Boolean))];
  if (rpes.length === 1 && ex?.loadType !== "RPE") parts.push(`RPE ${rpes[0]}`);
  return parts.join(" · ");
}
function actualSetText(set, entry, ex) {
  const timed = isTimedExercise(entry?.substitutedName || entry?.name);
  const duration = cleanTarget(set.duration, true);
  if (set.distance) {
    const dist = /[a-z]/i.test(String(set.distance)) ? String(set.distance).trim() : `${set.distance}m`;
    return duration ? `${dist} · ${duration}` : dist;
  }
  if (timed || duration) return duration || cleanTarget(set.reps, true) || "-";
  const reps = String(set.reps || "").trim() || "-";
  // Done rows show the real total, converting the one-side entry.
  if (set.load) return ex?.loadType === "BW" ? `BW +${set.load}kg x ${reps}` : `${fmtKg(totalLoadKg(set.load, entry))} x ${reps}`;
  if (ex?.loadType === "BW") return `BW x ${reps}`;
  return `${reps} reps`;
}
export function smallRowMeta(entry, ex = {}) {
  const sets = entry?.sets || [];
  const logged = sets.filter((s) => s.done && (s.reps || s.load || s.duration || s.distance));
  if (!logged.length) return prescribedMeta(entry, ex);
  const actual = logged.map((s) => actualSetText(s, entry, ex)).join(" · ");
  const remaining = sets.filter((s) => !s.done).length;
  if (!remaining) return actual;
  // Partly done: actual sets, then the prescribed remainder.
  const timed = isTimedExercise(entry?.substitutedName || entry?.name);
  const nextTargets = (ex?.sets || []).slice(sets.length - remaining).map((s) => cleanTarget(s.targetReps, timed)).filter(Boolean);
  const uniqNext = [...new Set(nextTargets)];
  return uniqNext.length === 1
    ? `${actual} · +${remaining} x ${uniqNext[0]}`
    : `${actual} · ${remaining} left`;
}

// Logged sets as one quiet line for a collapsed finished exercise.
export function loggedLine(entry, ex = {}) {
  return (entry?.sets || [])
    .filter((s) => s.done || s.reps || s.load || s.duration || s.distance)
    .map((s) => actualSetText(s, entry, ex))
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
export function plateMathLine(load, barKg = 20) {
  const plates = plateMath(load, barKg);
  if (!plates?.length) return "";
  return `Plates per side: ${plates.join(" + ")} (${barKg}kg bar)`;
}
// Plates for an entered one-side barbell value: the entered number IS
// the plates on one side, so break that down directly.
export function platesForSide(enteredSide) {
  let perSide = parseFloat(enteredSide) || 0;
  if (perSide <= 0) return null;
  const plates = [];
  for (const p of PLATES) {
    while (perSide >= p - 1e-9) { plates.push(p); perSide = Math.round((perSide - p) * 100) / 100; }
  }
  return perSide > 0.01 ? null : plates;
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
      // Real total: entered one-side value converted (pair/barbell).
      const load = totalLoadKg(s.load, e);
      const reps = parseFloat(s.reps) || 0;
      const vol = Math.round(load * reps);
      subtotal += vol;
      totalSets += 1;
      totalVolume += vol;
      totalReps += reps;
      const oneRm = timed ? null : estimateOneRepMax(load, reps);
      rows.push({
        set: i + 1,
        weight: s.duration ? s.duration : load ? `${fmtKg(load).replace("kg", " kg")}` : "-",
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

// Denis 2026-12-17: an open RPE picker must never persist. Tapping
// anywhere outside the picker (and outside an RPE toggle, whose own
// click opens/closes/switches it) dismisses it; scrolling does too.
export function rpePickerDismissedBy(target) {
  if (!target || typeof target.closest !== "function") return true;
  return !target.closest("[data-rpe-picker]") && !target.closest("[data-rpe-toggle]");
}
