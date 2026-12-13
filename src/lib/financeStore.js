// Load/save for the coach-only finance ledger, stored as one JSON section
// ("finances") in trainer_data - the same pattern as templates/calendar/
// trials. Writes go through upsertTrainerData, so they use the app's
// offline outbox sync like every other trainer_data section. Never store
// finance data in client_data: clients must not be able to read it.
import { supabase } from "../supabaseClient.js";
import { upsertTrainerData } from "./clientData.js";
import { addTransaction, makeTransaction, normalizeFinanceState } from "./finance.js";

export async function loadFinances(trainerId) {
  if (!trainerId) return normalizeFinanceState(null);
  const { data, error } = await supabase
    .from("trainer_data").select("data")
    .eq("trainer_id", trainerId).eq("section", "finances").maybeSingle();
  if (error) throw error;
  return normalizeFinanceState(data?.data);
}

export async function saveFinances(trainerId, state) {
  const next = normalizeFinanceState(state);
  await upsertTrainerData(trainerId, "finances", next);
  return next;
}

// Records one transaction (used by the package/monthly payment hooks).
// Deduped by dedupeKey in addTransaction, so a repeated "mark paid" tap
// can't double count. Callers should catch errors: recording income must
// never block the underlying package/payment action.
export async function recordFinanceTransaction(trainerId, input) {
  if (!trainerId) return { added: false };
  const current = await loadFinances(trainerId);
  const { state, added } = addTransaction(current, makeTransaction(input));
  if (added) await saveFinances(trainerId, state);
  return { added, state };
}
