import { useEffect, useRef, useState } from "react";
import { supabase } from "../../supabaseClient.js";
import { BRAND } from "../../theme/tokens.js";
import { Button } from "../../components/ui/Button.jsx";
import { Card } from "../../components/ui/Card.jsx";
import { Field } from "../../components/ui/Field.jsx";
import { useIsMobile } from "../../lib/browser.js";
import { isoDate } from "../../lib/dateUtils.js";
import { paymentStatus, upsertSection } from "../../lib/clientData.js";
import { markBuddyPairPaid } from "../coach/BuddyPairs.jsx";
import { recordFinanceTransaction } from "../../lib/financeStore.js";
import { showToast } from "../../components/ui/Toast.jsx";

// Finance ledger hook for coach-side "mark paid" actions. Only called on
// the unpaid -> paid transition and deduped by client + due date, so
// repeated taps can't double count. Client-side PayPal checkout is NOT
// hooked here: it runs in the client's session, which must not write the
// coach's trainer_data finance ledger. Failures never block marking paid.
async function recordMonthlyIncome(client) {
  if (!(Number(client.price) > 0) || !client.trainer_id) return;
  try {
    await recordFinanceTransaction(client.trainer_id, {
      type: "income", scope: "business", category: "Monthly coaching",
      amount: Number(client.price), currency: "USD", date: isoDate(),
      clientId: client.id, clientName: client.name || "",
      method: "", note: client.profile?.packageName || "", source: "monthly",
      dedupeKey: `monthly:${client.id}:${client.paymentDueDate || isoDate()}`,
    });
  } catch {
    showToast("Marked paid, but the finance entry could not be recorded. Log it in Finances.", "warn");
  }
}

const PAYPAL_CLIENT_ID = "BAAZplCHKuyy27Zt231EShn67OIL9PM4OxNA_3m53HMV06ZrFkwT0YJFYOMA2XcMaqAIAH3_beCDJporPI"; // live

async function createPayPalOrder(amount, description) {
  const { data, error } = await supabase.functions.invoke("forge-paypal", { body: { action: "create", amount: String(amount), currency: "USD", description } });
  if (error || !data || !data.id) throw new Error("create failed");
  return data.id;
}
async function capturePayPalOrder(orderId) {
  const { data, error } = await supabase.functions.invoke("forge-paypal", { body: { action: "capture", orderId } });
  if (error || !data || data.status !== "COMPLETED") throw new Error("capture failed");
  return data;
}

// Apple Pay only ever renders when PayPal's own eligibility check passes -
// which requires Safari/an Apple device with a card in Wallet AND the
// site's domain registered + verified for Apple Pay in the PayPal
// business account (Account Settings > Website payments > Apple Pay). Not
// visible on Android/Chrome or an unverified domain by design, not a bug.
function ApplePayButton({ client, amount, onPaid, onError }) {
  const [eligible, setEligible] = useState(false);
  const [paying, setPaying] = useState(false);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        if (!window.paypal?.Applepay || !window.ApplePaySession?.canMakePayments?.()) return;
        const applepay = window.paypal.Applepay();
        const cfg = await applepay.config();
        if (!cancelled && cfg?.isEligible) setEligible(cfg);
      } catch { /* Apple Pay just stays hidden if the eligibility check itself fails */ }
    })();
    return () => { cancelled = true; };
  }, []);
  async function pay() {
    const applepay = window.paypal.Applepay();
    const session = new window.ApplePaySession(4, {
      countryCode: eligible.countryCode,
      currencyCode: eligible.currencyCode || "USD",
      merchantCapabilities: eligible.merchantCapabilities,
      supportedNetworks: eligible.supportedNetworks,
      requiredBillingContactFields: ["postalAddress", "name"],
      total: { label: "Forge Performance coaching", amount: String(amount), type: "final" },
    });
    session.onvalidatemerchant = async (event) => {
      try {
        const { merchantSession } = await applepay.validateMerchant({ validationUrl: event.validationURL });
        session.completeMerchantValidation(merchantSession);
      } catch {
        session.abort();
        onError?.();
      }
    };
    session.onpaymentauthorized = async (event) => {
      setPaying(true);
      try {
        const orderId = await createPayPalOrder(amount, `Coaching - ${client.name}`);
        const confirmed = await applepay.confirmOrder({ orderId, token: event.payment.token, billingContact: event.payment.billingContact });
        if (!confirmed?.approveApplePayPayment) throw new Error("not approved");
        const captured = await capturePayPalOrder(orderId);
        session.completePayment(window.ApplePaySession.STATUS_SUCCESS);
        onPaid(captured);
      } catch {
        session.completePayment(window.ApplePaySession.STATUS_FAILURE);
        onError?.();
      } finally {
        setPaying(false);
      }
    };
    session.begin();
  }
  if (!eligible) return null;
  return (
    <button
      onClick={pay}
      disabled={paying}
      aria-label="Pay with Apple Pay"
      className="forge-apple-pay-button"
      style={{ marginTop: 8, cursor: paying ? "not-allowed" : "pointer", opacity: paying ? 0.6 : 1 }}
    />
  );
}

