// Single-side (unilateral) exercises. The program stores reps like "10/leg" or
// "30s/side"; logging must show the same wording and treat load and reps as
// per side, so the coach and client read one thing everywhere.
const UNIT_RE = /\/\s*(leg|side|arm)\b|\beach\s+(leg|side|arm)\b|\bper\s+(leg|side|arm)\b/i;
const NAME_RE = /single|one[- ]?(arm|leg)|unilateral|split squat|lunge|step[- ]?up|bulgarian|suitcase|pistol|copenhagen|side plank/i;

// "leg" | "arm" | "side" | null
export function sideUnit(ex, name = "") {
  for (const s of ex?.sets || []) {
    const m = String(s?.targetReps ?? "").match(UNIT_RE);
    if (m) return (m[1] || m[2] || m[3]).toLowerCase();
  }
  const n = String(name || ex?.name || "");
  if (!NAME_RE.test(n)) return null;
  if (/arm/i.test(n)) return "arm";
  if (/leg|squat|lunge|step|deadlift|pistol|rdl/i.test(n)) return "leg";
  return "side";
}

// "10/leg" -> "10" (the column header already says per leg)
export const cleanReps = (v) => String(v ?? "").replace(/\s*\/\s*(leg|side|arm)\b/i, "").replace(/\s*(each|per)\s+(leg|side|arm)\b/i, "").trim();
