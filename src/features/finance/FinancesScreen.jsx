import { useEffect, useMemo, useState } from "react";
import { BRAND } from "../../theme/tokens.js";
import { Button } from "../../components/ui/Button.jsx";
import { Card } from "../../components/ui/Card.jsx";
import { Field, inputStyle } from "../../components/ui/Field.jsx";
import { Mini } from "../../components/ui/Mini.jsx";
import { Sheet } from "../../components/ui/Sheet.jsx";
import { confirmDialog } from "../../components/ui/ConfirmDialog.jsx";
import { showToast } from "../../components/ui/Toast.jsx";
import { isoDate } from "../../lib/dateUtils.js";
import { useIsMobile } from "../../lib/browser.js";
import {
  BUSINESS_EXPENSE_CATEGORIES, INCOME_CATEGORIES, PAYMENT_METHODS,
  PERSONAL_BUCKETS, PERSONAL_EXPENSE_CATEGORIES, SPLIT_BUCKETS, TRANSFER_KINDS,
  addTransaction, avgRevenuePerSession, breakEvenSessions, bucketBalances,
  clientFinanceRows, effectivePersonalBucket, expenseCategoryTotals, formatAED,
  incomeForecast, makeTransaction, monthKeyOf, monthLabel, monthlyMoneyReport,
  normalizeFinanceState, owedByClients, personalBucketForCategory,
  personalPlanForMonth, personalSummary, recentSessionVolume, removeTransaction,
  renewalPipeline, sessionsDelivered, shiftMonth, simulatePriceChange,
  summarizeMonth, transactionsToCsv, unrecordedPayments, updateFinanceSettings,
  updatePersonalPlan, updatePersonalSettings, validatePersonalPlan, validateSplit,
} from "../../lib/finance.js";
import { loadFinances, saveFinances } from "../../lib/financeStore.js";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "business", label: "Business" },
  { key: "personal", label: "Personal" },
  { key: "activity", label: "Activity" },
];

const BUCKET_COLORS = {
  ownerPay: BRAND.gold, businessExpenses: BRAND.yellow,
  taxReserve: BRAND.blue, growthBuffer: BRAND.orange,
  fixedCosts: BRAND.yellow, investments: BRAND.blue,
  savingsGoals: BRAND.green, guiltFree: BRAND.orange,
};

