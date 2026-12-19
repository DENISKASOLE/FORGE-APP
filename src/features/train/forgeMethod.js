// Forge Method (Denis, 2026-12-17): Forge is a method, not generic
// training. Session shape Prepare -> Primer -> Power -> Strength ->
// Athletic Circuit -> Finisher. Still lift heavy, then add what
// push/pull misses. This module is the builder's brain: the athletic
// catalogue, method templates, quality suggestions and the week
// balance check. Pure data + functions, no storage: programs stay in
// the existing program model, templates in the existing trainer
// templates, exercises Denis films live in his custom library.
import { uid } from "../../lib/uid.js";
import { isoDate } from "../../lib/dateUtils.js";
import { normalizeProgramDays } from "../../lib/programModel.js";
import { EXERCISE_TAXONOMY } from "./exerciseTaxonomy.js";

export const METHOD_SECTIONS = ["Prepare", "Primer", "Power", "Strength", "Athletic Circuit", "Finisher"];
export const QUALITIES = ["Power", "Speed", "Strength", "Engine", "Mobility", "Resilience", "Rotation"];

// Must-have athletic exercises, each with a verified demo video
// (no Shorts, max 2:00) from the catalogue taxonomy. Denis's own
// saved video for the same name still wins in the merged library.
// avoid: injury areas (profile injuryAreas wording) that hide the
// exercise from suggestions. equipment: what the client needs.
const ex = (name, quality, muscleGroup, equipment, level, sets, reps, rest, cue, avoid = []) =>
  ({ name, quality, muscleGroup, equipment, level, sets, reps, rest, cue, avoid, videoUrl: EXERCISE_TAXONOMY[name]?.videoUrl || "" });

