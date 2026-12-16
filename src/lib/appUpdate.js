// App update flow (Denis, 2026-12-16).
//
// Forge is a home-screen web app: a new deploy only arrives when the
// service worker checks, and the old code checked on foreground return
// or hourly, then silently HELD the reload until the app was left.
// During rapid testing that read as "the fix didn't work" until a
// manual refresh, and clients keeping Forge open sat on stale screens.
//
// Now: check every few minutes while open (and on foreground). The
// safety rule is unchanged - never auto-reload while someone is
// mid-workout or logging food. A reload only happens on its own when
// the app is in the background or was just reopened (first seconds,
// nothing in progress yet). Otherwise the update waits and the
// UpdatePill offers "Update ready · Refresh" so the person chooses
// the moment. Dismissing the pill hides it until the next check.

export const UPDATE_CHECK_INTERVAL_MS = 3 * 60 * 1000;
export const UPDATE_REOPEN_GRACE_MS = 6000;

// Tiny event bus, same pattern as Toast: main.jsx announces, the
// pill component (mounted once in App) listens. No context wiring.
let listeners = [];
let updatePending = false;

export function notifyUpdateReady() {
  updatePending = true;
  listeners.forEach((fn) => fn());
}

export function isUpdatePending() {
  return updatePending;
}

export function subscribeUpdateReady(fn) {
  listeners.push(fn);
  if (updatePending) fn();
  return () => { listeners = listeners.filter((f) => f !== fn); };
}

// Test-only reset so suites don't leak pending state between cases.
export function __resetUpdateState() {
  listeners = [];
  updatePending = false;
}

// Auto-reload is only safe when nothing can be in progress: the app
// is backgrounded, or it was reopened seconds ago.
export function shouldAutoReload({ visibilityState, shownAt, now }) {
  return visibilityState !== "visible" || now - shownAt < UPDATE_REOPEN_GRACE_MS;
}

export function startServiceWorkerUpdates({
  nav = typeof navigator !== "undefined" ? navigator : undefined,
  doc = typeof document !== "undefined" ? document : undefined,
  win = typeof window !== "undefined" ? window : undefined,
  setIntervalFn = setInterval,
  now = () => Date.now(),
  reload = () => win?.location?.reload(),
  notify = notifyUpdateReady,
} = {}) {
  if (!nav || !("serviceWorker" in nav) || !doc) return null;

  let refreshing = false;
  let shownAt = now();
  let pending = false;
  const doReload = () => {
    if (refreshing) return;
    refreshing = true;
    reload();
  };

  const registration = nav.serviceWorker.register("/sw.js").then((reg) => {
    const check = () => {
      reg.update().catch(() => {});
      // A dismissed pill comes back on the next check while the
      // update is still waiting, so it is never lost for good.
      if (pending) notify();
    };
    doc.addEventListener("visibilitychange", () => {
      if (doc.visibilityState === "visible") check();
    });
    setIntervalFn(check, UPDATE_CHECK_INTERVAL_MS);
    return reg;
  }).catch(() => null);

  doc.addEventListener("visibilitychange", () => {
    if (doc.visibilityState === "visible") shownAt = now();
    else if (pending) doReload();
  });
  nav.serviceWorker.addEventListener("controllerchange", () => {
    if (shouldAutoReload({ visibilityState: doc.visibilityState, shownAt, now: now() })) {
      doReload();
    } else {
      // Mid-session: hold the reload, show the pill instead.
      pending = true;
      notify();
    }
  });

  return registration;
}