const labelStyle = { fontFamily: BRAND.sans, color: BRAND.eyebrow, fontSize: 11, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase" };
const mutedStyle = { fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 13, lineHeight: 1.6 };
const rowStyle = { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, borderTop: `${BRAND.hairline} solid ${BRAND.lineSoft}`, paddingTop: 10, marginTop: 10 };

function Empty({ title, body }) {
  return (
    <Card style={{ textAlign: "center", padding: 26 }}>
      <div style={{ fontFamily: BRAND.display, fontSize: 20, fontWeight: 500, color: BRAND.text }}>{title}</div>
      <div style={{ ...mutedStyle, marginTop: 6 }}>{body}</div>
    </Card>
  );
}

function ProgressBar({ value, target, color }) {
  const pct = target > 0 ? Math.max(0, Math.min(100, (value / target) * 100)) : 0;
  return (
    <div style={{ height: 8, borderRadius: 999, background: BRAND.card2, overflow: "hidden", marginTop: 10 }}>
      <div style={{ height: "100%", width: `${pct}%`, background: color, borderRadius: 999 }} />
    </div>
  );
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
    <Sheet title="Auto-split settings" onClose={onClose}>
      <div style={{ display: "grid", gap: 12 }}>
        <div style={mutedStyle}>
          Every new client payment divides itself by these percentages. Changing them only affects
          future payments — money already logged keeps the split it arrived with.
        </div>
        <SplitBar split={numeric} />
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {SPLIT_BUCKETS.map(({ key, label }) => (
            <Field key={key} label={`${label} %`} type="number" value={split[key]}
              onChange={(v) => setSplit((s) => ({ ...s, [key]: v }))} />
          ))}
        </div>
        <div style={{ ...mutedStyle, color: valid ? BRAND.green : BRAND.yellow }}>
          Total: {total}%{valid ? " — good." : " — must add up to 100%."}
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
    <Sheet title="Record owner pay / reserve use" onClose={onClose}>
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

function LogSheet({ clients, usdToAed, split, initialType = "income", initialScope = "business", onClose, onSave }) {
  const today = isoDate();
  const [form, setForm] = useState({
    type: initialType, scope: initialScope, amount: "", currency: "AED",
    exchangeRate: String(usdToAed || 3.6725), date: today,
    category: initialType === "income" ? INCOME_CATEGORIES[0]
      : (initialScope === "personal" ? PERSONAL_EXPENSE_CATEGORIES[0] : BUSINESS_EXPENSE_CATEGORIES[0]),
    personalBucket: personalBucketForCategory(PERSONAL_EXPENSE_CATEGORIES[0]) || "fixedCosts",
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
    <Sheet title="Log payment or expense" onClose={onClose}>
      <div style={{ display: "grid", gap: 12 }}>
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
            Auto-splits {split.ownerPay}% owner pay · {split.businessExpenses}% business · {split.taxReserve}% tax & licence · {split.growthBuffer}% buffer.
          </div>
        )}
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
    <Sheet title="Conscious Spending Plan" onClose={onClose}>
      <div style={{ display: "grid", gap: 14 }}>
        <div style={mutedStyle}>
          Ramit Sethi's four buckets of your owner pay. Saving applies from {monthLabel(month)} onwards —
          earlier months keep the plan they had.
        </div>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          {PERSONAL_BUCKETS.map(({ key, label, rangeLabel }) => (
            <Field key={key} label={`${label} % · Ramit ${rangeLabel}`} type="number" value={plan[key]}
              onChange={(v) => setPlan((p) => ({ ...p, [key]: v }))} />
          ))}
        </div>
        <div style={{ ...mutedStyle, color: valid ? BRAND.green : BRAND.yellow }}>
          Total: {total}%{valid ? " — good." : " — must add up to 100%."}
        </div>
        {warnings.map((w) => (
          <div key={w.key} style={{ ...mutedStyle, color: BRAND.yellow, fontSize: 12 }}>{w.message} Your call — it still saves.</div>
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
        <Field label="Worry-Free Number (AED) — under this, don't think twice" type="number"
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
    <Sheet title="Record contribution" onClose={onClose}>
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
// private-mode-filtered transactions/clients passed in, so locked mode
// never leaks online-client or personal amounts here.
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
    <Card>
      <div style={labelStyle}>Monthly money report · {monthLabel(report.monthKey)}</div>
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
    </Card>
  );
}

function ForecastCard({ forecast }) {
  return (
    <Card>
      <div style={labelStyle}>Forecast · estimate, not a promise</div>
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
    </Card>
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
    <Card>
      <div style={labelStyle}>Price simulator · estimate</div>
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
          Enter a session price and monthly volume — your recent session average fills in automatically once sessions are logged.
        </div>
      )}
    </Card>
  );
}

function ReconciliationCard({ items, total, onRecord, recordingKey }) {
  if (!items.length) return null;
  return (
    <Card>
      <div style={labelStyle}>Unrecorded payments · {formatAED(total)}</div>
      <div style={{ ...mutedStyle, marginTop: 8 }}>
        Marked paid in the app but missing from your ledger — for example PayPal checkout,
        which runs in the client's session and can't write your private finances. One tap records each.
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
    </Card>
  );
}

// Coach-only finances (Phases 1-4): ledger, business overview, auto-split,
// reserves, owner pay and Ramit's personal buckets. `clients` is the
// already private-mode-filtered list from CoachDashboard; `allClients` is
// only used to know which transaction rows belong to hidden online clients
// so their revenue never shows while private mode is locked.
export function FinancesScreen({ user, clients, allClients, privateUnlocked, selectClient, onBack }) {
  const isMobile = useIsMobile(520);
  const [tab, setTab] = useState("overview");
  const [month, setMonth] = useState(monthKeyOf());
  const [state, setState] = useState(() => normalizeFinanceState(null));
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [showLog, setShowLog] = useState(false);
  const [logPreset, setLogPreset] = useState({ type: "income", scope: "business" });
  const [showSplit, setShowSplit] = useState(false);
  const [showPlan, setShowPlan] = useState(false);
  const [contribution, setContribution] = useState(null);
  const [transferBucket, setTransferBucket] = useState(null);

  useEffect(() => {
    let active = true;
    loadFinances(user.id)
      .then((loaded) => { if (active) { setState(loaded); setLoadError(""); } })
      .catch((e) => { if (active) setLoadError(e?.message || "Could not load finances."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user.id]);

  const hiddenClientIds = useMemo(() => {
    if (privateUnlocked) return new Set();
    return new Set((allClients || []).filter((c) => (c.clientType || "1:1") === "Online").map((c) => c.id));
  }, [allClients, privateUnlocked]);
  // While private mode is locked, hide online-client rows AND all
  // personal money (personal expenses + contributions): personal
  // finances are Denis-only and the Personal tab stays locked too.
  const visibleTx = useMemo(
    () => state.transactions.filter((t) => {
      if (t.clientId && hiddenClientIds.has(t.clientId)) return false;
      if (!privateUnlocked && (t.scope === "personal" || t.type === "contribution")) return false;
      return true;
    }),
    [state.transactions, hiddenClientIds, privateUnlocked],
  );

  const summary = useMemo(() => summarizeMonth(visibleTx, month), [visibleTx, month]);
  const owed = useMemo(() => owedByClients(clients, state.settings.usdToAed), [clients, state.settings.usdToAed]);
  const pipeline = useMemo(
    () => renewalPipeline(clients, { usdToAed: state.settings.usdToAed }),
    [clients, state.settings.usdToAed],
  );
  const sessions = useMemo(() => sessionsDelivered(clients, month), [clients, month]);
  const avg = avgRevenuePerSession(summary.revenue, sessions);
  const breakEven = breakEvenSessions(summary.businessBurn, avg);
  const burnByCategory = useMemo(() => expenseCategoryTotals(visibleTx, month, "business"), [visibleTx, month]);
  const clientRows = useMemo(
    () => clientFinanceRows(clients, visibleTx, month, state.settings.usdToAed),
    [clients, visibleTx, month, state.settings.usdToAed],
  );
  const balances = useMemo(() => bucketBalances(visibleTx, month), [visibleTx, month]);
  const personal = useMemo(
    () => personalSummary(visibleTx, state.settings.personal, month),
    [visibleTx, state.settings.personal, month],
  );
  const reservesTotal = balances.taxReserveBalance + balances.growthBufferBalance;
  // Phase 4 insights, all from the private-mode-filtered rows/clients.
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
  const [recordingKey, setRecordingKey] = useState(null);
  const isCurrentMonth = month === monthKeyOf();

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
    showToast(warnings.length ? "Plan saved — note the range warnings." : "Plan saved.", "success");
  }
  async function handleContribution(tx) {
    const { state: next } = addTransaction(state, tx);
    await persist(next);
    showToast("Contribution recorded.", "success");
  }
  function openLog(type = "income", scope = "business") {
    setLogPreset({ type, scope });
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
      showToast(added ? "Payment recorded in your ledger." : "Already recorded — no double count.", "success");
    } catch (e) {
      showToast(e?.message || "Could not record. Try again.", "error");
    } finally { setRecordingKey(null); }
  }
  // CSV export of visible rows only: while private mode is locked,
  // online-client and personal rows are already filtered out of
  // visibleTx, so they cannot leak into a downloaded file.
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

  const tabBtn = (active) => ({
    flex: 1, fontFamily: BRAND.sans, border: "none", background: active ? BRAND.btnBg : "transparent",
    color: active ? BRAND.btnInk : BRAND.muted, borderRadius: 999, padding: "9px 4px",
    fontWeight: 500, fontSize: 13, cursor: "pointer", whiteSpace: "nowrap",
  });

  return (
    <div style={{ display: "grid", gap: 14 }}>
      <Button variant="ghost" onClick={onBack} style={{ padding: "8px 14px", justifySelf: "start" }}>‹ Back</Button>
      <div>
        <div style={{ fontFamily: BRAND.display, fontSize: 26, fontWeight: 500, letterSpacing: "-0.01em", color: BRAND.text }}>Finances</div>
        <div style={{ ...mutedStyle, marginTop: 3 }}>Coach only. Business money in, owner pay out, personal buckets after that.</div>
      </div>

      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
        <Button variant="dark" onClick={() => setMonth((m) => shiftMonth(m, -1))} style={{ padding: "8px 14px" }}>‹</Button>
        <div style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 15, color: BRAND.text }}>{monthLabel(month)}</div>
        <Button variant="dark" disabled={isCurrentMonth} onClick={() => setMonth((m) => shiftMonth(m, 1))} style={{ padding: "8px 14px" }}>›</Button>
      </div>

      <div style={{ display: "flex", gap: 4, background: BRAND.card2, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: 999, padding: 4 }}>
        {TABS.map((t) => <button key={t.key} type="button" style={tabBtn(tab === t.key)} onClick={() => setTab(t.key)}>{t.label}</button>)}
      </div>

      {!privateUnlocked && hiddenClientIds.size > 0 && (
        <div style={{ ...mutedStyle, fontSize: 12 }}>Online-client and personal finances are hidden while private mode is locked.</div>
      )}
      {loadError && <Card><div style={{ ...mutedStyle, color: BRAND.yellow }}>{loadError}</div></Card>}
      {loading ? (
        <Empty title="Loading finances..." body="One moment." />
      ) : tab === "personal" ? (
        !privateUnlocked ? (
          <Empty
            title="Personal finances are locked"
            body="Your personal money stays hidden while private mode is locked, the same way online clients do. Unlock private mode to see your Conscious Spending Plan."
          />
        ) : (
          <>
            <Card hero>
              <div style={labelStyle}>Guilt-free left · {monthLabel(month)}{personal.projected ? " · projected" : ""}</div>
              <div style={{ fontFamily: BRAND.display, fontSize: 38, fontWeight: 700, letterSpacing: "-0.04em", fontVariantNumeric: "tabular-nums", color: personal.guiltFreeRemaining >= 0 ? BRAND.heroInk : BRAND.red, marginTop: 6 }}>{formatAED(personal.guiltFreeRemaining)}</div>
              <div style={mutedStyle}>
                {personal.projected
                  ? <>Projected from {formatAED(personal.base)} owner pay available — record owner pay and this becomes your real plan for the month.</>
                  : <>From {formatAED(personal.received)} owner pay received this month. Fixed costs, investments and savings are covered first — what is left here is yours to spend with zero guilt.</>}
              </div>
              <div style={{ ...mutedStyle, fontSize: 12, marginTop: 10 }}>
                Worry-Free Number: under {formatAED(personal.worryFreeNumber)}, don't think twice.
                {personal.uncategorizedPersonal > 0 && <> {formatAED(personal.uncategorizedPersonal)} of personal spending is uncategorized this month.</>}
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
                <Button onClick={() => openLog("expense", "personal")} style={{ flex: 1 }}>+ Log personal expense</Button>
                <Button variant="dark" onClick={() => setShowPlan(true)} style={{ flex: 1 }}>Edit plan</Button>
              </div>
            </Card>

            {personal.warnings.map((w) => (
              <div key={w.key} style={{ ...mutedStyle, fontSize: 12, color: BRAND.yellow }}>{w.message}</div>
            ))}

            <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 12 }}>
              {PERSONAL_BUCKETS.map(({ key, label, rangeLabel }) => {
                const b = personal.buckets[key];
                return (
                  <Card key={key}>
                    <div style={labelStyle}>{label} · {b.pct}% · Ramit {rangeLabel}</div>
                    <div style={{ fontFamily: BRAND.display, fontSize: 28, fontWeight: 500, letterSpacing: "-0.02em", color: BRAND.text, marginTop: 4 }}>{formatAED(b.allocation)}</div>
                    <div style={mutedStyle}>
                      {key === "fixedCosts" && <>{formatAED(b.actual)} spent this month · {formatAED(Math.abs(b.remaining))} {b.remaining >= 0 ? "under" : "over"} the bucket</>}
                      {key === "investments" && <>{formatAED(b.actual)} contributed this month · {formatAED(b.totalContributed)} all-time</>}
                      {key === "savingsGoals" && <>{formatAED(b.actual)} saved this month · {formatAED(b.totalContributed)} across your vaults</>}
                      {key === "guiltFree" && <>{formatAED(b.actual)} spent · {formatAED(b.remaining)} still guilt-free</>}
                    </div>
                    <ProgressBar value={b.actual} target={b.allocation} color={BUCKET_COLORS[key]} />
                    {key === "investments" && (
                      <Button variant="dark" onClick={() => setContribution({ kind: "investments" })} style={{ width: "100%", marginTop: 14 }}>Record investment</Button>
                    )}
                    {key === "savingsGoals" && (
                      <Button variant="dark" onClick={() => setContribution({ kind: "savingsGoals" })} style={{ width: "100%", marginTop: 14 }}>Record saving</Button>
                    )}
                  </Card>
                );
              })}
            </div>

            <Card>
              <div style={labelStyle}>Fixed costs plan · with Ramit's 15% buffer</div>
              {personal.fixedPlan.subtotal === 0 ? (
                <div style={{ ...mutedStyle, marginTop: 8 }}>
                  Add your rent, utilities, groceries and other must-pays in Edit plan. The app adds 15% on top
                  for forgotten costs, then compares the total with your Fixed Costs bucket ({formatAED(personal.buckets.fixedCosts.allocation)}).
                </div>
              ) : (
                <>
                  {personal.fixedPlan.items.filter((i) => i.amount > 0).map((item) => (
                    <div key={item.id} style={rowStyle}>
                      <span style={{ fontFamily: BRAND.sans, fontSize: 14, color: BRAND.text }}>{item.label}</span>
                      <span style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 14, color: BRAND.text }}>{formatAED(item.amount)}</span>
                    </div>
                  ))}
                  <div style={rowStyle}>
                    <span style={{ fontFamily: BRAND.sans, fontSize: 14, color: BRAND.muted }}>Buffer for forgotten costs (+15%)</span>
                    <span style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 14, color: BRAND.text }}>{formatAED(personal.fixedPlan.buffer)}</span>
                  </div>
                  <div style={{ ...mutedStyle, marginTop: 12, color: personal.fixedPlan.total <= personal.buckets.fixedCosts.allocation ? BRAND.green : BRAND.red }}>
                    Planned fixed costs {formatAED(personal.fixedPlan.total)} vs bucket {formatAED(personal.buckets.fixedCosts.allocation)} —{" "}
                    {personal.fixedPlan.total <= personal.buckets.fixedCosts.allocation
                      ? `${formatAED(personal.buckets.fixedCosts.allocation - personal.fixedPlan.total)} of headroom.`
                      : `${formatAED(personal.fixedPlan.total - personal.buckets.fixedCosts.allocation)} over. Either fixed costs come down or another bucket gives.`}
                  </div>
                </>
              )}
            </Card>

            <Card>
              <div style={labelStyle}>Savings vaults · focus on 2–3 at a time</div>
              {personal.vaults.length === 0 ? (
                <div style={{ ...mutedStyle, marginTop: 8 }}>No vaults yet. Add your first goal in Edit plan — an emergency fund is Ramit's starting point.</div>
              ) : personal.vaults.map((vault) => (
                <div key={vault.id} style={{ borderTop: `${BRAND.hairline} solid ${BRAND.lineSoft}`, paddingTop: 12, marginTop: 12 }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 15, color: BRAND.text }}>{vault.name}</div>
                      <div style={{ ...mutedStyle, fontSize: 12 }}>
                        {formatAED(vault.balance)}{vault.target > 0 ? ` of ${formatAED(vault.target)}` : ""}
                        {vault.monthlyAmount > 0 ? ` · plan ${formatAED(vault.monthlyAmount)}/month` : ""}
                        {vault.contributedMonth > 0 ? ` · +${formatAED(vault.contributedMonth)} this month` : ""}
                      </div>
                    </div>
                    <Button variant="dark" onClick={() => setContribution({ kind: "savingsGoals", vaultId: vault.id })} style={{ padding: "8px 12px", flexShrink: 0 }}>Add</Button>
                  </div>
                  {vault.target > 0 && <ProgressBar value={vault.balance} target={vault.target} color={BRAND.green} />}
                </div>
              ))}
            </Card>

            <Card>
              <div style={labelStyle}>Owner pay bridge</div>
              <div style={{ ...mutedStyle, marginTop: 8 }}>
                {formatAED(balances.ownerPayAllocatedMonth)} allocated this month · {formatAED(balances.ownerPayTakenMonth)} received ·{" "}
                {formatAED(balances.ownerPayAvailable)} still in the business. Your buckets above run on owner pay received,
                so business and personal money never mix.
              </div>
              <Button onClick={() => setTransferBucket("ownerPay")} style={{ width: "100%", marginTop: 14 }}>Record owner pay</Button>
            </Card>
          </>
        )
      ) : (
        <>
          {tab === "overview" && (
            <>
              <Card hero>
                <div style={labelStyle}>Owner pay ready</div>
                <div style={{ fontFamily: BRAND.display, fontSize: 38, fontWeight: 700, letterSpacing: "-0.04em", fontVariantNumeric: "tabular-nums", color: balances.ownerPayAvailable >= 0 ? BRAND.heroInk : BRAND.red, marginTop: 6 }}>{formatAED(balances.ownerPayAvailable)}</div>
                <div style={mutedStyle}>
                  Allocated from client payments ({state.settings.split.ownerPay}% of revenue) minus owner pay already taken.
                  This month: {formatAED(balances.ownerPayAllocatedMonth)} allocated, {formatAED(balances.ownerPayTakenMonth)} taken.
                </div>
                <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(4,1fr)", gap: 10, marginTop: 14 }}>
                  <Mini label="Revenue" value={formatAED(summary.revenue)} color={BRAND.green} />
                  <Mini label="Business burn" value={formatAED(summary.businessBurn)} color={BRAND.orange} />
                  <Mini label="Owed to you" value={formatAED(owed.total)} color={owed.total > 0 ? BRAND.yellow : BRAND.text} />
                  {privateUnlocked
                    ? <Mini label="Guilt-free left" value={formatAED(personal.guiltFreeRemaining)} color={BRAND.orange} />
                    : <Mini label="Reserves" value={formatAED(reservesTotal)} color={BRAND.blue} />}
                </div>
                <div style={{ ...mutedStyle, fontSize: 12, marginTop: 12 }}>
                  Net this month {formatAED(summary.net)} · {sessions} sessions delivered.
                </div>
              </Card>
              <Button onClick={() => openLog()} style={{ width: "100%" }}>+ Log payment or expense</Button>
              {summary.transactions.length === 0 && (
                <Empty
                  title="No entries this month yet"
                  body="Log your first client payment or business expense above. Packages you marked paid before this existed have no payment date, so they are not counted here - only dated entries count."
                />
              )}
              <Card>
                <div style={labelStyle}>Coming up · next 14 days</div>
                {pipeline.items.length === 0 ? (
                  <div style={{ ...mutedStyle, marginTop: 8 }}>No renewals or monthly payments due in the next 14 days.</div>
                ) : pipeline.items.map((item, i) => (
                  <div key={`${item.clientId}-${item.kind}-${i}`} style={rowStyle}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 14, color: BRAND.text }}>{item.clientName}</div>
                      <div style={{ ...mutedStyle, fontSize: 12 }}>{item.label}</div>
                    </div>
                    <div style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 14, color: BRAND.green, whiteSpace: "nowrap" }}>{formatAED(item.baseAmount)}</div>
                  </div>
                ))}
                {pipeline.items.length > 0 && (
                  <div style={{ ...mutedStyle, fontSize: 12, marginTop: 10 }}>Estimated renewal value: {formatAED(pipeline.total)} if everyone renews at the same price.</div>
                )}
              </Card>
              <ReconciliationCard items={unrecorded.items} total={unrecorded.total}
                onRecord={handleRecordUnrecorded} recordingKey={recordingKey} />
              <MoneyReportCard report={report} privateUnlocked={privateUnlocked} />
              <ForecastCard forecast={forecast} />
              <PriceSimulatorCard avgPerSession={avg}
                sessionsPerMonth={sessionVolume.averagePerMonth}
                businessBurn={summary.businessBurn} />
            </>
          )}

          {tab === "business" && (
            <>
              <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(4,1fr)", gap: 10 }}>
                <Mini label="Revenue" value={formatAED(summary.revenue)} color={BRAND.green} />
                <Mini label="Burn" value={formatAED(summary.businessBurn)} color={BRAND.orange} />
                <Mini label="Avg / session" value={avg == null ? "—" : formatAED(avg)} />
                <Mini label="Break-even" value={breakEven == null ? "—" : `${breakEven} sessions`} />
              </div>
              <Card>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10 }}>
                  <div style={labelStyle}>Auto-split · every payment</div>
                  <Button variant="dark" onClick={() => setShowSplit(true)} style={{ padding: "6px 12px" }}>Edit split</Button>
                </div>
                <SplitBar split={state.settings.split} />
                {SPLIT_BUCKETS.map(({ key, label }) => (
                  <div key={key} style={rowStyle}>
                    <span style={{ fontFamily: BRAND.sans, fontSize: 14, color: BRAND.text }}>
                      <span style={{ display: "inline-block", width: 10, height: 10, borderRadius: 3, background: BUCKET_COLORS[key], marginRight: 8 }} />
                      {label} · {state.settings.split[key]}%
                    </span>
                    <span style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 14, color: BRAND.text }}>
                      {formatAED(balances.allocatedMonth[key])}
                    </span>
                  </div>
                ))}
                <div style={{ ...mutedStyle, fontSize: 12, marginTop: 12 }}>
                  Amounts are this month's allocations. Payments logged before the auto-split existed
                  use the starting 75/15/5/5 split; new payments lock in the percentages above.
                </div>
              </Card>
              <Card>
                <div style={labelStyle}>Owner pay</div>
                <div style={{ fontFamily: BRAND.display, fontSize: 30, fontWeight: 500, letterSpacing: "-0.02em", color: balances.ownerPayAvailable >= 0 ? BRAND.text : BRAND.red, marginTop: 4 }}>
                  {formatAED(balances.ownerPayAvailable)} ready
                </div>
                <div style={mutedStyle}>
                  {formatAED(balances.ownerPayAllocatedMonth)} allocated this month · {formatAED(balances.ownerPayTakenMonth)} taken.
                  Taking owner pay moves it to your personal money — it is not a business expense.
                </div>
                <Button onClick={() => setTransferBucket("ownerPay")} style={{ width: "100%", marginTop: 14 }}>Record owner pay</Button>
              </Card>
              <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1fr", gap: 12 }}>
                {[
                  { key: "taxReserve", label: "Tax & licence reserve", balance: balances.taxReserveBalance, target: state.settings.reserveTargets.taxReserve, added: balances.allocatedMonth.taxReserve },
                  { key: "growthBuffer", label: "Growth & slow-month buffer", balance: balances.growthBufferBalance, target: state.settings.reserveTargets.growthBuffer, added: balances.allocatedMonth.growthBuffer },
                ].map((r) => (
                  <Card key={r.key}>
                    <div style={labelStyle}>{r.label}</div>
                    <div style={{ fontFamily: BRAND.display, fontSize: 28, fontWeight: 500, letterSpacing: "-0.02em", color: r.balance >= 0 ? BRAND.text : BRAND.red, marginTop: 4 }}>{formatAED(r.balance)}</div>
                    <div style={mutedStyle}>
                      {r.target > 0 ? `of ${formatAED(r.target)} target · ` : ""}+{formatAED(r.added)} this month
                    </div>
                    {r.target > 0 && <ProgressBar value={r.balance} target={r.target} color={BUCKET_COLORS[r.key]} />}
                    <Button variant="dark" onClick={() => setTransferBucket(r.key)} style={{ width: "100%", marginTop: 14 }}>Use reserve</Button>
                  </Card>
                ))}
              </div>
              <Card>
                <div style={labelStyle}>Business expenses pot vs actual burn</div>
                <div style={rowStyle}>
                  <span style={{ fontFamily: BRAND.sans, fontSize: 14, color: BRAND.text }}>Allocated this month ({state.settings.split.businessExpenses}%)</span>
                  <span style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 14, color: BRAND.text }}>{formatAED(balances.businessAllocatedMonth)}</span>
                </div>
                <div style={rowStyle}>
                  <span style={{ fontFamily: BRAND.sans, fontSize: 14, color: BRAND.text }}>Actual burn</span>
                  <span style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 14, color: BRAND.orange }}>{formatAED(balances.businessBurnMonth)}</span>
                </div>
                <div style={{ ...mutedStyle, marginTop: 12, color: balances.businessHeadroomMonth >= 0 ? BRAND.green : BRAND.red }}>
                  {balances.businessHeadroomMonth >= 0
                    ? `${formatAED(balances.businessHeadroomMonth)} under the pot this month.`
                    : `${formatAED(Math.abs(balances.businessHeadroomMonth))} over the pot this month — burn is eating into other buckets.`}
                </div>
              </Card>
              <Card>
                <div style={labelStyle}>Business burn by category</div>
                {burnByCategory.length === 0 ? (
                  <div style={{ ...mutedStyle, marginTop: 8 }}>No business expenses logged this month. Log gym fees, transport, marketing and the rest so burn is real, not a guess.</div>
                ) : burnByCategory.map(({ category, total }) => (
                  <div key={category} style={rowStyle}>
                    <span style={{ fontFamily: BRAND.sans, fontSize: 14, color: BRAND.text }}>{category}</span>
                    <span style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 14, color: BRAND.text }}>{formatAED(total)}</span>
                  </div>
                ))}
                {breakEven != null && summary.businessBurn > 0 && (
                  <div style={{ ...mutedStyle, fontSize: 12, marginTop: 12 }}>
                    At {formatAED(avg)} average per session, {breakEven} session{breakEven === 1 ? "" : "s"} cover this month's business burn. You delivered {sessions}.
                  </div>
                )}
              </Card>
              <Card>
                <div style={labelStyle}>Clients · revenue & owed</div>
                {clientRows.length === 0 ? (
                  <div style={{ ...mutedStyle, marginTop: 8 }}>Nothing owed and no client revenue logged this month.</div>
                ) : clientRows.map((row) => {
                  const client = clients.find((c) => c.id === row.clientId);
                  return (
                    <div key={row.clientId} onClick={() => client && selectClient?.(client)}
                      style={{ ...rowStyle, cursor: client ? "pointer" : "default" }}>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 14, color: BRAND.text }}>{row.clientName}</div>
                        <div style={{ ...mutedStyle, fontSize: 12 }}>{row.revenue > 0 ? `${formatAED(row.revenue)} logged this month` : "No revenue logged this month"}</div>
                      </div>
                      {row.owed > 0 && <div style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 14, color: BRAND.yellow, whiteSpace: "nowrap" }}>{formatAED(row.owed)} owed</div>}
                    </div>
                  );
                })}
              </Card>
              <Button onClick={() => openLog()} style={{ width: "100%" }}>+ Log payment or expense</Button>
            </>
          )}

          {tab === "activity" && (
            <>
              <Button onClick={() => openLog()} style={{ width: "100%" }}>+ Log payment or expense</Button>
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
                  Exports include only what is visible while private mode is locked — online-client and personal rows stay out.
                </div>
              )}
              {summary.transactions.length === 0 ? (
                <Empty title="No activity this month" body="Every payment and expense you log will appear here, dated and linked to a client where relevant." />
              ) : (
                <Card>
                  <div style={labelStyle}>{monthLabel(month)} activity</div>
                  {summary.transactions.map((tx) => (
                    <div key={tx.id} style={rowStyle}>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 14, color: BRAND.text }}>
                          {tx.clientName ? `${tx.clientName} · ` : ""}{tx.category}
                        </div>
                        <div style={{ ...mutedStyle, fontSize: 12 }}>
                          {tx.date} · {tx.type === "transfer" ? "transfer"
                            : tx.type === "contribution" ? (tx.contributionBucket === "savingsGoals" ? `savings${tx.vaultName ? ` · ${tx.vaultName}` : ""}` : "investments")
                            : tx.scope === "personal"
                              ? (effectivePersonalBucket(tx) === "fixedCosts" ? "fixed costs" : effectivePersonalBucket(tx) === "guiltFree" ? "guilt-free" : "personal · uncategorized")
                              : tx.scope}
                          {tx.method ? ` · ${tx.method}` : ""}{tx.note ? ` · ${tx.note}` : ""}
                          {tx.currency === "USD" ? ` · $${tx.amount.toLocaleString()}` : ""}
                          {tx.type === "income" && tx.split ? ` · split ${tx.split.ownerPay}/${tx.split.businessExpenses}/${tx.split.taxReserve}/${tx.split.growthBuffer}` : ""}
                        </div>
                      </div>
                      <div style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 14, whiteSpace: "nowrap", color: tx.type === "income" ? BRAND.green : (tx.type === "transfer" || tx.type === "contribution") ? BRAND.blue : BRAND.orange }}>
                        {tx.type === "income" ? "+" : (tx.type === "transfer" || tx.type === "contribution") ? "→ " : "−"}{formatAED(tx.baseAmount)}
                      </div>
                      <Button variant="red" onClick={() => handleDelete(tx)} style={{ padding: "6px 10px" }}>x</Button>
                    </div>
                  ))}
                </Card>
              )}
            </>
          )}
        </>
      )}

      {showLog && (
        <LogSheet clients={clients} usdToAed={state.settings.usdToAed} split={state.settings.split}
          initialType={logPreset.type} initialScope={logPreset.scope}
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
