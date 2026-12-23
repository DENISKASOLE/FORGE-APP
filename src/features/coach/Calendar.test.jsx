import { describe, expect, it } from "vitest";
import { renderToString } from "react-dom/server";
import { Calendar } from "./Calendar.jsx";

const mk = (id, name, day, time, left, paid = true) => ({
  id, name, color: "#0B5E57", clientType: "1:1", phone: "0501234567",
  schedule: [{ id: `${id}-s`, day, time }],
  packages: [{ id: `${id}-p`, total: left + 4, used: 4, paid }],
  sessionLedger: { windowHours: 10, events: [] },
});
const clients = [
  mk("venkat", "Venkat", "Wed", "5:30 AM", 9),
  mk("sumy", "Sumy", "Wed", "6:30 AM", 4),
  mk("amrita", "Amrita", "Wed", "6:00 PM", 2, false),
  mk("arun", "Arun", "Wed", "9:00 PM", 33),
];

describe("coach calendar screen", () => {
  it("phone day agenda: morning/evening, collapsed free row, no zoom controls", () => {
    const html = renderToString(
      <Calendar clients={clients} user={{ id: "coach" }} updateClient={() => {}}
        initialBookings={[]} now={new Date("2026-12-23T06:45:00")} />,
    ).replace(/<!-- -->/g, "");
    expect(html).toContain("Calendar");
    expect(html).toContain("Morning");
    expect(html).toContain("Evening");
    expect(html).toContain("Free 7:30 AM");
    expect(html).toContain("9 left");
    expect(html).toContain("Payment due");
    expect(html).not.toContain("Zoom");
    expect(html).not.toContain("Fit Week");
    expect(html).not.toContain("Add time");
  });
});
