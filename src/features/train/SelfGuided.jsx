import { useEffect, useMemo, useState } from "react";
import { BRAND } from "../../theme/tokens.js";
import { Chip } from "../../components/ui/Chip.jsx";
import { BackButton } from "../../components/ui/BubbleButton.jsx";
import { inputStyle } from "../../components/ui/Field.jsx";
import { showToast } from "../../components/ui/Toast.jsx";
import { TRAIN, trainCard, trainLabel, trainTitle } from "./trainTheme.js";
import { TrainPrimary, TrainGhost, TrainField } from "./trainUi.jsx";
import { EXERCISE_TAXONOMY, MUSCLE_GROUPS } from "./exerciseTaxonomy.js";
import { mergeExerciseLibrary, searchExerciseRows, catalogueVideoFor } from "../../lib/exerciseCatalogue.js";
import { getVideoThumb } from "../../lib/exerciseVideos.js";
import { newExercise, newBlock, exerciseCountOf, DOW_LABEL, cloneWithNewIds } from "../../lib/programModel.js";
import { uid } from "../../lib/uid.js";
import {
  normalizeAccess, canClientEditWorkout, SELF_GUIDED_TEMPLATES, recommendTemplate,
  whyTemplateFits, programFromSelfGuidedTemplate, materializeWorkout,
  myWorkoutsOf, saveMyWorkoutTemplate, applySelfGuidedAnswers,
} from "./selfGuided.js";

// Self-guided training (Denis, 2026-12-19, approved mockups v4).
// Deliberately built only from the existing Forge language: TRAIN
// tokens/trainCard (cream canvas, white grouped cards, hairlines),
// trainTitle/trainLabel (Sora/Manrope), Chip (selected = green fill,
// no tick), TrainPrimary/TrainGhost, glass BackButton. No new colours,
// no hero slabs. Workouts land in the existing program model, so the
// week view, preview and logger are the same screens as coach work.

const GENDERS = ["Female", "Male"];
const AGE_BANDS = ["18–29", "30–39", "40–49", "50+"];
const GOALS = ["Build muscle", "Lose fat", "Get stronger", "Athletic"];
const LEVELS = ["Beginner", "Intermediate", "Advanced"];
const EQUIPMENT = ["Full gym", "Home, no equipment"];
const LENGTHS = ["45 min", "60 min", "75+ min"];
const INJURIES = ["None", "Knee", "Shoulder", "Back"];
const SECTIONS = ["Warm-up", "Main", "Finisher"];

function StepBar({ step }) {
  return (
    <div>
      <div style={{ ...trainLabel, marginBottom: 7 }}>Step {step} of 3</div>
      <div style={{ display: "flex", gap: 6 }}>
        {[1, 2, 3].map((n) => (
          <div key={n} style={{ flex: 1, height: 4, borderRadius: 99, background: n <= step ? TRAIN.deep : TRAIN.hairline }} />
        ))}
      </div>
    </div>
  );
}

function QuestionGroup({ label, children }) {
  return (
    <div style={{ display: "grid", gap: 9 }}>
      <div style={trainLabel}>{label}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>{children}</div>
    </div>
  );
}

function Row({ title, sub, right, onClick, last = false }) {
  const Tag = onClick ? "button" : "div";
  return (
    <Tag type={onClick ? "button" : undefined} onClick={onClick} style={{
      fontFamily: BRAND.sans, width: "100%", boxSizing: "border-box", textAlign: "left",
      display: "flex", alignItems: "center", gap: 12, padding: "13px 2px", minHeight: 44,
      background: "transparent", border: "none",
      borderBottom: last ? "none" : `1px solid ${TRAIN.hairline}`,
      cursor: onClick ? "pointer" : "default", color: TRAIN.ink,
    }}>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: "block", fontSize: 15, fontWeight: 700, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{title}</span>
        {sub && <span style={{ display: "block", fontSize: 12.5, color: TRAIN.muted, marginTop: 2, lineHeight: 1.4 }}>{sub}</span>}
      </span>
      {right}
      {onClick && <span style={{ color: TRAIN.faint, fontSize: 18, flexShrink: 0 }}>›</span>}
    </Tag>
  );
}

