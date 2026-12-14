// Pure data shaping for the client nutrition plan PDF (Dec 2026,
// Denis approved design): the whole Mon-Sun week with every planned
// meal, cheat day/meal included and badged, plus a grocery list
// totalled from the week's items. No React, no pdf-lib, no network,
// so every rule here is unit tested directly. planPdf.js renders
// this data; nothing here touches Supabase.
import { resolvePlanDayNum, mealTotals, roundMacros } from "./nutritionV2Math.js";
import { plateImageForMeal } from "./plateLibrary.js";

export const WEEKDAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export const WEEKDAY_SHORT = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const CHEAT_RE = /\bcheat\b|\bfree meal\b|\bfree day\b/i;

export function isCheatText(text) {
  return CHEAT_RE.test(String(text || ""));
}

// A cheat meal is flagged in its name or note ("Cheat meal: burger
// and fries", "Free meal with family"). A cheat day is flagged in
// the rotation day label. Either way it is shown in the PDF with a
// badge, never hidden (Denis, Dec 2026).
export function isCheatMeal(meal) {
  if (!meal) return false;
  return isCheatText(meal.name) || isCheatText(meal.note);
}
export function isCheatDayLabel(label) {
  return isCheatText(label);
}

// Imported meals keep their title as the first sentence of the note
// ("Eggs, whites and oats. 2 eggs, 4 whites, ..."). The rest of the
// note is the ingredient detail. Meals without a note fall back to
// their slot name and item list.
// Imported notes often end "..., 1 apple. 38g protein." The PDF
// prints kcal/protein on its own line under the ingredients, so a
// trailing protein figure in the detail would show protein twice
// (and waste a wrapped line). Strip only that trailing figure.
export function stripTrailingProtein(detail) {
  return String(detail || "")
    .replace(/[.\s]*\d+(?:\.\d+)?\s*g\s+protein\.?\s*$/i, "")
    .trim();
}

export function mealTitleAndDetail(meal) {
  const note = String(meal?.note || "").trim();
  const items = (meal?.items || []).map((it) => `${trimQty(it.qty)}${it.unit && it.unit !== "piece" ? it.unit : ""} ${it.name}`.trim());
  if (!note) return { title: meal?.name || "Meal", detail: stripTrailingProtein(items.join(", ")) };
  const dot = note.indexOf(". ");
  if (dot > 0 && dot < 80) {
    return { title: note.slice(0, dot).trim(), detail: stripTrailingProtein(note.slice(dot + 2).trim()) };
  }
  return { title: meal?.name || "Meal", detail: stripTrailingProtein(note) };
}

function trimQty(qty) {
  const n = Number(qty) || 0;
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 10) / 10);
}

// All seven weekdays resolved through the rotation, in order. Every
// planned meal with food (or a cheat flag) is included; empty slots
// (the usual no-snack placeholder) are dropped, cheat meals never.
export function buildWeekRows(plan) {
  if (!plan) return [];
  return WEEKDAY_NAMES.map((name, i) => {
    const dayNum = i + 1;
    const resolved = resolvePlanDayNum(plan, dayNum) || plan;
    const label = resolved.dayLabel || plan.days?.[String(dayNum)]?.label || "";
    const cheatDay = isCheatDayLabel(label);
    const meals = [...(resolved.meals || [])]
      .sort((a, b) => String(a.time || "").localeCompare(String(b.time || "")))
      .filter((m) => (m.items && m.items.length > 0) || isCheatMeal(m) || cheatDay)
      .map((meal) => {
        const { title, detail } = mealTitleAndDetail(meal);
        const totals = roundMacros(mealTotals(meal));
        return {
          key: meal.key,
          slot: meal.name || meal.key,
          time: meal.time || "",
          title,
          detail,
          items: meal.items || [],
          totals,
          image: plateImageForMeal(meal),
          cheat: cheatDay || isCheatMeal(meal),
        };
      });
    const dayTotals = meals.reduce(
      (t, m) => ({ kcal: t.kcal + m.totals.kcal, protein: t.protein + m.totals.protein, carbs: t.carbs + m.totals.carbs, fat: t.fat + m.totals.fat }),
      { kcal: 0, protein: 0, carbs: 0, fat: 0 },
    );
    return {
      dayNum,
      name,
      short: WEEKDAY_SHORT[i],
      label,
      cheatDay,
      targets: resolved.targets || plan.targets || {},
      meals,
      totals: dayTotals,
    };
  });
}

