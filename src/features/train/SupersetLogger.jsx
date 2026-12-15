import { useState } from "react";
import { SwapExercise } from "./SwapExercise.jsx";
import { BRAND } from "../../theme/tokens.js";
import { isTimedExercise } from "../../lib/browser.js";
import { getVideoThumb } from "../../lib/exerciseVideos.js";
import { lastSessionSetsFor, bestSetFor, suggestProgression, suggestPlateauBump } from "../../lib/trainingLogs.js";
import { prescriptionLine, entryDone } from "./trainRoadmap.js";
import { getExerciseMeta } from "../../lib/exerciseMeta.js";
import { MuscleGroupTag } from "./ExerciseTag.jsx";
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
export function SupersetLogger({ isCoach = false, group, exById, logsBefore, taxonomyMap = {}, customExercises = [], rpePickerFor, setRpePickerFor, patchSet, patchEntry, addSet, toggleDone, onPlayVideo, renderMenu = null, onHistory = null, onAllDone = null }) {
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
  const libVideo = (customExercises || []).find((it) => it.name === effectiveName && it.videoUrl)?.videoUrl;
  const thumb = getVideoThumb(libVideo || ex.videoUrl);
  const letters = group.map((_, i) => GROUP_LETTERS[i] || String(i + 1));
  const subbing = subFor === entry.id;

  function selectTab(i) { setActiveIdx(i); setJustCompleted(false); setSubFor(null); }
  function handleToggleDone(en, si) {
    const marking = !en.sets[si]?.done;
    // Rest only after the last exercise of the round (ticking B), never
    // between A and B. Ticking A flips straight to B.
    toggleDone(en, si, { startRest: active === group.length - 1 });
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
    <div style={{ display: "grid", gap: 14 }}>

      <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
            <div style={{ flex: 1, minWidth: 0, fontFamily: BRAND.display, fontSize: 24, fontWeight: 700, letterSpacing: "-0.02em", lineHeight: 1.12, color: TRAIN.ink }}>{effectiveName}</div>
            {renderMenu && renderMenu(entry)}
          </div>
          <div style={{ fontFamily: BRAND.sans, color: TRAIN.muted, fontSize: 13.5, marginTop: 4 }}>{prescriptionLine(ex) || "—"}</div>
          {exMeta?.muscleGroup && <div style={{ marginTop: 4 }}><MuscleGroupTag muscleGroup={exMeta.muscleGroup} needsReview={exMeta.needsReview} /></div>}
        </div>
        {thumb && (
          <button onClick={() => onPlayVideo(thumb.videoId, effectiveName)} aria-label={`Watch ${effectiveName} video`} style={{ width: 56, height: 44, padding: 0, border: `1px solid ${TRAIN.hairline}`, borderRadius: 10, overflow: "hidden", cursor: "pointer", position: "relative", background: TRAIN.surface, flexShrink: 0 }}>
            <img src={thumb.thumb} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            <span style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "#FFFFFF", fontSize: 13, textShadow: "0 1px 6px rgba(0,0,0,.7)" }}>▶</span>
          </button>
        )}
      </div>

      <div style={{ display: "flex", gap: 18, borderBottom: `1px solid ${TRAIN.hairline}` }}>
        {group.map((en, i) => {
          const enActive = i === active;
          const done = en.sets.filter((s) => s.done).length;
          return (
            <button key={en.id} onClick={() => selectTab(i)} style={{ flex: 1, minWidth: 0, display: "grid", gap: 5, justifyItems: "start", padding: "2px 0 9px", cursor: "pointer", background: "transparent", border: "none", borderBottom: `2px solid ${enActive ? TRAIN.teal : "transparent"}`, marginBottom: -1, textAlign: "left" }}>
              <div style={{ fontFamily: BRAND.sans, color: enActive ? TRAIN.ink : TRAIN.muted, fontWeight: enActive ? 700 : 500, fontSize: 14, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", maxWidth: "100%" }}>{letters[i]} · {en.substitutedName || en.name}</div>
              <div style={{ display: "flex", gap: 4 }}>
                {en.sets.map((s, si) => (
                  <div key={si} style={{ width: 6, height: 6, borderRadius: "50%", background: s.done ? TRAIN.teal : TRAIN.lineStrong }} />
                ))}
              </div>
              <div style={{ fontFamily: BRAND.sans, color: TRAIN.faint, fontSize: 11, fontWeight: 500 }}>{done}/{en.sets.length}</div>
            </button>
          );
        })}
      </div>

      <CueList note={ex.note} cues={exMeta?.cues} />

      <SetLogRows side={side} entry={entry} timed={timed} lastSets={lastSets} best={best} prog={displayProg} rpePickerFor={rpePickerFor} setRpePickerFor={setRpePickerFor} patchSet={patchSet} addSet={addSet} toggleDone={handleToggleDone} onHistory={onHistory ? () => onHistory(entry) : null} />

      <SwapExercise entry={entry} library={customExercises} programSubs={ex.substitutes} isCoach={isCoach} open={subbing} onToggle={() => setSubFor(subbing ? null : entry.id)} onPick={(n) => { patchEntry(entry.id, { substitutedName: n }); setSubFor(null); }} />

      {justCompleted && (
        <div style={{ fontFamily: BRAND.sans, color: TRAIN.muted, fontSize: 13.5, fontWeight: 500 }}>Now {nextLabel} for the next set</div>
      )}
    </div>
  );
}
