import { BRAND } from "../../theme/tokens.js";
import { TRAIN } from "./trainTheme.js";

// Muscle-group / movement-pattern as plain small grey text (Denis,
// 2026-12-15: no pills, no colour on Train).
const tagStyle = { fontFamily: BRAND.sans, fontSize: 12.5, fontWeight: 500, color: TRAIN.muted, whiteSpace: "nowrap", display: "inline-block" };

export function MuscleGroupTag({ muscleGroup, needsReview = false, style }) {
  if (!muscleGroup) return null;
  return (
    <span style={{ ...tagStyle, ...style }}>
      {muscleGroup}{needsReview ? " \u00b7 Review" : ""}
    </span>
  );
}

export function MovementPatternTag({ movementPattern, style }) {
  if (!movementPattern) return null;
  return (
    <span style={{ ...tagStyle, ...style }}>
      {movementPattern}
    </span>
  );
}
