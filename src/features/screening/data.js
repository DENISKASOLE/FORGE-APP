import { supabase } from "../../supabaseClient.js";
import { upsertSection } from "../../lib/clientData.js";

// Signed PAR-Q storage (Denis, 2026-12-16). New signings live in the
// client's own client_data "health_screening" section - answers,
// consents, signature image, signed date and version - so there is no
// storage-bucket cost and the signed PDF is generated on the phone
// from the record (pdf.js). Screenings signed through the older flow
// sit in the health_screenings table with a stored PDF; those are
// still read here so nobody who already signed is asked again.
export async function fetchScreeningRecord(client) {
  if (client?.healthScreening?.signed_at) return client.healthScreening;
  const { data: section, error: sectionError } = await supabase
    .from("client_data")
    .select("data")
    .eq("client_id", client.id)
    .eq("section", "health_screening")
    .maybeSingle();
  if (sectionError) throw sectionError;
  if (section?.data?.signed_at) return section.data;
  const { data, error } = await supabase
    .from("health_screenings")
    .select("*")
    .eq("client_id", client.id)
    .order("signed_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data || null;
}

// Gate decision: signed enters, unsigned signs first, and a failed
// check never locks a client out (offline retries next open).
export function parqGateDecision({ screening, fetchFailed }) {
  if (screening?.signed_at) return "open";
  if (fetchFailed) return "open";
  return "sign";
}

export async function saveScreeningRecord(clientId, record) {
  const result = await upsertSection(clientId, "health_screening", record);
  if (result?.error) throw result.error;
  return record;
}
