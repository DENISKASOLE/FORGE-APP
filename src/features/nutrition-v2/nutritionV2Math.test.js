import { describe, it, expect } from "vitest";
import {
  itemMacros, mealTotals, dayTotals, planForDate, planVersionForDate, resolvePlanDayNum, dayOfWeekISO, publishPlan, nextDraftFrom,
  mealStatus, unplannedEntries, loggedDayTotals, dayAdherence, mergeLegacyMacroLog, addDaysISO,
  mealOutcomeFor, dayOnPlanTally, last7DaysOnPlan, currentWeekOnPlan, nextMondayISO, weeklyCheckinSuggestion,
  weekDatesEnding, weeklyProgress, weeklyInsights, recentAlertSignals, suggestSavedMealsFromHistory, attentionFlagFor,
} from "./nutritionV2Math.js";
import { foodRefFromRow, newPlanItem, newPlanMeal, newPlanVersion, newLogEntry, normalizeFoodRow, cloneVersionWithNewIds, validatePlanVersion } from "./nutritionV2Model.js";

const chickenRow = { id: "chk", name: "Chicken breast, cooked", unit: "g", kcal: 165, protein: 31, carbs: 0, fat: 3.6 };
const eggRow = { id: "egg", name: "Egg, hard-boiled", unit: "piece", pieceGrams: 50, kcal: 155, protein: 12.6, carbs: 1.1, fat: 10.6 };
const oatsContainerRow = { id: "gy", name: "Greek yogurt 0%, container", basisGrams: 170, servings: [{ label: "container", grams: 170 }, { label: "g", grams: 1 }], kcal: 90, protein: 18, carbs: 5, fat: 0 };

describe("normalizeFoodRow - upgrading the old per-100g/ml/piece-only shape losslessly", () => {
  it("a plain gram food gets basisGrams 100 and a 1:1 g serving", () => {
    const f = normalizeFoodRow(chickenRow);
    expect(f.basisGrams).toBe(100);
    expect(f.servings).toEqual([{ label: "g", grams: 1 }]);
  });
  it("a piece food's pieceGrams becomes its own named serving, plus a gram fallback", () => {
    const f = normalizeFoodRow(eggRow);
    expect(f.servings).toEqual([{ label: "piece", grams: 50 }, { label: "g", grams: 1 }]);
  });
  it("a food already in the new shape passes through unchanged", () => {
    expect(normalizeFoodRow(oatsContainerRow)).toBe(oatsContainerRow);
  });
});

describe("itemMacros / mealTotals / dayTotals - plan items snapshot macros AND grams-per-unit", () => {
  it("scales a gram food by qty/100", () => {
    const food = foodRefFromRow(chickenRow);
    const item = newPlanItem(food, 180, "g");
    const m = itemMacros(item);
    expect(m.kcal).toBeCloseTo(165 * 1.8, 4);
    expect(m.protein).toBeCloseTo(31 * 1.8, 4);
  });
  it("a piece food's qty is in pieces, each worth pieceGrams", () => {
    const food = foodRefFromRow(eggRow);
    const item = newPlanItem(food, 3, "piece");
    const m = itemMacros(item);
    // 3 eggs * 50g = 150g, /100 * 155 kcal = 232.5
    expect(m.kcal).toBeCloseTo(232.5, 4);
  });
  it("a container-basis food (not per-100g) scales off its own basisGrams", () => {
    const food = foodRefFromRow(oatsContainerRow);
    const item = newPlanItem(food, 2, "container"); // 2 containers = 340g, basis is 170g
    const m = itemMacros(item);
    expect(m.kcal).toBeCloseTo(90 * 2, 4);
  });
  it("later changing the food library row never changes an already-snapshotted item's macros", () => {
    const food = foodRefFromRow(chickenRow);
    const item = newPlanItem(food, 100, "g");
    const before = itemMacros(item);
    chickenRow.kcal = 9999; // mutate the "live" row after the fact
    expect(itemMacros(item)).toEqual(before);
    chickenRow.kcal = 165; // restore for other tests
  });
  it("mealTotals/dayTotals sum across items and meals", () => {
    const meal = newPlanMeal("breakfast");
    meal.items = [newPlanItem(foodRefFromRow(eggRow), 3, "piece"), newPlanItem(foodRefFromRow(chickenRow), 100, "g")];
    const mt = mealTotals(meal);
    expect(mt.kcal).toBeCloseTo(232.5 + 165, 4);
    const plan = newPlanVersion({ from: "2026-10-01" });
    plan.meals = [meal];
    expect(dayTotals(plan).kcal).toBeCloseTo(mt.kcal, 4);
  });
});

