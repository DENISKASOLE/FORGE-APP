// Coach menu collapse state (Denis 2026-12-22): Full | Icons | Hide.
// Hide is 0px - the page goes genuinely full screen, no rail reserved.
// Preference is remembered per orientation on the tablet: landscape
// defaults to Full, portrait defaults to Icons, and hiding in one
// orientation never loses the choice in the other.
export const COACH_MENU_MODES = ["full", "icons", "hidden"];
export const COACH_MENU_STORAGE_KEY = "forge.coachMenu.v1";

export function orientationForSize(width, height) {
  return width >= height ? "landscape" : "portrait";
}

export function defaultModeForOrientation(orientation) {
  return orientation === "portrait" ? "icons" : "full";
}

function cleanEntry(entry, orientation) {
  const fallback = defaultModeForOrientation(orientation);
  const mode = COACH_MENU_MODES.includes(entry?.mode) ? entry.mode : fallback;
  const lastVisible = entry?.lastVisible === "full" || entry?.lastVisible === "icons"
    ? entry.lastVisible
    : (mode === "hidden" ? fallback : mode);
  return { mode, lastVisible };
}

export function parseCoachMenuPrefs(raw) {
  let parsed;
  try { parsed = typeof raw === "string" ? JSON.parse(raw) : raw; } catch { parsed = null; }
  return {
    landscape: cleanEntry(parsed?.landscape, "landscape"),
    portrait: cleanEntry(parsed?.portrait, "portrait"),
  };
}

export function readCoachMenuPrefs(storage) {
  try { return parseCoachMenuPrefs(storage?.getItem(COACH_MENU_STORAGE_KEY)); }
  catch { return parseCoachMenuPrefs(null); }
}

export function writeCoachMenuPrefs(storage, prefs) {
  try { storage?.setItem(COACH_MENU_STORAGE_KEY, JSON.stringify(prefs)); } catch { /* private mode */ }
}

// One swipe-left step: Full -> Icons -> Hide. Hidden stays hidden.
export function collapseStep(mode) {
  if (mode === "full") return "icons";
  return "hidden";
}

export function withMode(prefs, orientation, mode) {
  const current = prefs[orientation];
  return {
    ...prefs,
    [orientation]: {
      mode,
      lastVisible: mode === "hidden" ? current.lastVisible : mode,
    },
  };
}
