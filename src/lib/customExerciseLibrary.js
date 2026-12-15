import { supabase } from "../supabaseClient.js";
import { readJson, writeJson } from "./cache.js";

// Coach's custom exercise library (names + video links). One cached load
// per trainer per session, shared by every Train surface, so thumbnails
// resolve from the library everywhere without duplicate fetches. Last
// copy is kept on the device so swaps/thumbnails still work offline.
const cache = new Map(); // trainerId -> Promise<items>

export function cachedCustomExercises(trainerId) {
  if (!trainerId) return [];
  return readJson(`forge_custom_exercises_${trainerId}`, []) || [];
}

export function loadCustomExerciseLibrary(trainerId) {
  if (!trainerId) return Promise.resolve([]);
  if (!cache.has(trainerId)) {
    cache.set(trainerId, fetchCustomExerciseLibrary(trainerId));
  }
  return cache.get(trainerId);
}

// After the coach edits the library, keep the session cache in step.
export function setCachedCustomExerciseLibrary(trainerId, items) {
  if (!trainerId) return;
  writeJson(`forge_custom_exercises_${trainerId}`, items);
  cache.set(trainerId, Promise.resolve(items));
}

async function fetchCustomExerciseLibrary(trainerId) {
  const key = `forge_custom_exercises_${trainerId}`;
  try {
    const { data, error } = await supabase.from("trainer_data").select("data").eq("trainer_id", trainerId).eq("section", "custom_exercise_library").maybeSingle();
    if (error) throw error;
    const items = Array.isArray(data?.data?.items) ? data.data.items : [];
    if (!data) {
      // No library row on the server (it was wiped by mistake on Nov 26
      // 2026): never overwrite the device copy with nothing. If this is the
      // coach's own device, put the device copy back on the server.
      const local = readJson(key, []) || [];
      if (local.length) {
        const { data: auth } = await supabase.auth.getUser();
        if (auth?.user?.id === trainerId) {
          await supabase.from("trainer_data").upsert({ trainer_id: trainerId, section: "custom_exercise_library", data: { items: local } }, { onConflict: "trainer_id,section" });
        }
        return local;
      }
    }
    writeJson(key, items);
    return items;
  } catch {
    return readJson(key, []) || [];
  }
}
