// Finance ledger + business overview calculations (Phases 1-2).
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
export const PAYMENT_METHODS = ["Bank transfer", "Cash", "Card", "PayPal", "Other"];

// Auto-split buckets, in display order. Defaults are a starting proposal
// Denis can edit in settings; they must always sum to 100.
export const SPLIT_BUCKETS = [
  { key: "ownerPay", label: "Owner pay" },
  { key: "businessExpenses", label: "Business expenses" },
  { key: "taxReserve", label: "Tax & licence reserve" },
  { key: "growthBuffer", label: "Growth & slow-month buffer" },
];
export const DEFAULT_SPLIT = { ownerPay: 75, businessExpenses: 15, taxReserve: 5, growthBuffer: 5 };
export const DEFAULT_RESERVE_TARGETS = { taxReserve: 6000, growthBuffer: 6000 };
export const TRANSFER_KINDS = [
  { key: "ownerPay", label: "Owner pay taken" },
  { key: "taxReserve", label: "Tax & licence reserve used" },
  { key: "growthBuffer", label: "Growth & slow-month buffer used" },
];

const num = (v) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};
const round2 = (n) => Math.round(num(n) * 100) / 100;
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
  const type = raw.type === "expense" ? "expense" : (raw.type === "transfer" ? "transfer" : "income");
  const bucket = TRANSFER_KINDS.some((k) => k.key === raw.bucket) ? raw.bucket : null;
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
    scope: type === "expense" && raw.scope === "personal" ? "personal" : "business",
    bucket: type === "transfer" ? (bucket || "ownerPay") : null,
    // Split percentages snapshotted when income was recorded; null for
    // legacy Phase 1 income (allocated with DEFAULT_SPLIT) and non-income.
    split: type === "income" ? normalizeSplit(raw.split, null) : null,
    category: String(raw.category || (type === "income" ? "Other income"
      : type === "transfer" ? (TRANSFER_KINDS.find((k) => k.key === (bucket || "ownerPay"))?.label || "Transfer")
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
  const zero = { ownerPay: 0, businessExpenses: 0, taxReserve: 0, growthBuffer: 0 };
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

const emptyBuckets = () => ({ ownerPay: 0, businessExpenses: 0, taxReserve: 0, growthBuffer: 0 });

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
  const totals = { ownerPay: 0, taxReserve: 0, growthBuffer: 0 };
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

export function formatAED(n) {
  const value = round2(n);
  const sign = value < 0 ? "-" : "";
  return `${sign}AED ${Math.abs(value).toLocaleString(undefined, { maximumFractionDigits: value % 1 ? 2 : 0 })}`;
}