describe("planForDate / publishPlan - continuous date-range versioning", () => {
  it("publishing v2 while v1 is already live closes v1's range but keeps it 'published', not 'archived'", () => {
    const v1 = { ...newPlanVersion({ version: 1, from: "2026-09-01" }), status: "published", published: "Sep 1" };
    const v2draft = newPlanVersion({ version: 2, from: "2026-10-01" });
    const plans = publishPlan([v1], v2draft, "Oct 1");
    const archivedV1 = plans.find((p) => p.version === 1);
    expect(archivedV1.status).toBe("published");
    expect(archivedV1.to).toBe("2026-09-30");
    expect(planForDate(plans, "2026-09-15")).toMatchObject({ version: 1 });
    expect(planForDate(plans, "2026-10-01")).toMatchObject({ version: 2 });
  });
  it("a plan entirely superseded before it ever took effect is marked 'archived', not 'published'", () => {
    const v1 = { ...newPlanVersion({ version: 1, from: "2026-09-01" }), status: "published" };
    const futureV2 = { ...newPlanVersion({ version: 2, from: "2026-11-01" }), status: "published" }; // scheduled, never started
    const v3draft = newPlanVersion({ version: 3, from: "2026-10-15" }); // supersedes futureV2 before it starts
    const plans = publishPlan([v1, futureV2], v3draft, "Oct 14");
    expect(plans.find((p) => p.version === 2).status).toBe("archived");
    expect(planForDate(plans, "2026-11-15")).toMatchObject({ version: 3 }); // not the dead v2
  });
  it("re-signing mid-day: today's resolved plan never silently rewrites past days", () => {
    const v1 = { ...newPlanVersion({ version: 1, from: "2026-10-01" }), status: "published" };
    const plans = publishPlan([v1], newPlanVersion({ version: 2, from: "2026-10-14" }), "Oct 14");
    expect(planForDate(plans, "2026-10-13")).toMatchObject({ version: 1 });
    expect(planForDate(plans, "2026-10-14")).toMatchObject({ version: 2 });
  });
  it("nextDraftFrom bumps the version only when the current draft is already published", () => {
    const draft = newPlanVersion({ version: 2, from: "2026-10-14" });
    expect(nextDraftFrom(draft, "draft").version).toBe(2); // not published yet - no bump
    expect(nextDraftFrom(draft, "published").version).toBe(3);
  });
});

describe("mealStatus - matches the prototype's status() exactly", () => {
  const meal = newPlanMeal("lunch");
  meal.items = [newPlanItem(foodRefFromRow(chickenRow), 180, "g")];
  const today = "2026-10-14";

  it("skipped mark wins over everything else", () => {
    expect(mealStatus(today, today, meal, [], { lunch: "skipped" })).toBe("skipped");
  });
  it("a full confirm is 'eaten'", () => {
    const entries = [{ source: "confirm", meal: "lunch", planItemId: meal.items[0].id, qty: 180 }];
    expect(mealStatus(today, today, meal, entries, {})).toBe("eaten");
  });
  it("a confirm at less than the prescribed qty is 'partial'", () => {
    const entries = [{ source: "confirm", meal: "lunch", planItemId: meal.items[0].id, qty: 90 }];
    expect(mealStatus(today, today, meal, entries, {})).toBe("partial");
  });
  it("a substitution (no confirm) is 'substituted'", () => {
    const entries = [{ source: "sub", meal: "other", replaces: "lunch" }];
    expect(mealStatus(today, today, meal, entries, {})).toBe("substituted");
  });
  it("no entries, date in the past, is 'open'; in the future, is 'future'", () => {
    expect(mealStatus("2026-10-10", today, meal, [], {})).toBe("open");
    expect(mealStatus("2026-10-20", today, meal, [], {})).toBe("future");
  });
});

describe("mealOutcomeFor / dayOnPlanTally - the Fuel tab redesign's 4-state model", () => {
  const meal = newPlanMeal("lunch");
  meal.items = [newPlanItem(foodRefFromRow(chickenRow), 180, "g")];
  const today = "2026-10-14";

  it("confirm wins as 'planned', regardless of portion size", () => {
    expect(mealOutcomeFor(today, today, meal, [{ meal: "lunch", source: "confirm" }], {})).toBe("planned");
  });
  it("a plan-swap (source 'sub') is 'swapped', on-plan but distinct from 'planned'", () => {
    expect(mealOutcomeFor(today, today, meal, [{ meal: "lunch", source: "sub" }], {})).toBe("swapped");
  });
  it("eating-out/quick/photo logging (no confirm, no sub) is 'offplan', never red/a failure", () => {
    expect(mealOutcomeFor(today, today, meal, [{ meal: "lunch", source: "quick", estimate: true }], {})).toBe("offplan");
    expect(mealOutcomeFor(today, today, meal, [{ meal: "lunch", source: "photo", estimate: true }], {})).toBe("offplan");
  });
  it("a legacy skip mark is also 'offplan', not a 5th state", () => {
    expect(mealOutcomeFor(today, today, meal, [], { lunch: "skipped" })).toBe("offplan");
  });
  it("nothing logged is 'missed' for a past/today date, 'future' for one that hasn't happened", () => {
    expect(mealOutcomeFor(today, today, meal, [], {})).toBe("missed");
    expect(mealOutcomeFor("2026-10-20", today, meal, [], {})).toBe("future");
  });

  it("dayOnPlanTally counts planned+swapped as on-plan, excludes future meals entirely", () => {
    const plan = newPlanVersion({ from: "2026-10-01" });
    plan.meals = [newPlanMeal("breakfast"), newPlanMeal("lunch"), newPlanMeal("dinner")];
    const entries = [
      { meal: "breakfast", source: "confirm" }, // planned
      { meal: "lunch", source: "sub" }, // swapped
      // dinner: nothing logged -> missed
    ];
    expect(dayOnPlanTally(plan, today, today, entries, {})).toEqual({ onPlan: 2, counted: 3, total: 3 });
  });
  it("a future date's meals are all excluded, never counted as missed", () => {
    const plan = newPlanVersion({ from: "2026-10-01" });
    plan.meals = [newPlanMeal("breakfast"), newPlanMeal("lunch")];
    expect(dayOnPlanTally(plan, "2026-10-20", today, [], {})).toEqual({ onPlan: 0, counted: 0, total: 2 });
  });
});

