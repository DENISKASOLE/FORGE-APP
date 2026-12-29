import { useEffect, useMemo, useState } from "react";
import { BRAND } from "../../theme/tokens.js";
import { Button } from "../../components/ui/Button.jsx";
import { Field, inputStyle } from "../../components/ui/Field.jsx";
import { BucketBars, HeroCard, InsightCard, KpiRow, ListRow, PaceChart, ProgressBar as DSProgressBar, SectionCard, SegmentedControl, EmptyState } from "../../components/ui/DesignSystem.jsx";
import { Sheet } from "../../components/ui/Sheet.jsx";
import { confirmDialog } from "../../components/ui/ConfirmDialog.jsx";
import { showToast } from "../../components/ui/Toast.jsx";
import { isoDate } from "../../lib/dateUtils.js";
import { useIsMobile, useCoachLayout } from "../../lib/browser.js";
import {
  BUSINESS_EXPENSE_CATEGORIES, INCOME_CATEGORIES, PAYMENT_METHODS, paymentMethodLabel,
  PERSONAL_BUCKETS, PERSONAL_EXPENSE_CATEGORIES, PROFIT_FIRST_SPLIT, SPLIT_BUCKETS, TRANSFER_KINDS,
  addTransaction, bucketBalances, businessKpis,
  clientFinanceRows, comingUp, effectivePersonalBucket, expenseCategoryTotals, formatAED,
  incomeForecast, makeTransaction, monthKeyOf, monthLabel, monthlyMoneyReport,
  normalizeFinanceState, personalBucketForCategory, personalSpendHeatmap,
  personalPlanForMonth, personalSummary, recentSessionVolume, removeTransaction,
  safeToSpend, shiftMonth, simulatePriceChange, spendingPace,
  summarizeMonth, transactionsToCsv, unrecordedPayments, updateFinanceSettings,
  updatePersonalPlan, updatePersonalSettings, validatePersonalPlan, validateSplit,
} from "../../lib/finance.js";
import { loadFinances, saveFinances } from "../../lib/financeStore.js";
import { Skeleton } from "../../components/ui/Skeleton.jsx";
import { humanError } from "../../lib/humanError.js";
import { BackButton } from "../../components/ui/BubbleButton.jsx";

const TABS = [
  { key: "today", label: "Today" },
  { key: "business", label: "Business" },
  { key: "personal", label: "Personal" },
  { key: "activity", label: "Activity" },
];

const BUCKET_COLORS = {
  profit: "var(--green)", ownerPay: "var(--accent)", businessExpenses: "var(--yellow)",
  taxReserve: "var(--blue)", growthBuffer: "var(--violet)",
  fixedCosts: "var(--accent)", investments: "var(--blue)",
  savingsGoals: "var(--yellow)", guiltFree: "var(--gold)",
};

const labelStyle = { fontFamily: BRAND.sans, color: BRAND.dim, fontSize: 11, fontWeight: 500, letterSpacing: "0.14em", textTransform: "uppercase" };
const mutedStyle = { fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 13, lineHeight: 1.6 };
const rowStyle = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, borderTop: `${BRAND.hairline} solid ${BRAND.lineSoft}`, paddingTop: 10, marginTop: 10 };

function Empty({ title, body }) {
  return (
    <SectionCard style={{ textAlign: "center", padding: 26 }}>
      <div style={{ fontFamily: BRAND.display, fontSize: 20, fontWeight: 700, letterSpacing: "-0.02em", color: BRAND.text }}>{title}</div>
      <div style={{ ...mutedStyle, marginTop: 6 }}>{body}</div>
    </SectionCard>
  );
}

// Ramit donut: four buckets around the owner-pay base.
function PersonalDonut({ personal }) {
  const r = 46; const c = 2 * Math.PI * r;
  const segments = PERSONAL_BUCKETS.reduce((acc, { key }) => {
    const frac = personal.base > 0 ? personal.buckets[key].allocation / personal.base : 0;
    const start = acc.reduce((a, seg) => a + seg.frac, 0);
    return [...acc, { key, frac, dash: frac * c, offset: -start * c }];
  }, []);
  return (
    <svg viewBox="0 0 120 120" style={{ width: 112, flexShrink: 0 }} role="img" aria-label="Conscious Spending Plan buckets">
      <circle cx="60" cy="60" r={r} fill="none" stroke="var(--chip)" strokeWidth="17" />
      {segments.map((seg) => (
        <circle key={seg.key} cx="60" cy="60" r={r} fill="none" stroke={BUCKET_COLORS[seg.key]}
          strokeWidth="17" strokeDasharray={`${seg.dash} ${c}`} strokeDashoffset={seg.offset}
          transform="rotate(-90 60 60)" />
      ))}
      <text x="60" y="57" textAnchor="middle" fontFamily="var(--display)" fontSize="14" fontWeight="700" fill="var(--ink)">
        {Math.round(personal.base).toLocaleString()}
      </text>
      <text x="60" y="73" textAnchor="middle" fontFamily="var(--sans)" fontSize="8" fontWeight="800" fill="var(--ink-3)">OWNER PAY</text>
    </svg>
  );
}

function ProgressBar({ value, target, color }) {
  return <DSProgressBar value={value} max={target} color={color} style={{ marginTop: 10 }} />;
}

function SplitBar({ split }) {
  return (
    <div style={{ display: "flex", height: 16, borderRadius: 999, overflow: "hidden", marginTop: 12 }}>
      {SPLIT_BUCKETS.map(({ key }) => (
        <div key={key} style={{ width: `${split[key]}%`, background: BUCKET_COLORS[key], minWidth: split[key] > 0 ? 4 : 0 }} />
      ))}
    </div>
  );
}

// Edit auto-split percentages + reserve targets. Percentages must sum to
// 100; saving only affects future payments (past income keeps the split
// it was recorded with).
function SplitSheet({ settings, onClose, onSave }) {
  const [split, setSplit] = useState(() => Object.fromEntries(
    SPLIT_BUCKETS.map(({ key }) => [key, String(settings.split[key])]),
  ));
  const [targets, setTargets] = useState({
    taxReserve: String(settings.reserveTargets.taxReserve),
    growthBuffer: String(settings.reserveTargets.growthBuffer),
  });
  const [saving, setSaving] = useState(false);
  const numeric = Object.fromEntries(SPLIT_BUCKETS.map(({ key }) => [key, Number(split[key] || 0)]));
  const { valid, total } = validateSplit(numeric);

  async function submit() {
    if (!valid) { showToast("Percentages must add up to 100.", "warn"); return; }
    setSaving(true);
    try {
      await onSave(numeric, {
        taxReserve: Math.max(0, Number(targets.taxReserve || 0)),
        growthBuffer: Math.max(0, Number(targets.growthBuffer || 0)),
      });
      onClose();
    } catch (e) {
      showToast(e?.message || "Could not save. Try again.", "error");
    } finally { setSaving(false); }
  }

  return (
    <Sheet title="Auto-split settings" onClose={onClose} sidePanel maxWidth={560}>
      <div style={{ display: "grid", gap: 12 }}>
        <div style={mutedStyle}>
          Every new client payment divides itself by these percentages. Changing them only affects
          future payments, money already logged keeps the split it arrived with.
        </div>
        <SplitBar split={numeric} />
        <Button variant="dark" style={{ width: "100%" }}
          onClick={() => setSplit(Object.fromEntries(SPLIT_BUCKETS.map(({ key }) => [key, String(PROFIT_FIRST_SPLIT[key])])))}>
          Use Profit First starting split · 5 / 50 / 20 / 15 / 10
        </Button>
        <div style={{ ...mutedStyle, fontSize: 12 }}>
          Profit First (Michalowicz) starting point, profit first, then owner pay, tax, operating,
          slow-month buffer. Editable; saving applies to future payments only.
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {SPLIT_BUCKETS.map(({ key, label }) => (
            <Field key={key} label={`${label} %`} type="number" value={split[key]}
              onChange={(v) => setSplit((s) => ({ ...s, [key]: v }))} />
          ))}
        </div>
        <div style={{ ...mutedStyle, color: valid ? BRAND.green : BRAND.yellow }}>
          Total: {total}%{valid ? ", good." : ", must add up to 100%."}
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <Field label="Tax & licence target (AED)" type="number" value={targets.taxReserve}
            onChange={(v) => setTargets((t) => ({ ...t, taxReserve: v }))} />
          <Field label="Slow-month target (AED)" type="number" value={targets.growthBuffer}
            onChange={(v) => setTargets((t) => ({ ...t, growthBuffer: v }))} />
        </div>
        <Button onClick={submit} disabled={saving || !valid} style={{ width: "100%" }}>
          {saving ? "Saving..." : "Save split"}
        </Button>
      </div>
    </Sheet>
  );
}

