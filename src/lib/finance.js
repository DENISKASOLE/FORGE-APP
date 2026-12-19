// Finance ledger + business overview calculations (Phases 1-3).
//
// Stored coach-only in trainer_data section "finances":
//   { settings: { baseCurrency: "AED", usdToAed, split, reserveTargets },
//     transactions: [...] }
// A transaction is one dated money movement. Amounts are kept in the
// currency they happened in, plus baseAmount converted to AED (the base
// currency packages are already priced in), so totals never mix currencies.
// Existing paid packages have no payment date, so they are deliberately
// NOT back-filled into revenue - only dated ledger entries count.
//
// Phase 2 auto-split model: allocations are COMPUTED from income entries,
// never stored as separate rows, so deleting a payment removes its
// allocations too. Each new income entry snapshots the split percentages
// in force when it was recorded (tx.split), so changing the percentages
// in settings only affects future payments and never rewrites history.
// Income logged before Phase 2 has no snapshot and is allocated with
// DEFAULT_SPLIT (frozen, for the same reason). Owner-pay withdrawals and
// reserve use are explicit "transfer" entries: they reduce the relevant
// balance without counting as business burn or personal spend.
import { uid } from "./uid.js";
import { isoDate } from "./dateUtils.js";

export const BASE_CURRENCY = "AED";
export const DEFAULT_USD_TO_AED = 3.6725;

export const INCOME_CATEGORIES = ["Package", "Monthly coaching", "Trial / assessment", "Other income"];
export const BUSINESS_EXPENSE_CATEGORIES = [
  "Gym / facility fees", "Transport", "Marketing & ads", "Equipment",
  "Licence & insurance", "Software & apps", "Education", "Other business",
];
export const PERSONAL_EXPENSE_CATEGORIES = [
  "Rent", "Food & groceries", "Utilities & bills", "Transport",
  "Health", "Dining out", "Shopping", "Other personal",
];
export const PAYMENT_METHODS = ["Cash", "Bank transfer", "Card", "Other"];

// Historical records may carry a retired method name. They stay readable
// in the ledger under a plain label, never rewritten or deleted.
export function paymentMethodLabel(method) {
  if (!method) return "";
  return PAYMENT_METHODS.includes(method) ? method : "Payment";
}

// Auto-split buckets, in display order. Defaults are a starting proposal
// Denis can edit in settings; they must always sum to 100.
export const SPLIT_BUCKETS = [
  { key: "profit", label: "Profit" },
  { key: "ownerPay", label: "Owner pay" },
  { key: "businessExpenses", label: "Operating expenses" },
  { key: "taxReserve", label: "Tax & licence" },
  { key: "growthBuffer", label: "Slow-month buffer" },
];
// Frozen legacy split: income recorded before the Profit bucket existed
// (and Denis's current saved split) allocates exactly as before -
// profit 0, never rewritten. PROFIT_FIRST_SPLIT is the editable
// starting point offered in Edit split (Profit First, Michalowicz);
// it only applies to payments recorded after Denis saves it.
export const DEFAULT_SPLIT = { profit: 0, ownerPay: 75, businessExpenses: 15, taxReserve: 5, growthBuffer: 5 };
export const PROFIT_FIRST_SPLIT = { profit: 5, ownerPay: 50, businessExpenses: 20, taxReserve: 15, growthBuffer: 10 };
export const DEFAULT_RESERVE_TARGETS = { taxReserve: 6000, growthBuffer: 6000 };
export const TRANSFER_KINDS = [
  { key: "profit", label: "Profit taken (quarterly bonus)" },
  { key: "ownerPay", label: "Owner pay taken" },
  { key: "taxReserve", label: "Tax & licence reserve used" },
  { key: "growthBuffer", label: "Growth & slow-month buffer used" },
];

// Phase 3 personal side: Ramit Sethi's Conscious Spending Plan
// (I Will Teach You to Be Rich). Four buckets of take-home pay - here,
// owner pay actually received. Ranges are Ramit's guidelines: outside
// them we warn, never hard-block (only the sum-to-100 rule blocks saving).
export const PERSONAL_BUCKETS = [
  { key: "fixedCosts", label: "Fixed Costs", min: 50, max: 60, rangeLabel: "50–60%" },
  { key: "investments", label: "Investments", min: 10, max: 100, rangeLabel: "10%+" },
  { key: "savingsGoals", label: "Savings Goals", min: 5, max: 10, rangeLabel: "5–10%" },
  { key: "guiltFree", label: "Guilt-Free Spending", min: 20, max: 35, rangeLabel: "20–35%" },
];
export const DEFAULT_PERSONAL_PLAN = { fixedCosts: 55, investments: 10, savingsGoals: 10, guiltFree: 25 };
export const DEFAULT_WORRY_FREE_NUMBER = 50;
// Configuration defaults only - amounts start at 0, no fake money.
export const DEFAULT_FIXED_ITEMS = [
  "Rent", "Utilities", "Groceries", "Transport", "Phone & subscriptions", "Debt", "Insurance", "Other fixed",
].map((label) => ({ id: `fixed-${label.toLowerCase().replace(/[^a-z]+/g, "-")}`, label, amount: 0 }));
export const DEFAULT_VAULTS = [
  { id: "vault-emergency", name: "Emergency fund", target: 20000, monthlyAmount: 800 },
  { id: "vault-travel", name: "Travel", target: 8000, monthlyAmount: 500 },
  { id: "vault-gifts", name: "Gifts", target: 3000, monthlyAmount: 200 },
];
export const FIXED_COST_BUFFER_RATE = 0.15; // Ramit's +15% for forgotten costs

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const round2 = (n) => Math.round(num(n) * 100) / 100 + 0; // +0 normalizes -0
const validDate = (d) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);

// A split is only usable if every bucket is 0-100 and they sum to 100
// (small tolerance for decimal percentages like 33.33).
export function validateSplit(split) {
  const values = SPLIT_BUCKETS.map(({ key }) => num(split?.[key]));
  const total = round2(values.reduce((a, v) => a + v, 0));
  const valid = values.every((v) => v >= 0 && v <= 100) && Math.abs(total - 100) < 0.01;
  return { valid, total };
}

export function normalizeSplit(raw, fallback = DEFAULT_SPLIT) {
  if (!raw || typeof raw !== "object") return fallback ? { ...fallback } : null;
  const split = {};
  SPLIT_BUCKETS.forEach(({ key }) => { split[key] = round2(num(raw[key])); });
  return validateSplit(split).valid ? split : (fallback ? { ...fallback } : null);
}

export function normalizeReserveTargets(raw) {
  const targets = raw && typeof raw === "object" ? raw : {};
  return {
    taxReserve: Math.max(0, round2(num(targets.taxReserve ?? DEFAULT_RESERVE_TARGETS.taxReserve))),
    growthBuffer: Math.max(0, round2(num(targets.growthBuffer ?? DEFAULT_RESERVE_TARGETS.growthBuffer))),
  };
}

export function monthKeyOf(date = new Date()) {
  return typeof date === "string" ? date.slice(0, 7) : isoDate(date).slice(0, 7);
}

