// Forge plate library: one consistent top-down plate photo per meal
// type, reused across every client plan (Denis, Dec 2026: "every meal
// to have a picture, pictures become small on swaps to show more
// options"). Images live in public/plates/ so they ship with the app
// and work offline in the PWA cache like other static assets.
//
// A plan meal carries `image`: a path string the coach picked, `null`
// when the coach explicitly chose no picture, or absent/undefined for
// older plans, which auto-match from the meal's note + item names at
// render/import time. matchPlateForMeal is that matcher; it reads the
// note first because imported meals keep their title there
// ("Eggs, whites and oats. 2 eggs, ...") while meal.name is just
// "Breakfast".
const plate = (id, label, keywords) => ({ id, label, src: `/plates/${id}.webp`, keywords });

export const PLATE_LIBRARY = [
  plate("plate-breakfast-eggs-oats", "Eggs and oats", ["egg", "oats"]),
  plate("plate-swap-yogurt-bowl", "Greek yogurt bowl", ["yogurt", "berries"]),
  plate("plate-breakfast-cottage-cheese-eggs", "Cottage cheese and eggs", ["cottage cheese", "egg"]),
  plate("plate-breakfast-paneer-bhurji", "Paneer bhurji", ["paneer", "chapati"]),
  plate("plate-breakfast-soya-upma", "Soya upma", ["soya", "upma"]),
  plate("plate-lunch-chicken-basmati", "Chicken and basmati", ["chicken", "basmati"]),
  plate("plate-lunch-turkey-quinoa", "Turkey and quinoa", ["turkey", "quinoa"]),
  plate("plate-lunch-tuna-chickpeas", "Tuna and chickpeas", ["tuna", "chickpeas"]),
  plate("plate-lunch-turkey-basmati", "Turkey and basmati", ["turkey", "basmati"]),
  plate("plate-lunch-chicken-chickpeas", "Chicken and chickpeas", ["chicken", "chickpeas"]),
  plate("plate-dinner-mutton-lentils", "Mutton and lentils", ["mutton", "lentils"]),
  plate("plate-dinner-chicken-coconut-curry", "Chicken coconut curry", ["chicken", "coconut"]),
  plate("plate-dinner-prawns-edamame", "Prawns and edamame", ["prawns", "edamame"]),
  plate("plate-dinner-salmon-quinoa", "Salmon and quinoa", ["salmon", "quinoa"]),
  plate("plate-dinner-cod-basmati", "Cod and basmati", ["cod", "basmati"]),
  plate("plate-dinner-chicken-lentils", "Chicken and lentils", ["chicken", "lentils"]),
  plate("plate-breakfast-idli-sambar", "Idli and sambar", ["idli", "sambar"]),
  plate("plate-breakfast-puttu-cherupayar", "Puttu and cherupayar", ["puttu", "cherupayar"]),
  plate("plate-breakfast-appam-egg-roast", "Appam and egg roast", ["appam", "egg roast"]),
  plate("plate-breakfast-dosa-egg-bhurji", "Dosa and egg bhurji", ["dosa", "egg bhurji"]),
  plate("plate-breakfast-eggs-only", "Eggs only", ["eggs", "egg whites"]),
  plate("plate-lunch-chicken-potato-broccoli", "Chicken potato broccoli", ["chicken", "potato", "broccoli"]),
  plate("plate-dinner-yogurt-veggies", "Greek yogurt and veggies", ["greek yogurt", "veggies"]),
  plate("plate-cheat-burger", "Cheat meal", ["cheat", "burger", "pizza", "free meal"]),
];

const byId = Object.fromEntries(PLATE_LIBRARY.map((p) => [p.id, p]));

