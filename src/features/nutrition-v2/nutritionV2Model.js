// Nutrition v2 - the unified food-log/macros/prescribed-plan replacement
// (DECISIONS.md "Nutrition redesign"). Plain-JS factories, same convention
// as the feature it replaces (nutrition-plan/planModel.js) - this codebase
// has no TypeScript tooling, so a hand-written validator matches every
// other structured document here rather than introducing one.
//
// Adapted from the interactive prototype read directly from Denis's
// claude.ai/design project "Forge Nutrition coaching tab"
// (Forge Nutrition.dc.html) via the DesignSync tool - that file's own
// renderVals()/status()/confirmMeal()/etc. are the source of truth for
// every rule encoded here, just restated as plain exported functions
// instead of being embedded inline in one render method.
import { uid } from "../../lib/uid.js";
import { matchPlateForMeal, validPlateImage } from "./plateLibrary.js";

export const MEAL_KEYS = ["breakfast", "lunch", "dinner", "snack"];
export const MEAL_NAMES = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner", snack: "Snack", other: "Other" };
export const LOG_SOURCES = ["confirm", "search", "quick", "photo", "sub"];
export const PLAN_STATUSES = ["draft", "published", "archived"];
const DEFAULT_TIME = { breakfast: "07:30", lunch: "12:30", dinner: "19:00", snack: "16:00" };
// Ported from the retired nutrition-plan feature's planModel.js (same
// Foods screen, FoodsLibraryScreen.jsx, just relocated here) rather than
// left behind on a file that's being deleted.
export const FOOD_CATEGORIES = ["protein", "carb", "fat", "veg", "fruit", "dairy", "drink", "snack", "other"];
export const FOOD_UNITS = ["g", "ml", "piece"];

export function emptyMacros() { return { kcal: 0, protein: 0, carbs: 0, fat: 0 }; }

// ---------- foods ----------
// Richer than the old per-100g-only library: a food's stated macros are
// "per basisGrams" (100g for most, but a container/scoop/egg/tbsp food can
// state its macros per-serving directly), and `servings` lists every unit
// a coach/client can type a quantity in, each with its own gram weight.
// normalizeFoodRow() upgrades last session's per-100g/ml/piece-only rows
// losslessly - no migration write needed, just a read-time default.
export function normalizeFoodRow(food) {
  if (food.basisGrams && food.servings?.length) return food;
  const unit = food.unit || "g";
  const servingLabel = unit === "ml" ? "ml" : unit === "piece" ? "piece" : "g";
  const servingGrams = unit === "piece" ? (food.pieceGrams || 1) : 1;
  return {
    ...food,
    basisGrams: 100,
    servings: [{ label: servingLabel, grams: servingGrams }, ...(servingLabel !== "g" ? [{ label: "g", grams: 1 }] : [])],
  };
}
// foodRow = a normalized row from the coach's food library (trainer_data "foods").
export function foodRefFromRow(foodRow) {
  const food = normalizeFoodRow(foodRow);
  return {
    foodId: food.id, name: food.name, brand: food.brand || null,
    basisGrams: food.basisGrams,
    macros: { kcal: food.kcal, protein: food.protein, carbs: food.carbs, fat: food.fat },
    servings: food.servings,
  };
}
export function unitGramsFor(food, unitLabel) {
  const s = (food.servings || []).find((x) => x.label === unitLabel);
  return s ? s.grams : 1;
}
// A FatSecret search result, picked with one specific serving (see
// lib/fatsecret.js's getFoodServings), reshaped into the same "raw food
// row" input normalizeFoodRow()/foodRefFromRow() already expect from the
// coach's own food library - so every call site that adds a food (plan
// items, log entries) can treat a FatSecret pick exactly like a local
// library pick, with no separate code path. basisGrams/servings are set
// directly (skipping normalizeFoodRow's unit-guessing default) so the
// macros stay exactly what FatSecret reported for that serving: qty (how
// many of that serving) * unitGrams (that serving's own gram weight) /
// basisGrams (the same gram weight) reduces to exactly qty either way.
export function fatSecretFoodRow(fsFood, serving) {
  const grams = Number(serving.amount) || 1;
  const label = serving.desc || "serving";
  return {
    id: `fs:${fsFood.id}`, name: fsFood.name, brand: fsFood.brand || "", unit: label,
    kcal: serving.kcal, protein: serving.protein, carbs: serving.carbs, fat: serving.fats,
    basisGrams: grams, servings: [{ label, grams }],
  };
}