export function shiftMonth(monthKey, delta) {
  const [y, m] = String(monthKey).split("-").map(Number);
  const d = new Date(y, (m || 1) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(monthKey) {
  const [y, m] = String(monthKey).split("-").map(Number);
  if (!y || !m) return String(monthKey || "");
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: "long", year: "numeric" });
}

export function normalizeTransaction(raw = {}) {
  const type = ["expense", "transfer", "contribution"].includes(raw.type) ? raw.type : "income";
  const bucket = TRANSFER_KINDS.some((k) => k.key === raw.bucket) ? raw.bucket : null;
  const contributionBucket = raw.contributionBucket === "savingsGoals" ? "savingsGoals"
    : (raw.contributionBucket === "investments" ? "investments" : null);
  const personalBucket = ["fixedCosts", "guiltFree"].includes(raw.personalBucket) ? raw.personalBucket : null;
  const currency = raw.currency === "USD" ? "USD" : "AED";
  const amount = round2(Math.abs(num(raw.amount)));
  const rate = num(raw.exchangeRate) > 0 ? num(raw.exchangeRate) : DEFAULT_USD_TO_AED;
  const baseAmount = raw.baseAmount != null && num(raw.baseAmount) > 0
    ? round2(Math.abs(num(raw.baseAmount)))
    : round2(currency === "AED" ? amount : amount * rate);
  return {
    id: raw.id || uid(),
    type,
    // Income is business money by definition here; only expenses split
    // into business vs personal (personal buckets arrive in a later phase).
    // Transfers move allocated money out of a bucket (owner pay taken,
    // reserve used) and count as neither burn nor personal spend.
    scope: (type === "expense" && raw.scope === "personal") || type === "contribution" ? "personal" : "business",
    bucket: type === "transfer" ? (bucket || "ownerPay") : null,
    // Phase 3: personal expenses belong to Fixed Costs or Guilt-Free;
    // null = uncategorized (legacy entries get a category-based guess
    // at read time, see effectivePersonalBucket). Contributions are
    // money moved into Investments / a Savings vault - neither personal
    // spend nor business burn, so they never double-count.
    personalBucket: type === "expense" && raw.scope === "personal" ? personalBucket : null,
    contributionBucket: type === "contribution" ? (contributionBucket || "investments") : null,
    vaultId: type === "contribution" ? (raw.vaultId || null) : null,
    vaultName: type === "contribution" ? String(raw.vaultName || "") : "",
    // Split percentages snapshotted when income was recorded; null for
    // legacy Phase 1 income (allocated with DEFAULT_SPLIT) and non-income.
    split: type === "income" ? normalizeSplit(raw.split, null) : null,
    category: String(raw.category || (type === "income" ? "Other income"
      : type === "transfer" ? (TRANSFER_KINDS.find((k) => k.key === (bucket || "ownerPay"))?.label || "Transfer")
      : type === "contribution" ? ((contributionBucket || "investments") === "savingsGoals" ? "Savings contribution" : "Investment contribution")
      : "Other business")),
    amount,
    currency,
    exchangeRate: currency === "USD" ? rate : 1,
    baseAmount,
    date: validDate(raw.date) ? raw.date : isoDate(),
    clientId: raw.clientId || null,
    clientName: raw.clientName || "",
    packageId: raw.packageId || null,
    method: raw.method || "",
    note: raw.note || "",
    source: raw.source || "manual",
    dedupeKey: raw.dedupeKey || null,
    createdAt: raw.createdAt || new Date().toISOString(),
  };
}

export function makeTransaction(input = {}) {
  return normalizeTransaction({ ...input, id: input.id || uid(), createdAt: input.createdAt || new Date().toISOString() });
}

// --- Phase 3: Conscious Spending Plan settings ---------------------------
// Percentages are stored as a month-effective history: saving a plan
// while viewing month M records { effectiveMonth: M, plan } and applies
// from M onwards. Earlier months keep the plan that was in force then
// (the frozen default before the first saved plan), so editing
// percentages never silently rewrites past months.
export function validatePersonalPlan(plan) {
  const values = PERSONAL_BUCKETS.map(({ key }) => num(plan?.[key]));
  const total = round2(values.reduce((a, v) => a + v, 0));
  const valid = values.every((v) => v >= 0 && v <= 100) && Math.abs(total - 100) < 0.01;
  const warnings = PERSONAL_BUCKETS
    .filter(({ key, min, max }) => num(plan?.[key]) < min || num(plan?.[key]) > max)
    .map(({ key, label, rangeLabel }) => ({
      key, label, rangeLabel, value: round2(num(plan?.[key])),
      message: `${label} at ${round2(num(plan?.[key]))}% is outside Ramit's ${rangeLabel} guideline.`,
    }));
  return { valid, total, warnings };
}

export function normalizePersonalPlan(raw, fallback = DEFAULT_PERSONAL_PLAN) {
  if (!raw || typeof raw !== "object") return fallback ? { ...fallback } : null;
  const plan = {};
  PERSONAL_BUCKETS.forEach(({ key }) => { plan[key] = round2(num(raw[key])); });
  return validatePersonalPlan(plan).valid ? plan : (fallback ? { ...fallback } : null);
}

export function normalizeFixedItems(raw) {
  if (!Array.isArray(raw)) return DEFAULT_FIXED_ITEMS.map((i) => ({ ...i }));
  return raw
    .filter((i) => i && typeof i === "object")
    .map((i) => ({
      id: i.id || uid(),
      label: String(i.label || "Fixed cost"),
      amount: Math.max(0, round2(num(i.amount))),
    }));
}

export function normalizeVaults(raw) {
  if (!Array.isArray(raw)) return DEFAULT_VAULTS.map((v) => ({ ...v }));
  return raw
    .filter((v) => v && typeof v === "object")
    .map((v) => ({
      id: v.id || uid(),
      name: String(v.name || "Savings goal"),
      target: Math.max(0, round2(num(v.target))),
      monthlyAmount: Math.max(0, round2(num(v.monthlyAmount))),
    }));
}

export function normalizePersonalSettings(raw) {
  const data = raw && typeof raw === "object" ? raw : {};
  const history = (Array.isArray(data.planHistory) ? data.planHistory : [])
    .filter((h) => h && /^\d{4}-\d{2}$/.test(String(h.effectiveMonth || "")) && normalizePersonalPlan(h.plan, null))
    .map((h) => ({ effectiveMonth: h.effectiveMonth, plan: normalizePersonalPlan(h.plan, null) }))
    .sort((a, b) => a.effectiveMonth.localeCompare(b.effectiveMonth));
  return {
    planHistory: history,
    fixedItems: normalizeFixedItems(data.fixedItems),
    vaults: normalizeVaults(data.vaults),
    worryFreeNumber: data.worryFreeNumber != null && num(data.worryFreeNumber) >= 0
      ? round2(num(data.worryFreeNumber)) : DEFAULT_WORRY_FREE_NUMBER,
  };
}

