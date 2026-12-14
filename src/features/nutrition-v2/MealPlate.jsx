import { useEffect, useRef, useState } from "react";
import { plateImageForMeal } from "./plateLibrary.js";
import { loadPlateObjectUrl } from "./plateImageLoader.js";

// A meal's plate picture at a given size. Big (~96-120px) on the meal
// card itself, small (~44px) on swap options so more options fit
// (Denis, Dec 2026). Renders nothing when the meal has no picture or
// the image file is missing, so a plate that has not been generated
// yet degrades to the old text-only card, never a broken-image icon.
//
// /plates/ files are loaded through plateImageLoader: production has
// served them as base64 text instead of binary WebP, which a plain
// <img src> cannot render. The loader detects either form and hands
// back a blob: URL. Explicit https pictures render directly.
export function MealPlate({ meal, src, size = 96, radius = 16, alt = "" }) {
  const raw = src !== undefined ? src : plateImageForMeal(meal);
  // ?v=2 busts the immutable HTTP cache + PWA CacheFirst copies of the
  // broken base64-text plates served before the decode fixes; without
  // it phones would keep the undecodable cached response.
  const image = raw && raw.startsWith("/plates/") && !raw.includes("?") ? `${raw}?v=2` : raw;
  const isLocalPlate = Boolean(image && image.startsWith("/plates/"));

  const holderRef = useRef(null);
  const [visible, setVisible] = useState(false);
  // Keyed by image so a src change never shows the previous plate and
  // no state reset is needed inside the loading effect.
  const [loaded, setLoaded] = useState({ image: null, url: null, failed: false });
  const objectUrl = loaded.image === image ? loaded.url : null;
  const failed = loaded.image === image && loaded.failed;

  // Keep the lazy behaviour the plain <img loading="lazy"> had: only
  // fetch a plate once its card is near the viewport.
  useEffect(() => {
    if (!isLocalPlate || visible) return undefined;
    const el = holderRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) setVisible(true);
      },
      { rootMargin: "200px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [isLocalPlate, visible, image]);

  useEffect(() => {
    if (!isLocalPlate || !visible) return undefined;
    let cancelled = false;
    loadPlateObjectUrl(image)
      .then((url) => {
        if (!cancelled) setLoaded({ image, url, failed: false });
      })
      .catch(() => {
        if (!cancelled) setLoaded({ image, url: null, failed: true });
      });
    return () => {
      cancelled = true;
    };
  }, [image, isLocalPlate, visible]);

  if (!image || failed) return null;

  const style = {
    width: size,
    height: size,
    borderRadius: radius,
    objectFit: "cover",
    flexShrink: 0,
    display: "block",
    background: "var(--card2, #f3efe6)",
  };

  if (isLocalPlate && !objectUrl) {
    // Same-size placeholder while loading: no layout shift, and the
    // IntersectionObserver watches this element.
    return <div ref={holderRef} aria-hidden="true" style={style} />;
  }

  return (
    <img
      src={isLocalPlate ? objectUrl : image}
      alt={alt}
      loading="lazy"
      decoding="async"
      width={size}
      height={size}
      onError={() => setLoaded({ image, url: null, failed: true })}
      style={style}
    />
  );
}
