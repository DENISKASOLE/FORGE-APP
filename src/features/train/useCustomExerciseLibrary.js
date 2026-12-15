import { useEffect, useState } from "react";
import { cachedCustomExercises, loadCustomExerciseLibrary } from "../../lib/customExerciseLibrary.js";

// Custom library for thumbnail/swap resolution. Renders instantly from
// the device copy, then swaps in the server copy when it arrives, so
// cards paint with illustrations first and thumbnails pop in - never a
// blank wait. The load itself is cached per trainer (see lib).
export function useCustomExerciseLibrary(trainerId) {
  const [loaded, setLoaded] = useState(null); // { trainerId, items }
  useEffect(() => {
    if (!trainerId) return undefined;
    let active = true;
    loadCustomExerciseLibrary(trainerId).then((items) => {
      if (active) setLoaded({ trainerId, items });
    });
    return () => { active = false; };
  }, [trainerId]);
  if (!trainerId) return [];
  return loaded?.trainerId === trainerId ? loaded.items : cachedCustomExercises(trainerId);
}