function blankWorkout() {
  return {
    id: uid(), name: "", note: "", dayOfWeek: 1, origin: "self", repeatWeekly: true,
    blocks: SECTIONS.map((s) => ({ ...newBlock("straight", s), exercises: [] })),
  };
}

export function SelfGuidedPanel({ client, program, weekNum = 1, onSaveProgram, onSaveProfile, onOpenWorkout, onImmersiveChange }) {
  const access = normalizeAccess(client?.profile);
  const selfGuided = access.mode === "self-guided";
  const savedAnswers = client?.profile?.selfGuided?.answers || {};
  const [screen, setScreen] = useState(() => (selfGuided && !program && !savedAnswers.days ? "questions" : "home"));
  const [answers, setAnswers] = useState({ days: 4, gender: "", ageBand: "", goals: ["Build muscle"], goal: "Build muscle", level: "Intermediate", equipment: "Full gym", sessionLength: "60 min", injuries: ["None"], ...savedAnswers });
  const [template, setTemplate] = useState(null);
  const [filter, setFilter] = useState("All");
  const [draft, setDraft] = useState(null); // workout being built/edited
  const [draftMeta, setDraftMeta] = useState({ repeat: true, saveTemplate: false, programEdit: null });
  const [pickerFor, setPickerFor] = useState(null); // block index
  const [error, setError] = useState("");

  useEffect(() => { onImmersiveChange?.(screen !== "home"); }, [screen, onImmersiveChange]);
  useEffect(() => () => onImmersiveChange?.(false), [onImmersiveChange]);

  const myWorkouts = myWorkoutsOf(client?.profile);
  const weekWorkouts = useMemo(() => {
    const week = program?.weeks?.find((w) => w.weekNum === weekNum) || program?.weeks?.[0];
    return (week?.workouts || []).filter((w) => canClientEditWorkout(w, client?.profile));
  }, [program, weekNum, client?.profile]);

  if (!access.canCreateWorkouts) return null;

  const setAnswer = (patch) => setAnswers((a) => ({ ...a, ...patch }));
  const toggleGoal = (g) => setAnswers((a) => {
    const current = a.goals?.length ? a.goals : (a.goal ? [a.goal] : []);
    const goals = current.includes(g) ? current.filter((x) => x !== g) : [...current, g];
    return { ...a, goals, goal: goals.join(", ") };
  });
  const toggleInjury = (v) => setAnswers((a) => {
    if (v === "None") return { ...a, injuries: ["None"] };
    const next = (a.injuries || []).filter((x) => x !== "None" && x !== v);
    if (!(a.injuries || []).includes(v)) next.push(v);
    return { ...a, injuries: next.length ? next : ["None"] };
  });

  function findProgram() {
    if (!(answers.goals?.length || answers.goal)) { setError("Choose at least one goal."); return; }
    if (!answers.gender || !answers.ageBand) { setError("Tell us who you are first, so the program is designed for you."); return; }
    setError("");
    const t = recommendTemplate(answers);
    setTemplate(t);
    onSaveProfile?.(applySelfGuidedAnswers(client.profile, answers));
    setScreen("recommended");
  }

  function applyTemplate(t, editAfter = false) {
    const prog = programFromSelfGuidedTemplate(t, answers, client.name);
    onSaveProfile?.(applySelfGuidedAnswers(client.profile, answers));
    onSaveProgram?.(prog);
    if (editAfter) {
      setDraftMeta({ repeat: true, saveTemplate: false, programEdit: prog });
      setScreen("editProgram");
    } else {
      showToast(`${t.name} is in your week. Week 1 starts Monday.`);
      setScreen("home");
    }
  }

  function openBuilder(workout, meta = {}) {
    if (workout && !canClientEditWorkout(workout, client?.profile) && workout.origin) {
      showToast("Coach sessions are protected. You can edit your own workouts.", "error");
      return;
    }
    const w = workout ? cloneWithNewIds(JSON.parse(JSON.stringify(workout))) : blankWorkout();
    // Keep identity for replace-on-save; cloneWithNewIds renewed ids.
    if (workout) { w.id = workout.id; w.sourceWorkoutId = workout.sourceWorkoutId || workout.id; w.origin = workout.origin || "self"; }
    if (!w.blocks?.length) w.blocks = blankWorkout().blocks;
    setDraft(w);
    setDraftMeta({ repeat: workout?.repeatWeekly !== false, saveTemplate: false, programEdit: null, ...meta });
    setError("");
    setScreen("builder");
  }

  function saveDraft() {
    const name = draft.name?.trim() || "My workout";
    const exercises = exerciseCountOf(draft);
    if (!exercises) { setError("Add at least one exercise first."); return; }
    const workout = { ...draft, name, repeatWeekly: draftMeta.repeat, blocks: draft.blocks.filter((b) => b.exercises.length) };
    if (draftMeta.programEdit) {
      // Editing one session of a template copy: apply to every week of
      // the copy so the program stays consistent, template untouched.
      const base = draftMeta.programEdit;
      const next = {
        ...base,
        weeks: base.weeks.map((week) => ({
          ...week,
          workouts: week.workouts.map((w) => (w.dayOfWeek === workout.dayOfWeek && w.origin === "template"
            ? { ...cloneWithNewIds(JSON.parse(JSON.stringify(workout))), dayOfWeek: w.dayOfWeek, origin: "template", sourceTemplateId: w.sourceTemplateId }
            : w)),
        })),
      };
      onSaveProgram?.(next);
      setDraftMeta({ ...draftMeta, programEdit: next });
      showToast("Saved to your copy. The original program stays clean.");
      setScreen("editProgram");
      return;
    }
    const { program: next, error: err } = materializeWorkout(program, workout, { weekNum, repeat: draftMeta.repeat });
    if (err) {
      setError(err === "coach-protected"
        ? "That day already has a coach session, and coach sessions are protected. Pick another day."
        : "Could not save that workout. Try another day.");
      return;
    }
    onSaveProgram?.(next);
    if (draftMeta.saveTemplate) onSaveProfile?.(saveMyWorkoutTemplate(client.profile, workout));
    showToast(`${name} saved to your week.`);
    setScreen("home");
  }

  // ---------- home ----------
  if (screen === "home") {
    return (
      <div style={{ display: "grid", gap: 14 }}>
        <div style={{ ...trainCard, padding: "4px 16px 12px" }}>
          <div style={{ ...trainLabel, paddingTop: 12 }}>Create your own</div>
          <Row title="Create your workout" sub="Build it your way, log it like any session" onClick={() => openBuilder(null)} />
          {selfGuided && <Row title="Find my program" sub="Answer a few questions, get a Coach Denis program" onClick={() => setScreen("questions")} />}
          {selfGuided && <Row title="Explore more workouts" sub="Gym, home, athletic, glute and functional programs" onClick={() => setScreen("explore")} last />}
        </div>
        {(weekWorkouts.length > 0 || myWorkouts.length > 0) && (
          <div style={{ ...trainCard, padding: "4px 16px 12px" }}>
            <div style={{ ...trainLabel, paddingTop: 12 }}>My workouts</div>
            {weekWorkouts.map((w, i) => (
              <Row key={w.id} title={w.name} sub={`${DOW_LABEL[(w.dayOfWeek || 1) - 1]} · ${exerciseCountOf(w)} exercises`}
                onClick={() => onOpenWorkout?.(w)}
                right={<button type="button" onClick={(e) => { e.stopPropagation(); openBuilder(w); }} style={{ fontFamily: BRAND.sans, fontSize: 13, fontWeight: 700, color: TRAIN.deep, background: "transparent", border: "none", cursor: "pointer", minHeight: 44, padding: "0 6px" }}>Edit</button>}
                last={i === weekWorkouts.length - 1 && myWorkouts.length === 0} />
            ))}
            {myWorkouts.map((w, i) => (
              <Row key={`tpl-${w.id}`} title={w.name} sub={`Saved template · ${exerciseCountOf(w)} exercises`}
                onClick={() => openBuilder({ ...w, origin: "self" })} last={i === myWorkouts.length - 1} />
            ))}
          </div>
        )}
      </div>
    );
  }

  const back = (to) => <div><BackButton onClick={() => setScreen(to)} /></div>;

  // ---------- questions ----------
  if (screen === "questions") {
    return (
      <div style={{ display: "grid", gap: 18 }}>
        {back("home")}
        <StepBar step={1} />
        <div>
          <div style={{ ...trainTitle, fontSize: 28 }}>A few questions</div>
          <div style={{ color: TRAIN.muted, fontSize: 14.5, lineHeight: 1.55, marginTop: 6 }}>So we match you to a program designed by Coach Denis.</div>
        </div>
        <div style={{ display: "grid", gap: 10 }}>
          <div style={{ ...trainTitle, fontSize: 21, lineHeight: 1.25 }}>How many days can you genuinely hit the gym?</div>
          <div style={{ color: TRAIN.muted, fontSize: 14, lineHeight: 1.55 }}>Be honest with yourself. The best program is the one you will actually show up for, week after week.</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 8 }}>
            {[3, 4, 5, 6].map((d) => {
              const active = answers.days === d;
              return (
                <button key={d} type="button" aria-pressed={active} onClick={() => setAnswer({ days: d })} style={{
                  fontFamily: BRAND.sans, padding: "14px 0 11px", borderRadius: 18, cursor: "pointer",
                  background: active ? "color-mix(in srgb, var(--accent) 12%, var(--card))" : TRAIN.surface,
                  border: `1.5px solid ${active ? TRAIN.deep : TRAIN.hairline}`, color: TRAIN.ink,
                }}>
                  <span style={{ display: "block", fontFamily: BRAND.display, fontSize: 26, fontWeight: 700 }}>{d}</span>
                  <span style={{ display: "block", fontSize: 11.5, color: TRAIN.muted, marginTop: 1 }}>days</span>
                </button>
              );
            })}
          </div>
        </div>
        <QuestionGroup label="I am">
          {GENDERS.map((g) => <Chip key={g} selected={answers.gender === g} onClick={() => setAnswer({ gender: g })}>{g}</Chip>)}
        </QuestionGroup>
        <QuestionGroup label="My age">
          {AGE_BANDS.map((a) => <Chip key={a} selected={answers.ageBand === a} onClick={() => setAnswer({ ageBand: a })}>{a}</Chip>)}
        </QuestionGroup>
        <QuestionGroup label="Your goals, choose as many as you want">
          {GOALS.map((g) => <Chip key={g} selected={(answers.goals?.length ? answers.goals : [answers.goal]).includes(g)} onClick={() => toggleGoal(g)}>{g}</Chip>)}
        </QuestionGroup>
        <QuestionGroup label="Your level">
          {LEVELS.map((l) => <Chip key={l} selected={answers.level === l} onClick={() => setAnswer({ level: l })}>{l}</Chip>)}
        </QuestionGroup>
        <QuestionGroup label="Equipment">
          {EQUIPMENT.map((e) => <Chip key={e} selected={answers.equipment === e} onClick={() => setAnswer({ equipment: e })}>{e}</Chip>)}
        </QuestionGroup>
        <QuestionGroup label="Session length">
          {LENGTHS.map((l) => <Chip key={l} selected={answers.sessionLength === l} onClick={() => setAnswer({ sessionLength: l })}>{l}</Chip>)}
        </QuestionGroup>
        <QuestionGroup label="Anything to work around?">
          {INJURIES.map((i) => <Chip key={i} selected={(answers.injuries || []).includes(i)} onClick={() => toggleInjury(i)}>{i}</Chip>)}
        </QuestionGroup>
        <div style={{ color: TRAIN.muted, fontSize: 13, lineHeight: 1.55 }}>Your answers shape the program, including glute-led, strength-led and 40+ functional design. Coach Denis sees your answers.</div>
        {error && <div role="alert" style={{ color: BRAND.red, fontSize: 13.5, lineHeight: 1.55 }}>{error}</div>}
        <div><TrainPrimary onClick={findProgram}>Find my program</TrainPrimary></div>
      </div>
    );
  }

  // ---------- recommended ----------
  if (screen === "recommended" && template) {
    const week = template.build(answers);
    const byDay = Object.fromEntries(week.map((w) => [w.dayOfWeek, w]));
    return (
      <div style={{ display: "grid", gap: 16 }}>
        {back("questions")}
        <StepBar step={2} />
        <div>
          <div style={trainLabel}>Recommended for you</div>
          <div style={{ ...trainTitle, fontSize: 28, marginTop: 6 }}>{template.name}</div>
          <div style={{ color: TRAIN.muted, fontSize: 14, marginTop: 5 }}>{template.category === "athletic" ? "Forge Method · " : ""}Designed by Coach Denis · 8 weeks</div>
        </div>
        <div style={{ ...trainCard, padding: "14px 16px" }}>
          <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 9 }}>Why this fits you</div>
          {whyTemplateFits(template, answers).map((line) => (
            <div key={line} style={{ display: "flex", gap: 9, fontSize: 14, lineHeight: 1.5, padding: "3px 0" }}>
              <span style={{ color: TRAIN.deep, fontWeight: 800 }}>·</span><span>{line}</span>
            </div>
          ))}
        </div>
        <div>
          <div style={{ ...trainLabel, marginBottom: 8 }}>Your week</div>
          <div style={{ ...trainCard, padding: "4px 16px" }}>
            {[1, 2, 3, 4, 5, 6, 7].map((dow, i) => {
              const w = byDay[dow];
              return <Row key={dow} title={w ? w.name : "Rest"} sub={w ? `${exerciseCountOf(w)} exercises` : "Walk, mobility, recover"}
                right={<span style={{ ...trainLabel, flexShrink: 0 }}>{DOW_LABEL[dow - 1]}</span>} last={i === 6} />;
            })}
          </div>
        </div>
        <div style={{ ...trainCard, padding: "4px 16px" }}>
          <Row title="Explore more workouts" sub="Gym, home, athletic, glute and functional programs" onClick={() => setScreen("explore")} last />
        </div>
        <div><TrainPrimary onClick={() => setScreen("start")}>Continue</TrainPrimary></div>
      </div>
    );
  }

  // ---------- explore ----------
  if (screen === "explore") {
    const list = SELF_GUIDED_TEMPLATES.filter((t) => filter === "All" || t.category === filter.toLowerCase() || (filter === "Glute" && /glute/i.test(t.goal)));
    return (
      <div style={{ display: "grid", gap: 16 }}>
        {back(template ? "recommended" : "home")}
        <div>
          <div style={{ ...trainTitle, fontSize: 28 }}>Explore workouts</div>
          <div style={{ color: TRAIN.muted, fontSize: 14.5, lineHeight: 1.55, marginTop: 6 }}>Programs designed by Coach Denis, by goal and age. Use one as designed, or edit your copy.</div>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {["All", "Gym", "Home", "Athletic", "Functional", "Glute"].map((f) => <Chip key={f} selected={filter === f} onClick={() => setFilter(f)}>{f}</Chip>)}
        </div>
        <div style={{ display: "grid", gap: 10 }}>
          {list.map((t) => (
            <button key={t.id} type="button" onClick={() => { setTemplate(t); setScreen("start"); }} style={{ ...trainCard, fontFamily: BRAND.sans, textAlign: "left", cursor: "pointer", color: TRAIN.ink, display: "flex", gap: 13, alignItems: "center", padding: 14 }}>
              <span style={{ width: 54, height: 54, borderRadius: 16, flexShrink: 0, display: "grid", placeItems: "center", background: "color-mix(in srgb, var(--accent) 12%, var(--card))", color: TRAIN.deep }}>
                <span style={{ textAlign: "center" }}>
                  <span style={{ display: "block", fontFamily: BRAND.display, fontWeight: 700, fontSize: t.category === "gym" ? 20 : 11, letterSpacing: t.category === "gym" ? 0 : "0.06em" }}>{t.category === "home" ? "HOME" : t.category === "athletic" ? "FORGE" : t.category === "functional" ? "40+" : t.days}</span>
                  <span style={{ display: "block", fontSize: 10.5, color: TRAIN.muted }}>{t.category === "home" ? "zero kit" : t.category === "athletic" ? "method" : t.category === "functional" ? "functional" : "days"}</span>
                </span>
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontWeight: 700, fontSize: 15.5 }}>{t.name}</span>
                <span style={{ display: "block", fontSize: 12.5, color: TRAIN.muted, marginTop: 2 }}>{t.days} days · {t.level} · {t.equipment} · {t.duration}</span>
                <span style={{ display: "block", fontSize: 12.5, color: TRAIN.muted, marginTop: 2, lineHeight: 1.45 }}>{t.description}</span>
              </span>
              <span style={{ color: TRAIN.faint, fontSize: 18 }}>›</span>
            </button>
          ))}
        </div>
        <div style={{ color: TRAIN.muted, fontSize: 13, lineHeight: 1.55 }}>Editing makes your copy. Coach Denis originals stay clean for everyone.</div>
      </div>
    );
  }

  // ---------- start your way ----------
  if (screen === "start" && template) {
    return (
      <div style={{ display: "grid", gap: 16 }}>
        {back("recommended")}
        <StepBar step={3} />
        <div>
          <div style={{ ...trainTitle, fontSize: 28 }}>Start your way</div>
          <div style={{ color: TRAIN.muted, fontSize: 14.5, marginTop: 6 }}>{template.name} · Designed by Coach Denis · 8 weeks</div>
        </div>
        <div style={{ ...trainCard, padding: "4px 16px 14px" }}>
          <Row title="Use this program" sub="Start Monday, exactly as designed" onClick={() => applyTemplate(template)} />
          <Row title="Edit this program" sub="Swap exercises, change days or sets. Your copy, your rules" onClick={() => applyTemplate(template, true)} />
          <Row title="Create my own" sub="Blank program, from scratch" onClick={() => openBuilder(null)} last />
        </div>
        <div style={{ color: TRAIN.muted, fontSize: 13, lineHeight: 1.55 }}>Editing makes your copy. The original template stays clean, and Coach Denis can see everything you build and log.</div>
      </div>
    );
  }

  // ---------- edit program copy ----------
  if (screen === "editProgram" && draftMeta.programEdit) {
    const week1 = draftMeta.programEdit.weeks[0];
    return (
      <div style={{ display: "grid", gap: 16 }}>
        {back("home")}
        <div>
          <div style={{ ...trainTitle, fontSize: 26 }}>Edit your copy</div>
          <div style={{ color: TRAIN.muted, fontSize: 14.5, marginTop: 6, lineHeight: 1.55 }}>Changes apply to every week of your copy. The original stays clean.</div>
        </div>
        <div style={{ ...trainCard, padding: "4px 16px" }}>
          {(week1?.workouts || []).map((w, i) => (
            <Row key={w.id} title={w.name} sub={`${DOW_LABEL[(w.dayOfWeek || 1) - 1]} · ${exerciseCountOf(w)} exercises`}
              onClick={() => openBuilder(w, { programEdit: draftMeta.programEdit })} last={i === week1.workouts.length - 1} />
          ))}
        </div>
        <div><TrainPrimary onClick={() => setScreen("home")}>Done</TrainPrimary></div>
      </div>
    );
  }

  // ---------- exercise picker ----------
  if (screen === "picker" && draft) {
    return (
      <ExercisePicker
        customNames={(client?.profile?.selfGuided?.myExercises || [])}
        onBack={() => setScreen("builder")}
        onPick={(name) => {
          const blocks = draft.blocks.map((b, i) => (i === pickerFor ? { ...b, exercises: [...b.exercises, { ...newExercise(name), videoUrl: catalogueVideoFor(name), sets: [1, 2, 3].map(() => ({ id: uid(), targetReps: "10", targetLoad: "", targetRpe: "" })) }] } : b));
          setDraft({ ...draft, blocks });
          setScreen("builder");
        }}
        onCreateOwn={(name) => {
          const profile = client.profile || {};
          const mine = [...new Set([...(profile.selfGuided?.myExercises || []), name])];
          onSaveProfile?.({ ...profile, selfGuided: { ...(profile.selfGuided || {}), myExercises: mine } });
        }}
      />
    );
  }

  // ---------- builder ----------
  if (screen === "builder" && draft) {
    const patchBlock = (bi, patch) => setDraft({ ...draft, blocks: draft.blocks.map((b, i) => (i === bi ? { ...b, ...patch } : b)) });
    const patchEx = (bi, ei, patch) => patchBlock(bi, { exercises: draft.blocks[bi].exercises.map((e, i) => (i === ei ? { ...e, ...patch } : e)) });
    return (
      <div style={{ display: "grid", gap: 16 }}>
        {back(draftMeta.programEdit ? "editProgram" : "home")}
        <div style={{ ...trainTitle, fontSize: 26 }}>{draft.name ? "Edit workout" : "Create your workout"}</div>
        <TrainField label="Workout name" value={draft.name} onChange={(v) => setDraft({ ...draft, name: v })} />
        <div style={{ display: "grid", gap: 9 }}>
          <div style={trainLabel}>Day</div>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {DOW_LABEL.map((d, i) => <Chip key={d} selected={draft.dayOfWeek === i + 1} onClick={() => setDraft({ ...draft, dayOfWeek: i + 1 })}>{d}</Chip>)}
          </div>
        </div>
        {!draftMeta.programEdit && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <Chip selected={draftMeta.repeat} onClick={() => setDraftMeta({ ...draftMeta, repeat: !draftMeta.repeat })}>Repeat weekly</Chip>
            <Chip selected={draftMeta.saveTemplate} onClick={() => setDraftMeta({ ...draftMeta, saveTemplate: !draftMeta.saveTemplate })}>Save as template</Chip>
          </div>
        )}
        {draft.blocks.map((block, bi) => (
          <div key={block.id} style={{ ...trainCard, padding: "12px 16px 14px", outline: block.type === "superset" ? `1.5px solid ${TRAIN.deep}` : "none" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <div style={{ fontWeight: 700, fontSize: 15 }}>{block.type === "superset" ? "Superset · Main" : block.name || "Main"}</div>
              {block.type === "superset" && (
                <button type="button" onClick={() => setDraft({ ...draft, blocks: draft.blocks.filter((_, i) => i !== bi) })} style={{ fontFamily: BRAND.sans, fontSize: 12.5, fontWeight: 700, color: TRAIN.muted, background: "transparent", border: "none", cursor: "pointer", minHeight: 44 }}>Remove</button>
              )}
            </div>
            {block.exercises.map((ex, ei) => (
              <div key={ex.id} style={{ borderTop: `1px solid ${TRAIN.hairline}`, padding: "11px 0" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 14.5, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{ex.name}</div>
                    <div style={{ fontSize: 12, color: TRAIN.muted }}>{EXERCISE_TAXONOMY[ex.name]?.muscleGroup || "Your exercise"}</div>
                  </div>
                  <button type="button" aria-label={`Remove ${ex.name}`} onClick={() => patchBlock(bi, { exercises: block.exercises.filter((_, i) => i !== ei) })} style={{ fontFamily: BRAND.sans, fontSize: 12.5, fontWeight: 700, color: TRAIN.muted, background: "transparent", border: "none", cursor: "pointer", minHeight: 44 }}>Remove</button>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8, marginTop: 9 }}>
                  <label><div style={{ ...trainLabel, marginBottom: 5 }}>Sets</div>
                    <input inputMode="numeric" aria-label="Sets" value={ex.sets.length} onChange={(e) => {
                      const n = Math.max(1, Math.min(8, parseInt(e.target.value, 10) || 1));
                      const sets = Array.from({ length: n }, (_, i) => ex.sets[i] || { id: uid(), targetReps: ex.sets[0]?.targetReps || "10", targetLoad: "", targetRpe: "" });
                      patchEx(bi, ei, { sets });
                    }} style={inputStyle({ padding: "9px 11px" })} /></label>
                  <label><div style={{ ...trainLabel, marginBottom: 5 }}>Reps</div>
                    <input aria-label="Reps" value={ex.sets[0]?.targetReps || ""} onChange={(e) => patchEx(bi, ei, { sets: ex.sets.map((s) => ({ ...s, targetReps: e.target.value })) })} style={inputStyle({ padding: "9px 11px" })} /></label>
                  <label><div style={{ ...trainLabel, marginBottom: 5 }}>Rest</div>
                    <input aria-label="Rest" value={ex.rest || ""} placeholder="60s" onChange={(e) => patchEx(bi, ei, { rest: e.target.value })} style={inputStyle({ padding: "9px 11px" })} /></label>
                </div>
              </div>
            ))}
            <button type="button" onClick={() => { setPickerFor(bi); setScreen("picker"); }} style={{ fontFamily: BRAND.sans, marginTop: 10, fontSize: 13.5, fontWeight: 700, color: TRAIN.deep, background: "transparent", border: "none", cursor: "pointer", minHeight: 44, padding: 0 }}>+ Add exercise</button>
          </div>
        ))}
        <div>
          <TrainGhost onClick={() => setDraft({ ...draft, blocks: [...draft.blocks, { ...newBlock("superset", "Main"), exercises: [] }] })}>Add superset</TrainGhost>
        </div>
        {error && <div role="alert" style={{ color: BRAND.red, fontSize: 13.5, lineHeight: 1.55 }}>{error}</div>}
        <div><TrainPrimary onClick={saveDraft}>Save workout</TrainPrimary></div>
      </div>
    );
  }

  return null;
}

