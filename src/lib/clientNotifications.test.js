import { describe, it, expect, beforeEach } from "vitest";
import { clientNotifications, readSeen, markSeen } from "./clientNotifications.js";
import { isoDate, weekKey } from "./dateUtils.js";

const store = {};
beforeEach(() => {
  Object.keys(store).forEach((k) => delete store[k]);
  globalThis.localStorage = {
    getItem: (k) => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
  };
  globalThis.window = { dispatchEvent: () => {} };
  globalThis.CustomEvent = class { constructor(type, init) { this.type = type; this.detail = init?.detail; } };
});

const byKind = (list, kind) => list.find((n) => n.kind === kind);

describe("clientNotifications", () => {
  it("check-in: Friday heads-up, Saturday open, Sunday still open, deep-links to Progress Check-in", () => {
    const client = { id: "c", checkIns: [] };
    const fri = byKind(clientNotifications(client, new Date("2026-12-18T09:00:00")), "checkin");
    const sat = byKind(clientNotifications(client, new Date("2026-12-19T09:00:00")), "checkin");
    const sun = byKind(clientNotifications(client, new Date("2026-12-20T09:00:00")), "checkin");
    expect(fri.title).toBe("Check-in opens Saturday");
    expect(sat.title).toBe("Check-in is open");
    expect(sun.title).toBe("Check-in still open");
    expect(sat.link).toEqual({ tab: "progress_hub", sub: "checkins" });
    const done = { id: "c", checkIns: [{ date: "2026-12-19", week: "2026-12-14" }] };
    expect(byKind(clientNotifications(done, new Date("2026-12-19T09:00:00")), "checkin")).toBeUndefined();
  });

  it("training: today, resume and missed deep-link to that session", () => {
    const now = new Date();
    const monday = weekKey(now);
    const dow = now.getDay() === 0 ? 7 : now.getDay();
    const program = {
      id: "p1", name: "Block", startDate: "2020-01-06",
      weeks: [{ id: "w1", weekNum: 1, workouts: [
        { id: "today-w", name: "Pull Strength", dayOfWeek: dow },
        ...(dow > 1 ? [{ id: "past-w", name: "Push Strength", dayOfWeek: 1 }] : []),
      ] }],
    };
    // Program start is old, so shift weeks onto this week via startDate.
    program.startDate = monday;
    const client = { id: "c", program, trainingLogs: { sessions: [] }, checkIns: [{ date: isoDate(now), week: monday }] };
    const today = byKind(clientNotifications(client, now), "today");
    expect(today.title).toContain("Pull Strength");
    expect(today.link.tab).toBe("program");
    expect(today.link.dayKey).toBe(`w1_${dow}`);

    const resumed = { ...client, trainingLogs: { sessions: [{ weekId: "w1", workoutId: "today-w", status: "in_progress", date: isoDate(now) }] } };
    const resume = byKind(clientNotifications(resumed, now), "resume");
    expect(resume.link).toEqual({ tab: "program", dayKey: `w1_${dow}`, resume: true });
  });

  it("missed session links to its preview", () => {
    const sat = new Date("2026-11-21T09:00:00");
    const program = { startDate: "2026-11-16", weeks: [{ id: "w1", weekNum: 1, workouts: [{ id: "b", name: "Lower A", dayOfWeek: 3 }] }] };
    const missed = byKind(clientNotifications({ id: "c", program, trainingLogs: { sessions: [] }, checkIns: [{ date: "2026-11-21", week: "2026-11-16" }] }, sat), "missed");
    expect(missed.title).toBe("Session missed: Lower A");
    expect(missed.link).toEqual({ tab: "program", dayKey: "w1_3" });
  });

  it("missed and resume are current week only: Sunday shows, Monday drops past week", () => {
    // Denis's exact case: Lower missed Fri 11 Dec 2026.
    const program = { startDate: "2026-12-07", weeks: [
      { id: "w1", weekNum: 1, workouts: [{ id: "lower", name: "LOWER STRENGTH", dayOfWeek: 5 }] },
      { id: "w2", weekNum: 2, workouts: [{ id: "push", name: "PUSH STRENGTH", dayOfWeek: 1 }] },
    ] };
    const client = { id: "c", program, trainingLogs: { sessions: [] }, checkIns: [{ date: "2026-12-12", week: "2026-12-07" }] };
    // Sunday 13 Dec: still the same Mon-Sun week, missed shows.
    const sun = byKind(clientNotifications(client, new Date("2026-12-13T09:00:00")), "missed");
    expect(sun.title).toBe("Session missed: LOWER STRENGTH");
    expect(sun.link).toEqual({ tab: "program", dayKey: "w1_5" });
    // Monday 14 Dec: past week, never notified.
    expect(byKind(clientNotifications(client, new Date("2026-12-14T09:00:00")), "missed")).toBeUndefined();
    // Current-week missed (Mon 14 Push) still shows on Wednesday, and
    // the past-week Lower is not among Wednesday's missed.
    const wedMissed = clientNotifications(client, new Date("2026-12-16T09:00:00")).filter((n) => n.kind === "missed");
    expect(wedMissed.map((n) => n.title)).toEqual(["Session missed: PUSH STRENGTH"]);
    const missedMon = clientNotifications(
      { ...client, program: { startDate: "2026-12-14", weeks: [{ id: "w1", weekNum: 1, workouts: [{ id: "push", name: "PUSH STRENGTH", dayOfWeek: 1 }] }] } },
      new Date("2026-12-16T09:00:00"),
    ).filter((n) => n.kind === "missed");
    expect(missedMon).toHaveLength(1);
    expect(missedMon[0].link).toEqual({ tab: "program", dayKey: "w1_1" });
    // Past-week unfinished session is not resumed either (unloggable).
    const staleResume = { ...client, trainingLogs: { sessions: [{ weekId: "w1", workoutId: "lower", status: "in_progress", date: "2026-12-11" }] } };
    expect(byKind(clientNotifications(staleResume, new Date("2026-12-16T09:00:00")), "resume")).toBeUndefined();
    expect(byKind(clientNotifications(staleResume, new Date("2026-12-13T09:00:00")), "resume")).toBeDefined();
  });

  it("fuel: unlogged meal and protein left link to Nutrition Log; new plan links to Plan", () => {
    const client = {
      id: "c", checkIns: [{ date: "2026-12-16", week: "2026-12-14" }],
      nutritionV2Plans: [{
        id: "plan5", version: 5, status: "published", from: "2026-12-14", to: null, published: "2026-12-14",
        targets: { kcal: 1785, protein: 155, carbs: 145, fat: 65 },
        meals: [
          { key: "breakfast", name: "Breakfast", time: "07:30", items: [] },
          { key: "lunch", name: "Lunch", time: "13:00", items: [] },
          { key: "dinner", name: "Dinner", time: "19:00", items: [] },
        ],
      }],
      nutritionV2Logs: { "2026-12-16": [{ meal: "breakfast", source: "confirm", protein: 44 }] },
      nutritionV2Marks: {},
    };
    const list = clientNotifications(client, new Date("2026-12-16T18:00:00"));
    expect(byKind(list, "meal").title).toBe("Lunch not logged");
    expect(byKind(list, "meal").link).toEqual({ tab: "nutrition", fuelView: "log" });
    expect(byKind(list, "protein").body).toContain("111g protein left");
    expect(byKind(list, "protein").link).toEqual({ tab: "nutrition", fuelView: "log" });
    expect(byKind(list, "plan").body).toContain("v5");
    expect(byKind(list, "plan").link).toEqual({ tab: "nutrition", fuelView: "plan" });
  });

  it("payment with amount and sessions low link to Payments", () => {
    const client = {
      id: "c", paymentDueDate: "2026-12-20", paymentPaid: false, price: "200",
      packages: [{ id: "pkg", name: "10 pack", total: 10, used: 8 }],
      checkIns: [{ date: "2026-12-16", week: "2026-12-14" }],
    };
    const list = clientNotifications(client, new Date("2026-12-16T09:00:00"));
    expect(byKind(list, "payment").title).toBe("Payment due soon");
    expect(byKind(list, "payment").body).toContain("$200");
    expect(byKind(list, "payment").link).toEqual({ tab: "payments" });
    expect(byKind(list, "sessions").body).toContain("2 of 10 sessions left");
    expect(byKind(list, "sessions").link).toEqual({ tab: "payments" });
    expect(clientNotifications({ ...client, paymentPaid: true }, new Date("2026-12-16T09:00:00")).some((n) => n.kind === "payment")).toBe(false);
  });

  it("stale weight and photos link to Trends and Photos; new program links to Train", () => {
    const client = {
      id: "c",
      program: { id: "p9", name: "Muscle Gain", startDate: "2026-12-14", weeks: [] },
      checkIns: [{ date: "2026-11-20", week: "2026-11-16", answers: [{ question: "Current weight (kg)", answer: "76" }] }],
      transformPhotos: [{ id: "ph", date: "2026-11-01" }],
    };
    const list = clientNotifications(client, new Date("2026-12-16T09:00:00"));
    expect(byKind(list, "weight").link).toEqual({ tab: "progress_hub", sub: "trends" });
    expect(byKind(list, "photos").link).toEqual({ tab: "progress_hub", sub: "photos" });
    expect(byKind(list, "program").link).toEqual({ tab: "program" });
  });

  it("is empty when nothing needs the client, and read state persists per client", () => {
    expect(clientNotifications({ id: "c", checkIns: [{ date: "2026-12-16", week: "2026-12-14" }] }, new Date("2026-12-16T09:00:00"))).toEqual([]);
    markSeen("c", ["checkin:x"]);
    expect(readSeen("c").has("checkin:x")).toBe(true);
    expect(readSeen("other").has("checkin:x")).toBe(false);
  });
});