export const ATHLETIC_CATALOGUE = [
  // Power
  ex("Trap Bar Jump", "Power", "Legs", "Trap bar", "Intermediate", 4, "3", "90s", "Jump fast, land soft and quiet, reset every rep.", ["knee", "ankle"]),
  ex("Box Jump", "Power", "Legs", "Box", "Intermediate", 4, "3", "90s", "Jump up, step down. Never jump down.", ["knee", "ankle"]),
  ex("Countermovement Jump", "Power", "Legs", "Bodyweight", "All levels", 4, "3", "60s", "Dip fast, jump tall, land soft.", ["knee", "ankle"]),
  ex("Medicine Ball Rotational Throw", "Power", "Core", "Medicine ball", "All levels", 3, "4 / side", "60s", "Turn the hips first, throw through the wall.", ["lower back"]),
  ex("Medicine Ball Slam", "Power", "Full body", "Medicine ball", "All levels", 3, "5", "60s", "Reach tall, slam hard, pick it up with a flat back.", ["shoulder", "lower back"]),
  ex("Kettlebell Swing", "Power", "Glutes", "Kettlebell", "Intermediate", 4, "8", "60s", "Hinge and snap the hips. The arms are ropes.", ["lower back"]),
  // Speed / reactive
  ex("Reactive Drop-Catch Dumbbell Row", "Speed", "Back", "Dumbbell", "Intermediate", 3, "5 / side", "60s", "Drop it, catch it fast, row. React, do not think.", ["shoulder"]),
  ex("Pogo Hops", "Speed", "Calves", "Bodyweight", "All levels", 3, "20s", "60s", "Stiff ankles, short ground contact, bounce quiet.", ["ankle", "knee"]),
  ex("Lateral Bounds", "Speed", "Legs", "Bodyweight", "Intermediate", 3, "4 / side", "60s", "Push sideways, land on one leg and stick it.", ["knee", "ankle", "hip"]),
  ex("Single-Leg Hop and Stick", "Speed", "Legs", "Bodyweight", "Intermediate", 3, "3 / side", "60s", "Hop, land, freeze for 2 seconds. Own the landing.", ["knee", "ankle"]),
  // Rotation / core
  ex("Iso Trunk Rotation", "Rotation", "Core", "Cable", "All levels", 3, "20s / side", "45s", "Ribs over pelvis. Resist the turn, breathe behind the brace.", []),
  ex("Cable Rotation with Adductor Squeeze", "Rotation", "Core", "Cable", "Intermediate", 3, "8 / side", "45s", "Squeeze the block, rotate from the ribs, hips quiet.", ["lower back"]),
  ex("Half-Kneeling Cable Chop", "Rotation", "Core", "Cable", "All levels", 3, "8 / side", "45s", "Tall half-kneeling, chop across, glute squeezed.", []),
  ex("Pallof Press", "Rotation", "Core", "Cable", "All levels", 3, "10 / side", "45s", "Press out, do not let the cable turn you.", []),
  ex("Lateral Bear Crawl with Kettlebell Drag", "Rotation", "Full body", "Kettlebell", "Intermediate", 3, "30s", "60s", "Hips low and level, drag the bell across, no rocking.", ["shoulder", "lower back"]),
  // Stretched-position strength / mobility
  ex("Iso Bench Press Hold", "Strength", "Chest", "Barbell", "Intermediate", 3, "20s", "90s", "Hold just above the chest. Own the stretched position.", ["shoulder"]),
  ex("Deficit Push-Up", "Strength", "Chest", "Bodyweight", "Intermediate", 3, "8", "60s", "Chest below the hands, full stretch, press tall.", ["shoulder"]),
  ex("Deep Split Squat", "Mobility", "Legs", "Bodyweight", "All levels", 3, "6 / side", "60s", "Knee travels forward, heel down if you can, own the bottom.", ["knee"]),
  ex("Slow Eccentric Romanian Deadlift", "Strength", "Hamstrings", "Barbell", "Intermediate", 3, "6", "90s", "Three seconds down, feel the stretch, stand tall.", ["lower back"]),
  // Shoulder resilience
  ex("Face Pull", "Resilience", "Shoulders", "Cable", "All levels", 3, "12", "45s", "Pull to the forehead, elbows high, thumbs to ears.", []),
  ex("Half-Kneeling Lat Pulldown to Press", "Resilience", "Back", "Cable", "Intermediate", 3, "8 / side", "60s", "Pull down, then press up. Shoulder blade moves, ribs down.", ["shoulder"]),
  ex("Bottoms-Up Kettlebell Press", "Resilience", "Shoulders", "Kettlebell", "Intermediate", 3, "6 / side", "60s", "Grip hard, wrist straight, press slow.", ["shoulder"]),
  ex("Scapular Pull-Up", "Resilience", "Back", "Pull-up bar", "All levels", 3, "6", "60s", "Straight elbows, pull the shoulder blades down and together.", ["shoulder"]),
  ex("Band Pull-Apart", "Resilience", "Shoulders", "Band", "All levels", 2, "12", "30s", "Straight arms, pull to the chest, control the return.", []),
  // Athletic strength
  ex("Trap Bar Deadlift", "Strength", "Legs", "Trap bar", "All levels", 4, "5", "2 min", "Push the floor away, stand tall, lats on.", ["lower back"]),
  ex("Zercher Squat", "Strength", "Legs", "Barbell", "Advanced", 3, "5", "2 min", "Bar in the elbows, brace hard, squat between the knees.", ["lower back", "knee"]),
  ex("Single-Leg Romanian Deadlift", "Strength", "Glutes", "Dumbbell", "All levels", 3, "8 / side", "60s", "Hips square, reach the back heel to the wall.", ["lower back"]),
  ex("Lateral Lunge", "Mobility", "Legs", "Bodyweight", "All levels", 3, "6 / side", "60s", "Sit into one hip, other leg straight, chest tall.", ["knee", "hip"]),
  ex("Sled Push", "Engine", "Legs", "Sled", "All levels", 4, "20 m", "90s", "Lean in, drive the floor back, short fast steps.", ["knee"]),
  ex("Sled Drag", "Engine", "Legs", "Sled", "All levels", 4, "20 m", "90s", "Walk backwards tall, knees track over toes.", []),
  ex("Farmer Carry", "Resilience", "Full body", "Dumbbell", "All levels", 3, "40 m", "60s", "Tall, ribs down, crush the handles, walk slow.", []),
  ex("Suitcase Carry", "Resilience", "Core", "Dumbbell", "All levels", 3, "30s / side", "45s", "Do not lean away from the weight. Walk like nothing is there.", []),
  // Engine
  ex("Assault Bike Intervals", "Engine", "Full body", "Assault bike", "All levels", 6, "20s hard", "40s", "Hard means hard. Recover fully between rounds.", []),
  ex("Rower Intervals", "Engine", "Full body", "Rower", "All levels", 6, "250 m", "60s", "Legs, hips, arms. Same pace every round.", ["lower back"]),
  ex("Battle Ropes", "Engine", "Shoulders", "Battle ropes", "All levels", 4, "20s", "40s", "Athletic stance, fast small waves, breathe.", ["shoulder"]),
];

