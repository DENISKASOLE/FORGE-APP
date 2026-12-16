// One-side weight logging (Denis, 2026-12-16): clients always log ONE
// side only so they never do maths - one dumbbell of a pair, or the
// plates on one side of a barbell. The stored `load` stays exactly as
// entered (old logs included); the real total is derived here, at the
// display/volume layer only, from the exercise's weight mode:
//   pair    - entered per dumbbell, total = entered x 2
//   barbell - entered plates one side, total = bar + entered x 2
//   single  - machines/cables/stack, entered is already the total
// Mode is auto-detected from a clear exercise name and can be overridden
// per session entry in Tracking fields (entry.weightMode, entry.barKg).
export const WEIGHT_MODES = [
  { key: "pair", label: "Pair (dumbbells)", hint: "Log one dumbbell, total counts both" },
  { key: "barbell", label: "Barbell", hint: "Log plates on one side, bar added" },
  { key: "single", label: "Single (machine/cable)", hint: "Log the total shown on the stack" },
];
export const BAR_OPTIONS = [20, 15, 10];

const SINGLE_ARM_RE = /single|one[- ]?(arm|leg|hand)|unilateral|suitcase/i;
const PAIR_RE = /\bdb\b|dumbbell/i;
const BARBELL_RE = /barbell|\bbb\b/i;

export function detectWeightMode(name = "") {
  const n = String(name || "");
  if (SINGLE_ARM_RE.test(n)) return "single"; // one dumbbell in one hand is the total
  if (PAIR_RE.test(n)) return "pair";
  if (BARBELL_RE.test(n)) return "barbell";
  return "single";
}

// Accepts a session entry (explicit override wins), an exercise object,
// or a bare name string.
export function weightModeFor(entryOrName) {
  if (entryOrName && typeof entryOrName === "object") {
    if (WEIGHT_MODES.some((m) => m.key === entryOrName.weightMode)) return entryOrName.weightMode;
    return detectWeightMode(entryOrName.substitutedName || entryOrName.name || "");
  }
  return detectWeightMode(entryOrName || "");
}

export function barKgFor(entryOrName) {
  const bar = Number(entryOrName && typeof entryOrName === "object" ? entryOrName.barKg : NaN);
  return BAR_OPTIONS.includes(bar) ? bar : 20;
}

// Real total load for an entered one-side value. Empty/zero entered
// stays 0 (a blank set never counts a bare bar into volume).
export function totalLoadKg(entered, entryOrName) {
  const value = parseFloat(entered) || 0;
  if (value <= 0) return 0;
  const mode = weightModeFor(entryOrName);
  if (mode === "pair") return value * 2;
  if (mode === "barbell") return barKgFor(entryOrName) + value * 2;
  return value;
}

export function fmtKg(value) {
  const n = Math.round((Number(value) || 0) * 100) / 100;
  return `${Number.isInteger(n) ? n : String(n)}kg`;
}

// "Total 40kg" when the counted total differs from what was typed.
export function totalLoadLabel(entered, entryOrName) {
  const value = parseFloat(entered) || 0;
  if (value <= 0 || weightModeFor(entryOrName) === "single") return "";
  return `Total ${fmtKg(totalLoadKg(value, entryOrName))}`;
}

export function weightModeHint(entryOrName) {
  const mode = weightModeFor(entryOrName);
  if (mode === "pair") return "Log one dumbbell only. The total counts both dumbbells.";
  if (mode === "barbell") return `Log plates on one side only. The total adds both sides plus the ${barKgFor(entryOrName)}kg bar.`;
  return "Log the total shown on the stack. It is counted once.";
}
