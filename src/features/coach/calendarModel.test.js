import { describe, expect, it } from "vitest";
import {
  mergedBookings, conflictsFor, nearestFreeSlot, seriesOccurrences,
  packageWarning, cancelPolicy, freeGaps, paymentLabel,
} from "./calendarModel.js";

const brian = {
  id: "brian", name: "Brian", color: "#123456",
  schedule: [{ id: "s1", day: "Wed", time: "6:30 AM" }, { id: "s2", day: "Thu", time: "8:00 PM" }],
  packages: [{ id: "p1", total: 40, used: 4, paid: true }],
  sessionLedger: { windowHours: 10, events: [] },
};
// Wed 2026-12-23 .. Tue 2026-12-29
const range = { from: "2026-12-23", to: "2026-12-29" };

describe("coach calendar model", () => {
  it("merges recurring schedule with manual bookings, manual wins, no duplicates", () => {
    const manual = [{ id: "m1", clientId: "brian", date: "2026-12-23", day: "Wed", time: "6:30 AM", title: "Brian", status: "done" }];
    const all = mergedBookings({ clients: [brian], bookings: manual, ...range });
    expect(all.filter((b) => b.date === "2026-12-23")).toHaveLength(1);
    expect(all.find((b) => b.date === "2026-12-23").status).toBe("done");
    expect(all.find((b) => b.date === "2026-12-24").auto).toBe(true);
  });

  it("reschedule exception suppresses the old recurring slot", () => {
    const manual = [{
      id: "m2", clientId: "brian", date: "2026-12-23", day: "Wed", time: "7:30 AM", title: "Brian",
      replaces: { clientId: "brian", date: "2026-12-23", time: "6:30 AM" },
    }];
    const all = mergedBookings({ clients: [brian], bookings: manual, ...range });
    const wed = all.filter((b) => b.date === "2026-12-23");
    expect(wed).toHaveLength(1);
    expect(wed[0].time).toBe("7:30 AM");
  });

  it("ledger used/cancelled drives status", () => {
    const client = { ...brian, sessionLedger: { windowHours: 10, events: [
      { id: "e1", type: "used", date: "2026-12-23", time: "6:30 AM" },
      { id: "e2", type: "cancelled", date: "2026-12-24", time: "8:00 PM", late: false, decision: "free" },
    ] } };
    const all = mergedBookings({ clients: [client], bookings: [], ...range });
    expect(all.find((b) => b.date === "2026-12-23").status).toBe("done");
    expect(all.find((b) => b.date === "2026-12-24").status).toBe("cancelled");
  });

  it("detects overlap conflicts and offers nearest free slot", () => {
    const existing = [{ id: "x", date: "2026-12-23", time: "6:00 PM", duration: 60, status: "scheduled", title: "Deepak" }];
    const candidate = { id: "y", date: "2026-12-23", time: "6:30 PM", duration: 60 };
    expect(conflictsFor(candidate, existing)).toHaveLength(1);
    expect(nearestFreeSlot(candidate, existing)).toBe("7:00 PM");
    expect(conflictsFor({ ...candidate, time: "7:00 PM" }, existing)).toHaveLength(0);
  });

  it("builds a finite weekly series ending after N", () => {
    const occ = seriesOccurrences({ startDate: "2026-12-23", days: ["Wed", "Fri"], count: 4, time: "6:00 PM" });
    expect(occ.map((o) => o.date)).toEqual(["2026-12-23", "2026-12-25", "2026-12-30", "2027-01-01"]);
  });

  it("warns when the package cannot cover the series", () => {
    const low = { ...brian, packages: [{ id: "p", total: 12, used: 10, paid: true }] };
    expect(packageWarning(low, 8).text).toContain("2 left");
    expect(packageWarning(brian, 8)).toBeNull();
    expect(paymentLabel(low)).toBe("Renew soon");
  });

  it("10-hour cancel policy deducts only inside the window", () => {
    const booking = { date: "2026-12-24", time: "8:00 PM" };
    expect(cancelPolicy(booking, new Date("2026-12-23T09:00:00")).deducts).toBe(false);
    expect(cancelPolicy(booking, new Date("2026-12-24T12:00:00")).deducts).toBe(true);
  });

  it("collapses the split-day gap into one free row", () => {
    const gaps = freeGaps([
      { id: "a", time: "6:30 AM", duration: 60, status: "scheduled" },
      { id: "b", time: "6:00 PM", duration: 60, status: "scheduled" },
    ]);
    expect(gaps).toEqual([{ from: "7:30 AM", to: "6:00 PM", minutes: 630, afterId: "a" }]);
  });
});