describe("last7DaysOnPlan - the Today/My week shared streak + on-plan %", () => {
  const plan = { ...newPlanVersion({ version: 1, from: "2026-10-01" }), status: "published" };
  plan.meals = [newPlanMeal("breakfast"), newPlanMeal("lunch")];
  const today = "2026-10-14";

  it("on-plan % is on-plan meals over every counted (non-future) meal across the week", () => {
    const logs = { "2026-10-14": [{ meal: "breakfast", source: "confirm" }, { meal: "lunch", source: "sub" }] };
    const result = last7DaysOnPlan([plan], logs, {}, today);
    // 1 logged day (2 of 2 on-plan) + 6 unlogged days (0 of 2 each) = 2 on-plan / 14 counted
    expect(result.onPlanCount).toBe(2);
    expect(result.totalCount).toBe(14);
    expect(result.onPlanPct).toBeCloseTo(2 / 14);
  });
  it("streak counts consecutive logged days back from today, breaking at the first true blank", () => {
    const logs = {
      "2026-10-14": [{ meal: "breakfast", source: "confirm" }],
      "2026-10-13": [{ meal: "breakfast", source: "quick" }], // off-plan still counts as "logged something"
      // 2026-10-12: nothing logged -> breaks the streak
      "2026-10-11": [{ meal: "breakfast", source: "confirm" }],
    };
    expect(last7DaysOnPlan([plan], logs, {}, today).streak).toBe(2);
  });
  it("a day with no plan at all can't break the streak - there was nothing to log", () => {
    const result = last7DaysOnPlan([], {}, {}, today);
    expect(result.streak).toBe(7); // no plan on any of the 7 days, none of them a "true blank"
    expect(result.onPlanPct).toBeNull();
  });
  it("each day also carries its own meal-by-meal outcome grid and logged protein, for the week grid / heatmap", () => {
    const logs = { "2026-10-14": [{ meal: "breakfast", source: "confirm", macros: { kcal: 0, protein: 30, carbs: 0, fat: 0 } }, { meal: "lunch", source: "sub", macros: { kcal: 0, protein: 20, carbs: 0, fat: 0 } }] };
    const result = last7DaysOnPlan([plan], logs, {}, today);
    const mon = result.days.find((d) => d.date === today);
    expect(mon.meals).toEqual([{ key: "breakfast", name: "Breakfast", outcome: "planned" }, { key: "lunch", name: "Lunch", outcome: "swapped" }]);
    expect(mon.protein).toBe(50);
    const blank = result.days.find((d) => d.date === "2026-10-08");
    expect(blank.meals).toEqual([{ key: "breakfast", name: "Breakfast", outcome: "missed" }, { key: "lunch", name: "Lunch", outcome: "missed" }]);
  });
});