export function catalogueByQuality(quality) {
  return ATHLETIC_CATALOGUE.filter((c) => c.quality === quality);
}
export function catalogueEntry(name) {
  const n = String(name || "").trim().toLowerCase();
  return ATHLETIC_CATALOGUE.find((c) => c.name.toLowerCase() === n) || null;
}

// Quality of any exercise name, catalogue first, then conservative
// name patterns so the balance check reads the coach's own library
// exercises too. Unknown stays null, never guessed into a quality.
const QUALITY_PATTERNS = [
  ["Power", /\b(jump|throw|slam|swing|clean|snatch|plyo)\b/i],
  ["Speed", /\b(sprint|pogo|bound|hop|agility|ladder|drop[- ]catch|reactive)\b/i],
  ["Engine", /\b(bike|rower|erg|sled|battle rope|burpee|run|carry)\b/i],
  ["Rotation", /\b(rotation|rotational|chop|pallof|twist|bear crawl)\b/i],
  ["Mobility", /\b(stretch|mobility|deep split|lateral lunge|open book)\b/i],
  ["Resilience", /\b(face pull|pull[- ]apart|scap|bottoms[- ]up|external rotation|hang)\b/i],
  ["Strength", /\b(press|squat|deadlift|row|pulldown|pull[- ]up|curl|extension|raise|fly|dip|lunge|rdl|romanian)\b/i],
];
export function qualityOfExercise(name) {
  const hit = catalogueEntry(name);
  if (hit) return hit.quality;
  const text = String(name || "");
  for (const [q, re] of QUALITY_PATTERNS) if (re.test(text)) return q;
  return null;
}

// Suggestions for one quality, filtered by what we know about the
// client: injury areas hide risky work, equipment list (when the
// coach sets one) hides what the client does not have. No data
// means no filtering, never invented constraints.
export function suggestionsFor(quality, { injuryAreas = [], equipment = null, excludeNames = [] } = {}) {
  const injuries = (injuryAreas || []).map((a) => String(a).toLowerCase());
  const excluded = new Set(excludeNames.map((n) => String(n).toLowerCase()));
  return catalogueByQuality(quality).filter((c) => {
    if (excluded.has(c.name.toLowerCase())) return false;
    if (c.avoid.some((a) => injuries.includes(a))) return false;
    if (Array.isArray(equipment) && equipment.length && c.equipment !== "Bodyweight"
      && !equipment.some((e) => String(e).toLowerCase() === c.equipment.toLowerCase())) return false;
    return true;
  });
}

// ---------- Week balance check: warns, never blocks ----------
export function weekBalance(week) {
  const counts = Object.fromEntries(QUALITIES.map((q) => [q, 0]));
  let exercises = 0;
  let singleLeg = 0;
  for (const wo of week?.workouts || []) {
    for (const b of wo.blocks || []) {
      for (const e of b.exercises || []) {
        if (!e.name?.trim()) continue;
        exercises += 1;
        const q = qualityOfExercise(e.name);
        if (q) counts[q] += 1;
        if (/single[- ]leg|split squat|lateral lunge|step[- ]up|one[- ]arm/i.test(e.name)) singleLeg += 1;
      }
    }
  }
  const covered = QUALITIES.filter((q) => counts[q] > 0);
  const warnings = [];
  if (exercises > 0) {
    if (!counts.Power) warnings.push("No power work this week");
    if (!counts.Rotation) warnings.push("No rotation this week");
    if (!singleLeg) warnings.push("No single-leg work this week");
    if (!counts.Engine) warnings.push("No conditioning this week");
    if (!counts.Resilience) warnings.push("No shoulder resilience this week");
  }
  return { counts, covered, warnings, exercises, singleLeg };
}

