import { describe, it, expect } from "vitest";
import { buildWeekRows, buildGroceryList, freshnessNotes, planTargetBoxes, isCheatMeal, mealTitleAndDetail, stripTrailingProtein, groceryLabel } from "./planPdfData.js";

const item = (name, qty, unit = "g", kcal = 100, protein = 10) => ({
  id: name, name, qty, unit, unitGrams: 1,
  snapshot: { kcal, protein, carbs: 10, fat: 2, basisGrams: qty },
});
const meal = (key, name, note, items, time = "12:30") => ({ key, name, note, time, items });

const plan = {
  version: 1, status: "published", from: "2026-12-14",
  targets: { kcal: 1785, protein: 155, carbs: 145, fat: 65 },
  meals: [
    meal("breakfast", "Breakfast", "Eggs, whites and oats. 2 eggs, 40g oats", [item("Egg", 100), item("Oats", 40)], "07:30"),
    meal("lunch", "Lunch", "Chicken and basmati. 220g chicken, 190g basmati", [item("Chicken breast (raw)", 220), item("Basmati rice (cooked)", 190)]),
    meal("snack", "Snack", "No snacks. Water only.", [], "16:00"),
    meal("dinner", "Dinner", "Mutton and red lentils. 200g mutton, 120g lentils", [item("Lean mutton (raw)", 200), item("Red lentils (cooked)", 120)], "19:00"),
  ],
  days: {
    1: { label: "Training day", targets: { kcal: 1785, protein: 155, carbs: 145, fat: 65 } },
    2: { label: "Rest day", targets: { kcal: 1695, protein: 155, carbs: 111, fat: 70 } },
    5: {
      label: "Training day",
      meals: [
        meal("breakfast", "Breakfast", "Greek yogurt bowl. 400g yogurt, berries", [item("Greek yogurt", 400), item("Berries", 100)], "07:30"),
        meal("dinner", "Dinner", "Salmon and quinoa. 200g salmon, 100g quinoa", [item("Salmon", 200), item("Quinoa (cooked)", 100)], "19:00"),
      ],
    },
    6: {
      label: "Cheat day",
      meals: [
        meal("lunch", "Lunch", "Cheat meal: burger and fries with family", [item("Burger", 1, "piece", 900, 40)]),
        meal("dinner", "Dinner", "Free meal, eat out", []),
      ],
    },
  },
};

describe("plan PDF week rows", () => {
  it("shows all Mon-Sun days with rotation and default fallback", () => {
    const week = buildWeekRows(plan);
    expect(week.map((d) => d.name)).toEqual(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]);
    expect(week[0].label).toBe("Training day");
    expect(week[0].meals.map((m) => m.title)).toEqual(["Eggs, whites and oats", "Chicken and basmati", "Mutton and red lentils"]);
    // Wednesday has no rotation entry: default meals.
    expect(week[2].meals).toHaveLength(3);
    // Empty snack slot dropped everywhere.
    expect(week.every((d) => d.meals.every((m) => m.key !== "snack"))).toBe(true);
  });

  it("includes cheat day and cheat meals, badged, with cheat picture", () => {
    const week = buildWeekRows(plan);
    const sat = week[5];
    expect(sat.cheatDay).toBe(true);
    expect(sat.meals).toHaveLength(2);
    expect(sat.meals.every((m) => m.cheat)).toBe(true);
    expect(sat.meals[0].image).toBe("/plates/plate-cheat-burger.webp");
    expect(sat.meals[1].image).toBe("/plates/plate-cheat-burger.webp");
    expect(isCheatMeal({ name: "Dinner", note: "free meal" })).toBe(true);
    expect(isCheatMeal({ name: "Dinner", note: "Chicken and rice" })).toBe(false);
  });

  it("every planned meal carries its exact plate picture", () => {
    const week = buildWeekRows(plan);
    expect(week[0].meals.map((m) => m.image)).toEqual([
      "/plates/plate-breakfast-eggs-oats.webp",
      "/plates/plate-lunch-chicken-basmati.webp",
      "/plates/plate-dinner-mutton-lentils.webp",
    ]);
    expect(week[4].meals.map((m) => m.image)).toEqual([
      "/plates/plate-swap-yogurt-bowl.webp",
      "/plates/plate-dinner-salmon-quinoa.webp",
    ]);
  });

  it("derives training/rest/protein target boxes", () => {
    expect(planTargetBoxes(plan)).toEqual({ trainingKcal: 1785, restKcal: 1695, protein: 155, hasTrainingRest: true });
  });

  it("strips duplicated trailing protein from detail", () => {
    expect(stripTrailingProtein("2 eggs, 40g oats, 1 apple. 38g protein.")).toBe("2 eggs, 40g oats, 1 apple");
    expect(stripTrailingProtein("220g chicken, 1/2 tsp oil.")).toBe("220g chicken, 1/2 tsp oil.");
    expect(mealTitleAndDetail({ name: "Breakfast", note: "Eggs and oats. 2 eggs, 40g oats. 38g protein.", items: [] }).detail)
      .toBe("2 eggs, 40g oats");
  });

  it("splits note title from ingredient detail", () => {
    expect(mealTitleAndDetail({ name: "Lunch", note: "Chicken and basmati. 220g chicken", items: [] }))
      .toEqual({ title: "Chicken and basmati", detail: "220g chicken" });
  });
});

describe("grocery list", () => {
  it("totals duplicates across the week, groups, cleans raw/cooked", () => {
    const grocery = buildGroceryList(buildWeekRows(plan));
    const flat = grocery.groups.flatMap((g) => g.items.map((i) => ({ ...i, group: g.group })));
    const chicken = flat.find((i) => i.name === "Chicken breast");
    // Default day repeats Mon, Tue, Wed, Thu, Sun = 5 x 220g.
    expect(chicken.qty).toBe(1100);
    expect(chicken.group).toBe("Protein");
    expect(chicken.label).toBe("Chicken breast 1.1kg");
    expect(flat.find((i) => i.name === "Greek yogurt").group).toBe("Dairy");
    expect(flat.find((i) => i.name === "Berries").group).toBe("Fruit and veg");
    expect(flat.find((i) => i.name === "Basmati rice").group).toBe("Pantry");
  });

  it("excludes cheat meal items from totals, lists them separately", () => {
    const grocery = buildGroceryList(buildWeekRows(plan));
    const flat = grocery.groups.flatMap((g) => g.items);
    expect(flat.some((i) => i.name === "Burger")).toBe(false);
    expect(grocery.cheatItems).toEqual([{ name: "Burger", qty: 1, unit: "piece", day: "Sat" }]);
  });

  it("keeps units separate and labels pieces", () => {
    expect(groceryLabel({ name: "Egg", qty: 16, unit: "piece" })).toBe("Egg x 16");
    expect(groceryLabel({ name: "Oil", qty: 155, unit: "ml" })).toBe("Oil 155ml");
  });

  it("notes freshness for late-week seafood", () => {
    expect(freshnessNotes(buildWeekRows(plan))).toEqual(["Buy salmon on Friday for freshness."]);
  });
});
