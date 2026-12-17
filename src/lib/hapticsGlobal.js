// Global haptics (Denis, 2026-12-17 evening): ticks felt in the
// bottom bar, he wants them on EVERY tap, every tab, everywhere.
//
// iPhone: the tick only plays when the real finger toggles a native
// switch (see haptics.js), so we cannot listen for clicks and tick
// from script. Instead a MutationObserver finds interactive
// elements as React renders them and lays the same transparent
// switch-label overlay as components/ui/HapticTap.jsx over each
// one. The finger lands on the label, Safari flips the switch and
// ticks, the click forwards to the host exactly once.
//
// Android: navigator.vibrate works from script, so one delegated
// click listener in the bubble phase ticks for interactive taps.
// Bubble phase matters: specific handlers (set tick, food save)
// run first and fire their pattern; haptic()'s anti-spam throttle
// then suppresses the generic tap, so no double buzz.
//
// Desktop: nothing installed, stays silent.
//
// Coverage: semantic interactives (button, a[href], role=button/
// tab/switch/checkbox/radio/menuitem/option, summary, label[for])
// plus tappable divs/rows detected by cursor:pointer (SettingsRow,
// Card, Chip and friends are divs with onClick and pointer cursor).
// Only the innermost interactive gets an overlay, elements already
// carrying a HapticTap overlay (bottom nav, segmented controls,
// set tick, gold Button, Fuel save) are skipped, and text inputs,
// textarea, select and contenteditable never get one (keyboard).
// Disabled elements are skipped and re-checked at click time.

import { haptic, isIOSHaptics } from "./haptics.js";

const SEMANTIC_ROLES = new Set([
  "button", "tab", "switch", "checkbox", "radio", "menuitem", "option", "link",
]);

// Tags that can be a cursor:pointer tap target without a role.
// Deliberately no input/textarea/select: keyboard territory.
const CURSOR_TAGS = new Set([
  "DIV", "SPAN", "LI", "TD", "TR", "SECTION", "ARTICLE", "HEADER",
  "FOOTER", "NAV", "ASIDE", "P", "LABEL", "IMG", "SVG",
]);

const MAX_SCAN_PER_PASS = 3000;
const MAX_ATTACH_PER_PASS = 400;

function tag(el) {
  return (el && el.tagName ? String(el.tagName) : "").toUpperCase();
}

function attr(el, name) {
  try { return el.getAttribute ? el.getAttribute(name) : null; } catch { return null; }
}

function childrenOf(el) {
  if (!el || !el.children) return [];
  return Array.from(el.children);
}

export function isSemanticInteractive(el) {
  const t = tag(el);
  if (!t) return false;
  if (t === "BUTTON" || t === "SUMMARY") return true;
  if (t === "A") return attr(el, "href") != null;
  if (t === "LABEL") return attr(el, "for") != null;
  const role = attr(el, "role");
  return role != null && SEMANTIC_ROLES.has(String(role).toLowerCase());
}

function isTextEntry(el) {
  const t = tag(el);
  if (t === "TEXTAREA" || t === "SELECT") return true;
  if (t === "INPUT") {
    const type = String(attr(el, "type") || "text").toLowerCase();
    // Checkbox/radio/file taps are taps, not typing: their label
    // may carry an overlay. Everything else opens a keyboard.
    return !["checkbox", "radio", "file", "button", "submit", "reset", "image"].includes(type);
  }
  return attr(el, "contenteditable") != null && attr(el, "contenteditable") !== "false";
}

export function isDisabled(el) {
  if (!el) return true;
  if (el.disabled === true) return true;
  if (attr(el, "disabled") != null) return true;
  return attr(el, "aria-disabled") === "true";
}

function hasOverlay(el) {
  if (el.dataset && (el.dataset.hapticTap || el.dataset.hapticGlobal)) {
    // A marked host only counts if the overlay is still inside it;
    // React can wipe appended children on re-render, then we
    // re-attach. The overlay label itself is marked too.
    if (tag(el) === "LABEL" && el.dataset.hapticGlobal) return true;
  }
  for (const child of childrenOf(el)) {
    if (child.dataset && (child.dataset.hapticTap || child.dataset.hapticGlobal)) return true;
    if (hasOverlay(child)) return true;
  }
  return false;
}

function containsTextEntry(el) {
  for (const child of childrenOf(el)) {
    if (isTextEntry(child)) return true;
    if (containsTextEntry(child)) return true;
  }
  return false;
}