// Record money leaving a bucket: owner pay taken, or a reserve being used.
// A transfer, not an expense - it never counts as business burn.
function TransferSheet({ initialBucket, balances, onClose, onSave }) {
  const today = isoDate();
  const [bucket, setBucket] = useState(initialBucket || "ownerPay");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const available = bucket === "ownerPay" ? balances.ownerPayAvailable
    : bucket === "profit" ? balances.profitBalance
    : bucket === "taxReserve" ? balances.taxReserveBalance : balances.growthBufferBalance;
  const value = Number(amount || 0);

  async function submit() {
    if (!(value > 0)) { showToast("Enter an amount first.", "warn"); return; }
    if (value > available) {
      const ok = await confirmDialog(
        `That is more than the ${formatAED(available)} currently in this pot. Record it anyway? The balance will show negative until more payments arrive.`,
        { confirmLabel: "Record anyway" },
      );
      if (!ok) return;
    }
    setSaving(true);
    try {
      await onSave(makeTransaction({
        type: "transfer", bucket, amount: value, currency: "AED",
        date: date || today, note: note.trim(), source: "manual",
      }));
      onClose();
    } catch (e) {
      showToast(e?.message || "Could not save. Try again.", "error");
    } finally { setSaving(false); }
  }

  return (
    <Sheet title="Record owner pay / reserve use" onClose={onClose} sidePanel maxWidth={560}>
      <div style={{ display: "grid", gap: 12 }}>
        <label style={{ display: "block" }}>
          <div style={{ ...labelStyle, marginBottom: 6 }}>From</div>
          <select value={bucket} onChange={(e) => setBucket(e.target.value)} style={inputStyle()}>
            {TRANSFER_KINDS.map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
          </select>
        </label>
        <div style={mutedStyle}>Available in this pot: <b style={{ color: available >= 0 ? BRAND.text : BRAND.red }}>{formatAED(available)}</b></div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <Field label="Amount (AED)" type="number" value={amount} onChange={setAmount} placeholder="0" />
          <Field label="Date" type="date" value={date} onChange={setDate} />
        </div>
        <Field label="Note (optional)" value={note} onChange={setNote}
          placeholder={bucket === "ownerPay" ? "e.g. December owner pay" : "e.g. Licence renewal"} />
        <Button onClick={submit} disabled={saving} style={{ width: "100%" }}>{saving ? "Saving..." : "Save transfer"}</Button>
      </div>
    </Sheet>
  );
}

function LogSheet({ clients, usdToAed, split, initialType = "income", initialScope = "business", initialCategory = null, onClose, onSave }) {
  const today = isoDate();
  const [form, setForm] = useState({
    type: initialType, scope: initialScope, amount: "", currency: "AED",
    exchangeRate: String(usdToAed || 3.6725), date: today,
    category: initialCategory || (initialType === "income" ? INCOME_CATEGORIES[0]
      : (initialScope === "personal" ? PERSONAL_EXPENSE_CATEGORIES[0] : BUSINESS_EXPENSE_CATEGORIES[0])),
    personalBucket: personalBucketForCategory(initialCategory || PERSONAL_EXPENSE_CATEGORIES[0]) || "fixedCosts",
    clientId: "", method: PAYMENT_METHODS[0], note: "",
  });
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));
  const categories = form.type === "income"
    ? INCOME_CATEGORIES
    : (form.scope === "personal" ? PERSONAL_EXPENSE_CATEGORIES : BUSINESS_EXPENSE_CATEGORIES);
  const amount = Number(form.amount || 0);
  const rate = Number(form.exchangeRate || 0);
  const basePreview = amount > 0 ? (form.currency === "USD" ? amount * rate : amount) : 0;

  function switchType(type) {
    setForm((f) => ({
      ...f, type,
      category: type === "income" ? INCOME_CATEGORIES[0]
        : (f.scope === "personal" ? PERSONAL_EXPENSE_CATEGORIES[0] : BUSINESS_EXPENSE_CATEGORIES[0]),
    }));
  }
  function switchScope(scope) {
    setForm((f) => ({
      ...f, scope,
      category: scope === "personal" ? PERSONAL_EXPENSE_CATEGORIES[0] : BUSINESS_EXPENSE_CATEGORIES[0],
      personalBucket: personalBucketForCategory(PERSONAL_EXPENSE_CATEGORIES[0]) || "fixedCosts",
    }));
  }
  function switchCategory(category) {
    setForm((f) => ({
      ...f, category,
      // Default the bucket from the category; Denis can override below.
      personalBucket: personalBucketForCategory(category) || f.personalBucket,
    }));
  }
  async function submit() {
    if (!(amount > 0)) { showToast("Enter an amount first.", "warn"); return; }
    if (form.currency === "USD" && !(rate > 0)) { showToast("Enter the USD to AED rate.", "warn"); return; }
    const client = clients.find((c) => c.id === form.clientId);
    setSaving(true);
    try {
      await onSave(makeTransaction({
        type: form.type, scope: form.type === "income" ? "business" : form.scope,
        personalBucket: form.type === "expense" && form.scope === "personal" ? form.personalBucket : null,
        amount, currency: form.currency, exchangeRate: rate, date: form.date || today,
        category: form.category, clientId: client?.id || null, clientName: client?.name || "",
        method: form.method, note: form.note.trim(), source: "manual",
      }), form.currency === "USD" ? rate : null);
      onClose();
    } catch (e) {
      showToast(e?.message || "Could not save. Try again.", "error");
    } finally { setSaving(false); }
  }

  const seg = (active) => ({
    flex: 1, fontFamily: BRAND.sans, border: `${BRAND.hairline} solid ${active ? "transparent" : BRAND.line}`,
    background: active ? BRAND.btnBg : BRAND.card2, color: active ? BRAND.btnInk : BRAND.text,
    borderRadius: 999, padding: "10px 8px", fontWeight: 500, fontSize: 13, cursor: "pointer",
  });

  return (
    <Sheet title="Log payment or expense" onClose={onClose} sidePanel maxWidth={560}>
      <div style={{ display: "grid", gap: 12 }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 110px", gap: 10 }}>
          <Field label="Amount" type="number" value={form.amount} onChange={(v) => set("amount", v)} placeholder="0" />
          <label style={{ display: "block" }}>
            <div style={{ ...labelStyle, marginBottom: 6 }}>Currency</div>
            <select value={form.currency} onChange={(e) => set("currency", e.target.value)} style={inputStyle()}>
              <option value="AED">AED</option>
              <option value="USD">USD</option>
            </select>
          </label>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" style={seg(form.type === "income")} onClick={() => switchType("income")}>Income</button>
          <button type="button" style={seg(form.type === "expense")} onClick={() => switchType("expense")}>Expense</button>
        </div>
        {form.type === "expense" && (
          <div style={{ display: "flex", gap: 8 }}>
            <button type="button" style={seg(form.scope === "business")} onClick={() => switchScope("business")}>Business</button>
            <button type="button" style={seg(form.scope === "personal")} onClick={() => switchScope("personal")}>Personal</button>
          </div>
        )}
        {form.type === "expense" && form.scope === "personal" && (
          <div>
            <div style={{ ...labelStyle, marginBottom: 6 }}>Personal bucket</div>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" style={seg(form.personalBucket === "fixedCosts")} onClick={() => set("personalBucket", "fixedCosts")}>Fixed Costs</button>
              <button type="button" style={seg(form.personalBucket === "guiltFree")} onClick={() => set("personalBucket", "guiltFree")}>Guilt-Free</button>
            </div>
          </div>
        )}
        {form.type === "income" && split && (
          <div style={{ ...mutedStyle, fontSize: 12 }}>
            Auto-splits {SPLIT_BUCKETS.filter(({ key }) => split[key] > 0).map(({ key, label }) => `${split[key]}% ${label.toLowerCase()}`).join(" · ")}.
          </div>
        )}
        {form.currency === "USD" && (
          <div>
            <Field label="USD to AED rate" type="number" value={form.exchangeRate} onChange={(v) => set("exchangeRate", v)} />
            {basePreview > 0 && <div style={{ ...mutedStyle, marginTop: 6 }}>Counts as {formatAED(basePreview)} in your totals.</div>}
          </div>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <Field label="Date" type="date" value={form.date} onChange={(v) => set("date", v)} />
          <label style={{ display: "block" }}>
            <div style={{ ...labelStyle, marginBottom: 6 }}>Category</div>
            <select value={form.category} onChange={(e) => switchCategory(e.target.value)} style={inputStyle()}>
              {categories.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </label>
        </div>
        <label style={{ display: "block" }}>
          <div style={{ ...labelStyle, marginBottom: 6 }}>Client (optional)</div>
          <select value={form.clientId} onChange={(e) => set("clientId", e.target.value)} style={inputStyle()}>
            <option value="">No client</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <label style={{ display: "block" }}>
            <div style={{ ...labelStyle, marginBottom: 6 }}>Method</div>
            <select value={form.method} onChange={(e) => set("method", e.target.value)} style={inputStyle()}>
              {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </label>
          <Field label="Note (optional)" value={form.note} onChange={(v) => set("note", v)} />
        </div>
        <Button onClick={submit} disabled={saving} style={{ width: "100%" }}>{saving ? "Saving..." : "Save entry"}</Button>
      </div>
    </Sheet>
  );
}

// Edit the Conscious Spending Plan: bucket percentages (saved effective
// from the month being viewed, so past months keep their plan), fixed
// cost items, savings vaults and the Worry-Free Number.
function PlanSheet({ personal, month, onClose, onSave }) {
  const currentPlan = personalPlanForMonth(personal, month);
  const [plan, setPlan] = useState(() => Object.fromEntries(
    PERSONAL_BUCKETS.map(({ key }) => [key, String(currentPlan[key])]),
  ));
  const [fixedItems, setFixedItems] = useState(() => personal.fixedItems.map((i) => ({ ...i, amount: String(i.amount || "") })));
  const [vaults, setVaults] = useState(() => personal.vaults.map((v) => ({
    ...v, target: String(v.target || ""), monthlyAmount: String(v.monthlyAmount || ""),
  })));
  const [worryFree, setWorryFree] = useState(String(personal.worryFreeNumber));
  const [saving, setSaving] = useState(false);
  const numeric = Object.fromEntries(PERSONAL_BUCKETS.map(({ key }) => [key, Number(plan[key] || 0)]));
  const { valid, total, warnings } = validatePersonalPlan(numeric);

  async function submit() {
    if (!valid) { showToast("Percentages must add up to 100.", "warn"); return; }
    setSaving(true);
    try {
      await onSave({
        plan: numeric,
        fixedItems: fixedItems.map((i) => ({ id: i.id, label: i.label.trim() || "Fixed cost", amount: Math.max(0, Number(i.amount || 0)) })),
        vaults: vaults.filter((v) => v.name.trim()).map((v) => ({
          id: v.id, name: v.name.trim(),
          target: Math.max(0, Number(v.target || 0)),
          monthlyAmount: Math.max(0, Number(v.monthlyAmount || 0)),
        })),
        worryFreeNumber: Math.max(0, Number(worryFree || 0)),
      });
      onClose();
    } catch (e) {
      showToast(e?.message || "Could not save. Try again.", "error");
    } finally { setSaving(false); }
  }

  return (
    <Sheet title="Conscious Spending Plan" onClose={onClose} sidePanel maxWidth={560}>
      <div style={{ display: "grid", gap: 14 }}>
        <div style={mutedStyle}>
          Ramit Sethi's four buckets of your owner pay. Saving applies from {monthLabel(month)} onwards,
          earlier months keep the plan they had.
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {PERSONAL_BUCKETS.map(({ key, label, rangeLabel }) => (
            <Field key={key} label={`${label} % · Ramit ${rangeLabel}`} type="number" value={plan[key]}
              onChange={(v) => setPlan((p) => ({ ...p, [key]: v }))} />
          ))}
        </div>
        <div style={{ ...mutedStyle, color: valid ? BRAND.green : BRAND.yellow }}>
          Total: {total}%{valid ? ", good." : ", must add up to 100%."}
        </div>
        {warnings.map((w) => (
          <div key={w.key} style={{ ...mutedStyle, color: BRAND.yellow, fontSize: 12 }}>{w.message} Your call, it still saves.</div>
        ))}
        <div>
          <div style={{ ...labelStyle, marginBottom: 8 }}>Fixed costs each month (AED)</div>
          <div style={{ display: "grid", gap: 8 }}>
            {fixedItems.map((item, idx) => (
              <div key={item.id} style={{ display: "grid", gridTemplateColumns: "1fr 110px", gap: 8 }}>
                <Field label={idx === 0 ? "Item" : ""} value={item.label}
                  onChange={(v) => setFixedItems((list) => list.map((x, i) => (i === idx ? { ...x, label: v } : x)))} />
                <Field label={idx === 0 ? "AED / month" : ""} type="number" value={item.amount}
                  onChange={(v) => setFixedItems((list) => list.map((x, i) => (i === idx ? { ...x, amount: v } : x)))} placeholder="0" />
              </div>
            ))}
          </div>
          <div style={{ ...mutedStyle, fontSize: 12, marginTop: 8 }}>
            The app adds Ramit's 15% buffer on top for the costs everyone forgets.
          </div>
        </div>
        <div>
          <div style={{ ...labelStyle, marginBottom: 8 }}>Savings vaults · focus on 2–3 at a time</div>
          <div style={{ display: "grid", gap: 10 }}>
            {vaults.map((vault, idx) => (
              <div key={vault.id} style={{ display: "grid", gridTemplateColumns: "1fr 100px 100px auto", gap: 8, alignItems: "end" }}>
                <Field label={idx === 0 ? "Vault" : ""} value={vault.name}
                  onChange={(v) => setVaults((list) => list.map((x, i) => (i === idx ? { ...x, name: v } : x)))} />
                <Field label={idx === 0 ? "Target" : ""} type="number" value={vault.target}
                  onChange={(v) => setVaults((list) => list.map((x, i) => (i === idx ? { ...x, target: v } : x)))} placeholder="0" />
                <Field label={idx === 0 ? "AED / month" : ""} type="number" value={vault.monthlyAmount}
                  onChange={(v) => setVaults((list) => list.map((x, i) => (i === idx ? { ...x, monthlyAmount: v } : x)))} placeholder="0" />
                <Button variant="red" onClick={() => setVaults((list) => list.filter((_, i) => i !== idx))} style={{ padding: "10px 12px" }}>x</Button>
              </div>
            ))}
          </div>
          <Button variant="dark" style={{ width: "100%", marginTop: 10 }}
            onClick={() => setVaults((list) => [...list, { id: `vault-${Date.now()}`, name: "", target: "", monthlyAmount: "" }])}>
            + Add vault
          </Button>
        </div>
        <Field label="Worry-Free Number (AED), under this, don't think twice" type="number"
          value={worryFree} onChange={setWorryFree} />
        <Button onClick={submit} disabled={saving || !valid} style={{ width: "100%" }}>
          {saving ? "Saving..." : "Save plan"}
        </Button>
      </div>
    </Sheet>
  );
}

// Record money moved into Investments or a Savings vault. A contribution,
// not spending - it never counts against guilt-free or fixed costs.
function ContributionSheet({ initial, vaults, onClose, onSave }) {
  const today = isoDate();
  const [kind, setKind] = useState(initial?.kind || "investments");
  const [vaultId, setVaultId] = useState(initial?.vaultId || vaults[0]?.id || "");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(today);
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const value = Number(amount || 0);

  async function submit() {
    if (!(value > 0)) { showToast("Enter an amount first.", "warn"); return; }
    const vault = vaults.find((v) => v.id === vaultId);
    if (kind === "savingsGoals" && !vault) { showToast("Add a savings vault in Edit plan first.", "warn"); return; }
    setSaving(true);
    try {
      await onSave(makeTransaction({
        type: "contribution", contributionBucket: kind,
        vaultId: kind === "savingsGoals" ? vault.id : null,
        vaultName: kind === "savingsGoals" ? vault.name : "",
        amount: value, currency: "AED", date: date || today,
        note: note.trim(), source: "manual",
      }));
      onClose();
    } catch (e) {
      showToast(e?.message || "Could not save. Try again.", "error");
    } finally { setSaving(false); }
  }

  const seg = (active) => ({
    flex: 1, fontFamily: BRAND.sans, border: `${BRAND.hairline} solid ${active ? "transparent" : BRAND.line}`,
    background: active ? BRAND.btnBg : BRAND.card2, color: active ? BRAND.btnInk : BRAND.text,
    borderRadius: 999, padding: "10px 8px", fontWeight: 500, fontSize: 13, cursor: "pointer",
  });

  return (
    <Sheet title="Record contribution" onClose={onClose} sidePanel maxWidth={560}>
      <div style={{ display: "grid", gap: 12 }}>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" style={seg(kind === "investments")} onClick={() => setKind("investments")}>Investments</button>
          <button type="button" style={seg(kind === "savingsGoals")} onClick={() => setKind("savingsGoals")}>Savings vault</button>
        </div>
        {kind === "savingsGoals" && (
          <label style={{ display: "block" }}>
            <div style={{ ...labelStyle, marginBottom: 6 }}>Vault</div>
            <select value={vaultId} onChange={(e) => setVaultId(e.target.value)} style={inputStyle()}>
              {vaults.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
            </select>
          </label>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <Field label="Amount (AED)" type="number" value={amount} onChange={setAmount} placeholder="0" />
          <Field label="Date" type="date" value={date} onChange={setDate} />
        </div>
        <Field label="Note (optional)" value={note} onChange={setNote}
          placeholder={kind === "investments" ? "e.g. Monthly investment" : "e.g. Monthly saving"} />
        <Button onClick={submit} disabled={saving} style={{ width: "100%" }}>{saving ? "Saving..." : "Save contribution"}</Button>
      </div>
    </Sheet>
  );
}

// Phase 4 insights: monthly report, forecast, price simulator and the
// unrecorded-payments checklist. All figures come from the already
// private-mode-filtered transactions passed in, so locked mode never
// leaks personal amounts here. Client revenue always shows.
function changeText(change, format = formatAED) {
  if (!change || change.delta === 0) return "same as last month";
  const arrow = change.delta > 0 ? "▲" : "▼";
  const pct = change.pct == null ? "" : ` (${Math.abs(change.pct)}%)`;
  return `${arrow} ${format(Math.abs(change.delta))}${pct} vs last month`;
}

function MoneyReportCard({ report, privateUnlocked }) {
  const c = report.current;
  if (!report.hasData) {
    return (
      <Empty
        title="Monthly money report"
        body="Once you log payments and expenses, this becomes your monthly check-in: revenue, burn, savings rate and your best client, compared with last month."
      />
    );
  }
  const rows = [
    ["Revenue", formatAED(c.revenue), changeText(report.changes.revenue)],
    ["Business burn", formatAED(c.businessBurn), changeText(report.changes.businessBurn)],
    ["Net (revenue − burn)", formatAED(c.net), changeText(report.changes.net)],
    ["Owner pay allocated / taken", `${formatAED(c.ownerPayAllocated)} / ${formatAED(c.ownerPayTaken)}`, changeText(report.changes.ownerPayTaken)],
    ["Sessions delivered", String(c.sessions), changeText(report.changes.sessions, (n) => `${n} session${n === 1 ? "" : "s"}`)],
    ["Avg revenue / session", c.avgRevenuePerSession == null ? "—" : formatAED(c.avgRevenuePerSession), c.sessions ? "from logged revenue" : "no sessions logged"],
  ];
  if (privateUnlocked) {
    rows.push(
      ["Investments + savings", formatAED(c.contributions),
        c.savingsRate == null ? "record owner pay to see your savings rate" : `${c.savingsRate}% of owner pay received`],
      ["Guilt-free spent / left",
        c.guiltFreeRemaining == null ? formatAED(c.guiltFreeSpent) : `${formatAED(c.guiltFreeSpent)} / ${formatAED(c.guiltFreeRemaining)}`,
        c.guiltFreeProjected ? "left is projected until owner pay is recorded" : "spend the rest with zero guilt"],
    );
  }
  return (
    <SectionCard title="Monthly money report" sub={monthLabel(report.monthKey)}>
      {rows.map(([label, value, note]) => (
        <div key={label} style={rowStyle}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontFamily: BRAND.sans, fontSize: 14, color: BRAND.text }}>{label}</div>
            <div style={{ ...mutedStyle, fontSize: 12 }}>{note}</div>
          </div>
          <div style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 14, color: BRAND.text, whiteSpace: "nowrap" }}>{value}</div>
        </div>
      ))}
      {c.bestClient && (
        <div style={{ ...mutedStyle, fontSize: 12, marginTop: 12 }}>
          Best client: <b style={{ color: BRAND.text }}>{c.bestClient.clientName}</b> · {formatAED(c.bestClient.revenue)} logged.
          {c.biggestExpense && <> Biggest expense: {c.biggestExpense.category} · {formatAED(c.biggestExpense.total)}.</>}
        </div>
      )}
      {!report.hasPreviousData && (
        <div style={{ ...mutedStyle, fontSize: 12, marginTop: 8 }}>No data last month yet, so comparisons start next month.</div>
      )}
    </SectionCard>
  );
}

function ForecastCard({ forecast }) {
  return (
    <SectionCard title="Forecast" sub="Estimate, not a promise">
      {!forecast.hasData ? (
        <div style={{ ...mutedStyle, marginTop: 8 }}>
          Set monthly prices/due dates or session packages and this projects the next 30, 60 and 90 days.
        </div>
      ) : (
        <>
          {forecast.horizons.map((h) => (
            <div key={h.days} style={rowStyle}>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontFamily: BRAND.sans, fontSize: 14, color: BRAND.text }}>Next {h.days} days</div>
                <div style={{ ...mutedStyle, fontSize: 12 }}>
                  {formatAED(h.monthlyIncome)} monthly dues{h.packageIncome > 0 ? ` + ${formatAED(h.packageIncome)} package renewals` : ""}
                  {h.expectedBurn != null ? ` − ${formatAED(h.expectedBurn)} expected burn` : ""}
                </div>
              </div>
              <div style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                <div style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 14, color: BRAND.green }}>{formatAED(h.expectedIncome)}</div>
                {h.expectedNet != null && (
                  <div style={{ ...mutedStyle, fontSize: 12 }}>net ≈ {formatAED(h.expectedNet)}</div>
                )}
              </div>
            </div>
          ))}
          {forecast.assumptions.map((a) => (
            <div key={a} style={{ ...mutedStyle, fontSize: 12, marginTop: 8 }}>{a}</div>
          ))}
        </>
      )}
    </SectionCard>
  );
}