describe("currentWeekOnPlan - My week is Mon-Sun, not rolling last 7 (Denis 2026-12-16)", () => {
  const plan = { ...newPlanVersion({ version: 1, from: "2026-12-01", targets: { kcal: 1785, protein: 155, carbs: 145, fat: 65 } }), status: "published" };
  plan.meals = [newPlanMeal("breakfast"), newPlanMeal("lunch"), newPlanMeal("snack"), newPlanMeal("dinner")];
  const today = "2026-12-16"; // Wednesday; week is Mon 14 - Sun 20 Dec
  const entry = (meal, source, protein, kcal) => ({ meal, source, macros: { kcal, protein, carbs: 0, fat: 0 } });
  const logs = {
    // Last week must not leak in, however well it was logged.
    "2026-12-11": [entry("breakfast", "confirm", 200, 2000)],
    "2026-12-14": [entry("breakfast", "confirm", 60, 600), entry("lunch", "confirm", 50, 500), entry("dinner", "confirm", 43, 400)],
    "2026-12-15": [entry("breakfast", "confirm", 60, 600), entry("lunch", "sub", 55, 550), entry("dinner", "confirm", 44, 410)],
    "2026-12-16": [entry("breakfast", "confirm", 44, 580)],
  };

  it("days are Monday to Sunday of the current week, future quiet and uncounted", () => {
    const r = currentWeekOnPlan([plan], logs, {}, today);
    expect(r.days.map((d) => d.date)).toEqual(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]);
    expect(r.days[3].meals.every((m) => m.outcome === "future")).toBe(true);
    // Elapsed only: Mon 3/4 + Tue 3/4 + Wed 1/4.
    expect(r.onPlanCount).toBe(7);
    expect(r.totalCount).toBe(12);
    expect(r.onPlanPct).toBeCloseTo(7 / 12);
  });

  it("streak and averages cover elapsed logged days this week only", () => {
    const r = currentWeekOnPlan([plan], logs, {}, today);
    expect(r.streak).toBe(3);
    expect(r.loggedCount).toBe(3);
    expect(r.avg.protein).toBeCloseTo((153 + 159 + 44) / 3);
    expect(r.avg.kcal).toBeCloseTo((1500 + 1560 + 580) / 3);
    expect(r.avgTarget.protein).toBe(155);
  });

  it("today not logged yet does not break the streak; a blank past day does", () => {
    const noToday = { ...logs };
    delete noToday["2026-12-16"];
    expect(currentWeekOnPlan([plan], noToday, {}, today).streak).toBe(2);
    const blankTue = { "2026-12-14": logs["2026-12-14"], "2026-12-16": logs["2026-12-16"] };
    expect(currentWeekOnPlan([plan], blankTue, {}, today).streak).toBe(1);
  });

  it("Monday starts a fresh week: last week's meals vanish from the count", () => {
    const r = currentWeekOnPlan([plan], logs, {}, "2026-12-21");
    expect(r.monday).toBe("2026-12-21");
    expect(r.totalCount).toBe(4); // Monday's 4 meals only, all unlogged
    expect(r.onPlanCount).toBe(0);
    expect(r.streak).toBe(0);
  });
});

describe("unplannedEntries / loggedDayTotals / dayAdherence", () => {
  const plan = newPlanVersion({ from: "2026-10-01" });
  plan.meals = [newPlanMeal("breakfast"), newPlanMeal("lunch")];
  plan.meals[0].items = [newPlanItem(foodRefFromRow(eggRow), 3, "piece")];
  plan.meals[1].items = [newPlanItem(foodRefFromRow(chickenRow), 180, "g")];
  const today = "2026-10-14";

  it("unplannedEntries excludes anything tied to a plan item or a substitution", () => {
    const entries = [
      { planItemId: "pi1", source: "confirm", macros: { kcal: 300, protein: 50, carbs: 0, fat: 10 } },
      { planItemId: null, source: "sub", replaces: "lunch", macros: { kcal: 640, protein: 45, carbs: 70, fat: 18 } },
      { planItemId: null, source: "search", macros: { kcal: 130, protein: 3, carbs: 28, fat: 7 } },
    ];
    expect(unplannedEntries(entries)).toHaveLength(1);
    // loggedDayTotals includes EVERYTHING (confirmed + substituted + unplanned) - rings/totals include extras.
    expect(loggedDayTotals(entries).kcal).toBe(300 + 640 + 130);
  });
  it("adherence counts eaten / all-meals-with-an-outcome, excluding not-logged meals from the denominator", () => {
    const entries = [
      { source: "confirm", meal: "breakfast", planItemId: plan.meals[0].items[0].id, qty: 3 }, // eaten
      // lunch has no entry at all -> 'open', excluded entirely
    ];
    expect(dayAdherence(plan, today, today, entries, {})).toBe(1); // 1 eaten / 1 outcome, lunch excluded
  });
  it("a day with zero logged-outcome meals has no adherence figure (null, not 0%)", () => {
    expect(dayAdherence(plan, today, today, [], {})).toBeNull();
  });
});

describe("mergeLegacyMacroLog - carrying forward the old macros tracker's data", () => {
  it("converts every slot's entries into the flat LogEntry[] shape, snacks -> 'snack'", () => {
    const macroDay = {
      breakfast: [{ id: "m1", foodId: "oats", name: "Oats", amount: 60, serving: "g", kcal: 228, protein: 8, carbs: 40, fats: 4, custom: false, loggedAt: "2026-10-14T07:30:00.000Z" }],
      snacks: [{ id: "m2", name: "Protein bar", amount: 1, serving: "bar", kcal: 200, protein: 20, carbs: 20, fats: 6, custom: true, loggedAt: "2026-10-14T16:00:00.000Z" }],
    };
    const out = mergeLegacyMacroLog(macroDay, "2026-10-14");
    expect(out).toHaveLength(2);
    const [breakfastEntry, snackEntry] = out;
    expect(breakfastEntry.meal).toBe("breakfast");
    expect(breakfastEntry.source).toBe("search"); // custom:false
    expect(breakfastEntry.macros).toEqual({ kcal: 228, protein: 8, carbs: 40, fat: 4 });
    expect(snackEntry.meal).toBe("snack"); // "snacks" slot -> singular "snack" meal key
    expect(snackEntry.source).toBe("quick"); // custom:true
  });
  it("an empty or missing macro day produces no entries", () => {
    expect(mergeLegacyMacroLog(null, "2026-10-14")).toEqual([]);
    expect(mergeLegacyMacroLog({}, "2026-10-14")).toEqual([]);
  });
});

