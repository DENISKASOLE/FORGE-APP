import { describe, it, expect, vi } from "vitest";
import { whatsappAppHref, whatsappWebHref, openWhatsApp } from "./externalLinks.js";

describe("WhatsApp opens the app, Forge stays underneath", () => {
  it("builds the app scheme href, normalising UAE numbers", () => {
    expect(whatsappAppHref("971567088638")).toBe("whatsapp://send?phone=971567088638");
    expect(whatsappAppHref("056 708 8638", "Hi coach")).toBe("whatsapp://send?phone=971567088638&text=Hi%20coach");
    expect(whatsappWebHref("971567088638")).toBe("https://wa.me/971567088638");
    expect(whatsappAppHref("")).toBe("");
  });

  it("navigates to the scheme and never opens a blank tab when WhatsApp takes over", () => {
    const listeners = {};
    const win = {
      location: { href: "https://app.forgeperformance.online/me_hub" },
      document: { visibilityState: "visible", addEventListener: vi.fn(), removeEventListener: vi.fn() },
      addEventListener: (name, fn) => { listeners[name] = fn; },
      open: vi.fn(),
      setTimeout: (fn) => { win._timer = fn; return 1; },
    };
    expect(openWhatsApp("971567088638", { win })).toBe(true);
    expect(win.location.href).toBe("whatsapp://send?phone=971567088638");
    listeners.pagehide(); // WhatsApp app opened, Forge hidden underneath
    win._timer();
    expect(win.open).not.toHaveBeenCalled();
  });

  it("falls back to wa.me in a new tab only when the scheme does nothing", () => {
    const win = {
      location: { href: "/" },
      document: { visibilityState: "visible", addEventListener: vi.fn(), removeEventListener: vi.fn() },
      addEventListener: vi.fn(),
      open: vi.fn(),
      setTimeout: (fn) => { win._timer = fn; return 1; },
    };
    openWhatsApp("971567088638", { win, text: "Hello" });
    win._timer();
    expect(win.open).toHaveBeenCalledWith("https://wa.me/971567088638?text=Hello", "_blank", "noopener,noreferrer");
  });
});
