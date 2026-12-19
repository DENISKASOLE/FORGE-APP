import { EXERCISE_LIBRARY } from "../features/train/exerciseLibraryData.js";
import { EXERCISE_TAXONOMY } from "../features/train/exerciseTaxonomy.js";
import { ATHLETIC_CATALOGUE } from "../features/train/forgeMethod.js";
import { normalizeExerciseName, applyDeadVideoOverride, catalogueVideoFor, DEAD_CUSTOM_VIDEO_OVERRIDES, deadVideoOverrideFor } from "./exerciseVideos.js";

export { DEAD_CUSTOM_VIDEO_OVERRIDES, deadVideoOverrideFor, applyDeadVideoOverride, catalogueVideoFor };

// One merged exercise library (Denis, 2026-12-19: "make all the
// exercises that you put in there show up").
//
// Before this, three lists disagreed: the coach's saved DB exercises
// (148 on Denis's phone) were the ONLY rows in the Exercise Library
// screen and the program-builder picker, while the built-in catalogue
// (496 names + taxonomy + the 100 verified demo videos) only surfaced
// in the self-guided picker, and the 35 Forge Method exercises sat in
// a separate "Add video" section asking Denis for links.
//
// Now every surface reads the same merged rows:
//   catalogue (built-in, with demo video) + Forge Method subset
//   + the coach's own saved exercises on top.
// The coach's own entry wins field by field (his video, tags, cues,
// substitutes); the catalogue fills whatever he left blank, so an
// exercise he saved without a video still shows its demo. Names match
// normalized (case/punctuation/plurals), so "SLED PULL" in a program
// and "Sled Pull" in the catalogue are one row, never a duplicate.
// Edit/delete stay coach-only: catalogue rows carry isCustom=false.

const FORGE_METHOD_NAMES = new Set(ATHLETIC_CATALOGUE.map((c) => normalizeExerciseName(c.name)));

const catalogueByKey = new Map(
  EXERCISE_LIBRARY.map((name) => {
    const tax = EXERCISE_TAXONOMY[name] || {};
    return [normalizeExerciseName(name), {
      id: `catalogue:${normalizeExerciseName(name)}`,
      name,
      videoUrl: tax.videoUrl || "",
      muscleGroup: tax.muscleGroup || null,
      movementPattern: tax.movementPattern || null,
      coachingCues: tax.cues || [],
      needsReview: !!tax.needsReview,
      substitutes: [],
      isCustom: false,
      isCatalogue: true,
      isForgeMethod: FORGE_METHOD_NAMES.has(normalizeExerciseName(name)),
      source: "catalogue",
    }];
  }),
);

export function catalogueExercise(name) {
  return catalogueByKey.get(normalizeExerciseName(name)) || null;
}

export const CATALOGUE_COUNT = catalogueByKey.size;

// Merge the coach's saved exercises over the catalogue. Returns rows
// sorted by name: { id, name, videoUrl, muscleGroup, movementPattern,
// coachingCues, substitutes, isCustom, isCatalogue, isForgeMethod }.
export function mergeExerciseLibrary(customItems = []) {
  const rows = new Map(catalogueByKey);
  for (const item of customItems || []) {
    if (!item?.name?.trim()) continue;
    const key = normalizeExerciseName(item.name);
    const base = rows.get(key);
    if (base) {
      rows.set(key, {
        ...base,
        id: item.id || base.id,
        // Catalogue casing wins so the library reads consistently
        // even when the saved name was typed in caps.
        name: base.name,
        videoUrl: applyDeadVideoOverride(base.name, item.videoUrl || base.videoUrl),
        // Heuristic-tagged saved rows (needsReview, e.g. Air Bike as
        // "Rotation") defer to the curated catalogue tags and cues.
        muscleGroup: item.needsReview ? base.muscleGroup : item.muscleGroup || base.muscleGroup,
        movementPattern: item.needsReview ? base.movementPattern : item.movementPattern || base.movementPattern,
        coachingCues: item.needsReview ? base.coachingCues : item.coachingCues?.length ? item.coachingCues : base.coachingCues,
        needsReview: item.needsReview ?? base.needsReview,
        substitutes: item.substitutes || [],
        isCustom: true,
        source: "custom",
        customItem: item,
      });
    } else {
      rows.set(key, {
        id: item.id || `custom:${key}`,
        name: item.name.trim(),
        videoUrl: applyDeadVideoOverride(item.name, item.videoUrl || ""),
        muscleGroup: item.muscleGroup || null,
        movementPattern: item.movementPattern || null,
        coachingCues: item.coachingCues || [],
        needsReview: !!item.needsReview,
        substitutes: item.substitutes || [],
        isCustom: true,
        isCatalogue: false,
        isForgeMethod: FORGE_METHOD_NAMES.has(key),
        source: "custom",
        customItem: item,
      });
    }
  }
  return [...rows.values()].sort((a, b) => a.name.localeCompare(b.name));
}

// Search + muscle/pattern filter over merged rows. Query matches
// normalized name words, so "snatch", "SLED PULL" and "sled pulls"
// all find their exercise.
export function searchExerciseRows(rows, { query = "", muscleGroup = null, movementPattern = null } = {}) {
  const q = normalizeExerciseName(query);
  return (rows || []).filter((r) => {
    if (muscleGroup && r.muscleGroup !== muscleGroup) return false;
    if (movementPattern && r.movementPattern !== movementPattern) return false;
    if (q && !normalizeExerciseName(r.name).includes(q)) return false;
    return true;
  });
}
