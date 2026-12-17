// Constants/factories for the Progress Report (DECISIONS.md). Ported from
// the "Forge Progress Report" prototype's own period/comparison/category
// choices, adapted to what Forge actually tracks - see progressReportMath.js
// for the real-data math these drive.
// Denis, 2026-12-17: coach chooses 1, 2, 4, 6 or 8 weeks (custom kept);
// every number and graph in the report recalculates for the chosen window.
export const REPORT_PERIODS = [
  { key: "1w", label: "1 week", days: 7 },
  { key: "2w", label: "2 weeks", days: 14 },
  { key: "4w", label: "4 weeks", days: 28 },
  { key: "6w", label: "6 weeks", days: 42 },
  { key: "8w", label: "8 weeks", days: 56 },
  { key: "custom", label: "Custom" },
];
export const COMPARISON_OPTIONS = [
  { key: "prev", label: "Previous" },
  { key: "base", label: "Baseline" },
  { key: "none", label: "None" },
];
export const REPORT_SECTIONS = ["summary", "body", "training", "nutrition", "heart", "recovery", "review"];
export const REPORT_SECTION_LABELS = {
  summary: "Executive summary", body: "Body metrics", training: "Training performance",
  nutrition: "Nutrition performance", heart: "Heart rate & workout energy",
  recovery: "Recovery & behaviour", review: "Coach review & next period",
};
// The prototype's 4 fixed training categories, mapped from Forge's real
// movement-pattern taxonomy (exerciseTaxonomy.js's MOVEMENT_PATTERNS).
// Exercises with no taxonomy match (custom/DB-only exercises not in the
// static fallback) fall into "Accessory" rather than being dropped.
export const TRAINING_CATEGORIES = ["Squat & hinge", "Push", "Pull", "Accessory"];
export const MOVEMENT_PATTERN_TO_CATEGORY = {
  Squat: "Squat & hinge", Hinge: "Squat & hinge", Lunge: "Squat & hinge",
  "Horizontal push": "Push", "Vertical push": "Push",
  "Horizontal pull": "Pull", "Vertical pull": "Pull",
  Carry: "Accessory", "Rotation/Anti-rotation": "Accessory", Isolation: "Accessory",
};
export function categoryForExercise(name, taxonomy) {
  const pattern = taxonomy?.[name]?.movementPattern;
  return MOVEMENT_PATTERN_TO_CATEGORY[pattern] || "Accessory";
}
// Fixed light-theme hex (src/styles/theme.css's light palette, not the
// live app theme) - a printed report is always a light page regardless
// of the coach's current app theme, matching buildWeeklyReportPDF's own
// convention. The chart PNGs below use these same hex values so the
// live preview and the exported PDF can never visually diverge - one
// chart-rendering code path for both surfaces (DECISIONS.md).
export const REPORT_COLORS = {
  ink: "#152321", ink2: "#3D4F4C", muted: "#6E7A77",
  kcal: "#0E5E5A", protein: "#3A9A68", carbs: "#3E8FC4", fat: "#B4846C",
  red: "#C2412D", yellow: "#C98A1E", line: "#E7E1D7", card: "#F4EFE6",
};
