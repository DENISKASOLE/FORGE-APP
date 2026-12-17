// Client lifting-history report (Denis, 2026-12-17): the client chooses a
// period and gets a PDF listing EVERY day in it - what they lifted on done
// days, "Missed session" on scheduled days they did not do, rest days
// clearly labelled. Pure functions, generated on device, no storage cost.
import { buildProgramDays } from "../../lib/programModel.js";
import { fmtLoggedSetTotal, sessionStatsV2 } from "../../lib/trainingLogs.js";
import { isTimedExercise } from "../../lib/browser.js";
import { addDaysISO } from "../nutrition-v2/nutritionV2Math.js";

export const LIFTING_PERIODS = [
  { key: "1w", label: "1 week", days: 7 },
  { key: "2w", label: "2 weeks", days: 14 },
  { key: "4w", label: "4 weeks", days: 28 },
  { key: "1m", label: "1 month", days: 30 },
  { key: "6w", label: "6 weeks", days: 42 },
  { key: "8w", label: "8 weeks", days: 56 },
];

export function liftingWindowFor(period, todayISO) {
  const found = LIFTING_PERIODS.find((p) => p.key === period) || LIFTING_PERIODS[2];
  return { from: addDaysISO(todayISO, -(found.days - 1)), to: todayISO, days: found.days, label: found.label };
}

function exercisesFor(session) {
  return (session?.entries || []).map((e) => {
    const name = e.substitutedName || e.name || "Exercise";
    const timed = isTimedExercise(name);
    const sets = (e.sets || [])
      .filter((s) => s.done || s.reps || s.load || s.duration)
      .map((s) => fmtLoggedSetTotal(s, timed, e));
    return { name, sets };
  }).filter((e) => e.sets.length);
}

// Day classification, in priority order:
//   done       - a completed session exists that day (program or extra)
//   missed     - a workout was scheduled, the day has passed, not done
//   in_progress- started but not finished
//   scheduled  - workout still to come (today or future)
//   rest       - inside the program, no workout that day
//   none       - outside the program / no session scheduled
export function buildLiftingHistory(client, { period = "4w", todayISO } = {}) {
  const today = todayISO || new Date().toISOString().slice(0, 10);
  const win = liftingWindowFor(period, today);
  const programDays = buildProgramDays(client?.program, client?.trainingLogs);
  const byDate = new Map(programDays.map((d) => [d.dateISO, d]));
  const completedByDate = new Map();
  const inProgressByDate = new Map();
  (client?.trainingLogs?.sessions || []).forEach((s) => {
    if (!s.date) return;
    if (s.status === "completed") {
      if (!completedByDate.has(s.date)) completedByDate.set(s.date, []);
      completedByDate.get(s.date).push(s);
    } else if (s.status === "in_progress") {
      inProgressByDate.set(s.date, s);
    }
  });

  const days = [];
  for (let date = win.from; date <= win.to; date = addDaysISO(date, 1)) {
    const pd = byDate.get(date);
    const doneSessions = completedByDate.get(date) || [];
    let state, title;
    if (doneSessions.length) { state = "done"; title = doneSessions.map((s) => s.workoutName || "Workout").join(" + "); }
    else if (pd?.workout && date < today) { state = "missed"; title = pd.workout.name || "Workout"; }
    else if (inProgressByDate.has(date) || pd?.state === "in_progress") { state = "in_progress"; title = pd?.workout?.name || inProgressByDate.get(date)?.workoutName || "Workout"; }
    else if (pd?.workout) { state = "scheduled"; title = pd.workout.name || "Workout"; }
    else if (pd) { state = "rest"; title = "Rest day"; }
    else { state = "none"; title = "No session scheduled"; }
    days.push({
      date, state, title,
      note: pd?.note || "",
      sessions: doneSessions.map((s) => ({
        name: s.workoutName || "Workout",
        volume: sessionStatsV2(s).volume,
        exercises: exercisesFor(s),
      })),
    });
  }
  const counts = { done: 0, missed: 0, rest: 0, scheduled: 0, inProgress: 0, none: 0 };
  days.forEach((d) => { counts[d.state === "in_progress" ? "inProgress" : d.state] += 1; });
  return { ...win, period, clientName: client?.name || "", generatedAt: today, days, counts };
}