// ---------- plan items / meals / versions ----------
// A plan item snapshots both the macros AND the grams-per-unit at the
// moment it's added - never a live food-library lookup - so editing or
// archiving a food later never changes a historical plan or log (same
// principle as the feature this replaces).
export function newPlanItem(food, qty, unit) {
  return {
    id: uid(), foodId: food.foodId, name: food.name, qty, unit,
    unitGrams: unitGramsFor(food, unit),
    snapshot: { ...food.macros, basisGrams: food.basisGrams },
  };
}
export function newPlanMeal(key, time, note = "") {
  return { key, name: MEAL_NAMES[key] || key, time: time || DEFAULT_TIME[key] || "12:00", note, items: [] };
}
export function newPlanVersion({ version = 1, from = null, targets } = {}) {
  return {
    id: uid(), version, status: "draft", from, to: null, published: null,
    targets: targets || emptyMacros(),
    meals: MEAL_KEYS.map((k) => newPlanMeal(k)),
  };
}
export function cloneVersionWithNewIds(version) {
  const cloneMeals = (meals) => meals.map((m) => ({ ...m, items: m.items.map((it) => ({ ...it, id: uid() })) }));
  const days = version.days
    ? Object.fromEntries(Object.entries(version.days).map(([k, d]) => [k, { ...d, ...(Array.isArray(d.meals) ? { meals: cloneMeals(d.meals) } : {}) }]))
    : undefined;
  return { ...version, id: uid(), meals: cloneMeals(version.meals), ...(days ? { days } : {}) };
}