describe("addDaysISO - local-safe date arithmetic", () => {
  it("adds/subtracts days without drifting across a UTC day boundary", () => {
    expect(addDaysISO("2026-10-14", 1)).toBe("2026-10-15");
    expect(addDaysISO("2026-10-14", -1)).toBe("2026-10-13");
    expect(addDaysISO("2026-01-31", 1)).toBe("2026-02-01");
  });
});

describe("weeklyProgress - shared by the client and coach Progress tabs", () => {
  const plan = { ...newPlanVersion({ version: 1, from: "2026-10-01", targets: { kcal: 2000, protein: 150, carbs: 200, fat: 60 } }), status: "published" };
  plan.meals = [newPlanMeal("breakfast"), newPlanMeal("lunch")];
  plan.meals[0].items = [newPlanItem(foodRefFromRow(eggRow), 3, "piece")];
  plan.meals[1].items = [newPlanItem(foodRefFromRow(chickenRow), 180, "g")];
  const today = "2026-10-14";

  function entryFor(date, mealKey, item, macros) {
    // qty must meet-or-exceed the plan item's own qty for mealStatus to
    // resolve this as a full "eaten" (not "partial") - see mealStatus().
    return { id: `e-${date}-${mealKey}`, date, meal: mealKey, name: "x", foodId: null, qty: item.qty, unit: item.unit, macros, source: "confirm", time: "12:00", planItemId: item.id, estimate: false, replaces: null, reason: null };
  }

  it("weekDatesEnding returns the 7 days ending on the given date, oldest first", () => {
    expect(weekDatesEnding("2026-10-14")).toEqual(["2026-10-08", "2026-10-09", "2026-10-10", "2026-10-11", "2026-10-12", "2026-10-13", "2026-10-14"]);
  });

  it("averages only over days that were actually logged, and counts adherence across the whole week", () => {
    const logs = {
      "2026-10-13": [entryFor("2026-10-13", "breakfast", plan.meals[0].items[0], { kcal: 1000, protein: 80, carbs: 100, fat: 30 })], // breakfast eaten, lunch not logged
      "2026-10-14": [
        entryFor("2026-10-14", "breakfast", plan.meals[0].items[0], { kcal: 1000, protein: 80, carbs: 100, fat: 30 }),
        entryFor("2026-10-14", "lunch", plan.meals[1].items[0], { kcal: 1000, protein: 80, carbs: 100, fat: 30 }),
      ],
    };
    const marks = {};
    const plans = [plan];
    const result = weeklyProgress(plans, logs, marks, today, today);
    expect(result.loggedCount).toBe(2); // only the 2 days with any entries
    expect(result.avg.kcal).toBe(1500); // (1000 + 2000) / 2
    expect(result.avgTarget.kcal).toBe(2000); // the plan's own target, averaged over the same 2 days
    // breakfast eaten both days (2), lunch eaten only on the 14th (1), lunch "open" on the 13th (1)
    expect(result.counts.eaten).toBe(3);
    expect(result.counts.open).toBeGreaterThanOrEqual(1);
  });

  it("an entirely unlogged week has no average and no adherence figure, not a divide-by-zero NaN", () => {
    const result = weeklyProgress([plan], {}, {}, today, today);
    expect(result.loggedCount).toBe(0);
    expect(result.avg).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
    expect(result.adherencePct).toBeNull();
  });
  it("weeklyInsights flags a not-logged week without crashing (no logged days to divide by)", () => {
    const result = weeklyProgress([plan], {}, {}, today, today);
    const insights = weeklyInsights(result);
    expect(insights).toContain("Nothing was logged on 7 of the last 7 days.");
    expect(insights.join(" ")).not.toContain("NaN");
  });
  it("weeklyInsights flags low protein and a repeated substitution when the data shows it", () => {
    const lowProteinEntry = (date, mealKey, item) => ({ id: `lp-${date}-${mealKey}`, date, meal: mealKey, name: "x", foodId: null, qty: item.qty, unit: item.unit, macros: { kcal: 400, protein: 5, carbs: 50, fat: 10 }, source: "confirm", time: "12:00", planItemId: item.id, estimate: false, replaces: null, reason: null });
    const subEntry = (date) => ({ id: `sub-${date}`, date, meal: "lunch", name: "Burrito bowl", foodId: null, qty: 1, unit: "bowl", macros: { kcal: 600, protein: 40, carbs: 70, fat: 18 }, source: "sub", time: "13:00", planItemId: null, estimate: false, replaces: "lunch", reason: "Eating out" });
    const logs = {};
    weekDatesEnding(today).forEach((d) => { logs[d] = [lowProteinEntry(d, "breakfast", plan.meals[0].items[0])]; });
    logs["2026-10-12"] = [...logs["2026-10-12"], subEntry("2026-10-12")];
    logs["2026-10-13"] = [...logs["2026-10-13"], subEntry("2026-10-13")];
    const result = weeklyProgress([plan], logs, {}, today, today);
    const insights = weeklyInsights(result);
    expect(insights.some((i) => i.startsWith("Protein has been below target"))).toBe(true);
    expect(insights).toContain("Lunch was substituted 2 times this period.");
  });
});

