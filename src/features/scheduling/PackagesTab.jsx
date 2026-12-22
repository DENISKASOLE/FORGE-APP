import { useState } from "react";
import { BRAND } from "../../theme/tokens.js";
import { Button } from "../../components/ui/Button.jsx";
import { Card } from "../../components/ui/Card.jsx";
import { Field } from "../../components/ui/Field.jsx";
import { Mini } from "../../components/ui/Mini.jsx";
import { useIsMobile, useCoachLayout } from "../../lib/browser.js";
import { uid } from "../../lib/uid.js";
import { moneyAED, upsertSection } from "../../lib/clientData.js";
import { isoDate } from "../../lib/dateUtils.js";
import { recordFinanceTransaction } from "../../lib/financeStore.js";
import { showToast } from "../../components/ui/Toast.jsx";

// Finance ledger hook: a package becoming paid is dated income. Deduped by
// package id in the ledger, and failures never block the package action.
async function recordPackageIncome(client, pkg) {
  if (!pkg.paid || !(Number(pkg.price) > 0) || !client.trainer_id) return;
  try {
    await recordFinanceTransaction(client.trainer_id, {
      type: "income", scope: "business", category: "Package",
      amount: Number(pkg.price), currency: "AED", date: isoDate(),
      clientId: client.id, clientName: client.name || "", packageId: pkg.id,
      method: "", note: pkg.name || "", source: "package",
      dedupeKey: `package:${pkg.id}`,
    });
  } catch {
    showToast("Package saved, but the finance entry could not be recorded. Log it in Finances.", "warn");
  }
}

export function PackagesTab({ client, updateClient, isCoach }) {
  const isMobile = useIsMobile(520);
  const coachLayout = useCoachLayout();
  const coachWide = isCoach && coachLayout !== "phone";
  const [packages, setPackages] = useState(client.packages || []);
  const [form, setForm] = useState({ name: "10 Session Pack", total: 10, used: 0, price: "", paid: false });
  async function save(next) { setPackages(next); await upsertSection(client.id, "packages", next); updateClient({ ...client, packages: next }); }
  function addPackage() { const pkg = { id: uid(), ...form, total: Number(form.total || 0), used: Number(form.used || 0), price: Number(form.price || 0) }; save([pkg, ...packages]); recordPackageIncome(client, pkg); setForm({ name: "10 Session Pack", total: 10, used: 0, price: "", paid: false }); }
  function markPackagePaid(pkg) { const paidPkg = { ...pkg, paid: true }; save(packages.map((x) => x.id === pkg.id ? paidPkg : x)); recordPackageIncome(client, paidPkg); }
  const totalSessions = packages.reduce((a, p) => a + Number(p.total || 0), 0);
  const usedSessions = packages.reduce((a, p) => a + Number(p.used || 0), 0);
  return (
    <Card>
      <div style={{ fontFamily: BRAND.display, fontSize: 26, fontWeight: 500, letterSpacing: "-0.01em", color: BRAND.text, marginBottom: 12 }}>Packages</div>
      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(auto-fit,minmax(140px,1fr))", gap: 10, marginBottom: 14 }}>
        <Mini label="Total Sessions" value={totalSessions} />
        <Mini label="Used" value={usedSessions} />
        <Mini label="Left" value={Math.max(totalSessions - usedSessions, 0)} />
      </div>
      {isCoach && (
        <>
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(auto-fit,minmax(150px,1fr))", gap: 10 }}>
            <Field label="Package name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
            <Field label="Total sessions" type="number" value={form.total} onChange={(v) => setForm({ ...form, total: v })} />
            <Field label="Used sessions" type="number" value={form.used} onChange={(v) => setForm({ ...form, used: v })} />
            <Field label="Price AED" type="number" value={form.price} onChange={(v) => setForm({ ...form, price: v })} />
          </div>
          <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 10, fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 14 }}>
            <input type="checkbox" checked={form.paid} onChange={(e) => setForm({ ...form, paid: e.target.checked })} /> Paid
          </label>
          <Button onClick={addPackage} style={{ marginTop: 12 }}>Add Package</Button>
        </>
      )}
      <div style={{ marginTop: 14, display: "grid", gridTemplateColumns: coachWide ? "repeat(auto-fit,minmax(340px,1fr))" : "minmax(0,1fr)", gap: coachWide ? 12 : 0, alignItems: "start" }}>
        {packages.length === 0 ? (
          <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 14, textAlign: "center", padding: "12px 0" }}>{isCoach ? "No packages yet. Add one above." : "Your coach hasn't added a package yet."}</div>
        ) : packages.map((p) => {
          const total = Number(p.total || 0);
          const used = Number(p.used || 0);
          const left = Math.max(total - used, 0);
          const pct = total > 0 ? Math.max(0, Math.min(100, Math.round((used / total) * 100))) : 0;
          return (
            <div key={p.id} style={{ borderTop: `${BRAND.hairline} solid ${BRAND.lineSoft}`, paddingTop: 12, marginTop: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontFamily: BRAND.sans, fontWeight: 500, fontSize: 14, color: BRAND.text }}>{p.name}</div>
                  <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 13, lineHeight: 1.6, marginTop: 2 }}>
                    {used}/{total} used · {left} left · {moneyAED(p.price)}{p.expiry ? ` · expires ${p.expiry}` : ""} · {p.paid ? <span style={{ color: BRAND.green }}>Paid</span> : <span style={{ color: BRAND.yellow }}>Unpaid</span>}
                  </div>
                  <div style={{ height: 4, borderRadius: 999, background: BRAND.lineSoft, overflow: "hidden", marginTop: 8 }}>
                    <div style={{ height: "100%", width: `${pct}%`, background: BRAND.green, borderRadius: 999 }} />
                  </div>
                </div>
                {isCoach && (
                  <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                    {!p.paid && <Button variant="dark" onClick={() => markPackagePaid(p)}>Mark paid</Button>}
                    <Button variant="dark" onClick={() => save(packages.map((x) => x.id === p.id ? { ...x, used: Math.min(Number(x.used || 0) + 1, Number(x.total || 0)) } : x))}>+ Use</Button>
                    <Button variant="red" onClick={() => save(packages.filter((x) => x.id !== p.id))}>x</Button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
