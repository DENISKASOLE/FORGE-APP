import { useState } from "react";
import { SwapExercise } from "./SwapExercise.jsx";
import { BRAND } from "../../theme/tokens.js";
import { isTimedExercise } from "../../lib/browser.js";
import { resolveExerciseThumb } from "../../lib/exerciseVideos.js";
import { lastSessionSetsFor, bestSetFor, suggestProgression, suggestPlateauBump, fmtLoggedSetTotal, fmtHistoryDate } from "../../lib/trainingLogs.js";
import { entryDone, targetLine } from "./trainRoadmap.js";
import { ChipRow, NextPill } from "./trainCards.jsx";
import { ExerciseVisual } from "./ExerciseVisual.jsx";
import { getExerciseMeta } from "../../lib/exerciseMeta.js";
import { SetLogRows } from "./SetLogRows.jsx";
import { CueList } from "./CueList.jsx";
import { sideUnit } from "../../lib/unilateral.js";
import { useProgressionSuggestion } from "./useProgressionSuggestion.js";
import { TRAIN } from "./trainTheme.js";

const GROUP_LETTERS = "ABCDEFGH";

// A superset step: 2+ exercises sharing a block, logged by alternating
// between them. Each exercise keeps its own entry/sets exactly like a normal
// exercise (see groupSessionSteps in lib/trainingLogs.js) - this component
// only changes which entry is currently visible, and that choice is local,
// unsaved screen state.
export function SupersetLogger({ isCoach = false, group, exById, logsBefore, taxonomyMap = {}, customExercises = [], rpePickerFor, setRpePickerFor, patchSet, patchEntry, addSet, toggleDone, renderMenu = null, onHistory = null, onAllDone = null }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [justCompleted, setJustCompleted] = useState(false);
  const [subFor, setSubFor] = useState(null);
  const active = Math.min(activeIdx, group.length - 1);
  const entry = group[active];
  const meta = exById[entry.exerciseId];
  const ex = meta?.ex || {};
  const effectiveName = entry.substitutedName || entry.name;
  const timed = isTimedExercise(effectiveName);
  const side = sideUnit(ex, effectiveName);
  const lastSets = lastSessionSetsFor(logsBefore, effectiveName);
  const best = bestSetFor(logsBefore, effectiveName);
  const prog = suggestPlateauBump(logsBefore, effectiveName) || suggestProgression(lastSets);
  const exMeta = getExerciseMeta(effectiveName, { dbMetaByName: taxonomyMap, customItems: customExercises });
  const aiProg = useProgressionSuggestion(effectiveName, prog, exMeta, lastSets, timed);
  const displayProg = aiProg ? { ...prog, ai: aiProg } : prog;
  const letters = group.map((_, i) => GROUP_LETTERS[i] || String(i + 1));
  const subbing = subFor === entry.id;

  function selectTab(i) { setActiveIdx(i); setJustCompleted(false); setSubFor(null); }
  function handleToggleDone(en, si) {
    const marking = !en.sets[si]?.done;
    // No rest countdown (Denis, 2026-12-15): ticking A flips straight
    // to B, ticking B flips back to A for the next round.
    toggleDone(en, si);
    setJustCompleted(marking);
    if (marking) {
      const simulated = group.map((g) => (g.id === en.id
        ? { ...g, sets: g.sets.map((x, i) => (i === si ? { ...x, done: true } : x)) }
        : g));
      if (simulated.every(entryDone)) { onAllDone?.(); return; }
      if (group.length > 1) { setActiveIdx((active + 1) % group.length); setSubFor(null); }
    }
  }

  const nextLabel = letters[(active + 1) % group.length];

  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={{ display: "grid", gridTemplateColumns: `repeat(${group.length}, minmax(0, 1fr))`, gap: 10 }}>
        {group.map((en, i) => {
          const enActive = i === active;
          const enName = en.substitutedName || en.name;
          const enEx = exById[en.exerciseId]?.ex || {};
          const enThumb = resolveExerciseThumb({ exercise: enEx, name: en.name, substitutedName: en.substitutedName, library: customExercises });
          const doneCount = en.sets.filter((x) => x.done).length;
          const allDone = entryDone(en);
          return (
            <button key={en.id} onClick={() => selectTab(i)} aria-pressed={enActive} aria-label={`${letters[i]} ${enName}, ${doneCount} of ${en.sets.length} sets done`}
              style={{
                display: "flex", flexDirection: "column", minWidth: 0, height: "100%", textAlign: "left", cursor: "pointer",
                background: enActive ? "color-mix(in srgb, var(--accent) 8%, var(--card))" : TRAIN.chip,
                border: `1.5px solid ${enActive ? TRAIN.deep : TRAIN.hairline}`,
                borderRadius: 20, padding: 0, overflow: "hidden", fontFamily: BRAND.sans, boxSizing: "border-box",
              }}>
              {/* Thumbnail fills the card width (Denis, 2026-12-15:
                  "make them fit the screen"), 16:9, no letterbox bars. */}
              <ExerciseVisual name={enName} thumb={enThumb} fill fillAspect="21 / 9" radius="18px 18px 0 0" priority={enActive} />
              <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", padding: "9px 11px 10px" }}>
                <span style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
                  <span style={{ color: enActive ? TRAIN.deep : TRAIN.faint, fontWeight: 800, fontSize: 12.5 }}>{letters[i]}</span>
                  {enActive && !allDone && <NextPill />}
                  {allDone && <span style={{ color: TRAIN.deep, fontWeight: 800, fontSize: 14 }}>✓</span>}
                </span>
                <span style={{ color: TRAIN.ink, fontWeight: 650, fontSize: 14.5, lineHeight: 1.25, marginTop: 3, overflowWrap: "break-word" }}>{enName}</span>
                <span style={{ display: "flex", alignItems: "center", gap: 4, marginTop: "auto", paddingTop: 7 }}>
                  {en.sets.map((x, si) => (
                    <span key={si} style={{ width: 7, height: 7, borderRadius: "50%", background: x.done ? TRAIN.deep : TRAIN.lineStrong }} />
                  ))}
                  <span style={{ color: TRAIN.faint, fontSize: 11.5, fontWeight: 600, marginLeft: 3 }}>{doneCount}/{en.sets.length}</span>
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Denis, 2026-12-15: the two A/B names side by side are enough.
          No third repeated header for the picked exercise; straight to
          its prescription, chips, cues and sets like other exercises. */}
      <div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0 }}>
          <div data-target-line="true" style={{ flex: 1, minWidth: 0, fontFamily: BRAND.sans, fontSize: 14, fontWeight: 600, color: TRAIN.blue, fontVariantNumeric: "tabular-nums" }}>
            {targetLine({ ...ex, name: effectiveName }, entry.sets.length)}
          </div>
          {renderMenu ? renderMenu(entry) : null}
        </div>
        <ChipRow chips={[
          exMeta?.muscleGroup,
          ex.tempo ? `Tempo ${ex.tempo}` : null,
          entry.substitutedName ? `Swapped for ${entry.name}` : null,
        ]} />
      </div>

      <CueList note={ex.note} cues={exMeta?.cues} rightSlot={best ? (
        <span style={{ fontFamily: BRAND.sans, fontSize: 12.5, color: TRAIN.muted, whiteSpace: "nowrap", flexShrink: 0 }}>Best <b style={{ color: TRAIN.deep }}>{fmtLoggedSetTotal(best.set, timed, best.entry || entry)}</b>{best.date ? ` · ${fmtHistoryDate(best.date, { short: true })}` : ""}</span>
      ) : null} />

      <SetLogRows hideBest side={side} entry={entry} timed={timed} lastSets={lastSets} best={best} prog={displayProg} rpePickerFor={rpePickerFor} setRpePickerFor={setRpePickerFor} patchSet={patchSet} addSet={addSet} toggleDone={handleToggleDone} onHistory={onHistory ? () => onHistory(entry) : null} onSwap={() => setSubFor(subbing ? null : entry.id)} swapOpen={subbing} />

      {subbing && <SwapExercise key={entry.id} hideButton entry={entry} library={customExercises} programSubs={ex.substitutes} isCoach={isCoach} open={subbing} onToggle={() => setSubFor(subbing ? null : entry.id)} onPick={(n) => { patchEntry(entry.id, { substitutedName: n }); setSubFor(null); }} />}

      {justCompleted && (
        <div style={{ fontFamily: BRAND.sans, color: TRAIN.muted, fontSize: 13.5, fontWeight: 500 }}>Now {nextLabel} for the next set</div>
      )}
    </div>
  );
}