describe("recentAlertSignals - coach alerts, generalized to every client (not just a plan)", () => {
  const plan = { ...newPlanVersion({ version: 1, from: "2026-08-01", targets: { kcal: 2000, protein: 150, carbs: 200, fat: 60 } }), status: "published" };
  plan.meals = [newPlanMeal("breakfast")];
  plan.meals[0].items = [newPlanItem(foodRefFromRow(eggRow), 3, "piece")];
  const today = "2026-10-14";
  const eaten = (date) => ({ id: `e-${date}`, date, meal: "breakfast", name: "x", foodId: null, qty: 3, unit: "piece", macros: { kcal: 500, protein: 40, carbs: 5, fat: 30 }, source: "confirm", time: "08:00", planItemId: plan.meals[0].items[0].id, estimate: false, replaces: null, reason: null });

  it("a client with no plan uses the longer (7-day) no-log threshold", () => {
    expect(recentAlertSignals([], {}, {}, today).noLogThreshold).toBe(7);
  });
  it("a client with an active plan uses the shorter (2-day) no-log threshold", () => {
    expect(recentAlertSignals([plan], {}, {}, today).noLogThreshold).toBe(2);
  });
  it("counts the no-log streak backwards from yesterday regardless of whether a plan exists", () => {
    const logs = { "2026-10-11": [eaten("2026-10-11")] }; // logged 3 days ago; 10-12 and 10-13 empty
    expect(recentAlertSignals([], logs, {}, today).noLogDays).toBe(2);
  });
  it("flags low adherence from the last 3 complete days only (not the full week)", () => {
    const logs = {};
    ["2026-10-11", "2026-10-12", "2026-10-13"].forEach((d) => { logs[d] = []; }); // open every day -> no outcome -> no adherence score at all
    const result = recentAlertSignals([plan], logs, {}, today);
    expect(result.avgAdherence).toBeNull();
    expect(result.lowAdherence).toBe(false);
  });
  it("flags heavy extras on days unplanned entries exceed 15% of that day's target", () => {
    const heavyExtra = (date) => ({ id: `x-${date}`, date, meal: "other", name: "Latte", foodId: null, qty: 1, unit: "drink", macros: { kcal: 350, protein: 2, carbs: 40, fat: 15 }, source: "search", time: "10:00", planItemId: null, estimate: false, replaces: null, reason: null });
    const logs = {};
    ["2026-10-11", "2026-10-12", "2026-10-13"].forEach((d) => { logs[d] = [heavyExtra(d)]; }); // 350/2000 = 17.5%
    expect(recentAlertSignals([plan], logs, {}, today).heavyExtrasDays).toBe(3);
  });
});

describe("newLogEntry validation", () => {
  it("rejects an invalid source", () => {
    expect(() => newLogEntry({ date: "2026-10-14", meal: "lunch", name: "x", macros: {}, source: "bogus", time: "" })).toThrow();
  });
});

describe("attentionFlagFor", () => {
  it("returns null when nothing is wrong", () => {
    expect(attentionFlagFor({ noLogDays: 0, noLogThreshold: 2, lowAdherence: false, avgAdherence: 0.9, heavyExtrasDays: 0 })).toBeNull();
  });
  it("flags a no-log streak first, even if other signals are also bad", () => {
    const flag = attentionFlagFor({ noLogDays: 3, noLogThreshold: 2, lowAdherence: true, avgAdherence: 0.1, heavyExtrasDays: 5 });
    expect(flag).toMatch(/No food logged in 3 days/);
  });
  it("flags low adherence with the actual percentage when logging is otherwise fine", () => {
    const flag = attentionFlagFor({ noLogDays: 0, noLogThreshold: 2, lowAdherence: true, avgAdherence: 0.42, heavyExtrasDays: 0 });
    expect(flag).toMatch(/42%/);
  });
  it("flags heavy unplanned extras when logging and adherence are both fine", () => {
    const flag = attentionFlagFor({ noLogDays: 0, noLogThreshold: 2, lowAdherence: false, avgAdherence: 0.9, heavyExtrasDays: 4 });
    expect(flag).toMatch(/4 of the last 7 days/);
  });
});

