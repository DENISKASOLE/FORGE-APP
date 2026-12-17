import { describe, it, expect, vi, afterEach } from "vitest";
import { renderToString } from "react-dom/server";
import { HapticTap } from "./HapticTap.jsx";
import { readFileSync } from "node:fs";

function stubIOS() {
  vi.stubGlobal("navigator", {
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X)",
    platform: "iPhone", maxTouchPoints: 5,
  });
}

afterEach(() => vi.unstubAllGlobals());

describe("HapticTap overlay", () => {
  it("on iPhone renders a covering label with a rendered switch input", () => {
    stubIOS();
    const html = renderToString(<button style={{ position: "relative" }}>Fuel<HapticTap /></button>);
    expect(html).toContain('data-haptic-tap="true"');
    expect(html).toContain('type="checkbox"');
    expect(html).toContain("switch");
    // Rendered, never display:none / visibility:hidden: those kill
    // the iOS tick. Invisible via opacity + 1x1 + pointer-events.
    expect(html).not.toContain("display:none");
    expect(html).not.toContain("visibility:hidden");
    expect(html).toContain("opacity:0");
    expect(html).toContain("pointer-events:none");
    expect(html).toContain("inset:0");
  });

  it("renders nothing on Android or desktop", () => {
    vi.stubGlobal("navigator", { vibrate: vi.fn(), userAgent: "Android Chrome", platform: "Linux", maxTouchPoints: 5 });
    expect(renderToString(<HapticTap />)).toBe("");
    vi.stubGlobal("navigator", { userAgent: "Macintosh Safari", platform: "MacIntel", maxTouchPoints: 0 });
    expect(renderToString(<HapticTap />)).toBe("");
  });

  it("label click forwards to the host button exactly once, input click is swallowed", () => {
    stubIOS();
    const el = HapticTap();
    const hostClick = vi.fn();
    const label = { parentElement: { click: hostClick } };
    const stop = vi.fn();
    el.props.onClick({ target: label, currentTarget: label, stopPropagation: stop });
    expect(stop).toHaveBeenCalledTimes(1);
    expect(hostClick).toHaveBeenCalledTimes(1);
    // The switch activation click must not forward again.
    el.props.onClick({ target: {}, currentTarget: label, stopPropagation: stop });
    expect(hostClick).toHaveBeenCalledTimes(1);
  });
});

describe("no Settings toggle", () => {
  it("Settings has no Haptics row, haptics are automatic", () => {
    const src = readFileSync(new URL("../../features/client-shell/ClientView.jsx", import.meta.url), "utf8");
    expect(src).not.toContain("HapticsToggle");
    expect(src).not.toContain('title="Haptics"');
  });
});