function loadScript(id, src) {
  return new Promise((resolve, reject) => {
    const existing = document.getElementById(id);
    if (existing) {
      if (existing.dataset.loaded === "true") { resolve(); return; }
      existing.addEventListener("load", resolve);
      existing.addEventListener("error", reject);
      return;
    }
    const script = document.createElement("script");
    script.id = id;
    script.src = src;
    script.onload = () => { script.dataset.loaded = "true"; resolve(); };
    script.onerror = reject;
    document.body.appendChild(script);
  });
}

// Google Pay only ever renders once both Google's own Pay JS library and
// PayPal's Googlepay() component report the browser/device as eligible
// (any Chrome browser with a card saved to Google Pay - desktop or
// Android, no domain verification step like Apple Pay needs). Uses
// Google's own createButton() for the visible button (required for Google
// brand compliance) and PayPal's confirmOrder() to settle it, same as
// Apple Pay above.
function GooglePayButton({ client, amount, onPaid, onError }) {
  const containerRef = useRef(null);
  const paymentsClientRef = useRef(null);
  const configRef = useRef(null);
  const payRef = useRef(null);
  const [eligible, setEligible] = useState(false);
  const [paying, setPaying] = useState(false);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await loadScript("google-pay-sdk", "https://pay.google.com/gp/p/js/pay.js");
        if (cancelled || !window.paypal?.Googlepay || !window.google?.payments?.api) return;
        const googlepay = window.paypal.Googlepay();
        const config = await googlepay.config();
        if (cancelled || !config) return;
        const paymentsClient = new window.google.payments.api.PaymentsClient({ environment: "PRODUCTION" });
        const ready = await paymentsClient.isReadyToPay({
          apiVersion: config.apiVersion,
          apiVersionMinor: config.apiVersionMinor,
          allowedPaymentMethods: config.allowedPaymentMethods,
        });
        if (cancelled || !ready?.result) return;
        configRef.current = config;
        paymentsClientRef.current = paymentsClient;
        setEligible(true);
      } catch { /* Google Pay just stays hidden if the eligibility check itself fails */ }
    })();
    return () => { cancelled = true; };
  }, []);
  async function pay() {
    setPaying(true);
    try {
      const config = configRef.current;
      const paymentData = await paymentsClientRef.current.loadPaymentData({
        apiVersion: config.apiVersion,
        apiVersionMinor: config.apiVersionMinor,
        allowedPaymentMethods: config.allowedPaymentMethods,
        merchantInfo: config.merchantInfo,
        transactionInfo: {
          countryCode: config.countryCode,
          currencyCode: "USD",
          totalPriceStatus: "FINAL",
          totalPrice: String(amount),
        },
      });
      const orderId = await createPayPalOrder(amount, `Coaching - ${client.name}`);
      await window.paypal.Googlepay().confirmOrder({ orderId, paymentMethodData: paymentData.paymentMethodData });
      const captured = await capturePayPalOrder(orderId);
      onPaid(captured);
    } catch (e) {
      if (e?.statusCode !== "CANCELED") onError?.(); // the user closing the Google Pay sheet isn't an error
    } finally {
      setPaying(false);
    }
  }
  useEffect(() => { payRef.current = pay; });
  useEffect(() => {
    if (!eligible || !containerRef.current || !paymentsClientRef.current) return;
    containerRef.current.innerHTML = "";
    const button = paymentsClientRef.current.createButton({ onClick: () => payRef.current(), buttonType: "pay", buttonSizeMode: "fill" });
    containerRef.current.appendChild(button);
  }, [eligible]);
  if (!eligible) return null;
  return <div ref={containerRef} style={{ marginTop: 8, opacity: paying ? 0.6 : 1, pointerEvents: paying ? "none" : "auto" }} />;
}