// The plan in force for a month: latest history entry effective on or
// before it, else the frozen Ramit default.
export function personalPlanForMonth(personalSettings, monthKey) {
  const history = normalizePersonalSettings(personalSettings).planHistory;
  let plan = { ...DEFAULT_PERSONAL_PLAN };
  history.forEach((h) => { if (h.effectiveMonth <= monthKey) plan = { ...h.plan }; });
  return plan;
}

// Saves a plan effective from `effectiveMonth` onwards. Refuses plans
// that don't sum to 100; out-of-range percentages save with warnings.
export function updatePersonalPlan(state, plan, effectiveMonth) {
  const current = normalizeFinanceState(state);
  const nextPlan = normalizePersonalPlan(plan, null);
  if (!nextPlan || !/^\d{4}-\d{2}$/.test(String(effectiveMonth || ""))) {
    return { state: current, saved: false, warnings: validatePersonalPlan(plan).warnings };
  }
  const history = current.settings.personal.planHistory
    .filter((h) => h.effectiveMonth !== effectiveMonth)
    .concat({ effectiveMonth, plan: nextPlan })
    .sort((a, b) => a.effectiveMonth.localeCompare(b.effectiveMonth));
  return {
    state: { ...current, settings: { ...current.settings, personal: { ...current.settings.personal, planHistory: history } } },
    saved: true,
    warnings: validatePersonalPlan(nextPlan).warnings,
  };
}

export function updatePersonalSettings(state, { fixedItems, vaults, worryFreeNumber } = {}) {
  const current = normalizeFinanceState(state);
  const personal = { ...current.settings.personal };
  if (fixedItems !== undefined) personal.fixedItems = normalizeFixedItems(fixedItems);
  if (vaults !== undefined) personal.vaults = normalizeVaults(vaults);
  if (worryFreeNumber !== undefined) {
    personal.worryFreeNumber = Math.max(0, round2(num(worryFreeNumber)));
  }
  return { ...current, settings: { ...current.settings, personal } };
}

// Sensible bucket guess by category, used as the log-sheet default and
// for legacy personal expenses logged before buckets existed. Ambiguous
// categories stay uncategorized rather than being guessed into a bucket.
export function personalBucketForCategory(category) {
  if (["Rent", "Food & groceries", "Utilities & bills", "Transport"].includes(category)) return "fixedCosts";
  if (["Dining out", "Shopping"].includes(category)) return "guiltFree";
  return null;
}

export function effectivePersonalBucket(tx) {
  if (!tx || tx.type !== "expense" || tx.scope !== "personal") return null;
  return tx.personalBucket || personalBucketForCategory(tx.category);
}

// Fixed-cost plan total with Ramit's +15% buffer for forgotten costs.
export function fixedCostsPlan(fixedItems) {
  const items = normalizeFixedItems(fixedItems);
  const subtotal = round2(items.reduce((a, i) => a + i.amount, 0));
  const buffer = round2(subtotal * FIXED_COST_BUFFER_RATE);
  return { items, subtotal, buffer, total: round2(subtotal + buffer) };
}

export function normalizeFinanceState(raw) {
  const data = raw && typeof raw === "object" ? raw : {};
  const settings = data.settings && typeof data.settings === "object" ? data.settings : {};
  const transactions = (Array.isArray(data.transactions) ? data.transactions : [])
    .map(normalizeTransaction)
    .filter((t) => t.amount > 0)
    .sort((a, b) => (a.date === b.date ? String(b.createdAt).localeCompare(String(a.createdAt)) : b.date.localeCompare(a.date)));
  return {
    settings: {
      baseCurrency: BASE_CURRENCY,
      usdToAed: num(settings.usdToAed) > 0 ? num(settings.usdToAed) : DEFAULT_USD_TO_AED,
      split: normalizeSplit(settings.split),
      reserveTargets: normalizeReserveTargets(settings.reserveTargets),
      personal: normalizePersonalSettings(settings.personal),
    },
    transactions,
  };
}

// Adds a transaction unless its dedupeKey is already in the ledger (used by
// the package/monthly payment hooks so re-tapping "mark paid" can't double
// count). Returns { state, added }.
export function addTransaction(state, transaction) {
  const current = normalizeFinanceState(state);
  const tx = normalizeTransaction(transaction);
  // Snapshot the split in force now onto new income, so later percentage
  // changes never rewrite this payment's allocations.
  if (tx.type === "income" && !tx.split) tx.split = { ...current.settings.split };
  if (tx.amount <= 0) return { state: current, added: false };
  if (tx.dedupeKey && current.transactions.some((t) => t.dedupeKey === tx.dedupeKey)) {
    return { state: current, added: false };
  }
  return { state: normalizeFinanceState({ ...current, transactions: [tx, ...current.transactions] }), added: true };
}

export function removeTransaction(state, id) {
  const current = normalizeFinanceState(state);
  return { ...current, transactions: current.transactions.filter((t) => t.id !== id) };
}

// Saves split percentages + reserve targets. Refuses an invalid split
// (returns { state: unchanged, saved: false }) rather than storing
// percentages that don't sum to 100. Existing income keeps its snapshot.
export function updateFinanceSettings(state, { split, reserveTargets } = {}) {
  const current = normalizeFinanceState(state);
  const nextSplit = split === undefined ? current.settings.split : normalizeSplit(split, null);
  if (!nextSplit) return { state: current, saved: false };
  return {
    state: {
      ...current,
      settings: {
        ...current.settings,
        split: nextSplit,
        reserveTargets: reserveTargets === undefined
          ? current.settings.reserveTargets
          : normalizeReserveTargets(reserveTargets),
      },
    },
    saved: true,
  };
}

// How one income entry divides across the buckets. Rounding residue goes
// to owner pay so allocations always sum exactly to the payment.
export function allocationForTransaction(tx) {
  const zero = { profit: 0, ownerPay: 0, businessExpenses: 0, taxReserve: 0, growthBuffer: 0 };
  if (!tx || tx.type !== "income") return zero;
  const split = normalizeSplit(tx.split, null) || DEFAULT_SPLIT;
  const total = round2(num(tx.baseAmount));
  const out = { ...zero };
  let assigned = 0;
  SPLIT_BUCKETS.forEach(({ key }) => {
    if (key === "ownerPay") return;
    out[key] = round2(total * split[key] / 100);
    assigned = round2(assigned + out[key]);
  });
  out.ownerPay = round2(total - assigned);
  return out;
}

const emptyBuckets = () => ({ profit: 0, ownerPay: 0, businessExpenses: 0, taxReserve: 0, growthBuffer: 0 });

// Allocated totals across the given transactions (pass a month-filtered
// list for monthly figures, the full ledger for all-time).
export function summarizeAllocations(transactions) {
  const totals = emptyBuckets();
  (transactions || []).forEach((tx) => {
    const alloc = allocationForTransaction(tx);
    SPLIT_BUCKETS.forEach(({ key }) => { totals[key] = round2(totals[key] + alloc[key]); });
  });
  return totals;
}

