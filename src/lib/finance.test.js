import { describe, expect, it } from "vitest";
import {
  addTransaction, avgRevenuePerSession, breakEvenSessions, clientFinanceRows,
  expenseCategoryTotals, makeTransaction, normalizeFinanceState, owedByClients,
  removeTransaction, renewalPipeline, sessionsDelivered, shiftMonth, summarizeMonth,
} from "./finance.js";

const tx = (over = {}) => makeTransaction({
  id: over.id || `t${Math.random()}`, type: "income", amount: 1000, currency: "AED",
  date: "2026-12-05", category: "Package", ...over,
});

describe("normalizeFinanceState", () => {
  it("handles empty / malformed state without seeding anything", () => {
    expect(normalizeFinanceState(null).transactions).toEqual([]);
    expect(normalizeFinanceState({}).transactions).toEqual([]);
    expect(normalizeFinanceState({ transactions: "nope" }).transactions).toEqual([]);
  });

  it("converts USD to AED base amount and forces income to business scope", () => {
    const state = normalizeFinanceState({ transactions: [
      { id: "a", type: "income", scope: "personal", amount: 100, currency: "USD", exchangeRate: 3.67, date: "2026-12-01" },
    ] });
    expect(state.transactions[0].baseAmount).toBe(367);
    expect(state.transactions[0].scope).toBe("business");
  });

  it("drops zero-amount rows and sorts newest first", () => {
    const state = normalizeFinanceState({ transactions: [
      tx({ id: "old", date: "2026-11-01" }), tx({ id: "zero", amount: 0 }), tx({ id: "new", date: "2026-12-02" }),
    ] });
    expect(state.transactions.map((t) => t.id)).toEqual(["new", "old"]);
  });
});

describe("addTransaction / removeTransaction", () => {
  it("dedupes by dedupeKey so re-marking paid cannot double count", () => {
    const first = addTransaction(null, tx({ id: "1", dedupeKey: "package:p1" }));
    const second = addTransaction(first.state, tx({ id: "2", dedupeKey: "package:p1" }));
    expect(first.added).toBe(true);
    expect(second.added).toBe(false);
    expect(second.state.transactions).toHaveLength(1);
  });

  it("removes by id", () => {
    const { state } = addTransaction(null, tx({ id: "1" }));
    expect(removeTransaction(state, "1").transactions).toEqual([]);
  });
});

describe("summarizeMonth", () => {
  it("splits revenue, business burn and personal spend for one month only", () => {
    const rows = [
      tx({ amount: 3600 }),
      tx({ type: "expense", scope: "business", amount: 1200, category: "Gym / facility fees" }),
      tx({ type: "expense", scope: "personal", amount: 420, category: "Food & groceries" }),
      tx({ amount: 9999, date: "2026-11-30" }),
    ];
    const s = summarizeMonth(rows, "2026-12");
    expect(s.revenue).toBe(3600);
    expect(s.businessBurn).toBe(1200);
    expect(s.personalSpend).toBe(420);
    expect(s.net).toBe(2400);
  });

  it("is all zeros with no ledger history (existing paid packages don't count)", () => {
    const s = summarizeMonth([], "2026-12");
    expect([s.revenue, s.businessBurn, s.net]).toEqual([0, 0, 0]);
  });
});

describe("expenseCategoryTotals", () => {
  it("groups and sorts business burn by category", () => {
    const rows = [
      tx({ type: "expense", amount: 650, category: "Transport" }),
      tx({ type: "expense", amount: 1200, category: "Gym / facility fees" }),
      tx({ type: "expense", amount: 150, category: "Transport" }),
      tx({ type: "expense", scope: "personal", amount: 5000, category: "Rent" }),
    ];
    expect(expenseCategoryTotals(rows, "2026-12")).toEqual([
      { category: "Gym / facility fees", total: 1200 },
      { category: "Transport", total: 800 },
    ]);
  });
});

describe("owedByClients", () => {
  const clients = [
    { id: "c1", name: "Sara", packages: [
      { id: "p1", name: "12-pack", total: 12, used: 8, price: 3600, paid: true },
      { id: "p2", name: "8-pack", total: 8, used: 0, price: 2800, paid: false },
    ] },
    { id: "c2", name: "Online Omar", clientType: "Online", price: 250, paymentPaid: false, paymentDueDate: "2026-12-20", packages: [] },
    { id: "c3", name: "No due date", clientType: "Online", price: 250, paymentPaid: false, paymentDueDate: "", packages: [] },
    { id: "c4", name: "Paid up", clientType: "Online", price: 250, paymentPaid: true, paymentDueDate: "2026-12-20", packages: [] },
  ];

  it("counts unpaid packages and scheduled unpaid monthly prices, converted to AED", () => {
    const owed = owedByClients(clients, 3.67);
    expect(owed.items).toHaveLength(2);
    expect(owed.total).toBe(2800 + 917.5);
  });
});

describe("renewalPipeline", () => {
  it("includes monthly dues in the window and packages with <=2 sessions left", () => {
    const clients = [
      { id: "c1", name: "Sara", packages: [{ id: "p1", name: "12-pack", total: 12, used: 11, price: 3600, paid: true }] },
      { id: "c2", name: "Ahmed", packages: [{ id: "p2", name: "8-pack", total: 8, used: 2, price: 2800, paid: true }] },
      { id: "c3", name: "Online", clientType: "Online", price: 100, paymentPaid: false, paymentDueDate: "2026-12-20", packages: [] },
      { id: "c4", name: "Far away", clientType: "Online", price: 100, paymentPaid: false, paymentDueDate: "2027-02-01", packages: [] },
    ];
    const pipe = renewalPipeline(clients, { today: "2026-12-13", days: 14, usdToAed: 3.67 });
    expect(pipe.items.map((i) => i.clientId).sort()).toEqual(["c1", "c3"]);
    expect(pipe.total).toBe(3600 + 367);
  });
});

describe("sessions / averages / break-even", () => {
  it("counts used ledger events in the month", () => {
    const clients = [
      { sessionLedger: { events: [
        { type: "used", date: "2026-12-02" }, { type: "used", date: "2026-12-09" },
        { type: "cancelled", date: "2026-12-10" }, { type: "used", date: "2026-11-30" },
      ] } },
      { sessionLedger: null },
    ];
    expect(sessionsDelivered(clients, "2026-12")).toBe(2);
  });

  it("handles zero sessions / zero burn without dividing by zero", () => {
    expect(avgRevenuePerSession(1000, 0)).toBeNull();
    expect(breakEvenSessions(3000, null)).toBeNull();
    expect(breakEvenSessions(0, 300)).toBe(0);
    expect(breakEvenSessions(3000, 323)).toBe(10);
  });
});

describe("clientFinanceRows + shiftMonth", () => {
  it("combines logged revenue and owed per client", () => {
    const clients = [{ id: "c1", name: "Sara", packages: [{ id: "p1", price: 700, paid: false, total: 8, used: 0 }] }];
    const rows = clientFinanceRows(clients, [tx({ clientId: "c1", amount: 3600 })], "2026-12");
    expect(rows).toEqual([{ clientId: "c1", clientName: "Sara", clientType: "1:1", revenue: 3600, owed: 700 }]);
  });

  it("shifts months across year boundaries", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  });
});