// ---------- crash-proof normalization of stored plans ----------
// Stored plan JSON can be legacy, half-written or hand-edited (a meal
// with no `items` crashed the builder: "undefined is not an object
// (evaluating 'e.items')"). Every consumer reads plans through
// normalizePlans (lib/nutritionV2.js), which runs each version through
// here, so the shape below is guaranteed everywhere: numeric targets,
// the plan's own meals in MEAL_KEYS order, each with a valid HH:MM time,
// a string note and an items array of valid items. Garbage entries are
// dropped, never thrown on. Unknown extra fields on the version (name,
// published, ...) are preserved.
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const numOr0 = (v) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : 0; };
export function normalizeMacros(raw) {
  const m = isObj(raw) ? raw : {};
  return { kcal: numOr0(m.kcal), protein: numOr0(m.protein), carbs: numOr0(m.carbs), fat: numOr0(m.fat) };
}
function normalizePlanItem(raw) {
  if (!isObj(raw) || typeof raw.name !== "string" || !raw.name.trim()) return null;
  const qty = Number(raw.qty);
  if (!(qty > 0)) return null;
  const snap = isObj(raw.snapshot) ? raw.snapshot : {};
  return {
    id: typeof raw.id === "string" && raw.id ? raw.id : uid(),
    foodId: raw.foodId ?? null,
    name: raw.name,
    qty,
    unit: typeof raw.unit === "string" && raw.unit ? raw.unit : "g",
    unitGrams: numOr0(raw.unitGrams) || 1,
    snapshot: { ...normalizeMacros(snap), basisGrams: numOr0(snap.basisGrams) || 100 },
  };
}
// Pads to all 4 MEAL_KEYS - for the builder editor and imports, which
// always work with the full set.
export function normalizePlanMeals(rawMeals) {
  const stored = Array.isArray(rawMeals) ? rawMeals : [];
  return MEAL_KEYS.map((key) => {
    const m = stored.find((x) => isObj(x) && x.key === key) || {};
    return {
      key,
      name: typeof m.name === "string" && m.name.trim() ? m.name : MEAL_NAMES[key],
      time: TIME_RE.test(m.time || "") ? m.time : DEFAULT_TIME[key],
      note: typeof m.note === "string" ? m.note : "",
      // Plate picture: valid path kept, explicit null kept (coach chose
      // no picture), anything else dropped to absent = auto-match.
      ...(validPlateImage(m.image) ? { image: validPlateImage(m.image) } : m.image === null ? { image: null } : {}),
      items: (Array.isArray(m.items) ? m.items : []).map(normalizePlanItem).filter(Boolean),
    };
  });
}
// Stored-plan variant: only the meals the plan actually has (a 2-meal
// plan must stay 2 meals for client screens/adherence), each made safe.
function normalizeStoredMeals(rawMeals) {
  if (!Array.isArray(rawMeals)) return [];
  const present = new Set(rawMeals.filter((m) => isObj(m) && MEAL_KEYS.includes(m.key)).map((m) => m.key));
  return normalizePlanMeals(rawMeals).filter((m) => present.has(m.key));
}
function normalizePlanDays(rawDays) {
  if (!isObj(rawDays)) return undefined;
  const days = {};
  for (const k of ["1", "2", "3", "4", "5", "6", "7"]) {
    const d = rawDays[k];
    if (!isObj(d)) continue;
    // Only carry meals/targets the stored day actually had: a label-only
    // day must not override the default meals with empty ones
    // (resolvePlanDayNum checks day.meals.length).
    days[k] = {
      ...(typeof d.label === "string" && d.label ? { label: d.label } : {}),
      ...(isObj(d.targets) ? { targets: normalizeMacros(d.targets) } : {}),
      ...(Array.isArray(d.meals) ? { meals: normalizeStoredMeals(d.meals) } : {}),
    };
  }
  return Object.keys(days).length ? days : undefined;
}
export function normalizePlanVersion(raw, fallbackVersion = 1) {
  if (!isObj(raw)) return null;
  const days = normalizePlanDays(raw.days);
  const { days: _rawDays, meals: _rawMeals, targets: _rawTargets, ...rest } = raw;
  return {
    ...rest,
    id: typeof raw.id === "string" && raw.id ? raw.id : uid(),
    version: Number.isFinite(Number(raw.version)) && Number(raw.version) > 0 ? Number(raw.version) : fallbackVersion,
    // An unknown status must never go live by accident.
    status: PLAN_STATUSES.includes(raw.status) ? raw.status : "draft",
    from: typeof raw.from === "string" && raw.from ? raw.from : null,
    to: typeof raw.to === "string" && raw.to ? raw.to : null,
    targets: normalizeMacros(raw.targets),
    meals: normalizeStoredMeals(raw.meals),
    ...(days ? { days } : {}),
  };
}