// ---------- Method templates -> real programs ----------
function setsOf(entry, count = entry.sets, reps = entry.reps) {
  return Array.from({ length: count }, () => ({ id: uid(), targetReps: String(reps), targetLoad: "", targetRpe: "" }));
}
export function exerciseFromCatalogue(entry, videoUrl = "") {
  return {
    id: uid(), name: entry.name, loadType: entry.equipment === "Bodyweight" ? "BW" : "kg",
    tempo: "", rest: entry.rest, note: entry.cue, videoUrl: videoUrl || entry.videoUrl || "",
    quality: entry.quality, sets: setsOf(entry),
  };
}
function namedExercise(name, sets, reps, rest, note) {
  return { id: uid(), name, loadType: "kg", tempo: "", rest, note, videoUrl: "", quality: qualityOfExercise(name), sets: Array.from({ length: sets }, () => ({ id: uid(), targetReps: String(reps), targetLoad: "", targetRpe: "" })) };
}
function cat(name) { return exerciseFromCatalogue(catalogueEntry(name)); }
function block(name, exercises, type = "straight", rounds = 1) {
  return { id: uid(), type, name, rounds, exercises };
}
function session(name, dayOfWeek, sections, keepEmpty = false) {
  return { id: uid(), name, note: "", dayOfWeek, blocks: keepEmpty ? sections : sections.filter((s) => s.exercises.length) };
}

// 8-week wave: build, build, push, deload, build, push, peak, test.
export const PROGRESSION_WAVE = [
  { label: "Build", focus: "Learn the movements, leave 3 reps in reserve", targetRpe: "7" },
  { label: "Build", focus: "Add a little load where week 1 felt easy", targetRpe: "7" },
  { label: "Push", focus: "Heaviest week of the first wave", targetRpe: "8" },
  { label: "Deload", focus: "Half the sets, same movements, recover", targetRpe: "6" },
  { label: "Build", focus: "Beat week 2 loads with clean reps", targetRpe: "7" },
  { label: "Push", focus: "Heavier again, speed stays fast on power work", targetRpe: "8" },
  { label: "Peak", focus: "Best loads of the block, full rest between sets", targetRpe: "9" },
  { label: "Test", focus: "Test week. Jump, main lifts and engine, then we plan the next block", targetRpe: "9" },
];