// Target boxes for the PDF header, derived from the plan itself:
// training and rest kcal from the rotation labels when present,
// protein from the plan targets. Falls back to the plan's own
// targets so a plain daily plan still renders sensibly.
export function planTargetBoxes(plan, weekRows) {
  const rows = weekRows || buildWeekRows(plan);
  const byLabel = (re) => rows.find((r) => re.test(r.label || "") && r.targets?.kcal);
  const training = byLabel(/train/i);
  const rest = byLabel(/rest/i);
  const base = plan?.targets || {};
  return {
    trainingKcal: Math.round(training?.targets.kcal || base.kcal || 0),
    restKcal: Math.round(rest?.targets.kcal || base.kcal || 0),
    protein: Math.round(base.protein || training?.targets.protein || rest?.targets.protein || 0),
    hasTrainingRest: Boolean(training && rest && training.targets.kcal !== rest.targets.kcal),
  };
}

// ---------- grocery list ----------

const GROUP_RULES = [
  ["Protein", /chicken|turkey|mutton|lamb|beef|pork|salmon|cod|tuna|prawn|shrimp|fish|egg|paneer|soya|edamame|tofu/i],
  ["Dairy", /yogh?urt|cottage|cheese|feta|milk|cream/i],
  ["Fruit and veg", /apple|banana|orange|berries|berry|pear|spinach|broccoli|pepper|courgette|zucchini|cauliflower|carrot|cabbage|mushroom|green bean|salad|cucumber|tomato|onion|avocado|vegetable|fruit/i],
  ["Pantry", /rice|basmati|quinoa|oat|lentil|chickpea|chapati|bread|toast|oil|almond|nut|flour|pasta/i],
];
export const GROCERY_GROUPS = ["Protein", "Dairy", "Fruit and veg", "Pantry", "Other"];

export function groceryGroupFor(name) {
  for (const [group, re] of GROUP_RULES) if (re.test(name || "")) return group;
  return "Other";
}

function cleanItemName(name) {
  return String(name || "")
    .replace(/\s*\((raw|cooked|dry|drained)\)\s*/gi, "")
    .replace(/\s+/g, " ")
    .trim();
}

// Total the week's items into a shopping list. Quantities sum by
// cleaned name + unit (grams stay grams, pieces stay pieces).
// Cheat meals are excluded so the totals stay clean; they are
// returned separately so the PDF can note them as not counted.
export function buildGroceryList(weekRows) {
  const totals = new Map();
  const cheatItems = [];
  for (const day of weekRows || []) {
    for (const meal of day.meals || []) {
      for (const item of meal.items || []) {
        const name = cleanItemName(item.name);
        if (!name) continue;
        const unit = item.unit || "g";
        const qty = Number(item.qty) || 0;
        if (meal.cheat) {
          cheatItems.push({ name, qty, unit, day: day.short });
          continue;
        }
        const key = `${name.toLowerCase()}|${unit}`;
        const existing = totals.get(key);
        if (existing) existing.qty += qty;
        else totals.set(key, { name, qty, unit, group: groceryGroupFor(name) });
      }
    }
  }
  const groups = GROCERY_GROUPS.map((group) => ({
    group,
    items: [...totals.values()]
      .filter((i) => i.group === group)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((i) => ({ ...i, qty: Math.round(i.qty * 10) / 10, label: groceryLabel(i) })),
  })).filter((g) => g.items.length > 0);
  return { groups, cheatItems, itemCount: totals.size };
}

export function groceryLabel(item) {
  const qty = trimQty(item.qty);
  if (item.unit === "piece") return `${item.name} x ${qty}`;
  if (item.unit === "g" && item.qty >= 1000) return `${item.name} ${(item.qty / 1000).toFixed(2).replace(/0$/, "")}kg`;
  return `${item.name} ${qty}${item.unit || ""}`;
}

// Freshness notes for seafood bought for later in the week.
export function freshnessNotes(weekRows) {
  const notes = [];
  const seen = new Set();
  for (const day of weekRows || []) {
    for (const meal of day.meals || []) {
      if (meal.cheat) continue;
      const text = `${meal.title} ${meal.detail} ${(meal.items || []).map((i) => i.name).join(" ")}`.toLowerCase();
      for (const food of ["prawns", "salmon", "cod"]) {
        if (text.includes(food) && !seen.has(food)) {
          seen.add(food);
          if (day.dayNum >= 4) notes.push(`Buy ${food} on ${day.name} for freshness.`);
        }
      }
    }
  }
  return notes;
}

export function groceryListText(clientName, grocery, notes) {
  const lines = [`${clientName || "Your"} grocery list`, ""];
  for (const { group, items } of grocery.groups) {
    lines.push(group.toUpperCase());
    for (const item of items) lines.push(`[ ] ${item.label}`);
    lines.push("");
  }
  for (const note of notes || []) lines.push(note);
  if (grocery.cheatItems.length) lines.push("Cheat meal items are not counted in this list.");
  return lines.join("\n").trim();
}