export function transferTotals(transactions) {
  const totals = { profit: 0, ownerPay: 0, taxReserve: 0, growthBuffer: 0 };
  (transactions || [])
    .filter((t) => t.type === "transfer" && t.bucket in totals)
    .forEach((t) => { totals[t.bucket] = round2(totals[t.bucket] + num(t.baseAmount)); });
  return totals;
}

// Bucket balances for a month view plus all-time available amounts.
// Balances can go negative if more was taken/used than allocated -
// shown honestly in the UI rather than clamped away.
export function bucketBalances(transactions, monthKey) {
  const monthTx = transactionsInMonth(transactions, monthKey);
  const allocatedMonth = summarizeAllocations(monthTx);
  const allocatedAll = summarizeAllocations(transactions);
  const takenMonth = transferTotals(monthTx);
  const takenAll = transferTotals(transactions);
  const monthSummary = summarizeMonth(transactions, monthKey);
  const burnAll = round2((transactions || [])
    .filter((t) => t.type === "expense" && t.scope === "business")
    .reduce((a, t) => a + num(t.baseAmount), 0));
  return {
    allocatedMonth,
    allocatedAll,
    takenMonth,
    takenAll,
    // Owner pay ready to take right now, and this month's movement.
    ownerPayAvailable: round2(allocatedAll.ownerPay - takenAll.ownerPay),
    ownerPayAllocatedMonth: allocatedMonth.ownerPay,
    ownerPayTakenMonth: takenMonth.ownerPay,
    // Reserve balances (all-time) and this month's contributions.
    profitBalance: round2(allocatedAll.profit - takenAll.profit),
    profitAllocatedMonth: allocatedMonth.profit,
    taxReserveBalance: round2(allocatedAll.taxReserve - takenAll.taxReserve),
    growthBufferBalance: round2(allocatedAll.growthBuffer - takenAll.growthBuffer),
    // Business-expenses allocation vs actual burn: positive = under.
    businessAllocatedMonth: allocatedMonth.businessExpenses,
    businessBurnMonth: monthSummary.businessBurn,
    businessHeadroomMonth: round2(allocatedMonth.businessExpenses - monthSummary.businessBurn),
    businessHeadroomAll: round2(allocatedAll.businessExpenses - burnAll),
  };
}

export function transactionsInMonth(transactions, monthKey) {
  return (transactions || []).filter((t) => String(t.date || "").startsWith(monthKey));
}

export function summarizeMonth(transactions, monthKey) {
  const rows = transactionsInMonth(transactions, monthKey);
  const sum = (pred) => round2(rows.filter(pred).reduce((a, t) => a + num(t.baseAmount), 0));
  const revenue = sum((t) => t.type === "income");
  const businessBurn = sum((t) => t.type === "expense" && t.scope === "business");
  const personalSpend = sum((t) => t.type === "expense" && t.scope === "personal");
  return {
    monthKey,
    revenue,
    businessBurn,
    personalSpend,
    net: round2(revenue - businessBurn),
    incomeCount: rows.filter((t) => t.type === "income").length,
    expenseCount: rows.filter((t) => t.type === "expense").length,
    transactions: rows,
  };
}

export function expenseCategoryTotals(transactions, monthKey, scope = "business") {
  const totals = new Map();
  transactionsInMonth(transactions, monthKey)
    .filter((t) => t.type === "expense" && t.scope === scope)
    .forEach((t) => totals.set(t.category, round2((totals.get(t.category) || 0) + num(t.baseAmount))));
  return [...totals.entries()]
    .map(([category, total]) => ({ category, total }))
    .sort((a, b) => b.total - a.total);
}

const toBase = (amount, currency, usdToAed) =>
  round2(currency === "USD" ? num(amount) * (num(usdToAed) > 0 ? num(usdToAed) : DEFAULT_USD_TO_AED) : num(amount));

// Money clients currently owe: unpaid packages (AED) plus scheduled,
// unpaid monthly prices (USD, converted). Monthly prices without a due
// date are not counted - they aren't scheduled to be paid yet.
export function owedByClients(clients, usdToAed = DEFAULT_USD_TO_AED) {
  const items = [];
  (clients || []).forEach((client) => {
    (Array.isArray(client.packages) ? client.packages : [])
      .filter((p) => !p.paid && num(p.price) > 0)
      .forEach((p) => items.push({
        clientId: client.id, clientName: client.name || "", kind: "package",
        label: p.name || "Package", amount: num(p.price), currency: "AED",
        baseAmount: toBase(p.price, "AED", usdToAed), packageId: p.id || null, dueDate: "",
      }));
    if (num(client.price) > 0 && !client.paymentPaid && validDate(client.paymentDueDate)) {
      items.push({
        clientId: client.id, clientName: client.name || "", kind: "monthly",
        label: "Monthly coaching", amount: num(client.price), currency: "USD",
        baseAmount: toBase(client.price, "USD", usdToAed), packageId: null, dueDate: client.paymentDueDate,
      });
    }
  });
  return { total: round2(items.reduce((a, i) => a + i.baseAmount, 0)), items };
}

// Likely money in the next `days` days: monthly payments falling due, and
// packages nearly used up (<= 2 sessions left) whose renewal would be a
// similar package. Estimates, labelled as such in the UI.
export function renewalPipeline(clients, { today = isoDate(), days = 14, usdToAed = DEFAULT_USD_TO_AED } = {}) {
  const end = isoDate(new Date(new Date(`${today}T12:00:00`).getTime() + days * 86400000));
  const items = [];
  (clients || []).forEach((client) => {
    if (num(client.price) > 0 && !client.paymentPaid && validDate(client.paymentDueDate)
      && client.paymentDueDate >= today && client.paymentDueDate <= end) {
      items.push({
        clientId: client.id, clientName: client.name || "", kind: "monthly",
        label: `Monthly payment due ${client.paymentDueDate}`,
        amount: num(client.price), currency: "USD",
        baseAmount: toBase(client.price, "USD", usdToAed), dueDate: client.paymentDueDate,
      });
    }
    (Array.isArray(client.packages) ? client.packages : []).forEach((p) => {
      const total = num(p.total);
      const left = Math.max(0, total - num(p.used));
      if (total > 0 && left <= 2 && num(p.price) > 0) {
        items.push({
          clientId: client.id, clientName: client.name || "", kind: "package",
          label: `${p.name || "Package"} · ${left} session${left === 1 ? "" : "s"} left`,
          amount: num(p.price), currency: "AED",
          baseAmount: toBase(p.price, "AED", usdToAed), dueDate: "", sessionsLeft: left,
        });
      }
    });
  });
  return { total: round2(items.reduce((a, i) => a + i.baseAmount, 0)), items };
}

// Sessions actually delivered in a month, from each client's session
// ledger "used" events (late cancels charged as used count as delivered
// for revenue purposes - the client paid for that slot).
export function sessionsDelivered(clients, monthKey) {
  return (clients || []).reduce((count, client) => {
    const events = Array.isArray(client.sessionLedger?.events) ? client.sessionLedger.events : [];
    return count + events.filter((e) => e.type === "used" && String(e.date || "").startsWith(monthKey)).length;
  }, 0);
}