describe("suggestSavedMealsFromHistory", () => {
  const quick = (date, name, meal = "snack") => ({
    id: `${date}-${name}`, date, meal, name, foodId: null, qty: 1, unit: "serving",
    macros: { kcal: 380, protein: 32, carbs: 14, fat: 16 }, source: "quick", time: "16:00",
    planItemId: null, estimate: false, replaces: null, reason: null,
  });
  const searched = (date, name) => ({ ...quick(date, name), source: "search" });

  it("a client's own logged history never gets touched - this is a pure read", () => {
    const logs = { "2026-10-10": [quick("2026-10-10", "Post-workout shake")] };
    const before = JSON.stringify(logs);
    suggestSavedMealsFromHistory(logs);
    expect(JSON.stringify(logs)).toBe(before);
  });

  it("surfaces a quick-add name that recurs on 2+ distinct dates", () => {
    const logs = {
      "2026-10-10": [quick("2026-10-10", "Post-workout shake")],
      "2026-10-12": [quick("2026-10-12", "Post-workout shake")],
      "2026-10-14": [quick("2026-10-14", "Post-workout shake")],
    };
    const [sugg] = suggestSavedMealsFromHistory(logs);
    expect(sugg.name).toBe("Post-workout shake");
    expect(sugg.occurrences).toBe(3);
    expect(sugg.macros.kcal).toBe(380);
  });

  it("does not surface a name logged only once", () => {
    const logs = { "2026-10-10": [quick("2026-10-10", "One-off snack")] };
    expect(suggestSavedMealsFromHistory(logs)).toEqual([]);
  });

  it("ignores search/confirm/sub entries - only a client's own typed quick-adds count", () => {
    const logs = {
      "2026-10-10": [searched("2026-10-10", "Chicken and rice")],
      "2026-10-12": [searched("2026-10-12", "Chicken and rice")],
    };
    expect(suggestSavedMealsFromHistory(logs)).toEqual([]);
  });

  it("excludes a name already saved as a real meal", () => {
    const logs = {
      "2026-10-10": [quick("2026-10-10", "Post-workout shake")],
      "2026-10-12": [quick("2026-10-12", "Post-workout shake")],
    };
    expect(suggestSavedMealsFromHistory(logs, ["Post-workout Shake"])).toEqual([]);
  });

  it("ranks by frequency, then recency, and respects the limit", () => {
    const logs = {};
    ["2026-10-01", "2026-10-02"].forEach((d) => { logs[d] = [quick(d, "B")]; });
    ["2026-10-01", "2026-10-03", "2026-10-05"].forEach((d) => { logs[d] = [...(logs[d] || []), quick(d, "A")]; });
    const names = suggestSavedMealsFromHistory(logs, [], { limit: 1 }).map((s) => s.name);
    expect(names).toEqual(["A"]); // A occurs 3x vs B's 2x
  });
});

describe("weekly rotation - per-weekday meals and targets", () => {
  const base = { ...newPlanVersion({ version: 1, from: "2026-11-02", targets: { kcal: 1700, protein: 115, carbs: 0, fat: 0 } }), status: "published" };
  base.meals[0].items = [newPlanItem(foodRefFromRow(eggRow), 2, "piece")];
  const tueMeals = base.meals.map((m) => ({ ...m, items: m.key === "breakfast" ? [newPlanItem(foodRefFromRow(chickenRow), 100, "g")] : m.items }));
  const plan = { ...base, days: { "2": { label: "Rest day", targets: { kcal: 1600, protein: 115 }, meals: tueMeals }, "6": { label: "Dinner out" } } };

  it("numbers weekdays Mon=1 .. Sun=7 from the local date", () => {
    expect(dayOfWeekISO("2026-11-02")).toBe(1); // Monday
    expect(dayOfWeekISO("2026-11-08")).toBe(7); // Sunday
  });
  it("a weekday with an override gets its own meals, targets and label", () => {
    const tue = planForDate([plan], "2026-11-03");
    expect(tue.dayLabel).toBe("Rest day");
    expect(tue.targets.kcal).toBe(1600);
    expect(tue.meals[0].items[0].foodId).toBe("chk");
  });
  it("a weekday without an override (or with only a label) falls back to the default day", () => {
    const mon = planForDate([plan], "2026-11-02");
    expect(mon.meals[0].items[0].foodId).toBe("egg");
    expect(mon.targets.kcal).toBe(1700);
    const sat = planForDate([plan], "2026-11-07");
    expect(sat.dayLabel).toBe("Dinner out");
    expect(sat.meals[0].items[0].foodId).toBe("egg");
  });
  it("resolvePlanDayNum resolves the same way as resolvePlanDay, keyed by weekday number directly", () => {
    expect(resolvePlanDayNum(plan, 2).dayLabel).toBe("Rest day"); // Tuesday
    expect(resolvePlanDayNum(plan, 1).dayLabel).toBeUndefined(); // Monday - no override
    expect(resolvePlanDayNum(plan, 1).meals[0].items[0].foodId).toBe("egg");
  });
  it("planVersionForDate returns the stored version untouched, so the builder keeps the rotation", () => {
    const raw = planVersionForDate([plan], "2026-11-03");
    expect(raw.meals[0].items[0].foodId).toBe("egg");
    expect(Object.keys(raw.days)).toEqual(["2", "6"]);
    expect(nextDraftFrom(raw, "published").days).toBe(raw.days);
  });
  it("a plan without days behaves exactly as before", () => {
    expect(planForDate([base], "2026-11-03")).toBe(base);
  });
  it("cloning re-ids items inside the rotation and validation checks rotation meals", () => {
    const clone = cloneVersionWithNewIds(plan);
    expect(clone.days["2"].meals[0].items[0].id).not.toBe(plan.days["2"].meals[0].items[0].id);
    expect(clone.days["6"]).toEqual(plan.days["6"]); // label-only day has no meals to re-id
    const bad = { ...plan, days: { ...plan.days, "2": { ...plan.days["2"], meals: [{ ...tueMeals[0], items: [{ ...tueMeals[0].items[0], qty: 0 }] }] } } };
    expect(validatePlanVersion(bad).some((e) => e.startsWith("Tue ·"))).toBe(true);
  });
});

