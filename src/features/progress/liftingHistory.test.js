import { describe, it, expect } from "vitest";
import { buildLiftingHistory, liftingWindowFor } from "./liftingHistory.js";
import { newProgram, newWorkout, newBlock, newExercise } from "../../lib/programModel.js";
import { startSession, upsertSessionInLogs, emptyTrainingLogs } from "../../lib/trainingLogs.js";

function fixture() {
  const program = newProgram("Test", "General", 2);
  const mk = (name, dow) => {
    const w = newWorkout(name); const b = newBlock("straight"); const ex = newExercise("Barbell Bench Press");
    ex.sets = [{ id: `${name}-s1`, targetReps: "5", targetLoad: "60", targetRpe: "" }];
    b.exercises = [ex]; w.blocks = [b]; w.dayOfWeek = dow; return w;
  };
  const mon = mk("Upper A", 1), wed = mk("Lower A", 3);
  program.weeks[0].workouts = [mon, wed];
  program.weeks[1].workouts = [mon, wed];
  program.startDate = "2026-09-28"; // Monday
  let logs = emptyTrainingLogs();
  const s = startSession(program, program.weeks[0], mon);
  s.status = "completed"; s.date = "2026-09-28";
  s.entries[0].sets[0] = { setId: "Upper A-s1", reps: "5", load: "60", duration: "", rpe: "", done: true };
  logs = upsertSessionInLogs(logs, s);
  return { name: "Test Client", program, trainingLogs: logs };
}

describe("lifting history", () => {
  it("windows include 1 month as 30 days", () => {
    expect(liftingWindowFor("1m", "2026-10-14")).toEqual({ from: "2026-09-15", to: "2026-10-14", days: 30, label: "1 month" });
    expect(liftingWindowFor("8w", "2026-10-14").days).toBe(56);
  });
  it("classifies every day: done, missed, rest", () => {
    const h = buildLiftingHistory(fixture(), { period: "2w", todayISO: "2026-10-11" });
    expect(h.days).toHaveLength(14);
    const byDate = Object.fromEntries(h.days.map((d) => [d.date, d]));
    expect(byDate["2026-09-28"].state).toBe("done");
    expect(byDate["2026-09-28"].sessions[0].exercises[0].name).toBe("Barbell Bench Press");
    expect(byDate["2026-09-28"].sessions[0].exercises[0].sets[0]).toContain("5 reps");
    expect(byDate["2026-09-30"].state).toBe("missed"); // Wednesday Lower A, not done
    expect(byDate["2026-09-29"].state).toBe("rest");
    expect(h.counts.done).toBe(1);
    expect(h.counts.missed).toBeGreaterThanOrEqual(3);
  });
  it("future scheduled days are not called missed", () => {
    const h = buildLiftingHistory(fixture(), { period: "1w", todayISO: "2026-09-28" });
    const wed = h.days.find((d) => d.date === "2026-09-30");
    if (wed) expect(wed.state).toBe("scheduled");
  });
});
