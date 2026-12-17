import { describe, it, expect, vi } from "vitest";
import {
  isSemanticInteractive,
  candidateKind,
  collectHapticTargets,
  attachHapticOverlay,
  clickTargetIsInteractive,
} from "./hapticsGlobal.js";

// Minimal fake DOM: just the surface hapticsGlobal touches.
class El {
  constructor(tagName, attrs = {}, cursor = "default") {
    this.tagName = tagName.toUpperCase();
    this.attrs = { ...attrs };
    this.cursor = cursor;
    this.children = [];
    this.parentElement = null;
    this.dataset = {};
    this.style = {};
    this.disabled = attrs.disabled != null;
    this.listeners = {};
    this.clicks = 0;
    this.isConnected = true;
  }
  getAttribute(name) { return name in this.attrs ? this.attrs[name] : null; }
  setAttribute(name, value) { this.attrs[name] = value; }
  appendChild(child) { child.parentElement = this; this.children.push(child); return child; }
  addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
  click() { this.clicks += 1; }
  fireClick(target = this, extra = {}) {
    const e = {
      target, defaultPrevented: false,
      stopPropagation: vi.fn(),
      preventDefault() { this.defaultPrevented = true; },
      ...extra,
    };
    for (const fn of this.listeners.click || []) fn(e);
    return e;
  }
}

const el = (tagName, attrs, cursor) => new El(tagName, attrs, cursor);
const getStyle = (node) => ({ cursor: node.cursor });
const fakeDoc = { createElement: (t) => new El(t), defaultView: null };

function tree(...roots) {
  const body = el("body");
  for (const r of roots) body.appendChild(r);
  return body;
}

describe("semantic selection", () => {
  it("buttons, links, roles, summary, label[for] qualify", () => {
    expect(isSemanticInteractive(el("button"))).toBe(true);
    expect(isSemanticInteractive(el("a", { href: "/x" }))).toBe(true);
    expect(isSemanticInteractive(el("a"))).toBe(false);
    expect(isSemanticInteractive(el("div", { role: "button" }))).toBe(true);
    expect(isSemanticInteractive(el("div", { role: "tab" }))).toBe(true);
    expect(isSemanticInteractive(el("div", { role: "switch" }))).toBe(true);
    expect(isSemanticInteractive(el("summary"))).toBe(true);
    expect(isSemanticInteractive(el("label", { for: "photo" }))).toBe(true);
    expect(isSemanticInteractive(el("div"))).toBe(false);
  });
});

describe("exclusions", () => {
  it("disabled, aria-disabled, text entry and data-no-haptic are out", () => {
    expect(candidateKind(el("button", { disabled: "" }), getStyle)).toBeNull();
    expect(candidateKind(el("div", { role: "button", "aria-disabled": "true" }), getStyle)).toBeNull();
    expect(candidateKind(el("input", { type: "text" }, "pointer"), getStyle)).toBeNull();
    expect(candidateKind(el("textarea", {}, "pointer"), getStyle)).toBeNull();
    expect(candidateKind(el("select", {}, "pointer"), getStyle)).toBeNull();
    expect(candidateKind(el("button", { "data-no-haptic": "" }), getStyle)).toBeNull();
    const wrap = el("div", { "data-no-haptic": "" });
    const inner = el("button");
    wrap.appendChild(inner);
    expect(candidateKind(inner, getStyle)).toBeNull();
  });

  it("a label wrapping a text field is typing; wrapping a checkbox is a tap", () => {
    const field = el("label", { for: "name" });
    field.appendChild(el("input", { type: "text" }));
    expect(candidateKind(field, getStyle)).toBeNull();
    const check = el("label", {}, "pointer");
    check.appendChild(el("input", { type: "checkbox" }));
    expect(candidateKind(check, getStyle)).toBe("cursor");
    const photo = el("label", {}, "pointer");
    photo.appendChild(el("input", { type: "file" }));
    expect(candidateKind(photo, getStyle)).toBe("cursor");
  });
});

