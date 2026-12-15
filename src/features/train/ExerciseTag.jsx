import { BRAND } from "../../theme/tokens.js";
import { TRAIN } from "./trainTheme.js";

// Muscle-group / movement-pattern as a sand chip, matching Fuel's
// ingredient chips.
const tagStyle = {
  fontFamily: BRAND.sans, fontSize: 11.5, fontWeight: 600, color: TRAIN.muted,
  background: TRAIN.chip, border: `1px solid ${TRAIN.hairline}`,
  padding: "4px 9px", borderRadius: 99, whiteSpace: "nowrap", display: "inline-block",
};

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
