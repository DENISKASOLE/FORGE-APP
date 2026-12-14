import { useState } from "react";
import { plateImageForMeal } from "./plateLibrary.js";

// A meal's plate picture at a given size. Big (~96-120px) on the meal
// card itself, small (~44px) on swap options so more options fit
// (Denis, Dec 2026). Renders nothing when the meal has no picture or
// the image file is missing, so a plate that has not been generated
// yet degrades to the old text-only card, never a broken-image icon.
export function MealPlate({ meal, src, size = 96, radius = 16, alt = "" }) {
  const [failed, setFailed] = useState(false);
  const raw = src !== undefined ? src : plateImageForMeal(meal);
  // ?v=2 busts the immutable HTTP cache + PWA CacheFirst copies of the
  // broken base64-text plates served before the build-time decode fix;
  // without it phones would keep the undecodable cached response.
  const image = raw && raw.startsWith("/plates/") && !raw.includes("?") ? `${raw}?v=2` : raw;
  if (!image || failed) return null;
  return (
    <img
      src={image}
      alt={alt}
      loading="lazy"
      decoding="async"
      width={size}
      height={size}
      onError={() => setFailed(true)}
      style={{ width: size, height: size, borderRadius: radius, objectFit: "cover", flexShrink: 0, display: "block", background: "var(--card2, #f3efe6)" }}
    />
  );
}