export function PayPalCheckout({ client, amount, onPaid }) {
  const ref = useRef(null);
  const [status, setStatus] = useState("loading");
  const [err, setErr] = useState("");
  useEffect(() => {
    let cancelled = false;
    function render() {
      if (cancelled || !ref.current || !window.paypal) return;
      ref.current.innerHTML = "";
      try {
        window.paypal.Buttons({
          style: { layout: "vertical", color: "black", shape: "pill", label: "pay" },
          createOrder: () => createPayPalOrder(amount, `Coaching - ${client.name}`),
          onApprove: async (d) => {
            setStatus("paying");
            try {
              const data = await capturePayPalOrder(d.orderID);
              setStatus("done");
              onPaid?.(data);
            } catch {
              setErr("Payment did not complete. Try again.");
              setStatus("ready");
            }
          },
          onError: () => { setErr("Payment error. Please try again."); setStatus("ready"); },
        }).render(ref.current);
        setStatus("ready");
      } catch (e) { setErr("Could not load checkout."); setStatus("error"); }
    }
    if (window.paypal) { render(); return () => { cancelled = true; }; }
    const id = "paypal-sdk";
    let script = document.getElementById(id);
    if (!script) {
      script = document.createElement("script");
      script.id = id;
      script.src = `https://www.paypal.com/sdk/js?client-id=${PAYPAL_CLIENT_ID}&currency=USD&components=buttons,applepay,googlepay&enable-funding=card`;
      script.onload = render;
      script.onerror = () => { if (!cancelled) { setErr("Could not load PayPal."); setStatus("error"); } };
      document.body.appendChild(script);
    } else { script.addEventListener("load", render); render(); }
    return () => { cancelled = true; };
  }, [amount]);
  if (status === "done") {
    return (
      <div style={{ background: BRAND.greenBg, border: `1px solid ${BRAND.green}`, borderRadius: BRAND.radiusControl, padding: 14, textAlign: "center" }}>
        <div style={{ fontFamily: BRAND.sans, color: BRAND.green, fontWeight: 500, fontSize: 16 }}>Payment received</div>
        <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 12, marginTop: 4 }}>Thanks, you are all set.</div>
      </div>
    );
  }
  return (
    <div>
      {status === "loading" && <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 13, marginBottom: 8 }}>Loading secure checkout...</div>}
      {status === "paying" && <div style={{ fontFamily: BRAND.sans, color: BRAND.text, fontWeight: 500, fontSize: 13, marginBottom: 8 }}>Confirming payment...</div>}
      <div ref={ref} />
      {status === "ready" && <ApplePayButton client={client} amount={amount} onPaid={(data) => { setStatus("done"); onPaid?.(data); }} onError={() => setErr("Apple Pay payment did not complete. Try again.")} />}
      {status === "ready" && <GooglePayButton client={client} amount={amount} onPaid={(data) => { setStatus("done"); onPaid?.(data); }} onError={() => setErr("Google Pay payment did not complete. Try again.")} />}
      {err && <div style={{ fontFamily: BRAND.sans, color: BRAND.yellow, fontSize: 12, marginTop: 8 }}>{err}</div>}
    </div>
  );
}

// Shared by PaymentsTab's own checkout and PaymentLockedScreen's - same
// "just paid" outcome (mark paid, push the due date forward a month, fan
// out to a buddy partner if any) regardless of which screen the payment
// happened on.
export async function markClientPaidAfterCheckout(client, updateClient) {
  const next = new Date(); next.setDate(next.getDate() + 30);
  const patch = { paymentPaid: true, paymentDueDate: isoDate(next), lastPaidAt: new Date().toISOString() };
  await upsertSection(client.id, "profile", { ...client.profile, ...patch });
  updateClient({ ...client, ...patch, profile: { ...client.profile, ...patch } });
  await markBuddyPairPaid(client.id);
}

