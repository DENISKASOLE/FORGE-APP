import { UseSessionPrompt } from "../sessions/SessionsScreens.jsx";
import { Skeleton } from "../../components/ui/Skeleton.jsx";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "../../supabaseClient.js";
import { BRAND } from "../../theme/tokens.js";
import { Button } from "../../components/ui/Button.jsx";
import { Card } from "../../components/ui/Card.jsx";
import { Field, inputStyle } from "../../components/ui/Field.jsx";
import { modalBackdrop, coachModalBackdrop, coachPanelCard } from "../../components/ui/modal.js";
import { VideoPlayerModal } from "../../components/ui/VideoPlayerModal.jsx";
import { FixedActionBar } from "../../components/ui/FixedActionBar.jsx";
import { FixedTopBar } from "../../components/ui/FixedTopBar.jsx";
import { CalendarStrip, CalendarDayNumber } from "../../components/ui/CalendarStrip.jsx";
import { InjuryBanner } from "../../components/ui/InjuryBanner.jsx";
import { SetLogRows } from "./SetLogRows.jsx";
import { SupersetLogger } from "./SupersetLogger.jsx";
import { CueList } from "./CueList.jsx";
import { sideUnit, cleanReps } from "../../lib/unilateral.js";
import { SwapExercise, SubstitutePicker } from "./SwapExercise.jsx";
import { substitutesFor, swappedEntry } from "../../lib/substitutes.js";
import { showToast } from "../../components/ui/Toast.jsx";
import { haptic } from "../../lib/haptics.js";
import { confirmDialog, promptDialog } from "../../components/ui/ConfirmDialog.jsx";
import { useIsMobile, useCoachLayout, useCoachDesktop, isTimedExercise } from "../../lib/browser.js";
import { uid } from "../../lib/uid.js";
import { isoDate, startOfWeek, addDays } from "../../lib/dateUtils.js";
import { upsertSection, upsertTrainerData, loadTrainerTemplates } from "../../lib/clientData.js";
import { sharePdfBlob, safeFilename } from "../../lib/pdf.js";
import { readJson, writeJson } from "../../lib/cache.js";
import { getVideoThumb, resolveExerciseThumb } from "../../lib/exerciseVideos.js";
import { loadCustomExerciseLibrary, setCachedCustomExerciseLibrary } from "../../lib/customExerciseLibrary.js";
import { useCustomExerciseLibrary } from "./useCustomExerciseLibrary.js";
import { GOAL_OPTIONS } from "../../lib/constants.js";
import {
  fmtLoad, fmtSetTarget, fmtExerciseSummary, blockTitle, exerciseTag, fmtClock,
  emptyTrainingLogs, startSession, sessionForWorkout, upsertSessionInLogs,
  lastSessionSetsFor, lastNSessionsFor, bestSetFor, sessionStatsV2, detectSessionPBs, groupSessionSteps,
  fmtLoggedSetTotal, fmtHistoryDate,
} from "../../lib/trainingLogs.js";
import {
  newExercise, newBlock, newWorkout, newProgWeek, newProgram, cloneWithNewIds,
  DOW_LETTER, DOW_LABEL, dayDate, restNoteFor, workoutForDay,
  unassignedWorkouts, normalizeProgramDays, buildProgramDays, currentProgramWeek,
  programTiming, programNameForClient, programDisplayName,
  exerciseCountOf, findPrescribedExercise, spliceProgramFromWeek,
} from "../../lib/programModel.js";
import { EXERCISE_LIBRARY } from "./exerciseLibraryData.js";
import { EXERCISE_TAXONOMY, MUSCLE_GROUPS, MOVEMENT_PATTERNS } from "./exerciseTaxonomy.js";
import { getExerciseMeta } from "../../lib/exerciseMeta.js";
import { mergeExerciseLibrary, searchExerciseRows, catalogueVideoFor } from "../../lib/exerciseCatalogue.js";
import { MuscleGroupTag, MovementPatternTag } from "./ExerciseTag.jsx";
import { ExerciseDetailModal } from "./ExerciseDetailModal.jsx";
import { CoachAssistantModal } from "../coach/CoachAssistant.jsx";
import { TRAIN, trainPage, trainCard, trainChip, trainTitle, trainSectionTitle, trainLabel } from "./trainTheme.js";
import { ExerciseVisual, PlayBadge } from "./ExerciseVisual.jsx";
import { ExerciseCardHeader, ChipRow, NextPill, StateMark, SmallExerciseRow, RoadmapThread, RoadmapPill, MuscleTargetRow } from "./trainCards.jsx";
import { TrainPrimary, TrainGhost, TrainStat, TrainField } from "./trainUi.jsx";
import { prescriptionLine, prescriptionParts, roadmapBlockInfo, mergeRoadmapSections, entryDone, stepEntries, firstOpenStep, smallRowMeta, platesForSide, previewTarget, targetLine, TRACKING_FIELDS, trackingFieldsFor, sessionSummary, summaryShareText, isTrainImmersive } from "./trainRoadmap.js";
import { WEIGHT_MODES, BAR_OPTIONS, weightModeFor, barKgFor, totalLoadKg, fmtKg, weightModeHint } from "../../lib/loadType.js";
import { BackButton, CloseButton } from "../../components/ui/BubbleButton.jsx";
import { METHOD_TEMPLATES, METHOD_SECTIONS, QUALITIES, programFromMethodTemplate, blankMethodProgram, weekBalance, suggestionsFor, exerciseFromCatalogue } from "./forgeMethod.js";
import { buildProgramPDF } from "../../lib/programPdf.js";
import { MainTabTitle } from "../../components/ui/MainTabTitle.jsx";
import { SelfGuidedPanel } from "./SelfGuided.jsx";
import { normalizeAccess, isSelfGuided } from "./selfGuided.js";

// Coach's own exercises: shared cached loader (lib/customExerciseLibrary)
// so every Train surface resolves library video thumbnails from one fetch.
const loadExerciseLibraryData = loadCustomExerciseLibrary;

export async function downloadProgramPDF2(client, program) {
  if (!program) return;
  const blob = await buildProgramPDF(client, program);
  return { blob, filename: `${safeFilename(`${client?.name || "Client"}'s Program`)}.pdf` };
}

function FilterChipRow({ options, selected, onSelect, colorOn }) {
  return (
    <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
      <button onClick={() => onSelect(null)} style={{ fontFamily: BRAND.sans, fontSize: 11, fontWeight: 500, borderRadius: 999, padding: "6px 12px", cursor: "pointer", background: !selected ? colorOn : BRAND.card2, color: !selected ? BRAND.btnInk : BRAND.muted, border: `${BRAND.hairline} solid ${!selected ? colorOn : BRAND.line}` }}>All</button>
      {options.map((opt) => (
        <button key={opt} onClick={() => onSelect(selected === opt ? null : opt)} style={{ fontFamily: BRAND.sans, fontSize: 11, fontWeight: 500, borderRadius: 999, padding: "6px 12px", cursor: "pointer", background: selected === opt ? colorOn : BRAND.card2, color: selected === opt ? BRAND.btnInk : BRAND.muted, border: `${BRAND.hairline} solid ${selected === opt ? colorOn : BRAND.line}` }}>{opt}</button>
      ))}
    </div>
  );
}
export function ExerciseLibraryScreen({ trainerId, onBack }) {
  const coachLayout = useCoachLayout();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [detailFor, setDetailFor] = useState(null);
  const [query, setQuery] = useState("");
  const [muscleFilter, setMuscleFilter] = useState(null);
  const [patternFilter, setPatternFilter] = useState(null);
  const [visibleCount, setVisibleCount] = useState(80);
  const taxonomyMap = useExerciseTaxonomyMap();

  useEffect(() => { loadExerciseLibraryData(trainerId).then((data) => { setItems(data); setLoading(false); }); }, [trainerId]);
  useEffect(() => { setVisibleCount(80); }, [query, muscleFilter, patternFilter]);

  async function persist(next) {
    setItems(next);
    setCachedCustomExerciseLibrary(trainerId, next);
    await upsertTrainerData(trainerId, "custom_exercise_library", { items: next });
  }
  async function saveItem(form) {
    if (editingItem?.id) await persist(items.map((it) => (it.id === editingItem.id ? { ...it, ...form } : it)));
    else await persist([{ id: uid(), ...form }, ...items]);
    setShowAdd(false); setEditingItem(null);
  }
  async function remove(id) { await persist(items.filter((it) => it.id !== id)); }

  // Every exercise in one list (Denis, 2026-12-19): the built-in
  // catalogue with demo videos, Forge Method included, with the
  // coach's own saved exercises merged on top. His entry wins, the
  // catalogue fills blanks, edit/delete stay his alone.
  const allRows = mergeExerciseLibrary(items);
  const filteredRows = searchExerciseRows(allRows, { query, muscleGroup: muscleFilter, movementPattern: patternFilter });
  const detailRow = detailFor ? allRows.find((r) => r.name === detailFor) : null;
  const ownCount = allRows.filter((r) => r.isCustom).length;

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <BackButton onClick={onBack} />
      </div>
      <div>
        <div style={{ fontSize: 26, fontWeight: 500 }}>Exercise Library</div>
        <div style={{ color: BRAND.muted, fontSize: 13, fontWeight: 400, marginTop: 3 }}>Every exercise with its demo video, ready to pick when you build a program. Yours are marked and stay editable.</div>
      </div>
      <Button onClick={() => { setEditingItem(null); setShowAdd(true); }} style={{ width: "100%" }}>+ Add Exercise</Button>
      <input className="liquid-search" aria-label="Search exercises" placeholder="Search exercises, try snatch or sled" value={query} onChange={(e) => setQuery(e.target.value)} style={inputStyle()} />

      <div style={{ display: "grid", gap: 8 }}>
        <div style={{ color: BRAND.dim, fontSize: 10, fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.14em" }}>Muscle group</div>
        <FilterChipRow options={MUSCLE_GROUPS} selected={muscleFilter} onSelect={setMuscleFilter} colorOn={BRAND.gold} />
        <div style={{ color: BRAND.dim, fontSize: 10, fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.14em", marginTop: 6 }}>Movement pattern</div>
        <FilterChipRow options={MOVEMENT_PATTERNS} selected={patternFilter} onSelect={setPatternFilter} colorOn={BRAND.blue} />
      </div>

      <div style={{ color: BRAND.dim, fontSize: 11, fontWeight: 500 }}>{filteredRows.length} of {allRows.length} exercises{ownCount ? ` · ${ownCount} yours` : ""}</div>

      {loading ? (
        <Skeleton />
      ) : filteredRows.length === 0 ? (
        <Card><div style={{ color: BRAND.muted }}>No exercises match. Try another search or filter.</div></Card>
      ) : (
        <>
        <div style={{ display: "grid", gridTemplateColumns: coachLayout === "phone" ? "minmax(0,1fr)" : "repeat(auto-fit,minmax(320px,1fr))", gap: 10, alignItems: "start" }}>
        {filteredRows.slice(0, visibleCount).map((r) => {
          const t = getVideoThumb(r.videoUrl);
          return (
            <div key={r.id} style={{ display: "flex", alignItems: "center", gap: 12, background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: BRAND.radiusCard, padding: 12 }}>
              <button onClick={() => setDetailFor(r.name)} style={{ display: "flex", alignItems: "center", gap: 12, flex: 1, minWidth: 0, background: "transparent", border: "none", padding: 0, cursor: "pointer", textAlign: "left" }}>
                {t ? <img src={t.thumb} alt="Exercise video" loading="lazy" style={{ width: 52, height: 52, objectFit: "cover", borderRadius: BRAND.radiusControl, flexShrink: 0 }} /> : <div style={{ width: 52, height: 52, borderRadius: BRAND.radiusControl, background: BRAND.card2, flexShrink: 0 }} />}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 500, fontSize: 14, color: BRAND.text }}>{r.name}</div>
                  <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 3, flexWrap: "wrap" }}>
                    <MuscleGroupTag muscleGroup={r.muscleGroup} needsReview={r.needsReview} />
                    <MovementPatternTag movementPattern={r.movementPattern} />
                    {r.isCustom && <span style={{ fontSize: 11, color: BRAND.muted, fontWeight: 500 }}>Yours</span>}
                    {r.isForgeMethod && <span style={{ fontSize: 11, color: BRAND.muted, fontWeight: 500 }}>Forge Method</span>}
                    {(r.substitutes || []).length > 0 && <span style={{ fontSize: 11, color: BRAND.muted, fontWeight: 500 }}>⇄ {r.substitutes.length} swap{r.substitutes.length === 1 ? "" : "s"}</span>}
                  </div>
                </div>
              </button>
              {r.isCustom && <button onClick={() => { setEditingItem(r.customItem || r); setShowAdd(true); }} style={{ background: "transparent", border: "none", color: BRAND.gold, fontWeight: 500, fontSize: 12, cursor: "pointer" }}>Edit</button>}
              {r.isCustom && <button onClick={() => remove(r.customItem?.id || r.id)} aria-label={`Delete ${r.name}`} style={{ background: "transparent", border: "none", color: BRAND.yellow, fontWeight: 500, fontSize: 15, cursor: "pointer" }}>x</button>}
            </div>
          );
        })}
        </div>
        {filteredRows.length > visibleCount && (
          <Button variant="dark" onClick={() => setVisibleCount((c) => c + 80)} style={{ width: "100%" }}>Show more ({filteredRows.length - visibleCount} left)</Button>
        )}
        </>
      )}
      {showAdd && <AddCustomExerciseModal initial={editingItem} allNames={allRows.map((r) => r.name)} onClose={() => { setShowAdd(false); setEditingItem(null); }} onSave={saveItem} />}
      {detailRow && <ExerciseDetailModal name={detailRow.name} videoUrl={detailRow.videoUrl} meta={getExerciseMeta(detailRow.name, { dbMetaByName: taxonomyMap, customItems: items })} onClose={() => setDetailFor(null)} />}
    </div>
  );
}
export function AddCustomExerciseModal({ initial, onClose, onSave, allNames = [] }) {
  const coachLayout = useCoachLayout();
  const [name, setName] = useState(initial?.name || "");
  const [videoUrl, setVideoUrl] = useState(initial?.videoUrl || "");
  const [muscleGroup, setMuscleGroup] = useState(initial?.muscleGroup || "");
  const [movementPattern, setMovementPattern] = useState(initial?.movementPattern || "");
  const [cues, setCues] = useState(() => { const c = initial?.coachingCues || []; return [c[0] || "", c[1] || "", c[2] || ""]; });
  const [substitutes, setSubstitutes] = useState(initial?.substitutes || []);
  const [saving, setSaving] = useState(false);
  const thumb = getVideoThumb(videoUrl);
  function patchCue(i, v) { setCues((prev) => prev.map((c, ci) => (ci === i ? v : c))); }
  async function save() {
    if (!name.trim()) { showToast("Give this exercise a name.", "warn"); return; }
    // Only the name is required - muscle group, pattern and cues are
    // optional so an old exercise can be saved with just a new video link.
    const url = videoUrl.trim();
    if (url && !/^https?:\/\//i.test(url)) { showToast("Video link should start with https://", "warn"); return; }
    setSaving(true);
    const filled = cues.map((c) => c.trim());
    await onSave({ name: name.trim(), videoUrl: url, muscleGroup, movementPattern, coachingCues: filled.some(Boolean) ? filled.filter(Boolean) : [], substitutes });
    setSaving(false);
    showToast(initial ? "Exercise updated" : "Exercise added");
  }
  // Pinned to the top of the screen (not the page), so it opens right
  // where the coach is, with no scrolling to find it.
  return createPortal(
    <div style={coachLayout === "phone" ? { ...modalBackdrop(), alignItems: "flex-start", paddingTop: "max(16px, env(safe-area-inset-top))", overflowY: "auto" } : coachModalBackdrop(coachLayout)}>
      <Card style={coachLayout === "phone" ? { width: "100%", maxWidth: 420, maxHeight: "calc(100dvh - 32px)", overflow: "auto" } : coachPanelCard(coachLayout, 520)}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div style={{ fontSize: 18, fontWeight: 500 }}>{initial ? "Edit Exercise" : "New Exercise"}</div>
          <CloseButton onClick={onClose} />
        </div>
        <Field label="Exercise name" value={name} onChange={setName} placeholder="e.g. Cable Crossover" />
        <div style={{ marginTop: 10 }}><Field label="Video link" value={videoUrl} onChange={setVideoUrl} placeholder="https://..." /></div>
        {thumb && <img src={thumb.thumb} alt="Exercise video" style={{ width: 160, height: 90, objectFit: "cover", borderRadius: BRAND.radiusControl, border: `${BRAND.hairline} solid ${BRAND.line}`, marginTop: 8 }} />}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 10 }}>
          <label><div style={{ color: BRAND.muted, fontSize: 10, fontWeight: 500, marginBottom: 3 }}>Muscle group</div>
            <select value={muscleGroup} onChange={(e) => setMuscleGroup(e.target.value)} style={inputStyle()}>
              <option value="">Select...</option>
              {MUSCLE_GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
            </select>
          </label>
          <label><div style={{ color: BRAND.muted, fontSize: 10, fontWeight: 500, marginBottom: 3 }}>Movement pattern</div>
            <select value={movementPattern} onChange={(e) => setMovementPattern(e.target.value)} style={inputStyle()}>
              <option value="">Select...</option>
              {MOVEMENT_PATTERNS.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </label>
        </div>
        <div style={{ color: BRAND.muted, fontSize: 10, fontWeight: 500, marginTop: 14, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.1em" }}>Coaching cues (optional)</div>
        {[0, 1, 2].map((i) => (
          <div key={i} style={{ marginTop: i ? 8 : 0 }}>
            <Field label={i === 0 ? "Setup" : i === 1 ? "Execution" : "Common fault to avoid"} value={cues[i]} onChange={(v) => patchCue(i, v)} placeholder={i === 0 ? "e.g. Pin shoulder blades back and down" : i === 1 ? "e.g. Lower to mid-chest, elbows tucked ~45°" : "e.g. Don't let elbows flare out"} />
          </div>
        ))}
        <div style={{ color: BRAND.muted, fontSize: 10, fontWeight: 500, marginTop: 14, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.1em" }}>Substitutes (swaps clients can pick)</div>
        <SubstitutePicker value={substitutes} onChange={setSubstitutes} names={allNames} exclude={name} hint="Clients can only swap to these. You can change them for one client inside their program." />
        <Button onClick={save} disabled={saving} style={{ width: "100%", marginTop: 14 }}>{saving ? "Saving..." : initial ? "Save Changes" : "+ Add Exercise"}</Button>
      </Card>
    </div>,
    document.body
  );
}
export function ExerciseLibraryEditor({ trainerId, onClose }) {
  const coachLayout = useCoachLayout();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [query, setQuery] = useState("");

  useEffect(() => { loadExerciseLibraryData(trainerId).then((data) => { setItems(data); setLoading(false); }); }, [trainerId]);

  async function persist(next) {
    setItems(next);
    setCachedCustomExerciseLibrary(trainerId, next);
    await upsertTrainerData(trainerId, "custom_exercise_library", { items: next });
  }
  async function saveItem(form) {
    if (editingItem?.id) await persist(items.map((it) => (it.id === editingItem.id ? { ...it, ...form } : it)));
    else await persist([{ id: uid(), ...form }, ...items]);
    setShowAdd(false); setEditingItem(null);
  }
  async function remove(id) { await persist(items.filter((it) => it.id !== id)); }

  const allRows = mergeExerciseLibrary(items);
  const rows = searchExerciseRows(allRows, { query }).slice(0, 60);

  return createPortal(
    <div style={coachModalBackdrop(coachLayout)}>
      <Card style={coachPanelCard(coachLayout, 560)}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 6 }}>
          <div style={{ fontSize: 19, fontWeight: 500 }}>Exercise Library</div>
          <CloseButton onClick={onClose} />
        </div>
        <div style={{ color: BRAND.muted, fontSize: 12, marginBottom: 14 }}>All {allRows.length} exercises with demo videos, yours included. Search, then add it in the builder with the video already attached.</div>

        <Button onClick={() => { setEditingItem(null); setShowAdd(true); }} style={{ width: "100%" }}>+ Add Exercise</Button>
        <input className="liquid-search" aria-label="Search exercises" placeholder="Search exercises" value={query} onChange={(e) => setQuery(e.target.value)} style={{ ...inputStyle(), marginTop: 10 }} />

        <div style={{ color: BRAND.muted, fontSize: 11, fontWeight: 500, margin: "18px 0 8px", textTransform: "uppercase" }}>Exercises ({allRows.length})</div>
        {loading ? <Skeleton rows={2} /> : rows.length === 0 ? <div style={{ color: BRAND.dim, fontSize: 13 }}>No exercises match that search.</div> : (
          rows.map((r) => {
            const t = getVideoThumb(r.videoUrl);
            return (
              <div key={r.id} style={{ display: "flex", alignItems: "center", gap: 10, background: BRAND.card2, borderRadius: BRAND.radiusControl, padding: 10, marginBottom: 8 }}>
                {t ? <img src={t.thumb} alt="Exercise video" loading="lazy" style={{ width: 52, height: 52, objectFit: "cover", borderRadius: BRAND.radiusControl, flexShrink: 0 }} /> : <div style={{ width: 52, height: 52, borderRadius: BRAND.radiusControl, background: BRAND.panel, flexShrink: 0 }} />}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 500, fontSize: 13 }}>{r.name}</div>
                  <div style={{ display: "flex", gap: 6, alignItems: "center", marginTop: 3, flexWrap: "wrap" }}>
                    <div style={{ color: BRAND.dim, fontSize: 11 }}>{r.videoUrl ? "Video attached" : "No video"}{r.isCustom ? " · Yours" : ""}{r.isForgeMethod ? " · Forge Method" : ""}</div>
                    <MuscleGroupTag muscleGroup={r.muscleGroup} needsReview={r.needsReview} />
                  </div>
                </div>
                {r.isCustom && <button onClick={() => { setEditingItem(r.customItem || r); setShowAdd(true); }} style={{ background: "transparent", border: "none", color: BRAND.gold, fontWeight: 500, fontSize: 12, cursor: "pointer" }}>Edit</button>}
                {r.isCustom && <button onClick={() => remove(r.customItem?.id || r.id)} aria-label={`Delete ${r.name}`} style={{ background: "transparent", border: "none", color: BRAND.yellow, fontWeight: 500, fontSize: 15, cursor: "pointer" }}>x</button>}
              </div>
            );
          })
        )}
        {showAdd && <AddCustomExerciseModal initial={editingItem} allNames={allRows.map((r) => r.name)} onClose={() => { setShowAdd(false); setEditingItem(null); }} onSave={saveItem} />}
      </Card>
    </div>,
    document.body
  );
}
export function BlockEditor({ block, index, onChange, onDelete, onMoveUp, onMoveDown, isMobile, trainerId }) {
  const [addSearch, setAddSearch] = useState("");
  const [openEx, setOpenEx] = useState(null);
  const [playingVideo, setPlayingVideo] = useState(null);
  const [showLibrary, setShowLibrary] = useState(false);
  const [customLibrary, setCustomLibrary] = useState([]);
  useEffect(() => { if (trainerId) loadExerciseLibraryData(trainerId).then(setCustomLibrary); }, [trainerId, showLibrary]);
  const mergedRows = mergeExerciseLibrary(customLibrary);
  const customVideoMap = Object.fromEntries(mergedRows.filter((it) => it.videoUrl).map((it) => [it.name, it.videoUrl]));
  const customNames = mergedRows.map((it) => it.name);
  const suggestions = !addSearch ? [] : searchExerciseRows(mergedRows, { query: addSearch }).slice(0, 20).map((r) => r.name);
  function patch(p) { onChange({ ...block, ...p }); }
  function patchEx(ei, p) { patch({ exercises: block.exercises.map((e, i) => (i === ei ? { ...e, ...p } : e)) }); }
  function addExercise(name) { const ex = newExercise(name); if (customVideoMap[name]) ex.videoUrl = customVideoMap[name]; patch({ exercises: [...block.exercises, ex] }); setAddSearch(""); }
  function deleteEx(ei) { patch({ exercises: block.exercises.filter((_, i) => i !== ei) }); }
  function moveEx(ei, dir) { const j = ei + dir; if (j < 0 || j >= block.exercises.length) return; const next = [...block.exercises]; [next[ei], next[j]] = [next[j], next[ei]]; patch({ exercises: next }); }
  function patchSet(ei, si, p) { patchEx(ei, { sets: block.exercises[ei].sets.map((s, i) => (i === si ? { ...s, ...p } : s)) }); }
  function addSet(ei) { const sets = block.exercises[ei].sets; const last = sets[sets.length - 1]; patchEx(ei, { sets: [...sets, { id: uid(), targetReps: last?.targetReps || "", targetLoad: last?.targetLoad || "", targetRpe: last?.targetRpe || "" }] }); }
  function removeSet(ei, si) { const sets = block.exercises[ei].sets; if (sets.length <= 1) return; patchEx(ei, { sets: sets.filter((_, i) => i !== si) }); }
  return (
    <>
    <div style={{ background: BRAND.card2, border: `1px solid ${block.type === "straight" ? BRAND.line : BRAND.gold}`, borderRadius: BRAND.radiusCard, padding: 12, marginBottom: 10 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <div style={{ color: BRAND.gold, fontWeight: 500 }}>{blockTitle(block, index)}</div>
          <span style={{ fontSize: 11, fontWeight: 700, color: BRAND.gold, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: 999, padding: "4px 9px" }}>{roadmapBlockInfo(block).section}{roadmapBlockInfo(block).group ? ` · ${roadmapBlockInfo(block).group}` : ""}</span>
          <input value={block.name || ""} onChange={(e) => patch({ name: e.target.value })} placeholder={block.type === "straight" ? "Section name (Warm-up, Main, Finisher...)" : "Group name (optional, inside Main)"} aria-label="Block name" style={inputStyle({ padding: "6px 8px", width: 210 })} />
          <select value={block.type} onChange={(e) => patch({ type: e.target.value })} aria-label="Block type" style={inputStyle({ padding: "6px 8px", width: "auto" })}>
            <option value="straight">Straight sets</option><option value="superset">Superset (in Main)</option><option value="circuit">Circuit (in Main)</option>
          </select>
          {block.type === "circuit" && <input value={block.rounds || ""} onChange={(e) => patch({ rounds: Number(e.target.value || 1) })} placeholder="Rounds" style={inputStyle({ width: 70 })} />}
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <button onClick={() => setShowLibrary(true)} style={{ background: BRAND.card2, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: 999, padding: "5px 10px", color: BRAND.gold, fontWeight: 500, fontSize: 11, cursor: "pointer" }}>Exercise Library</button>
          <button type="button" aria-label="Move up" onClick={onMoveUp} style={{ background: "transparent", border: "none", color: BRAND.muted, fontWeight: 500, cursor: "pointer", padding: "10px 12px", minWidth: 44, minHeight: 44 }}>▲</button>
          <button type="button" aria-label="Move down" onClick={onMoveDown} style={{ background: "transparent", border: "none", color: BRAND.muted, fontWeight: 500, cursor: "pointer", padding: "10px 12px", minWidth: 44, minHeight: 44 }}>▼</button>
          <button type="button" aria-label="Delete" onClick={onDelete} style={{ background: "transparent", border: "none", color: BRAND.yellow, fontWeight: 500, cursor: "pointer", padding: "10px 12px", minWidth: 44, minHeight: 44 }}>x</button>
        </div>
      </div>
      {showLibrary && <ExerciseLibraryEditor trainerId={trainerId} onClose={() => setShowLibrary(false)} />}
      {block.exercises.map((ex, ei) => {
        const open = openEx === ei;
        return (
          <div key={ex.id} style={{ borderTop: `${BRAND.hairline} solid ${BRAND.line}`, marginTop: 10, paddingTop: 10 }}>
            <div style={{ display: "grid", gridTemplateColumns: "auto 1fr auto", gap: 8, alignItems: "center" }}>
              <div style={{ background: BRAND.gold, color: BRAND.btnInk, borderRadius: BRAND.radiusControl, padding: "4px 8px", fontWeight: 500, fontSize: 12 }}>{exerciseTag(block, index, ei)}</div>
              <input value={ex.name} onChange={(e) => patchEx(ei, { name: e.target.value })} style={inputStyle({ fontWeight: 500 })} />
              <div style={{ display: "flex" }}>
                <button onClick={() => moveEx(ei, -1)} style={{ background: "transparent", border: "none", color: BRAND.muted, fontWeight: 500, cursor: "pointer", padding: "10px 12px", minWidth: 44, minHeight: 44 }}>▲</button>
                <button onClick={() => moveEx(ei, 1)} style={{ background: "transparent", border: "none", color: BRAND.muted, fontWeight: 500, cursor: "pointer", padding: "10px 12px", minWidth: 44, minHeight: 44 }}>▼</button>
                <button onClick={() => setOpenEx(open ? null : ei)} style={{ background: "transparent", border: "none", color: BRAND.gold, fontWeight: 500, cursor: "pointer", padding: "10px 12px", minWidth: 44, minHeight: 44 }}>{open ? "-" : "..."}</button>
                <button onClick={() => deleteEx(ei)} style={{ background: "transparent", border: "none", color: BRAND.yellow, fontWeight: 500, cursor: "pointer", padding: "10px 12px", minWidth: 44, minHeight: 44 }}>x</button>
              </div>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(3, minmax(90px, 160px))", gap: 8, marginTop: 8 }}>
              <label><div style={{ color: BRAND.muted, fontSize: 10, fontWeight: 500, marginBottom: 3 }}>Load type</div><select value={ex.loadType || "kg"} onChange={(e) => patchEx(ei, { loadType: e.target.value })} style={inputStyle()}>{["kg", "%1RM", "RPE", "BW"].map((t) => <option key={t} value={t}>{t}</option>)}</select></label>
              <label><div style={{ color: BRAND.muted, fontSize: 10, fontWeight: 500, marginBottom: 3 }}>Tempo</div><input value={ex.tempo || ""} onChange={(e) => patchEx(ei, { tempo: e.target.value })} placeholder="3010" style={inputStyle()} /></label>
              <label><div style={{ color: BRAND.muted, fontSize: 10, fontWeight: 500, marginBottom: 3 }}>Rest</div><input value={ex.rest || ""} onChange={(e) => patchEx(ei, { rest: e.target.value })} placeholder="90s" style={inputStyle()} /></label>
            </div>
            <div style={{ marginTop: 8 }}>
              {ex.sets.map((s, si) => (
                <div key={s.id} style={{ display: "grid", gridTemplateColumns: isMobile ? "34px 1fr 1fr 64px 26px" : "44px 1fr 1fr 90px 30px", gap: 8, marginBottom: 6, alignItems: "center" }}>
                  <div style={{ color: BRAND.muted, fontWeight: 500 }}>S{si + 1}</div>
                  <input value={s.targetReps || ""} onChange={(e) => patchSet(ei, si, { targetReps: e.target.value })} placeholder="Reps / time" style={inputStyle()} />
                  <input value={s.targetLoad || ""} onChange={(e) => patchSet(ei, si, { targetLoad: e.target.value })} placeholder={ex.loadType === "BW" ? "+kg" : ex.loadType || "kg"} style={inputStyle()} />
                  <input value={s.targetRpe || ""} onChange={(e) => patchSet(ei, si, { targetRpe: e.target.value })} placeholder="RPE" style={inputStyle()} />
                  <button onClick={() => removeSet(ei, si)} style={{ background: "transparent", border: "none", color: BRAND.yellow, fontWeight: 500, cursor: "pointer" }}>x</button>
                </div>
              ))}
              <Button variant="dark" onClick={() => addSet(ei)} style={{ padding: "6px 12px", fontSize: 12 }}>+ Set</Button>
            </div>
            {open && <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 8, marginTop: 8 }}>
              <label><div style={{ color: BRAND.muted, fontSize: 10, fontWeight: 500, marginBottom: 3 }}>Coach note</div><input value={ex.note || ""} onChange={(e) => patchEx(ei, { note: e.target.value })} placeholder="Cue, setup, intent..." style={inputStyle()} /></label>
              <label><div style={{ color: BRAND.muted, fontSize: 10, fontWeight: 500, marginBottom: 3 }}>Video link</div><input value={ex.videoUrl || ""} onChange={(e) => patchEx(ei, { videoUrl: e.target.value })} placeholder="https://..." style={inputStyle()} />
                {getVideoThumb(ex.videoUrl) && (() => { const t = getVideoThumb(ex.videoUrl); return <button onClick={() => setPlayingVideo({ videoId: t.videoId, title: ex.name })} style={{ padding: 0, border: "none", background: "transparent", cursor: "pointer", display: "inline-block", position: "relative", marginTop: 8 }}><img src={t.thumb} alt="Exercise video" style={{ width: 140, height: 79, objectFit: "cover", borderRadius: BRAND.radiusControl, border: `${BRAND.hairline} solid ${BRAND.line}` }} /><div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}><PlayBadge width={24} /></div></button>; })()}
              </label>
            </div>}
            {open && (() => {
              const libSubs = substitutesFor(ex.name, mergedRows);
              return (
                <div style={{ marginTop: 10 }}>
                  <div style={{ color: BRAND.muted, fontSize: 10, fontWeight: 500, marginBottom: 3 }}>Swaps for this client</div>
                  <SubstitutePicker value={ex.substitutes || []} onChange={(v) => patchEx(ei, { substitutes: v })} names={customNames} exclude={ex.name}
                    hint={(ex.substitutes || []).length ? "Only these swaps are offered to this client for this exercise." : libSubs.length ? `Using the library swaps: ${libSubs.join(", ")}. Add swaps here to use different ones for this client only.` : "No library swaps set. Add swaps here, or set them in the Exercise Library."} />
                </div>
              );
            })()}
          </div>
        );
      })}
      <div style={{ marginTop: 10 }}>
        <input className="liquid-search" placeholder={block.exercises.length ? "Add an exercise..." : "Search all exercises..."} value={addSearch} onChange={(e) => setAddSearch(e.target.value)} style={inputStyle()} />

        {addSearch && <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 6 }}>
          {suggestions.map((n) => <button key={n} onClick={() => addExercise(n)} style={{ background: BRAND.panel, color: BRAND.text, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: 999, padding: "6px 10px", fontWeight: 500, cursor: "pointer" }}>+ {n}</button>)}
          {suggestions.length === 0 && (
            <button onClick={() => setShowLibrary(true)} style={{ background: BRAND.gold, color: BRAND.btnInk, border: "none", borderRadius: 999, padding: "6px 12px", fontWeight: 500, cursor: "pointer" }}>Not in the library - + Add new exercise</button>
          )}
        </div>}
      </div>
      {showLibrary && <ExerciseLibraryEditor trainerId={trainerId} onClose={() => setShowLibrary(false)} />}
    </div>
    {playingVideo && <VideoPlayerModal videoId={playingVideo.videoId} title={playingVideo.title} onClose={() => setPlayingVideo(null)} />}
    </>
  );
}

