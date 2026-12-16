import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  UPDATE_CHECK_INTERVAL_MS,
  shouldAutoReload,
  startServiceWorkerUpdates,
  notifyUpdateReady,
  subscribeUpdateReady,
  isUpdatePending,
  __resetUpdateState,
} from "./appUpdate.js";

function fakeEnv({ visibilityState = "visible", startAt = 1_000_000 } = {}) {
  const docListeners = {};
  const swListeners = {};
  let clock = startAt;
  const reg = { update: vi.fn(() => Promise.resolve()) };
  const env = {
    reg,
    docListeners,
    swListeners,
    advance: (ms) => { clock += ms; },
    reload: vi.fn(),
    notify: vi.fn(),
    interval: null,
    nav: {
      serviceWorker: {
        register: vi.fn(() => Promise.resolve(reg)),
        addEventListener: (name, fn) => { swListeners[name] = fn; },
      },
    },
    doc: {
      visibilityState,
      addEventListener: (name, fn) => {
        docListeners[name] = [...(docListeners[name] || []), fn];
      },
    },
    setIntervalFn: (fn, ms) => { env.interval = { fn, ms }; return 1; },
    now: () => clock,
  };
  env.fireVisibility = () => (docListeners.visibilitychange || []).forEach((fn) => fn());
  env.fireControllerChange = () => swListeners.controllerchange();
  return env;
}

beforeEach(() => __resetUpdateState());

describe("update checks", () => {
  it("checks every few minutes while open, and on foreground return", async () => {
    const env = fakeEnv();
    await startServiceWorkerUpdates(env);
    expect(env.nav.serviceWorker.register).toHaveBeenCalledWith("/sw.js");
    expect(env.interval.ms).toBe(UPDATE_CHECK_INTERVAL_MS);
    expect(UPDATE_CHECK_INTERVAL_MS).toBeLessThanOrEqual(5 * 60 * 1000);
    env.interval.fn();
    expect(env.reg.update).toHaveBeenCalledTimes(1);
    env.fireVisibility();
    expect(env.reg.update).toHaveBeenCalledTimes(2);
  });

  it("does nothing without service worker support", () => {
    expect(startServiceWorkerUpdates({ nav: {}, doc: { addEventListener: vi.fn() } })).toBeNull();
  });
});

describe("never auto-reload mid-session", () => {
  it("holds the reload and notifies when the app has been open a while", async () => {
    const env = fakeEnv();
    await startServiceWorkerUpdates(env);
    env.advance(60_000); // mid-workout, a minute in
    env.fireControllerChange();
    expect(env.reload).not.toHaveBeenCalled();
    expect(env.notify).toHaveBeenCalledTimes(1);
  });

  it("reloads on leaving the app once an update is pending", async () => {
    const env = fakeEnv();
    await startServiceWorkerUpdates(env);
    env.advance(60_000);
    env.fireControllerChange();
    env.doc.visibilityState = "hidden";
    env.fireVisibility();
    expect(env.reload).toHaveBeenCalledTimes(1);
    env.fireVisibility();
    expect(env.reload).toHaveBeenCalledTimes(1); // once only
  });

  it("still reloads right away when just reopened or backgrounded", async () => {
    const fresh = fakeEnv();
    await startServiceWorkerUpdates(fresh);
    fresh.advance(2_000);
    fresh.fireControllerChange();
    expect(fresh.reload).toHaveBeenCalledTimes(1);
    expect(fresh.notify).not.toHaveBeenCalled();

    const backgrounded = fakeEnv({ visibilityState: "hidden" });
    await startServiceWorkerUpdates(backgrounded);
    backgrounded.advance(60_000);
    backgrounded.fireControllerChange();
    expect(backgrounded.reload).toHaveBeenCalledTimes(1);
  });

  it("re-notifies on the next check so a dismissed pill returns", async () => {
    const env = fakeEnv();
    await startServiceWorkerUpdates(env);
    env.advance(60_000);
    env.fireControllerChange();
    expect(env.notify).toHaveBeenCalledTimes(1);
    env.interval.fn();
    expect(env.notify).toHaveBeenCalledTimes(2);
    expect(env.reload).not.toHaveBeenCalled();
  });

  it("shouldAutoReload matches the grace rule", () => {
    expect(shouldAutoReload({ visibilityState: "visible", shownAt: 0, now: 5_999 })).toBe(true);
    expect(shouldAutoReload({ visibilityState: "visible", shownAt: 0, now: 6_000 })).toBe(false);
    expect(shouldAutoReload({ visibilityState: "hidden", shownAt: 0, now: 999_999 })).toBe(true);
  });
});

describe("pill event bus", () => {
  it("announces to subscribers, including late ones", () => {
    const early = vi.fn();
    subscribeUpdateReady(early);
    expect(early).not.toHaveBeenCalled();
    notifyUpdateReady();
    expect(early).toHaveBeenCalledTimes(1);
    expect(isUpdatePending()).toBe(true);
    const late = vi.fn();
    subscribeUpdateReady(late);
    expect(late).toHaveBeenCalledTimes(1);
  });
});