function ExercisePicker({ customNames = [], onBack, onPick, onCreateOwn }) {
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState("All");
  // Same merged library as everywhere else: full catalogue with demo
  // videos plus the client's own exercises, no duplicates.
  const all = useMemo(
    () => mergeExerciseLibrary((customNames || []).map((name) => ({ name }))),
    [customNames],
  );
  const results = searchExerciseRows(all, {
    query, muscleGroup: muscle === "All" ? null : muscle,
  }).slice(0, 60);
  const exact = all.some((r) => r.name.toLowerCase() === query.trim().toLowerCase());
  return (
    <div style={{ display: "grid", gap: 14 }}>
      <div><BackButton onClick={onBack} /></div>
      <div style={{ ...trainTitle, fontSize: 26 }}>Add exercise</div>
      <input className="liquid-search" aria-label="Search exercises" placeholder={`Search ${all.length} exercises`} value={query} onChange={(e) => setQuery(e.target.value)} style={inputStyle()} />
      <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 2 }}>
        {["All", ...MUSCLE_GROUPS].map((m) => <Chip key={m} selected={muscle === m} onClick={() => setMuscle(m)}>{m}</Chip>)}
      </div>
      <div style={{ ...trainCard, padding: "4px 16px" }}>
        {results.map((r, i) => {
          const t = getVideoThumb(r.videoUrl);
          return (
            <Row key={r.id} title={r.name}
              sub={[r.muscleGroup, r.isForgeMethod ? "Forge Method" : null, r.isCustom && !r.isCatalogue ? "Your exercise" : null].filter(Boolean).join(" · ")}
              right={t ? <img src={t.thumb} alt="" loading="lazy" style={{ width: 44, height: 44, objectFit: "cover", borderRadius: 10, flexShrink: 0 }} /> : null}
              onClick={() => onPick(r.name)} last={i === results.length - 1 && !(query.trim() && !exact)} />
          );
        })}
        {query.trim() && !exact && (
          <Row title={`Create “${query.trim()}”`} sub="Your own exercise, saved for next time" last
            onClick={() => { onCreateOwn(query.trim()); onPick(query.trim()); }} />
        )}
        {results.length === 0 && !query.trim() && <Row title="No exercises here" sub="Try another muscle group" last />}
      </div>
    </div>
  );
}