// Loading a template or an AI-drafted program used to wholesale-replace
// whatever the client already had, which quietly orphaned every logged
// session from the weeks it threw away (buildProgramDays can only ever
// show the weeks the current program still has). This asks which week the
// new material should start at, defaulting to right after the last
// existing week so nothing is lost unless the coach explicitly dials the
// start week back - see spliceProgramFromWeek.
async function askStartWeekAndSplice(existingProgram, incomingProgram, loadLabel) {
  const existingWeeks = existingProgram?.weeks?.length || 0;
  const maxStart = existingWeeks + 1;
  const raw = await promptDialog(
    `${loadLabel} This client's program already has ${existingWeeks} week${existingWeeks === 1 ? "" : "s"}. Which week should the new weeks start at? Weeks before that are left exactly as they are, so logged work stays visible. Enter ${maxStart} to keep every existing week and add the new ones after.`,
    String(maxStart),
    { title: "Start new weeks at...", confirmLabel: "Load" },
  );
  if (raw == null) return null;
  const startWeek = Math.min(Math.max(1, parseInt(raw, 10) || maxStart), maxStart);
  return spliceProgramFromWeek(existingProgram, incomingProgram, startWeek);
}

// ---------- Coach: Program Builder ----------
export function ProgramBuilder({ client, program, onClose, onSave }) {
  const isMobile = useIsMobile(520);
  const coachLayout = useCoachLayout();
  // Dedicated desktop web builder (>=1180px): days side by side +
  // exercise library right panel. Phone/tablet exactly as before.
  const isDesktopWeb = useCoachDesktop();
  const [libraryQuery, setLibraryQuery] = useState("");
  const isNarrow = coachLayout === "phone"; // phone stacks; tablet portrait keeps session+balance, landscape 3 columns
  const hadExistingProgram = program?.version === 2;
  const [p, setP] = useState(() => normalizeProgramDays(hadExistingProgram ? JSON.parse(JSON.stringify(program)) : newProgram(`${client.name?.split(" ")[0] || "Client"}'s Program`, client.goal || "General Fitness", 4)));
  const [wk, setWk] = useState(0);
  const [wo, setWo] = useState(0);
  const [templates, setTemplates] = useState([]);
  const [savingTpl, setSavingTpl] = useState(false);
  const [savingProgram, setSavingProgram] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState(null);
  const [quality, setQuality] = useState("Power");
  const [pdfBusy, setPdfBusy] = useState(false);
  const [customLibrary, setCustomLibrary] = useState([]);
  const trainerId = client.trainer_id;
  useEffect(() => {
    let active = true;
    if (!trainerId) return;
    loadTrainerTemplates(trainerId).then((list) => { if (active) setTemplates(list); });
    loadExerciseLibraryData(trainerId).then((list) => { if (active) setCustomLibrary(list || []); });
    return () => { active = false; };
  }, [trainerId]);
  async function loadTemplate(t) {
    const copy = cloneWithNewIds(t.program);
    const incoming = { ...copy, id: uid(), name: programNameForClient(p.name || copy.name, client.name), templateId: t.id };
    if (hadExistingProgram) {
      const spliced = await askStartWeekAndSplice(p, incoming, `Load "${t.name}"?`);
      if (!spliced) return;
      setP(spliced);
    } else {
      setP(normalizeProgramDays({ ...incoming, startDate: p.startDate || incoming.startDate || isoDate() }));
    }
    setWk(0); setWo(0);
  }
  async function loadMethodTemplate(t) {
    const incoming = programFromMethodTemplate(t, client.name);
    incoming.name = programNameForClient(p.name || incoming.name, client.name);
    if (hadExistingProgram) {
      const spliced = await askStartWeekAndSplice(p, incoming, `Start from "${t.name}"?`);
      if (!spliced) return;
      setP(spliced);
    } else setP(normalizeProgramDays({ ...incoming, startDate: p.startDate || incoming.startDate }));
    setWk(0); setWo(0);
    showToast(`${t.name} loaded. Make it theirs, then save.`, "success");
  }
  async function loadBlank() {
    const incoming = blankMethodProgram(client.name, p.goal);
    if (hadExistingProgram) {
      const spliced = await askStartWeekAndSplice(p, incoming, "Start blank?");
      if (!spliced) return;
      setP(spliced);
    } else setP(normalizeProgramDays({ ...incoming, startDate: p.startDate || incoming.startDate }));
    setWk(0); setWo(0);
  }
  const programSaved = savedSnapshot !== null && savedSnapshot === JSON.stringify(p);
  async function saveProgram() {
    if (savingProgram || programSaved) return;
    setSavingProgram(true);
    try {
      await onSave(p);
      setSavedSnapshot(JSON.stringify(p));
    } catch {
      showToast("Couldn't save the program. Check your connection and try again.", "error");
    } finally { setSavingProgram(false); }
  }
  async function sendProgramPdf() {
    setPdfBusy(true);
    try {
      const { blob, filename } = await downloadProgramPDF2(client, p);
      await sharePdfBlob(blob, filename, `${client.name}'s Program`);
    } finally { setPdfBusy(false); }
  }
  async function saveAsTemplate() {
    if (!trainerId) { showToast("No trainer linked to this client, so the template can't be saved.", "warn"); return; }
    const name = await promptDialog("Template name", p.name || "New Template", { title: "Save as Template" });
    if (!name) return;
    setSavingTpl(true);
    const entry = { id: uid(), name, goal: p.goal, weeks: p.weeks.length, savedAt: new Date().toISOString(), program: cloneWithNewIds(p) };
    const next = [entry, ...templates];
    setTemplates(next);
    await upsertTrainerData(trainerId, "templates", { templates: next });
    setSavingTpl(false);
    showToast(`Saved "${name}" to Templates.`, "success");
  }
  const week = p.weeks[Math.min(wk, p.weeks.length - 1)];
  const workout = week?.workouts[Math.min(wo, Math.max(0, (week?.workouts.length || 1) - 1))];
  const safeWk = p.weeks.indexOf(week);
  const safeWo = week ? week.workouts.indexOf(workout) : 0;
  function patchProgram(patch) { setP((prev) => ({ ...prev, ...patch })); }
  function patchWeek(patch) { setP((prev) => ({ ...prev, weeks: prev.weeks.map((w, i) => (i === safeWk ? { ...w, ...patch } : w)) })); }
  function patchWorkout(patch) { patchWeek({ workouts: week.workouts.map((w, i) => (i === safeWo ? { ...w, ...patch } : w)) }); }
  function addWeek() { setP((prev) => ({ ...prev, weeks: [...prev.weeks, newProgWeek(prev.weeks.length + 1)].map((w, i) => ({ ...w, weekNum: i + 1 })) })); setWk(p.weeks.length); }
  function duplicateWeek(i) { setP((prev) => { const copy = cloneWithNewIds(prev.weeks[i]); const weeks = [...prev.weeks.slice(0, i + 1), copy, ...prev.weeks.slice(i + 1)].map((w, j) => ({ ...w, weekNum: j + 1 })); return { ...prev, weeks }; }); }
  function deleteWeek(i) { setP((prev) => { const weeks = prev.weeks.filter((_, j) => j !== i).map((w, j) => ({ ...w, weekNum: j + 1 })); return { ...prev, weeks: weeks.length ? weeks : [newProgWeek(1)] }; }); setWk(0); setWo(0); }
  function copyWeekForward() { setP((prev) => ({ ...prev, weeks: prev.weeks.map((w, i) => (i > safeWk ? { ...cloneWithNewIds(prev.weeks[safeWk]), id: w.id, weekNum: w.weekNum, label: w.label, focus: w.focus, targetRpe: w.targetRpe } : w)) })); }
  function assignDay(dow, workoutId) {
    // One workout per day. Assigning a workout to a day pulls it off whatever day it was on.
    patchWeek({
      workouts: week.workouts.map((w) => {
        if (workoutId && w.id === workoutId) return { ...w, dayOfWeek: dow };
        if (Number(w.dayOfWeek) === dow) return { ...w, dayOfWeek: null };
        return w;
      }),
    });
  }
  function setRestNote(dow, note) { patchWeek({ restDays: { ...(week.restDays || {}), [dow]: note } }); }
  function addWorkout() { patchWeek({ workouts: [...week.workouts, newWorkout(`Workout ${week.workouts.length + 1}`)] }); setWo(week.workouts.length); }
  function duplicateWorkout(i) { const copy = cloneWithNewIds(week.workouts[i]); copy.name = `${copy.name} (copy)`; patchWeek({ workouts: [...week.workouts.slice(0, i + 1), copy, ...week.workouts.slice(i + 1)] }); }
  function deleteWorkout(i) { patchWeek({ workouts: week.workouts.filter((_, j) => j !== i) }); setWo(0); }
  function copyWorkoutToAllWeeks() { const src = week.workouts[safeWo]; setP((prev) => ({ ...prev, weeks: prev.weeks.map((w, i) => (i === safeWk ? w : { ...w, workouts: [...w.workouts, cloneWithNewIds(src)] })) })); }
  function addBlock(type, name = "") { patchWorkout({ blocks: [...workout.blocks, newBlock(type, name)] }); }
  function patchBlock(bi, next) { patchWorkout({ blocks: workout.blocks.map((b, i) => (i === bi ? next : b)) }); }
  function deleteBlock(bi) { patchWorkout({ blocks: workout.blocks.filter((_, i) => i !== bi) }); }
  function moveBlock(bi, dir) { const j = bi + dir; if (j < 0 || j >= workout.blocks.length) return; const next = [...workout.blocks]; [next[bi], next[j]] = [next[j], next[bi]]; patchWorkout({ blocks: next }); }
  const SECTION_FOR_QUALITY = { Power: "Power", Speed: "Primer", Strength: "Strength", Engine: "Finisher", Mobility: "Prepare", Resilience: "Athletic Circuit", Rotation: "Athletic Circuit" };
  function addSuggestion(entry) {
    if (!workout) return;
    const section = SECTION_FOR_QUALITY[entry.quality] || "Strength";
    const videoUrl = mergeExerciseLibrary(customLibrary).find((it) => it.name.toLowerCase() === entry.name.toLowerCase())?.videoUrl || catalogueVideoFor(entry.name);
    const exercise = exerciseFromCatalogue(entry, videoUrl);
    const blocks = [...workout.blocks];
    const at = blocks.findIndex((b) => (b.name || "").trim().toLowerCase() === section.toLowerCase());
    if (at >= 0) blocks[at] = { ...blocks[at], exercises: [...blocks[at].exercises, exercise] };
    else {
      const fresh = { ...newBlock(section === "Athletic Circuit" ? "circuit" : "straight", section), rounds: section === "Athletic Circuit" ? 2 : 1, exercises: [exercise] };
      const order = METHOD_SECTIONS.indexOf(section);
      const insertAt = blocks.findIndex((b) => METHOD_SECTIONS.indexOf(b.name) > order);
      blocks.splice(insertAt === -1 ? blocks.length : insertAt, 0, fresh);
    }
    patchWorkout({ blocks });
    showToast(`${entry.name} added to ${section}.`, "success");
  }
  function addFromLibrary(row) {
    if (!workout || !row?.name) return;
    const ex = newExercise(row.name);
    ex.videoUrl = row.videoUrl || catalogueVideoFor(row.name) || "";
    if (!workout.blocks.length) {
      patchWorkout({ blocks: [{ ...newBlock("straight", "Strength"), exercises: [ex] }] });
    } else {
      const blocks = workout.blocks.map((b, i) => (i === workout.blocks.length - 1 ? { ...b, exercises: [...b.exercises, ex] } : b));
      patchWorkout({ blocks });
    }
    showToast(`${row.name} added to ${workout.name}.`, "success");
  }
  const libraryRows = isDesktopWeb
    ? searchExerciseRows(mergeExerciseLibrary(customLibrary), { query: libraryQuery }).slice(0, 30)
    : [];
  const balance = weekBalance(week);
  const workoutExerciseNames = (workout?.blocks || []).flatMap((b) => (b.exercises || []).map((e) => e.name));
  const suggestions = suggestionsFor(quality, {
    injuryAreas: client.profile?.injuryAreas || [],
    equipment: client.profile?.equipment || null,
    excludeNames: workoutExerciseNames,
  });
  return (
    <div style={modalBackdrop()}>
      <Card style={{ width: "100%", maxWidth: isDesktopWeb ? 1680 : 1420, maxHeight: "94dvh", overflow: "auto", padding: isMobile ? 12 : 16 }} data-desktop-builder={isDesktopWeb ? "true" : undefined}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 10, alignItems: "start", marginBottom: 12 }}>
          <div><div style={{ fontFamily: BRAND.display, fontSize: 26, fontWeight: 700, color: BRAND.text }}>Forge Builder</div><div style={{ color: BRAND.muted, fontSize: 13 }}>Build by method for {client.name}. Prepare, Primer, Power, Strength, Athletic Circuit, Finisher.</div></div>
          <CloseButton onClick={onClose} />
        </div>
        <InjuryBanner client={client} />
        <div style={{ display: "grid", gridTemplateColumns: isDesktopWeb ? "200px minmax(0,1fr) 320px" : isNarrow ? "1fr" : coachLayout === "rail" ? "minmax(0,1fr) 240px" : "190px minmax(0,1fr) 240px", gap: 16, alignItems: "start", marginTop: 12 }} data-builder-layout={coachLayout}>
          <aside style={{ display: "grid", gap: 6, gridColumn: coachLayout === "rail" ? "1 / -1" : "auto", gridTemplateColumns: coachLayout === "rail" ? "repeat(auto-fit,minmax(170px,1fr))" : "minmax(0,1fr)", alignItems: "start" }}>
            <div style={{ color: BRAND.dim, fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.14em", gridColumn: coachLayout === "rail" ? "1 / -1" : "auto" }}>Start from a template</div>
            {METHOD_TEMPLATES.map((t) => (
              <button key={t.id} onClick={() => loadMethodTemplate(t)} style={{ textAlign: "left", background: BRAND.card2, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: BRAND.radiusControl, padding: "10px 12px", cursor: "pointer", fontFamily: BRAND.sans }}>
                <span style={{ display: "block", fontWeight: 600, fontSize: 13.5, color: BRAND.text }}>{t.name}</span>
                <span style={{ display: "block", color: BRAND.muted, fontSize: 12, marginTop: 2 }}>{t.meta} · 8 weeks</span>
              </button>
            ))}
            <button onClick={loadBlank} style={{ textAlign: "left", background: "transparent", border: `${BRAND.hairline} dashed ${BRAND.line}`, borderRadius: BRAND.radiusControl, padding: "10px 12px", cursor: "pointer", fontFamily: BRAND.sans }}>
              <span style={{ display: "block", fontWeight: 600, fontSize: 13.5, color: BRAND.text }}>Blank</span>
              <span style={{ display: "block", color: BRAND.muted, fontSize: 12, marginTop: 2 }}>Empty method sections</span>
            </button>
            <div style={{ color: BRAND.dim, fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.14em", marginTop: 10, gridColumn: coachLayout === "rail" ? "1 / -1" : "auto" }}>My saved templates</div>
            {templates.length === 0
              ? <div style={{ color: BRAND.muted, fontSize: 12.5, lineHeight: 1.5 }}>None yet. Build a good program, then Save as template and it lives here.</div>
              : templates.map((t) => (
                <button key={t.id} onClick={() => loadTemplate(t)} style={{ textAlign: "left", background: BRAND.card2, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: BRAND.radiusControl, padding: "10px 12px", cursor: "pointer", fontFamily: BRAND.sans }}>
                  <span style={{ display: "block", fontWeight: 600, fontSize: 13.5, color: BRAND.text }}>{t.name}</span>
                  <span style={{ display: "block", color: BRAND.muted, fontSize: 12, marginTop: 2 }}>{t.weeks || t.program?.weeks?.length || ""} weeks{t.goal ? ` · ${t.goal}` : ""}</span>
                </button>
              ))}
          </aside>
          <div style={{ minWidth: 0 }}>
        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "2fr 1fr 1fr", gap: 10 }}>
          <Field label="Program name (client sees this)" value={p.name} onChange={(v) => patchProgram({ name: v })} />
          <label><div style={{ color: BRAND.muted, fontSize: 11, fontWeight: 500, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.14em" }}>Goal</div><select value={p.goal} onChange={(e) => patchProgram({ goal: e.target.value })} style={inputStyle()}>{GOAL_OPTIONS.map((g) => <option key={g} value={g}>{g}</option>)}</select></label>
          <Field label="Start date (drives the calendar)" type="date" value={p.startDate || ""} onChange={(v) => patchProgram({ startDate: v })} />
        </div>
        <div className="h-scroll" style={{ display: "flex", gap: 6, marginTop: 12, paddingBottom: 4, alignItems: "center" }}>
          {p.weeks.map((w, i) => <Button key={w.id} variant={i === safeWk ? "gold" : "dark"} onClick={() => { setWk(i); setWo(0); }} style={{ flexShrink: 0 }}>W{w.weekNum}{w.label ? ` · ${w.label}` : ""}</Button>)}
          <Button variant="ghost" onClick={addWeek} style={{ flexShrink: 0 }}>+ Week</Button>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
          <Button variant="dark" onClick={() => duplicateWeek(safeWk)} style={{ fontSize: 12 }}>Duplicate W{week.weekNum}</Button>
          <Button variant="dark" onClick={copyWeekForward} style={{ fontSize: 12 }}>Copy W{week.weekNum} to following weeks</Button>
          <Button variant="dark" onClick={() => deleteWeek(safeWk)} style={{ fontSize: 12, color: BRAND.yellow }}>Delete W{week.weekNum}</Button>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "1fr 2fr 100px", gap: 8, marginTop: 10 }}>
          <Field label="Phase label" value={week.label} onChange={(v) => patchWeek({ label: v })} />
          <Field label="Week focus" value={week.focus} onChange={(v) => patchWeek({ focus: v })} />
          <Field label="Target RPE" value={week.targetRpe} onChange={(v) => patchWeek({ targetRpe: v })} />
        </div>
        <div style={{ marginTop: 14, background: BRAND.card2, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: BRAND.radiusCard, padding: 12 }}>
          <div style={{ color: BRAND.gold, fontSize: 11, fontWeight: 500, textTransform: "uppercase", letterSpacing: "0.14em", marginBottom: 8 }}>Week {week.weekNum} schedule</div>
          <div style={{ display: "grid", gridTemplateColumns: coachLayout === "sidebar" ? "repeat(7,minmax(0,1fr))" : "repeat(4,minmax(0,1fr))", gap: 6 }}>
            {[1, 2, 3, 4, 5, 6, 7].map((dow) => {
              const assigned = workoutForDay(week, dow);
              const d = dayDate(p, week.weekNum, dow);
              return (
                <div key={dow} style={{ background: assigned ? BRAND.card : "transparent", border: `${BRAND.hairline} ${assigned ? "solid" : "dashed"} ${BRAND.line}`, borderRadius: BRAND.radiusControl, padding: 7, display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }}>
                  <div style={{ textAlign: "center" }}>
                    <div style={{ color: BRAND.dim, fontSize: 9, fontWeight: 500, letterSpacing: "0.14em" }}>{DOW_LABEL[dow - 1].toUpperCase()}</div>
                    <div style={{ fontWeight: 500, fontSize: 13, color: BRAND.text }}>{d.getDate()}</div>
                  </div>
                  <select value={assigned?.id || ""} onChange={(e) => assignDay(dow, e.target.value)} style={inputStyle({ padding: "6px 3px", fontSize: 11, borderRadius: BRAND.radiusControl, background: BRAND.panel })}>
                    <option value="">Rest</option>
                    {week.workouts.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                  </select>
                  {!assigned && <input value={restNoteFor(week, dow)} onChange={(e) => setRestNote(dow, e.target.value)} placeholder="Recovery" style={inputStyle({ padding: "6px 4px", fontSize: 10, borderRadius: BRAND.radiusControl, background: BRAND.panel })} />}
                </div>
              );
            })}
          </div>
          <div style={{ color: BRAND.dim, fontSize: 11, fontWeight: 400, marginTop: 8 }}>
            Any day without a workout is a rest day. Add a recovery note (steps, mobility, walk) and the client sees it on their calendar.
            {unassignedWorkouts(week).length > 0 && <span style={{ color: BRAND.gold }}> {unassignedWorkouts(week).length} workout{unassignedWorkouts(week).length === 1 ? " is" : "s are"} not on a day yet.</span>}
          </div>
        </div>
        {isDesktopWeb && (
          <div data-builder-days="true" style={{ marginTop: 12 }}>
            <div style={{ color: BRAND.dim, fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.14em", marginBottom: 8 }}>Week {week.weekNum} days side by side · click a day to edit it below</div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, minmax(0,1fr))", gap: 8, alignItems: "start" }}>
              {[1, 2, 3, 4, 5, 6, 7].map((dow) => {
                const assigned = workoutForDay(week, dow);
                const idx = assigned ? week.workouts.indexOf(assigned) : -1;
                const active = idx >= 0 && idx === safeWo;
                return (
                  <button key={dow} type="button" disabled={!assigned} onClick={() => idx >= 0 && setWo(idx)}
                    aria-label={assigned ? `Edit ${assigned.name} on ${DOW_LABEL[dow - 1]}` : `${DOW_LABEL[dow - 1]} rest`}
                    style={{ fontFamily: BRAND.sans, textAlign: "left", background: assigned ? BRAND.card : "transparent", border: `${active ? 2 : 1}px ${assigned ? "solid" : "dashed"} ${active ? "var(--accent)" : BRAND.line}`, borderRadius: BRAND.radiusCard, padding: 10, cursor: assigned ? "pointer" : "default", color: BRAND.text, minHeight: 150, boxSizing: "border-box" }}>
                    <span style={{ display: "block", color: BRAND.dim, fontSize: 10, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase" }}>{DOW_LABEL[dow - 1]}</span>
                    <span style={{ display: "block", fontFamily: BRAND.display, fontWeight: 700, fontSize: 13.5, marginTop: 3 }}>{assigned ? assigned.name : "Rest"}</span>
                    {assigned ? (assigned.blocks || []).map((b) => (
                      <span key={b.id} style={{ display: "block", marginTop: 8 }}>
                        <span style={{ display: "block", color: BRAND.gold, fontSize: 10, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.1em" }}>{b.name || blockTitle(b, 0)}</span>
                        {(b.exercises || []).map((e) => (
                          <span key={e.id} style={{ display: "block", color: BRAND.muted, fontSize: 11.5, lineHeight: 1.45, marginTop: 2 }}>{e.name}</span>
                        ))}
                        {(b.exercises || []).length === 0 && <span style={{ display: "block", color: BRAND.dim, fontSize: 11.5, marginTop: 2 }}>Empty section</span>}
                      </span>
                    )) : <span style={{ display: "block", color: BRAND.muted, fontSize: 11.5, marginTop: 6 }}>{restNoteFor(week, dow) || "Recovery"}</span>}
                  </button>
                );
              })}
            </div>
            {unassignedWorkouts(week).length > 0 && (
              <div style={{ color: BRAND.gold, fontSize: 12, marginTop: 8 }}>
                Not on a day yet: {unassignedWorkouts(week).map((w) => w.name).join(", ")}. Assign them in the schedule above.
              </div>
            )}
          </div>
        )}
        <div className="h-scroll" style={{ display: "flex", gap: 6, marginTop: 12, paddingBottom: 4, alignItems: "center" }}>
          {week.workouts.map((w, i) => <Button key={w.id} variant={i === safeWo ? "gold" : "dark"} onClick={() => setWo(i)} style={{ flexShrink: 0 }}>{w.name}</Button>)}
          <Button variant="ghost" onClick={addWorkout} style={{ flexShrink: 0 }}>+ Workout</Button>
        </div>
        {workout ? <>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 8 }}>
            <Button variant="dark" onClick={() => duplicateWorkout(safeWo)} style={{ fontSize: 12 }}>Duplicate</Button>
            <Button variant="dark" onClick={copyWorkoutToAllWeeks} style={{ fontSize: 12 }}>Copy to all other weeks</Button>
            <Button variant="dark" onClick={() => deleteWorkout(safeWo)} style={{ fontSize: 12, color: BRAND.yellow }}>Delete workout</Button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 2fr", gap: 8, marginTop: 10 }}>
            <Field label="Workout name" value={workout.name} onChange={(v) => patchWorkout({ name: v })} />
            <Field label="Workout note (warm-up, intent...)" value={workout.note} onChange={(v) => patchWorkout({ note: v })} />
          </div>
          <div style={{ marginTop: 12 }}>
            {workout.blocks.map((b, bi) => <BlockEditor key={b.id} block={b} index={bi} isMobile={isMobile} trainerId={client.trainer_id} onChange={(next) => patchBlock(bi, next)} onDelete={() => deleteBlock(bi)} onMoveUp={() => moveBlock(bi, -1)} onMoveDown={() => moveBlock(bi, 1)} />)}
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {METHOD_SECTIONS.map((section) => (
                <Button key={section} variant="dark" onClick={() => addBlock(section === "Athletic Circuit" ? "circuit" : "straight", section)}>+ {section}</Button>
              ))}
              <Button variant="dark" onClick={() => addBlock("superset")}>+ Superset</Button>
            </div>
          </div>
        </> : <Card style={{ background: BRAND.card2, marginTop: 12 }}><div style={{ color: BRAND.muted }}>No workouts in week {week.weekNum} yet. Add one above, or duplicate another week.</div></Card>}
          </div>
          <aside style={{ display: "grid", gap: 12 }}>
            {isDesktopWeb && (
              <div data-builder-library="true" style={{ background: BRAND.card2, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: BRAND.radiusCard, padding: 12 }}>
                <div style={{ fontWeight: 700, fontSize: 14 }}>Exercise library</div>
                <div style={{ color: BRAND.muted, fontSize: 12, marginTop: 2 }}>Search the full catalogue. Click to add to {workout ? workout.name : "the selected workout"}.</div>
                <input value={libraryQuery} onChange={(e) => setLibraryQuery(e.target.value)} placeholder="Search exercises…" aria-label="Search exercise library" style={inputStyle({ marginTop: 10 })} />
                <div style={{ display: "grid", gap: 6, marginTop: 10, maxHeight: 420, overflowY: "auto" }}>
                  {libraryRows.map((row) => (
                    <button key={row.name} type="button" disabled={!workout} onClick={() => addFromLibrary(row)}
                      style={{ textAlign: "left", background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: BRAND.radiusControl, padding: "8px 11px", cursor: workout ? "pointer" : "default", fontFamily: BRAND.sans }}>
                      <span style={{ display: "block", fontWeight: 600, fontSize: 13, color: BRAND.text }}>+ {row.name}</span>
                      {(row.muscleGroup || row.movementPattern) && <span style={{ display: "block", color: BRAND.muted, fontSize: 11.5, marginTop: 2 }}>{[row.muscleGroup, row.movementPattern].filter(Boolean).join(" · ")}</span>}
                    </button>
                  ))}
                  {libraryRows.length === 0 && <div style={{ color: BRAND.muted, fontSize: 12.5 }}>No exercise matches that search.</div>}
                </div>
              </div>
            )}
            <div style={{ background: BRAND.card2, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: BRAND.radiusCard, padding: 12 }}>
              <div style={{ fontWeight: 700, fontSize: 14 }}>Week {week.weekNum} balance</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 8 }}>
                {QUALITIES.map((q) => (
                  <span key={q} style={{ fontSize: 11, fontWeight: 700, borderRadius: 999, padding: "4px 9px", background: balance.counts[q] ? BRAND.gold : BRAND.panel, color: balance.counts[q] ? BRAND.btnInk : BRAND.muted }}>{q}{balance.counts[q] ? ` ${balance.counts[q]}` : ""}</span>
                ))}
              </div>
              {balance.warnings.length > 0
                ? <div style={{ marginTop: 10, display: "grid", gap: 4 }}>{balance.warnings.map((w) => <div key={w} style={{ color: BRAND.yellow, fontSize: 12.5, fontWeight: 600 }}>{w}</div>)}</div>
                : balance.exercises > 0 && <div style={{ color: BRAND.muted, fontSize: 12.5, marginTop: 10 }}>Balanced week. Power, rotation, single-leg and conditioning covered.</div>}
              <div style={{ color: BRAND.dim, fontSize: 11.5, marginTop: 8 }}>It warns, it never blocks. You are the coach.</div>
            </div>
            <div style={{ background: BRAND.card2, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: BRAND.radiusCard, padding: 12 }}>
              <div style={{ fontWeight: 700, fontSize: 14 }}>Add by quality</div>
              <div style={{ color: BRAND.muted, fontSize: 12, marginTop: 2 }}>Tap an exercise, it lands in the right section{workout ? ` of ${workout.name}` : ""}.</div>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", margin: "10px 0" }}>
                {QUALITIES.map((q) => (
                  <button key={q} onClick={() => setQuality(q)} aria-pressed={quality === q} style={{ fontSize: 11.5, fontWeight: 700, borderRadius: 999, padding: "6px 10px", cursor: "pointer", fontFamily: BRAND.sans, border: `${BRAND.hairline} solid ${quality === q ? BRAND.gold : BRAND.line}`, background: quality === q ? BRAND.gold : "transparent", color: quality === q ? BRAND.btnInk : BRAND.muted }}>{q}</button>
                ))}
              </div>
              <div style={{ display: "grid", gap: 6 }}>
                {suggestions.map((entry) => (
                  <button key={entry.name} onClick={() => addSuggestion(entry)} disabled={!workout} style={{ textAlign: "left", background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: BRAND.radiusControl, padding: "9px 11px", cursor: workout ? "pointer" : "default", fontFamily: BRAND.sans }}>
                    <span style={{ display: "block", fontWeight: 600, fontSize: 13, color: BRAND.text }}>+ {entry.name}</span>
                    <span style={{ display: "block", color: BRAND.muted, fontSize: 11.5, marginTop: 2 }}>{entry.sets} x {entry.reps} · rest {entry.rest} · {entry.equipment}</span>
                  </button>
                ))}
                {suggestions.length === 0 && <div style={{ color: BRAND.muted, fontSize: 12.5 }}>Nothing left for {quality} with this client's setup. Add your own in the section.</div>}
              </div>
            </div>
          </aside>
        </div>
        {/* Builder is a modal (z-index 1000); the save bar must sit above it
            or it renders behind the backdrop and cannot be seen or tapped. */}
        <FixedActionBar label="Save program" maxWidth={isDesktopWeb ? 1500 : coachLayout === "phone" ? 760 : 1100} zIndex={1100}>
          <Button onClick={saveProgram} disabled={savingProgram || programSaved} style={{ flex: 1, minWidth: 130 }}>{savingProgram ? "Saving..." : programSaved ? "Saved" : "Save program"}</Button>
          <Button variant="dark" disabled={savingTpl} onClick={saveAsTemplate}>{savingTpl ? "Saving..." : "Save as template"}</Button>
          <Button variant="dark" disabled={pdfBusy} onClick={sendProgramPdf}>{pdfBusy ? "Making PDF..." : "Send to client · PDF"}</Button>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
        </FixedActionBar>
        <div style={{ height: 84 }} />
      </Card>
    </div>
  );
}

// ---------- Client: Live Workout Session ----------
// Card image at Fuel plate size: real video thumbnail when the exercise
// has one, category artwork otherwise. Never a beige play placeholder.
function ExerciseThumb({ thumb, name, muscleGroup, onTap, large = false, size = 92 }) {
  return <ExerciseVisual name={name} muscleGroup={muscleGroup} thumb={thumb} size={size} radius={16} large={large} onTap={onTap} priority={large} />;
}

export function WorkoutSession({ client, program: _program, week, workout, session, logsBefore, onUpdate, onFinish, onExit, editing = false, isCoach = false, updateClient }) {
  const selfGuided = !isCoach && isSelfGuided(client?.profile);
  const isMobile = useIsMobile(520);
  const taxonomyMap = useExerciseTaxonomyMap();
  const trainerId = client?.trainer_id;
  const customExercises = useCustomExerciseLibrary(trainerId);
  const exerciseLibrary = useMemo(() => mergeExerciseLibrary(customExercises).map((it) => it.name), [customExercises]);
  const [subFor, setSubFor] = useState(null);
  const [addingExercise, setAddingExercise] = useState(false);
  const [addMode, setAddMode] = useState(null); // null | single | superset (choose first, Denis 2026-12-16)
  const [addQueue, setAddQueue] = useState([]); // superset picks, 2+
  const [addQuery, setAddQuery] = useState("");
  const addPanelRef = useRef(null);
  useEffect(() => {
    if (addingExercise) addPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [addingExercise]);
  const [swappingWorkout, setSwappingWorkout] = useState(false);
  const [swapName, setSwapName] = useState("");
  const [swapQuery, setSwapQuery] = useState("");
  const [swapQueue, setSwapQueue] = useState([]);
  const [finished, setFinished] = useState(() => (session.status === "completed" && !editing ? session : null));
  const [showFinishDetails, setShowFinishDetails] = useState(false);
  const [rpePickerFor, setRpePickerFor] = useState(null);
  const [playingVideo, setPlayingVideo] = useState(null);
  const [sheetEntryId, setSheetEntryId] = useState(null);
  const [menuFor, setMenuFor] = useState(null);
  const [panel, setPanel] = useState(null); // { entryId, kind: comment|fields|history|plate }
  const steps = groupSessionSteps(session, workout);
  const total = steps.length;
  const [openIdx, setOpenIdx] = useState(() => firstOpenStep(groupSessionSteps(session, workout)));
  const open = openIdx; // may equal total on entry if everything was already done
  const [, forceTick] = useState(0);
  useEffect(() => { const t = setInterval(() => forceTick((x) => x + 1), 1000); return () => clearInterval(t); }, []);
  const exById = {};
  (workout?.blocks || []).forEach((b) => (b.exercises || []).forEach((ex) => { exById[ex.id] = { ex, block: b }; }));
  const blockById = {};
  (workout?.blocks || []).forEach((b) => { blockById[b.id] = b; });

  function patchEntry(entryId, patch) { onUpdate({ ...session, entries: session.entries.map((e) => (e.id === entryId ? { ...e, ...patch } : e)) }); }
  function paddedSets(entry, si) {
    const sets = [...entry.sets];
    while (sets.length <= si) sets.push({ setId: null, reps: "", load: "", duration: "", rpe: "", done: false });
    return sets;
  }
  function patchSet(entryId, si, patch) { onUpdate({ ...session, entries: session.entries.map((e) => (e.id === entryId ? { ...e, sets: paddedSets(e, si).map((s, i) => (i === si ? { ...s, ...patch } : s)) } : e)) }); }
  function addSet(entryId) {
    const entry = session.entries.find((e) => e.id === entryId);
    if (!entry) return;
    patchEntry(entryId, { sets: [...entry.sets, { setId: null, reps: "", load: "", duration: "", rpe: "", done: false }] });
  }
  // No auto-advance, no chevron collapse, no auto-scroll (Denis
  // 2026-12-17): ticking sets never switches or collapses the open
  // exercise, even when every set is ticked, so Add set stays
  // reachable. The client taps the next exercise themselves.
  // Changing exercise manually dismisses any open RPE picker.
  function selectStep(i) { setRpePickerFor(null); setMenuFor(null); setPanel(null); setOpenIdx(i); }
  function toggleDone(entry, si) {
    const meta = exById[entry.exerciseId];
    const target = meta?.ex.sets[si];
    const timed = isTimedExercise(entry.substitutedName || entry.name);
    const s = paddedSets(entry, si)[si];
    if (s.done) { patchSet(entry.id, si, { done: false }); return; }
    const patch = { done: true };
    const lastSets = lastSessionSetsFor(logsBefore, entry.substitutedName || entry.name);
    const prev = lastSets[si] || {};
    if (timed) { if (!s.duration) patch.duration = prev.duration || cleanReps(target?.targetReps) || ""; }
    else { if (!s.reps) patch.reps = prev.reps || cleanReps(target?.targetReps) || ""; if (!s.load && (meta?.ex.loadType || "kg") === "kg") patch.load = prev.load || target?.targetLoad || ""; }
    const nextEntries = session.entries.map((e) => (e.id === entry.id ? { ...e, sets: paddedSets(e, si).map((x, i) => (i === si ? { ...x, ...patch } : x)) } : e));
    onUpdate({ ...session, entries: nextEntries });
    // No rest timer in the logger (Denis, 2026-12-15): ticking a set
    // never starts a countdown. The elapsed session clock up top stays,
    // and "rest 90s" remains as prescription info in the meta line.
  }
  function finish() { haptic("success"); const completed = { ...session, status: "completed", completedAt: new Date().toISOString() }; setFinished(completed); onUpdate(completed); }
  function newAdHocEntry(name, supersetGroupId = null) {
    return {
      id: uid(), exerciseId: null, blockId: null, tag: "", name, substitutedName: "",
      ...(supersetGroupId ? { supersetGroupId } : {}),
      sets: [0, 1, 2].map(() => ({ setId: null, reps: "", load: "", duration: "", rpe: "", done: false })),
    };
  }
  function closeAddExercise() { setAddingExercise(false); setAddMode(null); setAddQueue([]); setAddQuery(""); }
  function addAdHocExercise(name) {
    const trimmed = name.trim();
    if (!trimmed) return;
    onUpdate({ ...session, entries: [...session.entries, newAdHocEntry(trimmed)] });
    setOpenIdx(total);
    closeAddExercise();
  }
  // Superset from Add exercise (Denis, 2026-12-16): pick 2+, they land
  // as one session-only superset group via the existing engine
  // (groupSessionSteps keys off the shared supersetGroupId).
  function queueSupersetExercise(name) {
    const trimmed = name.trim();
    if (!trimmed) return;
    setAddQueue((q) => (q.some((n) => n.toLowerCase() === trimmed.toLowerCase()) ? q : [...q, trimmed]));
    setAddQuery("");
  }
  function confirmAddSuperset() {
    if (addQueue.length < 2) return;
    const gid = uid();
    onUpdate({ ...session, entries: [...session.entries, ...addQueue.map((n) => newAdHocEntry(n, gid))] });
    setOpenIdx(total);
    closeAddExercise();
    showToast(`Superset added: ${addQueue.join(" + ")}`);
  }
  function openSwapWorkout() { setSwapName(session.workoutName || workout?.name || ""); setSwapQuery(""); setSwapQueue([]); setSwappingWorkout(true); }
  function addToSwapQueue(name) {
    const trimmed = name.trim();
    if (!trimmed) return;
    setSwapQueue((q) => (q.some((n) => n.toLowerCase() === trimmed.toLowerCase()) ? q : [...q, trimmed]));
    setSwapQuery("");
  }
  function removeFromSwapQueue(name) { setSwapQueue((q) => q.filter((n) => n !== name)); }
  async function confirmSwapWorkout() {
    if (!swapQueue.length) { showToast("Add at least one exercise first.", "warn"); return; }
    const hasLoggedWork = session.entries.some((e) => e.sets.some((s) => s.done));
    if (hasLoggedWork && !(await confirmDialog("This replaces every exercise in today's session. Anything already logged today will be gone - only this one session's log, the program itself is never touched.", { confirmLabel: "Swap", danger: true }))) return;
    const entries = swapQueue.map((name) => ({
      id: uid(), exerciseId: null, blockId: null, tag: "", name, substitutedName: "",
      sets: [0, 1, 2].map(() => ({ setId: null, reps: "", load: "", duration: "", rpe: "", done: false })),
    }));
    onUpdate({ ...session, workoutName: swapName.trim() || session.workoutName, entries });
    setOpenIdx(0);
    setSwappingWorkout(false);
  }
  async function deleteEntry(entry) {
    const logged = entry.sets.some((s) => s.done || s.load || s.reps || s.duration);
    if (logged && !(await confirmDialog(`Remove ${entry.substitutedName || entry.name} from today's session? Logged sets for it will be gone. The program is not changed.`, { confirmLabel: "Remove", danger: true }))) return;
    onUpdate({ ...session, entries: session.entries.filter((e) => e.id !== entry.id) });
    setMenuFor(null); setPanel(null);
  }
  function unpairSuperset(entry) {
    onUpdate({ ...session, entries: session.entries.map((e) => (e.supersetGroupId === entry.supersetGroupId ? { ...e, supersetGroupId: null } : e)) });
    setMenuFor(null);
  }
  function handleExit() { if (session.startedAt && session.status !== "completed") { const e = Math.round((Date.now() - new Date(session.startedAt)) / 1000); onUpdate({ ...session, startedAt: null, elapsedSec: e }); } onExit(); }
  const sessionRef = useRef(session); sessionRef.current = session;
  useEffect(() => () => { const sn = sessionRef.current; if (sn && sn.startedAt && sn.status !== "completed") { const e = Math.round((Date.now() - new Date(sn.startedAt)) / 1000); onUpdate({ ...sn, startedAt: null, elapsedSec: e }); } }, []);
  useEffect(() => {
    if (session.startedAt && session.status !== "completed" && Date.now() - new Date(session.startedAt) > 3 * 3600 * 1000) {
      onUpdate({ ...session, startedAt: new Date(Date.now() - (session.elapsedSec || 0) * 1000).toISOString() });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { document.documentElement.dataset.focus = "workout"; return () => { delete document.documentElement.dataset.focus; }; }, []);
  const elapsed = session.startedAt ? Math.round((Date.now() - new Date(session.startedAt)) / 1000) : (session.elapsedSec || 0);
  const stats = sessionStatsV2(session);

  function thumbFor(entry) {
    const name = entry.substitutedName || entry.name;
    return resolveExerciseThumb({
      exercise: exById[entry.exerciseId]?.ex,
      name: entry.name,
      substitutedName: entry.substitutedName,
      library: customExercises,
      meta: getExerciseMeta(name, { dbMetaByName: taxonomyMap, customItems: customExercises }),
    });
  }
  function openPanel(entry, kind) { setMenuFor(null); setPanel(panel?.entryId === entry.id && panel.kind === kind ? null : { entryId: entry.id, kind }); }

  // The ... menu (HubFit copy, minimal): everything secondary behind one tap.
  function renderMenu(entry) {
    const block = blockById[entry.blockId];
    const inProgramSuperset = block?.type === "superset" && !entry.supersetGroupId;
    const item = { display: "block", width: "100%", textAlign: "left", background: "transparent", border: "none", borderBottom: `1px solid ${TRAIN.hairline}`, padding: "12px 2px", fontSize: 14.5, color: TRAIN.ink, cursor: "pointer", fontFamily: BRAND.sans, minHeight: 44 };
    return (
      <div style={{ position: "relative", flexShrink: 0 }}>
        <button aria-label={`Options for ${entry.substitutedName || entry.name}`} aria-expanded={menuFor === entry.id} onClick={() => setMenuFor(menuFor === entry.id ? null : entry.id)}
          style={{ background: "transparent", border: "none", color: TRAIN.muted, fontSize: 18, fontWeight: 700, cursor: "pointer", minWidth: 44, minHeight: 44, fontFamily: BRAND.sans }}>···</button>
        {menuFor === entry.id && (
          <div style={{ position: "absolute", top: "calc(100% + 2px)", right: 0, zIndex: 40, width: 230, background: TRAIN.surface, border: `1px solid ${TRAIN.hairline}`, borderRadius: 14, padding: "2px 14px", boxShadow: "0 16px 40px -18px rgba(0,0,0,.35)" }}>
            <button style={item} onClick={() => { setMenuFor(null); setSubFor(entry.id); }}>Swap exercise</button>
            <button style={item} onClick={() => openPanel(entry, "comment")}>Leave comment</button>
            {!inProgramSuperset && entry.supersetGroupId && (
              <button style={item} onClick={() => unpairSuperset(entry)}>Remove superset</button>
            )}
            <button style={item} onClick={() => openPanel(entry, "fields")}>Tracking fields</button>
            <button style={item} onClick={() => openPanel(entry, "history")}>History</button>
            <button style={item} onClick={() => openPanel(entry, "plate")}>Plate math</button>
            <button style={{ ...item, borderBottom: "none", color: "#B3261E" }} onClick={() => deleteEntry(entry)}>Delete exercise</button>
          </div>
        )}
      </div>
    );
  }

  function renderPanel(entry) {
    if (!panel || panel.entryId !== entry.id) return null;
    const name = entry.substitutedName || entry.name;
    const wrap = { borderTop: `1px solid ${TRAIN.hairline}`, paddingTop: 12, marginTop: 12 };
    if (panel.kind === "comment") {
      return (
        <div style={wrap}>
          <TrainField label={`Comment on ${name}`} value={entry.comment || ""} onChange={(v) => patchEntry(entry.id, { comment: v })} textarea />
          <div style={{ color: TRAIN.faint, fontSize: 12.5, marginTop: 6 }}>Saved with today's session, your coach sees it in the summary.</div>
        </div>
      );
    }
    if (panel.kind === "fields") {
      const chosen = trackingFieldsFor(entry);
      return (
        <div style={wrap}>
          <div style={trainSectionTitle}>Tracking fields</div>
          <div style={{ color: TRAIN.muted, fontSize: 13, marginBottom: 8 }}>Choose up to 4 columns for this exercise.</div>
          <div style={{ ...trainSectionTitle, marginTop: 16 }}>Weight logging</div>
          <div style={{ color: TRAIN.muted, fontSize: 13, marginBottom: 8 }}>Log one side only. Volume and Best count the real total.</div>
          {WEIGHT_MODES.map((m) => {
            const on = weightModeFor(entry) === m.key;
            return (
              <button key={m.key} aria-pressed={on} onClick={() => patchEntry(entry.id, { weightMode: m.key })}
                style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, width: "100%", background: "transparent", border: "none", borderTop: `1px solid ${TRAIN.hairline}`, padding: "12px 2px", fontSize: 14.5, color: TRAIN.ink, cursor: "pointer", fontFamily: BRAND.sans, minHeight: 44, textAlign: "left" }}>
                <span>{m.label}<span style={{ display: "block", color: TRAIN.muted, fontSize: 12.5, marginTop: 2 }}>{m.hint}</span></span>
                {on && <span style={{ color: TRAIN.deep, fontWeight: 800 }}></span>}
              </button>
            );
          })}
          <div style={{ ...trainSectionTitle, marginTop: 16 }}>Columns</div>
          {TRACKING_FIELDS.map((f) => {
            const on = chosen.includes(f.key);
            return (
              <button key={f.key} aria-pressed={on} onClick={() => {
                const next = on ? chosen.filter((k) => k !== f.key) : chosen.length >= 4 ? chosen : [...chosen, f.key];
                if (next.length) patchEntry(entry.id, { trackingFields: next });
              }} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", background: "transparent", border: "none", borderTop: `1px solid ${TRAIN.hairline}`, padding: "12px 2px", fontSize: 14.5, color: TRAIN.ink, cursor: "pointer", fontFamily: BRAND.sans, minHeight: 44 }}>
                <span>{f.label}</span>
                {on && <span style={{ color: TRAIN.deep, fontWeight: 800 }}></span>}
              </button>
            );
          })}
        </div>
      );
    }
    if (panel.kind === "history") {
      const sessions = lastNSessionsFor(logsBefore, name, 4);
      const timed = isTimedExercise(name);
      return (
        <div style={wrap}>
          <div style={trainSectionTitle}>History</div>
          {sessions.length === 0
            ? <div style={{ color: TRAIN.muted, fontSize: 13.5 }}>No previous sessions logged for {name} yet.</div>
            : sessions.map(({ date, sets, entry: histEntry }, i) => (
              <div key={i} style={{ display: "grid", gap: 2, padding: "8px 0", borderTop: i ? `1px solid ${TRAIN.hairline}` : "none", fontSize: 13.5 }}>
                <span style={{ color: TRAIN.faint, fontWeight: 650, fontSize: 12.5 }}>{fmtHistoryDate(date)}</span>
                <span style={{ color: TRAIN.ink }}>{sets.filter((x) => x.done || x.load || x.reps || x.duration).map((x) => fmtLoggedSetTotal(x, timed, histEntry)).join(" · ") || "-"}</span>
              </div>
            ))}
        </div>
      );
    }
    if (panel.kind === "plate") {
      const mode = weightModeFor(entry);
      const entered = [...new Set(entry.sets.map((x) => x.load).filter(Boolean))];
      return (
        <div style={wrap}>
          <div style={trainSectionTitle}>Plate math</div>
          <div style={{ color: TRAIN.muted, fontSize: 13.5, lineHeight: 1.55 }}>{weightModeHint(entry)}</div>
          {mode === "barbell" && (
            <div style={{ display: "flex", gap: 6, marginTop: 10, alignItems: "center", flexWrap: "wrap" }}>
              <span style={{ color: TRAIN.muted, fontSize: 13, fontWeight: 600 }}>Bar</span>
              {BAR_OPTIONS.map((bar) => {
                const on = barKgFor(entry) === bar;
                return (
                  <button key={bar} aria-pressed={on} onClick={() => patchEntry(entry.id, { barKg: bar })}
                    style={{ fontFamily: BRAND.sans, fontSize: 13, fontWeight: 650, borderRadius: 999, padding: "7px 13px", minHeight: 36, cursor: "pointer", background: on ? TRAIN.deep : TRAIN.chip, color: on ? TRAIN.deepInk : TRAIN.ink, border: `1px solid ${on ? TRAIN.deep : TRAIN.hairline}` }}>{bar}kg</button>
                );
              })}
            </div>
          )}
          <div style={{ marginTop: 10 }}>
            {entered.length === 0
              ? <div style={{ color: TRAIN.muted, fontSize: 13.5 }}>Type a weight in a set and the total shows here.</div>
              : entered.map((load) => {
                const plates = mode === "barbell" ? platesForSide(load) : null;
                return (
                  <div key={load} style={{ fontSize: 13.5, padding: "4px 0", color: TRAIN.ink }}>
                    <span style={{ fontWeight: 700 }}>{load}kg{mode === "pair" ? " per dumbbell" : mode === "barbell" ? " per side" : ""}</span>
                    <span style={{ color: TRAIN.muted }}> · Total {fmtKg(totalLoadKg(load, entry))}{plates?.length ? ` · plates per side: ${plates.join(" + ")}` : ""}</span>
                  </div>
                );
              })}
          </div>
        </div>
      );
    }
    return null;
  }

  if (finished) {
    const summary = sessionSummary(finished);
    const pbs = detectSessionPBs(finished, logsBefore);
    const pbNames = new Set(pbs.map((p) => String(p.name).toLowerCase()));
    const dateLine = finished.date ? new Date(`${finished.date}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : "";
    const duration = summary && stats.durationSec ? fmtClock(stats.durationSec) : elapsed > 0 ? fmtClock(elapsed) : "";
    async function shareSummary() {
      const text = summaryShareText(finished, summary);
      try {
        if (navigator.share) { await navigator.share({ title: finished.workoutName || "Workout", text }); return; }
        await navigator.clipboard.writeText(text);
        showToast("Summary copied.");
      } catch { /* user cancelled share */ }
    }
    const th = { textAlign: "left", fontSize: 11, letterSpacing: "0.08em", color: TRAIN.faint, fontWeight: 600, padding: "7px 6px 7px 0", borderBottom: `1px solid ${TRAIN.hairline}` };
    const td = { fontSize: 14, color: TRAIN.ink, padding: "9px 6px 9px 0", borderBottom: `1px solid ${TRAIN.hairline}`, fontVariantNumeric: "tabular-nums" };
    return (
      <div style={{ ...trainPage, display: "grid", gap: 14, padding: "20px 0 124px" }}>
        <div style={{ ...trainCard, padding: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12 }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                <span style={{ ...trainTitle, fontSize: 26 }}>{finished.workoutName || "Workout done"}</span>
                <NextPill label="Done" />
              </div>
              <div style={{ color: TRAIN.muted, fontSize: 14, marginTop: 6 }}>
                {[duration, dateLine, finished.feeling ? `felt ${finished.feeling.toLowerCase()}` : null, `Week ${finished.weekNum}`].filter(Boolean).join(" · ")}
              </div>
            </div>
            <button onClick={shareSummary} style={{ ...trainChip, minHeight: 38, padding: "8px 14px", fontSize: 13, color: TRAIN.deep, cursor: "pointer", fontFamily: BRAND.sans, flexShrink: 0 }}>Share</button>
          </div>
          {pbs.length > 0 && (
            <ChipRow chips={pbs.map((pb) => `PB · ${pb.name}: ${pb.detail}`)} style={{ marginTop: 12 }} />
          )}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 14, borderTop: `1px solid ${TRAIN.hairline}`, marginTop: 14 }}>
            <TrainStat tone="sets" value={String(summary.totalSets)} label="Total sets" />
            <TrainStat tone="volume" value={`${summary.totalVolume.toLocaleString()} kg`} label="Total volume" />
            <TrainStat tone="reps" value={String(summary.totalReps)} label="Total reps" />
          </div>
        </div>
        <div>
          {summary.exercises.map((ex) => (
            <div key={ex.id} style={{ ...trainCard, padding: 13, marginTop: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <ExerciseVisual name={ex.name} thumb={resolveExerciseThumb({ exercise: exById[finished.entries?.find((e) => e.id === ex.id)?.exerciseId]?.ex, name: ex.name, library: customExercises })} size={52} radius={12} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span style={{ fontWeight: 650, fontSize: 16.5, color: TRAIN.ink }}>{ex.name}</span>
                    {pbNames.has(ex.name.toLowerCase()) && <NextPill label="PB" />}
                  </div>
                  <div style={{ color: TRAIN.muted, fontSize: 13, marginTop: 3 }}>
                    <span style={{ color: TRAIN.deep, fontWeight: 650 }}>{ex.rows.length} set{ex.rows.length === 1 ? "" : "s"}</span>
                    {ex.subtotal > 0 && <> · <span style={{ color: TRAIN.green, fontWeight: 650 }}>{ex.subtotal.toLocaleString()} kg</span> volume</>}
                  </div>
                </div>
                <StateMark state="done" />
              </div>
              <div className="h-scroll">
                <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 6, minWidth: 320 }}>
                  <thead><tr><th style={th}>SET</th><th style={th}>{ex.timed ? "TIME" : "WEIGHT"}</th><th style={th}>REPS</th><th style={th}>1RM</th><th style={{ ...th, textAlign: "right", paddingRight: 0 }}>VOL</th></tr></thead>
                  <tbody>
                    {ex.rows.map((r) => (
                      <tr key={r.set}>
                        <td style={{ ...td, color: TRAIN.faint, fontFamily: BRAND.display, fontWeight: 600 }}>{r.set}</td>
                        <td style={td}>{r.weight}</td>
                        <td style={td}>{r.reps}{r.rpe ? <span style={{ color: TRAIN.faint, fontSize: 12 }}> · RPE {r.rpe}</span> : null}</td>
                        <td style={td}>{r.oneRm}</td>
                        <td style={{ ...td, textAlign: "right", paddingRight: 0 }}>{r.vol}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {ex.subtotal > 0 && <div style={{ textAlign: "right", color: TRAIN.muted, fontSize: 13, paddingTop: 7 }}>{ex.subtotal.toLocaleString()} kg</div>}
              {ex.comment && <div style={{ fontSize: 13.5, color: TRAIN.ink, marginTop: 6 }}><span style={{ color: TRAIN.muted, fontWeight: 600 }}>Comment: </span>{ex.comment}</div>}
            </div>
          ))}
          {summary.exercises.length === 0 && <div style={{ color: TRAIN.muted, fontSize: 14 }}>Nothing logged in this session.</div>}
        </div>
        <div>
          <div style={{ ...trainSectionTitle, marginBottom: 10 }}>How did it feel?</div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {["Easy", "Good", "Hard", "Brutal"].map((f) => {
              const on = finished.feeling === f;
              return (
                <button key={f} aria-pressed={on} onClick={() => { const next = { ...finished, feeling: on ? "" : f }; setFinished(next); onUpdate(next); }}
                  style={{ fontFamily: BRAND.sans, minHeight: 42, padding: "9px 16px", borderRadius: 999, cursor: "pointer", fontSize: 14, fontWeight: 600, background: on ? TRAIN.deep : TRAIN.chip, color: on ? TRAIN.deepInk : TRAIN.ink, border: `1px solid ${on ? TRAIN.deep : TRAIN.hairline}` }}>{f}</button>
              );
            })}
          </div>
        </div>
        {showFinishDetails && (
          <div style={{ display: "grid", gap: 12 }}>
            <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(4, minmax(0, 1fr))", gap: 12 }}>
              <TrainField label="Session RPE (1-10)" value={finished.sessionRpe} onChange={(v) => { const next = { ...finished, sessionRpe: v }; setFinished(next); onUpdate(next); }} />
              <TrainField label="Kcals" value={finished.metrics?.kcal || ""} onChange={(v) => { const next = { ...finished, metrics: { ...finished.metrics, kcal: v } }; setFinished(next); onUpdate(next); }} type="number" />
              <TrainField label="Max HR" value={finished.metrics?.maxHR || ""} onChange={(v) => { const next = { ...finished, metrics: { ...finished.metrics, maxHR: v } }; setFinished(next); onUpdate(next); }} type="number" />
              <TrainField label="Avg HR" value={finished.metrics?.avgHR || ""} onChange={(v) => { const next = { ...finished, metrics: { ...finished.metrics, avgHR: v } }; setFinished(next); onUpdate(next); }} type="number" />
            </div>
            <TrainField label="Notes for your coach" value={finished.notes} onChange={(v) => { const next = { ...finished, notes: v }; setFinished(next); onUpdate(next); }} textarea />
            {isCoach && updateClient && <UseSessionPrompt client={client} updateClient={updateClient} date={finished.date || isoDate(new Date())} />}
          </div>
        )}
        <FixedActionBar label="Save workout">
          <TrainPrimary onClick={() => onFinish(finished)} style={{ padding: "14px 28px", fontSize: 16 }}>{isCoach ? "Done" : "Save and send to coach"}</TrainPrimary>
          <button onClick={() => setShowFinishDetails(!showFinishDetails)} style={{ background: "transparent", border: "none", color: TRAIN.ink, fontWeight: 600, fontSize: 14, cursor: "pointer", minHeight: 44, fontFamily: BRAND.sans, padding: 0 }}>{showFinishDetails ? "Hide details" : "Add note"}</button>
        </FixedActionBar>
      </div>
    );
  }

  const swapPanel = !isCoach ? null : (
    <>
      <button onClick={() => (swappingWorkout ? setSwappingWorkout(false) : openSwapWorkout())} style={{ background: TRAIN.surface, border: `1px solid ${TRAIN.lineStrong}`, borderRadius: 999, color: TRAIN.ink, fontWeight: 600, cursor: "pointer", fontSize: 14, padding: "10px 16px", minHeight: 44, justifySelf: "start", fontFamily: BRAND.sans }}>{swappingWorkout ? "Cancel swap" : "⇄ Swap whole workout"}</button>
      {swappingWorkout && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 8, borderTop: `1px solid ${TRAIN.hairline}`, paddingTop: 14 }}>
          <div style={{ ...trainTitle, fontSize: 18 }}>Build today's session</div>
          <div style={{ color: TRAIN.muted, fontSize: 13, lineHeight: 1.5 }}>Replaces every exercise in today's log only - "{workout?.name || session.workoutName || "today's plan"}" stays exactly as planned for next time.</div>
          <TrainField label="Session name" value={swapName} onChange={setSwapName} />
          <input className="liquid-search" placeholder="Search or type an exercise..." value={swapQuery} onChange={(e) => setSwapQuery(e.target.value)} style={inputStyle({ background: TRAIN.surface, color: TRAIN.ink, border: `1px solid ${TRAIN.lineStrong}`, borderRadius: 10 })} />
          {swapQuery && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {exerciseLibrary.filter((n) => n.toLowerCase().includes(swapQuery.toLowerCase())).slice(0, 10).map((n) => (
                <button key={n} onClick={() => addToSwapQueue(n)} style={{ background: TRAIN.surface, color: TRAIN.ink, border: `1px solid ${TRAIN.lineStrong}`, borderRadius: 999, padding: "9px 14px", minHeight: 42, fontWeight: 600, cursor: "pointer", fontFamily: BRAND.sans }}>{n}</button>
              ))}
              <button onClick={() => addToSwapQueue(swapQuery)} style={{ background: TRAIN.ink, color: "#FFFFFF", border: `1px solid ${TRAIN.ink}`, borderRadius: 999, padding: "10px 16px", minHeight: 44, fontWeight: 600, cursor: "pointer", fontFamily: BRAND.sans }}>+ Add: {swapQuery.trim()}</button>
            </div>
          )}
          {swapQueue.length > 0 && (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {swapQueue.map((n, i) => (
                <div key={n} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: `1px solid ${TRAIN.hairline}`, padding: "8px 0" }}>
                  <span style={{ fontSize: 13 }}>{i + 1}. {n}</span>
                  <button onClick={() => removeFromSwapQueue(n)} style={{ background: "none", border: "none", color: TRAIN.muted, cursor: "pointer", fontSize: 13, fontFamily: BRAND.sans }}>Remove</button>
                </div>
              ))}
            </div>
          )}
          <div style={{ display: "flex", gap: 8 }}>
            <TrainGhost onClick={() => setSwappingWorkout(false)}>Cancel</TrainGhost>
            <TrainPrimary onClick={confirmSwapWorkout} disabled={!swapQueue.length}>Start swapped workout</TrainPrimary>
          </div>
        </div>
      )}
    </>
  );
  if (!total) return <div style={{ ...trainPage, padding: "20px 0" }}><div style={{ color: TRAIN.muted }}>No exercises in this session.</div>{swapPanel && <div style={{ marginTop: 14 }}>{swapPanel}</div>}<div style={{ marginTop: 14 }}><TrainGhost onClick={handleExit}>Exit</TrainGhost></div></div>;

  const setsDoneCount = session.entries.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
  const setsTotalCount = session.entries.reduce((n, e) => n + e.sets.length, 0);
  const sheetEntry = sheetEntryId ? session.entries.find((e) => e.id === sheetEntryId) : null;

  // Roadmap (Denis, 2026-12-15): Warm-up -> Main -> Finisher, with
  // supersets/circuits as outlined groups inside Main. Every non-open
  // exercise is the same small row as the preview; only the open one
  // is big. A thread connects them top to bottom.
  const stepItems = steps.map((step, i) => {
    const first = stepEntries(step)[0];
    const block = first?.blockId ? blockById[first.blockId] : null;
    const info = first?.supersetGroupId ? { section: "Main", group: "Superset" } : roadmapBlockInfo(block);
    // Group by block whenever the block carries a group label, typed
    // circuit/superset or a legacy straight block named "Circuit x3":
    // one sub-label + outline for the whole group, not one per row.
    const groupKey = step.type === "superset" ? `sup-${first?.id}` : info.group && block?.id ? `grp-${block.id}` : null;
    return { step, i, section: info.section, group: info.group, groupKey };
  });
  const sections = mergeRoadmapSections(stepItems).map((section) => {
    const groups = [];
    for (const item of section.items) {
      const last = groups[groups.length - 1];
      if (item.groupKey && last && last.groupKey === item.groupKey) last.items.push(item);
      else groups.push({ group: item.group, groupKey: item.groupKey, items: [item] });
    }
    return { label: section.label, groups };
  });

  // Small row(s) for a non-open step. A superset is two small rows,
  // Each superset exercise, own tick; tapping either opens the pair.
  // No A/B letters client-facing (Denis, 2026-12-16).
  function collapsedLine(step, i) {
    if (step.type === "superset") {
      return (
        <div style={{ display: "grid", gap: 6 }}>
          {step.entries.map((entry) => {
            const name = entry.substitutedName || entry.name;
            const exMeta = getExerciseMeta(name, { dbMetaByName: taxonomyMap, customItems: customExercises });
            return (
              <SmallExerciseRow key={entry.id} name={name}
                meta={smallRowMeta(entry, exById[entry.exerciseId]?.ex)}
                thumb={thumbFor(entry)} muscleGroup={exMeta?.muscleGroup} done={entryDone(entry)}
                onTap={() => selectStep(i)} />
            );
          })}
        </div>
      );
    }
    const entry = step.entry;
    const name = entry.substitutedName || entry.name;
    const exMeta = getExerciseMeta(name, { dbMetaByName: taxonomyMap, customItems: customExercises });
    return (
      <SmallExerciseRow name={name} meta={smallRowMeta(entry, exById[entry.exerciseId]?.ex)}
        thumb={thumbFor(entry)} muscleGroup={exMeta?.muscleGroup}
        done={entryDone(entry)} onTap={() => selectStep(i)} />
    );
  }

  function expandedSingle(step, i, bare = false) {
    const entry = step.entry;
    const meta = exById[entry.exerciseId];
    const ex = meta?.ex || {};
    const name = entry.substitutedName || entry.name;
    const timed = isTimedExercise(name);
    const lastSets = lastSessionSetsFor(logsBefore, name);
    const best = bestSetFor(logsBefore, name);
    const exMeta = getExerciseMeta(name, { dbMetaByName: taxonomyMap, customItems: customExercises });
    const thumb = thumbFor(entry);
    const firstTime = !best && lastSets.length === 0;
    const subbing = subFor === entry.id;
    const done = entryDone(entry);
    return (
      <div style={bare ? { minWidth: 0 } : { ...trainCard, padding: 13, minWidth: 0, borderColor: done ? TRAIN.hairline : "color-mix(in srgb, var(--accent) 38%, var(--line))" }}>
        {firstTime && thumb && !entry.sets.some((x) => x.done) && (
          <div style={{ marginBottom: 14 }}>
            <ExerciseThumb thumb={thumb} name={name} large onTap={() => setSheetEntryId(entry.id)} />
            <div style={{ color: TRAIN.muted, fontSize: 13, marginTop: 8 }}>First time doing this exercise. Watch the video, then log set 1.</div>
          </div>
        )}
        <ExerciseCardHeader
          name={name}
          ex={ex}
          muscleGroup={exMeta?.muscleGroup}
          thumb={thumb}
          state={done ? "done" : null}
          next={!done}
          titleSize={17}
          visualWidth={100}
          visualHeight={88}
          chips={[
            // C1/C2/A1 codes are coach-only (Denis, 2026-12-16):
            // clients see the muscle, never the code.
            isCoach ? entry.tag || null : null,
            ex.tempo ? `Tempo ${ex.tempo}` : null,
            week?.targetRpe ? `Target RPE ${week.targetRpe}` : null,
            entry.substitutedName ? `Swapped for ${entry.name}` : null,
          ]}
          hideMeta
          onVisualTap={() => setSheetEntryId(entry.id)}
          right={renderMenu(entry)}
        />
        <MuscleTargetRow muscle={exMeta?.muscleGroup} target={targetLine({ ...ex, name }, entry.sets.length)} extras={[ex.sets?.some((x) => x.targetLoad) ? fmtLoad([...new Set(ex.sets.map((x) => x.targetLoad).filter(Boolean))][0], ex.loadType) : null, ex.rest ? `rest ${ex.rest}` : null].filter(Boolean).map((x) => ` · ${x}`).join("")} />
        <div style={{ marginTop: 8 }}>
          <CueList cues={exMeta?.cues} rightSlot={best ? (
            <span style={{ fontSize: 12.5, color: TRAIN.muted, whiteSpace: "nowrap", flexShrink: 0 }}>Best <b style={{ color: TRAIN.deep }}>{fmtLoggedSetTotal(best.set, timed, best.entry || entry)}</b>{best.date ? ` · ${fmtHistoryDate(best.date, { short: true })}` : ""}</span>
          ) : null} />
        </div>
        <div style={{ marginTop: 8 }}>
          <SetLogRows hideBest side={sideUnit(ex, name)} entry={entry} timed={timed} lastSets={lastSets} best={best}
            rpePickerFor={rpePickerFor} setRpePickerFor={setRpePickerFor} patchSet={patchSet} addSet={addSet} toggleDone={toggleDone}
            onHistory={() => openPanel(entry, "history")} onSwap={() => setSubFor(subbing ? null : entry.id)} swapOpen={subbing} />
        </div>
        {renderPanel(entry)}
        {subbing && (
          <div style={{ marginTop: 12 }}>
            <SwapExercise key={entry.id} hideButton entry={entry} library={customExercises} programSubs={ex.substitutes} isCoach={isCoach} selfGuided={selfGuided} open={subbing} onToggle={() => setSubFor(null)} onPick={(n, reason) => { onUpdate({ ...session, entries: session.entries.map((e) => (e.id === entry.id ? swappedEntry(e, n, reason) : e)) }); setSubFor(null); }} />
          </div>
        )}
      </div>
    );
  }

  // Exit left, session name centre in bold capitals, elapsed clock
  // right - Denis's layout 2026-12-15, refined 2026-12-16: Exit and
  // the timer each sit in a capsule pill, shape from his screenshot
  // but Forge's own button design (TrainGhost: chip surface, hairline
  // border, teal accent), not the screenshot's colours. The session
  // name stays plain between them. Equal fixed side columns keep the
  // name truly centred and ellipsising instead of sliding under a
  // pill; both pills share one width so they read as a matched pair.
  // No progress line, no divider
  // under it: the bar fades into the page (see FixedTopBar).
  // Client: fixed portal bar (sticky is trapped in its grid row
  // here and scrolls off). Coach keeps the in-flow header under the
  // coach shell's own sticky header.
  const headerPill = {
    display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7,
    minHeight: 44, width: 96, boxSizing: "border-box", padding: "11px 10px",
    borderRadius: 999,
    fontFamily: BRAND.sans, fontWeight: 600, fontSize: 15, whiteSpace: "nowrap",
  };
  const loggerHeader = (
    <div style={{ display: "grid", gridTemplateColumns: "96px minmax(0,1fr) 96px", alignItems: "center", gap: 8, minWidth: 0 }}>
      <button data-logger-exit-pill="true" className="liquid-glass" onClick={handleExit} style={{ ...headerPill, justifySelf: "start", color: TRAIN.deep, cursor: "pointer" }}>‹ Exit</button>
      <div style={{ fontFamily: BRAND.display, fontWeight: 800, color: TRAIN.ink, fontSize: 15, letterSpacing: ".04em", textTransform: "uppercase", textAlign: "center", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{session.workoutName || workout?.name}</div>
      <div data-logger-timer-pill="true" className="liquid-glass" style={{ ...headerPill, justifySelf: "end", color: TRAIN.ink, fontVariantNumeric: "tabular-nums" }}>
        {!editing && (
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true" style={{ flexShrink: 0, opacity: .75 }}>
            <path d="M10 2.5h4" />
            <path d="M12 5.5v2" />
            <circle cx="12" cy="14" r="7.5" />
            <path d="M12 10.5V14l2.5 1.5" />
          </svg>
        )}
        {editing ? "Editing" : fmtClock(elapsed)}
      </div>
    </div>
  );
  return (
    <>
    {!isCoach && <FixedTopBar label="Workout header">{loggerHeader}</FixedTopBar>}
    <div style={{ ...trainPage, display: "grid", gap: 6, maxWidth: "100%", overflowX: "clip", padding: isCoach ? "14px 0 calc(28px + env(safe-area-inset-bottom, 0px))" : "76px 0 calc(28px + env(safe-area-inset-bottom, 0px))" }}>
      {isCoach && (
        <div style={{ padding: "4px 0 8px", margin: "-4px 0 0" }}>{loggerHeader}</div>
      )}
      <InjuryBanner client={client} />
      {swapPanel}
      <RoadmapThread>
      {sections.map((section, si) => (
        <div key={si} style={{ minWidth: 0, display: "grid", gap: 6 }}>
          <RoadmapPill label={section.label} first={si === 0} />
          {section.groups.map((grp, gi) => (
            <div key={gi} style={{ minWidth: 0, display: "grid", gap: 6 }}>
              {grp.group && <RoadmapPill label={grp.group} group />}
              {/* One outline only (Denis, 2026-12-16): when the open
                  exercise sits inside a superset/circuit group, this
                  group outline IS the card and the open exercise renders
                  bare inside it - no second surrounding box. */}
              <div data-roadmap-group={grp.group || undefined} data-single-outline={grp.group && grp.items.some((it) => it.i === open) ? "true" : undefined} style={{ display: "grid", gap: 6, minWidth: 0, ...(grp.group ? (grp.items.some((it) => it.i === open)
                ? { border: "1px solid color-mix(in srgb, var(--accent) 38%, var(--line))", borderRadius: 26, background: TRAIN.surface, boxShadow: TRAIN.shadowSoft, padding: 12, marginBottom: 10 }
                : { border: `1px solid ${TRAIN.lineStrong}`, borderRadius: 18, padding: "6px 6px 6px 0", marginBottom: 10 }) : {}) }}>
              {grp.items.map(({ step, i }) => (
                <div key={stepEntries(step)[0]?.id || i} style={{ minWidth: 0, scrollMarginTop: 84, scrollMarginBottom: 24 }}>
              {i !== open ? collapsedLine(step, i) : step.type === "superset" ? (
                <div style={grp.group ? { minWidth: 0 } : { ...trainCard, padding: 12, minWidth: 0, borderColor: "color-mix(in srgb, var(--accent) 38%, var(--line))" }}>
                  <SupersetLogger
                    isCoach={isCoach}
                    selfGuided={selfGuided}
                    group={step.entries}
                                        exById={exById}
                    logsBefore={logsBefore}
                    taxonomyMap={taxonomyMap}
                    customExercises={customExercises}
                    rpePickerFor={rpePickerFor}
                    setRpePickerFor={setRpePickerFor}
                    patchSet={patchSet}
                    patchEntry={patchEntry}
                    addSet={addSet}
                    toggleDone={toggleDone}
                    exerciseLibrary={exerciseLibrary}
                    onPlayVideo={(videoId, title) => setPlayingVideo({ videoId, title })}
                    onExit={handleExit}
                    renderMenu={renderMenu}
                    onHistory={(entry) => openPanel(entry, "history")}
                  />
                  {step.entries.map((e) => <div key={e.id}>{renderPanel(e)}</div>)}
                </div>
              ) : expandedSingle(step, i, !!grp.group)}
                </div>
              ))}
              </div>
            </div>
          ))}
        </div>
      ))}
      </RoadmapThread>
      {/* End of the list only (Denis 2026-12-17): no fixed tray
          eating logging space. Scroll past the last exercise and
          Finish + Add exercise sit there on one row. */}
      <div data-logger-end-actions="true" style={{ display: "flex", alignItems: "stretch", gap: 10, marginTop: 14, minWidth: 0 }}>
        <TrainPrimary onClick={editing ? handleExit : finish} style={{ flex: "1 1 0", minWidth: 0, padding: "14px 10px", fontSize: 15.5, whiteSpace: "nowrap" }}>{editing ? "Done editing" : "Finish workout"}</TrainPrimary>
        <span data-add-exercise-bubble="true" className="liquid-glass" style={{ flex: "1 1 0", minWidth: 0, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 7, borderRadius: 999, padding: "0 8px", minHeight: 52, boxSizing: "border-box" }}>
          <button onClick={() => (addingExercise ? closeAddExercise() : setAddingExercise(true))} style={{ background: "transparent", border: "none", color: TRAIN.ink, fontWeight: 600, fontSize: 13, cursor: "pointer", minHeight: 44, fontFamily: BRAND.sans, padding: 0, whiteSpace: "nowrap" }}>+ Add exercise</button>
          <span aria-hidden="true" style={{ width: 1, height: 18, background: TRAIN.lineStrong, flexShrink: 0 }} />
          <span style={{ color: TRAIN.muted, fontSize: 12.5, fontWeight: 600, fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" }}>{setsDoneCount}/{setsTotalCount} sets</span>
        </span>
      </div>
      {addingExercise && (
        <div ref={addPanelRef} data-add-exercise-panel="true" style={{ display: "flex", flexDirection: "column", gap: 10, alignItems: "stretch" }}>
          <div style={{ ...trainTitle, fontSize: 17 }}>Add exercise</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
            {[["single", "Single exercise", "One exercise"], ["superset", "Superset", "2+ exercises together"]].map(([mode, label, hint]) => {
              const on = addMode === mode;
              return (
                <button key={mode} aria-pressed={on} onClick={() => { setAddMode(mode); setAddQueue([]); setAddQuery(""); }}
                  style={{ fontFamily: BRAND.sans, textAlign: "center", cursor: "pointer", borderRadius: 16, padding: "13px 10px", minHeight: 58, background: on ? "color-mix(in srgb, var(--accent) 12%, var(--card))" : TRAIN.surface, border: `1.5px solid ${on ? TRAIN.deep : TRAIN.hairline}`, color: TRAIN.ink }}>
                  <span style={{ display: "block", fontWeight: 750, fontSize: 14.5 }}>{label}</span>
                  <span style={{ display: "block", color: TRAIN.muted, fontSize: 12, marginTop: 2 }}>{hint}</span>
                </button>
              );
            })}
          </div>
          {addMode && (
            <>
              <input className="liquid-search" placeholder={addMode === "superset" ? "Search exercises for the superset..." : "Search exercises..."} value={addQuery} onChange={(e) => setAddQuery(e.target.value)} style={inputStyle({ background: TRAIN.surface, color: TRAIN.ink, border: `1px solid ${TRAIN.lineStrong}`, borderRadius: 10 })} autoFocus />
              {addMode === "superset" && addQueue.length > 0 && (
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center" }}>
                  {addQueue.map((n) => (
                    <button key={n} onClick={() => setAddQueue(addQueue.filter((x) => x !== n))} aria-label={`Remove ${n} from superset`}
                      style={{ background: "color-mix(in srgb, var(--accent) 12%, var(--card))", color: TRAIN.ink, border: `1px solid ${TRAIN.deep}`, borderRadius: 999, padding: "8px 13px", minHeight: 40, fontWeight: 650, cursor: "pointer", fontSize: 13.5, fontFamily: BRAND.sans }}>
                      {n} ×
                    </button>
                  ))}
                </div>
              )}
              {addQuery && (
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {exerciseLibrary.filter((n) => n.toLowerCase().includes(addQuery.toLowerCase())).slice(0, 10).map((n) => (
                    <button key={n} onClick={() => (addMode === "superset" ? queueSupersetExercise(n) : addAdHocExercise(n))} style={{ background: TRAIN.surface, color: TRAIN.ink, border: `1px solid ${TRAIN.lineStrong}`, borderRadius: 999, padding: "9px 15px", minHeight: 42, fontWeight: 600, cursor: "pointer", fontSize: 14, fontFamily: BRAND.sans }}>{n}</button>
                  ))}
                  <button onClick={() => (addMode === "superset" ? queueSupersetExercise(addQuery) : addAdHocExercise(addQuery))} style={{ background: TRAIN.ink, color: "#FFFFFF", border: `1px solid ${TRAIN.ink}`, borderRadius: 999, padding: "9px 15px", minHeight: 42, fontWeight: 600, cursor: "pointer", fontSize: 14, fontFamily: BRAND.sans }}>+ Add: {addQuery.trim()}</button>
                </div>
              )}
              {addMode === "superset" && (
                <TrainPrimary onClick={confirmAddSuperset} disabled={addQueue.length < 2} style={{ padding: "13px 20px", fontSize: 15, justifySelf: "start" }}>
                  {addQueue.length < 2 ? `Pick ${2 - addQueue.length} more exercise${addQueue.length === 1 ? "" : "s"}` : `Add superset (${addQueue.length})`}
                </TrainPrimary>
              )}
            </>
          )}
        </div>
      )}
    </div>
    {sheetEntry && (() => {
      const name = sheetEntry.substitutedName || sheetEntry.name;
      const ex = exById[sheetEntry.exerciseId]?.ex || {};
      const exMeta = getExerciseMeta(name, { dbMetaByName: taxonomyMap, customItems: customExercises });
      const thumb = thumbFor(sheetEntry);
      const best = bestSetFor(logsBefore, name);
      return createPortal(
        <div style={{ ...modalBackdrop(), alignItems: "flex-end", padding: 0 }} onClick={() => setSheetEntryId(null)}>
          <div role="dialog" aria-label={`${name} details`} onClick={(e) => e.stopPropagation()}
            style={{ width: "100%", maxWidth: 560, margin: "0 auto", background: TRAIN.surface, color: TRAIN.ink, borderRadius: "26px 26px 0 0", padding: "10px 20px calc(24px + env(safe-area-inset-bottom))", maxHeight: "88dvh", overflowY: "auto", overscrollBehavior: "contain", WebkitOverflowScrolling: "touch", boxSizing: "border-box", fontFamily: BRAND.sans }}>
            <div style={{ position: "sticky", top: -10, zIndex: 2, background: TRAIN.surface, margin: "-10px -20px 0", padding: "10px 20px 10px" }}>
              <div style={{ width: 36, height: 4, borderRadius: 99, background: TRAIN.lineStrong, margin: "2px auto 14px" }} />
              <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
                <div style={{ ...trainTitle, fontSize: 21, flex: 1, minWidth: 0 }}>{name}</div>
                <CloseButton onClick={() => setSheetEntryId(null)} />
              </div>
              <div style={{ color: TRAIN.muted, fontSize: 13.5, marginTop: 4 }}>{prescriptionLine(ex) || `${sheetEntry.sets.length} sets`}{best ? ` · best ${fmtLoggedSetTotal(best.set, isTimedExercise(name), best.entry || sheetEntry)}` : ""}</div>
            </div>
            {thumb && (
              <button onClick={() => setPlayingVideo({ videoId: thumb.videoId, title: name })} aria-label={`Watch ${name} video`}
                style={{ width: "100%", height: 200, padding: 0, border: `1px solid ${TRAIN.hairline}`, borderRadius: 12, overflow: "hidden", cursor: "pointer", position: "relative", background: TRAIN.tile, display: "block", marginTop: 14 }}>
                <img src={thumb.thumb} alt="" referrerPolicy="no-referrer" onError={(e) => { const fb = thumb.thumbs?.[1]; if (fb && e.currentTarget.src !== fb) e.currentTarget.src = fb; }} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
                <span style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}><PlayBadge width={40} /></span>
              </button>
            )}
            <div style={{ marginTop: 14 }}>
              <CueList cues={exMeta?.cues} expanded />
              {!(exMeta?.cues || []).length && <div style={{ color: TRAIN.muted, fontSize: 13.5 }}>No technique cues for this exercise yet.</div>}
            </div>
            <div style={{ marginTop: 16 }}>
              <TrainGhost onClick={() => setSheetEntryId(null)}>Close</TrainGhost>
            </div>
          </div>
        </div>,
        document.body,
      );
    })()}
    {playingVideo && <VideoPlayerModal videoId={playingVideo.videoId} title={playingVideo.title} onClose={() => setPlayingVideo(null)} />}
    </>
  );
}


// ---------- Program calendar: shared bits ----------
export function DayPill({ day, compact = false }) {
  const base = { fontSize: compact ? 8.5 : 9.5, fontWeight: 500, width: "100%", textAlign: "center", lineHeight: 1.2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", boxSizing: "border-box" };
  if (day.isRest) return <div style={{ ...base, color: TRAIN.faint }}>Rest</div>;
  // A future session cannot be done (stale completed flag from a
  // shifted program date / reused ids): it reads as scheduled.
  if (day.state === "completed" && day.dateISO <= isoDate(new Date())) return <div style={{ ...base, color: TRAIN.muted }}><span style={{ color: TRAIN.deep, fontWeight: 700 }}></span> {day.workout.name}</div>;
  if (day.state === "missed") return <div style={{ ...base, color: TRAIN.faint }}>{day.workout.name}</div>;
  if (day.state === "in_progress" || day.state === "today") return <div style={{ ...base, color: TRAIN.ink, fontWeight: 700 }}>{day.workout.name}</div>;
  return <div style={{ ...base, color: TRAIN.muted }}>{day.workout.name}</div>;
}
export function dayBorder(day) {
  if (day.state === "today" || day.state === "in_progress" || day.state === "completed") return TRAIN.deep;
  return TRAIN.hairline;
}
// Calendar ring state for a program day (Denis, 2026-12-16): missed
// soft red, started amber, scheduled/done teal full ring, rest grey
// dotted. Today is only the capsule; its ring shows today's state.
export function trainRingState(day, todayISO) {
  if (!day || day.isRest) return "rest";
  if (day.session?.status === "in_progress" || day.state === "in_progress") return "started";
  // Future completed flag is stale, never done: scheduled.
  if (day.state === "completed" && day.dateISO <= todayISO) return "done";
  if (day.dateISO < todayISO || day.state === "missed") return "missed";
  return "scheduled";
}
// Client Train home, days first (Denis, 2026-12-15): no hero card,
// no exercise breakdown. Every planned day is the same-size row -
// date, session name, exercise count, status pill - grouped Today /
// Coming up / Resume / Missed / Done, colours differentiating state.
// Today is only a teal outline + NEXT pill, same size as the rest,
// and carries no week text. Tapping a row opens the workout preview.
const DAY_PILLS = {
  next: { label: "NEXT ›", bg: TRAIN.deep, fg: TRAIN.deepInk },
  resume: { label: "Resume", bg: "color-mix(in srgb, var(--accent) 14%, var(--card))", fg: TRAIN.deep },
  // Missed is a strong red fill with white text (Denis, 2026-12-16),
  // not the soft pink tint. Darkened mix keeps white readable in dark.
  missed: { label: "Missed", bg: "color-mix(in srgb, var(--red) 85%, black)", fg: "#fff" },
  soon: { label: "Coming up", bg: TRAIN.chip, fg: TRAIN.muted },
  done: { label: "✓ Done", bg: "var(--green-bg)", fg: "var(--green)" },
  rest: { label: "Rest", bg: TRAIN.chip, fg: TRAIN.faint },
};
function dayRowStatus(day, todayISO) {
  if (!day || day.isRest) return "rest";
  if (day.session?.status === "in_progress" || day.state === "in_progress") return "resume";
  if (day.state === "completed" && day.dateISO <= todayISO) return "done";
  if (day.dateISO === todayISO) return "next";
  if (day.dateISO < todayISO) return "missed";
  return "soon";
}
function exercisesDoneOf(day) {
  const entries = day?.session?.entries || [];
  return entries.filter((e) => e.sets?.length && e.sets.every((x) => x.done)).length;
}
export function TrainDayRow({ day, status, meta = null, onTap, today = false }) {
  const pill = DAY_PILLS[status] || DAY_PILLS.soon;
  const name = day.isRest ? "Rest day" : day.workout.name;
  const count = day.isRest ? null : exerciseCountOf(day.workout);
  const doneCount = exercisesDoneOf(day);
  const metaText = meta || (day.isRest
    ? (day.note || "Recovery")
    : status === "resume" && count
      ? `${doneCount} of ${count} exercises done`
      : `${count} exercise${count === 1 ? "" : "s"}`);
  return (
    <button type="button" data-testid="train-day-row" data-status={status} onClick={() => onTap(day)}
      aria-label={`${name}, ${day.date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}, ${pill.label.replace(" ›", "")}`}
      style={{ ...trainCard, width: "100%", textAlign: "left", cursor: "pointer", fontFamily: BRAND.sans, borderRadius: 18, padding: "11px 12px", display: "flex", alignItems: "center", gap: 11, boxSizing: "border-box", ...(today ? { borderColor: TRAIN.deep, boxShadow: `inset 0 0 0 1px ${TRAIN.deep}, ${TRAIN.shadowSoft}` } : {}) }}>
      <span style={{ width: 34, flexShrink: 0, fontSize: 11, fontWeight: 700, color: TRAIN.faint, lineHeight: 1.35, fontVariantNumeric: "tabular-nums" }}>
        {DOW_LABEL[day.dow - 1]}<br /><span style={{ fontSize: 13, color: TRAIN.muted }}>{day.date.getDate()}</span>
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontWeight: 800, fontSize: 15, color: day.isRest ? TRAIN.muted : TRAIN.ink, lineHeight: 1.25 }}>{name}</span>
        <span style={{ display: "block", fontSize: 12, color: TRAIN.muted, marginTop: 2, lineHeight: 1.4 }}>{metaText}</span>
      </span>
      <span style={{ marginLeft: "auto", flexShrink: 0, fontSize: 10.5, fontWeight: 800, letterSpacing: ".02em", padding: "4px 9px", borderRadius: 99, background: pill.bg, color: pill.fg, whiteSpace: "nowrap" }}>{pill.label}</span>
    </button>
  );
}
function TrainDaySection({ title, rows }) {
  if (!rows.length) return null;
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ ...trainLabel, marginBottom: 8 }}>{title}</div>
      <div style={{ display: "grid", gap: 8 }}>{rows}</div>
    </div>
  );
}
export function ProgramWeekView({ program, days, weekNum, setWeekNum, onOpen, clientMode = false, trainerId = null }) {
  const customExercises = useCustomExerciseLibrary(trainerId);
  const isMobile = useIsMobile(520);
  const week = program.weeks.find((w) => w.weekNum === weekNum) || program.weeks[0];
  // Keeps the selected week chip in view without a manual scroll - a
  // 12-week program's chip row overflows the screen, and whichever week
  // is "current" can land anywhere in it (not necessarily near the start).
  const selectedChipRef = useRef(null);
  const chipRowRef = useRef(null);
  useEffect(() => {
    const row = chipRowRef.current;
    const chip = selectedChipRef.current;
    if (row && chip) row.scrollLeft = Math.max(0, chip.offsetLeft - row.clientWidth / 2 + chip.clientWidth / 2);
  }, [weekNum]);
  const weekDaysList = days.filter((d) => d.weekNum === week.weekNum).sort((a, b) => a.dow - b.dow);
  const training = weekDaysList.filter((d) => !d.isRest);
  const done = training.filter((d) => d.state === "completed").length;
  const todayISO = isoDate(new Date());
  const todayDay = weekDaysList.find((d) => d.dateISO === todayISO) || null;
  const timing = programTiming(program);
  const isFirstWeek = week.weekNum === program.weeks[0]?.weekNum;
  const isFinalWeek = week.weekNum === program.weeks[program.weeks.length - 1]?.weekNum;
  const programEnded = timing.phase === "ended" && isFinalWeek;
  const programUpcoming = timing.phase === "upcoming" && isFirstWeek;
  const today = weekDaysList.filter((d) => d.dateISO === todayISO);
  // Rest days show in the week strip only, not in Coming up (Denis, Nov 20).
  const upcoming = weekDaysList.filter((d) => d.dateISO > todayISO && !d.isRest);
  const past = weekDaysList.filter((d) => d.dateISO < todayISO && !d.isRest);
  const weekChips = (
    <div ref={chipRowRef} style={{ display: "flex", gap: 18, overflowX: "auto", WebkitOverflowScrolling: "touch", overscrollBehaviorX: "contain", scrollbarWidth: "none", scrollSnapType: "x proximity" }}>
      {program.weeks.map((w) => {
        const wd = days.filter((d) => d.weekNum === w.weekNum && !d.isRest);
        const allDone = wd.length > 0 && wd.every((d) => d.state === "completed");
        const isSelected = w.weekNum === week.weekNum;
        return (
          <div key={w.id} ref={isSelected ? selectedChipRef : null} style={{ flexShrink: 0, scrollSnapAlign: "start" }}>
            <button onClick={() => setWeekNum(w.weekNum)} style={{ fontFamily: BRAND.sans, fontSize: 14.5, fontWeight: isSelected ? 700 : 500, padding: "8px 2px", minHeight: 40, cursor: "pointer", background: "transparent", color: isSelected ? TRAIN.ink : TRAIN.muted, border: "none", borderBottom: `2px solid ${isSelected ? TRAIN.deep : "transparent"}` }}>Week {w.weekNum}{allDone ? <span style={{ color: TRAIN.deep }}> </span> : ""}</button>
          </div>
        );
      })}
    </div>
  );

  if (!clientMode) {
    // Coach view: same information as before, restyled to match.
    return (
      <div style={{ ...trainPage, display: "grid", gap: 16, padding: "18px 0 24px" }}>
        {weekChips}
        {(week.label || week.focus || week.targetRpe) && (
          <div>
            <div style={{ ...trainTitle, fontSize: 20 }}>Week {week.weekNum}{week.label ? `: ${week.label}` : ""}</div>
            {(week.focus || week.targetRpe) && <div style={{ color: TRAIN.muted, fontSize: 13.5, marginTop: 4 }}>{[week.focus, week.targetRpe && `Target RPE ${week.targetRpe}`].filter(Boolean).join(" · ")}</div>}
          </div>
        )}
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", color: TRAIN.muted, fontSize: 13.5, fontWeight: 600, marginBottom: 7 }}>
            <span>This week</span><span>{done} of {training.length} done</span>
          </div>
          <div style={{ height: 2, background: TRAIN.hairline, overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${training.length ? (done / training.length) * 100 : 0}%`, background: TRAIN.teal }} />
          </div>
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7,minmax(0,1fr))", gap: isMobile ? 4 : 6 }}>
          {weekDaysList.map((d) => (
            <button key={d.key} onClick={() => onOpen(d)} style={{ background: "transparent", border: "none", borderBottom: `2px solid ${d.state === "today" ? TRAIN.deep : TRAIN.hairline}`, padding: "9px 3px", minHeight: 80, display: "flex", flexDirection: "column", alignItems: "center", gap: 5, cursor: "pointer", minWidth: 0, fontFamily: BRAND.sans }}>
              <div style={{ color: TRAIN.faint, fontSize: 11, fontWeight: 600 }}>{DOW_LABEL[d.dow - 1]}</div>
              <div style={{ fontFamily: BRAND.display, fontSize: 16, fontWeight: 700, color: TRAIN.ink }}>{d.date.getDate()}</div>
              <DayPill day={d} compact />
            </button>
          ))}
        </div>
        {today.length > 0 && <DaySection title="Today" days={today} onOpen={onOpen} customExercises={customExercises} />}
        {upcoming.length > 0 && <DaySection title="Coming up" days={upcoming} onOpen={onOpen} customExercises={customExercises} />}
        {past.length > 0 && <DaySection title="Earlier this week" days={past} onOpen={onOpen} customExercises={customExercises} />}
      </div>
    );
  }

  // Client Train home, days first (Denis, 2026-12-15): week strip,
  // then same-size day rows grouped Today / Coming up / Resume /
  // Missed / Done. No hero, no exercise breakdown on this screen;
  // tapping a day opens its workout preview. Every section is scoped
  // to the viewed week only (Denis: "We work in weeks"); no
  // carry-over Resume/Missed/Done from earlier weeks.
  const viewedWeekContainsToday = weekDaysList.some((d) => d.dateISO === todayISO);
  const trainingAll = days.filter((d) => !d.isRest);
  const todayRowDay = viewedWeekContainsToday ? todayDay : null;
  // Denis's section order, always: Today top, then Coming up, then
  // Resume below Coming up, then Missed all the way down, Done last
  // (today's done session stays in Today). The sections partition the
  // viewed week's training days: every designed session appears in
  // exactly one section.
  // A future session cannot be Done (Denis, 2026-12-16: Fri 18 LOWER
  // sat in Done under a done Wednesday). Its completed flag is stale:
  // sessions match by week/workout id with no date check
  // (sessionForWorkout), so a shifted program start date or reused
  // template ids carry an old completion onto a future date. Future
  // days are Coming up regardless of that flag, unless genuinely
  // started early (in_progress), which is Resume. Done is past only.
  const isDoneDay = (d) => d.state === "completed" || d.session?.status === "completed";
  const isStartedDay = (d) => d.session?.status === "in_progress" || d.state === "in_progress";
  const otherTrainingDays = weekDaysList.filter((d) => !d.isRest && d !== todayRowDay);
  const comingUpDays = otherTrainingDays.filter((d) => d.dateISO > todayISO && !isStartedDay(d));
  const resumeDays = otherTrainingDays.filter((d) => isStartedDay(d));
  const missedDays = otherTrainingDays.filter((d) => d.dateISO < todayISO && !isDoneDay(d) && !isStartedDay(d));
  const doneDays = otherTrainingDays.filter((d) => d.dateISO < todayISO && isDoneDay(d) && !isStartedDay(d)).reverse();
  const nextSessionDay = todayDay?.isRest
    ? trainingAll.find((d) => d.dateISO > todayISO) || null
    : null;
  const rowFor = (d, opts = {}) => (
    <TrainDayRow key={d.key} day={d} status={opts.status || dayRowStatus(d, todayISO)} meta={opts.meta || null} today={!!opts.today} onTap={onOpen} />
  );
  return (
    <div style={{ display: "grid", gap: 14, minWidth: 0, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <CalendarStrip todayISO={todayISO} onSelect={(d) => onOpen(d.day)}
          days={weekDaysList.map((d) => ({ key: d.dateISO, day: d, name: DOW_LABEL[d.dow - 1], num: d.date.getDate(), state: trainRingState(d, todayISO),
            label: `${d.date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}${d.isRest ? ", rest day" : `, ${d.workout.name}`}${d.state === "completed" && d.dateISO <= todayISO ? ", done" : d.session?.status === "in_progress" ? ", started, needs resume" : d.state === "missed" ? ", missed" : ""}${d.dateISO === todayISO ? ", today" : ""}` }))} />

      {programEnded && <div style={{ ...trainLabel, marginBottom: -6 }}>Program complete · final week</div>}
      {todayRowDay && (
        <TrainDaySection title="Today" rows={[rowFor(todayRowDay, {
          today: true,
          status: todayRowDay.isRest ? "rest" : todayRowDay.state === "completed" ? "done" : todayRowDay.session?.status === "in_progress" ? "resume" : "next",
          meta: todayRowDay.isRest
            ? (nextSessionDay ? `Next: ${nextSessionDay.workout.name} · ${nextSessionDay.date.toLocaleDateString("en-GB", { weekday: "long" })}` : "No more sessions this week")
            : null,
        })]} />
      )}
      <TrainDaySection title="Coming up" rows={comingUpDays.map((d) => rowFor(d, {
        status: "soon",
        meta: programUpcoming && d === comingUpDays[0]
          ? `${exerciseCountOf(d.workout)} exercises · Starts ${timing.startDate.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}`
          : null,
      }))} />
      <TrainDaySection title="Resume" rows={resumeDays.map((d) => rowFor(d, { status: "resume" }))} />
      <TrainDaySection title="Missed" rows={missedDays.map((d) => rowFor(d, { status: "missed" }))} />
      <TrainDaySection title="Done" rows={doneDays.map((d) => rowFor(d, { status: "done" }))} />
      {!todayRowDay && !comingUpDays.length && !resumeDays.length && !missedDays.length && !doneDays.length && (
        <div style={{ ...trainCard, padding: 18, color: TRAIN.muted, fontSize: 14.5, lineHeight: 1.55 }}>Tap any day above to see its workout.</div>
      )}
    </div>
  );
}
export function DaySection({ title, days, onOpen, catchUp = false, customExercises = [] }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ ...trainLabel, marginBottom: 10 }}>{title}</div>
      <div style={{ display: "grid", gap: 12 }}>
        {days.map((d) => {
          const stats = d.session?.status === "completed" && d.dateISO <= isoDate(new Date()) ? sessionStatsV2(d.session) : null;
          const firstExercise = d.isRest ? null : (d.workout.blocks || []).flatMap((b) => b.exercises || [])[0];
          const state = d.state === "completed" && d.dateISO <= isoDate(new Date()) ? "done" : d.state === "today" || d.state === "in_progress" ? null : "upcoming";
          return (
            <button key={d.key} onClick={() => onOpen(d)} style={{ ...trainCard, width: "100%", textAlign: "left", cursor: "pointer", fontFamily: BRAND.sans }}>
              <div style={{ display: "flex", alignItems: "center", gap: 13, minWidth: 0 }}>
                {d.isRest
                  ? <ExerciseVisual name="Stretch mobility" size={64} radius={13} />
                  : <ExerciseVisual name={firstExercise?.name || d.workout.name} thumb={resolveExerciseThumb({ exercise: firstExercise, library: customExercises })} size={64} radius={13} />}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span style={{ fontWeight: 650, fontSize: 16.5, color: d.isRest ? TRAIN.muted : TRAIN.ink }}>{d.isRest ? "Rest day" : d.workout.name}</span>
                    {(d.state === "today" || d.state === "in_progress") && <NextPill label={d.state === "in_progress" ? "Resume" : "Next"} />}
                    {catchUp && d.state === "missed" && <NextPill label="Catch up" />}
                  </div>
                  <div style={{ color: TRAIN.muted, fontSize: 13.5, marginTop: 4, lineHeight: 1.45 }}>
                    {d.date.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}
                    {d.isRest
                      ? ` · ${d.note || "Recovery"}`
                      : d.state === "completed" && d.dateISO <= isoDate(new Date())
                        ? <> · <span style={{ color: TRAIN.deep, fontWeight: 650 }}>{stats.setsDone} sets</span> · <span style={{ color: TRAIN.green, fontWeight: 650 }}>{stats.volume.toLocaleString()} kg</span></>
                        : <> · <span style={{ color: TRAIN.deep, fontWeight: 650 }}>{exerciseCountOf(d.workout)} exercises</span>{d.state === "missed" && !catchUp ? " · Missed" : ""}</>}
                  </div>
                </div>
                <StateMark state={state} />
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
export function ProgramMonthView({ days, cursor, setCursor, onOpen, program = null, weekNum = null, setWeekNum = null, onPickWeek = null }) {
  const weekRowRef = useRef(null);
  const selectedWeekRef = useRef(null);
  // Current/selected week always sits in the middle when Month opens
  // (Denis, 2026-12-16) - no scrolling hunt through Week 1, 2, 3...
  useEffect(() => {
    const row = weekRowRef.current;
    const chip = selectedWeekRef.current;
    if (row && chip) {
      const chipLeft = chip.getBoundingClientRect().left - row.getBoundingClientRect().left + row.scrollLeft;
      row.scrollLeft = Math.max(0, chipLeft - row.clientWidth / 2 + chip.clientWidth / 2);
    }
  }, [weekNum]);
  const byDate = new Map(days.map((d) => [d.dateISO, d]));
  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const lead = (first.getDay() + 6) % 7;
  const cells = [];
  const cur = addDays(first, -lead);
  for (let i = 0; i < 42; i++) {
    const date = addDays(cur, i);
    cells.push({ date, inMonth: date.getMonth() === cursor.getMonth(), day: byDate.get(isoDate(date)) || null });
  }
  const shift = (n) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1));
  const todayISO = isoDate(new Date());
  return (
    <div style={{ display: "grid", gap: 12, minWidth: 0, gridTemplateColumns: "minmax(0, 1fr)" }}>
      {program && setWeekNum && (
        <div>
          <div style={{ ...trainLabel, marginBottom: 10 }}>Your program</div>
          <div ref={weekRowRef} data-month-week-selector="true" style={{ ...trainCard, padding: "4px 16px", display: "flex", gap: 18, overflowX: "auto", WebkitOverflowScrolling: "touch", overscrollBehaviorX: "contain", scrollbarWidth: "none" }}>
            {program.weeks.map((w) => {
              const wd = days.filter((d) => d.weekNum === w.weekNum && !d.isRest);
              const allDone = wd.length > 0 && wd.every((d) => d.state === "completed");
              const isSelected = w.weekNum === weekNum;
              return (
                <button key={w.id} ref={isSelected ? selectedWeekRef : null} onClick={() => { setWeekNum(w.weekNum); onPickWeek && onPickWeek(w.weekNum); }}
                  style={{ flexShrink: 0, fontFamily: BRAND.sans, fontSize: 14.5, fontWeight: isSelected ? 700 : 500, padding: "8px 2px", minHeight: 44, cursor: "pointer", background: "transparent", color: isSelected ? TRAIN.ink : TRAIN.muted, border: "none", borderBottom: `2px solid ${isSelected ? TRAIN.deep : "transparent"}` }}>
                  Week {w.weekNum}{allDone ? <span style={{ color: TRAIN.deep }}> </span> : ""}
                </button>
              );
            })}
          </div>
        </div>
      )}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <button onClick={() => shift(-1)} aria-label="Previous month" style={{ background: "transparent", border: "none", color: TRAIN.ink, fontSize: 22, cursor: "pointer", padding: "6px 10px", minHeight: 44, fontFamily: BRAND.sans }}>‹</button>
        <div style={{ ...trainTitle, fontSize: 19 }}>{cursor.toLocaleString("en-GB", { month: "long", year: "numeric" })}</div>
        <button onClick={() => shift(1)} aria-label="Next month" style={{ background: "transparent", border: "none", color: TRAIN.ink, fontSize: 22, cursor: "pointer", padding: "6px 10px", minHeight: 44, fontFamily: BRAND.sans }}>›</button>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(7,minmax(0,1fr))", gap: 2 }}>
          {DOW_LETTER.map((l, i) => <div key={i} style={{ textAlign: "center", color: TRAIN.faint, fontSize: 10, fontWeight: 700, paddingBottom: 4 }}>{l}</div>)}
          {cells.map(({ date, inMonth, day }, i) => {
            const iso = isoDate(date);
            const isToday = iso === todayISO;
            const state = day ? trainRingState(day, todayISO) : "rest";
            return (
              <button key={i} disabled={!day} onClick={() => day && onOpen(day)}
                aria-label={day ? `${date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}${day.isRest ? ", rest day" : `, ${day.workout.name}`}${day.state === "completed" && day.dateISO <= todayISO ? ", done" : day.session?.status === "in_progress" ? ", started, needs resume" : day.state === "missed" ? ", missed" : ""}${isToday ? ", today" : ""}` : undefined}
                style={{ minHeight: 52, minWidth: 0, boxSizing: "border-box", background: "transparent", border: "none", borderRadius: 16, padding: "5px 1px", display: "flex", alignItems: "center", justifyContent: "center", opacity: inMonth ? 1 : 0.35, cursor: day ? "pointer" : "default", fontFamily: BRAND.sans }}>
                <CalendarDayNumber num={date.getDate()} state={state} today={isToday} />
              </button>
            );
        })}
      </div>
    </div>
  );
}
// ---------- Completed day: the session report ----------
// A record of what was actually done, not a place to log. Prescribed sits next
// to actual, because the gap between them is the coaching.
export function SessionReport({ client, day, logs, onBack, onEdit, onSaveCoachNote, isCoach }) {
  const customExercises = useCustomExerciseLibrary(client?.trainer_id);
  const session = day.session;
  const [note, setNote] = useState(session?.coachNote || "");
  const [saved, setSaved] = useState(false);
  const stats = sessionStatsV2(session);
  const logsBefore = { ...logs, sessions: (logs?.sessions || []).filter((s) => s.id !== session.id) };
  const pbs = detectSessionPBs(session, logsBefore);
  const pbNames = new Set(pbs.map((p) => String(p.name).toLowerCase()));
  const reportBack = (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, minWidth: 0 }}>
      <BackButton onClick={onBack} />
      {!isCoach && <div style={{ color: TRAIN.muted, fontSize: 13.5, fontWeight: 600, textAlign: "right", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{day.workout.name}</div>}
    </div>
  );
  return (
    <>
    {!isCoach && <FixedTopBar label="Session report header">{reportBack}</FixedTopBar>}
    <div style={{ ...trainPage, display: "grid", gap: 18, padding: isCoach ? "18px 0 24px" : "68px 0 24px" }}>
      {isCoach && reportBack}
      <div>
        <div style={trainLabel}>
          {day.date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })} · Week {day.weekNum}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginTop: 5 }}>
          <div style={{ ...trainTitle, fontSize: 27 }}>{day.workout.name}</div>
          {onEdit && <TrainGhost onClick={() => onEdit(session)} style={{ minHeight: 42, padding: "9px 15px", fontSize: 14 }}>Edit logs</TrainGhost>}
        </div>
        <div style={{ color: TRAIN.muted, fontSize: 13.5, marginTop: 4 }}>
          Completed{stats.durationSec > 0 ? ` · ${fmtClock(stats.durationSec)}` : ""}{session.sessionRpe ? ` · Session RPE ${session.sessionRpe}` : ""}
        </div>
        <div style={{ ...trainCard, display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 14, marginTop: 16, padding: "2px 18px" }}>
          <TrainStat tone="volume" label="Volume" value={`${stats.volume.toLocaleString()} kg`} />
          <TrainStat tone="sets" label="Sets" value={`${stats.setsDone} / ${stats.setsTotal}`} />
          <TrainStat tone="rest" label="PBs" value={String(pbs.length)} />
        </div>
      </div>
      <div>
        <div style={{ ...trainLabel, marginBottom: 10 }}>What was done</div>
        <div style={{ display: "grid", gap: 12 }}>
        {(session.entries || []).map((e) => {
          const name = e.substitutedName || e.name;
          const timed = isTimedExercise(name);
          const prescribed = findPrescribedExercise(day.workout, e);
          const loggedSets = (e.sets || []).filter((s) => s.done || s.reps || s.load || s.duration);
          const isPb = pbNames.has(String(name).toLowerCase());
          const short = prescribed && loggedSets.length > 0 && loggedSets.length < (prescribed.sets?.length || 0);
          if (!loggedSets.length) return null;
          return (
            <div key={e.id} style={{ ...trainCard, padding: 13 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <ExerciseVisual name={name} thumb={resolveExerciseThumb({ exercise: prescribed, name: e.name, substitutedName: e.substitutedName, library: customExercises })} size={56} radius={12} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span style={{ fontWeight: 650, fontSize: 16, color: TRAIN.ink }}>{name}</span>
                    {isPb && <NextPill label="PB" />}
                  </div>
                  <ChipRow chips={[isCoach ? e.tag || null : null, short ? `${loggedSets.length} of ${prescribed.sets.length} sets` : null]} style={{ marginTop: 6 }} />
                </div>
                <StateMark state="done" />
              </div>
              {prescribed && <div style={{ color: TRAIN.muted, fontSize: 13, marginTop: 3 }}>Prescribed {fmtExerciseSummary(prescribed)}</div>}
              <div style={{ marginTop: 8 }}>
                {loggedSets.map((s, i) => {
                  const prev = loggedSets[i - 1];
                  const up = !timed && prev && totalLoadKg(s.load, e) > totalLoadKg(prev.load, e) ? totalLoadKg(s.load, e) - totalLoadKg(prev.load, e) : 0;
                  const target = prescribed?.sets?.[i];
                  return (
                    <div key={i} style={{ display: "grid", gridTemplateColumns: "20px 1fr auto", alignItems: "center", gap: 8, padding: "6px 0", borderTop: i === 0 ? "none" : `1px solid ${TRAIN.hairline}`, fontSize: 14, color: TRAIN.ink }}>
                      <span style={{ color: TRAIN.faint, fontSize: 12, fontWeight: 500 }}>{i + 1}</span>
                      <span style={{ fontWeight: 500 }}>
                        {fmtLoggedSetTotal(s, timed, e)}
                        {up > 0 && <span style={{ color: TRAIN.muted, fontSize: 12, marginLeft: 6 }}>↑ +{up}</span>}
                        {target && <span style={{ color: TRAIN.faint, fontWeight: 400, fontSize: 12.5, marginLeft: 8 }}>target {fmtSetTarget(target, prescribed)}</span>}
                      </span>
                      <span style={{ color: TRAIN.muted, fontSize: 12.5, fontWeight: 500 }}>{s.rpe ? `RPE ${s.rpe}` : ""}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
        </div>
      </div>
      {session.notes && (
        <div style={{ fontSize: 14.5, lineHeight: 1.55, color: TRAIN.ink }}><span style={{ color: TRAIN.muted, fontWeight: 600 }}>{client.name}: </span>{session.notes}</div>
      )}
      {isCoach && (
        <div style={{ display: "grid", gap: 12, justifyItems: "start" }}>
          <div style={{ width: "100%" }}><TrainField label="Coach note on this session" value={note} onChange={(v) => { setNote(v); setSaved(false); }} textarea /></div>
          <TrainPrimary onClick={() => { onSaveCoachNote(session, note); setSaved(true); }}>{saved ? "Saved" : "Save note"}</TrainPrimary>
        </div>
      )}
    </div>
    </>
  );
}
// Exercise sheet from the workout preview (Denis, 2026-12-15, HubFit
// pattern in Forge style): big 16:9 video with the red YouTube play
// button centred, prescription chips, then Notes -
// technique cues and best set. Tap the video to play it.
export function ExercisePreviewSheet({ ex, thumb, meta, best, onClose, inline = false }) {
  const [playing, setPlaying] = useState(false);
  const chips = prescriptionParts(ex).map((part) => part.text);
  const cues = meta?.cues || [];
  const sheet = (
    <div style={{ ...modalBackdrop(), alignItems: "flex-end", padding: 0, ...(inline ? { position: "absolute" } : {}) }} onClick={onClose}>
      <div role="dialog" aria-label={`${ex.name} details`} onClick={(e) => e.stopPropagation()}
        style={{ width: "100%", maxWidth: 560, margin: "0 auto", background: TRAIN.surface, color: TRAIN.ink, borderRadius: "26px 26px 0 0", padding: "10px 18px calc(24px + env(safe-area-inset-bottom))", maxHeight: "90dvh", overflowY: "auto", overscrollBehavior: "contain", WebkitOverflowScrolling: "touch", boxSizing: "border-box", fontFamily: BRAND.sans }}>
        <div style={{ position: "sticky", top: -10, zIndex: 2, background: TRAIN.surface, margin: "-10px -18px 0", padding: "10px 18px 10px" }}>
          <div style={{ width: 36, height: 4, borderRadius: 99, background: TRAIN.lineStrong, margin: "2px auto 14px" }} />
          <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
            <div style={{ ...trainTitle, fontSize: 20, flex: 1, minWidth: 0 }}>{ex.name}</div>
            <CloseButton onClick={onClose} />
          </div>
        </div>
        {thumb ? (
          <button type="button" onClick={() => setPlaying(true)} aria-label={`Watch ${ex.name} video`}
            style={{ width: "100%", aspectRatio: "16 / 9", padding: 0, border: `1px solid ${TRAIN.hairline}`, borderRadius: 16, overflow: "hidden", cursor: "pointer", position: "relative", background: TRAIN.tile, display: "block", marginTop: 12 }}>
            <img src={thumb.thumb} alt="" referrerPolicy="no-referrer" onError={(e) => { const fb = thumb.thumbs?.[1]; if (fb && e.currentTarget.src !== fb) e.currentTarget.src = fb; }} style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }} />
            <span style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center" }}><PlayBadge width={52} /></span>
          </button>
        ) : (
          <div style={{ marginTop: 12 }}><ExerciseVisual name={ex.name} muscleGroup={meta?.muscleGroup} fill radius={16} /></div>
        )}
        {chips.length > 0 && (
          <div style={{ display: "flex", gap: 7, flexWrap: "wrap", marginTop: 13 }}>
            {chips.map((c) => <span key={c} style={{ ...trainChip, fontSize: 12.5, padding: "6px 11px" }}>{c}</span>)}
          </div>
        )}
        <div style={{ marginTop: 16 }}>
          <div style={{ fontWeight: 800, fontSize: 15, marginBottom: 8 }}>Notes</div>
          <CueList cues={cues} expanded />
          {!cues.length && <div style={{ color: TRAIN.muted, fontSize: 13.5, lineHeight: 1.55 }}>No technique cues for this exercise yet.</div>}
          {best && (
            <div style={{ marginTop: 12, fontSize: 13.5, color: TRAIN.muted }}>
              Best <span style={{ color: TRAIN.deep, fontWeight: 700 }}>{fmtLoggedSetTotal(best.set, isTimedExercise(ex.name), best.entry || ex.name)}</span>
              {best.date ? ` · ${fmtHistoryDate(best.date, { short: true })}` : ""}
            </div>
          )}
        </div>
      </div>
      {playing && thumb && <VideoPlayerModal videoId={thumb.videoId} title={ex.name} onClose={() => setPlaying(false)} />}
    </div>
  );
  return inline ? sheet : createPortal(sheet, document.body);
}
// ---------- Workout preview / rest day detail ----------
// Tiny HubFit-like exercise rows (Denis, 2026-12-15): 36px thumbnail,
// no play badge, name only, block pills with a thread, superset
// outline. Tap a row for the exercise sheet (sets live there); the
// Start pill takes centre stage pinned bottom centre, and the shell
// hides the bottom nav on every training screen (see ProgramTab).
// Start-window rules are unchanged (canStart comes from ProgramTab).
export function DayDetail({ day, onBack, onStart, canStart, trainerId = null, logs = null, startLabel = null, isCoach = false }) {
  const taxonomyMap = useExerciseTaxonomyMap();
  const customExercises = useCustomExerciseLibrary(trainerId);
  const [sheetEx, setSheetEx] = useState(null);
  const isFuture = day.dateISO > isoDate(new Date());
  const dateLine = day.date.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  const backButton = (
    <BackButton onClick={onBack} style={{ justifySelf: "start" }} />
  );
  if (day.isRest) {
    return (
      <>
      {!isCoach && <FixedTopBar label="Rest day header">{backButton}</FixedTopBar>}
      <div style={{ ...trainPage, display: "grid", gap: 14, padding: isCoach ? "18px 0 24px" : "68px 0 24px" }}>
        {isCoach && backButton}
        <div>
          <div style={trainLabel}>{dateLine}</div>
          <div style={{ ...trainTitle, fontSize: 28, marginTop: 5 }}>Rest day</div>
          <div style={{ color: TRAIN.muted, fontSize: 15, marginTop: 8, lineHeight: 1.55 }}>{day.note || "No session scheduled. Recover well."}</div>
        </div>
      </div>
      </>
    );
  }
  const doneNames = new Set(
    (isFuture && day.session?.status !== "in_progress" ? [] : day.session?.entries || [])
      .filter((e) => e.sets?.length && e.sets.every((x) => x.done))
      .map((e) => (e.substitutedName || e.name || "").toLowerCase()),
  );
  const count = exerciseCountOf(day.workout);
  const buttonLabel = startLabel || (day.session?.status === "in_progress" || day.state === "in_progress" ? "Resume workout" : "Start workout");
  const firstEx = (day.workout.blocks || []).flatMap((b) => b.exercises || [])[0] || null;
  const firstMeta = firstEx ? getExerciseMeta(firstEx.name, { dbMetaByName: taxonomyMap, customItems: customExercises }) : null;
  // Back + session name/count stay pinned while the exercise list
  // scrolls under them. Client: fixed portal bar (sticky is trapped
  // in its grid row here and scrolls off - see FixedTopBar). Coach
  // keeps the in-flow header under the coach shell's sticky header.
  const previewHeader = (
    <>
      {backButton}
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 2 }}>
        {firstEx && <ExerciseVisual name={firstEx.name} muscleGroup={firstMeta?.muscleGroup} thumb={resolveExerciseThumb({ exercise: firstEx, library: customExercises, meta: firstMeta })} size={48} radius={14} hidePlayBadge />}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ ...trainTitle, fontSize: 22, lineHeight: 1.15, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{day.workout.name}</div>
          <div style={{ color: TRAIN.muted, fontSize: 13.5, marginTop: 3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{`${count} Exercise${count === 1 ? "" : "s"} · ${dateLine}`}</div>
        </div>
      </div>
    </>
  );
  return (
    <>
    {!isCoach && <FixedTopBar label="Workout preview header">{previewHeader}</FixedTopBar>}
    <div style={{ ...trainPage, display: "grid", gap: 14, padding: isCoach ? "14px 0 132px" : "116px 0 132px" }}>
      {isCoach && <div>{previewHeader}</div>}
      {day.workout.note && <div style={{ color: TRAIN.muted, fontSize: 14, lineHeight: 1.55 }}>{day.workout.note}</div>}
      <div>
        <RoadmapThread>
        {mergeRoadmapSections((day.workout.blocks || []).map((b) => ({ block: b, ...roadmapBlockInfo(b) }))).map((section, si) => (
          <div key={si} style={{ minWidth: 0, display: "grid", gap: 6 }}>
            <RoadmapPill label={section.label} first={si === 0} />
            {section.items.map(({ block: b, group }, bi) => (
              <div key={b.id || bi} style={{ minWidth: 0, display: "grid", gap: 6 }}>
                {group && <RoadmapPill label={group} group />}
                <div data-roadmap-group={group || undefined} style={{ display: "grid", gap: 6, ...(group ? { border: `1px solid ${TRAIN.lineStrong}`, borderRadius: 18, padding: "6px 6px 6px 0", marginBottom: 10 } : {}) }}>
                  {(b.exercises || []).map((ex) => {
                    const exMeta = getExerciseMeta(ex.name, { dbMetaByName: taxonomyMap, customItems: customExercises });
                    const isDone = doneNames.has(String(ex.name).toLowerCase());
                    return (
                      <SmallExerciseRow key={ex.id} name={ex.name} done={isDone}
                        thumb={resolveExerciseThumb({ exercise: ex, library: customExercises, meta: exMeta })}
                        muscleGroup={exMeta?.muscleGroup} muscle={exMeta?.muscleGroup || null} target={previewTarget(ex)}
                        onTap={() => setSheetEx(ex)} ariaLabel={`${ex.name} details`} />
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        ))}
        </RoadmapThread>
        {count === 0 && <div style={{ ...trainCard, color: TRAIN.muted }}>Empty workout.</div>}
      </div>
      <FixedActionBar label="Workout actions">
        {canStart
          ? <TrainPrimary onClick={() => onStart(day)} style={{ width: "min(72%, 330px)", padding: "16px 24px", fontSize: 16.5, fontWeight: 700, boxShadow: "0 14px 30px -12px rgba(14,94,90,.65)", justifySelf: "center" }}>{buttonLabel}</TrainPrimary>
          : isFuture
            ? <>
                <TrainPrimary disabled style={{ width: "min(72%, 330px)", padding: "16px 24px", fontSize: 16.5, fontWeight: 700, justifySelf: "center" }}>Coming up</TrainPrimary>
                <div style={{ color: TRAIN.muted, fontSize: 13.5, textAlign: "center" }}>Opens {day.date.toLocaleDateString("en-GB", { day: "numeric", month: "long" })}, this week comes first.</div>
              </>
            : <div style={{ color: TRAIN.muted, fontSize: 13.5, textAlign: "center" }}>This session is in an earlier week.</div>}
      </FixedActionBar>
      {sheetEx && (
        <ExercisePreviewSheet
          ex={sheetEx}
          thumb={resolveExerciseThumb({ exercise: sheetEx, library: customExercises, meta: getExerciseMeta(sheetEx.name, { dbMetaByName: taxonomyMap, customItems: customExercises }) })}
          meta={getExerciseMeta(sheetEx.name, { dbMetaByName: taxonomyMap, customItems: customExercises })}
          best={logs ? bestSetFor(logs, sheetEx.name) : null}
          onClose={() => setSheetEx(null)}
        />
      )}
    </div>
    </>
  );
}
// ---------- ProgramTab: coach + client entry point ----------
// ProgramTab reports immersive training screens (preview, logger,
// finish, report) up to the shell via onImmersiveChange so it can
// hide the bottom nav; the Train days home keeps it.
export function ProgramTab({ client, updateClient, isCoach, onImmersiveChange = null, deepLink = null, onBackToOrigin = null }) {
  const isMobile = useIsMobile(520);
  const [program, setProgram] = useState(client.program?.version === 2 ? client.program : null);
  const [logs, setLogs] = useState(client.trainingLogs || emptyTrainingLogs());
  const [builder, setBuilder] = useState(false);
  const [assistant, setAssistant] = useState(false);
  const [aiDraft, setAiDraft] = useState(null);
  const [live, setLive] = useState(null);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [mode, setMode] = useState("week");
  const [openKey, setOpenKey] = useState(deepLink?.dayKey || null);
  const [weekNum, setWeekNum] = useState(() => currentProgramWeek(client.program));
  const [monthCursor, setMonthCursor] = useState(() => new Date());
  const [selfImmersive, setSelfImmersive] = useState(false);
  const [changeProgramNonce, setChangeProgramNonce] = useState(0);
  const access = normalizeAccess(client?.profile);
  const selfGuidedMode = !isCoach && access.mode === "self-guided";
  const showSelfGuided = !isCoach && access.canCreateWorkouts;
  useEffect(() => {
    onImmersiveChange?.(isTrainImmersive(live, openKey) || selfImmersive);
    return () => onImmersiveChange?.(false);
  }, [live, openKey, selfImmersive, onImmersiveChange]);
  const days = useMemo(() => buildProgramDays(program, logs), [program, logs]);
  // Notification deep link: resume goes straight into the logger for
  // that session; today/missed open that day's preview (openKey above).
  const deepLinkDone = useRef(false);
  useEffect(() => {
    if (deepLinkDone.current || !deepLink?.resume || !deepLink.dayKey) return;
    const day = days.find((d) => d.key === deepLink.dayKey);
    if (day?.session?.status === "in_progress") { deepLinkDone.current = true; setLive(day.session); }
  }, [deepLink, days]);
  // Only the section that actually changed is saved: logging a set writes
  // training_logs alone. (It used to re-save the whole program on every set,
  // which could overwrite program changes the coach had just made.)
  const savedRef = useRef({ program: client.program, logs: client.trainingLogs });
  async function persist(nextProgram, nextLogs) {
    updateClient({ ...client, program: nextProgram, trainingLogs: nextLogs });
    const jobs = [];
    if (nextProgram && nextProgram !== savedRef.current.program) { savedRef.current.program = nextProgram; jobs.push(upsertSection(client.id, "program", nextProgram)); }
    if (nextLogs && nextLogs !== savedRef.current.logs) { savedRef.current.logs = nextLogs; jobs.push(upsertSection(client.id, "training_logs", nextLogs)); }
    // Offline or a weak signal is fine - it's saved on this device and the
    // sync pill shows it. Only a real server rejection is worth a message.
    const failed = (await Promise.all(jobs)).find((r) => r?.error)?.error;
    if (failed) showToast(`Heads up: the server rejected this save (${failed.message || failed}). It's kept safely on this device and will keep retrying.`, "error");
  }
  function saveProgram(p) { setProgram(p); persist(p, logs); setBuilder(false); setAiDraft(null); setWeekNum(currentProgramWeek(p)); }
  function saveLogs(l) { setLogs(l); persist(program, l); }
  async function saveProfile(nextProfile) {
    updateClient({ ...client, program, trainingLogs: logs, profile: nextProfile, accessMode: nextProfile.accessMode || "coach-led" });
    const r = await upsertSection(client.id, "profile", nextProfile);
    if (r?.error) showToast("Heads up: that save was rejected by the server. It is kept on this device and will keep retrying.", "error");
  }
  function openSelfWorkout(workout) {
    const day = days.find((d) => d.weekNum === weekNum && d.workout?.id === workout.id)
      || days.find((d) => d.workout?.sourceWorkoutId && d.workout.sourceWorkoutId === (workout.sourceWorkoutId || workout.id));
    if (day) setOpenKey(day.key);
  }
  async function applyAiDraft(draft) {
    const next = program ? await askStartWeekAndSplice(program, draft, "Use this AI-drafted program?") : normalizeProgramDays(draft);
    if (!next) return;
    setAiDraft(next);
    setAssistant(false);
    setBuilder(true);
  }
  function startOrContinue(day) {
    const existing = sessionForWorkout(logs, day.week.id, day.workout.id);
    if (existing && existing.status === "in_progress") { setLive(existing); return; }
    const fresh = startSession(program, day.week, day.workout);
    setLive(fresh);
    saveLogs(upsertSessionInLogs(logs, fresh));
  }
  function updateLive(session) { setLive(session); saveLogs(upsertSessionInLogs(logs, session)); }
  function saveCoachNote(session, coachNote) { saveLogs(upsertSessionInLogs(logs, { ...session, coachNote })); }
  // Reopens an already-completed session to correct its logged sets,
  // rather than starting a new one - status/completedAt are left exactly
  // as they are (never flipped to "in_progress", never touched here), so
  // a client exiting mid-edit without re-saving anything can't accidentally
  // un-complete a finished workout (buildProgramDays keys a day's
  // "completed" state purely off session.status).
  function editSession(session) { setLive(session); }
  if (live && program) {
    const liveWeek = program.weeks.find((w) => w.id === live.weekId);
    const liveWorkout = liveWeek?.workouts.find((w) => w.id === live.workoutId);
    const logsBefore = { ...logs, sessions: (logs?.sessions || []).filter((s) => s.id !== live.id) };
    return <WorkoutSession isCoach={isCoach} updateClient={updateClient} client={client} program={program} week={liveWeek} workout={liveWorkout} session={live} logsBefore={logsBefore} onUpdate={updateLive} onFinish={() => { setLive(null); setOpenKey(null); }} onExit={() => setLive(null)} editing={live.status === "completed"} />;
  }
  const openDay = openKey ? days.find((d) => d.key === openKey) : null;
  const timing = programTiming(program);
  const finalWeekNum = program?.weeks?.[program.weeks.length - 1]?.weekNum;
  const canStartOpenDay = !!openDay && !openDay.isRest && (
    isCoach
    || (openDay.dateISO >= isoDate(startOfWeek(new Date())) && openDay.dateISO <= isoDate(addDays(startOfWeek(new Date()), 6)))
    // After the block ends, the final week stays open for catch-up instead
    // of locking unfinished sessions behind a dead calendar state.
    || (timing.phase === "ended" && openDay.weekNum === finalWeekNum)
  );
  const weekMonthBubble = program && !openDay && !isCoach ? (
    <div role="tablist" aria-label="Calendar view" className="liquid-seg" style={{ flexShrink: 0 }}>
      <div aria-hidden="true" data-seg-bubble="true" className="liquid-seg-bubble liquid-teal" style={{ "--seg-count": 2, transform: `translateX(${mode === "month" ? 100 : 0}%)` }} />
      {[["week", "Week"], ["month", "Month"]].map(([m, label]) => (
        <button key={m} type="button" role="tab" aria-selected={mode === m} onClick={() => setMode(m)}
          style={{ position: "relative", zIndex: 1, flex: 1, padding: "8px 16px", minHeight: 38, borderRadius: 999, border: "none", cursor: "pointer", fontFamily: BRAND.sans, fontSize: 11, fontWeight: 700, textTransform: "uppercase", letterSpacing: ".12em", background: "transparent", color: mode === m ? TRAIN.deepInk : TRAIN.muted, transition: "color .2s ease" }}>{label}</button>
      ))}
    </div>
  ) : null;
  const modeToggle = program && !openDay ? (
    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
      <div style={{ color: isCoach ? BRAND.muted : TRAIN.muted, fontSize: 13.5, fontWeight: 600 }}>
        Week {weekNum} of {program.weeks.length}
      </div>
      <div style={{ display: "flex", gap: 16 }}>
        {[["week", "Week"], ["month", "Month"]].map(([m, label]) => (
          <button key={m} onClick={() => setMode(m)} style={{ fontFamily: BRAND.sans, fontSize: 14, fontWeight: mode === m ? 700 : 500, padding: "7px 1px", minHeight: 38, border: "none", borderBottom: `2px solid ${mode === m ? TRAIN.deep : "transparent"}`, cursor: "pointer", background: "transparent", color: mode === m ? (isCoach ? BRAND.text : TRAIN.ink) : (isCoach ? BRAND.muted : TRAIN.muted) }}>{label}</button>
        ))}
      </div>
    </div>
  ) : null;
  return (
    <div style={!isCoach && !openDay ? { ...trainPage, display: "flex", flexDirection: "column", gap: 18, padding: "6px 0 24px" } : { display: "grid", gap: isMobile ? 14 : 16 }}>
      {/* Program info belongs on Train home, never on the workout
          preview/report (Denis, 2026-12-16): with a day open the
          header card is gone entirely, coach included - coach Share /
          Ask AI / Edit Program stay on the coach program home. */}
      {openDay || selfImmersive ? null : !isCoach && program ? (
        <>
          {/* Unified sticky title; Week|Month rides in the bar, the
              program subtitle scrolls away under it. */}
          <MainTabTitle title="Train" right={selfGuidedMode
            ? <button type="button" onClick={() => setChangeProgramNonce((n) => n + 1)} className="liquid-glass" style={{ padding: "10px 14px", minHeight: 44, borderRadius: 999, color: TRAIN.deep, cursor: "pointer", fontFamily: BRAND.sans, fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" }}>Change program</button>
            : weekMonthBubble} />
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginTop: -14 }}>
            <div style={{ color: TRAIN.muted, fontSize: 14.5, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{programDisplayName(program, client.name)}{program.goal ? ` · ${program.goal}` : ""}</div>
            {selfGuidedMode && weekMonthBubble}
          </div>
        </>
      ) : !isCoach && !program ? (
        <MainTabTitle title="Train" right={selfGuidedMode ? <button type="button" onClick={() => setChangeProgramNonce((n) => n + 1)} className="liquid-glass" style={{ padding: "10px 14px", minHeight: 44, borderRadius: 999, color: TRAIN.deep, cursor: "pointer", fontFamily: BRAND.sans, fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" }}>Change program</button> : null} />
      ) : (
      <Card style={{ padding: isMobile ? 12 : 16, borderRadius: 20 }}>
        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr auto", gap: 10, alignItems: "center" }}>
          <div>
            <div style={{ ...trainTitle, fontSize: 22 }}>{program ? `${client.name}'s Program` : "No program yet"}</div>
            {program && <div style={{ color: BRAND.muted, fontSize: 13.5, marginTop: 3 }}>{program.goal} · {program.weeks?.length || 0} weeks{program.startDate ? ` · starts ${program.startDate}` : ""}</div>}
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {program && isCoach && <Button variant="dark" disabled={pdfBusy} onClick={async () => { setPdfBusy(true); const { blob, filename } = await downloadProgramPDF2(client, program); await sharePdfBlob(blob, filename, `${client.name}'s Program`); setPdfBusy(false); }}>{pdfBusy ? "..." : "Share"}</Button>}
            {isCoach && <Button variant="dark" onClick={() => setAssistant(true)}>Ask AI </Button>}
            {isCoach && <Button variant="dark" onClick={() => setBuilder(true)}>{program ? "Edit Program" : "Build Program"}</Button>}
          </div>
        </div>
      </Card>
      )}
      {!program && !showSelfGuided && <div style={{ borderTop: `1px solid ${TRAIN.hairline}`, paddingTop: 16 }}><div style={{ ...trainTitle, fontSize: 20 }}>{isCoach ? "No program assigned" : "No program yet"}</div><div style={{ color: TRAIN.muted, fontSize: 14.5, lineHeight: 1.55, marginTop: 7 }}>{isCoach ? "Click Build Program to design one." : "Your coach hasn't assigned a program yet. It will appear here as soon as they do."}</div></div>}
      {program && openDay && (
        openDay.state === "completed" && openDay.dateISO <= isoDate(new Date())
          ? <SessionReport client={client} day={openDay} logs={logs} isCoach={isCoach} onBack={() => (onBackToOrigin && deepLink?.dayKey === openDay.key ? onBackToOrigin() : setOpenKey(null))} onSaveCoachNote={saveCoachNote} onEdit={editSession} />
          : <DayDetail isCoach={isCoach} day={openDay} onBack={() => (onBackToOrigin && deepLink?.dayKey === openDay.key ? onBackToOrigin() : setOpenKey(null))} onStart={startOrContinue} canStart={canStartOpenDay} trainerId={client?.trainer_id} logs={logs} startLabel={openDay.session?.status === "in_progress" ? "Resume workout" : timing.phase === "ended" && openDay.weekNum === finalWeekNum && openDay.dateISO < isoDate(new Date()) ? "Catch up workout" : "Start workout"} />
      )}
      {program && !openDay && !selfImmersive && (
        <>
          {isCoach && modeToggle}
          {mode === "week"
            ? <ProgramWeekView program={program} days={days} weekNum={weekNum} setWeekNum={setWeekNum} onOpen={(d) => setOpenKey(d.key)} clientMode={!isCoach} trainerId={client?.trainer_id} />
            : <ProgramMonthView days={days} cursor={monthCursor} setCursor={setMonthCursor} program={program} weekNum={weekNum} setWeekNum={setWeekNum} onPickWeek={() => setMode("week")} onOpen={(d) => setOpenKey(d.key)} />}
        </>
      )}
      {showSelfGuided && !openDay && (
        <SelfGuidedPanel key={`self-guided-${changeProgramNonce}-${deepLink?.nonce || ""}`} client={client} program={program} weekNum={weekNum}
          initialScreen={changeProgramNonce || deepLink?.selfGuidedScreen === "questions" ? "questions" : null}
          onSaveProgram={(p) => { setProgram(p); persist(p, logs); setWeekNum(currentProgramWeek(p)); }}
          onSaveProfile={saveProfile} onOpenWorkout={openSelfWorkout}
          onImmersiveChange={setSelfImmersive} />
      )}
      {assistant && <CoachAssistantModal client={client} program={program} onClose={() => setAssistant(false)} onApply={(p) => { setAiDraft(p); setAssistant(false); setBuilder(true); }} onApplyNew={applyAiDraft} />}
      {builder && <ProgramBuilder client={client} program={aiDraft || program} onClose={() => { setBuilder(false); setAiDraft(null); }} onSave={saveProgram} />}
    </div>
  );
}

export function useExerciseLibrary() {
  // Last list from the server is kept on the device, so custom exercises
  // are still there offline.
  const [library, setLibrary] = useState(() => readJson("forge_exercise_library", null) || EXERCISE_LIBRARY);
  useEffect(() => {
    let active = true;
    async function loadExercises() {
      try {
        const { data, error } = await supabase
          .from("exercise_library")
          .select("name")
          .order("name", { ascending: true });
        if (!active) return;
        if (!error && Array.isArray(data) && data.length) {
          const dbNames = data.map((r) => r?.name).filter(Boolean);
          const merged = Array.from(new Set([...dbNames, ...EXERCISE_LIBRARY])).sort((a, b) => a.localeCompare(b));
          setLibrary(merged);
          writeJson("forge_exercise_library", merged);
        }
      } catch (_) {
        // If the exercise_library table does not exist, Forge uses the built-in library.
      }
    }
    loadExercises();
    return () => { active = false; };
  }, []);
  return library;
}
// Name -> {muscleGroup, movementPattern, cues, needsReview} for the built-in
// library. Starts from the bundled static taxonomy (works immediately, even
// before the exercise_library taxonomy migration is applied) and overlays
// any DB rows once the migration has been run and seeded.
export function useExerciseTaxonomyMap() {
  const [map, setMap] = useState(() => readJson("forge_exercise_taxonomy", null) || EXERCISE_TAXONOMY);
  useEffect(() => {
    let active = true;
    async function loadTaxonomy() {
      try {
        const { data, error } = await supabase
          .from("exercise_library")
          .select("name, muscle_group, movement_pattern, coaching_cues, needs_review");
        if (!active || error || !Array.isArray(data) || !data.length) return;
        const merged = { ...EXERCISE_TAXONOMY };
        for (const row of data) {
          if (!row?.name || !row.muscle_group) continue;
          merged[row.name] = { ...merged[row.name], muscleGroup: row.muscle_group, movementPattern: row.movement_pattern, cues: row.coaching_cues?.length ? row.coaching_cues : merged[row.name]?.cues || [], needsReview: !!row.needs_review };
        }
        setMap(merged);
        writeJson("forge_exercise_taxonomy", merged);
      } catch (_) {
        // Taxonomy columns not migrated yet - the bundled static fallback covers it.
      }
    }
    loadTaxonomy();
    return () => { active = false; };
  }, []);
  return map;
}
