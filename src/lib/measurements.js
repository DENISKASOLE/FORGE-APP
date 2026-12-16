// Body measurements (Denis, 2026-12-16): Progress > Measurements
// replaces Habits. Stored in the existing measurements_history
// client_data section (client.measurementsHistory) - the same dated
// entries quick-log weight already uses, so no new storage. Entries
// that only carry weight are preserved untouched and never shown as
// measurement sets. Custom per-client fields persist as
// customLabels/customValues on the entry that logged them, so the
// definition travels with its values.

export const MEASUREMENT_ROWS = [
  { key: "chest", label: "Chest", fields: ["chest"] },
  { key: "waist", label: "Waist", fields: ["waist"] },
  { key: "stomach", label: "Stomach", fields: ["stomach"] },
  { key: "arms", label: "Arms", pair: "L / R", fields: ["leftArm", "rightArm"] },
  { key: "hips", label: "Hips", fields: ["hip"] },
  { key: "thighs", label: "Thighs", pair: "L / R", fields: ["leftThigh", "rightThigh"] },
];

export const MEASUREMENT_INPUTS = [
  ["chest", "Chest"],
  ["waist", "Waist"],
  ["stomach", "Stomach"],
  ["hip", "Hips"],
  ["leftArm", "Arm left"],
  ["rightArm", "Arm right"],
  ["leftThigh", "Thigh left"],
  ["rightThigh", "Thigh right"],
];

const STANDARD_KEYS = MEASUREMENT_INPUTS.map(([k]) => k);

export function num(v) {
  const n = parseFloat(v);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function isMeasurementEntry(entry) {
  if (!entry?.date) return false;
  if (STANDARD_KEYS.some((k) => num(entry[k]) != null)) return true;
  return Object.values(entry.customValues || {}).some((v) => num(v) != null);
}

// Measurement sets only, newest first.
export function measurementSets(history) {
  return (Array.isArray(history) ? history : [])
    .filter(isMeasurementEntry)
    .sort((a, b) => b.date.localeCompare(a.date));
}

// Custom field definitions for this client, in first-seen order.
export function customMeasurementFields(history) {
  const seen = new Map();
  [...(Array.isArray(history) ? history : [])]
    .filter((e) => e?.date)
    .sort((a, b) => a.date.localeCompare(b.date))
    .forEach((e) => {
      Object.entries(e.customLabels || {}).forEach(([key, label]) => {
        if (label && !seen.has(key)) seen.set(key, label);
      });
    });
  return [...seen.entries()].map(([key, label]) => ({ key, label }));
}

export function customKeyFromLabel(label, existingKeys = []) {
  const base = String(label || "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "custom";
  let key = `custom-${base}`;
  let i = 2;
  while (existingKeys.includes(key)) key = `custom-${base}-${i++}`;
  return key;
}

function rowValue(entry, fields) {
  const vals = fields.map((f) => num(entry?.[f])).filter((v) => v != null);
  if (!vals.length) return null;
  return vals.reduce((a, b) => a + b, 0) / vals.length;
}

// Latest set + per-row delta vs the previous set that has that row.
export function latestMeasurementRows(history) {
  const sets = measurementSets(history);
  const latest = sets[0] || null;
  const previous = sets[1] || null;
  const rows = MEASUREMENT_ROWS.map((row) => {
    const values = row.fields.map((f) => num(latest?.[f]));
    const now = rowValue(latest, row.fields);
    const beforeEntry = sets.slice(1).find((e) => rowValue(e, row.fields) != null);
    const before = beforeEntry ? rowValue(beforeEntry, row.fields) : null;
    return { ...row, values, delta: now != null && before != null ? Math.round((now - before) * 10) / 10 : null };
  });
  customMeasurementFields(history).forEach(({ key, label }) => {
    const now = num(latest?.customValues?.[key]);
    const beforeEntry = sets.slice(1).find((e) => num(e.customValues?.[key]) != null);
    const before = beforeEntry ? num(beforeEntry.customValues[key]) : null;
    rows.push({ key, label, custom: true, fields: [key], values: [now], delta: now != null && before != null ? Math.round((now - before) * 10) / 10 : null });
  });
  return { latest, previous, sets, rows };
}

export function fmtCm(v) {
  return v == null ? "—" : v.toFixed(1);
}

export function fmtDelta(delta) {
  if (delta == null) return "—";
  if (delta === 0) return "0.0";
  return `${delta > 0 ? "+" : "−"}${Math.abs(delta).toFixed(1)} ${delta > 0 ? "↑" : "↓"}`;
}

// Build/replace one dated set inside the full history array. Editing
// keeps the entry id; logging on an existing date replaces that set
// (keeping any weight logged that day). Other entries untouched.
export function upsertMeasurementEntry(history, { id, date, values, customLabels, customValues }) {
  const all = Array.isArray(history) ? [...history] : [];
  const clean = {};
  STANDARD_KEYS.forEach((k) => { const v = num(values?.[k]); if (v != null) clean[k] = v; });
  const cleanCustom = {};
  const cleanLabels = {};
  Object.entries(customValues || {}).forEach(([k, v]) => {
    const n = num(v);
    if (n != null && customLabels?.[k]) { cleanCustom[k] = n; cleanLabels[k] = customLabels[k]; }
  });
  if (!Object.keys(clean).length && !Object.keys(cleanCustom).length) return null;
  const idx = id ? all.findIndex((e) => e.id === id) : all.findIndex((e) => e.date === date && isMeasurementEntry(e));
  const prev = idx >= 0 ? all[idx] : null;
  const entry = {
    ...(prev || {}),
    id: prev?.id || id || `m-${date}-${Math.random().toString(36).slice(2, 8)}`,
    date,
    ...Object.fromEntries(STANDARD_KEYS.map((k) => [k, clean[k]]).filter(([, v]) => v != null)),
    customLabels: cleanLabels,
    customValues: cleanCustom,
  };
  // Drop standard keys the user cleared while editing.
  STANDARD_KEYS.forEach((k) => { if (clean[k] == null) delete entry[k]; });
  if (idx >= 0) all[idx] = entry; else all.push(entry);
  return all.sort((a, b) => String(a.date).localeCompare(String(b.date)));
}
