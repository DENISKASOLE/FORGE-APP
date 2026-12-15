import { BRAND } from "../../theme/tokens.js";
import { TRAIN, trainChip, trainNextPill } from "./trainTheme.js";
import { ExerciseVisual } from "./ExerciseVisual.jsx";
import { prescriptionParts } from "./trainRoadmap.js";

// Fuel-style building blocks for Train cards: coloured metric meta line,
// sand chips, NEXT pill, done tick / circular cream +, and the exercise
// card header (image left, title/meta/chips right) that mirrors Fuel's
// MealRow so the two tabs feel like one app.

const TONE = {
  sets: () => TRAIN.deep,
  load: () => TRAIN.ink,
  reps: () => TRAIN.blue,
  rest: () => TRAIN.amber,
};

export function PrescriptionMeta({ ex, fallback = "", style = {} }) {
  const parts = prescriptionParts(ex);
  if (!parts.length && !fallback) return null;
  return (
    <div style={{ fontFamily: BRAND.sans, fontSize: 13.5, fontWeight: 500, color: TRAIN.muted, marginTop: 2, lineHeight: 1.4, fontVariantNumeric: "tabular-nums", ...style }}>
      {parts.length
        ? parts.map((p, i) => (
          <span key={i}>
            {i > 0 && <span style={{ color: TRAIN.faint }}> · </span>}
            <span style={{ color: (TONE[p.tone] || TONE.load)(), fontWeight: p.tone === "load" ? 650 : 600 }}>{p.text}</span>
          </span>
        ))
        : fallback}
    </div>
  );
}

export function ChipRow({ chips = [], style = {} }) {
  const list = chips.filter(Boolean);
  if (!list.length) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginTop: 6, ...style }}>
      {list.map((c, i) => (
        <span key={i} style={{ ...trainChip, whiteSpace: "normal", overflowWrap: "break-word", textAlign: "left", minWidth: 0, flexShrink: 1 }}>{c}</span>
      ))}
    </div>
  );
}

// Fuel state mark: plain deep-teal tick when done, circular cream +
// when upcoming, nothing while it is the open/next exercise.
export function StateMark({ state }) {
  if (state === "done") {
    return (
      <span aria-label="Done" style={{ width: 36, height: 36, display: "grid", placeItems: "center", flexShrink: 0, color: TRAIN.deep, fontSize: 23, fontWeight: 800, lineHeight: 1 }}>✓</span>
    );
  }
  if (state === "upcoming") {
    return (
      <span aria-hidden="true" style={{ width: 36, height: 36, borderRadius: "50%", background: TRAIN.chip, border: `1px solid ${TRAIN.hairline}`, display: "grid", placeItems: "center", flexShrink: 0, color: TRAIN.deep, fontSize: 19, fontWeight: 600, lineHeight: 1, boxSizing: "border-box" }}>+</span>
    );
  }
  return null;
}

export function NextPill({ label = "Next" }) {
  return <span style={trainNextPill}>{label}</span>;
}

// Card header shared by home, logger, superset, day detail and finish:
// image left at Fuel plate size, title + NEXT pill, coloured meta,
// sand chips, state mark / menu on the right.
export function ExerciseCardHeader({
  name, ex = {}, muscleGroup, thumb, state = null, next = false, nextLabel = "Next",
  chips = [], metaFallback = "", onVisualTap = null, right = null, visualSize = 80,
  visualWidth = null, visualHeight = null,
  titleSize = 17, dimTitle = false, priority = false,
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 0 }}>
      <ExerciseVisual name={name} muscleGroup={muscleGroup} thumb={thumb} size={visualSize} width={visualWidth} height={visualHeight} radius={14} done={state === "done"} onTap={onVisualTap} priority={priority || next} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
          <span style={{ fontFamily: BRAND.sans, fontSize: titleSize, fontWeight: 650, letterSpacing: "-0.01em", lineHeight: 1.22, color: dimTitle ? TRAIN.muted : TRAIN.ink, minWidth: 0 }}>{name}</span>
          {next && <NextPill label={nextLabel} />}
        </div>
        <PrescriptionMeta ex={ex} fallback={metaFallback} />
        <ChipRow chips={chips} />
      </div>
      {right || <StateMark state={state} />}
    </div>
  );
}

// Logged set layers under a completed card, like Fuel's logged
// ingredient rows: hairline rows, name left, value right.
export function LoggedLayers({ rows = [] }) {
  if (!rows.length) return null;
  return (
    <div style={{ marginTop: 8 }}>
      {rows.map((r, i) => (
        <div key={i} style={{ display: "flex", justifyContent: "space-between", gap: 10, padding: "7px 0", borderTop: `1px solid ${TRAIN.hairline}`, fontFamily: BRAND.sans, fontSize: 13.5 }}>
          <span style={{ color: TRAIN.muted, fontWeight: 600 }}>{r.label}</span>
          <span style={{ color: TRAIN.ink, fontWeight: 650, fontVariantNumeric: "tabular-nums" }}>{r.value}</span>
        </div>
      ))}
    </div>
  );
}

