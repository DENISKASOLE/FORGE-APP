import { useEffect, useState } from "react";
import { BRAND } from "../../theme/tokens.js";
import { fetchScreeningRecord, parqGateDecision } from "./data.js";
import { ScreeningForm } from "./ScreeningForm.jsx";

// Signup gate (Denis, 2026-12-16): the first thing a client does in
// Forge is sign the PAR-Q. Anyone without one on file - new signup or
// an existing client who never signed - signs before entering the
// app; anyone already signed keeps straight-through access.
//
// Failure mode is open, never locked out: if the check cannot reach
// the server (offline, weak signal) the app loads and the gate retries
// next open. A signed flag cached on the phone skips the check delay
// entirely on later opens.
const cacheKey = (clientId) => `forge_parq_signed_${clientId}`;

export function ParqGate({ client, updateClient, children }) {
  const [state, setState] = useState(() => {
    if (client.healthScreening?.signed_at) return "open";
    try { if (localStorage.getItem(cacheKey(client.id)) === "1") return "open"; } catch { /* private mode */ }
    return "checking";
  });

  useEffect(() => {
    if (state !== "checking") return;
    let cancelled = false;
    fetchScreeningRecord(client)
      .then((screening) => {
        if (cancelled) return;
        if (screening?.signed_at) {
          try { localStorage.setItem(cacheKey(client.id), "1"); } catch { /* private mode */ }
          updateClient?.({ ...client, healthScreening: screening });
        }
        setState(parqGateDecision({ screening, fetchFailed: false }));
      })
      .catch(() => { if (!cancelled) setState(parqGateDecision({ screening: null, fetchFailed: true })); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [client.id]);

  if (state === "open") return children;
  if (state === "checking") {
    return (
      <div style={{ minHeight: "100dvh", display: "grid", placeItems: "center", background: BRAND.bg }}>
        <div style={{ fontFamily: BRAND.display, color: BRAND.gold, fontSize: 40, fontWeight: 700, letterSpacing: "-0.01em" }}>Forge</div>
      </div>
    );
  }
  return (
    <ScreeningForm
      client={client}
      onScreened={(record) => {
        try { localStorage.setItem(cacheKey(client.id), "1"); } catch { /* private mode */ }
        updateClient?.({ ...client, healthScreening: record });
        setState("open");
      }}
    />
  );
}
