import { BRAND } from "../../theme/tokens.js";
import { TRAIN, trainCard, trainChip, trainNextPill } from "./trainTheme.js";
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

// HubFit-inspired collapse chevron (shape only, Forge colours,
// Denis 2026-12-16): collapsed logger rows show › on the right,
// the open exercise shows ⌄; tapping it collapses that exercise
// and opens the next one.
export function ChevronIcon({ down = false }) {
  return (
    <svg data-chevron={down ? "down" : "right"} width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0, transform: down ? "rotate(90deg)" : "none", transition: "transform .18s ease" }}>
      <path d="m9 5 7 7-7 7" />
    </svg>
  );
}

export function CollapseButton({ name, onTap }) {
  return (
    <button type="button" data-collapse-chevron="true" aria-label={`Collapse ${name}`} aria-expanded="true" onClick={onTap}
      style={{ background: "transparent", border: "none", color: TRAIN.muted, cursor: "pointer", minWidth: 44, minHeight: 44, display: "grid", placeItems: "center", padding: 0, flexShrink: 0, fontFamily: BRAND.sans }}>
      <ChevronIcon down />
    </button>
  );
}

// Card header shared by home, logger, superset, day detail and finish:
// image left at Fuel plate size, title + NEXT pill, coloured meta,
// sand chips, state mark / menu on the right.
// Target line colours (Denis, 2026-12-16): only the word "Target"
// keeps the blue; "3 sets x 10, 10, 10 reps" is grey.
export function TargetLineText({ text }) {
  if (!text) return null;
  if (!text.startsWith("Target")) return <span style={{ color: TRAIN.muted }}>{text}</span>;
  return (<><span style={{ color: TRAIN.blue }}>Target</span><span style={{ color: TRAIN.muted }}>{text.slice("Target".length)}</span></>);
}

// Muscle pill left, Target right, same row (Denis, 2026-12-16), like
// Technique cues / Best. Wraps under on narrow screens, never overlaps.
export function MuscleTargetRow({ muscle = null, target = "", extras = "", rightSlot = null }) {
  if (!muscle && !target && !rightSlot) return null;
  return (
    <div data-muscle-target-row="true" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: "6px 10px", minWidth: 0, marginTop: 8 }}>
      {muscle ? <span data-muscle-pill="true" style={{ ...trainChip, whiteSpace: "nowrap", flexShrink: 0 }}>{muscle}</span> : <span />}
      <span data-target-line="true" style={{ marginLeft: "auto", textAlign: "right", fontFamily: BRAND.sans, fontSize: 13.5, fontWeight: 600, lineHeight: 1.4, fontVariantNumeric: "tabular-nums", minWidth: 0, overflowWrap: "break-word" }}>
        <TargetLineText text={target} />{extras ? <span style={{ color: TRAIN.muted }}>{extras}</span> : null}
      </span>
      {rightSlot}
    </div>
  );
}

export function ExerciseCardHeader({
  name, ex = {}, muscleGroup, thumb, state = null, next = false, nextLabel = "Next",
  chips = [], metaFallback = "", metaText = null, onVisualTap = null, right = null, visualSize = 80,
  visualWidth = null, visualHeight = null,
  titleSize = 17, dimTitle = false, priority = false, hideMeta = false,
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 11, minWidth: 0 }}>
      <ExerciseVisual name={name} muscleGroup={muscleGroup} thumb={thumb} size={visualSize} width={visualWidth} height={visualHeight} radius={14} onTap={onVisualTap} priority={priority || next} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
          <span style={{ fontFamily: BRAND.sans, fontSize: titleSize, fontWeight: 650, letterSpacing: "-0.01em", lineHeight: 1.22, color: dimTitle ? TRAIN.muted : TRAIN.ink, minWidth: 0 }}>{name}</span>
          {next && <NextPill label={nextLabel} />}
        </div>
        {hideMeta ? null : metaText
          ? <div data-target-line="true" style={{ fontFamily: BRAND.sans, fontSize: 13.5, fontWeight: 600, color: TRAIN.blue, marginTop: 2, lineHeight: 1.4, fontVariantNumeric: "tabular-nums" }}>{metaText}</div>
          : <PrescriptionMeta ex={ex} fallback={metaFallback} />}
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


