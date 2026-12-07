// Progress photos: every photo has an angle (Front / Side / Back) and a date.
// Old photos with another type (Progress, Before, Other...) are "untagged"
// until the coach or client tags them.
export const ANGLES = ["Front", "Side", "Back"];

export const angleOf = (p) => (ANGLES.includes(p?.type) ? p.type : null);

const byDateDesc = (a, b) => (b.date || "").localeCompare(a.date || "");

// One row per date: { date, weight, front, side, back }. Newest first.
export function groupByDate(photos) {
  const map = new Map();
  for (const p of photos || []) {
    const a = angleOf(p);
    if (!a) continue;
    const row = map.get(p.date) || { date: p.date, weight: "", Front: null, Side: null, Back: null };
    if (!row[a]) row[a] = p;
    if (!row.weight && p.weight) row.weight = p.weight;
    map.set(p.date, row);
  }
  return [...map.values()].sort(byDateDesc);
}

export const untagged = (photos) => (photos || []).filter((p) => !angleOf(p)).sort(byDateDesc);

// Photos of one angle, oldest first (for swiping through time and the stepper).
export function photosOfAngle(photos, angle) {
  return (photos || []).filter((p) => angleOf(p) === angle).sort((a, b) => (a.date || "").localeCompare(b.date || ""));
}

// Default comparison for an angle: first vs latest (needs two photos).
export function defaultPair(photos, angle) {
  const list = photosOfAngle(photos, angle);
  return list.length >= 2 ? [list[0].id, list[list.length - 1].id] : [list[0]?.id || null, null];
}

export function weightChange(a, b) {
  const x = parseFloat(a?.weight), y = parseFloat(b?.weight);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  return Math.round((y - x) * 10) / 10;
}

// Newest 3 photos, one per angle, for the Gallery card.
export function latestSet(photos) {
  const rows = groupByDate(photos);
  return ANGLES.map((a) => rows.find((r) => r[a])?.[a] || null);
}

// Days since the newest photo (null if none) for the "Photos due" alert.
export function daysSinceLast(photos, today = new Date()) {
  const dates = (photos || []).map((p) => p.date).filter(Boolean).sort();
  if (!dates.length) return null;
  const last = new Date(dates[dates.length - 1] + "T00:00:00");
  return Math.floor((today - last) / 86400000);
}
export const photosDue = (photos, today, limit = 28) => {
  const d = daysSinceLast(photos, today);
  return d === null || d >= limit;
};
