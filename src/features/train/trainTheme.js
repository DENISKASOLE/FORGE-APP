import { BRAND } from "../../theme/tokens.js";

// Train at Fuel quality (Denis, 2026-12-15: Fuel is the standard, Train
// let him down). Same language as the Fuel meal cards he praised: cream
// canvas, each exercise its own large white rounded card with a soft warm
// border and shadow, a real image on the left, coloured key metrics like
// Fuel's macros, sand chips, a deep-teal NEXT pill, a plain deep-teal
// tick when done and a circular cream + when upcoming. Deep Forge teal
// carries state and primary actions; the bright Enhance teal survives
// only as a small progress accent. Colours read through the shared CSS
// variables exactly like fuelTheme.js, so dark mode follows the app
// instead of staying a hardcoded light island.
// Presentation only: nothing here touches training data or logging logic.
export const TRAIN = {
  bg: "var(--page)",
  surface: "var(--card)",
  surfaceSoft: "var(--card-soft)",
  ink: "var(--ink)",
  muted: "var(--ink-2)",
  faint: "var(--ink-3)",
  hairline: "var(--line)",
  lineStrong: "var(--line-strong)",
  chip: "var(--chip)",
  tile: "var(--chip)",
  deep: "var(--accent)",
  deepInk: "var(--btn-ink)",
  teal: "#12B5B0",
  green: "var(--green)",
  blue: "var(--blue)",
  amber: "var(--yellow)",
  sand: "var(--violet)",
  shadow: "0 10px 28px -18px rgba(60,45,30,.28)",
  shadowSoft: "0 6px 20px -14px rgba(60,45,30,.22)",
};

export const trainPage = {
  background: TRAIN.bg,
  color: TRAIN.ink,
  fontFamily: BRAND.sans,
  boxSizing: "border-box",
  minWidth: 0,
  width: "100%",
};

// One exercise / workout card: its own large white card on the cream
// canvas, Fuel MealRow proportions.
export const trainCard = {
  background: TRAIN.surface,
  border: `1px solid ${TRAIN.hairline}`,
  borderRadius: 26,
  boxShadow: TRAIN.shadowSoft,
  padding: 12,
  boxSizing: "border-box",
  minWidth: 0,
};

// Grouped card, kept for stats strips and coach surfaces that genuinely
// group rows; client exercises no longer share one slab.
export const trainGroup = {
  background: TRAIN.surface,
  border: `1px solid ${TRAIN.hairline}`,
  borderRadius: 24,
  boxShadow: TRAIN.shadowSoft,
  padding: "2px 16px",
  boxSizing: "border-box",
  minWidth: 0,
};

export const trainTitle = {
  fontFamily: BRAND.display,
  fontWeight: 700,
  letterSpacing: "-0.02em",
  lineHeight: 1.12,
  color: TRAIN.ink,
};

export const trainSectionTitle = {
  fontFamily: BRAND.sans,
  fontSize: 15,
  fontWeight: 700,
  color: TRAIN.ink,
  marginBottom: 4,
};

export const trainLabel = {
  fontFamily: BRAND.sans,
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  color: TRAIN.faint,
};

// Sand chip, Fuel ingredient-chip proportions.
export const trainChip = {
  display: "inline-flex",
  alignItems: "center",
  gap: 5,
  fontFamily: BRAND.sans,
  fontSize: 11.5,
  fontWeight: 600,
  color: TRAIN.muted,
  background: TRAIN.chip,
  border: `1px solid ${TRAIN.hairline}`,
  padding: "4px 9px",
  borderRadius: 99,
  lineHeight: 1.25,
  maxWidth: "100%",
};

// Deep-teal NEXT pill, exactly Fuel's.
export const trainNextPill = {
  fontFamily: BRAND.sans,
  fontSize: 10,
  letterSpacing: ".1em",
  textTransform: "uppercase",
  padding: "4px 9px",
  borderRadius: 99,
  fontWeight: 700,
  background: TRAIN.deep,
  color: TRAIN.deepInk,
  flexShrink: 0,
};

// Tick: outline circle that fills deep teal with a white tick when done.
export const trainTick = (done) => ({
  width: 26,
  height: 26,
  borderRadius: "50%",
  border: `1.5px solid ${done ? TRAIN.deep : TRAIN.lineStrong}`,
  background: done ? TRAIN.deep : "transparent",
  color: done ? "#FFFFFF" : "transparent",
  display: "grid",
  placeItems: "center",
  fontSize: 13,
  fontWeight: 800,
  lineHeight: 1,
  flexShrink: 0,
  boxSizing: "border-box",
});