export function avgRevenuePerSession(revenue, sessions) {
  return sessions > 0 ? round2(num(revenue) / sessions) : null;
}

// Sessions needed at the current average to cover business burn.
export function breakEvenSessions(businessBurn, avgPerSession) {
  if (!(num(avgPerSession) > 0)) return null;
  if (!(num(businessBurn) > 0)) return 0;
  return Math.ceil(num(businessBurn) / num(avgPerSession));
}

// Per-client rows for the Business tab: revenue logged this month and
// amount currently owed, highest owed first.
export function clientFinanceRows(clients, transactions, monthKey, usdToAed = DEFAULT_USD_TO_AED) {
  const owed = owedByClients(clients, usdToAed).items;
  return (clients || []).map((client) => {
    const revenue = round2(transactionsInMonth(transactions, monthKey)
      .filter((t) => t.type === "income" && t.clientId === client.id)
      .reduce((a, t) => a + num(t.baseAmount), 0));
    const owedTotal = round2(owed.filter((i) => i.clientId === client.id).reduce((a, i) => a + i.baseAmount, 0));
    return { clientId: client.id, clientName: client.name || "", clientType: client.clientType || "1:1", revenue, owed: owedTotal };
  }).filter((r) => r.revenue > 0 || r.owed > 0)
    .sort((a, b) => (b.owed - a.owed) || (b.revenue - a.revenue));
}

// Phase 3 personal summary for one month. Base is owner pay ACTUALLY
// received that month (owner-pay transfer entries). If none was taken
// yet, buckets are projected from owner pay available to take (or this
// month's allocation) and flagged `projected` so the UI labels them.
// Allocations always sum exactly to the base; residue goes to guilt-free.
export function personalSummary(transactions, personalSettings, monthKey) {
  const personal = normalizePersonalSettings(personalSettings);
  const plan = personalPlanForMonth(personal, monthKey);
  const rows = transactionsInMonth(transactions, monthKey);
  const balances = bucketBalances(transactions, monthKey);
  const received = balances.ownerPayTakenMonth;
  const projected = !(received > 0);
  const base = projected
    ? round2(Math.max(0, balances.ownerPayAvailable) || balances.ownerPayAllocatedMonth)
    : received;

  const allocation = {};
  let assigned = 0;
  PERSONAL_BUCKETS.forEach(({ key }) => {
    if (key === "guiltFree") return;
    allocation[key] = round2(base * plan[key] / 100);
    assigned = round2(assigned + allocation[key]);
  });
  allocation.guiltFree = round2(base - assigned);

  const sumRows = (pred) => round2(rows.filter(pred).reduce((a, t) => a + num(t.baseAmount), 0));
  const fixedActual = sumRows((t) => effectivePersonalBucket(t) === "fixedCosts");
  const guiltActual = sumRows((t) => effectivePersonalBucket(t) === "guiltFree");
  const uncategorized = sumRows((t) => t.type === "expense" && t.scope === "personal" && !effectivePersonalBucket(t));
  const investmentsMonth = sumRows((t) => t.type === "contribution" && t.contributionBucket === "investments");
  const savingsMonth = sumRows((t) => t.type === "contribution" && t.contributionBucket === "savingsGoals");
  const totalContributed = (bucket) => round2((transactions || [])
    .filter((t) => t.type === "contribution" && t.contributionBucket === bucket)
    .reduce((a, t) => a + num(t.baseAmount), 0));

  const vaults = personal.vaults.map((vault) => {
    const mine = (transactions || []).filter((t) => t.type === "contribution"
      && t.contributionBucket === "savingsGoals"
      && (t.vaultId ? t.vaultId === vault.id : t.vaultName === vault.name));
    const balance = round2(mine.reduce((a, t) => a + num(t.baseAmount), 0));
    const contributedMonth = round2(mine
      .filter((t) => String(t.date || "").startsWith(monthKey))
      .reduce((a, t) => a + num(t.baseAmount), 0));
    return {
      ...vault, balance, contributedMonth,
      progress: vault.target > 0 ? Math.max(0, Math.min(1, balance / vault.target)) : 0,
    };
  });

  const bucket = (key, actual, extra = {}) => ({
    key,
    label: PERSONAL_BUCKETS.find((b) => b.key === key).label,
    pct: plan[key],
    allocation: allocation[key],
    actual,
    remaining: round2(allocation[key] - actual),
    ...extra,
  });

  return {
    monthKey,
    plan,
    warnings: validatePersonalPlan(plan).warnings,
    base,
    projected,
    received,
    ownerPayAllocatedMonth: balances.ownerPayAllocatedMonth,
    ownerPayAvailable: balances.ownerPayAvailable,
    worryFreeNumber: personal.worryFreeNumber,
    fixedPlan: fixedCostsPlan(personal.fixedItems),
    buckets: {
      fixedCosts: bucket("fixedCosts", fixedActual),
      investments: bucket("investments", investmentsMonth, { totalContributed: totalContributed("investments") }),
      savingsGoals: bucket("savingsGoals", savingsMonth, { totalContributed: totalContributed("savingsGoals") }),
      guiltFree: bucket("guiltFree", guiltActual),
    },
    guiltFreeRemaining: round2(allocation.guiltFree - guiltActual),
    uncategorizedPersonal: uncategorized,
    personalSpendMonth: sumRows((t) => t.type === "expense" && t.scope === "personal"),
    vaults,
  };
}

// --- Phase 4: insights, forecast, simulator, export, reconciliation ---
// Everything here is computed from the ledger + existing client data.
// Estimates are labelled as estimates in the UI and carry their
// assumptions; nothing here invents money that was not logged.

const pctChange = (current, previous) => (previous > 0
  ? round2(((current - previous) / previous) * 100)
  : null);

