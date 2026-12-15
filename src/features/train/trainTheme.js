import { BRAND } from "../../theme/tokens.js";

// Train, Denis's final direction (2026-12-15): minimal, with the warmth
// of the client Me screen he called the best thing in the app - cream
// canvas, white grouped cards with hairline dividers, small soft pastel
// tiles, grey uppercase group labels, generous spacing. Normal-size
// buttons, small ticks. Green is Enhance-style bright turquoise-teal
// at full strength (Denis, 2026-12-15: he likes their green and big
// cards): ticks, today, thin progress/underlines, primary button,
// plus big teal cards where they earn it - today's workout on Train
// home and the finish-summary totals. Everything else stays cream,
// white grouped cards and black type.
// Presentation only: nothing here touches training data or logging logic.
export const TRAIN = {
  bg: "#F6F1E9", // cream canvas, like the Me screen
  surface: "#FFFFFF", // grouped cards
  ink: "#1C1917",
  muted: "#7A7268",
  faint: "#A79C8E",
  hairline: "#EAE2D6",
  lineStrong: "#DCD2C2",
  tile: "#F3E9DC", // soft pastel icon tile
  // Enhance bright turquoise-teal, full strength (see above).
  teal: "#12B5B0",
};

// A Train screen: cream canvas, warm black type.
export const trainPage = {
  background: TRAIN.bg,
  color: TRAIN.ink,
  fontFamily: BRAND.sans,
  boxSizing: "border-box",
  minWidth: 0,
  width: "100%",
};

// White grouped card on the cream canvas (Me-screen pattern): rows
// inside are separated by hairlines, no border around each row.
export const trainGroup = {
  background: TRAIN.surface,
  border: `1px solid ${TRAIN.hairline}`,
  borderRadius: 18,
  padding: "2px 16px",
  boxSizing: "border-box",
  minWidth: 0,
};

export const trainCard = {
  background: TRAIN.surface,
  border: `1px solid ${TRAIN.hairline}`,
  borderRadius: 18,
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

// Grey uppercase group label (Warm-up / Main / Finisher), Me-screen style.
export const trainLabel = {
  fontFamily: BRAND.sans,
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: "0.12em",
  textTransform: "uppercase",
  color: TRAIN.faint,
};

// Small tick: thin outline circle; done fills full-strength teal
// with a white tick.
export const trainTick = (done) => ({
  width: 22,
  height: 22,
  borderRadius: "50%",
  border: `1.5px solid ${done ? TRAIN.teal : TRAIN.lineStrong}`,
  background: done ? TRAIN.teal : "transparent",
  color: done ? "#FFFFFF" : "transparent",
  display: "grid",
  placeItems: "center",
  fontSize: 12,
  fontWeight: 700,
  lineHeight: 1,
  flexShrink: 0,
  boxSizing: "border-box",
});