// One feature per line in the textarea <-> a clean bullet list for the
// client. Kept as plain newline-separated text rather than a repeating
// field group - a coach describing "what's included" is writing prose
// line by line, not filling out a form.
function featuresToText(features) { return (features || []).join("\n"); }
function textToFeatures(text) { return text.split("\n").map((l) => l.trim()).filter(Boolean); }

export function PaymentsTab({ client, updateClient, isCoach }) {
  const isMobile = useIsMobile(520);
  const [dueDate, setDueDate] = useState(client.paymentDueDate || "");
  const [price, setPrice] = useState(client.price || "");
  const [packageName, setPackageName] = useState(client.profile?.packageName || "");
  const [featuresText, setFeaturesText] = useState(featuresToText(client.profile?.packageFeatures));
  const [saving, setSaving] = useState(false);
  const [savingPackage, setSavingPackage] = useState(false);
  const status = paymentStatus(client);
  const packageFeatures = client.profile?.packageFeatures || [];
  async function persist(next) {
    await upsertSection(client.id, "profile", { ...client.profile, ...next });
    updateClient({ ...client, ...next, profile: { ...client.profile, ...next } });
  }
  async function saveDueDate() { setSaving(true); await persist({ paymentDueDate: dueDate, paymentPaid: false }); setSaving(false); }
  async function markPaid() { const wasUnpaid = !client.paymentPaid; await persist({ paymentPaid: true }); if (wasUnpaid) await recordMonthlyIncome(client); await markBuddyPairPaid(client.id); }
  async function renew30() { const wasUnpaid = !client.paymentPaid; const next = new Date(); next.setDate(next.getDate() + 30); const nextDate = isoDate(next); setDueDate(nextDate); await persist({ paymentDueDate: nextDate, paymentPaid: false }); if (wasUnpaid) await recordMonthlyIncome(client); }
  async function savePrice() { setSaving(true); await persist({ price }); setSaving(false); }
  async function savePackage() { setSavingPackage(true); await persist({ packageName, packageFeatures: textToFeatures(featuresText) }); setSavingPackage(false); }
  async function onPaid() { await markClientPaidAfterCheckout(client, updateClient); }
  return (
    <Card style={{ padding: isMobile ? 12 : 16 }}>
      <div style={{ fontFamily: BRAND.display, fontSize: 26, fontWeight: 500, letterSpacing: "-0.01em", color: BRAND.text, marginBottom: 12 }}>Payments</div>

      {/* Client-facing: what they're actually paying for, not just a
          number - a named plan with what's included, price, and due date
          together in one card, shown before they're asked to pay. */}
      {!isCoach && (client.price || client.profile?.packageName) && (
        <div className="glass" style={{ border: `1px solid ${status.color}`, padding: 16, marginBottom: 16 }}>
          <div style={{ fontFamily: BRAND.sans, color: status.color, fontWeight: 500, fontSize: 12, textTransform: "uppercase", letterSpacing: "0.08em" }}>{status.label}</div>
          <div style={{ fontFamily: BRAND.display, fontSize: 22, fontWeight: 500, color: BRAND.text, marginTop: 6 }}>{client.profile?.packageName || "Your Coaching Plan"}</div>
          {packageFeatures.length > 0 && (
            <div style={{ display: "grid", gap: 6, marginTop: 12 }}>
              {packageFeatures.map((f, i) => (
                <div key={i} style={{ display: "flex", alignItems: "flex-start", gap: 8 }}>
                  <span style={{ color: BRAND.green, fontSize: 13, fontWeight: 700, lineHeight: 1.5, flexShrink: 0 }}>✓</span>
                  <span style={{ fontFamily: BRAND.sans, color: BRAND.text, fontSize: 13, lineHeight: 1.5 }}>{f}</span>
                </div>
              ))}
            </div>
          )}
          <div style={{ display: "flex", alignItems: "baseline", gap: 6, marginTop: 14, paddingTop: 12, borderTop: `${BRAND.hairline} solid ${BRAND.line}` }}>
            {client.price ? (<><span style={{ fontFamily: BRAND.display, fontSize: 24, fontWeight: 700, color: BRAND.text }}>${client.price}</span><span style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 12 }}>/ month</span></>) : (
              <span style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 13 }}>Your coach has not set a price yet.</span>
            )}
          </div>
          {client.paymentDueDate && <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 12, marginTop: 6 }}>Due date: {client.paymentDueDate}</div>}
        </div>
      )}
      {isCoach && (
        <div className="glass" style={{ border: `1px solid ${status.color}`, padding: 14, marginBottom: 16 }}>
          <div style={{ fontFamily: BRAND.sans, color: status.color, fontWeight: 500, fontSize: 16 }}>{status.label}</div>
          {client.price && <div style={{ fontFamily: BRAND.sans, color: BRAND.text, fontSize: 15, fontWeight: 500, marginTop: 4 }}>${client.price} / month</div>}
          {client.paymentDueDate && <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 13, marginTop: 4 }}>Due date: {client.paymentDueDate}</div>}
        </div>
      )}

      {!isCoach && !client.price && !client.profile?.packageName && <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 13, marginBottom: 8 }}>Your coach has not set a price yet.</div>}
      {!isCoach && client.price && !client.paymentPaid && (
        <div style={{ marginBottom: 8 }}>
          <div style={{ fontFamily: BRAND.sans, fontSize: 13, fontWeight: 500, marginBottom: 8, color: BRAND.muted }}>Pay ${client.price} — PayPal, card, Apple Pay or Google Pay</div>
          <PayPalCheckout client={client} amount={client.price} onPaid={onPaid} />
        </div>
      )}
      {!isCoach && client.paymentPaid && <div style={{ fontFamily: BRAND.sans, color: BRAND.green, fontWeight: 500, fontSize: 14 }}>You are paid up. Thank you.</div>}
      {isCoach && (
        <>
          <div style={{ marginBottom: 12 }}>
            <Field label="Package name" value={packageName} onChange={setPackageName} placeholder="e.g. Elite Transformation" />
            <div style={{ marginTop: 8 }}>
              <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 11, fontWeight: 500, marginBottom: 6, textTransform: "uppercase", letterSpacing: "0.14em" }}>What's included (one per line)</div>
              <textarea value={featuresText} onChange={(e) => setFeaturesText(e.target.value)} rows={4} placeholder={"4 sessions per week\nCustom nutrition plan\nWeekly check-ins & AI progress reports"} style={{ width: "100%", boxSizing: "border-box", background: BRAND.card2, border: `${BRAND.hairline} solid ${BRAND.line}`, borderRadius: BRAND.radiusControl, color: BRAND.text, padding: 12, fontFamily: BRAND.sans, fontSize: 13, resize: "vertical" }} />
            </div>
            <Button onClick={savePackage} disabled={savingPackage} style={{ marginTop: 8 }}>{savingPackage ? "Saving..." : "Save Package"}</Button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr auto", gap: 8, marginBottom: 12 }}>
            <Field label="Monthly price (USD)" value={price} onChange={setPrice} type="number" />
            <Button onClick={savePrice} disabled={saving} style={{ alignSelf: "end" }}>Set Price</Button>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr auto", gap: 8, marginBottom: 12 }}>
            <Field label="Payment due date" value={dueDate} onChange={setDueDate} type="date" />
            <Button onClick={saveDueDate} disabled={saving} style={{ alignSelf: "end" }}>{saving ? "Saving..." : "Set Due Date"}</Button>
          </div>
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <Button variant="dark" onClick={markPaid}>Mark as Paid</Button>
            <Button variant="dark" onClick={renew30}>Mark Paid & Renew 30 Days</Button>
          </div>
          <div style={{ fontFamily: BRAND.sans, color: BRAND.muted, fontSize: 12, lineHeight: 1.6, marginTop: 12 }}>Name the package and list what's included so the client sees exactly what they're paying for, not just a number. Reminders go out 5 and 2 days before, and if overdue.</div>
        </>
      )}
    </Card>
  );
}
