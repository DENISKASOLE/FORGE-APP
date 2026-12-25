import { describe, it, expect } from "vitest";
import {
  desktopBusinessSnapshot, desktopClientRow, filterDesktopRows, sortDesktopRows, groupReviewQueue, reviewCategoryOf, desktopBusinessRows,
} from "./desktopCoachModel.js";

const now = new Date("2026-12-25T09:00:00");
const arun = {
  id: "a", name: "Arun", email: "arun@example.com", phone: "971500000001",
  clientType: "1:1", goal: "Fat loss",
  packages: [{ id: "p1", total: 12, used: 9 }],
  schedule: [], paymentDueDate: null, paymentPaid: false,
  trainingLogs: { sessions: [{ status: "completed", date: "2026-12-24" }] },
};
const umma = {
  id: "u", name: "Umma", clientType: "Self-guided", goal: "Strength",
  packages: [], schedule: [], paymentDueDate: "2026-12-20", paymentPaid: false,
  trainingLogs: { sessions: [] },
};
const brian = {
  id: "b", name: "Brian", clientType: "Online", goal: "Muscle",
  packages: [{ id: "p2", total: 36, used: 0 }],
  schedule: [], paymentDueDate: null, paymentPaid: true,
  trainingLogs: { sessions: [{ status: "completed", date: "2026-12-25" }] },
};

describe("desktop coach client rows", () => {
  it("reuses package ledger and payment truth", () => {
    const row = desktopClientRow(arun, null, now);
    expect(row.sessionsLabel).toBe("3 / 12");
    expect(row.type).toBe("In person");
    expect(row.lastWorkoutLabel).toBe("Yesterday");
    expect(row.statusLabel).toBe("Active");
    expect(desktopClientRow(umma, null, now).payment.label).toContain("Overdue");
  });

  it("filters by type, needs-you and search text", () => {
    const rows = [
      desktopClientRow(arun, { rank: 2, reason: "Renew soon", detail: "3 sessions left" }, now),
      desktopClientRow(umma, null, now),
      desktopClientRow(brian, null, now),
    ];
    expect(filterDesktopRows(rows, { filter: "needs" }).map((r) => r.name)).toEqual(["Arun"]);
    expect(filterDesktopRows(rows, { filter: "Self-guided" }).map((r) => r.name)).toEqual(["Umma"]);
    expect(filterDesktopRows(rows, { query: "971500000001" }).map((r) => r.name)).toEqual(["Arun"]);
    expect(filterDesktopRows(rows, { query: "fat" }).map((r) => r.name)).toEqual(["Arun"]);
  });

  it("sorts needs-first, by name and by sessions left", () => {
    const rows = [
      desktopClientRow(brian, null, now),
      desktopClientRow(arun, { rank: 0, reason: "Payment due", detail: "" }, now),
      desktopClientRow(umma, null, now),
    ];
    expect(sortDesktopRows(rows, "needs")[0].name).toBe("Arun");
    expect(sortDesktopRows(rows, "name").map((r) => r.name)).toEqual(["Arun", "Brian", "Umma"]);
    expect(sortDesktopRows(rows, "sessions")[0].name).toBe("Arun");
    expect(sortDesktopRows(rows, "last")[0].name).toBe("Brian");
  });

  it("snapshot counts renewals, payments and sessions left", () => {
    const rows = [arun, umma, brian].map((c) => desktopClientRow(c, null, now));
    const snap = desktopBusinessSnapshot(rows, [{ id: "n1" }, { id: "n2" }]);
    expect(snap).toEqual({
      clients: 3, renewSoon: 1, paymentsAttention: 1, toReview: 2, sessionsLeftTotal: 39,
    });
  });
});

describe("desktop phase 2 model", () => {
  it("groups the review queue by category with urgent counts", () => {
    const notifs = [
      { id: "1", type: "payment", severity: 0 },
      { id: "2", type: "no_nutrition_log", severity: 4 },
      { id: "3", type: "exercise", severity: 4 },
      { id: "4", type: "mystery", severity: 3 },
    ];
    const groups = groupReviewQueue(notifs);
    expect(groups.find((g) => g.key === "payment")).toMatchObject({ count: 1, urgent: 1 });
    expect(groups.find((g) => g.key === "nutrition").count).toBe(1);
    expect(groups.find((g) => g.key === "training").count).toBe(1);
    expect(reviewCategoryOf(notifs[3])).toBe("other");
  });
  it("business rows put overdue and renew-soon first", () => {
    const rows = [brian, arun, umma].map((c) => desktopClientRow(c, null, now));
    const sorted = desktopBusinessRows(rows);
    expect(sorted[0].name).toBe("Umma"); // payment overdue
    expect(sorted[1].name).toBe("Arun"); // 3 left
  });
});
