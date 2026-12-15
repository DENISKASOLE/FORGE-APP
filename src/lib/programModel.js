import { uid } from "./uid.js";
import { isoDate, startOfWeek, addDays } from "./dateUtils.js";
import { sessionForWorkout } from "./trainingLogs.js";

export function newSet() { return { id: uid(), targetReps: "", targetLoad: "", targetRpe: "" }; }
export function newExercise(name = "") {
  return { id: uid(), name, loadType: "kg", tempo: "", rest: "", note: "", videoUrl: "", sets: [newSet(), newSet(), newSet()] };
}
export function newBlock(type = "straight", name = "") { return { id: uid(), type, name, rounds: type === "circuit" ? 3 : 1, exercises: [] }; }
export function newWorkout(name = "Workout") { return { id: uid(), name, note: "", blocks: [], dayOfWeek: null }; }
export function newProgWeek(n = 1) { return { id: uid(), weekNum: n, label: "", focus: "", targetRpe: "", workouts: [], restDays: {} }; }
export function newProgram(name = "New Program", goal = "General Fitness", weeksCount = 4) {
  return { version: 2, id: uid(), name, goal, startDate: isoDate(), weeks: Array.from({ length: weeksCount }, (_, i) => newProgWeek(i + 1)) };
}
export function cloneWithNewIds(node) {
  if (Array.isArray(node)) return node.map(cloneWithNewIds);
  if (node && typeof node === "object") {
    const out = {};
    for (const k of Object.keys(node)) out[k] = cloneWithNewIds(node[k]);
    if (out.id) out.id = uid();
    return out;
  }
  return node;
}
// ---------- Program calendar: day allocation + rest days ----------
// A program day is derived from the program's start date, so the calendar and
// the adherence numbers always agree. Any day without a workout is a rest day.
export const DOW_LETTER = ["M", "T", "W", "T", "F", "S", "S"];
export const DOW_LABEL = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export function programStart(program) {
  const raw = program?.startDate;
  const d = raw ? new Date(`${raw}T00:00:00`) : new Date();
  const valid = isNaN(d.getTime()) ? new Date() : d;
  return startOfWeek(valid);
}
export function dayDate(program, weekNum, dow) {
  return addDays(programStart(program), (weekNum - 1) * 7 + (dow - 1));
}
export function restNoteFor(week, dow) { return week?.restDays?.[dow] || ""; }
// Programs built before day allocation existed have no dayOfWeek on their workouts.
// Rather than have those weeks render as seven rest days, lay the workouts out
// Mon, Tue, Wed... in order. Nothing disappears, and the coach can move them after.
export function weekDayMap(week) {
  const map = {};
  const spare = [];
  (week?.workouts || []).forEach((w) => {
    const dow = Number(w.dayOfWeek);
    if (dow >= 1 && dow <= 7 && !map[dow]) map[dow] = w;
    else spare.push(w);
  });
  let cursor = 1;
  spare.forEach((w) => {
    while (cursor <= 7 && map[cursor]) cursor += 1;
    if (cursor <= 7) map[cursor] = w;
  });
  return map;
}
export function workoutForDay(week, dow) { return weekDayMap(week)[dow] || null; }
export function unassignedWorkouts(week) { return (week?.workouts || []).filter((w) => !w.dayOfWeek); }
// Writes the implied layout back onto the workouts, so what the builder shows is
// exactly what gets saved.
export function normalizeProgramDays(program) {
  if (!program?.weeks) return program;
  return {
    ...program,
    startDate: program.startDate || isoDate(),
    weeks: program.weeks.map((week) => {
      const map = weekDayMap(week);
      const dowOf = {};
      Object.entries(map).forEach(([dow, w]) => { dowOf[w.id] = Number(dow); });
      return {
        ...week,
        restDays: week.restDays || {},
        workouts: (week.workouts || []).map((w) => ({ ...w, dayOfWeek: dowOf[w.id] ?? null })),
      };
    }),
  };
}
export function buildProgramDays(program, logs) {
  if (!program?.weeks?.length) return [];
  const todayISO = isoDate(new Date());
  const out = [];
  program.weeks.forEach((week) => {
    for (let dow = 1; dow <= 7; dow++) {
      const date = dayDate(program, week.weekNum, dow);
      const dateISO = isoDate(date);
      const workout = workoutForDay(week, dow);
      const session = workout ? sessionForWorkout(logs, week.id, workout.id) : null;
      let state;
      if (!workout) state = "rest";
      else if (session?.status === "completed") state = "completed";
      else if (dateISO === todayISO) state = "today";
      else if (session?.status === "in_progress") state = "in_progress";
      else if (dateISO < todayISO) state = "missed";
      else state = "scheduled";
      out.push({
        key: `${week.id}_${dow}`, week, weekNum: week.weekNum, dow,
        date, dateISO, workout, session,
        isRest: !workout, note: restNoteFor(week, dow), state,
      });
    }
  });
  return out;
}
// Loading a template or an AI draft over an existing program used to wholesale
// replace it - the old weeks' ids vanished, so trainingLogs sessions keyed to
// them (sessionForWorkout looks up by week.id/workout.id) could never resolve
// again even though the log rows themselves were untouched. This keeps weeks
// 1..(startWeek-1) from the program already in place - unchanged ids, so their
// logged sessions keep showing - and splices the incoming weeks in after them,
// renumbered to continue the sequence. startDate is deliberately kept from the
// existing program so the preserved weeks' calendar dates don't shift.
export function spliceProgramFromWeek(existingProgram, incomingProgram, startWeek) {
  const keepCount = Math.max(0, Math.min(startWeek - 1, existingProgram?.weeks?.length || 0));
  const keptWeeks = (existingProgram?.weeks || []).slice(0, keepCount);
  const newWeeks = (incomingProgram?.weeks || []).map((w, i) => ({ ...w, weekNum: keepCount + i + 1 }));
  const weeks = [...keptWeeks, ...newWeeks];
  return normalizeProgramDays({
    ...incomingProgram,
    startDate: existingProgram?.startDate || incomingProgram?.startDate || isoDate(),
    weeks: weeks.length ? weeks : [newProgWeek(1)],
  });
}
export function currentProgramWeek(program) {
  if (!program?.weeks?.length) return 1;
  const diff = Math.floor((new Date(`${isoDate(new Date())}T00:00:00`) - new Date(`${isoDate(programStart(program))}T00:00:00`)) / 86400000);
  return Math.min(Math.max(1, Math.floor(diff / 7) + 1), program.weeks.length);
}
// Where today sits against the whole program. Train home needs this because
// "no workout today" can mean three different things: the block has not
// started, today is a rest day inside it, or the final week is already over.
export function programTiming(program, today = new Date()) {
  if (!program?.weeks?.length) return { phase: "none", startDate: null, endDate: null };
  const startDate = programStart(program);
  const endDate = addDays(startDate, program.weeks.length * 7 - 1);
  const todayISO = isoDate(today);
  const phase = todayISO < isoDate(startDate) ? "upcoming" : todayISO > isoDate(endDate) ? "ended" : "active";
  return { phase, startDate, endDate };
}
// A copied program can keep the previous client's possessive name
// ("UDIT's Program" assigned to DENIS). Custom program names are the coach's
// choice and stay untouched; only a possessive name belonging to somebody
// else is rewritten for the client who actually owns this copy.
export function programNameForClient(programName, clientName) {
  const name = String(programName || "").trim();
  const client = String(clientName || "").trim();
  if (!client) return name;
  const fallback = `${client}'s Program`;
  if (!name) return fallback;
  const possessive = name.match(/^(.+?)['’]s Program$/i);
  if (!possessive) return name;
  const owner = possessive[1].trim().toLowerCase();
  const firstName = client.split(/\s+/)[0].toLowerCase();
  return owner === client.toLowerCase() || owner === firstName ? name : fallback;
}
export function programDisplayName(program, clientName) {
  return programNameForClient(program?.name, clientName);
}
export function exerciseCountOf(workout) {
  return (workout?.blocks || []).reduce((n, b) => n + (b.exercises?.length || 0), 0);
}
export function findPrescribedExercise(workout, entry) {
  for (const b of workout?.blocks || []) {
    for (const ex of b.exercises || []) {
      if (ex.id === entry.exerciseId) return ex;
    }
  }
  return null;
}

// ---------- AI coach assistant: shape untrusted model output into a real program ----------
// The model never writes to the database directly - it only produces plain JSON that
// gets hydrated here (real ids, valid enums, no missing fields) and handed to
// ProgramBuilder for the coach to review and explicitly Save, same as manual editing.
const LOAD_TYPES = ["kg", "%1RM", "RPE", "BW"];
const BLOCK_TYPES = ["straight", "superset", "circuit"];
export function hydrateAIProgram(raw) {
  const weeks = (raw?.weeks || []).map((w, wi) => ({
    id: uid(),
    weekNum: Number(w?.weekNum) || wi + 1,
    label: w?.label || "",
    focus: w?.focus || "",
    targetRpe: w?.targetRpe || "",
    restDays: {},
    workouts: (w?.workouts || []).map((wo) => ({
      id: uid(),
      name: wo?.name || "Workout",
      note: wo?.note || "",
      dayOfWeek: Number(wo?.dayOfWeek) >= 1 && Number(wo?.dayOfWeek) <= 7 ? Number(wo.dayOfWeek) : null,
      blocks: (wo?.blocks || []).map((b) => ({
        id: uid(),
        type: BLOCK_TYPES.includes(b?.type) ? b.type : "straight",
        name: typeof b?.name === "string" ? b.name.slice(0, 40) : "",
        rounds: Number(b?.rounds) || (b?.type === "circuit" ? 3 : 1),
        exercises: (b?.exercises || []).map((ex) => ({
          id: uid(),
          name: ex?.name || "",
          loadType: LOAD_TYPES.includes(ex?.loadType) ? ex.loadType : "kg",
          tempo: ex?.tempo || "",
          rest: ex?.rest || "",
          note: ex?.note || "",
          videoUrl: "",
          sets: (ex?.sets?.length ? ex.sets : [{}]).map((s) => ({
            id: uid(),
            targetReps: s?.targetReps || "",
            targetLoad: s?.targetLoad || "",
            targetRpe: s?.targetRpe || "",
          })),
        })),
      })),
    })),
  }));
  return normalizeProgramDays({
    version: 2,
    id: uid(),
    name: raw?.name || "AI-Generated Program",
    goal: raw?.goal || "",
    startDate: isoDate(),
    weeks: weeks.length ? weeks : [newProgWeek(1)],
  });
}
// Compact text view of a program for feeding back to the model as context -
// exercise names only (not sets/reps/tempo), so an edit-suggestion request
// stays small and the model reasons over names it can reference exactly.
export function summarizeProgramForAI(program) {
  if (!program?.weeks?.length) return "No program exists yet for this client.";
  const lines = [];
  program.weeks.forEach((w) => {
    lines.push(`Week ${w.weekNum}${w.label ? ` (${w.label})` : ""}${w.focus ? ` - focus: ${w.focus}` : ""}:`);
    (w.workouts || []).forEach((wo) => {
      const exNames = (wo.blocks || []).flatMap((b) => (b.exercises || []).map((e) => e.name)).filter(Boolean);
      lines.push(`  ${wo.name}: ${exNames.join(", ") || "no exercises"}`);
    });
  });
  return lines.join("\n");
}
