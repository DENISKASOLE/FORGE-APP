import { describe, it, expect } from "vitest";
import { detectWeightMode, weightModeFor, totalLoadKg, totalLoadLabel } from "./loadType.js";
import { sessionStatsV2, fmtLoggedSetTotal, fmtHistoryDate, lastNSessionsFor } from "./trainingLogs.js";

describe("one-side weight logging (Denis, 2026-12-16)", () => {
  it("auto-detects pair / barbell / single from clear names", () => {
    expect(detectWeightMode("DB Reverse Lunges")).toBe("pair");
    expect(detectWeightMode("Incline Dumbbell Press")).toBe("pair");
    expect(detectWeightMode("Barbell Bench Press")).toBe("barbell");
    expect(detectWeightMode("BB Row")).toBe("barbell");
    expect(detectWeightMode("Leg Extension")).toBe("single");
    expect(detectWeightMode("Single-Arm DB Row")).toBe("single");
    expect(detectWeightMode("Bench Press")).toBe("single");
  });
  it("explicit entry override wins over the name", () => {
    expect(weightModeFor({ name: "DB Press", weightMode: "single" })).toBe("single");
    expect(weightModeFor({ name: "Leg Press", weightMode: "pair" })).toBe("pair");
  });
  it("converts entered one-side values to real totals", () => {
    expect(totalLoadKg("20", "DB Press")).toBe(40);
    expect(totalLoadKg("20", "Barbell Squat")).toBe(60); // 20 bar + 2x20
    expect(totalLoadKg("20", { name: "Barbell Squat", barKg: 15 })).toBe(55);
    expect(totalLoadKg("20", { name: "Barbell Squat", barKg: 10 })).toBe(50);
    expect(totalLoadKg("20", "Leg Extension")).toBe(20);
    expect(totalLoadKg("", "Barbell Squat")).toBe(0); // blank never counts the bar
    expect(totalLoadLabel("20", "DB Press")).toBe("Total 40kg");
    expect(totalLoadLabel("20", "Leg Extension")).toBe("");
  });
  it("volume uses real totals, stored values untouched", () => {
    const session = { entries: [
      { name: "DB Press", sets: [{ load: "20", reps: "10", done: true }] },
      { name: "Barbell Squat", sets: [{ load: "20", reps: "5", done: true }] },
      { name: "Leg Extension", sets: [{ load: "50", reps: "12", done: true }] },
    ] };
    expect(sessionStatsV2(session).volume).toBe(40 * 10 + 60 * 5 + 50 * 12);
    expect(session.entries[0].sets[0].load).toBe("20");
  });
  it("Best/History text shows the real total and real dates", () => {
    expect(fmtLoggedSetTotal({ load: "20", reps: "12" }, false, "DB Curl")).toBe("40kg x 12 reps");
    expect(fmtLoggedSetTotal({ load: "20", reps: "5" }, false, "Barbell Deadlift")).toBe("60kg x 5 reps");
    expect(fmtHistoryDate("2026-10-12")).toBe("12 October 2026");
    expect(fmtHistoryDate("")).toBe("Previous session");
    expect(fmtHistoryDate("not-a-date")).toBe("Previous session");
  });
  it("history sessions carry dates, oldest first", () => {
    const logs = { sessions: [
      { status: "completed", date: "2026-10-12", entries: [{ name: "DB Curl", sets: [{ load: "10", reps: "12", done: true }] }] },
      { status: "completed", date: "2026-10-05", entries: [{ name: "DB Curl", sets: [{ load: "9", reps: "12", done: true }] }] },
    ] };
    expect(lastNSessionsFor(logs, "DB Curl", 4).map((s) => s.date)).toEqual(["2026-10-05", "2026-10-12"]);
  });
});