// One element's verdict before innermost filtering.
// getStyle(el) returns computed style fields (injectable for
// tests); without it only semantic interactives qualify.
export function candidateKind(el, getStyle) {
  const t = tag(el);
  if (!t || isTextEntry(el) || isDisabled(el)) return null;
  if (el.dataset && el.dataset.hapticGlobal && tag(el) === "LABEL") return null;
  if (attr(el, "data-no-haptic") != null) return null;
  let node = el.parentElement;
  while (node) {
    if (attr(node, "data-no-haptic") != null) return null;
    node = node.parentElement;
  }
  if (getStyle) {
    const cs = getStyle(el) || {};
    // Invisible / untappable decorations never get an overlay.
    // (display:none panels still do: overlay is ready when shown.)
    if (cs.pointerEvents === "none" || cs.visibility === "hidden" || cs.opacity === "0") return null;
  }
  if (isSemanticInteractive(el)) {
    // A label/button wrapping a text field is typing, not tapping.
    if (containsTextEntry(el)) return null;
    return "semantic";
  }
  if (getStyle && CURSOR_TAGS.has(t)) {
    // Tappable row heuristic: cursor:pointer, but only the topmost
    // pointer element (children inherit the cursor, so a pointer
    // parent means this is just a leaf inside the real target).
    if ((getStyle(el) || {}).cursor !== "pointer") return null;
    const parent = el.parentElement;
    if (parent && (getStyle(parent) || {}).cursor === "pointer") return null;
    if (containsTextEntry(el)) return null;
    return "cursor";
  }
  return null;
}

// Walk a subtree, return innermost candidates that still need an
// overlay. Bounded: stops after maxScan elements and reports
// truncated so the caller can requeue.
export function collectHapticTargets(root, { getStyle = null, maxScan = MAX_SCAN_PER_PASS } = {}) {
  const candidates = [];
  let scanned = 0;
  let truncated = false;
  const stack = root ? [root] : [];
  while (stack.length) {
    if (scanned >= maxScan) { truncated = true; break; }
    const el = stack.pop();
    scanned += 1;
    if (candidateKind(el, getStyle)) candidates.push(el);
    const kids = childrenOf(el);
    for (let i = kids.length - 1; i >= 0; i -= 1) stack.push(kids[i]);
  }
  const targets = candidates.filter((el) => {
    if (hasOverlay(el)) return false;
    // Innermost only: an ancestor with an interactive descendant
    // would double-tick / steal the inner tap.
    return !candidates.some((other) => other !== el && isDescendant(other, el));
  });
  return { targets, scanned, truncated };
}

function isDescendant(el, ancestor) {
  let node = el.parentElement;
  while (node) {
    if (node === ancestor) return true;
    node = node.parentElement;
  }
  return false;
}

// Lay the transparent switch label over a host element. Mirrors
// HapticTap.jsx exactly: rendered label covering the target,
// 1x1 opacity-0 switch input with pointer-events none, switch
// attribute present, click stopped and forwarded once, the
// switch's own activation click swallowed.
export function attachHapticOverlay(host, doc, getPosition = null) {
  if (!host || !doc || hasOverlay(host)) return null;
  if (getPosition && getPosition(host) === "static" && host.style) {
    host.style.position = "relative";
    if (host.dataset) host.dataset.hapticPositioned = "1";
  }
  const label = doc.createElement("label");
  label.setAttribute("aria-hidden", "true");
  if (label.dataset) label.dataset.hapticGlobal = "1";
  Object.assign(label.style, {
    position: "absolute", inset: "0", zIndex: "2",
    margin: "0", padding: "0", cursor: "pointer",
    borderRadius: "inherit",
    WebkitTapHighlightColor: "transparent",
  });
  const input = doc.createElement("input");
  input.setAttribute("type", "checkbox");
  input.setAttribute("switch", "");
  input.setAttribute("tabindex", "-1");
  input.setAttribute("aria-hidden", "true");
  Object.assign(input.style, {
    position: "absolute", left: "0", top: "0",
    width: "1px", height: "1px", margin: "0", padding: "0",
    opacity: "0", pointerEvents: "none",
  });
  label.appendChild(input);
  label.addEventListener("click", (e) => {
    e.stopPropagation();
    if (e.target !== label) return; // switch activation click
    if (isDisabled(host)) { e.preventDefault(); return; }
    // Cmd/Ctrl-click a link: scripted host.click() would lose the
    // new-tab intent (desktop-only concern, overlay is iOS-only,
    // but cheap to honour).
    if ((e.metaKey || e.ctrlKey) && tag(host) === "A" && host.href) {
      e.preventDefault();
      const win = doc.defaultView;
      if (win && win.open) win.open(host.href, "_blank", "noopener");
      return;
    }
    host.click();
  });
  host.appendChild(label);
  if (host.dataset) host.dataset.hapticGlobal = "1";
  return label;
}

