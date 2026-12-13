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
  PERSONAL_EXPENSE_CATEGORIES, addTransaction, avgRevenuePerSession,
  breakEvenSessions, clientFinanceRows, expenseCategoryTotals, formatAED,
  makeTransaction, monthKeyOf, monthLabel, normalizeFinanceState,
  owedByClients, removeTransaction, renewalPipeline, sessionsDelivered,
  shiftMonth, summarizeMonth,
} from "../../lib/finance.js";
import { loadFinances, saveFinances } from "../../lib/financeStore.js";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "business", label: "Business" },
  { key: "personal", label: "Personal" },
  { key: "activity", label: "Activity" },
];

const labelStyle = { fontFamily: BRAND.sans, color: BRAND.dim, fontSize: 11, fontWeight: 500, letterSpacing: "0.14em", textTransform: "uppercase" };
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

function LogSheet({ clients, usdToAed, onClose, onSave }) {
  const today = isoDate();
  const [form, setForm] = useState({
    type: "income", scope: "business", amount: "", currency: "AED",
    exchangeRate: String(usdToAed || 3.6725), date: today,
    category: INCOME_CATEGORIES[0], clientId: "", method: PAYMENT_METHODS[0], note: "",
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
    setForm((f) => ({ ...f, scope, category: scope === "personal" ? PERSONAL_EXPENSE_CATEGORIES[0] : BUSINESS_EXPENSE_CATEGORIES[0] }));
  }
  async function submit() {
    if (!(amount > 0)) { showToast("Enter an amount first.", "warn"); return; }
    if (form.currency === "USD" && !(rate > 0)) { showToast("Enter the USD to AED rate.", "warn"); return; }
    const client = clients.find((c) => c.id === form.clientId);
    setSaving(true);
    try {
      await onSave(makeTransaction({
        type: form.type, scope: form.type === "income" ? "business" : form.scope,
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
            <select value={form.category} onChange={(e) => set("category", e.target.value)} style={inputStyle()}>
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

// Coach-only finance ledger + business overview (Phase 1). `clients` is the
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
  const visibleTx = useMemo(
    () => state.transactions.filter((t) => !t.clientId || !hiddenClientIds.has(t.clientId)),
    [state.transactions, hiddenClientIds],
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
  async function handleDelete(tx) {
    const ok = await confirmDialog("Delete this entry? Totals will update straight away.", { confirmLabel: "Delete", danger: true });
    if (!ok) return;
    try { await persist(removeTransaction(state, tx.id)); }
    catch (e) { showToast(e?.message || "Could not delete. Try again.", "error"); }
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
        <div style={{ ...mutedStyle, marginTop: 3 }}>Coach only. Client income, business burn and what you are owed.</div>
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
        <div style={{ ...mutedStyle, fontSize: 12 }}>Online-client finances are hidden while private mode is locked.</div>
      )}
      {loadError && <Card><div style={{ ...mutedStyle, color: BRAND.yellow }}>{loadError}</div></Card>}
      {loading ? (
        <Empty title="Loading finances..." body="One moment." />
      ) : tab === "personal" ? (
        <Empty
          title="Personal buckets are coming in Phase 3"
          body="This is where your owner pay will split into Ramit Sethi's Conscious Spending Plan: Fixed Costs, Investments, Savings Goals and Guilt-Free Spending. For now you can already log personal expenses from the log button - they are kept separate from business burn."
        />
      ) : (
        <>
          {tab === "overview" && (
            <>
              <Card>
                <div style={labelStyle}>Net this month</div>
                <div style={{ fontFamily: BRAND.display, fontSize: 36, fontWeight: 500, letterSpacing: "-0.02em", color: summary.net >= 0 ? BRAND.text : BRAND.red, marginTop: 4 }}>{formatAED(summary.net)}</div>
                <div style={mutedStyle}>Revenue minus business burn. Personal spending is tracked separately.</div>
                <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(4,1fr)", gap: 10, marginTop: 14 }}>
                  <Mini label="Revenue" value={formatAED(summary.revenue)} color={BRAND.green} />
                  <Mini label="Business burn" value={formatAED(summary.businessBurn)} color={BRAND.orange} />
                  <Mini label="Owed to you" value={formatAED(owed.total)} color={owed.total > 0 ? BRAND.yellow : BRAND.text} />
                  <Mini label="Sessions" value={String(sessions)} />
                </div>
              </Card>
              <Button onClick={() => setShowLog(true)} style={{ width: "100%" }}>+ Log payment or expense</Button>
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
              <Button onClick={() => setShowLog(true)} style={{ width: "100%" }}>+ Log payment or expense</Button>
            </>
          )}

          {tab === "activity" && (
            <>
              <Button onClick={() => setShowLog(true)} style={{ width: "100%" }}>+ Log payment or expense</Button>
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
                          {tx.date} · {tx.scope}{tx.method ? ` · ${tx.method}` : ""}{tx.note ? ` · ${tx.note}` : ""}
                          {tx.currency === "USD" ? ` · $${tx.amount.toLocaleString()}` : ""}
                        </div>
                      </div>
                      <div style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 14, whiteSpace: "nowrap", color: tx.type === "income" ? BRAND.green : BRAND.orange }}>
                        {tx.type === "income" ? "+" : "−"}{formatAED(tx.baseAmount)}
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
        <LogSheet clients={clients} usdToAed={state.settings.usdToAed}
          onClose={() => setShowLog(false)} onSave={handleLog} />
      )}
    </div>
  );
}
