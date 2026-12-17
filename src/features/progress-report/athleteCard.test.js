import { describe, it, expect } from "vitest";
import { athleteCardFor, athleteAttributesFor, athleteRatingFor, qualityOfExercise } from "./athleteCard.js";
import { dateWindowFor } from "./progressReportMath.js";

const session = (names) => ({ date: "2026-12-01", session: { entries: names.map((name) => ({ name, sets: [] })) } });

// Push/pull strength client: no athletic conditioning anywhere.
const strengthModel = {
  period: { days: 56 },
  training: {
    planned: 24, completedCount: 23, missed: 1, totalVolume: 120000,
    sessions: [session(["Barbell Bench Press", "Seated Row"]), session(["Lat Pulldown", "Incline DB Chest Press"])],
    progression: [
      { name: "Barbell Bench Press", hasData: true, change: 7.5, first: { load: 60, reps: 8 }, last: { load: 67.5, reps: 8 } },
      { name: "Seated Row", hasData: true, change: 10, first: { load: 50, reps: 10 }, last: { load: 60, reps: 10 } },
    ],
    pbs: [{ name: "Barbell Bench Press" }],
    weeklyVolume: Array.from({ length: 8 }, (_, i) => ({ start: `2026-10-${String(1 + i * 7).padStart(2, "0")}`, count: 3, volume: 10000 + i * 1000 })),
  },
  nutrition: { loggedCount: 50, totalDays: 56 },
  recovery: { sleep: [{ value: 7.5 }, { value: 7.2 }], checkins: { checks: [{ energy: 8, soreness: 4 }] } },
  body: { measurements: { latest: { waist: 86 }, prev: { waist: 92 } } },
};

// Athletic client: power, speed, conditioning and mobility actually logged.
const athleticModel = {
  ...strengthModel,
  training: {
    ...strengthModel.training,
    sessions: [
      session(["Box Jump", "Trap Bar Deadlift", "Couch Stretch"]),
      session(["Sled Sprint", "Assault Bike", "Medicine Ball Rotational Throw"]),
      session(["Kettlebell Swing", "90/90 Hip Rotation", "Battle Ropes"]),
    ],
    progression: [
      ...strengthModel.training.progression,
      { name: "Trap Bar Deadlift", hasData: true, change: 20, first: { load: 120, reps: 5 }, last: { load: 140, reps: 5 } },
    ],
    pbs: [{ name: "Trap Bar Deadlift" }, { name: "Box Jump" }],
  },
};

const empty = {
  period: { days: 28 },
  training: { planned: 0, completedCount: 0, missed: 0, sessions: [], progression: [], pbs: [], weeklyVolume: [] },
  nutrition: { loggedCount: 0, totalDays: 28 },
  recovery: { sleep: [], checkins: { checks: [] } },
  body: { measurements: {} },
};

describe("adaptive athlete card (Denis: only mention what the client trains)", () => {
  it("push/pull strength client: no power, speed, engine or mobility anywhere", () => {
    const card = athleteCardFor(strengthModel);
    const labels = card.attributes.map((a) => a.label);
    expect(labels).toEqual(["Strength", "Resilience"]);
    const text = JSON.stringify(card);
    for (const word of ["Power", "Speed", "Engine", "Mobility", "No data yet", "Trap Bar", "jump"]) {
      expect(text).not.toContain(word);
    }
    // Rating is the mean of the present attributes only.
    expect(card.rating).toBe(Math.round((card.attributes[0].value + card.attributes[1].value) / 2));
    expect(card.showGraph).toBe(true);
    expect(card.wins).toHaveLength(3);
    expect(card.wins[0].big).toBe("96%");
    expect(card.nextQuest.line).toMatch(/Strength|Resilience/);
    expect(card.trend[card.trend.length - 1].value).toBe(card.rating);
  });

  it("athletic client: qualities in their logs do show", () => {
    const card = athleteCardFor(athleticModel);
    const labels = card.attributes.map((a) => a.label);
    expect(labels).toContain("Power");
    expect(labels).toContain("Speed");
    expect(labels).toContain("Engine");
    expect(labels).toContain("Mobility");
    expect(labels).toContain("Strength");
    expect(card.attributes.every((a) => a.value >= 0 && a.value <= 100)).toBe(true);
    expect(card.rating).toBeGreaterThan(50);
    expect(card.showGraph).toBe(true);
  });

  it("programmed but never logged athletic work earns no mention", () => {
    const model = {
      ...strengthModel,
      training: { ...strengthModel.training, programExerciseNames: ["Box Jump", "Sled Sprint"] },
    };
    expect(athleteCardFor(model).attributes.map((a) => a.label)).toEqual(["Strength", "Resilience"]);
  });

  it("empty client: no attributes, no rating, no graph, no quest, nothing invented", () => {
    const card = athleteCardFor(empty);
    expect(card.attributes).toEqual([]);
    expect(card.rating).toBeNull();
    expect(card.showGraph).toBe(false);
    expect(card.trend).toEqual([]);
    expect(card.wins).toEqual([]);
    expect(card.milestones).toEqual([]);
    expect(card.nextQuest).toBeNull();
    expect(athleteAttributesFor(empty)).toEqual([]);
    expect(athleteRatingFor([])).toBeNull();
  });

  it("single present quality: graph and rating hidden, quest builds on the actual win", () => {
    const model = {
      period: { days: 14 },
      training: {
        planned: 0, completedCount: 0, missed: 0,
        sessions: [session(["Barbell Bench Press"])],
        progression: [{ name: "Barbell Bench Press", hasData: true, change: 5, first: { load: 60, reps: 8 }, last: { load: 65, reps: 8 } }],
        pbs: [], weeklyVolume: [],
      },
      nutrition: { loggedCount: 0, totalDays: 14 },
      recovery: { sleep: [], checkins: { checks: [] } },
      body: { measurements: {} },
    };
    const card = athleteCardFor(model);
    expect(card.attributes.map((a) => a.label)).toEqual(["Strength"]);
    expect(card.rating).toBeNull();
    expect(card.showGraph).toBe(false);
    expect(card.nextQuest.line).toContain("Barbell Bench Press");
  });

  it("quality detection is conservative", () => {
    expect(qualityOfExercise("Barbell Bench Press")).toEqual([]);
    expect(qualityOfExercise("Trap Bar Deadlift")).toEqual([]);
    expect(qualityOfExercise("Medicine Ball Push-Up")).toEqual([]);
    expect(qualityOfExercise("Box Jump")).toContain("power");
    expect(qualityOfExercise("Sled Sprint")).toContain("speed");
    expect(qualityOfExercise("Assault Bike")).toContain("engine");
    expect(qualityOfExercise("Couch Stretch")).toContain("mobility");
  });
});

describe("report periods 1/2/4/6/8 weeks", () => {
  it("resolves each period relative to today", () => {
    const today = "2026-12-17";
    expect(dateWindowFor("1w", "", "", today)).toEqual({ a: "2026-12-11", b: today, err: null });
    expect(dateWindowFor("2w", "", "", today).a).toBe("2026-12-04");
    expect(dateWindowFor("4w", "", "", today).a).toBe("2026-11-20");
    expect(dateWindowFor("6w", "", "", today).a).toBe("2026-11-06");
    expect(dateWindowFor("8w", "", "", today).a).toBe("2026-10-23");
  });
});