function upperAthletic(day) {
  return session("Upper Athletic", day, [
    block("Prepare", [cat("Scapular Pull-Up"), cat("Band Pull-Apart")]),
    block("Primer", [cat("Medicine Ball Rotational Throw")]),
    block("Power", [cat("Reactive Drop-Catch Dumbbell Row")]),
    block("Strength", [namedExercise("Barbell Bench Press", 4, "5", "2 min", "Feet planted, shoulder blades into the bench, press up and back."), namedExercise("Chest-Supported Row", 3, "8", "90s", "Reach long at the bottom, row to the lower ribs.")]),
    block("Athletic Circuit", [cat("Half-Kneeling Lat Pulldown to Press"), cat("Cable Rotation with Adductor Squeeze"), cat("Suitcase Carry")], "circuit", 2),
    block("Finisher", [cat("Face Pull")]),
  ]);
}
function lowerAthletic(day) {
  return session("Lower Athletic", day, [
    block("Prepare", [cat("Deep Split Squat"), cat("Lateral Lunge")]),
    block("Primer", [cat("Pogo Hops")]),
    block("Power", [cat("Trap Bar Jump")]),
    block("Strength", [cat("Trap Bar Deadlift"), cat("Single-Leg Romanian Deadlift")]),
    block("Athletic Circuit", [cat("Lateral Bounds"), cat("Sled Push"), cat("Farmer Carry")], "circuit", 2),
    block("Finisher", [cat("Assault Bike Intervals")]),
  ]);
}
function fullBodyAthletic(day, name = "Full Body Athletic") {
  return session(name, day, [
    block("Prepare", [cat("Deep Split Squat"), cat("Band Pull-Apart")]),
    block("Primer", [cat("Countermovement Jump")]),
    block("Power", [cat("Medicine Ball Slam")]),
    block("Strength", [cat("Trap Bar Deadlift"), namedExercise("Barbell Bench Press", 3, "6", "2 min", "Strong and controlled, leave 2 reps in reserve.")]),
    block("Athletic Circuit", [cat("Half-Kneeling Cable Chop"), cat("Single-Leg Romanian Deadlift"), cat("Sled Drag")], "circuit", 2),
    block("Finisher", [cat("Battle Ropes")]),
  ]);
}
function rehabSession(day) {
  return session("Rehab / Problem Track", day, [
    block("Prepare", [cat("Pallof Press"), cat("Band Pull-Apart")]),
    block("Strength", [cat("Deep Split Squat"), cat("Single-Leg Romanian Deadlift"), cat("Face Pull")]),
    block("Athletic Circuit", [cat("Suitcase Carry"), cat("Sled Drag")], "circuit", 2),
    block("Finisher", [cat("Half-Kneeling Cable Chop")]),
  ]);
}

export const METHOD_TEMPLATES = [
  { id: "athletic-foundation", name: "Athletic Foundation", meta: "3 day", goal: "General Fitness", build: () => [upperAthletic(1), lowerAthletic(3), fullBodyAthletic(5)] },
  { id: "performance", name: "Performance", meta: "4 day", goal: "Strength", build: () => [upperAthletic(1), lowerAthletic(2), upperAthletic(4), fullBodyAthletic(5, "Full Body Power")] },
  { id: "busy-athletic-40", name: "Busy Athletic 40+", meta: "2 day", goal: "General Fitness", build: () => [fullBodyAthletic(2, "Full Body A"), fullBodyAthletic(5, "Full Body B")] },
  { id: "rehab-track", name: "Rehab / Problem track", meta: "2 day, gentle", goal: "Rehab", build: () => [rehabSession(2), rehabSession(5)] },
];

// A method template becomes a full 8-week program in the existing
// model: same sessions each week, wave labels/focus/RPE per week,
// deload week 4 with sets halved. Coach edits freely after.
export function programFromMethodTemplate(template, clientName = "") {
  const first = String(clientName || "").trim().split(/\s+/)[0];
  const weeks = PROGRESSION_WAVE.map((wave, i) => {
    const workouts = template.build();
    if (wave.label === "Deload") {
      for (const wo of workouts) for (const b of wo.blocks) for (const e of b.exercises) {
        e.sets = e.sets.slice(0, Math.max(1, Math.ceil(e.sets.length / 2)));
      }
    }
    return { id: uid(), weekNum: i + 1, label: wave.label, focus: wave.focus, targetRpe: wave.targetRpe, workouts, restDays: {} };
  });
  return normalizeProgramDays({
    version: 2, id: uid(),
    name: first ? `${first}'s Program` : template.name,
    goal: template.goal, startDate: isoDate(), methodTemplate: template.id, weeks,
  });
}

export function blankMethodProgram(clientName = "", goal = "General Fitness") {
  const first = String(clientName || "").trim().split(/\s+/)[0];
  return normalizeProgramDays({
    version: 2, id: uid(), name: first ? `${first}'s Program` : "New Program", goal,
    startDate: isoDate(),
    weeks: PROGRESSION_WAVE.map((wave, i) => ({
      id: uid(), weekNum: i + 1, label: wave.label, focus: wave.focus, targetRpe: wave.targetRpe,
      workouts: [session("Session 1", 1, METHOD_SECTIONS.map((s) => block(s, [], s === "Athletic Circuit" ? "circuit" : "straight", s === "Athletic Circuit" ? 2 : 1)), true)],
      restDays: {},
    })),
  });
}
