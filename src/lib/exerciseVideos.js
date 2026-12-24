// Exercise video thumbnails (Denis, 2026-12-15: "I want it to load the
// video thumbnails"). One resolver for every Train card so a video
// attached anywhere - on the program exercise, in the coach's custom
// library, or in exercise meta - shows its real YouTube thumbnail.
// Thumbnails are served by YouTube's CDN: zero Supabase storage/egress.
import { EXERCISE_TAXONOMY } from "../features/train/exerciseTaxonomy.js";

// Every YouTube URL form a coach might paste: watch, youtu.be, shorts,
// embed, live, music, mobile, with or without protocol / extra params.
export function youtubeVideoId(url = "") {
  const raw = String(url || "").trim();
  if (!raw) return null;
  const m = raw.match(
    /(?:youtube(?:-nocookie)?\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/|v\/)|youtu\.be\/)([\w-]{6,})/i,
  );
  return m ? m[1] : null;
}

export function getVideoThumb(url = "") {
  const videoId = youtubeVideoId(url);
  if (!videoId) return null;
  // mqdefault (320x180) is true 16:9 with no letterbox bars and is
  // sharp at card sizes up to ~170px wide on retina (Denis, 2026-12-15:
  // thumbnails must fill their frame, no black bars). hqdefault
  // (480x360) carries baked-in black bars top/bottom, so it is only
  // the load-failure fallback; ExerciseVisual scales it to crop the
  // bars out when it is used. thumbsLarge is for the full-width
  // first-time video frame: maxresdefault (1280x720, true 16:9) when
  // the video has one, then mq, then hq.
  const mq = `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`;
  const hq = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
  const thumbs = [mq, hq];
  const thumbsLarge = [`https://img.youtube.com/vi/${videoId}/maxresdefault.jpg`, mq, hq];
  return { thumb: mq, thumbs, thumbsLarge, watchUrl: `https://www.youtube.com/watch?v=${videoId}`, videoId };
}

// Name matching that forgives how a coach typed it: case, spacing,
// punctuation, accents, "&" vs "and", and simple plurals
// ("Cable Lateral Raises" == "cable lateral raise").
export function normalizeExerciseName(name = "") {
  return String(name || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      if (w.length > 4 && w.endsWith("ies")) return `${w.slice(0, -3)}y`;
      if (w.length > 4 && /(sses|ches|shes|xes|zes)$/.test(w)) return w.slice(0, -2);
      if (w.length > 3 && w.endsWith("s") && !/(ss|us|is)$/.test(w)) return w.slice(0, -1);
      return w;
    })
    .join(" ");
}

export function findLibraryExercise(name, library = []) {
  const key = normalizeExerciseName(name);
  if (!key) return null;
  return (library || []).find((it) => it && normalizeExerciseName(it.name) === key) || null;
}

// Custom-library links Denis reported dead (2026-12-19 screenshot:
// Sled Pull "Video unavailable"). His DB row cannot be edited from
// code, so these names play the verified catalogue replacement.
// Every other custom link is left exactly as he saved it.
export const DEAD_CUSTOM_VIDEO_OVERRIDES = {
  "sled pull": "https://www.youtube.com/watch?v=VXW3kByTDME",
};

export function deadVideoOverrideFor(name) {
  return DEAD_CUSTOM_VIDEO_OVERRIDES[normalizeExerciseName(name)] || "";
}

export function applyDeadVideoOverride(name, videoUrl) {
  const override = deadVideoOverrideFor(name);
  if (override && youtubeVideoId(videoUrl) !== youtubeVideoId(override)) return override;
  return videoUrl || "";
}

// Built-in catalogue demo videos by normalized name, so every
// catalogue exercise shows its thumbnail/video even when the coach
// never saved it to his own library.
const catalogueVideoByKey = new Map(
  Object.entries(EXERCISE_TAXONOMY)
    .filter(([, tax]) => tax.videoUrl)
    .map(([name, tax]) => [normalizeExerciseName(name), tax.videoUrl]),
);

export function catalogueVideoFor(name) {
  return applyDeadVideoOverride(name, catalogueVideoByKey.get(normalizeExerciseName(name)) || "");
}

export function libraryVideoFor(name, library = []) {
  const item = findLibraryExercise(name, library);
  const own = item?.videoUrl && youtubeVideoId(item.videoUrl) ? item.videoUrl : "";
  return applyDeadVideoOverride(name, catalogueVideoFor(name) || own);
}

// The single thumbnail resolver. Priority:
//  1. the substituted exercise's library video (what the client is
//     actually doing today beats the original prescription's video)
//  2. library/catalogue video matched by name, so updating a link
//     updates every live client program automatically (Denis rule)
//  3. videoUrl stored on the program exercise, fallback only
//  4. exercise meta videoUrl
// Returns a getVideoThumb result or null (illustration shows).
export function resolveExerciseThumb({ exercise = null, name = "", substitutedName = "", library = [], meta = null } = {}) {
  const effectiveName = substitutedName || name || exercise?.name || "";
  const candidates = [
    substitutedName ? libraryVideoFor(substitutedName, library) : "",
    libraryVideoFor(effectiveName, library),
    applyDeadVideoOverride(effectiveName, exercise?.videoUrl || ""),
    applyDeadVideoOverride(effectiveName, meta?.videoUrl || ""),
    catalogueVideoFor(effectiveName),
  ];
  for (const url of candidates) {
    const thumb = getVideoThumb(url);
    if (thumb) return thumb;
  }
  return null;
}
