import { describe, it, expect } from "vitest";
import { fatSecretFoodRow, foodRefFromRow, newPlanItem, newSavedMeal, newMealItem } from "./nutritionV2Model.js";
import { itemMacros } from "./nutritionV2Math.js";

describe("fatSecretFoodRow", () => {
  const fsFood = { id: "12345", name: "Egg, large", brand: "" };
  const serving = { desc: "1 large egg (50g)", kcal: 70, protein: 6, carbs: 0.4, fats: 5, amount: "50", unit: "g" };

  it("round-trips through foodRefFromRow + newPlanItem to exactly the serving's own macros x quantity", () => {
    const row = fatSecretFoodRow(fsFood, serving);
    const foodRef = foodRefFromRow(row);
    const item = newPlanItem(foodRef, 2, row.unit); // 2 servings
    const macros = itemMacros(item);
    expect(macros.kcal).toBeCloseTo(140, 5);
    expect(macros.protein).toBeCloseTo(12, 5);
    expect(macros.fat).toBeCloseTo(10, 5);
  });

  it("falls back to 1g basis when FatSecret gives no metric gram amount", () => {
    const noMetric = { desc: "1 cup", kcal: 100, protein: 2, carbs: 20, fats: 1, amount: "", unit: "" };
    const row = fatSecretFoodRow(fsFood, noMetric);
    expect(row.basisGrams).toBe(1);
    const foodRef = foodRefFromRow(row);
    const item = newPlanItem(foodRef, 3, row.unit);
    expect(itemMacros(item).kcal).toBeCloseTo(300, 5); // still scales linearly with qty
  });

  it("prefixes the id so a FatSecret pick can never collide with a local library food id", () => {
    const row = fatSecretFoodRow(fsFood, serving);
    expect(row.id).toBe("fs:12345");
  });
});

describe("newSavedMeal / newMealItem", () => {
  it("sums the macros of its items automatically", () => {
    const items = [
      newMealItem({ name: "Whey protein", qty: 1, unit: "scoop", macros: { kcal: 120, protein: 24, carbs: 2, fat: 1 } }),
      newMealItem({ name: "Banana", qty: 1, unit: "piece", macros: { kcal: 105, protein: 1, carbs: 27, fat: 0 } }),
    ];
    const meal = newSavedMeal({ name: "Post-workout shake", mealType: "snack", items });
    expect(meal.macros).toEqual({ kcal: 225, protein: 25, carbs: 29, fat: 1 });
    expect(meal.items).toHaveLength(2);
    expect(meal.useCount).toBe(0);
  });

  it("a meal with no items yet has zero macros rather than throwing", () => {
    const meal = newSavedMeal({ name: "New meal" });
    expect(meal.macros).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
  });
});

import { normalizePlanVersion, normalizePlanMeals, parsePlanImport, MEAL_KEYS } from "./nutritionV2Model.js";
import { dayTotals, mealTotals, resolvePlanDayNum } from "./nutritionV2Math.js";
import { normalizePlans } from "../../lib/nutritionV2.js";

describe("normalizePlanVersion (crash-proof stored plans)", () => {
  it("fills missing targets; missing meals stay empty (builder pads to 4)", () => {
    const v = normalizePlanVersion({ id: "a", version: 2, status: "published", from: "2026-12-01" });
    expect(v.meals).toEqual([]);
    expect(v.targets).toEqual({ kcal: 0, protein: 0, carbs: 0, fat: 0 });
    expect(normalizePlanMeals(v.meals).map((m) => m.key)).toEqual(MEAL_KEYS);
  });

  it("a 2-meal plan stays 2 meals for client screens", () => {
    const v = normalizePlanVersion({ meals: [{ key: "lunch" }, { key: "breakfast" }] });
    expect(v.meals.map((m) => m.key)).toEqual(["breakfast", "lunch"]);
    v.meals.forEach((m) => { expect(m.items).toEqual([]); expect(m.time).toMatch(/^\d{2}:\d{2}$/); });
  });

  it("survives a meal without items / null items (the builder crash)", () => {
    const v = normalizePlanVersion({ meals: [{ key: "breakfast" }, { key: "lunch", items: null }, { key: "dinner", items: "nope" }] });
    expect(v.meals).toHaveLength(3);
    v.meals.forEach((m) => expect(Array.isArray(m.items)).toBe(true));
    expect(() => dayTotals(v)).not.toThrow();
  });

  it("merges stored meals by key, drops garbage items, keeps valid ones", () => {
    const v = normalizePlanVersion({
      targets: { kcal: "1785", protein: 155, carbs: -5, fat: "x" },
      meals: [
        { key: "lunch", time: "25:99", note: 42, items: [
          { name: "Chicken", qty: 220, unit: "g", unitGrams: 1, snapshot: { kcal: 165, protein: 31, carbs: 0, fat: 3.6, basisGrams: 100 } },
          { name: "", qty: 1 }, { qty: 2 }, null, "junk", { name: "Zero", qty: 0 },
        ] },
        { key: "brunch", items: [{ name: "Nope", qty: 1 }] },
      ],
    });
    expect(v.targets).toEqual({ kcal: 1785, protein: 155, carbs: 0, fat: 0 });
    const lunch = v.meals.find((m) => m.key === "lunch");
    expect(lunch.time).toBe("12:30");
    expect(lunch.note).toBe("");
    expect(lunch.items).toHaveLength(1);
    expect(mealTotals(lunch).protein).toBeCloseTo(68.2, 5);
  });

  it("normalizes partial days without letting label-only days blank the meals", () => {
    const v = normalizePlanVersion({
      meals: [{ key: "breakfast", items: [{ name: "Eggs", qty: 1, snapshot: { kcal: 70, protein: 6, carbs: 0, fat: 5, basisGrams: 1 } }] }],
      days: {
        1: { label: "Training day", meals: [{ key: "dinner" }] },
        2: { label: "Rest day" },
        9: { label: "Bogus" },
        3: "garbage",
      },
    });
    expect(Object.keys(v.days).sort()).toEqual(["1", "2"]);
    expect(v.days[1].meals.map((m) => m.key)).toEqual(["dinner"]);
    expect(v.days[1].meals.every((m) => Array.isArray(m.items))).toBe(true);
    expect(v.days[2].meals).toBeUndefined();
    // Label-only Tuesday resolves to the default meals, not empty ones.
    expect(resolvePlanDayNum(v, 2).meals[0].items).toHaveLength(1);
  });

  it("drops garbage versions and never lets an unknown status go live", () => {
    const plans = normalizePlans([null, "junk", 42, { status: "live", meals: [] }, { status: "published", from: "2026-12-01" }]);
    expect(plans).toHaveLength(2);
    expect(plans[0].status).toBe("draft");
    expect(plans[1].status).toBe("published");
    expect(normalizePlans("nope")).toEqual([]);
    expect(normalizePlans(undefined)).toEqual([]);
  });
});