// Ordered, most specific first: soya upma also mentions cottage cheese,
// cottage-cheese breakfast also mentions eggs, coconut curry also
// mentions basmati, so the distinguishing food must win.
const RULES = [
  [/\bcheat\b|burger|pizza|\bfree meal\b/, "plate-cheat-burger"],
  [/idli|sambar/, "plate-breakfast-idli-sambar"],
  [/puttu|cherupayar|kadala/, "plate-breakfast-puttu-cherupayar"],
  [/appam|idiyappam/, "plate-breakfast-appam-egg-roast"],
  [/dosa/, "plate-breakfast-dosa-egg-bhurji"],
  [/chemmeen/, "plate-dinner-prawns-edamame"],
  [/seer fish|pomfret|fish curry/, "plate-dinner-cod-basmati"],
  [/soya|upma/, "plate-breakfast-soya-upma"],
  [/paneer/, "plate-breakfast-paneer-bhurji"],
  [/greek yogh?urt.*(veg|salad)|(veg|salad).*greek yogh?urt/, "plate-dinner-yogurt-veggies"],
  [/yogh?urt/, "plate-swap-yogurt-bowl"],
  [/cottage/, "plate-breakfast-cottage-cheese-eggs"],
  [/prawn|shrimp/, "plate-dinner-prawns-edamame"],
  [/salmon/, "plate-dinner-salmon-quinoa"],
  [/\bcod\b/, "plate-dinner-cod-basmati"],
  [/tuna/, "plate-lunch-tuna-chickpeas"],
  [/mutton|lamb/, "plate-dinner-mutton-lentils"],
  [/coconut/, "plate-dinner-chicken-coconut-curry"],
  [/chicken.*chickpea|chickpea.*chicken/, "plate-lunch-chicken-chickpeas"],
  [/chicken.*lentil|lentil.*chicken/, "plate-dinner-chicken-lentils"],
  [/turkey.*quinoa|quinoa.*turkey/, "plate-lunch-turkey-quinoa"],
  [/turkey.*(basmati|rice)|(basmati|rice).*turkey/, "plate-lunch-turkey-basmati"],
  [/chicken.*(basmati|rice)|(basmati|rice).*chicken/, "plate-lunch-chicken-basmati"],
  [/chicken.*potato|potato.*chicken/, "plate-lunch-chicken-potato-broccoli"],
  [/egg whites|whole eggs/, "plate-breakfast-eggs-only"],
  [/egg/, "plate-breakfast-eggs-oats"],
];

export function mealPlateText(meal) {
  if (!meal || typeof meal !== "object") return "";
  const items = Array.isArray(meal.items) ? meal.items.map((it) => it?.name || "") : [];
  return [meal.name || "", meal.note || "", ...items].join(" ").toLowerCase();
}

// Best library plate for a meal, or null when nothing matches (empty
// snack, free-log meal, a food we have no plate for yet). Never throws.
export function matchPlateForMeal(meal) {
  if (!meal || typeof meal !== "object") return null;
  // A cheat meal may carry no items, just a note. It still gets its
  // picture. Other empty slots (no-snack placeholder) match nothing
  // because their note names no food.
  if ((!Array.isArray(meal.items) || meal.items.length === 0) && !meal.note) return null;
  const text = mealPlateText(meal);
  for (const [re, id] of RULES) if (re.test(text)) return byId[id];
  return null;
}

// The picture to show for a meal: the coach's explicit choice wins
// (string = that picture, null = deliberately none); absent image
// auto-matches so plans written before plate pictures still show one.
export function plateImageForMeal(meal) {
  if (!meal || typeof meal !== "object") return null;
  if (typeof meal.image === "string" && meal.image) return meal.image;
  if (meal.image === null) return null;
  return matchPlateForMeal(meal)?.src || null;
}

// Only app-local plate paths (and https URLs, for a future hosted
// library) are valid stored images; anything else is dropped, never
// rendered, so hand-edited plan JSON cannot inject arbitrary srcs.
export function validPlateImage(v) {
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (/^\/plates\/[a-z0-9][a-z0-9-]*\.webp$/i.test(s)) return s;
  if (/^https:\/\/[^\s"'<>]+$/i.test(s)) return s;
  return null;
}
