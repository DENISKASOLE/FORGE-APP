import { EXERCISE_TAXONOMY } from "../features/train/exerciseTaxonomy.js";
import { findLibraryExercise, normalizeExerciseName, applyDeadVideoOverride, catalogueVideoFor } from "./exerciseVideos.js";

// Resolves muscle-group/movement-pattern/cues/video for an exercise by
// NAME only, so this works for exercises inside any program (old or
// new) without touching stored program/session JSON. Names match
// normalized, so "SLED PULL" in a program finds "Sled Pull" in the
// catalogue. Precedence field by field: the coach's saved exercise
// wins where he filled it in, then a DB taxonomy row, then the
// bundled catalogue, which fills every blank (including the demo
// video for exercises he saved without one). Known-dead custom
// links are replaced (see DEAD_CUSTOM_VIDEO_OVERRIDES).
const taxonomyByKey = new Map(
  Object.entries(EXERCISE_TAXONOMY).map(([name, tax]) => [normalizeExerciseName(name), tax]),
);

export function getExerciseMeta(name, { dbMetaByName = {}, customItems = [] } = {}) {
  if (!name) return null;
  const custom = findLibraryExercise(name, customItems || []);
  const db = dbMetaByName[name] || Object.entries(dbMetaByName).find(
    ([k]) => normalizeExerciseName(k) === normalizeExerciseName(name),
  )?.[1];
  const catalogue = taxonomyByKey.get(normalizeExerciseName(name));
  if (!custom && !db && !catalogue) return null;
  const pick = (field, fallbackField = field) =>
    (custom?.needsReview ? null : custom?.[field]) || db?.[fallbackField] || catalogue?.[fallbackField] || custom?.[field] || null;
  return {
    muscleGroup: pick("muscleGroup"),
    movementPattern: pick("movementPattern"),
    cues: custom?.coachingCues?.length && !custom.needsReview ? custom.coachingCues : db?.cues?.length ? db.cues : catalogue?.cues || [],
    videoUrl: applyDeadVideoOverride(name, custom?.videoUrl || db?.videoUrl || catalogue?.videoUrl || catalogueVideoFor(name)),
    needsReview: !!(custom?.needsReview ?? db?.needsReview ?? catalogue?.needsReview),
    source: custom ? "custom" : db ? "db" : "static",
  };
}