describe("parsePlanImport", () => {
  const file = {
    name: "Test plan",
    targets: { kcal: 1785, protein: 155, carbs: 145, fat: 65 },
    meals: [
      { key: "breakfast", note: "Eggs and oats", items: [{ name: "Eggs and oats", qty: 1, unit: "serving", macros: { kcal: 520, protein: 38, carbs: 55, fat: 16 } }] },
      { key: "lunch", items: [{ name: "Chicken and rice", qty: 2, unit: "serving", macros: { kcal: 760, protein: 60, carbs: 62, fat: 24 } }] },
    ],
    days: {
      2: { label: "Rest day", targets: { kcal: 1695, protein: 155, carbs: 111, fat: 70 },
           meals: [{ key: "dinner", items: [{ name: "Cod", macros: { kcal: 600, protein: 55, carbs: 40, fat: 22 } }] }] },
    },
  };

  it("item macros are totals for the qty and day totals compute exactly", () => {
    const p = parsePlanImport(file);
    expect(p.name).toBe("Test plan");
    expect(p.meals.map((m) => m.key)).toEqual(MEAL_KEYS);
    const totals = dayTotals(p);
    expect(totals.kcal).toBeCloseTo(1280, 5);
    expect(totals.protein).toBeCloseTo(98, 5);
    expect(totals.carbs).toBeCloseTo(117, 5);
    expect(totals.fat).toBeCloseTo(40, 5);
    const tue = resolvePlanDayNum(p, 2);
    expect(tue.targets.kcal).toBe(1695);
    expect(dayTotals(tue).kcal).toBeCloseTo(600, 5);
  });

  it("defaults the default day to Monday when only days are given", () => {
    const p = parsePlanImport({ days: { 1: { targets: { kcal: 1000 }, meals: [{ key: "lunch", items: [{ name: "X", macros: { kcal: 1000, protein: 50, carbs: 100, fat: 30 } }] }] } } });
    expect(dayTotals(p).kcal).toBeCloseTo(1000, 5);
    expect(p.targets.kcal).toBe(1000);
  });

  it("rejects invalid files with coach-readable errors", () => {
    expect(() => parsePlanImport(null)).toThrow(/not a plan/);
    expect(() => parsePlanImport({})).toThrow(/no meals/);
    expect(() => parsePlanImport({ meals: [{ key: "brunch", items: [] }] })).toThrow(/meal key/);
    expect(() => parsePlanImport({ meals: [{ key: "lunch", items: [{ qty: 1, macros: {} }] }] })).toThrow(/needs a name/);
    expect(() => parsePlanImport({ meals: [{ key: "lunch", items: [{ name: "X", qty: 0, macros: {} }] }] })).toThrow(/qty/);
    expect(() => parsePlanImport({ meals: [{ key: "lunch", items: [{ name: "X" }] }] })).toThrow(/macros are missing/);
    expect(() => parsePlanImport({ days: { 8: { meals: [] } } })).toThrow(/days key/);
    expect(() => parsePlanImport({ targets: { kcal: -1 }, meals: [] })).toThrow(/targets\.kcal/);
  });
});
