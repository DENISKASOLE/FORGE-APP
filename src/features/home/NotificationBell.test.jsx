import { describe, it, expect } from "vitest";
import { renderToString } from "react-dom/server";
import { NotificationList, NOTIFICATION_ICON } from "./NotificationBell.jsx";

describe("NotificationList", () => {
  it("renders rows with line icons, unread dot, no emoji", () => {
    const items = [
      { id: "a", kind: "checkin", title: "Check-in opens Saturday", body: "Photos and weight." },
      { id: "b", kind: "protein", title: "Protein still to go", body: "111g protein left today." },
      { id: "c", kind: "payment", title: "Payment due soon", body: "$200 due Sunday." },
    ];
    const html = renderToString(<NotificationList items={items} seen={new Set(["b"])} onOpen={() => {}} />);
    expect(html).toContain("Check-in opens Saturday");
    expect(html).toContain("111g protein left");
    expect(html).toContain('data-notification="protein"');
    expect(html).toContain("<svg");
    expect(html).not.toMatch(/[\u{1F300}-\u{1FAFF}]/u);
    expect((html.match(/aria-label="Unread"/g) || []).length).toBe(2);
  });

  it("every kind has a modern icon mapping", () => {
    for (const kind of ["checkin", "today", "resume", "missed", "meal", "protein", "plan", "program", "payment", "sessions", "weight", "photos"]) {
      expect(NOTIFICATION_ICON[kind], kind).toBeTruthy();
    }
  });

  it("empty state is clean", () => {
    const html = renderToString(<NotificationList items={[]} seen={new Set()} onOpen={() => {}} />);
    expect(html).toContain("all caught up");
  });
});