// ---------- plan import (coach imports a JSON file into the draft) ----------
// Format:
// {
//   "name": "Sudharsan weekly plan",              // optional
//   "targets": { "kcal": 1785, "protein": 155, "carbs": 145, "fat": 65 },
//   "meals": [ { "key": "breakfast", "name": "Breakfast", "time": "07:30",
//                "note": "...", "image": "/plates/plate-....webp", "items": [
//                  { "name": "Eggs and oats", "qty": 1, "unit": "serving",
//                    "macros": { "kcal": 520, "protein": 38, "carbs": 55, "fat": 16 } } ] } ],
//   "days": { "1": { "label": "Training day", "targets": {...}, "meals": [...] }, ... "7": {...} }
// }
// Item `macros` are the TOTAL for that item's qty (not per 100g). The
// conversion sets snapshot = macros and basisGrams = qty with
// unitGrams 1, so itemMacros' factor is exactly 1 and totals come out
// as written; editing qty later scales proportionally. Throws an Error
// with a coach-readable message on anything invalid.
function importItem(raw, where) {
  if (!isObj(raw) || typeof raw.name !== "string" || !raw.name.trim()) throw new Error(`${where}: every item needs a name.`);
  const qty = raw.qty === undefined ? 1 : Number(raw.qty);
  if (!(qty > 0)) throw new Error(`${where} / ${raw.name}: qty must be greater than 0.`);
  if (!isObj(raw.macros)) throw new Error(`${where} / ${raw.name}: macros are missing.`);
  for (const k of ["kcal", "protein", "carbs", "fat"]) {
    const v = raw.macros[k];
    if (v !== undefined && !(Number.isFinite(Number(v)) && Number(v) >= 0)) throw new Error(`${where} / ${raw.name}: macros.${k} must be a number 0 or more.`);
  }
  return {
    id: uid(), foodId: null, name: raw.name, qty,
    unit: typeof raw.unit === "string" && raw.unit ? raw.unit : "serving",
    unitGrams: 1,
    snapshot: { ...normalizeMacros(raw.macros), basisGrams: qty },
  };
}
function importMeals(rawMeals, where) {
  if (!Array.isArray(rawMeals)) throw new Error(`${where}: meals must be a list.`);
  const seen = new Set();
  for (const m of rawMeals) {
    if (!isObj(m) || !MEAL_KEYS.includes(m.key)) throw new Error(`${where}: meal key must be one of ${MEAL_KEYS.join(", ")}.`);
    if (seen.has(m.key)) throw new Error(`${where}: duplicate ${m.key} meal.`);
    seen.add(m.key);
    if (m.items !== undefined && !Array.isArray(m.items)) throw new Error(`${where} / ${m.key}: items must be a list.`);
    if (m.image !== undefined && m.image !== null && !validPlateImage(m.image)) throw new Error(`${where} / ${m.key}: image must be a /plates/...webp path or null.`);
  }
  return normalizePlanMeals(rawMeals.map((m) => ({
    ...m,
    items: (m.items || []).map((it) => importItem(it, `${where} / ${MEAL_NAMES[m.key]}`)),
  }))).map((meal) => {
    // Every meal gets a picture: auto-assign from the plate library
    // when the file did not specify one (explicit null = none).
    if (meal.image !== undefined || !meal.items.length) return meal;
    const plate = matchPlateForMeal(meal);
    return plate ? { ...meal, image: plate.src } : meal;
  });
}
function importTargets(raw, where) {
  if (raw === undefined) return undefined;
  if (!isObj(raw)) throw new Error(`${where}: targets must be an object.`);
  for (const k of ["kcal", "protein", "carbs", "fat"]) {
    const v = raw[k];
    if (v !== undefined && !(Number.isFinite(Number(v)) && Number(v) >= 0)) throw new Error(`${where}: targets.${k} must be a number 0 or more.`);
  }
  return normalizeMacros(raw);
}
export function parsePlanImport(raw) {
  if (!isObj(raw)) throw new Error("That file is not a plan. Expected a JSON object with meals and targets.");
  const hasMeals = raw.meals !== undefined;
  const hasDays = raw.days !== undefined;
  if (!hasMeals && !hasDays) throw new Error("That file has no meals. Expected \"meals\" and/or \"days\" (1 = Monday to 7 = Sunday).");
  let days;
  if (hasDays) {
    if (!isObj(raw.days)) throw new Error("days must be an object keyed 1 (Monday) to 7 (Sunday).");
    days = {};
    const DAY_NAMES = { 1: "Mon", 2: "Tue", 3: "Wed", 4: "Thu", 5: "Fri", 6: "Sat", 7: "Sun" };
    for (const [k, d] of Object.entries(raw.days)) {
      if (!DAY_NAMES[k]) throw new Error(`days key "${k}" is invalid. Use 1 (Monday) to 7 (Sunday).`);
      if (!isObj(d)) throw new Error(`${DAY_NAMES[k]}: day must be an object.`);
      days[k] = {
        ...(typeof d.label === "string" && d.label ? { label: d.label } : {}),
        ...(d.targets !== undefined ? { targets: importTargets(d.targets, DAY_NAMES[k]) } : {}),
        ...(d.meals !== undefined ? { meals: importMeals(d.meals, DAY_NAMES[k]) } : {}),
      };
    }
    if (!Object.keys(days).length) throw new Error("days is empty. Use keys 1 (Monday) to 7 (Sunday).");
  }
  // Default day: explicit meals, else Monday's (or the first day's) so
  // the builder's default-day editor shows real food, not blanks.
  const firstDayMeals = days && (days["1"]?.meals || Object.values(days).find((d) => d.meals)?.meals);
  const meals = hasMeals ? importMeals(raw.meals, "Plan") : firstDayMeals;
  if (!meals) throw new Error("No meals found in that file.");
  const targets = importTargets(raw.targets, "Plan") || days?.["1"]?.targets || Object.values(days || {}).find((d) => d.targets)?.targets || emptyMacros();
  return {
    name: typeof raw.name === "string" && raw.name.trim() ? raw.name.trim() : "",
    targets, meals, ...(days ? { days } : {}),
  };
}