// The one small exercise row (Denis, 2026-12-15): preview and logger
// share it - exactly 56px tall, 36px thumbnail, no +, no NEXT, no
// play badge. Preview (2026-12-16): muscle pill under the name and
// TARGET prescription on the right, same row size. Logger adds one
// small grey meta line under the name instead. Done greys the name
// and shows ONE plain tick on the right, clear of the target.
export function SmallExerciseRow({ name, thumb, muscleGroup, done = false, meta = "", muscle = null, target = null, onTap, ariaLabel = null, chevron = false }) {
  return (
    <button type="button" data-small-exercise-row="true" onClick={onTap} aria-label={ariaLabel || (chevron ? `Expand ${name}` : `Open ${name}`)} aria-expanded={chevron ? "false" : undefined}
      style={{ ...trainCard, position: "relative", width: "100%", height: 56, minHeight: 56, textAlign: "left", cursor: "pointer", fontFamily: BRAND.sans, borderRadius: 16, padding: "6px 12px", display: "flex", alignItems: "center", gap: 11, boxSizing: "border-box" }}>
      <ExerciseVisual name={name} muscleGroup={muscleGroup} thumb={thumb} size={36} radius={10} hidePlayBadge />
      <span style={{ flex: 1, minWidth: 0, display: "grid", gap: 2 }}>
        <span style={{ fontWeight: 600, fontSize: 15, lineHeight: 1.2, color: done ? TRAIN.muted : TRAIN.ink, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{name}</span>
        {meta && <span data-small-row-meta="true" style={{ fontWeight: 500, fontSize: 12, lineHeight: 1.3, color: TRAIN.muted, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{meta}</span>}
        {muscle && !meta && (
          <span data-muscle-pill="true" style={{ justifySelf: "start", fontSize: 10, fontWeight: 600, lineHeight: 1.3, color: TRAIN.muted, background: TRAIN.chip, border: `1px solid ${TRAIN.hairline}`, borderRadius: 999, padding: "1px 7px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%", boxSizing: "border-box" }}>{muscle}</span>
        )}
      </span>
      {target && (
        <span data-preview-target="true" style={{ flexShrink: 0, textAlign: "right", display: "grid", gap: 0 }}>
          <span style={{ fontSize: 8.5, fontWeight: 800, letterSpacing: ".1em", color: TRAIN.blue }}>TARGET</span>
          <span style={{ fontSize: 12.5, fontWeight: 700, color: TRAIN.muted, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{target}</span>
        </span>
      )}
      {done && <span aria-label="Done" style={{ color: TRAIN.deep, fontWeight: 900, fontSize: 14, flexShrink: 0 }}>✓</span>}
      {chevron && <span data-expand-chevron="true" style={{ color: TRAIN.muted, display: "grid", placeItems: "center", flexShrink: 0 }}><ChevronIcon /></span>}
    </button>
  );
}

// Roadmap thread: one vertical line down the middle of the small-row
// thumbnails, connecting every exercise top to bottom, with section
// and group pills sitting on it. Rows are opaque cards, so the line
// shows in the gaps - the road between stops.
export function RoadmapThread({ children }) {
  return (
    <div style={{ position: "relative", minWidth: 0 }}>
      <span aria-hidden="true" data-roadmap-thread="true" style={{ position: "absolute", left: 29, top: 6, bottom: 6, width: 2, borderRadius: 2, background: TRAIN.hairline }} />
      <div style={{ position: "relative", display: "grid", gap: 6 }}>{children}</div>
    </div>
  );
}

export function RoadmapPill({ label, group = false, first = false }) {
  return (
    <div style={{ marginTop: first ? 0 : group ? 10 : 16, marginBottom: 1 }}>
      <span style={{ display: "inline-block", position: "relative", fontSize: 11, fontWeight: 800, color: TRAIN.deep, background: "color-mix(in srgb, var(--accent) 12%, var(--card))", borderRadius: 99, padding: "4px 10px", marginLeft: 2, fontFamily: BRAND.sans }}>{label}</span>
    </div>
  );
}
