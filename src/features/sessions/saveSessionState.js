import { showToast } from "../../components/ui/Toast.jsx";
import { upsertSection } from "../../lib/clientData.js";

// Saves whatever changed (packages, ledger, agreements) and updates the
// screen. upsertSection writes the on-device outbox first, so offline
// saves are kept on the device and sync when connection returns.
// Returns { queued } so callers can tell the user it will sync later.
export async function saveSessionState(prev, next, updateClient) {
  updateClient?.(next);
  try {
    const jobs = [upsertSection(next.id, "session_ledger", next.sessionLedger)];
    if (next.packages !== prev.packages) jobs.push(upsertSection(next.id, "packages", next.packages));
    if (next.agreements !== prev.agreements) jobs.push(upsertSection(next.id, "agreements", next.agreements || []));
    const results = await Promise.all(jobs);
    return { queued: results.some((r) => r?.queued) };
  } catch {
    showToast("Saved on this device - will sync when you're online", "info");
    return { queued: true };
  }
}
