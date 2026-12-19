import { describe, expect, it } from "vitest";
import {
  DEFAULT_PERSONAL_PLAN, DEFAULT_SPLIT, PROFIT_FIRST_SPLIT, addTransaction, allocationForTransaction,
  businessKpis, comingUp, personalSpendHeatmap, safeToSpend, spendingPace,
  avgRevenuePerSession, breakEvenSessions, bucketBalances, clientFinanceRows,
  effectivePersonalBucket, expenseCategoryTotals, fixedCostsPlan,
  makeTransaction, normalizeFinanceState, owedByClients, personalBucketForCategory,
  personalPlanForMonth, personalSummary, removeTransaction, renewalPipeline,
  incomeForecast, monthlyMoneyReport, recentMonthlyBurn, recentSessionVolume,
  sessionsDelivered, shiftMonth, simulatePriceChange, summarizeAllocations,
  summarizeMonth, transactionsToCsv, unrecordedPayments, paymentMethodLabel, PAYMENT_METHODS,
  updateFinanceSettings, updatePersonalPlan, updatePersonalSettings,
  validatePersonalPlan, validateSplit,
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
      .toEqual({ profit: 0, ownerPay: 7500, businessExpenses: 1500, taxReserve: 500, growthBuffer: 500 });
    // ...while a new payment uses the new percentages.
    const second = addTransaction(changed, tx({ id: "2", amount: 10000, date: "2026-12-06" }));
    expect(allocationForTransaction(second.state.transactions.find((t) => t.id === "2")))
      .toEqual({ profit: 0, ownerPay: 5000, businessExpenses: 3000, taxReserve: 1000, growthBuffer: 1000 });
  });

  it("allocates legacy Phase 1 income (no snapshot) with the frozen default split", () => {
    const legacy = makeTransaction({ id: "old", type: "income", amount: 20000, date: "2026-11-15" });
    expect(legacy.split).toBeNull();
    expect(allocationForTransaction(legacy))
      .toEqual({ profit: 0, ownerPay: 15000, businessExpenses: 3000, taxReserve: 1000, growthBuffer: 1000 });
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

describe("Conscious Spending Plan settings (Phase 3)", () => {
  it("defaults to Ramit's 55/10/10/25 with vaults and worry-free number for legacy state", () => {
    const state = normalizeFinanceState({ settings: { split: DEFAULT_SPLIT }, transactions: [] });
    expect(personalPlanForMonth(state.settings.personal, "2026-12")).toEqual(DEFAULT_PERSONAL_PLAN);
    expect(state.settings.personal.vaults.map((v) => v.name)).toEqual(["Emergency fund", "Travel", "Gifts"]);
    expect(state.settings.personal.worryFreeNumber).toBe(50);
    expect(state.settings.personal.fixedItems.every((i) => i.amount === 0)).toBe(true);
  });

  it("validates sum to 100 and warns (without blocking) outside Ramit's ranges", () => {
    expect(validatePersonalPlan(DEFAULT_PERSONAL_PLAN)).toMatchObject({ valid: true, warnings: [] });
    const out = validatePersonalPlan({ fixedCosts: 70, investments: 5, savingsGoals: 5, guiltFree: 20 });
    expect(out.valid).toBe(true);
    expect(out.warnings.map((w) => w.key)).toEqual(["fixedCosts", "investments"]);
    expect(validatePersonalPlan({ fixedCosts: 55, investments: 10, savingsGoals: 10, guiltFree: 20 }).valid).toBe(false);
    const bad = updatePersonalPlan(null, { fixedCosts: 90, investments: 10, savingsGoals: 10, guiltFree: 25 }, "2026-12");
    expect(bad.saved).toBe(false);
  });

  it("plan changes are month-effective and never rewrite past months", () => {
    const saved = updatePersonalPlan(null, { fixedCosts: 50, investments: 15, savingsGoals: 10, guiltFree: 25 }, "2027-01");
    expect(saved.saved).toBe(true);
    const personal = saved.state.settings.personal;
    expect(personalPlanForMonth(personal, "2026-12")).toEqual(DEFAULT_PERSONAL_PLAN);
    expect(personalPlanForMonth(personal, "2027-01").fixedCosts).toBe(50);
    expect(personalPlanForMonth(personal, "2027-06").investments).toBe(15);
  });

  it("fixed-cost plan adds Ramit's 15% buffer", () => {
    const plan = fixedCostsPlan([
      { id: "a", label: "Rent", amount: 4500 }, { id: "b", label: "Groceries", amount: 1500 },
      { id: "c", label: "Utilities", amount: 1000 },
    ]);
    expect(plan.subtotal).toBe(7000);
    expect(plan.buffer).toBe(1050);
    expect(plan.total).toBe(8050);
  });
});

describe("personal summary (Phase 3)", () => {
  const ownerPay = (amount, date = "2026-12-10") => makeTransaction({
    id: `op${amount}${date}`, type: "transfer", bucket: "ownerPay", amount, currency: "AED", date,
  });
  const personalExpense = (over = {}) => makeTransaction({
    id: over.id || `pe${Math.random()}`, type: "expense", scope: "personal",
    amount: 100, currency: "AED", date: "2026-12-11", category: "Rent", ...over,
  });
  const contribution = (over = {}) => makeTransaction({
    id: over.id || `ct${Math.random()}`, type: "contribution", contributionBucket: "investments",
    amount: 500, currency: "AED", date: "2026-12-12", ...over,
  });

  it("splits owner pay received into the four buckets, exactly summing to base", () => {
    const s = personalSummary([ownerPay(15000)], null, "2026-12");
    expect(s.projected).toBe(false);
    expect(s.base).toBe(15000);
    expect(s.buckets.fixedCosts.allocation).toBe(8250);
    expect(s.buckets.investments.allocation).toBe(1500);
    expect(s.buckets.savingsGoals.allocation).toBe(1500);
    expect(s.buckets.guiltFree.allocation).toBe(3750);
    expect(s.guiltFreeRemaining).toBe(3750);
  });

  it("projects from owner pay available when none was taken yet, clearly flagged", () => {
    const rows = [tx({ id: "i1", amount: 20000 })]; // 75% owner pay = 15000 available
    const s = personalSummary(rows, null, "2026-12");
    expect(s.projected).toBe(true);
    expect(s.received).toBe(0);
    expect(s.base).toBe(15000);
    expect(s.buckets.guiltFree.allocation).toBe(3750);
  });

  it("guilt-free remaining subtracts only guilt-free spending; legacy categories infer buckets", () => {
    const rows = [
      ownerPay(15000),
      personalExpense({ id: "rent", amount: 4500, category: "Rent" }), // legacy, no bucket
      personalExpense({ id: "dinner", amount: 725, category: "Dining out" }),
      personalExpense({ id: "health", amount: 300, category: "Health" }), // ambiguous
      personalExpense({ id: "gift", amount: 275, category: "Other personal", personalBucket: "guiltFree" }),
    ];
    const s = personalSummary(rows, null, "2026-12");
    expect(s.buckets.fixedCosts.actual).toBe(4500);
    expect(s.buckets.guiltFree.actual).toBe(1000);
    expect(s.guiltFreeRemaining).toBe(2750);
    expect(s.uncategorizedPersonal).toBe(300);
    expect(personalBucketForCategory("Shopping")).toBe("guiltFree");
    expect(effectivePersonalBucket(rows[3])).toBeNull();
  });

  it("contributions count toward investments/vaults without double-counting as spend", () => {
    const state = updatePersonalSettings(null, {});
    const vault = state.settings.personal.vaults[0];
    const rows = [
      ownerPay(15000),
      contribution({ id: "inv1", amount: 1500 }),
      contribution({ id: "inv0", amount: 1000, date: "2026-11-12" }),
      contribution({ id: "sav1", contributionBucket: "savingsGoals", vaultId: vault.id, vaultName: vault.name, amount: 800 }),
    ];
    const s = personalSummary(rows, state.settings.personal, "2026-12");
    expect(s.buckets.investments.actual).toBe(1500);
    expect(s.buckets.investments.totalContributed).toBe(2500);
    expect(s.buckets.savingsGoals.actual).toBe(800);
    expect(s.vaults[0]).toMatchObject({ balance: 800, contributedMonth: 800 });
    expect(s.vaults[0].progress).toBeCloseTo(800 / 20000);
    expect(s.personalSpendMonth).toBe(0);
    expect(summarizeMonth(rows, "2026-12").personalSpend).toBe(0);
  });

  it("backward compatible: Phase 1-2 state and personal expenses load unchanged", () => {
    const state = normalizeFinanceState({
      settings: { usdToAed: 3.67, split: DEFAULT_SPLIT },
      transactions: [
        { id: "old", type: "expense", scope: "personal", amount: 420, currency: "AED", date: "2026-12-03", category: "Food & groceries" },
      ],
    });
    expect(state.transactions[0].personalBucket).toBeNull();
    expect(personalSummary(state.transactions, state.settings.personal, "2026-12").buckets.fixedCosts.actual).toBe(420);
  });
});

describe("monthly money report (Phase 4)", () => {
  const clients = [{ id: "c1", name: "Sara", sessionLedger: { events: [
    { type: "used", date: "2026-12-02" }, { type: "used", date: "2026-12-09" },
    { type: "used", date: "2026-11-04" },
  ] } }];
  const rows = [
    tx({ id: "r1", amount: 3600, clientId: "c1", clientName: "Sara" }),
    tx({ id: "r0", amount: 2400, date: "2026-11-05", clientId: "c1", clientName: "Sara" }),
    tx({ id: "b1", type: "expense", scope: "business", amount: 1200, category: "Gym / facility fees" }),
    tx({ id: "b0", type: "expense", scope: "business", amount: 1000, date: "2026-11-06", category: "Transport" }),
    tx({ id: "op1", type: "transfer", bucket: "ownerPay", amount: 2000, date: "2026-12-10" }),
    tx({ id: "inv1", type: "contribution", contributionBucket: "investments", amount: 200, date: "2026-12-11" }),
    tx({ id: "sav1", type: "contribution", contributionBucket: "savingsGoals", amount: 300, date: "2026-12-11" }),
    tx({ id: "g1", type: "expense", scope: "personal", personalBucket: "guiltFree", amount: 150, category: "Dining out" }),
  ];

  it("compares months with honest deltas and derived rates", () => {
    const report = monthlyMoneyReport(rows, clients, null, "2026-12");
    expect(report.current.revenue).toBe(3600);
    expect(report.previous.revenue).toBe(2400);
    expect(report.changes.revenue).toEqual({ delta: 1200, pct: 50 });
    expect(report.current.net).toBe(2400);
    expect(report.current.ownerPayTaken).toBe(2000);
    expect(report.current.contributions).toBe(500);
    expect(report.current.savingsRate).toBe(25);
    expect(report.current.sessions).toBe(2);
    expect(report.current.avgRevenuePerSession).toBe(1800);
    expect(report.current.bestClient).toMatchObject({ clientName: "Sara", revenue: 3600 });
    expect(report.current.biggestExpense).toMatchObject({ category: "Gym / facility fees", total: 1200 });
    expect(report.current.guiltFreeSpent).toBe(150);
    expect(report.current.guiltFreeRemaining).toBe(350); // 25% of 2000 - 150
  });

  it("returns null percentages/rates instead of fake precision with no history", () => {
    const report = monthlyMoneyReport([], [], null, "2026-12");
    expect(report.hasData).toBe(false);
    expect(report.changes.revenue.pct).toBeNull();
    expect(report.current.savingsRate).toBeNull();
    expect(report.current.avgRevenuePerSession).toBeNull();
    expect(report.current.bestClient).toBeNull();
    expect(report.current.guiltFreeRemaining).toBeNull();
  });
});

describe("forecast (Phase 4)", () => {
  it("projects monthly dues every 30 days and low packages once within 30 days", () => {
    const clients = [
      { id: "c1", name: "Sara", packages: [{ id: "p1", name: "12-pack", total: 12, used: 11, price: 3600, paid: true }] },
      { id: "c2", name: "Online", clientType: "Online", price: 100, paymentPaid: false, paymentDueDate: "2026-12-20", packages: [] },
      { id: "c3", name: "Paid online", clientType: "Online", price: 100, paymentPaid: true, paymentDueDate: "2027-01-05", packages: [] },
    ];
    const rows = [
      tx({ id: "b1", type: "expense", amount: 900, date: "2026-11-10", category: "Transport" }),
      tx({ id: "b2", type: "expense", amount: 1100, date: "2026-10-10", category: "Transport" }),
    ];
    const f = incomeForecast(clients, rows, { today: "2026-12-13", usdToAed: 3.67 });
    const [d30, d60, d90] = f.horizons;
    expect(d30.packageIncome).toBe(3600);
    expect(d30.monthlyIncome).toBe(734); // due in 7d and 23d, next cycle beyond 30
    expect(d30.expectedIncome).toBe(4334);
    expect(f.burnAverage).toBe(1000);
    expect(d30.expectedBurn).toBe(1000);
    expect(d30.expectedNet).toBe(3334);
    expect(d60.packageIncome).toBe(3600); // not repeated
    expect(d60.expectedBurn).toBe(2000);
    expect(d90.expectedIncome).toBeGreaterThan(d60.expectedIncome);
    expect(f.assumptions.length).toBeGreaterThan(0);
  });

  it("shows no burn/net without expense history and no income without clients", () => {
    const f = incomeForecast([], [], { today: "2026-12-13" });
    expect(f.hasData).toBe(false);
    expect(f.horizons[0].expectedIncome).toBe(0);
    expect(f.horizons[0].expectedBurn).toBeNull();
    expect(f.horizons[0].expectedNet).toBeNull();
    expect(recentMonthlyBurn([], "2026-12").average).toBeNull();
  });
});

describe("price simulator (Phase 4)", () => {
  it("projects monthly/annual impact and break-even change", () => {
    const s = simulatePriceChange({ sessionsPerMonth: 60, currentPrice: 300, newPrice: 350, businessBurnMonthly: 3000 });
    expect(s.monthlyDelta).toBe(3000);
    expect(s.annualDelta).toBe(36000);
    expect(s.projectedMonthlyRevenue).toBe(21000);
    expect(s.breakEvenBefore).toBe(10);
    expect(s.breakEvenAfter).toBe(9);
  });

  it("handles price cuts and zero volume", () => {
    expect(simulatePriceChange({ sessionsPerMonth: 0, currentPrice: 300, newPrice: 250 }).monthlyDelta).toBe(0);
    expect(simulatePriceChange({ sessionsPerMonth: 40, currentPrice: 300, newPrice: 250 }).monthlyDelta).toBe(-2000);
    const clients = [{ sessionLedger: { events: [
      { type: "used", date: "2026-10-02" }, { type: "used", date: "2026-12-02" }, { type: "used", date: "2026-12-03" },
    ] } }];
    expect(recentSessionVolume(clients, "2026-12", 3)).toMatchObject({ total: 3, averagePerMonth: 1 });
  });
});

describe("CSV export (Phase 4)", () => {
  it("escapes commas, quotes, newlines and formula injection", () => {
    const csv = transactionsToCsv([
      tx({ id: "1", clientName: 'Sara "S", Jr.', note: "=SUM(A1:A2)\nhello", amount: 100, currency: "USD", exchangeRate: 3.67 }),
    ]);
    const lines = csv.split("\r\n");
    expect(lines[0]).toContain("base_amount_aed");
    expect(csv).toContain('"Sara ""S"", Jr."');
    expect(csv).toContain("'=SUM(A1:A2)");
    expect(csv).toContain("367");
  });

  it("exports header only for no rows", () => {
    expect(transactionsToCsv([]).split("\r\n")).toHaveLength(1);
  });
});

describe("unrecorded payments reconciliation (Phase 4)", () => {
  const clients = [
    { id: "c1", name: "Sara", packages: [
      { id: "p1", name: "12-pack", total: 12, used: 4, price: 3600, paid: true },
      { id: "p2", name: "8-pack", total: 8, used: 0, price: 2800, paid: true },
      { id: "p3", name: "Unpaid", total: 8, used: 0, price: 2000, paid: false },
    ] },
    { id: "c2", name: "Online Omar", clientType: "Online", price: 250, paymentPaid: true,
      paymentDueDate: "2027-01-10", profile: { lastPaidAt: "2026-12-11T10:00:00.000Z" }, packages: [] },
    { id: "c3", name: "Coach marked", clientType: "Online", price: 200, paymentPaid: true,
      paymentDueDate: "2026-12-20", packages: [] },
  ];

  it("finds paid packages/monthly with no ledger entry, with deduped record inputs", () => {
    const rows = [
      tx({ id: "x1", dedupeKey: "package:p2", packageId: "p2", amount: 2800 }),
      tx({ id: "x2", dedupeKey: "monthly:c3:2026-12-20", clientId: "c3", amount: 200, currency: "USD", category: "Monthly coaching" }),
    ];
    const found = unrecordedPayments(clients, rows, { today: "2026-12-13", usdToAed: 3.67 });
    expect(found.items.map((i) => i.key)).toEqual(["package:p1", "monthly:c2:2026-12-11"]);
    expect(found.total).toBe(3600 + 917.5);
    expect(found.items[1].transaction).toMatchObject({
      date: "2026-12-11", method: "Cash", dedupeKey: "monthly:c2:2026-12-11",
    });
    // Recording then re-checking clears the item (no double count).
    const after = addTransaction({ transactions: rows }, found.items[0].transaction);
    expect(after.added).toBe(true);
    expect(unrecordedPayments(clients, after.state.transactions, { today: "2026-12-13" }).items.map((i) => i.key))
      .toEqual(["monthly:c2:2026-12-11"]);
  });

  it("cash is the default method and retired methods stay readable as Payment", () => {
    expect(PAYMENT_METHODS[0]).toBe("Cash");
    expect(paymentMethodLabel("Cash")).toBe("Cash");
    expect(paymentMethodLabel("Some retired method")).toBe("Payment");
    expect(paymentMethodLabel("")).toBe("");
  });

  it("does not flag a manually logged monthly payment near the paid date", () => {
    const rows = [tx({ id: "m1", clientId: "c2", amount: 250, currency: "USD", date: "2026-12-11", category: "Monthly coaching" })];
    const found = unrecordedPayments([clients[1]], rows, { today: "2026-12-13" });
    expect(found.items).toEqual([]);
  });
});

describe("Profit First bucket + restructure views (Phase 3)", () => {
  const personalSettings = {
    fixedItems: [{ id: "rent", label: "Rent", amount: 4000 }],
    vaults: [], planHistory: [], worryFreeNumber: 50,
  };

  it("profit bucket allocates only under a saved Profit First split; history unchanged", () => {
    expect(validateSplit(PROFIT_FIRST_SPLIT).valid).toBe(true);
    const legacy = tx({ id: "old", amount: 10000 });
    expect(allocationForTransaction(legacy).profit).toBe(0);
    const saved = updateFinanceSettings(null, { split: PROFIT_FIRST_SPLIT }).state;
    const added = addTransaction(saved, tx({ id: "new", amount: 10000 })).state;
    expect(allocationForTransaction(added.transactions[0]))
      .toEqual({ profit: 500, ownerPay: 5000, businessExpenses: 2000, taxReserve: 1500, growthBuffer: 1000 });
    const taken = addTransaction(added, makeTransaction({
      id: "bonus", type: "transfer", bucket: "profit", amount: 200, date: "2026-12-20",
    })).state;
    expect(bucketBalances(taken.transactions, "2026-12").profitBalance).toBe(300);
  });

  it("safeToSpend = guilt-free left minus fixed costs still to pay", () => {
    const rows = [
      tx({ id: "i1", amount: 20000 }), // owner pay available 15000 (legacy split)
      makeTransaction({ id: "w1", type: "transfer", bucket: "ownerPay", amount: 10000, date: "2026-12-06" }),
      makeTransaction({ id: "f1", type: "expense", scope: "personal", personalBucket: "fixedCosts", category: "Rent", amount: 4000, date: "2026-12-02" }),
      makeTransaction({ id: "g1", type: "expense", scope: "personal", personalBucket: "guiltFree", category: "Dining out", amount: 500, date: "2026-12-10" }),
    ];
    // base 10000, guilt-free allocation 2500, spent 500 -> 2000 left.
    // fixed plan 4000 + 15% = 4600, paid 4000 -> 600 still to pay.
    const safe = safeToSpend(rows, personalSettings, "2026-12", { today: "2026-12-14" });
    expect(safe.sufficient).toBe(true);
    expect(safe.amount).toBe(1400);
    expect(safe.daysLeft).toBe(18);
    expect(safe.dailyAllowance).toBe(77.78);
  });

  it("safeToSpend is insufficient without a fixed-cost plan or owner-pay base", () => {
    expect(safeToSpend([], personalSettings, "2026-12").sufficient).toBe(false);
    const rows = [tx({ id: "i1", amount: 20000 })];
    expect(safeToSpend(rows, { fixedItems: [], vaults: [] }, "2026-12").sufficient).toBe(false);
  });

  it("spendingPace cumulates expenses only, against allocated pots", () => {
    const rows = [
      tx({ id: "i1", amount: 20000, date: "2026-12-01" }),
      makeTransaction({ id: "e1", type: "expense", scope: "business", category: "Transport", amount: 300, date: "2026-12-02" }),
      makeTransaction({ id: "e2", type: "expense", scope: "personal", category: "Dining out", amount: 200, date: "2026-12-05" }),
      makeTransaction({ id: "c1", type: "contribution", contributionBucket: "investments", amount: 999, date: "2026-12-05" }),
    ];
    const pace = spendingPace(rows, personalSettings, "2026-12", { today: "2026-12-10" });
    expect(pace.actual).toHaveLength(10);
    expect(pace.totalOut).toBe(500);
    expect(pace.budget).toBeGreaterThan(0);
    expect(pace.pace).toHaveLength(10);
    expect(pace.onTrack).toBe(true);
    expect(spendingPace([], null, "2026-12", { today: "2026-12-10" }).budget).toBeNull();
  });

  it("businessKpis hides what real data cannot support", () => {
    const clients = [{ id: "c1", name: "Sara", price: 200, packages: [], sessionLedger: { events: [
      { type: "used", date: "2026-12-03" }, { type: "used", date: "2026-12-05" },
    ] } }];
    const rows = [
      tx({ id: "i1", amount: 10000, date: "2026-12-05" }),
      makeTransaction({ id: "b1", type: "expense", scope: "business", category: "Transport", amount: 1000, date: "2026-11-10" }),
    ];
    const k = businessKpis(clients, rows, "2026-12", 3.6725);
    expect(k.revenuePerSession).toBe(5000);
    expect(k.recurringRevenue).toBe(734.5);
    // reserves = tax 500 + growth 500 (legacy split), burn avg 1000
    expect(k.runwayMonths).toBe(1);
    expect(businessKpis([], [], "2026-12").runwayMonths).toBeNull();
    expect(businessKpis([], [], "2026-12").recurringRevenue).toBeNull();
  });

  it("comingUp dedupes owed vs upcoming and gates fixed costs on private mode", () => {
    const clients = [{ id: "c1", name: "Sara", price: 200, paymentPaid: false, paymentDueDate: "2026-12-20", packages: [] }];
    const locked = comingUp(clients, personalSettings, { privateUnlocked: false, today: "2026-12-14" });
    expect(locked).toHaveLength(1);
    expect(locked[0].kind).toBe("owed");
    const unlocked = comingUp(clients, personalSettings, { privateUnlocked: true, today: "2026-12-14" });
    expect(unlocked.map((i) => i.kind)).toEqual(["owed", "fixed"]);
  });

  it("personalSpendHeatmap counts no-spend days from personal expenses only", () => {
    const rows = [
      makeTransaction({ id: "p1", type: "expense", scope: "personal", category: "Dining out", amount: 100, date: "2026-12-03" }),
      makeTransaction({ id: "b1", type: "expense", scope: "business", category: "Transport", amount: 500, date: "2026-12-04" }),
    ];
    const heat = personalSpendHeatmap(rows, "2026-12");
    expect(heat.days).toHaveLength(31);
    expect(heat.noSpendDays).toBe(30);
    expect(heat.days[2].level).toBe(3);
  });
});