function PriceSimulatorCard({ avgPerSession, sessionsPerMonth, businessBurn }) {
  const [change, setChange] = useState("50");
  const [sessions, setSessions] = useState("");
  const [price, setPrice] = useState("");
  const currentPrice = price === "" ? (avgPerSession || 0) : Number(price || 0);
  const volume = sessions === "" ? sessionsPerMonth : Number(sessions || 0);
  const sim = simulatePriceChange({
    sessionsPerMonth: volume,
    currentPrice,
    newPrice: Math.max(0, currentPrice + Number(change || 0)),
    businessBurnMonthly: businessBurn,
  });
  return (
    <SectionCard title="Price simulator" sub="Estimate at current volume">
      <div style={{ ...mutedStyle, marginTop: 8 }}>
        What happens if your session price moves, assuming the same number of sessions still sell?
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 10, marginTop: 12 }}>
        <Field label="Current AED / session" type="number" value={price}
          onChange={setPrice} placeholder={avgPerSession ? String(Math.round(avgPerSession)) : "300"} />
        <Field label="Change (+/− AED)" type="number" value={change} onChange={setChange} />
        <Field label="Sessions / month" type="number" value={sessions}
          onChange={setSessions} placeholder={String(Math.round(sessionsPerMonth) || 0)} />
      </div>
      {currentPrice > 0 && volume > 0 ? (
        <div style={{ ...mutedStyle, marginTop: 12 }}>
          <b style={{ color: sim.monthlyDelta >= 0 ? BRAND.green : BRAND.red }}>
            {sim.monthlyDelta >= 0 ? "+" : "−"}{formatAED(Math.abs(sim.monthlyDelta))}/month
          </b>
          {" "}({sim.annualDelta >= 0 ? "+" : "−"}{formatAED(Math.abs(sim.annualDelta))}/year) at {volume} sessions.
          Projected revenue {formatAED(sim.projectedMonthlyRevenue)}/month.
          {sim.breakEvenBefore != null && sim.breakEvenAfter != null && businessBurn > 0 && (
            <> Break-even moves from {sim.breakEvenBefore} to {sim.breakEvenAfter} sessions against this month's burn.</>
          )}
        </div>
      ) : (
        <div style={{ ...mutedStyle, fontSize: 12, marginTop: 12 }}>
          Enter a session price and monthly volume, your recent session average fills in automatically once sessions are logged.
        </div>
      )}
    </SectionCard>
  );
}

