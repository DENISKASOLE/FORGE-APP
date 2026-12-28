// Exercise swaps (Nov 2026). The coach picks allowed substitutes per
import { EXERCISE_LIBRARY } from "../features/train/exerciseLibraryData.js";

// exercise in the Exercise Library (`substitutes: [names]` on the library
// item) as the default, and can override it for one client on the program
// exercise itself (`ex.substitutes`). In the client app "Swap exercise"
// offers only those (program list first, else library); the coach app has
// no limit - any library exercise, or a typed name.

const norm = (s) => String(s || "").trim().toLowerCase();

export function substitutesFor(name, library = [], programSubs = null) {
  const own = Array.isArray(programSubs) && programSubs.length ? programSubs : null;
  const item = (library || []).find((it) => norm(it.name) === norm(name));
  return (own || item?.substitutes || []).filter((n) => n && norm(n) !== norm(name));
}

// Options to show under "Swap exercise".
// Client: the coach's substitutes for the ORIGINAL exercise, always listed,
// narrowed by the search box. Coach: every library exercise matching the
// search (nothing until they type), plus whatever they typed.
export function swapOptions({ originalName, library = [], programSubs = null, isCoach, query = "" }) {
  const q = norm(query);
  if (!isCoach) {
    const subs = substitutesFor(originalName, library, programSubs);
    return { options: q ? subs.filter((n) => norm(n).includes(q)) : subs, allowTyped: false, limited: true, total: subs.length };
  }
  if (!q) return { options: [], allowTyped: false, limited: false, total: 0 };
  // Coach search covers the whole merged library: his saved exercises
  // plus every catalogue exercise, deduped by normalized name.
  const byKey = new Map(EXERCISE_LIBRARY.map((n) => [norm(n), n]));
  for (const it of library || []) if (it?.name) byKey.set(norm(it.name), byKey.get(norm(it.name)) || it.name);
  const names = [...byKey.values()].sort((a, b) => a.localeCompare(b));
  const options = names.filter((n) => norm(n).includes(q) && norm(n) !== norm(originalName)).slice(0, 12);
  const exact = names.some((n) => norm(n) === q);
  return { options, allowTyped: !exact, limited: false, total: options.length };
}

export const SWAP_REASONS = ["Machine busy", "Pain", "No equipment"];

// Self-guided clients are not limited to coach-approved swaps: coach
// substitutes stay first as the recommended choices, and search opens
// the existing merged library. Coach-led clients keep the old limit.
export function selfGuidedSwapOptions({ originalName, library = [], programSubs = null, query = "" }) {
  const recommended = substitutesFor(originalName, library, programSubs);
  const q = norm(query);
  if (!q) return { options: recommended, recommended, allowTyped: false, limited: false, total: recommended.length };
  const byKey = new Map();
  for (const it of library || []) if (it?.name) byKey.set(norm(it.name), it.name);
  for (const n of EXERCISE_LIBRARY) if (!byKey.has(norm(n))) byKey.set(norm(n), n);
  const names = [...byKey.values()].sort((a, b) => a.localeCompare(b));
  const matches = names.filter((n) => norm(n).includes(q) && norm(n) !== norm(originalName));
  const recommendedMatches = recommended.filter((n) => norm(n).includes(q));
  const options = [...new Set([...recommendedMatches, ...matches])].slice(0, 12);
  return { options, recommended, allowTyped: false, limited: false, total: options.length };
}

// A swap changes the exercise for this session only. Sets (targets are
// read from the program exercise by index, logged values live here)
// are preserved exactly, including done state.
export function swappedEntry(entry, name, reason = "") {
  return {
    ...entry,
    substitutedName: name || "",
    swapReason: name ? (SWAP_REASONS.includes(reason) ? reason : "") : "",
    sets: (entry?.sets || []).map((s) => ({ ...s })),
  };
}