function monthMetrics(transactions, clients, personalSettings, monthKey) {
  const summary = summarizeMonth(transactions, monthKey);
  const balances = bucketBalances(transactions, monthKey);
  const personal = personalSummary(transactions, personalSettings, monthKey);
  const sessions = sessionsDelivered(clients, monthKey);
  const contributions = round2(personal.buckets.investments.actual + personal.buckets.savingsGoals.actual);
  const revenueByClient = new Map();
  summary.transactions
    .filter((t) => t.type === "income" && (t.clientId || t.clientName))
    .forEach((t) => {
      const key = t.clientId || t.clientName;
      const row = revenueByClient.get(key) || { clientId: t.clientId || null, clientName: t.clientName || "Client", revenue: 0 };
      row.revenue = round2(row.revenue + num(t.baseAmount));
      revenueByClient.set(key, row);
    });
  const bestClient = [...revenueByClient.values()].sort((a, b) => b.revenue - a.revenue)[0] || null;
  const expenseTotals = new Map();
  summary.transactions
    .filter((t) => t.type === "expense")
    .forEach((t) => {
      const key = `${t.scope}:${t.category}`;
      const row = expenseTotals.get(key) || { category: t.category, scope: t.scope, total: 0 };
      row.total = round2(row.total + num(t.baseAmount));
      expenseTotals.set(key, row);
    });
  const biggestExpense = [...expenseTotals.values()].sort((a, b) => b.total - a.total)[0] || null;
  return {
    monthKey,
    revenue: summary.revenue,
    businessBurn: summary.businessBurn,
    personalSpend: summary.personalSpend,
    net: summary.net,
    ownerPayAllocated: balances.ownerPayAllocatedMonth,
    ownerPayTaken: balances.ownerPayTakenMonth,
    investmentsContributed: personal.buckets.investments.actual,
    savingsContributed: personal.buckets.savingsGoals.actual,
    contributions,
    // Share of owner pay actually received that went to investments +
    // savings. Null when no owner pay was taken (no honest denominator).
    savingsRate: balances.ownerPayTakenMonth > 0
      ? round2((contributions / balances.ownerPayTakenMonth) * 100) : null,
    guiltFreeSpent: personal.buckets.guiltFree.actual,
    guiltFreeRemaining: personal.projected ? null : personal.guiltFreeRemaining,
    guiltFreeProjected: personal.projected,
    sessions,
    avgRevenuePerSession: avgRevenuePerSession(summary.revenue, sessions),
    bestClient: bestClient && bestClient.revenue > 0 ? bestClient : null,
    biggestExpense: biggestExpense && biggestExpense.total > 0 ? biggestExpense : null,
    hasData: summary.transactions.length > 0 || sessions > 0,
  };
}

// Selected month vs the month before it. Change percentages are null
// when the previous month is zero - "up infinity percent" helps nobody.
export function monthlyMoneyReport(transactions, clients, personalSettings, monthKey) {
  const current = monthMetrics(transactions, clients, personalSettings, monthKey);
  const previous = monthMetrics(transactions, clients, personalSettings, shiftMonth(monthKey, -1));
  const change = (key) => ({
    delta: round2(num(current[key]) - num(previous[key])),
    pct: pctChange(num(current[key]), num(previous[key])),
  });
  return {
    monthKey,
    previousMonthKey: previous.monthKey,
    current,
    previous,
    changes: {
      revenue: change("revenue"),
      businessBurn: change("businessBurn"),
      net: change("net"),
      ownerPayTaken: change("ownerPayTaken"),
      contributions: change("contributions"),
      sessions: change("sessions"),
    },
    hasData: current.hasData,
    hasPreviousData: previous.hasData,
  };
}

// Average business burn across the most recent complete months (before
// `monthKey`) that actually have business expenses logged. Null when
// there is no expense history to average - never a guessed number.
export function recentMonthlyBurn(transactions, monthKey, maxMonths = 3) {
  const months = [];
  for (let i = 1; i <= 12 && months.length < maxMonths; i += 1) {
    const key = shiftMonth(monthKey, -i);
    const burn = summarizeMonth(transactions, key).businessBurn;
    if (burn > 0) months.push({ monthKey: key, burn });
  }
  if (!months.length) return { average: null, months: [] };
  return {
    average: round2(months.reduce((a, m) => a + m.burn, 0) / months.length),
    months,
  };
}

// Expected income over the next 30/60/90 days. Assumptions (shown in UI):
// monthly clients keep paying every 30 days at their current price,
// starting from their next due date (overdue counts as due now);
// packages with <= 2 sessions left renew once, inside 30 days, at the
// same price. Expected burn uses the recent-months average when it
// exists, scaled by horizon; otherwise net is null, not invented.
export function incomeForecast(clients, transactions, {
  today = isoDate(), horizons = [30, 60, 90], usdToAed = DEFAULT_USD_TO_AED,
} = {}) {
  const burn = recentMonthlyBurn(transactions, monthKeyOf(today));
  const monthlyDues = [];
  const packageRenewals = [];
  (clients || []).forEach((client) => {
    if (num(client.price) > 0 && validDate(client.paymentDueDate)) {
      monthlyDues.push({
        clientId: client.id, clientName: client.name || "",
        baseAmount: toBase(client.price, "USD", usdToAed),
        // Paid-up clients next pay on their due date; unpaid/overdue
        // clients are expected now, then every 30 days after.
        firstDueInDays: Math.max(0, Math.round(
          (new Date(`${client.paymentDueDate}T12:00:00`) - new Date(`${today}T12:00:00`)) / 86400000,
        )),
      });
    }
    (Array.isArray(client.packages) ? client.packages : []).forEach((p) => {
      const total = num(p.total);
      const left = Math.max(0, total - num(p.used));
      if (total > 0 && left <= 2 && num(p.price) > 0) {
        packageRenewals.push({
          clientId: client.id, clientName: client.name || "",
          label: p.name || "Package", sessionsLeft: left,
          baseAmount: toBase(p.price, "AED", usdToAed),
        });
      }
    });
  });
  const rows = horizons.map((days) => {
    let monthlyIncome = 0;
    monthlyDues.forEach((due) => {
      for (let d = due.firstDueInDays; d <= days; d += 30) monthlyIncome = round2(monthlyIncome + due.baseAmount);
    });
    const packageIncome = days >= 30
      ? round2(packageRenewals.reduce((a, p) => a + p.baseAmount, 0)) : 0;
    const expectedIncome = round2(monthlyIncome + packageIncome);
    const expectedBurn = burn.average == null ? null : round2(burn.average * days / 30);
    return {
      days,
      monthlyIncome,
      packageIncome,
      expectedIncome,
      expectedBurn,
      expectedNet: expectedBurn == null ? null : round2(expectedIncome - expectedBurn),
    };
  });
  return {
    today,
    horizons: rows,
    monthlyClientCount: monthlyDues.length,
    packageRenewals,
    burnAverage: burn.average,
    burnMonths: burn.months,
    hasData: monthlyDues.length > 0 || packageRenewals.length > 0,
    assumptions: [
      "Monthly clients keep paying every 30 days at their current price; overdue counts as due now.",
      "Packages with 2 or fewer sessions left renew once within 30 days at the same price.",
      burn.average == null
        ? "No business-expense history yet, so expected burn and net are not shown."
        : `Expected burn is your average business burn from ${burn.months.length} recent month${burn.months.length === 1 ? "" : "s"} with expenses logged, scaled to each horizon.`,
    ],
  };
}

// Average sessions delivered per month over the last `months` months
// ending at (and including) monthKey. Months with no sessions count as
// zero - this is recent volume, not a best month.
export function recentSessionVolume(clients, monthKey, months = 3) {
  const counts = [];
  for (let i = months - 1; i >= 0; i -= 1) {
    const key = shiftMonth(monthKey, -i);
    counts.push({ monthKey: key, sessions: sessionsDelivered(clients, key) });
  }
  const total = counts.reduce((a, c) => a + c.sessions, 0);
  return { months: counts, total, averagePerMonth: months > 0 ? round2(total / months) : 0 };
}