describe("nextMondayISO - the coach dashboard's 'effective from' date for check-in changes", () => {
  it("rolls forward a full week when today already is Monday", () => {
    expect(nextMondayISO("2026-11-02")).toBe("2026-11-09"); // 2026-11-02 is a Monday
  });
  it("otherwise finds the coming Monday within the week", () => {
    expect(nextMondayISO("2026-11-03")).toBe("2026-11-09"); // Tuesday -> next Monday
    expect(nextMondayISO("2026-11-08")).toBe("2026-11-09"); // Sunday -> the very next day
  });
});

describe("weeklyCheckinSuggestion - the coach dashboard's weekly check-in card", () => {
  const points = (vals) => vals.map((v, i) => ({ date: `2026-10-${String(i + 1).padStart(2, "0")}`, value: v }));

  it("keeps targets when there isn't enough weigh-in history", () => {
    expect(weeklyCheckinSuggestion([], 0.9).action).toBe("keep");
    expect(weeklyCheckinSuggestion(points([70]), 0.9).action).toBe("keep");
  });
  it("keeps targets below 75% on-plan regardless of the weight trend", () => {
    const fastLoss = points([72, 70]); // -2kg/week, way outside the 'keep' band
    expect(weeklyCheckinSuggestion(fastLoss, 0.5).action).toBe("keep");
    expect(weeklyCheckinSuggestion(fastLoss, 0.5).headline).toContain("Adherence first");
  });
  it("keeps targets when the trend is within the -0.25%..-1% bodyweight/week band at >=75% on-plan", () => {
    // 70kg bodyweight, -0.5kg/week = -0.71% - inside the band
    expect(weeklyCheckinSuggestion(points([70.5, 70]), 0.86).action).toBe("keep");
  });
  it("suggests adding 100 kcal when losing faster than 1% bodyweight/week", () => {
    // 70kg bodyweight, -1kg/week = -1.43% - faster than the band
    const r = weeklyCheckinSuggestion(points([71, 70]), 0.8);
    expect(r.action).toBe("add");
  });
  it("suggests cutting 100 kcal when weight has been flat for 2+ weeks at good adherence", () => {
    const r = weeklyCheckinSuggestion(points([70, 70, 70]), 0.8);
    expect(r.action).toBe("cut");
  });
  it("keeps targets when progress has only just started to flatten (one flat week, not two)", () => {
    // -0.71%/wk then flat - only the most recent week is flat, not 2 in a row
    expect(weeklyCheckinSuggestion(points([70.5, 70, 70]), 0.8).action).toBe("keep");
  });
});

describe("endPlans (Remove plan)", () => {
  it("ends the live plan yesterday, archives future ones, keeps history", async () => {
    const { endPlans, planForDate } = await import("./nutritionV2Math.js");
    const plans = [
      { id: "a", version: 1, status: "published", from: "2026-10-01", to: "2026-10-31", meals: [] },
      { id: "b", version: 2, status: "published", from: "2026-11-01", to: null, meals: [] },
      { id: "c", version: 3, status: "published", from: "2026-11-25", to: null, meals: [] },
      { id: "d", version: 4, status: "draft", from: "2026-11-20", meals: [] },
    ];
    const out = endPlans(plans, "2026-11-20");
    expect(out.find((p) => p.id === "a").to).toBe("2026-10-31");
    expect(out.find((p) => p.id === "b").to).toBe("2026-11-19");
    expect(out.find((p) => p.id === "c").status).toBe("archived");
    expect(out.find((p) => p.id === "d").status).toBe("draft");
    expect(planForDate(out, "2026-11-20")).toBeNull();
    expect(planForDate(out, "2026-11-19")).not.toBeNull();
  });
});
