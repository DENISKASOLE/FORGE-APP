// Stale-deploy recovery (tablet crash, Denis 2026-12-22).
//
// After a deploy, a tablet/phone that still has the previous page open
// lazy-loads a hashed chunk (CoachDashboard, ClientView) whose filename
// no longer exists on the server. The SPA fallback answers that request
// with index.html (200, text/html), the dynamic import fails, React
// lazy throws, and the ErrorBoundary shows "Something went wrong" -
// while a freshly opened phone works fine. The fix is one automatic
// reload to pick up the new index + chunk names, guarded so a real
// persistent error can never reload-loop.

export const STALE_RELOAD_KEY = "forge.staleDeployReloadAt";
export const STALE_RELOAD_COOLDOWN_MS = 60 * 1000;

const CHUNK_ERROR_PATTERNS = [
  /failed to fetch dynamically imported module/i,
  /error loading dynamically imported module/i,
  /importing a module script failed/i,
  /failed to load module script/i,
  /chunkloaderror/i,
  /loading chunk [\w-]+ failed/i,
  /'text\/html' is not a valid javascript mime type/i,
];

export function isChunkLoadError(error) {
  const text = `${error?.name || ""} ${error?.message || error || ""}`;
  return CHUNK_ERROR_PATTERNS.some((re) => re.test(text));
}

// True (and records the attempt) at most once per cooldown window.
export function claimStaleReload(storage, now = Date.now()) {
  try {
    const last = Number(storage?.getItem(STALE_RELOAD_KEY) || 0);
    if (last && now - last < STALE_RELOAD_COOLDOWN_MS) return false;
    storage?.setItem(STALE_RELOAD_KEY, String(now));
    return true;
  } catch {
    return false;
  }
}

export function reloadForStaleDeploy({
  storage = typeof sessionStorage !== "undefined" ? sessionStorage : null,
  reload = () => window.location.reload(),
  now = Date.now(),
} = {}) {
  if (!claimStaleReload(storage, now)) return false;
  reload();
  return true;
}