describe("cursor:pointer rows", () => {
  it("topmost pointer element qualifies, inherited-pointer leaves do not", () => {
    const row = el("div", {}, "pointer");
    const label = el("span", {}, "pointer");
    row.appendChild(label);
    expect(candidateKind(row, getStyle)).toBe("cursor");
    expect(candidateKind(label, getStyle)).toBeNull();
    expect(candidateKind(el("div", {}, "default"), getStyle)).toBeNull();
  });
});

describe("collectHapticTargets", () => {
  it("innermost only: nested interactives give one target", () => {
    const outer = el("div", { role: "button" }, "pointer");
    const inner = el("button");
    outer.appendChild(inner);
    const { targets } = collectHapticTargets(tree(outer), { getStyle });
    expect(targets).toEqual([inner]);
  });

  it("skips elements already carrying a HapticTap overlay (nav, segmented)", () => {
    const navBtn = el("button");
    const overlay = el("label");
    overlay.dataset.hapticTap = "true";
    navBtn.appendChild(overlay);
    const plain = el("button");
    const { targets } = collectHapticTargets(tree(navBtn, plain), { getStyle });
    expect(targets).toEqual([plain]);
  });

  it("a marked host whose overlay React wiped gets re-attached", () => {
    const btn = el("button");
    btn.dataset.hapticGlobal = "1";
    const { targets } = collectHapticTargets(tree(btn), { getStyle });
    expect(targets).toEqual([btn]);
  });

  it("scan is capped and reports truncation", () => {
    const body = tree(...Array.from({ length: 50 }, () => el("button")));
    const { scanned, truncated } = collectHapticTargets(body, { getStyle, maxScan: 10 });
    expect(scanned).toBe(10);
    expect(truncated).toBe(true);
  });
});

describe("attachHapticOverlay", () => {
  it("lays a rendered switch label over the host and forwards click once", () => {
    const host = el("button");
    const label = attachHapticOverlay(host, fakeDoc, () => "static");
    expect(label).not.toBeNull();
    expect(host.style.position).toBe("relative");
    expect(host.dataset.hapticGlobal).toBe("1");
    expect(label.style.position).toBe("absolute");
    expect(label.style.inset).toBe("0");
    const input = label.children[0];
    expect(input.getAttribute("type")).toBe("checkbox");
    expect(input.getAttribute("switch")).toBe("");
    expect(input.style.opacity).toBe("0");
    expect(input.style.pointerEvents).toBe("none");
    expect(input.style.display).toBeUndefined(); // never display:none

    const e = label.fireClick(label);
    expect(e.stopPropagation).toHaveBeenCalled();
    expect(host.clicks).toBe(1);
    // The switch's own activation click is swallowed: no double.
    label.fireClick(input);
    expect(host.clicks).toBe(1);
  });

  it("no double overlay on a second attach", () => {
    const host = el("button");
    expect(attachHapticOverlay(host, fakeDoc)).not.toBeNull();
    expect(attachHapticOverlay(host, fakeDoc)).toBeNull();
    expect(host.children).toHaveLength(1);
  });

  it("a host disabled after attach swallows the tap, no forward, no tick", () => {
    const host = el("button");
    const label = attachHapticOverlay(host, fakeDoc);
    host.disabled = true;
    const e = label.fireClick(label);
    expect(host.clicks).toBe(0);
    expect(e.defaultPrevented).toBe(true);
  });

  it("already-positioned hosts keep their positioning", () => {
    const host = el("div", { role: "button" });
    attachHapticOverlay(host, fakeDoc, () => "fixed");
    expect(host.style.position).toBeUndefined();
  });
});

describe("Android click delegation", () => {
  it("ticks for buttons, links and pointer rows; silent for text and plain areas", () => {
    const btn = el("button");
    const btnText = el("span");
    btn.appendChild(btnText);
    expect(clickTargetIsInteractive(btnText, getStyle)).toBe(true);

    const row = el("div", {}, "pointer");
    const rowText = el("span", {}, "pointer");
    row.appendChild(rowText);
    expect(clickTargetIsInteractive(rowText, getStyle)).toBe(true);

    expect(clickTargetIsInteractive(el("input", { type: "text" }), getStyle)).toBe(false);
    expect(clickTargetIsInteractive(el("div"), getStyle)).toBe(false);
    expect(clickTargetIsInteractive(el("button", { disabled: "" }), getStyle)).toBe(false);
  });
});