// Android: should this click tick? Walk up from the tap target to
// the nearest interactive (semantic, or topmost cursor:pointer).
export function clickTargetIsInteractive(target, getStyle = null) {
  let el = target;
  let hops = 0;
  let sawPointer = false;
  while (el && hops < 10) {
    if (isTextEntry(el)) return false;
    if (attr(el, "data-no-haptic") != null) return false;
    if (isSemanticInteractive(el)) return !isDisabled(el) && !containsTextEntry(el);
    if (getStyle && CURSOR_TAGS.has(tag(el)) && (getStyle(el) || {}).cursor === "pointer") {
      sawPointer = true;
      const parent = el.parentElement;
      if (!parent || (getStyle(parent) || {}).cursor !== "pointer") {
        return !isDisabled(el) && !containsTextEntry(el);
      }
    } else if (sawPointer) {
      return true;
    }
    el = el.parentElement;
    hops += 1;
  }
  return sawPointer;
}

let installed = null;

export function installGlobalHaptics(env = {}) {
  if (installed) return installed;
  const doc = env.document || (typeof document !== "undefined" ? document : null);
  const win = env.window || (typeof window !== "undefined" ? window : null);
  const nav = env.navigator || (typeof navigator !== "undefined" ? navigator : null);
  if (!doc || !win || !nav) return null;

  try {
    if (typeof win.matchMedia === "function"
      && win.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  } catch { /* keep going */ }

  const getStyle = (el) => {
    try {
      const cs = win.getComputedStyle(el);
      return { cursor: cs.cursor, pointerEvents: cs.pointerEvents, visibility: cs.visibility, opacity: cs.opacity };
    } catch { return {}; }
  };
  const getPosition = (el) => {
    try { return win.getComputedStyle(el).position; } catch { return ""; }
  };

  const isAndroid = /android/i.test(nav.userAgent || "")
    && typeof nav.vibrate === "function";

  if (isAndroid) {
    const onClick = (e) => {
      if (e.defaultPrevented) return;
      if (clickTargetIsInteractive(e.target, getStyle)) haptic("tap");
    };
    doc.addEventListener("click", onClick, false);
    installed = () => {
      doc.removeEventListener("click", onClick, false);
      installed = null;
    };
    return installed;
  }

  if (!isIOSHaptics()) return null; // desktop: silent, no DOM cost

  const Observer = env.MutationObserver
    || (typeof MutationObserver !== "undefined" ? MutationObserver : null);
  if (!Observer || !doc.body) return null;

  const queue = new Set([doc.body]);
  let timer = null;
  let stopped = false;

  const schedule = () => {
    if (timer != null || stopped) return;
    timer = setTimeout(run, 120);
  };

  function run() {
    timer = null;
    if (stopped) return;
    let attached = 0;
    const roots = Array.from(queue);
    queue.clear();
    for (const root of roots) {
      if (!root || root.isConnected === false) continue;
      const { targets, truncated } = collectHapticTargets(root, { getStyle });
      for (const el of targets) {
        if (attached >= MAX_ATTACH_PER_PASS) { queue.add(root); break; }
        if (attachHapticOverlay(el, doc, getPosition)) attached += 1;
      }
      if (truncated) queue.add(root);
    }
    if (queue.size) schedule();
  }

  const observer = new Observer((mutations) => {
    for (const m of mutations) {
      if (m.type === "attributes") {
        if (m.target && m.target.nodeType === 1) queue.add(m.target);
        continue;
      }
      for (const node of m.addedNodes || []) {
        if (node.nodeType !== 1) continue;
        if (node.dataset && node.dataset.hapticGlobal) continue; // our own overlay
        queue.add(node);
      }
      for (const node of m.removedNodes || []) {
        // React wiped an overlay: rescan its old parent to re-attach.
        if (node.nodeType === 1 && node.dataset && node.dataset.hapticGlobal && m.target) {
          queue.add(m.target);
        }
      }
    }
    if (queue.size) schedule();
  });
  observer.observe(doc.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["disabled", "aria-disabled", "role", "href"],
  });
  schedule();

  installed = () => {
    stopped = true;
    if (timer != null) clearTimeout(timer);
    observer.disconnect();
    doc.querySelectorAll?.("[data-haptic-global]").forEach((el) => {
      if (tag(el) === "LABEL") el.remove();
      else if (el.dataset) {
        delete el.dataset.hapticGlobal;
        if (el.dataset.hapticPositioned) {
          el.style.position = "";
          delete el.dataset.hapticPositioned;
        }
      }
    });
    installed = null;
  };
  return installed;
}
