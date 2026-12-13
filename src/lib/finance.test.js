import { describe, expect, it } from "vitest";
import {
  DEFAULT_SPLIT, addTransaction, allocationForTransaction, avgRevenuePerSession,
  breakEvenSessions, bucketBalances, clientFinanceRows, expenseCategoryTotals,
  makeTransaction, normalizeFinanceState, owedByClients, removeTransaction,
  renewalPipeline, sessionsDelivered, shiftMonth, summarizeAllocations,
  summarizeMonth, updateFinanceSettings, validateSplit,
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

describe("auto-split settings (Phase 2)", () => {
  it("defaults to 75/15/5/5 with reserve targets for legacy Phase 1 state", () => {
    const state = normalizeFinanceState({ settings: { usdToAed: 3.67 }, transactions: [] });
    expect(state.settings.split).toEqual(DEFAULT_SPLIT);
    expect(state.settings.reserveTargets.taxReserve).toBeGreaterThan(0);
  });

  it("validates percentages sum to 100 and refuses to save invalid splits", () => {
    expect(validateSplit({ ownerPay: 70, businessExpenses: 20, taxReserve: 5, growthBuffer: 5 }).valid).toBe(true);
    expect(validateSplit({ ownerPay: 70, businessExpenses: 20, taxReserve: 5, growthBuffer: 4 }).valid).toBe(false);
    const bad = updateFinanceSettings(null, { split: { ownerPay: 90, businessExpenses: 20, taxReserve: 5, growthBuffer: 5 } });
    expect(bad.saved).toBe(false);
    expect(bad.state.settings.split).toEqual(DEFAULT_SPLIT);
    const good = updateFinanceSettings(null, {
      split: { ownerPay: 70, businessExpenses: 20, taxReserve: 5, growthBuffer: 5 },
      reserveTargets: { taxReserve: 8000, growthBuffer: 4000 },
    });
    expect(good.saved).toBe(true);
    expect(good.state.settings.split.ownerPay).toBe(70);
    expect(good.state.settings.reserveTargets).toEqual({ taxReserve: 8000, growthBuffer: 4000 });
  });

  it("falls back to default split when stored settings are malformed", () => {
    const state = normalizeFinanceState({ settings: { split: { ownerPay: 10 } }, transactions: [] });
    expect(state.settings.split).toEqual(DEFAULT_SPLIT);
  });
});

describe("allocations (Phase 2)", () => {
  it("snapshots the split onto new income; changing settings does not rewrite it", () => {
    const first = addTransaction(null, tx({ id: "1", amount: 10000 }));
    expect(first.state.transactions[0].split).toEqual(DEFAULT_SPLIT);
    const changed = updateFinanceSettings(first.state, {
      split: { ownerPay: 50, businessExpenses: 30, taxReserve: 10, growthBuffer: 10 },
    }).state;
    // Old payment still allocates 75/15/5/5...
    expect(allocationForTransaction(changed.transactions[0]))
      .toEqual({ ownerPay: 7500, businessExpenses: 1500, taxReserve: 500, growthBuffer: 500 });
    // ...while a new payment uses the new percentages.
    const second = addTransaction(changed, tx({ id: "2", amount: 10000, date: "2026-12-06" }));
    expect(allocationForTransaction(second.state.transactions.find((t) => t.id === "2")))
      .toEqual({ ownerPay: 5000, businessExpenses: 3000, taxReserve: 1000, growthBuffer: 1000 });
  });

  it("allocates legacy Phase 1 income (no snapshot) with the frozen default split", () => {
    const legacy = makeTransaction({ id: "old", type: "income", amount: 20000, date: "2026-11-15" });
    expect(legacy.split).toBeNull();
    expect(allocationForTransaction(legacy))
      .toEqual({ ownerPay: 15000, businessExpenses: 3000, taxReserve: 1000, growthBuffer: 1000 });
  });

  it("allocations always sum exactly to the payment, residue to owner pay", () => {
    const odd = tx({ amount: 333.33, split: { ownerPay: 33.33, businessExpenses: 33.33, taxReserve: 16.67, growthBuffer: 16.67 } });
    const alloc = allocationForTransaction(odd);
    const sum = Object.values(alloc).reduce((a, v) => a + v, 0);
    expect(Math.round(sum * 100) / 100).toBe(333.33);
  });

  it("deleting income removes its allocations", () => {
    const { state } = addTransaction(null, tx({ id: "1", amount: 10000 }));
    expect(summarizeAllocations(state.transactions).ownerPay).toBe(7500);
    expect(summarizeAllocations(removeTransaction(state, "1").transactions).ownerPay).toBe(0);
  });
});

describe("bucket balances + transfers (Phase 2)", () => {
  const transfer = (over = {}) => makeTransaction({
    id: over.id || `x${Math.random()}`, type: "transfer", bucket: "ownerPay",
    amount: 1000, currency: "AED", date: "2026-12-10", ...over,
  });

  it("owner pay available = allocated minus taken, month and all-time", () => {
    const rows = [
      tx({ id: "i1", amount: 20000, date: "2026-11-05" }),
      tx({ id: "i2", amount: 10000, date: "2026-12-05" }),
      transfer({ id: "w1", amount: 15000, date: "2026-11-20" }),
      transfer({ id: "w2", amount: 3000, date: "2026-12-10" }),
    ];
    const b = bucketBalances(rows, "2026-12");
    expect(b.ownerPayAllocatedMonth).toBe(7500);
    expect(b.ownerPayTakenMonth).toBe(3000);
    expect(b.ownerPayAvailable).toBe(22500 - 18000);
  });

  it("reserve use reduces the reserve balance without counting as burn or spend", () => {
    const rows = [
      tx({ id: "i1", amount: 20000 }),
      transfer({ id: "r1", bucket: "taxReserve", amount: 400 }),
      transfer({ id: "r2", bucket: "growthBuffer", amount: 1000 }),
    ];
    const b = bucketBalances(rows, "2026-12");
    expect(b.taxReserveBalance).toBe(600);
    expect(b.growthBufferBalance).toBe(0);
    const s = summarizeMonth(rows, "2026-12");
    expect(s.businessBurn).toBe(0);
    expect(s.personalSpend).toBe(0);
    expect(s.net).toBe(20000);
  });

  it("business headroom compares expenses allocation with actual burn", () => {
    const rows = [
      tx({ id: "i1", amount: 20000 }),
      tx({ id: "e1", type: "expense", scope: "business", amount: 3600, category: "Gym / facility fees" }),
    ];
    const b = bucketBalances(rows, "2026-12");
    expect(b.businessAllocatedMonth).toBe(3000);
    expect(b.businessHeadroomMonth).toBe(-600);
  });

  it("normalizes transfers with a bucket and a readable category", () => {
    const t = transfer({ bucket: "taxReserve" });
    expect(t.type).toBe("transfer");
    expect(t.bucket).toBe("taxReserve");
    expect(t.category).toContain("Tax");
    expect(t.split).toBeNull();
  });
});
