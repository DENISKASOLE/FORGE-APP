import { describe, it, expect } from "vitest";
import { athleteCardFor, athleteAttributesFor, athleteRatingFor } from "./athleteCard.js";
import { dateWindowFor } from "./progressReportMath.js";

const model = {
  period: { days: 56 },
  training: {
    planned: 24, completedCount: 23, missed: 1, totalVolume: 120000,
    progression: [
      { name: "Trap Bar Deadlift", hasData: true, change: 20, first: { load: 120, reps: 5 }, last: { load: 140, reps: 5 } },
      { name: "Bench Press", hasData: true, change: 5, first: { load: 60, reps: 8 }, last: { load: 65, reps: 8 } },
    ],
    pbs: [{ name: "Trap Bar Deadlift" }, { name: "Pull Up" }],
    weeklyVolume: Array.from({ length: 8 }, (_, i) => ({ start: `2026-10-${String(1 + i * 7).padStart(2, "0")}`, count: 3, volume: 10000 + i * 1000 })),
  },
  nutrition: { loggedCount: 50, totalDays: 56 },
  recovery: { sleep: [{ value: 7.5 }, { value: 7.2 }], checkins: { checks: [{ energy: 8, soreness: 4 }] } },
  body: { measurements: { latest: { waist: 86 }, prev: { waist: 92 } } },
};

describe("athlete card derivation", () => {
  it("derives rating, attributes, wins and quest from real model data", () => {
    const card = athleteCardFor(model);
    expect(card.attributes).toHaveLength(6);
    expect(card.attributes.every((a) => a.value == null || (a.value >= 0 && a.value <= 100))).toBe(true);
    expect(card.rating).toBeGreaterThan(60);
    expect(card.wins).toHaveLength(3);
    expect(card.wins[0].big).toBe("96%");
    expect(card.milestones.length).toBeGreaterThan(0);
    expect(card.nextQuest.title).toMatch(/Reach \d+ rating/);
    expect(card.trend.length).toBe(8);
    expect(card.trend[card.trend.length - 1].value).toBe(card.rating);
  });
  it("never invents scores with no data", () => {
    const empty = { training: { planned: 0, completedCount: 0, missed: 0, progression: [], pbs: [], weeklyVolume: [] }, nutrition: { loggedCount: 0, totalDays: 28 }, recovery: { sleep: [], checkins: { checks: [] } }, body: { measurements: {} } };
    const attrs = athleteAttributesFor(empty);
    expect(attrs.every((a) => a.value === null)).toBe(true);
    expect(athleteRatingFor(attrs)).toBeNull();
    expect(athleteCardFor(empty).rating).toBeNull();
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