function ReconciliationCard({ items, total, onRecord, recordingKey }) {
  if (!items.length) return null;
  return (
    <SectionCard title="Unrecorded payments" pill={formatAED(total)}>
      <div style={{ ...mutedStyle, marginTop: 8 }}>
        Marked paid in the app but missing from your ledger. One tap records each.
      </div>
      {items.map((item) => (
        <div key={item.key} style={rowStyle}>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 14, color: BRAND.text }}>{item.clientName}</div>
            <div style={{ ...mutedStyle, fontSize: 12 }}>{item.label}</div>
          </div>
          <div style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 14, color: BRAND.green, whiteSpace: "nowrap" }}>
            {item.currency === "USD" ? `$${item.amount.toLocaleString()}` : formatAED(item.baseAmount)}
          </div>
          <Button variant="dark" disabled={recordingKey === item.key}
            onClick={() => onRecord(item)} style={{ padding: "8px 12px", flexShrink: 0 }}>
            {recordingKey === item.key ? "Saving..." : "Record"}
          </Button>
        </div>
      ))}
    </SectionCard>
  );
}

// Coach-only finances, restructured (Phase 3 design v2): Today /
// Business / Personal / Activity on the existing ledger engine.
// Private mode only locks personal money. All clients, including
// Online and Self-guided, and their revenue always show.
export function FinancesScreen({ user, clients, privateUnlocked, selectClient, onBack }) {
  const isMobile = useIsMobile(520);
  const coachLayout = useCoachLayout();
  const [tab, setTab] = useState("today");
  const [month, setMonth] = useState(monthKeyOf());
  const [state, setState] = useState(() => normalizeFinanceState(null));
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [showLog, setShowLog] = useState(false);
  const [logPreset, setLogPreset] = useState({ type: "income", scope: "business", category: null });
  const [showSplit, setShowSplit] = useState(false);
  const [showPlan, setShowPlan] = useState(false);
  const [contribution, setContribution] = useState(null);
  const [transferBucket, setTransferBucket] = useState(null);
  const [activityQuery, setActivityQuery] = useState("");
  const [activityFilter, setActivityFilter] = useState("all");
  const [recordingKey, setRecordingKey] = useState(null);

  useEffect(() => {
    let active = true;
    loadFinances(user.id)
      .then((loaded) => { if (active) { setState(loaded); setLoadError(""); } })
      .catch((e) => { if (active) setLoadError(humanError(e, "Could not load finances.")); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user.id, reloadKey]);

  // While private mode is locked, hide personal money only; the
  // Personal tab stays fully locked too.
  const visibleTx = useMemo(
    () => state.transactions.filter((t) => privateUnlocked || (t.scope !== "personal" && t.type !== "contribution")),
    [state.transactions, privateUnlocked],
  );

  const summary = useMemo(() => summarizeMonth(visibleTx, month), [visibleTx, month]);
  const balances = useMemo(() => bucketBalances(visibleTx, month), [visibleTx, month]);
  const personal = useMemo(
    () => personalSummary(visibleTx, state.settings.personal, month),
    [visibleTx, state.settings.personal, month],
  );
  const safe = useMemo(
    () => safeToSpend(visibleTx, state.settings.personal, month),
    [visibleTx, state.settings.personal, month],
  );
  const pace = useMemo(
    () => spendingPace(visibleTx, state.settings.personal, month),
    [visibleTx, state.settings.personal, month],
  );
  const kpis = useMemo(
    () => businessKpis(clients, visibleTx, month, state.settings.usdToAed),
    [clients, visibleTx, month, state.settings.usdToAed],
  );
  const upcoming = useMemo(
    () => comingUp(clients, state.settings.personal, {
      privateUnlocked, usdToAed: state.settings.usdToAed,
    }),
    [clients, state.settings.personal, privateUnlocked, state.settings.usdToAed],
  );
  const heat = useMemo(() => personalSpendHeatmap(visibleTx, month), [visibleTx, month]);
  const sessions = kpis.sessions;
  const avg = kpis.revenuePerSession;
  const breakEven = kpis.breakEvenSessions;
  const burnByCategory = useMemo(() => expenseCategoryTotals(visibleTx, month, "business"), [visibleTx, month]);
  const clientRows = useMemo(
    () => clientFinanceRows(clients, visibleTx, month, state.settings.usdToAed),
    [clients, visibleTx, month, state.settings.usdToAed],
  );
  const report = useMemo(
    () => monthlyMoneyReport(visibleTx, clients, state.settings.personal, month),
    [visibleTx, clients, state.settings.personal, month],
  );
  const forecast = useMemo(
    () => incomeForecast(clients, visibleTx, { usdToAed: state.settings.usdToAed }),
    [clients, visibleTx, state.settings.usdToAed],
  );
  const sessionVolume = useMemo(() => recentSessionVolume(clients, month, 3), [clients, month]);
  const unrecorded = useMemo(
    () => unrecordedPayments(clients, visibleTx, { usdToAed: state.settings.usdToAed }),
    [clients, visibleTx, state.settings.usdToAed],
  );
  const isCurrentMonth = month === monthKeyOf();
  const outTotal = summary.businessBurn + (privateUnlocked ? summary.personalSpend : 0);
  const keptPct = summary.revenue > 0 ? Math.round((summary.revenue - outTotal) / summary.revenue * 100) : null;
  const showSafe = privateUnlocked && safe.sufficient && isCurrentMonth;

  async function persist(next) {
    setState(next);
    await saveFinances(user.id, next);
  }
  async function handleLog(tx, usdRate) {
    const { state: next } = addTransaction(state, tx);
    await persist(usdRate ? { ...next, settings: { ...next.settings, usdToAed: usdRate } } : next);
    showToast("Entry saved.", "success");
  }
  async function handleTransfer(tx) {
    const { state: next } = addTransaction(state, tx);
    await persist(next);
    showToast("Transfer recorded.", "success");
  }
  async function handleSplitSave(split, reserveTargets) {
    const { state: next, saved } = updateFinanceSettings(state, { split, reserveTargets });
    if (!saved) { showToast("Percentages must add up to 100.", "warn"); return; }
    await persist(next);
    showToast("Split saved. It applies to future payments.", "success");
  }
  async function handlePlanSave({ plan, fixedItems, vaults, worryFreeNumber }) {
    const { state: withPlan, saved, warnings } = updatePersonalPlan(state, plan, month);
    if (!saved) { showToast("Percentages must add up to 100.", "warn"); return; }
    await persist(updatePersonalSettings(withPlan, { fixedItems, vaults, worryFreeNumber }));
    showToast(warnings.length ? "Plan saved, note the range warnings." : "Plan saved.", "success");
  }
  async function handleContribution(tx) {
    const { state: next } = addTransaction(state, tx);
    await persist(next);
    showToast("Contribution recorded.", "success");
  }
  function openLog(type = "income", scope = "business", category = null) {
    setLogPreset({ type, scope, category });
    setShowLog(true);
  }
  async function handleDelete(tx) {
    const ok = await confirmDialog("Delete this entry? Totals will update straight away.", { confirmLabel: "Delete", danger: true });
    if (!ok) return;
    try { await persist(removeTransaction(state, tx.id)); }
    catch (e) { showToast(e?.message || "Could not delete. Try again.", "error"); }
  }
  async function handleRecordUnrecorded(item) {
    setRecordingKey(item.key);
    try {
      const { state: next, added } = addTransaction(state, makeTransaction(item.transaction));
      if (added) await persist(next);
      showToast(added ? "Payment recorded in your ledger." : "Already recorded, no double count.", "success");
    } catch (e) {
      showToast(e?.message || "Could not record. Try again.", "error");
    } finally { setRecordingKey(null); }
  }
  // CSV export of visible rows only, so locked private mode cannot leak.
  function handleExport(scope) {
    const rows = scope === "month" ? summary.transactions : visibleTx;
    if (!rows.length) { showToast("Nothing to export yet.", "warn"); return; }
    const blob = new Blob([transactionsToCsv(rows)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = scope === "month" ? `forge-finances-${month}.csv` : "forge-finances-all.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast(`Exported ${rows.length} entr${rows.length === 1 ? "y" : "ies"} as CSV.`, "success");
  }

  const activityRows = summary.transactions.filter((tx) => {
    if (activityFilter === "in" && tx.type !== "income") return false;
    if (activityFilter === "out" && tx.type !== "expense") return false;
    if (activityFilter === "transfers" && tx.type !== "transfer" && tx.type !== "contribution") return false;
    const q = activityQuery.trim().toLowerCase();
    if (!q) return true;
    return [tx.clientName, tx.category, tx.note, tx.method, tx.date]
      .join(" ").toLowerCase().includes(q);
  });

  const kpiItems = [
    kpis.runwayMonths != null && { label: "Runway", value: `${kpis.runwayMonths} mo`, delta: `${formatAED(kpis.reserves)} reserves` },
    avg != null && { label: "Revenue / session", value: formatAED(avg), delta: `${sessions} sessions` },
    { label: "Owed to you", value: formatAED(kpis.owed), delta: kpis.owed > 0 ? "chase list below" : "all paid up", deltaTone: kpis.owed > 0 ? "warn" : "good" },
    breakEven != null && summary.businessBurn > 0 && { label: "Break-even", value: `${breakEven} sess.`, delta: `delivered ${sessions}` },
    kpis.recurringRevenue != null && { label: "Recurring revenue", value: formatAED(kpis.recurringRevenue), delta: "monthly clients / mo" },
    { label: "Revenue", value: formatAED(summary.revenue), delta: monthLabel(month) },
  ].filter(Boolean);

  return (
    <div style={{ display: "grid", gap: 12, paddingBottom: coachLayout === "phone" ? 84 : 24 }}>
      <BackButton onClick={onBack} style={{ justifySelf: "start" }} />
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
        <h1 style={{ margin: 0, fontFamily: BRAND.display, fontSize: 19, fontWeight: 700, letterSpacing: "-0.03em", color: BRAND.text }}>Finances</h1>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <Button variant="dark" aria-label="Previous month" onClick={() => setMonth((m) => shiftMonth(m, -1))} style={{ padding: "6px 11px" }}>‹</Button>
          <span style={{ background: BRAND.card, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: 999, padding: "6px 10px", fontSize: 11, fontWeight: 800, color: BRAND.text, whiteSpace: "nowrap" }}>
            {monthLabel(month)}
          </span>
          <Button variant="dark" aria-label="Next month" disabled={isCurrentMonth} onClick={() => setMonth((m) => shiftMonth(m, 1))} style={{ padding: "6px 11px" }}>›</Button>
        </div>
      </div>
      <SegmentedControl options={TABS} value={tab} onChange={setTab} />
      {!privateUnlocked && (
        <div style={{ ...mutedStyle, fontSize: 12 }}>Personal finances are hidden while private mode is locked.</div>
      )}
      {loadError && <EmptyState title="Could not load finances" sub={loadError} action={<Button onClick={() => { setLoading(true); setReloadKey((k) => k + 1); }}>Try again</Button>} />}

      {loading ? (
        <Skeleton label="Loading finances" />
      ) : tab === "today" ? (
        <>
          {showSafe ? (
            <HeroCard
              eyebrow="Safe to spend"
              value={formatAED(safe.amount)}
              support={`Guilt-free money left (${formatAED(safe.guiltFreeRemaining)}) minus fixed costs still to pay (${formatAED(safe.fixedStillToPay)}). Investments and savings are already carved out${safe.projected ? ", projected until owner pay is recorded" : ""}. About ${formatAED(safe.dailyAllowance)}/day for ${safe.daysLeft} days.`}
              stats={[
                { label: "In this month", value: formatAED(summary.revenue) },
                { label: "Out", value: formatAED(outTotal) },
                { label: "Kept", value: keptPct == null ? "—" : `${keptPct}%` },
              ]}
            />
          ) : (
            <HeroCard
              eyebrow="Owner pay ready"
              value={formatAED(balances.ownerPayAvailable)}
              support={`${formatAED(balances.ownerPayAllocatedMonth)} allocated this month, ${formatAED(balances.ownerPayTakenMonth)} taken.${privateUnlocked && isCurrentMonth ? " Add your fixed costs in Personal → Edit plan and this becomes your safe-to-spend number." : ""}`}
              stats={[
                { label: "In this month", value: formatAED(summary.revenue) },
                { label: "Out", value: formatAED(outTotal) },
                { label: "Kept", value: keptPct == null ? "—" : `${keptPct}%` },
              ]}
            />
          )}
          {summary.transactions.length === 0 && (
            <Empty
              title="No entries this month yet"
              body="Tap + to log your first client payment or expense. Packages marked paid before this existed have no payment date, so they are not counted, only dated entries count."
            />
          )}
          <div style={{ display: "grid", gridTemplateColumns: coachLayout === "phone" ? "minmax(0,1fr)" : "repeat(auto-fit,minmax(340px,1fr))", gap: 12, alignItems: "start" }}>
          <SectionCard
            title="Spending pace"
            sub={pace.budget == null
              ? "Log income or expenses and your pace line appears here."
              : `${formatAED(pace.totalOut)} out · ${pace.pctOfBudget}% of ${formatAED(pace.budget)} budget (${pace.budgetSource}) at ${pace.pctOfMonth}% of the month.`}
            pill={pace.onTrack == null ? null : (pace.onTrack ? "On track" : "Over pace")}
          >
            {pace.actual.length > 1 && (
              <>
                <PaceChart values={pace.actual} pace={pace.pace} label="Spending pace chart" />
                <div style={{ ...mutedStyle, fontSize: 11, marginTop: 6 }}>Dashed = linear budget pace · Solid = your actual outflow</div>
              </>
            )}
          </SectionCard>
          <SectionCard title="Coming up" sub="Owed, renewals and planned fixed costs">
            {upcoming.length === 0 ? (
              <div style={{ ...mutedStyle, marginTop: 8 }}>Nothing owed, renewing or planned right now.</div>
            ) : upcoming.map((item, i) => (
              <ListRow
                key={item.key}
                icon={item.kind === "fixed" ? "⌂" : (item.title || "?").slice(0, 1).toUpperCase()}
                iconBg={item.kind === "owed" ? "var(--yellow-bg)" : item.kind === "fixed" ? "var(--violet-bg)" : "var(--green-bg)"}
                iconColor={item.kind === "owed" ? "var(--yellow)" : item.kind === "fixed" ? "var(--violet)" : "var(--accent)"}
                title={item.title}
                sub={item.sub}
                value={`${item.direction === "out" ? "−" : "+"}${formatAED(item.amount)}`}
                valueColor={item.direction === "out" ? BRAND.orange : BRAND.green}
                last={i === upcoming.length - 1}
              />
            ))}
          </SectionCard>
          </div>
          <ReconciliationCard items={unrecorded.items} total={unrecorded.total}
            onRecord={handleRecordUnrecorded} recordingKey={recordingKey} />
        </>
      ) : tab === "business" ? (
        <>
          <HeroCard
            eyebrow="Owner pay ready"
            value={formatAED(balances.ownerPayAvailable)}
            support={`From ${formatAED(summary.revenue)} collected in ${monthLabel(month)}. Every payment split itself the moment it landed.`}
            stats={[
              { label: "Revenue", value: formatAED(summary.revenue) },
              { label: "Burn", value: formatAED(summary.businessBurn) },
              { label: "Net", value: formatAED(summary.net) },
            ]}
          />
          <KpiRow items={kpiItems} columns={isMobile ? 2 : Math.min(kpiItems.length, 4)} />
          {kpis.owed > 0 && (
            <InsightCard lead="Chase:">
              {formatAED(kpis.owed)} is owed to you. The client list below is sorted with the biggest owed first.
            </InsightCard>
          )}
          <SectionCard
            title="Where every dirham went"
            sub="Auto-split on each client payment · this month's allocations"
            pill="Edit split"
          >
            <BucketBars rows={SPLIT_BUCKETS.map(({ key, label }) => ({
              label: `${label} ${state.settings.split[key]}%`,
              value: balances.allocatedMonth[key],
              display: formatAED(balances.allocatedMonth[key]),
              color: BUCKET_COLORS[key],
            }))} />
            <div style={{ ...mutedStyle, fontSize: 12, marginTop: 12 }}>
              Payments logged before a bucket existed keep the split they arrived with, history is never rewritten.
            </div>
            <Button variant="dark" onClick={() => setShowSplit(true)} style={{ width: "100%", marginTop: 12 }}>Edit split</Button>
          </SectionCard>
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : coachLayout === "sidebar" ? "repeat(4,minmax(0,1fr))" : "1fr 1fr", gap: 12, alignItems: "start" }}>
            {[
              { key: "profit", label: "Profit", balance: balances.profitBalance, target: 0, added: balances.profitAllocatedMonth, action: "Take profit" },
              { key: "ownerPay", label: "Owner pay", balance: balances.ownerPayAvailable, target: 0, added: balances.ownerPayAllocatedMonth, action: "Record owner pay" },
              { key: "taxReserve", label: "Tax & licence", balance: balances.taxReserveBalance, target: state.settings.reserveTargets.taxReserve, added: balances.allocatedMonth.taxReserve, action: "Use reserve" },
              { key: "growthBuffer", label: "Slow-month buffer", balance: balances.growthBufferBalance, target: state.settings.reserveTargets.growthBuffer, added: balances.allocatedMonth.growthBuffer, action: "Use buffer" },
            ].map((r) => (
              <SectionCard key={r.key} title={r.label} sub={`${r.target > 0 ? `of ${formatAED(r.target)} target · ` : ""}+${formatAED(r.added)} this month`}>
                <div style={{ fontFamily: BRAND.display, fontSize: 28, fontWeight: 700, letterSpacing: "-0.03em", color: r.balance >= 0 ? BRAND.text : BRAND.red, marginTop: 6 }}>
                  {formatAED(r.balance)}
                </div>
                {r.target > 0 && <ProgressBar value={r.balance} target={r.target} color={BUCKET_COLORS[r.key]} />}
                <Button variant="dark" onClick={() => setTransferBucket(r.key)} style={{ width: "100%", marginTop: 14 }}>{r.action}</Button>
              </SectionCard>
            ))}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: coachLayout === "phone" ? "minmax(0,1fr)" : "repeat(auto-fit,minmax(340px,1fr))", gap: 12, alignItems: "start" }}>
          <SectionCard
            title="Operating pot vs actual burn"
            sub={`Allocated ${formatAED(balances.businessAllocatedMonth)} · burned ${formatAED(balances.businessBurnMonth)}`}
            pill={balances.businessHeadroomMonth >= 0 ? "Under pot" : "Over pot"}
          >
            <BucketBars rows={burnByCategory.map(({ category, total }) => ({
              label: category, value: total, display: formatAED(total), color: "var(--yellow)",
            }))} />
            {burnByCategory.length === 0 && (
              <div style={{ ...mutedStyle, marginTop: 8 }}>No business expenses logged this month, log gym fees, transport and marketing so burn is real, not a guess.</div>
            )}
            <div style={{ ...mutedStyle, fontSize: 12, marginTop: 12, color: balances.businessHeadroomMonth >= 0 ? BRAND.green : BRAND.red }}>
              {balances.businessHeadroomMonth >= 0
                ? `${formatAED(balances.businessHeadroomMonth)} under the pot this month.`
                : `${formatAED(Math.abs(balances.businessHeadroomMonth))} over the pot, burn is eating into other buckets.`}
              {breakEven != null && summary.businessBurn > 0 && avg != null
                ? ` At ${formatAED(avg)}/session, ${breakEven} sessions cover burn; you delivered ${sessions}.` : ""}
            </div>
          </SectionCard>
          <SectionCard title="Clients" sub="Who paid, who owes" pill={kpis.owed > 0 ? `${formatAED(kpis.owed)} owed` : "All paid"}>
            {clientRows.length === 0 ? (
              <div style={{ ...mutedStyle, marginTop: 8 }}>Nothing owed and no client revenue logged this month.</div>
            ) : clientRows.map((row, i) => {
              const client = clients.find((c) => c.id === row.clientId);
              return (
                <ListRow
                  key={row.clientId}
                  icon={(row.clientName || "?").slice(0, 1).toUpperCase()}
                  iconBg={row.owed > 0 ? "var(--yellow-bg)" : "var(--green-bg)"}
                  iconColor={row.owed > 0 ? "var(--yellow)" : "var(--accent)"}
                  title={row.clientName}
                  sub={row.revenue > 0 ? `${formatAED(row.revenue)} logged this month` : "No revenue logged this month"}
                  value={row.owed > 0 ? `${formatAED(row.owed)} owed` : "Paid"}
                  valueColor={row.owed > 0 ? BRAND.yellow : BRAND.green}
                  onClick={client ? () => selectClient?.(client) : undefined}
                  last={i === clientRows.length - 1}
                />
              );
            })}
          </SectionCard>
          </div>
          <MoneyReportCard report={report} privateUnlocked={privateUnlocked} />
          <ForecastCard forecast={forecast} />
          <PriceSimulatorCard avgPerSession={avg}
            sessionsPerMonth={sessionVolume.averagePerMonth}
            businessBurn={summary.businessBurn} />
        </>
      ) : tab === "personal" ? (
        !privateUnlocked ? (
          <Empty
            title="Personal finances are locked"
            body="Your personal money stays hidden while private mode is locked. Unlock private mode to see your Conscious Spending Plan."
          />
        ) : (
          <>
            <HeroCard
              eyebrow={`Guilt-free left${personal.projected ? " · projected" : ""}`}
              value={formatAED(personal.guiltFreeRemaining)}
              support={personal.projected
                ? `Projected from ${formatAED(personal.base)} owner pay available, record owner pay and this becomes your real plan.`
                : `From ${formatAED(personal.received)} owner pay received. Fixed costs, investments and savings are covered first.`}
              stats={[
                { label: "Owner pay", value: formatAED(personal.base) },
                { label: "Worry-free", value: formatAED(personal.worryFreeNumber) },
                { label: "No-spend days", value: String(heat.noSpendDays) },
              ]}
            />
            {personal.warnings.map((w) => (
              <div key={w.key} style={{ ...mutedStyle, fontSize: 12, color: BRAND.yellow }}>{w.message}</div>
            ))}
            <SectionCard title="Conscious Spending" sub="Ramit Sethi's four buckets, on your owner pay">
              <div style={{ display: "flex", gap: 14, alignItems: "center", marginTop: 10, flexWrap: "wrap" }}>
                <PersonalDonut personal={personal} />
                <div style={{ display: "grid", gap: 7, fontSize: 11, fontWeight: 700, color: BRAND.text }}>
                  {PERSONAL_BUCKETS.map(({ key, label }) => (
                    <span key={key}>
                      <i style={{ display: "inline-block", width: 9, height: 9, borderRadius: 3, marginRight: 6, background: BUCKET_COLORS[key] }} />
                      {label} {personal.buckets[key].pct}% · {formatAED(personal.buckets[key].allocation)}
                    </span>
                  ))}
                </div>
              </div>
              <BucketBars rows={PERSONAL_BUCKETS.map(({ key, label }) => ({
                label,
                value: personal.buckets[key].actual,
                display: `${formatAED(personal.buckets[key].actual)} / ${formatAED(personal.buckets[key].allocation)}`,
                color: BUCKET_COLORS[key],
              }))} />
              <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
                <Button variant="dark" onClick={() => setContribution({ kind: "investments" })} style={{ flex: 1 }}>Record investment</Button>
                <Button variant="dark" onClick={() => setContribution({ kind: "savingsGoals" })} style={{ flex: 1 }}>Record saving</Button>
                <Button variant="dark" onClick={() => setShowPlan(true)} style={{ flex: 1 }}>Edit plan</Button>
              </div>
              {personal.uncategorizedPersonal > 0 && (
                <div style={{ ...mutedStyle, fontSize: 12, marginTop: 10 }}>
                  {formatAED(personal.uncategorizedPersonal)} of personal spending is uncategorized this month.
                </div>
              )}
            </SectionCard>
            <div style={{ display: "grid", gridTemplateColumns: coachLayout === "phone" ? "minmax(0,1fr)" : "repeat(auto-fit,minmax(340px,1fr))", gap: 12, alignItems: "start" }}>
            <SectionCard title="Quick add" sub="Two taps, amount first, category second">
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 7, marginTop: 12, textAlign: "center" }}>
                {[
                  ["⌂", "Rent", "Rent"], ["◍", "Food", "Food & groceries"],
                  ["", "Transport", "Transport"], ["", "Fun", "Dining out"],
                ].map(([icon, label, category]) => (
                  <button key={label} type="button" onClick={() => openLog("expense", "personal", category)}
                    style={{ fontFamily: BRAND.sans, background: BRAND.panel, border: `${BRAND.hairline} solid ${BRAND.lineSoft}`, borderRadius: 14, padding: "10px 2px", fontSize: 10, fontWeight: 800, color: BRAND.text, cursor: "pointer" }}>
                    <span style={{ display: "block", fontSize: 17, marginBottom: 4 }}>{icon}</span>{label}
                  </button>
                ))}
              </div>
            </SectionCard>
            <SectionCard title="Vaults" sub="Focus on 2–3 at a time">
              {personal.vaults.length === 0 ? (
                <div style={{ ...mutedStyle, marginTop: 8 }}>No vaults yet. Add your first goal in Edit plan, an emergency fund is Ramit's starting point.</div>
              ) : personal.vaults.map((vault) => (
                <div key={vault.id} style={{ marginTop: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, fontSize: 11.5, fontWeight: 800, color: BRAND.text }}>
                    <span>{vault.name}</span>
                    <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      {formatAED(vault.balance)}{vault.target > 0 ? ` / ${formatAED(vault.target)}` : ""}
                      <Button variant="dark" onClick={() => setContribution({ kind: "savingsGoals", vaultId: vault.id })} style={{ padding: "6px 10px" }}>Add</Button>
                    </span>
                  </div>
                  {vault.target > 0 && <ProgressBar value={vault.balance} target={vault.target} color="var(--yellow)" />}
                  {(vault.monthlyAmount > 0 || vault.contributedMonth > 0) && (
                    <div style={{ ...mutedStyle, fontSize: 11, marginTop: 4 }}>
                      {vault.monthlyAmount > 0 ? `Plan ${formatAED(vault.monthlyAmount)}/month` : ""}
                      {vault.contributedMonth > 0 ? ` · +${formatAED(vault.contributedMonth)} this month` : ""}
                    </div>
                  )}
                </div>
              ))}
            </SectionCard>
            <SectionCard title="No-spend days" sub={`${monthLabel(month)} · personal spending heatmap`} pill={`${heat.noSpendDays} days`}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(7,1fr)", gap: 5, marginTop: 12 }}>
                {heat.days.map((d) => (
                  <i key={d.date} title={`${d.date} · ${formatAED(d.spend)}`}
                    style={{
                      aspectRatio: "1", borderRadius: 6, display: "block",
                      background: d.level === 0 ? "var(--btn-bg)" : d.level === 1 ? "var(--green-bg)" : d.level === 2 ? "var(--yellow-bg)" : "var(--red-bg)",
                      opacity: d.level === 0 ? 0.9 : 1,
                    }} />
                ))}
              </div>
              <div style={{ ...mutedStyle, fontSize: 11, marginTop: 8 }}>Black = no personal spending that day.</div>
            </SectionCard>
            <SectionCard title="Fixed costs plan" sub="With Ramit's 15% buffer for forgotten costs">
              {personal.fixedPlan.subtotal === 0 ? (
                <div style={{ ...mutedStyle, marginTop: 8 }}>
                  Add rent, utilities, groceries and other must-pays in Edit plan. The total is compared with your
                  Fixed Costs bucket ({formatAED(personal.buckets.fixedCosts.allocation)}), and it powers Safe to Spend on Today.
                </div>
              ) : (
                <>
                  {personal.fixedPlan.items.filter((i) => i.amount > 0).map((item, i, arr) => (
                    <ListRow key={item.id} title={item.label} value={formatAED(item.amount)} last={i === arr.length - 1} />
                  ))}
                  <div style={{ ...mutedStyle, fontSize: 12, marginTop: 10 }}>
                    Subtotal {formatAED(personal.fixedPlan.subtotal)} + buffer {formatAED(personal.fixedPlan.buffer)} ={" "}
                    <b style={{ color: personal.fixedPlan.total <= personal.buckets.fixedCosts.allocation ? BRAND.green : BRAND.red }}>
                      {formatAED(personal.fixedPlan.total)}
                    </b>{" "}
                    vs bucket {formatAED(personal.buckets.fixedCosts.allocation)}.
                  </div>
                </>
              )}
            </SectionCard>
            <SectionCard title="Owner pay bridge" sub="Business and personal money never mix">
              <div style={{ ...mutedStyle, marginTop: 8 }}>
                {formatAED(balances.ownerPayAllocatedMonth)} allocated this month · {formatAED(balances.ownerPayTakenMonth)} received ·{" "}
                {formatAED(balances.ownerPayAvailable)} still in the business. Your buckets run on owner pay received.
              </div>
              <Button onClick={() => setTransferBucket("ownerPay")} style={{ width: "100%", marginTop: 14 }}>Record owner pay</Button>
            </SectionCard>
            </div>
          </>
        )
      ) : (
        <>
          <SectionCard title="Activity" sub={`${monthLabel(month)} · ${activityRows.length} shown`}>
            <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
              <input
                className="liquid-search"
                value={activityQuery}
                onChange={(e) => setActivityQuery(e.target.value)}
                placeholder="Search client, category, note..."
                aria-label="Search activity"
                style={{
                  fontFamily: BRAND.sans, fontSize: 13, color: BRAND.text, background: BRAND.panel,
                  border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: 15, padding: "11px 13px", width: "100%", boxSizing: "border-box",
                }}
              />
              <SegmentedControl
                options={[
                  { key: "all", label: "All" }, { key: "in", label: "In" },
                  { key: "out", label: "Out" }, { key: "transfers", label: "Transfers" },
                ]}
                value={activityFilter}
                onChange={setActivityFilter}
              />
              <div style={{ display: "flex", gap: 8 }}>
                <Button variant="dark" onClick={() => handleExport("month")} style={{ flex: 1 }}>
                  Export {monthLabel(month)} CSV
                </Button>
                <Button variant="dark" onClick={() => handleExport("all")} style={{ flex: 1 }}>
                  Export all CSV
                </Button>
              </div>
              {!privateUnlocked && (
                <div style={{ ...mutedStyle, fontSize: 12 }}>
                  Exports include only what is visible while private mode is locked.
                </div>
              )}
            </div>
            {activityRows.length === 0 ? (
              <div style={{ ...mutedStyle, marginTop: 12 }}>
                {summary.transactions.length === 0
                  ? "No activity this month. Every payment and expense you log appears here."
                  : "Nothing matches that search/filter."}
              </div>
            ) : activityRows.map((tx, i) => (
              <div key={tx.id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <ListRow
                    icon={tx.type === "income" ? "↓" : tx.type === "expense" ? "↑" : "→"}
                    iconBg={tx.type === "income" ? "var(--green-bg)" : tx.type === "expense" ? "var(--orange-bg)" : "var(--blue-bg)"}
                    iconColor={tx.type === "income" ? "var(--green)" : tx.type === "expense" ? "var(--orange)" : "var(--blue)"}
                    title={`${tx.clientName ? `${tx.clientName} · ` : ""}${tx.category}`}
                    sub={`${tx.date} · ${tx.type === "transfer" ? "transfer"
                      : tx.type === "contribution" ? (tx.contributionBucket === "savingsGoals" ? `savings${tx.vaultName ? ` · ${tx.vaultName}` : ""}` : "investments")
                      : tx.scope === "personal"
                        ? (effectivePersonalBucket(tx) === "fixedCosts" ? "fixed costs" : effectivePersonalBucket(tx) === "guiltFree" ? "guilt-free" : "personal · uncategorized")
                        : tx.scope}${tx.method ? ` · ${paymentMethodLabel(tx.method)}` : ""}${tx.note ? ` · ${tx.note}` : ""}${tx.currency === "USD" ? ` · $${tx.amount.toLocaleString()}` : ""}`}
                    value={`${tx.type === "income" ? "+" : (tx.type === "transfer" || tx.type === "contribution") ? "→ " : "−"}${formatAED(tx.baseAmount)}`}
                    valueColor={tx.type === "income" ? BRAND.green : (tx.type === "transfer" || tx.type === "contribution") ? BRAND.blue : BRAND.orange}
                    last={i === activityRows.length - 1}
                  />
                </div>
                <Button variant="red" onClick={() => handleDelete(tx)} style={{ padding: "6px 10px", flexShrink: 0 }}>x</Button>
              </div>
            ))}
          </SectionCard>
        </>
      )}

      <button
        type="button"
        className="liquid-teal"
        aria-label="Log payment or expense"
        onClick={() => openLog(tab === "personal" ? "expense" : "income", tab === "personal" ? "personal" : "business")}
        style={{
          position: "fixed", right: 18, bottom: coachLayout === "phone" ? "calc(96px + env(safe-area-inset-bottom, 0px))" : "calc(24px + env(safe-area-inset-bottom, 0px))", width: 52, height: 52, borderRadius: "50%",
          color: "#FFFFFF", fontSize: 26, lineHeight: 1,
          display: "grid", placeItems: "center", cursor: "pointer", zIndex: 95,
        }}
      >
        +
      </button>

      {showLog && (
        <LogSheet clients={clients} usdToAed={state.settings.usdToAed} split={state.settings.split}
          initialType={logPreset.type} initialScope={logPreset.scope} initialCategory={logPreset.category}
          onClose={() => setShowLog(false)} onSave={handleLog} />
      )}
      {showPlan && (
        <PlanSheet personal={state.settings.personal} month={month}
          onClose={() => setShowPlan(false)} onSave={handlePlanSave} />
      )}
      {contribution && (
        <ContributionSheet initial={contribution} vaults={state.settings.personal.vaults}
          onClose={() => setContribution(null)} onSave={handleContribution} />
      )}
      {showSplit && (
        <SplitSheet settings={state.settings}
          onClose={() => setShowSplit(false)} onSave={handleSplitSave} />
      )}
      {transferBucket && (
        <TransferSheet initialBucket={transferBucket} balances={balances}
          onClose={() => setTransferBucket(null)} onSave={handleTransfer} />
      )}
    </div>
  );
}