export function validatePlanVersion(plan) {
  const errors = [];
  if (!plan || typeof plan !== "object") return ["Plan is missing."];
  if (!plan.from) errors.push("Plan needs an effective-from date.");
  if (!PLAN_STATUSES.includes(plan.status)) errors.push("Invalid plan status.");
  const DAY_NAMES = { 1: "Mon", 2: "Tue", 3: "Wed", 4: "Thu", 5: "Fri", 6: "Sat", 7: "Sun" };
  const checkMeals = (meals, prefix) => (meals || []).forEach((m) => {
    if (m.image !== undefined && m.image !== null && !validPlateImage(m.image)) errors.push(`${prefix}${m.name}: image must be a /plates/...webp path or null.`);
    if (!TIME_RE.test(m.time || "")) errors.push(`${prefix}${m.name}: time "${m.time}" isn't HH:MM (24h).`);
    (m.items || []).forEach((it) => {
      if (!(Number(it.qty) > 0)) errors.push(`${prefix}${m.name} / ${it.name}: amount must be greater than 0.`);
    });
  });
  checkMeals(plan.meals, "");
  Object.entries(plan.days || {}).forEach(([k, d]) => checkMeals(d?.meals, `${DAY_NAMES[k] || k} · `));
  return errors;
}

// ---------- log entries ----------
// One flat per-date array, covering confirmed-planned, edited-portion,
// substituted AND free (search/quick/photo) entries alike - the whole
// point of the redesign being ONE unified log instead of three separate
// stores. macros is always a frozen value computed at write time, never
// re-derived from qty later, matching how plan items snapshot too.
export function newLogEntry({ date, meal, name, foodId = null, qty = null, unit = null, macros, source, time, planItemId = null, estimate = false, replaces = null, reason = null, photo = null }) {
  if (!LOG_SOURCES.includes(source)) throw new Error(`Invalid log source: ${source}`);
  return { id: uid(), date, meal, name, foodId, qty, unit, macros: { ...emptyMacros(), ...macros }, source, time, planItemId, estimate, replaces, reason, photo };
}

// ---------- saved meals (client-built, DECISIONS.md "warm redesign") ----------
// A reusable combo of items a client has built themselves (via the meal
// builder, or promoted from a repeated quick-add - see
// nutritionV2Math.js's suggestSavedMealsFromHistory), so logging it again
// is one tap instead of re-adding every ingredient. `items` are shaped
// like log-entry ingredients (own qty/unit/macros each, not a plan-item
// snapshot) since a saved meal is replayed straight into the log, never
// through a plan. Entirely independent of nutrition_v2_logs - saving,
// editing or deleting a meal here never reads or writes a client's
// logged history.
export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack", "any"];
function sumItemMacros(items) {
  return (items || []).reduce((t, it) => ({
    kcal: t.kcal + (it.macros?.kcal || 0), protein: t.protein + (it.macros?.protein || 0),
    carbs: t.carbs + (it.macros?.carbs || 0), fat: t.fat + (it.macros?.fat || 0),
  }), emptyMacros());
}
export function newSavedMeal({ name, mealType = "any", items = [] }) {
  return { id: uid(), name, mealType, items, macros: sumItemMacros(items), useCount: 0, lastUsedAt: null, createdAt: new Date().toISOString() };
}
export function newMealItem({ foodId = null, name, qty, unit, macros }) {
  return { id: uid(), foodId, name, qty, unit, macros: { ...emptyMacros(), ...macros } };
}