// What a session-price change does at current volume. Pure estimate:
// assumes the same number of sessions still sell at the new price.
export function simulatePriceChange({ sessionsPerMonth, currentPrice, newPrice, businessBurnMonthly = 0 } = {}) {
  const sessions = Math.max(0, num(sessionsPerMonth));
  const current = Math.max(0, num(currentPrice));
  const next = Math.max(0, num(newPrice));
  const deltaPerSession = round2(next - current);
  const monthlyDelta = round2(deltaPerSession * sessions);
  return {
    sessionsPerMonth: sessions,
    currentPrice: current,
    newPrice: next,
    deltaPerSession,
    monthlyDelta,
    annualDelta: round2(monthlyDelta * 12),
    projectedMonthlyRevenue: round2(next * sessions),
    currentMonthlyRevenue: round2(current * sessions),
    breakEvenBefore: breakEvenSessions(businessBurnMonthly, current),
    breakEvenAfter: breakEvenSessions(businessBurnMonthly, next),
  };
}

// CSV for the ledger rows given (the UI passes only visible/filtered
// rows, so private-mode-hidden money never leaves in an export).
// Escapes quotes/commas/newlines and neutralizes spreadsheet formula
// injection from notes/names starting with = + - @.
export function transactionsToCsv(transactions) {
  const cell = (value) => {
    let text = value == null ? "" : String(value);
    if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const header = [
    "date", "type", "scope", "category", "client", "method", "note",
    "currency", "amount", "exchange_rate", "base_amount_aed",
    "personal_bucket", "contribution_bucket", "vault", "source", "id",
  ];
  const lines = (transactions || []).map((t) => [
    t.date, t.type, t.scope, t.category, t.clientName || "", t.method || "", t.note || "",
    t.currency, t.amount, t.exchangeRate, t.baseAmount,
    effectivePersonalBucket(t) || "", t.contributionBucket || "", t.vaultName || "",
    t.source || "", t.id || "",
  ].map(cell).join(","));
  return [header.join(","), ...lines].join("\r\n");
}

// Paid-but-unrecorded payments: clients/packages marked paid with no
// matching ledger income surface for one-tap recording by Denis. Each
// item carries the exact
// transaction input to record, reusing the existing dedupe keys so a
// payment can never be recorded twice.
export function unrecordedPayments(clients, transactions, { today = isoDate(), usdToAed = DEFAULT_USD_TO_AED } = {}) {
  const rows = transactions || [];
  const hasDedupe = (key) => rows.some((t) => t.dedupeKey === key);
  const items = [];
  (clients || []).forEach((client) => {
    (Array.isArray(client.packages) ? client.packages : [])
      .filter((p) => p.paid && num(p.price) > 0 && p.id)
      .forEach((p) => {
        if (hasDedupe(`package:${p.id}`)) return;
        if (rows.some((t) => t.type === "income" && t.packageId === p.id)) return;
        items.push({
          key: `package:${p.id}`,
          clientId: client.id, clientName: client.name || "", kind: "package",
          label: `${p.name || "Package"} · marked paid, no ledger entry`,
          amount: num(p.price), currency: "AED", baseAmount: toBase(p.price, "AED", usdToAed),
          transaction: {
            type: "income", scope: "business", category: "Package",
            amount: num(p.price), currency: "AED", date: today,
            clientId: client.id, clientName: client.name || "", packageId: p.id,
            method: "", note: p.name || "", source: "reconciliation",
            dedupeKey: `package:${p.id}`,
          },
        });
      });
    if (num(client.price) > 0 && client.paymentPaid) {
      const lastPaidDate = validDate(String(client.profile?.lastPaidAt || client.lastPaidAt || "").slice(0, 10))
        ? String(client.profile?.lastPaidAt || client.lastPaidAt).slice(0, 10) : "";
      const dueDate = validDate(client.paymentDueDate) ? client.paymentDueDate : "";
      const expectedKeys = [
        dueDate ? `monthly:${client.id}:${dueDate}` : null,
        lastPaidDate ? `monthly:${client.id}:${lastPaidDate}` : null,
      ].filter(Boolean);
      const recorded = expectedKeys.some(hasDedupe)
        // A manually logged monthly payment for this client around the
        // paid date also counts as recorded.
        || rows.some((t) => t.type === "income" && t.clientId === client.id
          && t.category === "Monthly coaching"
          && Math.abs(num(t.amount) - num(client.price)) < 0.01
          && Math.abs(
            (new Date(`${t.date}T12:00:00`) - new Date(`${lastPaidDate || today}T12:00:00`)) / 86400000,
          ) <= 45);
      if (!recorded) {
        const date = lastPaidDate || today;
        items.push({
          key: `monthly:${client.id}:${lastPaidDate || dueDate || today}`,
          clientId: client.id, clientName: client.name || "", kind: "monthly",
          label: `Monthly coaching · marked paid${lastPaidDate ? ` ${lastPaidDate}` : ""}, no ledger entry`,
          amount: num(client.price), currency: "USD", baseAmount: toBase(client.price, "USD", usdToAed),
          transaction: {
            type: "income", scope: "business", category: "Monthly coaching",
            amount: num(client.price), currency: "USD", exchangeRate: usdToAed, date,
            clientId: client.id, clientName: client.name || "",
            method: "Cash", note: client.profile?.packageName || "", source: "reconciliation",
            dedupeKey: `monthly:${client.id}:${lastPaidDate || dueDate || today}`,
          },
        });
      }
    }
  });
  return { total: round2(items.reduce((a, i) => a + i.baseAmount, 0)), items };
}

// --- Phase 3 restructure: Today / Business / Personal computed views ---
// All derived from the existing ledger + client data. Definitions are
// transparent and shown in the UI; nothing here invents money.

const daysInMonth = (monthKey) => {
  const [y, m] = String(monthKey).split("-").map(Number);
  return new Date(y, m, 0).getDate();
};

// Safe to spend (PocketGuard-style, on Ramit's buckets): guilt-free
// money still left, minus planned fixed costs not yet paid this month
// (fixed-cost plan incl. 15% buffer, less fixed spending already
// logged). Investments/savings are already carved out of guilt-free
// by the plan percentages. Insufficient data (no owner-pay base, or
// no fixed-cost plan entered) returns sufficient:false so the UI
// falls back to the owner-pay-ready hero instead of guessing.
export function safeToSpend(transactions, personalSettings, monthKey, { today = isoDate() } = {}) {
  const personal = personalSummary(transactions, personalSettings, monthKey);
  const fixedStillToPay = round2(Math.max(0, personal.fixedPlan.total - personal.buckets.fixedCosts.actual));
  const amount = round2(personal.guiltFreeRemaining - fixedStillToPay);
  const sufficient = personal.base > 0 && personal.fixedPlan.subtotal > 0;
  const isCurrent = monthKeyOf(today) === monthKey;
  const dayOfMonth = isCurrent ? Number(today.slice(8, 10)) : null;
  const daysLeft = isCurrent ? Math.max(1, daysInMonth(monthKey) - dayOfMonth + 1) : null;
  return {
    sufficient,
    amount,
    guiltFreeRemaining: personal.guiltFreeRemaining,
    fixedStillToPay,
    projected: personal.projected,
    base: personal.base,
    daysLeft,
    dailyAllowance: sufficient && daysLeft ? round2(amount / daysLeft) : null,
  };
}

// Cumulative spending pace for a month: actual expense outflow
// (business + personal expenses; transfers/contributions excluded so
// saving never looks like spending) day by day, against a linear pace
// to the month's outflow budget. Budget = business-expenses allocation
// + personal fixed/guilt-free allocations when they exist, else last
// month's actual outflow, else null (no honest pace line).
export function spendingPace(transactions, personalSettings, monthKey, { today = isoDate() } = {}) {
  const totalDays = daysInMonth(monthKey);
  const isCurrent = monthKeyOf(today) === monthKey;
  const lastDay = isCurrent ? Number(today.slice(8, 10)) : totalDays;
  const rows = transactionsInMonth(transactions, monthKey)
    .filter((t) => t.type === "expense");
  const byDay = new Array(totalDays + 1).fill(0);
  rows.forEach((t) => { byDay[Number(t.date.slice(8, 10))] = round2(byDay[Number(t.date.slice(8, 10))] + num(t.baseAmount)); });
  const actual = [];
  let cumulative = 0;
  for (let d = 1; d <= lastDay; d += 1) { cumulative = round2(cumulative + byDay[d]); actual.push(cumulative); }
  const balances = bucketBalances(transactions, monthKey);
  const personal = personalSummary(transactions, personalSettings, monthKey);
  const allocatedBudget = round2(balances.businessAllocatedMonth
    + personal.buckets.fixedCosts.allocation + personal.buckets.guiltFree.allocation);
  const prevOut = round2(transactionsInMonth(transactions, shiftMonth(monthKey, -1))
    .filter((t) => t.type === "expense")
    .reduce((a, t) => a + num(t.baseAmount), 0));
  const budget = allocatedBudget > 0 ? allocatedBudget : (prevOut > 0 ? prevOut : null);
  const pace = budget == null ? null
    : Array.from({ length: lastDay }, (_, i) => round2(budget * (i + 1) / totalDays));
  return {
    actual,
    pace,
    budget,
    budgetSource: allocatedBudget > 0 ? "allocated pots" : (prevOut > 0 ? "last month's outflow" : null),
    totalOut: cumulative,
    pctOfMonth: round2(lastDay / totalDays * 100),
    pctOfBudget: budget ? round2(cumulative / budget * 100) : null,
    onTrack: budget == null ? null : cumulative <= budget * lastDay / totalDays,
  };
}

// Business KPI tiles. Every value is null when the real data cannot
// support it - the UI hides those tiles rather than showing a guess.
// Runway = reserve balances (profit + tax + slow-month, floored at 0
// each) divided by average recent monthly business burn.
// Renewal rate is deliberately absent: packages carry no start/end
// dates, so a renewal denominator cannot be computed honestly yet.
export function businessKpis(clients, transactions, monthKey, usdToAed = DEFAULT_USD_TO_AED) {
  const summary = summarizeMonth(transactions, monthKey);
  const balances = bucketBalances(transactions, monthKey);
  const sessions = sessionsDelivered(clients, monthKey);
  const avg = avgRevenuePerSession(summary.revenue, sessions);
  const burn = recentMonthlyBurn(transactions, monthKey);
  const reserves = round2(Math.max(0, balances.profitBalance)
    + Math.max(0, balances.taxReserveBalance) + Math.max(0, balances.growthBufferBalance));
  const recurringRevenue = round2((clients || [])
    .filter((c) => num(c.price) > 0)
    .reduce((a, c) => a + toBase(c.price, "USD", usdToAed), 0));
  return {
    runwayMonths: burn.average > 0 ? round2(reserves / burn.average) : null,
    reserves,
    burnAverage: burn.average,
    revenuePerSession: avg,
    sessions,
    owed: owedByClients(clients, usdToAed).total,
    breakEvenSessions: breakEvenSessions(summary.businessBurn, avg),
    recurringRevenue: recurringRevenue > 0 ? recurringRevenue : null,
    revenue: summary.revenue,
    businessBurn: summary.businessBurn,
  };
}

// Coming-up list for Today: money owed (chase), renewals/due payments
// in the next 14 days, and - only when private mode is unlocked -
// planned fixed-cost items. Deduped so a due monthly payment is not
// listed as both owed and upcoming.
export function comingUp(clients, personalSettings, {
  privateUnlocked = false, usdToAed = DEFAULT_USD_TO_AED, today = isoDate(),
} = {}) {
  const owed = owedByClients(clients, usdToAed).items.map((i) => ({
    key: `owed:${i.clientId}:${i.kind}:${i.packageId || i.dueDate}`,
    kind: "owed", title: i.clientName,
    sub: i.dueDate ? `${i.label} · due ${i.dueDate}` : `${i.label} · unpaid`,
    amount: i.baseAmount, direction: "in",
  }));
  const seen = new Set(owed.map((i) => `${i.title}:${i.amount}`));
  const upcoming = renewalPipeline(clients, { today, usdToAed }).items
    .filter((i) => !seen.has(`${i.clientName}:${i.baseAmount}`))
    .map((i) => ({
      key: `up:${i.clientId}:${i.kind}:${i.dueDate || i.sessionsLeft}`,
      kind: "renewal", title: i.clientName, sub: i.label,
      amount: i.baseAmount, direction: "in",
    }));
  const fixed = privateUnlocked
    ? normalizePersonalSettings(personalSettings).fixedItems
      .filter((i) => i.amount > 0)
      .map((i) => ({
        key: `fixed:${i.id}`, kind: "fixed", title: i.label,
        sub: "Fixed cost · monthly plan", amount: i.amount, direction: "out",
      }))
    : [];
  return [...owed, ...upcoming, ...fixed];
}

// Per-day personal spend for a month (no-spend heatmap). Level 0 = no
// personal spending that day; 1-3 scale against the month's biggest day.
export function personalSpendHeatmap(transactions, monthKey) {
  const totalDays = daysInMonth(monthKey);
  const byDay = new Array(totalDays + 1).fill(0);
  transactionsInMonth(transactions, monthKey)
    .filter((t) => t.type === "expense" && t.scope === "personal")
    .forEach((t) => { byDay[Number(t.date.slice(8, 10))] = round2(byDay[Number(t.date.slice(8, 10))] + num(t.baseAmount)); });
  const max = Math.max(0, ...byDay);
  const days = Array.from({ length: totalDays }, (_, i) => {
    const spend = byDay[i + 1];
    return {
      day: i + 1,
      date: `${monthKey}-${String(i + 1).padStart(2, "0")}`,
      spend,
      level: spend <= 0 ? 0 : (max > 0 && spend / max > 0.66 ? 3 : (max > 0 && spend / max > 0.33 ? 2 : 1)),
    };
  });
  return { days, noSpendDays: days.filter((d) => d.level === 0).length, maxSpend: max };
}

export function formatAED(n) {
  const value = round2(n);
  const sign = value < 0 ? "-" : "";
  return `${sign}AED ${Math.abs(value).toLocaleString(undefined, { maximumFractionDigits: value % 1 ? 2 : 0 })}`;
}
